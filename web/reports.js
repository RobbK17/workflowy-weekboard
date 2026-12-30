/* ---------- Done window: what you finished, by the day you finished it ---------- */
const doneModal = document.getElementById("doneModal");
const doneBody = document.getElementById("doneBody");
const doneRange = document.getElementById("doneRange");
let doneHits = [], doneIndexTime = 0;
try { const v = localStorage.getItem("doneRange"); if (v && [...doneRange.options].some((o) => o.value === v)) doneRange.value = v; } catch (e) {}
function rangeFor(r) {
  const t = todayDate(), mon = startOfWeek(t);
  return { today: [t, addDays(t, 1)], yesterday: [addDays(t, -1), t], week: [mon, addDays(mon, 7)], lastweek: [addDays(mon, -7), mon],
    d7: [addDays(t, -6), addDays(t, 1)], d30: [addDays(t, -29), addDays(t, 1)] }[r];
}
function doneTitleText() {
  const [a, b] = rangeFor(doneRange.value), last = addDays(b, -1);
  const f = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return key(a) === key(last) ? f(a) : `${f(a)} – ${f(last)}`;
}
function groupDone() {
  const groups = [];
  for (const h of doneHits) {
    const k = key(new Date(h.completedAt * 1000));
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { g = { k, hits: [] }; groups.push(g); }
    g.hits.push(h);
  }
  return groups;
}
function renderDone(note) {
  doneBody.innerHTML = "";
  const info = document.getElementById("doneInfo");
  if (!doneHits.length) {
    const d = document.createElement("div");
    d.className = "hint"; d.textContent = note || "Nothing was completed in this range.";
    doneBody.appendChild(d);
  }
  for (const g of groupDone()) {
    const h = document.createElement("div");
    h.className = "dgrp"; h.textContent = `${dayLabel(g.k)} · ${g.hits.length} done`;
    doneBody.appendChild(h);
    for (const hit of g.hits) {
      const row = document.createElement("div");
      row.className = "dr";
      const time = document.createElement("span");
      time.className = "dtime"; time.textContent = new Date(hit.completedAt * 1000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
      const mid = document.createElement("span");
      mid.className = "dmid";
      const name = document.createElement("span");
      name.className = "dname"; name.textContent = maskTokens(hit.name) || "(empty)";
      mid.appendChild(name);
      if (hit.path && hit.path.length) {
        const p = document.createElement("span");
        p.className = "dpath"; p.textContent = hit.path.map(maskTokens).join(" › ");
        mid.appendChild(p);
      }
      const a = document.createElement("a");
      a.href = "https://workflowy.com/#/" + hit.id.slice(-12); a.target = "_blank"; a.rel = "noopener";
      a.textContent = "↗"; a.title = "Open in WorkFlowy"; a.setAttribute("aria-label", a.title);
      row.append(time, mid, a);
      doneBody.appendChild(row);
    }
  }
  info.textContent = `${doneHits.length} completed · ${doneTitleText()}` + (doneIndexTime ? " · index " + ago(doneIndexTime).replace("updated ", "") : "") + (note ? " · " + note : "");
  document.getElementById("doneCopy").disabled = !doneHits.length;
}
async function loadDone(refresh) {
  const [a, b] = rangeFor(doneRange.value);
  doneBody.innerHTML = '<div class="hint">Loading…</div>';
  document.getElementById("doneTitle").textContent = "Completed " + doneTitleText();
  try {
    const data = await api(`/done?from=${Math.floor(a.getTime() / 1000)}&to=${Math.floor(b.getTime() / 1000)}&refresh=${refresh ? 1 : 0}`);
    doneHits = data.hits || []; doneIndexTime = data.indexTime;
    renderDone((data.throttled && refresh ? "refresh limited to once a minute; showing the last copy" : "") || (data.total > doneHits.length ? `showing the latest ${doneHits.length} of ${data.total}` : ""));
  } catch (e) {
    doneHits = [];
    renderDone(e.message);
  }
}
// Report windows: focus moves into the window when it opens and back to where it came from when it closes
// (the Reports button when it was opened from that menu, which is hidden by then).
const modalOpener = new Map();
function modalFocusIn(m, el) {
  const a = document.activeElement;
  modalOpener.set(m, a && a.closest && a.closest("#reportsPop") ? reportsBtn : a);
  setTimeout(() => { if (!m.hidden && el) el.focus(); }, 0);
}
function modalFocusBack(m) {
  const a = modalOpener.get(m); modalOpener.delete(m);
  if (a && a.isConnected && typeof a.focus === "function") a.focus();
}
function openDone() { doneModal.hidden = false; modalFocusIn(doneModal, doneRange); loadDone(false); }
function closeDone() { doneModal.hidden = true; modalFocusBack(doneModal); }
const reportsBtn = document.getElementById("reportsBtn");
const reportsPop = document.getElementById("reportsPop");
function setReportsOpen(on) {
  if (on) for (const id of ["repDaily", "repWeek"]) document.getElementById(id).hidden = document.documentElement.dataset.storage !== "local";   // standalone only: it compares the daily copies kept on this computer
  reportsPop.hidden = !on;
  reportsBtn.setAttribute("aria-expanded", on ? "true" : "false");
  if (!on) return;
  // Fixed position next to the button, kept inside the window: left-aligned when the button is near the left edge, opening upward near the bottom.
  reportsOpenedAt = Date.now();
  const r = reportsBtn.getBoundingClientRect(), w = reportsPop.offsetWidth, h = reportsPop.offsetHeight;
  const box = document.getElementById("sideFoot").getBoundingClientRect();           // stay inside the sidebar panel the button lives in
  const lo = Math.max(8, box.left), hi = Math.min(innerWidth - 8, box.right);
  const left = Math.min(r.left, hi - w);
  reportsPop.style.left = Math.max(lo, Math.min(left, innerWidth - w - 8)) + "px";
  reportsPop.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + "px";
}
let reportsOpenedAt = 0;
window.addEventListener("scroll", () => { if (!reportsPop.hidden && Date.now() - reportsOpenedAt > 400) setReportsOpen(false); }, true);
reportsBtn.onclick = (e) => { e.stopPropagation(); setReportsOpen(reportsPop.hidden); };
document.addEventListener("click", (e) => { if (!reportsPop.hidden && !reportsPop.contains(e.target)) setReportsOpen(false); });
const repDone = document.getElementById("repDone");
repDone.onclick = () => { setReportsOpen(false); openDone(); };
repDone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); repDone.click(); } });
document.getElementById("doneClose").onclick = closeDone;
doneModal.addEventListener("click", (e) => { if (e.target === doneModal) closeDone(); });
doneRange.onchange = () => { try { localStorage.setItem("doneRange", doneRange.value); } catch (e) {} loadDone(false); };
document.getElementById("doneRefresh").onclick = async (e) => { e.currentTarget.disabled = true; await loadDone(true); e.currentTarget.disabled = false; };
document.getElementById("doneCopy").onclick = async (e) => {
  const lines = [`Completed ${doneTitleText()} (${doneHits.length})`];
  for (const g of groupDone()) {
    lines.push("", `${dayLabel(g.k)} (${g.hits.length})`);
    for (const h of g.hits) lines.push("- " + (h.name || "(empty)"));
  }
  const text = lines.join("\n");
  const btn = e.currentTarget, old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied ✓"; }
  catch (err) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); btn.textContent = "Copied ✓"; } catch (e2) { btn.textContent = "Copy failed"; }
    ta.remove();
  }
  setTimeout(() => { btn.textContent = old; }, 1800);
};

/* ---------- Saved filters: tasks anywhere in the outline by priority, date, estimate or words (the server runs them) ---------- */
const fltModal = document.getElementById("fltModal"), fltBody = document.getElementById("fltBody");
const fltPick = document.getElementById("fltPick"), fltQuery = document.getElementById("fltQuery");
const FLT_DEFAULTS = [
  { name: "Urgent and high", q: "p:1-2" },
  { name: "Overdue", q: "due:overdue" },
  { name: "This week", q: "due:week" },
  { name: "This week, no estimate", q: "due:week est:none" },
];
let fltHits = [], fltData = null;
function fltList() {
  try { const v = JSON.parse(localStorage.getItem("filters") || "null"); if (Array.isArray(v)) return v.filter((f) => f && typeof f.name === "string" && typeof f.q === "string").slice(0, 50); } catch (e) {}
  return FLT_DEFAULTS.slice();
}
function fltStore(list) { try { localStorage.setItem("filters", JSON.stringify(list)); } catch (e) {} }
function fltFill(q) {
  const list = fltList();
  fltPick.textContent = "";
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = "Saved filters…"; fltPick.appendChild(o0);
  list.forEach((f, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = f.name; fltPick.appendChild(o); });
  const i = list.findIndex((f) => f.q === q);
  fltPick.value = i >= 0 ? String(i) : "";
  document.getElementById("fltDel").disabled = i < 0;
}
const fltShown = (name) => dropMeta(dropTime(maskTokens(name || ""))) || "(empty)";
function renderFlt(note) {
  fltBody.textContent = "";
  if (!fltHits.length) {
    const d = document.createElement("div");
    d.className = "hint"; d.textContent = note || "Nothing matches.";
    fltBody.appendChild(d);
  }
  const todayK = key(todayDate());
  for (const hit of fltHits) {
    const row = document.createElement("div");
    row.className = "dr frow" + (hit.done ? " done" : "") + (hit.prio ? " prio" + hit.prio : "");
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = hit.done; cb.disabled = !hit.todo; cb.title = hit.done ? "Mark not done" : "Mark done";
    cb.onchange = () => act(async () => {
      await call("POST", `/nodes/${hit.id}/${cb.checked ? "complete" : "uncomplete"}`);
      hit.done = cb.checked; row.classList.toggle("done", hit.done);
      if (hit.day && hit.day in cache) await loadDay(hit.day);
    });
    const mid = document.createElement("span");
    mid.className = "dmid";
    const line = document.createElement("span");
    const name = document.createElement("span");
    name.className = "dname elink"; name.textContent = fltShown(hit.name); name.title = "Open in the item window";
    name.onclick = () => { closeFlt(); openItem(hit.id, true); };
    line.appendChild(name);
    metaBadges(line, hit.prio, hit.est, hit.done);
    if (hit.day) {
      const d = document.createElement("span");
      d.className = "dbadge" + (hit.day < todayK && !hit.done ? " late" : ""); d.textContent = dayLabel(hit.day);
      line.appendChild(d);
    }
    mid.appendChild(line);
    if (hit.path && hit.path.length) {
      const p = document.createElement("span");
      p.className = "dpath"; p.textContent = hit.path.join(" › ");
      mid.appendChild(p);
    }
    const a = document.createElement("a");
    a.href = "https://workflowy.com/#/" + hit.id.slice(-12); a.target = "_blank"; a.rel = "noopener";
    a.textContent = "↗"; a.title = "Open in WorkFlowy"; a.setAttribute("aria-label", a.title);
    row.append(cb, mid, a);
    fltBody.appendChild(row);
  }
  const d = fltData;
  document.getElementById("fltInfo").textContent = d
    ? `${d.total} match${d.total === 1 ? "" : "es"}` + (d.estTotal ? ` · ${fmtMins(d.estTotal)} estimated` : "") + (d.noEst && d.estTotal ? ` · ${d.noEst} without an estimate` : "") +
      (d.indexTime ? " · index " + ago(d.indexTime).replace("updated ", "") : "") + (note && fltHits.length ? " · " + note : "")
    : "";
  document.getElementById("fltCopy").disabled = !fltHits.length;
}
async function loadFlt(refresh) {
  const q = fltQuery.value.trim();
  try { localStorage.setItem("fltLast", q); } catch (e) {}
  fltFill(q);
  if (!q) { fltHits = []; fltData = null; renderFlt("Pick a saved filter, or type one above and press Enter. ? shows what you can type."); return; }
  fltBody.innerHTML = '<div class="hint">Loading…</div>';
  try {
    const data = await api(`/filter?q=${encodeURIComponent(q)}&today=${key(todayDate())}&ws=${weekStartDay === "sun" ? "sun" : "mon"}&refresh=${refresh ? 1 : 0}`);
    fltData = data; fltHits = data.hits || [];
    renderFlt((data.throttled && refresh ? "refresh limited to once a minute; showing the last copy" : "") || (data.total > fltHits.length ? `showing the first ${fltHits.length} of ${data.total}` : ""));
  } catch (e) { fltHits = []; fltData = null; renderFlt(e.message); }
}
function openFlt() {
  fltModal.hidden = false;
  if (!fltQuery.value) { try { fltQuery.value = localStorage.getItem("fltLast") || ""; } catch (e) {} }
  if (!fltQuery.value) fltQuery.value = fltList()[0] ? fltList()[0].q : "";
  modalFocusIn(fltModal, fltQuery);
  loadFlt(false);
}
function closeFlt() { fltModal.hidden = true; modalFocusBack(fltModal); }
const repFlt = document.getElementById("repFlt");
repFlt.onclick = () => { setReportsOpen(false); openFlt(); };
repFlt.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); repFlt.click(); } });
document.getElementById("fltClose").onclick = closeFlt;
fltModal.addEventListener("click", (e) => { if (e.target === fltModal) closeFlt(); });
fltPick.onchange = () => { const f = fltList()[Number(fltPick.value)]; if (f) { fltQuery.value = f.q; loadFlt(false); } };
fltQuery.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadFlt(false); } });
document.getElementById("fltRun").onclick = () => loadFlt(false);
document.getElementById("fltRefresh").onclick = async (e) => { e.currentTarget.disabled = true; await loadFlt(true); e.currentTarget.disabled = false; };
document.getElementById("fltSave").onclick = () => {
  const q = fltQuery.value.trim();
  if (!q) return;
  const list = fltList(), cur = list.find((f) => f.q === q);
  const name = (window.prompt("Name for this filter:", cur ? cur.name : "") || "").trim().slice(0, 40);
  if (!name) return;
  const same = list.findIndex((f) => f.name.toLowerCase() === name.toLowerCase());
  if (same >= 0) list[same] = { name, q }; else list.push({ name, q });
  fltStore(list); fltFill(q);
  showToast(`Saved filter “${name}”`, false);
};
document.getElementById("fltDel").onclick = () => {
  const list = fltList(), i = Number(fltPick.value);
  if (!fltPick.value || !list[i] || !confirm(`Delete the saved filter “${list[i].name}”?`)) return;
  list.splice(i, 1); fltStore(list); fltFill(fltQuery.value.trim());
};
document.getElementById("fltHelpBtn").onclick = (e) => {
  const h = document.getElementById("fltHelp"); h.hidden = !h.hidden; e.currentTarget.setAttribute("aria-expanded", h.hidden ? "false" : "true");
};
document.getElementById("fltCopy").onclick = async (e) => {
  const lines = [`${fltQuery.value.trim()} (${fltData ? fltData.total : fltHits.length})`, ""];
  for (const h of fltHits) lines.push(`- ${h.done ? "[x]" : "[ ]"} ${fltShown(h.name)}${h.prio ? " P" + h.prio : ""}${h.est ? " (" + fmtMins(h.est) + ")" : ""}${h.day ? " · " + h.day : ""}`);
  const btn = e.currentTarget, old = btn.textContent;
  try { await navigator.clipboard.writeText(lines.join("\n")); btn.textContent = "Copied ✓"; } catch (err) { btn.textContent = "Copy failed"; }
  setTimeout(() => { btn.textContent = old; }, 1800);
};

/* ---------- Encrypted items report: every item whose name or note holds encrypted text ---------- */
const encModal = document.getElementById("encModal"), encBody = document.getElementById("encBody");
let encHits = [], encIndexTime = 0;
function encGroups() {
  const groups = [];
  for (const h of encHits) {
    const k = (h.path || []).join(" › ") || "(top level)";
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { g = { k, hits: [] }; groups.push(g); }
    g.hits.push(h);
  }
  return groups;
}
function renderEnc(note, data) {
  encBody.innerHTML = "";
  if (!encHits.length) { const d = document.createElement("div"); d.className = "hint"; d.textContent = note || "No items with encrypted text were found."; encBody.appendChild(d); }
  for (const g of encGroups()) {
    const h = document.createElement("div"); h.className = "dgrp"; h.textContent = `${g.k} · ${g.hits.length}`; encBody.appendChild(h);
    for (const hit of g.hits) {
      const row = document.createElement("div"); row.className = "dr";
      const mid = document.createElement("span"); mid.className = "dmid";
      const name = document.createElement("span"); name.className = "dname elink"; name.textContent = hit.name || "(empty)"; name.title = "Open this item here";
      name.onclick = () => { closeEnc(); openItem(hit.id, true); };
      mid.appendChild(name);
      if (hit.inNote) { const nn = document.createElement("span"); nn.className = "dpath"; nn.textContent = "Note: " + hit.note; mid.appendChild(nn); }
      const kind = document.createElement("span"); kind.className = "ebadge";
      kind.textContent = (hit.inName && hit.inNote ? "name + note" : hit.inNote ? "note" : "name") + (hit.tokens > 1 ? ` · ${hit.tokens}` : "");
      kind.title = hit.tokens + " encrypted value" + (hit.tokens === 1 ? "" : "s");
      const a = document.createElement("a"); a.href = "https://workflowy.com/#/" + hit.id.slice(-12); a.target = "_blank"; a.rel = "noopener"; a.textContent = "↗"; a.title = "Open in WorkFlowy"; a.setAttribute("aria-label", a.title);
      row.append(mid, kind, a); encBody.appendChild(row);
    }
  }
  const tk = data && data.tokens ? ` · ${data.tokens} encrypted value${data.tokens === 1 ? "" : "s"}` : "";
  document.getElementById("encInfo").textContent = `${data ? data.total : encHits.length} item${(data ? data.total : encHits.length) === 1 ? "" : "s"}${tk}` + (encIndexTime ? " · index " + ago(encIndexTime).replace("updated ", "") : "") + (note ? " · " + note : "");
  document.getElementById("encCopy").disabled = !encHits.length;
}
async function loadEnc(refresh) {
  encBody.innerHTML = '<div class="hint">Loading…</div>';
  try {
    const data = await api("/encrypted?refresh=" + (refresh ? 1 : 0));
    encHits = data.hits || []; encIndexTime = data.indexTime;
    renderEnc((data.throttled && refresh ? "refresh limited to once a minute; showing the last copy" : "") || (data.total > encHits.length ? `showing the first ${encHits.length} of ${data.total}` : ""), data);
  } catch (e) { encHits = []; renderEnc(e.message); }
}
function openEnc() { encModal.hidden = false; modalFocusIn(encModal, document.getElementById("encClose")); loadEnc(false); }
function closeEnc() { encModal.hidden = true; modalFocusBack(encModal); }
const repEnc = document.getElementById("repEnc");
repEnc.onclick = () => { setReportsOpen(false); openEnc(); };

/* ---------- Reports > Today digest and Daily update ----------
   Today digest: a day at a glance (schedule, open tasks, groups with open tasks, past due, done), from what the board
   reads anyway. Daily update (standalone only): what changed in the outline on a day, from the server's daily copies
   (GET /standalone/changes). Both can be copied as text or saved as a web page. */
const digModal = document.getElementById("digModal"), digBody = document.getElementById("digBody"), digInfo = document.getElementById("digInfo");
const digDay = document.getElementById("digDay");
let digMode = "today", digKey = null, digSeq = 0;
function openDig(mode, start) {
  digMode = mode;
  digKey = start || (mode === "today" ? key(todayDate()) : mode === "week" ? digMonday(key(todayDate())) : addDayKey(key(todayDate()), -1));
  document.getElementById("digTitle").textContent = mode === "today" ? "Today digest" : mode === "week" ? "Your week" : "Daily update";
  document.getElementById("digPlan").hidden = mode !== "today";
  document.getElementById("digAuto").hidden = mode !== "today";
  document.getElementById("digWkAuto").hidden = mode !== "week";
  digModal.hidden = false; modalFocusIn(digModal, digDay);
  digLoad();
  if (mode === "today") { digAutoPaint(); digAutoSeen(); }
  if (mode === "week") { digWkPaint(); digWkSeen(); }
}
function closeDig() { digModal.hidden = true; digSeq++; modalFocusBack(digModal); }
document.getElementById("digClose").onclick = closeDig;
digModal.addEventListener("mousedown", (e) => { if (e.target === digModal) closeDig(); });
const digMonday = (k) => { const d = keyToDate(k); return addDayKey(k, -((d.getDay() + 6) % 7)); };
document.getElementById("digPrev").onclick = () => { digKey = addDayKey(digKey, digMode === "week" ? -7 : -1); digLoad(); };
document.getElementById("digNext").onclick = () => { digKey = addDayKey(digKey, digMode === "week" ? 7 : 1); digLoad(); };
digDay.onchange = () => { if (ISO_DAY.test(digDay.value)) { digKey = digMode === "week" ? digMonday(digDay.value) : digDay.value; digLoad(); } };
document.getElementById("repWeek").onclick = () => { setReportsOpen(false); openDig("week"); };
document.getElementById("repToday").onclick = () => { setReportsOpen(false); openDig("today"); };

/* The Today digest, shown automatically (GET/POST /digest-auto: { on, time, weekdays, last }). Once a day at the set
   time; if the board wasn't open then, the first time it is opened later that day. `last` is kept on the server, so
   all browsers and the desktop app show it once between them. When the page is hidden (a background tab, or the
   desktop app closed to the tray) it also sends a notification; clicking it shows the board with the digest. */
let digAuto = null;
const digAutoMins = (t) => { const [h, m] = String(t || "08:30").split(":").map(Number); return h * 60 + m; };
function digAutoDue() {
  if (!digAuto || !digAuto.on) return false;
  const now = new Date(), today = key(todayDate());
  if (digAuto.last === today) return false;
  if (digAuto.weekdays && (now.getDay() === 0 || now.getDay() === 6)) return false;
  return now.getHours() * 60 + now.getMinutes() >= digAutoMins(digAuto.time);
}
async function digAutoPost(body) {
  try { const r = await fetch("/digest-auto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (r.status === 401) { location.href = "/login"; return false; } if (r.ok) digAuto = await r.json(); return r.ok; }
  catch (e) { return false; }
}
function digAutoSeen() {                                     // opened (by hand or by itself) after today's time: today is done
  if (!digAuto || !digAuto.on) return;
  const now = new Date(), today = key(todayDate());
  if (digAuto.last !== today && now.getHours() * 60 + now.getMinutes() >= digAutoMins(digAuto.time)) { digAuto.last = today; digAutoPost({ seen: today }); }
}
async function digAutoTick() {
  if (!digAutoDue()) return;
  const today = key(todayDate());
  try { digAuto = await api("/digest-auto"); } catch (e) { return; }        // another browser may have shown it already
  if (!digAutoDue()) return;
  digAuto.last = today; await digAutoPost({ seen: today });
  if (!digModal.hidden && digMode === "today") return;
  openDig("today");
  if (document.visibilityState === "hidden" && typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { const nt = new Notification("Today digest is ready", { body: "Your day at a glance: schedule, tasks, groups and past due.", tag: "wb-digest-" + today }); nt.onclick = () => { if (window.wbDesktop) window.wbDesktop.show(); window.focus(); nt.close(); }; } catch (e) {}
  }
}
function digAutoPaint() {
  const on = !!(digAuto && digAuto.on);
  document.getElementById("digAutoOn").checked = on;
  document.getElementById("digAutoTime").value = (digAuto && digAuto.time) || "08:30";
  document.getElementById("digAutoWk").checked = !digAuto || digAuto.weekdays !== false;
  document.getElementById("digAutoTime").disabled = !on; document.getElementById("digAutoWk").disabled = !on;
  document.getElementById("digAutoMsg").textContent = digAuto ? (on ? "Once a day; catches up when you open the board later" : "") : "Couldn't read this setting from the server";
}
async function digAutoSave() {
  const body = { on: document.getElementById("digAutoOn").checked, time: document.getElementById("digAutoTime").value || "08:30", weekdays: document.getElementById("digAutoWk").checked };
  const ok = await digAutoPost(body);
  if (ok && body.on) digAutoSeen();                         // switched on with the digest open, after today's time: today counts as shown
  digAutoPaint();
  if (!ok) document.getElementById("digAutoMsg").textContent = "Couldn't save this setting";
  else if (body.on && typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
}
for (const id of ["digAutoOn", "digAutoTime", "digAutoWk"]) document.getElementById(id).addEventListener("change", digAutoSave);

/* Your week (standalone), shown automatically: on Monday at the set time it opens last week's report (Mon–Sun); if the
   board wasn't open then, the first time it is opened later that week. digAuto.week = { on, time, last: that Monday }. */
const wkOn = () => document.documentElement.dataset.storage === "local" && !!(digAuto && digAuto.week && digAuto.week.on);
function digWkDue() {
  if (!wkOn()) return false;
  const now = new Date(), today = key(todayDate()), mon = digMonday(today);
  if (digAuto.week.last === mon) return false;
  return today > mon || now.getHours() * 60 + now.getMinutes() >= digAutoMins(digAuto.week.time);
}
function digWkSeen() {                                       // last week's report opened this week, after Monday's time
  if (!wkOn() || digKey !== addDayKey(digMonday(key(todayDate())), -7)) return;
  if (digWkDue()) { const mon = digMonday(key(todayDate())); digAuto.week.last = mon; digAutoPost({ seenWeek: mon }); }
}
async function digWkTick() {
  if (!digWkDue()) return;
  try { digAuto = await api("/digest-auto"); } catch (e) { return; }
  if (!digWkDue()) return;
  if (!digModal.hidden) return;                              // the Today digest (or another report) is open: try again after it closes
  const mon = digMonday(key(todayDate())), prev = addDayKey(mon, -7);
  digAuto.week.last = mon; await digAutoPost({ seenWeek: mon });
  openDig("week", prev);
  if (document.visibilityState === "hidden" && typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { const nt = new Notification("Your week is ready", { body: "Last week at a glance: lines created, changed, completed, busiest days.", tag: "wb-week-" + mon }); nt.onclick = () => { if (window.wbDesktop) window.wbDesktop.show(); window.focus(); nt.close(); }; } catch (e) {}
  }
}
function digWkPaint() {
  const w = digAuto && digAuto.week, on = !!(w && w.on);
  document.getElementById("digWkAutoOn").checked = on;
  document.getElementById("digWkAutoTime").value = (w && w.time) || "08:30";
  document.getElementById("digWkAutoTime").disabled = !on;
  document.getElementById("digWkAutoMsg").textContent = digAuto ? (on ? "Once a week; catches up later that week" : "") : "Couldn't read this setting from the server";
}
async function digWkSave() {
  const ok = await digAutoPost({ week: { on: document.getElementById("digWkAutoOn").checked, time: document.getElementById("digWkAutoTime").value || "08:30" } });
  if (ok) digWkSeen();
  digWkPaint();
  if (!ok) document.getElementById("digWkAutoMsg").textContent = "Couldn't save this setting";
  else if (digAuto.week.on && typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
}
for (const id of ["digWkAutoOn", "digWkAutoTime"]) document.getElementById(id).addEventListener("change", digWkSave);
(async () => {
  try { digAuto = await api("/digest-auto"); } catch (e) { digAuto = null; }
  setTimeout(async () => { await digAutoTick(); await digWkTick(); }, 2500);   // catch up once the board has loaded
  setInterval(async () => { await digAutoTick(); await digWkTick(); }, 30000);
})();
// Export (Document view's export.js): the whole outline from Reports, one line from its right-click menu
const canExport = () => !!(window.wbOutline && window.wbOutline.exporter);
function openExport(root) {
  if (!canExport()) { showToast("Export comes with Document view: turn it on in Settings > Document view."); return; }
  window.wbOutline.exporter.open(root ? { root, self: true } : {});
}
document.getElementById("repExport").onclick = () => { setReportsOpen(false); openExport(null); };
document.getElementById("repDaily").onclick = () => { setReportsOpen(false); openDig("daily"); };
document.getElementById("digPlan").onclick = () => { closeDig(); setPlanMode(true, digKey); };
const digLong = (k) => keyToDate(k).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const digEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const digText = (raw) => dropRepeat(dropMeta(shownVisible(raw || ""))).replace(/\s+/g, " ").trim() || "(empty)";
const digClock = (mins) => fmtTime(Math.floor(mins / 60) % 24, mins % 60);
async function digLoad() {
  const seq = ++digSeq, k = digKey;
  digDay.value = k;
  digBody.textContent = ""; digBody.appendChild(digEl("div", "empty", "Loading…")); digInfo.textContent = "";
  try { if (digMode === "today") await digToday(k, seq); else if (digMode === "week") await digWeek(k, seq); else await digDaily(k, seq); }
  catch (e) { if (seq === digSeq) { digBody.textContent = ""; digBody.appendChild(digEl("div", "empty", "Couldn't make the report: " + e.message)); } }
}
// the board's own readers, for days it hasn't read yet
async function digRead(keys) {
  const miss = keys.filter((k) => !(k in cache));
  for (let i = 0; i < miss.length; i += 8) await Promise.all(miss.slice(i, i + 8).map((k) => loadDay(k).catch(() => { cache[k] = cache[k] || []; })));
  if (prefs.nested !== "off") {
    const bs = keys.flatMap((k) => dayBullets[k] || []).filter((b) => !nest[b.id]);
    for (let i = 0; i < bs.length; i += 8) await Promise.all(bs.slice(i, i + 8).map((b) => reloadBullet(b.id).catch(() => {})));
  }
}
function digRowEl(text, when, opts = {}) {
  const r = digEl("div", "dg-row" + (opts.done ? " dg-done" : ""));
  icoText(r.appendChild(digEl("span", "dg-when")), when || "");
  const t = digEl("span", "dg-t"); t.textContent = text;
  if (opts.sub) { t.append(" "); t.appendChild(digEl("span", "dg-sub", opts.sub)); }
  r.appendChild(t);
  return r;
}
async function digToday(k, seq) {
  const past = planPastKeys(k);
  await digRead([k, ...past]);
  try { await calEnsure([k]); } catch (e) { /* no calendar */ }
  if (seq !== digSeq) return;
  const items = cache[k] || [], open = items.filter((n) => !n.completedAt), done = items.filter((n) => n.completedAt);
  const groups = (prefs.nested !== "off" ? dayBullets[k] || [] : []).map((b) => ({ b, open: ((nest[b.id] && nest[b.id].todos) || []).filter((t) => !t.completedAt) })).filter((g) => g.open.length);
  const late = [];
  for (const pk of past) {
    for (const n of cache[pk] || []) if (!n.completedAt && !BLK_RE.test(plain(n.name))) late.push({ n, k: pk });
    if (prefs.nested !== "off") for (const b of dayBullets[pk] || []) for (const t of ((nest[b.id] && nest[b.id].todos) || [])) if (!t.completedAt) late.push({ n: t, k: pk, g: b });
  }
  const ev = (CAL.on && CAL.days[k]) || { all: [], timed: [] };
  digBody.textContent = "";
  const lead = digEl("p", "dg-lead");
  lead.append("Here's your "); lead.appendChild(digEl("b", null, digLong(k))); lead.append(": " + [`${open.length} open`, `${done.length} done`, groups.length ? `${groups.length} group${groups.length === 1 ? "" : "s"} with open tasks` : "", late.length ? `${late.length} past due` : ""].filter(Boolean).join(" · ") + ".");
  digBody.appendChild(lead);
  // the schedule: events and tasks with a time, by time
  const sched = [];
  for (const e of ev.timed) sched.push({ at: e.s, el: () => { const r = digRowEl(e.title || "(busy)", digClock(e.s) + "–" + digClock(e.e), { sub: e.cal || "" }); const dot = digEl("span", "dg-ev"); dot.style.setProperty("--evc", e.color); r.querySelector(".dg-t").prepend(dot); return r; } });
  for (const n of open) { const tb = timeBlockOf(n); if (tb) { const est = estOf(n); sched.push({ at: tb.mins, el: () => digRowEl(digText(n.name), digClock(tb.mins), { sub: est ? fmtMins(est) : "" }) }); } }
  sched.sort((a, b) => a.at - b.at);
  if (ev.all.length || sched.length) {
    digBody.appendChild(digEl("h4", null, "Schedule"));
    for (const e of ev.all) { const r = digRowEl(e.title, "All day", { sub: e.cal || "" }); const dot = digEl("span", "dg-ev"); dot.style.setProperty("--evc", e.color); r.querySelector(".dg-t").prepend(dot); digBody.appendChild(r); }
    for (const x of sched) digBody.appendChild(x.el());
  }
  const loose = open.filter((n) => !timeBlockOf(n));
  digBody.appendChild(digEl("h4", null, "Tasks"));
  if (!loose.length) digBody.appendChild(digEl("div", "empty", sched.length ? "Nothing else planned." : "Nothing planned."));
  for (const n of loose) { const tm = parseTime(plain(n.name)), est = estOf(n), pr = prioOf(n); digBody.appendChild(digRowEl(digText(n.name), tm ? "🔔 " + fmtTime(tm.h, tm.mi) : "", { sub: [pr ? "P" + pr : "", est ? fmtMins(est) : ""].filter(Boolean).join(" · ") })); }
  if (groups.length) {
    digBody.appendChild(digEl("h4", null, "Groups"));
    for (const g of groups) { digBody.appendChild(digEl("div", "dg-path", digText(g.b.name) + ` (${g.open.length})`)); for (const t of g.open) digBody.appendChild(digRowEl(digText(t.name), "")); }
  }
  if (late.length) {
    digBody.appendChild(digEl("h4", null, `Past due (${late.length})`));
    for (const it of late) digBody.appendChild(digRowEl(digText(it.n.name), dayLabel(it.k), { sub: it.g ? "in " + digText(it.g.name) : "" }));
  }
  if (done.length) {
    digBody.appendChild(digEl("h4", null, `Done (${done.length})`));
    for (const n of done) digBody.appendChild(digRowEl(digText(n.name), "", { done: true }));
  }
  digInfo.textContent = CAL.on ? "" : "Calendar events show here when a calendar is set up (Settings > Calendar).";
}
// word-by-word differences between two texts, as <del>/<ins>
function digDiff(a, b) {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/), frag = document.createDocumentFragment();
  if (A.length * B.length > 250000) { frag.appendChild(digEl("del", null, a)); frag.append(" "); frag.appendChild(digEl("ins", null, b)); return frag; }
  const L = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0;
  const put = (tag, t) => { if (!t) return; const last = frag.lastChild; if (tag && last && last.nodeName.toLowerCase() === tag) last.textContent += t; else if (tag) frag.appendChild(digEl(tag, null, t)); else frag.append(t); };
  while (i < A.length && j < B.length) { if (A[i] === B[j]) { put(null, A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) put("del", A[i++]); else put("ins", B[j++]); }
  while (i < A.length) put("del", A[i++]); while (j < B.length) put("ins", B[j++]);
  return frag;
}
const DIG_KIND = { added: "Added", edited: "Changed", completed: "Completed", uncompleted: "Not done", deleted: "Deleted", moved: "Moved here" };
function digOpenLine(id) {
  const dv = window.wbOutline && window.wbOutline.autoColumns, sw = document.querySelector(".olswitch");
  if (!dv || (sw && sw.hidden)) { showToast("Turn on Document view (Settings > Document view) to open lines from here."); return; }
  closeDig(); dv.open(); dv.choose(id);
}
// the changed lines under their paths (Daily update; Your week's "view" with kind = only that kind of change)
function digGroups(groups, kind) {
  let any = false;
  for (const g of groups) {
    const items = kind ? g.items.filter((it) => it.kinds.includes(kind)) : g.items;
    if (!items.length) continue;
    any = true;
    digBody.appendChild(digEl("div", "dg-path", g.path.length ? g.path.map((p) => p.name).join(" › ") : "Top level"));
    for (const it of items) {
      const del = it.kinds.includes("deleted"), row = digEl("div", "dg-row" + (del ? " dg-del" : it.kinds.includes("completed") ? " dg-done" : ""));
      const t = digEl("span", "dg-t");
      const name = digText(it.name);
      if (it.kinds.includes("edited") && it.oldName != null && it.oldName !== it.name) t.appendChild(digDiff(digText(it.oldName), name));
      else t.textContent = name;
      if (del && it.inside) { t.append(" "); t.appendChild(digEl("span", "dg-sub", `and ${it.inside} line${it.inside === 1 ? "" : "s"} inside`)); }
      if (!del) { t.classList.add("dg-link"); t.title = "Open this line in Document view"; t.tabIndex = 0; t.onclick = () => digOpenLine(it.id); t.onkeydown = (e) => { if (e.key === "Enter") digOpenLine(it.id); }; }
      row.appendChild(t);
      for (const kd of it.kinds) row.appendChild(digEl("span", "dg-tag " + kd, DIG_KIND[kd] || kd));
      digBody.appendChild(row);
      const oldNote = plain(it.oldNote || ""), newNote = plain(it.note || "");
      if (it.kinds.includes("edited") && it.oldNote != null && oldNote !== newNote) { const nt = digEl("div", "dg-note"); nt.appendChild(digDiff(oldNote, newNote)); digBody.appendChild(nt); }
      else if (newNote && (it.kinds.includes("added") || del)) digBody.appendChild(digEl("div", "dg-note", newNote.length > 300 ? newNote.slice(0, 299) + "…" : newNote));
    }
  }
  if (!any) digBody.appendChild(digEl("div", "empty", "Nothing changed."));
}
async function digWeek(k, seq, kind) {
  const r = await api("/standalone/week?start=" + k);
  if (seq !== digSeq) return;
  digBody.textContent = "";
  const short = (d) => keyToDate(d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  if (r.none) { digBody.appendChild(digEl("div", "empty", r.none)); return; }
  if (kind) {
    const back = digEl("button", "mini", "\u2190 The week"); back.type = "button"; back.onclick = () => digWeek(k, ++digSeq);
    digBody.appendChild(back);
    digBody.appendChild(digEl("h4", null, `${DIG_WEEK_LABEL[kind]} · ${short(r.start)} – ${short(r.end)}`));
    digGroups(r.groups || [], kind);
    return;
  }
  const lead = digEl("p", "dg-lead");
  lead.append(r.weeksUsed ? `You've used Week Board for ${r.weeksUsed} week${r.weeksUsed === 1 ? "" : "s"}. ` : "");
  lead.appendChild(digEl("b", null, `${short(r.start)} – ${short(r.end)}`));
  digBody.appendChild(lead);
  if (r.counts) {
    for (const kd of ["added", "edited", "completed", "deleted", "moved"]) {
      const row = digEl("div", "dg-stat"); row.appendChild(digEl("b", null, DIG_WEEK_LABEL[kd] + ": ")); row.append(String(r.counts[kd]));
      if (r.counts[kd]) { const v = digEl("a", "dg-view", "view"); v.href = "#"; v.onclick = (e) => { e.preventDefault(); digWeek(k, ++digSeq, kd); }; row.append(" "); row.appendChild(v); }
      digBody.appendChild(row);
    }
  } else digBody.appendChild(digEl("div", "empty", r.none || "There's no copy of the outline from before this week, so its changes can't be counted."));
  const tot = digEl("div", "dg-stat"); tot.appendChild(digEl("b", null, "Total lines: ")); tot.append(r.totalLines.toLocaleString()); digBody.appendChild(tot);
  digBody.appendChild(digEl("h4", null, "Busiest days"));
  const max = Math.max(1, ...r.days.map((d) => d.total || 0));
  for (const d of r.days) {
    const row = digEl("div", "dg-bar");
    { const dd = keyToDate(d.day); row.appendChild(digEl("span", "dg-bday", dd.toLocaleDateString(undefined, { weekday: "short" }) + " " + dd.getDate())); }
    const track = digEl("span", "dg-btrack"), fill = digEl("span", "dg-bfill"); fill.style.width = (d.total ? Math.max(2, (d.total / max) * 100) : 0) + "%"; track.appendChild(fill); row.appendChild(track);
    row.appendChild(digEl("span", "dg-bnum", d.future ? "" : d.total == null ? "–" : String(d.total)));
    if (d.total) { row.classList.add("dg-link"); row.title = "Show that day's changes"; row.onclick = () => { digMode = "daily"; document.getElementById("digTitle").textContent = "Daily update"; digKey = d.day; digLoad(); }; }
    digBody.appendChild(row);
  }
  digInfo.textContent = r.approx ? "Some of this week is from backups (no start-of-day copy), so changes near midnight can land on the next day." : r.to && r.to.source === "now" ? "So far this week." : "";
}
const DIG_WEEK_LABEL = { added: "Lines created", edited: "Lines changed", completed: "Lines completed", deleted: "Lines deleted", moved: "Lines moved" };
async function digDaily(k, seq) {
  const r = await api("/standalone/changes?day=" + k);
  if (seq !== digSeq) return;
  digBody.textContent = "";
  if (r.none) { digBody.appendChild(digEl("div", "empty", r.none)); return; }
  const c = r.counts, n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
  const parts = [n(c.added, "addition", "additions"), n(c.edited, "edit", "edits"), n(c.completed, "completion", "completions"), n(c.deleted, "deletion", "deletions")];
  if (c.moved) parts.push(n(c.moved, "move", "moves")); if (c.uncompleted) parts.push(n(c.uncompleted, "task marked not done", "tasks marked not done"));
  const lead = digEl("p", "dg-lead"); lead.append("On "); lead.appendChild(digEl("b", null, digLong(k))); lead.append(" there were " + parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1] + " in your outline.");
  digBody.appendChild(lead);
  digGroups(r.groups);
  const t = (x) => new Date(x.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  digInfo.textContent = r.approx ? `Compared the backups from ${t(r.from)} and ${r.to.source === "now" ? "now" : t(r.to)} (no start-of-day copy for this day).` : r.to.source === "now" ? "So far today." : "";
}
document.getElementById("digCopy").onclick = async (e) => {
  const btn = e.currentTarget, title = document.getElementById("digTitle").textContent;
  try { await navigator.clipboard.writeText(title + "\n\n" + digBody.innerText); btn.textContent = "Copied ✓"; } catch (err) { btn.textContent = "Copy failed"; }
  setTimeout(() => { btn.textContent = "Copy as text"; }, 1600);
};
document.getElementById("digSave").onclick = () => {
  const title = `${document.getElementById("digTitle").textContent} – ${digLong(digKey)}`;
  const css = "body{font:15px/1.5 Segoe UI,system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#1d2330}h1{font-size:20px}h4{margin:18px 0 6px;font-size:13px;color:#667085}.dg-path{margin:14px 0 4px;font-size:12px;color:#667085}.dg-row{display:flex;gap:8px;padding:3px 0 3px 8px}.dg-t{flex:1}.dg-when{width:92px;color:#667085;font-size:12px}.dg-sub{color:#667085;font-size:12px}.dg-note{padding:0 0 4px 24px;color:#667085;font-size:13px;white-space:pre-wrap}.dg-tag{font-size:11px;padding:0 6px;border-radius:9px;background:#eef0f4;color:#4a5363}.dg-tag.added{background:#d7f5e5;color:#11744a}.dg-tag.deleted{background:#fde0e0;color:#b3261e}.dg-done .dg-t,.dg-del .dg-t{text-decoration:line-through;color:#667085}ins{background:#d7f5e5;color:#11744a;text-decoration:none}del{background:#fde0e0;color:#b3261e}.dg-ev{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:var(--evc,#4285f4)}.empty{color:#667085}";
  const body = digBody.cloneNode(true); body.querySelectorAll("[onclick],[tabindex],[title]").forEach((x) => { x.removeAttribute("tabindex"); x.removeAttribute("title"); });
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeMarkup(title)}</title><style>${css}</style></head><body><h1>${escapeMarkup(title)}</h1>${body.innerHTML}</body></html>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = (digMode === "today" ? "today-digest-" : "daily-update-") + digKey + ".html";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
repEnc.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); repEnc.click(); } });
document.getElementById("encClose").onclick = closeEnc;
encModal.addEventListener("click", (e) => { if (e.target === encModal) closeEnc(); });
document.getElementById("encRefresh").onclick = async (e) => { e.currentTarget.disabled = true; await loadEnc(true); e.currentTarget.disabled = false; };
document.getElementById("encCopy").onclick = async (e) => {
  const lines = [`Encrypted items (${encHits.length})`];
  for (const g of encGroups()) { lines.push("", `${g.k} (${g.hits.length})`); for (const h of g.hits) lines.push("- " + (h.name || "(empty)") + (h.inNote ? "  [note: " + h.note + "]" : "")); }
  const text = lines.join("\n"), btn = e.currentTarget, old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied ✓"; }
  catch (err) { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); btn.textContent = "Copied ✓"; } catch (e2) { btn.textContent = "Copy failed"; } ta.remove(); }
  setTimeout(() => { btn.textContent = old; }, 1800);
};

