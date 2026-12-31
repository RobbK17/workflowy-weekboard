/* ---------- Review week: what got done, what slipped, and where the open tasks go ----------
   It fills the page, like Plan day and Panes. Choices are only kept here, for as many weeks as you look at, until Save changes
   saves them all together with one Undo. */
const rv$ = (id) => document.getElementById(id);
let rvWeek = "", rvItems = [], rvDone = [], rvMoves = {}, rvTok = 0, rvBusy = false, rvState = "";
const rvDec = new Map(), rvPick = new Map();                  // task id -> a day key, "inbox", "drop" or "done"; and the task it is about (it can be from another week)
const rvNotes = new Map(), rvJust = new Map();               // week -> its note, not saved yet; task id -> what was ticked off here (the server's own list can be a minute behind)
function rvIsOpen() { return document.body.classList.contains("rv"); }
const rvToday = () => key(todayDate()), rvEnd = () => addDayKey(rvWeek, 6), rvMon = (k) => addDayKey(k, -((keyToDate(k).getDay() + 6) % 7));
// The week open tasks go to: the one after the week you look at, but never one that is over (its working days)
const rvTo = () => { const t = rvToday(), a = addDayKey(rvWeek, 7), now = addDayKey(rvMon(t), 4) >= t ? rvMon(t) : addDayKey(rvMon(t), 7); return a > now ? a : now; };
const rvDays = () => [0, 1, 2, 3, 4, 5, 6].map((i) => addDayKey(rvTo(), i)), rvToName = () => (rvTo() === rvMon(rvToday()) ? "This week" : "Next week");
const DROPPED = /(^|\s)#dropped(?![\p{L}\p{N}_-])/iu;
function rvCollect() {                                       // the open tasks of the week (from Friday on, today's too), then older ones as far as Past due looks back
  const t = rvToday(), late = new Date().getDay(), end = rvEnd(), keys = [...new Set([...planPastKeys(t), ...[0, 1, 2, 3, 4, 5, 6].map((i) => addDayKey(rvWeek, i))])].filter((k) => k <= end && (k < t || (k === t && (late === 5 || late === 6 || late === 0))));
  const inWeek = keys.filter((k) => k >= rvWeek).sort(), older = keys.filter((k) => k < rvWeek).sort().reverse(), out = [], seen = new Set();
  const add = (n, k, b) => { const o = mirrorOrigin(n) || n.id; if (n.completedAt || n.pending || BLK_RE.test(plain(n.name)) || seen.has(o)) return; seen.add(o); out.push({ n, k, b }); };
  for (const k of [...inWeek, ...older]) { for (const n of cache[k] || []) add(n, k, null); if (prefs.nested !== "off") for (const b of dayBullets[k] || []) for (const n of (nest[b.id] && nest[b.id].todos) || []) add(n, k, b); }
  return out;
}
async function rvLoad() {
  const tok = ++rvTok, t = rvToday(); rvState = "Reading your week…"; rvItems = []; rvDone = []; rvDraw();
  const need = [...new Set([...planPastKeys(t), ...[0, 1, 2, 3, 4, 5, 6].map((i) => addDayKey(rvWeek, i)), ...rvDays()])], from = keyToDate(rvWeek).getTime() / 1000, to = keyToDate(addDayKey(rvWeek, 7)).getTime() / 1000;
  const [err, done, moved] = await Promise.all([loadMany(need), api(`/done?from=${from}&to=${to}`).catch((e) => ({ error: e.message })), api("/moves").catch(() => null)]);
  if (tok !== rvTok) return;
  let failed = err || done.error || "";
  if (prefs.nested !== "off") await Promise.all(need.flatMap((k) => dayBullets[k] || []).filter((b) => !nest[b.id]).map((b) => gate(() => reloadBullet(b.id)).catch((e) => { failed = failed || e.message; })));
  if (tok !== rvTok) return;
  rvMoves = (moved && moved.moves) || {}; for (const [id, h] of rvJust) if (Date.now() - h.at > 180000) rvJust.delete(id);
  const hits = (done.hits || []).filter((h) => !rvJust.has(h.id)).concat([...rvJust.values()].filter((h) => h.completedAt >= from && h.completedAt < to));
  rvDone = hits.filter((h) => h.todo && !DROPPED.test(h.name) && !BLK_RE.test(h.name)); rvItems = rvCollect(); rvPrune();
  rvState = failed ? "Some of it couldn't be read: " + failed : ""; rvDraw();
}
// Choices about tasks that are done, gone or moved meanwhile are dropped; the others get the task as it reads now
function rvPrune() {
  for (const [id, x] of rvPick) { const list = x.b ? (nest[x.b.id] || {}).todos : cache[x.k]; if (!list) continue; const n = list.find((y) => y.id === id); if (n && !n.completedAt) x.n = n; else { rvPick.delete(id); rvDec.delete(id); } }
}
function rvSync() {                                          // the board read something new (or an Undo ran): show it here too
  const a = document.activeElement; if (rvBusy || rvState || (a && a.tagName === "SELECT" && rv$("rvSlip").contains(a))) return;
  rvItems = rvCollect(); rvPrune(); rvDraw();
}
function rvLoadOf(k) {                                       // how full a day will be with the choices made in every week
  let mins = estFor(k).mins, n = openCount(k);
  for (const [id, x] of rvPick) { const d = rvDec.get(id); if (x.k === k) { mins -= estOf(x.n); n--; } if (d === k) { mins += estOf(x.n); n++; } }
  return { mins: Math.max(0, mins), n: Math.max(0, n) };
}
function rvBest(x) {                                         // the first weekday of that week with room for it, else the emptiest
  const t = rvToday(), days = rvDays().slice(0, 5).filter((k) => k >= t); if (!days.length) return addDayKey(t, 1);
  if (!planHours) return days[0];
  const w = days.map((k) => ({ k, m: rvLoadOf(k).mins })); return (w.find((y) => y.m + estOf(x.n) <= planHours * 60) || w.sort((a, b) => a.m - b.m)[0]).k;
}
function rvBar(label, val, max, cls, text) { const r = document.createElement("div"), a = document.createElement("span"), b = document.createElement("div"), f = document.createElement("div"), c = document.createElement("span"); r.className = "rvd"; b.className = "mbar" + cls; f.style.width = (max ? Math.min(100, Math.round((val / max) * 100)) : 0) + "%"; b.appendChild(f); a.textContent = label; c.textContent = text; r.append(a, b, c); return r; }
function rvDraw() {
  const t = rvToday(), fmt = (k) => keyToDate(k).toLocaleDateString(undefined, { month: "short", day: "numeric" }), nm = (s) => dropRepeat(dropMeta(maskTokens(s))) || "(empty)", empty = (el, s) => { const d = document.createElement("div"); d.className = "rvli"; d.style.color = "var(--muted)"; d.textContent = s; el.appendChild(d); };
  const held = document.activeElement && rv$("rvSlip").contains(document.activeElement) ? [document.activeElement.closest("[data-rv]").dataset.rv, document.activeElement.dataset.a] : null, top = rv$("rvSlip").scrollTop;
  rv$("rvRange").textContent = `${fmt(rvWeek)} – ${fmt(rvEnd())}`; rv$("rvNext").disabled = rvBusy || addDayKey(rvWeek, 7) > t; rv$("rvPrev").disabled = rv$("rvRefresh").disabled = rvBusy;
  const per = [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = addDayKey(rvWeek, i); return { k, n: rvDone.filter((h) => key(new Date(h.completedAt * 1000)) === k).length }; }), max = Math.max(1, ...per.map((x) => x.n)), mins = rvDone.reduce((s, h) => s + parseEst(h.name), 0);
  rv$("rvDoneSum").textContent = rvState && !rvDone.length ? "" : `${rvDone.length} task${rvDone.length === 1 ? "" : "s"}` + (mins ? ` · ${fmtMins(mins)}` : "");
  rv$("rvDays").textContent = ""; per.forEach((x, i) => { if (i < 5 || x.n) rv$("rvDays").appendChild(rvBar(DAY_NAMES[keyToDate(x.k).getDay()], x.n, max, "", String(x.n))); });
  rv$("rvDone").textContent = ""; for (const h of rvDone.slice(0, 100)) { const d = document.createElement("div"); d.className = "rvli"; d.textContent = "✓ " + nm(h.name); rv$("rvDone").appendChild(d); } if (rvDone.length > 100) empty(rv$("rvDone"), `+ ${rvDone.length - 100} more in Reports › Completed tasks`); if (!rvDone.length) empty(rv$("rvDone"), rvState || "Nothing was completed this week.");
  const box = rv$("rvSlip"); box.textContent = ""; rv$("rvSlipSum").textContent = `${rvItems.length} open`;
  for (const x of rvItems) {
    const id = x.n.id, dec = rvDec.get(id), r = document.createElement("div"), s = document.createElement("span"), a = document.createElement("div"), tag = (c, w, more) => { const g = document.createElement("span"); g.className = "tg" + (w ? " warn" : "") + (more || ""); icoText(g, c); s.appendChild(g); };
    r.className = "rvli"; r.dataset.rv = id; s.className = "nm"; a.className = "rvact"; s.textContent = nm(shownName(x.n.name));
    const days = Math.round((keyToDate(t) - keyToDate(x.k)) / 864e5), rp = parseRepeat(plain(x.n.name));
    tag(x.k === t ? "Today" : x.k >= rvWeek ? DAY_NAMES[keyToDate(x.k).getDay()] : days < 14 ? `${days} days late` : `${Math.floor(days / 7)} weeks late`, x.k < rvWeek); if (estOf(x.n)) tag(fmtMins(estOf(x.n))); if (prioOf(x.n)) tag("P" + prioOf(x.n), prioOf(x.n) === 1, " tgp" + prioOf(x.n)); if (rp) tag("🔁 " + repeatLabel(rp), false, " tgrep"); if (x.b) tag(shownVisible(x.b.name).slice(0, 30)); if (rvMoves[id] >= 2) tag(`moved ${rvMoves[id]} times`, rvMoves[id] >= 3);
    const set = (v) => { if (rvDec.get(id) === v || v === "") { rvDec.delete(id); rvPick.delete(id); } else { rvDec.set(id, v); rvPick.set(id, x); } rvDraw(); };
    if (dec && dec !== "drop" && dec !== "done") {
      const sel = document.createElement("select"); sel.dataset.a = "to"; sel.setAttribute("aria-label", "Move to");
      const opts = [["", "Not decided"], [t, "Today"], [addDayKey(t, 1), "Tomorrow"], ...rvDays().filter((k) => k > addDayKey(t, 1)).map((k) => [k, dayLabel(k)])]; if (inboxNode) opts.push(["inbox", inboxNode.name || "Inbox"]); if (!opts.some((o) => o[0] === dec)) opts.push([dec, dayLabel(dec)]);
      for (const [v, l] of opts) { const o = document.createElement("option"); o.value = v; o.textContent = l; sel.appendChild(o); } sel.value = dec; sel.onchange = () => { const v = sel.value; sel.blur(); rvDec.delete(id); set(v); }; a.appendChild(sel);
    } else { const b = document.createElement("button"); b.type = "button"; b.dataset.a = "to"; b.textContent = rvToName(); b.title = `Move it to a day ${rvToName().toLowerCase()}`; b.onclick = () => set(rvBest(x)); a.appendChild(b); }
    for (const [v, l, ti] of [["drop", "Drop", "Tick it off with the tag #dropped. Nothing is deleted."], ["done", "Done", "It was done: tick it off"]]) { const b = document.createElement("button"); b.type = "button"; b.dataset.a = v; b.textContent = l; b.title = ti; b.setAttribute("aria-pressed", String(dec === v)); b.onclick = () => set(v); a.appendChild(b); }
    r.append(s, a); box.appendChild(r);
  }
  if (rvBusy) for (const el of box.querySelectorAll("button, select")) el.disabled = true;      // a choice made while saving would be lost
  if (!rvItems.length) empty(box, rvState || "Nothing slipped. 🎉");
  const w = rvDays().map((k) => ({ k, ...rvLoadOf(k) })), cap = planHours * 60, m = cap || Math.max(1, ...w.map((x) => x.n)), sum = w.reduce((s, x) => s + x.mins, 0);
  rv$("rvPlanHead").textContent = rvToName(); rv$("rvNextSum").textContent = sum ? `${fmtMins(sum)} planned` : ""; rv$("rvPlan").textContent = "";
  w.forEach((x, i) => { if (i < 5 || x.n) rv$("rvPlan").appendChild(rvBar(DAY_NAMES[keyToDate(x.k).getDay()], cap ? x.mins : x.n, m, cap ? (x.mins > cap ? " over" : x.mins >= cap * 0.9 ? " warn" : "") : "", cap ? (x.mins ? fmtMins(x.mins) : "–") : x.n ? `${x.n} task${x.n === 1 ? "" : "s"}` : "–")); });
  const here = rvItems.filter((x) => rvDec.has(x.n.id)).length, away = rvDec.size - here;
  rv$("rvCount").textContent = [rvItems.length && `${here} of ${rvItems.length} decided`, away && `${away} in other weeks`].filter(Boolean).join(" · "); rvGoText();
  rv$("rvInfo").textContent = rvState || "Nothing changes until you save."; rv$("rvInfo").classList.toggle("bad", /^(Not|Some)/.test(rvState)); rv$("rvNote").disabled = rvBusy || wf.notes === false; if (wf.notes === false) rv$("rvNote").placeholder = "Notes are off in Settings › Features.";
  box.scrollTop = top; if (held) { const el = [...box.querySelectorAll("[data-rv]")].find((e) => e.dataset.rv === held[0]), f = el && el.querySelector(`[data-a="${held[1]}"]`); if (f) f.focus(); }
}
function rvGoText() {                                        // the button says how much it will save
  const n = rvUnsaved(), b = rv$("rvGo");
  b.disabled = rvBusy || !n; b.textContent = rvBusy ? "Saving…" : n ? `Save ${n} change${n === 1 ? "" : "s"}` : "Save changes";
}
const rvUnsaved = () => rvDec.size + [...rvNotes.values()].filter((x) => x.trim()).length;
rv$("rvNote").addEventListener("input", () => { rvNotes.set(rvWeek, rv$("rvNote").value); rvGoText(); });
function rvRemember() { try { if (rvIsOpen()) sessionStorage.setItem("rvOn", rvWeek); else sessionStorage.removeItem("rvOn"); } catch (e) {} }      // for this browser tab, like Plan day
function rvOpen(week) {
  if (rvIsOpen()) return;
  if (selMode) setSelMode(false);                               // the selected tasks are out of sight now
  if (planMode) setPlanMode(false);
  if (kbIsOpen()) kbClose();
  const t = rvToday(), d = todayDate().getDay(); rvWeek = week || (d === 1 || d === 2 ? addDayKey(rvMon(t), -7) : rvMon(t));      // on Monday and Tuesday: the week that just ended
  rvDec.clear(); rvPick.clear(); rvNotes.clear(); rv$("rvNote").value = "";
  document.body.classList.add("rv"); rv$("rvBtn").classList.add("on"); rv$("rvBtn").setAttribute("aria-pressed", "true"); rvRemember(); rvLoad();
}
function rvLeave() {                                         // back to the board, or on to Plan day or Panes; false: stay, there are choices that aren't saved
  if (!rvIsOpen()) return true;
  if (rvBusy) return false;
  const n = rvUnsaved(); if (n && !window.confirm(`Leave without saving ${n === 1 ? "your change" : `your ${n} changes`}?`)) return false;
  rvTok++; rvState = ""; document.body.classList.remove("rv"); rv$("rvBtn").classList.remove("on"); rv$("rvBtn").setAttribute("aria-pressed", "false"); rvRemember(); render(); return true;
}
function rvGoTo(n) { if (rvBusy) return; rvWeek = addDayKey(rvWeek, n); rv$("rvNote").value = rvNotes.get(rvWeek) || ""; rvRemember(); rvLoad(); }      // choices and notes of the other weeks are kept
rv$("rvPrev").onclick = () => rvGoTo(-7); rv$("rvNext").onclick = () => rvGoTo(7); rv$("rvRefresh").onclick = () => { if (!rvBusy) rvLoad(); };
rv$("rvBtn").onclick = () => { if (rvIsOpen()) rvLeave(); else rvOpen(); }; rv$("rvBack").onclick = () => rvLeave();
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !rvIsOpen() || document.querySelector(".modal:not([hidden])") || !reportsPop.hidden) return;
  const a = document.activeElement; if (a && rv$("review").contains(a) && /^(TEXTAREA|SELECT)$/.test(a.tagName)) { a.blur(); return; }
  rvLeave();
}, true);
setTimeout(() => { try { const w = sessionStorage.getItem("rvOn"); if (w && ISO_DAY.test(w) && !planMode && !kbIsOpen()) rvOpen(rvMon(w)); } catch (e) { /* the board opens instead */ } }, 0);
async function rvTick(list, drop) {                          // completes them, a dropped one with its tag; words changed elsewhere meanwhile are kept
  const untag = async (x) => { const now = await liveName(x.n); await patient(() => call("POST", `/nodes/${x.n.id}`, { name: now.replace(DROPPED, "") })); x.tagged = false; };
  const r = await eachItem(list, async (x) => {
    if (drop) { const now = await liveName(x.n); if (!DROPPED.test(plain(now))) { await patient(() => call("POST", `/nodes/${x.n.id}`, { name: `${now} #dropped` })); x.tagged = true; } }
    try { await patient(() => call("POST", `/nodes/${x.n.id}/complete`)); }
    catch (e) { if (x.tagged) try { await untag(x); } catch (e2) { e.message += ` (“${shortName(x.n)}” is still open, with the tag #dropped)`; } throw e; }      // not ticked off: not dropped either
  }, (go) => go()), done = r.done, par = (x) => (x.b ? x.b.id : x.k);
  for (const x of done) rvJust.set(x.n.id, { id: x.n.id, name: x.n.name + (drop ? " #dropped" : ""), todo: true, completedAt: Date.now() / 1000, at: Date.now() });
  pushUndo("Review", async () => {
    for (const x of done) if (!x.back) { await patient(() => call("POST", `/nodes/${x.n.id}/uncomplete`)); if (x.tagged) await untag(x); x.back = true; rvJust.set(x.n.id, { id: x.n.id, name: "", todo: false, completedAt: 0, at: Date.now() }); }
    await reloadParents(done.map(par));
  });
  await reloadParents(list.map(par)); if (r.failed) throw partly(drop ? "Dropped" : "Completed", r, list.length);
}
rv$("rvGo").onclick = async () => {
  if (rvBusy) return;
  const notes = [...rvNotes].map(([week, x]) => ({ week, text: x.replace(/\s+/g, " ").trim() })).filter((x) => x.text), pick = (f) => [...rvPick].filter(([id]) => f(rvDec.get(id))).map(([, x]) => ({ ...x }));
  if (!rvUnsaved()) return;
  rvBusy = true; rvDraw();
  const before = new Set(undoStack), drop = pick((d) => d === "drop"), done = pick((d) => d === "done"), move = pick((d) => d !== "drop" && d !== "done"), to = new Map(); let ok = true;
  for (const x of move) { const d = rvDec.get(x.n.id), p = d === "inbox" && inboxNode ? inboxNode.id : d; if (!to.has(p)) to.set(p, []); to.get(p).push({ id: x.n.id, from: x.b ? x.b.id : x.k, name: shortName(x.n) }); }
  await act(async () => {
    ok = false;
    for (const [day, list] of to) await moveMany(list, day);
    if (drop.length) await rvTick(drop, true);
    if (done.length) await rvTick(done, false);
    if (wf.notes !== false) for (const { week, text } of notes) {
      const day = addDayKey(week, 6) < rvToday() ? addDayKey(week, 4) : rvToday(), r = await call("POST", "/nodes", { parent_id: day, name: `${typedText("Week review: " + text)} !alld`, layoutMode: "bullets", position: "bottom" });
      rvNotes.delete(week); if (week === rvWeek) rv$("rvNote").value = "";
      if (r && r.item_id) pushUndo("Review note", async () => { await call("DELETE", `/nodes/${r.item_id}`); await loadDay(day); await loadNotes([day]); }); await loadDay(day); await loadNotes([day]);
    }
    ok = true;
  });
  const mine = undoStack.filter((u) => !before.has(u));                       // everything above becomes one Undo
  if (mine.length) {
    for (const u of mine) undoStack.splice(undoStack.indexOf(u), 1);
    const what = [move.length && `${move.length} moved`, drop.length && `${drop.length} dropped`, done.length && `${done.length} done`, notes.length && (notes.length > 1 ? `${notes.length} notes added` : "note added")].filter(Boolean).join(", ");
    pushUndo(ok ? `Review saved: ${what}` : "Part of the review was saved", async () => { while (mine.length) { await mine[mine.length - 1].run(); mine.pop(); } if (rvIsOpen() && !rvBusy) await rvLoad(); });
  }
  const why = ok ? "" : (document.querySelector("#error .errt") || {}).textContent || "WorkFlowy didn't answer.";
  rvBusy = false; if (ok) { rvDec.clear(); rvPick.clear(); }
  await rvLoad();                                               // still here, for the next week
  if (!ok) { rvState = "Not everything was saved: " + why; rvDraw(); }
};
