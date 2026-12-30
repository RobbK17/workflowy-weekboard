/* ---------- Plan day: one day in focus, with what you could bring in ---------- */
let planMode = false;
let planDay = key(todayDate());
let planToken = 0, planLoading = false;
let planLimit = 8;
try { const v = localStorage.getItem("planLimit"); if (v !== null && Number.isFinite(Number(v)) && Number(v) >= 0) planLimit = Math.min(99, Math.floor(Number(v))); } catch (e) {}
let planHours = 0;                                          // hours you have for tasks in a day; when set, the meter uses time estimates instead of the task count
try { const v = Number(localStorage.getItem("planHours")); if (Number.isFinite(v) && v > 0) planHours = Math.min(24, Math.round(v * 2) / 2); } catch (e) {}
const planEl = document.getElementById("plan");
const planBtn = document.getElementById("planBtn");
const addDayKey = (k, n) => key(addDays(keyToDate(k), n));
// Plan day's Past due covers the same days as the sidebar's Past due for the planned day's week (Past due range, counted
// back from that week's first day; All = every month in the calendar), and the days from there up to the day before the
// planned day. It doesn't follow the board's week, so moving the board behind Plan day doesn't change it.
function planPastKeys(day) {
  day = day || planDay;
  const anchor = day;                      // the days before the one being planned, as many as Past due looks back
  const out = [];
  if (lateRange === "all" && Object.keys(monthInfo).length) {
    const a = keyToDate(anchor);
    for (let m = MAX_MONTHS_BACK - 1; m >= 0; m--) {                 // oldest month first, only months that exist
      const m1 = new Date(a.getFullYear(), a.getMonth() - m, 1);
      if (!monthInfo[key(m1).slice(0, 7)]) continue;
      const dim = new Date(m1.getFullYear(), m1.getMonth() + 1, 0).getDate();
      for (let day = 1; day <= dim; day++) { const k = key(new Date(m1.getFullYear(), m1.getMonth(), day)); if (k < anchor) out.push(k); }
    }
  } else {
    const weeks = lateRange === "all" ? 4 : Number(lateRange);      // All before the calendar's months are known: 4 weeks
    for (let i = weeks * 7; i >= 1; i--) out.push(addDayKey(anchor, -i));
  }
  return out;                              // oldest first
}
const planAheadKeys = () => [1, 2, 3].map((i) => addDayKey(planDay, i));
function planExtraKeys() { return planMode ? [planDay, ...planPastKeys(), ...planAheadKeys()] : []; }
/* Plan day sources: other nodes (an Inbox...) whose open todos can be brought into the planned day. Saved in this browser. */
function loadSources() {
  try {
    const a = JSON.parse(localStorage.getItem("planSources") || "[]");
    return a.filter((x) => x && typeof x.name === "string" && typeof x.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(x.id)).slice(0, 6);
  } catch (e) { return []; }
}
let planSources = loadSources();             // [{ name, id }]  (id is always the full id)
const saveSources = () => { try { localStorage.setItem("planSources", JSON.stringify(planSources)); } catch (e) {} };
const srcState = {};                         // id -> { todos, loaded, error }
const srcById = (id) => planSources.find((x) => x.id === id);
function sourceName(k) { const x = srcById(k); return x ? x.name : k; }
async function loadSource(src, force) {
  const st = srcState[src.id] || (srcState[src.id] = {});
  if (st.loaded && !force) return;
  try {
    const data = await call("GET", `/nodes?parent_id=${src.id}`);
    if (data === null) throw new Error("WorkFlowy doesn't know this node any more. Remove it in Settings and add it again.");
    st.todos = (data.nodes || []).filter((n) => n.data && n.data.layoutMode === "todo").sort((a, b) => a.priority - b.priority);
    st.error = "";
  } catch (e) { st.todos = []; st.error = e.message; }
  st.loaded = true;
}
// A WorkFlowy link ends in the node's short id (12 characters); a full id may also be pasted.
function parseNodeLink(text) {
  const t = String(text || "").trim();
  const full = t.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (full) return full[0].toLowerCase();
  const all = [...t.matchAll(/(?:^|[^0-9a-f])([0-9a-f]{12})(?![0-9a-f])/gi)];
  return all.length ? all[all.length - 1][1].toLowerCase() : "";
}
async function loadPlan(force) {
  const token = ++planToken;
  const keys = planExtraKeys().filter((k) => force || k === planDay || !(k in cache));
  planLoading = true; renderPlan();
  const grpLoad = window._grpLoadForPlan ? window._grpLoadForPlan(force) : Promise.resolve();
  const [err] = await Promise.all([loadMany(keys), ...planSources.map((x) => loadSource(x, force)), grpLoad]);
  if (token !== planToken) return;
  planLoading = false;
  if (err) showError(err);
  render();
}
// Plan day is remembered for this browser tab, so an accidental reload (pull-to-refresh on a phone, say) comes back to it.
function rememberPlan() { try { if (planMode) { sessionStorage.setItem("planOn", "1"); sessionStorage.setItem("planDay", planDay); } else { sessionStorage.removeItem("planOn"); sessionStorage.removeItem("planDay"); } } catch (e) {} }
function setPlanMode(on, day) {
  if (on && !rvLeave()) return;                               // choices in Review week that aren't saved
  if (on && kbIsOpen()) kbClose(true);
  planMode = on;
  if (on) planDay = day && ISO_DAY.test(day) ? day : key(todayDate());
  rememberPlan();
  document.getElementById("board").hidden = on;
  planEl.hidden = !on;
  planBtn.classList.toggle("on", on);
  planBtn.setAttribute("aria-pressed", on ? "true" : "false");
  if (on) loadPlan(false); else render();
}
planBtn.onclick = () => setPlanMode(!planMode);
function goPlanDay(k) { planDay = k; rememberPlan(); loadPlan(false); }
try { if (sessionStorage.getItem("planOn") === "1") setPlanMode(true, sessionStorage.getItem("planDay")); } catch (e) {}
try { if (sessionStorage.getItem("kbOn") === "1" && kbCols.length) kbOpen(); } catch (e) {}     // Panes comes back after a reload too

function mirrorAllBtn(onclick) {
  const b = document.createElement("button");
  b.className = "mini"; b.textContent = "Mirror all…"; b.title = `Show them on ${dayLabel(planDay)} too, without moving them`; b.onclick = onclick;
  return b;
}
function planRow(n, k, label) {
  const row = document.createElement("div");
  row.className = "brow";
  const t = document.createElement("span");
  t.className = "bt"; t.textContent = dropRepeat(dropMeta(shownName(n.name))) || "(empty)"; metaBadges(t, prioOf(n), estOf(n), n.completedAt);
  { const rp = parseRepeat(plain(n.name)); if (rp) { const s = document.createElement("span"); s.className = "bellb"; icoText(s, "🔁 " + repeatLabel(rp)); t.appendChild(s); } }
  const d = document.createElement("span");
  d.className = "bd"; d.textContent = ISO_DAY.test(k) ? dayLabel(k) : "";
  const b = document.createElement("button");
  b.className = "bring"; b.textContent = "+ " + label; b.title = `Move to ${dayLabel(planDay)}`;
  b.addEventListener("click", () => act(() => moveMany([{ id: n.id, from: k, name: shortName(n) }], planDay)));
  const tag = mirrorTagEl(n); if (tag) t.appendChild(tag);
  { const fc = fileClip(n); if (fc) t.prepend(fc); }
  row.append(t, d, b);
  if (canMirror() && !n.pending && k !== planDay) {          // keep it where it is and show it on this day too
    const m = document.createElement("button");
    m.className = "bring mir"; m.textContent = "+ Mirror"; m.title = `Mirror onto ${dayLabel(planDay)}: it stays on ${ISO_DAY.test(k) ? dayLabel(k) : "its list"} too`;
    m.addEventListener("click", () => act(() => mirrorMany([{ id: n.id, from: k, name: shortName(n), node: n }], planDay)));
    row.appendChild(m);
  }
  return row;
}
function renderPlan() {
  if (!planMode) return;
  const keep = {};
  planEl.querySelectorAll(".tasks, .bring-list").forEach((el) => { keep[el.dataset.s] = el.scrollTop; });
  const oldBody = planEl.querySelector(".planbody"), keepOuter = oldBody ? oldBody.scrollTop : 0;                    // on a narrow screen the whole plan scrolls
  planEl.innerHTML = "";
  const todayK = key(todayDate());
  const isToday = planDay === todayK;

  /* left: the day */
  const left = document.createElement("section");
  left.className = "planpane" + (isToday ? " today" : "");
  const head = document.createElement("div");
  head.className = "phead";
  const prev = document.createElement("button");
  prev.className = "mini nav"; prev.innerHTML = "&#8249;"; prev.title = "Previous day"; prev.setAttribute("aria-label", prev.title); prev.onclick = () => goPlanDay(addDayKey(planDay, -1));
  const next = document.createElement("button");
  next.className = "mini nav"; next.innerHTML = "&#8250;"; next.title = "Next day"; next.setAttribute("aria-label", next.title); next.onclick = () => goPlanDay(addDayKey(planDay, 1));
  const title = document.createElement("h2");
  title.textContent = keyToDate(planDay).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }) + (isToday ? " · Today" : "");
  head.append(prev, title, next);
  if (!isToday) {
    const t = document.createElement("button");
    t.className = "mini"; t.textContent = "Today"; t.onclick = () => goPlanDay(todayK);
    head.appendChild(t);
  }
  left.appendChild(head);

  const openN = openCount(planDay);
  const doneN = (cache[planDay] || []).filter((n) => n.completedAt).length;
  const meter = document.createElement("div");
  meter.className = "meter";
  const lab = document.createElement("div");
  lab.className = "mlab";
  lab.textContent = `${openN} open · ${doneN} done` + (planLimit && !planHours ? ` · limit ${planLimit}` : "");
  meter.appendChild(lab);
  if (planHours) {                                          // time estimates against the hours you have
    const t = estFor(planDay), cap = planHours * 60;
    lab.textContent += ` · ${fmtMins(t.mins)} of ${fmtMins(cap)} planned`;
    const bar = document.createElement("div");
    bar.className = "mbar" + (t.mins > cap ? " over" : t.mins >= cap * 0.9 ? " warn" : "");
    const fill = document.createElement("div");
    fill.style.width = Math.min(100, Math.round((t.mins / cap) * 100)) + "%";
    bar.appendChild(fill);
    meter.appendChild(bar);
    if (t.mins > cap) lab.textContent += ` · ${fmtMins(t.mins - cap)} over`;
    if (t.none) {
      const nn = document.createElement("div");
      nn.className = "mnote"; nn.textContent = `${t.none} open task${t.none === 1 ? " has" : "s have"} no estimate (right-click a card, or type ~30m in it)`;
      meter.appendChild(nn);
    }
  } else if (planLimit) {
    const bar = document.createElement("div");
    bar.className = "mbar" + (openN > planLimit ? " over" : openN === planLimit ? " warn" : "");
    const fill = document.createElement("div");
    fill.style.width = Math.min(100, Math.round((openN / planLimit) * 100)) + "%";
    bar.appendChild(fill);
    meter.appendChild(bar);
    if (openN > planLimit) lab.textContent += ` · ${openN - planLimit} over`;
  }
  left.appendChild(meter);

  const tomorrowK = addDayKey(planDay, 1);
  const rest = document.createElement("button");
  rest.className = "restbtn"; rest.textContent = `Send the rest to ${dayLabel(tomorrowK)}…`;
  rest.disabled = !(cache[planDay] || []).some((n) => !n.completedAt);
  rest.onclick = () => openRoll({ title: `Send the rest of ${dayLabel(planDay)} forward`, items: (cache[planDay] || []).filter((n) => !n.completedAt).map((n) => ({ n, k: planDay })), dest: tomorrowK });
  left.appendChild(rest);

  const list = document.createElement("div");
  list.className = "tasks"; list.dataset.s = "day";
  const ents = entries(planDay, false);
  if (planLoading && !(planDay in cache)) list.insertAdjacentHTML("beforeend", '<div class="empty">Loading…</div>');
  else if (!ents.length) list.insertAdjacentHTML("beforeend", `<div class="empty">${(cache[planDay] || []).length ? "All done 🎉" : "Nothing planned yet"}</div>`);
  for (const e of ents) list.appendChild(entryEl(e, false));
  left.appendChild(list);
  left.appendChild(makeAddBox(planDay));

  /* right: what could come in */
  const right = document.createElement("section");
  right.className = "planpane";
  const rh = document.createElement("h2");
  rh.textContent = "Bring in";
  right.appendChild(rh);
  const scroll = document.createElement("div");
  scroll.className = "bring-list"; scroll.dataset.s = "bring";

  const late = [];
  // A mirrored task is one task: list it once (the original if it is past due), and not at all once it is on this day
  const lateIds = new Set(planPastKeys().flatMap((k) => (cache[k] || []).filter((n) => !isMirror(n)).map((n) => n.id)));
  const onDay = new Set((cache[planDay] || []).map((n) => mirrorOrigin(n) || n.id)), seenOrig = new Set();
  const planHas = (n) => { const o = mirrorOrigin(n); if (onDay.has(o || n.id)) return true; if (!o) return false; if (lateIds.has(o) || seenOrig.has(o)) return true; seenOrig.add(o); return false; };
  const lateGroups = [], inLate = new Set();           // tasks inside a group on a past day, as the sidebar counts them
  for (const k of planPastKeys()) {
    for (const n of cache[k] || []) if (!n.completedAt && !BLK_RE.test(plain(n.name)) && !planHas(n)) late.push({ n, k });
    if (prefs.nested !== "off") for (const b of dayBullets[k] || []) {
      const open = ((nest[b.id] && nest[b.id].todos) || []).filter((t) => !t.completedAt);
      if (open.length) { lateGroups.push({ b, k, open }); inLate.add(b.id); }
    }
  }
  {                                                    // always shown, so an empty list reads as checked, not missing
    const lh = document.createElement("div");
    lh.className = "bgh";
    const lt = document.createElement("span");
    lt.textContent = `Past due (${late.length + lateGroups.reduce((t, g) => t + g.open.length, 0)})` + (planLoading ? " · loading…" : "");
    lh.appendChild(lt);
    if (late.length || lateGroups.length) {
      const all = document.createElement("button");
      all.className = "mini"; all.textContent = "Add all…";
      const lateAll = () => late.concat(lateGroups.flatMap((g) => g.open.map((n) => ({ n, k: g.b.id, label: `${shownVisible(g.b.name) || "(empty)"} · ${dayLabel(g.k)}` }))));
      all.onclick = () => openRoll({ title: `Bring past-due tasks to ${dayLabel(planDay)}`, items: lateAll(), dest: planDay });
      lh.appendChild(all);
      if (canMirror()) lh.appendChild(mirrorAllBtn(() => openRoll({ title: `Mirror past-due tasks onto ${dayLabel(planDay)}`, items: lateAll(), dest: planDay, mode: "mirror" })));
    }
    scroll.appendChild(lh);
    if (!late.length && !lateGroups.length && !planLoading) scroll.insertAdjacentHTML("beforeend", '<div class="empty">Nothing past due.</div>');
    for (const it of late) scroll.appendChild(planRow(it.n, it.k, "Add"));
    for (const g of lateGroups) {
      const sub = document.createElement("div"); sub.className = "bgh";
      sub.style.cssText = "font-size:11px;padding-left:12px;opacity:.7;border:none;margin-top:2px";
      sub.textContent = `${shownVisible(g.b.name) || "(empty)"} · ${dayLabel(g.k)} (${g.open.length})`;
      scroll.appendChild(sub);
      for (const n of g.open) scroll.appendChild(planRow(n, g.b.id, "Add"));
    }
  }

  for (const src of planSources) {                    // each extra node (Inbox...) gets its own list
    const st = srcState[src.id] || {};
    const open = (st.todos || []).filter((n) => !n.completedAt);
    const sh = document.createElement("div");
    sh.className = "bgh";
    const stt = document.createElement("span");
    stt.textContent = `${src.name} (${open.length})` + (planLoading && !st.loaded ? " · loading…" : "");
    sh.appendChild(stt);
    if (open.length) {
      const all = document.createElement("button");
      all.className = "mini"; all.textContent = "Add all…";
      all.onclick = () => openRoll({ title: `Bring ${src.name} tasks to ${dayLabel(planDay)}`, items: open.map((n) => ({ n, k: src.id })), dest: planDay });
      sh.appendChild(all);
      if (canMirror()) sh.appendChild(mirrorAllBtn(() => openRoll({ title: `Mirror ${src.name} tasks onto ${dayLabel(planDay)}`, items: open.map((n) => ({ n, k: src.id })), dest: planDay, mode: "mirror" })));
    }
    scroll.appendChild(sh);
    if (st.error) { const er = document.createElement("div"); er.className = "empty"; er.textContent = "Couldn't read it: " + st.error; scroll.appendChild(er); }
    else if (!open.length && st.loaded) scroll.insertAdjacentHTML("beforeend", '<div class="empty">No open tasks.</div>');
    for (const n of open) scroll.appendChild(planRow(n, src.id, "Add"));
  }

  // Groups: show open tasks from tracked groups so they can be assigned to this day
  if (prefs.nested === "group" && window._grpReg) {
    const reg = window._grpReg();
    const grpEntries = Object.entries(reg)
      .filter(([id, g]) => g.open > 0 && !inLate.has(id))           // a past-due group is already listed under Past due
      .sort((a, b) => (b[1].k > a[1].k ? 1 : b[1].k < a[1].k ? -1 : 0));
    if (grpEntries.length) {
      const gh = document.createElement("div"); gh.className = "bgh";
      const gt = document.createElement("span");
      const totalOpen = grpEntries.reduce((s, [, g]) => s + g.open, 0);
      gt.textContent = `Groups (${totalOpen})` + (planLoading ? " · loading…" : "");
      gh.appendChild(gt);
      scroll.appendChild(gh);
      for (const [id, g] of grpEntries) {
        const info = nest[id];
        const todos = info ? info.todos || [] : [];
        const open = todos.filter((t) => !t.completedAt);
        if (!open.length && !planLoading) continue;
        // Sub-heading for each group
        const sub = document.createElement("div"); sub.className = "bgh";
        sub.style.cssText = "font-size:11px;padding-left:12px;opacity:.7;border:none;margin-top:2px";
        sub.textContent = `${g.name} (${open.length})`;
        scroll.appendChild(sub);
        for (const n of open) scroll.appendChild(planRow(n, id, "Add"));
      }
    }
  }

  for (const k of planAheadKeys()) {
    const open = (cache[k] || []).filter((n) => !n.completedAt && !BLK_RE.test(plain(n.name)));
    const gh = document.createElement("div");
    gh.className = "bgh";
    gh.textContent = `${dayLabel(k)} (${open.length})`;
    scroll.appendChild(gh);
    if (!open.length) scroll.insertAdjacentHTML("beforeend", '<div class="empty">Nothing planned.</div>');
    for (const n of open) scroll.appendChild(planRow(n, k, "Add"));
  }
  right.appendChild(scroll);

  const bar = document.createElement("div"); bar.className = "kbbar";
  const back = document.createElement("button"); back.type = "button"; back.innerHTML = "&larr; Week board"; back.title = "Back to the week board"; back.onclick = () => setPlanMode(false);
  const ph = document.createElement("h2"); ph.textContent = "Plan day";
  bar.append(back, ph);
  const body = document.createElement("div"); body.className = "planbody"; body.append(left, right);
  planEl.append(bar, body);
  planEl.querySelectorAll(".tasks, .bring-list").forEach((el) => { if (keep[el.dataset.s]) el.scrollTop = keep[el.dataset.s]; });
  if (keepOuter) body.scrollTop = keepOuter;
}

// Settings: the list of extra nodes.
const srcListEl = document.getElementById("srcList"), srcNameEl = document.getElementById("srcName");
const srcLinkEl = document.getElementById("srcLink"), srcAddEl = document.getElementById("srcAdd"), srcMsgEl = document.getElementById("srcMsg");
wfPrefill(srcLinkEl);
function srcMsg(text, err) { srcMsgEl.textContent = text; srcMsgEl.classList.toggle("err", !!err); }
function renderSrcList() {
  srcListEl.innerHTML = "";
  for (const src of planSources) {
    const row = document.createElement("div");
    row.className = "srow";
    const n = document.createElement("span");
    n.className = "sn"; n.textContent = src.name;
    const id = document.createElement("small");
    id.textContent = src.id.slice(-12); id.title = "Node id " + src.id;
    const x = document.createElement("button");
    x.type = "button"; x.textContent = "Remove"; x.title = "Remove " + src.name;
    x.onclick = () => {
      planSources = planSources.filter((y) => y.id !== src.id); delete srcState[src.id]; saveSources();
      renderSrcList(); renderPlan();
    };
    row.append(n, id, x);
    srcListEl.appendChild(row);
  }
}
srcAddEl.onclick = async () => {
  srcMsg("");
  const id0 = parseNodeLink(srcLinkEl.value);
  if (!id0) { srcMsg("Paste the node's link (it ends in 12 letters and numbers, like https://workflowy.com/#/<12 characters>) or its id.", true); return; }
  if (planSources.length >= 6) { srcMsg("Up to 6 sources.", true); return; }
  srcAddEl.disabled = true; srcMsg(id0.length === 12 ? "Looking the node up (the first time this reads your outline, which can take a moment)…" : "Checking…");
  try {
    let id = id0, found = "";
    if (id0.length === 12) { const r = await api("/resolve?short=" + id0); id = r.id; found = r.name; }
    if (planSources.some((y) => y.id === id)) throw new Error("That node is already in the list.");
    const data = await call("GET", `/nodes?parent_id=${id}`);
    if (data === null) throw new Error("WorkFlowy doesn't know that id.");
    if (!found && !srcNameEl.value.trim()) {              // no name typed and none from the lookup: ask WorkFlowy for the node's own name
      try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = shownName((nd && nd.name) || ""); } catch (e) { /* falls back to "Inbox" */ }
    }
    const open = (data.nodes || []).filter((n) => n.data && n.data.layoutMode === "todo" && !n.completedAt).length;
    const name = srcNameEl.value.trim().replace(/\s+/g, " ") || found.slice(0, 40) || "Inbox";
    planSources.push({ name, id }); saveSources();
    srcNameEl.value = ""; srcLinkEl.value = WF_LINK;
    srcMsg(`Added “${name}”: ${open} open task${open === 1 ? "" : "s"} directly under it.`);
    renderSrcList();
    if (planMode) loadPlan(false);
  } catch (e) { srcMsg(e.message, true); }
  srcAddEl.disabled = false;
};
srcLinkEl.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); srcAddEl.click(); } });
renderSrcList();

const limitInput = document.getElementById("optLimit");
limitInput.value = String(planLimit);
limitInput.onchange = () => {
  const v = Math.max(0, Math.min(99, Math.floor(Number(limitInput.value) || 0)));
  planLimit = v; limitInput.value = String(v);
  try { localStorage.setItem("planLimit", String(v)); } catch (e) {}
  renderPlan();
};
for (const id of ["optHours", "optHours2"]) {                 // Settings > Plan day and Settings > Week board show the same number
  const el = document.getElementById(id); el.value = String(planHours);
  el.onchange = () => {
    const v = Math.max(0, Math.min(24, Math.round((Number(el.value) || 0) * 2) / 2));
    planHours = v; for (const x of ["optHours", "optHours2"]) document.getElementById(x).value = String(v);
    try { if (v) localStorage.setItem("planHours", String(v)); else localStorage.removeItem("planHours"); } catch (e) {}
    render(); renderPlan();
  };
}

