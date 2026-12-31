/* Document view (the "docview" add-on): two views — Columns and Outline — of one node of your outline, the document.
   Auto Columns: Miller columns; the first column is the document's children (or the line you zoomed into), and selecting
   a line opens the next column with what is inside it. Outline: the same document as an indented tree you expand and
   collapse (remembered per browser). Both views share the document, the zoom, the selected line, the Details pane,
   editing, notes and undo; the toolbar switch or Shift+V flips between them.

   Opening Document view asks which node is the document: recent documents, the top level of your outline, a search of the
   whole outline, or a pasted WorkFlowy link. The last document is highlighted, so Enter opens it again.

   Keys (while the panel is open): ↑ ↓ move, → or Enter go in, ← or Backspace go back out, Home / End, Page Up / Down,
   Shift+F focus on the selected line, Shift+U focus one level up, Shift+O open it in WorkFlowy, Shift+D choose another document,
   typing jumps to a line,
   Esc closes. Mouse: click selects, double-click focuses.

   Only reads. Everything comes through wbOutline.store. */
(function () {
  "use strict";
  const ol = window.wbOutline;
  if (!ol || !ol.store || !ol.render) return;
  const { store, render, TOP } = ol;
  const edit = ol.edit;
  const $ = (id) => document.getElementById(id);
  const TOP_ID = "None";
  const namemd = window.wbOutline.namemd;                 // a name or note as Markdown and back (namemd.js)
  // the board keeps its outline on this computer (STORAGE=local; the standalone add-on marks the page)
  const standalone = () => document.documentElement.dataset.storage === "local";                                          // the whole outline ("Home")
  const panel = $("olPanel"), btn = $("olBtn"), colsEl = $("olCols"), crumbsEl = $("olCrumbs"), statusEl = $("olStatus");
  const detailEl = $("olDetail"), hideDoneEl = $("olHideDone"), detailsEl = $("olShowDetails");
  const pickEl = $("olPick"), pickQ = $("olPickQ"), pickList = $("olPickList"), pickMsg = $("olPickMsg"), docBtn = $("olDocBtn");
  const outEl = $("olOutline"), manEl = $("olManual"), viewBtns = [...document.querySelectorAll("#olViewSw button")];
  if (!panel || !btn || !colsEl || !pickEl) return;

  const lsGet = (k, d) => { try { const v = localStorage.getItem("ol." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem("ol." + k, JSON.stringify(v)); } catch (e) { /* private window */ } };
  const ssGet = (k, d) => { try { const v = sessionStorage.getItem("ol." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem("ol." + k, JSON.stringify(v)); } catch (e) { /* ok */ } };

  /* State: doc is the document (the node chosen when Columns opened). root is the node whose children make column 0:
     the document itself or a line inside it you focused on. sel[i] is the id selected in column i; ac is the active column. */
  let doc = lsGet("doc", null);
  let root = doc ? lsGet("root", doc) : null;
  let recent = (lsGet("recent", []) || []).filter((d) => d && typeof d.id === "string" && typeof d.name === "string").slice(0, 8);
  let sel = ssGet("sel", []);
  let ac = Math.max(0, Math.min(ssGet("ac", 0), sel.length ? sel.length - 1 : 0));
  let hideDone = !!lsGet("hideDone", false);
  let showDetails = lsGet("details", true) !== false;
  if (hideDoneEl) hideDoneEl.checked = hideDone;
  if (detailsEl) detailsEl.checked = showDetails;
  /* Outline state: osel is the selected line; expanded holds the lines you expanded (remembered in this browser). */
  // mode: "columns" (Auto columns), "manual" (Manual columns: the tree laid out left to right) or "outline" (the tree indented)
  let mode = ["outline", "manual", "writer"].includes(lsGet("view", "columns")) && outEl ? lsGet("view", "columns") : "columns";
  // the views that select one line of the tree (osel) rather than columns; Writer shows the tree as text, everything open
  const isTree = () => mode === "outline" || mode === "manual" || mode === "writer";
  const W = () => (ol._dv && ol._dv.writer) || null;             // the Writer view (writer.js), once it has loaded
  let osel = ssGet("osel", null);
  const expanded = new Set((lsGet("exp", []) || []).filter((x) => typeof x === "string").slice(-3000));
  const saveExp = () => lsSet("exp", [...expanded].slice(-3000));
  const save = () => { lsSet("doc", doc); lsSet("root", root); ssSet("sel", sel); ssSet("ac", ac); ssSet("osel", osel); };

  // A line's name for titles and breadcrumbs: table rows (no text of their own) use their label, e.g. "Week 1".
  const nameOf = (id, raw) => {
    if (id === TOP) return "Home";
    const n = store.node(id), e = store.peek(id);
    return (n && n.label) || (e && e.label) || render.plain(raw != null ? raw : (n && n.name) || (e && e.name) || "") || "(empty)";
  };
  const shortName = (id, raw) => render.short(nameOf(id, raw), store.node(id));      // without a task's codes (the new look)
  const look2 = typeof newLook !== "undefined" && newLook;
  const visible = (entry) => (entry ? (hideDone ? entry.children.filter((c) => !c.completedAt) : entry.children) : []);
  const hasKids = (c) => c && (c.childCount == null || c.childCount > 0);
  // The parent of column i: root for column 0, then whatever is selected in the column before.
  const parentOf = (i) => (i === 0 ? root : sel[i - 1]);

  /* ---------- drawing ---------- */
  /* Column width: 280px when there's room; when the columns shown don't quite fit, they narrow (down to 240px) so
     they fill the window instead of leaving most of a column empty. Beyond that they stay 240px and scroll. */
  const COL_MAX = 280, COL_MIN = 240;
  function sizeCols() {
    const n = colsEl.children.length, W = colsEl.clientWidth;
    let w = COL_MAX;
    if (n && n * (COL_MAX + 1) > W) w = Math.max(COL_MIN, Math.floor(W / n) - 1);
    colsEl.style.setProperty("--olcw", w + "px");
  }
  let revealLeft = false;                 // set by a zoom out: the next draw scrolls the new column on the left into view
  const colCache = new Map();          // parent id -> { el, list, stamp }
  function rowEl(c, i) {
    const r = document.createElement("div");
    r.className = "olrow lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : "") + render.prio(c);
    r.id = "olr-" + i + "-" + c.id;
    r.setAttribute("role", "option");
    r.dataset.id = c.id;
    r.dataset.col = i;
    const g = document.createElement("span"); g.className = "olg"; g.setAttribute("aria-hidden", "true"); g.textContent = render.glyph(c); if (render.mirrorText(c)) g.title = render.mirrorText(c);
    const t = document.createElement("span"); t.className = "olt";
    if (c.label && !render.plain(c.name).trim()) { t.textContent = c.label; r.classList.add("oltrow"); if (c.label === "Header") r.classList.add("olthead"); }
    else t.append(render.line(c));
    if (c.cellLabel) { const l = document.createElement("span"); l.className = "olcl"; l.textContent = c.cellLabel + ":"; r.append(g, l, t); }
    else r.append(g, render.clip(c), t);
    { const f = render.files(c); if (f) r.append(f); }
    if (c.note) { const n = document.createElement("span"); n.className = "olnote"; n.title = "Has a note"; n.setAttribute("aria-label", "has a note"); n.textContent = "≡"; r.append(n); }
    if (hasKids(c)) {
      const k = document.createElement("span"); k.className = "olk";
      k.textContent = (c.childCount == null ? "" : c.childCount + " ") + "›";
      k.setAttribute("aria-label", c.childCount == null ? "has items inside" : c.childCount + " inside");
      r.append(k);
    }
    return r;
  }
  function columnEl(i, parentId) {
    const entry = store.peek(parentId);
    const stamp = entry ? entry.at + "|" + (entry.v || 0) + "|" + hideDone : "loading";
    const cached = colCache.get(parentId);
    if (cached && cached.stamp === stamp) { cached.list.dataset.col = i; for (const r of cached.list.children) if (r.dataset.id) { r.dataset.col = i; r.id = "olr-" + i + "-" + r.dataset.id; } return cached.el; }
    const el = document.createElement("section");
    el.className = "olcol";
    const head = document.createElement("div"); head.className = "olch";
    const list = document.createElement("div"); list.className = "olist"; list.setAttribute("role", "listbox"); list.tabIndex = -1; list.dataset.col = i;
    el.append(head, list);
    if (!entry) {
      head.textContent = nameOf(parentId);
      const w = document.createElement("div"); w.className = "olmsg"; w.textContent = "Loading…"; list.append(w);
      store.load(parentId).then(draw, (e) => { w.textContent = "Couldn't load this: " + e.message; w.classList.add("bad"); });
    } else {
      head.textContent = entry.id === TOP ? "Home" : entry.label || render.plain(entry.name) || "(empty)";
      list.setAttribute("aria-label", head.textContent);
      const kids = visible(entry);
      kids.forEach((c) => list.append(rowEl(c, i)));
      if (!kids.length) { const m = document.createElement("div"); m.className = "olmsg"; m.textContent = entry.children.length ? "Only completed items here (hidden)." : "Nothing inside."; list.append(m); }
      if (entry.truncated) { const m = document.createElement("div"); m.className = "olmsg"; m.textContent = `Showing the first ${entry.children.length} of ${entry.truncated}.`; list.append(m); }
      if (entry.source === "live") { const m = document.createElement("div"); m.className = "olmsg"; m.textContent = "Read live from WorkFlowy (not in the server's copy yet)."; list.append(m); }
      if (edit && !entry.truncated) {
        const add = document.createElement("button"); add.type = "button"; add.className = "oladd"; add.textContent = "+ Add a line";
        add.title = "Add a line at the end of this column";
        list.append(add);
      }
    }
    colCache.set(parentId, { el, list, stamp });
    return el;
  }

  // Keeps sel consistent with what is loaded. sel holds one id per column up to the active one; a selection that
  // disappeared (completed and hidden, moved, deleted) falls back to the column's first line.
  // sel can run past the active column: Shift+U keeps the columns you walked back from open on the right
  // ("kept" columns). Arrow keys and clicks close them again (they set sel.length themselves).
  function settle() {
    for (let i = 0; i < Math.max(sel.length, ac + 1); i++) {        // at least up to the active column, which always has a line
      const entry = store.peek(parentOf(i));
      if (!entry) break;                                             // still loading: its column says so
      const kids = visible(entry);
      if (!kids.length) { if (i === 0) { sel = []; ac = 0; } else { sel.length = i; ac = Math.min(ac, i - 1); } break; }
      const c = kids.find((x) => x.id === sel[i]);
      if (!c) {
        if (i > ac) { sel.length = i; break; }                       // a kept column whose line went away: drop it and what follows
        sel[i] = kids[0].id; sel.length = i + 1; ac = i; break;
      }
      if (i < sel.length - 1 && !hasKids(c)) { sel.length = i + 1; ac = Math.min(ac, i); break; }
    }
    if (!sel.length) ac = 0; else ac = Math.min(ac, sel.length - 1);
  }

  function draw() {
    if (panel.hidden || !doc || !pickEl.hidden) return;
    if (store.peek(root)) showRetry(null);
    panel.classList.toggle("nodetail", !showDetails);              // first, so the width below is the real one
    panel.classList.toggle("outline", mode === "outline");
    panel.classList.toggle("manual", mode === "manual");
    panel.classList.toggle("writer", mode === "writer");
    viewBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === mode)));
    if (mode === "writer") { if (W()) W().draw(); drawCrumbs(); drawDetail(); drawStatus(); save(); return; }
    if (isTree()) { oDraw(); drawCrumbs(); drawDetail(); drawStatus(); save(); return; }
    settle();
    const want = [];
    for (let i = 0; i < Math.max(sel.length, 1); i++) want.push(parentOf(i));
    const cur = current();
    const lastId = sel[sel.length - 1], last = lastId && store.node(lastId);
    if (last && (hasKids(last) || openEmpty === lastId)) want.push(lastId);   // the preview column (or an empty one → opened)
    const seen = new Set(), pids = [];
    for (const pid of want) { if (!pid || seen.has(pid)) break; seen.add(pid); pids.push(pid); }   // a loop (mirrors): never show a node twice
    // Kept columns (right of the selected line's preview) show only while they fit; the path is remembered, so more
    // room (Details off, a wider window) brings them back. Columns may narrow to COL_MIN to fit.
    const room = Math.max(1, Math.floor((colsEl.clientWidth + 1) / (COL_MIN + 1)));
    if (pids.length > room) pids.length = Math.max(room, Math.min(pids.length, ac + 2));
    const els = pids.map((pid, i) => columnEl(i, pid));
    if (colsEl.children.length !== els.length || els.some((e, k) => colsEl.children[k] !== e)) {
      const inp = editing && document.activeElement === editing.input ? editing.input : null, at = inp && [inp.selectionStart, inp.selectionEnd];
      colsEl.replaceChildren(...els);
      if (inp && inp.isConnected) { inp.focus({ preventScroll: true }); inp.setSelectionRange(at[0], at[1]); }   // taking it out for a moment lost the focus, which would end the edit
    }
    if (colCache.size > 60) for (const [pid, c] of colCache) if (!els.includes(c.el)) colCache.delete(pid);
    sizeCols();
    mark();
    restoreEditor();
    drawCrumbs();
    drawDetail();
    drawStatus();
    if (cur && hasKids(cur)) {                                       // what → would open next is usually already there; warm the line below too
      const entry = store.peek(parentOf(ac)), kids = visible(entry), k = kids.findIndex((x) => x.id === cur.id);
      for (const n of [kids[k + 1], kids[k - 1]]) if (n && hasKids(n)) store.prefetch(n.id);
    }
    save();
  }

  function current() {
    if (isTree()) return osel ? store.node(osel) || null : null;
    const entry = store.peek(parentOf(ac));
    return entry ? entry.children.find((c) => c.id === sel[ac]) : null;
  }

  function mark() {
    for (const r of colsEl.querySelectorAll(".olrow.sel")) { r.classList.remove("sel", "act"); r.setAttribute("aria-selected", "false"); }
    [...colsEl.querySelectorAll(".olist")].forEach((list, i) => {
      const r = sel[i] ? list.querySelector(`.olrow[data-id="${CSS.escape(sel[i])}"]`) : null;
      list.classList.toggle("active", i === ac);
      if (!r) { list.removeAttribute("aria-activedescendant"); return; }
      r.classList.add("sel"); if (i === ac) r.classList.add("act");
      r.setAttribute("aria-selected", "true");
      list.setAttribute("aria-activedescendant", r.id);
      const lr = list.getBoundingClientRect(), rr = r.getBoundingClientRect();
      if (rr.top < lr.top || rr.bottom > lr.bottom) r.scrollIntoView({ block: "nearest" });
    });
    const active = colsEl.querySelectorAll(".olcol")[ac];
    if (active && revealLeft) { colsEl.scrollLeft = 0; }
    const reveal = revealLeft; revealLeft = false;
    if (active) {
      const want = reveal ? active : colsEl.querySelectorAll(".olcol")[Math.min(ac + 1, colsEl.children.length - 1)] || active;
      const cr = colsEl.getBoundingClientRect(), wr = want.getBoundingClientRect(), ar = active.getBoundingClientRect();
      if (wr.right > cr.right) colsEl.scrollLeft += wr.right - cr.right + 8;
      if (ar.left < cr.left) colsEl.scrollLeft -= cr.left - ar.left + 8;
      const list = active.querySelector(".olist");
      if (list && !pop && panel.contains(document.activeElement) && document.activeElement !== list && !document.activeElement.matches("input, select, textarea, button, a")) list.focus({ preventScroll: true });
    }
  }

  /* Breadcrumbs: one line, on their own row. Each crumb is capped in width (full name on hover); when the trail still
     doesn't fit, crumbs after the document fold into a "…" menu, oldest first, until it does. The document and the
     selected line always stay. */
  let crumbTrail = [], crumbMenu = null;
  function drawCrumbs() {
    const docEntry = store.peek(doc), rootEntry = store.peek(root);
    const nm = (e, id) => nameOf(id);
    const trail = [{ id: doc, name: nm(docEntry, doc) }];
    docBtn.textContent = trail[0].name; docBtn.title = "Document: " + trail[0].name + ". Choose another (Shift+D)";
    if (root !== doc) {
      const path = rootEntry ? rootEntry.path : [];
      const at = doc === TOP ? -1 : path.findIndex((p) => p.id === doc);
      for (const p of path.slice(at + 1)) trail.push({ id: p.id, name: nameOf(p.id, p.name) });
      trail.push({ id: root, name: nm(rootEntry, root) });
    }
    const focusEnd = trail.length;                                // then the path to the selected line, one crumb per level
    const path = isTree() ? oPath() : sel.slice(0, ac + 1);
    path.forEach((id, i) => trail.push({ id, name: shortName(id), col: i }));
    trail.forEach((t, k) => {
      if (k === trail.length - 1) return;
      if (t.col != null) { t.tip = "Go back to " + t.name; t.go = () => { if (isTree()) { osel = t.id; draw(); } else { ac = t.col; sel.length = t.col + 1; draw(); } }; }
      else if (k === focusEnd - 1) { t.tip = "Back to the first level: " + t.name; t.go = () => { if (isTree()) { osel = path[0] || osel; draw(); } else { ac = 0; sel.length = Math.min(sel.length, 1); draw(); } }; }
      else { t.tip = "Zoom out to " + t.name; t.go = () => zoomOut(t.id); }
    });
    crumbTrail = look2 && root === doc ? trail.slice(1) : trail;      // the new look: the document's own button beside it says its name already
    fitCrumbs();
  }
  function crumbEl(t, last) {
    if (last) { const b = document.createElement("strong"); b.className = "olcur"; b.textContent = t.name; b.title = t.name; b.setAttribute("aria-current", "location"); return b; }
    const b = document.createElement("button"); b.type = "button"; b.className = "olcrumb";
    b.textContent = t.name; b.title = t.tip; b.onclick = t.go;
    return b;
  }
  const sep = () => { const s = document.createElement("span"); s.className = "olsep"; s.setAttribute("aria-hidden", "true"); s.textContent = "›"; return s; };
  function renderCrumbs(fold) {                                   // fold: how many crumbs after the document go into "…"
    closeCrumbMenu();
    const t = crumbTrail; if (!t.length) { crumbsEl.replaceChildren(); return; }
    const out = [crumbEl(t[0], t.length === 1)];
    if (fold > 0) {
      const hidden = t.slice(1, 1 + fold);
      const more = document.createElement("button"); more.type = "button"; more.className = "olcrumb olmore"; more.textContent = "…";
      more.title = "Show " + hidden.length + " more: " + hidden.map((h) => h.name).join(" › ");
      more.setAttribute("aria-label", "Show " + hidden.length + " hidden levels"); more.setAttribute("aria-haspopup", "menu"); more.setAttribute("aria-expanded", "false");
      more.onclick = (e) => { e.stopPropagation(); crumbMenu ? closeCrumbMenu() : openCrumbMenu(more, hidden); };
      out.push(sep(), more);
    }
    for (let k = 1 + fold; k < t.length; k++) out.push(sep(), crumbEl(t[k], k === t.length - 1));
    crumbsEl.replaceChildren(...out);
  }
  function fitCrumbs() {
    const n = crumbTrail.length;
    renderCrumbs(0);
    // fold more until it fits; at most everything between the document and the selected line
    // the selected line counts as not fitting while it is squeezed below its own cap: older crumbs fold first
    const tight = () => {
      if (crumbsEl.scrollWidth > crumbsEl.clientWidth + 1) return true;
      const cur = crumbsEl.querySelector(".olcur");
      return !!cur && cur.clientWidth + 1 < Math.min(cur.scrollWidth, parseFloat(getComputedStyle(cur).maxWidth) || Infinity);
    };
    for (let fold = 1; fold <= n - 2 && tight(); fold++) renderCrumbs(fold);
  }
  function openCrumbMenu(anchor, items) {
    const m = document.createElement("div"); m.className = "olcmenu"; m.setAttribute("role", "menu");
    items.forEach((t, k) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
      b.style.paddingLeft = 10 + Math.min(k, 8) * 12 + "px";
      b.textContent = t.name; b.title = t.tip;
      b.onclick = () => { closeCrumbMenu(); t.go(); };
      m.append(b);
    });
    crumbRow.append(m);
    const ar = anchor.getBoundingClientRect(), rr = crumbRow.getBoundingClientRect();
    m.style.left = Math.max(0, ar.left - rr.left) + "px";
    anchor.setAttribute("aria-expanded", "true");
    crumbMenu = { m, anchor };
    m.querySelector("button").focus();
  }
  function closeCrumbMenu() {
    if (!crumbMenu) return;
    crumbMenu.anchor.setAttribute("aria-expanded", "false");
    crumbMenu.m.remove(); crumbMenu = null;
  }
  const crumbRow = crumbsEl.parentElement;
  document.addEventListener("click", (e) => { if (crumbMenu && !crumbMenu.m.contains(e.target)) closeCrumbMenu(); });
  crumbRow.addEventListener("keydown", (e) => {
    if (!crumbMenu) return;
    const items = [...crumbMenu.m.querySelectorAll("button")], i = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); const a = crumbMenu.anchor; closeCrumbMenu(); a.focus(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
  }, true);
  let fitTimer = null;
  try { new ResizeObserver(() => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { if (!panel.hidden && crumbTrail.length) fitCrumbs(); }, 60); }).observe(crumbRow); } catch (e) { /* older browser: fits on the next move */ }

  /* Details pane: a "Details" header, the line's name with its type, a status row, then labelled sections: Note
     (shown with the Markdown add-on's renderer when it is on, otherwise as text with clickable links; Shift+Enter or
     Edit changes it), Table (when the line belongs to one), and the actions. */
  const TYPE_NAMES = { bullets: "Bullet", todo: "Task", numbered: "Numbered", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", "quote-block": "Quote", "code-block": "Code", table: "Table", board: "Board", p: "Paragraph" };
  let noteEditing = null;              // { id, ta, timer }
  function typeOf(c) {
    if (c.label && !render.plain(c.name).trim()) return c.label === "Header" ? "Table header" : "Table row";
    if (c.cellLabel) return "Table cell";
    if (ol.types.isList(c.name)) return "Checklist";
    return TYPE_NAMES[c.layoutMode] || "Bullet";
  }
  function when(sec) {
    if (!sec || (sec < 1e11 ? sec : sec / 1000) < 946684800) return "";   // missing or before 2000: not a real date
    const d = new Date(sec > 1e11 ? sec : sec * 1000), now = new Date();
    const date = d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
    const sameDay = d.toDateString() === now.toDateString();
    return sameDay ? "today, " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : date;
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function section(title, extra) {
    const sec = el("section", "olsec"), h = el("div", "olsech");
    h.append(el("span", null, title));
    if (extra) h.append(extra);
    sec.append(h);
    return sec;
  }
  // A note as text: Markdown (through the Markdown add-on, when it is on) or plain text with clickable web links.
  // A note as WorkFlowy formats it (bold, colors, links …); with the Markdown add-on on, its Markdown too.
  function noteView(raw) {
    const box = el("div", "olnotebody");
    const safe = edit.maskRaw(raw || "");                  // encrypted text shows as 🔒
    if (window.wbMd && window.wbMd.settings && window.wbMd.settings.enabled) { render.noteMd(namemd.toMd(safe, { note: true }), box); return box; }
    box.append(render.name(safe, { links: true }));
    return box;
  }
  // A mirrored line: where the original and every mirror are (board 1.6.5's GET /mirrors). A click opens that place's
  // parent as the document with the line selected; Shift+click opens it in WorkFlowy.
  function mirrorSection(c) {
    if (!c || !(c.mirrorOf || c.mirrors) || typeof window.api !== "function") return null;
    const sec = section(c.mirrorOf ? "Where it is · a mirror" : `Where it is · mirrored in ${c.mirrors} other place${c.mirrors === 1 ? "" : "s"}`);
    const list = el("div", "olmirs"); list.append(el("p", "olmsg", "Looking it up…")); sec.append(list);
    window.api("/mirrors?id=" + encodeURIComponent(store.realId(c.id))).then((r) => {
      const ps = ((r && r.places) || []).slice().sort((a, b) => (b.role === "original") - (a.role === "original"));
      list.replaceChildren();
      if (ps.length < 2) { list.append(el("p", "olmsg", "The server's copy doesn't show the other places yet. Try again in a minute.")); return; }
      for (const p of ps) {
        const row = el("button", "olmir" + (p.self ? " self" : "")); row.type = "button";
        const path = (p.path || []).map((x) => render.plain(x));
        const where = el("span", "olmirw", path.length ? path[path.length - 1] : p.parent_id ? "A new place (shows after the next refresh)" : "Top level");
        row.append(el("span", "olmirr", (p.role === "original" ? "Original" : "Mirror") + (p.self ? " · this line" : "")), where, el("span", "olmirp", path.slice(0, -1).join(" › ")));
        row.title = p.self ? "This line" : "Open it here (Shift+click: open in WorkFlowy)";
        row.disabled = !!p.self;
        row.onclick = async (e) => {
          if (e.shiftKey && !standalone()) { window.open(render.link(p.id), "_blank", "noopener"); return; }
          if (!p.parent_id || /^\d{4}-\d{2}-\d{2}$/.test(p.parent_id)) { showMsg("That day isn't in the outline copy yet. Try again in a minute."); return; }
          await choose(p.parent_id); await goTo(p.id);
        };
        list.append(row);
      }
    }).catch((e) => { if (list.isConnected) list.replaceChildren(el("p", "olmsg", "Couldn't look it up: " + e.message)); });
    return sec;
  }
  function drawDetail() {
    panel.classList.toggle("nodetail", !showDetails);
    if (!showDetails) return;
    const c = current();
    if (noteEditing && c && noteEditing.id === c.id && noteEditing.ta.isConnected) return;   // don't redraw under the note editor
    detailEl.replaceChildren();
    const head = el("div", "oldh", "Details");
    detailEl.append(head);
    if (!c) { detailEl.append(el("p", "olmsg", "Select a line to see its details.")); return; }

    // name and type
    const nameBox = el("div", "oldname");
    const chip = el(canMenu(c) ? "button" : "span", "olchip", typeOf(c) + (canMenu(c) ? " ▾" : ""));
    if (canMenu(c)) { chip.type = "button"; chip.title = canType(c) ? "Change the type (Alt+Shift+T)" : "Open, pin or delete the table (Alt+Shift+T)"; chip.onclick = () => typeMenu(chip); }
    const h = el("h3", "lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : ""));
    if (c.label && !render.plain(c.name).trim()) h.textContent = c.label; else h.append(render.line(c));
    if (c.cellLabel) nameBox.append(el("div", "olcellof", c.cellLabel));
    { const k = render.clip(c); if (k) h.prepend(k, " "); }
    nameBox.append(h, chip);

    // status
    const bits = [];
    if (c.layoutMode === "todo") bits.push(c.completedAt ? "Done" : "To do"); else if (c.completedAt) bits.push("Completed");
    if (c.childCount) bits.push(c.childCount + (c.childCount === 1 ? " item" : " items") + " inside");
    if (when(c.modifiedAt)) bits.push("Last changed " + when(c.modifiedAt));
    const status = el("div", "olstatus");
    bits.forEach((b, k) => { if (k) status.append(el("span", "oldot", "·")); status.append(el("span", null, b)); });

    // note
    const locked = edit.locked(c.note);
    const editBtn = el("button", "olsecbtn", c.note ? "Edit" : "Add");
    editBtn.type = "button"; editBtn.title = (c.note ? "Edit" : "Add") + " the note (Shift+Enter)";
    editBtn.onclick = () => startNoteEdit();
    if (locked || (look2 && !c.note)) editBtn.hidden = true;           // the new look has one way to add a note, the box below
    const noteSec = section("Note", editBtn);
    if (c.note) noteSec.append(noteView(c.note));
    else { const add = el("button", "oladdnote", "+ Add a note"); add.type = "button"; add.onclick = () => startNoteEdit(); noteSec.append(add); }
    if (locked) noteSec.append(el("p", "olmsg", "This note has encrypted text; edit it in the board's item editor."));

    // actions
    const acts = el("div", "olacts");
    const a = el("a", null, "Open in WorkFlowy ↗"); a.href = render.link(c.id); a.target = "_blank"; a.rel = "noopener noreferrer";
    const copy = el("button", null, "Copy link"); copy.type = "button";
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(render.link(store.realId(c.id))); copy.textContent = "Copied ✓"; }
      catch (e) { copy.textContent = "Couldn't copy"; }
      setTimeout(() => { if (copy.isConnected) copy.textContent = "Copy link"; }, 1600);
    };
    if (!standalone()) acts.append(a, copy);                        // a standalone board has no WorkFlowy to open
    if (hasKids(c)) { const f = el("button", null, "Zoom in"); f.type = "button"; f.title = "Make this the first column (Shift+F)"; f.onclick = () => focusHere(); acts.append(f); }
    if (hasKids(c) && isTree() && mode !== "writer") {
      const ex = el("button", null, "Open whole branch"); ex.type = "button"; ex.title = "Open this line and every line inside it, at every depth (Shift+E)"; ex.onclick = () => expandAll(c.id);
      const co = el("button", null, "Close whole branch"); co.type = "button"; co.title = "Close this line and every line inside it (Shift+C)"; co.onclick = () => collapseAll(c.id);
      acts.append(ex, co);
    }

    detailEl.append(nameBox, status);
    const mir = mirrorSection(c); if (mir) detailEl.append(mir);
    detailEl.append(noteSec);
    const fil = filesSection(c); if (fil) detailEl.append(fil);
    const tableId = tableFor(c);
    if (tableId) drawGrid(tableId, c.id);
    const ver = versionsSection(c); if (ver) detailEl.append(ver);
    detailEl.append(acts);
  }

  // the files on the line, with a way to add one (the standalone app only: WorkFlowy's API can't)
  function filesSection(c) {
    const id = store.realId(c.id);
    if (!window.wbFiles || !id || String(id).startsWith("tmp-") || id === TOP_ID) return null;
    const btn = el("button", "olsecbtn", "Add"); btn.type = "button"; btn.title = "Attach a file to this line"; btn.onclick = () => window.wbFiles.pick(id);
    const sec = section("Files", btn), f = render.files(c);
    if (f) sec.append(f);
    else { const add = el("button", "oladdnote", "+ Attach a file, or drop one on the line"); add.type = "button"; add.onclick = btn.onclick; sec.append(add); }
    return sec;
  }

  /* ---------- versions (the Details pane's Versions section) ----------
     "Track" marks the selected line: the board's server then saves a version of it, and of everything under it, every
     time it changed (checked every 15 minutes, including edits made in WorkFlowy itself). Versions are files next to
     the board (in workflowy_version.py's format); they are never written to WorkFlowy. Click a version to see what
     changed. */
  const verCache = new Map();                                       // id -> { at, data }
  const VER_SHOW = 8;
  function verWhen(iso) {
    const d = new Date(iso); if (isNaN(d)) return iso;
    const t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const diff = Math.round((day - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (diff === 0) return "Today " + t;
    if (diff === 1) return "Yesterday " + t;
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === day.getFullYear() ? undefined : "numeric" }) + " " + t;
  }
  function versionsSection(c) {
    const id = store.realId(c.id);
    if (!id || String(id).startsWith("tmp-") || id === TOP_ID || (c.label && !render.plain(c.name).trim())) return null;
    const btn = el("button", "olsecbtn", "Track"); btn.type = "button";
    const sec = section("Versions", btn), body = el("div", "olver");
    sec.append(body);
    const fill = (d) => {
      body.replaceChildren();
      btn.textContent = d.tracked ? "Tracking ✓" : "Track";
      btn.classList.toggle("on", d.tracked);
      btn.title = d.tracked ? "Stop saving versions of this line (the saved ones stay)" : "Save a version of this line, and everything under it, whenever it changes";
      btn.onclick = () => setTracked(id, !d.tracked, c);
      btn.hidden = false;
      if (d.exposed) {                                                // older versions from before a line was encrypted
        const p = el("p", "olvercov"), b = el("button", "olverlink", "Remove the old text…"); b.type = "button"; b.onclick = removeExposed;
        p.append("🔓 " + d.exposed + (d.exposed === 1 ? " older version still has" : " older versions still have") + " readable text that you encrypted later. ", b);
        body.append(p);
      }
      if (!d.tracked && d.coveredBy) {                                // inside a tracked branch: its versions, counting only changes here
        btn.hidden = true;
        const cov = el("p", "olvercov");
        cov.append("Included in the versions of “" + d.coveredBy.name.slice(0, 60) + "”. ");
        const show = el("button", "olverlink", "Show"); show.type = "button"; show.title = "Select “" + d.coveredBy.name.slice(0, 60) + "” to see all its versions";
        // the open document (or the line you zoomed into) can't be selected inside itself: list its versions in a box
        show.onclick = () => (d.coveredBy.id === root || d.coveredBy.id === doc ? openVersionList(d.coveredBy.id) : goTo(d.coveredBy.id));
        cov.append(show); body.append(cov);
        const all = d.versions, rows = [];
        all.forEach((v, k) => { const oldest = k === all.length - 1 || !all[k + 1].present; if (v.present && (v.changes > 0 || oldest)) rows.push(k); });
        const more = rows.length > VER_SHOW && !verCache.get(id).all;
        for (const k of more ? rows.slice(0, VER_SHOW) : rows) {
          const v = all[k], first = k === all.length - 1 || !all[k + 1].present;
          const r = el("button", "olverrow"); r.type = "button";
          r.append(el("span", "olvert", verWhen(v.at)));
          r.append(el("span", "olveri", first && !v.changes ? "first version with this line" : v.changes + (v.changes === 1 ? " change here" : " changes here")));
          r.title = "See what changed in this line's branch";
          r.onclick = () => openChanges(d.coveredBy.id, c, all, k, id);
          body.append(r);
        }
        if (more) { const m = el("button", "olvermore", "Show all " + rows.length); m.type = "button"; m.onclick = () => { verCache.get(id).all = true; fill(d); }; body.append(m); }
        if (!rows.length) body.append(el("p", "olmsg", "No version has this line yet; it will be in the next one."));
        else if (rows.length === 1 && !all[rows[0]].changes) body.append(el("p", "olmsg", "No changes here since then."));
        return;
      }
      if (d.tracked && d.check && d.check.error) body.append(el("p", "olmsg", "⚠ The last check couldn't save a version: " + d.check.error));
      if (!d.versions.length) {
        const why = "Not tracked. Track saves a copy of this line and everything under it whenever it changes (checked every " + (d.check && d.check.minutes || 15) + " minutes). Copies are files next to the board; nothing is written to WorkFlowy.";
        const p = el("p", "olmsg", d.tracked ? "Tracking: the first version is being saved." : look2 ? "Not tracked. Track keeps a copy each time this line changes." : why);
        if (look2 && !d.tracked) p.title = why;
        body.append(p);
        return;
      }
      const all = d.versions, more = all.length > VER_SHOW && !verCache.get(id).all;
      for (const [k, v] of (more ? all.slice(0, VER_SHOW) : all).entries()) {
        const r = el("button", "olverrow"); r.type = "button";
        r.append(el("span", "olvert", verWhen(v.at)));
        const info = [v.lines != null ? v.lines + (v.lines === 1 ? " line" : " lines") : null, v.changes == null ? (k === all.length - 1 ? "first version" : null) : v.changes + (v.changes === 1 ? " change" : " changes")].filter(Boolean).join(" · ");
        r.append(el("span", "olveri", info));
        r.title = "See what changed";
        r.onclick = () => openChanges(id, c, all, k);
        body.append(r);
      }
      if (more) { const m = el("button", "olvermore", "Show all " + all.length); m.type = "button"; m.onclick = () => { verCache.get(id).all = true; fill(d); }; body.append(m); }
      if (!d.tracked) body.append(el("p", "olmsg", "Not tracked any more; these versions are kept."));
    };
    const cached = verCache.get(id);
    if (cached && Date.now() - cached.at < 30000) fill(cached.data);
    else {
      body.append(el("p", "olmsg", "Loading…"));
      api("/docview/versions?id=" + encodeURIComponent(id)).then((d) => { verCache.set(id, { at: Date.now(), data: d, all: cached && cached.all }); if (sec.isConnected) fill(d); },
        (e) => { if (sec.isConnected) body.replaceChildren(el("p", "olmsg", "Versions aren't available: " + e.message)); });
    }
    return sec;
  }
  // Text encrypted after a version was saved: count it everywhere, ask, then replace it in the version files.
  async function removeExposed() {
    const send = async (b) => {
      const res = await fetch("/docview/versions/scrub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "failed (" + res.status + ")");
      return d;
    };
    const many = (n, w) => n + " " + w + (n === 1 ? "" : "s");
    try {
      const n = await send({ count: true });
      if (n.versions) {
        if (!await confirmDelete("Remove the old readable text from " + many(n.versions, "saved version") + "?",
          "This covers every tracked line, not only this one: " + many(n.lines, "line") + " you encrypted later. Their earlier text in those versions is replaced with a lock and can't be brought back. WorkFlowy isn't changed.", { yes: "Remove" })) return;
        const r = await send({ confirm: true });
        showMsg(r.failed ? "Removed from " + many(r.versions, "version") + ", but " + many(r.failed, "file") + " couldn't be written." : "Old readable text removed from " + many(r.versions, "version") + ".");
      } else showMsg("There's no old readable text left in the saved versions.");
      verCache.clear(); drawDetail();
    } catch (e) { showMsg("Couldn't remove the old text: " + e.message); }
  }
  async function setTracked(id, on, c) {
    try {
      const res = await fetch("/docview/versions/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, on, name: render.plain(c.name) }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "failed (" + res.status + ")");
      verCache.delete(id); drawDetail();
      showMsg(on ? "Tracking versions of “" + nameOf(c.id).slice(0, 40) + "”." + (d.saved ? " First version saved." : "") : "Stopped tracking “" + nameOf(c.id).slice(0, 40) + "”. Its versions are kept.");
    } catch (e) { showMsg("Couldn't change tracking: " + e.message); }
  }
  // What changed: a list over the panel, comparing a version with the one before it, or with now.
  let verDlg = null;
  const LAYOUT_NAMES = { bullets: "bullet", todo: "to-do", h1: "heading 1", h2: "heading 2", h3: "heading 3", "quote-block": "quote", "code-block": "code", table: "table", p: "paragraph" };
  function changeText(x) {
    const mask = (t) => (typeof maskTokens === "function" ? maskTokens(String(t || "")) : String(t || ""));   // encrypted text shows as 🔒
    const q = (t) => "“" + (mask(t) || "(no text)").slice(0, 80) + "”";
    const inside = x.inside ? " (and " + x.inside + " line" + (x.inside === 1 ? "" : "s") + " inside)" : "";
    switch (x.kind) {
      case "renamed": return ["Changed", q(x.from) + " → " + q(x.to)];
      case "note": return ["Note", "the note of " + q(x.name) + " changed"];
      case "completed": return ["Done", q(x.name) + " was completed"];
      case "uncompleted": return ["Not done", q(x.name) + " was marked not done"];
      case "type": return ["Type", q(x.name) + ": " + (LAYOUT_NAMES[x.from] || x.from) + " → " + (LAYOUT_NAMES[x.to] || x.to)];
      case "moved": return ["Moved", q(x.name) + " from " + q(x.fromParent || "the top") + " to " + q(x.toParent || "the top")];
      case "reordered": return ["Reordered", q(x.name) + " moved within " + q(x.parent || "the top")];
      case "added": return ["Added", q(x.name) + (x.parent ? " under " + q(x.parent) : "") + inside];
      case "deleted": return ["Deleted", q(x.name) + (x.parent ? " from " + q(x.parent) : "") + inside];
      default: return [x.kind, q(x.name)];
    }
  }
  function openChanges(id, c, all, k, within) {
    if (!verDlg) {
      verDlg = el("div", "olvdlg"); verDlg.setAttribute("role", "dialog"); verDlg.setAttribute("aria-modal", "true");
      verDlg.innerHTML = '<div class="olvbox"><div class="olvhead"><h3></h3><button type="button" class="olvclose" aria-label="Close">✕</button></div><div class="olvsw" role="group"><button type="button" data-w="prev">Since the version before</button><button type="button" data-w="now">From then to now</button></div><p class="olvsub"></p><div class="olvlist"></div></div>';
      panel.append(verDlg);
      verDlg.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); closeChanges(); } }, true);
      verDlg.addEventListener("click", (e) => { if (e.target === verDlg || e.target.closest(".olvclose")) closeChanges(); });
    }
    verDlg.querySelector(".olvsw").hidden = false;
    verDlg.hidden = false;
    if (k < 0) return;
    const v = all[k], before = all[k + 1];
    let which = before ? "prev" : "now";
    verDlg.querySelector("h3").textContent = "Changes in “" + nameOf(c.id).slice(0, 60) + "”";
    const sw = verDlg.querySelector(".olvsw"), sub = verDlg.querySelector(".olvsub"), list = verDlg.querySelector(".olvlist");
    const show = async () => {
      for (const b of sw.querySelectorAll("button")) { b.setAttribute("aria-pressed", String(b.dataset.w === which)); b.disabled = b.dataset.w === "prev" && !before; }
      sub.textContent = which === "prev" ? "From " + verWhen(before.at) + " to " + verWhen(v.at) : "From " + verWhen(v.at) + " to now";
      list.replaceChildren(el("p", "olmsg", "Comparing…"));
      const a = which === "prev" ? before.file : v.file, b = which === "prev" ? v.file : "now";
      try {
        const d = await api("/docview/versions/diff?id=" + encodeURIComponent(id) + "&a=" + encodeURIComponent(a) + "&b=" + encodeURIComponent(b) + (within ? "&in=" + encodeURIComponent(within) : ""));
        list.replaceChildren();
        if (!d.changes.length) { list.append(el("p", "olmsg", (which === "now" ? "Nothing changed since this version" : "No changes") + (within ? " in this line's branch." : "."))); return; }
        for (const x of d.changes) {
          const [tag, text] = changeText(x);
          const r = el(x.kind === "deleted" ? "div" : "button", "olvrow k-" + x.kind);
          if (x.kind !== "deleted") { r.type = "button"; r.title = "Go to this line"; r.onclick = () => { closeChanges(); goTo(x.id); }; }
          r.append(el("span", "olvtag", tag), el("span", "olvtext", text));
          list.append(r);
        }
        list.append(el("p", "olmsg", d.changes.length + (d.changes.length === 1 ? " change" : " changes") + (which === "now" ? " (now = the board's copy of your outline; press ↻ for the very latest)" : "")));
      } catch (e) { list.replaceChildren(el("p", "olmsg", "Couldn't compare: " + e.message)); }
    };
    sw.onclick = (e) => { const b = e.target.closest("button[data-w]"); if (b && !b.disabled) { which = b.dataset.w; show(); } };
    verDlg.hidden = false;
    show();
    verDlg.querySelector(".olvclose").focus();
  }
  // All the versions of a tracked line, in the same box (for the document you have open, which can't be selected).
  async function openVersionList(id) {
    openChanges(id, { id }, [], -1);                                  // builds the box
    const list = verDlg.querySelector(".olvlist"), sub = verDlg.querySelector(".olvsub");
    verDlg.querySelector("h3").textContent = "Versions of “" + nameOf(id).slice(0, 60) + "”";
    verDlg.querySelector(".olvsw").hidden = true;
    sub.textContent = "Newest first. Click one to see what changed.";
    list.replaceChildren(el("p", "olmsg", "Loading…"));
    try {
      const d = await api("/docview/versions?id=" + encodeURIComponent(id));
      list.replaceChildren();
      d.versions.forEach((v, k) => {
        const r = el("button", "olverrow"); r.type = "button";
        r.append(el("span", "olvert", verWhen(v.at)), el("span", "olveri", [v.lines != null ? v.lines + " lines" : null, v.changes == null ? "first version" : v.changes + (v.changes === 1 ? " change" : " changes")].filter(Boolean).join(" · ")));
        r.onclick = () => openChanges(id, { id }, d.versions, k);
        list.append(r);
      });
      if (!d.versions.length) list.append(el("p", "olmsg", "No versions yet."));
    } catch (e) { list.replaceChildren(el("p", "olmsg", "Couldn't load the versions: " + e.message)); }
  }
  function closeChanges() { if (verDlg) verDlg.hidden = true; focusList(); }
  // Go to a line anywhere in the document (from the list of changes).
  async function goTo(id) {
    let e; try { e = await store.load(id); } catch (x) { showMsg("That line isn't in your outline any more."); return; }
    const ids = e.path.map((p) => p.id);
    if (doc !== TOP_ID && !ids.includes(doc) && id !== doc) { showMsg("That line is outside this document now."); return; }
    if (root !== id && !ids.includes(root) && root !== TOP_ID) root = doc;
    if (isTree()) {
      osel = id;
      const from = root === TOP_ID ? 0 : ids.indexOf(root) + 1;
      for (const x of ids.slice(from)) expanded.add(x);
      saveExp();
      if (mode === "writer" && W()) W().reveal();
      draw(); focusList();
    } else {
      const from = root === TOP_ID ? 0 : ids.indexOf(root) + 1;
      sel = [...ids.slice(from), id]; ac = sel.length - 1; draw(); focusList();
    }
  }

  /* The editor popup: Shift+Enter (or Edit / + Add a note in Details, or clicking a note in Writer) opens the selected
     line's name and note in a box over Document view. The note is edited in CodeMirror (Markdown styled as you type,
     lists that continue, undo, find with Ctrl+F) with a preview beside it; the name is the line above. It saves as you
     pause and when you close it (Esc, Shift+Enter or Done), with the same change check as editing in place. CodeMirror
     is loaded from the server the first time (GET /docview/cm, vendor/codemirror.js); if it can't load, a plain text
     box is used instead. */
  let pop = null;                      // { id, root, box, mode, nameEd, noteEd, nameMd0, prev, timer, name: {base, baseUsed}, note: {base, baseUsed} }
  let cmLoad = null;
  const CM_BUILD = "cm6.34-4";
  function loadCM() {
    if (window.wbCM) return Promise.resolve(window.wbCM);
    if (!cmLoad) cmLoad = new Promise((ok, no) => {
      const s = document.createElement("script"), any = document.querySelector("script[nonce]");
      if (any && any.nonce) s.nonce = any.nonce;                        // the page only runs scripts that carry its nonce
      s.src = "/docview/cm?v=" + CM_BUILD;                             // a new build gets a new address, so no stale copy
      s.onload = () => (window.wbCM ? ok(window.wbCM) : no(new Error("not loaded")));
      s.onerror = () => { cmLoad = null; no(new Error("Couldn't load the editor")); };
      document.head.appendChild(s);
    });
    return cmLoad;
  }
  /* Moving and resizing the popup: drag its top bar to move it, drag an edge or the corner to resize it. Where it was is
     remembered in this browser (ol.popbox, as a share of Document view's size so it fits other windows); double-click
     the top bar to put it back in the middle. */
  const POP_MIN = { w: 420, h: 280 };
  function popPlace(box, g) {
    const W = panel.clientWidth, H = panel.clientHeight;
    const w = Math.min(Math.max(g.w, POP_MIN.w), W - 16), h = Math.min(Math.max(g.h, POP_MIN.h), H - 16);
    const x = Math.min(Math.max(g.x, 8), W - w - 8), y = Math.min(Math.max(g.y, 8), H - h - 8);   // kept inside Document view
    Object.assign(box.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    return { x, y, w, h };
  }
  function popDefault() {
    const W = panel.clientWidth, H = panel.clientHeight, w = Math.min(1200, W - 32), h = Math.min(760, H - 56);
    return { x: (W - w) / 2, y: 28, w, h };
  }
  function popGeometry() {
    const s = lsGet("popbox", null), W = panel.clientWidth, H = panel.clientHeight;
    if (!s || !(s.w > 0)) return popDefault();
    return { x: s.x * W, y: s.y * H, w: s.w * W, h: s.h * H };
  }
  function popRemember(g) { const W = panel.clientWidth || 1, H = panel.clientHeight || 1; lsSet("popbox", { x: g.x / W, y: g.y / H, w: g.w / W, h: g.h / H }); }
  function popDrag(box, handle, kind) {
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || (kind === "move" && e.target.closest("input, button, textarea"))) return;
      e.preventDefault();
      const r0 = { x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight }, sx = e.clientX, sy = e.clientY;
      let g = r0;
      handle.setPointerCapture(e.pointerId);
      box.classList.add("olpopmoving");
      const move = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (kind === "move") g = { ...r0, x: r0.x + dx, y: r0.y + dy };
        else {
          g = { ...r0 };
          if (kind.includes("e")) g.w = r0.w + dx;
          if (kind.includes("s")) g.h = r0.h + dy;
          if (kind.includes("w")) { g.w = Math.max(POP_MIN.w, r0.w - dx); g.x = r0.x + r0.w - g.w; }
        }
        g = popPlace(box, g);
      };
      const up = () => {
        handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up);
        box.classList.remove("olpopmoving");
        popRemember(g);
        if (pop) pop.edView().requestMeasure();
      };
      handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up);
    });
  }
  window.addEventListener("resize", () => { if (pop) popPlace(pop.box, popGeometry()); });
  // the name as it would be saved now: what WorkFlowy has until the Name editor changes it
  function popNameRaw(p) {
    const md = p.nameEd.get();
    if (md === p.nameMd0) { const n = store.node(p.id); return n ? n.name || "" : ""; }
    const t = edit.todo(md);
    return namemd.fromMd(t ? t.text : md);
  }
  function popPreview() {
    if (!pop || pop.prev.closest(".olpopnoprev")) return;            // the preview is off
    const p = pop;
    p.prevName.replaceChildren(render.name(popNameRaw(p)));
    const box = p.prevNote;
    box.replaceChildren();
    if (!p.noNote) {
      const text = p.noteEd.get();
      if (text.trim()) render.noteMd(text, box);
      else box.append(el("p", "olmsg", "No note yet."));
    }
    if (p.lines) {
      const kids = el("div", "olpopprevkids");
      p.lines.preview(kids);
      box.append(kids);
    }
  }
  function popSave(last) {                                          // last: closing, so don't wait for the change check (the save itself checks too)
    const p = pop; if (!p || !p.ready || (p.checking && !last)) return;   // not ready: the editors are still loading and hold nothing
    const n = store.node(p.id); if (!n) return;
    // the name: saved only when the Name editor changed it; its Markdown becomes WorkFlowy's own formatting
    const md = p.nameEd.get();
    if (md !== p.nameMd0) {
      const t = edit.mark(md, p.nameMd0), body = t ? t.text : md, next = namemd.fromMd(body);
      if (next !== (n.name || "")) { const base = p.name.baseUsed ? undefined : p.name.base; p.name.baseUsed = true; p.name.sent = next; store.rename(p.id, next, { quiet: true, base }); wrote = true; }
      if (t) {
        if ((n.layoutMode || "bullets") !== t.layout) { store.setLayout(p.id, t.layout, { quiet: true }); wrote = true; }
        if (t.done && !n.completedAt) { store.setDone(p.id, true); wrote = true; }
        p.nameEd.set(body);                                             // the brackets became a tick box
      }
      p.nameMd0 = body;
    }
    if (!p.noNote) {
      // the note: saved only when changed; its Markdown marks become WorkFlowy's own formatting (as in the name)
      const text = p.noteEd.get();
      if (text !== p.noteMd0) {
        const next = text.trim() ? namemd.fromMd(text, { note: true }) : "";
        if (next !== (n.note || "")) { const base = p.note.baseUsed ? undefined : p.note.base; p.note.baseUsed = true; p.note.sent = next; store.setNote(p.id, next, { quiet: true, base }); wrote = true; }
        p.noteMd0 = text;
      }
    }
  }
  // A save of the popup's own name or note failed: what it holds counts as typed again, so the next pause or closing sends it,
  // checked against the last text that did get saved.
  function popUnsaved(lost) {
    const p = pop, id = store.realId(p.id), n = store.node(p.id);
    for (const x of lost) {
      if (x.id !== id || (x.field === "note" && p.noNote)) continue;
      const f = p[x.field], was = f.base || "";
      f.baseUsed = false; f.sent = null;
      if (n) n[x.field] = was;
      if (x.field === "name") p.nameMd0 = nameLine(was); else p.noteMd0 = namemd.toMd(was, { note: true });
    }
  }
  // What the editors hold before you type (a one-line editor joins lines): only a difference from this is an edit.
  const nameLine = (raw) => namemd.toMd(raw).replace(/[ \t]*[\r\n]+[ \t]*/g, " ");   // the Name box has one line
  function popStart(p) { p.nameMd0 = p.nameEd.get(); if (!p.noNote) p.noteMd0 = p.noteEd.get(); }
  const popLater = () => { if (!pop) return; clearTimeout(pop.timer); pop.timer = setTimeout(() => { popSave(); if (pop && pop.lines) pop.lines.save(); }, 800); };
  async function closePopAsk(refocus = true) {
    const p = pop; if (!p) return;
    await closePop(refocus);
  }
  async function closePop(refocus = true) {
    const p = pop; if (!p) return;
    clearTimeout(p.timer); clearTimeout(p.prevTimer);
    popSave(true);
    p.closing = true;                                                  // a save that fails from here on can't be sent again by the popup
    if (p.lines) await p.lines.save();
    if (pop !== p) return;
    pop = null;
    for (const e of [p.nameEd, p.noteEd, p.lines]) { try { if (e) e.destroy(); } catch (err) { /* already gone */ } }
    p.root.remove();
    store.touch([store.parentOf(p.id), p.id]);
    draw();
    if (refocus && !panel.hidden) focusList();
  }
  async function openPopOn(id, inGrid) {
    const p = pop; if (!p) return;
    await closePop(false);
    // The document itself is not a row in the columns: going there would snap the selection to the first child.
    if (id !== doc && id !== root) await goTo(id);
    else { try { await store.load(id); } catch (e) { showMsg("That line isn't in your outline any more."); return; } }
    await startNotePopup(id, inGrid);
  }
  function startNoteEdit() { return prefs.notePopup === false ? startNoteInline() : startNotePopup(); }   // Settings > Document view
  const NOED = { get: () => "", set() {}, focus() {}, destroy() {} };
  async function popNode(id) {
    if (!id) return current();
    let n = store.node(id);
    if (n && n.name != null) return n;
    try {
      const e = await store.load(id);
      n = store.node(id);
      if (n && n.name != null) return n;
      return { id: e.id, name: e.name || "", note: e.note || "", layoutMode: e.layoutMode || "bullets", completedAt: e.completedAt || null, childCount: e.truncated || (e.children || []).length, label: e.label };
    } catch (x) { showMsg("That line isn't in your outline any more."); return null; }
  }
  async function startNotePopup(wantId, inGrid) {                    // inGrid: a new table, so start in its first cell
    if (pop) return;
    if (editing) finish();
    if (noteEditing) finishNote();
    let c = await popNode(wantId), rowId = null; if (!c) return;
    // a table's row has no text of its own: open its table, with the row marked and its first cell ready to type in
    if (c.label && !render.plain(c.name).trim()) {
      let e = null; try { e = await store.load(c.id); } catch (x) { /* below: its name only */ }
      const t = e && e.tableRow && await popNode(e.tableRow.tableId);
      if (t) { rowId = c.id; c = t; }
    }
    if (pop) return;                                                   // opened twice while it was being read
    if (edit.locked(c.name) || edit.locked(c.note)) { showMsg("This line has encrypted text; edit it in the board's item editor."); return; }
    const noNote = !!(c.label && !render.plain(c.name).trim());          // a table row whose table can't be read: its name only
    const root = el("div", "olpop"), box = el("div", "olpopbox"); root.append(box);
    const bar = el("div", "olpopbar");
    const body = el("div", "olpopbody"), edHost = el("div", "olpoped"), prev = el("div", "olpopprev");
    const nameHost = el("div", "olpopedname"), noteHost = el("div", "olpopednote"), linesHost = el("div", "olpopedlines");
    // a small heading over each part, like the Children one; clicking it puts the cursor there
    const secHead = (text, m) => {
      const h = el("div", "olpopsec"); h.append(el("span", "olpopsect", text)); h.title = "Edit the " + text.toLowerCase();
      h.addEventListener("mousedown", (e) => { if (e.target.closest(".olfmt")) return; e.preventDefault(); focusPart(m); });
      return h;
    };
    const nameHead = secHead("Name", "name"), noteHead = secHead("Note", "note");
    root.dataset.id = c.id;
    const filesHost = window.wbFiles && !noNote ? window.wbFiles.panel(c.id, c.files) : "";      // the standalone app's files on this line
    edHost.append(nameHead, nameHost, noteHead, noteHost, filesHost, linesHost);
    const prevName = el("div", "olpopprevname"), prevNote = el("div", "olpopprevnote olnotebody"); prev.append(prevName, prevNote);
    const split = el("div", "olpopsplit"); split.setAttribute("role", "separator"); split.title = "Drag to share the space between the editor and the preview; double-click for half and half";
    body.append(edHost, split, prev);
    /* Where the preview goes: beside the editor (left and right), below it (top and bottom), or off. The divider between
       them shares the space; the editor's share stays the same in both layouts. All remembered in this browser. */
    const lay = el("span", "olpoplay"); lay.setAttribute("role", "group"); lay.setAttribute("aria-label", "Preview");
    let layout = "beside";
    const shareOf = () => { const r = Number(lsGet("popsplit", 0.5)); return r >= 0.15 && r <= 0.85 ? r : 0.5; };
    const track = (r) => `minmax(0, ${r}fr) 12px minmax(0, ${1 - r}fr)`;
    const setLayout = (v) => {
      layout = v;
      body.classList.toggle("olpopstack", v === "below");
      body.classList.toggle("olpopnoprev", v === "off");
      split.setAttribute("aria-orientation", v === "below" ? "horizontal" : "vertical");
      if (v === "off") { body.style.gridTemplateColumns = "minmax(0, 1fr)"; body.style.gridTemplateRows = "minmax(0, 1fr)"; }
      else if (v === "below") { body.style.gridTemplateColumns = "minmax(0, 1fr)"; body.style.gridTemplateRows = track(shareOf(v)); }
      else { body.style.gridTemplateRows = "minmax(0, 1fr)"; body.style.gridTemplateColumns = track(shareOf(v)); }
      for (const b of lay.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.v === v));
      if (v !== "off") popPreview();
      if (pop) pop.edView().requestMeasure();
    };
    split.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || layout === "off") return;
      e.preventDefault(); split.setPointerCapture(e.pointerId); split.classList.add("on");
      const rect = body.getBoundingClientRect(), down = layout === "below";
      let r = shareOf(layout);
      const move = (ev) => {
        const pos = down ? ev.clientY - rect.top : ev.clientX - rect.left, size = (down ? rect.height : rect.width) - 12;
        r = Math.min(0.85, Math.max(0.15, (pos - 6) / size));
        body.style[down ? "gridTemplateRows" : "gridTemplateColumns"] = track(r);
      };
      const up = () => {
        split.removeEventListener("pointermove", move); split.removeEventListener("pointerup", up); split.removeEventListener("pointercancel", up);
        split.classList.remove("on");
        lsSet("popsplit", Math.round(r * 1000) / 1000);
        if (pop) pop.edView().requestMeasure();
      };
      split.addEventListener("pointermove", move); split.addEventListener("pointerup", up); split.addEventListener("pointercancel", up);
    });
    split.addEventListener("dblclick", () => { lsSet("popsplit", 0.5); setLayout(layout); });
    for (const [v, label, tip] of [["beside", "◧", "Preview beside the editor (left and right)"], ["below", "⬒", "Preview below the editor (top and bottom)"], ["off", "▭", "No preview: the editor uses all the space"]]) {
      const b = el("button", null, label); b.type = "button"; b.dataset.v = v; b.title = tip;
      b.onclick = () => { lsSet("poplayout", v); setLayout(v); };
      lay.append(b);
    }
    bar.append(el("span", "olpopgripdots", "⠿"), el("span", null, "Edit line"), el("span", "olpopbarhint", "drag to move · double-click to center"), el("span", "olpoplaylbl", "Preview"), lay);
    setLayout(["beside", "below", "off"].includes(lsGet("poplayout", "beside")) ? lsGet("poplayout", "beside") : "beside");
    bar.title = "Drag to move; drag an edge or the bottom-right corner to resize; double-click to put it back in the middle";
    for (const k of ["e", "s", "w", "se", "sw"]) { const h = el("div", "olpoprs olpoprs-" + k); h.setAttribute("aria-hidden", "true"); box.append(h); popDrag(box, h, k); }
    popDrag(box, bar, "move");
    bar.addEventListener("dblclick", () => { try { localStorage.removeItem("ol.popbox"); } catch (e) { /* not remembered */ } popPlace(box, popDefault()); if (pop) pop.edView().requestMeasure(); });
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Edit the line, its note, and its children");
    /* Together: name, note and direct children in one box. The name is written as Markdown
       (**bold**, *italics*, ~~struck~~, `code`, [link](address)) and saved as WorkFlowy's own formatting. */
    const head = el("div", "olpophead");
    const isTable = c.layoutMode === "table", noLines = noNote || !ol.lines;
    if (noNote) noteHost.hidden = noteHead.hidden = true;
    if (noLines) linesHost.hidden = true;
    const crumb = el("div", "olpopcrumb");
    const parentId = store.parentOf(c.id);
    if (parentId && parentId !== TOP_ID) {
      const up = el("button", "olpopup", (() => { const n = store.node(parentId) || {}; return render.plain(n.name || "").trim() || n.label || "Parent"; })()); up.type = "button";
      up.title = "Open the parent line";
      up.onclick = () => openPopOn(parentId);
      crumb.append(up, el("span", "olpopcrumbsep", " › "), el("b", null, render.plain(c.name || "").trim() || "this line"));
    } else crumb.hidden = true;
    const modeHint = el("span", "olpopmodehint");
    /* The formatting bar: for the name or the note, whichever is being edited. Bold, italics, underline, strikethrough,
       code and links go in as Markdown marks (and <u>); colors as WorkFlowy's own tag. A color on words that already
       have one replaces it; None takes it off (the tag goes when no color is left). Ctrl+Shift+H puts the last color
       on again, as in WorkFlowy. */
    const fmtBar = el("span", "olfmt"); fmtBar.setAttribute("role", "toolbar"); fmtBar.setAttribute("aria-label", "Formatting");
    let lastEd = noNote ? "name" : "note";
    /* The formatting buttons sit next to the heading of the part you're typing in (Name, Note or Children), so they're
       where your eyes are and the top of the popup stays one bar. */
    const placeFmt = (m) => {
      const h = m === "name" ? nameHead : m === "note" ? noteHead : linesHost.querySelector(".ollnhead");
      if (h && fmtBar.parentNode !== h) { closePal(); h.append(fmtBar); }
    };
    nameHost.addEventListener("focusin", () => { lastEd = "name"; placeFmt("name"); });
    noteHost.addEventListener("focusin", () => { lastEd = "note"; placeFmt("note"); });
    linesHost.addEventListener("focusin", (e) => { lastEd = "lines"; if (!e.target.closest(".olfmt")) placeFmt("lines"); });
    const curEd = () => (lastEd === "lines" && p.lines && p.lines.input() ? { ta: p.lines.input() } : lastEd === "name" ? p.nameEd : p.noteEd);
    const edSel = (ed) => { if (ed.sel) return { ...ed.sel(), text: ed.get() }; const ta = ed.ta; return ta ? { from: ta.selectionStart, to: ta.selectionEnd, text: ta.value } : { from: 0, to: 0, text: "" }; };
    const edPut = (ed, from, to, ins, a, b) => {
      if (ed.replace) { ed.replace(from, to, ins, a, b); return; }
      const ta = ed.ta; if (!ta) return;
      ta.setRangeText(ins, from, to, "end"); ta.setSelectionRange(a == null ? from + ins.length : a, b == null ? (a == null ? from + ins.length : a) : b);
      ta.dispatchEvent(new Event("input")); ta.focus();
    };
    const COLORS = ["red", "orange", "yellow", "green", "teal", "sky", "blue", "purple", "pink", "gray"];
    const fmt = {
      wrap(open, close) {
        const ed = curEd(), { from, to, text } = edSel(ed);
        if (text.slice(from - open.length, from) === open && text.slice(to, to + close.length) === close) {   // already marked: unmark
          edPut(ed, from - open.length, to + close.length, text.slice(from, to), from - open.length, to - open.length); return;
        }
        const sel = text.slice(from, to);
        if (sel.length >= open.length + close.length && sel.startsWith(open) && sel.endsWith(close)) {
          const inner = sel.slice(open.length, sel.length - close.length); edPut(ed, from, to, inner, from, from + inner.length); return;
        }
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(sel), a = from + m[1].length, b = to - m[3].length, inner = text.slice(a, b);
        edPut(ed, a, b, open + inner + close, a + open.length, a + open.length + inner.length);
      },
      link() {
        const ed = curEd(), { from, to, text } = edSel(ed), words = text.slice(from, to).trim() || "link text", ins = "[" + words + "](https://)";
        const at = from + words.length + 3;
        if (from === to) edPut(ed, from, to, ins, from + 1, from + 1 + words.length);
        else edPut(ed, from, to, ins, at, at + 8);                         // the address is selected, ready to paste over
      },
      color(kind, color) {
        const ed = curEd(), { from, to, text } = edSel(ed);
        if (color) p.lastColor = { kind, color };
        const re = /<span class="colored((?: (?:c|bc)-[a-z]{2,12})+)">/g;
        let m, hit = null;
        while ((m = re.exec(text))) {
          const a = m.index, b = a + m[0].length, c = text.indexOf("</span>", b);
          if (c < 0) continue;
          if (from >= a && to <= c + 7 && (from >= b || to > b) && (to <= c || from < c)) { hit = { a, b, c, cls: m[1].trim().split(/\s+/) }; break; }
        }
        if (hit) {                                                       // words already colored: change that stretch
          const cls = hit.cls.filter((k) => !k.startsWith(kind + "-")); if (color) cls.push(kind + "-" + color);
          if (!cls.length) { const inner = text.slice(hit.b, hit.c); edPut(ed, hit.a, hit.c + 7, inner, hit.a, hit.a + inner.length); }
          else { const tag = '<span class="colored ' + cls.join(" ") + '">'; edPut(ed, hit.a, hit.b, tag, from - hit.b + hit.a + tag.length, to - hit.b + hit.a + tag.length); }
          return;
        }
        if (!color) return;
        let f = from, t = to;
        if (f === t) {                                                   // nothing selected: the whole line the cursor is on
          f = text.lastIndexOf("\n", f - 1) + 1;
          t = text.indexOf("\n", t); if (t < 0) t = text.length;
        }
        const sel = text.slice(f, t), mm = /^(\s*)([\s\S]*?)(\s*)$/.exec(sel), a = f + mm[1].length, b = t - mm[3].length, inner = text.slice(a, b);
        if (!inner) { popTell("Type some words first, then choose a color."); return; }
        const tag = '<span class="colored ' + kind + "-" + color + '">';
        edPut(ed, a, b, tag + inner + "</span>", a + tag.length, a + tag.length + inner.length);
      },
      again() { if (p.lastColor) fmt.color(p.lastColor.kind, p.lastColor.color); else popTell("Choose a color first; Ctrl+Shift+H then puts it on again."); },
    };
    const fbtn = (label, tip, run, cls) => { const b = el("button", "olfmtb" + (cls ? " " + cls : ""), label); b.type = "button"; b.title = tip; b.addEventListener("mousedown", (e) => e.preventDefault()); b.onclick = run; fmtBar.append(b); return b; };
    fbtn("B", "Bold (Ctrl+B)", () => fmt.wrap("**", "**"), "olfmt-b");
    fbtn("I", "Italics (Ctrl+I)", () => fmt.wrap("*", "*"), "olfmt-i");
    fbtn("U", "Underline (Ctrl+U)", () => fmt.wrap("<u>", "</u>"), "olfmt-u");
    fbtn("S", "Strikethrough (Ctrl+Shift+X)", () => fmt.wrap("~~", "~~"), "olfmt-s");
    fbtn("</>", "Code (Ctrl+E)", () => fmt.wrap("`", "`"), "olfmt-code");
    fbtn("🔗", "Link (Ctrl+K)", () => fmt.link());
    let palOpen = null;
    const closePal = () => { if (palOpen) { palOpen.remove(); palOpen = null; } };
    const palette = (kind, btn) => {
      if (palOpen && palOpen.dataset.kind === kind) { closePal(); return; }
      closePal();
      const pal = el("div", "olfmtpal"); pal.dataset.kind = kind; pal.setAttribute("role", "menu");
      pal.append(el("div", "olfmtpalh", kind === "c" ? "Text color" : "Highlight"));
      const row = el("div", "olfmtpalrow");
      for (const col of COLORS) {
        const sw = el("button", "olfmtsw olclr olclr-" + kind + "-" + col, kind === "c" ? "A" : ""); sw.type = "button"; sw.title = col[0].toUpperCase() + col.slice(1); sw.setAttribute("role", "menuitem");
        sw.addEventListener("mousedown", (e) => e.preventDefault());
        sw.onclick = () => { closePal(); fmt.color(kind, col); };
        row.append(sw);
      }
      const none = el("button", "olfmtnone", "None"); none.type = "button"; none.title = kind === "c" ? "No text color" : "No highlight";
      none.addEventListener("mousedown", (e) => e.preventDefault()); none.onclick = () => { closePal(); fmt.color(kind, null); };
      pal.append(row, none);
      btn.after(pal); palOpen = pal;
    };
    const tc = fbtn("A▾", "Text color", () => palette("c", tc), "olfmt-tc");
    const hc = fbtn("🖍▾", "Highlight (Ctrl+Shift+H puts the last color on again)", () => palette("bc", hc), "olfmt-hc");
    root.addEventListener("mousedown", (e) => { if (palOpen && !e.target.closest(".olfmtpal, .olfmt-tc, .olfmt-hc")) closePal(); });
    const done = el("button", "olpopdone", "Done"); done.type = "button";
    void head; void modeHint;
    const popTell = (msg) => { foot.textContent = msg; foot.classList.add("olpoptell"); clearTimeout(p.tellTimer); p.tellTimer = setTimeout(() => { foot.textContent = FOOT; foot.classList.remove("olpoptell"); }, 4000); };
    const FOOT = "Esc, Shift+Enter or Done to close · Ctrl+Shift+↑ / ↓ / → name / note / " + (isTable ? "table" : "children") + " · Ctrl+B / I / U, Ctrl+K link, Ctrl+Shift+H last color · saves as you type · Ctrl+F finds · Ctrl+Z undoes";
    const foot = el("div", "olhint", FOOT);
    // one bar on top: drag handle, where this line is (or "Edit line"), the preview switch and Done
    if (crumb.hidden) crumb.replaceChildren(el("span", "olpoptitle", "Edit line"));
    crumb.hidden = false;
    bar.replaceChildren(el("span", "olpopgripdots", "⠿"), crumb, el("span", "olpopbarhint"), lay, done);
    bar.title = "Drag to move · double-click to put it back in the middle · drag an edge or the bottom-right corner to resize";
    box.append(bar, body, foot);
    panel.append(root);
    popPlace(box, popGeometry());
    pop = { id: c.id, root, box, prev, prevName, prevNote, noNote, timer: null, nameEd: NOED, noteEd: NOED, nameMd0: nameLine(c.name || ""), noteMd0: namemd.toMd(c.note || "", { note: true }), lastColor: null,
      name: { base: c.name || "" }, note: { base: c.note || "" },
      edView() { const e = lastEd === "name" ? this.nameEd : this.noteEd; return e && e.view ? e.view : { requestMeasure() {} }; } };
    const p = pop;
    function focusPart(m) {
      if (m === "note" && noNote) m = "name";
      if (m === "lines" && noLines) m = noNote ? "name" : "note";
      lastEd = m;
      if (m === "lines") { if (p.lines) p.lines.focus(); return; }
      const e = m === "name" ? p.nameEd : p.noteEd;
      if (e.view) e.view.requestMeasure();
      e.focus();
    }
    function linesKey(e) {
      const ctrl = e.ctrlKey || e.metaKey; if (!ctrl || e.altKey) return false;
      const k = e.key.toLowerCase();
      const run = !e.shiftKey ? { b: () => fmt.wrap("**", "**"), i: () => fmt.wrap("*", "*"), u: () => fmt.wrap("<u>", "</u>"), e: () => fmt.wrap("`", "`"), k: () => fmt.link() }[k]
        : { x: () => fmt.wrap("~~", "~~"), h: () => fmt.again() }[k];
      if (!run) return false;
      e.preventDefault(); e.stopPropagation(); run(); return true;
    }
    p.setMode = focusPart;
    const closeKeys = (e) => {
      if ((e.key === "Enter" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePopAsk(); return true; }
      if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowRight")) { e.preventDefault(); e.stopPropagation(); focusPart(e.key === "ArrowUp" ? "name" : e.key === "ArrowDown" ? "note" : "lines"); return true; }
      return false;
    };
    root.addEventListener("keydown", (e) => { if (!closeKeys(e)) e.stopPropagation(); });   // typing stays away from Document view's and the board's keys
    root.addEventListener("mousedown", (e) => { if (e.target === root) { e.preventDefault(); closePopAsk(); } });
    done.onclick = () => closePopAsk();
    const nameMd = p.nameMd0, noteText = p.noteMd0;
    const changed = () => { popLater(); clearTimeout(p.prevTimer); p.prevTimer = setTimeout(popPreview, 150); };
    const toNote = () => { focusPart("note"); return true; };
    const swap = [{ key: "Ctrl-Shift-ArrowUp", run: () => { focusPart("name"); return true; } }, { key: "Ctrl-Shift-ArrowDown", run: () => { focusPart("note"); return true; } },
      { key: "Ctrl-Shift-ArrowRight", run: () => { focusPart("lines"); return true; } },
      { key: "Mod-b", run: () => { fmt.wrap("**", "**"); return true; } }, { key: "Mod-i", run: () => { fmt.wrap("*", "*"); return true; } },
      { key: "Mod-u", run: () => { fmt.wrap("<u>", "</u>"); return true; } }, { key: "Mod-e", run: () => { fmt.wrap("`", "`"); return true; } },
      { key: "Mod-Shift-x", run: () => { fmt.wrap("~~", "~~"); return true; } }, { key: "Mod-k", run: () => { fmt.link(); return true; } },
      { key: "Mod-Shift-h", run: () => { fmt.again(); return true; } }];
    try {
      const CM = await loadCM();
      if (pop !== p) return;
      p.nameEd = CM.create(nameHost, nameMd, { onChange: changed, placeholder: "Name", label: "Name", singleLine: true, wfTags: true, keys: noNote ? swap : [{ key: "Enter", run: toNote }, ...swap] });
      if (!noNote) p.noteEd = CM.create(noteHost, noteText, { onChange: changed, placeholder: "Write a note… (Markdown)", label: "Note", wfTags: true, keys: swap });
    } catch (err) {
      if (pop !== p) return;
      const box2 = (host, text, label, one) => {
        const ta = el("textarea", "olpopta"); ta.value = text; ta.placeholder = label; ta.setAttribute("aria-label", label);
        ta.addEventListener("input", () => { if (one && /[\r\n]/.test(ta.value)) ta.value = ta.value.replace(/\r?\n/g, " "); changed(); });
        if (one && !noNote) ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); toNote(); } });
        host.append(ta);
        return { ta, get: () => ta.value, set: (v) => { ta.value = v; }, focus: () => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, destroy() {} };
      };
      p.nameEd = box2(nameHost, nameMd, "Name", true);
      if (!noNote) p.noteEd = box2(noteHost, noteText, "Write a note…", false);
      showMsg("The rich editor couldn't load, so these are plain text boxes. " + err.message);
    }
    popStart(p);
    p.ready = true;
    if (!noLines) {
      p.lines = (isTable ? ol.grid : ol.lines).create(linesHost, p.id, {
        rowId, start: !!inGrid,
        // the popup closes first: its list would put the lines back in the order it knows, without the table
        onTable: async (id) => { await closePop(false); const t = await newTable(id); if (t) { await goTo(t); await startNotePopup(t, true); } },
        onSave: () => { wrote = true; },
        onRead: () => { if (pop === p) popPreview(); },
        onChange: () => { popLater(); clearTimeout(p.prevTimer); p.prevTimer = setTimeout(popPreview, 150); },
        onKey: (e) => linesKey(e),
        onOpen: (id) => openPopOn(id),
        onBack: () => focusPart(noNote ? "name" : "note"),
        onUp: () => { if (parentId && parentId !== TOP_ID) openPopOn(parentId); },
        confirm: (q, d, l) => confirmDelete(q, d, Object.assign({ danger: true }, l)),
        message: (t) => popTell(t),
      });
      p.lines.load().then(() => { if (pop !== p) return; popPreview(); }, (err) => popTell("Couldn't read the " + (isTable ? "table" : "children") + ": " + err.message));
    }
    placeFmt(noNote ? "name" : "note");
    if (!rowId && !(inGrid && isTable)) focusPart(noNote ? "name" : "note");                   // a row: the grid puts the cursor in it once it's read
    // the desktop app repaints once as the popup opens (some graphics drivers left it blank); not on every click, which flickered
    try { if (window.wbDesktop && window.wbDesktop.repaint) requestAnimationFrame(() => window.wbDesktop.repaint()); } catch (e) { /* not the desktop app */ }
    popPreview();
    // the change check: WorkFlowy (or another computer) may have a newer name or note than this copy
    p.checking = true;
    store.checkLive(p.id).then((r) => {
      p.checking = false;
      if (pop !== p) return;
      if (!r) { popSave(); return; }                                 // what was typed while checking
      const msgs = [];
      if (r.changed.name && p.nameEd.get() === p.nameMd0) { store.adopt(p.id, { name: r.name }); p.name.base = r.name; p.nameEd.set(nameLine(r.name)); p.nameMd0 = p.nameEd.get(); msgs.push("name"); }
      if (!noNote && r.changed.note && p.noteEd.get() === p.noteMd0) { store.adopt(p.id, { note: r.note }); p.note.base = r.note; p.noteEd.set(namemd.toMd(r.note, { note: true })); p.noteMd0 = p.noteEd.get(); msgs.push("note"); }
      if (msgs.length) { popPreview(); showMsg("This line's " + msgs.join(" and ") + " changed elsewhere (in WorkFlowy or on another computer). You're editing the latest text."); }
      popSave();
    }, () => { p.checking = false; });
  }
  // Editing the note in a box in the Details pane (Settings > Document view: "Edit notes in the editor popup" off).
  function startNoteInline() {
    if (editing) finish();
    const c = current(); if (!c) return;
    if (edit.locked(c.note)) { showMsg("This note has encrypted text; edit it in the board's item editor."); return; }
    if (c.label && !render.plain(c.name).trim()) { showMsg("Table rows can't have notes here: press → and use a cell."); return; }
    if (!showDetails) { showDetails = true; if (detailsEl) detailsEl.checked = true; lsSet("details", true); draw(); }
    drawDetail();
    const sec = [...detailEl.querySelectorAll(".olsec")].find((x) => x.querySelector(".olsech span").textContent === "Note");
    if (!sec) return;
    const ta = el("textarea", "olnoteedit"); ta.rows = 4; ta.value = edit.text(c.note || ""); ta.setAttribute("aria-label", "Note");
    ta.placeholder = "Write a note…";
    [...sec.children].slice(1).forEach((x) => x.remove());
    sec.querySelector(".olsecbtn").hidden = true;
    sec.append(ta, el("div", "olhint", "Shift+Enter or Esc to finish · saves as you type"));
    noteEditing = { id: c.id, ta, timer: null, base: c.note || "" };
    checkBeforeEdit(noteEditing, "note");
    const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 2, 420) + "px"; };
    fit();
    ta.addEventListener("input", () => { fit(); clearTimeout(noteEditing && noteEditing.timer); if (noteEditing) noteEditing.timer = setTimeout(() => saveNote(true), 800); });
    ta.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" && e.shiftKey && !e.ctrlKey && !e.metaKey) || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finishNote(); focusList(); return; }
      e.stopPropagation();                                            // typing stays away from the board's shortcuts
    });
    ta.addEventListener("blur", () => setTimeout(() => { if (noteEditing && noteEditing.ta === ta && !pressing && document.activeElement !== ta) finishNote(); }, 0));
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function saveNote(quiet) {
    const ne = noteEditing; if (!ne) return;
    if (quiet && ne.checking) return;                                 // wait for the change check
    const n = store.node(ne.id); if (!n) return;
    const next = ne.ta.value.trim() ? edit.name(n.note || "", ne.ta.value) : "";
    if (next !== (n.note || "")) { const base = ne.baseUsed ? undefined : ne.base; ne.baseUsed = true; store.setNote(ne.id, next, { quiet: true, base }); wrote = true; }
  }
  function finishNote(quiet) {                                       // quiet: the caller draws
    const ne = noteEditing; if (!ne) return;
    clearTimeout(ne.timer);
    saveNote();
    noteEditing = null;
    store.touch([store.parentOf(ne.id), ne.id]);
    if (!quiet) draw();
  }

  // The table the selected line belongs to: the line itself, its parent (a row), or its grandparent (a cell).
  const curParent = () => (isTree() ? store.parentOf(osel) : parentOf(ac));
  function tableFor(c) {
    if (c.layoutMode === "table") return c.id;
    const pe = store.peek(curParent());
    if (pe && pe.layoutMode === "table") return pe.id;
    if (pe && pe.tableRow) return pe.tableRow.tableId;
    return null;
  }
  function drawGrid(tableId, selId) {
    const sec = section("Table"), box = document.createElement("div"); box.className = "olgridbox";
    sec.append(box);
    detailEl.append(sec);
    const e = store.peek(tableId);
    if (!e || !e.table) {
      box.textContent = "Loading the table…"; box.classList.add("olmsg");
      store.load(tableId).then((t) => { if (!t.table) box.textContent = "This table can't be shown yet. Press ↻ in a moment."; else if (box.isConnected) drawDetail(); }, () => { box.textContent = "Couldn't load the table."; });
      return;
    }
    const rows = e.table.rows;
    if (!rows.length) { box.textContent = "The table is empty."; box.classList.add("olmsg"); return; }
    sec.querySelector(".olsech").append(el("span", "olsecnote", ol.grid.size(rows)));
    box.append(ol.grid.view(rows, { selId }));
  }

  function drawStatus() {
    if (Date.now() < msgUntil) return;
    if (!store.indexTime) { statusEl.textContent = ""; return; }
    const mins = Math.round((Date.now() - store.indexTime) / 60000);
    if (look2) { statusEl.textContent = (mins < 1 ? "Updated just now" : `Updated ${mins} min ago`) + (store.throttled ? " (refresh again in a minute)" : ""); statusEl.title = "How old the copy of your outline is. ↻ in the top bar gets a fresh one (at most once a minute)."; return; }
    statusEl.textContent = (mins < 1 ? "Outline copy just updated" : `Outline copy from ${mins} min ago`) + (store.throttled ? " (refresh again in a minute)" : "");
  }

  /* ---------- moving around ---------- */
  function move(delta, abs) {
    const entry = store.peek(parentOf(ac)); if (!entry) return;
    const kids = visible(entry); if (!kids.length) return;
    let k = kids.findIndex((c) => c.id === sel[ac]);
    k = abs != null ? abs : Math.max(0, Math.min(kids.length - 1, (k < 0 ? 0 : k) + delta));
    if (abs != null && abs < 0) k = kids.length - 1;
    sel[ac] = kids[k].id; sel.length = ac + 1;
    draw();
  }
  // → : into the selected line. On a line with nothing inside (or only hidden completed lines), an empty column opens and
  // its first line starts, like WorkFlowy; Esc on it without typing closes the column again and creates nothing.
  async function into() {
    const c = current(); if (!c) return;
    if (hasKids(c) && sel.length > ac + 1) { ac += 1; draw(); return; }   // a kept column is open: step back into it, same line
    try { await store.load(c.id); } catch (e) { showMsg("Couldn't open it: " + e.message); return; }
    const kids = visible(store.peek(c.id));
    if (!kids.length) {
      if (!edit) return;
      sel.length = ac + 1; openEmpty = c.id; draw();
      startNew(ac + 1, null);
      return;
    }
    sel.length = ac + 1; ac += 1; sel[ac] = kids[0].id; draw();
  }
  function out() {
    if (ac > 0) { ac -= 1; sel.length = ac + 1; draw(); return; }
    if (root !== doc) zoomOut(null, false);                  // ← past the first column: one level out, onto the line you came from
  }
  async function focusOn(id, selectId) {
    if (!id) return;
    try { await store.load(id); } catch (e) { showMsg(e.message); return; }
    root = (store.peek(id) || {}).id || id; ac = 0; sel = selectId ? [selectId] : []; draw();
  }
  // Shift+F: focus on the selected line; a line with nothing inside focuses on the column it's in, keeping it selected.
  function focusHere() {
    const c = current();
    if (!c) return;
    if (isTree()) {
      if (hasKids(c)) { root = c.id; osel = null; store.load(c.id).then(draw, () => {}); draw(); return; }
      const parent = store.parentOf(c.id);
      if (!parent || parent === root) { showMsg("“" + nameOf(c.id).slice(0, 40) + "” has nothing inside to zoom into."); return; }
      root = parent; draw(); return;
    }
    if (hasKids(c)) { focusOn(c.id); return; }
    const parent = parentOf(ac);
    if (parent === root) { showMsg("“" + nameOf(c.id).slice(0, 40) + "” has nothing inside to zoom into."); return; }
    focusOn(parent, c.id);
  }
  // Zoom out to an ancestor of the current first column (default: one level up), keeping every column you had open:
  // the levels in between become columns on the left and the same line stays selected. keepActive false moves the
  // selection onto the old first column instead (← from the first column).
  async function zoomOut(toId, keepActive = true, noDraw = false) {
    if (root === doc || root === TOP) return false;
    const e = store.peek(root);
    const path = e ? e.path.map((p) => p.id) : [];
    const target = toId || (path.length ? path[path.length - 1] : TOP);
    const from = target === TOP ? 0 : path.indexOf(target) + 1;
    if (target !== TOP && from === 0) { await focusOn(target); return false; }   // not an ancestor we know: plain zoom
    const between = [...path.slice(from), root];                              // the new columns' selections, left to right
    try { await store.load(target); } catch (x) { showMsg(x.message); return false; }
    const keep = keepActive ? sel.slice() : sel.slice(0, ac + 1);   // Shift+U keeps the columns to the right
    root = (store.peek(target) || {}).id || target;
    if (keepActive) { sel = [...between, ...keep]; ac = keep.length ? between.length + Math.min(ac, keep.length - 1) : between.length - 1; }
    else { sel = between; ac = between.length - 1; }
    revealLeft = true;
    if (!noDraw) draw();
    return true;
  }
  /* Shift+U walks back up the path you zoomed down: one level out, and the selection moves up to the line above, so the
     new level shows on the left and the columns on the right stay open; only when the window is full do columns close
     from the far right. At the top of the document it just moves the selection up a column, like ←. */
  async function up() {
    if (isTree()) return oZoomOut();
    const zoomed = await zoomOut(null, true, true);
    if (ac > 0) { ac -= 1; if (!zoomed) { sel.length = ac + 1; msgUntil = 0; } }
    else if (!zoomed) { showMsg("Already at the top of the document."); return; }
    if (zoomed) {
      const e = store.peek(root);
      showMsg("Zoomed out to " + nameOf(root));
      crumbsEl.classList.remove("olflash"); void crumbsEl.offsetWidth; crumbsEl.classList.add("olflash");
    }
    draw();
  }
  function selectRow(r) {
    const i = Number(r.dataset.col);
    ac = i; sel[i] = r.dataset.id; sel.length = i + 1; draw();
  }
  let typed = "", typedAt = 0;
  function typeAhead(ch) {
    const now = Date.now(); typed = now - typedAt > 800 ? ch : typed + ch; typedAt = now;
    if (isTree()) {
      const oRows = mode === "writer" ? (W() ? W().rows() : []) : oRowsAll_();
      const rows = mode === "manual" ? oRows.filter((r) => r.depth === (oRows.find((x) => x.id === osel) || {}).depth) : oRows, start = Math.max(0, rows.findIndex((r) => r.id === osel));
      const order = typed.length === 1 ? [...rows.slice(start + 1), ...rows.slice(0, start + 1)] : [...rows.slice(start), ...rows.slice(0, start)];
      const hit = order.find((r) => nameOf(r.id).trim().toLowerCase().startsWith(typed.toLowerCase()));
      if (hit) { osel = hit.id; draw(); }
      return;
    }
    const entry = store.peek(parentOf(ac)); if (!entry) return;
    const kids = visible(entry), start = Math.max(0, kids.findIndex((c) => c.id === sel[ac]));
    const order = typed.length === 1 ? [...kids.slice(start + 1), ...kids.slice(0, start + 1)] : [...kids.slice(start), ...kids.slice(0, start)];
    const hit = order.find((c) => nameOf(c.id).trim().toLowerCase().startsWith(typed.toLowerCase()));
    if (hit) { sel[ac] = hit.id; sel.length = ac + 1; draw(); }
  }

  let msgUntil = 0, undoBtn = null;
  function showMsg(t) { if (undoBtn) undoBtn.hidden = true; statusEl.textContent = t; msgUntil = Date.now() + 4000; }
  // A message with an Undo button beside it, for 10 seconds (after a delete).
  function showUndo(t) {
    statusEl.textContent = t; msgUntil = Date.now() + 10000;
    if (!undoBtn) {
      undoBtn = document.createElement("button"); undoBtn.type = "button"; undoBtn.className = "olundo"; undoBtn.textContent = "Undo";
      undoBtn.title = "Undo (Ctrl+Z)";
      undoBtn.addEventListener("click", () => { undoBtn.hidden = true; undo(); });
      statusEl.after(undoBtn);
    }
    undoBtn.hidden = false;
    clearTimeout(showUndo.t); showUndo.t = setTimeout(() => { undoBtn.hidden = true; drawStatus(); }, 10000);
  }

  /* ---------- deleting ----------
     Shift+Delete (or Ctrl+Shift+Backspace, also while typing) deletes the selected line and everything under it, for
     good: WorkFlowy's API has no trash. A line with lines inside asks first. Ctrl+Z (or Undo beside the message) builds
     it again as new lines with the same text, notes, types and completed state; links to it and mirrors of it don't
     come back, and a branch of more than store.REBUILD_MAX lines can't be built again. */
  let dlg = null;
  // A question with two buttons (default: Cancel / Delete). The "no" button has the focus, so Enter or Esc never does
  // the risky thing by accident. Resolves true for "yes".
  let dlgTurn = Promise.resolve();                                 // one question at a time: the next waits for this one's answer
  function confirmDelete(question, detail, labels) {
    const answer = dlgTurn.then(() => askDelete(question, detail, labels));
    dlgTurn = answer.then(() => {}, () => {});
    return answer;
  }
  function askDelete(question, detail, labels) {
    const L = Object.assign({ yes: "Delete", no: "Cancel", danger: true }, labels || {});
    if (!dlg) {
      dlg = document.createElement("div"); dlg.className = "oldlg"; dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true");
      dlg.innerHTML = '<div class="oldlgbox"><p class="oldlgq"></p><p class="oldlgd"></p><div class="oldlgb"><button type="button" class="oldlgno">Cancel</button><button type="button" class="oldlgyes">Delete</button></div></div>';
      panel.append(dlg);
    }
    dlg.querySelector(".oldlgq").textContent = question;
    dlg.querySelector(".oldlgd").textContent = detail;
    dlg.hidden = false;
    const yes = dlg.querySelector(".oldlgyes"), no = dlg.querySelector(".oldlgno");
    yes.textContent = L.yes; no.textContent = L.no; yes.classList.toggle("safe", !L.danger);
    no.focus();
    return new Promise((done) => {
      const end = (v) => { dlg.hidden = true; dlg.removeEventListener("keydown", key, true); yes.onclick = no.onclick = null; dlg.onclick = null; done(v); };
      const key = (e) => {
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); end(false); }
        else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
      };
      dlg.addEventListener("keydown", key, true);
      yes.onclick = () => end(true); no.onclick = () => end(false);
      dlg.onclick = (e) => { if (e.target === dlg) end(false); };
    });
  }
  async function deleteLine(id) {
    if (!edit) return null;
    if (editing) { const was = editing.id, pend = editing.pending; finish(); if (pend) { focusList(); return null; } id = id || was; }
    if (noteEditing) finishNote();
    id = id || (current() && current().id);
    const c = id && store.node(id); if (!c) return null;
    if (id === doc || id === root) { showMsg("That's the line you have open. Zoom out (Shift+U) to delete it."); return null; }
    const name = (render.plain(c.name).trim() || "this line").slice(0, 60);
    const fw = await store.fileWarning(id);
    if (!store.node(id)) return null;
    if (fw && !hasKids(c)) { if (!await confirmDelete(`Delete “${name}”?`, fw)) { focusList(); return null; } }
    if (hasKids(c)) {
      showMsg("Counting the lines inside…");
      let n = c.childCount || 0;
      try { n = await store.countInside(id); }
      catch (x) { showMsg("Couldn't read the lines inside, so nothing was deleted: " + x.message); return null; }
      const ok = await confirmDelete(`Delete “${name}” and the ${n.toLocaleString()} line${n === 1 ? "" : "s"} inside it?`,
        (n > store.REBUILD_MAX ? "This can't be undone: WorkFlowy has no trash for it, and it's too big to build again here." : "WorkFlowy can't bring it back. Ctrl+Z here builds it again as new lines (links to it and mirrors of it are lost).") + (fw ? " " + fw : ""));
      drawStatus();
      if (!ok) { focusList(); return null; }
    }
    // what to select afterwards: the next line, else the one before, else the line it was in
    const p = store.parentOf(id) || (isTree() ? null : parentOf(ac));
    const e = p && store.peek(p), vis = e ? visible(e) : [], k = vis.findIndex((x) => x.id === id);
    const next = vis[k + 1] || vis[k - 1] || null;
    const r = await store.remove(id);
    if (!r) { showMsg("It's already gone."); return null; }
    if (r.failed) { showMsg("Couldn't keep a copy for undo, so nothing was deleted: " + r.failed.message); return null; }
    wrote = true;
    if (isTree()) osel = next ? next.id : p && p !== root ? p : null;
    else if (next) { sel[ac] = next.id; sel.length = ac + 1; }
    else if (ac > 0) { sel.length = ac; ac -= 1; }
    else sel.length = 0;
    draw();
    focusList();
    showUndo(`Deleted “${name}”` + (r.inside ? ` and ${r.inside} line${r.inside === 1 ? "" : "s"} inside` : "") + ".");
    return isTree() ? osel : next ? next.id : null;
  }

  /* ---------- editing (WorkFlowy's keys) ----------
     F2, or clicking the selected line again, edits it; Enter adds a line below; Tab / Shift+Tab indent and outdent;
     Ctrl+Enter completes; Ctrl+Shift+↑/↓ move the line; Ctrl+Z undoes. While editing: Enter saves, and while you
     are adding lines it also starts the next one; ↑/↓ save and edit the line above/below, Esc saves and stops. A new line is only created once it has text.
     Nothing is ever deleted. Every change goes through wbOutline.store, which saves to WorkFlowy in order. */
  let openEmpty = null;                // a line with nothing inside whose (empty) column → opened, to add its first line
  let clickTimer = null;
  let editing = null;                  // { id | null (new line), col, row, input, pending, parentId, index, layout, timer }
  let wrote = false;                   // something was saved: the week board re-reads when Columns closes
  store.onWrite = () => { wrote = true; };
  const fullIndex = (parentId, id) => { const e = store.peek(parentId); return e ? e.children.findIndex((c) => c.id === id) : -1; };
  /* Pressing the mouse somewhere else takes the focus out of an open editor. Saving then would redraw the lists between the
     press and the release, and the browser drops a click whose target is gone. So while the button is down the editor
     waits; it is saved as the click arrives, without moving the selection, and the click then does its own thing. */
  let pressing = false;
  function endPress(target) {
    if (!pressing) return;
    pressing = false;
    const line = editing && document.activeElement !== editing.input, note = noteEditing && document.activeElement !== noteEditing.ta;
    if (!line && !note) return;
    const inView = target && [colsEl, outEl, manEl, crumbRow, detailEl].some((x) => x && x.contains(target)) && target.closest(".olrow, .oladd, button, a, input, select");
    if (line) finish(!!inView);
    if (note) finishNote(!!inView);
    if (inView) setTimeout(draw, 0);
  }
  panel.addEventListener("pointerdown", (e) => { if (e.button === 0 && (editing || noteEditing)) pressing = true; }, true);
  panel.addEventListener("click", (e) => { clearTimeout(clickTimer); endPress(e.target); }, true);   // any click cancels a pending click-to-edit
  for (const t of ["pointerup", "pointercancel"]) window.addEventListener(t, () => { if (pressing) setTimeout(() => endPress(null), 50); }, true);   // no click came (a drag)
  const NEW_HINT = "New line · Esc to finish", MORE_HINT = "Next line · Esc to finish";   // in a new line that isn't there yet
  function editorFor(row, value) {
    const t = row.querySelector(".olt");
    const input = document.createElement("input");
    input.type = "text"; input.className = "oledit"; input.value = value; input.spellcheck = true;
    input.setAttribute("aria-label", "Edit line");
    t.replaceChildren(input);
    row.classList.add("editing");
    input.addEventListener("keydown", editKeys);
    input.addEventListener("input", () => {
      if (!editing) return;
      // "[ ] " / "[x] " typed at the start: make it a to-do straight away, as WorkFlowy does
      // ("1. " numbered, "# " a heading, "- " a bullet: the same)
      if (/^\s*(?:[-*]\s+)?\[( |x|X)?\]\s/.test(editing.input.value) || (!/^\s*(?:[-*]\s+)?\[/.test(editing.input.value) && edit.mark(editing.input.value, value, true))) {
        if (editing.pending) {
          const t = edit.mark(editing.input.value, value, true), inp = editing.input, at = Math.max(0, (inp.selectionStart || 0) - t.cut);
          editing.layout = t.layout; editing.done = t.done;
          inp.value = t.text; inp.setSelectionRange(at, at);
          markRow(editing, t);
        } else { clearTimeout(editing.timer); autosave(true); }
        return;
      }
      if (editing.pending) return;
      clearTimeout(editing.timer); editing.timer = setTimeout(autosave, 800);
    });
    // leaving the line saves it; a redraw that briefly moved the editor (and gave focus back) doesn't count
    input.addEventListener("blur", () => setTimeout(() => { if (editing && editing.input === input && !pressing && input.isConnected && document.activeElement !== input && panel.contains(document.activeElement) !== null) finish(); }, 0));
    input.focus();
    input.setSelectionRange(value.length, value.length);
    return input;
  }
  function rowOf(col, id) { const list = colsEl.querySelectorAll(".olist")[col]; return list && list.querySelector(`.olrow[data-id="${CSS.escape(id)}"]`); }
  function startEdit() {
    if (mode === "writer") { if (W()) W().editSel(); return; }
    if (editing) finish();
    if (noteEditing) finishNote();
    const c = current(); if (!c) return;
    if (edit.locked(c.name)) { showMsg("This line has encrypted text; edit it in the board's item editor."); return; }
    if (c.label && !render.plain(c.name).trim()) { showMsg("Table rows have no text of their own: press → and edit the cells."); return; }
    const row = isTree() ? oRowOf(c.id) : rowOf(ac, c.id); if (!row) return;
    editing = { id: c.id, col: ac, row, pending: false, view: mode, base: c.name, parentId: curParent() };
    editing.input = editorFor(row, edit.flat(c.name));
    checkBeforeEdit(editing, "name");
  }
  /* The change check: before you change a line (or its note), read it live from WorkFlowy. If it was changed elsewhere
     (in WorkFlowy itself, or on another computer) and you haven't typed yet, you get the latest text to edit. If you
     already typed, you choose: Keep theirs (WorkFlowy's text) or Use mine. Nothing elsewhere is overwritten unasked. */
  function checkBeforeEdit(ed, field) {
    const box = field === "note" ? ed.ta : ed.input, start = box.value, id = ed.id;
    ed.checking = true;
    store.checkLive(id).then((r) => {
      ed.checking = false;
      if (!r || !r.changed[field]) return;
      const theirs = r[field];
      const open = (ed === editing || ed === noteEditing);
      if (!open || box.value !== start) return;                       // already typed: the first save will find it and ask
      store.adopt(id, { [field]: theirs }); ed.base = theirs; box.value = field === "note" ? edit.text(theirs) : edit.flat(theirs);
      showMsg((field === "note" ? "This line's note" : "This line") + " was changed elsewhere (in WorkFlowy or on another computer). You're editing the latest text.");
    });
  }
  // A save found the line changed elsewhere since your edit began: nothing was written. Ask what to keep.
  store.on(async (ev) => {
    if (ev.type !== "conflict") return;                              // several are asked about one after another (confirmDelete waits its turn)
    const f = ev.field, what = f === "note" ? "The note of “" + nameOf(ev.id).slice(0, 50) + "”" : "This line";
    const useMine = await confirmDelete(what + " was changed elsewhere (in WorkFlowy or on another computer) before your edit was saved, so your edit wasn't saved yet.",
      "In WorkFlowy it reads: “" + edit.shown(ev.theirs).slice(0, 160) + "”. Your edit: “" + edit.shown(ev.mine).slice(0, 160) + "”. Keep theirs keeps WorkFlowy's text (your edit is dropped); Use mine saves your edit over it.",
      { yes: "Use mine", no: "Keep theirs", danger: false });
    // anything typed since goes with "mine"; nothing was sent to WorkFlowy while the question was open
    if (pop && pop.id === ev.id) { clearTimeout(pop.timer); popSave(true); }
    if (pop && pop.lines && pop.lines.answered) pop.lines.save();      // the popup's table
    if (f === "name" && editing && editing.id === ev.id) { clearTimeout(editing.timer); saveTyped(editing.id, editing.input.value, editing); }
    if (f === "note" && noteEditing && noteEditing.id === ev.id) { clearTimeout(noteEditing.timer); saveNote(); }
    store.settleConflict(ev);
    store.adopt(ev.id, { [f]: ev.theirs });
    if (useMine) { if (f === "note") store.setNote(ev.id, ev.mine); else store.rename(ev.id, ev.mine); wrote = true; }
    const val = useMine ? ev.mine : ev.theirs;
    if (f === "name" && editing && editing.id === ev.id) { editing.input.value = edit.flat(val); editing.base = ev.theirs; editing.baseUsed = !!useMine; }
    if (pop && pop.id === ev.id) {
      if (f === "name") { pop.nameEd.set(nameLine(val)); pop.nameMd0 = pop.nameEd.get(); pop.name.base = ev.theirs; pop.name.baseUsed = !!useMine; pop.name.sent = useMine ? ev.mine : null; }
      else { pop.noteEd.set(namemd.toMd(val, { note: true })); pop.noteMd0 = pop.noteEd.get(); pop.note.base = ev.theirs; pop.note.baseUsed = !!useMine; pop.note.sent = useMine ? ev.mine : null; }
      popPreview();
    }
    if (f === "name" && pop && pop.lines && pop.lines.answered) { pop.lines.answered(ev.id, val); popPreview(); }
    if (f === "note" && noteEditing && noteEditing.id === ev.id) { noteEditing.ta.value = edit.text(val); noteEditing.base = ev.theirs; noteEditing.baseUsed = !!useMine; }
    if (W() && W().adopted) W().adopted(ev.id);
    showMsg(useMine ? "Saved your edit over the other change." : "Kept the text from WorkFlowy.");
    draw();
  });
  // A new line after `afterId` (or at the end of the column). It exists only on screen until it has text.
  function startNew(col, afterId) {
    if (editing) finish();
    const parentId = parentOf(col), entry = store.peek(parentId);
    if (!parentId || !entry) return;
    const after = afterId ? store.node(afterId) : null;
    const index = afterId ? fullIndex(parentId, afterId) + 1 : entry.children.length;
    const layout = goesOn(after);
    const list = colsEl.querySelectorAll(".olist")[col]; if (!list) return;
    const row = document.createElement("div"); row.className = "olrow lm-" + layout + " olnew";
    const g = document.createElement("span"); g.className = "olg"; g.setAttribute("aria-hidden", "true"); g.textContent = markFor(layout, false, afterId);
    const t = document.createElement("span"); t.className = "olt";
    row.append(g, t);
    const anchor = afterId ? rowOf(col, afterId) : null;
    if (anchor) anchor.after(row); else list.insertBefore(row, list.querySelector(".oladd"));
    const msgs = list.querySelectorAll(".olmsg");
    for (const m of msgs) m.remove();
    editing = { id: null, col, row, pending: true, parentId, index, layout, afterId, view: "columns", cleared: msgs.length > 0 };
    editing.input = editorFor(row, ""); editing.input.placeholder = NEW_HINT;
  }
  // Enter in either view: a new line after the selected one (or, with nothing selected, at the end).
  function newLineAfter(id) { if (mode === "writer") { if (W()) W().newAfter(id); return; } if (isTree()) oStartNew(id ? store.parentOf(id) || root : root, id || null); else startNew(ac, id || null); }
  /* Save typed text to a line. "[ ] " or "[x] " at the start makes it a to-do (done for [x]), as in WorkFlowy: the
     brackets are taken off and the line's type changes. Returns the to-do match (or null). */
  function saveTyped(id, text, ed, live) {
    const n = store.node(id); if (!n) return null;
    const t = edit.mark(text, edit.flat(n.name), live);
    const next = edit.retype(n.name, t ? t.text : text);
    if (next !== n.name) {
      // the first save of an edit checks that WorkFlowy still has the text the edit started from (see checkBeforeEdit)
      const base = ed && !ed.baseUsed ? ed.base : undefined;
      if (ed) ed.baseUsed = true;
      store.rename(id, next, { quiet: true, base }); wrote = true;
    }
    if (t) {
      if ((n.layoutMode || "bullets") !== t.layout) { store.setLayout(id, t.layout, { quiet: true }); wrote = true; }
      if (t.done && !n.completedAt) { store.setDone(id, true); wrote = true; }
    }
    return t;
  }
  function autosave(live) {
    if (!editing || editing.pending || editing.checking) return;
    const inp = editing.input, t = saveTyped(editing.id, inp.value, editing, live);
    if (t) {                                                         // the brackets became a tick box: take them out of the editor too
      const at = Math.max(0, (inp.selectionStart || 0) - t.cut);
      inp.value = t.text; inp.setSelectionRange(at, at);
      markRow(editing, t);
    }
  }
  // Save what is in the editor and close it. Returns the id of the line that was edited or created (or null).
  // quiet: the selection stays as it is and the caller draws.
  function finish(quiet) {
    const ed = editing; if (!ed) return null;
    editing = null;
    openEmpty = null;
    clearTimeout(ed.timer);
    const text = ed.input.value;
    if (ed.pending) {
      ed.row.remove();
      if (ed.cleared) { colCache.delete(ed.parentId); oStamp = ""; mStamp = ""; }   // "Nothing inside." was taken away for it: draw it again
      if (!text.trim()) { if (!quiet) draw(); return null; }
      const t = edit.mark(text);
      const id = store.create(ed.parentId, ed.index, edit.newName(t ? t.text : text), t ? t.layout : ed.layout);
      if ((t && t.done) || ed.done) store.setDone(id, true);
      wrote = true;
      if (ed.view !== "columns") { if (!quiet) osel = id; if (ed.parentId !== root) { expanded.add(ed.parentId); saveExp(); } }
      else if (!quiet) { ac = ed.col; sel[ac] = id; sel.length = ac + 1; }
      if (!quiet) draw();
      return id;
    }
    const n = store.node(ed.id);
    if (n) {
      saveTyped(ed.id, text, ed);
      store.touch([store.parentOf(ed.id), ed.id]);                   // now other places showing the name redraw
      ed.row.classList.remove("editing");
      ed.row.querySelector(".olt").replaceChildren(render.name(n.name));
    }
    if (!quiet) draw();
    return ed.id;
  }
  // Enter goes on to another line only while you are adding lines; after changing a line that was already there it just
  // saves. A line you just added still counts when Tab, Ctrl+Enter or a move put it back in the editor.
  function editAgain(adding) { startEdit(); if (editing) editing.adding = adding; }
  function lineAbove(ed) {
    const e = store.peek(ed.parentId); if (!e) return null;
    const at = ed.pending ? ed.index : e.children.findIndex((c) => c.id === ed.id);
    const up = visible({ children: e.children.slice(0, Math.max(0, at)) }).pop();
    return up ? up.id : null;
  }
  function editKeys(e) {
    const mod = e.ctrlKey || e.metaKey;
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    const adding = !!(editing.pending || editing.adding);
    if (e.key === "Enter" && !mod && !e.shiftKey) {
      stop();
      const wasNew = editing.pending, empty = !editing.input.value.trim();
      const id = finish();
      if (wasNew && empty) { focusList(); return; }                                   // Enter on an empty new line: stop adding
      if (!id) return;
      if (!adding) { focusList(); return; }                            // the line stays selected: Enter again adds one below it
      newLineAfter(id);
      if (editing && editing.pending) editing.input.placeholder = MORE_HINT;
      return;
    }
    if (e.key === "Escape") { stop(); finish(); focusList(); return; }
    if (mod && e.shiftKey && e.key === "Backspace") { stop(); deleteLine(); return; }
    if (e.code === "KeyT" && e.altKey && e.shiftKey && !mod) { stop(); const r = editing.row.getBoundingClientRect(), id = finish(); if (id) typeMenu({ x: r.left + 12, y: r.bottom }, true); return; }
    if (e.key === "Enter" && e.shiftKey && !mod) { stop(); const id = finish(); if (id) startNoteEdit(); return; }
    if (e.key === "Tab") {
      stop();
      const ed = editing, back = e.shiftKey;
      const go = () => { if (editing !== ed) return; const id = finish(); if (id) (back ? outdent() : indent()).then(() => editAgain(adding)); };
      const above = !back && ed.input.value.trim() ? lineAbove(ed) : null;
      if (!above || store.peek(above)) { go(); return; }
      if (ed.waiting) return;
      ed.waiting = true;                                             // read the line above first; you can go on typing meanwhile
      store.load(above).then(() => { ed.waiting = false; go(); }, (x) => { ed.waiting = false; showMsg("Couldn't indent it: " + x.message); });
      return;
    }
    if (mod && e.key === "Enter") { stop(); const id = finish(); if (id) { toggleDone(); editAgain(adding); } return; }
    if (mod && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { stop(); const id = finish(); if (id) { moveLine(e.key === "ArrowUp" ? -1 : 1); editAgain(adding); } return; }
    if (!mod && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { stop(); finish(); (isTree() ? treeMove : move)(e.key === "ArrowUp" ? -1 : 1); startEdit(); return; }
    e.stopPropagation();                                             // ordinary typing: keep it away from the board's shortcuts
  }
  function focusList() {
    if (mode === "writer") { if (W()) W().focusPage(); return; }
    if (isTree()) { treeEl().focus({ preventScroll: true }); return; }
    const list = colsEl.querySelectorAll(".olist")[ac]; if (list) list.focus({ preventScroll: true });
  }

  /* ---------- the type of a line (types.js) ----------
     Click a line's bullet, number or H1 for the menu (a task's box ticks it; right-click any line), or Alt+Shift+T. */
  function canType(c) { return !!(edit && c && c.layoutMode !== "table" && !(c.label && !render.plain(c.name).trim()) && !c.cellLabel && c.id !== TOP_ID); }
  // a table keeps its type, but it can be opened, pinned and deleted from the same menu
  function canMenu(c) { return canType(c) || !!(edit && c && c.layoutMode === "table" && !c.cellLabel && c.id !== TOP_ID); }
  const DEL_KEYS = /Mac|iPhone|iPad/.test(navigator.platform || "") ? "⌘⇧⌫" : "Shift+Del";
  function typeMenu(at, again) {
    const c = current(); if (!canMenu(c)) { showMsg("The type of this line can't be changed here."); return; }
    const id = c.id, P = window.wbPins, extra = P && !String(store.realId(id)).startsWith("tmp-") ? [[P.has(store.realId(id)) ? "Unpin from the sidebar" : "Pin to the sidebar", () => { P.toggle(store.realId(id), c.name); drawStatus(); }]] : [];
    const table = async () => { if (mode === "writer" && W()) W().flush(); const t = await newTable(id); if (t) { await goTo(t); await startNotePopup(t, true); } };
    // the line you have open can't be deleted from inside itself, so Delete isn't offered there
    const del = id === doc || id === root ? null : [hasKids(c) ? "Delete…" : "Delete", () => { if (mode === "writer" && W()) W().flush(); deleteLine(store.realId(id)); }, DEL_KEYS];
    if (!canType(c)) {
      const items = [["▦", "Open table", () => { if (mode === "writer" && W()) W().flush(); startNotePopup(store.realId(id)); }], ...extra.map(([label, fn]) => ["", label, fn])];
      if (del) items.push(null, ["", del[0], del[1], undefined, "olgdel", del[2]]);
      ol.types.list(at, "Table", items); return;
    }
    ol.types.menu(at, c, { extra, table, del, pick: async (t) => {
      try { if (mode === "writer" && W()) W().flush(); if (await ol.types.set(store.realId(id), t)) wrote = true; } catch (x) { showMsg(x.message); }
      draw(); if (again) editAgain(false); else if (mode === "writer" && W()) W().editSel(); else focusList();
    } });
  }
  /* A new table: 2 columns and 3 rows, the first one the header. An empty line becomes the table; a line with text or
     lines inside keeps them, and the table goes right below it. WorkFlowy's API doesn't list tables among the types it
     takes (it does take them), so what it made is read back. Returns the table's id, or null after saying why not. */
  let making = false;
  async function newTable(id) {
    if (making) return null;
    id = store.realId(id);
    const n = store.node(id), up = store.parentOf(id); if (!n || !up) { showMsg("A table can't go here: this line's parent isn't open."); return null; }
    making = true; showMsg("Making the table…"); msgUntil = Infinity;
    const done = (m) => { making = false; showMsg(m); return null; };
    try {
      const blank = !render.plain(n.name || "").trim() && !n.note && n.childCount === 0 && !n.mirrorOf && !n.mirrors && !(n.files && n.files.length);
      const mark = store.undoMark();
      let t = id;
      if (blank) { store.rename(id, "Table", { base: n.name || "" }); store.setLayout(id, "table"); }
      else t = store.create(up, store.peek(up).children.findIndex((c) => c.id === id) + 1, "Table", "table");
      for (let r = 0; r < 3; r++) { const row = store.create(t, r, "", "bullets", { noUndo: !blank }); for (let k = 0; k < 2; k++) store.create(row, k, "", "bullets", { noUndo: true }); }
      store.squash(mark, "adding the table"); wrote = true;
      await store.saved();
      t = store.realId(t);
      if (String(t).startsWith("tmp-") || !store.node(t)) return done("The table couldn't be made.");   // the failed save is shown by itself
      let type = "table"; try { const d = await call("GET", "/nodes/" + encodeURIComponent(t)); type = d && d.node && d.node.data ? d.node.data.layoutMode : type; } catch (e) { /* no answer: the save itself went through */ }
      if (type !== "table") return done("WorkFlowy didn't make it a table: it's a plain line with lines inside. Ctrl+Z removes it.");
      store.drop(t); making = false; msgUntil = 0;
      return t;
    } catch (e) { return done("The table couldn't be made: " + e.message); }
  }
  function rowType(e, r) {                                            // a click on a line's marker, or a right-click on the line
    clearTimeout(clickTimer);
    if (editing) finish(true);
    if (r.dataset.col != null && mode === "columns") selectRow(r); else { osel = r.dataset.id; draw(); }
    clearTimeout(clickTimer);
    const c = current(); if (!c) return;
    if (e.type === "click" && c.layoutMode === "todo") { toggleDone(); return; }
    typeMenu(e.type === "click" ? { x: e.clientX - 10, y: e.clientY + 8 } : { x: e.clientX, y: e.clientY });
  }
  // Writer view: a right-click on a table (its paragraphs keep the browser's own menu: spelling, paste)
  if (edit) panel.addEventListener("contextmenu", (e) => {
    const r = mode === "writer" && e.target.closest(".wblk.wtbl"); if (!r || !r.dataset.id || e.target.closest("a") || !canMenu(store.node(r.dataset.id))) return;
    e.preventDefault(); W().flush(); osel = r.dataset.id; draw(); typeMenu({ x: e.clientX, y: e.clientY });
  });
  if (edit) for (const box of [colsEl, outEl, manEl]) if (box) {
    const row = (e) => { const r = e.target.closest(".olrow"); return r && r.dataset.id && !r.classList.contains("olnew") ? r : null; };
    const can = (r) => canMenu(store.node(r.dataset.id));
    box.addEventListener("click", (e) => { const r = e.target.closest(".olg") && row(e); if (r && can(r)) { e.stopImmediatePropagation(); rowType(e, r); } }, true);
    box.addEventListener("dblclick", (e) => { if (e.target.closest(".olg")) e.stopImmediatePropagation(); }, true);
    box.addEventListener("contextmenu", (e) => { const r = row(e); if (!r || r.classList.contains("editing") || e.target.closest("a, .wbf") || !can(r)) return; e.preventDefault(); rowType(e, r); });
  }
  // the marker drawn for a line that is being typed: after is the line above it
  function markFor(layout, done, afterId) { return layout === "numbered" ? (afterId && (store.node(afterId) || {}).layoutMode === "numbered" ? store.numberOf(store.realId(afterId)) + 1 : 1) + "." : render.glyph({ layoutMode: layout, completedAt: done }); }
  function markRow(ed, t) {
    const g = ed.row && ed.row.querySelector(".olg"); if (g) g.textContent = ed.id && t.layout === "numbered" ? store.numberOf(ed.id) + "." : markFor(t.layout, t.done, ed.afterId);
    if (ed.row) ed.row.className = ed.row.className.replace(/\blm-\S+/, "lm-" + t.layout);
  }
  const goesOn = (n) => (n && ["todo", "numbered"].includes(n.layoutMode) ? n.layoutMode : "bullets");   // a new line after a task is a task

  function toggleDone() {
    const c = current(); if (!c) return;
    store.setDone(c.id, !c.completedAt); wrote = true; draw();
  }
  function moveLine(d) {
    const parent = curParent(), entry = store.peek(parent), c = current();
    if (!entry || !c) return;
    const vis = visible(entry), k = vis.findIndex((x) => x.id === c.id), target = vis[k + d];
    if (!target) return;
    store.move(c.id, parent, fullIndex(parent, target.id)); wrote = true;
    if (!isTree()) sel.length = ac + 1;
    draw();
  }
  async function indent() {
    const parent = curParent(), entry = store.peek(parent), c = current();
    if (!entry || !c) return;
    const vis = visible(entry), k = vis.findIndex((x) => x.id === c.id), prev = vis[k - 1];
    if (!prev) { showMsg("There's no line above to indent it under."); return; }
    try { await store.load(prev.id); } catch (x) { showMsg(x.message); return; }
    store.move(c.id, prev.id, store.peek(prev.id).truncated || store.peek(prev.id).children.length); wrote = true;
    if (isTree()) { expanded.add(prev.id); saveExp(); }
    else { sel[ac] = prev.id; sel[ac + 1] = c.id; sel.length = ac + 2; ac += 1; }
    draw();
  }
  async function outdent() {
    const c = current(); if (!c) return;
    if (isTree()) {
      const p = store.parentOf(c.id);
      if (!p || p === root) { showMsg(root === doc ? "It's already at the top level of the document." : "Zoom out (Shift+U) first to move it further out."); return; }
      const gp = store.parentOf(p); if (!gp) return;
      store.move(c.id, gp, fullIndex(gp, p) + 1); wrote = true;
      draw(); return;
    }
    if (ac === 0) { showMsg(root === doc ? "It's already at the top level of the document." : "Zoom out (Shift+U) first to move it further out."); return; }
    const gp = parentOf(ac - 1), parentLine = sel[ac - 1];
    store.move(c.id, gp, fullIndex(gp, parentLine) + 1); wrote = true;
    sel[ac - 1] = c.id; sel.length = ac; ac -= 1;
    draw();
  }
  function undo() {
    if (mode === "writer" && W()) { if (W().undoGroup()) return; W().flush(); }
    if (editing) finish();
    if (noteEditing) finishNote();
    const m = store.undo();
    showMsg(m || "Nothing to undo.");
    if (m) wrote = true;
    draw();
  }
  store.on((ev) => {
    if (ev.type === "files") { draw(); return; }                     // a file was attached, renamed or removed
    if (ev.type === "rebuilt") {                                     // undo of a delete: select the line built again
      if (isTree()) osel = ev.id; else { const p = store.parentOf(ev.id); const i = sel.indexOf(p); if (p === parentOf(ac)) sel[ac] = ev.id; else if (i >= 0) { sel[i + 1] = ev.id; sel.length = i + 2; ac = i + 1; } }
      return;
    }
    if (ev.type === "id") {                                          // a new line got its real id
      // rows drawn with the temporary id keep working (a redraw may reuse them as they are)
      for (const r of panel.querySelectorAll(`[data-id="${CSS.escape(ev.from)}"]`)) r.dataset.id = ev.to;
      sel = sel.map((x) => (x === ev.from ? ev.to : x));
      if (osel === ev.from) osel = ev.to;
      if (doc === ev.from || root === ev.from) { if (doc === ev.from) doc = ev.to; if (root === ev.from) root = ev.to; save(); }      // opened by the short id of a link
      if (openEmpty === ev.from) openEmpty = ev.to;
      // so do the open editors: what you type next is saved to the line, and the next new line goes in the right place
      for (const ed of [editing, noteEditing, pop]) if (ed) for (const k of ["id", "parentId", "afterId"]) if (ed[k] === ev.from) ed[k] = ev.to;
      if (expanded.delete(ev.from)) { expanded.add(ev.to); saveExp(); }
      if (colCache.has(ev.from)) colCache.delete(ev.from);
      if (!panel.hidden && !editing) draw();
    }
    if (ev.type === "saved" && pop) for (const f of [pop.name, pop.note]) if (f && f.sent != null) { f.base = f.sent; f.sent = null; }
    if (ev.type === "writeError") {
      // the outline is read again; what you are typing stays open (restoreEditor). Saves of it may have been dropped, so
      // it counts as not saved: leaving the line sends it again.
      const n = editing && !editing.pending && store.node(editing.id); if (n) n.name = editing.base;
      const m = noteEditing && store.node(noteEditing.id); if (m) m.note = noteEditing.base;
      if (pop && pop.ready && !pop.closing) popUnsaved(ev.lost);
      let open = 0;                                                  // text still open in an editor isn't lost
      const lost = ev.lost.filter((x) => { const o = stillOpen(x.id, x.field); if (o) open++; return !o; });
      showUnsaved(ev.error, lost, ev.others, open);
    }
  });
  // Text in an open editor that hasn't been handed to the store yet (a new line is only sent when you leave it).
  function unsavedText() {
    if (editing) {
      const v = editing.input.value; if (editing.pending) return !!v.trim();
      const n = store.node(editing.id); if (n && edit.retype(n.name, v) !== n.name) return true;
    }
    if (noteEditing) { const n = store.node(noteEditing.id), v = noteEditing.ta.value; if (n && (v.trim() ? edit.name(n.note || "", v) : "") !== (n.note || "")) return true; }
    if (pop && pop.ready && (pop.nameEd.get() !== pop.nameMd0 || (!pop.noNote && pop.noteEd.get() !== pop.noteMd0))) return true;
    if (pop && pop.lines && pop.lines.dirty()) return true;
    return !!(mode === "writer" && !panel.hidden && W() && W().unsaved());
  }
  window.addEventListener("beforeunload", (e) => { if (store.pending || unsavedText()) { e.preventDefault(); e.returnValue = ""; } });

  // After a redraw rebuilt the rows under an open editor, put the editor back (same text, same place).
  function restoreEditor() {
    if (!editing || editing.row.isConnected) return;
    if (!store.peek(root) || !store.peek(editing.parentId)) return;  // its list is still being read: a later draw puts it back
    const tree = editing.view !== "columns";
    if (editing.pending) {
      if (tree) {
        const inside = editing.parentId !== root;
        const anchor = (editing.afterId && oRowOf(editing.afterId)) || (inside ? oRowOf(editing.parentId) : null);
        if (inside && !anchor) { if (!oWaiting.size) lostEditor(); return; }
        placeNew(editing.row, anchor); editing.input.focus(); return;
      }
      // by its parent, not by column number: the columns may have changed
      const lists = [...colsEl.querySelectorAll(".olist")], col = lists.findIndex((x, i) => parentOf(i) === editing.parentId);
      if (col < 0) { lostEditor(); return; }
      let before = null;
      for (const c of store.peek(editing.parentId).children.slice(editing.index)) if ((before = rowOf(col, c.id))) break;
      editing.col = col;
      lists[col].insertBefore(editing.row, before || lists[col].querySelector(".oladd"));
      editing.input.focus(); return;
    }
    let row = null;
    if (tree) row = oRowOf(editing.id);
    else for (let i = 0; i < colsEl.children.length && !row; i++) if (parentOf(i) === editing.parentId && (row = rowOf(i, editing.id))) editing.col = i;
    if (!row) { if (!tree || !oWaiting.size) lostEditor(); return; }
    const old = editing.input, v = old.value, from = old.selectionStart, to = old.selectionEnd;
    editing.row = row; editing.input = editorFor(row, v);
    if (from != null) editing.input.setSelectionRange(from, to);
  }
  // The line being typed in isn't there any more (it was deleted elsewhere, or WorkFlowy refused it): hand the text back.
  function lostEditor() {
    const ed = editing; editing = null; clearTimeout(ed.timer);
    const v = ed.input.value.trim();
    if (v && (ed.pending || String(ed.id).startsWith("tmp-") || v !== edit.flat(ed.base).trim()))
      showUnsaved(null, [{ id: ed.id || "new-" + ++newSeq, field: "name", text: v }], 0, 0);
  }

  /* ---------- text that couldn't be saved ----------
     A bar of its own, not the board's error message: the board clears that one whenever it reads the week again, and this
     may hold the only copy of what you wrote. It stays until you dismiss it; more failures add to it. It shows the first
     two texts, shortened; Copy text copies all of them in full. */
  let unsaved = new Map(), unsavedOther = 0, unsavedWhy = "", unsavedEl = null, newSeq = 0;
  function stillOpen(id, field) {
    if (field === "name" && editing && editing.id === id) return true;
    if (String(id).startsWith("tmp-")) return false;                 // the line was never added, so an open box has nowhere to save to
    if (field === "note" && noteEditing && noteEditing.id === id) return true;
    if (pop && !pop.closing && store.realId(pop.id) === id) return true;
    const w = mode === "writer" && field === "name" && document.activeElement && document.activeElement.closest(".wblk");
    return !!w && w.dataset.id === id;
  }
  const plainText = (x) => (x.text != null ? x.text : x.field === "note" ? edit.text(x.value) : /<a\b/i.test(x.value) ? namemd.toMd(x.value) : render.plain(x.value)).trim();
  const cut = (t, n) => { t = t.replace(/\s+/g, " "); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
  function showUnsaved(error, items, others, open) {
    if (error) unsavedWhy = /failed to fetch|networkerror|load failed/i.test(error.message) ? "no connection" : cut(error.message, 120).replace(/[.\s]+$/, "");
    for (const x of items) {
      const t = plainText(x), k = x.id + "|" + x.field;
      if (t) { unsaved.delete(k); unsaved.set(k, t); } else others++;
    }
    unsavedOther += others;
    if (!unsavedEl) {
      unsavedEl = el("div", "olunsaved"); unsavedEl.setAttribute("role", "alert");
      const copy = el("button", "olunsc", "Copy text"), x = el("button", "", "Dismiss");
      copy.type = x.type = "button"; copy.title = "Copy everything that wasn't saved, in full";
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText([...unsaved.values()].join("\n")); copy.textContent = "Copied ✓"; }
        catch (e) { copy.textContent = "Couldn't copy"; }
        setTimeout(() => { copy.textContent = "Copy text"; }, 2000);
      });
      x.addEventListener("click", () => { unsaved = new Map(); unsavedOther = 0; unsavedWhy = ""; unsavedEl.hidden = true; });
      unsavedEl.append(el("span"), copy, x);
      document.body.append(unsavedEl);
    }
    const texts = [...unsaved.values()], total = texts.length + unsavedOther, rest = texts.length - 2;
    const list = texts.slice(0, 2).map((t) => "“" + cut(t, 60) + "”");
    if (rest > 0) list.push(rest + " more");
    if (texts.length && unsavedOther) list.push(unsavedOther + " other change" + (unsavedOther === 1 ? "" : "s"));
    const joined = list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
    const head = "Couldn't save to WorkFlowy" + (unsavedWhy ? ": " + unsavedWhy : "") + ".";
    const what = total === 1 ? (joined ? " Not saved: " + joined : " 1 change wasn't saved") + "." : total ? " " + total + " changes weren't saved" + (joined ? ": " + joined : "") + "." : "";
    unsavedEl.firstChild.textContent = head + what + (open ? " What you're typing is still open and is saved again when you leave it." : "");
    unsavedEl.querySelector(".olunsc").hidden = !texts.length;
    unsavedEl.hidden = false;
  }
  // The lists that must be read before the open editor can be put back: the first level and the way down to its line.
  function editorLists() {
    if (!editing) return [];
    if (!isTree()) return [...sel, editing.parentId];
    const up = new Map(oRows.map((r) => [r.id, r.parentId])), out = [];
    for (let p = editing.parentId; p && !out.includes(p); p = up.get(p)) out.push(p);
    return out;
  }

  /* ---------- Outline view ----------
     The document (from the line you zoomed into) as an indented tree. A fixed gutter on the left shows how many items each
     line holds (aligned, whatever the depth). ▸ / ▾ (or → / ←, Ctrl+↓ / Ctrl+↑) expand and
     collapse; what you expand is remembered in this browser. ↑ ↓ move through the visible lines; → on an expanded line
     goes to its first child, ← on a collapsed one goes to its parent. Editing, notes, Details and undo are the same as
     in Columns. */
  let oRows = [], oStamp = "", oWaiting = new Set();
  const oRowsAll_ = () => oRows;
  function oFlatten() {
    const rows = [], parts = [root, hideDone ? 1 : 0];
    const walk = (pid, depth, seen) => {
      const e = store.peek(pid);
      if (!e) { parts.push(pid + ":loading"); if (!oWaiting.has(pid)) { oWaiting.add(pid); store.load(pid).then(() => { oWaiting.delete(pid); draw(); }, () => oWaiting.delete(pid)); } rows.push({ loading: true, parentId: pid, depth }); return; }
      parts.push(pid + ":" + e.at + "." + (e.v || 0));
      for (const c of visible(e)) {
        if (rows.length >= 5000) return;
        const open = expanded.has(c.id) && hasKids(c) && !seen.has(c.id);
        rows.push({ id: c.id, depth, parentId: pid, open });
        parts.push(c.id + (open ? "+" : ""));
        if (open) walk(c.id, depth + 1, new Set([...seen, c.id]));    // a mirror loop never repeats a line
      }
      if (e.truncated) rows.push({ note: `Showing the first ${e.children.length} of ${e.truncated}.`, parentId: pid, depth });
    };
    walk(root, 0, new Set([root]));
    return { rows, stamp: parts.join("|") };
  }
  const cutShort = (id) => { const e = store.peek(id); return !!(e && e.truncated); };   // only the first 2000 lines are here, so "at the end" isn't
  function oRowEl(r) {
    if (r.note) { const m = el("div", "olmsg oload", r.note); m.style.paddingLeft = 70 + r.depth * 22 + "px"; return m; }
    if (r.loading) { const m = el("div", "olmsg oload", "Loading…"); m.style.paddingLeft = 70 + r.depth * 22 + "px"; return m; }
    const c = store.node(r.id);
    const row = el("div", "olrow oorow lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : "") + render.prio(c));
    row.dataset.id = c.id; row.id = "olo-" + c.id; row.setAttribute("role", "treeitem"); row.setAttribute("aria-level", String(r.depth + 1));
    row.dataset.depth = r.depth;
    // a fixed gutter on the left holds the item counts, so they line up whatever the depth; then the indent and the caret
    const cnt = el("span", "olcnt" + (r.open ? " open" : ""), hasKids(c) && c.childCount ? String(c.childCount) : "");
    if (cnt.textContent) cnt.title = c.childCount + (c.childCount === 1 ? " item inside" : " items inside");
    const tw = el("span", "oltw", hasKids(c) ? (r.open ? "▾" : "▸") : "");
    const ind = el("span", "olind"); ind.style.width = r.depth * 22 + "px"; ind.setAttribute("aria-hidden", "true");   // indent, drawn with guides
    if (hasKids(c)) { tw.setAttribute("aria-hidden", "true"); row.setAttribute("aria-expanded", String(r.open)); }
    const g = el("span", "olg", render.glyph(c)); g.setAttribute("aria-hidden", "true"); if (render.mirrorText(c)) g.title = render.mirrorText(c);
    const t = el("span", "olt");
    if (c.label && !render.plain(c.name).trim()) { t.textContent = c.label; row.classList.add("oltrow"); if (c.label === "Header") row.classList.add("olthead"); }
    else t.append(render.line(c));
    if (c.cellLabel) row.append(cnt, ind, tw, g, el("span", "olcl", c.cellLabel + ":"), t); else row.append(cnt, ind, tw, g, render.clip(c), t);
    { const f = render.files(c); if (f) row.append(f); }
    if (c.note) { const n = el("span", "olnote", "≡"); n.title = "Has a note"; row.append(n); }
    return row;
  }
  function oDraw(again) {
    const { rows, stamp } = oFlatten();
    const items = rows.filter((r) => r.id);                        // not the "Loading…" and "Showing the first…" rows
    if (!osel || !items.some((r) => r.id === osel)) {
      const keep = osel && store.node(osel) && oPath().length;          // selected line is inside a collapsed branch: open the way to it
      if (keep && !again && !rows.some((r) => r.loading)) { for (const id of oPath().slice(0, -1)) expanded.add(id); saveExp(); return oDraw(true); }
      if (!rows.some((r) => r.loading)) osel = items.length ? items[0].id : null;
    }
    oRows = items;
    if (mode === "manual") { mRender(rows, stamp); return; }
    if (stamp !== oStamp || !outEl.firstChild) {
      oStamp = stamp;
      const frag = document.createDocumentFragment();
      rows.forEach((r) => frag.append(oRowEl(r)));
      if (!rows.length) frag.append(el("div", "olmsg", emptyText()));
      if (edit && !cutShort(root)) { const add = el("button", "oladd", "+ Add a line"); add.type = "button"; add.title = "Add a line at the end"; frag.append(add); }
      outEl.replaceChildren(frag);
    }
    for (const r of outEl.querySelectorAll(".olrow.sel")) r.classList.remove("sel", "act");
    const r = osel && oRowOf(osel);
    if (r) {
      r.classList.add("sel", "act");
      outEl.setAttribute("aria-activedescendant", r.id || "");
      const or = outEl.getBoundingClientRect(), rr = r.getBoundingClientRect();
      if (rr.top < or.top || rr.bottom > or.bottom) r.scrollIntoView({ block: "nearest" });
    }
    restoreEditor();
  }
  const treeEl = () => (mode === "manual" ? manEl : outEl);
  function oRowOf(id) { return treeEl().querySelector(`.olrow[data-id="${CSS.escape(id)}"]`); }
  const treeMove = (d, abs) => (mode === "manual" ? mMove(d, abs) : oMove(d, abs));
  // The selected line's path from the first level (the line you zoomed into is not part of it) down to the line.
  function oPath() {
    const out = [];
    for (let id = osel, guard = 0; id && id !== root && guard < 200; guard++) { out.unshift(id); id = store.parentOf(id); if (!id) return []; }
    return out;
  }
  function oMove(delta, abs) {
    if (!oRows.length) return;
    let k = oRows.findIndex((r) => r.id === osel);
    k = abs != null ? (abs < 0 ? oRows.length - 1 : abs) : Math.max(0, Math.min(oRows.length - 1, (k < 0 ? 0 : k) + delta));
    osel = oRows[k].id; draw();
  }
  function oToggle(id, open) {
    const c = id && store.node(id); if (!c || !hasKids(c)) return false;
    const now = expanded.has(id);
    const want = open == null ? !now : open;
    if (want === now) return false;
    if (want) expanded.add(id); else expanded.delete(id);
    saveExp(); draw();
    return true;
  }
  async function oRight() {
    const c = current(); if (!c) return;
    if (hasKids(c)) {
      if (!expanded.has(c.id)) { oToggle(c.id, true); return; }
      try { await store.load(c.id); } catch (e) { return; }
      const first = visible(store.peek(c.id))[0]; if (first) { osel = first.id; draw(); }
      return;
    }
    if (edit) { expanded.add(c.id); saveExp(); oStartNew(c.id, null); }   // nothing inside: start its first line
  }
  function oLeft() {
    const c = current(); if (!c) return;
    if (hasKids(c) && expanded.has(c.id)) { oToggle(c.id, false); return; }
    const p = store.parentOf(c.id);
    if (p && p !== root) { osel = p; draw(); return; }
    if (root !== doc) oZoomOut();
  }
  // Shift+U (and ← at the top level): zoom out one level; the selection stays, and the way to it stays open.
  async function oZoomOut() {
    if (root === doc || root === TOP) { showMsg("Already at the top of the document."); return; }
    const e = store.peek(root);
    const parent = e && e.path.length ? e.path[e.path.length - 1].id : TOP;
    try { await store.load(parent); } catch (x) { showMsg(x.message); return; }
    expanded.add(root); saveExp();
    if (!osel) osel = root;
    root = parent;
    showMsg("Zoomed out to " + nameOf(root));
    crumbsEl.classList.remove("olflash"); void crumbsEl.offsetWidth; crumbsEl.classList.add("olflash");
    draw();
  }
  function placeNew(row, anchor) {
    if (mode === "manual") return mPlaceNew(row, anchor);
    // after the anchor and everything shown under it
    if (!anchor) { outEl.insertBefore(row, outEl.querySelector(".oladd")); return; }
    let last = anchor;
    const depth = (el) => Number(el.dataset.depth) || 0;
    const d = depth(anchor);
    if (row.dataset.first !== "1") for (let n = anchor.nextElementSibling; n && n.classList.contains("olrow") && depth(n) > d; n = n.nextElementSibling) last = n;
    last.after(row);
  }
  // A new line under parentId, after afterId (or as its first line). It exists only on screen until it has text.
  function oStartNew(parentId, afterId) {
    if (editing) finish();
    const entry = store.peek(parentId);
    if (!entry) { store.load(parentId).then(() => oStartNew(parentId, afterId), () => {}); return; }
    const after = afterId ? store.node(afterId) : null;
    const index = afterId ? fullIndex(parentId, afterId) + 1 : (parentId === root && !afterId ? entry.children.length : 0);
    const layout = goesOn(after);
    const anchorRow = afterId ? oRowOf(afterId) : parentId !== root ? oRowOf(parentId) : null;
    const depth = anchorRow ? (Number(anchorRow.dataset.depth) || 0) + (afterId ? 0 : 1) : 0;
    const row = el("div", "olrow olnew lm-" + layout + (mode === "manual" ? " mrow" : " oorow"));
    row.dataset.depth = depth;
    if (!afterId && parentId !== root) row.dataset.first = "1";
    const ind = el("span", "olind"); ind.style.width = depth * 22 + "px";
    if (mode === "manual") row.append(el("span", "olg", markFor(layout, false, afterId)), el("span", "olt"));
    else row.append(el("span", "olcnt", ""), ind, el("span", "oltw", ""), el("span", "olg", markFor(layout, false, afterId)), el("span", "olt"));
    placeNew(row, anchorRow);
    const msgs = treeEl().querySelectorAll(":scope > .olmsg");
    for (const m of msgs) m.remove();
    editing = { id: null, col: 0, row, pending: true, parentId, index, layout, view: mode, afterId, cleared: msgs.length > 0 };
    editing.input = editorFor(row, ""); editing.input.placeholder = NEW_HINT;
  }
  const emptyText = () => (store.peek(root) && store.peek(root).children.length ? "Only completed items here (hidden)." : "Nothing inside.");

  /* ---------- Manual columns ----------
     The same tree as the Outline view (same open branches, same selection), laid out left to right: each level is a
     260px column, and an open line's children start level with it in the next column, joined by a bracket. ⊕ / ⊖ (or
     → / ←, Ctrl+↓ / Ctrl+↑) open and close a branch. ↑ ↓ move within the same column, across branches, so open branches
     can be compared; → goes to the first child (opening the branch), ← to the parent. */
  let mStamp = "";
  function mRowEl(r) {
    const c = store.node(r.id);
    const row = el("div", "olrow mrow lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : "") + render.prio(c));
    row.dataset.id = c.id; row.id = "olm-" + c.id; row.dataset.depth = r.depth; row.setAttribute("role", "treeitem");
    const g = el("span", "olg", render.glyph(c)); g.setAttribute("aria-hidden", "true"); if (render.mirrorText(c)) g.title = render.mirrorText(c);
    const t = el("span", "olt");
    if (c.label && !render.plain(c.name).trim()) { t.textContent = c.label; row.classList.add("oltrow"); if (c.label === "Header") row.classList.add("olthead"); }
    else t.append(render.line(c));
    if (c.cellLabel) row.append(g, el("span", "olcl", c.cellLabel + ":"), t); else row.append(g, render.clip(c), t);
    { const f = render.files(c); if (f) row.append(f); }
    if (c.note) { const n = el("span", "olnote", "≡"); n.title = "Has a note"; row.append(n); }
    if (hasKids(c)) {
      const k = el("span", "mtw" + (r.open ? " open" : ""), r.open ? "⊖" : (c.childCount ? c.childCount + " ⊕" : "⊕"));
      k.title = r.open ? "Close this branch" : "Open this branch" + (c.childCount ? " (" + c.childCount + " inside)" : "");
      row.setAttribute("aria-expanded", String(r.open));
      row.append(k);
    }
    return row;
  }
  function mRender(rows, stamp) {
    if (stamp !== mStamp || !manEl.firstChild) {
      mStamp = stamp;
      const top = el("div", "mtree");
      const stack = [top];                                           // stack[d]: where lines at depth d go
      for (const r of rows) {
        const host = stack[r.depth] || stack[stack.length - 1];
        if (!r.id) { host.append(el("div", "olmsg", r.note || "Loading…")); continue; }
        const node = el("div", "mnode");
        node.append(mRowEl(r));
        host.append(node);
        stack.length = r.depth + 1;
        if (r.open) { const kids = el("div", "mkids"); node.append(kids); stack[r.depth + 1] = kids; }
      }
      if (!rows.length) top.append(el("div", "olmsg", emptyText()));
      const frag = document.createDocumentFragment();
      frag.append(top);
      if (edit && !cutShort(root)) { const add = el("button", "oladd", "+ Add a line"); add.type = "button"; add.title = "Add a line at the end"; frag.append(add); }
      manEl.replaceChildren(frag);
    }
    for (const r of manEl.querySelectorAll(".olrow.sel")) r.classList.remove("sel", "act");
    const r = osel && oRowOf(osel);
    if (r) {
      r.classList.add("sel", "act");
      manEl.setAttribute("aria-activedescendant", r.id);
      const mr = manEl.getBoundingClientRect(), rr = r.getBoundingClientRect();
      if (rr.top < mr.top || rr.bottom > mr.bottom || rr.left < mr.left || rr.right > mr.right) r.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    restoreEditor();
  }
  // ↑ ↓ in Manual columns: the line above / below in the same column (same depth), whichever open branch it is in.
  function mMove(delta, abs) {
    const cur = oRows.find((r) => r.id === osel);
    if (!cur) { if (oRows.length) { osel = oRows[0].id; draw(); } return; }
    const same = oRows.filter((r) => r.depth === cur.depth);
    let k = same.findIndex((r) => r.id === osel);
    k = abs != null ? (abs < 0 ? same.length - 1 : abs) : Math.max(0, Math.min(same.length - 1, k + delta));
    osel = same[k].id; draw();
  }
  async function mRight() {
    const c = current(); if (!c) return;
    if (hasKids(c)) {
      if (!expanded.has(c.id)) { expanded.add(c.id); saveExp(); }
      try { await store.load(c.id); } catch (e) { return; }
      const first = visible(store.peek(c.id))[0]; if (first) osel = first.id;
      draw(); return;
    }
    if (edit) { expanded.add(c.id); saveExp(); oStartNew(c.id, null); }   // nothing inside: start its first line
  }
  function mLeft() {
    const c = current(); if (!c) return;
    const p = store.parentOf(c.id);
    if (p && p !== root) { osel = p; draw(); return; }
    if (root !== doc) oZoomOut();
  }
  /* Expand all / Collapse all for one line's whole branch (Shift+E / Shift+C, Alt+click on ▸ or ⊕, or the buttons in
     Details). Expanding reads every line under it from the server's copy (no WorkFlowy requests), four at a time, and
     stops at 1,500 open lines so a huge branch can't hold the page up. */
  const EXPAND_MAX = 1500;
  let expandToken = 0;
  async function expandAll(id) {
    if (!isTree()) { showMsg("Opening a whole branch works in the Manual and Outline views (Shift+V)."); return; }
    if (mode === "writer") { showMsg("Everything is open in the Writer view."); return; }
    const top = id || osel; if (!top) return;
    const token = ++expandToken;
    let opened = 0, capped = false;
    const queue = [top], running = new Set();
    showMsg("Opening branch…");
    const one = async (nid) => {
      const n = store.node(nid);
      if (nid !== root && n && !hasKids(n)) return;
      let e; try { e = await store.load(nid); } catch (x) { return; }
      if (token !== expandToken) return;
      if (nid !== root) { expanded.add(nid); opened++; }
      for (const c of visible(e)) if (hasKids(c)) { if (opened + queue.length >= EXPAND_MAX) { capped = true; break; } queue.push(c.id); }
      if (opened % 100 === 0) { showMsg("Opening branch… " + opened + " lines"); draw(); }
    };
    while ((queue.length || running.size) && token === expandToken) {
      while (queue.length && running.size < 4) { const p = one(queue.shift()); running.add(p); p.finally(() => running.delete(p)); }
      await Promise.race(running);
    }
    if (token !== expandToken) return;
    saveExp();
    showMsg(capped ? `Opened ${opened} lines; the rest of the branch stays closed (limit ${EXPAND_MAX}).` : opened ? `Opened ${opened} line${opened === 1 ? "" : "s"} in this branch.` : "Nothing inside to open.");
    draw();
  }
  function collapseAll(id) {
    if (!isTree()) { showMsg("Closing a whole branch works in the Manual and Outline views (Shift+V)."); return; }
    if (mode === "writer") { showMsg("Everything is open in the Writer view."); return; }
    const top = id || osel; if (!top) return;
    expandToken++;                                                  // stop an expand that is still running
    let closed = 0;
    const walk = (nid) => {
      if (expanded.delete(nid)) closed++;
      const e = store.peek(nid);
      if (e) for (const c of e.children) if (expanded.has(c.id) || store.peek(c.id)) walk(c.id);
    };
    walk(top);
    // the selected line may now be hidden inside the closed branch: select the branch itself
    if (osel !== top && oPath().includes(top)) osel = top;
    saveExp();
    showMsg(closed ? `Closed ${closed} line${closed === 1 ? "" : "s"} in this branch.` : "Nothing inside to close.");
    draw();
  }

  // A new line in Manual columns: after the anchor's whole branch, or as the first line in the anchor's (new) column.
  function mPlaceNew(row, anchor) {
    const node = el("div", "mnode"); node.append(row);
    if (!anchor) { const top = manEl.querySelector(".mtree"); (top || manEl).append(node); return; }
    const anode = anchor.closest(".mnode");
    if (row.dataset.first === "1") {
      let kids = anode.querySelector(":scope > .mkids");
      if (!kids) { kids = el("div", "mkids"); anode.append(kids); }
      kids.prepend(node);
    } else anode.after(node);
  }

  // Switch views, keeping the document, the zoom and the selected line.
  function setMode(m) {
    if (!outEl || m === mode) return;
    if (mode === "writer" && W()) W().flush();
    if (editing) finish();
    if (noteEditing) finishNote();
    if (m !== "columns" && mode === "columns") {
      const c = current();
      osel = c ? c.id : osel;
      for (const id of sel.slice(0, ac)) expanded.add(id);              // the columns' path stays open in the tree
      saveExp();
    } else if (m === "columns") {
      const path = oPath();
      if (path.length) { sel = path; ac = path.length - 1; } else { sel = []; ac = 0; }
      openEmpty = null;
    }
    mode = m; lsSet("view", mode);
    if (m === "writer" && W()) W().reveal();                        // scroll the page to the line you were on
    colCache.clear(); oStamp = ""; mStamp = "";
    draw();
    focusList();
  }
  viewBtns.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.v)));
  if (manEl) {
    manEl.addEventListener("click", (e) => {
      clearTimeout(clickTimer);
      if (e.target.closest(".oladd")) { const last = visible(store.peek(root)).slice(-1)[0]; oStartNew(root, last ? last.id : null); return; }
      const r = e.target.closest(".olrow");
      if (!r || e.target.closest("a") || r.classList.contains("editing") || r.classList.contains("olnew")) return;
      if (e.target.closest(".mtw")) { osel = r.dataset.id; if (e.altKey) (expanded.has(r.dataset.id) ? collapseAll : expandAll)(r.dataset.id); else oToggle(r.dataset.id); return; }
      const again = edit && r.classList.contains("act");
      osel = r.dataset.id; draw();
      if (again) clickTimer = setTimeout(startEdit, 350);
    });
    manEl.addEventListener("dblclick", (e) => { clearTimeout(clickTimer); const r = e.target.closest(".olrow"); if (r && !r.classList.contains("editing") && !e.target.closest(".mtw")) { osel = r.dataset.id; focusHere(); } });
  }
  if (outEl) {
    outEl.addEventListener("click", (e) => {
      clearTimeout(clickTimer);
      if (e.target.closest(".oladd")) { const last = visible(store.peek(root)).slice(-1)[0]; oStartNew(root, last ? last.id : null); return; }
      const r = e.target.closest(".olrow");
      if (!r || e.target.closest("a") || r.classList.contains("editing") || r.classList.contains("olnew")) return;
      if (e.target.closest(".oltw")) { osel = r.dataset.id; if (e.altKey) (expanded.has(r.dataset.id) ? collapseAll : expandAll)(r.dataset.id); else oToggle(r.dataset.id); return; }
      const again = edit && r.classList.contains("act");
      osel = r.dataset.id; draw();
      if (again) clickTimer = setTimeout(startEdit, 350);
    });
    outEl.addEventListener("dblclick", (e) => { clearTimeout(clickTimer); const r = e.target.closest(".olrow"); if (r && !r.classList.contains("editing") && !e.target.closest(".oltw")) { osel = r.dataset.id; focusHere(); } });
  }

  /* ---------- open / close ---------- */
  function place() {
    const head = document.querySelector("header"), foot = document.getElementById("foot");
    panel.style.top = (head ? head.getBoundingClientRect().bottom : 0) + "px";
    panel.style.bottom = (foot ? foot.offsetHeight : 0) + "px";
    document.body.style.setProperty("--olfoot", panel.style.bottom);   // where the error message goes (page.html)
  }
  function open(restore) {
    if (!panel.hidden) return;
    panel.hidden = false; setSwitch(true); ssSet("open", true);
    place();
    store.invalidate();                                   // cheap: it's the server's copy, and other views may have changed things
    colCache.clear();
    if (restore && doc) { showDoc(); return; }            // back after a reload: same document, no question
    pick();
  }
  // The document couldn't be read (the server or the connection is down): keep the place and offer to try again.
  let retryBtn = null;
  function showRetry(e) {
    if (!e) { if (retryBtn && !retryBtn.hidden) { retryBtn.hidden = true; msgUntil = 0; } return; }
    if (undoBtn) undoBtn.hidden = true;
    statusEl.textContent = "Couldn't read the document: " + e.message; msgUntil = Infinity;
    if (!retryBtn) {
      retryBtn = document.createElement("button"); retryBtn.type = "button"; retryBtn.className = "olundo"; retryBtn.textContent = "Try again";
      retryBtn.addEventListener("click", () => { colCache.clear(); oStamp = ""; mStamp = ""; showDoc(); });
      statusEl.after(retryBtn);
    }
    retryBtn.hidden = false;
  }
  function showDoc() {
    pickEl.hidden = true; panel.classList.remove("picking");
    const gone = (e) => /doesn't know this item/.test(e.message);    // really not there, as opposed to: couldn't ask
    showRetry(null);
    store.load(root).then(draw, (e) => {
      if (!gone(e)) { showRetry(e); return; }
      root = doc; sel = []; ac = 0;
      store.load(doc).then(draw, (x) => { if (gone(x)) pick("That document isn't in your outline any more. Choose another."); else showRetry(x); });
    });
    draw();
    const list = colsEl.querySelectorAll(".olist")[ac]; if (list) list.focus({ preventScroll: true }); else panel.focus();
  }
  function close() {
    if (panel.hidden) return;
    const popDone = pop ? closePop(false) : null;                     // its children are saved a moment later
    if (mode === "writer" && W()) W().flush();
    if (editing) finish();
    if (noteEditing) finishNote();
    const boardAgain = () => {
      if (!wrote) return;                                                    // the week board under the panel may be out of date
      wrote = false;
      const refresh = () => { const b = document.getElementById("refresh"); if (b) b.click(); };
      if (store.pending) { const off = store.on((ev) => { if (ev.type === "saved") { off(); refresh(); } }); } else refresh();
    };
    if (popDone) popDone.then(boardAgain, boardAgain); else boardAgain();
    panel.hidden = true; setSwitch(false); ssSet("open", false);
    restorePrev();
    (boardBtn || btn).focus();
  }

  /* ---------- the document picker ---------- */
  let opts = [], hi = 0, pickToken = 0, pickTimer = null;
  function pick(message) {
    pickEl.hidden = false; panel.classList.add("picking");
    pickQ.value = ""; pickMsg.textContent = message || "";
    $("olPickCancel").hidden = !doc;
    fillPick();
    pickQ.focus();
  }
  function cancelPick() { if (doc) showDoc(); else close(); }
  async function choose(id) {
    ssSet("prev", null);                                            // a document you chose yourself: no going back to the one before an Inbox / Pages visit
    pickMsg.textContent = "Opening…";
    let e;
    try { e = await store.load(id); } catch (x) { pickMsg.textContent = "Couldn't open it: " + x.message; return; }
    doc = e.id; root = doc; sel = []; ac = 0;
    const name = e.id === TOP ? "Home" : render.plain(e.name) || "(empty)";
    recent = [{ id: doc, name }, ...recent.filter((d) => d.id !== doc)].slice(0, 8);
    lsSet("recent", recent);
    save();
    showDoc();
  }
  function optionEl(o, k) {
    const r = document.createElement("div");
    r.className = "olpk"; r.id = "olpk-" + k; r.setAttribute("role", "option"); r.dataset.k = k;
    const t = document.createElement("span"); t.className = "olpkt"; t.textContent = o.name || "(empty)";
    r.append(t);
    if (o.sub) { const s = document.createElement("span"); s.className = "olpks"; s.textContent = o.sub; r.append(s); }
    return r;
  }
  function showOpts(groups) {
    pickList.replaceChildren(); opts = [];
    for (const g of groups) {
      if (!g.items.length) continue;
      const h = document.createElement("div"); h.className = "olpkh"; h.textContent = g.title; h.setAttribute("role", "presentation");
      pickList.append(h);
      for (const o of g.items) { pickList.append(optionEl(o, opts.length)); opts.push(o); }
    }
    hi = Math.min(hi, Math.max(0, opts.length - 1));
    markPick();
  }
  function markPick() {
    for (const r of pickList.querySelectorAll(".olpk")) r.classList.toggle("hi", Number(r.dataset.k) === hi);
    const r = pickList.querySelector("#olpk-" + hi);
    if (r) { pickQ.setAttribute("aria-activedescendant", r.id); r.scrollIntoView({ block: "nearest" }); } else pickQ.removeAttribute("aria-activedescendant");
  }
  async function fillPick() {
    const q = pickQ.value.trim(), token = ++pickToken;
    hi = 0;
    if (!q) {
      const groups = [{ title: "Recent", items: recent.map((d) => ({ id: d.id, name: d.name, sub: d.id === doc ? "Last opened" : "" })) }];
      showOpts(groups);
      try {
        const top = await store.load(TOP);
        if (token !== pickToken) return;
        groups.push({ title: "Top level of your outline", items: [
          { id: TOP, name: "Home", sub: "Your whole outline" },
          ...visible(top).filter((c) => c.childCount !== 0).map((c) => ({ id: c.id, name: render.plain(c.name), sub: c.childCount ? c.childCount + " inside" : "" })),
        ] });
        showOpts(groups);
      } catch (e) { if (token === pickToken) pickMsg.textContent = "Couldn't read your outline: " + e.message; }
      return;
    }
    const linkId = /workflowy\.com|^[0-9a-f]{12}$|^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(q) && typeof parseNodeLink === "function" ? parseNodeLink(q) : "";
    if (linkId) { showOpts([{ title: "From the link", items: [{ id: linkId, name: "Open this node", sub: linkId }] }]); return; }
    pickMsg.textContent = "Searching…";
    try {
      const r = await api("/search?limit=40&notes=0&done=0&q=" + encodeURIComponent(q));
      if (token !== pickToken) return;
      pickMsg.textContent = r.total > r.hits.length ? `Showing ${r.hits.length} of ${r.total} matches. Type more to narrow it down.` : r.total ? "" : "Nothing matches.";
      showOpts([{ title: "Matches", items: r.hits.map((h) => ({ id: h.id, name: render.plain(h.name), sub: h.path.map((x) => render.plain(x)).join(" › ") || "Top level" })) }]);
    } catch (e) { if (token === pickToken) pickMsg.textContent = "Search failed: " + e.message; }
  }
  pickQ.addEventListener("input", () => { clearTimeout(pickTimer); pickTimer = setTimeout(fillPick, 180); });
  pickQ.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (opts.length) { hi = (hi + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length; markPick(); } }
    else if (e.key === "Enter") { e.preventDefault(); if (opts[hi]) choose(opts[hi].id); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelPick(); }
  });
  pickList.addEventListener("mousemove", (e) => { const r = e.target.closest(".olpk"); if (r && Number(r.dataset.k) !== hi) { hi = Number(r.dataset.k); markPick(); } });
  pickList.addEventListener("click", (e) => { const r = e.target.closest(".olpk"); if (r && opts[Number(r.dataset.k)]) choose(opts[Number(r.dataset.k)].id); });
  $("olPickCancel").addEventListener("click", cancelPick);
  docBtn.addEventListener("click", () => pick());

  /* Board | Document, and Ctrl+`: switch between the week board and Document view. Going to the document opens
     the one you had (where you left it); going back refreshes the board only if something was changed here. */
  const boardBtn = $("olBoardBtn");
  function setSwitch(docOpen) {
    btn.setAttribute("aria-pressed", String(docOpen));
    if (boardBtn) boardBtn.setAttribute("aria-pressed", String(!docOpen));
  }
  function toggleView() { if (panel.hidden) open(true); else close(); }
  btn.addEventListener("click", () => { if (panel.hidden) open(true); });
  if (boardBtn) boardBtn.addEventListener("click", () => { if (!panel.hidden) close(); });
  window.addEventListener("keydown", (e) => {
    // Ctrl+` (the key left of 1): works everywhere, typing or not; nothing on the board, here or in the browser uses it
    if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || !(e.code === "Backquote" || e.key === "`")) return;
    if (!enabled) return;                                          // Document view is turned off in Settings
    if (document.querySelector(".modal:not([hidden])")) return;
    if (dlg && !dlg.hidden) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toggleView();
  }, true);
  $("olClose").addEventListener("click", close);
  const refreshOutline = async () => {
    showMsg("Refreshing…"); colCache.clear();
    try { await store.refreshAll(); } catch (e) { showMsg("Couldn't refresh: " + e.message); return; }
    draw();
  };
  $("olRefresh").addEventListener("click", refreshOutline);
  if (look2) {                                                      // one row: the document, the views, the path; and the top bar's ↻ refreshes both the board and the outline
    $("olViewSw").after(crumbRow);
    const b = document.getElementById("refresh"); if (b) b.addEventListener("click", (e) => { if (e.isTrusted && !panel.hidden && pickEl.hidden) refreshOutline(); });      // a real click: the board also presses it by itself
  }
  if (hideDoneEl) hideDoneEl.addEventListener("change", () => { hideDone = hideDoneEl.checked; lsSet("hideDone", hideDone); draw(); });
  if (detailsEl) detailsEl.addEventListener("change", () => {
    showDetails = detailsEl.checked; lsSet("details", showDetails);
    panel.classList.toggle("nodetail", !showDetails);              // before measuring: the columns get the pane's space at once
    draw();
  });
  window.addEventListener("resize", () => { if (!panel.hidden) { place(); draw(); } });
  store.on((ev) => { if (ev.type === "invalidated" && !panel.hidden && doc && pickEl.hidden) {
    colCache.clear();
    const more = [...new Set(editorLists())].filter((id) => id && id !== root && !String(id).startsWith("tmp-"));
    Promise.all([store.load(root), ...more.map((id) => store.load(id).catch(() => null))]).then(draw, () => {});
  } });
  setInterval(() => { if (!panel.hidden) drawStatus(); }, 30000);

  colsEl.addEventListener("click", (e) => {
    clearTimeout(clickTimer);                                       // any other click cancels a pending click-to-edit
    const add = e.target.closest(".oladd");
    if (add) {
      const col = [...colsEl.querySelectorAll(".olist")].indexOf(add.closest(".olist"));   // where it is now: zooming moves columns that are already drawn
      if (col < 0) return;
      if (editing) finish(true);
      const into = parentOf(col);
      if (into !== root && !hasKids(store.node(into))) openEmpty = into;   // an empty column stays open for its first line
      ac = col; sel.length = Math.min(sel.length, col + 1); startNew(col, null); return;
    }
    const r = e.target.closest(".olrow");
    if (!r || e.target.closest("a") || r.classList.contains("editing") || r.classList.contains("olnew")) return;
    const again = edit && r.classList.contains("act");
    if (editing) finish(true);
    selectRow(r);
    clearTimeout(clickTimer);
    if (again) clickTimer = setTimeout(startEdit, 350);              // a second, slower click on the selected line edits it
  });
  colsEl.addEventListener("dblclick", (e) => { clearTimeout(clickTimer); const r = e.target.closest(".olrow"); if (r && !r.classList.contains("editing")) { selectRow(r); focusHere(); } });

  // Keys: captured while the panel is open so the board's own shortcuts (I, N, B…) don't fire underneath it.
  window.addEventListener("keydown", (e) => {
    if (panel.hidden || e.defaultPrevented) return;
    clearTimeout(clickTimer);                                       // a key press cancels a pending click-to-edit
    if (document.querySelector(".modal:not([hidden])")) return;      // the board's search or settings is on top
    if (dlg && !dlg.hidden) return;                                  // "Delete …?" handles its own keys
    if (verDlg && !verDlg.hidden) return;                            // so does the list of changes
    if (!keysDlg.hidden) return;                                     // so does the Keyboard shortcuts list
    if (pop) return;                                                  // so does the editor popup
    if (!pickEl.hidden) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); cancelPick(); } else if (e.target !== pickQ && e.key.length === 1 && !e.ctrlKey && !e.metaKey) pickQ.focus(); return; }
    if (keysKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); keysOpen(); return; }   // ? or Ctrl+/: the Keyboard shortcuts list (before type-to-jump takes "?")
    const t = e.target;
    if (dayPopShown()) {                                             // the day pop-up is on top: Esc closes it, its keys are its own
      if (e.key === "Escape" && !(t && t.closest && t.closest(".movepop"))) { e.preventDefault(); e.stopImmediatePropagation(); window.closeDayPop(); dayBtn.focus(); return; }
      if (t && t.closest && t.closest("#dayPop, .movepop")) return;
    }
    if (sendDlg && !sendDlg.hidden) return;                          // "Send … to a day" handles its own keys
    if (!expMenu.hidden) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); expOpen(false); expBtn.focus(); } return; }   // the Export menu
    // typing in a text box is left alone; a checkbox or button inside the panel doesn't swallow the panel's keys
    const typing = t && t.closest && t.closest("input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]:not([contenteditable='false'])");
    if (typing && mode === "writer" && e.code === "KeyT" && e.altKey && e.shiftKey && t.closest(".wtx")) { e.preventDefault(); e.stopImmediatePropagation(); const r = t.closest(".wblk"); W().flush(); if (r.dataset.id) { osel = r.dataset.id; typeMenu(r); } return; }
    if (typing) { if (e.key === "Escape" && panel.contains(t)) { t.blur(); e.preventDefault(); } return; }
    if (t && t.matches && t.matches("input[type=checkbox]") && e.key === " ") return;   // Space still ticks it
    if (crumbMenu && crumbMenu.m.contains(t)) return;
    if (t && t.closest && t.closest("[role=separator]")) return;    // a resize handle uses ← → itself                 // the "…" menu handles its own keys
    if (edit && !(e.key === "Enter" && t && t.closest && t.closest("button, a"))) {   // Enter on a button presses it
      const mod = e.ctrlKey || e.metaKey;
      const ed = {
        F2: !mod && startEdit,
        Enter: !mod && (e.shiftKey ? startNoteEdit : () => newLineAfter(isTree() ? osel : sel[ac])),
        Tab: !mod && (() => (e.shiftKey ? outdent() : indent())),
      }[e.key] || (mod && e.key === "Enter" && toggleDone)
        || (e.code === "KeyT" && e.altKey && e.shiftKey && !mod && (() => { const r = panel.querySelector(".olrow.sel.act, .olrow.act, .wblk.wsel"); typeMenu(r ? r : detailEl); }))
        || (mod && e.shiftKey && e.key === "ArrowUp" && (() => moveLine(-1)))
        || (mod && e.shiftKey && e.key === "ArrowDown" && (() => moveLine(1)))
        || (mod && !e.shiftKey && (e.key === "z" || e.key === "Z") && undo)
        || (((e.shiftKey && !mod && !e.altKey && e.key === "Delete") || (mod && e.shiftKey && e.key === "Backspace")) && (() => deleteLine()))
        || (isTree() && mod && !e.shiftKey && e.key === "ArrowDown" && (() => oToggle(osel, true)))
        || (isTree() && mod && !e.shiftKey && e.key === "ArrowUp" && (() => oToggle(osel, false)));
      if (ed) { e.preventDefault(); e.stopImmediatePropagation(); ed(); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const act = (mode === "writer" ? {
      ArrowDown: () => W() && W().move(1), ArrowUp: () => W() && W().move(-1), Home: () => W() && W().move(0, 0), End: () => W() && W().move(0, -1),
      PageDown: () => W() && W().move(10), PageUp: () => W() && W().move(-10),
      ArrowRight: startEdit, ArrowLeft: () => {}, Backspace: () => {},
      Escape: close,
    } : mode === "manual" ? {
      ArrowDown: () => mMove(1), ArrowUp: () => mMove(-1), Home: () => mMove(0, 0), End: () => mMove(0, -1),
      PageDown: () => mMove(10), PageUp: () => mMove(-10),
      ArrowRight: mRight, ArrowLeft: mLeft, Backspace: mLeft,
      Escape: close,
    } : mode === "outline" ? {
      ArrowDown: () => oMove(1), ArrowUp: () => oMove(-1), Home: () => oMove(0, 0), End: () => oMove(0, -1),
      PageDown: () => oMove(10), PageUp: () => oMove(-10),
      ArrowRight: oRight, ArrowLeft: oLeft, Backspace: oLeft,
      Escape: close,
    } : {
      ArrowDown: () => move(1), ArrowUp: () => move(-1), Home: () => move(0, 0), End: () => move(0, -1),
      PageDown: () => move(10), PageUp: () => move(-10),
      ArrowRight: into, ArrowLeft: out, Backspace: out,
      Escape: close,
    })[k];
    if (act) { e.preventDefault(); e.stopImmediatePropagation(); act(); return; }
    if (k.length === 1 && !(t && t.closest && t.closest("button, a") && k === " ")) {
      e.preventDefault(); e.stopImmediatePropagation();
      const c = current();
      // Shift+letter is a command, by the physical key, so Caps Lock doesn't turn it into type-to-jump. Plain letters jump.
      // Some keyboards (remote desktop, keyboard tools, other layouts) send no physical key code, so fall back to the letter itself.
      const letter = /^Key[A-Z]$/.test(e.code || "") ? e.code.slice(3) : k.toUpperCase();
      const cmd = e.shiftKey && "FUODVECTS".includes(letter) && letter.length === 1 ? letter : null;
      if (cmd === "T") { peekDay(); return; }
      if (cmd === "S") { sendLine(); return; }
      if (cmd === "E") { expandAll(); return; }
      if (cmd === "C") { collapseAll(); return; }
      if (cmd === "V") { setMode({ columns: "manual", manual: "outline", outline: "writer", writer: "columns" }[mode]); return; }   // Auto → Manual → Outline → Writer
      if (cmd === "F") { focusHere(); return; }
      if (cmd === "U") { up(); return; }
      if (cmd === "O") { if (standalone()) showMsg("This board keeps its outline on this computer, so there's no WorkFlowy to open."); else if (c) window.open(render.link(c.id), "_blank", "noopener"); return; }
      if (cmd === "D") { pick(); return; }
      if (k !== " ") typeAhead(k);
    }
  }, true);

  /* The day's tasks from Document view (the board's day pop-up, on top of the document) and sending a line to a day.
     Both use the board's own functions, so what you add or tick is on the board at once. */
  const DAY_NAME = /^\s*<time\b(?=[^>]*\bstartYear="(\d{4})")(?=[^>]*\bstartMonth="(\d{1,2})")(?=[^>]*\bstartDay="(\d{1,2})")(?![^>]*\bstartHour=)/i;
  const pad2 = (n) => String(n).padStart(2, "0");
  const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayK = () => dateKey(new Date());
  const keyDate = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const dayName = (k) => keyDate(k).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  // a line and the lines it is in, innermost first (from the lists that are loaded, then from the outermost one's path)
  function lineage(id) {
    const out = [], seen = new Set();
    for (let x = id; x && x !== TOP && !seen.has(x);) {
      seen.add(x);
      const n = store.node(x); if (n) out.push(n);
      const p = store.parentOf(x); if (p) { x = p; continue; }
      const e = store.peek(x); if (e) for (const a of e.path.slice().reverse()) out.push(store.node(a.id) || a);
      break;
    }
    return out;
  }
  // the line itself, or the line it's in, when it is a day page in the calendar
  function dayOfLine(n) {
    for (const x of n ? lineage(n.id) : []) {
      const m = DAY_NAME.exec(x.name || "");
      if (m) return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
    }
    return null;
  }
  const dayBtn = $("olDayBtn");
  const dayPopShown = () => { const p = $("dayPop"); return !!(p && !p.hidden); };
  async function peekDay() {
    if (typeof window.showDayPop !== "function") { showMsg("Peeking at a day needs the newer board page (index.html)."); return; }
    if (dayPopShown()) { window.closeDayPop(); dayBtn.setAttribute("aria-expanded", "false"); return; }
    const k = dayOfLine(current()) || todayK();
    const r = dayBtn.getBoundingClientRect();
    if (await window.showDayPop(k, { left: r.right - 300, top: r.bottom + 6 })) dayBtn.setAttribute("aria-expanded", "true");
  }
  dayBtn.addEventListener("click", peekDay);
  new MutationObserver(() => { if (!dayPopShown()) dayBtn.setAttribute("aria-expanded", "false"); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("weekboard:show-board", () => { if (!panel.hidden) close(); });   // "Show this week on the board"

  // Writes made from the day pop-up or by "Send to a day" go to day pages; unless the open document is the calendar
  // (or inside it), they can't change it, so the board's "something changed" message is ignored for them.
  let sentAt = 0;
  const docHasDays = () => { if (lineage(root).some((x) => DAY_NAME.test(x.name || ""))) return true;
    const kids = (store.peek(root) || {}).children || []; return kids.some((c) => /^\s*\d{4}\s*$/.test((c.name || "").replace(/<[^>]*>/g, "")) || DAY_NAME.test(c.name || "")); };
  store.quiet = () => (dayPopShown() || Date.now() - sentAt < 3000) && !docHasDays();
  let sendDlg = null;
  function sendLine() {
    const c = current();
    if (!c) { showMsg("Select a line first."); return; }
    if (typeof window.call !== "function") { showMsg("Sending a line needs the board."); return; }
    const text = (namemd.toMd(c.name || "") || "").trim();
    if (!text) { showMsg("That line is empty."); return; }
    if (!sendDlg) {
      sendDlg = document.createElement("div"); sendDlg.className = "oldlg olsend"; sendDlg.setAttribute("role", "dialog"); sendDlg.setAttribute("aria-modal", "true");
      sendDlg.innerHTML = '<div class="oldlgbox"><p class="oldlgq"></p><p class="oldlgd">It becomes a task on that day, with a link back to this line. The line itself doesn\'t change.</p>' +
        '<div class="oldlgb"><button type="button" data-d="0">Today</button><button type="button" data-d="1">Tomorrow</button><button type="button" data-d="mon">Next Monday</button>' +
        '<span class="olsenddate"><input type="date" aria-label="Another day"><button type="button" class="olsendgo">Add</button></span></div>' +
        '<div class="oldlgb" style="margin-top:10px"><button type="button" class="oldlgno">Cancel</button></div></div>';
      panel.append(sendDlg);
    }
    sendDlg.querySelector(".oldlgq").textContent = `Send \u201c${plainOf(c.name)}\u201d to a day`;
    const dateIn = sendDlg.querySelector("input[type=date]");
    dateIn.value = todayK();
    sendDlg.hidden = false;
    sendDlg.querySelector('[data-d="0"]').focus();
    const end = () => { sendDlg.hidden = true; sendDlg.onclick = null; sendDlg.onkeydown = null; };
    const go = (k) => { end(); if (k) sendTo(c, text, k); };
    sendDlg.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); end(); }
      else if (e.key === "Enter" && e.target === dateIn) { e.preventDefault(); go(dateIn.value); }
    };
    sendDlg.onclick = (e) => {
      if (e.target === sendDlg || e.target.closest(".oldlgno")) return end();
      if (e.target.closest(".olsendgo")) return go(dateIn.value);
      const b = e.target.closest("[data-d]"); if (!b) return;
      const d = new Date(); d.setHours(0, 0, 0, 0);
      if (b.dataset.d === "mon") d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7)); else d.setDate(d.getDate() + Number(b.dataset.d));
      go(dateKey(d));
    };
  }
  const plainOf = (html) => { const t = document.createElement("template"); t.innerHTML = html || ""; const s = t.content.textContent.trim(); return s.length > 60 ? s.slice(0, 59) + "\u2026" : s || "(empty)"; };
  async function sendTo(c, text, k) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) { showMsg("Choose a day."); return; }
    showMsg("Adding to " + dayName(k) + "\u2026");
    sentAt = Date.now();
    try {
      // the link back goes in the task's note, so the name stays plain text (safe to edit on the board); the board shows a ↗ for it
      await window.call("POST", "/nodes", { parent_id: k, name: `- [ ] ${text}`, note: render.link(c.id), position: "bottom" });
    } catch (e) { showMsg("Couldn't add it: " + e.message); return; }
    sentAt = Date.now();
    showMsg("Added to " + dayName(k) + ". Shift+T shows the day.");
    try {
      if (typeof window.loadDay === "function") await window.loadDay(k);
      if (typeof window.render === "function") window.render();
      if (dayPopShown() && typeof window.renderDayPop === "function") window.renderDayPop(false);
    } catch (e) { /* the board catches up on its next refresh */ }
  }

  /* Keyboard shortcuts: the strip of hints at the bottom is hidden behind ⌨ Keyboard shortcuts (or ? / Ctrl+/), which opens
     them as a list for the view you're in. "Show them at the bottom" brings the strip back (kept per browser). */
  const keysDlg = document.createElement("div");
  keysDlg.className = "olkeysdlg"; keysDlg.hidden = true;
  keysDlg.innerHTML = `<div class="olkd-box" role="dialog" aria-modal="true" aria-labelledby="olKdTitle"><div class="olkd-head"><h3 id="olKdTitle">Keyboard shortcuts</h3><span class="olkd-view"></span><button type="button" class="olkd-x" title="Close (Esc)" aria-label="Close (Esc)">&#10005;</button></div><div class="olkd-list"></div><div class="olkd-foot"><label><input type="checkbox" class="olkd-strip"> Also show them at the bottom of Document view</label><span style="margin-left:auto">Press <kbd>?</kbd> or <kbd>Ctrl</kbd>+<kbd>/</kbd> to open this</span></div></div>`;
  document.body.appendChild(keysDlg);
  const VIEW_NAMES = { cols: "Columns", outline: "Outline", manual: "Manual columns", writer: "Writer" };
  let keysBack = null;
  const keysOpen = () => {
    const which = panel.classList.contains("writer") ? "wri" : panel.classList.contains("outline") ? "out" : panel.classList.contains("manual") ? "man" : "cols";
    const src = panel.querySelector(".olkeys-" + which);
    const list = keysDlg.querySelector(".olkd-list"); list.replaceChildren();
    for (const part of (src ? src.innerHTML : "").split(/\s+·\s+/)) {              // "<kbd>F2</kbd> edit" -> keys | what it does
      const tmp = document.createElement("div"); tmp.innerHTML = part;
      const k = document.createElement("span"); k.className = "olkd-k";
      const d = document.createElement("span");
      const nodes = [...tmp.childNodes]; let last = -1;
      nodes.forEach((n, i) => { if (n.nodeName === "KBD") last = i; });
      if (last < 0) d.append(...nodes);
      else {
        nodes.slice(0, last + 1).forEach((n) => k.appendChild(n));
        const rest = nodes.slice(last + 1); d.append(...rest);
        if (d.firstChild && d.firstChild.nodeType === 3) d.firstChild.textContent = d.firstChild.textContent.replace(/^\s+/, "");
      }
      if (!k.textContent.trim() && !d.textContent.trim()) continue;
      list.append(k, d);
    }
    keysDlg.querySelector(".olkd-view").textContent = (VIEW_NAMES[{ wri: "writer", out: "outline", man: "manual", cols: "cols" }[which]] || "") + " view";
    keysDlg.querySelector(".olkd-strip").checked = panel.classList.contains("keystrip");
    keysBack = document.activeElement;
    keysDlg.hidden = false; keysDlg.querySelector(".olkd-x").focus();
  };
  const keysClose = () => { if (keysDlg.hidden) return; keysDlg.hidden = true; if (keysBack && keysBack.isConnected) keysBack.focus(); keysBack = null; };
  panel.classList.toggle("keystrip", !!lsGet("keystrip", false));
  $("olKeysBtn").addEventListener("click", keysOpen);
  keysDlg.querySelector(".olkd-x").addEventListener("click", keysClose);
  keysDlg.addEventListener("mousedown", (e) => { if (e.target === keysDlg) keysClose(); });
  keysDlg.querySelector(".olkd-strip").addEventListener("change", (e) => { panel.classList.toggle("keystrip", e.target.checked); lsSet("keystrip", e.target.checked); });
  function keysKey(e) {                                       // ? (not while typing) or Ctrl+/ (anywhere, Writer included)
    if (panel.hidden || panel.classList.contains("picking")) return false;
    if (e.key === "/" && (e.ctrlKey || e.metaKey) && !e.altKey) return true;
    const t = e.target, typing = t && (t.isContentEditable || (t.closest && t.closest("input, textarea, select")));
    return e.key === "?" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
  }
  window.addEventListener("keydown", (e) => {                  // while the list is open it takes Esc; the main handler below opens it
    if (!keysDlg.hidden) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); keysClose(); } else if (e.key !== "Tab") e.stopImmediatePropagation(); return; }
    if (keysKey(e) && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopImmediatePropagation(); keysOpen(); }   // Ctrl+/ also when a text box has focus
  }, true);

  /* Export ▾: this document, the selected line or the whole outline, in the Export window (export.js). */
  const expBtn = $("olExpBtn"), expMenu = $("olExpMenu");
  const expOpen = (on) => { expMenu.hidden = !on; expBtn.setAttribute("aria-expanded", on ? "true" : "false"); if (on) expMenu.querySelector("button").focus(); };
  expBtn.addEventListener("click", () => expOpen(expMenu.hidden));
  document.addEventListener("mousedown", (e) => { if (!expMenu.hidden && !e.target.closest(".olexp")) expOpen(false); });
  expMenu.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); expOpen(false); expBtn.focus(); } });
  expMenu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-exp]"); if (!b) return;
    expOpen(false);
    const what = b.dataset.exp, c = current();
    if (what === "line" && !c) { showMsg("Select a line first."); return; }
    if (what === "doc" && !root) { showMsg("Choose a document first."); return; }
    ol.exporter.open({ root: what === "all" || (what === "doc" && root === TOP_ID) ? null : what === "line" ? c.id : root, self: what === "line", view: mode });
  });

  /* Internals the Writer view (writer.js) builds on: the same document, zoom, selected line, Details and editing commands. */
  ol._dv = {
    get mode() { return mode; }, get root() { return root; }, get doc() { return doc; },
    get osel() { return osel; }, set osel(v) { osel = v; },
    get hideDone() { return hideDone; }, get open() { return !panel.hidden && !!doc && pickEl.hidden; },
    store, render, edit, el, nameOf, shortName, visible, hasKids, showMsg, draw, current, fullIndex,
    side: () => { drawCrumbs(); drawDetail(); save(); },
    startNoteEdit, focusHere, indent, outdent, moveLine, toggleDone, deleteLine, showUndo, confirmDelete, goTo: (id) => goTo(id),
    wrote: () => { wrote = true; },
    writer: null,
  };
  /* Inbox and Pages in Document view (Settings > Document view). The board's Inbox and Pages buttons (and I / N) open that
     node as the document, in the chosen view; the document you had is kept in sessionStorage ("prev") and put back when
     you go back to the board. Shift+click / Shift+I / Shift+N open the other way. */
  function visit(id, view) {
    if (!ssGet("prev", null)) ssSet("prev", { doc, root, sel, ac, osel, mode });
    if (mode === "writer" && W() && !panel.hidden) W().flush();
    if (editing) finish();
    if (noteEditing) finishNote();
    doc = id; root = id; sel = []; ac = 0; osel = null; openEmpty = null;
    if (view !== "last" && outEl && view !== mode) { mode = view; lsSet("view", mode); }
    save(); colCache.clear(); oStamp = ""; mStamp = "";
    if (panel.hidden) open(true); else showDoc();
    if (mode === "writer" && W()) setTimeout(() => { const w = W(); if (w) w.reveal(); }, 0);
  }
  function restorePrev() {
    const p = ssGet("prev", null);
    if (!p) return;
    ssSet("prev", null);
    doc = p.doc; root = p.root || p.doc; sel = Array.isArray(p.sel) ? p.sel : []; ac = p.ac || 0; osel = p.osel || null;
    if (p.mode && p.mode !== mode && outEl) { mode = p.mode; lsSet("view", mode); }
    save(); colCache.clear(); oStamp = ""; mStamp = "";
  }
  const boardInbox = typeof window.openInbox === "function" ? window.openInbox : null;
  const boardNotes = typeof window.openNotes === "function" ? window.openNotes : null;
  const inboxWhere = () => { try { return typeof inboxNode !== "undefined" && inboxNode && inboxNode.id ? inboxNode : null; } catch (e) { return null; } };
  const pagesWhere = () => { try { return typeof notesWhere === "function" ? notesWhere() : null; } catch (e) { return null; } };
  let prefs = { inboxInDoc: false, inboxView: "outline", pagesInDoc: false, groupsInDoc: false, notePopup: true };
  function openInboxHere(other) {
    const where = inboxWhere();
    if (where && enabled && prefs.inboxInDoc !== !!other) return visit(where.id, prefs.inboxView || "outline");
    if (boardInbox) boardInbox();
  }
  function openPagesHere(other) {
    const where = pagesWhere();
    if (where && enabled && prefs.pagesInDoc !== !!other) return visit(where.id, "writer");
    if (boardNotes) boardNotes();
  }
  // A group on the board (its "Open", or a row of the Groups window; board 1.6.42): the same, in Outline.
  const boardGroup = typeof window.openGroup === "function" ? window.openGroup : null;
  if (boardGroup) window.openGroup = function (id, other) {
    if (!enabled || prefs.groupsInDoc === !!other) return boardGroup(id, other);
    if (typeof window.closeDayPop === "function") window.closeDayPop();
    visit(id, "outline");
  };
  if (boardInbox) {
    window.openInbox = function () { openInboxHere(false); };               // the board's I key calls openInbox()
    const b = $("inboxBtn"); if (b) b.onclick = (e) => openInboxHere(!!(e && e.shiftKey));
  }
  if (boardNotes) {
    window.openNotes = function () { openPagesHere(false); };                // the board's N key calls openNotes()
    const b = $("notesBtn"); if (b) b.onclick = (e) => openPagesHere(!!(e && e.shiftKey));
  }
  document.addEventListener("keydown", (e) => {                             // Shift+I / Shift+N: the other way (on the board)
    if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !panel.hidden) return;
    const k = e.key.toLowerCase(); if (k !== "i" && k !== "n") return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if (document.querySelector(".modal:not([hidden])") || document.querySelector("dialog[open]")) return;
    if (k === "i" ? !inboxWhere() : !pagesWhere()) return;
    if (!enabled || !(k === "i" ? prefs.inboxInDoc : prefs.pagesInDoc)) return;   // only when the plain key opens Document view
    e.preventDefault();
    if (k === "i") openInboxHere(true); else openPagesHere(true);
  });

  /* Settings > Document view (kept on the server, see settings.js): off by default. Off hides the Board | Document
     switch and Ctrl+`; the panel opens again after a reload only while it is on. */
  let enabled = false, settingsLoaded = false;
  const switchEl = btn.closest(".olswitch"), optOn = $("olOptEnabled"), optKeep = $("olOptKeep"), setMsg = $("olSetMsg");
  const optInbox = $("olOptInbox"), optInboxView = $("olOptInboxView"), optPages = $("olOptPages"), optGroups = $("olOptGroups"), optPopup = $("olOptPopup"), optPhone = $("olOptPhone");
  function applySettings(s) {
    enabled = !!s.enabled;
    if (switchEl) switchEl.hidden = !enabled;
    if (optOn) optOn.checked = enabled;
    if (optKeep && s.keepAllDays) optKeep.value = String(s.keepAllDays);
    prefs = { inboxInDoc: !!s.inboxInDoc, inboxView: s.inboxView || "outline", pagesInDoc: !!s.pagesInDoc, groupsInDoc: !!s.groupsInDoc, notePopup: s.notePopup !== false };
    if (optPopup) optPopup.checked = prefs.notePopup;
    if (optPhone) optPhone.checked = !!s.onPhone;
    if (optInbox) optInbox.checked = prefs.inboxInDoc;
    if (optInboxView) { optInboxView.value = prefs.inboxView; optInboxView.disabled = !enabled || !prefs.inboxInDoc; }
    if (optPages) optPages.checked = prefs.pagesInDoc;
    if (optGroups) optGroups.checked = prefs.groupsInDoc;
    for (const c of [optInbox, optPages, optGroups, optPhone]) if (c) { c.disabled = !enabled; c.closest("label").setAttribute("aria-disabled", String(!enabled)); }
    const vr = $("olOptInboxViewRow"); if (vr) vr.setAttribute("aria-disabled", String(!enabled || !prefs.inboxInDoc));
    if (!enabled && !panel.hidden) close();
    if (enabled && !settingsLoaded && ssGet("open", false)) open(true);       // back after a reload, like Panes
    settingsLoaded = true;
  }
  async function loadSettings() {
    try { applySettings(await api("/docview/settings")); }
    catch (e) { if (setMsg) setMsg.textContent = "Couldn't read the settings: " + e.message; }
  }
  async function saveSetting(part) {
    if (setMsg) setMsg.textContent = "Saving…";
    try {
      const r = await fetch("/docview/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(part) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      applySettings(j); verCache.clear();
      if (setMsg) setMsg.textContent = "Saved.";
    } catch (e) { if (setMsg) setMsg.textContent = "Couldn't save: " + e.message; loadSettings(); }
  }
  if (optOn) optOn.addEventListener("change", () => saveSetting({ enabled: optOn.checked }));
  if (optKeep) optKeep.addEventListener("change", () => saveSetting({ keepAllDays: Number(optKeep.value) }));
  if (optInbox) optInbox.addEventListener("change", () => saveSetting({ inboxInDoc: optInbox.checked }));
  if (optInboxView) optInboxView.addEventListener("change", () => saveSetting({ inboxView: optInboxView.value }));
  if (optPages) optPages.addEventListener("change", () => saveSetting({ pagesInDoc: optPages.checked }));
  if (optGroups) optGroups.addEventListener("change", () => saveSetting({ groupsInDoc: optGroups.checked }));
  if (optPopup) optPopup.addEventListener("change", () => saveSetting({ notePopup: optPopup.checked }));
  if (optPhone) optPhone.addEventListener("change", () => saveSetting({ onPhone: optPhone.checked }));
  const setTab = document.querySelector('[data-sec="docview"][role="tab"]');
  if (setTab) setTab.addEventListener("click", () => { if (setMsg) setMsg.textContent = ""; loadSettings(); });    // another browser may have changed them
  loadSettings();
  ol.autoColumns = { open, close, focusOn, choose, pick, startEdit, startNew, setMode: (m) => setMode(m), get mode() { return mode; } };
})();
