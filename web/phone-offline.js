/* ---------- WorkFlowy through the board's proxy ---------- */
function err(msg) { const e = $("err"); e.textContent = msg || ""; e.style.display = msg ? "block" : "none"; }
function netFail(e) {
  if (!e) return false;
  if (e.name === "TypeError") return true;
  return /failed to fetch|networkerror|load failed|offline|network/i.test(String(e.message || ""));
}
const OFF_MSG = "You're offline. Turn on Make changes offline in Settings to keep this change.";
let offlineOn = store.get("m.offline", "0") === "1";   // this phone only; not one of the shared settings
let offQueue = [];
let offlineSavedAt = 0;
let usingCache = false;
let flushing = false;
let flushHold = "";          // "changed" or "unknown" after Not now; an automatic send waits for a tap
let flushApproved = false;   // the user already chose Send anyway for this queue
let askingFlush = false;
const offDays = {}, offNests = {}, offSorts = {};
const baseDays = {}, baseNests = {}, baseSorts = {};   // the server copy the waiting changes were made on
const offlineWindowKeys = () => { const from = addDays(startOf(today()), -7); return [...Array(28)].map((_, i) => key(addDays(from, i))); };
function offDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("wbOff", 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv"); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function idbGet(k) {
  return offDb().then((db) => new Promise((resolve, reject) => {
    const rq = db.transaction("kv").objectStore("kv").get(k);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  }));
}
function idbSet(k, v) {
  return offDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(v, k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}
function idbDeleteDb() {
  return new Promise((resolve) => { const rq = indexedDB.deleteDatabase("wbOff"); rq.onsuccess = rq.onerror = rq.onblocked = () => resolve(); });
}
async function offlineLoad() {
  try {
    offlineSavedAt = (await idbGet("savedAt")) || 0;
    offQueue = (await idbGet("queue")) || [];
    await keptLoad().catch(() => {});
    await Promise.all(offlineWindowKeys().map(async (k) => {
      const nodes = await idbGet("day:" + k);
      if (nodes) offDays[k] = nodes;
      const ord = await idbGet("sort:" + k);
      if (ord !== undefined) offSorts[k] = ord;
      const base = await idbGet("base:day:" + k);
      if (base) baseDays[k] = base;
      const bord = await idbGet("base:sort:" + k);
      if (bord !== undefined) baseSorts[k] = bord;
    }));
    const nestIds = (await idbGet("base:nestids")) || [];
    await Promise.all(nestIds.map(async (id) => {
      const nodes = await idbGet("base:nest:" + id);
      if (nodes) baseNests[id] = nodes;
    }));
  } catch (e) { /* this phone has no stored weeks */ }
}
/* Lists that aren't days (the Inbox, Pages, Checklists, and any line you opened): kept[id] = { at, nodes }, all their lines as
   WorkFlowy last had them. call() saves each one as it is read, and changes it when one of our writes goes through. Changes that
   are still waiting are not in it: materialize() adds them when it is shown, and the check before sending compares with it. So it
   is not replaced while changes wait. The lists read longest ago go first when there are more than KEPT_MAX. */
const kept = {}, keptDirty = new Set(), KEPT_MAX = 500;
let keptTimer = 0;
const isTmp = (id) => offQueue.some((op) => op.t === "add" && op.tmp === id);
const parentOf = (path) => { const m = /[?&]parent_id=([^&]+)/.exec(path || ""); return m ? decodeURIComponent(m[1]) : ""; };
async function keptLoad() {
  const db = await offDb(), store = db.transaction("kv").objectStore("kv"), range = IDBKeyRange.bound("kids:", "kids:\uffff");
  const all = (rq) => new Promise((resolve, reject) => { rq.onsuccess = () => resolve(rq.result); rq.onerror = () => reject(rq.error); });
  const [keys, vals] = await Promise.all([all(store.getAllKeys(range)), all(store.getAll(range))]);
  keys.forEach((k, i) => { const id = k.slice(5); if (!kept[id] && vals[i] && Array.isArray(vals[i].nodes)) kept[id] = vals[i]; });
}
function keptTouch(id) { keptDirty.add(id); clearTimeout(keptTimer); keptTimer = setTimeout(() => { keptSave().catch(() => {}); }, 400); }
async function keptSave() {
  clearTimeout(keptTimer);
  const own = new Set([inbox, notesLoc, listsLoc].filter(Boolean).map((x) => x.id)), over = Object.keys(kept).length - KEPT_MAX;
  if (over > 0) for (const id of Object.keys(kept).filter((x) => !own.has(x) && !offQueue.some((op) => op.parent === x || kept[x].nodes.some((n) => n.id === op.id))).sort((a, b) => kept[a].at - kept[b].at).slice(0, over)) { delete kept[id]; keptDirty.add(id); }
  const ids = [...keptDirty]; keptDirty.clear(); if (!ids.length) return;
  const db = await offDb(), tx = db.transaction("kv", "readwrite"), st = tx.objectStore("kv");
  for (const id of ids) if (kept[id]) st.put(kept[id], "kids:" + id); else st.delete("kids:" + id);
}
function keepKids(id, data) {
  if (!id || ISO_DAY.test(id) || (offQueue.length && kept[id])) return;
  if (!data) { if (kept[id]) { delete kept[id]; keptTouch(id); } return; }                      // no longer in WorkFlowy
  if (!Array.isArray(data.nodes)) return;
  if (data.nodes.some((n) => offQueue.some((op) => op.id === n.id) && !baseParentOf(n.id) && !keptParentOf(n.id))) return;      // a waiting change made on an older copy: this one can't stand in for it
  kept[id] = { at: Date.now(), nodes: JSON.parse(JSON.stringify(data.nodes)) }; keptTouch(id);
}
// One of our changes is in WorkFlowy now: the saved lists get it too. op: as in the queue, or { t: "delete", id }; id: a new line's id
function keptApply(op, id) {
  const put = (parent, n) => {
    const k = kept[parent]; if (!k || k.nodes.some((x) => x.id === n.id)) return;
    k.nodes.sort((a, b) => (a.priority || 0) - (b.priority || 0));
    k.nodes.splice(op.position === "top" ? 0 : typeof op.position === "number" ? op.position : k.nodes.length, 0, { ...n, parent_id: parent });
    k.nodes.forEach((x, i) => { x.priority = i; }); keptTouch(parent);
  };
  if (op.t === "add") { if (id) put(op.parent, { id, name: op.name || "", note: op.note || "", completedAt: null, data: { layoutMode: op.layoutMode || "bullets" } }); return; }
  let found = null;
  for (const p in kept) {
    const n = kept[p].nodes.find((x) => x.id === op.id); if (!n) continue; found = n;
    if (op.t === "patch") { if (op.name != null) n.name = op.name; if (op.note != null) n.note = op.note; if (op.layoutMode) n.data = { ...(n.data || {}), layoutMode: op.layoutMode }; }
    else if (op.t === "done") n.completedAt = op.done ? n.completedAt || Math.floor(Date.now() / 1000) : null;
    else if (op.t === "delete" || op.t === "move") kept[p].nodes = kept[p].nodes.filter((x) => x !== n);
    keptTouch(p);
  }
  if (op.t === "delete" && kept[op.id]) { delete kept[op.id]; keptTouch(op.id); }
  if (op.t === "move" && kept[op.parent]) {
    if (!found) for (const k in allOf) { found = (allOf[k] || []).find((x) => x.id === op.id); if (found) break; }
    if (found) put(op.parent, JSON.parse(JSON.stringify(found)));
    else { delete kept[op.parent]; keptTouch(op.parent); }                                       // a line this phone hasn't seen: better no copy than one without it
  }
}
// A write as a change for the queue (without an id for a new line), or null when it isn't one it knows
function asOp(method, path, body) {
  if (method === "DELETE") return { t: "delete", id: decodeURIComponent((path || "").replace(/^\/nodes\//, "")) };
  if (method !== "POST") return null;
  if (path === "/nodes") return { t: "add", parent: body.parent_id, name: body.name || "", ...(body.note ? { note: body.note } : {}), layoutMode: body.layoutMode || "bullets", position: body.position || "bottom" };
  const m = /^\/nodes\/([^/]+)(?:\/(complete|uncomplete|move))?$/.exec(path || ""); if (!m) return null;
  const id = decodeURIComponent(m[1]);
  if (m[2] === "move") return { t: "move", id, parent: body.parent_id, position: body.position };
  if (m[2]) return { t: "done", id, done: m[2] === "complete" };
  const op = { t: "patch", id };
  for (const f of ["name", "note", "layoutMode"]) if (body && typeof body[f] === "string") op[f] = body[f];
  return Object.keys(op).length > 2 ? op : null;
}
// The list on screen when it isn't a day, for "Saved …"; and what an empty screen says while a list isn't here
const listShown = () => (zoom.length ? zoomTop().id : view === "inbox" && inbox ? inbox.id : view === "notes" && notesLoc ? notesLoc.id : view === "lists" && listsLoc ? listsLoc.id : "");
const waitText = () => (usingCache || navigator.onLine === false ? "No saved copy on this phone yet. Open it once with a connection." : "Loading…");
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && keptDirty.size) keptSave().catch(() => {}); });
function paintOffNote() {
  const n = $("offNote");
  if (!n) return;
  const waiting = offQueue.length;
  n.onclick = null; n.classList.remove("tap");
  if (waiting) {
    n.hidden = false;
    n.textContent = waiting === 1 ? "1 change waiting" : waiting + " changes waiting";
    if (flushHold) {
      n.textContent += flushHold === "gone" ? ". One is for a line that is no longer in WorkFlowy — tap to choose." : flushHold === "unknown" ? ". This phone couldn't tell whether the day changed — tap to choose." : flushHold === "line" ? ". A line changed elsewhere — tap to choose." : ". The day changed — tap to choose.";
      n.classList.add("tap");
      n.onclick = () => { flushQueue({ ask: true }); };
    }
    return;
  }
  const shownId = listShown(), at = shownId && !ISO_DAY.test(shownId) ? (kept[shownId] || {}).at : offlineSavedAt;
  if (usingCache && at) {
    const d = new Date(at);
    n.hidden = false;
    n.textContent = "Saved " + d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return;
  }
  n.hidden = true;
}
function materialize(parent, nodes) {
  let list = (nodes || []).map((n) => ({ ...n, data: n.data ? { ...n.data } : n.data }));
  for (const op of offQueue) {
    if (op.t === "add" && op.parent === parent && !list.some((n) => n.id === op.tmp)) list.push({ id: op.tmp, parent_id: parent, name: op.name, note: op.note || "", priority: op.position === "top" ? -1e9 : 1e9, completedAt: op.done ? 1 : null, data: { layoutMode: op.layoutMode || "bullets" } });
    if (op.t === "move" && op.parent !== parent) list = list.filter((n) => n.id !== op.id);
  }
  for (const op of offQueue) {
    if (op.t !== "move" || op.parent !== parent || list.some((n) => n.id === op.id)) continue;
    let found = null;
    for (const k in offDays) { found = (offDays[k] || []).find((n) => n.id === op.id); if (found) break; }
    if (!found) for (const k in kept) { found = kept[k].nodes.find((n) => n.id === op.id); if (found) break; }
    if (!found) for (const k in offNests) { found = (offNests[k] || []).find((n) => n.id === op.id); if (found) break; }
    if (found) list.push({ ...found, parent_id: parent, priority: op.position === "top" ? -1e9 : 1e9 });
  }
  for (const n of list) for (const op of offQueue) {
    if (op.t === "patch" && op.id === n.id) { if (op.name != null) n.name = op.name; if (op.note != null) n.note = op.note; if (op.layoutMode) n.data = { ...(n.data || {}), layoutMode: op.layoutMode }; }
    if (op.t === "done" && op.id === n.id) n.completedAt = op.done ? (n.completedAt || 1) : null;
  }
  return list;
}
async function offlineReadGet(path) {
  const id = parentOf(path);
  if (!id) return undefined;
  if (isTmp(id)) return { nodes: materialize(id, []) };                 // a line added offline: only what was added in it
  if (allOf[id]) return { nodes: ISO_DAY.test(id) ? allOf[id] : materialize(id, allOf[id]) };
  if (!kept[id] && !ISO_DAY.test(id) && !offNests[id] && window.wbSaved) { try { const nodes = await window.wbSaved.kids(id); if (nodes) return { nodes: materialize(id, nodes) }; } catch (e) { /* not in a saved document either */ } }
  if (kept[id]) return { nodes: materialize(id, kept[id].nodes) };      // every line; a group's own copy (nest) has its tasks only
  if (nest[id] && nest[id].todos) return { nodes: nest[id].todos };
  let raw = ISO_DAY.test(id) ? offDays[id] : offNests[id];
  if (!raw) { try { raw = await idbGet((ISO_DAY.test(id) ? "day:" : "nest:") + id); } catch (e) { raw = null; } }
  if (!raw) return undefined;
  if (ISO_DAY.test(id)) offDays[id] = raw; else offNests[id] = raw;
  return { nodes: materialize(id, raw) };
}
async function qSave() { try { await idbSet("queue", offQueue); } catch (e) { /* the in-memory queue still sends this session */ } }
async function qPush(op) {
  flushHold = ""; flushApproved = false;
  if (op.t === "patch" || op.t === "done" || op.t === "move") {
    const add = offQueue.find((x) => x.t === "add" && x.tmp === op.id);
    if (add) {
      if (op.t === "patch") { if (op.name != null) add.name = op.name; if (op.note != null) add.note = op.note; if (op.layoutMode) add.layoutMode = op.layoutMode; }
      if (op.t === "done") add.done = op.done;
      if (op.t === "move") { add.parent = op.parent; add.position = op.position; }
      await qSave(); paintOffNote(); return;
    }
  }
  if (op.t === "done" || op.t === "move") {
    const i = offQueue.findIndex((x) => x.t === op.t && x.id === op.id);
    if (i >= 0) offQueue[i] = op; else offQueue.push(op);
  } else if (op.t === "patch") {
    const i = offQueue.findIndex((x) => x.t === "patch" && x.id === op.id);
    if (i >= 0) offQueue[i] = { ...offQueue[i], ...op }; else offQueue.push(op);
  } else if (op.t === "order") {
    const i = offQueue.findIndex((x) => x.t === "order" && x.day === op.day);
    if (i >= 0) offQueue[i] = op; else offQueue.push(op);
  } else offQueue.push(op);
  await qSave(); paintOffNote();
}
function rewriteTmp(tmp, id) {
  for (const op of offQueue) {
    if (op.id === tmp) op.id = id;
    if (op.parent === tmp) op.parent = id;
    if (op.ids) op.ids = op.ids.map((x) => x === tmp ? id : x);
  }
  const fix = (n) => { if (n && n.id === tmp) n.id = id; };
  if (notesCache[tmp]) { notesCache[id] = notesCache[tmp]; delete notesCache[tmp]; fix(notesCache[id]); }      // a page made offline, also when it is still open
  fix(currentNote);
  for (const k in allOf) for (const n of allOf[k] || []) fix(n);
  for (const k in cache) for (const n of cache[k] || []) fix(n);
  for (const b in nest) for (const n of (nest[b] && nest[b].todos) || []) fix(n);
  for (const k in offDays) for (const n of offDays[k] || []) fix(n);
  for (const o of [sect, zkids]) for (const k in o) for (const n of o[k] || []) fix(n);
  for (const n of [...listsCache, ...zoom]) fix(n);
  for (const o of [nest, sect, zkids, clProg]) if (o[tmp]) { o[id] = o[tmp]; delete o[tmp]; }
  for (const k in sortCache) if (Array.isArray(sortCache[k])) sortCache[k] = sortCache[k].map((x) => x === tmp ? id : x);
}
async function offlineTakeWrite(method, path, body) {
  if (method === "DELETE") {
    const id = decodeURIComponent((path || "").replace(/^\/nodes\//, ""));
    const i = offQueue.findIndex((op) => op.t === "add" && op.tmp === id);
    if (i < 0) return undefined;
    offQueue.splice(i, 1);
    offQueue = offQueue.filter((op) => op.id !== id);
    flushHold = ""; flushApproved = false;
    await qSave(); paintOffNote();
    return null;
  }
  const op = asOp(method, path, body);
  if (!op) return undefined;
  if (op.t === "add") {
    const tmp = "off" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await qPush({ ...op, tmp, done: false });
    return { item_id: tmp };
  }
  await qPush(op);
  return null;
}
function posIn(sibs, visualIds, id) {
  const rest = sibs.filter((s) => s !== id);
  const at = visualIds.indexOf(id);
  if (at < 0) return rest.length;
  for (let i = at + 1; i < visualIds.length; i++) { const j = rest.indexOf(visualIds[i]); if (j >= 0) return j; }
  return rest.length;
}
async function sendVisualOrder(day, visualIds) {
  let sibs = (allOf[day] || offDays[day] || []).map((n) => n.id);
  if (flushing) {
    try {
      const data = await callNet("GET", `/nodes?parent_id=${encodeURIComponent(day)}`);
      const live = ((data && data.nodes) || []).slice().sort((a, b) => (a.priority || 0) - (b.priority || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      if (live.length || data) sibs = live.map((n) => n.id);
    } catch (e) { /* the saved list still places the lines */ }
  }
  for (const id of visualIds) {
    if (!sibs.includes(id)) continue;
    const pos = posIn(sibs, visualIds, id), cur = sibs.indexOf(id);
    if (pos === cur) continue;
    await callNet("POST", `/nodes/${id}/move`, { parent_id: day, position: pos });
    sibs = sibs.filter((s) => s !== id);
    sibs.splice(Math.min(pos, sibs.length), 0, id);
  }
  const res = await fetch("/sort-order", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parent: day, order: visualIds }) });
  if (res.status === 401) { location.href = "/login"; throw new Error("Signed out. Redirecting to the sign-in page…"); }
  if (!res.ok) throw new Error("Saved the order in WorkFlowy, but the column order was not (" + res.status + ").");
}
async function saveSortOrder(dayKey, ids) {
  sortCache[dayKey] = ids.slice();
  offSorts[dayKey] = ids.slice();
  try {
    const res = await fetch("/sort-order", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parent: dayKey, order: ids }) });
    if (res.status === 401) { location.href = "/login"; throw new Error("Signed out. Redirecting to the sign-in page…"); }
    if (!res.ok) throw new Error(String(res.status));
    try { await idbSet("sort:" + dayKey, ids.slice()); } catch (e) { /* shown from memory */ }
  } catch (e) {
    if (!netFail(e)) throw e;
    if (!offlineOn) throw new Error(OFF_MSG);
    usingCache = true;
    await qPush({ t: "order", day: dayKey, ids: ids.slice() });
    try { await idbSet("sort:" + dayKey, ids.slice()); } catch (e2) { /* the queue still has it */ }
  }
}
async function persistLive() {
  for (const k of offlineWindowKeys()) {
    if (!allOf[k]) continue;
    const nodes = JSON.parse(JSON.stringify(allOf[k]));
    offDays[k] = nodes;
    try { await idbSet("day:" + k, nodes); } catch (e) { /* keep going */ }
    for (const b of bullets[k] || []) {
      if (!nest[b.id] || !nest[b.id].todos) continue;
      const todos = JSON.parse(JSON.stringify(nest[b.id].todos));
      offNests[b.id] = todos;
      try { await idbSet("nest:" + b.id, todos); } catch (e) { /* keep going */ }
    }
    if (k in sortCache) { offSorts[k] = sortCache[k]; try { await idbSet("sort:" + k, sortCache[k]); } catch (e) { /* keep going */ } }
  }
  await qSave();
}
async function rememberDay(k) {
  if (!ISO_DAY.test(k) || !allOf[k]) return;
  offlineSavedAt = Date.now();
  try { await idbSet("savedAt", offlineSavedAt); } catch (e) { /* the day is still in memory */ }
  await persistLive();
  await saveBaseline();
}
async function saveBaseline() {
  if (offQueue.length || usingCache) return;
  const nestIds = [];
  for (const k of offlineWindowKeys()) {
    if (!(k in allOf)) continue;
    const nodes = JSON.parse(JSON.stringify(allOf[k]));
    baseDays[k] = nodes;
    try { await idbSet("base:day:" + k, nodes); } catch (e) { /* the check will ask if this copy is missing */ }
    for (const b of bullets[k] || []) {
      if (!nest[b.id] || !nest[b.id].todos) continue;
      const todos = JSON.parse(JSON.stringify(nest[b.id].todos));
      baseNests[b.id] = todos;
      nestIds.push(b.id);
      try { await idbSet("base:nest:" + b.id, todos); } catch (e) { /* the day's own lines are still compared */ }
    }
    if (k in sortCache) { baseSorts[k] = sortCache[k]; try { await idbSet("base:sort:" + k, sortCache[k]); } catch (e) { /* the line order is still compared */ } }
  }
  try { await idbSet("base:nestids", nestIds); } catch (e) { /* the day's own lines are still compared */ }
}
function nodeStamp(nodes, todosOnly) {
  let list = (nodes || []).slice();
  if (todosOnly) list = list.filter((n) => n.data && n.data.layoutMode === "todo");
  list.sort((a, b) => (a.priority || 0) - (b.priority || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return list.map((n) => [n.id, n.completedAt ? 1 : 0, (n.data && n.data.layoutMode) || "", n.name || "", n.note || ""].join("\u0001")).join("\u0002");
}
function sameOrder(a, b) {
  if (a == null && b == null) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((id, i) => id === b[i]);
}
function baseParentOf(id) {
  if (!id) return "";
  for (const k in baseDays) if ((baseDays[k] || []).some((n) => n.id === id)) return k;
  for (const k in baseNests) if ((baseNests[k] || []).some((n) => n.id === id)) return k;
  return "";
}
function keptParentOf(id) { for (const p in kept) if (kept[p].nodes.some((n) => n.id === id)) return p; return ""; }
async function freshSort(parent) {
  const res = await fetch(`/sort-order?parent=${encodeURIComponent(parent)}`);
  if (res.status === 401) { location.href = "/login"; throw new Error("Signed out. Redirecting to the sign-in page…"); }
  if (!res.ok) throw new Error("Couldn't read the saved order (" + res.status + ").");
  const r = await res.json().catch(() => ({}));
  return r && r.order ? r.order : null;
}
async function pagesDiffer() {
  const parents = new Set(), lines = [], lists = {};
  let unknown = false;
  // A line outside the days is compared on its own: only what would be written over matters, not what else was added to its list
  const lineDiffers = async (op, from) => {
    const was = kept[from].nodes.find((n) => n.id === op.id);
    if (op.t === "done") return false;
    if (!lists[from]) { const d = await callNet("GET", `/nodes?parent_id=${encodeURIComponent(from)}`); lists[from] = (d && d.nodes) || []; }
    let now = lists[from].find((n) => n.id === op.id);
    if (op.t === "move") return !now && op.parent !== from;                // moved or deleted elsewhere
    if (!now) { const d = await callNet("GET", `/nodes/${op.id}`); now = d && (d.node || d); }
    if (!now) return false;                                               // deleted: askGone() asks about it
    const lay = (n) => (n.data && n.data.layoutMode) || n.layoutMode || "bullets", clash = (mine, before, live) => mine != null && live !== before && live !== mine;
    return clash(op.name, was.name || "", now.name || "") || clash(op.note, was.note || "", now.note || "") || (!!op.layoutMode && clash(op.layoutMode, lay(was), lay(now)));
  };
  for (const op of offQueue) {
    if (op.t === "order" && op.day) parents.add(op.day);
    if ((op.t === "add" || op.t === "move") && op.parent && (ISO_DAY.test(op.parent) || baseNests[op.parent])) parents.add(op.parent);      // adding to another list writes over nothing
    if (op.t === "patch" || op.t === "done" || op.t === "move") {
      const from = baseParentOf(op.id);
      if (from) parents.add(from);
      else if (keptParentOf(op.id)) { if (await lineDiffers(op, keptParentOf(op.id))) lines.push(shortText(kept[keptParentOf(op.id)].nodes.find((n) => n.id === op.id))); }
      else if (op.id && String(op.id).slice(0, 3) !== "off") unknown = true;
    }
  }
  const changed = [];
  for (const parent of parents) {
    const isDay = ISO_DAY.test(parent);
    const base = isDay ? baseDays[parent] : baseNests[parent];
    if (!base && kept[parent]) continue;                                    // the order of a list that isn't a day: no text to lose
    if (!base) { unknown = true; continue; }
    const data = await callNet("GET", `/nodes?parent_id=${encodeURIComponent(parent)}`);
    const live = (data && data.nodes) || [];
    if (nodeStamp(base, !isDay) !== nodeStamp(live, !isDay)) { changed.push(parent); continue; }
    if (isDay && parent in baseSorts) {
      const order = await freshSort(parent);
      if (!sameOrder(baseSorts[parent], order)) changed.push(parent);
    }
  }
  return { differ: unknown || changed.length > 0 || lines.length > 0, lines: [...new Set(lines)], days: [...new Set(changed.filter((k) => ISO_DAY.test(k)))], groups: changed.some((k) => !ISO_DAY.test(k)), unknown };
}
function askSend(check) {
  return new Promise((resolve) => {
    let settled = false;
    const shade = $("shade");
    const prev = shade.onclick;
    const done = (yes) => { if (settled) return; settled = true; shade.onclick = prev; closeSheet(); resolve(yes); };
    shade.onclick = () => done(false);
    openSheet((s) => {
      s.dataset.waits = "1"; sheetLeft = () => done(false);      // closed in any other way: "Not now"
      const names = check.days.map((k) => dayText(k));
      const list = names.length === 0 ? "" : names.length === 1 ? names[0] : names.length === 2 ? names[0] + " and " + names[1] : names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
      let sub;
      if (list && check.unknown) sub = list + " changed since this phone saved " + (names.length === 1 ? "it" : "them") + ". This phone doesn't have the earlier copy of every day, so another one may have changed too. Sending can overwrite what is there now.";
      else if (list) sub = list + " changed since this phone saved " + (names.length === 1 ? "it" : "them") + ". Sending can overwrite what is there now.";
      else if (check.groups) sub = "A group on this day changed since this phone saved it. Sending can overwrite what is there now.";
      else sub = "This phone doesn't have the earlier copy of this day, so it can't tell whether it changed. Sending can overwrite what is there now.";
      let title = names.length > 1 ? "These days changed" : names.length || check.groups ? "This day changed" : "Send these changes?";
      const lines = check.lines || [];
      if (lines.length) {                                              // lines in the Inbox, Pages, a checklist…
        const what = lines.slice(0, 3).map((x) => `“${x}”`).join(", ") + (lines.length > 3 ? ` and ${lines.length - 3} more` : ""), one = lines.length === 1;
        const said = `${what} ${one ? "was" : "were"} changed in WorkFlowy (or on another device) since this phone saved ${one ? "it" : "them"}. Sending replaces ${one ? "it" : "them"} with your version.`;
        if (names.length || check.groups || check.unknown) sub = said + " " + sub; else { title = one ? "This line changed" : "These lines changed"; sub = said; }
      }
      head(s, title, sub);
      const row = document.createElement("div"); row.className = "row";
      const no = document.createElement("button"); no.type = "button"; no.textContent = "Not now"; no.onclick = () => done(false);
      const yes = document.createElement("button"); yes.type = "button"; yes.className = "go"; yes.textContent = "Send anyway"; yes.onclick = () => done(true);
      row.append(no, yes); s.appendChild(row);
    });
  });
}
// A waiting change for a line that was deleted elsewhere: it can never be sent, so show what was typed and let it be skipped.
function askGone(op) {
  return new Promise((resolve) => {
    let settled = false;
    const shade = $("shade"), prev = shade.onclick;
    const done = (yes) => { if (settled) return; settled = true; shade.onclick = prev; closeSheet(); resolve(yes); };
    shade.onclick = () => done(false);
    const text = [op.name != null ? plain(op.name) : "", op.note || ""].filter(Boolean).join("\n");
    openSheet((s) => {
      s.dataset.waits = "1"; sheetLeft = () => done(false);
      head(s, "This line is no longer in WorkFlowy", op.t === "add" ? "The place this was added to was deleted, so it can't be saved there." : op.t === "move" ? "The line, or the place it was moved to, was deleted. This move can't be saved." : "It was deleted after this phone saved it, so your change can't be saved.");
      if (text) {
        const ta = document.createElement("textarea"); ta.readOnly = true; ta.value = text; ta.setAttribute("aria-label", "What you typed"); s.appendChild(ta);
        sbtn(s, "Copy the text", () => copyText(text, ta));
      }
      sbtn(s, "Skip this change", () => done(true), "danger");
      sbtn(s, "Not now", () => done(false), "cancel");
    });
  });
}
async function copyText(text, ta) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch (e) { ok = copyOldWay(text); }                       // no clipboard on an http:// address, or the browser said no
  if (!ok && ta) { ta.focus(); ta.select(); }
  toast(ok ? "Copied" : "Couldn't copy. Select the text and copy it by hand.");
}
function copyOldWay(text) {
  const was = document.activeElement, t = document.createElement("textarea");
  t.value = text; t.readOnly = true; t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px;"; document.body.appendChild(t);
  let ok = false; try { t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length); ok = document.execCommand("copy"); } catch (e) { /* said by copyText */ }
  t.remove(); if (was && was !== document.body && was.isConnected) was.focus({ preventScroll: true });
  return ok;
}
async function callNet(method, path, body) {
  const res = await fetch(API + path, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) { location.href = "/login"; throw new Error("Signed out. Redirecting to the sign-in page…"); }
  if (res.status === 404 && method === "GET") return null;          // a day that doesn't exist yet is just empty
  if (!res.ok) {
    const t = await res.text(), e = new Error(`${method} ${path} failed (${res.status}): ${t}`);
    if (res.status === 429) e.retryAfter = Number((/"retry_after":\s*([\d.]+)/.exec(t) || [])[1]) || 2;      // busy: patient() waits this long
    throw e;
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}
const callLive = callNet;                                    // for shared.js: never the phone's saved copy
async function call(method, path, body) {
  if (method === "GET" && isTmp(parentOf(path))) return offlineReadGet(path);      // WorkFlowy doesn't have it yet
  try {
    const data = await (undoing ? patient(() => callNet(method, path, body)) : callNet(method, path, body));
    if (method === "GET") { usingCache = false; if (parentOf(path)) keepKids(parentOf(path), data); }
    else { const op = asOp(method, path, body); if (op) keptApply(op, data && (data.item_id || data.id || (data.node && data.node.id))); }
    return data;
  } catch (e) {
    if (flushing || !netFail(e)) throw e;
    if (method === "GET") {
      const hit = await offlineReadGet(path);
      if (hit) { usingCache = true; paintOffNote(); return hit; }
      const parent = (/parent_id=([^&]+)/.exec(path || "") || [])[1];
      throw new Error(parent && ISO_DAY.test(decodeURIComponent(parent)) ? "No saved copy of this day." : "No saved copy of this.");
    }
    if (!offlineOn) throw new Error(OFF_MSG);
    const made = await offlineTakeWrite(method, path, body);
    if (made === undefined) throw new Error("You're offline, and this change can't be kept on this phone.");
    usingCache = true;
    paintOffNote();
    setTimeout(() => { persistLive().catch(() => {}); }, 0);
    return made;
  }
}
async function flushQueue(opts) {
  const ask = !!(opts && opts.ask), force = !!(opts && opts.force);
  if (flushing || askingFlush) return false;
  if (!offQueue.length) return true;
  if (flushHold && !ask && !force) return false;
  if (!force && !flushApproved) {
    askingFlush = true;
    let check;
    try { check = await pagesDiffer(); }
    catch (e) {
      askingFlush = false;
      if (e && /Signed out/.test(String(e.message || ""))) return false;
      if (netFail(e)) return false;
      err("Couldn't check the day before sending: " + ((e && e.message) || "offline"));
      return false;
    }
    if (check.differ) {
      const yes = await askSend(check);
      askingFlush = false;
      if (!yes) { flushHold = check.lines.length && !check.days.length && !check.groups ? "line" : check.unknown && !check.days.length && !check.groups ? "unknown" : "changed"; paintOffNote(); return false; }
      flushApproved = true;
      flushHold = "";
    } else askingFlush = false;
  }
  if (flushing) return false;
  flushing = true;
  const started = offQueue.length;
  let skipped = 0, other = false;                             // other: something outside the days was sent
  const orders = new Map();
  for (const op of offQueue) if (op.t === "order") orders.set(op.day, op.ids.slice());
  const days = new Set();
  try {
    while (offQueue.length) {
      const op = offQueue[0];
      if (op.t === "order") { offQueue.shift(); continue; }
      if (op.t === "move" && typeof op.position === "number" && orders.has(op.parent)) { offQueue.shift(); continue; }
      try {
      if (op.t === "add") {
        const req = { parent_id: op.parent, name: op.name, position: op.position || "bottom" };
        if (op.note) req.note = op.note;
        if (op.layoutMode && op.layoutMode !== "bullets") req.layoutMode = op.layoutMode;
        const res = await callNet("POST", "/nodes", req);
        const id = res && (res.item_id || res.id || (res.node && res.node.id));
        if (!id) throw new Error("WorkFlowy did not save the new line.");
        rewriteTmp(op.tmp, id); keptApply(op, id); if (!ISO_DAY.test(op.parent)) other = true;
        for (const [day, ids] of orders) orders.set(day, ids.map((x) => x === op.tmp ? id : x));
        if (ISO_DAY.test(op.parent)) days.add(op.parent);
        if (op.done) { offQueue[0] = { t: "done", id, done: true }; await qSave(); continue; }      // it is in WorkFlowy now: only the tick is left, so a failed tick can't add it twice
      } else if (op.t === "patch") {
        const body = {};
        if (op.name != null) body.name = op.name;
        if (op.note != null) body.note = op.note;
        if (op.layoutMode) body.layoutMode = op.layoutMode;
        await callNet("POST", `/nodes/${op.id}`, body);
      } else if (op.t === "done") {
        await callNet("POST", `/nodes/${op.id}/${op.done ? "complete" : "uncomplete"}`);
      } else if (op.t === "move") {
        await callNet("POST", `/nodes/${op.id}/move`, { parent_id: op.parent, position: op.position });
        if (ISO_DAY.test(op.parent)) days.add(op.parent); else other = true;
      }
      } catch (e) {
        if (!/\(404\)/.test((e && e.message) || "")) throw e;
        if (!(await askGone(op))) { const held = new Error("held"); held.held = true; throw held; }
        const gone = op.t === "add" ? op.tmp : op.id;
        if (op.t === "add") for (const [day, ids] of orders) orders.set(day, ids.filter((x) => x !== gone));
        const left = offQueue.slice(1).filter((x) => op.t === "move" || x.id !== gone);      // the line is gone, so its other changes are too
        skipped += offQueue.length - left.length;
        offQueue = left;
        await qSave();
        continue;
      }
      if (op.t !== "add") { if (keptParentOf(op.id)) other = true; keptApply(op); }
      offQueue.shift();
      await qSave();
    }
    for (const [day, ids] of orders) { await sendVisualOrder(day, ids); days.add(day); }
    offQueue = [];
    await qSave();
    flushing = false;
    flushApproved = false;
    flushHold = "";
    usingCache = false;
    err("");
    paintOffNote();
    const sent = Math.max(0, started - skipped);
    toast((sent === 1 ? "Saved 1 change" : "Saved " + sent + " changes") + (skipped ? ", skipped " + skipped : ""));
    if (days.size) await reloadDays([...days]).catch(() => {});
    if (other) await reloadPlaces().catch(() => {});
    return true;
  } catch (e) {
    for (const [day, ids] of orders) if (!offQueue.some((op) => op.t === "order" && op.day === day)) offQueue.push({ t: "order", day, ids });
    try { await qSave(); } catch (e2) { /* still in memory */ }
    flushing = false;
    if (e && e.held) { flushHold = "gone"; paintOffNote(); return false; }
    paintOffNote();
    if (!/Signed out/.test((e && e.message) || "")) err("Couldn't save the waiting changes: " + ((e && e.message) || "offline"));
    return false;
  }
}
async function reloadPlaces() {                             // the Inbox, Pages, Checklists and an opened line, as WorkFlowy has them now
  if (inbox) await loadInbox();
  if (notesLoc && wf.notes && !(currentNote && currentNote.id)) await loadNotes();
  if (listsLoc && wf.notes) await loadLists();
  if (zoom.length) await loadZoom();
  zoomRedraw();
}
let fillingWindow = false;
async function fillOfflineWindow() {
  if (fillingWindow) return;
  fillingWindow = true;
  try {
    const keys = offlineWindowKeys();
    await loadKeys(keys.filter((k) => !(k in cache)));
    if (mode !== "off") for (const k of keys) await loadNest(k, false);
    for (const k of keys) await fetchSortOrder(k);
    if (!usingCache) { offlineSavedAt = Date.now(); try { await idbSet("savedAt", offlineSavedAt); } catch (e) { /* shown from memory */ } await persistLive(); await saveBaseline(); }
    paintOffNote();
  } catch (e) { /* the week on screen is already drawn */ }
  fillingWindow = false;
}
