/* ---------- Calendar agenda: read-only meetings and free time from an iCal feed ----------
   The server reads the feed (the desktop board's Settings > Calendar) and answers /calendar with events. Nothing is written back
   to the calendar or into WorkFlowy. The agenda sits under the day's notes: a summary line, all-day events, and (opened) the day in time order. */
let calShow = store.get("m.cal", "1") === "1", calAgendaOpen = store.get("m.calOpen", "0") === "1";
const CAL = { on: false, status: "unknown", hours: null, cals: [], days: {}, loaded: {}, error: "", pending: new Set(), offUntil: 0 };
const CAL_STALE_MS = 10 * 60 * 1000;
function calHours() {                                      // the server's hours (shared with the desktop and the assistant); this phone's own copy until they arrive
  if (CAL.hours && CAL.hours.to > CAL.hours.from) return [CAL.hours.from, CAL.hours.to];
  let a = 8, b = 18; const x = parseInt(store.get("m.calFrom", "8"), 10), y = parseInt(store.get("m.calTo", "18"), 10);
  if (x >= 0 && x < 24) a = x; if (y > 0 && y <= 24) b = y;
  return b > a ? [a, b] : [8, 18];
}
const calTime = (m) => { const h = Math.floor(m / 60) % 24, mi = m % 60; return (h % 12 || 12) + (mi ? ":" + pad(mi) : "") + (h < 12 ? " AM" : " PM"); };
const calAddDay = (k, n) => key(addDays(keyToDate(k), n));
async function calEnsure(keys, done, force) {             // fetch the days that are missing or older than ten minutes, then call done
  if (!force && Date.now() < CAL.offUntil) return;
  if (usingCache || navigator.onLine === false) return;   // the saved copy has no calendar
  const need = keys.filter((k) => force || !CAL.loaded[k] || Date.now() - CAL.loaded[k] > CAL_STALE_MS);
  if (!need.length) return;
  need.sort(); const from = need[0]; let to = need[need.length - 1];
  if ((keyToDate(to) - keyToDate(from)) / 864e5 > 60) to = calAddDay(from, 60);
  const id = from + ">" + to; if (CAL.pending.has(id)) return;
  CAL.pending.add(id);
  try {
    const j = await getJson(`/calendar?from=${from}&to=${to}${force ? "&refresh=1" : ""}`);
    CAL.cals = j.calendars || []; if (j.hours) { if (!CAL.hours || CAL.hours.from !== j.hours.from || CAL.hours.to !== j.hours.to) { CAL.hours = j.hours; store.set("m.calFrom", String(j.hours.from)); store.set("m.calTo", String(j.hours.to)); } }
    CAL.status = j.on ? "on" : "off";
    if (!j.on) { CAL.on = false; CAL.days = {}; CAL.loaded = {}; CAL.offUntil = Date.now() + 5 * 60 * 1000; CAL.error = ""; }
    else { CAL.on = true; CAL.offUntil = 0; calBuild(j.events || [], from, to); const bad = CAL.cals.filter((c) => !c.ok); CAL.error = bad.length ? bad.map((c) => c.name + ": " + (c.error || "not loaded yet")).join("; ") : ""; }
  } catch (e) {
    CAL.error = e.message || "couldn't reach the server"; for (const k of need) CAL.loaded[k] = Date.now() - CAL_STALE_MS + 60000;       // try again in a minute
  } finally { CAL.pending.delete(id); }
  if (done) done();
}
async function calProbe() {                              // does this server have a calendar? "on", "off" (none added yet), "old" (a server without /calendar) or "error"
  try {
    const k = key(today()), res = await fetch(`/calendar?from=${k}&to=${k}`);
    if (res.status === 401) return CAL.status;
    if (!res.ok) CAL.status = res.status === 404 ? "old" : "error";
    else { const j = await res.json().catch(() => null); CAL.status = j && typeof j === "object" ? (j.on ? "on" : "off") : "old"; if (j && j.hours && !CAL.hours) CAL.hours = j.hours; }
  } catch (e) { CAL.status = "error"; }
  return CAL.status;
}
setInterval(() => { if (!document.hidden && CAL.on && calShow && view === "day") calEnsure(weekKeys(), draw); }, 60000);
function dayLoad(k, skipId) {                                     // the day's open tasks: time blocks as [start, end] minutes, and the estimate of the tasks with no time
  const blocks = []; let loose = 0;
  const add = (t, tb) => { if (t.completedAt || t.id === skipId) return; const e = parseEst(plain(t.name)); if (tb !== undefined && tb < 9999) blocks.push([tb, tb + (e || 30)]); else loose += e; };
  for (const e of entriesOf(k)) { if (e.kind === "group") for (const t of e.all) add(t); else add(e.n, e.tb); }
  return { blocks, loose };
}
function calDayFree(k) {                                  // minutes of the counted hours that no meeting or time block of yours takes (from now, for today); null when unknown
  if (!CAL.on || !CAL.loaded[k]) return null;
  const now = new Date(), today0 = key(now); if (k < today0) return null;
  const [a, b] = calHours(); let from = a * 60; const to = b * 60;
  if (k === today0) from = Math.max(from, now.getHours() * 60 + now.getMinutes());
  const d = CAL.days[k] || { all: [], timed: [] }, load = dayLoad(k), n = d.timed.filter((e) => e.busy).length, left = from > a * 60;      // left: part of today's hours has already passed
  if (to <= from) return { free: 0, busy: 0, n, from, to, gaps: [], loose: load.loose, over: k === today0 };       // today's hours are over: no free figure
  if (d.all.some((e) => e.busy)) return { free: 0, busy: to - from, n, from, to, gaps: [], allBusy: true, loose: load.loose, left };
  const iv = [...d.timed.filter((e) => e.busy).map((e) => [e.s, e.e]), ...load.blocks].map(([s, t]) => [Math.max(s, from), Math.min(t, to)]).filter(([s, t]) => t > s).sort((x, y) => x[0] - y[0]);
  let used = 0, last = from; const gaps = [];
  for (const [s, t] of iv) { if (s > last) gaps.push([last, s]); if (t > Math.max(s, last)) { used += t - Math.max(s, last); last = t; } }
  if (last < to) gaps.push([last, to]);
  return { free: to - from - used, busy: used, n, from, to, gaps, loose: load.loose, left };
}
function gapsFor(k, skipId) {                            // free gaps [start, end] (minutes) in the counted hours: no meeting, no open time block (except skipId's); from now for today
  const now = new Date(), today0 = key(now); if (!ISO_DAY.test(k) || k < today0) return [];
  const [a, b] = calHours(); let from = a * 60; const to = b * 60;
  if (k === today0) from = Math.max(from, now.getHours() * 60 + now.getMinutes());
  if (to <= from) return [];
  const d = CAL.on && CAL.loaded[k] ? CAL.days[k] : null;
  if (d && d.all.some((e) => e.busy)) return [];
  const iv = [...(d ? d.timed.filter((e) => e.busy).map((e) => [e.s, e.e]) : []), ...dayLoad(k, skipId).blocks].map(([s, t]) => [Math.max(s, from), Math.min(t, to)]).filter(([s, t]) => t > s).sort((x, y) => x[0] - y[0]);
  const gaps = []; let last = from;
  for (const [s, t] of iv) { if (s > last) gaps.push([last, s]); last = Math.max(last, t); }
  if (last < to) gaps.push([last, to]);
  return gaps.map(([s, t]) => [Math.ceil(s / 5) * 5, t]).filter(([s, t]) => t > s);
}
async function placeTask(n, startMin, mins) {            // writes "^time" (and "~length" when it differs from the task's estimate) into the task, with Undo
  const old = n.name, est = parseEst(plain(old));
  const change = (t) => { const x = withMarker(t, TIME_BLOCK_RE, timeBlockToken(Math.floor(startMin / 60), startMin % 60)); return mins !== (est || 30) ? withMarker(x, EST_RE, estToken(mins)) : x; };
  if (change(old) === old) return;
  try {
    const undo = await markLine(n, change, [TIME_BLOCK_RE, EST_RE]); err(""); draw();
    pushUndo(`Time blocked at ${fmtTime(Math.floor(startMin / 60), startMin % 60)} for ${fmtMins(mins)}`, undo);
  } catch (e) { err(e.message); }
}
function openPlaceInGap(k, gs, ge) {                      // pick one of the day's tasks that has no time to put at the start of this free gap
  const start = Math.ceil(gs / 5) * 5, fit = [], long = [];
  const add = (t) => { if (t.completedAt) return; const m = parseEst(plain(t.name)) || 30; (start + m <= ge ? fit : long).push({ t, m }); };
  for (const e of entriesOf(k)) { if (e.kind === "group") { for (const t of e.all) if (!parseTimeBlock(plain(t.name))) add(t); } else if (e.tb >= 9999) add(e.n); }
  openSheet((s) => {
    head(s, `Place a task at ${calTime(start)}`, `${fmtMins(ge - start)} free, until ${calTime(ge)}`);
    for (const { t, m } of fit) sbtn(s, `${dropMeta(shown(t.name)) || "(untitled)"} · ${fmtMins(m)}${parseEst(plain(t.name)) ? "" : " (no estimate)"}`, () => { closeSheet(); placeTask(t, start, m); });
    if (!fit.length) { const e = document.createElement("div"); e.className = "sub"; e.textContent = long.length ? "None of the day's untimed tasks fit this gap." : "No tasks without a time on this day."; s.appendChild(e); }
    if (long.length) { const e = document.createElement("div"); e.className = "sub"; e.textContent = `${long.length} more ${long.length === 1 ? "is" : "are"} longer than this gap. Use the task's menu, Time block…, to place ${long.length === 1 ? "it" : "them"} anyway.`; s.appendChild(e); }
    const row = document.createElement("div"); row.className = "row"; const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
  });
}
function agendaRows(k, f) {                               // events, timed tasks and free gaps in time order
  const d = CAL.days[k] || { all: [], timed: [] }, rows = [], busy = d.timed.filter((e) => e.busy);
  for (const ev of d.timed) rows.push({ kind: "ev", s: ev.s, e: ev.e, ev });
  for (const e of entriesOf(k)) {
    if (e.kind === "group" || e.tb >= 9999 || (e.n.completedAt && !showDone)) continue;
    const dur = parseEst(plain(e.n.name)) || 30;
    const clash = !e.n.completedAt && busy.some((b) => e.tb < b.e && e.tb + dur > b.s);
    if (clash) rows.push({ kind: "task", s: e.tb, e: e.tb + dur, n: e.n, done: false, clash });      // only a block that overlaps a meeting; the rest are in the list below
  }
  if (f && f.gaps) for (const [s, t] of f.gaps) if (t - s >= 30) rows.push({ kind: "gap", s, e: t });
  const rank = { gap: 0, ev: 1, task: 2 };
  return rows.sort((a, b) => a.s - b.s || rank[a.kind] - rank[b.kind]);
}
function agendaCard(k) {
  if (!calShow || !CAL.on || !CAL.loaded[k]) return null;
  const d = CAL.days[k] || { all: [], timed: [] }, f = calDayFree(k);
  const meet = d.timed.filter((e) => e.busy).length;
  if (!meet && !d.all.length && (!f || (f.over && !f.loose))) return null;           // a past day with nothing on it
  const card = document.createElement("div"); card.className = "agenda" + (calAgendaOpen ? " open" : "");
  const head = document.createElement("button"); head.type = "button"; head.className = "ahead"; head.setAttribute("aria-expanded", calAgendaOpen ? "true" : "false");
  const sum = document.createElement("span"); sum.className = "asum";
  const est = f ? f.loose : 0;
  const soft = d.timed.length - meet;
  sum.append(icoPart("📅"), " " + (meet ? `${meet} meeting${meet === 1 ? "" : "s"}` : soft ? `${soft} event${soft === 1 ? "" : "s"}, none blocking` : "No meetings"));
  if (f && f.over && f.loose) { const t = document.createElement("span"); t.textContent = ` · ${fmtMins(f.loose)} unscheduled`; sum.appendChild(t); }
  if (f && !f.over) { const w = f.left ? "left today" : "free", t = document.createElement("span"); if (est > f.free) t.className = "over"; t.textContent = f.allBusy ? " · Busy all day" : (est ? ` · ${fmtMins(est)} unscheduled · ${fmtMins(f.free)} ${w}` : ` · ${fmtMins(f.free)} ${w}`); sum.appendChild(t); }
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  if (k === key(now)) {
    const cur = d.timed.find((e) => e.busy && e.s <= nowM && e.e > nowM), nxt = d.timed.find((e) => e.busy && e.s > nowM);
    const sm = document.createElement("small");
    if (cur) sm.textContent = `Now: ${cur.title} until ${calTime(cur.e)}`; else if (nxt) sm.textContent = `Next: ${nxt.title} at ${calTime(nxt.s)}`;
    if (sm.textContent) sum.appendChild(sm);
  }
  const car = document.createElement("span"); car.className = "acar"; car.textContent = "›"; car.setAttribute("aria-hidden", "true");
  head.append(sum, car);
  head.onclick = () => { calAgendaOpen = !calAgendaOpen; store.set("m.calOpen", calAgendaOpen ? "1" : "0"); draw(); };
  card.appendChild(head);
  if (d.all.length) { const box = document.createElement("div"); box.className = "alld"; for (const e of d.all) { const c = document.createElement("span"); c.className = "aev" + (e.busy ? "" : " free"); c.style.setProperty("--evc", e.color); c.textContent = e.title; box.appendChild(c); } card.appendChild(box); }
  if (calAgendaOpen) {
    const rows = agendaRows(k, f), box = document.createElement("div"); box.className = "arows";
    for (const r of rows) {
      const row = document.createElement("div"), at = document.createElement("span"), body = document.createElement("span");
      at.className = "at"; body.className = "ab";
      if (r.kind === "gap") { row.className = "arow gap tap"; row.setAttribute("role", "button"); row.tabIndex = 0; row.onclick = () => openPlaceInGap(k, r.s, r.e); row.onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openPlaceInGap(k, r.s, r.e); } }; at.textContent = calTime(r.s); body.textContent = `${fmtMins(r.e - r.s)} free`; body.style.borderLeft = "0"; body.style.paddingLeft = "0"; }
      else if (r.kind === "ev") { row.className = "arow" + (r.ev.busy ? "" : " free"); body.style.setProperty("--evc", r.ev.color); at.textContent = calTime(r.s); body.textContent = r.ev.title; const sm = document.createElement("small"); sm.textContent = `${fmtMins(r.e - r.s)}${r.ev.loc ? " · " + r.ev.loc : ""}${r.ev.cal ? " · " + r.ev.cal : ""}${r.ev.busy ? "" : " · free"}`; body.appendChild(sm); }
      else { row.className = "arow task" + (r.done ? " done" : "") + (r.clash ? " clash" : ""); at.textContent = calTime(r.s); body.textContent = dropMeta(shown(r.n.name)) || "(untitled)"; const sm = document.createElement("small"); sm.textContent = fmtMins(r.e - r.s) + (" · ⚠ overlaps a meeting"); body.appendChild(sm); }
      row.append(at, body); box.appendChild(row);
    }
    if (!rows.length) { const e = document.createElement("div"); e.className = "arow gap"; e.textContent = "No meetings to show."; box.appendChild(e); }
    card.appendChild(box);
  }
  if (CAL.error) { const er = document.createElement("div"); er.className = "aerr"; er.textContent = "Calendar problem: " + CAL.error; card.appendChild(er); }
  return card;
}
