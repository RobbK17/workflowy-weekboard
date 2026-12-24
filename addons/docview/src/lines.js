/* Document view: the Children section of the editor popup. Direct children of the line being edited, each with its
   name and note. A child with lines inside shows a count; opening it moves the popup to that child. Saves as you pause.

     wbOutline.lines.create(host, rootId, opts) -> editor
       opts: { onChange(), onKey(e, input) -> true when handled, onOpen(id), confirm(...), message(text) }
       editor.load(), editor.dirty(), editor.save(), editor.focus(), editor.input(), editor.preview(box), editor.count()

   Keys in a child's name follow Document view's: Enter adds a new child below (it never splits the text, and an empty
   new child doesn't add another), Shift+Enter opens the child's note (Shift+Enter or Esc in the note goes back),
   Ctrl+Enter completes it, Ctrl+Shift+↑/↓ (or Alt+↑/↓) move it, Tab / Shift+Tab indent it under the child above / out
   beside this line (it leaves the list), Shift+Delete or Ctrl+Shift+Backspace delete it, ↑/↓ go from child to child,
   Ctrl+Shift+← goes back to the note, Esc stops typing and selects the child. A selected child works like a line in
   the columns: F2 edits, Enter adds one below, ↑/↓ choose, → opens it, ← the parent, type to jump; Esc again closes. Backspace on an empty child only removes one that isn't
   saved yet. Each save is one Ctrl+Z in Document view.
*/
(function () {
  "use strict";
  const ol = window.wbOutline; if (!ol) return;
  const { store, render, edit, namemd } = ol;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nameLine = (raw) => namemd.toMd(raw || "").replace(/[ \t]*[\r\n]+[ \t]*/g, " ");
  const noteMd = (raw) => namemd.toMd(raw || "", { note: true });
  let seq = 0;

  function create(host, rootId, opts = {}) {
    let kids = [];
    let orig = new Map();
    let loading = null, loadedOnce = false, saveTimer = null, focusKey = null, selKey = null, saving = Promise.resolve(true);

    const wrap = el("div", "ollines");
    const head = el("div", "ollnhead", "Children");
    const list = el("div", "ollnlist");
    const addBtn = el("button", "ollnadd", "Add child"); addBtn.type = "button";
    const empty = el("div", "ollnempty");
    wrap.append(head, list, empty, addBtn);
    host.append(wrap);

    const mk = (c) => ({
      key: "k" + (++seq), id: c ? c.id : null, md: c ? nameLine(c.name) : "", note: c ? noteMd(c.note) : "",
      md0: c ? nameLine(c.name) : "", note0: c ? noteMd(c.note) : "", raw: c ? c.name || "" : "", noteRaw: c ? c.note || "" : "",
      done: !!(c && c.completedAt), locked: !!(c && (edit.locked(c.name) || edit.locked(c.note))),
      noteOpen: !!(c && c.note), type: (c && c.layoutMode) || "bullets", inside: c && typeof c.childCount === "number" ? c.childCount : 0,
      unknown: !!(c && typeof c.childCount !== "number"),           // not known yet: removing it asks, as it may have lines inside
    });

    async function load() {
      if (loading) return loading;
      loading = (async () => {
        const e = await store.load(rootId);
        kids = (e.children || []).map(mk);
        baseline(); loadedOnce = true; draw();
        repaint();                                          // once, when the children arrive (not on every redraw: that flickered)
      })();
      try { await loading; }
      catch (err) { console.error("Children:", err); fail(err); }
      finally { loading = null; }
    }
    function baseline() {
      orig = new Map();
      kids.forEach((it) => { if (it.id) orig.set(store.realId(it.id), { md: it.md, note: it.note, raw: it.raw, noteRaw: it.noteRaw }); });
    }
    const dirty = () => kids.some((it) => !it.id ? !!(it.md.trim() || it.note.trim()) : it.md !== it.md0 || it.note !== it.note0) || [...orig.keys()].some((id) => !kids.some((it) => it.id && store.realId(it.id) === id));

    function fail(err) {
      list.replaceChildren(el("div", "ollnmsg", "The children couldn't be shown here: " + (err && err.message || err) + ". Close the popup and try again."));
    }
    /* Some Windows graphics drivers didn't paint the popup after its contents changed (it showed once another window
       was clicked): ask the desktop app for a fresh paint after drawing. */
    let paintAsked = false;
    function repaint() {
      if (paintAsked) return; paintAsked = true;
      requestAnimationFrame(() => { paintAsked = false; try { if (window.wbDesktop && window.wbDesktop.repaint) window.wbDesktop.repaint(); } catch (e) { /* not the desktop app */ } });
    }
    function draw() {
      list.replaceChildren();
      empty.hidden = true;
      if (!loadedOnce) { list.append(el("div", "ollnmsg", "Reading the children…")); addBtn.hidden = true; return; }
      addBtn.hidden = false;
      if (!kids.length) {
        empty.hidden = false;
        empty.replaceChildren(el("b", null, "No children yet."), document.createElement("br"), document.createTextNode("Add a child, then type its name. Each child can have its own note."));
      }
      kids.forEach((it) => list.append(rowEl(it)));
      if (selKey && !focusKey) {
        const r = list.querySelector(`.ollnrow[data-key="${selKey}"]`);
        if (r && wrap.isConnected && !host.hidden) r.focus({ preventScroll: false });
      } else if (focusKey) {
        const r = list.querySelector(`.ollnrow[data-key="${focusKey}"] .ollnin`);
        if (r && document.activeElement !== r && wrap.isConnected && !host.hidden) r.focus();
      }
    }
    const shown = (it) => (render.plain(namemd.fromMd(it.md || "")).trim() || "this child").slice(0, 60);
    const rowsIn = (it) => { const n = Math.max(0, it.inside - 1); return n + (n === 1 ? " row" : " rows"); };   // the header row isn't counted
    // a child that is a table: its grid for the preview; read once, then onChange draws the preview again
    const asked = new Set();
    function gridOf(it) {
      const id = store.realId(it.id), e = store.peek(id);
      if (e && e.table) { const b = el("div", "olgridbox"); b.append(ol.grid.view(e.table.rows, { max: 20 })); return b; }
      if (!asked.has(id)) { asked.add(id); store.load(id).then(() => { if (wrap.isConnected && opts.onRead) opts.onRead(); }, () => {}); }
      return "";
    }
    function glyph(it) {
      if (it.type !== "numbered") return render.glyph({ layoutMode: it.type, completedAt: it.done });
      let k = 1; for (let i = kids.indexOf(it) - 1; i >= 0 && kids[i].type === "numbered"; i--) k++; return k + ".";
    }
    // the menu of types for a child; a new child without a name only remembers the choice
    function typeOf(it, at) {
      if (it.locked || it.type === "table") return;
      const on = focusKey === it.key;
      const table = it.id && opts.onTable ? async () => { await save(); opts.onTable(store.realId(it.id)); } : null;
      ol.types.menu(at, { name: namemd.fromMd(it.md || ""), layoutMode: it.type }, { table, pick: async (t) => {
        if (!it.id && !it.md.trim()) { it.type = t === "list" ? "bullets" : t; focusItem(it); return; }
        await save(); if (!it.id) return;
        const id = store.realId(it.id);
        try { await ol.types.set(id, t); } catch (x) { opts.message && opts.message(x.message); return; }
        const n = store.node(id); if (n) { it.type = n.layoutMode || "bullets"; it.raw = n.name || ""; it.md = it.md0 = nameLine(n.name); const o = orig.get(id) || orig.get(it.id); if (o) { o.raw = it.raw; o.md = it.md; } }
        if (on) focusItem(it); else select(it);
        if (opts.onChange) opts.onChange();
      } });
    }
    const after = (it) => { const nu = mk(null); if (it && ["todo", "numbered"].includes(it.type)) nu.type = it.type; return nu; };   // a new child after a task is a task
    function rowEl(it) {
      const row = el("div", "ollnrow" + (it.done ? " done" : "") + (selKey === it.key && !focusKey ? " sel" : "")); row.dataset.key = it.key; row.tabIndex = -1;
      row.addEventListener("keydown", (e) => { if (e.target === row) rowKeys(e, it); });
      const bu = el("button", "ollnbu", glyph(it)); bu.type = "button"; bu.tabIndex = -1;
      bu.title = it.type === "todo" ? "Tick it (Ctrl+Enter) · right-click to change its type" : "Change its type (Alt+Shift+T)";
      if (it.locked || it.type === "table") bu.disabled = true;
      for (const ev of ["pointerdown", "mousedown"]) bu.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); });   // else the row is selected (and drawn again) first
      bu.onclick = () => { if (it.type === "todo") toggleDone(it); else typeOf(it, bu); };
      bu.oncontextmenu = (e) => { e.preventDefault(); if (!bu.disabled) typeOf(it, bu); };
      const inp = el("input", "ollnin"); inp.type = "text"; inp.value = it.md; inp.placeholder = it.id ? "" : "Child name";
      inp.setAttribute("aria-label", "Child name");
      if (it.locked) { inp.readOnly = true; inp.title = "Encrypted text: edit it in the board's item editor"; }
      inp.addEventListener("input", () => { it.md = inp.value; changed(); });
      inp.addEventListener("focus", () => { if (focusKey !== it.key || it.edit0 == null) it.edit0 = it.md; focusKey = it.key; });
      inp.addEventListener("keydown", (e) => keys(e, it, inp));
      const line = el("div", "ollnline"); line.append(bu, inp);
      if (it.inside) {
        const table = it.type === "table", open = el("button", "ollnopen", table ? "Open table · " + rowsIn(it) : it.inside + " inside"); open.type = "button";
        open.title = table ? "Open this table and type in its cells" : "Open this child";
        open.onclick = () => openChild(it);
        line.append(open);
      }
      if (!it.noteOpen && !it.locked) {
        const nb = el("button", "ollnnb", "Add note"); nb.type = "button"; nb.title = "Add a note to this child";
        nb.onclick = () => openNote(it);
        line.append(nb);
      }
      const x = el("button", "ollnx", "✕"); x.type = "button"; x.title = (it.inside ? "Delete this child and the lines inside it" : "Delete this child") + " (Shift+Delete)";
      if (it.locked) x.disabled = true; else x.onclick = () => removeItem(it);
      line.append(x);
      row.append(line);
      if (it.noteOpen) {
        const nt = el("textarea", "ollnnote"); nt.rows = 2; nt.value = it.note; nt.placeholder = "Note…"; nt.setAttribute("aria-label", "Note for " + (it.md || "this child"));
        if (it.locked) nt.readOnly = true;
        nt.addEventListener("input", () => { it.note = nt.value; changed(); });
        nt.addEventListener("keydown", (e) => {
          if (opts.onKey && opts.onKey(e, nt)) return;
          if (e.key === "Escape" || (e.key === "Enter" && e.shiftKey)) { e.preventDefault(); e.stopPropagation(); if (!it.note.trim()) { it.noteOpen = false; it.note = ""; } focusKey = it.key; draw(); changed(); return; }
          e.stopPropagation();
        });
        row.append(nt);
      }
      return row;
    }

    function changed() {
      if (opts.onChange) opts.onChange();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { save(); }, 800);
    }
    function focusItem(it, at) {
      focusKey = it.key; selKey = null; draw();
      const r = list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnin`);
      if (r) { r.focus(); const p = at == null ? r.value.length : Math.min(at, r.value.length); r.setSelectionRange(p, p); }
    }
    function keys(e, it, inp) {
      if (opts.onKey && opts.onKey(e, inp)) return;
      const k = e.key, ctrl = e.ctrlKey || e.metaKey, shift = e.shiftKey, alt = e.altKey;
      const blankNew = !it.id && !it.md.trim() && !it.note.trim();
      if (k === "Escape") { e.preventDefault(); e.stopPropagation(); if (blankNew) closeBlank(it); else select(it); return; }   // stop typing; Esc again closes the popup
      if (ctrl && shift && !alt && k === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); if (opts.onBack) opts.onBack(); return; }
      e.stopPropagation();
      if (k === "Enter" && shift && !ctrl && !alt) { e.preventDefault(); openNote(it); return; }
      if (k === "Enter" && ctrl && !shift && !alt) { e.preventDefault(); toggleDone(it); return; }
      if (k === "Enter" && !ctrl && !shift && !alt) {
        e.preventDefault();
        if (blankNew) { closeBlank(it); return; }                                  // Enter on an empty new child closes it, as elsewhere
        if (it.id && it.edit0 != null && it.md !== it.edit0) { it.edit0 = null; select(it); return; }   // as in the columns: Enter after changing a child saves it and stops; Enter again adds one
        const nu = after(it); nu.noteOpen = false;
        kids.splice(kids.indexOf(it) + 1, 0, nu);
        focusItem(nu, 0); return;                                                  // nothing to save until it has text
      }
      if (e.code === "KeyT" && alt && shift && !ctrl) { e.preventDefault(); typeOf(it, list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnbu`)); return; }
      if (k === "Tab" && !ctrl && !alt) { e.preventDefault(); if (shift) outdent(it); else indent(it); return; }
      if ((alt && !ctrl && !shift || ctrl && shift && !alt) && (k === "ArrowUp" || k === "ArrowDown")) {
        e.preventDefault();
        const i = kids.indexOf(it), j = i + (k === "ArrowUp" ? -1 : 1);
        if (j < 0 || j >= kids.length) return;
        kids.splice(i, 1); kids.splice(j, 0, it); focusItem(it, inp.selectionStart); changed(); return;
      }
      if (!alt && !ctrl && !shift && (k === "ArrowUp" || k === "ArrowDown")) {
        e.preventDefault();
        const i = kids.indexOf(it), to = kids[i + (k === "ArrowUp" ? -1 : 1)];
        if (to) focusItem(to, inp.selectionStart);
        return;
      }
      // Shift+Delete (on a Mac: fn+Shift+Delete or Cmd+Shift+Delete), or Shift+delete on a Mac's delete key when the line is empty
      if ((k === "Delete" && shift && !ctrl && !alt) || (k === "Backspace" && ctrl && shift && !alt) || (k === "Backspace" && shift && !ctrl && !alt && !inp.value)) { e.preventDefault(); removeItem(it); return; }
      if (k === "Backspace" && !ctrl && !alt && !inp.value && inp.selectionStart === 0 && !it.locked) {
        if (it.id) { opts.message && opts.message("To delete this child, press Shift+Delete or click ✕."); return; }
        e.preventDefault();
        const i = kids.indexOf(it), prev = kids[i - 1];
        kids.splice(i, 1); if (prev) focusItem(prev); else draw();
      }
    }
    // Ctrl+Enter: complete or un-complete, at once (as in Document view)
    async function toggleDone(it) {
      if (it.locked) return;
      if (!it.id) { if (!it.md.trim()) return; await save(); }
      if (!it.id) return;
      it.done = !it.done;
      store.setDone(store.realId(it.id), it.done);
      focusItem(it);
    }
    // Tab: under the child above (as its last line); Shift+Tab: out, right after this line. Either way it leaves the list.
    async function indent(it) {
      const i = kids.indexOf(it), prev = kids[i - 1];
      if (!prev) { opts.message && opts.message("There's no child above to put it under."); return; }
      if (it.locked || prev.locked) return;
      if (!it.id && !it.md.trim()) return;
      await save();
      if (!it.id || !prev.id) return;
      const id = store.realId(it.id), pid = store.realId(prev.id);
      const at = typeof prev.inside === "number" ? prev.inside : 0;
      store.move(id, pid, at, { from: rootId });
      orig.delete(id); kids.splice(kids.indexOf(it), 1); prev.inside = (prev.inside || 0) + 1; prev.unknown = false;
      focusItem(prev); opts.message && opts.message("Moved under “" + shown(prev) + "”.");
      if (opts.onChange) opts.onChange();
    }
    async function outdent(it) {
      const up = store.parentOf(rootId);
      if (!up) { opts.message && opts.message("This line's parent isn't loaded, so the child can't move out from here."); return; }
      if (it.locked) return;
      if (!it.id && !it.md.trim()) return;
      await save();
      if (!it.id) return;
      const id = store.realId(it.id), pe = store.peek(up);
      const at = pe ? pe.children.findIndex((c) => c.id === store.realId(rootId)) + 1 : 0;
      store.move(id, up, Math.max(0, at), { from: rootId });
      orig.delete(id); const i = kids.indexOf(it); kids.splice(i, 1);
      const next = kids[i] || kids[i - 1]; if (next) focusItem(next); else draw();
      opts.message && opts.message("Moved out, right after this line.");
      if (opts.onChange) opts.onChange();
    }
    /* Esc in a child stops typing and selects the child (as Esc does in Writer). Then: ↑/↓ choose another child, Enter or
       F2 (or just typing) edits it again, the other keys act on it as while typing, and Esc again closes the popup. */
    // an empty new child that you leave (Enter or Esc) goes away, and the child before it is selected
    function closeBlank(it) {
      const i = kids.indexOf(it); if (i < 0) return;
      kids.splice(i, 1);
      const to = kids[i - 1] || kids[i];
      if (to) select(to); else { focusKey = null; selKey = null; draw(); addBtn.focus(); }
    }
    const jump = { text: "", at: 0 };
    function select(it) {
      focusKey = null; selKey = it.key; draw();
      opts.message && opts.message("Child selected · F2 edits · Enter adds one below · → opens it · type to jump · Shift+Delete (Mac: Shift+delete) deletes · Esc again closes");
    }
    function rowKeys(e, it) {
      const k = e.key, ctrl = e.ctrlKey || e.metaKey, shift = e.shiftKey, alt = e.altKey;
      if (k === "Escape") { selKey = null; return; }                              // the popup closes
      if (opts.onKey && opts.onKey(e, null)) return;
      if (ctrl && shift && !alt && k === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); selKey = null; if (opts.onBack) opts.onBack(); return; }
      e.stopPropagation();
      const i = kids.indexOf(it);
      if (k === "F2") { e.preventDefault(); focusItem(it); return; }
      if (e.code === "KeyT" && alt && shift && !ctrl) { e.preventDefault(); typeOf(it, list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnbu`)); return; }
      if (k === "Enter" && !ctrl && !shift && !alt) {                             // as in the columns: Enter adds a child below
        e.preventDefault(); const nu = after(it); nu.noteOpen = false; kids.splice(i + 1, 0, nu); focusItem(nu, 0); return;
      }
      if (!ctrl && !shift && !alt && k === "ArrowRight") { e.preventDefault(); selKey = null; openChild(it); return; }   // → opens the child (its children, or a first one)
      if (!ctrl && !shift && !alt && k === "ArrowLeft") { e.preventDefault(); if (opts.onUp) { selKey = null; opts.onUp(); } return; }   // ← the parent
      if (!alt && !ctrl && !shift && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); const to = kids[i + (k === "ArrowUp" ? -1 : 1)]; if (to) { selKey = to.key; draw(); } return; }
      if ((alt && !ctrl && !shift || ctrl && shift && !alt) && (k === "ArrowUp" || k === "ArrowDown")) {
        e.preventDefault(); const j = i + (k === "ArrowUp" ? -1 : 1); if (j < 0 || j >= kids.length) return;
        kids.splice(i, 1); kids.splice(j, 0, it); draw(); changed(); return;
      }
      if (k === "Enter" && shift && !ctrl && !alt) { e.preventDefault(); selKey = null; openNote(it); return; }
      if (k === "Enter" && ctrl && !shift && !alt) { e.preventDefault(); toggleDone(it).then(() => { selKey = it.key; focusKey = null; draw(); }); return; }
      // a selected child: Shift+Delete, or on a Mac Shift+delete (the Backspace key) too
      if ((k === "Delete" && shift && !ctrl && !alt) || (k === "Backspace" && shift && !alt)) { e.preventDefault(); removeItem(it); return; }
      if (k === "Tab" && !ctrl && !alt) { e.preventDefault(); if (shift) outdent(it); else indent(it); return; }
      if (k.length === 1 && k !== " " && !ctrl && !alt) {                        // type to jump, as in the columns
        e.preventDefault();
        jump.text = (Date.now() - jump.at < 900 ? jump.text : "") + k.toLowerCase(); jump.at = Date.now();
        const order = kids.slice(i + (jump.text.length === 1 ? 1 : 0)).concat(kids.slice(0, i + (jump.text.length === 1 ? 1 : 0)));
        const to = order.find((c) => render.plain(namemd.fromMd(c.md || "")).trim().toLowerCase().startsWith(jump.text));
        if (to) { selKey = to.key; draw(); }
        return;
      }
    }
    function openNote(it) {
      if (it.locked) return;
      it.noteOpen = true; focusKey = it.key; draw();
      const nt = list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnnote`);
      if (nt) { nt.focus(); nt.setSelectionRange(nt.value.length, nt.value.length); }
    }
    async function removeItem(it) {
      if (it.locked) return;
      const fw = it.id ? await store.fileWarning(it.id) : "";
      if (kids.indexOf(it) < 0) return;
      if (it.id && (it.inside || it.unknown || fw)) {
        const max = store.REBUILD_MAX || 300;
        const q = it.inside ? "Delete “" + shown(it) + "” and the " + it.inside + " line" + (it.inside === 1 ? "" : "s") + " inside it?" : "Delete “" + shown(it) + (it.unknown ? "” and any lines inside it?" : "”?");
        const d = it.inside > max ? "WorkFlowy can't bring it back, and with more than " + max + " lines inside it can't be undone here either."
          : "WorkFlowy can't bring it back. Ctrl+Z in Document view builds it again as new lines (links to it and mirrors of it don't come back).";
        const ok = await (opts.confirm ? opts.confirm(q, d + (fw ? " " + fw : ""), { yes: "Delete", no: "Cancel" }) : Promise.resolve(true));
        if (!ok) { focusItem(it); return; }
      }
      const wasSel = selKey === it.key;
      const i = kids.indexOf(it); if (i < 0) return;
      kids.splice(i, 1);
      const next = kids[i] || kids[i - 1];
      if (next && wasSel) { selKey = next.key; focusKey = null; draw(); }
      else if (next) focusItem(next); else { selKey = null; draw(); }
      if (it.id) changed();
    }
    async function openChild(it) {
      if (!it.id) { await save(); }
      const id = it.id && store.realId(it.id);
      if (!id || String(id).startsWith("tmp-")) { opts.message && opts.message("Wait until this child is saved, then open it."); return; }
      if (opts.onOpen) opts.onOpen(id);
    }
    addBtn.onclick = () => { const nu = after(kids[kids.length - 1]); kids.push(nu); focusItem(nu, 0); };
    list.addEventListener("paste", (e) => {
      const inp = e.target.closest && e.target.closest(".ollnin"); if (!inp) return;
      const t = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
      if (!/\n/.test(t.trim())) return;
      e.preventDefault();
      const row = inp.closest(".ollnrow"), it = kids.find((k) => k.key === row.dataset.key); if (!it || it.locked) return;
      const lines = t.replace(/\r/g, "").split("\n").map((s) => s.replace(/^\s*(?:[-*•+]|\d+[.)])\s+/, "").trim()).filter(Boolean);
      if (!lines.length) return;
      const before = inp.value.slice(0, inp.selectionStart), after = inp.value.slice(inp.selectionEnd);
      it.md = before + lines[0];
      let at = kids.indexOf(it), last = it;
      lines.slice(1).forEach((md) => { const nu = mk(null); nu.md = md; kids.splice(++at, 0, nu); last = nu; });
      last.md += after;
      focusItem(last, last.md.length - after.length); changed();
    });

    function save() {
      saving = saving.then(saveNow, saveNow);
      return saving;
    }
    async function saveNow() {
      if (!loadedOnce) return true;
      const mark = store.undoMark();
      try {
        // deletes first, so the children after a deleted one don't need moving
        const still = new Set(kids.filter((it) => it.id).map((it) => store.realId(it.id)));
        for (const [id] of [...orig]) {
          if (still.has(id) || still.has(store.realId(id))) continue;
          const r = await store.remove(id);
          if (r && r.failed) { opts.message && opts.message("Couldn't delete one child: " + r.failed.message); continue; }
          orig.delete(id);
        }
        const keep = new Set();
        const live = kids.filter((it) => it.id || it.md.trim() || it.note.trim());
        /* Where each child goes: right after the one above it here. Lines added elsewhere meanwhile aren't in this list; they
           keep their place, and nothing is moved unless you changed the order. */
        const rows = () => { const e = store.peek(rootId); return e ? e.children.map((c) => c.id) : []; };
        const mine = new Set(live.filter((it) => it.id).map((it) => store.realId(it.id)));
        let above = null;                                              // the child handled last
        const next = () => { const r = rows(), a = above ? r.indexOf(store.realId(above)) : -1; if (a >= 0) return a + 1; const first = r.findIndex((x) => mine.has(x)); return first < 0 ? r.length : first; };
        for (let i = 0; i < live.length; i++) {
          const it = live[i];
          if (!it.id) {
            const t = edit.mark(it.md), body = t ? t.text : it.md; if (t) it.type = t.layout;
            it.id = store.create(rootId, next(), namemd.fromMd(body), it.type);
            if ((t && t.done) || it.done) store.setDone(it.id, true);
            if (it.note.trim()) store.setNote(it.id, namemd.fromMd(it.note, { note: true }), { quiet: true });
            it.md = nameLine(namemd.fromMd(body)); it.md0 = it.md; it.note0 = it.note; it.raw = namemd.fromMd(body); it.noteRaw = it.note.trim() ? namemd.fromMd(it.note, { note: true }) : "";
            keep.add(store.realId(it.id)); mine.add(store.realId(it.id)); above = it.id;
            continue;
          }
          const id = store.realId(it.id); keep.add(id);
          const o = orig.get(id) || orig.get(it.id);
          if (it.md !== it.md0) {
            const t = edit.mark(it.md, it.md0), body = t ? t.text : it.md, next = namemd.fromMd(body);
            store.rename(id, next, { quiet: true, base: o ? o.raw : it.raw });
            if (t) { store.setLayout(id, t.layout, { quiet: true }); it.type = t.layout; if (t.done) store.setDone(id, true); it.md = nameLine(next); }
            it.md0 = it.md; it.raw = next;
          }
          if (it.note !== it.note0) {
            const next = it.note.trim() ? namemd.fromMd(it.note, { note: true }) : "";
            store.setNote(id, next, { quiet: true, base: o ? o.noteRaw : it.noteRaw });
            it.note0 = it.note; it.noteRaw = next;
          }
          const r = rows(), at = r.indexOf(id), up = above ? r.indexOf(store.realId(above)) : -1;
          if (at < 0 || at < up || r.slice(up + 1, at).some((x) => mine.has(x))) {      // not the next of these children: you moved it
            const to = next(); store.move(id, rootId, at >= 0 && at < to ? to - 1 : to);
          }
          above = id;
        }
        kids.forEach((it) => { if (it.id) it.id = store.realId(it.id); });
        baseline();
        store.touch([rootId]);
      } catch (err) { opts.message && opts.message("Couldn't save the children: " + (err && err.message || err)); return false; }
      finally { if (store.squash) store.squash(mark, "the changes to the children"); }
      return true;
    }

    return {
      load, dirty, save,
      count: () => { const n = store.node(rootId); return n && typeof n.childCount === "number" ? n.childCount : kids.length; },
      loaded: () => loadedOnce,
      focus() {
        const r = (focusKey && list.querySelector(`.ollnrow[data-key="${focusKey}"] .ollnin`)) || list.querySelector(".ollnin") || addBtn;
        if (r) r.focus();
      },
      input: () => { const a = document.activeElement; return a && wrap.contains(a) && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") ? a : null; },
      preview(box) {
        box.replaceChildren();
        const ul = el("ul", "ollnprev");
        kids.forEach((it) => {
          if (!it.md.trim() && !it.note.trim() && !it.inside) return;
          const li = el("li", it.done ? "done" : "");
          li.append(render.name(namemd.fromMd(it.md || "")));
          if (it.inside) li.append(el("span", "ollnprevcnt", " · " + (it.type === "table" ? rowsIn(it) : it.inside + " inside")));
          if (it.note.trim()) li.append(el("div", "ollnprevnote", it.note));
          if (it.id && it.inside && it.type === "table") li.append(gridOf(it));
          ul.append(li);
        });
        box.append(ul.children.length ? ul : el("p", "olmsg", "Children you add show here."));
      },
      destroy() { clearTimeout(saveTimer); wrap.remove(); },
    };
  }
  ol.lines = { create };
})();
