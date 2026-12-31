/* Document view: the Writer view. The document (or the line you zoomed into) as a page of text you read and write.

   Every heading and paragraph is one WorkFlowy line, and each edit is saved to that line:
     - a line with lines inside is a heading (H1–H3 styling sets its size; otherwise the depth does); a line with nothing
       inside is a paragraph; quote and code lines keep their look; a table shows as a grid (edit it in another view)
     - notes show in grey under their line (Shift+Enter or a click edits the line and its note in the editor popup)
     - Enter splits the paragraph at the caret: the rest becomes a new line after it (under a heading: its first line)
     - Backspace at the start of a paragraph joins it to the one above; Delete at the end joins the next one on
     - joining deletes the joined line (its text, and its note, are in the paragraph above now); an empty paragraph
       is deleted by Backspace; Ctrl+Shift+Backspace deletes the line you are in (asking first when it has lines inside)
     - Tab / Shift+Tab, Ctrl+Shift+↑/↓, Ctrl+Enter work as in the other views
   A heading list on the left jumps to a section; Ctrl+Shift+↑/↓ on a heading moves its whole section.

   Writes go through wbOutline.store, like every other view. */
(function () {
  "use strict";
  const ol = window.wbOutline, dv = ol && ol._dv;
  if (!dv) return;
  const { store, render, edit, el } = dv;
  const host = document.getElementById("olWriter");
  if (!host) return;

  const WMAX = 5000;                                   // lines on the page at most: a longer document shows the part around the selected line
  const WREAD = 20000;                                 // lines read at most
  const toc = el("nav", "wtoc"); toc.setAttribute("aria-label", "Headings");
  // the sidebar: the heading list, and under it the open tasks
  const side = el("div", "wside"), tasksEl = el("section", "wtasks"); tasksEl.setAttribute("aria-label", "Open tasks");
  side.append(toc, tasksEl);
  const page = el("div", "wpage"); page.tabIndex = -1; page.setAttribute("aria-label", "Writer");
  const title = el("h1", "wtitle");
  const flow = el("div", "wflow");
  const foot = el("div", "wfoot");
  const notice = el("p", "wmsg wnotice"); notice.hidden = true;
  const secbar = el("div", "wsecbar"), secName = el("span", "wsecname"), secNum = el("span", "wsecnum");
  secbar.append(secName, secNum); secbar.hidden = true; secbar.setAttribute("aria-hidden", "true");
  secbar.title = "The section you are reading";
  page.append(title, notice, flow, foot);
  host.append(secbar);
  const sheets = new Map();                           // section's first line id -> its sheet
  let sheetCount = 0;
  // the heading list's right edge: drag it (or ← → on it) to make the list wider or narrower; double-click resets
  const grip = el("div", "wgrip"); grip.tabIndex = 0;
  grip.setAttribute("role", "separator"); grip.setAttribute("aria-orientation", "vertical"); grip.setAttribute("aria-label", "Heading list width");
  grip.title = "Drag to resize the heading list · double-click to reset";
  host.append(side, grip, page);
  const TOC_MIN = 140, TOC_MAX = 560, TOC_DEF = 210;
  const lsW = () => { try { return Number(localStorage.getItem("ol.wtocw")) || TOC_DEF; } catch (e) { return TOC_DEF; } };
  function setTocW(w, keep) {
    w = Math.round(Math.max(TOC_MIN, Math.min(TOC_MAX, w, host.clientWidth ? host.clientWidth - 320 : TOC_MAX)));
    side.style.width = w + "px"; grip.setAttribute("aria-valuenow", String(w));
    if (keep) { try { localStorage.setItem("ol.wtocw", String(w)); } catch (e) { /* private window */ } }
  }
  setTocW(lsW());
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId); host.classList.add("wresizing");
    const left = toc.getBoundingClientRect().left;
    const mv = (ev) => setTocW(ev.clientX - left);
    const up = () => { grip.removeEventListener("pointermove", mv); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); host.classList.remove("wresizing"); setTocW(side.offsetWidth, true); showTocCur(); };
    grip.addEventListener("pointermove", mv); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
  });
  grip.addEventListener("dblclick", () => setTocW(TOC_DEF, true));
  grip.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault(); e.stopPropagation(); setTocW(side.offsetWidth + (e.key === "ArrowRight" ? 20 : -20), true);
  });

  const blocks = new Map();                            // id -> { wrap, tx, key }
  let items = [], pending = null, busy = false, loadToken = 0, loading = new Set();
  let rebuild = false;                                 // next draw: replace every block (after an undo, the text on screen is out of date)
  let typedSinceOp = true;                             // Ctrl+Z inside a paragraph: the browser's own undo, unless the last thing was a join/delete/split
  const groups = [];                                   // undo groups: how many store edits each Writer action made
  const PLAIN = (() => { const t = document.createElement("div"); t.contentEditable = "plaintext-only"; return t.contentEditable === "plaintext-only"; })();

  const levelOf = (c, depth) => ({ h1: 1, h2: 2, h3: 3 })[c.layoutMode] || Math.min(depth + 2, 5);

  /* ---------- reading the whole document ---------- */
  // Every line with lines inside must be loaded before the page can be laid out; read them (four at a time) first.
  /* A document longer than WMAX lines shows a window of WMAX lines: from the top, or, when the selected line is further
     down, the part around it. winFrom is the first line of the window (kept while you work; chosen again when you
     switch to Writer, open a document or zoom). */
  let winFrom = null, total = 0;
  const kidsOf = (e) => dv.visible(e);
  function missing() {
    const need = [];
    let count = 0;
    const walk = (pid, seen) => {
      const e = store.peek(pid);
      if (!e) { need.push(pid); return; }
      for (const c of kidsOf(e, pid)) {
        if (++count > WREAD) return;
        if (c.layoutMode === "table" || !dv.hasKids(c) || seen.has(c.id)) continue;
        walk(c.id, new Set([...seen, c.id]));
      }
    };
    walk(dv.root, new Set([dv.root]));
    return need;
  }
  // Returns true while parts of the document are still being read.
  function loadAll() {
    const all = missing();
    if (!all.length) return false;
    const need = all.filter((id) => !loading.has(id));
    if (!need.length) return true;
    const token = ++loadToken;
    for (const id of need.slice(0, 8)) {
      loading.add(id);
      store.load(id).then(() => { loading.delete(id); if (token === loadToken || !loading.size) dv.draw(); }, () => { loading.delete(id); });
    }
    return true;
  }

  function flatten() {
    const out = [], cut = [];                                          // cut: lists the server shortened (more than 2000 lines)
    let capped = false;
    const walk = (pid, depth, seen) => {
      const e = store.peek(pid); if (!e) return;
      if (e.truncated) cut.push({ id: pid, shown: e.children.length, of: e.truncated });
      for (const c of kidsOf(e, pid)) {
        if (out.length >= WREAD) { capped = true; return; }
        if (c.layoutMode === "table") { out.push({ id: c.id, kind: "table", depth, parentId: pid }); continue; }
        const head = dv.hasKids(c) || /^h[123]$/.test(c.layoutMode || "");
        out.push({ id: c.id, kind: head ? "head" : "para", depth, parentId: pid, level: head ? levelOf(c, depth) : 0 });
        if (dv.hasKids(c) && !seen.has(c.id)) walk(c.id, depth + 1, new Set([...seen, c.id]));
      }
    };
    walk(dv.root, 0, new Set([dv.root]));
    total = out.length;
    // a window of WMAX lines: from winFrom, or from the top
    let from = 0;
    if (out.length > WMAX) {
      if (revealWanted && dv.osel) { const k = out.findIndex((it) => it.id === dv.osel); winFrom = k >= WMAX ? out[Math.max(0, k - Math.floor(WMAX / 3))].id : null; }
      if (winFrom) from = Math.max(0, out.findIndex((it) => it.id === winFrom));
      from = Math.min(from, out.length - WMAX);
    } else winFrom = null;
    const shown = out.slice(from, from + WMAX);
    shown.from = from;
    return { list: shown, capped, cut };
  }

  /* ---------- drawing ---------- */
  function keyOf(it, c) { return [it.kind, it.level, c.layoutMode === "numbered" ? store.numberOf(c.id) : "", c.name, c.note, c.completedAt ? 1 : 0, c.layoutMode, it.kind === "table" ? ((e) => (e && e.table ? "t" + (e.v || 0) + "." + e.at : "loading"))(store.peek(it.id)) : "", (c.files || []).map((f) => f.id + f.name).join()].join("\u0001"); }
  function noteEl(raw) {
    const n = el("div", "wnote"); n.contentEditable = "false";
    n.append(render.name(raw, { links: true }));           // WorkFlowy's formatting and colors; encrypted text shows as 🔒
    n.title = "Note — click to edit it (Shift+Enter)";
    return n;
  }
  // A line's text in its box. A line with no text stays empty (the page shows a placeholder): what is in the box gets saved.
  function fill(tx, raw, c) { const t = edit.flat(raw); if (t.trim()) { tx.replaceChildren(render.name(raw)); render.mark(tx, c); } else tx.textContent = t; }
  function filesIn(wrap, c) {
    const old = wrap.querySelector(":scope > .wbf"), f = render.files(c); if (old) old.remove();
    if (f) { f.contentEditable = "false"; wrap.append(f); }
  }
  function blockEl(it, c) {
    const wrap = el("div", "wblk " + (it.kind === "head" ? "wh wh" + it.level : it.kind === "table" ? "wtbl" : "wp") + " lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : "") + render.prio(c));
    wrap.dataset.id = c.id;
    if (it.kind === "table") {
      const cap = el("div", "wtcap", render.plain(c.name) || "Table");
      wrap.append(cap);
      const e = store.peek(c.id);
      if (!e || !e.table) { const m = el("div", "wmsg", "Loading the table…"); wrap.append(m); store.load(c.id).then((t) => { if (t.table) dv.draw(); else m.textContent = "This table can't be shown yet. Press ↻ in a moment."; }, () => {}); return wrap; }
      const t = el("table", "olgrid");
      e.table.rows.forEach((r, k) => {
        const tr = el("tr");
        for (const cell of r.cells) { const td = el(k === 0 ? "th" : "td"); td.append(render.name(cell.name)); tr.append(td); }
        t.append(tr);
      });
      const box = el("div", "wtgrid"); box.append(t);
      wrap.append(box, el("div", "wmsg", "Tables are edited in the Outline or Columns views."));
      return wrap;
    }
    if (c.layoutMode === "todo") {
      const ck = el("button", "wck", c.completedAt ? "☑" : "☐"); ck.type = "button"; ck.contentEditable = "false";
      ck.title = c.completedAt ? "Mark as not done (Ctrl+Enter)" : "Mark as done (Ctrl+Enter)";
      wrap.append(ck);
    }
    if (c.layoutMode === "numbered") { const nb = el("span", "wnum", store.numberOf(c.id) + "."); nb.contentEditable = "false"; wrap.append(nb); }
    const tx = el("div", "wtx");
    fill(tx, c.name, c);
    const locked = edit.locked(c.name);
    if (dv.edit && !locked) { tx.contentEditable = PLAIN ? "plaintext-only" : "true"; tx.spellcheck = true; }
    if (locked) { tx.title = "This line has encrypted text; edit it in the board's item editor."; wrap.classList.add("wlocked"); }
    tx.setAttribute("role", "textbox");
    tx.setAttribute("aria-label", it.kind === "head" ? "Heading" : "Paragraph");
    wrap.append(tx);
    if (c.note) wrap.append(noteEl(c.note));
    filesIn(wrap, c);
    return wrap;
  }
  function draw() {
    if (!dv.open) { shownRoot = null; return; }
    if (shownRoot !== dv.root) { shownRoot = dv.root; revealWanted = true; winFrom = null; }
    // new lines that WorkFlowy has given their real id since the last draw: keep their blocks (and the caret in them)
    for (const [k, b] of [...blocks]) { const r = store.realId(k); if (r !== k) { blocks.delete(k); blocks.set(r, b); b.wrap.dataset.id = r; } }
    if (pending) { pending.afterId = pending.afterId && store.realId(pending.afterId); pending.parentId = store.realId(pending.parentId); }   // so the new paragraph keeps its place
    const waiting = loadAll();
    // Saving makes the outline be read again; keep the page as it is (and the caret where it is) until it has been.
    if (waiting && flow.querySelector(".wblk")) { placePending(); mark(); return; }
    const { list, capped, cut } = flatten();
    items = list;
    const r = store.peek(dv.root);
    title.textContent = dv.nameOf(dv.root);
    busy = true;
    try {
      const active = document.activeElement;
      const caretWas = active && active.classList && active.classList.contains("wtx") && flow.contains(active) ? { tx: active, at: (caret(active) || { at: "end" }).at } : null;
      const want = [];
      const seen = new Set();
      for (const it of list) {
        const c = store.node(it.id); if (!c) continue;
        seen.add(it.id);
        const k = keyOf(it, c), b = blocks.get(it.id);
        if (b && !rebuild && (b.key === k || (b.tx && b.tx === active))) {
          if (b.tx === active && b.key !== k) {                    // being typed in: keep the text, update the look
            b.wrap.className = "wblk " + (it.kind === "head" ? "wh wh" + it.level : "wp") + " lm-" + (c.layoutMode || "bullets") + (c.completedAt ? " done" : "") + render.prio(c);
            filesIn(b.wrap, c);
          }
          want.push(b.wrap); continue;
        }
        const wrap = blockEl(it, c);
        blocks.set(it.id, { wrap, tx: wrap.querySelector(".wtx"), key: k });
        want.push(wrap);
      }
      for (const id of [...blocks.keys()]) if (!seen.has(id)) blocks.delete(id);
      // a new paragraph that has no text yet sits after the block it was started from
      if (pending) {
        const at = pending.afterId ? want.findIndex((w) => w.dataset.id === pending.afterId) : -1;
        want.splice(at + 1, 0, pending.wrap);
      }
      // Sections: each top-level line starts a new sheet (an H1 line deeper down is just a big heading); the blocks after it, up to the next
      // section, go on the same sheet.
      const byId = new Map(list.map((it) => [it.id, it]));
      const groups = [];
      for (const w of want) {
        const it = byId.get(w.dataset.id), c = it && store.node(it.id);
        const starts = !groups.length || (it && it.depth === 0);
        if (starts) groups.push({ key: w.dataset.id || "new", name: it ? dv.nameOf(it.id) : "", blocks: [] });
        groups[groups.length - 1].blocks.push(w);
      }
      const used = new Set(), want2 = [];
      groups.forEach((g, n) => {
        let sh = sheets.get(g.key);
        if (!sh) { sh = el("section", "wsheet"); sheets.set(g.key, sh); }
        sh.dataset.name = g.name; sh.dataset.n = String(n + 1);
        used.add(g.key);
        order(sh, g.blocks);
        want2.push(sh);
      });
      for (const k of [...sheets.keys()]) if (!used.has(k)) sheets.delete(k);
      order(flow, want2);
      sheetCount = groups.length;
      if (caretWas && caretWas.tx.isConnected && document.activeElement !== caretWas.tx) setCaret(caretWas.tx, caretWas.at);
      if (!list.length && !pending) {
        flow.append(el("p", "wmsg", waiting ? "Loading the document…" : r && r.children.length ? "Only completed lines here (hidden)." : "Nothing here yet."));
        if (!waiting && dv.edit) { const b = el("button", "wstart", "Start writing"); b.type = "button"; b.onclick = () => newAfter(null); flow.append(b); }
      }
    } finally { busy = false; rebuild = false; }
    foot.replaceChildren();
    if (waiting && list.length) foot.append(el("p", "wmsg", "Loading the rest of the document…"));
    const part = total > WMAX, from = list.from || 0, to = from + list.length;
    if (part && to < total) foot.append(el("p", "wmsg", `${(total - to).toLocaleString()} more lines after this aren't shown: the page holds ${WMAX.toLocaleString()} at most. Zoom in on a heading (Shift+F) to work on one part, or select a line further down in another view and come back.`));
    for (const c of cut) foot.append(el("p", "wmsg", `“${dv.nameOf(c.id).slice(0, 60)}” has ${c.of.toLocaleString()} lines; only the first ${c.shown.toLocaleString()} are read here.`));
    if (capped) foot.append(el("p", "wmsg", `This document has more than ${WREAD.toLocaleString()} lines; only the first ${WREAD.toLocaleString()} are read.`));
    notice.hidden = !(part && from > 0);
    if (!notice.hidden) notice.textContent = `Showing lines ${(from + 1).toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}, around the line you selected: this document is longer than the page holds (${WMAX.toLocaleString()} lines). Zoom in on a heading (Shift+F) to work on one part.`;
    mark();
    drawToc();
    drawTasks();
    if (revealWanted && !waiting) reveal();
    pinSection();
  }
  /* Show the selected line: scroll the page so it sits a third of the way down, and the heading list so its section
     shows. Done when you switch to Writer, open a document or zoom (and the page has finished loading). */
  let shownRoot = null, revealWanted = true;
  function reveal() {
    revealWanted = false;
    const b = dv.osel && blocks.get(dv.osel);
    if (!b || !b.wrap.isConnected) { page.scrollTop = 0; return; }
    const pr = page.getBoundingClientRect(), br = b.wrap.getBoundingClientRect();
    page.scrollTop += br.top - pr.top - page.clientHeight / 3;
    showTocCur();
  }
  function showTocCur() {
    const c = toc.querySelector(".wtocr.cur"); if (!c) return;
    const tr = toc.getBoundingClientRect(), cr = c.getBoundingClientRect();
    if (cr.top < tr.top + 30 || cr.bottom > tr.bottom - 10) toc.scrollTop += cr.top - tr.top - toc.clientHeight / 3;
  }
  // While the page is kept as it is, a new paragraph still goes in at its place (after the block it was started from).
  function placePending() {
    if (!pending || pending.wrap.isConnected) return;
    const a = pending.afterId && blocks.get(pending.afterId);
    if (a && a.wrap.isConnected) a.wrap.after(pending.wrap); else (flow.querySelector(".wsheet") || flow).prepend(pending.wrap);
  }
  // Put `kids` into `box` in order, moving as little as possible (moving the block being typed in would lose the caret).
  function order(box, kids) {
    const keep = new Set(kids);
    for (const n of [...box.children]) if (!keep.has(n)) n.remove();
    let cur = box.firstChild;
    for (const w of kids) { if (cur === w) { cur = cur.nextSibling; continue; } box.insertBefore(w, cur); }
  }
  /* The section name pinned at the top of the page: the sheet you are reading, once its first line has scrolled away. */
  function pinSection() {
    const top = page.getBoundingClientRect().top;
    let cur = null;
    for (const sh of flow.children) { if (!sh.classList.contains("wsheet")) continue; if (sh.getBoundingClientRect().top - top <= 44) cur = sh; else break; }
    const show = !!cur && cur.getBoundingClientRect().top - top < -8;
    secbar.hidden = !show;
    if (show) {
      secName.textContent = cur.dataset.name || "Untitled"; secNum.textContent = "Section " + cur.dataset.n + " of " + sheetCount;
      // over the top of the page, as wide as the sheets
      const hr = host.getBoundingClientRect(), sr = cur.getBoundingClientRect();
      secbar.style.left = sr.left - hr.left + "px"; secbar.style.width = sr.width + "px"; secbar.style.top = page.getBoundingClientRect().top - hr.top + "px";
    }
  }
  let pinQueued = false;
  page.addEventListener("scroll", () => { if (pinQueued) return; pinQueued = true; requestAnimationFrame(() => { pinQueued = false; pinSection(); }); });
  function mark() {
    for (const r of tasksEl.querySelectorAll(".wtaskr")) r.classList.toggle("cur", r.dataset.id === dv.osel);
    for (const w of flow.querySelectorAll(".wblk.wsel")) w.classList.remove("wsel");
    const b = dv.osel && blocks.get(dv.osel);
    if (b) b.wrap.classList.add("wsel");
  }
  /* The heading list is a tree: ▸ / ▾ open and close a heading's sub-headings. By default it shows two levels (the
     top-level headings and the ones directly under them), plus the way to the section you are in. What you open or
     close is remembered until you open another document or zoom. */
  const tocOpen = new Set(), tocShut = new Set();
  // In the list: every heading, and every top-level line (each starts a section, even one with nothing inside),
  // so the list and the sheets match one to one.
  const listed = (it) => it.kind === "head" || it.depth === 0;
  let tocAll = false, tocRoot = null;
  function drawToc() {
    if (tocRoot !== dv.root) { tocRoot = dv.root; tocOpen.clear(); tocShut.clear(); tocAll = false; }
    const heads = items.filter(listed);
    toc.replaceChildren();
    const h = el("div", "wtoch");
    h.append(el("span", null, "Headings"));
    const all = el("button", "wtocall", tocAll ? "Two levels" : "Show all"); all.type = "button";
    all.title = tocAll ? "Show only the first two levels" : "Open every level of the list";
    const go = el("button", "wtocall", "Go to…"); go.type = "button"; go.title = "Go to a heading by name (Ctrl+G)";
    const btns = el("span", "wtocbtns"); btns.append(go, all);
    h.append(btns);
    toc.append(h);
    if (!heads.length) { all.hidden = true; toc.append(el("p", "wmsg", "No headings yet. A line with lines inside it becomes a heading.")); return; }
    // the section you are in: the nearest heading at or above the selected line
    const k = items.findIndex((it) => it.id === dv.osel);
    let curHead = null;
    for (let i = k; i >= 0; i--) if (items[i] && listed(items[i])) { curHead = items[i].id; break; }
    const byId = new Map(heads.map((x) => [x.id, x]));
    const minD = Math.min(...heads.map((x) => x.depth));
    const hasSub = new Set(heads.map((x) => x.parentId).filter((id) => byId.has(id)));
    const onPath = new Set();
    for (let id = curHead && byId.get(curHead) ? byId.get(curHead).parentId : null; id && byId.has(id); id = byId.get(id).parentId) onPath.add(id);
    const isOpen = (x) => (tocShut.has(x.id) ? false : tocAll || tocOpen.has(x.id) || onPath.has(x.id) || x.depth - minD < 1);
    const shown = (x) => { for (let p = x.parentId; p && byId.has(p); p = byId.get(p).parentId) if (!isOpen(byId.get(p))) return false; return true; };
    for (const it of heads) {
      if (!shown(it)) continue;
      const row = el("div", "wtocr" + (it.id === curHead ? " cur" : "")); row.style.paddingLeft = 4 + (it.depth - minD) * 14 + "px";
      const tw = el("button", "wtoctw", hasSub.has(it.id) ? (isOpen(it) ? "▾" : "▸") : ""); tw.type = "button"; tw.dataset.id = it.id;
      if (hasSub.has(it.id)) tw.title = isOpen(it) ? "Hide the headings under it" : "Show the headings under it"; else tw.tabIndex = -1;
      const b = el("button", "wtoci" + (it.id === curHead ? " cur" : ""), dv.shortName(it.id) || "Untitled");
      b.type = "button"; b.dataset.id = it.id;
      b.title = (dv.nameOf(it.id) || "Untitled") + "\nGo to this section · Ctrl+Shift+↑/↓ moves it";
      row.append(tw, b);
      toc.append(row);
    }
    showTocCur();
  }
  toc.addEventListener("click", (e) => {
    const tb = e.target.closest(".wtocall");
    if (tb && tb.textContent === "Go to…") { openGoto(false); return; }
    if (tb) { tocAll = !tocAll; tocOpen.clear(); tocShut.clear(); drawToc(); return; }
    const tw = e.target.closest(".wtoctw");
    if (tw && tw.textContent) {
      const id = tw.dataset.id, open = tw.textContent === "▾";
      if (open) { tocShut.add(id); tocOpen.delete(id); } else { tocOpen.add(id); tocShut.delete(id); }
      drawToc(); return;
    }
    const b = e.target.closest(".wtoci"); if (!b) return;
    flush(); dv.osel = b.dataset.id; dv.draw();
    const blk = blocks.get(b.dataset.id); if (blk) blk.wrap.scrollIntoView({ block: "start", behavior: "smooth" });
    page.focus({ preventScroll: true });
  });

  /* Open tasks, at the bottom of the sidebar: every to-do on the page that isn't done, in page order, with the last two
     levels of where it sits. Click one to go to it; click its ☐ to tick it off. Folds with ▸ / ▾ (remembered). */
  let tasksOpen = (() => { try { return localStorage.getItem("ol.wtasks") !== "0"; } catch (e) { return true; } })();
  function drawTasks() {
    const byId = new Map(items.map((x) => [x.id, x]));
    const list = items.filter((it) => { const c = store.node(it.id); return c && c.layoutMode === "todo" && !c.completedAt; });
    tasksEl.replaceChildren();
    const h = el("button", "wtaskh", (tasksOpen ? "▾ " : "▸ ") + "Tasks"); h.type = "button";
    h.append(el("span", "wtaskc", String(list.length)));
    h.setAttribute("aria-expanded", String(tasksOpen)); h.title = tasksOpen ? "Hide the open tasks" : "Show the open tasks on this page";
    tasksEl.append(h);
    if (!tasksOpen) return;
    const box = el("div", "wtaskl");
    if (!list.length) box.append(el("p", "wmsg", "No open tasks here. Type [ ] at the start of a line to make one."));
    for (const it of list) {
      const names = [];
      for (let p = it.parentId; p && byId.has(p); p = byId.get(p).parentId) names.unshift(dv.nameOf(p) || "Untitled");
      const r = el("div", "wtaskr" + (it.id === dv.osel ? " cur" : "") + render.prio(store.node(it.id))); r.dataset.id = it.id;
      const ck = el("button", "wtaskck", "☐"); ck.type = "button"; ck.dataset.id = it.id; ck.title = "Mark as done";
      const go = el("button", "wtaskgo"); go.type = "button"; go.dataset.id = it.id;
      go.append(el("span", "wtaskn", dv.shortName(it.id) || "Untitled task"));
      if (names.length) go.append(el("span", "wtaskp", names.slice(-2).join(" › ")));
      go.title = [...names, dv.nameOf(it.id)].join(" › ") + "\nGo to this task";
      r.append(ck, go); box.append(r);
    }
    tasksEl.append(box);
  }
  tasksEl.addEventListener("click", (e) => {
    if (e.target.closest(".wtaskh")) { tasksOpen = !tasksOpen; try { localStorage.setItem("ol.wtasks", tasksOpen ? "1" : "0"); } catch (x) { /* private window */ } drawTasks(); return; }
    const ck = e.target.closest(".wtaskck");
    if (ck) { const id = ck.dataset.id; if (store.node(id)) { flush(); dv.osel = id; group(() => dv.toggleDone()); dv.showMsg("Done: “" + dv.nameOf(id).slice(0, 40) + "”. Ctrl+Z undoes it."); } return; }
    const go = e.target.closest(".wtaskgo");
    if (go) jumpTo(go.dataset.id, false);
  });

  /* ---------- caret helpers ---------- */
  const textOf = (tx) => (tx ? tx.textContent.replace(/\u00a0/g, " ").replace(/[\r\n]/g, " ") : "");   // one for one, as edit.flat does
  function caret(tx) {
    const s = getSelection(); if (!s.rangeCount || !tx.contains(s.anchorNode)) return null;
    const r = s.getRangeAt(0), pre = document.createRange();
    pre.selectNodeContents(tx); pre.setEnd(r.startContainer, r.startOffset);
    return { at: pre.toString().length, collapsed: r.collapsed, end: pre.toString().length + r.toString().length };
  }
  function setCaret(tx, at) {
    if (!tx) return;
    tx.focus({ preventScroll: false });
    const len = textOf(tx).length; at = at == null || at === "end" ? len : Math.max(0, Math.min(at, len));
    const w = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT);
    let n, left = at, r = document.createRange();
    while ((n = w.nextNode())) { if (left <= n.length) { r.setStart(n, left); break; } left -= n.length; }
    if (!n) { r.selectNodeContents(tx); r.collapse(false); } else r.collapse(true);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  // is the caret on the first / last visual line of the block? (↑ / ↓ leave the block only from there)
  function onEdgeLine(tx, top) {
    const s = getSelection(); if (!s.rangeCount) return true;
    const r = s.getRangeAt(0).cloneRange(); r.collapse(top);
    const rects = r.getClientRects(), cr = rects.length ? rects[0] : null, br = tx.getBoundingClientRect();
    if (!cr || (!cr.height && !cr.top)) return true;
    const lh = parseFloat(getComputedStyle(tx).lineHeight) || 24;
    return top ? cr.top - br.top < lh * 0.8 : br.bottom - cr.bottom < lh * 0.8;
  }
  const idOf = (node) => { const w = node && node.closest && node.closest(".wblk"); return w ? w.dataset.id || null : null; };
  const editable = (w) => w && w.querySelector(".wtx[contenteditable]:not([contenteditable='false'])");
  // the next / previous block you can type in
  // blocks in page order, across sheets
  const allBlocks = () => [...flow.querySelectorAll(".wblk")];
  function neighbour(wrap, d) {
    const all = allBlocks();
    for (let i = all.indexOf(wrap) + d; i >= 0 && i < all.length; i += d) if (editable(all[i])) return all[i];
    return null;
  }
  function focusId(id, at) {
    const b = id === "pending" ? pending && { tx: pending.tx } : blocks.get(id);
    if (b && b.tx) { setCaret(b.tx, at); b.tx.closest(".wblk").scrollIntoView({ block: "nearest" }); }
  }

  /* ---------- saving ---------- */
  let saveTimer = null;
  function saveBlock(tx) {
    if (!tx || !tx.isConnected) return;                                // a box that was drawn again holds old text
    const wrap = tx.closest(".wblk"); if (!wrap) return;
    if (pending && wrap === pending.wrap) { commitPending(); return; }
    const id = wrap.dataset.id, n = store.node(id); if (!n) return;
    // "[ ] " / "[x] " at the start makes it a to-do (as in WorkFlowy): take the brackets off and change its type
    const t = edit.mark(textOf(tx), edit.flat(n.name));
    let at = null;
    if (t) { const cr = document.activeElement === tx ? caret(tx) : null; at = cr ? Math.max(0, cr.at - t.cut) : null; tx.textContent = t.text; }
    const next = edit.retype(n.name, textOf(tx));
    if (next !== n.name) {
      const base = bases.has(id) ? bases.get(id) : undefined; bases.delete(id);   // the first save checks WorkFlowy still has it
      store.rename(id, next, { quiet: true, base }); dv.wrote(); const b = blocks.get(id); if (b) b.key = null;
    }
    if (t) {
      if ((n.layoutMode || "bullets") !== t.layout) store.setLayout(id, t.layout, { quiet: true });
      if (t.done && !n.completedAt) store.setDone(id, true);
      dv.wrote(); blocks.delete(id); dv.draw();                       // draw it again, with its tick box
      if (at != null) focusId(id, at);
    }
  }
  // A new paragraph becomes a WorkFlowy line once it has text.
  function commitPending() {
    const p = pending; if (!p) return null;
    const text = textOf(p.tx);
    if (!text.trim()) return null;
    pending = null;
    const t = edit.mark(text);
    const id = store.create(p.parentId, p.index, edit.newName(t ? t.text : text), t ? t.layout : p.layout);
    if (t && t.done) store.setDone(id, true);
    if (t) { p.tx.textContent = t.text; if (t.layout === "todo" && !p.wrap.querySelector(".wck")) { const ck = el("button", "wck", t.done ? "☑" : "☐"); ck.type = "button"; ck.contentEditable = "false"; p.wrap.prepend(ck); } }
    dv.wrote();
    p.wrap.dataset.id = id;
    blocks.set(id, { wrap: p.wrap, tx: p.tx, key: null });
    if (dv.osel === "pending" || !dv.osel) dv.osel = id;
    if (document.activeElement === p.tx) dv.osel = id;
    return id;
  }
  function flush() {
    clearTimeout(saveTimer);
    const a = document.activeElement;
    if (a && a.classList && a.classList.contains("wtx") && flow.contains(a)) saveBlock(a);
    if (pending && !textOf(pending.tx).trim() && document.activeElement !== pending.tx) { pending.wrap.remove(); pending = null; }
  }
  store.on((ev) => {
    if (ev.type !== "id") return;
    const b = blocks.get(ev.from);
    if (b) { blocks.delete(ev.from); blocks.set(ev.to, b); b.wrap.dataset.id = ev.to; }
    if (dv.osel === ev.from) dv.osel = ev.to;
  });

  /* ---------- structure: split, join, delete ---------- */
  function group(fn) {
    const m = store.undoMark();
    const done = () => { const n = store.undoMark() - m; if (n > 0) { groups.push({ n, mark: store.undoMark() }); typedSinceOp = false; } };
    const r = fn();
    if (r && typeof r.then === "function") return r.then((v) => { done(); return v; });
    done();
    return r;
  }
  // Undo a whole Writer action (a join is a rename and a delete), but only when nothing else was changed since.
  function undoGroup(inText) {
    const g = groups[groups.length - 1];
    if (!g || (inText && typedSinceOp) || g.mark !== store.undoMark()) return false;
    flush();
    if (g.mark !== store.undoMark()) return false;
    groups.pop();
    const floor = g.mark - g.n;
    rebuild = true;                                                    // draw every block again, the one being typed in too
    let msg = "";
    while (store.undoMark() > floor) { const m = store.undo(floor); if (m && (!msg || !/^Undid .*\.$/.test(m) || /can't be undone/.test(m))) msg = m; }
    dv.wrote(); dv.draw();
    dv.showMsg(/can't be undone/.test(msg) || (msg && !msg.startsWith("Undid")) ? msg : "Undid it.");
    return true;
  }
  const goesOn = (n) => (["todo", "numbered"].includes(n.layoutMode) ? n.layoutMode : "bullets");   // a new line after a task is a task
  function newPending(parentId, index, afterId, layout) {
    flush();
    const wrap = el("div", "wblk wp wnew lm-" + (layout || "bullets"));
    const tx = el("div", "wtx"); tx.contentEditable = PLAIN ? "plaintext-only" : "true"; tx.spellcheck = true;
    tx.setAttribute("role", "textbox"); tx.setAttribute("aria-label", "New paragraph");
    if (layout === "todo") { const ck = el("button", "wck", "☐"); ck.type = "button"; ck.contentEditable = "false"; wrap.append(ck); }
    if (layout === "numbered") { const nb = el("span", "wnum", afterId && store.node(afterId) ? store.numberOf(afterId) + 1 + "." : "1."); nb.contentEditable = "false"; wrap.append(nb); }
    wrap.append(tx);
    pending = { wrap, tx, parentId, index, afterId, layout: layout || "bullets" };
    dv.draw();
    setCaret(tx, 0);
  }
  // Enter, F2's "new line": a new paragraph after the line (after a heading: as its first line).
  function newAfter(id) {
    if (!dv.edit) return;
    if (!id) {
      const r = store.peek(dv.root); if (!r) return;
      const last = items.length ? items[items.length - 1] : null;
      newPending(dv.root, r.children.length, last ? last.id : null); return;
    }
    const c = store.node(id); if (!c) return;
    if (dv.hasKids(c)) { newPending(id, 0, id); return; }
    const p = store.parentOf(id); if (!p) return;
    newPending(p, dv.fullIndex(p, id) + 1, id, goesOn(c));
  }
  function split(tx) {
    const wrap = tx.closest(".wblk"), cr = caret(tx); if (!cr) return;
    clearTimeout(saveTimer);                                           // everything typed is saved below
    if (pending && wrap === pending.wrap) {
      if (!textOf(tx).trim()) return;                                  // Enter on an empty new paragraph: nothing to do
      const before = textOf(tx).slice(0, cr.at), after = textOf(tx).slice(cr.end), parentId = pending.parentId;
      if (after) pending.tx.textContent = before;
      const id = commitPending(); if (!id) { if (after) pending.tx.textContent = before + after; return; }
      const p = store.parentOf(id) || parentId;
      if (after.trim()) { const nid = group(() => store.create(p, dv.fullIndex(p, id) + 1, edit.newName(after), "bullets")); dv.osel = nid; dv.draw(); focusId(nid, 0); }
      else { dv.draw(); newAfter(id); }
      return;
    }
    const id = wrap.dataset.id, n = store.node(id); if (!n) return;
    const text = textOf(tx), before = text.slice(0, cr.at), after = text.slice(cr.end);
    const it = items.find((x) => x.id === id);
    const intoHeading = it && it.kind === "head" && dv.hasKids(n);
    if (!before.trim() && text.trim() && !intoHeading) {              // Enter at the start: a new empty paragraph above
      const p = store.parentOf(id); if (!p) return;
      const all = allBlocks(), prev = all[all.indexOf(wrap) - 1];
      saveBlock(tx);
      newPending(p, dv.fullIndex(p, id), prev && prev.dataset.id ? prev.dataset.id : null, goesOn(n));
      return;
    }
    if (!after.trim()) { saveBlock(tx); newAfter(id); return; }
    group(() => {
      const keep = edit.retype(n.name, before.replace(/\s+$/, ""));
      if (keep !== n.name) { const base = bases.has(id) ? bases.get(id) : n.name; bases.delete(id); store.rename(id, keep, { quiet: true, base }); }      // changed elsewhere: asks; the new paragraph below keeps your words
      const p = intoHeading ? id : store.parentOf(id);
      const at = intoHeading ? 0 : dv.fullIndex(p, id) + 1;
      const nid = store.create(p, at, edit.newName(after.replace(/^\s+/, "")), intoHeading ? "bullets" : goesOn(n));
      store.touch([p, id]);
      dv.wrote(); dv.osel = nid;
      blocks.delete(id);                                               // its text changed: draw it again
      dv.draw();
      focusId(nid, 0);
    });
  }
  // Backspace at the start of `wrap`: join it to the paragraph above; the joined line is deleted (its text, and its
  // note, are in the paragraph above now). An empty paragraph is just deleted.
  let joining = false;
  async function joinUp(wrap) {
    if (joining) return;
    clearTimeout(saveTimer);                                           // both paragraphs are saved below
    const prev = neighbour(wrap, -1);
    const tx = wrap.querySelector(".wtx");
    if (pending && wrap === pending.wrap) {
      if (textOf(tx).trim()) commitPending();
      else { pending.wrap.remove(); pending = null; dv.draw(); if (prev) focusId(prev.dataset.id, "end"); return; }
    }
    let id = wrap.dataset.id, n = store.node(id); if (!n) return;
    if (dv.hasKids(n)) { dv.showMsg("“" + dv.nameOf(id).slice(0, 40) + "” has lines inside it, so it can't be joined to the one above. Move those lines first, or outdent it."); return; }
    if (window.wbOutline.render.isFile(n)) { dv.showMsg("“" + dv.nameOf(id).slice(0, 40) + "” looks like an attached file, so it isn't joined to the line above: that would delete it."); return; }
    /* The joined line is deleted, so read both live first: words added elsewhere would go with it. */
    joining = true;
    try {
      saveBlock(tx); if (prev && editable(prev)) saveBlock(editable(prev));
      await store.saved();
      const ids = [wrap, prev].filter((w) => w && w.dataset.id).map((w) => w.dataset.id);
      const live = await Promise.all(ids.map((x) => store.checkLive(x)));
      if (!wrap.isConnected || (prev && !prev.isConnected) || ids.some((x) => store.asking(x))) return;
      if (live.some((x) => !x)) { dv.showMsg("Not joined: couldn't check if these paragraphs were changed in WorkFlowy. Press again in a moment."); return; }
      const moved = ids.filter((x, i) => live[i] && (live[i].changed.name || live[i].changed.note));
      if (moved.length) {
        for (const x of moved) { const r = live[ids.indexOf(x)]; store.adopt(x, { name: r.name, note: r.note }); bases.set(x, r.name); blocks.delete(x); }
        dv.draw(); focusId(wrap.dataset.id, 0);
        dv.showMsg("Not joined: " + (moved.length > 1 ? "both paragraphs were" : "a paragraph was") + " changed elsewhere (in WorkFlowy or on another computer). You see the latest text now; press again to join.");
        return;
      }
    } finally { joining = false; }
    id = wrap.dataset.id; n = store.node(id); if (!n) return;
    saveBlock(tx);
    const mine = textOf(tx);
    const pid = prev && prev.dataset.id, pn = pid && store.node(pid), ptx = prev && editable(prev);
    if (!mine.trim() && !n.note) {                                     // an empty paragraph: delete it, go to the end of the one above
      const next = neighbour(wrap, 1);
      group(() => store.remove(id).then(() => {
        dv.wrote(); dv.osel = pid || (next && next.dataset.id) || null; dv.draw();
        if (pid) focusId(pid, "end"); else if (next) focusId(next.dataset.id, 0);
      }));
      return;
    }
    if (!prev) { dv.showMsg("Nothing above to join it to."); return; }
    if (!pn || !ptx) { focusId(pid, "end"); return; }
    saveBlock(ptx);
    const theirs = textOf(ptx);
    group(async () => {
      if (mine.trim()) {
        const joined = edit.retype(pn.name, theirs + (theirs && !/\s$/.test(theirs) && !/^\s/.test(mine) ? " " : "") + mine);
        if (joined !== pn.name) { bases.delete(pid); store.rename(pid, joined, { quiet: true, base: pn.name }); }
      }
      if (n.note) store.setNote(pid, pn.note ? pn.note + "\n\n" + n.note : n.note, { quiet: true, base: pn.note || "" });
      await store.remove(id);
      dv.wrote();
      store.touch([store.parentOf(pid), pid]);
      blocks.delete(pid);
      dv.osel = pid;
      dv.draw();
      focusId(pid, theirs.length);
      if (n.note) dv.showMsg("Joined. Its note was added to this paragraph's note.");
    });
  }
  // Ctrl+Shift+Backspace: delete the line you are in (or the selected one); a heading asks first, as it deletes its section.
  function deleteHere(id, typing) {
    flush();
    if (id === "pending" || (pending && !id)) {
      if (pending && !textOf(pending.tx).trim()) { const prev = neighbour(pending.wrap, -1); pending.wrap.remove(); pending = null; dv.draw(); if (prev) focusId(prev.dataset.id, "end"); return; }
      id = commitPending();
    }
    if (!id || !store.node(id)) return;
    // where to go after: the next block after it (and after what is under it), or the one before
    const k = items.findIndex((it) => it.id === id), d = k >= 0 ? items[k].depth : 0;
    let to = null;
    for (let i = k + 1; i < items.length; i++) if (items[i].depth <= d && items[i].kind !== "table") { to = items[i].id; break; }
    if (!to) for (let i = k - 1; i >= 0; i--) if (items[i].kind !== "table") { to = items[i].id; break; }
    const m = store.undoMark();
    dv.deleteLine(id).then((done) => {
      if (done === null && store.node(id)) { const b = blocks.get(id); if (typing && b && b.tx) setCaret(b.tx, "end"); return; }
      const g = store.undoMark() - m; if (g > 0) { groups.push({ n: g, mark: store.undoMark() }); typedSinceOp = false; }
      if (to && store.node(to)) { dv.osel = to; dv.draw(); if (typing) focusId(to, 0); else { const b = blocks.get(to); if (b) b.wrap.scrollIntoView({ block: "nearest" }); } }
    });
  }

  /* ---------- keys and typing ---------- */
  flow.addEventListener("keydown", (e) => {
    const tx = e.target.closest && e.target.closest(".wtx"); if (!tx) return;
    e.stopPropagation();                                               // keep typing away from the board's shortcuts
    const wrap = tx.closest(".wblk"), id = wrap.dataset.id, mod = e.ctrlKey || e.metaKey;
    const cr = caret(tx);
    const stop = () => e.preventDefault();
    if (e.key === "Escape") { flush(); page.focus({ preventScroll: true }); dv.draw(); return; }
    if (e.key === "Enter" && !mod && !e.shiftKey) { stop(); split(tx); return; }
    if (e.key === "Enter" && e.shiftKey && !mod) { stop(); flush(); const nid = commitPending() || id; if (nid && store.node(nid)) { dv.osel = nid; dv.draw(); dv.startNoteEdit(); } return; }
    if (e.key === "Enter" && mod) { stop(); flush(); if (store.node(id)) { dv.osel = id; group(() => dv.toggleDone()); focusId(id, cr ? cr.at : "end"); } return; }
    if (e.key === "Tab") {
      stop(); flush(); const nid = (pending && wrap === pending.wrap) ? commitPending() : id; if (!nid || !store.node(nid)) return;
      dv.osel = nid; const at = cr ? cr.at : "end";
      const m = store.undoMark();
      (e.shiftKey ? dv.outdent() : dv.indent()).then(() => { const k = store.undoMark() - m; if (k > 0) { groups.push({ n: k, mark: store.undoMark() }); typedSinceOp = false; } focusId(dv.osel, at); });
      return;
    }
    if (mod && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      stop(); flush(); if (!store.node(id)) return; dv.osel = id;
      group(() => dv.moveLine(e.key === "ArrowUp" ? -1 : 1));
      focusId(id, cr ? cr.at : "end"); return;
    }
    if (mod && !e.shiftKey && (e.key === "z" || e.key === "Z")) { if (undoGroup(true)) { stop(); const b = dv.osel && blocks.get(dv.osel); if (b && b.tx) setCaret(b.tx, "end"); } return; }
    if (mod && /^[biu]$/i.test(e.key)) { stop(); dv.showMsg("Formatting isn't edited here; bold and links you already have are kept."); return; }
    if (e.key === "Backspace" && cr && cr.collapsed && cr.at === 0 && !mod) { stop(); joinUp(wrap); return; }
    if (e.key === "Delete" && cr && cr.collapsed && cr.at === textOf(tx).length && !mod) { stop(); const next = neighbour(wrap, 1); if (next) { const at = cr.at; saveBlock(tx); joinUp(next); } return; }
    if ((e.key === "ArrowUp" && !e.shiftKey && onEdgeLine(tx, true)) || (e.key === "ArrowLeft" && !e.shiftKey && cr && cr.collapsed && cr.at === 0)) {
      const p = neighbour(wrap, -1); if (p) { stop(); focusId(p.dataset.id || "pending", "end"); } return;
    }
    if ((e.key === "ArrowDown" && !e.shiftKey && onEdgeLine(tx, false)) || (e.key === "ArrowRight" && !e.shiftKey && cr && cr.collapsed && cr.at === textOf(tx).length)) {
      const n = neighbour(wrap, 1); if (n) { stop(); focusId(n.dataset.id || "pending", 0); } return;
    }
  });
  flow.addEventListener("input", (e) => {
    const tx = e.target.closest && e.target.closest(".wtx"); if (!tx) return;
    typedSinceOp = true;
    clearTimeout(saveTimer);
    if (/^\s*(?:[-*]\s+)?\[( |x|X)?\]\s/.test(textOf(tx))) { saveBlock(tx); return; }   // "[ ] ": a to-do now
    saveTimer = setTimeout(() => { const w = tx.closest(".wblk"); if (!(w && checking.has(w.dataset.id))) saveBlock(tx); }, 700);
  });
  // Pasting several paragraphs makes several lines; formatting from elsewhere is left behind.
  flow.addEventListener("paste", (e) => {
    const tx = e.target.closest && e.target.closest(".wtx"); if (!tx) return;
    e.preventDefault();
    const text = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
    const parts = text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (parts.length <= 1) { document.execCommand("insertText", false, parts[0] || text.replace(/\s+/g, " ")); return; }
    const cr = caret(tx); if (!cr) return;
    const cur = textOf(tx), before = cur.slice(0, cr.at), after = cur.slice(cr.end);
    tx.textContent = before + parts[0];
    let id = (pending && tx === pending.tx) ? commitPending() : tx.closest(".wblk").dataset.id;
    if (!id) return;
    clearTimeout(saveTimer);
    saveBlock(tx);
    group(() => {
      const p = store.parentOf(id); if (!p) return;
      let at = dv.fullIndex(p, id) + 1, last = id;
      parts.slice(1).forEach((line, k) => {
        const words = k === parts.length - 2 ? line + after : line;
        last = store.create(p, at++, edit.newName(words), "bullets");
      });
      if (after && last === id) { const n = store.node(id); store.rename(id, edit.retype(n.name, before + parts[0] + after), { quiet: true, base: n.name }); }
      store.touch([p, id]); dv.wrote(); blocks.delete(id); dv.osel = last; dv.draw();
      focusId(last, Math.max(0, textOf(blocks.get(last) && blocks.get(last).tx).length - after.length));
    });
  });
  flow.addEventListener("drop", (e) => { if (e.target.closest && e.target.closest(".wtx")) e.preventDefault(); });
  flow.addEventListener("focusin", (e) => {
    const tx = e.target.closest && e.target.closest(".wtx"); if (!tx || busy) return;
    const wrap = tx.closest(".wblk");
    const id = pending && wrap === pending.wrap ? null : wrap.dataset.id;
    if (id && id !== dv.osel) { dv.osel = id; mark(); drawToc(); dv.side(); }
    if (id && store.node(id)) bases.set(id, store.node(id).name);
    if (id) setTimeout(() => { if (document.activeElement === tx) checkBlock(id, tx); }, 350);
  });
  /* The change check (as in the other views): before you change a paragraph, read it live from WorkFlowy, so an edit
     made elsewhere is never overwritten by older text on this page. Only when you stay in a paragraph (not while
     moving through them with the arrow keys), at most once a minute per line. */
  const checking = new Set(), checkedAt = new Map(), bases = new Map();
  function checkBlock(id, tx) {
    if (checking.has(id) || Date.now() - (checkedAt.get(id) || 0) < 60000) return;
    checking.add(id); checkedAt.set(id, Date.now());
    const start = textOf(tx);
    store.checkLive(id).then((r) => {
      checking.delete(id);
      if (!r || !r.changed.name) return;
      const b = blocks.get(id);
      if (!b || b.tx !== tx || !tx.isConnected) { store.adopt(id, { name: r.name }); return; }
      if (textOf(tx) !== start) return;                               // already typed: the first save will find it and ask
      store.adopt(id, { name: r.name }); bases.set(id, r.name); fill(tx, r.name, store.node(id)); b.key = null;
      if (document.activeElement === tx) setCaret(tx, "end");
      dv.showMsg("This paragraph was changed elsewhere (in WorkFlowy or on another computer). You're editing the latest text.");
    });
  }
  // After "Keep theirs" / "Use mine": show the line's text as it is now.
  function adopted(id) {
    const b = blocks.get(id), n = store.node(id); if (!b || !n) return;
    bases.set(id, n.name);
    if (b.tx) { fill(b.tx, n.name, n); b.key = null; if (document.activeElement === b.tx) setCaret(b.tx, "end"); }
  }
  flow.addEventListener("focusout", (e) => {
    const tx = e.target.closest && e.target.closest(".wtx"); if (!tx || busy) return;
    clearTimeout(saveTimer);
    saveBlock(tx);
    { const n = tx.isConnected && document.activeElement !== tx && store.node(idOf(tx)); if (n && textOf(tx) === edit.flat(n.name) && (tx.querySelector(".olcode") || render.prio(n) || /[~@]/.test(n.name))) { fill(tx, n.name, n); tx.closest(".wblk").className = tx.closest(".wblk").className.replace(/ olp\d/, "") + render.prio(n); } }      // codes typed or changed become badges
    setTimeout(() => { if (pending && pending.tx === tx && document.activeElement !== tx && !textOf(tx).trim()) { pending.wrap.remove(); pending = null; } }, 0);
  });
  flow.addEventListener("click", (e) => {
    const ck = e.target.closest(".wck");
    if (ck) { const id = idOf(ck); if (id && store.node(id)) { flush(); dv.osel = id; group(() => dv.toggleDone()); } return; }
    const note = e.target.closest(".wnote");
    if (note) { const id = idOf(note); if (id) { flush(); dv.osel = id; dv.draw(); dv.startNoteEdit(); } return; }
    const w = e.target.closest(".wblk");
    if (w && !e.target.closest(".wtx") && w.dataset.id) { dv.osel = w.dataset.id; mark(); drawToc(); dv.side(); }
  });

  /* ---------- moving fast ----------
     Alt+↑ / Alt+↓: the previous / next heading. Alt+PgUp / Alt+PgDn: the previous / next section (sheet).
     Ctrl+G: go to a heading by name. Typing carries on in the heading you land on; otherwise it is selected. */
  function jumpTo(id, typing) {
    const b = blocks.get(id); if (!b) return;
    flush();
    dv.osel = id; mark(); drawToc(); dv.side();
    b.wrap.scrollIntoView({ block: "start" });
    if (typing && b.tx && editable(b.wrap)) setCaret(b.tx, "end"); else page.focus({ preventScroll: true });
    pinSection();
  }
  function curIndex() {
    let k = items.findIndex((it) => it.id === dv.osel);
    if (k < 0) {                                                       // nothing selected on the page: start from what is in view
      const top = page.getBoundingClientRect().top + 60;
      const w = allBlocks().find((x) => x.getBoundingClientRect().bottom > top);
      k = w ? items.findIndex((it) => it.id === w.dataset.id) : -1;
    }
    return k;
  }
  function jumpHeading(d) {
    const k = curIndex();
    for (let i = k + d; i >= 0 && i < items.length; i += d) if (listed(items[i])) return items[i].id;
    return null;
  }
  function jumpSection(d) {
    const list = [...flow.querySelectorAll(".wsheet")]; if (!list.length) return null;
    const b = dv.osel && blocks.get(dv.osel);
    let k = b ? list.indexOf(b.wrap.closest(".wsheet")) : -1;
    const first = (sh) => sh && sh.querySelector(".wblk") && sh.querySelector(".wblk").dataset.id;
    // Alt+PgUp in the middle of a section goes to its start first
    if (d < 0 && k >= 0 && first(list[k]) !== dv.osel) return first(list[k]);
    k = Math.max(-1, Math.min(list.length, k + d));
    return first(list[k]) || null;
  }
  host.addEventListener("keydown", (e) => {
    if (!dv.open || dv.mode !== "writer") return;
    const typing = !!(e.target.closest && e.target.closest(".wtx"));
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === "g" || e.key === "G")) { e.preventDefault(); e.stopPropagation(); openGoto(typing); return; }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key === "Backspace" && dv.edit) {
      e.preventDefault(); e.stopPropagation();
      const w = e.target.closest && e.target.closest(".wblk");
      deleteHere(w ? (pending && w === pending.wrap ? "pending" : w.dataset.id) : dv.osel, typing);
      return;
    }
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const to = e.key === "ArrowUp" ? jumpHeading(-1) : e.key === "ArrowDown" ? jumpHeading(1) : e.key === "PageUp" ? jumpSection(-1) : e.key === "PageDown" ? jumpSection(1) : undefined;
    if (to === undefined) return;
    e.preventDefault(); e.stopPropagation();
    if (to) jumpTo(to, typing); else dv.showMsg(e.key.startsWith("Page") ? (e.key === "PageUp" ? "This is the first section." : "This is the last section.") : (e.key === "ArrowUp" ? "No heading above." : "No heading below."));
  }, true);

  // Ctrl+G: a box over the page; type part of a heading's name, ↑ ↓ to choose, Enter to go there, Esc to close.
  const goto = el("div", "wgoto"); goto.hidden = true;
  const gq = el("input", "wgotoq"); gq.type = "text"; gq.placeholder = "Go to a heading…"; gq.setAttribute("aria-label", "Go to a heading"); gq.autocomplete = "off"; gq.spellcheck = false;
  const gl = el("div", "wgotol"); gl.setAttribute("role", "listbox");
  goto.append(gq, gl);
  host.append(goto);
  let gHits = [], gHi = 0, gTyping = false;
  function pathOf(it) {
    const byId = new Map(items.map((x) => [x.id, x])), names = [];
    for (let p = it.parentId; p && byId.has(p); p = byId.get(p).parentId) names.unshift(dv.nameOf(p));
    return names.join(" › ");
  }
  function fillGoto() {
    const q = gq.value.trim().toLowerCase();
    const heads = items.filter(listed);
    let hits = heads;
    if (q) {
      const starts = [], within = [];
      for (const it of heads) { const n = dv.nameOf(it.id).toLowerCase(); if (n.startsWith(q)) starts.push(it); else if (n.includes(q)) within.push(it); }
      hits = [...starts, ...within];
    }
    gHits = hits.slice(0, 50); gHi = Math.min(gHi, Math.max(0, gHits.length - 1));
    gl.replaceChildren();
    if (!gHits.length) { gl.append(el("div", "wmsg", heads.length ? "No heading matches." : "This document has no headings yet.")); return; }
    gHits.forEach((it, k) => {
      const r = el("div", "wgotoi" + (k === gHi ? " hi" : "")); r.dataset.k = k; r.setAttribute("role", "option");
      r.append(el("span", "wgoton", dv.nameOf(it.id) || "Untitled"));
      const path = pathOf(it); if (path) r.append(el("span", "wgotop", path));
      gl.append(r);
    });
    const hi = gl.querySelector(".hi"); if (hi) hi.scrollIntoView({ block: "nearest" });
  }
  function openGoto(typing) {
    gTyping = typing; flush();
    const pr = page.getBoundingClientRect(), hr = host.getBoundingClientRect();
    goto.style.left = pr.left - hr.left + Math.max(12, (pr.width - 520) / 2) + "px"; goto.style.width = Math.min(520, pr.width - 24) + "px";
    goto.hidden = false; gq.value = ""; gHi = 0; fillGoto(); gq.focus();
  }
  function closeGoto(to) {
    goto.hidden = true;
    if (to) jumpTo(to, gTyping);
    else { const b = dv.osel && blocks.get(dv.osel); if (gTyping && b && b.tx) setCaret(b.tx, "end"); else page.focus({ preventScroll: true }); }
  }
  gq.addEventListener("input", () => { gHi = 0; fillGoto(); });
  gq.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (gHits.length) { gHi = (gHi + (e.key === "ArrowDown" ? 1 : -1) + gHits.length) % gHits.length; fillGoto(); } }
    else if (e.key === "Enter") { e.preventDefault(); closeGoto(gHits[gHi] && gHits[gHi].id); }
    else if (e.key === "Escape") { e.preventDefault(); closeGoto(null); }
  });
  gq.addEventListener("blur", () => setTimeout(() => { if (!goto.hidden && !goto.contains(document.activeElement)) goto.hidden = true; }, 150));
  gl.addEventListener("mousedown", (e) => { const r = e.target.closest(".wgotoi"); if (r) { e.preventDefault(); closeGoto(gHits[Number(r.dataset.k)].id); } });

  /* ---------- for the rest of Document view ---------- */
  dv.writer = {
    draw,
    flush,
    rows: () => items.map((it) => ({ id: it.id, depth: it.depth })),
    move(d, abs) {                                                     // ↑ ↓ while not typing: select the block above / below
      if (!items.length) return;
      let k = items.findIndex((it) => it.id === dv.osel);
      k = abs != null ? (abs < 0 ? items.length - 1 : abs) : Math.max(0, Math.min(items.length - 1, (k < 0 ? 0 : k) + d));
      dv.osel = items[k].id; mark(); drawToc(); dv.side();
      const b = blocks.get(dv.osel); if (b) b.wrap.scrollIntoView({ block: "nearest" });
    },
    editSel() { const id = dv.osel; if (id && blocks.get(id)) focusId(id, "end"); else if (items.length) { dv.osel = items[0].id; focusId(dv.osel, "end"); } else newAfter(null); },
    newAfter: (id) => newAfter(id),
    focusPage: () => page.focus({ preventScroll: true }),
    reveal() { revealWanted = true; },
    adopted,
    unsaved() {                                                        // typed text that hasn't been handed to the store yet
      if (pending && textOf(pending.tx).trim()) return true;
      const a = document.activeElement, w = a && a.classList && a.classList.contains("wtx") && flow.contains(a) ? a.closest(".wblk") : null;
      const n = w && store.node(w.dataset.id);
      return !!n && edit.retype(n.name, textOf(a)) !== n.name;
    },
    undoGroup: () => undoGroup(false),
  };
  if (dv.mode === "writer") dv.draw();
})();
