/* ---------- Mirrors (WorkFlowy's live copies) ----------
   A mirror shows another line (its origin) in a second place: same text, note and done state; editing or ticking either
   changes both. Removing a mirror leaves the origin. WorkFlowy marks it in data.mirror: origin_id on the mirror,
   mirror_ids on the origin. Idea and first version: romuloalves (pull request #2). Not with a storage that has none (docs/STORAGE.md). */
const canMirror = () => document.documentElement.dataset.mirrors !== "off";
function mirrorOrigin(n) { const m = n && n.data && n.data.mirror; return m && typeof m.origin_id === "string" && m.origin_id ? m.origin_id : ""; }
function mirrorCount(n) { const m = n && n.data && n.data.mirror; return m && Array.isArray(m.mirror_ids) ? m.mirror_ids.length : 0; }
const isMirror = (n) => !!mirrorOrigin(n);
const inMirrorPair = (n) => isMirror(n) || mirrorCount(n) > 0;
/* Lines that hold a file. WorkFlowy's API doesn't say so, so a line counts when its whole text is a file name
   ("Budget.xlsx"): it gets a 📎 that opens the line in WorkFlowy, where the file is, and a warning before it is deleted,
   because Undo brings back the text but not the file. The standalone app keeps files itself (window.wbFiles, its add-on). */
const FILE_LINE = /^[^\\/:*?"<>|\r\n]{1,200}\.(?:pdf|docx?|dotx?|xlsx?|xlsm|xltx|csv|tsv|pptx?|potx|odt|ods|odp|rtf|txt|md|pages|numbers|key|png|jpe?g|gif|webp|bmp|tiff?|heic|svg|ico|psd|ai|mp3|m4a|wav|flac|ogg|mp4|m4v|mov|avi|mkv|webm|zip|7z|rar|gz|tar|json|xml|html?|eml|msg|ics|vsdx?|one|epub|dwg)$/i;
const isFileLine = (n) => document.documentElement.dataset.storage !== "local" && !!n && !n.pending && FILE_LINE.test(plain(n.name || "").replace(/(?:^|\s)[#@!][^\s.]+(?=\s|$)/g, " ").trim());
const fileRow = (n) => (window.wbFiles && n && !n.pending ? window.wbFiles.row(n) : null);
function fileClip(n) {
  if (!n || !n.id || !isFileLine(n)) return null;
  const a = document.createElement("a");
  a.className = "fclip"; a.href = "https://workflowy.com/#/" + String(n.id).slice(-12); a.target = "_blank"; a.rel = "noopener"; a.draggable = false;
  a.textContent = "📎"; a.title = "This looks like a file: open the line in WorkFlowy"; a.setAttribute("aria-label", "Open this file's line in WorkFlowy");
  for (const ev of ["click", "mousedown", "dblclick"]) a.addEventListener(ev, (e) => e.stopPropagation());
  return a;
}
// Files among these lines and everything inside them (the server's copy knows the lines that aren't loaded here)
async function fileWarning(nodes) {
  if (document.documentElement.dataset.storage === "local") return "";
  const names = [], walk = (n) => { if (mirrorOrigin(n)) return; if (isFileLine(n)) names.push(plain(n.name).trim()); (n.children || []).forEach(walk); };
  nodes.forEach(walk);
  let count = names.length, list = names;
  let unknown = false;
  try {
    const r = await fetch("/filelines", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: nodes.map((n) => n.id) }), signal: AbortSignal.timeout(3000) });
    if (r.ok) { const j = await r.json(); unknown = !!j.unknown; if (j.count > count) { count = j.count; list = j.names; } }
  } catch (e) { unknown = true; /* the lines on this page are all we know */ }
  if (!count) return unknown ? "Couldn't check for attached files inside. Undo brings back the lines' text, but not files." : "";
  const shown = list.slice(0, 3).map((x) => `“${x.slice(0, 60)}”`).join(", ") + (count > 3 ? ` and ${count - 3} more` : "");
  return count === 1 ? `${shown} looks like an attached file. Undo brings back the line's text, but not the file.` : `These look like attached files: ${shown}. Undo brings back the lines' text, but not the files.`;
}
const confirmDel = async (nodes, msg) => { const w = await fileWarning(nodes); return confirm(msg + (w ? "\n\n📎 " + w : "")); };
function mirrorTagEl(n) {
  const mine = isMirror(n), cnt = mirrorCount(n);
  if (!mine && !cnt) return null;
  const t = document.createElement("span");
  t.className = "mirtag" + (mine ? "" : " orig");
  t.innerHTML = mine ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8 11.2 6 6 11.2.8 6Z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  t.setAttribute("aria-label", mine ? "Mirror" : "Mirrored");
  t.title = mine ? "A mirror: the same line as one elsewhere in your outline. Editing or ticking it changes both. Deleting it removes only this copy."
    : `Mirrored in ${cnt} other place${cnt === 1 ? "" : "s"}. Editing or ticking it changes ${cnt === 1 ? "both" : "all of them"}. Remove the mirror${cnt === 1 ? "" : "s"} before deleting this line.`;
  if (n.id && !n.pending) {                                  // hover: where the other copies are; click: a list to go there
    t.classList.add("live"); t.tabIndex = 0; t.setAttribute("role", "button");
    const base = t.title;
    t.addEventListener("mouseenter", () => { mirrorPlaces(n.id).then((ps) => { const o = ps.filter((p) => !p.self); if (o.length) t.title = o.map((p) => `${p.role === "original" ? "Original" : "Mirror"}: ${placeLabel(p)}`).join("\n") + "\n\nClick for the list."; }).catch(() => { t.title = base; }); });
    const go = (e) => { e.preventDefault(); e.stopPropagation(); openMirrorPop(t, n.id); };
    t.addEventListener("click", go);
    t.addEventListener("mousedown", (e) => e.stopPropagation());       // not the start of a card drag or an edit
    t.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
  }
  return t;
}
// The original and the mirrors of a line, from the server's copy of the outline (kept a minute per line)
const placesCache = new Map();
async function mirrorPlaces(id) {
  const c = placesCache.get(id);
  if (c && Date.now() - c.at < 60000) return c.places;
  const r = await api("/mirrors?id=" + encodeURIComponent(id));
  const places = (r && r.places) || [];
  placesCache.set(id, { at: Date.now(), places });
  return places;
}
const placeLabel = (p) => (p.day ? dayLabel(p.day) : (p.path || []).length ? p.path.slice(-2).map(shownVisible).join(" › ") : p.parent_id ? "A new place (shows after the next refresh)" : "Top level");
let mirrorPopEl = null;
function closeMirrorPop() { if (mirrorPopEl) { mirrorPopEl.remove(); mirrorPopEl = null; } }
async function openMirrorPop(anchor, id) {
  const had = mirrorPopEl && mirrorPopEl._for === id; closeMirrorPop(); if (had) return;
  const pop = document.createElement("div"); pop.className = "mirpop"; pop._for = id; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Where this line is");
  pop.addEventListener("click", (e) => e.stopPropagation()); pop.addEventListener("mousedown", (e) => e.stopPropagation());
  pop.textContent = "Loading…";
  document.body.appendChild(pop); mirrorPopEl = pop;
  const place = () => { const r = anchor.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + "px"; pop.style.top = (r.bottom + 4 + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 4) : r.bottom + 4) + "px"; };
  place();
  let ps;
  try { placesCache.delete(id); ps = await mirrorPlaces(id); } catch (e) { pop.textContent = "Couldn't look it up: " + e.message; place(); return; }
  if (mirrorPopEl !== pop) return;
  pop.textContent = "";
  const h = document.createElement("div"); h.className = "mph"; h.textContent = ps.length > 1 ? `In ${ps.length} places` : "Only here (the server's copy may be a minute behind)"; pop.appendChild(h);
  for (const p of ps.slice().sort((a, b) => (b.role === "original") - (a.role === "original"))) {
    const b = document.createElement("button"); b.type = "button"; b.className = "mpr" + (p.self ? " self" : "");
    const r1 = document.createElement("span"); r1.className = "mprole"; r1.textContent = (p.role === "original" ? "Original" : "Mirror") + (p.self ? " · this one" : "");
    const r2 = document.createElement("span"); r2.className = "mpwhere"; r2.textContent = placeLabel(p);
    const r3 = document.createElement("span"); r3.className = "mppath"; r3.textContent = (p.path || []).map(shownVisible).join(" › ");
    b.append(r1, r2, r3);
    b.title = p.day ? `Open ${dayLabel(p.day)}` : "Open it in the item window";
    b.addEventListener("click", () => { const at = b.getBoundingClientRect(); closeMirrorPop(); if (p.day) showDayPop(p.day, { left: at.left, top: at.top }); else openItem(p.id, true); });
    pop.appendChild(b);
  }
  place();
}
document.addEventListener("click", (e) => { if (mirrorPopEl && !mirrorPopEl.contains(e.target)) closeMirrorPop(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && mirrorPopEl) { e.stopPropagation(); closeMirrorPop(); } }, true);
// WorkFlowy's mirror call needs a day's real line id, not "2026-12-21": look it up, or make the day the way adding a task does
async function dayLineId(k) {
  if (!ISO_DAY.test(k)) return k;
  try { const r = await call("GET", `/nodes/${k}`); const nd = r && (r.node || r); if (nd && nd.id && nd.id !== k) return nd.id; } catch (e) { /* not made yet */ }
  const made = await call("POST", "/nodes", { parent_id: k, name: "·", position: "bottom" });
  const ph = made && made.item_id;
  if (!ph) throw new Error("That day isn't in WorkFlowy yet, and it couldn't be made.");
  let dayId = "";
  try { const r = await call("GET", `/nodes/${ph}`); const nd = r && (r.node || r); if (nd && nd.parent_id && nd.parent_id !== k) dayId = nd.parent_id; } finally { await call("DELETE", `/nodes/${ph}`).catch(() => {}); }
  if (!dayId) throw new Error("Couldn't find that day's line in WorkFlowy.");
  return dayId;
}
// Mirror tasks (or groups) onto a day; the originals stay where they are. items: [{ id, from, name, node }]. Undo removes them.
async function mirrorMany(items, dest) {
  if (!canMirror()) throw new Error("This board's storage has no mirrors.");
  const here = [...(cache[dest] || []), ...(dayBullets[dest] || [])];
  const originOf = (n) => mirrorOrigin(n) || (n && n.id);
  const made = [], skipped = [];
  let parentId = null, failed = null;
  for (const it of items) {
    const origin = originOf(it.node) || it.id;
    if (it.from === dest || here.some((c) => c.id === origin || mirrorOrigin(c) === origin)) { skipped.push(it); continue; }
    try {
      parentId = parentId || await dayLineId(dest);
      const r = await patient(() => call("POST", `/nodes/${it.id}/mirror`, { parent_id: parentId, position: "bottom" }));
      if (r && r.item_id) made.push({ id: r.item_id, name: it.name });
    } catch (e) { if (!made.length) throw e; failed = e; break; }
  }
  await reloadParents([dest, ...items.map((i) => i.from)]);
  if (skipped.length && !made.length) { showToast(`Already on ${dayLabel(dest)}`, false); return; }
  if (!made.length) return;
  pushUndo(made.length === 1 ? `Mirrored “${made[0].name}” to ${dayLabel(dest)}` : `Mirrored ${made.length} to ${dayLabel(dest)}`, async () => {
    for (const m of made) await call("DELETE", `/nodes/${m.id}/mirror`).catch(() => {});
    await reloadParents([dest, ...items.map((i) => i.from)]);
  });
  if (failed) throw new Error(`Mirrored ${made.length} of ${items.length}, then stopped: ${failed.message}`);
  if (skipped.length) showToast(`${skipped.length} already on ${dayLabel(dest)}, left as ${skipped.length === 1 ? "it was" : "they were"}`, false);
}
// a line the board has read (a day's task or bullet, or a task inside a group), by id
function findNode(id) {
  for (const l of Object.values(cache)) { const x = (l || []).find((n) => n.id === id); if (x) return x; }
  for (const l of Object.values(dayBullets)) { const x = (l || []).find((n) => n.id === id); if (x) return x; }
  for (const v of Object.values(nest)) { const x = ((v && v.todos) || []).find((n) => n.id === id); if (x) return x; }
  return null;
}
// After editing or ticking a line that is mirrored, the other copies on screen show the old text: read the days again
let mirrorSyncT = 0;
function mirrorSync(n) { if (!inMirrorPair(n)) return; clearTimeout(mirrorSyncT); mirrorSyncT = setTimeout(() => { loadWeek().catch(() => {}); }, 400); }
