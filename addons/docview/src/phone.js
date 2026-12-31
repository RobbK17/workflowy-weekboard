/* Document view on the phone page (/m), in two views of the same document: Outline, an indented list you fold and edit in
   place, and Writer, the document as a page (a tap on a paragraph makes it a text box, right there). It uses
   the same store, drawing and editing helpers as the desktop (store.js, render.js, edit.js); build.js puts those and this
   file into mobile.js. Without a connection it shows the documents kept on the phone (phonekeep.js), to read only: its saves
   never go into the phone page's offline queue.

   Off until Settings > Document view > "Show on the phone" is ticked on the desktop board. Opened from the ⋯ menu
   (window.wbMenu) or from a task's or group's menu, "Open as document" (window.wbItemMenu, board 1.6.28).

   While a line is being edited its row (and so its text box) is never taken out of the page, only what is around it is
   drawn again. Taking it out would close the keyboard. */
(function () {
  "use strict";
  const ol = window.wbOutline, st = ol.store, render = ol.render, edit = ol.edit, TOP = ol.TOP;
  if (typeof store === "undefined" || typeof openSheet !== "function") return;      // not the phone page
  const ls = store;                                                  // the page's localStorage helper
  const readLs = (k, d) => { try { const v = JSON.parse(ls.get("m.doc." + k, "null")); return v === null ? d : v; } catch (e) { return d; } };
  const writeLs = (k, v) => ls.set("m.doc." + k, JSON.stringify(v));
  const sign = (b, text) => { if (typeof signText === "function") signText(b, text); else b.textContent = text; return b; };      // the page's line icons (board 1.6.49)
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const local = () => document.documentElement.dataset.storage === "local";      // no WorkFlowy behind this board
  const RECENT = 8, STEP = 22, HOLD = 450, UNFOLD_MAX = 400;

  /* ---------- the screen ---------- */
  const panel = mk("section", "dvp"); panel.id = "dvPhone"; panel.hidden = true; panel.setAttribute("aria-label", "Document view");
  const head1 = mk("header"), back = mk("button", "ib", "‹"), name = mk("button", "dvpick"), where = mk("button", "dvwhere"), undoB = mk("button", "ib", "↶"), moreB = mk("button", "ib", "⋯");
  back.setAttribute("aria-label", "Back"); undoB.setAttribute("aria-label", "Undo"); moreB.setAttribute("aria-label", "Document menu");
  sign(undoB, "↶");
  const title = mk("span", "dvtitle"), sub = mk("small"), names = mk("div", "dvname"); name.append(title); where.append(sub); where.setAttribute("aria-label", "Where you are"); names.append(name, where); head1.append(back, names, undoB, moreB);
  const seg = mk("div", "dvseg"), segB = {}; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "View");
  for (const [v, label] of [["outline", "Outline"], ["writer", "Writer"], ["info", "Info"]]) { const b = segB[v] = mk("button", "", label); b.onclick = () => switchView(v); seg.append(b); }
  const jump = sign(mk("button", "dvjump"), "☰"); jump.hidden = true; jump.setAttribute("aria-label", "Jump to heading");
  const list = mk("div", "dvlist"), bar = mk("div", "dvbar"); bar.hidden = true; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Line");
  const note = mk("div", "dvbusy"); note.hidden = true; note.setAttribute("role", "status");
  const offS = mk("div", "dvoff"); offS.hidden = true; offS.setAttribute("role", "status");
  panel.append(head1, seg, offS, note, list, jump, bar); document.body.append(panel);

  let doc = null, trail = [], rows = [], ed = null, problem = "";
  let dirty = false, reloading = false, holdDraw = 0, seq = 0;
  let open = new Set(readLs("open", [])), hideDone = readLs("hideDone", false);
  let mode = ["writer", "info"].includes(readLs("view", "outline")) ? readLs("view", "outline") : "outline";
  const scrolls = new Map(), lines = new Map();                       // for each document: how far it was scrolled, and the line you are on
  const keepOpen = () => writeLs("open", [...open].filter((x) => !String(x).startsWith("tmp-")).slice(-500));
  st.onWrite = () => { dirty = true; };                               // the day behind this screen has to be read again

  // the panel is as tall as what the keyboard leaves free (iPhones and Android lay the keyboard over the page)
  const vv = window.visualViewport;
  // and leaves the phone page's tabs in view under it, unless its own bar, a note or the keyboard needs the room
  // ‹ is there when there is a document, or a line in Info, to go back to. To leave, there are the tabs; when they are not in view (switched off, or under the bar or the keyboard), ‹ is
  function showBack() { back.hidden = panel.classList.contains("dvtabs") && !trail.length && !(mode === "info" && steps.length); }
  function size() {
    if (panel.hidden) return; const t = document.getElementById("tabs"), h = vv ? vv.height : window.innerHeight, room = t && !t.hidden && bar.hidden && !panel.querySelector(".dvnote") && h > window.innerHeight - 100 ? t.offsetHeight : 0;
    panel.style.top = (vv ? vv.offsetTop : 0) + "px"; panel.style.height = h - room + "px"; panel.classList.toggle("dvtabs", !!room); showBack();
  }
  function fit() { if (panel.hidden) return; size(); if (ed && ed.el) ed.el.scrollIntoView({ block: "nearest" }); }
  if (window.ResizeObserver && document.getElementById("tabs")) new ResizeObserver(size).observe(document.getElementById("tabs"));      // a tab was switched on or off
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }

  /* ---------- questions: a box that waits for an answer (a sheet can be tapped away; these can't) ---------- */
  let asking = Promise.resolve();
  function ask(heading, text, buttons, extra) {
    const run = () => new Promise((done) => {
      const shade = mk("div", "dvask"), box = mk("div", "dvbox"); shade.setAttribute("role", "alertdialog"); shade.setAttribute("aria-modal", "true"); shade.setAttribute("aria-label", heading);
      box.append(mk("h3", "", heading)); for (const t of [].concat(text || [])) if (t) box.append(mk("p", "", t));
      if (extra) box.append(extra);
      for (const [label, value, cls] of buttons) { const b = mk("button", "sbtn " + (cls || ""), label); b.onclick = () => { shade.remove(); done(value); }; box.append(b); }
      shade.append(box); document.body.append(shade);
    });
    return (asking = asking.then(run, run));
  }

  /* ---------- drawing ---------- */
  const shownName = (n) => render.plain(n.name || "").trim() || n.label || "(empty)";
  const shortName = (n) => render.short(shownName(n), n);      // without a task's codes (the new look), to show; what is copied keeps them
  const hushed = (n) => plain(n.name || "").replace(TOKEN, "🔒").trim() || "(empty)";      // never the readable words: for what is stored, or stays on the screen
  const isTable = (n) => n && n.layoutMode === "table";
  const foldable = (n) => n.childCount !== 0;
  function flatten() {
    const out = [], top = st.peek(doc); if (!top) return out;
    const walk = (pid, depth, seen) => {
      const e = st.peek(pid);
      if (!e) { out.push({ kind: "wait", parent: pid, depth }); return; }
      const draft = ed && ed.draft && st.realId(ed.parent) === st.realId(pid) ? ed : null;
      const put = () => out.push({ kind: "draft", parent: pid, index: ed.index, depth });
      e.children.forEach((n, index) => {
        if (draft && draft.index === index) put();
        if (hideDone && n.completedAt && !(ed && ed.id === n.id)) return;
        out.push({ kind: "line", n, id: n.id, parent: pid, index, depth });
        const newInside = ed && ed.draft && st.realId(ed.parent) === n.id;       // the first line of a line with nothing inside
        if (seen.has(n.id) || !(newInside || (spread(n.id) && foldable(n)))) return;       // seen: a mirror inside itself, once is enough
        if (isTable(n)) out.push({ kind: "table", id: n.id, parent: n.id, depth: depth + 1 });
        else walk(n.id, depth + 1, new Set([...seen, n.id]));
      });
      if (draft && draft.index >= e.children.length) put();
      if (e.truncated) out.push({ kind: "say", depth, text: `Showing the first ${e.children.length} of ${e.truncated} lines` });
    };
    if (top.layoutMode === "table") out.push({ kind: "table", id: doc, parent: doc, depth: 0 }); else walk(doc, 0, new Set([doc]));
    return out;
  }
  const away = () => shelf.away || navigator.onLine === false;         // no connection: what is shown is this phone's copy, to read only
  const NEEDS = "Editing needs a connection";
  const readOnly = () => { if (away()) return true; const e = st.peek(doc); return !!(e && (e.layoutMode === "table" || e.tableRow)); };
  const spread = (id) => mode === "writer" || open.has(id);          // Writer shows everything, folded in Outline or not
  const rowOf = (id) => rows.find((r) => r.kind === "line" && r.id === id);

  function tableEl(id) {
    const box = mk("div", "dvgrid"), e = st.peek(id);
    if (!e || !e.table) { box.textContent = gaps.has(id) ? NOT_SAVED : "Loading…"; if (!gaps.has(id)) st.load(id).catch(() => {}); return box; }
    const t = mk("table");
    e.table.rows.forEach((r, k) => { const tr = mk("tr"); for (const c of r.cells) { const d = mk(k ? "td" : "th"); d.append(render.name(c.name || " ")); tr.append(d); } t.append(tr); });
    box.append(t); return box;
  }
  function lineEl(r) {
    const n = r.n, isDone = !!n.completedAt, el = mk("div", "dvr dv-" + (n.layoutMode || "bullets") + (isDone ? " done" : "") + render.prio(n)); el.dataset.id = n.id;
    if (foldable(n)) {
      const on = open.has(n.id), f = mk("button", "dvf", on ? "▾" : "▸"); f.setAttribute("aria-expanded", String(on)); f.setAttribute("aria-label", (on ? "Close " : "Open ") + shownName(n)); el.append(f);
    } else el.append(mk("span", "dvf"));
    if (n.layoutMode === "todo") { const c = mk("button", "dvm dvck", render.glyph(n)); c.setAttribute("role", "checkbox"); c.setAttribute("aria-checked", String(isDone)); c.setAttribute("aria-label", shownName(n)); el.append(c); }
    else el.append(mk("span", "dvm", render.glyph(n)));
    const x = mk("div", "dvx"), t = mk("div", "dvt"); const clip = render.clip(n); if (clip) t.append(clip, " ");
    t.append(render.line(n)); x.append(t);
    if (n.note) x.append(mk("div", "dvn", edit.shown(n.note).trim().slice(0, 300)));
    el.append(x);
    if (n.childCount && !open.has(n.id)) el.append(mk("span", "dvc", String(n.childCount)));
    const m = mk("button", "dvmore", "⋯"); m.setAttribute("aria-label", "Menu for " + shownName(n)); el.append(m);
    return el;
  }
  // the row being edited: made once, then kept
  function editEl(r) {
    if (!ed.el) {
      ed.el = mk("div", "dvr dved"); ed.mark = mk("span", "dvm");
      const ta = ed.ta = mk("textarea", "dvta"); ta.rows = 1; ta.value = ed.value; ta.setAttribute("aria-label", "Line text"); ta.setAttribute("enterkeyhint", "enter"); ta.autocapitalize = "sentences"; ta.placeholder = ed.draft ? "New line" : "";
      ed.el.append(mk("span", "dvf"), ed.mark, ta); wire(ed, ta);
    }
    const layout = r.kind === "draft" ? ed.layout : r.n.layoutMode;
    ed.mark.textContent = r.kind === "draft" ? ({ todo: "☐", numbered: "1." }[layout] || "•") : render.glyph(r.n);
    ed.mark.classList.toggle("dvck", layout === "todo"); ed.mark.classList.toggle("dvnum", layout === "numbered");
    ed.el.classList.toggle("done", !!(r.n && r.n.completedAt));
    return ed.el;
  }
  const grow = (ta) => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };

  function draw() {
    if (panel.hidden || reloading || holdDraw || drag) return;
    const e = doc && st.peek(doc);
    title.textContent = doc === TOP ? "Home" : e ? shortName(e) : (recent().find((x) => x.id === doc) || {}).name || "Document";
    showWhere(); showBack();
    undoB.disabled = (!st.undoMark() && !ed) || (away() && !ed); showBar(); showOff();
    for (const v in segB) segB[v].setAttribute("aria-pressed", String(v === mode));
    list.classList.toggle("dvw", mode === "writer"); list.classList.toggle("dvi", mode === "info"); jump.hidden = true;
    if (!e) {
      ed = null; showBar(); list.textContent = "";
      const m = mk("div", "empty", problem || "Loading…"); list.append(m);
      if (problem) { const again = mk("button", "nbtn", "Try again"), other = mk("button", "nbtn", "Choose another document"); again.onclick = () => openDoc(doc); other.onclick = choose; const w = mk("div", "dvfix"); w.append(again, other); list.append(w); }
      return;
    }
    if (mode === "info") return drawInfo();
    rows = flatten();
    if (picked && !ed && !rows.some((r) => r.kind === "wait") && !rowOf(st.realId(lines.get(doc)))) { picked = false; showBar(); }      // it is out of sight (closed, completed or gone): the bar must not change it
    if (mode === "outline") for (const r of rows) if (r.kind === "wait" && !gaps.has(r.parent)) st.load(r.parent).catch(() => {});
    let editing = ed && rows.find((r) => (ed.draft ? r.kind === "draft" : r.kind === "line" && r.id === ed.id));
    if (ed && !editing) {                                             // the line went away (deleted elsewhere) while it was being edited
      const was = ed; ed = null; showBar();
      if (was.ta && was.ta.value.trim() && was.ta.value !== was.start) lostText("The line you were editing isn't there any more", [{ value: was.ta.value }], 0);
    }
    if (mode === "writer") return drawPage(e, editing);
    const made = rows.map((r) => {
      const el = r === editing ? editEl(r) : r.kind === "line" ? lineEl(r) : r.kind === "table" ? tableEl(r.id) : mk("div", "dvsay", r.kind === "wait" ? (gaps.has(r.parent) ? NOT_SAVED : "Loading…") : r.text);
      el.style.setProperty("--d", r.depth); return el;
    });
    const end = [];
    if (!rows.length) end.push(mk("div", "empty", hideDone && e.children.length ? "Everything here is completed" : "Nothing in this document yet"));
    if (!readOnly()) { const a = mk("button", "dvadd", "+ Add line"); a.onclick = () => addAtEnd(); end.push(a); }
    const pivot = editing ? ed.el : null, at = list.scrollTop;
    if (pivot && pivot.parentNode === list) {                         // everything but the row being edited
      for (const c of [...list.children]) if (c !== pivot) c.remove();
      const k = made.indexOf(pivot); pivot.before(...made.slice(0, k)); pivot.after(...made.slice(k + 1), ...end);
    } else list.replaceChildren(...made, ...end);
    list.scrollTop = at;
    if (editing) focusEd(); mark();
  }
  function focusEd() {
    grow(ed.ta);
    if (ed.fresh) { const p = ed.caret === undefined ? ed.ta.value.length : ed.caret; ed.fresh = false; ed.ta.focus({ preventScroll: true }); ed.ta.setSelectionRange(p, p); ed.el.scrollIntoView({ block: "nearest" }); }
  }
  // The line you are on: the last one you edited, ticked, opened a menu or note of, moved or jumped to. Marked in both views.
  function mark() {
    for (const x of list.querySelectorAll(".dvcur")) { x.classList.remove("dvcur"); x.removeAttribute("aria-current"); }
    unlockShown(); showWhere(); const el = !ed && lines.has(doc) && byId(lines.get(doc)); if (el) { el.classList.add("dvcur"); el.setAttribute("aria-current", "true"); }
  }
  /* ---------- where you are: the small line under the name, and the list of levels it opens ---------- */
  // the lines from the document down to the one you are on, that one last; [] when there is none (or it isn't read yet)
  function levels() {
    const id = lines.has(doc) && st.realId(lines.get(doc)); if (!id || !st.node(id)) return [];
    const up = upFrom(id); return st.parentOf(up.length ? up[up.length - 1] : id) === doc ? [...up.reverse(), id] : [];
  }
  let shownPath = "";
  function showWhere() {
    if (st.pending) { sub.textContent = "Saving…"; shownPath = ""; return; }
    const e = st.peek(doc); if (!e) { sub.textContent = ""; shownPath = ""; return; }
    // the whole way: Home, what the document is in, the document, down to the line you are on
    const all = ["Home", ...(doc === TOP ? [] : [...e.path.map((p) => render.plain(p.name).trim() || "(empty)"), shortName(e)]), ...levels().map((id) => shortName(st.node(id)))];
    const key = all.join("\n") + sub.clientWidth; if (key === shownPath) return; shownPath = key;
    // too long: levels in the middle become "…", never Home or the line itself
    const put = (l) => { sub.textContent = l.join(" › "); return sub.scrollWidth <= sub.clientWidth; };
    if (put(all)) return;
    for (let from = 2; from < all.length; from++) if (put(["Home", "…", ...all.slice(from)])) return;
  }
  // a level inside the document: that line, on the screen and selected
  function goTo(id) { for (const p of upFrom(id)) open.add(p); keepOpen(); keep = null; draw(); select(id); const el = byId(id); if (el) el.scrollIntoView({ block: "center" }); }
  where.onclick = () => {
    finish(); const e = st.peek(doc); if (!e) return; const inside = levels();
    openSheet((s) => {
      head(s, "Where you are"); const out = mk("div", "dvhits"); s.append(out);
      const row = (depth, label, fn, now) => { const b = mk("button", "sbtn dvgo" + (now ? " now" : ""), label); b.style.setProperty("--d", Math.min(depth, 6)); if (now) b.setAttribute("aria-current", "true"); b.onclick = () => { closeSheet(); fn(); }; out.append(b); };
      if (doc !== TOP) { out.append(mk("div", "dvgrp", "Above this document")); row(0, "Home", () => openDoc(TOP, true)); e.path.forEach((p, k) => row(k + 1, render.plain(p.name).trim() || "(empty)", () => openDoc(p.id, true))); }
      out.append(mk("div", "dvgrp", "In this document")); row(0, title.textContent, () => { if (mode === "info") return go(doc); unselect(); keep = null; list.scrollTop = 0; }, !inside.length);
      inside.forEach((id, k) => row(k + 1, shortName(st.node(id)), () => (mode === "info" ? go(id, inside.slice(0, k)) : goTo(id)), k === inside.length - 1));
      sbtn(s, "Cancel", closeSheet, "cancel"); const now = out.querySelector(".now"); if (now) now.scrollIntoView({ block: "nearest" });
    });
  };

  // Selected: marked, and with the bar. A tap selects a line, a tap on the selected one edits it (as on the desktop).
  let picked = false;
  const selected = () => (picked && !ed && mode !== "info" && !readOnly() && lines.has(doc) && st.node(lines.get(doc)) ? st.realId(lines.get(doc)) : null);
  function showBar() { const s = selected(); bar.hidden = !ed && !s; bar.classList.toggle("dvsel", !!s); panel.classList.toggle("dvbarred", !bar.hidden); size(); }
  function select(id) { finish(); lines.set(doc, id); picked = true; showBar(); mark(); const el = byId(id); if (el) el.scrollIntoView({ block: "nearest" }); }
  function unselect() { picked = false; lines.delete(doc); showBar(); mark(); }
  function onLine(id) { lines.set(doc, st.realId(id)); mark(); }
  // several changes, one redraw
  function batch(fn) { holdDraw++; try { return fn(); } finally { holdDraw--; draw(); } }

  /* ---------- Writer: the document as a page ----------
     As on the desktop, a line with lines inside it (or styled H1 to H3) is a heading, any other line is a paragraph, and each
     top-level heading starts a new sheet. Top-level lines with nothing inside that follow each other share one sheet, so a
     plain list isn't a stack of cards. Everything on the page has to be read first: a few lists at a time, in page order.
     Tapping a line makes it a text box, the same one (and bar) as in Outline. Paragraphs are never split or joined. */
  const PAGE_READS = 500, AT_ONCE = 6;
  let heads = [], reading = 0, lastPage = 0, keep = null;              // keep: { id, off }, the line that has to stay where it is on the screen
  const failed = new Set(), left = new Set();                         // lists that couldn't be read, and those past PAGE_READS
  const isHead = (n) => !isTable(n) && (foldable(n) || /^h[123]$/.test(n.layoutMode || ""));
  function missing() {
    const need = [], walk = (id, seen) => {
      const e = st.peek(id); if (!e) { if (!failed.has(id) && !left.has(id)) need.push(id); return; }
      for (const c of e.children) if (foldable(c) && !seen.has(c.id) && !(hideDone && c.completedAt)) { if (isTable(c)) { const t = st.peek(c.id); if (!t || !t.table) { if (!failed.has(c.id) && !left.has(c.id)) need.push(c.id); } } else walk(c.id, new Set([...seen, c.id])); }
    };
    walk(doc, new Set([doc])); return need;
  }
  let readers = 0, waiting = [];
  const readDone = () => new Promise((ok) => waiting.push(ok));      // resolves when the page has been read
  function readPage() {
    const my = reading = ++readers; let budget = PAGE_READS, busy = 0; const wait = missing();
    return new Promise((done) => {
      const step = () => {
        if (my !== reading) return done();
        while (busy < AT_ONCE && wait.length && budget > 0) {
          const id = wait.shift(); busy++; budget--;
          st.load(id).then((e) => { if (isTable(e) && !e.table) failed.add(id); if (!isTable(e)) wait.unshift(...e.children.filter((c) => foldable(c) && !(hideDone && c.completedAt) && !st.peek(c.id)).map((c) => c.id)); }, () => failed.add(id)).then(() => { busy--; step(); });
        }
        if (busy) return;
        for (const id of wait) left.add(id);
        reading = 0; done(); draw(); const w = waiting; waiting = []; w.forEach((ok) => ok());
      };
      step();
    });
  }
  const forget = () => { reading = 0; failed.clear(); left.clear(); const w = waiting; waiting = []; w.forEach((ok) => ok()); };
  const headCls = (n, depth) => (isHead(n) ? " dvh dvh" + (!depth ? 1 : /^h[123]$/.test(n.layoutMode || "") ? n.layoutMode[1] : Math.min(depth + 1, 4)) : "");
  function pageNote(n) { const x = mk("div", "dvbn"); x.append(render.name(n.note, { links: true })); return x; }
  function blockEl(n, depth, head) {
    const el = mk("div", "dvb dv-" + (n.layoutMode || "bullets") + headCls(n, depth) + (n.completedAt ? " done" : "") + render.prio(n)); el.dataset.id = n.id;
    const line1 = mk("div", "dvbl");
    if (n.layoutMode === "todo") { const c = mk("button", "dvck", render.glyph(n)); c.setAttribute("role", "checkbox"); c.setAttribute("aria-checked", String(!!n.completedAt)); c.setAttribute("aria-label", shownName(n)); line1.append(c); }
    else if (n.layoutMode === "numbered") line1.append(mk("span", "dvnum", render.glyph(n)));
    const t = mk("div", "dvt"), clip = render.clip(n); if (head) { t.setAttribute("role", "heading"); t.setAttribute("aria-level", String(Math.min(depth + 2, 6))); }
    if (clip) t.append(clip, " "); t.append(render.line(n)); line1.append(t); el.append(line1);
    if (n.note) el.append(pageNote(n));
    return el;
  }
  function drawPage(e, editing) {
    const need = missing();
    if (need.length && !reading) readPage();
    if (reading && !ed && Date.now() - lastPage < 300 && list.querySelector(".dvb")) return;      // while it is being read: not for every list that arrives
    lastPage = Date.now();
    // what stays where it is on the screen: the text box, else the line that becomes one, else the first line you can see
    const from = () => list.getBoundingClientRect().top, y = list.scrollTop, box = ed && ed.el && ed.el.isConnected ? ed.el : ed && !ed.draft && byId(ed.id);
    const at = box ? { off: box.getBoundingClientRect().top - from() } : keep || (y > 0 ? placeNow() : null);
    const out = []; heads = []; let sheet = null, plain = false;        // out: { el, kids }, one for each sheet
    const add = (...x) => { if (!sheet) out.push(sheet = { el: mk("div", "dvsheet"), kids: [] }); sheet.kids.push(...x); };
    const fresh = (head) => { if (!sheet || head || !plain) { sheet = null; add(); plain = !head; } };
    const stub = (id, text) => { const b = mk("button", "dvstub", text); b.onclick = () => { if (left.has(id)) openDoc(st.realId(id), true); else { failed.delete(id); draw(); } }; add(b); };
    const boxed = (r, cls) => { const el = editEl(r); el.className = "dvr dved" + cls + (r.n && r.n.completedAt ? " done" : ""); add(el); return el; };
    const walk = (pid, depth, seen) => {
      const en = st.peek(pid), draft = editing && editing.kind === "draft" && st.realId(ed.parent) === st.realId(pid);
      if (!en) { if (failed.has(pid)) stub(pid, away() ? NOT_SAVED : "Couldn't read this part. Tap to try again"); else if (left.has(pid)) stub(pid, "This document is very long. Tap to open this part on its own"); else add(mk("div", "dvsay", "Loading…")); return; }
      en.children.forEach((n, index) => {
        if (draft && ed.index === index) { if (!depth) fresh(false); boxed(editing, ""); }
        const me = editing && editing.kind === "line" && editing.id === n.id && editing.parent === pid; if (hideDone && n.completedAt && !me) return;
        const head = isHead(n); if (!depth) fresh(head);
        const el = me ? boxed(editing, headCls(n, depth)) : blockEl(n, depth, head); if (!me) add(el);
        if (me && n.note) { const w = mk("div", "dvb"); w.dataset.id = n.id; w.append(pageNote(n)); add(w); }
        if (head) heads.push({ id: n.id, el, depth, text: shortName(n) });
        if (isTable(n)) { const t = st.peek(n.id); if (t && t.table) add(tableEl(n.id)); else if (failed.has(n.id)) stub(n.id, "Couldn't read this table. Tap to try again"); else if (left.has(n.id)) stub(n.id, "Tap to open this table on its own"); else add(mk("div", "dvsay", "Loading…")); }
        else if (seen.has(n.id)) return;
        else if (foldable(n)) walk(n.id, depth + 1, new Set([...seen, n.id]));
        else if (editing && editing.kind === "draft" && st.realId(ed.parent) === n.id) boxed(editing, "");      // the first line of a line with nothing inside
      });
      if (draft && ed.index >= en.children.length) { if (!depth) fresh(false); boxed(editing, ""); }
      if (en.truncated) add(mk("div", "dvsay", `Showing the first ${en.children.length} of ${en.truncated} lines`));
    };
    if (e.note) { const w = mk("div", "dvb"); w.dataset.id = doc; w.append(pageNote(e)); add(w); sheet = null; }
    if (e.layoutMode === "table") add(tableEl(doc)); else walk(doc, 0, new Set([doc]));
    // the text box, and the sheet it is on, stay in the page: taking them out would close the keyboard
    const pivot = editing ? ed.el : null, old = pivot && pivot.parentNode && pivot.parentNode.parentNode === list ? pivot.parentNode : null;
    for (const x of out) {
      if (!old || !x.kids.includes(pivot)) { x.el.append(...x.kids); continue; }
      x.el = old; for (const c of [...old.children]) if (c !== pivot) c.remove(); const k = x.kids.indexOf(pivot); pivot.before(...x.kids.slice(0, k)); pivot.after(...x.kids.slice(k + 1));
    }
    const all = out.map((x) => x.el), tail = [];
    if (!all.length) tail.push(mk("div", "empty", hideDone && e.children.length ? "Everything here is completed" : "Nothing in this document yet"));
    if (!readOnly()) { const a = mk("button", "dvadd", "+ Add paragraph"); a.onclick = () => addAtEnd(); tail.push(a); }
    if (old) { for (const c of [...list.children]) if (c !== old) c.remove(); const k = all.indexOf(old); old.before(...all.slice(0, k)); old.after(...all.slice(k + 1), ...tail); }
    else list.replaceChildren(...all, ...tail);
    list.scrollTop = y; if (editing) grow(ed.ta);
    const el = at && (box ? (editing ? ed.el : null) : byId(at.id));
    if (el) list.scrollTop += el.getBoundingClientRect().top - from() - at.off;
    keep = reading && !box ? at : null; lastY = list.scrollTop;
    jump.hidden = heads.length < 2 || !!editing; showBar();
    if (editing) focusEd(); mark();
  }
  const byId = (id) => [...list.querySelectorAll("[data-id]")].find((x) => x.dataset.id === id);
  // the first line you can see, and how far it is from the top
  function placeNow() {
    const top = list.getBoundingClientRect().top, el = [...list.querySelectorAll("[data-id]")].find((x) => x.getBoundingClientRect().bottom > top + 4);
    return el ? { id: el.dataset.id, off: el.getBoundingClientRect().top - top } : null;
  }
  const upFrom = (id) => { const up = []; for (let p = st.parentOf(id); p && p !== doc && !up.includes(p); p = st.parentOf(p)) up.push(p); return up; };
  let came = null;
  function switchView(v) {
    if (v === mode) return; finish(); steps = []; stepping++; peeked.clear(); quiet();
    // what to keep in view: the line you are on, if it is on the screen; else the top of what you were reading
    const cur = lines.has(doc) && byId(lines.get(doc)), box = list.getBoundingClientRect(), c = cur && cur.getBoundingClientRect(), mine = c && c.bottom > box.top + 4 && c.top < box.bottom - 20 ? { id: cur.dataset.id, off: c.top - box.top } : null;
    const cur0 = mode === "info" && lines.has(doc) ? st.realId(lines.get(doc)) : mine && mine.id;
    if (cur0 && v === "outline") { for (const p of upFrom(cur0)) open.add(p); keepOpen(); }      // it may be inside a folded line
    const back = came && came.doc === doc && Math.abs(came.y - list.scrollTop) < 2 && came.line === lines.get(doc);
    const at = back ? came.at : mode === "info" ? (lines.has(doc) ? { id: st.realId(lines.get(doc)), off: box.height / 3 } : null) : mine || (list.scrollTop > 0 ? placeNow() : null);      // back: nothing moved since the last switch: the place it came from
    mode = v; viewBefore = null; writeLs("view", v); keep = v === "writer" ? at : null; list.scrollTop = 0; lastPage = 0; list.textContent = ""; draw();
    if (v === "outline" && at) for (const id of [at.id, ...upFrom(at.id)]) {      // the same line, or the folded one it is in
      const el = [...list.querySelectorAll(".dvr")].find((x) => x.dataset.id === id); if (el) { list.scrollTop = el.offsetTop - Math.max(0, at.off); break; }
    }
    came = { doc, at, y: list.scrollTop, line: lines.get(doc) };
  }
  /* ---------- Info: what is inside the line you are on, and numbers about it ----------
     Counted by the server (info.js) from its copy of the outline, so a big branch costs the phone one request. A tap on a
     line inside makes that the line, like opening the next column on the desktop; ‹ goes back the same way. */
  let counted = null, counting = "", steps = [], stepping = 0, whole = true;      // steps: { id, through } of the lines ‹ goes back to
  const ways = new Map();                                             // for each document: { id, up }, the line Info showed last and the lines it is in, to read those again
  const peeked = new Set();                                           // the lines of the list opened in place; closed again each time another line is shown
  const shut = new Set(readLs("infoShut", []));
  const infoLine = () => { const l = levels(); return l.length ? l[l.length - 1] : doc; };
  function leaveInfo() { if (mode === "info") switchView("outline"); }
  const many = (n, one, more) => n.toLocaleString() + " " + (n === 1 ? one : more || one + "s");
  function dayTime(at) {
    if (!at) return "Not known"; const d = new Date(typeof at === "number" && at < 1e12 ? at * 1000 : at), now = new Date(), t = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); if (isNaN(d)) return "Not known";
    const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    return days === 0 ? "Today, " + t : days === 1 ? "Yesterday, " + t : d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
  }
  async function count(id) {
    if (counting === id) return; counting = id; let r;
    try { await st.saved(); r = { id, d: await api("/docview/info?id=" + encodeURIComponent(st.realId(id))) }; } catch (e) { r = { id, error: e.message }; }
    if (counting !== id) return; counting = ""; if (st.pending) return draw();      // written meanwhile: count again
    counted = r; draw();
    if (r.error || id === TOP) return;
    try { const v = await api("/docview/versions?id=" + encodeURIComponent(st.realId(id))); if (counted === r) { r.v = v; draw(); } } catch (e) { if (counted === r) { r.v = { error: true }; draw(); } }
  }
  // Goes to a line of the list; its parents are read first, so it is known here and has a path. When something else was
  // tapped or opened while they were read, it is left alone. then(): what changes in steps, once it is there
  async function stepTo(id, through, then) {
    const my = ++stepping, at = seq, late = () => my !== stepping || at !== seq || mode !== "info" || panel.hidden;
    try { for (const x of through || []) await st.load(x); if (id !== doc) await st.load(id); } catch (e) { if (!late()) toast("Couldn't open it: " + e.message); return; }
    if (late()) return; then();
    if (id === doc) lines.delete(doc); else lines.set(doc, id); picked = false; peeked.clear(); list.scrollTop = 0; draw();
  }
  // through: the lines it is in, from the one shown down
  const go = (id, through) => { const from = { id: infoLine(), through: levels().slice(0, -1) }; if (from.id !== id) stepTo(id, through, () => steps.push(from)); };
  function drawInfo() {
    const id = infoLine(), e = st.peek(doc), n = id === doc ? { ...e, id: doc, name: doc === TOP ? "Home" : e.name } : st.node(id), now = counted && counted.id === id ? counted : null, d = now && now.d, out = [], y = list.scrollTop;
    if (!now) count(id); if (id !== doc) ways.set(doc, { id, up: levels().slice(0, -1) });
    const card = (cls) => { const c = mk("div", "dvsheet " + (cls || "")); out.push(c); return c; };
    const top = card("dvitop"), h = mk("h2"); top.dataset.id = id; if (n.layoutMode === "todo") h.append(sign(mk("span"), render.glyph(n)), " "); h.append(render.line(n)); if (n.completedAt) h.classList.add("done"); top.append(h);
    if (now && now.error) { top.append(mk("p", "dvisub", away() ? "Info needs a connection. Outline and Writer show the saved copy." : "Couldn't count this: " + now.error)); const b = mk("button", "nbtn", "Try again"); b.onclick = () => { counted = null; draw(); }; top.append(b); }
    else top.append(mk("p", "dvisub", d ? [many(d.all.words, "word"), many(d.all.lines, "line") + " inside", ...(d.all.tasks ? [`${d.all.done} of ${d.all.tasks} done`] : [])].join(" · ") : "Counting…"));
    if (n.note) { const x = mk("div", "dvbn"); x.append(render.name(n.note, { links: true })); x.onclick = (ev) => { if (!ev.target.closest("a")) openNoteBox(id); }; top.append(x); }
    if (id !== doc) { const r = mk("div", "dviact"), a = mk("button", "nbtn", "Show in Outline"), m = mk("button", "nbtn", "⋯"); a.onclick = () => { switchView("outline"); select(id); }; m.setAttribute("aria-label", "Menu for " + shownName(n)); m.onclick = () => lineMenu(id); if (!readOnly()) { const ed1 = sign(mk("button", "nbtn"), "✎ Edit"); ed1.onclick = () => startEdit(id); r.append(ed1); } r.append(a, m); top.append(r); }
    if (d) {
      const inside = card(), kids = d.children.filter((c) => !(hideDone && c.completedAt)), gone = d.children.length - kids.length;
      const h3 = mk("h3", "", isTable(n) ? "The table" : `What is inside (${(d.children.length + d.hidden).toLocaleString()})`), under = (c) => c.children.filter((k) => !(hideDone && k.completedAt)), holds = kids.filter((c) => under(c).length || c.more); inside.append(h3);
      if (holds.length) { const every = holds.every((c) => peeked.has(c.id)), b = mk("button", "dviall", every ? "Close all" : "Open all"); b.onclick = () => { for (const c of holds) if (every) peeked.delete(c.id); else peeked.add(c.id); draw(); }; h3.append(b); }
      if (isTable(n)) inside.append(tableEl(id)); else if (!d.children.length) inside.append(mk("p", "dvisub", "Nothing yet"));
      let num = 0;
      const row = (c, deep, says, through) => { const line = mk("div", "dvirow" + (deep ? " deep" : "") + (c.completedAt ? " done" : "")), b = mk("button", "dvimain"), t = mk("span", "dvt"), more = !deep && holds.includes(c);
        if (!deep) { const on = peeked.has(c.id), f = mk(more ? "button" : "span", "dvf", more ? (on ? "▾" : "▸") : ""); if (more) { f.setAttribute("aria-expanded", String(on)); f.setAttribute("aria-label", (on ? "Close " : "Open ") + shownName(c)); f.onclick = () => { if (on) peeked.delete(c.id); else peeked.add(c.id); draw(); }; } if (holds.length) line.append(f); }
        const g = { todo: c.completedAt ? "☑" : "☐", numbered: ++num + ".", table: "▦", h1: "H1", h2: "H2", h3: "H3" }[c.layoutMode] || (c.mirror ? "◆" : "•"); if (c.layoutMode !== "numbered") num = 0; b.append(sign(mk("span", "dvm"), g)); t.append(render.line(c)); b.append(t); if (says) b.append(mk("small", "", says)); if (!deep && (c.lines || c.rows)) b.append(mk("span", "dvigo", "›")); b.onclick = () => go(c.id, through); line.append(b); inside.append(line); };
      const size = (c) => (c.rows !== undefined ? many(c.rows, "row") : c.lines ? many(c.lines, "line") : "");
      for (const c of kids) {
        row(c, false, size(c) + (c.lines && c.rows === undefined ? " · " + many(c.words, "word") : ""), [id]); if (!peeked.has(c.id)) continue; const n0 = num; num = 0;
        for (const k of under(c)) row(k, true, size(k), [id, c.id]);
        if (c.more) { const b = mk("button", "dvimore", `and ${c.more.toLocaleString()} more`); b.onclick = () => go(c.id, [id]); inside.append(b); } num = n0;
      }
      if (gone) inside.append(mk("p", "dvisub", many(gone, "completed line") + " hidden")); if (d.hidden) inside.append(mk("p", "dvisub", `and ${d.hidden.toLocaleString()} more`));
      const fold = (key, label) => { const c = card(), b = mk("button", "dvifold", label + (shut.has(key) ? "  ▸" : "  ▾")); b.setAttribute("aria-expanded", String(!shut.has(key))); b.onclick = () => { if (shut.has(key)) shut.delete(key); else shut.add(key); writeLs("infoShut", [...shut]); draw(); }; c.append(b); return shut.has(key) ? null : c; };
      const x = whole ? d.all : d.own, num1 = fold("numbers", "Numbers");
      if (num1) {
        const sw = mk("div", "dvisw"); for (const [v, label] of [[true, "With everything inside"], [false, "This line only"]]) { const b = mk("button", "", label); b.setAttribute("aria-pressed", String(whole === v)); b.onclick = () => { whole = v; draw(); }; sw.append(b); } num1.append(sw);
        const grid = mk("div", "dvigrid"), cell = (v, label) => { const c = mk("div"); c.append(mk("b", "", typeof v === "number" ? v.toLocaleString() : v), mk("span", "", label)); grid.append(c); };
        const w = (v, one, more) => cell(v, v === 1 ? one : more || one + "s");
        w(x.words, "word"); w(x.chars, "character"); cell(x.words ? Math.max(1, Math.round(x.words / 230)) + " min" : "0 min", "to read");
        if (whole) { cell(x.lines, x.lines === 1 ? "line inside" : "lines inside"); w(x.heads, "heading"); cell(x.depth, x.depth === 1 ? "level deep" : "levels deep"); }
        w(x.links, "link"); if (whole) { w(x.tables, "table"); w(x.mirrors, "mirror"); } num1.append(grid);
        if (whole && x.tasks) { num1.append(mk("p", "dvitask", `Tasks: ${x.done} of ${x.tasks} done`)); const p = mk("div", "dvibar"), i = mk("i"); i.style.width = Math.round((100 * x.done) / x.tasks) + "%"; p.append(i); num1.append(p); }
        if (x.secret) num1.append(mk("p", "dvisub", `🔒 ${many(x.secret, "encrypted text")} not counted in the words`));
      }
      const det = fold("details", "Details");
      if (det) {
        const kv = (k, v) => { const r = mk("div", "dvikv"); r.append(mk("span", "", k), mk("em", "", v)); det.append(r); }, v = now.v;
        kv("Type", { todo: "Task", numbered: "Numbered", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", "quote-block": "Quote", "code-block": "Code", table: "Table" }[n.layoutMode] || "Bullet");
        kv("Last changed", dayTime(d.own.changedAt)); if (d.all.changedAt > d.own.changedAt) kv("Changed inside", dayTime(d.all.changedAt));
        kv(whole ? "Words in notes" : "Words in its note", x.noteWords ? `${x.noteWords.toLocaleString()} of ${x.words.toLocaleString()}` : "None");
        if (n.mirrorOf || n.mirrors) kv("Mirror", render.mirrorText(n));
        if (id !== TOP) kv("Versions kept", !v ? "…" : v.error ? "Couldn't be read" : v.coveredBy ? "In those of “" + v.coveredBy.name.replace(TOKEN, "🔒").slice(0, 40) + "”" : v.versions.length ? `${v.versions.length}, newest ${dayTime(v.versions[0].at).replace(/^[TY]/, (c) => c.toLowerCase())}${v.tracked ? "" : " (no longer tracked)"}` : v.tracked ? "None yet" : "None: not tracked");
      }
    }
    list.replaceChildren(...out); list.scrollTop = y; mark();
  }
  let lastY = 0;
  list.addEventListener("scroll", () => { if (mode !== "writer") return; const y = list.scrollTop; if (Math.abs(y - lastY) < 6) return; jump.classList.toggle("away", y > lastY && y > 40); lastY = y; }, { passive: true });
  for (const ev of ["touchstart", "wheel"]) list.addEventListener(ev, () => { keep = null; }, { passive: true });
  jump.onclick = () => openSheet((s) => {
    const top = list.getBoundingClientRect().top; let now = heads[0]; for (const h of heads) if (h.el.getBoundingClientRect().top <= top + 60) now = h;
    head(s, "Jump to heading"); const inp = mk("input", "dvfind"), out = mk("div", "dvhits"); inp.type = "search"; inp.placeholder = "Find a heading"; inp.setAttribute("aria-label", "Find a heading"); inp.autocapitalize = "off";
    const fill = () => {
      const q = inp.value.trim().toLowerCase(), hits = heads.filter((h) => h.text.toLowerCase().includes(q)); out.textContent = "";
      for (const h of hits) { const b = mk("button", "sbtn dvgo" + (h === now ? " now" : ""), h.text); b.style.setProperty("--d", q ? 0 : Math.min(h.depth, 4)); if (h === now) b.setAttribute("aria-current", "true"); b.onclick = () => { closeSheet(); picked = false; onLine(h.id); showBar(); const x = h.el.isConnected && h.el.dataset.id ? h.el : byId(h.id); if (x) { keep = null; list.scrollTop += x.getBoundingClientRect().top - list.getBoundingClientRect().top - 12; } }; out.append(b); }
      if (!hits.length) out.append(mk("div", "sub", "No heading like that."));
    };
    inp.oninput = fill; s.append(inp, out); sbtn(s, "Cancel", closeSheet, "cancel"); fill(); const cur = out.querySelector(".now"); if (cur) out.scrollTop = cur.offsetTop - out.offsetTop - 60;
  });

  /* ---------- editing ---------- */
  // Hands the text to the store. Returns the line's id, or null for a new line without text.
  function commit() {
    if (!ed) return null;
    const v = ed.ta ? ed.ta.value : ed.value;
    if (ed.draft) {
      if (!v.trim()) return null;
      const m = edit.mark(v, ""), text = m ? m.text : v; if (!text.trim()) return null;
      const raw = edit.newName(text), id = st.create(ed.parent, ed.index, raw, m ? m.layout : ed.layout);
      if (m && m.done) st.setDone(id, true);
      lines.set(doc, id); Object.assign(ed, { draft: false, id, base: raw, start: text }); if (ed.ta && m) ed.ta.value = text;
      return id;
    }
    const n = st.node(ed.id); if (!n) return null;
    const m = edit.mark(v, edit.flat(ed.base)), text = m ? m.text : v, raw = edit.retype(ed.base, text);
    if (raw !== ed.base) { const base = ed.base; ed.base = raw; ed.start = text; st.rename(ed.id, raw, { base }); }
    if (m) { if (ed.ta) ed.ta.value = text; st.setLayout(ed.id, m.layout); if (m.done) st.setDone(ed.id, true); }
    return ed.id;
  }
  function finish() { if (!ed) return; batch(() => { picked = !!commit(); ed = null; }); }      // the line stays selected
  function startEdit(id, caret) {
    leaveInfo(); const n = st.node(id); if (!n || readOnly()) return;
    if (ed && ed.id === id) return;
    if (edit.locked(n.name)) { finish(); lockedName(); return; }
    if (st.asking(id)) return;
    batch(() => { commit(); const v = edit.flat(n.name); ed = { id, base: n.name, value: v, start: v, caret, fresh: true }; lines.set(doc, id); });
  }
  function startDraft(parent, index, layout) { ed = { draft: true, parent, index, layout: layout || "bullets", value: "", start: "", fresh: true }; }
  function newLine() {                                               // Enter: a line after this one (after everything inside it), as on the desktop
    batch(() => {
      const id = commit(); if (!id) { ed = null; return; }            // Enter on an empty new line stops
      rows = flatten(); const r = rowOf(id); if (!r) { ed = null; return; }
      if (mode === "writer" && foldable(r.n) && !isTable(r.n) && st.peek(id)) return startDraft(id, 0);      // after a heading: the first line under it, as in the desktop's Writer
      startDraft(r.parent, r.index + 1, /^(todo|numbered)$/.test(r.n.layoutMode) ? r.n.layoutMode : "bullets");
    });
  }
  function addAtEnd() { batch(() => { commit(); const e = st.peek(doc), last = e.children[e.children.length - 1]; startDraft(doc, e.children.length, last && last.layoutMode === "todo" ? "todo" : "bullets"); }); list.scrollTop = list.scrollHeight; }
  function wire(me, ta) {
    ta.addEventListener("beforeinput", (e) => { if (/^insert(LineBreak|Paragraph)$/.test(e.inputType) && !e.isComposing) { e.preventDefault(); newLine(); } });
    ta.addEventListener("input", (e) => {
      if (/[\r\n]/.test(ta.value)) {                                   // pasted lines, or a keyboard that doesn't announce Enter
        const enter = e.inputType === "insertLineBreak", p = ta.selectionStart; ta.value = ta.value.replace(/\r?\n/g, enter ? "" : " "); ta.setSelectionRange(p, p); if (enter) return newLine();
      }
      grow(ta);
    });
    ta.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Tab") { e.preventDefault(); (e.shiftKey ? outdent : indent)(); }
      else if (e.key === "Escape") { e.preventDefault(); finish(); }
      else if (e.key === "Backspace" && me.draft && !ta.value) {       // an empty new line: back to the line above
        e.preventDefault(); rows = flatten(); const k = rows.findIndex((r) => r.kind === "draft"), up = rows.slice(0, k).reverse().find((r) => r.kind === "line");
        batch(() => { ed = null; }); if (up && !edit.locked(up.n.name)) startEdit(up.id);
      }
    });
    // the keyboard was put away, or something else was tapped (a tap on another line saves this one itself first)
    ta.addEventListener("blur", () => setTimeout(() => { if (ed === me && document.activeElement !== ta && document.visibilityState === "visible") finish(); }, 200));
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") commit(); });
  window.addEventListener("pagehide", () => commit());
  window.addEventListener("beforeunload", (e) => { if (st.pending) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- moving ---------- */
  const visible = (n) => !(hideDone && n.completedAt);
  function siblingAbove(parent, index) { const kids = st.peek(parent).children; for (let i = index - 1; i >= 0; i--) if (visible(kids[i])) return i; return -1; }
  function siblingBelow(parent, index) { const kids = st.peek(parent).children; for (let i = index + 1; i < kids.length; i++) if (visible(kids[i])) return i; return -1; }
  // where the line being edited (or the new one) is now
  function here() { rows = flatten(); if (!ed) { const id = selected(); return id ? rowOf(id) : undefined; } return ed.draft ? { draft: true, parent: ed.parent, index: ed.index } : rowOf(ed.id); }
  async function putInside(id, target) {                              // at the end of target's lines
    const kids = (await st.load(target)).children;
    if (!st.node(id)) return;
    batch(() => { open.add(st.realId(target)); keepOpen(); st.move(id, target, kids.length); });
  }
  async function indent() {
    if (!ed && !selected()) return; const me = ed;
    batch(() => commit()); const r = here(); if (!r) return;
    const k = siblingAbove(r.parent, r.index); if (k < 0) return;
    const above = st.peek(r.parent).children[k]; if (isTable(above)) return;
    try {
      if (!r.draft) return await putInside(r.id, above.id);
      const kids = (await st.load(above.id)).children;
      if (me && ed === me && me.draft) batch(() => { open.add(above.id); keepOpen(); me.parent = above.id; me.index = kids.length; });
    } catch (e) { toast("Couldn't open the line above: " + e.message); }
  }
  function outdent() {
    if (!ed && !selected()) return;
    batch(() => {
      commit(); const r = here(); if (!r || r.parent === doc) return;
      const p = rowOf(r.parent) || rowOf(st.realId(r.parent)); if (!p) return;
      if (r.draft) { ed.parent = p.parent; ed.index = p.index + 1; } else st.move(r.id, p.parent, p.index + 1);
    });
  }
  function shift(step) {
    if (!ed && !selected()) return;
    batch(() => {
      commit(); const r = here(); if (!r || r.draft) return;
      const k = step < 0 ? siblingAbove(r.parent, r.index) : siblingBelow(r.parent, r.index); if (k >= 0) st.move(r.id, r.parent, k);
    });
    const el = ed ? ed.el : byId(selected()); if (el) el.scrollIntoView({ block: "nearest" });
  }
  const target = () => (ed ? commit() : selected());
  function tick(id) { const n = st.node(id); if (!n) return; lines.set(doc, id); batch(() => { if (n.layoutMode === "todo") st.setDone(id, !n.completedAt); else st.setLayout(id, "todo"); }); }

  /* ---------- the bar above the keyboard ---------- */
  for (const [label, says, fn, when] of [
    ["⇤", "Out one level", outdent], ["⇥", "Under the line above", indent], ["↑", "Move up", () => shift(-1)], ["↓", "Move down", () => shift(1)],
    ["☐", "Task, or complete it", () => { if (ed && ed.draft && !ed.ta.value.trim()) { ed.layout = ed.layout === "todo" ? "bullets" : "todo"; draw(); } else { const id = target(); if (id) tick(id); } }],
    ["≡", "Note", () => { const id = target(); if (id) openNoteBox(id); }], ["⋯", "More", () => { const id = target(); if (id) lineMenu(id); }], ["✓", "Done", () => finish(), "dvtyping"], ["✎", "Edit the text", () => { const id = selected(); if (id) startEdit(id); }, "dvpicked"], ["✕", "Unselect", unselect, "dvpicked"],
  ]) { const b = sign(mk("button", when || ""), label); b.setAttribute("aria-label", says); b.onclick = fn; bar.append(b); }
  bar.addEventListener("mousedown", (e) => e.preventDefault());        // a tap here must not put the keyboard away

  /* ---------- taps ---------- */
  function caretAt(t, x, y) {                                         // which letter was tapped
    try {
      const p = document.caretPositionFromPoint && document.caretPositionFromPoint(x, y), q = p ? { node: p.offsetNode, at: p.offset } : (() => { const r = document.caretRangeFromPoint(x, y); return r && { node: r.startContainer, at: r.startOffset }; })();
      if (!q || !t.contains(q.node)) return undefined;
      const r = document.createRange(); r.setStart(t, 0); r.setEnd(q.node, q.at); return r.toString().length;
    } catch (e) { return undefined; }
  }
  // while you are typing in one line, a tap on another goes on typing there: the keyboard is open already
  function tapped(id, caret) { if (away()) toast(NEEDS); if (readOnly()) return; if (ed || selected() === st.realId(id)) startEdit(id, caret); else select(st.realId(id)); }
  let swallow = false;
  list.addEventListener("click", (e) => {
    if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }
    const b = e.target.closest(".dvb");
    if (b) {                                                          // Writer
      if (e.target.closest("a")) return; const id = b.dataset.id, picked = window.getSelection(); if (picked && !picked.isCollapsed) return;      // words being selected to copy
      if (e.target.closest(".dvck")) { if (away()) toast(NEEDS); if (!readOnly()) tick(id); } else if (e.target.closest(".dvbn")) openNoteBox(id);
      else if (e.target.closest(".dvbl")) tapped(id, caretAt(b.querySelector(".dvt"), e.clientX, e.clientY));
      return;
    }
    const row = e.target.closest(".dvr"); if (!row || row.classList.contains("dved") || e.target.closest("a")) return;
    const id = row.dataset.id, n = st.node(id); if (!n) return;
    if (e.target.closest("button.dvf")) { batch(() => { commit(); ed = null; picked = false; lines.set(doc, id); if (open.has(id)) open.delete(id); else open.add(id); keepOpen(); }); return; }
    if (e.target.closest(".dvck")) { if (away()) toast(NEEDS); if (!readOnly()) tick(id); return; }
    if (e.target.closest(".dvmore")) { finish(); lineMenu(id); return; }
    if (e.target.closest(".dvn")) { finish(); openNoteBox(id); return; }
    const t = row.querySelector(".dvt"); tapped(id, caretAt(t, e.clientX, e.clientY));
  }, true);

  /* ---------- hold and drag: up and down for the place, left and right for the level ---------- */
  let drag = null, press = null;
  const line = mk("div", "dvdrop");
  function lift() {
    if (!press) return; finish(); rows = flatten();
    const k = rows.findIndex((r) => r.kind === "line" && r.id === press.id); if (k < 0) { press = null; return; }
    const r = rows[k]; let end = k + 1; while (end < rows.length && rows[end].depth > r.depth) end++;
    const els = [...list.querySelectorAll(":scope > .dvr")], byId = new Map(els.map((x) => [x.dataset.id, x]));
    drag = { r, x0: press.x, y: press.y, x: press.x, rest: rows.filter((q, i) => q.kind === "line" && (i < k || i >= end)).map((q) => ({ ...q, el: byId.get(q.id) })).filter((q) => q.el), raf: 0, to: null };
    for (const q of rows.slice(k, end)) { const x = q.id && byId.get(q.id); if (x) x.classList.add("dvlift"); }
    lines.set(doc, press.id); press = null; swallow = true; if (navigator.vibrate) navigator.vibrate(40);
    list.append(line);
    const loop = () => { if (!drag) return; const b = list.getBoundingClientRect(); if (drag.y < b.top + 50) list.scrollTop -= 8; else if (drag.y > b.bottom - 50) list.scrollTop += 8; aim(); drag.raf = requestAnimationFrame(loop); };
    loop();
  }
  function aim() {
    const d = drag, R = d.rest; let k = R.findIndex((q) => { const b = q.el.getBoundingClientRect(); return d.y < b.top + b.height / 2; }); if (k < 0) k = R.length;
    const above = R[k - 1], below = R[k], max = above ? above.depth + (isTable(above.n) ? 0 : 1) : 0, min = Math.min(below ? below.depth : 0, max);
    const depth = Math.max(min, Math.min(max, d.r.depth + Math.round((d.x - d.x0) / STEP)));
    if (!above) d.to = { parent: doc, index: below ? below.index : 0 };
    else if (depth === above.depth + 1) d.to = open.has(above.id) && st.peek(above.id) ? { parent: above.id, index: 0 } : { inside: above.id };
    else { let j = k - 1; while (j > 0 && R[j].depth !== depth) j--; d.to = { parent: R[j].parent, index: R[j].index + 1 }; }
    const box = list.getBoundingClientRect(), edge = above ? above.el.getBoundingClientRect().bottom : below ? below.el.getBoundingClientRect().top : box.top;
    line.style.top = edge - box.top + list.scrollTop - 1 + "px"; line.style.setProperty("--d", depth);
  }
  function drop(go) {
    const d = drag; if (!d) return; drag = null; cancelAnimationFrame(d.raf); line.remove(); setTimeout(() => { swallow = false; }, 400);
    const to = go && d.to;
    if (to && to.inside) { draw(); putInside(d.r.id, to.inside).catch((e) => toast("Couldn't move it: " + e.message)); return; }
    batch(() => { if (!to) return; const same = to.parent === d.r.parent, index = same && to.index > d.r.index ? to.index - 1 : to.index; if (!same || index !== d.r.index) st.move(d.r.id, to.parent, index); });
  }
  const unpress = () => { if (press) { clearTimeout(press.timer); press = null; } };
  list.addEventListener("touchstart", (e) => {
    unpress(); if (drag) return drop(false);
    const row = e.touches.length === 1 && e.target.closest(".dvr"); if (!row || row.classList.contains("dved") || e.target.closest("button, a") || readOnly()) return;
    const t = e.touches[0]; press = { id: row.dataset.id, x: t.clientX, y: t.clientY, timer: setTimeout(lift, HOLD) };
  }, { passive: true });
  list.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (drag) { e.preventDefault(); drag.x = t.clientX; drag.y = t.clientY; aim(); }
    else if (press && Math.hypot(t.clientX - press.x, t.clientY - press.y) > 10) unpress();
  }, { passive: false });
  list.addEventListener("touchend", () => { unpress(); drop(true); });
  list.addEventListener("touchcancel", () => { unpress(); drop(false); });
  list.addEventListener("contextmenu", (e) => { if (drag || press) e.preventDefault(); });

  /* ---------- a line's menu, its note, deleting it ---------- */
  function lineMenu(id) {
    const n = st.node(id); if (!n) return; const ro = readOnly(); onLine(id);
    openSheet((s) => {
      head(s, shownName(n), render.mirrorText(n));
      const act = (label, fn, cls) => sbtn(s, label, () => { closeSheet(); fn(); }, cls);
      if (!ro) {
        if (!edit.locked(n.name)) act("✎ Edit", () => startEdit(id));
        act(n.note ? "≡ Edit note" : "≡ Add a note", () => openNoteBox(id));
        if (n.layoutMode === "todo") act(n.completedAt ? "☐ Mark as not done" : "☑ Mark as done", () => tick(id));
        act("＋ Add line below", () => { leaveInfo(); batch(() => { rows = flatten(); const r = rowOf(id); if (r) startDraft(r.parent, r.index + 1, n.layoutMode === "todo" ? "todo" : "bullets"); }); });
        if (!isTable(n)) act("＋ Add line inside", async () => { leaveInfo(); try { const kids = (await st.load(id)).children; batch(() => { open.add(id); keepOpen(); startDraft(id, kids.length, "bullets"); }); } catch (e) { toast(e.message); } });
        if (!isTable(n)) sbtn(s, "⇄ Change type…", () => openSheet((s2) => {
          head(s2, "Change type", shownName(n));
          for (const [v, label] of [["todo", "☐ Task"], ["bullets", "• Bullet"], ["numbered", "1. Numbered"], ["h1", "H1 Heading 1"], ["h2", "H2 Heading 2"], ["h3", "H3 Heading 3"], ["quote-block", "❝ Quote"], ["code-block", "{ } Code"]])
            sbtn(s2, label + ((n.layoutMode || "bullets") === v ? "  ✓" : ""), () => { closeSheet(); batch(() => st.setLayout(id, v)); });
          sbtn(s2, "Cancel", closeSheet, "cancel");
        }));
      }
      copyItems(s, n);
      if (!ro && typeof openMoveTo === "function" && !String(st.realId(id)).startsWith("tmp-")) act("→ Move or copy to…", () => moveOut(id));
      act("› Open as document", () => openDoc(st.realId(id), true));
      if (!local() && !String(st.realId(id)).startsWith("tmp-")) act("↗ Open in WorkFlowy", () => window.open(render.link(st.realId(id)), "_blank", "noopener"));
      if (!ro) act("🗑 Delete", () => remove(id), "danger");
      sbtn(s, "Close", closeSheet, "cancel");
    });
  }
  // To another place, by the phone page's own menu (board 1.6.46). It asks WorkFlowy itself, so what is typed here is saved first; ↶ undoes it.
  async function moveOut(id) {
    try { await st.saved(); } catch (e) { return; }
    const n = st.node(id), pid = st.parentOf(id); if (!n || !pid) return;
    const undoTo = (label, run) => {
      const put = () => st.did(label.startsWith("Copied") ? "the copy" : "the move", () => run().catch((e) => { put(); draw(); toast("Couldn't undo: " + e.message + " ↶ tries again."); }));
      put(); toast(label + ". ↶ undoes it"); draw();
    };
    openMoveTo({ id: st.realId(id), name: n.name, note: n.note, completedAt: n.completedAt, data: { layoutMode: n.layoutMode || "bullets" } }, { from: { pid: st.realId(pid), day: null }, reload: async () => { st.invalidate(); }, undoTo });
  }
  // the documents opened last, as places to move to
  (window.wbPlaces = window.wbPlaces || []).push(() => (on ? recent().filter((x) => x.id !== TOP && (panel.hidden || x.id !== doc)) : []));
  // Copy, by the phone page's own copyText() (board 1.6.43): the words as the outline shows them. What is inside is read when the menu
  // opens, because an iPhone only lets a page copy during the tap itself. It comes from what is loaded, the server's copy or this phone's.
  const COPY_MAX = 1000, copied = (n) => shownName(n).replace(/[⟦⟧]/g, "");
  function copyItems(s, n) {
    if (typeof copyItem !== "function") return;
    if (!isLocked(n.name) && render.plain(n.name || "").trim()) sbtn(s, "📋 Copy text", () => { closeSheet(); copyText(copied(n)); });
    if (n.childCount === 0 || isTable(n)) return;
    const b = sbtn(s, "📋 Copy with items", () => {}); b.disabled = true;
    inside(n.id, () => b.isConnected).then(({ lines, more }) => {
      if (!lines.length) { b.remove(); return; }
      if (more) sign(b, `📋 Copy with items (the first ${COPY_MAX.toLocaleString()} lines)`);
      b.disabled = false; b.onclick = () => { closeSheet(); copyText([copied(n), ...lines].join("\n")); };
    }).catch(() => { sign(b, "📋 Copy with items (couldn't be read)"); });
  }
  // The lines inside, as text: two spaces for each level. A table inside gives its title only, and hidden completed lines are left out.
  async function inside(id, wanted) {
    const lists = new Map(), seen = new Set([id]); let count = 0, more = false;
    for (let level = [id]; level.length && count < COPY_MAX && wanted();) {
      const next = []; let k = 0; const got = new Array(level.length);
      await Promise.all(Array.from({ length: Math.min(AT_ONCE, level.length) }, async () => { while (k < level.length) { const at = k++; got[at] = await st.load(level[at]); } }));
      got.forEach((e, i) => {
        const kids = e.children.filter((c) => !(hideDone && c.completedAt)); lists.set(level[i], kids); count += kids.length; if (e.truncated) more = true;
        for (const c of kids) if (c.childCount !== 0 && !isTable(c) && !seen.has(c.id)) { seen.add(c.id); next.push(c.id); }
      });
      level = next; if (level.length && count >= COPY_MAX) more = true;
    }
    const lines = [];
    (function walk(p, pad) {
      let num = 0; const kids = lists.get(p); lists.delete(p);      // each list once: a mirror may sit inside its original
      for (const c of kids) {
        const ty = c.layoutMode; num = ty === "numbered" ? num + 1 : 0;
        lines.push(pad + (ty === "todo" ? (c.completedAt ? "☑ " : "☐ ") : ty === "numbered" ? num + ". " : /^h[1-3]$/.test(ty) ? "" : "- ") + copied(c));
        if (lists.has(c.id)) walk(c.id, pad + "  ");
      }
    })(id, "");
    if (lines.length > COPY_MAX) { lines.length = COPY_MAX; more = true; }
    return { lines, more };
  }
  async function remove(id) {
    const n = st.node(id); if (!n) return;
    if (n.mirrorOf || n.mirrors) return void ask("Delete this in WorkFlowy or on the desktop board", render.mirrorText(n) + ", so deleting it here could take away more than you see.", [["OK", 0, "cancel"]]);
    let inside = 0, files = "", unsure = false;
    try { [inside, files] = await Promise.all([n.childCount === 0 ? 0 : st.countInside(id), st.fileWarning(id)]); } catch (e) { unsure = true; }
    const yes = await ask("Delete “" + hushed(n).slice(0, 80) + "”" + (inside ? ` and the ${inside} line${inside === 1 ? "" : "s"} inside it?` : "?"),
      [unsure ? "Couldn't count what is inside it. Everything inside is deleted too." : "", inside > st.REBUILD_MAX ? "It is too big to bring back with ↶." : "↶ builds it again as new lines (links to it are lost).", (files || "").replace(/Ctrl\+Z/g, "↶")],
      [["Delete", true, "danger"], ["Cancel", false, "cancel"]]);
    if (!yes) return;
    const r = await st.remove(id);
    if (r && r.failed) toast("Not deleted: couldn't read what is inside"); else if (r) toast("Deleted. ↶ brings it back");
  }
  function openNoteBox(id) {
    const n = st.node(id); if (!n) return;
    finish(); if (away() && HAS_TOK.test(n.note || "")) { if (pass === null && typeof cryptDraw === "function") openUnlock(); else toast(NEEDS); return; }
    if (HAS_TOK.test(n.note || "")) { if (typeof cryptDraw === "function") lockedNote(id); else toast("This note has encrypted text: edit it on the desktop board"); return; }      // an older board's editor is for pages only
    if (edit.locked(n.note)) { toast("This note has encrypted text that can't be read here"); return; }
    if (id !== doc) onLine(id);
    const raw = n.note || "", was = pageText(raw);
    const box = mk("div", "dvnote"), h = mk("header"), cancel = mk("button", "nbtn", "Cancel"), t = mk("div", "dvnt", shownName(n)), ok = mk("button", "nbtn go", "Save"), ta = mk("textarea", "nedit");
    t.dataset.locked = hushed(n); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Note"); ta.value = was; ta.placeholder = "Write a note…"; ta.setAttribute("aria-label", "Note"); ta.readOnly = readOnly();
    h.append(cancel, t, ok); box.append(h, ta); panel.append(box); ok.hidden = ta.readOnly; size();
    cancel.onclick = async () => { if (ta.value !== was && !(await ask("Discard your changes to this note?", "", [["Discard", true, "danger"], ["Keep editing", false, "cancel"]]))) return; box.remove(); size(); };
    ok.onclick = () => { box.remove(); size(); if (ta.value !== was) batch(() => st.setNote(id, ta.value.trim() ? pageStored(raw, ta.value) : "", { base: raw })); };
    ta.focus();
  }

  /* ---------- encrypted text: the phone page's own unlock and note editor, so the rules are the same as for Pages ---------- */
  function lockedName() { if (pass === null) openUnlock(); else toast("Encrypted text in a line itself is edited on the desktop board"); }
  // A note with encrypted text opens in the editor Pages uses: Unlock, ⟦readable⟧ parts, sealed again on every save and when it locks.
  async function lockedNote(id) {
    try { await st.saved(); } catch (e) { return; }                     // a save on its way first
    const n = st.node(st.realId(id)); if (!n || panel.hidden) return;
    openNoteEditor({ id: n.id, name: n.name, note: n.note, line: true, done: (cur) => { const x = st.node(cur.id); if (x && (x.note || "") !== (cur.note || "")) { dirty = true; st.adopt(cur.id, { note: cur.note }); } else draw(); } });
  }
  const onScreen = () => (panel.hidden ? [] : [...new Set([doc, ...[...list.querySelectorAll("[data-id]")].map((x) => x.dataset.id)])].map((id) => st.node(id)).filter(Boolean));
  (window.wbCrypt = window.wbCrypt || []).push({
    tokens: onScreen,
    changed(locked) {
      if (!locked) return draw();
      finish();
      for (const x of panel.querySelectorAll(".dvnt")) x.textContent = x.dataset.locked;      // the box stays: it may hold what you typed
      if (!panel.hidden && typeof lockSheet !== "function") closeSheet();      // the page does it itself since board 1.6.37. A list of headings or levels may hold readable names
      list.textContent = title.textContent = sub.textContent = ""; shownPath = "";
      st.invalidate();                                                 // the names tables get are kept with what was read
    },
  });
  // what was just drawn has encrypted text the page hasn't opened yet: it does, and calls changed()
  const unlockShown = () => { if (pass !== null && pendingTok.size && typeof cryptDraw === "function") runDecrypt(); };

  /* ---------- what the store reports ---------- */
  function lostText(why, lost, others) {
    const texts = lost.filter((x) => x.value).map((x) => (x.field === "note" ? pageText(x.value) : edit.text(x.value)));
    let ta = null; if (texts.length) { ta = mk("textarea", "dvlost"); ta.readOnly = true; ta.value = texts.join("\n\n"); }
    return ask("Not saved", [why, texts.length ? "This is what you typed. Copy it before you close this." : "", others ? `${others} other change${others === 1 ? "" : "s"} (moving, completing or deleting) didn't go through either.` : ""],
      [...(texts.length ? [["Copy", "copy"]] : []), ["Close", 0, "cancel"]], ta).then((x) => { if (x === "copy") copyText(texts.join("\n\n")); });
  }
  async function conflict(ev) {
    const words = (x) => (ev.field === "note" ? pageText(x) : visibleText(x)).replace(TOKEN, "🔒").slice(0, 600) || "(empty)", both = mk("div", "dvboth");
    for (const [k, v] of [["In WorkFlowy now", ev.theirs], ["Yours", ev.mine]]) both.append(mk("b", "", k), mk("div", "", words(v)));
    const mine = await ask("This was changed somewhere else", "Nothing has been overwritten. Which text do you want to keep?", [["Keep what is in WorkFlowy", false], ["Use mine", true]], both);
    batch(() => {
      st.settleConflict(ev); st.adopt(ev.id, { [ev.field]: ev.theirs });
      const on = ed && !ed.draft && ed.id === st.realId(ev.id) && ev.field === "name" ? ed : null;
      if (mine) st[ev.field === "note" ? "setNote" : "rename"](ev.id, ev.mine, { base: ev.theirs });
      if (on) { on.base = mine ? ev.mine : ev.theirs; on.start = edit.flat(on.base); on.ta.value = on.start; }
    });
  }
  async function reload(fresh) {
    if (reloading || !doc) return; const place = mode === "writer" ? placeNow() : null; reloading = true; const my = seq;
    try {
      if (fresh) st.invalidate();
      forget(); keep = mode === "writer" ? place : null;
      const walk = async (id, left) => { const e = await st.load(id, id === doc && fresh ? { fresh: true } : {}); if (left) await Promise.all(e.children.filter((c) => open.has(c.id) && c.childCount !== 0).map((c) => walk(c.id, left - 1).catch(() => {}))); };
      await walk(doc, 12);
      const way = mode === "info" && ways.get(doc);                  // the line Info shows may be inside closed ones: they are read too
      if (way && lines.has(doc) && st.realId(way.id) === st.realId(lines.get(doc))) try { for (const x of way.up) await st.load(x); } catch (e) { /* gone: the document is shown */ }
      if (mode === "writer") await readPage(); problem = "";
    } catch (e) { if (my === seq) problem = "Couldn't read this document: " + e.message; }
    finally { reloading = false; draw(); }
  }
  st.on((ev) => {
    if (ev.type === "conflict") return void conflict(ev);
    if (ev.type === "error" && ev.error && ev.error.offline) gaps.add(ev.id);
    if (ev.type === "saved") saveSoon();
    if (ev.type === "writeError") lostText(ev.error.message, ev.lost, ev.others);
    if (ev.type === "id") {
      if (open.delete(ev.from)) { open.add(ev.to); keepOpen(); }
      if (ed) { if (ed.id === ev.from) ed.id = ev.to; if (ed.parent === ev.from) ed.parent = ev.to; }
      for (const [d, x] of lines) if (x === ev.from) lines.set(d, ev.to);
      if (doc === ev.from) { doc = ev.to; remember(); }
    }
    if (ev.type === "rebuilt") open.add(ev.id);
    if (/^(changed|saved|invalidated)$/.test(ev.type)) counted = null;
    if (panel.hidden) return;
    if (ev.type === "invalidated" && !ev.id) { if (!reloading) reload(false); return; }
    if (ev.type === "loaded") { if (!busy) drawSoon(); return; }        // while busy: drawn level by level, not for every list
    draw();
  });
  // A big document is read again list by list, hundreds within a second: the first is drawn at once, the ones right after it together
  let soon = 0, drewAt = 0;
  function drawSoon() {
    if (soon) return; const left = 250 - (performance.now() - drewAt);
    if (left <= 0) { draw(); drewAt = performance.now(); return; }
    soon = setTimeout(() => { soon = 0; draw(); drewAt = performance.now(); }, left);
  }

  /* ---------- without a connection: the documents kept on this phone (phonekeep.js) ---------- */
  const NOT_SAVED = "This part isn't saved on this phone", gaps = new Set();      // gaps: lists that were asked for and aren't here
  const when = (at) => dayTime(at).replace(/^[TY]/, (c) => c.toLowerCase());
  let offFor = "", keepTimer = 0;
  function showOff() {
    const is = away(), key = is ? doc + "|" + st.pending : ""; if (key === offFor && offS.hidden === !is) return; offFor = key; offS.hidden = !is; if (!is) return;
    const text = mk("span", "", "No connection. Reading only."), again = mk("button", "", "Try again"); again.onclick = () => ask4(true); offS.replaceChildren(text, again);
    shelf.savedAt(doc).then((at) => { if (at && text.isConnected) text.textContent = `Saved ${when(at)}. Reading only.`; }, () => {});
  }
  // the document on the screen is saved a moment after it was opened, and after each change
  function saveSoon(ms) { clearTimeout(keepTimer); const id = doc; if (!id) return; keepTimer = setTimeout(async () => { await st.saved(); if (!away()) shelf.save(st.realId(id)); }, ms || 3000); }
  shelf.on((type) => {
    if (type === "saved") return; counted = null;
    if (type === "back") { gaps.clear(); if (!panel.hidden && !ed) { st.invalidate(); return; } }      // read again as it is in WorkFlowy now
    if (!panel.hidden) draw();
  });
  window.addEventListener("offline", () => shelf.net(false)); window.addEventListener("online", () => { ask4(); setTimeout(ask4, 4000); });
  setInterval(() => { if (shelf.away && !panel.hidden && navigator.onLine !== false && document.visibilityState === "visible") ask4(); }, 15000);

  /* ---------- documents ---------- */
  const recent = () => readLs("recent", []).filter((x) => x && x.id);
  function remember() { const e = st.peek(doc); if (!e) return; writeLs("last", doc); writeLs("recent", [{ id: doc, name: doc === TOP ? "Home" : hushed(e).slice(0, 120) }, ...recent().filter((x) => x.id !== doc)].slice(0, RECENT)); }
  // The lines chosen in the phone page's Settings, by their names there; the ones that aren't set are left out
  const picture = (id, text) => (typeof tabIcon === "function" ? TAB_ICONS[id] : text);      // the tabs' own icons (board 1.6.31)
  const shortcuts = () => [[picture("inbox", "📥"), inbox], [picture("notes", "📝"), notesLoc], [picture("lists", "☑"), listsLoc]].filter(([, x], k, all) => x && x.id && all.findIndex(([, y]) => y && y.id === x.id) === k).map(([icon, x]) => ({ id: x.id, icon, name: render.plain(x.name).trim() || "(empty)" }));
  // Pages always opens in Writer, as on the desktop: a page's text is its note, and Writer shows notes in full. The view you
  // had comes back with the next document you choose.
  let viewBefore = null;
  function viewFor(id, deeper) {
    if (notesLoc && id === notesLoc.id) { if (mode !== "writer") { viewBefore = mode; mode = "writer"; } }
    else if (viewBefore && !deeper) { mode = viewBefore; viewBefore = null; }
  }
  const tabsAgain = () => { if (typeof drawTabs === "function") drawTabs(); };      // the Doc tab is lit while this is open
  async function openDoc(id, deeper) {
    finish(); closeSheet(); $("toast").style.display = "none";
    const wasOpen = !panel.hidden;
    if (wasOpen && doc) { scrolls.set(mode + doc, list.scrollTop); if (deeper && doc !== id) trail.push(doc); else if (!deeper && doc !== id) trail = []; } else trail = [];
    steps = []; peeked.clear(); viewFor(id, deeper); doc = id; const my = ++seq; problem = ""; picked = false; forget(); keep = null;
    gaps.clear(); if (!wasOpen && !st.pending && !away()) st.invalidate();                       // read it as it is now, not as it was the last time
    panel.hidden = false; quiet(); tabsAgain(); fit(); draw(); list.scrollTop = 0;
    try { const e = await st.load(id); if (my !== seq) return; doc = e.id; remember(); if (!away()) saveSoon(1500); if (mode !== "writer") await reload(false); else { draw(); while (reading && my === seq) await readDone(); } if (my === seq && !list.scrollTop) list.scrollTop = scrolls.get(mode + doc) || 0; }
    catch (e) { if (my === seq) { problem = e.offline ? "This document isn't saved on this phone. Open it once with a connection." : "Couldn't open this document: " + e.message; draw(); } }
  }
  function close() {
    finish(); if (doc) scrolls.set(mode + doc, list.scrollTop);
    panel.hidden = true; picked = false; seq++; quiet(); tabsAgain();
    if (!dirty) return; dirty = false;
    st.saved().then(() => { if (zoom.length) loadZoom().then(window.draw); loadWeek(true); });
  }
  // One step back: in Info, to the document before, or out of the selected line. It leaves only when there are no tabs to leave by
  back.onclick = () => {
    const typing = !!ed; finish(); if (mode === "info" && steps.length) { const s = steps[steps.length - 1]; return stepTo(s.id, s.through, () => steps.pop()); }
    if (!trail.length) { if (selected()) return unselect(); if (typing && typeof tabsNow === "function" && tabsNow().length) return; return close(); }
    const to = trail.pop(), keep = trail.slice(); openDoc(to).then(() => {}); trail = keep; showBack();
  };
  undoB.onclick = () => { finish(); const m = st.undo(); toast(m || "Nothing to undo"); draw(); };
  name.onclick = () => { finish(); choose(); };
  // A line found by the search: selected where it is, when it is in this document; else in what holds it, opened as the document
  async function showHit(h) {
    closeSheet(); if (panel.hidden) return;
    try {
      const e = await st.load(h.id), id = e.id, ids = e.path.map((p) => p.id), at = doc === TOP ? 0 : ids.indexOf(doc) + 1;
      if (id === doc) return;
      if (doc !== TOP && !at) { if (!ids.length) return openDoc(id, true); await openDoc(ids[ids.length - 1], true); if (doc !== ids[ids.length - 1]) return; }
      else for (const p of [doc, ...ids.slice(at)]) await st.load(p);
      if (hideDone && [id, ...ids].some((x) => (st.node(x) || {}).completedAt)) { hideDone = false; writeLs("hideDone", false); }      // it would be hidden
      steps = []; stepping++; peeked.clear(); lines.set(doc, id); goTo(id); if (mode !== "outline") draw();
    } catch (e) { toast("Couldn't open it: " + e.message); }
  }
  moreB.onclick = () => {
    finish();
    openSheet((s) => {
      head(s, title.textContent, "Document view"); const act = (label, fn) => sbtn(s, label, () => { closeSheet(); fn(); });
      sbtn(s, "📄 Choose another document…", choose);
      sbtn(s, "🔍 Search…", () => openSearch("", { onHit: showHit, ...(doc === TOP ? {} : { id: st.realId(doc), name: title.textContent.length > 40 ? title.textContent.slice(0, 39) + "…" : title.textContent }) }));
      act(hideDone ? "Show completed lines" : "Hide completed lines", () => { hideDone = !hideDone; writeLs("hideDone", hideDone); draw(); });
      // the one the outline is in already has a ✓ and does nothing
      const folds = mode === "outline" ? flatten().filter((r) => r.kind === "line" && foldable(r.n)) : [], openNow = folds.filter((r) => open.has(r.id)).length;
      const state = (b, is) => { if (is) { b.append("  ✓"); b.disabled = true; b.setAttribute("aria-current", "true"); } };
      if (folds.length) state(act("▾ Open all branches", () => unfold()), openNow === folds.length);
      if (folds.length) state(act("▸ Close all branches", () => { quiet(); for (const r of rows) if (r.id) open.delete(r.id); keepOpen(); draw(); }), !openNow);
      act(pass === null ? "🔓 Unlock encryption…" : "🔒 Lock encryption", () => (pass === null ? openUnlock() : lockCrypto("Locked")));
      if (shelf.can && doc !== TOP) { const id = st.realId(doc), is = shelf.kept(id); if (is || !away()) act(is ? "📌 Keep offline  ✓" : "📌 Keep offline", async () => { try { await st.saved(); await shelf.keep(id, !is); toast(is ? "No longer kept offline" : "Kept on this phone" + ((shelf.list().find((x) => x.id === id) || {}).partial ? ": the first 5,000 lines or so" : "")); } catch (e) { toast(e.message); } }); }
      if (!away()) act("↻ Refresh from WorkFlowy", async () => { if (busy) return; working("Getting a fresh copy from WorkFlowy…"); try { await st.saved(); await reload(true); } finally { working(""); } toast(st.throttled ? "WorkFlowy gives a new copy once a minute; this is the latest one" : "Up to date"); });
      sbtn(s, "⚙ Settings", openSettings);
      if (!local()) act("↗ Open in WorkFlowy", () => window.open(render.link(doc), "_blank", "noopener"));
      sbtn(s, "Close", closeSheet, "cancel");
    });
  };
  // Something that takes a moment says so in a strip above the list, until it is done
  let busy = "", noteTimer = 0;
  function working(text) { clearTimeout(noteTimer); busy = text; note.classList.remove("said"); note.textContent = text; note.hidden = !text; }
  // How it ended, in the same strip: with a button it stays until you close it, else it goes away by itself
  function say(text, label, fn) {
    working(""); note.classList.add("said"); note.append(mk("span", "", text)); note.hidden = false;
    if (!label) { noteTimer = setTimeout(quiet, 5000); return; }
    const b = mk("button", "", label), x = mk("button", "", "✕"); x.setAttribute("aria-label", "Close this message"); b.onclick = fn; x.onclick = quiet; note.append(b, x);
  }
  const quiet = () => { if (!busy) working(""); };
  // Level by level, a few lists at a time; each level is shown as soon as it is there. It stops after UNFOLD_MAX newly opened ones, unless rest
  async function unfold(rest) {
    if (busy) return; let left = rest === true ? Infinity : UNFOLD_MAX, more = false, count = 0, said = null; const my = seq, seen = new Set([doc]), gone = () => my !== seq || panel.hidden;
    working("Opening branches…");
    try {
      await st.saved(); let total = (await api("/docview/branches?id=" + encodeURIComponent(st.realId(doc)) + (hideDone ? "&done=hide" : "")).catch((e) => { if (e.offline) return { branches: 0 }; throw e; })).branches;
      for (let level = [doc]; level.length && !gone();) {
        const lists = new Array(level.length); let k = 0;
        await Promise.all(Array.from({ length: Math.min(AT_ONCE, level.length) }, async () => { while (k < level.length && !gone()) { const at = k++; lists[at] = await st.load(level[at]); } }));
        if (gone()) return; const next = [];
        for (const e of lists) for (const c of e.children) {
          if (c.childCount === 0 || (hideDone && c.completedAt) || seen.has(c.id)) continue;      // seen: a mirror, or its original, was here already
          if (!open.has(c.id)) { if (left <= 0) { more = true; continue; } left--; open.add(c.id); }
          seen.add(c.id); count++; if (!isTable(c)) next.push(c.id);
        }
        total = Math.max(total, count); keepOpen(); level = next; working(`Opening branches… ${count.toLocaleString()} of ${total.toLocaleString()}`); draw();
      }
      if (gone()) return;
      said = more ? [`Opened ${count.toLocaleString()} of ${total.toLocaleString()} branches.`, "Open the rest", () => unfold(true)] : [count === 1 ? "The 1 branch is open." : `All ${count.toLocaleString()} branches are open.`];
    } catch (e) { if (!gone()) toast("Couldn't open all of them: " + e.message); }
    finally { working(""); if (!gone()) { if (said) say(...said); draw(); } }
  }
  function choose() {
    openSheet((s) => {
      head(s, "Open a document", "Any line of your outline can be one.");
      const inp = mk("input", "dvfind"); inp.type = "search"; inp.placeholder = local() ? "Search your outline" : "Search, or paste a WorkFlowy link"; inp.setAttribute("aria-label", "Search"); inp.autocapitalize = "off";
      const out = mk("div", "dvhits"); s.append(inp, out);
      const row = (id, label, path) => { const b = mk("button", "sbtn"); b.append(mk("div", "", label || "(empty)")); if (path) b.append(mk("div", "sub", path)); b.onclick = () => openDoc(id); out.append(b); };
      const start = async () => {
        out.textContent = "";
        if (away()) {                                                 // only what is on this phone
          const my = ++find; await shelf.ready; if (my !== find) return; const have = shelf.list(); out.append(mk("div", "dvgrp", have.length ? "Saved on this phone" : "No documents are saved on this phone yet"));
          for (const x of have) row(x.id, (x.keep ? "📌 " : "") + x.name, "Saved " + when(x.at)); return;
        }
        const quick = shortcuts(), seen = new Set(quick.map((x) => x.id));
        if (quick.length) { out.append(mk("div", "dvgrp", "Shortcuts")); for (const x of quick) { row(x.id, " " + x.name); out.lastChild.firstChild.prepend(typeof tabIcon === "function" ? tabIcon(x.icon) : x.icon); } }
        const list0 = recent().filter((x) => !seen.has(x.id)); if (list0.length) { out.append(mk("div", "dvgrp", "Recent")); for (const r of list0) { seen.add(r.id); row(r.id, r.name); } }
        const my = ++find; let e = null; try { e = await st.load(TOP); } catch (x) { if (my === find) out.append(mk("div", "sub", "Couldn't read your outline: " + x.message)); return; }
        if (my !== find) return;
        out.append(mk("div", "dvgrp", "Top level of your outline")); if (!seen.has(TOP)) row(TOP, "Home", "Your whole outline");
        for (const c of e.children) if (c.childCount !== 0 && !seen.has(c.id)) row(c.id, shownName(c));
      };
      let find = 0, timer = 0;
      const run = async () => {
        const q = inp.value.trim(); if (!q) return start(); const my = ++find;
        const id = /workflowy\.com|^[0-9a-f-]{12,36}$/i.test(q) ? parseNodeLink(q) : ""; out.textContent = "";
        if (id) return row(id, "Open the line this link points to");
        out.append(mk("div", "sub", "Searching…"));
        try {
          const r = await (typeof searchAny === "function" ? searchAny : (p) => getJson("/search?" + new URLSearchParams(p)))({ q, limit: "30", done: "0", todos: "0", notes: "0" }); if (my !== find) return; out.textContent = "";
          if (!r.total) out.append(mk("div", "sub", "No matches."));
          for (const h of r.hits) row(h.id, render.plain(h.name), (h.path || []).map((p) => render.plain(p)).join(" › ") || "Top level");
        } catch (e) { if (my === find) { out.textContent = ""; out.append(mk("div", "sub", "Couldn't search: " + e.message)); } }
      };
      inp.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 300); };
      sbtn(s, "Cancel", closeSheet, "cancel"); start();
    });
  }

  /* ---------- on or off, and the ways in ---------- */
  let on = readLs("on", false);                                       // the last answer, so the menu knows it offline too
  const ask4 = async (tapped) => { try { const r = await fetch("/docview/settings"); if (!r.ok) { if (tapped === true) toast("The board doesn't answer yet"); return; } shelf.net(true); const s = await r.json(), was = on; on = !!(s.enabled && s.onPhone); writeLs("on", on); if (was !== on) window.draw(); if (!on && !panel.hidden) close(); if (on) shelf.freshen().catch(() => {}); } catch (e) { shelf.net(false); if (tapped === true) toast("Still no connection to the board"); } };
  ask4(); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") ask4(); });
  const enter = async () => { const last = readLs("last", null); if (away()) { closeSheet(); await shelf.ready; if (!last || !(shelf.has(last) || await shelf.savedAt(last))) return choose(); } if (last) openDoc(last); else choose(); };
  (window.wbMenu = window.wbMenu || []).push((s) => {
    if (typeof newLook !== "undefined" && newLook && typeof tabsNow === "function" && tabsNow().some((t) => t.id === "doc")) return;      // its tab opens it already
    if (on) sbtn(s, "📄 Document view", enter);
  });
  (window.wbItemMenu = window.wbItemMenu || []).push((s, n) => { if (on && n && n.id && !/^(tmp|off)/.test(n.id)) sbtn(s, "📄 Open as document", () => openDoc(n.id)); });
  const DOC_ICON = ["M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z", "M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,176H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm-8-56V44l44,44Z"];      // Phosphor Icons, file-text
  (window.wbTabs = window.wbTabs || []).push({ id: "doc", icon: DOC_ICON, label: "Doc", says: "Document view", available: () => on, open: enter, active: () => !panel.hidden, close });      // its switch is in the phone page's Settings
  ol.phone = { open: openDoc, close };
})();
