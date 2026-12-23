/* Document view: a WorkFlowy table as a grid. For reading (the Details pane, the editor popup's preview) and for typing
   in (the editor popup's Table section, in the place of Children).

     wbOutline.grid.view(rows, { selId, max }) -> a read-only <table>; selId: the row or cell to mark; max: rows to show
     wbOutline.grid.size(rows)                 -> "3 rows" (the header row isn't counted)
     wbOutline.grid.create(host, tableId, opts) -> editor, with the same methods as wbOutline.lines
       opts: { rowId (shaded; typing starts there), onChange(), onKey(e, input) -> true when handled, onBack(), message(text) }

   Cells are edited as Markdown, like the popup's Name. Only a cell you changed is saved, with the change check
   (store.rename's base), so a cell changed in WorkFlowy meanwhile is asked about. One text box moves from cell to cell,
   so a big table stays light. Rows and columns are added and removed in WorkFlowy.
   Keys in a cell: Tab and Enter go to the next cell, Shift+Tab back, ↑/↓ to the cell above or below; Ctrl+Shift+← to
   the note. Shift+Enter and Esc close the popup, as in the note.
*/
(function () {
  "use strict";
  const ol = window.wbOutline; if (!ol) return;
  const { store, render, edit, namemd } = ol;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nameLine = (raw) => namemd.toMd(raw || "").replace(/[ \t]*[\r\n]+[ \t]*/g, " ");
  const widthOf = (rows) => Math.max(0, ...rows.map((r) => r.cells.length));
  const size = (rows) => { const n = Math.max(0, rows.length - 1); return n + (n === 1 ? " row" : " rows"); };

  const shown = (raw) => (String(raw || "").trim() ? render.name(raw) : "");   // a blank cell stays blank

  function view(rows, { selId = null, max = Infinity } = {}) {
    const width = widthOf(rows), t = el("table", "olgrid");
    rows.slice(0, max).forEach((r, k) => {
      const tr = el("tr");
      if (selId && (r.id === selId || r.cells.some((x) => x.id === selId))) tr.className = "olgsel";
      for (let i = 0; i < width; i++) {
        const cell = r.cells[i], td = el(k === 0 ? "th" : "td");
        if (cell) { td.append(shown(cell.name)); if (selId && cell.id === selId) td.className = "olgcell"; }
        tr.append(td);
      }
      t.append(tr);
    });
    if (rows.length > max) { const tr = el("tr"), td = el("td", "olgmore", "… and " + (rows.length - max) + " more rows"); td.colSpan = Math.max(1, width); tr.append(td); t.append(tr); }
    return t;
  }

  function create(host, tableId, opts = {}) {
    let rows = [], cells = [], loadedOnce = false, cur = null, ta = null;   // cells: every cell, in reading order; cur: the one being typed in
    const say = (t) => { if (opts.message) opts.message(t); };
    const wrap = el("div", "ollines olgedit"), head = el("div", "ollnhead", "Table"), count = el("span", "olgcount");
    const box = el("div", "olgridbox");
    head.append(count);
    wrap.append(head, box);
    host.append(wrap);

    const rawOf = (c) => (c.md === c.md0 ? c.raw : namemd.fromMd(c.md));
    async function load() {
      box.replaceChildren(el("div", "ollnmsg", "Reading the table…"));
      let e;
      try { e = await store.load(tableId); }
      catch (err) { box.replaceChildren(el("div", "ollnmsg", "The table couldn't be shown here: " + err.message + ". Close the popup and try again.")); return; }
      if (!e.table) { box.replaceChildren(el("div", "ollnmsg", "The server's copy of your outline doesn't have this table yet. Press ↻ and open it again.")); return; }
      cells = [];
      rows = e.table.rows.map((r, ri) => ({ id: r.id, cells: r.cells.map((c, ci) => {
        const md = nameLine(c.name), cell = { id: c.id, rowId: r.id, ri, ci, raw: c.name || "", md, md0: md, locked: edit.locked(c.name) };
        cells.push(cell); return cell;
      }) }));
      loadedOnce = true;
      draw();
      count.textContent = size(rows) + (e.children.length > rows.length ? " shown of " + (Math.max(e.children.length, e.truncated || 0) - 1) : "");
      const row = opts.rowId && rows.find((r) => r.id === store.realId(opts.rowId));
      if (row && row.cells.length) { start(row.cells.find((c) => !c.locked) || row.cells[0]); row.cells[0].td.scrollIntoView({ block: "nearest" }); }
    }

    function draw() {
      if (!cells.length) { box.replaceChildren(el("div", "ollnmsg", "The table is empty. Add rows and columns in WorkFlowy.")); return; }
      const width = widthOf(rows), t = el("table", "olgrid");
      rows.forEach((r, k) => {
        const tr = el("tr", opts.rowId && r.id === store.realId(opts.rowId) ? "olgsel" : null);
        for (let i = 0; i < width; i++) {
          const c = r.cells[i], td = el(k === 0 ? "th" : "td");
          if (c) {
            c.td = td; c.view = el("div", "olgv"); td.append(c.view); show(c);
            if (c.locked) td.title = "Encrypted text: edit it in the board's item editor";
            else {
              td.classList.add("olgty");
              td.addEventListener("mousedown", (e) => { if (e.button !== 0 || (cur === c && ta)) return; e.preventDefault(); start(c); });
            }
          }
          tr.append(td);
        }
        t.append(tr);
      });
      const first = cells.find((c) => !c.locked);                      // Tab from the note comes in here
      if (first) { first.td.tabIndex = 0; first.td.addEventListener("focus", () => start(first)); }
      box.replaceChildren(t);
    }
    function show(c) { c.view.replaceChildren(shown(rawOf(c))); }

    // Typing in a cell: the box lies over the cell, whose own (hidden) text keeps it the right height
    function start(c, at) {
      if (c.locked) return;
      if (cur && cur !== c) stop();
      if (cur === c && ta) { ta.focus(); return; }
      cur = c;
      const t = ta = el("textarea", "olgin"); t.rows = 1; t.value = c.md; t.spellcheck = true;
      const h = rows[0].cells[c.ci];
      t.setAttribute("aria-label", c.ri === 0 ? "Header, column " + (c.ci + 1) : (h && render.plain(h.raw).trim() || "Column " + (c.ci + 1)) + ", row " + c.ri);
      const fit = () => { c.view.textContent = t.value + "\u200b"; };
      t.addEventListener("input", () => {
        if (/[\r\n]/.test(t.value)) { const p = t.selectionStart; t.value = t.value.replace(/\r?\n/g, " "); t.setSelectionRange(p, p); }   // pasted lines: a cell is one line
        c.md = t.value; fit(); if (opts.onChange) opts.onChange();
      });
      t.addEventListener("keydown", (e) => keys(e, c, t));
      t.addEventListener("blur", () => { if (ta === t && document.activeElement !== t) stop(); });
      c.td.classList.add("olgon"); fit(); c.td.append(t);
      t.focus(); const p = at == null ? t.value.length : Math.min(at, t.value.length); t.setSelectionRange(p, p);
      c.td.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function stop() {
      const c = cur, t = ta; if (!c) return;
      cur = ta = null;
      c.td.classList.remove("olgon"); if (t) t.remove(); show(c);
    }
    function step(c, d) { let i = cells.indexOf(c) + d; while (cells[i] && cells[i].locked) i += d; return cells[i] || null; }
    function keys(e, c, t) {
      if (e.isComposing) return;
      if (opts.onKey && opts.onKey(e, t)) return;
      const k = e.key, ctrl = e.ctrlKey || e.metaKey, shift = e.shiftKey, alt = e.altKey;
      if (ctrl && shift && !alt && k === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); if (opts.onBack) opts.onBack(); return; }
      if (ctrl || alt) return;
      if (k === "Tab" || (k === "Enter" && !shift)) {
        const to = step(c, k === "Tab" && shift ? -1 : 1);
        if (to) { e.preventDefault(); start(to); }
        else if (k === "Enter") { e.preventDefault(); say("That's the last cell. Rows and columns are added in WorkFlowy."); }
        else if (shift) { e.preventDefault(); if (opts.onBack) opts.onBack(); }
        return;                                                        // Tab in the last cell: on to the next button, as usual
      }
      if (!shift && (k === "ArrowUp" || k === "ArrowDown")) {
        const up = k === "ArrowUp", one = t.clientHeight < 2 * parseFloat(getComputedStyle(t).lineHeight) + 8;   // wrapped text: ↑/↓ move inside it first
        if (!one && t.selectionStart !== (up ? 0 : t.value.length)) return;
        let r = c.ri + (up ? -1 : 1); while (rows[r] && (!rows[r].cells[c.ci] || rows[r].cells[c.ci].locked)) r += up ? -1 : 1;
        if (rows[r]) { e.preventDefault(); start(rows[r].cells[c.ci], t.selectionStart); }
      }
    }

    const dirty = () => cells.some((c) => c.md !== c.md0);
    function save() {
      const mark = store.undoMark(), ids = [];
      for (const c of cells) {
        if (c.locked || c.md === c.md0) continue;
        const next = namemd.fromMd(c.md);
        if (next !== c.raw) { store.know(c.id, c.raw); store.rename(c.id, next, { quiet: true, base: c.raw }); ids.push(c.id); c.raw = next; }
        c.md0 = c.md;
      }
      if (ids.length) { store.squash(mark, "the changes to the table"); store.touch(ids); if (opts.onSave) opts.onSave(); }
      return Promise.resolve(true);
    }

    return {
      load, dirty, save,
      loaded: () => loadedOnce,
      focus() { const c = cur || cells.find((x) => !x.locked); if (c) start(c); },
      input: () => (ta && document.activeElement === ta ? ta : null),
      preview(to) {
        to.replaceChildren();
        if (!loadedOnce || !cells.length) return;
        const h = el("div", "olgprevh", "Table"); h.append(el("span", "olgcount", size(rows)));
        const b = el("div", "olgridbox"); b.append(view(rows.map((r) => ({ id: r.id, cells: r.cells.map((c) => ({ id: c.id, name: rawOf(c) })) })), { selId: opts.rowId ? store.realId(opts.rowId) : null, max: 50 }));
        to.append(h, b);
      },
      // a cell was changed elsewhere and the question is answered: show what was kept
      answered(id, name) {
        const c = cells.find((x) => x.id === store.realId(id)); if (!c) return;
        c.raw = name || ""; c.md = c.md0 = nameLine(name);
        if (cur === c && ta) { ta.value = c.md; c.view.textContent = c.md + "\u200b"; } else show(c);
      },
      destroy() { cur = ta = null; wrap.remove(); },
    };
  }
  ol.grid = { view, size, create };
})();
