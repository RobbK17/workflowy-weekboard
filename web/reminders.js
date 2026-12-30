const REPEAT_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V6a2 2 0 0 1 2-2h8"/><path d="M11 2l2 2-2 2"/><path d="M13 9v1a2 2 0 0 1-2 2H3"/><path d="M5 14l-2-2 2-2"/></svg>';
const BELL_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block"><path d="M4 11V7a4 4 0 018 0v4l1 1.5H3zM6.5 14a1.5 1.5 0 003 0"/></svg>';
// Reminder times: "@9am", "@9:00am", "@09:00", "@14:30" — TIME_RE defined above with the other marker regexes.
function parseTime(text) {
  const m = TIME_RE.exec(text || "");
  if (!m) return null;
  let h, mi;
  if (m[4]) { h = Number(m[2]); mi = Number(m[3] || 0); if (h < 1 || h > 12) return null; h = (h % 12) + (m[4].toLowerCase() === "p" ? 12 : 0); }
  else { h = Number(m[6]); mi = Number(m[7]); if (h > 23) return null; }
  if (mi > 59) return null;
  return { h, mi, token: m[0].trim() };
}
function parseTag(raw) {                                  // WorkFlowy's own date tag with a time
  const m = /<time\b([^>]*)>/i.exec(raw || "");
  if (!m) return null;
  const a = {}; for (const x of m[1].matchAll(/(\w+)="(\d+)"/g)) a[x[1]] = Number(x[2]);
  if (!a.startYear || !a.startMonth || !a.startDay || a.startHour === undefined || a.startMinute === undefined) return null;
  return { key: `${a.startYear}-${pad2(a.startMonth)}-${pad2(a.startDay)}`, h: a.startHour, mi: a.startMinute, fromTag: true };
}
// Early alerts: "!1h", "!1d", "!1w" — LEAD_RE defined above with the other marker regexes.
const LEADS = [["1h", "1 hour"], ["1d", "1 day"], ["1w", "1 week"]];
function parseLeads(text) { const o = new Set(); for (const m of String(text || "").matchAll(LEAD_RE)) o.add(m[2].toLowerCase()); return LEADS.map((x) => x[0]).filter((c) => o.has(c)); }
// Repeating tasks: "!every week" (see the server) makes the next copy ahead of time. Shown as a badge, not as text.
const DOW_PAT = "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const REPEAT_RE = new RegExp(`(^|\\s)!every\\s+(weekdays|month-end|(?:\\d+\\s*)?(?:day|week|month|year)s?|(?:${DOW_PAT})(?:\\s*,\\s*(?:${DOW_PAT}))*)(?:\\s+until\\s+(\\d{4}-\\d{2}-\\d{2}))?(?:\\s+x(\\d+))?(?=$|[\\s.,;!?)<])`, "i");
const DOW3 = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
function parseRepeat(text) {
  const m = REPEAT_RE.exec(String(text || ""));
  if (!m) return null;
  const spec = m[2].toLowerCase().replace(/\s+/g, " ");
  let kind, nn = 1, days = null;
  if (spec === "weekdays") kind = "weekdays";
  else if (spec === "month-end") kind = "month-end";
  else if (/^(\d+)?\s*(day|week|month|year)s?$/.test(spec)) { const q = /^(\d+)?\s*(day|week|month|year)s?$/.exec(spec); nn = Math.max(1, Number(q[1] || 1)); kind = q[2]; }
  else { kind = "dows"; days = [...new Set(spec.split(/\s*,\s*/).map((d) => DOW3.indexOf(d.slice(0, 3))))].sort((x, y) => x - y); }
  return { kind, n: nn, days, spec: m[2], until: m[3] || null, count: m[4] ? Number(m[4]) : null, token: m[0] };
}
function repeatLabel(r) {
  let t;
  if (r.kind === "weekdays") t = "weekdays";
  else if (r.kind === "month-end") t = "last day of the month";
  else if (r.kind === "dows") t = "every " + r.days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ");
  else if (r.n === 1) t = { day: "daily", week: "weekly", month: "monthly", year: "yearly" }[r.kind];
  else t = `every ${r.n} ${r.kind}s`;
  if (r.until) t += ", until " + r.until;
  if (r.count) t += `, ${r.count} left`;
  return t;
}
function dropRepeat(s) { return String(s || "").replace(REPEAT_RE, (m, lead) => (lead ? " " : "")).replace(/\s{2,}/g, " ").trim(); }
function dropLeads(s) { return dropRepeat(String(s || "").replace(LEAD_RE, (m) => (/^\s/.test(m) ? " " : "")).replace(/\s{2,}/g, " ").trim()); }
function dropTime(s) { return dropLeads(s.replace(TIME_RE, (m) => (/^\s/.test(m) ? " " : "")).replace(/\s{2,}/g, " ").trim()); }
function fmtTime(h, mi) { return new Date(2000, 0, 1, h, mi).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); }
const pad2 = (n) => String(n).padStart(2, "0");

async function setReminder(n, k, bullet, hhmm, after, leads) {       // leads: the early alerts to keep, like ["1d"]; left out = keep the ones already there
  let live; try { live = await liveName(n); } catch (e) { showError(e.message); return; }
  const keep = leads === undefined ? parseLeads(plain(live)) : leads;
  const rep = parseRepeat(plain(live));
  const base = dropLeads(live.replace(TIME_RE, (m) => (/^\s/.test(m) ? " " : "")).replace(/\s{2,}/g, " ").trim());
  const name = `${base}${hhmm ? " @" + hhmm : ""}${keep.map((c) => " !" + c).join("")}${rep ? " " + rep.token.trim() : ""}`.trim();
  await act(async () => {
    await call("POST", `/nodes/${n.id}`, { name });
    if (after) await after(); else if (bullet) await reloadBullet(bullet.id); else await loadDay(k);
  });
  remPoll(true);
}
const AFTER_MIDNIGHT = "That's after midnight. Move the task to tomorrow first, then set the time.";      // a reminder is a time on the task's own day
function openRemPop(anchor, n, k, bullet, cur, after) {
  if (!wfGate("mark")) return;
  const wasMine = movePop && movePop._anchor === anchor;
  closeMovePop();
  if (wasMine) return;
  const pop = document.createElement("div");
  pop.className = "movepop"; pop._anchor = anchor; pop._t = Date.now();
  pop.addEventListener("click", (e) => e.stopPropagation());
  const curLeads = parseLeads(plain(n.name));
  const lb = document.createElement("div"); lb.className = "rleads";           // "also remind me before": any of them
  const lt = document.createElement("div"); lt.className = "rlt"; lt.textContent = "Also remind me before:"; lb.appendChild(lt);
  const lcs = LEADS.map(([c, label]) => { const l = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.value = c; cb.checked = curLeads.includes(c); l.append(cb, " " + label); lb.appendChild(l); return cb; });
  const ln = document.createElement("div"); ln.className = "rln"; ln.textContent = "A task without a time counts as 9:00 am."; lb.appendChild(ln);
  const picked = () => lcs.filter((c) => c.checked).map((c) => c.value);
  const done = (hhmm, leadsOverride) => {
    closeMovePop();
    if (hhmm && typeof Notification !== "undefined" && Notification.permission === "default") { try { Notification.requestPermission().then(remNotifyState); } catch (e) {} }
    const leads = leadsOverride !== undefined ? leadsOverride : picked();
    setReminder(n, k, bullet, hhmm, after, leads);
    if (hhmm) showToast("Reminder set for " + fmtTime(+hhmm.slice(0, 2), +hhmm.slice(3)) + (k === key(new Date()) ? "" : " on " + dayLabel(k)) + (leads.length ? " + early alerts" : ""), false);
    else if (leads.length) showToast("Early alerts set: " + leads.map((c) => LEADS.find((x) => x[0] === c)[1]).join(", ") + " before", false);
  };
  const rbtns = document.createElement("div"); rbtns.className = "rbtns";
  const saveLeads = document.createElement("button"); saveLeads.type = "button"; saveLeads.className = "cancel"; saveLeads.textContent = "Save alerts";
  saveLeads.title = "Save early alerts only"; saveLeads.setAttribute("aria-label", "Save early alerts only");
  saveLeads.addEventListener("click", () => { const t = parseTime(plain(n.name)); done(t ? `${pad2(t.h)}:${pad2(t.mi)}` : null); });
  const cancelBtn = document.createElement("button"); cancelBtn.type = "button"; cancelBtn.className = "cancel"; cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", closeMovePop);
  if (cur && cur.fromTag) {                                // the time lives in WorkFlowy's date tag, which the board doesn't rewrite
    const msg = document.createElement("div");
    msg.textContent = "This reminder comes from the task's date tag. Edit the date in WorkFlowy (or double-click the card) to change it.";
    const close = document.createElement("button");
    close.type = "button"; close.textContent = "Close"; close.className = "cancel"; close.addEventListener("click", closeMovePop);
    const saveTag = document.createElement("button"); saveTag.type = "button"; saveTag.className = "go"; saveTag.textContent = "Save early alerts";
    saveTag.addEventListener("click", () => { closeMovePop(); setReminder(n, k, bullet, null, after, picked()); });
    pop.append(msg, lb, saveTag, close);
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px"; pop.style.top = (r.bottom + 4) + "px";
    movePop = pop; return;
  }
  const quick = document.createElement("div");
  quick.className = "mq";
  for (const [label, mins] of [["In 30 min", 30], ["In 1 hour", 60]]) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    b.addEventListener("click", () => { const d = new Date(Date.now() + mins * 60000); if (key(d) !== key(new Date()) && k === key(new Date())) { showToast(AFTER_MIDNIGHT, false); return; } done(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`); });
    quick.appendChild(b);
  }
  const row = document.createElement("div");
  row.className = "mr";
  const inp = document.createElement("input");
  inp.type = "time"; inp.value = cur ? `${pad2(cur.h)}:${pad2(cur.mi)}` : "09:00";
  const go = document.createElement("button");
  go.type = "button"; go.textContent = "Set"; go.className = "go";
  go.addEventListener("click", () => { if (inp.value) done(inp.value); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go.click(); });
  row.append(inp, go);
  rbtns.appendChild(saveLeads);
  if (cur || curLeads.length) {
    const rmv = document.createElement("button");
    rmv.type = "button"; rmv.textContent = "Remove"; rmv.className = "cancel";
    rmv.title = "Remove reminder"; rmv.setAttribute("aria-label", "Remove reminder");
    rmv.addEventListener("click", () => done(null, []));
    rbtns.appendChild(rmv);
  }
  rbtns.appendChild(cancelBtn);
  pop.append(quick, row, lb, rbtns);
  document.body.appendChild(pop);
  placeCardPop(pop, anchor);
  movePop = pop;
  inp.focus({ preventScroll: true });
}


// Repeat… : pick how often a task comes back. The marker is written into the task's text; the server makes the next copy ahead of time.
async function setRepeat(n, k, bullet, token, after) {
  let live; try { live = await liveName(n); } catch (e) { showError(e.message); return; }
  const bare = live.replace(REPEAT_RE, (m, lead) => (lead ? " " : "")).replace(/\s{2,}/g, " ").trim();
  const name = `${bare}${token ? " " + token : ""}`.trim();
  await act(async () => {
    await call("POST", `/nodes/${n.id}`, { name }); n.name = name;
    if (after) await after(); else if (bullet) await reloadBullet(bullet.id); else await loadDay(k);
  });
  if (token) {
    try {
      const res = await fetch("/recurring/run", { method: "POST" }), j = await res.json().catch(() => ({}));
      if (!res.ok) showToast(j.error || "This server can't make repeating tasks yet. Update and restart it.", false);
      else if (j.made) { await loadWeek(true); if (typeof kbRefreshIfOpen === "function") kbRefreshIfOpen(); }
    } catch (e) { showToast("Saved, but the server couldn't be reached to make the next copy.", false); }
  }
}
function openRepeatPop(anchor, n, k, bullet, after) {
  if (!wfGate("rep")) return;
  const wasMine = movePop && movePop._anchor === anchor;
  closeMovePop();
  if (wasMine) return;
  const cur = parseRepeat(plain(n.name));
  const pop = document.createElement("div");
  pop.className = "movepop rpop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Repeat"); pop._anchor = anchor; pop._t = Date.now();
  pop.addEventListener("click", (e) => e.stopPropagation());
  const row = (label, ...els) => { const d = document.createElement("div"); d.className = "rln"; d.style.cssText = "display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0"; if (label) { const l = document.createElement("span"); l.textContent = label; l.style.minWidth = "48px"; d.appendChild(l); } d.append(...els); return d; };
  const sel = document.createElement("select"); sel.setAttribute("aria-label", "How often");
  const PRESETS = [["day", "Every day"], ["weekdays", "Every weekday (Mon–Fri)"], ["week", "Every week"], ["2 weeks", "Every 2 weeks"], ["dows", "Chosen weekdays…"], ["month", "Every month (same date)"], ["month-end", "Every month (last day)"], ["year", "Every year"]];
  const opts = [["", "Does not repeat"], ...PRESETS];
  let curKey = "";
  if (cur) {
    curKey = cur.kind === "dows" ? "dows" : cur.kind === "weekdays" ? "weekdays" : cur.kind === "month-end" ? "month-end" : cur.n === 1 ? cur.kind : cur.kind === "week" && cur.n === 2 ? "2 weeks" : "keep";
    if (curKey === "keep") opts.push(["keep", "Keep: every " + cur.n + " " + cur.kind + "s"]);
  }
  for (const [v, t] of opts) { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); }
  sel.value = curKey;
  const dayBox = document.createElement("div"); dayBox.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;margin:6px 0";
  const dcs = [1, 2, 3, 4, 5, 6, 0].map((d) => { const l = document.createElement("label"), cb = document.createElement("input"); cb.type = "checkbox"; cb.value = d; cb.checked = !!(cur && cur.days && cur.days.includes(d)); l.append(cb, " " + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]); l.style.cssText = "display:inline-flex;gap:2px;align-items:center"; dayBox.appendChild(l); return cb; });
  const endSel = document.createElement("select"); endSel.setAttribute("aria-label", "When it stops");
  for (const [v, t] of [["never", "Never ends"], ["until", "Ends on a date"], ["count", "Ends after a number of times"]]) { const o = document.createElement("option"); o.value = v; o.textContent = t; endSel.appendChild(o); }
  const untilIn = document.createElement("input"); untilIn.type = "date"; untilIn.setAttribute("aria-label", "Last date");
  const countIn = document.createElement("input"); countIn.type = "number"; countIn.min = "2"; countIn.max = "999"; countIn.style.width = "64px"; countIn.setAttribute("aria-label", "Times in all");
  const countNote = document.createElement("span"); countNote.textContent = "times in all, counting this one";
  if (cur && cur.until) { endSel.value = "until"; untilIn.value = cur.until; } else if (cur && cur.count) { endSel.value = "count"; countIn.value = String(cur.count); } else { countIn.value = "5"; }
  const sync = () => { dayBox.hidden = sel.value !== "dows"; endRow.hidden = !sel.value; untilIn.hidden = endSel.value !== "until"; countIn.hidden = countNote.hidden = endSel.value !== "count"; save.disabled = false; };
  const endRow = row("", endSel, untilIn, countIn, countNote);
  const note = document.createElement("div"); note.className = "rln"; note.textContent = "The next one is made ahead of time, counted from the due date. Done tasks stay as they are.";
  const save = document.createElement("button"); save.type = "button"; save.className = "go"; save.textContent = "Save";
  const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "cancel"; cancel.textContent = "Cancel"; cancel.addEventListener("click", closeMovePop);
  const buildToken = () => {
    let v = sel.value;
    if (!v) return "";
    if (v === "keep") v = cur.spec;
    else if (v === "dows") { const picked = dcs.filter((c) => c.checked).map((c) => Number(c.value)); if (!picked.length) return null; v = [1, 2, 3, 4, 5, 6, 0].filter((d) => picked.includes(d)).map((d) => DOW3[d]).join(","); }
    let t = "!every " + v;
    if (endSel.value === "until") { if (!/^\d{4}-\d{2}-\d{2}$/.test(untilIn.value)) return null; t += " until " + untilIn.value; }
    else if (endSel.value === "count") { const c = Math.floor(Number(countIn.value)); if (!(c >= 2)) return null; t += " x" + c; }
    return t;
  };
  save.addEventListener("click", () => {
    const tok = buildToken();
    if (tok === null) { showToast(sel.value === "dows" && !dcs.some((c) => c.checked) ? "Pick at least one weekday." : endSel.value === "until" ? "Pick the last date." : "Enter 2 or more times.", false); return; }
    closeMovePop();
    setRepeat(n, k, bullet, tok, after);
    showToast(tok ? "Repeats: " + repeatLabel(parseRepeat(tok)) : "Repeat removed", false);
  });
  sel.addEventListener("change", sync); endSel.addEventListener("change", sync);
  pop.append(row("Repeat", sel), dayBox, endRow, note, save, cancel);
  sync();
  document.body.appendChild(pop);
  placeCardPop(pop, anchor);
  movePop = pop;
  sel.focus({ preventScroll: true });
}
// Time block… : pick a time and how long, for a task on any day (the panel and the card badge both read the same ^marker)
let remItems = [], remInfo = { push: {} };
const remFired = (() => { try { return JSON.parse(localStorage.getItem("remFired") || "{}"); } catch (e) { return {}; } })();
const remSnooze = {};
const remKey = (it) => `${it.id}|${it.day}|${it.time}` + (it.lead ? `|${it.lead}` : "");
function remSaveFired() {
  const cut = Date.now() - 2 * 86400000;
  for (const x of Object.keys(remFired)) if (remFired[x] < cut) delete remFired[x];
  try { localStorage.setItem("remFired", JSON.stringify(remFired)); } catch (e) {}
}
async function remPoll(fresh) {
  try {
    const res = await fetch("/reminders" + (fresh ? "?fresh=1" : ""));
    if (!res.ok) return;
    const j = await res.json();
    remItems = j.items || []; remInfo = j;
    remPushState(); remTick();
  } catch (e) {}
}
function remShow(it) {
  const box = document.getElementById("rems");
  const el = document.createElement("div");
  el.className = "rem";
  el.innerHTML = "<b></b><div class='rt'></div><div class='rb'></div>";
  icoText(el.querySelector("b"), it.lead ? `🔔 In ${it.leadLabel} · ` + (it.day === key(new Date()) ? "" : dayLabel(it.day) + " ") + fmtTime(+it.time.slice(0, 2), +it.time.slice(3)) : "🔔 Reminder · " + fmtTime(+it.time.slice(0, 2), +it.time.slice(3)));
  el.querySelector(".rt").textContent = it.name;
  const rb = el.querySelector(".rb");
  const btn = (label, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = () => { el.remove(); fn(); }; rb.appendChild(b); };
  btn("✓ Complete", async () => {
    try { await call("POST", `/nodes/${it.id}/complete`); remItems = remItems.filter((x) => x.id !== it.id); await loadWeek(); } catch (e) { showError(e.message); }
  });
  const snz = document.createElement("select");
  snz.title = "Remind me again in…";
  snz.innerHTML = "<option value='' selected disabled>Snooze…</option>" + [5, 10, 15, 20, 30, 45, 60].map((m) => `<option value="${m}">${m} min</option>`).join("");
  snz.onchange = () => { remSnooze[remKey(it)] = Date.now() + Number(snz.value) * 60000; el.remove(); };
  rb.appendChild(snz);
  btn("Dismiss", () => {});
  box.appendChild(el);
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { const nt = new Notification((it.lead ? `In ${it.leadLabel} · ` : "Reminder · ") + it.time, { body: it.name, tag: remKey(it) }); nt.onclick = () => { if (window.wbDesktop) window.wbDesktop.show(); window.focus(); nt.close(); }; } catch (e) {}      // wbDesktop: the desktop app, whose window may be hidden in the tray
  }
}
function remTick() {
  if (!getBool("remind", true)) return;
  const now = Date.now();
  for (const it of remItems) {
    const k = remKey(it), snz = remSnooze[k];
    if (snz) { if (now >= snz) { delete remSnooze[k]; remShow(it); } continue; }
    if (it.at > now || now - it.at > 60 * 60000 || remFired[k]) continue;
    remFired[k] = now; remSaveFired();
    remShow(it);
  }
}
setInterval(remTick, 15000);
setInterval(() => remPoll(false), 90000);
