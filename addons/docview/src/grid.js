/* Document view: a WorkFlowy table as a grid. For reading (the Details pane, the editor popup's preview) and for typing
   in (the editor popup's Table section, in the place of Children).

     wbOutline.grid.view(rows, { selId, max }) -> a read-only <table>; selId: the row or cell to mark; max: rows to show
     wbOutline.grid.size(rows)                 -> "3 rows" (the header row isn't counted)
     wbOutline.grid.create(host, tableId, opts) -> editor, with the same methods as wbOutline.lines
       opts: { rowId (shaded; typing starts there), start (type in the first cell at once), confirm(question, detail, labels), onChange(), onKey(e, input) -> true when handled, onBack(), message(text) }

   Cells are edited as Markdown, like the popup's Name. Only a cell you changed is saved, with the change check
   (store.rename's base), so a cell changed in WorkFlowy meanwhile is asked about. One text box moves from cell to cell,
   so a big table stays light.
   Rows and columns: + below and beside the grid add one at the end; ⋮ on a row or on a column's header (or a right-click
   on a cell, or Alt+Shift+T in it) adds one next to it, moves it or deletes it. A row or column with anything in it asks
   before it is deleted. These are saved at once, each as one undo. The header row stays first.
   Keys in a cell: Tab and Enter go to the next cell (Tab in the last one adds a row), Shift+Tab back, ↑/↓ to the cell
   above or below; Ctrl+Shift+← to the note. Shift+Enter and Esc close the popup, as in the note.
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
    let rows = [], cells = [], loadedOnce = false, cur = null, ta = null, whole = true, busy = false;   // cells: every cell, in reading order; cur: the one being typed in
    const say = (t) => { if (opts.message) opts.message(t); };
    const wrap = el("div", "ollines olgedit"), head = el("div", "ollnhead", "Table"), count = el("span", "olgcount");
    const box = el("div", "olgridbox");
    head.append(count);
    wrap.append(head, box);
    host.append(wrap);

    const rawOf = (c) => (c.md === c.md0 ? c.raw : namemd.fromMd(c.md));
    let total = 0;
    const mk = (id, name) => { const md = nameLine(name); return { id, raw: name || "", md, md0: md, locked: edit.locked(name) }; };
    async function load() {
      box.replaceChildren(el("div", "ollnmsg", "Reading the table…"));
      let e;
      try { e = await store.load(tableId); }
      catch (err) { box.replaceChildren(el("div", "ollnmsg", "The table couldn't be shown here: " + err.message + ". Close the popup and try again.")); return; }
      if (!e.table) { box.replaceChildren(el("div", "ollnmsg", "The server's copy of your outline doesn't have this table yet. Press ↻ and open it again.")); return; }
      rows = e.table.rows.map((r) => ({ id: r.id, cells: r.cells.map((c) => mk(c.id, c.name)) }));
      total = Math.max(e.children.length, e.truncated || 0); whole = total <= rows.length;   // a very long table isn't all here: its rows and columns are left alone
      loadedOnce = true;
      draw();
      const row = opts.rowId && rows.find((r) => store.realId(r.id) === store.realId(opts.rowId));
      if (opts.start && cells.length) start(cells[0]);
      else if (row && row.cells.length) { start(row.cells.find((c) => !c.locked) || row.cells[0]); row.cells[0].td.scrollIntoView({ block: "nearest" }); }
    }

    const canCols = () => whole && widthOf(rows) < 40;                 // the server sends 40 cells of a row at most
    const btn = (cls, text, tip, fn) => {
      const b = el("button", cls, text); b.type = "button"; b.title = tip; b.setAttribute("aria-label", tip); b.tabIndex = -1;
      b.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); }); b.onclick = () => fn(b); return b;
    };
    function draw() {
      cells = []; rows.forEach((r, ri) => r.cells.forEach((c, ci) => { c.ri = ri; c.ci = ci; c.rowId = r.id; cells.push(c); }));
      count.textContent = rows.length ? size(rows) + (whole ? "" : " shown of " + (total - 1)) : "";
      if (!cells.length) {
        box.replaceChildren(el("div", "ollnmsg", "The table is empty."));
        if (whole) box.append(btn("olgplus", "+", "Add a row", () => addRow(rows.length)));
        return;
      }
      const width = widthOf(rows), t = el("table", "olgrid");
      rows.forEach((r, k) => {
        const tr = el("tr", opts.rowId && store.realId(r.id) === store.realId(opts.rowId) ? "olgsel" : null);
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
          if (whole) {
            td.addEventListener("mousedown", (e) => { if (e.button === 2 && e.target !== ta) e.preventDefault(); });   // the cursor stays where it was
            td.addEventListener("contextmenu", (e) => { if (e.target === ta) return; e.preventDefault(); menuFor({ x: e.clientX, y: e.clientY }, k, i, true); });
            if (i === 0) td.append(btn("olgh olghr", "", k === 0 ? "Header row: add a row below" : "Row " + k + ": add, move or delete", (b) => menuFor(b, k, null)));
            if (k === 0) td.append(btn("olgh olghc", "", "Column " + (i + 1) + ": add, move or delete", (b) => menuFor(b, null, i)));
          }
          tr.append(td);
        }
        t.append(tr);
      });
      const first = cells.find((c) => !c.locked);                      // Tab from the note comes in here
      if (first) { first.td.tabIndex = 0; first.td.addEventListener("focus", () => start(first)); }
      const edge = el("div", "olgedge"); edge.append(t);
      if (canCols()) edge.append(btn("olgplus", "+", "Add a column", () => addCol(width)));
      box.replaceChildren(edge);
      if (whole) box.append(btn("olgplus", "+", "Add a row", () => addRow(rows.length)));
    }

    /* ---------- rows and columns ----------
       Each is saved at once. New lines have a temporary id until WorkFlowy answers; the store knows both. */
    const has = (c) => !!c.md.trim();
    const undoTip = "Close the popup and press Ctrl+Z to bring it back.";
    function change(what, fn) {                                        // what was typed goes first, so the saves keep their order
      if (!whole || busy) return;
      stop(); save();
      const mark = store.undoMark(), at = fn();
      store.squash(mark, what); after(at);
    }
    function after(at) {
      store.drop(tableId); store.touch(rows.map((r) => r.id)); if (opts.onSave) opts.onSave();
      draw(); if (opts.onChange) opts.onChange();
      const c = at && rows[at[0]] && rows[at[0]].cells[at[1]]; if (c) start(c);
    }
    const blankAt = (r, i) => { const c = mk(store.create(r.id, i, "", "bullets"), ""); r.cells.splice(i, 0, c); };
    const fill = (r, n) => { while (r.cells.length < n) blankAt(r, r.cells.length); };   // a row that is shorter than the others
    function addRow(i, ci = 0) {
      change("adding a row", () => {
        const r = { id: store.create(tableId, i, "", "bullets"), cells: [] }, n = Math.max(1, widthOf(rows)) + (rows.length ? 0 : 1);
        for (let k = 0; k < n; k++) r.cells.push(mk(store.create(r.id, k, "", "bullets", { noUndo: true }), ""));   // undo takes the whole row
        rows.splice(i, 0, r); return [i, ci];
      });
    }
    function addCol(i, ri = 0) {
      if (!canCols()) { say("This table is as wide as it can be here."); return; }
      change("adding a column", () => { for (const r of rows) { fill(r, i); blankAt(r, i); } return [ri, i]; });
    }
    function moveRow(i, d) {
      const j = i + d; if (i < 1 || j < 1 || j >= rows.length) return;
      const ci = cur ? cur.ci : 0;
      change("moving a row", () => { const [r] = rows.splice(i, 1); rows.splice(j, 0, r); store.know(r.id, ""); store.move(r.id, tableId, j, { from: tableId, fromIndex: i }); return [j, ci]; });
    }
    function moveCol(i, d) {
      const j = i + d; if (j < 0 || j >= widthOf(rows)) return;
      const ri = cur ? cur.ri : 0;
      change("moving a column", () => {
        for (const r of rows) {
          if (r.cells.length <= Math.min(i, j)) continue;               // a short row has neither cell
          fill(r, Math.max(i, j) + 1);
          const [c] = r.cells.splice(i, 1); r.cells.splice(j, 0, c); store.know(c.id, c.raw); store.move(c.id, r.id, j, { from: r.id, fromIndex: i });
        }
        return [ri, j];
      });
    }
    // Deleting: everything is read first, so undo has notes and lines inside cells too, and so the question can tell
    async function remove(kind, i) {
      if (!whole || busy) return;
      stop(); save(); busy = true;
      const col = kind === "column", gone = col ? rows.filter((r) => r.cells[i]).map((r) => ({ id: r.cells[i].id, from: r.id, index: i, c: r.cells[i] })) : [{ id: rows[i].id, from: tableId, index: i }];
      try {
        await Promise.all((col ? rows : [rows[i]]).map((r) => store.load(store.realId(r.id))));
        const inner = (col ? gone.map((g) => g.c) : rows[i].cells), rec = (id) => store.node(store.realId(id)) || {};
        const more = inner.filter((c) => { const n = rec(c.id); return n.note || n.childCount || (n.files && n.files.length); });
        if (inner.some(has) || more.length || (!col && rec(rows[i].id).note)) {
          const max = store.REBUILD_MAX || 300, counts = await Promise.all((col ? more.map((c) => c.id) : [rows[i].id]).map((id) => store.countInside(store.realId(id))));
          const fw = (await Promise.all((col ? inner.filter((c) => rec(c.id).childCount || render.isFile(rec(c.id))).map((c) => c.id) : [rows[i].id]).map((id) => store.fileWarning(store.realId(id))))).filter(Boolean).join(" ");
          const h = col ? render.plain(rawOf(rows[0].cells[i] || { md: "", md0: "", raw: "" })).trim() : render.plain(rows[i].cells.map(rawOf).find((x) => render.plain(x).trim()) || "").trim();
          const q = "Delete this " + kind + (h ? " (“" + h.slice(0, 40) + "”)" : "") + (more.some((c) => rec(c.id).childCount) ? " and the lines inside its cells?" : "?");
          const d = counts.some((n) => n > max) ? "It can't be brought back: there are more than " + max + " lines inside, too many to build again."
            : "It can't be restored as it was. Ctrl+Z in Document view builds it again as new lines (links to them and mirrors don't come back).";
          if (!(await (opts.confirm ? opts.confirm(q, d + (fw ? " " + fw : ""), { yes: "Delete", no: "Cancel" }) : Promise.resolve(true)))) { const c = inner[0]; if (c && c.td.isConnected) start(c); return; }
          if (!wrap.isConnected) return;                                // the popup was closed meanwhile
        }
        const mark = store.undoMark(), done = await Promise.all(gone.map((g) => store.remove(g.id, { from: g.from, index: g.index })));
        store.squash(mark, "deleting a " + kind);
        const bad = done.find((x) => x && x.failed);
        if (bad) { say("Couldn't delete all of it: " + bad.failed.message); store.drop(tableId); await store.saved(); await load(); return; }
        if (col) for (const r of rows) r.cells.splice(i, 1); else rows.splice(i, 1);
        busy = false;
        after(col ? [0, Math.min(i, widthOf(rows) - 1)] : [Math.min(i, rows.length - 1), 0]);
        say((col ? "Column" : "Row") + " deleted. " + undoTip);
      } catch (e) { say("Couldn't delete it: " + e.message); }
      finally { busy = false; }
    }
    // the menu for a row (ri), a column (ci), or both (a right-click on a cell)
    function menuFor(at, ri, ci, both) {
      if (!whole || busy) return;
      const items = [], here = cur || (rows[ri || 0] && rows[ri || 0].cells[ci || 0]);   // opening the menu ends the typing: Esc goes back to it
      if (ri != null) {
        const c = both ? ci : 0;
        if (ri > 0) items.push(["", "Add a row above", () => addRow(ri, c)]);
        items.push(["", "Add a row below", () => addRow(ri + 1, c)]);
        if (ri > 1) items.push(["", "Move row up", () => moveRow(ri, -1)]);
        if (ri > 0 && ri < rows.length - 1) items.push(["", "Move row down", () => moveRow(ri, 1)]);
      }
      if (ci != null) {
        const r = both ? ri : 0;
        if (items.length) items.push(null);
        if (canCols()) items.push(["", "Add a column before", () => addCol(ci, r)], ["", "Add a column after", () => addCol(ci + 1, r)]);
        if (ci > 0) items.push(["", "Move column left", () => moveCol(ci, -1)]);
        if (ci < widthOf(rows) - 1) items.push(["", "Move column right", () => moveCol(ci, 1)]);
      }
      const del = [];
      if (ri > 0) del.push(["", "Delete this row", () => remove("row", ri), undefined, "olgdel"]);
      if (ci != null && widthOf(rows) > 1) del.push(["", "Delete this column", () => remove("column", ci), undefined, "olgdel"]);
      if (del.length) items.push(null, ...del);
      ol.types.list(at, "Rows and columns", items, () => { if (here && here.td && here.td.isConnected) start(here); });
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
      if (e.code === "KeyT" && alt && shift && !ctrl) { e.preventDefault(); e.stopPropagation(); menuFor(c.td, c.ri, c.ci, true); return; }
      if (alt && !ctrl && !shift && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); moveRow(c.ri, k === "ArrowUp" ? -1 : 1); return; }
      if (ctrl || alt) return;
      if (k === "Tab" || (k === "Enter" && !shift)) {
        const to = step(c, k === "Tab" && shift ? -1 : 1);
        if (to) { e.preventDefault(); start(to); }
        else if (k === "Enter") { e.preventDefault(); say("That's the last cell." + (whole ? " Tab adds a row." : "")); }
        else if (shift) { e.preventDefault(); if (opts.onBack) opts.onBack(); }
        else if (whole) { e.preventDefault(); addRow(rows.length); }    // Tab in the last cell: a new row (in a very long table, on to the next button)
        return;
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
        const b = el("div", "olgridbox"); b.append(view(rows.map((r) => ({ id: store.realId(r.id), cells: r.cells.map((c) => ({ id: c.id, name: rawOf(c) })) })), { selId: opts.rowId ? store.realId(opts.rowId) : null, max: 50 }));
        to.append(h, b);
      },
      // a cell was changed elsewhere and the question is answered: show what was kept
      answered(id, name) {
        const c = cells.find((x) => store.realId(x.id) === store.realId(id)); if (!c) return;
        c.raw = name || ""; c.md = c.md0 = nameLine(name);
        if (cur === c && ta) { ta.value = c.md; c.view.textContent = c.md + "\u200b"; } else show(c);
      },
      destroy() { cur = ta = null; wrap.remove(); },
    };
  }
  ol.grid = { view, size, create };
})();
