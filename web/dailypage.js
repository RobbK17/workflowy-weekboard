/* ---------- Daily page (read from WorkFlowy, shown above the pad) ---------- */

const PAGE_DEPTH = 12;       // how many levels of nesting to read (each bullet costs one request)
const pageTree = document.getElementById("pageTree");
const itemTree = document.getElementById("itemTree");

// Collapsed lines (their sub-bullets are hidden). Kept in this browser only: WorkFlowy's API can't read or change it.
function loadCollapsed() { try { return new Set(JSON.parse(localStorage.getItem("collapsed") || "[]")); } catch (e) { return new Set(); } }
const collapsed = loadCollapsed();
function setCollapsed(id, on) {
  if (on) collapsed.add(id); else collapsed.delete(id);
  try { localStorage.setItem("collapsed", JSON.stringify([...collapsed].slice(-3000))); } catch (e) { /* not remembered */ }
}
const countBelow = (x) => (x.children || []).reduce((t, c) => t + 1 + countBelow(c), 0);
let pageNodes = [];
let pageOffset = 0;          // which day's page the pane shows: 0 = today, -1 = yesterday, 1 = tomorrow...
let pageToday = todayDate(); // the "today" the pane counts from; rollPage moves it on after midnight
const pageDay = () => addDays(pageToday, pageOffset);
const pageKey = () => key(pageDay());
let pageToken = 0;
let addingFor = null;        // id of the line that currently has its "add under this line" box open
let gateActive = 0;
const gateWaiters = [];

// Keeps the number of simultaneous requests for the page tree small.
async function gate(fn) {
  if (gateActive >= MAX_PARALLEL) await new Promise((r) => gateWaiters.push(r));
  gateActive++;
  try { return await fn(); }
  finally { gateActive--; const w = gateWaiters.shift(); if (w) w(); }
}

// topLevel = true skips the page's own tasks (top-level todos); those live on the board, not in this pane.
async function fetchTree(parent, depth, topLevel = false) {
  const data = await gate(() => call("GET", `/nodes?parent_id=${parent}`));
  let nodes = (data && data.nodes ? data.nodes : []).sort((a, b) => a.priority - b.priority);
  if (topLevel) nodes = nodes.filter((n) => !(n.data && n.data.layoutMode === "todo"));
  if (depth > 1) {
    await Promise.all(nodes.map(async (n) => { n.children = await fetchTree(n.id, depth - 1); }));
  }
  return nodes;
}

// After midnight: a pane on "today" goes on to the new day (once nobody is typing in it); a pane on another day stays on that day.
function rollPage() {
  const days = Math.round((todayDate() - pageToday) / 86400000);
  if (!days || editorOpen() || pageLineFocused()) return false;
  pageToday = todayDate();
  if (pageOffset === 0) { addingFor = null; pageNodes = []; pageToken++; } else pageOffset -= days;
  updatePageHeader();
  return true;
}
const pageTick = () => { if (!document.hidden && !viewItem && rollPage()) loadPage(); };
setInterval(pageTick, 30000);
document.addEventListener("visibilitychange", pageTick);
async function loadPage() {
  if (viewItem) return;                       // the item editor is open; Daily page reloads when you go back
  rollPage();
  const token = ++pageToken;
  if (!pageNodes.length) pageTree.textContent = "Loading…";
  try {
    const tree = await fetchTree(pageKey(), PAGE_DEPTH, true);
    if (token !== pageToken) return;
    pageNodes = tree;
    renderPage();
  } catch (e) {
    if (token !== pageToken) return;
    pageTree.textContent = "Couldn't load the page: " + e.message;
  }
}

// Draws Daily page in the sidebar, or (when a search result is open) the item editor inside the search window.
function renderPage() {
  if (deferRedraw("renderPage", renderPage)) return;
  if (viewItem && itemLiveOn()) { itemLiveRender(); return; }
  if (!viewItem && pageLiveOn() && !kbIsOpen()) { pageLiveRender(); return; }
  // Ensure sort order is loaded for item view read mode
  if (viewItem && !(viewItem in sortCache)) { fetchSortOrder(viewItem).then(() => renderPage()); return; }
  kbHostEnd();
  const tree = viewItem ? itemTree : pageTree;
  const roots = viewItem ? itemNodes : pageNodes;
  const keepScroll = tree.scrollTop;          // stay where you were after a reload or edit
  tree.innerHTML = "";
  if (!roots.length) {
    tree.innerHTML = `<div class="empty">${viewItem ? "Nothing here" : "No daily notes yet"}</div>`;
    return;
  }
  // inNotes: this line is the notes bullet or sits inside it. The notes bullet itself can't be removed from here.
  // With Hide completed on, ticked tasks (and anything indented under them) are left out of the Daily page too.
  const hideDone = prefs.hideDone && !viewItem;
  const visible = (list) => (hideDone ? list.filter((x) => !(x.data && x.data.layoutMode === "todo" && x.completedAt)) : list);
  // Apply custom sort order when viewing an item's direct children
  const itemSortOrder = viewItem ? (sortCache[viewItem] || null) : null;
  const walk = (all, level, inNotes, parent, grandId) => {
    let nodes = visible(all);
    // Apply custom sort order to the viewed item's immediate children (level 1 in item view — level 0 is the item itself)
    if (viewItem && level === 1 && itemSortOrder) nodes = applySortOrder(nodes, itemSortOrder);
    nodes.forEach((n, i) => {
      const isNotesBullet = !inNotes && !viewItem && level === 0 && isNotesName(plain(n.name));
      const here = inNotes || isNotesBullet;
      const hasKids = !!(n.children && visible(n.children).length);
      const closed = hasKids && collapsed.has(n.id) && addingFor !== n.id;   // adding under a line opens it
      // "−" is offered everywhere on Daily page except the notes bullet itself, and inside it only on lines with nothing underneath
      // In the item editor from search: only lines with nothing underneath, and never the opened item itself.
      const anyKids = !!(n.children && n.children.length);      // hidden completed lines still count: deleting a line deletes what is under it
      const removable = viewItem ? (level > 0 && !anyKids) : (!isNotesBullet && (!here || !anyKids));
      // Show grip handle for direct children of the viewed item (level 1 — level 0 is the item itself)
      const draggable = viewItem && level === 1;
      tree.appendChild(pageLine(n, level, i > 0 ? nodes[i - 1] : null, removable, hasKids ? (closed ? "closed" : "open") : "", parent && grandId ? { parent, grandId } : null, draggable));
      if (hasKids && !closed) walk(n.children, level + 1, here, n, parent ? parent.id : (viewItem ? null : pageKey()));
      if (addingFor === n.id) tree.appendChild(addRow(n, level + 1));   // new lines go at the bottom
    });
  };
  walk(roots, 0, false, null, null);

  if (viewItem) bindItemDrag(tree);

  if (!tree.children.length) tree.innerHTML = `<div class="empty">${viewItem ? "Nothing here" : "Nothing to show (completed items are hidden)"}</div>`;
  tree.scrollTop = keepScroll;
  const box = tree.querySelector(".pl-add input");
  if (box) box.focus();
}

// Outdent. WorkFlowy can only move to the top or bottom of a parent, so the line goes to the bottom of the grandparent
// and the lines that followed its parent are moved to the bottom after it, which leaves it right below its parent.
// Lines that were below it under the old parent stay there.
async function outdentLine(n, parent, grandId) {
  const kids = async (id) => ((await call("GET", `/nodes?parent_id=${id}`)).nodes || []).slice().sort((a, b) => a.priority - b.priority);
  const grandKids = await kids(grandId);
  const pi = grandKids.findIndex((x) => x.id === parent.id);
  const after = (pi < 0 ? [] : grandKids.slice(pi + 1)).filter((x) => x.id !== n.id);
  const oldKids = await kids(parent.id);
  const ni = oldKids.findIndex((x) => x.id === n.id);
  const stayed = ni < 0 ? [] : oldKids.slice(ni + 1);      // for Undo: they come back behind it
  if (after.length > 25 && !confirm(`To place this line right below its parent, ${after.length} lines that follow the parent have to be re-ordered. Continue?`)) return;
  await call("POST", `/nodes/${n.id}/move`, { parent_id: grandId, position: "bottom" });
  for (const x of after) await call("POST", `/nodes/${x.id}/move`, { parent_id: grandId, position: "bottom" });
  const name = shortName(n);
  pushUndo(`Outdented “${name}”`, async () => {
    await call("POST", `/nodes/${n.id}/move`, { parent_id: parent.id, position: "bottom" });
    for (const x of stayed) await call("POST", `/nodes/${x.id}/move`, { parent_id: parent.id, position: "bottom" });
    await reloadAfter();
  });
  await reloadAfter();
}

let addRowForce = null;
// Small input that adds a new line as the last child of `parent`. Stays open for quick repeat adds.
function addRow(parent, level) {
  const wrap = document.createElement("div");
  wrap.className = "pl-add";
  wrap.style.paddingLeft = level * 28 + "px";
  const input = document.createElement("input");
  input.placeholder = "Add under this line… (Enter adds, Esc closes)";
  // Type picker: what kind of line Enter adds. Remembered in this browser.
  const TYPES = [["bullets", "•", "Bullet"], ["todo", "☐", "Task"], ["numbered", "1.", "Numbered"]];
  let type = "bullets";
  try { const t = localStorage.getItem("addType"); if (TYPES.some((x) => x[0] === t)) type = t; } catch (e) {}
  if (addRowForce) { type = addRowForce; addRowForce = null; }      // a new checklist starts adding tasks
  const seg = document.createElement("div");
  seg.className = "addtype"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Type of new line");
  const paint = () => { for (const b of seg.children) b.classList.toggle("on", b.dataset.type === type); };
  for (const [key, glyph, label] of TYPES) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.type = key; b.textContent = `${glyph} ${label}`; b.title = `Add as ${label.toLowerCase()}`;
    b.addEventListener("mousedown", (e) => e.preventDefault());       // keep focus in the input
    b.addEventListener("click", () => {
      type = key; try { localStorage.setItem("addType", key); } catch (e) {}
      paint(); input.focus();
    });
    seg.appendChild(b);
  }
  paint();
  // Typing "[] ", "1. " or "- " at the start picks the type for that one line.
  const readLine = (raw) => {
    let name = raw.trim(), t = type;
    let m;
    if ((m = name.match(/^\[ ?\]\s+(.+)$/))) { t = "todo"; name = m[1]; }
    else if ((m = name.match(/^\d{1,3}[.)]\s+(.+)$/))) { t = "numbered"; name = m[1]; }
    else if ((m = name.match(/^[-*•]\s+(.+)$/))) { t = "bullets"; name = m[1]; }
    return { name: name.trim(), type: t };
  };
  input.addEventListener("keydown", async (e) => {
    if (e.key === "Escape") { e.stopPropagation(); addingFor = null; renderPage(); return; }
    if (e.key !== "Enter" || !input.value.trim()) return;
    const { name, type: t } = readLine(input.value);
    if (!name) return;
    input.disabled = true;
    try {
      const body = { parent_id: parent.id, name: typedText(name), position: "bottom" };
      if (t !== "bullets") body.layoutMode = t;
      try { await call("POST", "/nodes", body); }
      catch (err) {
        if (!body.layoutMode) throw err;
        delete body.layoutMode;                                        // type refused: add as a plain bullet
        await call("POST", "/nodes", body);
        showError(`WorkFlowy wouldn't make a ${t === "todo" ? "task" : t} line, so it was added as a bullet.`);
      }
      if (viewItem) await reloadItem(); else await loadPage();
    } catch (err) { showError(err.message); input.disabled = false; }
  });
  input.addEventListener("paste", async (e) => {         // a pasted list is added nested, right away
    const text = (e.clipboardData && e.clipboardData.getData("text")) || "";
    if (!/\n/.test(text.trim())) return;
    const items = parseOutline(input.value + text);
    if (!items.length) return;
    e.preventDefault();
    input.disabled = true;
    for (const it of items) if (!it.type && type === "numbered" && !/^- \[[ x]\] /.test(it.name)) it.type = "numbered";   // unmarked lines follow the picker
    const r = await addLines(parent.id, items);
    if (r.error) showError(r.error.message);
    if (r.top.length) pushUndo(`Added ${r.done} ${r.done === 1 ? "line" : "lines"}`, async () => {
      for (const id of r.top) await patient(() => deleteItem(id));
      await reloadAfter();
    });
    try { await reloadAfter(); } catch (err) { showError(err.message); }
  });
  wrap.appendChild(seg);
  wrap.appendChild(input);
  return wrap;
}

// One line of today's page. Todos get a checkbox; double-click any line to edit its text.
// `prev` is the line directly above at the same level (none for the first line of a group).
function pageLine(n, level, prev, removable, fold, out, draggable) {
  const mode = (n.data && n.data.layoutMode) || "bullets";
  const row = document.createElement("div");
  row.className = "pl" + (mode === "todo" && n.completedAt ? " done" : "") + (/^h[1-3]$/.test(mode) ? " h" : "");
  row.style.paddingLeft = level * 28 + "px";
  if (draggable) { row.draggable = true; row.dataset.id = n.id; }

  // ▾ / ▸ hides or shows the lines underneath (a blank spacer keeps lines without children lined up)
  const tg = document.createElement(fold ? "button" : "span");
  tg.className = "tg";
  if (fold) {
    tg.textContent = fold === "open" ? "▾" : "▸";
    tg.title = fold === "open" ? "Collapse" : "Expand";
    tg.setAttribute("aria-label", tg.title);
    tg.addEventListener("click", () => { setCollapsed(n.id, fold === "open"); renderPage(); });
  }
  row.appendChild(tg);

  if (draggable) {
    const grip = document.createElement("button");
    grip.className = "grip"; grip.textContent = "⠿"; grip.title = "Drag to reorder";
    grip.setAttribute("aria-label", "Drag to reorder");
    grip.addEventListener("mousedown", () => { row.draggable = true; });
    grip.addEventListener("touchstart", () => { row.draggable = true; }, { passive: true });
    row.appendChild(grip);
  }

  if (mode === "todo") {
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = !!n.completedAt; cb.setAttribute("aria-label", "Done");
    cb.addEventListener("change", async () => {
      try {
        await call("POST", `/nodes/${n.id}/${cb.checked ? "complete" : "uncomplete"}`);
        n.completedAt = cb.checked ? Math.floor(Date.now() / 1000) : null;
        n.completed = !!n.completedAt;
        renderPage();
        if (!viewItem) { await loadDay(pageKey()); render(); }
      } catch (e) { showError(e.message); cb.checked = !cb.checked; }
    });
    row.appendChild(cb);
  } else {
    const b = document.createElement("span");
    if (mode === "numbered") {                         // counts consecutive numbered lines, restarts after any other line
      n._num = (prev && ((prev.data && prev.data.layoutMode) || "bullets") === "numbered" && prev._num ? prev._num : 0) + 1;
      b.className = "b nb"; b.textContent = n._num + ".";
    } else { b.className = "b"; b.textContent = "•"; }
    row.appendChild(b);
  }

  const t = document.createElement("span");
  t.className = "t";
  const pr = prioOf(n);
  if (pr) row.classList.add("prio" + pr);
  t.textContent = (isChecklist(n) ? "☑ " : "") + (dropMeta(shownVisible(n.name)) || "(empty)");
  metaBadges(t, pr, estOf(n), n.completedAt);
  if (fold === "closed") {                             // how many lines are hidden
    const pc = document.createElement("span");
    const hidden = countBelow(n);
    pc.className = "pc"; pc.textContent = `(${hidden})`; pc.title = `${hidden} hidden line${hidden === 1 ? "" : "s"}`;
    t.appendChild(pc);
  }
  if (n.note && n.note.trim()) {                       // first line of the note, small and grey
    const pn = document.createElement("small");
    pn.className = "pn"; pn.textContent = visibleText(n.note).split("\n")[0];
    t.appendChild(pn);
  }
  if (kbReadEdit) t.title = "Click to edit";
  t.addEventListener("click", () => {
    if (!kbReadEdit) return;                                                    // read mode is read-only when the setting is off
    if (String(window.getSelection && window.getSelection()) !== "") return;   // selecting text isn't editing
    startEdit(n, t, async () => {
      if (viewItem) await reloadItem();
      else { await Promise.all([loadPage(), loadDay(pageKey())]); render(); }
    }, null, { type: true });
  });
  row.appendChild(t);

  // "<" outdents the line: it moves up one level to sit right after its parent.
  if (out) {
    const od = document.createElement("button");
    od.className = "outc"; od.textContent = "<"; od.title = "Outdent: move out one level, below its parent"; od.setAttribute("aria-label", od.title);
    od.addEventListener("click", async () => {
      od.disabled = true;
      try { await outdentLine(n, out.parent, out.grandId); }
      catch (e) { showError(e.message); od.disabled = false; await reloadAfter().catch(() => {}); }
    });
    row.appendChild(od);
  }

  // ">" indents the line: it becomes the last child of the line above (and takes its sub-bullets with it).
  if (prev) {
    const ind = document.createElement("button");
    ind.className = "indc"; ind.textContent = ">"; ind.title = "Indent under the line above"; ind.setAttribute("aria-label", ind.title);
    ind.addEventListener("click", async () => {
      ind.disabled = true;
      try {
        await call("POST", `/nodes/${n.id}/move`, { parent_id: prev.id, position: "bottom" });
        setCollapsed(prev.id, false);
        if (viewItem) await reloadItem(); else await loadPage();
      } catch (e) { showError(e.message); ind.disabled = false; }
    });
    row.appendChild(ind);
  }

  const plus = document.createElement("button");
  plus.className = "addc"; plus.textContent = "+"; plus.title = "Add a line under this one"; plus.setAttribute("aria-label", plus.title);
  plus.addEventListener("click", () => { addingFor = addingFor === n.id ? null : n.id; renderPage(); });
  row.appendChild(plus);

  // "−" removes a line (and anything under it) from today's page. Not offered inside the notes bullet.
  if (removable) {
    const minus = document.createElement("button");
    minus.className = "delc"; minus.textContent = "−"; minus.title = "Delete this line"; minus.setAttribute("aria-label", minus.title);
    minus.addEventListener("click", async () => {
      const below = countBelow(n);
      const label = shownName(n.name) || "(empty)";
      if (!(await confirmDel([n], `Delete this line permanently?\n\n"${label}"` + (below ? `\n\nIts ${below} line${below === 1 ? "" : "s"} underneath will be deleted too.` : "")))) return;
      minus.disabled = true;
      try {
        const top = viewItem ? itemNodes : pageNodes, pi = kbParentInfo(top, viewItem ? null : pageKey(), n.id);
        await deleteWithUndo(n, pi ? pi.parentId : null, pi ? pi.list.map((y) => y.id) : [], async () => { if (viewItem) await reloadItem(); else await loadPage(); });
      } catch (e) { showError(e.message); minus.disabled = false; }
    });
    row.appendChild(minus);
  }
  return row;
}

document.getElementById("pageRefresh").onclick = () => loadPage();

// ‹ › step the pane through other days' pages. Clicking the date (shown as a link when away from today) returns to today. (The notes pad below always saves to today.)
function updatePageHeader() {
  const d = pageDay();
  const other = d.getFullYear() !== new Date().getFullYear();
  const label = d.toLocaleDateString(undefined, other ? { month: "short", day: "numeric", year: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
  const el = document.getElementById("outTitle");
  el.textContent = label;
  el.classList.toggle("away", pageOffset !== 0);                  // away from today: the date is a link back to today
  el.title = pageOffset === 0 ? label : "Back to today";
  applyNotesLabels();                                             // the notes bar names the same day
}
function goPage(offset) {
  pageOffset = offset; addingFor = null; pageNodes = [];
  updatePageHeader();
  loadPage();
}
document.getElementById("pagePrev").onclick = () => goPage(pageOffset - 1);
document.getElementById("pageNext").onclick = () => goPage(pageOffset + 1);
document.getElementById("outTitle").onclick = () => { if (pageOffset !== 0) goPage(0); };

// Expand: today's page (and the add pad) take over the whole sidebar; click again to bring the calendar back.
const expandBtn = document.getElementById("pageExpand");
function setExpanded(on) {
  document.getElementById("side").classList.toggle("expanded", on);
  expandBtn.textContent = on ? "⤡" : "⤢";
  expandBtn.title = on ? "Collapse back to the calendar view" : "Expand to fill the sidebar";
  expandBtn.setAttribute("aria-label", expandBtn.title);
  setPref("pageExpanded", on);
}
expandBtn.onclick = () => setExpanded(!document.getElementById("side").classList.contains("expanded"));
setExpanded(getBool("pageExpanded", true));   // expanded unless you chose otherwise

