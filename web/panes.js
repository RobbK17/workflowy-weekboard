/* ---------- Board view: your chosen nodes as columns (cards or outline), plus WorkFlowy calendar columns ---------- */
let kbMenuLine = null;                                          // the line whose right-click menu is open
const kbHostOn = () => !!kbHost && (kbHost.kind === "item" || !kbIsOpen());      // the Daily page host stands aside while the Panes are open
const kbRoot = () => (kbHostOn() ? kbHost.root : kbColsEl);
const kbColsEl = document.getElementById("kbCols"), kbBtn = document.getElementById("kbBtn"), kbMenu = document.getElementById("kbMenu");
const KB_NODE_ID = /^[A-Za-z0-9_-]{8,40}$/, KB_CAL_ID = /^@cal[a-z0-9]{1,8}$/;
function kbLoadCols() {
  try {
    return JSON.parse(localStorage.getItem("kbCols") || "[]").filter((x) => x && typeof x.id === "string" && typeof x.name === "string" && (x.kind === "calendar" ? KB_CAL_ID.test(x.id) : x.id === "None" || KB_NODE_ID.test(x.id)))     // "None" is Home, the top level
      .map((x) => (x.kind === "calendar" ? { id: x.id, name: x.name, kind: "calendar" } : { id: x.id, name: x.name })).slice(0, 30);
  } catch (e) { return []; }
}
let kbCols = kbLoadCols();
let kbShut = new Set(); try { kbShut = new Set(JSON.parse(localStorage.getItem("kbShut") || "[]")); } catch (e) {}
let kbViews = {}; try { kbViews = JSON.parse(localStorage.getItem("kbViews") || "{}") || {}; } catch (e) {}
let kbWidths = {}; try { kbWidths = JSON.parse(localStorage.getItem("kbWidths") || "{}") || {}; } catch (e) {}
let kbGroup = {}; try { kbGroup = JSON.parse(localStorage.getItem("kbGroup") || "{}") || {}; } catch (e) {}
const kbSaveGroup = () => { try { localStorage.setItem("kbGroup", JSON.stringify(kbGroup)); } catch (e) {} };
const kbGroupOn = (col) => kbGroup[col.id] === undefined ? col.id === "None" : !!kbGroup[col.id];       // on by default for Home only
let kbHeadShut = new Set(); try { kbHeadShut = new Set(JSON.parse(localStorage.getItem("kbHeadShut") || "[]")); } catch (e) {}
const kbSaveHeadShut = () => { try { localStorage.setItem("kbHeadShut", JSON.stringify([...kbHeadShut])); } catch (e) {} };   // H1 groups you have closed (they start open)
const kbVirt = new Set();                                                                              // lines drawn under a heading that are not really inside it
let kbReorder = null;                                                                                  // a ⠿ drag that reorders a line among its siblings, while a Panes column is editing
// Display only: in the Outline view, each H1 heading shows the lines that follow it (up to the next H1) indented beneath it. Nothing in WorkFlowy changes.
function kbGroupTree(col, tree) {
  kbVirt.clear();
  if (!tree || !kbGroupOn(col) || kbView(col) !== "outline") return tree;
  const out = []; let head = null;
  for (const n of tree) {
    if (kbType(n) === "h1") { head = Object.assign({}, n, { _g: [] }); out.push(head); }
    else if (head) { head._g.push(n); kbVirt.add(n.id); }
    else out.push(n);
  }
  return out;
}
const kbSaveWidths = () => { try { localStorage.setItem("kbWidths", JSON.stringify(kbWidths)); } catch (e) {} };
const KB_MIN_W = 200, KB_MAX_W = 1000;
// Outline zoom: click a bullet to make that line the top of the column; the path back is shown above the lines (this browser only)
let kbZoom = {}; try { kbZoom = JSON.parse(localStorage.getItem("kbZoom") || "{}") || {}; } catch (e) {}
const kbSaveZoom = () => { try { localStorage.setItem("kbZoom", JSON.stringify(kbZoom)); } catch (e) {} };
const kbZoomPath = (col) => (Array.isArray(kbZoom[col.id]) ? kbZoom[col.id] : []);
const kbZoomTop = (col) => { const p = kbZoomPath(col); return p.length ? p[p.length - 1] : null; };
function kbSetZoom(col, path) {
  if (path.length) kbZoom[col.id] = path; else delete kbZoom[col.id];
  kbSaveZoom(); kbAddingFor = null;
  const st = kbData[col.id] || (kbData[col.id] = {}); st.tree = null; kbRender();
  kbLoadOne(col).then(kbRender);
}
// Card colours: kept by the server (WorkFlowy has no colour for a bullet), so every browser shows the same ones
let kbColors = {}, kbColorsOn = null;
const KB_PALETTE = ["red", "orange", "yellow", "green", "blue", "purple"];
async function kbLoadColors() { try { const r = await api("/colors"); kbColors = (r && r.colors) || {}; kbColorsOn = true; } catch (e) { kbColorsOn = false; } }
async function kbSetColor(id, color) {
  const before = kbColors[id] || null;
  if (color) kbColors[id] = color; else delete kbColors[id];
  kbRender();
  try {
    const res = await fetch("/colors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: { [id]: color } }) });
    const d = await res.json().catch(() => null);
    if (!res.ok) throw new Error((d && d.error) || (res.status === 404 ? "Card colours need the newer server.js on the server (and a restart)." : `Saving the colour failed (${res.status})`));
    kbColors = d.colors || kbColors;
  } catch (e) { if (before) kbColors[id] = before; else delete kbColors[id]; kbRender(); showError(e.message); }
}
let kbPalEl = null;
function kbOpenPalette(btn, id) {
  if (!kbPalEl) {
    kbPalEl = document.createElement("div"); kbPalEl.className = "kpal"; kbPalEl.hidden = true; document.body.appendChild(kbPalEl);
    document.addEventListener("click", (e) => { if (!kbPalEl.hidden && !kbPalEl.contains(e.target)) kbPalEl.hidden = true; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !kbPalEl.hidden) { kbPalEl.hidden = true; e.stopPropagation(); } }, true);
  }
  kbPalEl.textContent = "";
  for (const c of KB_PALETTE) {
    const b = document.createElement("button"); b.type = "button"; b.className = "kpsw"; b.dataset.color = c; b.title = c[0].toUpperCase() + c.slice(1); b.setAttribute("aria-label", b.title);
    if (kbColors[id] === c) b.classList.add("on"); b.onclick = (ev) => { ev.stopPropagation(); kbPalEl.hidden = true; kbSetColor(id, c); }; kbPalEl.appendChild(b);
  }
  const x = document.createElement("button"); x.type = "button"; x.className = "kpsw none"; x.textContent = "✕"; x.title = "No colour"; x.setAttribute("aria-label", "No colour");
  x.onclick = (ev) => { ev.stopPropagation(); kbPalEl.hidden = true; kbSetColor(id, null); }; kbPalEl.appendChild(x);
  kbPalEl.hidden = false;
  const r = btn.getBoundingClientRect(), w = kbPalEl.offsetWidth, h = kbPalEl.offsetHeight;
  kbPalEl.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  kbPalEl.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + "px";
}
let kbCalDays = {}; try { kbCalDays = JSON.parse(localStorage.getItem("kbCalDays") || "{}") || {}; } catch (e) {}
const kbCalN = (col) => ([3, 5, 7].includes(kbCalDays[col.id]) ? kbCalDays[col.id] : 7);
let kbHideDone = false; try { kbHideDone = localStorage.getItem("kbHideDone") === "1"; } catch (e) {}
const kbSaveCols = () => { try { localStorage.setItem("kbCols", JSON.stringify(kbCols)); } catch (e) {} };
const kbSaveShut = () => { try { localStorage.setItem("kbShut", JSON.stringify([...kbShut])); } catch (e) {} };
const kbSaveViews = () => { try { localStorage.setItem("kbViews", JSON.stringify(kbViews)); } catch (e) {} };
// Outline lines are folded unless you opened them: this holds the ones you opened (this browser only)
let kbOpenSet = new Set(); try { kbOpenSet = new Set(JSON.parse(localStorage.getItem("kbOpenLines") || "[]")); } catch (e) {}
const kbSaveOpen = () => { try { localStorage.setItem("kbOpenLines", JSON.stringify([...kbOpenSet].slice(-5000))); } catch (e) {} };
function kbSetOpen(id, on) { if (on) kbOpenSet.add(id); else kbOpenSet.delete(id); kbSaveOpen(); }
function kbAllParents(tree, out) { for (const n of tree || []) { const k = (n.children || []).concat(n._g || []); if (k.length) { out.push(n.id); kbAllParents(k, out); } } return out; }
function kbSetAll(col, on) {
  const cs = col.kind === "calendar" ? kbCal[col.id] : kbData[col.id];
  const roots = kbView(col) === "kanban" ? kbSelLanes(col).flatMap((l) => kbLaneCards(col, l)) : kbGroupTree(col, (cs && cs.tree) || []);
  for (const id of kbAllParents(roots, [])) { if (on) kbOpenSet.add(id); else kbOpenSet.delete(id); }
  for (const n of roots) if (n._g) { if (on) kbHeadShut.delete(n.id); else kbHeadShut.add(n.id); }    // the H1 groups too
  kbSaveHeadShut();
  kbAddingFor = null; kbSaveOpen(); kbRender();
}
const kbView = (col) => (col.kind === "calendar" ? "calendar" : kbViews[col.id] === "outline" ? "outline" : kbViews[col.id] === "kanban" ? "kanban" : "cards");
// Kanban view: the column node's children are the titles (lanes); one title at a time is shown, chosen from a drop-down
let kbLane = {}; try { kbLane = JSON.parse(localStorage.getItem("kbLane") || "{}") || {}; } catch (e) {}
const kbSaveLane = () => { try { localStorage.setItem("kbLane", JSON.stringify(kbLane)); } catch (e) {} };
function kbSelLane(col) {
  const titles = (kbData[col.id] || {}).cards || [];
  return titles.find((t) => t.id === kbLane[col.id]) || titles[0] || null;
}
// How many titles a Kanban column shows side by side (1 to 5), and which ones. Slot 1 is kbLane (as before); slots 2 and up are kbLaneX.
let kbLaneN = {}, kbLaneX = {}; try { kbLaneN = JSON.parse(localStorage.getItem("kbLaneN") || "{}") || {}; kbLaneX = JSON.parse(localStorage.getItem("kbLaneX") || "{}") || {}; } catch (e) {}
let kbMaxId = null; try { kbMaxId = sessionStorage.getItem("kbMax"); } catch (e) {}              // the column that fills the whole pane view (this browser tab)
function kbSetMax(id) { kbMaxId = id; try { if (id) sessionStorage.setItem("kbMax", id); else sessionStorage.removeItem("kbMax"); } catch (e) {} kbRender(); }
let kbLaneW = {}; try { kbLaneW = JSON.parse(localStorage.getItem("kbLaneW") || "{}") || {}; } catch (e) {}      // widths (px) of the side-by-side titles, per column
const kbSaveLaneW = () => { try { localStorage.setItem("kbLaneW", JSON.stringify(kbLaneW)); } catch (e) {} };
const KB_LANE_MIN = 150;
const kbLaneRef = {};                                              // column id -> the title whose width you set last (the model for "same width")
// Every title takes the width of the one you set last (the first title if you have not set one); the column grows or shrinks to fit them.
function kbEqualLanes(col) {
  const colEl = [...kbColsEl.querySelectorAll(".kcol")].find((x) => x.dataset.id === col.id), cs = colEl ? [...colEl.querySelectorAll(".klc")] : [];
  if (cs.length < 2) return;
  const ws = cs.map((x) => Math.round(x.getBoundingClientRect().width)), ref = Math.min(kbLaneRef[col.id] || 0, cs.length - 1);
  const overhead = Math.round(colEl.getBoundingClientRect().width) - ws.reduce((a, b) => a + b, 0);
  const each = Math.max(KB_LANE_MIN, Math.min(ws[ref], Math.floor((KB_MAX_W - overhead) / cs.length)));
  kbLaneW[col.id] = cs.map(() => each); kbSaveLaneW();
  if (kbMaxId !== col.id) { kbWidths[col.id] = Math.min(KB_MAX_W, Math.max(KB_MIN_W, overhead + each * cs.length)); kbSaveWidths(); }
  kbRender();
}
const kbSaveLaneN = () => { try { localStorage.setItem("kbLaneN", JSON.stringify(kbLaneN)); localStorage.setItem("kbLaneX", JSON.stringify(kbLaneX)); } catch (e) {} };
const kbNLanes = (col) => Math.max(1, Math.min(5, Number(kbLaneN[col.id]) || 1));
function kbSelLanes(col) {
  const titles = (kbData[col.id] || {}).cards || [], first = kbSelLane(col);
  if (!first) return [];
  const out = [first], extra = kbLaneX[col.id] || [];
  for (let i = 1; i < Math.min(kbNLanes(col), titles.length); i++) {
    const t = titles.find((x) => x.id === extra[i - 1] && !out.includes(x)) || titles.find((x) => !out.includes(x));   // a saved choice, else the next title not shown yet
    if (t) out.push(t);
  }
  return out;
}
const kbLaneCards = (col, lane) => (lane && ((kbData[col.id] || {}).lanes || {})[lane.id]) || [];
const kbData = {};                       // column id -> { cards, tree, error, loaded }
const kbCal = {};                        // calendar column id -> { start, sel, days: { key: { count } }, tree }
let kbToken = 0, kbDirty = false, kbAddingFor = null;
const kbIsOpen = () => document.body.classList.contains("kb");
const kbType = (n) => (n.data && n.data.layoutMode) || "bullets";
const kbHidden = (n) => (kbHostOn() ? !!(kbHost.hide && kbHost.hide()) : kbHideDone) && kbType(n) === "todo" && !!n.completedAt;
function kbCalState(col) {
  if (!kbCal[col.id]) { const t = todayDate(); kbCal[col.id] = { start: t, sel: key(t), days: {}, tree: [] }; }
  return kbCal[col.id];
}
async function kbLoadCal(col, onlyDay) {
  const cs = kbCalState(col), keys = [...Array(kbCalN(col))].map((_, i) => key(addDays(cs.start, i)));
  if (!onlyDay) await Promise.all(keys.map(async (k) => { const d = await gate(() => call("GET", `/nodes?parent_id=${k}`)); const ns = d && d.nodes ? d.nodes : []; cs.days[k] = { count: ns.length, open: ns.filter((x) => !(kbType(x) === "todo" && x.completedAt)).length }; }));
  const sel = cs.sel, tree = await fetchTree(sel, 8);
  if (cs.sel === sel) cs.tree = tree;
}
// One title of a Kanban column. Its cards come live from WorkFlowy (always current); what is inside each card comes from the
// server's copy of the outline, and a card that copy doesn't know yet (added in WorkFlowy a moment ago) is read directly.
async function kbLiveChildren(parentId, fresh) {
  const byTime = (a, b) => a.priority - b.priority;
  const live = await gate(() => call("GET", `/nodes?parent_id=${parentId}`));
  if (live === null) throw new Error("WorkFlowy doesn't know this node any more. Remove the column and add it again.");
  const cards = ((live && live.nodes) || []).slice().sort(byTime), known = new Map();
  try { const r = await gate(() => api("/item?id=" + encodeURIComponent(parentId) + (fresh ? "&refresh=1" : ""))); for (const c of (r.item && r.item.children) || []) known.set(c.id, c); } catch (e) { /* the live cards are still shown */ }
  const unknown = [];
  for (const c of cards) { const k = known.get(c.id); if (k) c.children = k.children || []; else unknown.push(c); }
  await Promise.all(unknown.slice(0, 80).map(async (c) => {
    try { const r = await gate(() => api("/item?id=" + encodeURIComponent(c.id))); c.children = (r.item && r.item.children) || []; }                              // everything inside it, if the server's copy has it
    catch (e) { try { const r = await gate(() => call("GET", `/nodes?parent_id=${c.id}`)); c.children = ((r && r.nodes) || []).slice().sort(byTime); } catch (x) { c.children = []; } }   // otherwise one level, read live
  }));
  return cards;
}
async function kbLoadLane(col, t, fresh) { kbData[col.id].lanes[t.id] = await kbLiveChildren(t.id, fresh); }
async function kbLoadOne(col, fresh) {
  const st = kbData[col.id] || (kbData[col.id] = {});
  try {
    if (col.kind === "calendar") await kbLoadCal(col);
    else {
      const d = await call("GET", `/nodes?parent_id=${col.id}`);
      if (d === null) throw new Error("WorkFlowy doesn't know this node any more. Remove the column and add it again.");
      st.cards = (d.nodes || []).slice().sort((a, b) => a.priority - b.priority);
      if (kbView(col) === "kanban") { st.lanes = st.lanes || {}; await Promise.all(st.cards.slice(0, 40).map((t) => kbLoadLane(col, t, fresh))); }
      if (kbView(col) === "outline" || (kbView(col) === "cards" && kbEditOn(col))) {
        const z = kbView(col) === "outline" ? kbZoomTop(col) : null; let top = z ? z.id : col.id;
        if (top === "None") st.tree = await kbLiveChildren("None", fresh);         // the top level: its items live, what is inside them from the server's copy
        else try { const r = await api("/item?id=" + encodeURIComponent(top)); st.tree = (r.item && r.item.children) || []; }
        catch (e) {
          if (!z) throw e;
          try { const r = await call("GET", `/nodes?parent_id=${top}`); if (r === null) throw e; st.tree = ((r && r.nodes) || []).slice().sort((a, b) => a.priority - b.priority); }   // a line the server's copy doesn't know yet
          catch (x) { delete kbZoom[col.id]; kbSaveZoom(); const r = await api("/item?id=" + encodeURIComponent(col.id)); st.tree = (r.item && r.item.children) || []; }   // the zoomed line is gone: back to the top
        }
      }
    }
    st.error = "";
  } catch (e) { st.cards = st.cards || []; st.error = e.message; }
  st.loaded = true;
}
async function kbLoadAll(force, fresh) {
  const t = ++kbToken;
  if (force || kbColorsOn === null) kbLoadColors().then(() => { if (t === kbToken) kbRenderKeep(); });
  const queue = kbCols.filter((c) => force || !(kbData[c.id] && kbData[c.id].loaded));
  kbRender();
  const worker = async () => { while (queue.length) { await kbLoadOne(queue.shift(), fresh); if (t === kbToken) kbRenderKeep(); } };
  await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  if (t === kbToken) kbRenderKeep();
}
// redraw, but never wipe an add box that has text in it
function kbRenderKeep() {
  const a = document.activeElement, isAdd = !!(a && a.classList && a.classList.contains("kaddin"));
  if (isAdd && a.value) return;
  const had = isAdd ? { col: a.dataset.col, parent: a.dataset.parent } : null;
  kbRender();
  if (had) { const x = kbColsEl.querySelector(`.kaddin[data-col="${had.col}"][data-parent="${had.parent}"]`); if (x) x.focus(); }
}
function kbRefreshIfOpen() { if (kbIsOpen()) kbLoadAll(true); }
function kbCount(col) {
  const st = kbData[col.id] || {}, view = kbView(col), lines = st.tree && !kbZoomPath(col).length && (view === "outline" || (view === "cards" && kbEditOn(col)));      // count what is on screen: the outline and Edit mode draw st.tree
  const cards = view === "kanban" ? kbLaneCards(col, kbSelLane(col)) : ((lines ? st.tree : st.cards) || []).filter((c) => !c.pending);
  const tasks = cards.filter((c) => kbType(c) === "todo");
  return { n: cards.length, done: tasks.filter((c) => c.completedAt).length, tasks: tasks.length };
}
function kbRestoreFocus() {
  if (!kbPendingFocus) return;                                   // put the cursor back where an editing key was pressed
  const f = kbPendingFocus; kbPendingFocus = null;
  const ta = [...kbRoot().querySelectorAll(f.note ? "textarea.pe-nt" : "textarea.pe-live, .t.klocked")].find((x) => (f.note ? x.dataset.for : x.dataset.id) === f.id);
  if (ta && ta.tagName === "TEXTAREA") { ta.focus(); const c = f.caret < 0 ? ta.value.length : Math.min(f.caret, ta.value.length); ta.setSelectionRange(c, c); ta.scrollIntoView({ block: "nearest" }); }
  else if (ta) { ta.focus(); ta.scrollIntoView({ block: "nearest" }); }
}
function kbRender() {
  if (kbHostOn()) { if (deferRedraw("kbRender", kbRender)) return; kbHost.render(); return; }
  if (!kbIsOpen()) return;
  if (deferRedraw("kbRender", kbRender)) return;           // never wipe a line that is being edited
  const keepX = kbColsEl.scrollLeft, keepY = {};
  kbColsEl.querySelectorAll(".kcol").forEach((c) => { const b = c.querySelector(".kcards"); if (b && b.scrollTop) keepY[c.dataset.id] = b.scrollTop; });
  kbColsEl.textContent = "";
  document.getElementById("kbHide").checked = kbHideDone; document.querySelectorAll(".readEditCb").forEach((c) => { c.checked = !kbReadEdit; });
  if (!kbCols.length) {
    const d = document.createElement("div"); d.className = "kempty";
    d.append("No columns yet. Add the nodes you want to see side by side, each by its WorkFlowy link, or a calendar column. ");
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Choose columns…"; b.onclick = kbOpenSetup; d.appendChild(b);
    kbColsEl.appendChild(d); return;
  }
  document.getElementById("kbKeysBtn").hidden = !kbCols.some((c) => kbEditOn(c));
  const only = kbMaxId && kbCols.find((c) => c.id === kbMaxId && !kbShut.has(c.id));
  if (kbMaxId && !only) kbMaxId = null;                           // that column is gone or folded
  kbCols.forEach((col, i) => { if (!only || col === only) kbColsEl.appendChild(kbColEl(col, i)); });
  kbColsEl.scrollLeft = only ? 0 : keepX;
  kbColsEl.querySelectorAll(".kcol").forEach((c) => { const b = c.querySelector(".kcards"); if (b && keepY[c.dataset.id]) b.scrollTop = keepY[c.dataset.id]; });   // stay where you were
  kbRestoreFocus();
}
function kbToggle(id) { if (kbShut.has(id)) kbShut.delete(id); else kbShut.add(id); kbSaveShut(); kbRender(); }
function kbColEl(col, idx) {
  const st = kbData[col.id] || {}, c = kbCount(col), shut = kbShut.has(col.id), view = kbView(col), cal = col.kind === "calendar";
  const el = document.createElement("div"); el.className = "kcol" + (kbEditOn(col) ? " editing" : "") + (kbMaxId === col.id ? " kmax" : "") + (shut ? " shut" : "") + (view === "outline" || view === "calendar" ? " wide" : ""); el.dataset.id = col.id;
  el.addEventListener("dragover", (e) => { if (kbReorder) { e.preventDefault(); return; } e.preventDefault(); el.classList.add("over"); });
  el.addEventListener("dragleave", (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove("over"); });
  el.addEventListener("drop", (e) => { if (kbReorder) { e.preventDefault(); kbReorder = null; return; } e.preventDefault(); el.classList.remove("over"); kbDrop(e, col); });
  if (shut) {
    el.title = "Click to unfold this column";
    const a = document.createElement("button"); a.type = "button"; a.textContent = "▸"; a.setAttribute("aria-label", "Unfold this column"); a.style.cssText = "border:none;background:none;color:var(--text);cursor:pointer;font-size:14px;";
    const t = document.createElement("div"); t.className = "kvt"; t.textContent = col.name;
    const n = document.createElement("div"); n.className = "kvn";
    n.textContent = cal ? "calendar" : st.loaded ? `${c.n} card${c.n === 1 ? "" : "s"}` : "…";
    el.append(a, t, n); el.onclick = () => kbToggle(col.id);
    return el;
  }
  const extra = 0;                                                       // no pill any more: editing needs no extra room
  if (kbMaxId === col.id) { /* fills the pane view: no fixed width */ }
  else if (kbWidths[col.id]) el.style.width = Math.max(KB_MIN_W, Math.min(KB_MAX_W, kbWidths[col.id])) + extra + "px";
  else if (extra) el.style.width = (el.classList.contains("wide") ? 360 : 272) + extra + "px";
  else if (kbView(col) === "kanban" && kbNLanes(col) > 1) el.style.width = Math.min(KB_MAX_W, 240 * kbNLanes(col)) + "px";     // room for the titles, until you size it yourself
  const grip = document.createElement("div"); grip.className = "kgrip"; grip.title = "Drag to change the column width (double-click: reset)";
  grip.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, w0 = el.getBoundingClientRect().width; grip.setPointerCapture(e.pointerId); el.classList.add("sizing");
    const mv = (m) => { el.style.width = Math.max(KB_MIN_W, Math.min(KB_MAX_W, Math.round(w0 + m.clientX - x0))) + "px"; };
    const up = () => { grip.removeEventListener("pointermove", mv); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); el.classList.remove("sizing"); kbWidths[col.id] = Math.round(el.getBoundingClientRect().width) - extra; kbSaveWidths(); };
    grip.addEventListener("pointermove", mv); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
  });
  grip.addEventListener("dblclick", () => { delete kbWidths[col.id]; kbSaveWidths(); el.style.width = extra ? (el.classList.contains("wide") ? 360 : 272) + extra + "px" : ""; });
  grip.addEventListener("click", (e) => e.stopPropagation());
  if (kbMaxId !== col.id) el.appendChild(grip);
  const h = document.createElement("div"); h.className = "kh";
  const tg = document.createElement("button"); tg.type = "button"; tg.textContent = "▾"; tg.title = "Fold this column"; tg.setAttribute("aria-label", tg.title); tg.onclick = () => kbToggle(col.id);
  const t = document.createElement("span"); t.className = "kt"; t.textContent = col.name;
  const n = document.createElement("span"); n.className = "kn"; n.textContent = cal || view === "kanban" ? "" : st.loaded ? String(c.n) : "…";
  const mb = document.createElement("button"); mb.type = "button"; mb.textContent = "⋯"; mb.title = "Column options"; mb.setAttribute("aria-label", mb.title); mb.onclick = (ev) => { ev.stopPropagation(); kbOpenMenu(mb, col, idx); };
  h.append(tg, t, n);
  let kctlFrom = 0;
  if (view === "kanban" && !cal && (st.cards || []).length) { t.style.flex = "0 0 auto"; h.append(kbLaneCountSel(col, st)); }       // the count sits by the name; the buttons stay on the right
  kctlFrom = h.children.length;
  if (!cal) {
    const vs = document.createElement("span"); vs.className = "kvs"; vs.setAttribute("role", "group"); vs.setAttribute("aria-label", "View");
    for (const [v, g, name] of [["cards", "▦", "Cards"], ["outline", "☰", "Outline"], ["kanban", "▥", "Kanban"]]) {
      const b = document.createElement("button"); b.type = "button"; b.dataset.v = v; icoText(b, g); b.title = name + " view"; b.setAttribute("aria-label", name + " view"); b.setAttribute("aria-pressed", v === view ? "true" : "false");
      if (v === view) b.classList.add("on"); b.onclick = (ev) => { ev.stopPropagation(); if (v !== view) kbSetView(col, v); }; vs.appendChild(b);
    }
    h.appendChild(vs);
  }
  if (!cal) {
    const ed = document.createElement("button"); ed.type = "button"; ed.className = "kfb" + (kbEditOn(col) ? " on" : "");
    ed.innerHTML = kbModeIcon(kbEditOn(col));
    ed.title = kbEditOn(col) ? "Editing: click anywhere to type, Enter for a new line, Tab to indent. Drag ⠿ to reorder a line within its level. Click here to switch to reading." : "Reading: lines open in the pop-up editor. Click here to switch to editing."; ed.setAttribute("aria-label", "Edit like a text editor"); ed.setAttribute("aria-pressed", kbEditOn(col) ? "true" : "false");
    ed.onclick = (ev) => { ev.stopPropagation(); kbSetEdit(col, !kbEditOn(col)); }; h.appendChild(ed);
  }
  if (view !== "cards" || kbEditOn(col)) for (const [label, title, on] of [["⊞", "Open all branches", true], ["⊟", "Close all branches", false]]) {
    const b = document.createElement("button"); b.type = "button"; b.className = "kfb"; icoText(b, label); b.title = title; b.setAttribute("aria-label", title); b.onclick = (ev) => { ev.stopPropagation(); kbSetAll(col, on); }; h.appendChild(b);
  }
  const mx = document.createElement("button"); mx.type = "button"; mx.className = "kfb"; icoText(mx, kbMaxId === col.id ? "⤡" : "⤢");
  mx.title = kbMaxId === col.id ? "Back to all the columns (Esc)" : "Fill the whole pane view with this column"; mx.setAttribute("aria-label", mx.title);
  mx.onclick = (ev) => { ev.stopPropagation(); kbSetMax(kbMaxId === col.id ? null : col.id); };
  h.appendChild(mx);
  h.appendChild(mb);
  const ctl = document.createElement("span"); ctl.className = "kctl"; while (h.children.length > kctlFrom) ctl.appendChild(h.children[kctlFrom]); h.appendChild(ctl);     // the buttons move as one group: on a narrow column they drop to a row of their own, so the name keeps its room
  el.appendChild(h);
  const sub = document.createElement("div"); sub.className = "ksub" + (st.error ? " err" : "");
  if (view === "kanban" || cal) sub.textContent = st.error || (!cal && !st.loaded ? "Loading…" : "");          // the drop-down / calendar already say the rest
  else sub.textContent = st.error || (st.loaded ? `${c.n} card${c.n === 1 ? "" : "s"}` + (c.tasks ? ` · ${c.done} of ${c.tasks} tasks done` : "") : "Loading…");
  if (sub.textContent) el.appendChild(sub);
  if (cal) { el.appendChild(kbCalBody(col)); return el; }
  if (view === "kanban") { el.appendChild(kbLaneEl(col, st)); return el; }
  const zt = view === "outline" ? kbZoomTop(col) : null;
  if (zt) el.appendChild(kbCrumb(col));
  const ctx = kbCtx(col, zt ? zt.id : col.id); ctx.top = st.tree;
  const list = document.createElement("div"); list.className = "kcards";
  if (view === "outline" || (view === "cards" && kbEditOn(col))) { if (st.tree) kbWalk(list, kbGroupTree(col, st.tree), 0, null, null, ctx); }
  else for (const card of st.cards || []) { if (kbHidden(card)) continue; list.appendChild(kbCardEl(card, col, ctx)); }
  el.appendChild(list);
  el.appendChild(kbAddRow(ctx, zt ? zt.id : col.id, 0));
  return el;
}
// where you are when zoomed into a line: ⌂ Column › Parent › This line (each earlier step takes you back to it)
function kbCrumb(col) {
  const path = kbZoomPath(col), bar = document.createElement("div"); bar.className = "kcrumb";
  const back = document.createElement("button"); back.type = "button"; back.textContent = "‹"; back.title = "Up one level"; back.className = "kcb1";
  back.onclick = () => kbSetZoom(col, path.slice(0, -1)); bar.appendChild(back);
  const step = (label, to, cur, title) => {
    const b = document.createElement(cur ? "span" : "button"); if (!cur) b.type = "button"; b.className = "kcs1" + (cur ? " cur" : ""); b.textContent = label; if (title) b.title = title;
    if (!cur) b.onclick = () => kbSetZoom(col, path.slice(0, to)); bar.appendChild(b);
  };
  if (path.length > 1) { const home = document.createElement("button"); home.type = "button"; home.className = "kchome"; home.textContent = "⌂"; home.title = "Back to the top of “" + col.name + "”"; home.onclick = () => kbSetZoom(col, []); bar.appendChild(home); }
  path.forEach((p, i) => { if (i) { const sep = document.createElement("span"); sep.className = "kcsep"; sep.textContent = "›"; bar.appendChild(sep); } step(p.name || "(empty)", i + 1, i === path.length - 1, shownVisible(p.name || "")); });
  return bar;
}
function kbLaneCountSel(col, st) {            // "how many titles to show side by side", on the column's name bar
  const titles = st.cards || [];
  const ns = document.createElement("select"); ns.className = "klsel kln"; ns.title = "How many titles to show side by side"; ns.setAttribute("aria-label", "How many titles to show");
  for (let k = 1; k <= Math.min(5, Math.max(titles.length, kbNLanes(col))); k++) { const o = document.createElement("option"); o.value = k; o.textContent = k; if (k === kbNLanes(col)) o.selected = true; ns.appendChild(o); }
  ns.onclick = (ev) => ev.stopPropagation();
  ns.onchange = () => {
    kbLaneN[col.id] = Number(ns.value); kbSaveLaneN(); delete kbLaneW[col.id]; kbSaveLaneW(); kbAddingFor = null;
    const need = Math.min(KB_MAX_W, 240 * kbNLanes(col));
    if (kbNLanes(col) > 1 && (kbWidths[col.id] || 0) < need && kbWidths[col.id]) { kbWidths[col.id] = need; kbSaveWidths(); }     // a column you had made narrow opens up to fit the titles (never shrinks)
    kbRender();
  };
  return ns;
}
function kbLaneEl(col, st) {
  const box = document.createElement("div"); box.className = "klane";
  const titles = st.cards || [];
  if (!titles.length) { const e = document.createElement("div"); e.className = "kempty"; e.textContent = st.loaded ? "This node has no children to use as titles. Add some in WorkFlowy (for example To do, Doing, Done)." : ""; box.appendChild(e); return box; }
  const lanes = kbSelLanes(col), nm = (t) => shownVisible(t.name) || "(empty)";
  // while a card is being dragged, every title is a drop target
  const drops = document.createElement("div"); drops.className = "kdrops";
  for (const t of titles) {
    const d = document.createElement("div"); d.className = "kdrop" + (lanes.includes(t) ? " cur" : ""); d.textContent = `${nm(t)} (${kbLaneCards(col, t).length})`;
    d.addEventListener("dragover", (e) => { e.preventDefault(); e.stopPropagation(); d.classList.add("over"); });
    d.addEventListener("dragleave", () => d.classList.remove("over"));
    d.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); d.classList.remove("over"); document.body.classList.remove("kbdrag"); kbDrop(e, col, t.id, `“${nm(t)}”`); });
    drops.appendChild(d);
  }
  box.appendChild(drops);
  const wrap = document.createElement("div"); wrap.className = "klcols";
  lanes.forEach((lane, i) => {
    const c = document.createElement("div"); c.className = "klc";
    const hd = document.createElement("div"); hd.className = "klh";
    const sel = document.createElement("select"); sel.className = "klsel"; sel.setAttribute("aria-label", lanes.length > 1 ? `Which title to show in part ${i + 1}` : "Which title to show");
    for (const t of titles) { const o = document.createElement("option"); o.value = t.id; o.textContent = `${nm(t)} (${kbLaneCards(col, t).length})`; if (t.id === lane.id) o.selected = true; sel.appendChild(o); }
    sel.onchange = () => {
      const ids = lanes.map((l) => l.id), j = ids.indexOf(sel.value);
      if (j >= 0 && j !== i) ids[j] = ids[i];                       // choosing a title that is already showing swaps the two
      ids[i] = sel.value;
      kbLane[col.id] = ids[0]; kbSaveLane(); kbLaneX[col.id] = ids.slice(1); kbSaveLaneN(); kbAddingFor = null; kbRender();
      const t = titles.find((x) => x.id === sel.value); if (t) kbLoadLane(col, t, false).then(kbRender).catch((e) => showError(e.message));       // read this title again from WorkFlowy
    };
    hd.appendChild(sel);
    c.appendChild(hd);
    const ctx = kbCtx(col, lane.id), list = document.createElement("div"); list.className = "kcards";
    if (kbEditOn(col)) { ctx.top = kbLaneCards(col, lane); ctx.lane = lane; ctx.reload = async () => { kbDirty = true; await kbLoadLane(col, lane, true); kbRender(); }; kbWalk(list, ctx.top, 0, null, null, ctx); }
    else kbLaneCardsEl(list, kbLaneCards(col, lane), { id: lane.id, name: nm(lane) }, 0, ctx, col);
    c.appendChild(list); c.appendChild(kbAddRow(ctx, lane.id, 0));
    const ws = kbLaneW[col.id];
    if (ws && ws.length === lanes.length) { const wi = Math.max(KB_LANE_MIN, Number(ws[i]) || KB_LANE_MIN); c.style.flex = kbMaxId === col.id ? `${wi} 1 0px` : `0 0 ${wi}px`; }     // filling the pane view: the saved widths become proportions, and nothing saved is changed
    wrap.appendChild(c);
    if (i < lanes.length - 1 || lanes.length > 1) {                // a handle between this title and the next; the last title has one on its right edge
      const dv = document.createElement("div"); dv.className = "kldiv"; dv.title = "Drag to change the widths of these titles (double-click: equal widths)";
      const isLast = i === lanes.length - 1; if (isLast) dv.classList.add("end");
      dv.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
        const cs = [...wrap.querySelectorAll(":scope > .klc")], w = cs.map((x) => Math.round(x.getBoundingClientRect().width)), x0 = e.clientX, a = w[i], b = isLast ? 0 : w[i + 1];
        const colEl = wrap.closest(".kcol"), cw0 = colEl ? colEl.getBoundingClientRect().width : 0, grows = isLast && colEl && kbMaxId !== col.id;
        cs.forEach((x, k) => { x.style.flex = `0 0 ${w[k]}px`; });
        dv.setPointerCapture(e.pointerId); wrap.classList.add("sizing");
        const mv = (m) => {
          if (isLast) {                                                 // the last title alone gets wider or narrower, and the column follows it
            const d = Math.max(KB_LANE_MIN - a, Math.min(grows ? KB_MAX_W - cw0 : 2000, m.clientX - x0)); w[i] = a + d; cs[i].style.flex = `0 0 ${w[i]}px`;
            if (grows) colEl.style.width = Math.max(KB_MIN_W, Math.round(cw0 + d)) + "px";
            return;
          }
          const d = Math.max(KB_LANE_MIN - a, Math.min(b - KB_LANE_MIN, m.clientX - x0)); w[i] = a + d; w[i + 1] = b - d; cs[i].style.flex = `0 0 ${w[i]}px`; cs[i + 1].style.flex = `0 0 ${w[i + 1]}px`;
        };
        const up = () => {
          dv.removeEventListener("pointermove", mv); dv.removeEventListener("pointerup", up); dv.removeEventListener("pointercancel", up); wrap.classList.remove("sizing");
          kbLaneW[col.id] = w; kbSaveLaneW(); kbLaneRef[col.id] = i;
          if (grows) { kbWidths[col.id] = Math.round(colEl.getBoundingClientRect().width); kbSaveWidths(); }
        };
        dv.addEventListener("pointermove", mv); dv.addEventListener("pointerup", up); dv.addEventListener("pointercancel", up);
      });
      dv.addEventListener("dblclick", () => { delete kbLaneW[col.id]; kbSaveLaneW(); if (isLast) { delete kbWidths[col.id]; kbSaveWidths(); } kbRender(); });
      wrap.appendChild(dv);
    }
  });
  box.appendChild(wrap);
  return box;
}
// The cards of a title, and (when opened) the lines inside each card as smaller cards, to any depth.
// Every card can be dragged, and every card accepts a drop: what is dropped on it becomes its child.
function kbFindNode(list, id) { for (const n of list || []) { if (n.id === id) return n; const f = kbFindNode(n.children, id); if (f) return f; } return null; }
function kbLaneCardsEl(list, cards, parent, level, ctx, col) {
  for (const card of cards) {
    if (kbHidden(card)) continue;
    const el = kbCardEl(card, parent, ctx), kids = (card.children || []).filter((x) => !kbHidden(x));
    const open = (kids.length && kbOpenSet.has(card.id)) || kbAddingFor === card.id;
    if (level) el.classList.add("mini");
    if (!kids.length) { const sp = document.createElement("span"); sp.className = "kctg ph"; sp.setAttribute("aria-hidden", "true"); el.insertBefore(sp, el.firstChild); }   // keeps the text lined up with cards that have an arrow
    else {
      const tg = document.createElement("button"); tg.type = "button"; tg.className = "kctg"; tg.textContent = open ? "▾" : "▸"; tg.title = open ? "Close this branch" : `Open this branch (${countBelow(card)} line${countBelow(card) === 1 ? "" : "s"} inside)`;
      tg.onclick = (ev) => { ev.stopPropagation(); kbSetOpen(card.id, !open); if (kbAddingFor === card.id) kbAddingFor = null; kbRender(); };
      el.insertBefore(tg, el.firstChild);
      if (!open) { const c = document.createElement("span"); c.className = "kcc"; const nb = countBelow(card); c.textContent = `(${nb})`; c.title = `${nb} hidden line${nb === 1 ? "" : "s"}`; el.insertBefore(c, el.querySelector(".kcolb") || el.querySelector(".kopen")); }
    }
    if (!el.querySelector('input[type="checkbox"]')) { const b = document.createElement("span"); b.className = "kcb"; b.textContent = kbType(card) === "numbered" ? "" : "•"; b.setAttribute("aria-hidden", "true"); el.insertBefore(b, el.querySelector(".kct")); }   // same width as a check box, so every line's text starts at the same place
    const act = document.createElement("span"); act.className = "kact";
    const plus = document.createElement("button"); plus.type = "button"; plus.textContent = "+"; plus.title = "Add a line inside this card";
    plus.onclick = (ev) => { ev.stopPropagation(); kbAddingFor = kbAddingFor === card.id ? null : card.id; kbRender(); const x = kbRoot().querySelector(`.kaddin[data-parent="${card.id}"]`); if (x) x.focus(); };
    const minus = document.createElement("button"); minus.type = "button"; minus.textContent = "−"; minus.title = "Delete this card";
    minus.onclick = async (ev) => {
      ev.stopPropagation(); const below = countBelow(card);
      if (!(await confirmDel([card], `Delete this card permanently?\n\n"${shownName(card.name) || "(empty)"}"` + (below ? `\n\nIts ${below} line${below === 1 ? "" : "s"} inside will be deleted too.` : "")))) return;
      minus.disabled = true; try { const pi = kbParentInfo(ctx.top || [], ctx.rootId, card.id); await deleteWithUndo(card, pi ? pi.parentId : ctx.rootId, pi ? pi.list.map((y) => y.id) : [], () => ctx.reload()); } catch (e) { showError(e.message); minus.disabled = false; }
    };
    act.append(plus, minus); el.insertBefore(act, el.querySelector(".kopen"));
    // dropping on a card makes the dropped card or line a child of it
    el.addEventListener("dragover", (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add("dropin"); });
    el.addEventListener("dragleave", (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove("dropin"); });
    el.addEventListener("drop", (e) => {
      e.preventDefault(); e.stopPropagation(); el.classList.remove("dropin"); document.body.classList.remove("kbdrag");
      let it; try { it = JSON.parse(e.dataTransfer.getData("text/plain") || "{}"); } catch (x) { return; }
      if (!it || !it.id || it.id === card.id) return;
      const mine = kbFindNode(kbSelLanes(col).flatMap((l) => kbLaneCards(col, l)), it.id);
      if (mine && kbFindNode([mine], card.id)) { showError("A card can't be moved into itself."); return; }
      kbSetOpen(card.id, true); kbDrop(e, col, card.id, `“${(shownVisible(card.name) || "card").slice(0, 40)}”`);
    });
    list.appendChild(el);
    if (open) {
      const sub = document.createElement("div"); sub.className = "kkids";
      kbLaneCardsEl(sub, card.children || [], { id: card.id, name: shownVisible(card.name) || "card" }, level + 1, ctx, col);
      if (kbAddingFor === card.id) sub.appendChild(kbAddRow(ctx, card.id, 1));
      list.appendChild(sub);
    }
  }
}
// what an editing line needs to know: where it is, and how to read the data again after a change
function kbCtx(col, rootId) {
  return { col, rootId, reload: async () => { kbDirty = true; await kbLoadOne(col); kbRender(); } };
}
/* ----- cards ----- */
function kbCardEl(n, col, ctx) {
  const ty = kbType(n), el = document.createElement("div");
  el.className = "kcard" + (n.completedAt ? " done" : "") + (/^h[1-3]$/.test(ty) ? " hd" : ""); el.draggable = true; el.dataset.id = n.id;
  if (ty === "todo") {
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!n.completedAt; cb.setAttribute("aria-label", "Done");
    cb.onclick = (ev) => ev.stopPropagation();
    cb.onchange = async () => {
      const done = cb.checked; cb.disabled = true;
      try {
        await call("POST", `/nodes/${n.id}/${done ? "complete" : "uncomplete"}`); n.completedAt = done ? Math.floor(Date.now() / 1000) : null; kbDirty = true;
        pushUndo(`${done ? "Completed" : "Reopened"} “${(shownVisible(n.name) || "card").slice(0, 40)}”`, async () => { await call("POST", `/nodes/${n.id}/${done ? "uncomplete" : "complete"}`); n.completedAt = done ? null : Math.floor(Date.now() / 1000); kbRender(); });
      } catch (e) { showError(e.message); cb.checked = !done; }
      kbRender();
    };
    el.appendChild(cb);
  }
  const pr = prioOf(n);
  if (pr) el.classList.add("prio" + pr);
  const t = document.createElement("span"); t.className = "kct"; t.textContent = dropMeta(shownVisible(n.name)) || "(empty)"; if (kbReadEdit) t.title = "Click to edit here";
  metaBadges(t, pr, estOf(n), n.completedAt);
  { const mt = mirrorTagEl(n); if (mt) t.appendChild(mt); const fc = fileClip(n); if (fc) t.prepend(fc); }
  { const fr = fileRow(n); if (fr) t.appendChild(fr); }
  el.appendChild(t);
  if (n.note && plain(n.note).trim()) { const i = document.createElement("span"); i.className = "kic"; i.textContent = "≡"; i.title = "Has a note"; el.appendChild(i); }
  if (kbColors[n.id]) el.dataset.color = kbColors[n.id];
  if (kbColorsOn !== false) { const cb2 = document.createElement("button"); cb2.type = "button"; cb2.className = "kcolb"; cb2.textContent = "●"; cb2.title = "Colour this card"; cb2.setAttribute("aria-label", "Colour this card"); cb2.onclick = (ev) => { ev.stopPropagation(); kbOpenPalette(cb2, n.id); }; el.appendChild(cb2); }
  const op = document.createElement("button"); op.type = "button"; op.className = "kopen"; icoText(op, "⤢"); op.title = "Open in the item window"; op.setAttribute("aria-label", op.title);
  op.onclick = (ev) => { ev.stopPropagation(); openItem(n.id, true); };
  el.appendChild(op);
  // click edits the card where it is (formatting and dates are kept); Ctrl/Cmd+click opens the item window
  el.addEventListener("click", (ev) => {
    if (ev.target.closest("input,button,.pl-edit")) return;
    if (ev.ctrlKey || ev.metaKey) { openItem(n.id, true); return; }
    if (!kbReadEdit) return;
    if (String(window.getSelection && window.getSelection()) !== "") return;
    if (el.querySelector(".pl-edit")) return;
    el.draggable = false;
    startEdit(n, t, () => ctx.reload(), () => { el.draggable = true; }, { type: true });
  });
  el.addEventListener("dragstart", (e) => { if (el.querySelector(".pl-edit")) { e.preventDefault(); return; } e.dataTransfer.setData("text/plain", JSON.stringify({ id: n.id, from: col.id, name: (shownVisible(n.name) || "card").slice(0, 40) })); el.classList.add("dragging"); setTimeout(() => document.body.classList.add("kbdrag"), 0); });
  el.addEventListener("dragend", () => { el.classList.remove("dragging"); document.body.classList.remove("kbdrag"); });
  return el;
}
/* ----- adding a line (to a column, or under a line of an outline) ----- */
function kbAddRow(ctx, parentId, level) {
  const row = document.createElement("div"); row.className = "kadd"; row.style.paddingLeft = level ? (level * 28 + 4) + "px" : "";
  const inp = document.createElement("input"); inp.type = "text"; inp.className = "kaddin"; inp.dataset.col = ctx.col.id; inp.dataset.parent = parentId;
  inp.placeholder = level ? "Add under this line… (Enter adds, Esc closes)" : ctx.col.id === "_page" ? "+ Add a task or line" : "+ Add a card"; inp.setAttribute("aria-label", "Add a line to " + ctx.col.name);
  const kinds = [["bullets", "•", "Bullet"], ["todo", "☐", "Task"], ["numbered", "1.", "Numbered line"]];
  if (ctx.col.id === "_page" && !level) kinds.push(["list", "☑", "Checklist: type its name, then add its items"]);       // a !list bullet whose items are tasks
  let ki = 0; try { const last = localStorage.getItem("kbAddType"), x = kinds.findIndex((k) => k[0] === last); if (x >= 0) ki = x; } catch (e) {}
  const sel = document.createElement("button"); sel.type = "button"; sel.className = "ktype";
  const paint = () => { icoText(sel, kinds[ki][1]); sel.title = `New line type: ${kinds[ki][2]} (click to change)`; sel.setAttribute("aria-label", sel.title); };
  Object.defineProperty(sel, "value", { get: () => kinds[ki][0] });
  sel.onclick = () => { ki = (ki + 1) % kinds.length; try { localStorage.setItem("kbAddType", kinds[ki][0]); } catch (e) {} paint(); inp.focus(); };
  const calRow = ctx.col.kind === "calendar"; if (calRow) ki = 1;                       // calendar lines are tasks
  paint();
  let held = null;                                            // what is typed while the line before it is being saved: it becomes the next line
  inp.addEventListener("keydown", async (e) => {
    if (held != null && !e.isComposing) { if (e.key === "Enter") { e.preventDefault(); if (inp.value.trim()) held.push(inp.value.trim()); inp.value = ""; } return; }
    if (e.key === "Escape") { e.stopPropagation(); if (level) { kbAddingFor = null; kbRender(); } else inp.blur(); return; }
    if (e.key !== "Enter" || e.isComposing || !inp.value.trim()) return;
    const kind = sel.value, typed = inp.value.split("⏎").map((x) => x.trim()).filter(Boolean); if (!typed.length) return;      // "Bike ⏎ Train": lines that couldn't be saved, see below
    let name = kind === "list" ? typed.join(" ") : typed.shift(), told = false; const made = []; inp.value = ""; if (kind === "list") inp.disabled = true; else held = typed;
    // Shows what was added, with one Undo, and puts what still has to be added (or was typed meanwhile) in the new box
    const show = async () => {
      if (made.length && !told) { told = true; pushUndo(made.length > 1 ? `Added ${made.length} lines` : `Added “${made[0][1].slice(0, 40)}”`, async () => { for (const [id] of made) await call("DELETE", `/nodes/${id}`); await ctx.reload(); }); }
      if (level) kbSetOpen(parentId, true);          // a line you add under stays visible
      if (inp.value.trim() && document.activeElement === inp) inp.blur();      // a redraw waits for a box with text in it; its text moves to the new box below
      await ctx.reload();
      if (kbHostOn() && kbHost.kind === "page") pageBoardSync(parentId);      // a task added on the Daily page shows on the board at once
      const again = kbRoot().querySelector(`.kaddin[data-col="${ctx.col.id}"][data-parent="${parentId}"]`), left = toAdd();
      if (again && again !== inp) inp.value = ""; (again || inp).value = left; if (again) again.focus();
    };
    const toAdd = () => [...(held || []), inp.value].filter((x) => x.trim()).join(" ⏎ ");
    try {
      if (kind === "list") {
        if (!wfGate("notes")) { inp.disabled = false; inp.value = name; return; }
        const lname = `${tbEsc(name)} !list`, lres = await call("POST", "/nodes", { parent_id: parentId, name: lname, layoutMode: "bullets", position: "bottom" });
        if (!lres || !lres.item_id) throw new Error("WorkFlowy didn't confirm the new checklist");
        const lid = lres.item_id; pushUndo(`Added checklist “${name.slice(0, 40)}”`, async () => { await call("DELETE", `/nodes/${lid}`); await ctx.reload(); });
        await ctx.reload();
        const base = kbFindNode(pageNodes, lid) || (pageNodes.push({ id: lid, name: lname, note: "", priority: 1e9, data: { layoutMode: "bullets" }, children: [] }), pageNodes[pageNodes.length - 1]);
        const nn = { id: "new" + (++kbNewSeq), pending: true, name: "", note: "", children: [], data: { layoutMode: "todo" } };       // its first item line, ready to type
        (base.children = base.children || []).push(nn); kbSetOpen(lid, true); kbPendingFocus = { id: nn.id, caret: 0 }; kbRender();
        return;
      }
      const req = { parent_id: parentId, name: typedText(name), position: "bottom" }; if (kind !== "bullets") req.layoutMode = kind;
      for (;;) {                                                // this line, then the ones typed while it was being saved
        const res = await call("POST", "/nodes", req); if (res && res.item_id) made.push([res.item_id, name]);
        name = ""; if (!held.length) break;
        name = held.shift(); req.name = typedText(name);
      }
      await show();
      held = null;
    } catch (x) {                                               // the lines saved before it are shown; the others stay in the box as separate lines, for Enter to try again
      held = [name, ...(held || [])];
      if (made.length) { try { await show(); } catch (y) { inp.value = toAdd(); } } else { inp.disabled = false; inp.value = toAdd(); }
      held = null; showError(x.message);
    }
  });
  if (calRow) row.append(inp); else row.append(inp, sel);
  return row;
}

// The hover buttons of a calendar task line: reminder, move to a date, delete. They sit over the right end of the line and step aside while you type in it.
function kbCalBar(n, ctx) {
  const bar = document.createElement("span"); bar.className = "cbar";
  const k = kbCalState(ctx.col).sel;
  const mk = (cls, svg, title) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = svg; b.title = title; b.setAttribute("aria-label", title); return b; };
  const settle = async (b) => { if (n.pending && !(b.closest(".pl").querySelector("textarea.pe-live") || {}).value) return false; const ta = b.closest(".pl").querySelector("textarea.pe-live"); if (ta && ta._flush) { try { await ta._flush(); } catch (e) { return false; } ta.blur(); } return true; };
  const rb = mk("rm", BELL_ICON, "Set a reminder…"); if (!wf.mark) wfOffBtn(rb, "mark"); const mv = mk("mv", CAL_ICON, "Move to a date…"), dl = mk("del", X_ICON, "Delete");
  rb.addEventListener("click", async (e) => { e.stopPropagation(); if (!(await settle(rb))) return; const tag = parseTag(n.name), tm = parseTime(plain(n.name)); openRemPop(rb, n, k, null, tag || tm, async () => { await ctx.reload(); }); });
  mv.addEventListener("click", async (e) => {
    e.stopPropagation(); if (!(await settle(mv))) return;
    openMovePop(mv, k, async (to, mode) => {
      if (!ISO_DAY.test(to)) return;
      if (mode === "mirror") { try { await mirrorMany([{ id: n.id, from: k, name: (shownVisible(n.name) || "task").slice(0, 40), node: n }], to); kbDirty = true; await ctx.reload(); } catch (x) { showError(x.message); } return; }
      if (to === k) return;
      try {
        const places = await keepPlaces([{ id: n.id, parent: k }]);
        await call("POST", `/nodes/${n.id}/move`, { parent_id: to, position: "bottom" }); kbDirty = true; await ctx.reload();
        pushUndo(`Moved “${(shownVisible(n.name) || "task").slice(0, 40)}” to ${dayLabel(to)}`, async () => { places.begin(); await places.back(k, n.id); await ctx.reload(); });
      } catch (x) { showError(x.message); }
    }, { mirror: !n.pending });
  });
  dl.addEventListener("click", async (e) => {
    e.stopPropagation();
    const below = countBelow(n);
    if (!(await confirmDel([n], `Delete this task permanently?` + (below ? `\n\nIts ${below} line${below === 1 ? "" : "s"} underneath will be deleted too.` : "")))) return;
    try { await kbDeleteNodes(ctx, [kbFindNode(ctx.top, n.id) || n]); kbDirty = true; await ctx.reload(); } catch (x) { /* already shown */ }
  });
  const rp = mk("rm rp", REPEAT_ICON, "Repeat…");
  rp.addEventListener("click", async (e) => { e.stopPropagation(); if (!(await settle(rp))) return; openRepeatPop(rp, n, k, null, async () => { await ctx.reload(); }); });
  bar.append(rp, rb, mv, dl);
  return bar;
}
/* ----- outline: lines you can edit where they are (the same behaviour as the Daily page) ----- */
/* ----- WorkFlowy tables: a node set to "table" holds rows (empty lines), and each row holds one line per cell. Shown as a grid; the first row is the header. ----- */
let kbTableOutline = new Set(); try { kbTableOutline = new Set(JSON.parse(localStorage.getItem("kbTableOutline") || "[]")); } catch (e) {}       // tables you chose to see as plain outline lines (remembered in this browser)
function kbTableShow(id, grid) { if (grid) kbTableOutline.delete(id); else kbTableOutline.add(id); try { localStorage.setItem("kbTableOutline", JSON.stringify([...kbTableOutline])); } catch (e) {} if (kbHost) kbHost.render(); else kbRender(); }
const kbIsTable = (n) => kbType(n) === "table" && !kbTableOutline.has(n.id) && (n.children || []).length > 0 && n.children.every((r) => !r.pending);
function kbTableGrid(n, level, ctx) {
  const wrap = document.createElement("div"); wrap.className = "ktw"; wrap.style.marginLeft = (level * 28 + 22) + "px";
  const rows = (n.children || []).slice().sort((a, b) => a.priority - b.priority).map((r) => (r.children || []).slice().sort((a, b) => a.priority - b.priority));
  const cols = Math.max(1, ...rows.map((r) => r.length)), live = kbEditOn(ctx.col);
  const tb = document.createElement("table"); tb.className = "ktb";
  rows.forEach((cells, ri) => {
    const tr = document.createElement("tr");
    for (let ci = 0; ci < cols; ci++) {
      const c = cells[ci], td = document.createElement(ri === 0 ? "th" : "td");
      if (c && live) td.appendChild(kbTableCell(c));
      else td.textContent = c ? (shownVisible(c.name) || "") : "";
      tr.appendChild(td);
    }
    tb.appendChild(tr);
  });
  const bar = document.createElement("div"); bar.className = "ktbar";
  const open = document.createElement("a"); open.href = kbLink(n.id); open.target = "_blank"; open.rel = "noopener"; open.textContent = "Open in WorkFlowY to add or remove rows and columns ↗".replace("WorkFlowY", "WorkFlowy");
  const out = document.createElement("button"); out.type = "button"; out.textContent = "Show as outline";
  out.addEventListener("click", () => kbTableShow(n.id, false));
  bar.append(open, out); wrap.append(tb, bar);
  return wrap;
}
function kbTableCell(c) {
  const ta = document.createElement("textarea"); ta.className = "ktc"; ta.rows = 1; ta.dataset.id = c.id; ta.setAttribute("aria-label", "Table cell");
  const lk = lockChips(visibleText(c.name)); if (lk.tokens.length) { ta._lock = lk; ta.value = lk.text; ta.title = LOCK_TIP; } else ta.value = visibleText(c.name);
  let base = ta.value, timer = null; const fit = autoFit(ta);
  ta._flush = async () => {
    clearTimeout(timer); timer = null; kbUnsaved.delete(ta);
    const shown = ta.value.replace(/\s*\n\s*/g, " ").trim();
    if (shown === base.trim()) return;
    const lp = lockPrepare(ta, shown); if (!lp) return;
    await kbQueued(async () => {
      const theirs = await guardFresh(c, "name");
      if (theirs != null) { const l2 = lockChips(visibleText(theirs)); ta._lock = l2.tokens.length ? l2 : null; ta.value = base = ta._lock ? l2.text : visibleText(theirs); fit(); return; }
      const name = applyEdit(c.name, lp.text); await call("POST", `/nodes/${c.id}`, { name }); c.name = name; c._chk = Date.now();
      base = ta._lock ? shown : visibleText(c.name); kbDirty = true;
      const re = lockAfterSave(ta, c); if (re != null) base = re;
    });
  };
  ta.addEventListener("input", () => { fit(); kbUnsaved.add(ta); kbStat("Unsaved…"); clearTimeout(timer); timer = setTimeout(() => ta._flush().catch(() => {}), KB_PAUSE); });
  ta.addEventListener("blur", () => { ta._flush().catch(() => {}).then(() => flushRedraws()); });
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ta.blur(); } else if (e.key === "Escape") { e.preventDefault(); ta.blur(); } });
  requestAnimationFrame(fit);
  return ta;
}
function kbWalk(cont, all, level, parent, grandId, ctx) {
  let vis = all.filter((x) => !kbHidden(x));
  // Apply custom sort order to direct children of viewed item (level 1 in item view)
  if (viewItem && level === 1 && ctx.col.id === "_item") {
    const order = sortCache[viewItem];
    if (order && order.length) vis = applySortOrder(vis, order);
  }
  vis.forEach((n, i) => {
    if (kbIsTable(n)) {
      const sibT = { real: parent ? (parent.children || all) : (ctx.top || all), parentId: parent ? parent.id : ctx.rootId, virt: false, rkey: "", end: "" };
      sibT.rkey = "p:" + (sibT.parentId || "");
      cont.appendChild(kbLine(n, level, i > 0 ? vis[i - 1] : null, parent && grandId ? { parent, grandId } : null, "", ctx, sibT));
      cont.appendChild(kbTableGrid(n, level, ctx));
      return;
    }
    const kids = (n.children || []).concat(n._g || []), hasKids = kids.some((x) => !kbHidden(x)), virt = kbVirt.has(n.id);
    const closed = hasKids && (n._g ? kbHeadShut.has(n.id) : !kbOpenSet.has(n.id)) && kbAddingFor !== n.id;
    const prev = i > 0 && (!virt || kbVirt.has(vis[i - 1].id)) ? vis[i - 1] : null;           // a line drawn under a heading can only be indented under another such line
    const sib = { real: virt || !parent ? (ctx.top || all) : (parent.children || all), parentId: virt || !parent ? ctx.rootId : parent.id, virt, rkey: "", end: "" };
    if (virt && parent && parent._g) {
      sib.rkey = "v:" + parent.id;                                                            // lines drawn under a heading stay inside that heading
      const top = ctx.top || [], last = parent._g[parent._g.length - 1], at = top.findIndex((x) => x.id === last.id);
      sib.end = at >= 0 && top[at + 1] ? top[at + 1].id : "";
    } else sib.rkey = "p:" + (sib.parentId || "");
    cont.appendChild(kbLine(n, level, prev, !virt && parent && grandId ? { parent, grandId } : null, hasKids ? (closed ? "closed" : "open") : "", ctx, sib));
    if (hasKids && !closed) kbWalk(cont, kids, level + 1, n, parent ? parent.id : ctx.rootId, ctx);
    if (kbAddingFor === n.id) cont.appendChild(kbAddRow(ctx, n.id, level + 1));
  });
}
/* ----- outline: "edit like a text editor": every line is a live field, saved about a second after you pause ----- */
let kbEditMap = {}; try { kbEditMap = JSON.parse(localStorage.getItem("kbEditOn") || "{}") || {}; } catch (e) {}
const kbEditOn = (col) => col.kind === "calendar" || kbEditMap[col.id] !== false;     // the calendar column is always live: just click a line     // on unless you turned it off for that column
function kbSetEdit(col, on) { kbEditMap[col.id] = !!on; try { localStorage.setItem("kbEditOn", JSON.stringify(kbEditMap)); } catch (e) {} const d = kbData[col.id]; if (on && kbView(col) === "cards" && !(d && d.tree)) kbLoadOne(col).then(kbRender); kbRender(); }
const kbModeIcon = (editing) => {
  const svg = (d) => `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  return editing ? svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>') : svg('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z"/>');
};
/* ----- the item window (opened from search or the Panes) uses the same live editor ----- */
const kbItemCol = { id: "_item", name: "this item" };
const itemLiveOn = () => kbEditMap._item !== false;
function kbHostEnd() { if (!kbHost) return; kbOpenSet = kbHostOpen; kbHost = null; kbHostOpen = null; kbSelClear(); }
function itemLiveRender() {
  const it = itemNodes[0]; if (!it) return;
  // Ensure sort order is loaded before rendering; if not cached, fetch then re-render
  if (viewItem && !(viewItem in sortCache)) { fetchSortOrder(viewItem).then(() => itemLiveRender()); return; }
  if (kbHost && kbHost.kind !== "item") kbHostEnd();
  if (!kbHost) { kbHost = { kind: "item", root: document.getElementById("itemTree"), render: itemLiveRender }; kbHostOpen = kbOpenSet; kbOpenSet = new Set(kbAllParents(itemNodes, [])); }   // every line starts unfolded here
  const tree = kbHost.root, keep = tree.scrollTop; tree.textContent = "";
  it.children = it.children || [];
  const ctx = { col: kbItemCol, rootId: null, top: itemNodes, reload: async () => { await reloadItem(); } };       // rootId null: lines under the item cannot be outdented out of it
  const wrap = document.createElement("div"); wrap.className = "kcol editing kitem"; wrap.dataset.id = kbItemCol.id;
  const list = document.createElement("div"); list.className = "kcards";
  kbWalk(list, itemNodes, 0, null, null, ctx);
  wrap.append(list, kbAddRow(ctx, viewItem, 0));
  tree.appendChild(wrap); tree.scrollTop = keep;
  kbRestoreFocus();
  bindItemDrag(tree);
}
// Dragging a direct child of the opened item to another place. Its list is drawn again and again in the same box, in reading and in
// editing mode, so this is set up once per box: a second set of handlers would send every move twice.
function bindItemDrag(tree) {
  if (tree._sortBound) return;
  tree._sortBound = true;
  let dragId = null;
  tree.addEventListener("dragstart", (e) => {
    const row = e.target.closest(".pl[data-id]");
    if (!row || !row.draggable) return;
    dragId = row.dataset.id;
    row.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragId);
  });
  tree.addEventListener("dragend", () => {
    dragId = null;
    tree.querySelectorAll(".pl.dragging, .pl.drag-over-above, .pl.drag-over-below").forEach(el => {
      el.classList.remove("dragging", "drag-over-above", "drag-over-below");
    });
  });
  tree.addEventListener("dragover", (e) => {
    const row = e.target.closest(".pl[data-id]");
    if (!row || row.dataset.id === dragId || !row.draggable) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const rect = row.getBoundingClientRect();
    const mid = rect.top + rect.height / 2;
    row.classList.toggle("drag-over-above", e.clientY < mid);
    row.classList.toggle("drag-over-below", e.clientY >= mid);
  });
  tree.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".pl[data-id]");
    if (row) row.classList.remove("drag-over-above", "drag-over-below");
  });
  tree.addEventListener("drop", async (e) => {
    e.preventDefault();
    const row = e.target.closest(".pl[data-id]");
    if (!row || !dragId || row.dataset.id === dragId || !viewItem) return;
    const rect = row.getBoundingClientRect();
    const above = e.clientY < rect.top + rect.height / 2;
    // Collect direct-child rows (level 1 = paddingLeft 16px)
    const rows = Array.from(tree.querySelectorAll(".pl[data-id]")).filter(r => r.style.paddingLeft === "28px");
    const ids = rows.map(r => r.dataset.id);
    const fromIdx = ids.indexOf(dragId);
    if (fromIdx >= 0) ids.splice(fromIdx, 1);
    let toIdx = ids.indexOf(row.dataset.id);
    if (!above) toIdx++;
    ids.splice(toIdx, 0, dragId);
    // Persist in WorkFlowy with numeric position, then update board overlay as fallback
    const moveId = dragId; dragId = null;                     // the row is drawn again, so its dragend never gets here
    try { await call("POST", `/nodes/${moveId}/move`, { parent_id: viewItem, position: toIdx }); } catch (err) { showError("Reorder failed: " + err.message); renderPage(); return; }
    await saveSortOrder(viewItem, ids);
    renderPage();
  });
}
/* ----- the Daily page uses it too ----- */
const kbPageCol = { id: "_page", name: "Daily notes" };
const pageLiveOn = () => kbEditMap._page !== false;
const kbIsRootLine = (n) => !!kbHost && kbHost.kind === "item" && n.id === viewItem;          // the opened item itself, shown as the first line
const kbIsNotesLine = (n) => !!kbHost && kbHost.kind === "page" && kbHost.top.some((x) => x.id === n.id) && isNotesName(plain(n.name));
let kbPageSync = null;
// The board's cards read the day's data, so after a line is added on the Daily page the day is loaded again and the cards redrawn.
// Lines added inside a checklist (!list) never show on the board, so they skip it.
async function pageBoardReload(dk) {
  await loadDay(dk);
  if (prefs.nested !== "off") await Promise.all((dayBullets[dk] || []).map((b) => reloadBullet(b.id).catch(() => {})));      // tasks inside groups are cached per bullet
  await loadNotes([dk]); render();
}
function pageBoardSync(parentId) {
  if (viewItem) return;
  const p = parentId ? kbFindNode(pageNodes, parentId) : null; if (p && isChecklist(p)) return;
  pageBoardReload(pageKey()).catch(() => {});
}
function pageLiveRender() {
  const k = pageKey();
  if (kbHost && (kbHost.kind !== "page" || kbHost.key !== k)) kbHostEnd();
  if (!kbHost) { kbHost = { kind: "page", key: k, root: pageTree, render: pageLiveRender, hide: () => prefs.hideDone, noTodoTop: true, top: pageNodes, after: () => { clearTimeout(kbPageSync); kbPageSync = setTimeout(() => { if (!viewItem) pageBoardReload(pageKey()).catch(() => {}); }, 1200); } }; kbHostOpen = kbOpenSet; kbOpenSet = new Set(kbAllParents(pageNodes, [])); }
  kbHost.top = pageNodes;
  const tree = pageTree, keep = tree.scrollTop; tree.textContent = "";
  const ctx = { col: kbPageCol, rootId: k, top: pageNodes, reload: async () => { await loadPage(); } };
  const wrap = document.createElement("div"); wrap.className = "kcol editing kitem"; wrap.dataset.id = kbPageCol.id;
  const list = document.createElement("div"); list.className = "kcards";
  kbWalk(list, pageNodes, 0, null, null, ctx);
  wrap.appendChild(list);
  if (!pageNodes.length) { const e = document.createElement("div"); e.className = "kempty"; e.textContent = "No daily notes yet. Add a task or line, or a note in the box below."; wrap.appendChild(e); }
  wrap.appendChild(kbAddRow(ctx, k, 0));                 // always there, so you can add another line after the ones already on the page
  tree.appendChild(wrap); tree.scrollTop = keep;
  kbRestoreFocus();
}
function paintPageEdit() {
  const b = document.getElementById("pageEdit"); if (!b) return; const on = pageLiveOn();
  b.innerHTML = kbModeIcon(on); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
  b.title = on ? "Editing: click anywhere to type, Enter for a new line, Tab to indent. Click here to switch to reading." : "Reading: lines open in the pop-up editor. Click here to switch to editing.";
}
function pageSetLive(on) { kbEditMap._page = !!on; try { localStorage.setItem("kbEditOn", JSON.stringify(kbEditMap)); } catch (e) {} paintPageEdit(); renderPage(); }
function itemSetLive(on) { kbEditMap._item = !!on; try { localStorage.setItem("kbEditOn", JSON.stringify(kbEditMap)); } catch (e) {} updateViewBar(); renderPage(); }
const KB_PAUSE = 1000;
const kbRevealed = new Map();                                   // id -> { text, originals }: encrypted lines opened for editing; each closes again when you leave it
let kbSaving = 0, kbStatTimer = null, kbQueue = Promise.resolve(), kbNewSeq = 0, kbPendingFocus = null; const kbUnsaved = new Set();
function kbStat(msg, cls, ms) {
  let el = document.getElementById(kbHostOn() ? (kbHost.kind === "item" ? "itemSave" : "pageSave") : "kbSave");
  if (!el || !el.offsetParent) {                                  // the week board has no save indicator of its own: a small pill at the bottom left
    el = document.getElementById("wbSave");
    if (!el) { el = document.createElement("div"); el.id = "wbSave"; el.setAttribute("role", "status"); el.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:50;padding:3px 10px;border-radius:12px;background:var(--card);border:1px solid var(--border);font-size:12px;color:var(--muted);box-shadow:0 1px 4px rgba(0,0,0,.15);pointer-events:none"; document.body.appendChild(el); }
    el.hidden = !msg; el.style.color = cls === "err" ? "var(--danger)" : "";
    el.textContent = msg; clearTimeout(kbStatTimer); if (ms) kbStatTimer = setTimeout(() => { el.textContent = ""; el.hidden = true; }, ms); return;
  }
  el.textContent = msg; el.className = "kbsave" + (cls ? " " + cls : "");
  clearTimeout(kbStatTimer); if (ms) kbStatTimer = setTimeout(() => { el.textContent = ""; el.className = "kbsave"; }, ms);
}
/* Text whose save failed. A redraw makes the box again from what WorkFlowy has, so what you typed is kept here (in this tab only) and
   put back, with a dashed outline, until a save works: leaving the box after clicking in it, or typing, sends it again. */
const unsavedText = new Map();                                  // "id|field" -> { text: what the box showed, raw: the text it was typed over }
function saveFailed(ta, n, field, text) {
  ta.classList.add("notsaved");
  if (n && n.id && !ta._enc) unsavedText.set(n.id + "|" + field, { text, raw: n[field] == null ? "" : String(n[field]) });     // (opened encrypted text is kept with its own box, and goes when you lock)
}
function saveWorked(ta, id, field) { ta.classList.remove("notsaved"); unsavedText.delete(id + "|" + field); }
function putUnsaved(ta, n, field) {
  const u = n && unsavedText.get(n.id + "|" + field); if (!u || ta._enc) return;
  ta.value = u.text; ta._hid = false; ta.classList.add("notsaved"); ta.title = "Not saved yet. Click in and out of the text to try again.";
}
const addDraft = new Map();                                     // what is typed in an add box and not added yet, by box: it outlives a redraw, and gets a task back that couldn't be added
function addDrafted(inp, key) {
  if (addDraft.has(key)) inp.value = addDraft.get(key);
  inp.addEventListener("input", () => { if (inp.value) addDraft.set(key, inp.value); else addDraft.delete(key); });
}
async function addOrKeep(inp, key, typed, fn) {                 // on failure the box gets its text back, in front of anything typed since
  addDraft.delete(key);
  try { return await fn(); }
  catch (e) { const more = inp.isConnected && inp.value.trim() !== typed ? inp.value.trim() : ""; addDraft.set(key, more ? typed + " " + more : typed); throw e; }
}
// One write at a time, in order. If WorkFlowy says it is busy, wait the time it asks for and try again.
// Save check: before overwriting a card/note, see whether WorkFlowy changed it since we loaded it.
// Returns null to go ahead, or the WorkFlowy text when the user chose to keep WorkFlowy's version.
// Throws when WorkFlowy can't be asked: then nothing is written, and the text stays in its box (kbQueued waits and tries again when it is only busy).
const askMine = (field, theirs) => window.confirm("This " + (field === "note" ? "note" : "text") + " was changed in WorkFlowy (or another tab) since you opened it. It now reads:\n\n“" + (shownVisible(theirs) || "(empty)").slice(0, 200) + "”\n\nOK = replace it with your version\nCancel = keep the WorkFlowy version and drop your edit");
async function guardFresh(n, field) {
  if (!n || n.pending || !n.id) return null;
  const kept = unsavedText.get(n.id + "|" + field), moved = !!kept && kept.raw !== (n[field] == null ? "" : String(n[field]));    // typed over an older text: the board has read a newer one since
  if (!moved && n._chk && Date.now() - n._chk < 45000) return null;
  const one = await call("GET", `/nodes/${n.id}`);
  n._chk = Date.now();
  const srv = one && (one.node || one);
  if (!srv || typeof srv !== "object") return null;
  const theirs = srv[field] == null ? "" : String(srv[field]);
  const mine = moved ? kept.raw : n[field] == null ? "" : String(n[field]);
  if (theirs === mine) return null;
  const keep = window.confirm("This " + (field === "note" ? "note" : "card") + " was changed in WorkFlowy (or another tab) since you opened it.\n\nOK = replace it with your version\nCancel = keep the WorkFlowy version and drop your edit");
  if (keep) return null;
  n[field] = theirs; kbDirty = true;
  return theirs;
}
function kbQueued(fn) {
  kbSaving++; kbStat("Saving…");
  const run = async () => { for (let k = 0; ; k++) { try { return await fn(); } catch (e) { if (e.retryAfter && k < 3) { await new Promise((r) => setTimeout(r, Math.min(15, e.retryAfter) * 1000 + 200)); continue; } throw e; } } };
  const p = kbQueue.then(run, run); kbQueue = p.then(() => {}, () => {});
  return p.then((v) => { if (--kbSaving === 0) { kbStat("Saved ✓", "", 2000); if (kbHostOn() && kbHost.after) kbHost.after(); } return v; }, (e) => { kbSaving--; kbStat("Not saved", "err"); showError(e.message); throw e; });
}
function kbDropPending(n, sib) { const i = sib.real.findIndex((x) => x.id === n.id); if (i >= 0) sib.real.splice(i, 1); kbRender(); }
function kbLiveField(n, ctx, sib, prev, out) {
  const ta = document.createElement("textarea"); ta.className = "pe-live"; ta.rows = 1; ta.dataset.id = n.id; ta.setAttribute("aria-label", "Line");
  if (kbIsNotesLine(n)) { ta.readOnly = true; ta.title = "The notes bullet. Rename it from the ⋯ menu."; }
  const rev = kbRevealed.get(n.id); if (rev) ta._enc = rev;      // an encrypted line you opened: shown as ⟦readable⟧, sealed again whenever it is saved
  const lk = rev ? null : lockChips(visibleText(n.name));
  if (lk && lk.tokens.length) { ta._lock = lk; ta.value = lk.text; ta.title = LOCK_TIP; } else ta.value = rev ? rev.text : visibleText(n.name);
  if (rev && rev.saved == null) rev.saved = rev.text;
  let base = rev ? rev.saved : ta.value, timer = null;
  const fit = autoFit(ta);
  if (rev && ta.value !== base) ta.classList.add("notsaved");
  putUnsaved(ta, n, "name");
  const clean = () => ta.value.replace(/\s*\n\s*/g, " ").trim();
  ta._flush = async () => {
    clearTimeout(timer); timer = null; kbUnsaved.delete(ta);
    const shown = clean(), nid = n.id;
    if (!shown || shown === base.trim()) { saveWorked(ta, nid, "name"); return; }                    // an empty line is never saved over a real one: Backspace on it deletes it
    const lp = lockPrepare(ta, shown); if (!lp) return;
    const next = lp.text;
    await kbQueued(async () => {
      let t1 = next;
      if (ta._enc) { const r = await window.wbcryptLive.seal(next, ta._enc.originals); t1 = r.text; ta._enc.originals = r.originals; }
      const t2 = await boardHooks.pipe("beforeSave", t1, { node: n, field: "name" });
      if (n.pending) {
        const nm = typedText(t2), r = await call("POST", "/nodes", { parent_id: sib.parentId, name: nm, layoutMode: kbType(n), position: "bottom" });
        n.id = r.item_id; n.pending = false; n._made = true; n.name = nm; ta.dataset.id = n.id; const row = ta.closest(".pl"); if (row) row.dataset.id = n.id;
      } else {
        const theirs = await guardFresh(n, "name");
        if (theirs != null) { const o = kbFindNode(ctx.top, n.id); if (o) o.name = theirs; base = visibleText(theirs); ta.value = base; saveWorked(ta, nid, "name"); return; }
        const name = applyEdit(n.name, t2); await call("POST", `/nodes/${n.id}`, { name }); n.name = name; n._chk = Date.now(); const o = kbFindNode(ctx.top, n.id); if (o) o.name = name;
      }
      base = ta._enc ? next : ta._lock ? shown : visibleText(n.name); kbDirty = true;
      if (ta._enc) ta._enc.saved = next;
      saveWorked(ta, nid, "name");
      const re = lockAfterSave(ta, n); if (re != null) base = re;
    }).catch((e) => { saveFailed(ta, n, "name", shown); throw e; });
  };
  ta.addEventListener("input", () => { fit(); if (ta._enc) ta._enc.text = ta.value; kbUnsaved.add(ta); kbStat("Unsaved…"); clearTimeout(timer); timer = setTimeout(() => ta._flush().catch(() => {}), KB_PAUSE); });
  ta.addEventListener("blur", () => {
    ta._flush().then(() => {
      if (!ta._enc || kbRevealed.get(n.id) !== ta._enc) return;
      const cur = document.activeElement;
      if (!ta._relock && ((kbPendingFocus && kbPendingFocus.id === n.id) || (cur && cur !== ta && cur.classList && cur.classList.contains("pe-live") && cur.dataset.id === n.id))) return;      // still working on it (type change, redraw)
      kbRevealed.delete(n.id);                                    // you left the line: it closes again
      ta.value = "🔒"; ta.readOnly = true; ta.className = "pe-locked";
      if (!deferRedraw("kbRender", kbRender)) kbRender();
    }).catch(() => {});
    setTimeout(() => { if (n.pending && !ta.value.trim() && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id === n.id)) kbDropPending(n, sib); else if (n._made && !(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("pe-live"))) { n._made = false; if (!deferRedraw("kbRender", kbRender)) kbRender(); } else flushRedraws(); }, 40); });
  ta._enter = (more) => kbEnter(n, ta, sib, ctx, more); kbHoldKeys(ta);
  const lines = () => [...ta.closest(".kcol").querySelectorAll("textarea.pe-live, textarea.pe-nt, .t.klocked")];
  const hop = (d, caret) => { const l = lines(), t = l[l.indexOf(ta) + d]; if (!t) return false; t.focus(); if (t.tagName === "TEXTAREA") { const c = caret < 0 ? t.value.length : Math.min(caret, t.value.length); t.setSelectionRange(c, c); } t.scrollIntoView({ block: "nearest" }); return true; };
  ta.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey, lh = parseFloat(getComputedStyle(ta).lineHeight) || 18, oneRow = ta.scrollHeight < lh * 1.8;
    const mod = e.ctrlKey || e.metaKey, pend = !!n.pending;
    if (e.altKey && e.shiftKey && !mod && ["KeyT", "KeyE", "KeyD", "KeyZ"].includes(e.code)) e.preventDefault();       // on a Mac these keys would otherwise type a stray character (ˇ ´ Î ¸)
    if (e.code === "KeyT" && e.altKey && e.shiftKey && !mod && pend) { kbCyclePending(n, ta, sib, ctx); return; }
    if (kbSel.ids.length && !pend) { if (kbSelKey(e, ctx, ta)) return; }
    else if (e.key === "ArrowDown" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !pend && ta.selectionStart === ta.value.length && ta.selectionEnd === ta.value.length) { e.preventDefault(); kbSelSet(ta.closest(".kcol"), n.id, n.id); kbSelMove(ta, 1); return; }
    else if (e.key === "ArrowUp" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !pend && ta.selectionStart === 0 && ta.selectionEnd === 0) { e.preventDefault(); kbSelSet(ta.closest(".kcol"), n.id, n.id); kbSelMove(ta, -1); return; }
    if (((e.key === "d" || e.key === "D") && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey) || (e.code === "KeyD" && e.altKey && e.shiftKey && !mod)) { e.preventDefault(); kbDeleteLine(n, ta, sib, ctx); }
    else if (e.code === "KeyZ" && e.altKey && e.shiftKey && !mod) { e.preventDefault(); if (!pend) kbRefocus(n, ta); else ta.blur(); doUndo(); }       // leaving the line lets the board redraw with the restored lines
    else if (e.code === "KeyT" && e.altKey && e.shiftKey && !mod && !pend) { e.preventDefault(); kbCycleType(n, ta, ctx); }
    else if (e.code === "KeyE" && e.shiftKey && (e.altKey ? !mod : mod) && !pend) { e.preventDefault(); if (encShows(n)) kbCryptKey(n, ta, ctx); }
    else if (e.key === "/" && mod && !e.altKey) { e.preventDefault(); kbToggleKeys(); }
    else if (pend) { /* a new line that is not saved yet only takes the plain editing keys below */ if (e.key === "Enter" && plain && !e.shiftKey) { e.preventDefault(); kbEnter(n, ta, sib, ctx); } else if (e.key === "Backspace" && plain && ta.value === "" && ta.selectionStart === 0) { e.preventDefault(); kbBackspace(n, ta, sib, ctx); } else if (e.key === "Escape") { /* handled globally */ } }
    else if (e.key === "Enter" && e.altKey && !mod && !e.shiftKey) { e.preventDefault(); kbAddInside(n, ta, ctx); }
    else if (e.key === "Enter" && mod && !e.altKey && !e.shiftKey) { e.preventDefault(); kbToggleDone(n, ta, ctx); }
    else if (e.key === "Enter" && e.shiftKey && !mod && !e.altKey) { e.preventDefault(); kbNoteEditor(n, ta, ctx); }
    else if (e.key === "ArrowDown" && mod && !e.altKey && !e.shiftKey) { e.preventDefault(); kbFoldLine(n, ta, true); }
    else if (e.key === "ArrowUp" && mod && !e.altKey && !e.shiftKey) { e.preventDefault(); kbFoldLine(n, ta, false); }
    else if (e.key === "ArrowRight" && e.ctrlKey && e.shiftKey && !e.altKey) { e.preventDefault(); kbZoomLine(n, ta, ctx, true); }
    else if (e.key === "ArrowLeft" && e.ctrlKey && e.shiftKey && !e.altKey) { e.preventDefault(); kbZoomLine(n, ta, ctx, false); }
    else if (e.key === "Enter" && plain && !e.shiftKey) { e.preventDefault(); kbEnter(n, ta, sib, ctx); }
    else if (e.key === "Tab" && plain) { e.preventDefault(); kbTab(n, ta, ctx, prev, out, e.shiftKey, sib); }
    else if (e.key === "Backspace" && plain && ta.value === "" && ta.selectionStart === 0) { e.preventDefault(); kbBackspace(n, ta, sib, ctx); }
    else if (e.key === "ArrowUp" && plain && !e.shiftKey && (oneRow || ta.selectionStart === 0)) { if (hop(-1, ta.selectionStart)) e.preventDefault(); }
    else if (e.key === "ArrowDown" && plain && !e.shiftKey && (oneRow || ta.selectionEnd === ta.value.length)) { if (hop(1, ta.selectionStart)) e.preventDefault(); }
    else if (e.key === "ArrowLeft" && plain && !e.shiftKey && ta.selectionStart === 0 && ta.selectionEnd === 0) { if (hop(-1, -1)) e.preventDefault(); }
    else if (e.key === "ArrowRight" && plain && !e.shiftKey && ta.selectionStart === ta.value.length) { if (hop(1, 0)) e.preventDefault(); }
  });
  ta.addEventListener("paste", (e) => kbPaste(e, n, ta, sib, ctx));
  ta.addEventListener("contextmenu", (e) => { if (n.pending) return; e.preventDefault(); kbLineMenu(e, n, ta, sib, ctx); });
  requestAnimationFrame(fit); setTimeout(fit, 0);
  return ta;
}
const kbMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const kbK = (win, mac) => (kbMac ? mac : win);                     // the key names for this computer
// Deletes lines, and offers Undo: the lines (and what is inside them) are recreated where they were, with new links.
function kbParentInfo(top, rootId, id) {
  const walk = (list, pid) => { for (const x of list || []) { if (x.id === id) return { parentId: pid, list }; const f = walk(x.children, x.id); if (f) return f; } return null; };
  return walk(top, rootId);
}
// Deletes one line (with everything under it) and offers Undo: the line comes back with its sub-lines, new link, and later siblings are moved after it to keep the order.
async function deleteWithUndo(node, parentId, sibIds, reload) {
  const sn = await kbQueued(() => snapshotTree(node));
  await kbQueued(() => call("DELETE", `/nodes/${node.id}`));
  kbDirty = true;
  const tail = (sibIds || []).slice(Math.max(0, (sibIds || []).indexOf(node.id) + 1)).filter((id) => id !== node.id);
  pushUndo(`Deleted “${shortName(node)}”` + (sn.truncated ? " (very large: part of it can't be restored)" : ""), async () => {
    await restoreTree(parentId, sn, kbQueued);
    if (parentId && tail.length && tail.length <= 60) for (const id of tail) { try { await kbQueued(() => call("POST", `/nodes/${id}/move`, { parent_id: parentId, position: "bottom" })); } catch (e) { /* that line is gone: skip it */ } }
    kbDirty = true; await reload();
  });
  await reload();
}
async function kbDeleteNodes(ctx, nodes) {
  if (nodes.some((x) => kbIsNotesLine(x) || kbIsRootLine(x))) { nodes = nodes.filter((x) => !kbIsNotesLine(x) && !kbIsRootLine(x)); kbStat("That line can't be deleted here.", "err", 4000); if (!nodes.length) return false; }
  const top = ctx.top || [], groups = new Map(), snaps = new Map();
  for (const x of nodes) { const p = kbParentInfo(top, ctx.rootId, x.id); if (!p) continue; if (!groups.has(p.parentId)) groups.set(p.parentId, { orig: p.list.map((y) => y.id), dels: [] }); groups.get(p.parentId).dels.push(x); }
  let cut = false;
  try { for (const x of nodes) { const sn = await kbQueued(() => snapshotTree(x)); if (sn.truncated) cut = true; snaps.set(x.id, sn); } } catch (e) { return false; }
  const total = nodes.length, r = await eachItem(nodes, (x) => deleteItem(x.id), kbQueued);
  nodes = r.done; kbDirty = true;
  if (!nodes.length) return true;
  for (const g of groups.values()) g.dels = g.dels.filter((x) => nodes.includes(x));      // Undo brings back only what was deleted
  const label = nodes.length === 1 ? `Deleted “${shortName(nodes[0])}”` : `Deleted ${nodes.length} lines`;
  pushUndo(label + (cut ? " (very large: part of it can't be restored)" : ""), async () => {
    for (const [pid, g] of groups) {
      const fresh = new Map();
      for (const x of g.dels) fresh.set(x.id, await restoreTree(pid, snaps.get(x.id), kbQueued));
      const tail = g.orig.slice(Math.max(0, g.orig.findIndex((id) => fresh.has(id))));
      if (tail.length <= 60) for (const id of tail) { try { await kbQueued(() => call("POST", `/nodes/${fresh.get(id) || id}/move`, { parent_id: pid, position: "bottom" })); } catch (e) { /* that line is gone: skip it */ } }
    }
    kbDirty = true; await ctx.reload();
  });
  if (r.failed) showError(partly("Deleted", r, total).message);
  return true;
}
// Selecting several lines (Edit mode): Shift+↓ / Shift+↑ from the end / start of a line, or Shift+click. Delete removes them all.
let kbSel = { colId: null, anchor: null, head: null, ids: [] };
const kbSelRows = (colEl) => [...colEl.querySelectorAll(".pl")].filter((r) => r.dataset.id && !String(r.dataset.id).startsWith("new"));
function kbSelPaint() { kbRoot().querySelectorAll(".pl.sel").forEach((r) => r.classList.remove("sel")); if (!kbSel.ids.length) return; kbRoot().querySelectorAll(".pl").forEach((r) => { if (kbSel.ids.includes(r.dataset.id)) r.classList.add("sel"); }); }
function kbSelClear() { if (!kbSel.ids.length && !kbSel.anchor) return; kbSel = { colId: null, anchor: null, head: null, ids: [] }; kbSelPaint(); }
function kbSelSet(colEl, anchor, head) {
  const rows = kbSelRows(colEl), ids = rows.map((r) => r.dataset.id), a = ids.indexOf(anchor), h = ids.indexOf(head);
  if (a < 0 || h < 0) { kbSelClear(); return; }
  kbSel = { colId: colEl.dataset.id, anchor, head, ids: ids.slice(Math.min(a, h), Math.max(a, h) + 1) };
  kbSelPaint();
  kbStat(`${kbSel.ids.length} line${kbSel.ids.length === 1 ? "" : "s"} selected. Delete removes them, Esc clears.`, "note", 4000);
}
function kbSelMove(ta, d) {
  const colEl = ta.closest(".kcol"), ids = kbSelRows(colEl).map((r) => r.dataset.id), i = ids.indexOf(kbSel.head);
  const j = Math.max(0, Math.min(ids.length - 1, i + d)); kbSelSet(colEl, kbSel.anchor, ids[j]);
  const r = colEl.querySelector(`.pl[data-id="${CSS.escape(ids[j])}"]`); if (r) r.scrollIntoView({ block: "nearest" });
}
// Keys while lines are selected. Returns true when the key was used up.
function kbSelKey(e, ctx, ta) {
  const k = e.key;
  if (["Shift", "Control", "Alt", "Meta"].includes(k)) return true;
  if (k === "Escape") { e.preventDefault(); e.stopPropagation(); kbSelClear(); return true; }
  if ((k === "ArrowDown" || k === "ArrowUp") && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); kbSelMove(ta, k === "ArrowDown" ? 1 : -1); return true; }
  if ((k === "Backspace" || k === "Delete") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); kbSelDelete(ctx, ta); return true; }
  kbSelClear(); return false;
}
async function kbSelDelete(ctx, ta) {
  const ids = kbSel.ids.slice(); if (!ids.length) return;
  try { await ta._flush(); } catch (e) { return; }
  const top = ctx.top || [], nodes = ids.map((id) => kbFindNode(top, id)).filter(Boolean);
  const keep = nodes.filter((x) => !nodes.some((y) => y !== x && kbFindNode(y.children, x.id)));
  if (!keep.length) { kbSelClear(); return; }
  const count = keep.reduce((t, x) => t + 1 + countBelow(x), 0), names = keep.slice(0, 5).map((x) => "• " + (shownName(x.name) || "(empty)").slice(0, 60)).join("\n");
  if (!(await confirmDel(keep, `Delete ${count} line${count === 1 ? "" : "s"} permanently?\n\n${names}${keep.length > 5 ? `\n…and ${keep.length - 5} more` : ""}${count > keep.length ? "\n\nLines inside the selected ones are deleted too." : ""}`))) { ta.focus(); return; }
  const colEl = ta.closest(".kcol"), rows = kbSelRows(colEl).map((r) => r.dataset.id), first = rows.indexOf(ids[0]), last = rows.indexOf(ids[ids.length - 1]);
  const near = rows.slice(0, first).reverse().find((x) => !ids.includes(x)) || rows.slice(last + 1).find((x) => !ids.includes(x));
  if (near) kbPendingFocus = { id: near, caret: -1 };
  kbSelClear(); ta.blur();
  try { await kbDeleteNodes(ctx, keep); } catch (e) { /* already shown */ }
  kbDirty = true; try { await ctx.reload(); } catch (e) { /* shown */ }
}
const kbSelMouse = (e) => {
  if (e.button !== 0 || !e.target.closest) return;
  const row = e.target.closest(".kcol.editing .pl");
  if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && row && !String(row.dataset.id).startsWith("new")) {
    const a = document.activeElement, anchor = kbSel.ids.length ? kbSel.anchor : (a && a.classList && a.classList.contains("pe-live") ? a.dataset.id : null);
    const colEl = row.closest(".kcol"); if (!anchor || colEl.dataset.id !== (kbSel.ids.length ? kbSel.colId : colEl.dataset.id)) return;
    e.preventDefault(); kbSelSet(colEl, anchor, row.dataset.id);
  } else if (kbSel.ids.length) kbSelClear();
};
kbColsEl.addEventListener("mousedown", kbSelMouse, true);
document.getElementById("itemTree").addEventListener("mousedown", kbSelMouse, true);
const KB_CYCLE = [["bullets", "a bullet"], ["todo", "a task"], ["numbered", "a numbered line"], ["h1", "heading 1"], ["h2", "heading 2"], ["h3", "heading 3"]];
function kbCyclePending(n, ta, sib, ctx) {
  if (ctx && ctx.col.kind === "calendar") return;                           // a new line that is not in WorkFlowy yet: the type is kept and used when it is created
  const i = KB_CYCLE.findIndex((x) => x[0] === kbType(n)); let nx = KB_CYCLE[(i + 1) % KB_CYCLE.length];
  if (nx[0] === "todo" && kbHostOn() && kbHost.noTodoTop && sib.real === kbHost.top) nx = KB_CYCLE[(i + 2) % KB_CYCLE.length];
  n.data = Object.assign({}, n.data, { layoutMode: nx[0] }); kbStat("Now " + nx[1], "note", 4000); kbRefocus(n, ta); kbRender();
}
function kbCycleType(n, ta, ctx) {
  if (ctx.col.kind === "calendar") return;                      // calendar lines are tasks
  const i = KB_CYCLE.findIndex((x) => x[0] === kbType(n)); let nx = KB_CYCLE[(i + 1) % KB_CYCLE.length];
  if (nx[0] === "todo" && kbHostOn() && kbHost.noTodoTop && kbHost.top.some((x) => x.id === n.id)) nx = KB_CYCLE[(i + 2) % KB_CYCLE.length];
  kbSetLineType(n, ta, ctx, nx[0]).then((done) => { if (done) kbStat("Now " + nx[1], "note", 4000); });
}
const kbFindLive = (id) => kbRoot().querySelector(`textarea.pe-live[data-id="${CSS.escape(String(id))}"]`);
let kbLockHooked = false;
function kbHookLock() {                                         // when Encrypt locks (idle, tab hidden), opened lines are saved sealed and closed
  if (kbLockHooked || !window.wbcryptLive) return; kbLockHooked = true;
  window.wbcryptLive.onLock(async () => {
    for (const t of [...document.querySelectorAll("textarea.pe-live, textarea.cd-live")].filter((x) => x._enc)) { try { await t._flush(); } catch (e) { /* the edit is dropped rather than left readable */ } }
    kbRevealed.clear(); cardRevealed.clear(); const a = document.activeElement; if (a && a.blur) a.blur(); kbRender(); if (!deferRedraw("render", render)) render();
  });
}
// An encrypted line is opened for editing right on the board: unlock if needed, then it becomes a live line until you leave it.
async function kbUnlockLine(n, ctx) {
  const C = window.wbcryptLive; if (!C || !C.ready()) return;
  if (!C.unlocked() && !(await C.unlock())) return;
  kbHookLock();
  const r = await C.reveal(visibleText(n.name));
  if (r.failed && !r.originals.length) { kbStat("That passphrase doesn't open this line.", "err", 6000); return; }
  kbRevealed.set(n.id, { text: r.text, originals: r.originals });
  kbPendingFocus = { id: n.id, caret: -1 }; kbRender();
}
// Ctrl/Cmd+Shift+E: encrypt the selected words (or the whole line) and close it, or take the encryption off the part the cursor is in.
async function kbCryptKey(n, ta, ctx) {
  if (ta._lock && !ta._enc) {                                   // a line with locked words: the key opens them (passphrase), as clicking a locked line used to
    try { await ta._flush(); } catch (e) { return; }
    if (!window.wbcryptLive || !window.wbcryptLive.ready()) { kbStat("Encryption is off, or the Encrypt add-on isn't installed.", "note", 5000); return; }
    ta.blur(); kbUnlockLine(n, ctx); return;                    // leave the box first, so the redraw that shows the opened line is not held back
  }
  const C = window.wbcryptLive;
  if (!C || !C.ready()) { kbStat("Encryption is off, or the Encrypt add-on isn't installed.", "note", 5000); return; }
  const a = ta.selectionStart, b = ta.selectionEnd;
  if (!C.unlocked()) {
    try { await ta._flush(); } catch (e) { return; }
    const ok = await C.unlock(); ta = kbFindLive(n.id) || ta;
    if (!ok) { ta.focus(); return; }
    ta.focus(); ta.setSelectionRange(a, b);
  }
  kbHookLock();
  const res = C.toggle(ta.value, ta.selectionStart, ta.selectionEnd);
  if (res.error) { kbStat(res.error, "note", 6000); return; }
  ta.value = res.next; ta.setSelectionRange(res.a, res.b); ta.dispatchEvent(new Event("input"));
  if (res.mode === "remove") { kbStat("That part will be saved as plain, readable text.", "note", 6000); return; }
  if (!ta._enc) { const rv = { text: ta.value, originals: [], saved: visibleText(n.name) }; unsavedText.delete(n.id + "|name"); ta._enc = rv; kbRevealed.set(n.id, rv); }
  ta.setSelectionRange(res.b, res.b);                         // stay in the line, with the cursor after the protected words: keep typing; it is saved sealed after a pause, and the line closes when you leave it
}
// Several lines pasted into a line: the first goes in at the cursor, the rest become new lines at the end of the list, indented as pasted.
async function kbPaste(e, n, ta, sib, ctx) {
  const raw = ((e.clipboardData && e.clipboardData.getData("text/plain")) || "").replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  if (!raw.includes("\n") || ta._enc || ta._lock) return;                   // one line pastes as usual
  e.preventDefault();
  const rows = raw.split("\n").filter((l) => l.trim()).map((l) => {
    const ind = (l.match(/^[ \t]*/)[0]), units = (ind.match(/\t/g) || []).length + Math.floor(ind.replace(/\t/g, "").length / 2);
    let body = l.trim(), type = "bullets", done = false, m;
    if ((m = body.match(/^(?:[-*•]\s+)?\[( |x|X)\]\s+(.*)$/))) { type = "todo"; done = m[1] !== " "; body = m[2]; }
    else if ((m = body.match(/^(#{1,3})\s+(.*)$/))) { type = "h" + m[1].length; body = m[2]; }
    else if ((m = body.match(/^[-*•]\s+(.*)$/))) body = m[1];
    else if ((m = body.match(/^\d+[.)]\s+(.*)$/))) { type = "numbered"; body = m[1]; }
    return { units, body, type, done };
  });
  const min = Math.min(...rows.map((r) => r.units)); let prevLvl = -1;
  rows.forEach((r) => { r.lvl = Math.max(0, Math.min(r.units - min, prevLvl + 1)); prevLvl = r.lvl; });
  if (rows.length > 30 && !confirm(`Paste ${rows.length} lines? Each one is a separate request to WorkFlowy, so it takes a while.`)) return;
  const first = rows[0], wasEmpty = !ta.value.trim();
  ta.setRangeText(first.body, ta.selectionStart, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input"));
  try {
    await ta._flush();
    if (wasEmpty && first.type !== "bullets") { await kbQueued(() => call("POST", `/nodes/${n.id}`, { layoutMode: first.type })); n.data = Object.assign({}, n.data, { layoutMode: first.type }); }
    const lastAt = [{ id: n.id }]; let lastId = n.id, made = 0;
    for (const r of rows.slice(1)) {
      const parentId = r.lvl === 0 ? sib.parentId : lastAt[r.lvl - 1].id;
      const name = await boardHooks.pipe("beforeSave", r.body, { node: { id: "paste" }, field: "name" });
      const res = await kbQueued(() => call("POST", "/nodes", { parent_id: parentId, name: typedText(name), layoutMode: r.type, position: "bottom" }));
      lastAt[r.lvl] = { id: res.item_id }; lastAt.length = r.lvl + 1; lastId = res.item_id; made++;
      if (r.done) await kbQueued(() => call("POST", `/nodes/${res.item_id}/complete`));
    }
    kbDirty = true; kbPendingFocus = { id: lastId, caret: -1 }; ta.blur(); kbStat(`Pasted ${rows.length} lines. The new ones were added at the end of the list.`, "note", 6000);
    await ctx.reload();
  } catch (x) { kbDirty = true; ta.blur(); try { await ctx.reload(); } catch (y) { /* shown */ } }
}
// Enter first saves the line, and only then opens the next one. What is typed in the meantime is held, and goes into the new line
// (on a slow connection it used to end up at the end of the line above).
async function kbHoldFlush(ta, more) {
  ta._hold = more || "";
  try { await ta._flush(); return ta._hold; }
  catch (e) {                                                   // not saved: nothing that was typed is lost, it stays in this line
    const rest = ta._hold.trim().replace(/\s*\n\s*/g, " "); if (rest && ta.isConnected) { ta._hold = null; ta.value = ta.value.replace(/\s+$/, "") + " " + rest; ta.dispatchEvent(new Event("input", { bubbles: true })); }
    throw e;
  } finally { ta._hold = null; }
}
function kbGiveHeld(id, held) {
  giveTyped(kbFindLive(id), held);
}
function giveTyped(ta, held) {                                  // the held text goes into the line that has just opened; more lines go on from there
  const t = held.replace(/^\n+/, ""); if (!t || !ta) return;
  const i = t.indexOf("\n"); ta.value = i < 0 ? t : t.slice(0, i); ta.setSelectionRange(ta.value.length, ta.value.length); ta.dispatchEvent(new Event("input", { bubbles: true }));
  if (i >= 0) ta._enter(t.slice(i + 1));
}
function kbHoldKeys(ta) {                                       // while a line is being saved after Enter: keep the keys instead of typing them into it
  ta.addEventListener("keydown", (e) => {
    if (ta._hold == null || e.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) ta._hold += "\n"; else if (e.key === "Backspace") ta._hold = ta._hold.slice(0, -1); else if (e.key.length === 1 || e.key === "Escape") return;
    e.preventDefault(); e.stopImmediatePropagation();
  });
  ta.addEventListener("beforeinput", (e) => { if (ta._hold == null || e.isComposing) return; e.preventDefault(); ta._hold += e.data || ""; });
  ta.addEventListener("paste", (e) => { if (ta._hold == null) return; e.preventDefault(); e.stopImmediatePropagation(); ta._hold += e.clipboardData.getData("text/plain").replace(/\r/g, ""); });
}
async function kbEnter(n, ta, sib, ctx, more) {
  if (ta._hold != null) return;
  let held; try { held = await kbHoldFlush(ta, more); } catch (e) { return; }
  if (kbIsRootLine(n)) { kbAddInside(n, ta, ctx, held); return; }          // Enter on the item itself starts a line inside it
  if (n.pending && !ta.value.trim()) return;                    // an empty new line: nothing to add after it
  if (ctx.col.kind === "calendar" && !n.pending) {                   // like the week-board cards: Enter goes to the next line, and only the last line of the day starts a new one
    const all = [...ta.closest(".kcol").querySelectorAll("textarea.pe-live")], nx = all[all.indexOf(ta) + 1];
    if (nx) { nx.focus(); nx.setSelectionRange(0, 0); nx.scrollIntoView({ block: "nearest" }); const h = held.trim().replace(/\s*\n\s*/g, " "); if (h) { nx.setRangeText(h, 0, 0, "end"); nx.dispatchEvent(new Event("input", { bubbles: true })); } return; }
  }
  const list = sib.real, last = list[list.length - 1];
  if (last && last.id !== n.id && ctx.col.kind !== "calendar") kbStat("New lines are added at the end of the list: WorkFlowy can't insert a line in the middle.", "note", 7000);
  const tn = kbType(n), nextType = ctx.col.kind === "calendar" ? "todo" : (tn === "todo" || tn === "numbered") ? tn : "bullets";       // Enter on a task or numbered line continues with the same kind
  const nn = { id: "new" + (++kbNewSeq), pending: true, name: "", note: "", children: [], data: { layoutMode: nextType } };
  list.push(nn);
  if (sib.virt) { const hs = list.filter((x) => kbType(x) === "h1"); if (hs.length) { kbHeadShut.delete(hs[hs.length - 1].id); kbSaveHeadShut(); } }     // make sure the group it lands in is open
  kbPendingFocus = { id: nn.id, caret: 0 }; ta.blur(); kbRender(); kbGiveHeld(nn.id, held);
}
async function kbTab(n, ta, ctx, prev, out, shift, sib) {
  if (kbIsNotesLine(n) || kbIsRootLine(n)) return;
  try { await ta._flush(); } catch (e) { return; }
  if (n.pending) return;
  const caret = ta.selectionStart;
  if (!shift) {
    if (!prev) { kbStat("There is no line above to indent under.", "note", 5000); return; }
    ta.blur(); kbPendingFocus = { id: n.id, caret };
    const idx = sib ? sib.real.findIndex((x) => x.id === n.id) : -1, after = idx >= 0 ? sib.real.slice(idx + 1).map((x) => x.id) : [], home = sib ? sib.parentId : null;
    try {
      await kbQueued(() => call("POST", `/nodes/${n.id}/move`, { parent_id: prev.id, position: "bottom" })); kbDirty = true; kbSetOpen(prev.id, true);
      if (home && idx >= 0 && after.length <= 60) pushUndo(`Indented “${shortName(n)}”`, async () => {     // back to its old place: out to the end of the old list, then the lines that followed it go after it
        await kbQueued(() => call("POST", `/nodes/${n.id}/move`, { parent_id: home, position: "bottom" }));
        for (const id of after) { try { await kbQueued(() => call("POST", `/nodes/${id}/move`, { parent_id: home, position: "bottom" })); } catch (e) { /* gone */ } }
        kbDirty = true; await ctx.reload();
      });
      await ctx.reload();
    } catch (e) { /* already shown */ }
  } else {
    if (!out) { kbStat("This line is already at the top of this view.", "note", 5000); return; }
    ta.blur(); kbPendingFocus = { id: n.id, caret };
    try { await kbOutdent(n, out.parent, out.grandId, ctx); kbDirty = true; } catch (e) { showError(e.message); }
  }
}
async function kbBackspace(n, ta, sib, ctx) {
  if (kbIsRootLine(n)) return;
  const l = [...ta.closest(".kcol").querySelectorAll("textarea.pe-live")], p = l[l.indexOf(ta) - 1];
  if (n.pending) { if (p) kbPendingFocus = { id: p.dataset.id, caret: -1 }; ta.blur(); kbDropPending(n, sib); return; }
  if ((n.children || []).length || (n.note && n.note.trim())) { kbStat("This line has lines or a note inside it, so Backspace won't delete it.", "note", 5000); return; }
  ta.blur(); if (p) kbPendingFocus = { id: p.dataset.id, caret: -1 };
  try { await kbDeleteNodes(ctx, [kbFindNode(ctx.top, n.id) || n]); kbDirty = true; await ctx.reload(); } catch (e) { /* already shown */ }
}
const kbLink = (id) => "https://workflowy.com/#/" + String(id).slice(-12);
function kbRefocus(n, ta) { kbPendingFocus = { id: n.id, caret: ta ? ta.selectionStart : 0 }; if (ta) ta.blur(); }
async function kbDeleteLine(n, ta, sib, ctx) {
  try { await ta._flush(); } catch (e) { return; }
  if (kbIsRootLine(n) || kbIsNotesLine(n)) { kbStat("That line can't be deleted here.", "err", 4000); return; }
  if (n.pending) { kbBackspace(n, ta, sib, ctx); return; }
  const below = countBelow(n), label = shownName(n.name) || "(empty)";
  if (!(await confirmDel([n], `Delete this line permanently?\n\n"${label}"` + (below ? `\n\nIts ${below} line${below === 1 ? "" : "s"} underneath will be deleted too.` : "")))) { ta.focus(); return; }
  const l = [...ta.closest(".kcol").querySelectorAll("textarea.pe-live")], p = l[l.indexOf(ta) - 1] || l[l.indexOf(ta) + 1];
  if (p) kbPendingFocus = { id: p.dataset.id, caret: -1 };
  ta.blur();
  try { await kbDeleteNodes(ctx, [kbFindNode(ctx.top, n.id) || n]); kbDirty = true; await ctx.reload(); } catch (e) { /* already shown */ }
}
async function kbAddInside(n, ta, ctx, more) {
  if (ta._hold != null) return;
  let held; try { held = await kbHoldFlush(ta, more); } catch (e) { return; }
  const base = kbFindNode(ctx.top, n.id) || n, nn = { id: "new" + (++kbNewSeq), pending: true, name: "", note: "", children: [], data: { layoutMode: ctx.col.kind === "calendar" ? "todo" : "bullets" } };
  (base.children = base.children || []).push(nn);
  if (n._g) { kbHeadShut.delete(n.id); kbSaveHeadShut(); } else kbSetOpen(n.id, true);
  kbPendingFocus = { id: nn.id, caret: 0 }; ta.blur(); kbRender(); kbGiveHeld(nn.id, held);
}
function kbFoldLine(n, ta, open) {
  const kids = (n.children || []).concat(n._g || []); if (!kids.length) return;
  if (n._g) { if (open) kbHeadShut.delete(n.id); else kbHeadShut.add(n.id); kbSaveHeadShut(); } else kbSetOpen(n.id, open);
  kbRefocus(n, ta); kbRender();
}
async function kbToggleDone(n, ta, ctx) {
  if (kbType(n) !== "todo") { kbStat("Ctrl+Enter ticks a task. Make this line a task from the right-click menu.", "note", 5000); return; }
  try { await ta._flush(); } catch (e) { return; }
  const done = !n.completedAt; kbRefocus(n, ta);
  try { await kbQueued(() => call("POST", `/nodes/${n.id}/${done ? "complete" : "uncomplete"}`)); n.completedAt = done ? Math.floor(Date.now() / 1000) : null; kbDirty = true; kbRender(); } catch (e) { /* already shown */ }
}
function kbZoomLine(n, ta, ctx, into) {
  if (ctx.col.kind === "calendar" || kbView(ctx.col) !== "outline") return;
  const path = kbZoomPath(ctx.col);
  ta.blur();                                                    // a line being edited holds back redraws
  if (into) kbSetZoom(ctx.col, [...path, { id: n.id, name: shownVisible(n.name).slice(0, 80) }]);
  else if (path.length) kbSetZoom(ctx.col, path.slice(0, -1));
}
let kbNoteOpen = null;                                          // the line whose (still empty) note field is open
const kbSealedNote = (n) => /wbenc1\.[A-Za-z0-9_-]{59,}/.test(visibleText(n.note || ""));
async function kbNoteEditor(n, ta, ctx) {
  try { await ta._flush(); } catch (e) { return; }
  if (kbSealedNote(n)) { const t = ta.closest(".t"); if (t) startEdit(n, t, () => ctx.reload(), null, { type: true }); return; }     // encrypted notes still open through the editor
  const have = ta.closest(".t").querySelector(`textarea.pe-nt[data-for="${CSS.escape(String(n.id))}"]`);
  if (have) { have.focus(); have.setSelectionRange(have.value.length, have.value.length); return; }
  kbNoteOpen = n.id; kbPendingFocus = { id: n.id, caret: -1, note: true }; ta.blur(); kbRender();
}
// The note, as a field right under its line.
function kbNoteField(n, ctx) {
  const ta = document.createElement("textarea"); ta.className = "pe-nt"; ta.rows = 1; ta.dataset.for = n.id; ta.placeholder = "Note"; ta.setAttribute("aria-label", "Note"); ta.value = visibleText(n.note || "");
  let base = ta.value, timer = null;
  const fit = autoFit(ta);
  putUnsaved(ta, n, "note");
  ta._flush = async () => {
    clearTimeout(timer); timer = null; kbUnsaved.delete(ta);
    const next = ta.value.replace(/\s+$/, "");
    if (next === base.replace(/\s+$/, "")) { saveWorked(ta, n.id, "note"); return; }
    await kbQueued(async () => {
      const t2 = await boardHooks.pipe("beforeSave", next, { node: n, field: "note" });
      const theirs = await guardFresh(n, "note");
      if (theirs != null) { const o2 = kbFindNode(ctx.top, n.id); if (o2) o2.note = theirs; base = visibleText(theirs); ta.value = base; saveWorked(ta, n.id, "note"); return; }
      const note = t2 === "" ? "" : applyEdit(n.note || "", t2);
      await call("POST", `/nodes/${n.id}`, { note }); n.note = note; n._chk = Date.now(); const o = kbFindNode(ctx.top, n.id); if (o) o.note = note;
      base = next; kbDirty = true; saveWorked(ta, n.id, "note");
    }).catch((e) => { saveFailed(ta, n, "note", next); throw e; });
  };
  ta.addEventListener("input", () => { fit(); kbUnsaved.add(ta); kbStat("Unsaved…"); clearTimeout(timer); timer = setTimeout(() => ta._flush().catch(() => {}), KB_PAUSE); });
  ta.addEventListener("blur", () => { ta._flush().then(() => { if (!ta.value.trim()) { if (kbNoteOpen === n.id) kbNoteOpen = null; if (!(n.note || "").trim() && !deferRedraw("kbRender", kbRender)) kbRender(); } }).catch(() => {}); setTimeout(flushRedraws, 40); });
  const nav = (d) => { const l = [...ta.closest(".kcol").querySelectorAll("textarea.pe-live, textarea.pe-nt, .t.klocked")], t = l[l.indexOf(ta) + d]; if (!t) return false; t.focus(); if (t.tagName === "TEXTAREA") { const c = d < 0 ? t.value.length : 0; t.setSelectionRange(c, c); } t.scrollIntoView({ block: "nearest" }); return true; };
  ta.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    if (e.key === "Enter" && e.shiftKey && plain) { e.preventDefault(); const l = kbFindLive(n.id); if (l) { l.focus(); l.setSelectionRange(l.value.length, l.value.length); } }
    else if (e.key === "ArrowUp" && plain && !e.shiftKey && ta.selectionStart === 0 && ta.selectionEnd === 0) { if (nav(-1)) e.preventDefault(); }
    else if (e.key === "ArrowDown" && plain && !e.shiftKey && ta.selectionStart === ta.value.length) { if (nav(1)) e.preventDefault(); }
    else if (e.key === "/" && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); kbToggleKeys(); }
    else if (e.code === "KeyZ" && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); ta.blur(); doUndo(); }
  });
  requestAnimationFrame(fit); setTimeout(fit, 0);
  return ta;
}
async function kbSetLineType(n, ta, ctx, type) {
  if (ctx.col.kind === "calendar") return false;
  if (type === "todo" && kbHostOn() && kbHost.noTodoTop && kbHost.top.some((x) => x.id === n.id)) { kbStat("A task at the top of a day belongs on the board cards. Indent it under a line first.", "err", 5000); return false; }
  try { await ta._flush(); } catch (e) { return; }
  kbRefocus(n, ta);
  try { await kbQueued(() => call("POST", `/nodes/${n.id}`, { layoutMode: type })); const o = kbFindNode(ctx.top, n.id); if (o) o.data = Object.assign({}, o.data, { layoutMode: type }); n.data = Object.assign({}, n.data, { layoutMode: type }); kbDirty = true; kbRender(); return true; } catch (e) { /* already shown */ }       // a heading 1 on a grouped column is a copy: the real line is updated too
}
async function kbMoveEnd(n, ta, sib, ctx, where) {
  try { await ta._flush(); } catch (e) { return; }
  kbRefocus(n, ta);
  try { await kbQueued(() => call("POST", `/nodes/${n.id}/move`, { parent_id: sib.parentId, position: where })); kbDirty = true; await ctx.reload(); } catch (e) { /* already shown */ }
}
// Move a line (with everything under it) to a day. A bullet or numbered line becomes a task, because only tasks show on a day.
function kbMoveToDay(n, ta, sib, ctx, first) {
  const anchor = (ta && ta.isConnected ? ta : null) || kbMenu, oldParent = sib.parentId, oldType = kbType(n), label = (shownVisible(n.name) || "line").slice(0, 40);
  setTimeout(() => openMovePop(anchor, key(todayDate()), async (to, mode) => {       // opened after the menu click has finished, or the page's click-away would close it at once
    if (!ISO_DAY.test(to)) return;
    const toTask = oldType === "bullets" || oldType === "numbered"; let places = null;
    try {
      if (ta && ta._flush) { try { await ta._flush(); } catch (e) { /* shown already */ } }
      if (mode === "mirror") {                               // the line stays where it is, so its type stays too
        await mirrorMany([{ id: n.id, from: oldParent, name: label, node: n }], to); kbDirty = true; if (ta && ta.isConnected) ta.blur();
        await ctx.reload(); if (!deferRedraw("render", render)) render();      // the board behind shows it too
        if (oldType !== "todo") kbStat(`Mirrored to ${dayLabel(to)}. A line that isn't a task shows on a day only when it has tasks under it.`, "note", 6000);
        return;
      }
      await kbQueued(async () => {
        places = await keepPlaces([{ id: n.id, parent: oldParent }]);
        await call("POST", `/nodes/${n.id}/move`, { parent_id: to, position: "bottom" });
        if (toTask) await call("POST", `/nodes/${n.id}`, { layoutMode: "todo" });
      });
      kbDirty = true; if (ta && ta.isConnected) ta.blur();
      await ctx.reload();
      if (!toTask && oldType !== "todo") kbStat(`Moved to ${dayLabel(to)}. A ${oldType === "bullets" ? "bullet" : oldType.startsWith("h") ? "heading" : oldType} only shows on a day once it is a task.`, "note", 6000);
      else kbStat(`Moved to ${dayLabel(to)}` + (toTask ? " as a task" : ""), "", 3000);
      pushUndo(`Moved “${label}” to ${dayLabel(to)}`, async () => {
        places.begin(); await places.back(oldParent, n.id);
        if (toTask) await call("POST", `/nodes/${n.id}`, { layoutMode: oldType });
        kbDirty = true; await ctx.reload();
      });
    } catch (x) { showError(x.message); try { await ctx.reload(); } catch (e) { /* nothing more to do */ } }
  }, { mirror: !n.pending, mode: first }), 0);
}
function kbLineMenu(e, n, ta, sib, ctx) {
  kbMenu.textContent = ""; kbMenuLine = ta;
  const add = (label, fn, hint, feat) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = () => { kbMenu.hidden = true; fn(); }; if (feat && !wf[feat]) wfOffBtn(b, feat, label); kbMenu.appendChild(b); };
  if (kbSel.ids.length > 1 && kbSel.ids.includes(n.id)) {
    add(`Delete ${kbSel.ids.length} selected lines`, () => kbSelDelete(ctx, ta), "Delete"); add("Clear the selection", () => kbSelClear(), "Esc");
    kbMenu.hidden = false; kbMenu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - kbMenu.offsetWidth - 8)) + "px"; kbMenu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - kbMenu.offsetHeight - 8)) + "px"; return;
  }
  const type = kbType(n);
  add("Add a line inside", () => kbAddInside(n, ta, ctx), kbK("Alt+Enter", "Option+Enter"));
  if (type === "todo") add(n.completedAt ? "Mark not done" : "Mark done", () => kbToggleDone(n, ta, ctx), kbK("Ctrl+Enter", "Cmd+Enter"));
  add("Edit the note…", () => kbNoteEditor(n, ta, ctx), "Shift+Enter");
  if (ctx.col.kind !== "calendar") for (const [ty, label] of [["bullets", "Bullet"], ["todo", "Task"], ["numbered", "Numbered"], ["h1", "Heading 1"], ["h2", "Heading 2"], ["h3", "Heading 3"]]) if (type !== ty) add("Make it " + (ty === "todo" ? "a task" : ty === "bullets" ? "a bullet" : ty === "numbered" ? "a numbered line" : label.toLowerCase()), () => kbSetLineType(n, ta, ctx, ty));
  if (ctx.col.kind !== "calendar") add("Change the type (next one)", () => kbCycleType(n, ta, ctx), kbK("Alt+Shift+T", "Option+Shift+T"));
  if (encShows(n) && window.wbcryptLive && window.wbcryptLive.ready()) add("Encrypt, or remove encryption", () => kbCryptKey(n, ta, ctx), kbK("Alt+Shift+E", "Option+Shift+E"));
  if (ctx.col.kind === "calendar" && !n.pending && type === "todo") add("Repeat…", () => setTimeout(() => openRepeatPop(ta, n, kbCalState(ctx.col).sel, null, async () => { await ctx.reload(); }), 0), "", "rep");
  if (ctx.col.kind !== "calendar" && !n.pending && sib && sib.parentId && !kbIsRootLine(n)) add("Move to a day…", () => kbMoveToDay(n, ta, sib, ctx));
  if (canMirror() && ctx.col.kind !== "calendar" && !n.pending && sib && sib.parentId && !kbIsRootLine(n)) add("Mirror to a day…", () => kbMoveToDay(n, ta, sib, ctx, "mirror"));
  if (ctx.col.kind !== "calendar" && kbView(ctx.col) === "outline") add("Zoom into this line", () => kbZoomLine(n, ta, ctx, true), "Ctrl+Shift+→");
  if (ctx.lane && sib.real === ctx.top) for (const t of (kbData[ctx.col.id] || {}).cards || []) if (t.id !== ctx.lane.id) add("Move to “" + (shownVisible(t.name) || "(empty)").slice(0, 30) + "”", () => kbMoveToTitle(n, ta, ctx, t));
  add("Move to the top of its list", () => kbMoveEnd(n, ta, sib, ctx, "top"));
  add("Move to the bottom of its list", () => kbMoveEnd(n, ta, sib, ctx, "bottom"));
  const a = document.createElement("a"); a.href = kbLink(n.id); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Open in WorkFlowy ↗"; a.style.cssText = "display:block;padding:7px 8px;font-size:14px;color:inherit;text-decoration:none;"; a.onclick = () => { kbMenu.hidden = true; }; kbMenu.appendChild(a);
  add("Copy raw data (for support)", async () => {
    try {
      kbStat("Reading the line…", "", 1500);
      const kids = await fetchTree(n.id, 4);
      const strip = (x) => ({ id: x.id, name: x.name, note: x.note, priority: x.priority, completedAt: x.completedAt, layoutMode: x.data && x.data.layoutMode, children: (x.children || []).map(strip) });
      const txt = JSON.stringify({ ...strip(n), children: kids.map(strip) }, null, 1);
      try { await navigator.clipboard.writeText(txt); kbStat("Raw data copied: paste it into the chat", "", 3000); }
      catch (x) { const t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); kbStat(ok ? "Raw data copied: paste it into the chat" : "Couldn't copy the raw data", ok ? "" : "err", 3000); }
    } catch (x) { kbStat("Couldn't read the line", "err", 3000); }
  });
  if (canExport()) add("Export…", () => openExport(n.id));
  add("Copy the link", () => { try { navigator.clipboard.writeText(kbLink(n.id)); kbStat("Link copied", "", 2000); } catch (x) { kbStat("Couldn't copy the link", "err", 3000); } });
  add("Delete this line", () => kbDeleteLine(n, ta, sib, ctx), kbK("Alt+Shift+D", "Option+Shift+D"));
  kbMenu.hidden = false;
  const w = kbMenu.offsetWidth, h = kbMenu.offsetHeight;
  kbMenu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - w - 8)) + "px";
  kbMenu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - h - 8)) + "px";
}
const kbKeysEl = document.getElementById("kbKeys");
function kbToggleKeys() {
  if (!kbKeysEl.hidden) { kbKeysEl.hidden = true; return; }
  const G = (t) => ({ group: t });
  const rows = [G("Moving around"), ["Put the cursor in a line", "Click the line", "Click the line"], ["Go to the line above or below", "↑ / ↓ (← / → at the ends)", "↑ / ↓ (← / → at the ends)"], ["Zoom into the line, or up one level", "Ctrl+Shift+→ / ←", "Control+Shift+→ / ←"], ["Open or close the branch", "Ctrl+↓ / ↑", "Cmd+↓ / ↑"], ["Leave the line", "Esc", "Esc"],
    G("Adding and removing lines"), ["Add a line at the end of the list", "Enter", "Enter"], ["Add a line inside this one", "Alt+Enter", "Option+Enter"], ["Paste several lines (first at the cursor, the rest at the end)", "Ctrl+V", "Cmd+V"], ["Delete the line (asks first)", "Alt+Shift+D (or Ctrl+Shift+D)", "Option+Shift+D (or Control+Shift+D)"], ["Remove an empty line", "Backspace", "Backspace"], ["Select several lines (Shift+↓ at a line's end, Shift+↑ at its start)", "Shift+↓ / ↑, or Shift+click", "Shift+↓ / ↑, or Shift+click"], ["Delete the selected lines (asks first)", "Delete or Backspace", "Delete or Backspace"],
    G("Changing a line"), ["Indent under the line above, or outdent", "Tab / Shift+Tab", "Tab / Shift+Tab"], ["Change the type: bullet, task, heading 1 to 3", "Alt+Shift+T", "Option+Shift+T"], ["Tick or untick a task", "Ctrl+Enter", "Cmd+Enter"], ["Open the note under the line (Shift+Enter again or Esc comes back)", "Shift+Enter", "Shift+Enter"], ["Undo the last delete or indent (also the Undo button)", "Alt+Shift+Z", "Option+Shift+Z"], ["Open the line menu (type, move, link)", "Right-click the line", "Right-click or Control+click"],
    G("Encryption (Encrypt add-on)"), ["Encrypt the selected words, or the line", "Alt+Shift+E (or Ctrl+Shift+E)", "Option+Shift+E (or Cmd+Shift+E)"], ["Unlock an encrypted line to edit it here", "Click it, or Enter on it", "Click it, or Enter on it"],
    G("Help"), ["Show or hide this list", "Ctrl+/", "Cmd+/"]];
  kbKeysEl.innerHTML = "<h3>Edit mode shortcuts</h3><table><tr class=\"kkh\"><th>Action</th><th>Windows / Linux</th><th>Mac</th></tr>" + rows.map((r) => r.group ? `<tr class="kg"><td colspan="3">${r.group}</td></tr>` : `<tr class="${kbMac ? "mac" : "win"}"><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("") + "</table><small>Your computer's keys are in bold.</small>";
  kbKeysEl.hidden = false;
}
document.getElementById("kbKeysBtn").onclick = (e) => { e.stopPropagation(); kbToggleKeys(); };
document.addEventListener("click", (e) => { if (!kbKeysEl.hidden && !kbKeysEl.contains(e.target) && e.target.id !== "kbKeysBtn") kbKeysEl.hidden = true; });
window.addEventListener("beforeunload", (e) => { if ([...kbUnsaved].some((t) => t.isConnected) || kbSaving || unsavedText.size || (rvIsOpen() && (rvBusy || rvUnsaved()))) { e.preventDefault(); e.returnValue = ""; } });
async function kbMoveToTitle(n, ta, ctx, t) {
  try { await ta._flush(); } catch (e) { return; }
  ta.blur();
  try { await kbQueued(() => call("POST", `/nodes/${n.id}/move`, { parent_id: t.id, position: "bottom" })); kbDirty = true; await kbLoadOne(ctx.col, true); kbStat("Moved to “" + (shownVisible(t.name) || "(empty)") + "”", "ok", 3000); kbRender(); } catch (e) { /* already shown */ }
}
async function kbOutdent(n, parent, grandId, ctx) {        // as the Daily page: the line goes right below its parent
  const kids = async (id) => (((await call("GET", `/nodes?parent_id=${id}`)) || {}).nodes || []).slice().sort((a, b) => a.priority - b.priority);
  const grandKids = await kids(grandId), pi = grandKids.findIndex((x) => x.id === parent.id);
  const after = (pi < 0 ? [] : grandKids.slice(pi + 1)).filter((x) => x.id !== n.id);
  const oldKids = await kids(parent.id), ni = oldKids.findIndex((x) => x.id === n.id), stayed = ni < 0 ? [] : oldKids.slice(ni + 1);
  if (after.length > 25 && !confirm(`To place this line right below its parent, ${after.length} lines that follow the parent have to be re-ordered. Continue?`)) return;
  await call("POST", `/nodes/${n.id}/move`, { parent_id: grandId, position: "bottom" });
  for (const x of after) await call("POST", `/nodes/${x.id}/move`, { parent_id: grandId, position: "bottom" });
  pushUndo(`Outdented “${shortName(n)}”`, async () => {
    await call("POST", `/nodes/${n.id}/move`, { parent_id: parent.id, position: "bottom" });
    for (const x of stayed) await call("POST", `/nodes/${x.id}/move`, { parent_id: parent.id, position: "bottom" });
    await ctx.reload();
  });
  await ctx.reload();
}
// Where a reordered line lands among every sibling, including ones hidden by Hide completed.
// visualIds is the new on-screen order of this level. endId is the first sibling after a heading's drawn group.
function kbSiblingIndex(real, visualIds, id, endId) {
  const sibs = (real || []).slice().sort((a, b) => (a.priority || 0) - (b.priority || 0)).map((n) => n.id).filter((s) => s !== id);
  const at = visualIds.indexOf(id);
  if (at < 0) return sibs.length;
  for (let i = at + 1; i < visualIds.length; i++) { const j = sibs.indexOf(visualIds[i]); if (j >= 0) return j; }
  if (endId) { const j = sibs.indexOf(endId); if (j >= 0) return j; }
  return sibs.length;
}
function kbSiblingList(colId, parentId) {
  const st = kbData[colId] || {}, cal = kbCal[colId];
  const walk = (list) => { if (!list) return null; for (const n of list) { if (n.id === parentId) return n.children || []; const hit = walk(n.children); if (hit) return hit; } return null; };
  if (parentId === colId) return st.tree || st.cards || [];
  const zt = kbZoomTop({ id: colId }); if (zt && zt.id === parentId && st.tree) return st.tree;
  if (cal && cal.sel === parentId) return cal.tree || [];
  if (st.lanes && st.lanes[parentId]) return st.lanes[parentId];
  return walk(st.tree) || walk(st.cards) || (st.lanes && Object.keys(st.lanes).map((id) => walk(st.lanes[id])).find(Boolean)) || (cal && walk(cal.tree)) || [];
}
function kbLine(n, level, prev, out, fold, ctx, sib) {
  const mode = kbType(n), row = document.createElement("div"), zoomable = ctx.col.kind !== "calendar" && kbView(ctx.col) === "outline";
  row.className = "pl" + (mode === "todo" && n.completedAt ? " done" : "") + (/^h[1-3]$/.test(mode) ? " h" : "") + (kbSel.ids.includes(n.id) ? " sel" : ""); row.style.paddingLeft = level * 28 + "px"; row.dataset.id = n.id;
  const tg = document.createElement(fold ? "button" : "span"); tg.className = "tg";
  if (fold) { tg.textContent = fold === "open" ? "▾" : "▸"; tg.title = fold === "open" ? "Close this branch" : "Open this branch"; tg.setAttribute("aria-label", tg.title); tg.addEventListener("click", () => { if (n._g) { if (fold === "open") kbHeadShut.add(n.id); else kbHeadShut.delete(n.id); kbSaveHeadShut(); } else kbSetOpen(n.id, fold !== "open"); if (kbAddingFor === n.id) kbAddingFor = null; kbRender(); }); }
  row.appendChild(tg);
  // Grip handle for drag-to-reorder in item view (direct children = level 1)
  if (viewItem && level === 1 && ctx.col.id === "_item") {
    row.draggable = true;
    const grip = document.createElement("button");
    grip.className = "grip"; grip.textContent = "⠿"; grip.title = "Drag to reorder";
    grip.setAttribute("aria-label", "Drag to reorder");
    grip.addEventListener("mousedown", () => { row.draggable = true; });
    grip.addEventListener("touchstart", () => { row.draggable = true; }, { passive: true });
    row.appendChild(grip);
  } else if (ctx.col && ctx.col.id !== "_page" && ctx.col.id !== "_item" && kbEditOn(ctx.col) && sib && sib.parentId && !n.pending) {
    // Panes, while editing: the handle moves this line among the lines that share its parent. Dragging the line itself still changes its parent.
    row.dataset.rkey = sib.rkey; row.dataset.rparent = sib.parentId; row.dataset.rcol = ctx.col.id; if (sib.end) row.dataset.rend = sib.end;
    const grip = document.createElement("button");
    grip.type = "button"; grip.className = "grip"; grip.textContent = "⠿"; grip.title = "Drag to move up or down within this level"; grip.setAttribute("aria-label", grip.title);
    const arm = (e) => {
      row.draggable = true; row.dataset.reorder = "1";
      const up = () => { if (!kbReorder) { row.draggable = false; delete row.dataset.reorder; } };
      window.addEventListener(e.type === "touchstart" ? "touchend" : "mouseup", up, { once: true });
    };
    grip.addEventListener("mousedown", arm);
    grip.addEventListener("touchstart", arm, { passive: true });
    row.appendChild(grip);
    row.addEventListener("dragstart", (e) => {
      if (row.dataset.reorder !== "1") return;
      kbReorder = { id: n.id, key: sib.rkey, parentId: sib.parentId, end: sib.end || "", name: (shownVisible(n.name) || "line").replace(/\s+/g, " ").trim().slice(0, 40) || "line" };
      row.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", JSON.stringify({ reorder: true, id: n.id }));
      e.stopPropagation();
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("dragging"); row.draggable = false; delete row.dataset.reorder;
      setTimeout(() => { kbReorder = null; document.querySelectorAll(".pl.drag-over-above, .pl.drag-over-below").forEach((el) => el.classList.remove("drag-over-above", "drag-over-below")); }, 0);
    });
    row.addEventListener("dragover", (e) => {
      if (!kbReorder) return;
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll(".pl.drag-over-above, .pl.drag-over-below").forEach((el) => el.classList.remove("drag-over-above", "drag-over-below"));
      if (row.dataset.rkey !== kbReorder.key || row.dataset.id === kbReorder.id) return;
      const mid = row.getBoundingClientRect();
      row.classList.add(e.clientY < mid.top + mid.height / 2 ? "drag-over-above" : "drag-over-below");
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over-above", "drag-over-below"));
    row.addEventListener("drop", async (e) => {
      if (!kbReorder) return;
      e.preventDefault(); e.stopPropagation();
      const info = kbReorder; kbReorder = null;
      document.querySelectorAll(".pl.drag-over-above, .pl.drag-over-below").forEach((el) => el.classList.remove("drag-over-above", "drag-over-below"));
      if (row.dataset.rkey !== info.key || row.dataset.id === info.id) return;
      const above = e.clientY < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2;
      const mates = [...row.parentElement.querySelectorAll(".pl[data-rkey]")].filter((r) => r.dataset.rkey === info.key);
      const ids = mates.map((r) => r.dataset.id);
      const from = ids.indexOf(info.id); if (from < 0) return;
      ids.splice(from, 1);
      let to = ids.indexOf(row.dataset.id); if (to < 0) return;
      if (!above) to++;
      ids.splice(to, 0, info.id);
      const real = kbSiblingList(row.dataset.rcol, info.parentId);
      const old = (real || []).slice().sort((a, b) => (a.priority || 0) - (b.priority || 0)).findIndex((x) => x.id === info.id);
      const pos = kbSiblingIndex(real, ids, info.id, info.end);
      if (old < 0 || pos === old) return;
      try {
        await call("POST", `/nodes/${info.id}/move`, { parent_id: info.parentId, position: pos });
        pushUndo(`Reordered “${info.name}”`, async () => { await call("POST", `/nodes/${info.id}/move`, { parent_id: info.parentId, position: old }); await ctx.reload(); });
        await ctx.reload();
      } catch (err) { showError("Reorder failed: " + err.message); }
    });
  }
  if (mode === "todo") {
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!n.completedAt; cb.disabled = !!n.pending; cb.setAttribute("aria-label", "Done");
    cb.addEventListener("change", async () => {
      try { await call("POST", `/nodes/${n.id}/${cb.checked ? "complete" : "uncomplete"}`); n.completedAt = cb.checked ? Math.floor(Date.now() / 1000) : null; kbDirty = true; kbRender(); }
      catch (e) { showError(e.message); cb.checked = !cb.checked; }
    });
    row.appendChild(cb);
  } else {
    const b = document.createElement("span");
    if (mode === "numbered") { n._num = (prev && kbType(prev) === "numbered" && prev._num ? prev._num : 0) + 1; b.className = "b nb"; b.textContent = n._num + "."; }
    else { b.className = "b"; b.textContent = "•"; }
    if (zoomable && !n.pending) { b.classList.add("zb"); b.title = "Click to zoom into this line"; b.addEventListener("click", () => kbSetZoom(ctx.col, [...kbZoomPath(ctx.col), { id: n.id, name: shownVisible(n.name).slice(0, 80) }])); }
    row.appendChild(b);
  }
  const sealed = /wbenc1\.[A-Za-z0-9_-]{59,}/.test(visibleText(n.name)), crypt = !!window.wbcryptLive && window.wbcryptLive.ready();
  const live = !!sib && kbEditOn(ctx.col);     // a line with encrypted text opens only when you unlock it; without the add-on it still opens through the editor
  const t = document.createElement("span"); t.className = "t" + (live ? " live" : "");
  const pr = n.pending ? 0 : prioOf(n);
  if (pr) row.classList.add("prio" + pr);
  if (live) t.appendChild(kbLiveField(n, ctx, sib, prev, out));                   // the markers stay visible as text while you type, as on board cards
  else { t.textContent = dropMeta(shownVisible(n.name)) || "(empty)"; metaBadges(t, pr, estOf(n), n.completedAt); }
  if (fold === "closed" && !live) { const pc = document.createElement("span"); const hidden = countBelow(n) + (n._g || []).reduce((a, x) => a + 1 + countBelow(x), 0); pc.className = "pc"; pc.textContent = `(${hidden})`; pc.title = `${hidden} hidden line${hidden === 1 ? "" : "s"}`; t.appendChild(pc); }
  if (live && !n.pending && !kbSealedNote(n) && ((n.note && n.note.trim()) || kbNoteOpen === n.id)) t.appendChild(kbNoteField(n, ctx));
  else if (n.note && n.note.trim()) { const pn = document.createElement("small"); pn.className = "pn"; pn.textContent = shownVisible(n.note).split("\n")[0]; t.appendChild(pn); }
  if (!live && sib && sealed && crypt && kbEditOn(ctx.col)) {
    t.classList.add("klocked"); t.tabIndex = 0; t.dataset.id = n.id; t.setAttribute("role", "button"); t.title = "Encrypted. Click or press Enter to unlock this line and edit it here";
    t.addEventListener("click", () => { if (String(window.getSelection && window.getSelection()) !== "") return; kbUnlockLine(n, ctx); });
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); kbUnlockLine(n, ctx); }
      else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const l = [...t.closest(".kcol").querySelectorAll("textarea.pe-live, textarea.pe-nt, .t.klocked")], x = l[l.indexOf(t) + (e.key === "ArrowUp" ? -1 : 1)];
        if (x) { e.preventDefault(); x.focus(); if (x.tagName === "TEXTAREA") x.setSelectionRange(x.value.length, x.value.length); x.scrollIntoView({ block: "nearest" }); }
      } else if (e.key === "Escape") t.blur();
    });
  } else if (!live) {
    if (kbReadEdit) t.title = "Click to edit here";
    t.addEventListener("click", () => {
      if (!kbReadEdit) return;
      if (String(window.getSelection && window.getSelection()) !== "") return;
      startEdit(n, t, () => ctx.reload(), null, { type: true });
    });
  }
  if (mode === "table" && kbTableOutline.has(n.id) && (n.children || []).length) { const g = document.createElement("button"); g.type = "button"; g.className = "ktgrid"; g.textContent = "Show as grid"; g.title = "Show this table as a grid again"; g.addEventListener("click", () => kbTableShow(n.id, true)); t.appendChild(g); }
  { const fc = fileClip(n); if (fc) row.appendChild(fc); }
  row.appendChild(t);
  { const mt = n.pending ? null : mirrorTagEl(n); if (mt) row.appendChild(mt); }        // after the text; the hover bar (🔔 📅 ✕) stops before it
  if (ctx.col.kind === "calendar" && mode === "todo" && !kbIsNotesLine(n)) row.appendChild(kbCalBar(n, ctx));        // 🔔 📅 ✕ on hover, hidden while you type in the line (a new line works once it is saved)
  if (n.pending) return row;                                  // a new line that is not in WorkFlowy yet: no buttons until it is saved
  if (out) {
    const od = document.createElement("button"); od.className = "outc"; od.textContent = "<"; od.title = "Outdent: move out one level, below its parent"; od.setAttribute("aria-label", od.title);
    od.addEventListener("click", async () => { od.disabled = true; try { await kbOutdent(n, out.parent, out.grandId, ctx); } catch (e) { showError(e.message); od.disabled = false; await ctx.reload().catch(() => {}); } });
    row.appendChild(od);
  }
  if (prev) {
    const ind = document.createElement("button"); ind.className = "indc"; ind.textContent = ">"; ind.title = "Indent under the line above"; ind.setAttribute("aria-label", ind.title);
    ind.addEventListener("click", async () => { ind.disabled = true; try { await call("POST", `/nodes/${n.id}/move`, { parent_id: prev.id, position: "bottom" }); kbSetOpen(prev.id, true); await ctx.reload(); } catch (e) { showError(e.message); ind.disabled = false; } });
    row.appendChild(ind);
  }
  if (zoomable && mode === "todo") {        // a task shows a check box, not a bullet, so it gets a zoom button instead
    const zm = document.createElement("button"); zm.className = "zmc"; zm.textContent = "⌖"; zm.title = "Zoom into this line";
    zm.addEventListener("click", () => kbSetZoom(ctx.col, [...kbZoomPath(ctx.col), { id: n.id, name: shownVisible(n.name).slice(0, 80) }])); row.appendChild(zm);
  }
  const plus = document.createElement("button"); plus.className = "addc"; plus.textContent = "+"; plus.title = "Add a line under this one"; plus.setAttribute("aria-label", plus.title);
  plus.addEventListener("click", () => { kbAddingFor = kbAddingFor === n.id ? null : n.id; kbRender(); const x = kbRoot().querySelector(`.kaddin[data-parent="${n.id}"]`); if (x) x.focus(); });
  row.appendChild(plus);
  const minus = document.createElement("button"); minus.className = "delc"; minus.textContent = "−"; minus.title = "Delete this line"; minus.setAttribute("aria-label", minus.title);
  minus.addEventListener("click", async () => {
    const below = countBelow(n), label = shownName(n.name) || "(empty)";
    if (!(await confirmDel([n], `Delete this line permanently?\n\n"${label}"` + (below ? `\n\nIts ${below} line${below === 1 ? "" : "s"} underneath will be deleted too.` : "")))) return;
    minus.disabled = true;
    try { const pi = kbParentInfo(ctx.top || [], ctx.rootId, n.id); await deleteWithUndo(n, pi ? pi.parentId : ctx.rootId, pi ? pi.list.map((y) => y.id) : [], () => ctx.reload()); } catch (e) { showError(e.message); minus.disabled = false; }
  });
  row.appendChild(minus);
  return row;
}
/* ----- calendar column: WorkFlowy's own days ----- */
function kbCalBody(col) {
  const cs = kbCalState(col), nd = kbCalN(col), body = document.createElement("div"); body.className = "kcal";
  const reloadCal = async (onlyDay) => { kbDirty = true; await kbLoadCal(col, onlyDay); kbRender(); };
  const nav = document.createElement("div"); nav.className = "kcn";
  const mk = (label, title, fn) => { const b = document.createElement("button"); b.type = "button"; icoText(b, label); b.title = title; b.setAttribute("aria-label", title); b.onclick = fn; return b; };
  const di = document.createElement("input"); di.type = "date"; di.value = cs.sel; di.className = "kdi"; di.setAttribute("aria-label", "Jump to a date"); di.tabIndex = -1;
  di.onchange = () => { if (ISO_DAY.test(di.value)) { cs.sel = di.value; cs.start = keyToDate(di.value); kbLoadCal(col).then(kbRender); } };
  const pick = document.createElement("span"); pick.className = "kdw";
  const pb = mk("📅", "Jump to a date", () => { try { di.showPicker(); } catch (e) { di.focus(); di.click(); } });
  pick.append(pb, di);
  nav.append(mk("‹", `Previous ${nd} days`, () => { cs.start = addDays(cs.start, -nd); cs.sel = key(cs.start); kbLoadCal(col).then(kbRender); }),
    mk("Today", "Back to today", () => { const t = todayDate(); cs.start = t; cs.sel = key(t); kbLoadCal(col).then(kbRender); }),
    mk("›", `Next ${nd} days`, () => { cs.start = addDays(cs.start, nd); cs.sel = key(cs.start); kbLoadCal(col).then(kbRender); }), pick);
  body.appendChild(nav);
  const strip = document.createElement("div"), tk = key(todayDate()); strip.className = "kcs";
  for (let i = 0; i < nd; i++) {
    const d = addDays(cs.start, i), k = key(d), dd = cs.days[k] || {}, has = (kbHideDone ? dd.open : dd.count) > 0;
    const b = document.createElement("button"); b.type = "button"; b.className = "kcd" + (k === cs.sel ? " sel" : "") + (k === tk ? " today" : ""); b.dataset.day = k;
    const mon = document.createElement("small"); mon.textContent = i === 0 || d.getDate() === 1 ? d.toLocaleDateString(undefined, { month: "short" }).toUpperCase() : "";
    const wd = document.createElement("span"); wd.textContent = d.toLocaleDateString(undefined, { weekday: "short" });
    const nu = document.createElement("b"); nu.textContent = d.getDate();
    const dot = document.createElement("i"); dot.textContent = has ? "•" : "";
    b.append(mon, wd, nu, dot);
    b.onclick = () => { cs.sel = k; cs.tree = []; kbRender(); kbLoadCal(col, true).then(kbRender); };
    strip.appendChild(b);
  }
  body.appendChild(strip);
  const hd = document.createElement("div"); hd.className = "kch";
  hd.textContent = (cs.sel === tk ? "Today, " : "") + keyToDate(cs.sel).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  body.appendChild(hd);
  const ctx = { col, rootId: cs.sel, top: cs.tree || [], reload: () => reloadCal(false) };
  const list = document.createElement("div"); list.className = "kcards";
  kbWalk(list, cs.tree || [], 0, null, null, ctx);
  body.appendChild(list);
  body.appendChild(kbAddRow(ctx, cs.sel, 0));
  return body;
}
async function kbDrop(e, col, laneId, laneLabel) {
  document.body.classList.remove("kbdrag");
  let it; try { it = JSON.parse(e.dataTransfer.getData("text/plain") || "{}"); } catch (x) { return; }
  if (it && it.reorder) return;   // the ⠿ handle reorders within a level; it does not change the parent
  const isK = kbView(col) === "kanban", kl = isK ? kbSelLane(col) : null;
  const dest = laneId || (col.kind === "calendar" ? kbCalState(col).sel : isK ? (kl ? kl.id : col.id) : col.id);
  const reloadAll = async () => { const set = new Set([col]); const f = kbCols.find((c) => c.id === it.from); if (f) set.add(f); kbCols.forEach((c) => { if (kbView(c) === "kanban") set.add(c); }); await Promise.all([...set].map((c) => kbLoadOne(c))); kbRender(); };
  if (!it || typeof it.id !== "string" || !it.id || it.from === dest) return;
  const from = kbCols.find((c) => c.id === it.from), name = it.name || "card", where = col.kind === "calendar" ? dayLabel(dest) : laneLabel || (isK && kl ? `“${shownVisible(kl.name) || col.name}”` : `“${col.name}”`);
  try {
    const places = await keepPlaces([{ id: it.id, parent: it.from }]);
    await call("POST", `/nodes/${it.id}/move`, { parent_id: dest, position: "bottom" }); kbDirty = true;
    await reloadAll();
    pushUndo(`Moved “${name}” to ${where}`, async () => {
      places.begin(); await places.back(it.from, it.id);
      await reloadAll();
    });
  } catch (x) { showError(x.message); }
}
function kbOpenMenu(btn, col, idx) {
  kbMenu.textContent = ""; kbMenuLine = null;
  const add = (label, fn, dis) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.disabled = !!dis; b.onclick = () => { kbMenu.hidden = true; fn(); }; kbMenu.appendChild(b); };
  if (col.kind !== "calendar" && col.id !== "None") {
    add("Open in the item window", () => openItem(col.id, true));
    const a = document.createElement("a"); a.href = "https://workflowy.com/#/" + col.id.slice(-12); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Open in WorkFlowy ↗"; a.style.cssText = "display:block;padding:7px 8px;font-size:14px;color:inherit;text-decoration:none;"; a.onclick = () => { kbMenu.hidden = true; }; kbMenu.appendChild(a);
  }
  if (col.kind === "calendar") for (const n of [3, 5, 7]) add((kbCalN(col) === n ? "✓ " : "") + `📅 Show ${n} days`, () => kbSetCalDays(col, n));
  if (kbView(col) === "kanban" && kbNLanes(col) > 1) add("↔ Make all titles the same width", () => kbEqualLanes(col));
  add(kbEditOn(col) ? "📖 Switch to reading (plain cards and the pop-up editor)" : "✎ Switch to editing (type right in the lines)", () => kbSetEdit(col, !kbEditOn(col)));
  if (kbView(col) === "outline") add((kbGroupOn(col) ? "✓ " : "") + "Group lines under H1 headings", () => { kbGroup[col.id] = !kbGroupOn(col); kbSaveGroup(); kbRender(); });
  if (kbView(col) !== "cards") { add("⊞ Open all branches", () => kbSetAll(col, true)); add("⊟ Close all branches", () => kbSetAll(col, false)); }
  add("◀ Move left", () => kbMoveCol(idx, -1), idx === 0);
  add("Move right ▶", () => kbMoveCol(idx, 1), idx === kbCols.length - 1);
  add("Remove from the panes", () => { kbCols = kbCols.filter((c) => c.id !== col.id); kbSaveCols(); delete kbZoom[col.id]; kbSaveZoom(); delete kbWidths[col.id]; kbSaveWidths(); delete kbGroup[col.id]; kbSaveGroup(); delete kbCalDays[col.id]; try { localStorage.setItem("kbCalDays", JSON.stringify(kbCalDays)); } catch (e) {} delete kbData[col.id]; delete kbCal[col.id]; kbRender(); kbRenderSettings(); });
  kbMenu.hidden = false;
  const r = btn.getBoundingClientRect(), w = kbMenu.offsetWidth, h = kbMenu.offsetHeight;
  kbMenu.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  kbMenu.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + "px";
}
function kbSetCalDays(col, n) {
  kbCalDays[col.id] = n; try { localStorage.setItem("kbCalDays", JSON.stringify(kbCalDays)); } catch (e) {}
  const cs = kbCalState(col), a = cs.start, ks = [...Array(n)].map((_, i) => key(addDays(a, i)));
  if (!ks.includes(cs.sel)) { cs.sel = ks[0]; cs.tree = []; }
  kbLoadCal(col).then(kbRender); kbRender();
}
function kbSetView(col, v) { kbViews[col.id] = v; kbSaveViews(); const d = kbData[col.id]; if (((v === "outline" || (v === "cards" && kbEditOn(col))) && !(d && d.tree)) || (v === "kanban" && !(d && d.lanes))) kbLoadOne(col).then(kbRender); kbRender(); }
document.addEventListener("click", (e) => { if (!kbMenu.hidden && !kbMenu.contains(e.target)) kbMenu.hidden = true; });
document.addEventListener("keydown", (e) => {                   // Esc closes the right-click menu and puts the cursor back in the line
  if (e.key !== "Escape" || kbMenu.hidden) return;
  e.preventDefault(); e.stopPropagation(); kbMenu.hidden = true;
  const t = kbMenuLine; kbMenuLine = null; if (t && t.isConnected) { t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (x) { /* a locked line has no cursor */ } }
}, true);
function kbMoveCol(i, d) { const j = i + d; if (j < 0 || j >= kbCols.length) return; [kbCols[i], kbCols[j]] = [kbCols[j], kbCols[i]]; kbSaveCols(); kbRender(); kbRenderSettings(); }
function kbOpen() {
  if (kbIsOpen()) return;
  if (!rvLeave()) return;
  if (selMode) setSelMode(false);                                              // the selected tasks are out of sight now
  if (planMode) setPlanMode(false);                                            // Plan day and Panes never stay open together
  if (kbHost && kbHost.kind === "page") kbHostEnd();
  try { sessionStorage.setItem("kbOn", "1"); } catch (e) {}                    // remembered for this browser tab, like Plan day
  document.body.classList.add("kb"); kbBtn.classList.add("on"); kbBtn.setAttribute("aria-pressed", "true"); kbDirty = false;
  if (!kbCols.length) kbRender(); else kbLoadAll(true);
}
function kbClose(quiet) {
  if (!kbIsOpen()) return;
  try { sessionStorage.removeItem("kbOn"); } catch (e) {}
  document.body.classList.remove("kb"); kbBtn.classList.remove("on"); kbBtn.setAttribute("aria-pressed", "false"); kbMenu.hidden = true;
  if (kbDirty && !quiet) { if (planMode) loadPlan(true); else loadWeek(true); }
  kbDirty = false;
  if (!viewItem) renderPage();
}
function kbOpenSetup() { setSettingsOpen(true); showSettingsSection("kanban"); kbRenderSettings(); document.getElementById("kbLink").focus(); }
kbBtn.onclick = () => { if (kbIsOpen()) kbClose(); else if (!kbCols.length) { kbOpen(); if (kbIsOpen()) kbOpenSetup(); } else kbOpen(); };
document.getElementById("planBtn").addEventListener("click", () => kbClose(true));
document.getElementById("kbBack").onclick = () => kbClose();
document.getElementById("kbRefresh").onclick = () => kbLoadAll(true, true);
document.getElementById("kbSetup").onclick = kbOpenSetup;
document.getElementById("kbCollapse").onclick = () => { kbCols.forEach((c) => kbShut.add(c.id)); kbSaveShut(); kbRender(); };
document.getElementById("kbExpand").onclick = () => { kbCols.forEach((c) => kbShut.delete(c.id)); kbSaveShut(); kbRender(); };
document.getElementById("kbHide").checked = kbHideDone;
// Editing must always have a path: with the double-click editor disabled, in-place editing on cards is forced on and locked.
function syncEditLock() {
  const lockOn = !kbReadEdit, cb = document.getElementById("optLive"), note = document.getElementById("liveLock");
  if (lockOn && !prefs.liveCards) { prefs.liveCards = true; setPref("liveCards", true); }
  if (cb) { cb.checked = !!prefs.liveCards; cb.disabled = lockOn; }
  if (note) note.hidden = !lockOn;
}
document.querySelectorAll(".readEditCb").forEach((c) => {
  c.checked = !kbReadEdit;
  c.onchange = () => { kbReadEdit = !c.checked; try { localStorage.setItem("kbReadEdit", kbReadEdit ? "1" : "0"); } catch (x) {} document.querySelectorAll(".readEditCb").forEach((o) => { o.checked = !kbReadEdit; }); syncEditLock(); render(); kbRender(); renderPage(); };
});
syncEditLock();
document.getElementById("kbHide").onchange = (e) => { kbHideDone = e.target.checked; try { localStorage.setItem("kbHideDone", kbHideDone ? "1" : "0"); } catch (x) {} kbRender(); };
// B opens or closes the Board view when you are not typing; Esc goes back (checked first, so a window that is open closes first)
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "b" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const a = document.activeElement;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
  if (document.querySelector(".modal:not([hidden])")) return;
  e.preventDefault(); kbBtn.click();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !kbIsOpen()) return;
  if (document.querySelector(".modal:not([hidden]), .pl-edit") || !reportsPop.hidden || !kbMenu.hidden) return;
  if (!kbKeysEl.hidden) { kbKeysEl.hidden = true; return; }
  const a = document.activeElement; if (a && a.classList && a.classList.contains("kaddin")) return;
  if (kbSel.ids.length) { kbSelClear(); return; }
  if (a && a.classList && a.classList.contains("pe-nt")) { const l = kbFindLive(a.dataset.for); if (l) { l.focus(); l.setSelectionRange(l.value.length, l.value.length); } else a.blur(); return; }
  if (a && a.classList && a.classList.contains("pe-live")) { a.blur(); return; }
  if (kbMaxId) { kbSetMax(null); return; }
  kbClose();
}, true);

// Settings > Board: the list of columns
const kbList = document.getElementById("kbList"), kbMsgEl = document.getElementById("kbMsg"), kbPick = document.getElementById("kbPick");
function kbMsg(text, bad) { kbMsgEl.textContent = text; kbMsgEl.classList.toggle("err", !!bad); }
function kbRenderSettings() {
  kbList.textContent = "";
  kbCols.forEach((c, i) => {
    const row = document.createElement("div"); row.className = "srow";
    const n = document.createElement("span"); n.className = "sn"; n.textContent = c.name;
    const id = document.createElement("small"); id.textContent = c.kind === "calendar" ? "calendar" : c.id.slice(-12); id.title = c.kind === "calendar" ? "WorkFlowy's own calendar days" : "Node id " + c.id;
    const mk = (label, title, fn, dis) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.title = title; b.setAttribute("aria-label", title); b.disabled = !!dis; b.onclick = fn; return b; };
    row.append(n, id, mk("↑", "Move left", () => kbMoveCol(i, -1), i === 0), mk("↓", "Move right", () => kbMoveCol(i, 1), i === kbCols.length - 1),
      mk("Remove", "Remove " + c.name, () => { kbCols = kbCols.filter((x) => x.id !== c.id); kbSaveCols(); delete kbData[c.id]; delete kbCal[c.id]; kbRenderSettings(); kbRender(); }));
    kbList.appendChild(row);
  });
}
async function kbResolve(text) {
  const id0 = parseNodeLink(text), word = String(text || "").trim();
  if (!id0 && !/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(word)) throw new Error("Paste the node's link (it ends in 12 letters and numbers), its id, or a shortcut name such as home.");
  let id = id0, found = "";
  if (!id0) { const r = await api("/resolve-target?key=" + encodeURIComponent(word)); id = r.id; found = r.name; }       // a shortcut such as home or inbox
  else if (id0.length === 12) { const r = await api("/resolve?short=" + id0); id = r.id; found = r.name; }
  const data = await call("GET", `/nodes?parent_id=${id}`);
  if (data === null) throw new Error("WorkFlowy doesn't know that id.");
  if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = shownName((nd && nd.name) || ""); } catch (e) { /* falls back to a plain name */ } }
  return { id, name: (found || "Column").slice(0, 40) };
}
function kbAddCol(id, name) {
  if (kbCols.some((c) => c.id === id)) return false;
  if (kbCols.length >= 30) throw new Error("Up to 30 columns.");
  kbCols.push({ id, name: name || "Column" }); kbSaveCols(); kbRenderSettings(); if (kbIsOpen()) kbLoadAll(false);
  return true;
}
document.getElementById("kbAddTop").onclick = () => {
  try { kbMsg(kbAddCol("None", "Home") ? "Added “Home”: the top level of your outline." : "Home is already a column."); } catch (e) { kbMsg(e.message, true); }
};
document.getElementById("kbAddCal").onclick = () => {
  try {
    if (kbCols.length >= 30) throw new Error("Up to 30 columns.");
    kbCols.push({ id: "@cal" + Date.now().toString(36).slice(-6), name: "Calendar", kind: "calendar" }); kbSaveCols(); kbRenderSettings();
    if (kbIsOpen()) kbLoadAll(false); kbMsg("Added a calendar column.");
  } catch (e) { kbMsg(e.message, true); }
};
document.getElementById("kbAdd").onclick = async (e) => {
  const btn = e.currentTarget, nameEl = document.getElementById("kbName"), linkEl = document.getElementById("kbLink");
  kbMsg(""); btn.disabled = true; kbMsg("Looking the node up (the first time this reads your outline, which can take a moment)…");
  try {
    const r = await kbResolve(linkEl.value), name = nameEl.value.trim().replace(/\s+/g, " ") || r.name;
    if (!kbAddCol(r.id, name)) throw new Error("That node is already a column.");
    nameEl.value = ""; linkEl.value = WF_LINK; kbMsg(`Added “${name}”.`);
  } catch (x) { kbMsg(x.message, true); }
  btn.disabled = false;
};
wfPrefill(document.getElementById("kbLink"));
document.getElementById("kbLink").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); document.getElementById("kbAdd").click(); } });
function kbFillPick() {
  const keep = kbPick.value; kbPick.innerHTML = "";
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = planSources.length ? "Choose…" : "No Plan day sources yet"; kbPick.appendChild(o0);
  for (const x of planSources) { const o = document.createElement("option"); o.value = x.id; o.textContent = x.name; kbPick.appendChild(o); }
  kbPick.value = keep;
}
kbPick.addEventListener("mousedown", kbFillPick); kbPick.addEventListener("focus", kbFillPick);
kbPick.onchange = () => {
  const x = planSources.find((y) => y.id === kbPick.value); kbPick.value = "";
  if (!x) return;
  try { kbMsg(kbAddCol(x.id, x.name) ? `Added “${x.name}”.` : "That node is already a column."); } catch (e) { kbMsg(e.message, true); }
};
// WorkFlowy shortcuts (home, inbox, ...): listed from the server, added by their real node id
const kbShort = document.getElementById("kbShort"); let kbShortLoaded = false;
async function kbFillShort() {
  if (kbShortLoaded) return; kbShortLoaded = true;
  try {
    const r = await api("/targets"), list = (r.targets || []).filter((t) => t.type !== "calendar" && !["today", "tomorrow", "next_week", "calendar"].includes(t.key));
    kbShort.innerHTML = ""; const o0 = document.createElement("option"); o0.value = ""; o0.textContent = list.length ? "Choose…" : "No shortcuts found"; kbShort.appendChild(o0);
    for (const t of list) { const o = document.createElement("option"); o.value = t.key; o.textContent = t.name ? `${t.name} (${t.key})` : t.key; kbShort.appendChild(o); }
  } catch (e) { kbShortLoaded = false; kbShort.innerHTML = '<option value="">Choose…</option>'; kbMsg("Couldn't read your shortcuts: " + e.message, true); }
}
kbShort.addEventListener("mousedown", kbFillShort); kbShort.addEventListener("focus", kbFillShort);
kbShort.onchange = async () => {
  const key = kbShort.value; kbShort.value = ""; if (!key) return;
  kbMsg("Looking up “" + key + "”…");
  try { const r = await kbResolve(key); kbMsg(kbAddCol(r.id, r.name) ? `Added “${r.name}”.` : "That node is already a column."); } catch (e) { kbMsg(e.message, true); }
};
// the panes in a WorkFlowy link: ?panes=v2.<base64 of a list>; each pane that is zoomed into a node gives one column
function kbParsePanes(text) {
  const t = String(text || ""), m = t.match(/[?&]panes=v2\.([A-Za-z0-9_-]+)/), hash = t.match(/#\/(?:[^?#]*\/)?([0-9a-f]{12})(?![0-9a-f])/i);
  let panes = [];
  if (m) { try { let b = m[1].replace(/-/g, "+").replace(/_/g, "/"); b += "=".repeat((4 - (b.length % 4)) % 4); panes = JSON.parse(decodeURIComponent(escape(atob(b)))); } catch (e) { panes = []; } }
  const ids = [];
  if (!Array.isArray(panes)) panes = [];
  panes.forEach((p, i) => {
    const path = Array.isArray(p) && Array.isArray(p[2]) ? p[2].filter((x) => typeof x === "string") : [], last = path[path.length - 1];
    if (last) ids.push(last); else if (i === 0 && hash) ids.push(hash[1]);
  });
  if (!m && hash) ids.push(hash[1]);
  return [...new Set(ids.map((x) => x.toLowerCase()))].filter((x) => /^[0-9a-f]{12}$/.test(x));
}
document.getElementById("kbAddPanes").onclick = async (e) => {
  const btn = e.currentTarget, el = document.getElementById("kbPanes"), ids = kbParsePanes(el.value);
  if (!ids.length) { kbMsg("I couldn't find any nodes in that link. Paste the whole address, including ?panes=…", true); return; }
  btn.disabled = true; let added = 0, skipped = 0; const bad = [];
  for (let i = 0; i < ids.length; i++) {
    kbMsg(`Looking up ${i + 1} of ${ids.length}…`);
    try { const r = await kbResolve(ids[i]); if (kbAddCol(r.id, r.name)) added++; else skipped++; } catch (x) { bad.push(ids[i] + ": " + x.message); }
  }
  el.value = ""; btn.disabled = false;
  kbMsg(`Found ${ids.length} node${ids.length === 1 ? "" : "s"}: added ${added}` + (skipped ? `, ${skipped} already there` : "") + (bad.length ? `. Couldn't add ${bad.join("; ")}` : "."), bad.length > 0);
};
kbRenderSettings();

