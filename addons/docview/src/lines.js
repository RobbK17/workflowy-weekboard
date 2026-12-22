/* Document view: the Lines tab of the editor popup. The lines inside the line being edited (children, grandchildren
   and further down) as a list you edit in place, or as indented text. Nothing is written until Save; then each change
   goes to WorkFlowy through wbOutline.store, like every other edit (and one Ctrl+Z undoes the whole Save).

     wbOutline.lines.create(host, rootId, opts) -> editor
       opts: { onChange(), onKey(e, input) -> true when handled, confirm(question, detail, labels) -> Promise<bool>,
               message(text), level: "all" | "one", setLevel(v) }
       editor.load()          reads the lines (up to LIMIT of them; bigger branches stay folded and are kept as they are)
       editor.dirty()         -> true when there is something to save
       editor.summary()       -> { added, changed, moved, removed, inside, text }
       editor.save()          -> Promise<bool> (false: nothing saved, e.g. a delete wasn't confirmed)
       editor.discard()       back to what WorkFlowy has
       editor.focus(), editor.input() (the line being typed in), editor.preview(box), editor.count()

   Text mode: one line each, two spaces per level, "- " in front; a line starting with "> " under an item is its note.
   ⟨N lines kept⟩ stands for lines that weren't read (a big branch); they aren't touched. */
(function () {
  "use strict";
  const ol = window.wbOutline; if (!ol) return;
  const { store, render, edit, namemd } = ol;
  const LIMIT = 200;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nameLine = (raw) => namemd.toMd(raw || "").replace(/[ \t]*[\r\n]+[ \t]*/g, " ");
  const noteMd = (raw) => namemd.toMd(raw || "", { note: true });
  const KEPT = /\s*⟨\d+ lines? kept⟩\s*$/;
  let seq = 0;

  function create(host, rootId, opts = {}) {
    let root = null;                         // { kids, more, id }
    let orig = new Map();                    // id -> { parent, md, note, raw, noteRaw, inside }
    let mode = "list", level = opts.level === "one" ? "one" : "all", locked = false, loading = null, loadedOnce = false, busy = false;
    let focusKey = null, ask = null;

    const wrap = el("div", "ollines");
    const top = el("div", "ollntop");
    const lbl = el("span", "ollnlbl");
    const seg = (pairs, cur, on) => {
      const g = el("span", "ollnseg"); g.setAttribute("role", "group");
      for (const [v, label, tip] of pairs) { const b = el("button", null, label); b.type = "button"; b.dataset.v = v; b.title = tip; b.onclick = () => on(v); g.append(b); }
      const mark = (v) => { for (const b of g.children) b.setAttribute("aria-pressed", String(b.dataset.v === v)); };
      mark(cur); g.mark = mark; return g;
    };
    const showLbl = el("span", "ollnshow", "Show");
    const lvSeg = seg([["one", "1 level", "Only the lines right inside; open a branch with ▸"], ["all", "All levels", "Every line inside, nested"]], level, (v) => setLevel(v));
    const mdSeg = seg([["list", "☰ List", "Edit each line in place"], ["text", "✎ Text", "Edit everything as an indented list"]], mode, (v) => setMode(v));
    top.append(lbl, showLbl, lvSeg, mdSeg);
    const list = el("div", "ollnlist"); list.setAttribute("role", "tree");
    const addBtn = el("button", "ollnadd", "+ Add a line"); addBtn.type = "button";
    const ta = el("textarea", "ollntext"); ta.spellcheck = false; ta.hidden = true; ta.setAttribute("aria-label", "The lines as text");
    const hint = el("div", "ollnhint");
    const bar = el("div", "ollnbar"), sumEl = el("span", "ollnsum"), discardBtn = el("button", "ollnbtn", "Undo all"), saveBtn = el("button", "ollnbtn ollnsave", "Save");
    discardBtn.type = saveBtn.type = "button";
    bar.append(sumEl, discardBtn, saveBtn);
    const askEl = el("div", "ollnask"); askEl.hidden = true;
    wrap.append(top, list, addBtn, ta, hint, askEl, bar);
    host.append(wrap);

    const HINT_LIST = "Enter new line · Tab / Shift+Tab in or out a level · Alt+↑/↓ move (its lines go with it) · Shift+Enter or + Note adds a note (Shift+Enter again goes back) · Ctrl+. fold · Backspace on an empty line removes it";
    const HINT_TEXT = "Two spaces per level · a line starting with > under an item is its note · ⟨N lines kept⟩ stands for lines not shown; they aren't touched";

    const mk = (c) => ({ key: "k" + (++seq), id: c ? c.id : null, md: c ? nameLine(c.name) : "", note: c ? noteMd(c.note) : "", kids: [], more: 0, open: true,
      done: !!(c && c.completedAt), locked: !!(c && (edit.locked(c.name) || edit.locked(c.note))), noteOpen: false, todo: !!(c && c.layoutMode === "todo") });

    /* ---------- reading ---------- */
    async function load() {
      if (loading) return loading;
      loading = (async () => {
        const e = await store.load(rootId);
        const r = { key: "root", id: rootId, kids: [], more: 0, open: true };
        let count = 0; const queue = [], seen = new Set([rootId]), t0 = Date.now();
        /* A mirror isn't opened here (its lines belong to its original, which may be in this list too), and a line
           already in the list isn't listed twice: both show as folded, with their count, and are kept as they are. */
        const add = (list, c) => {
          const it = mk(c); list.push(it); count++;
          if (seen.has(c.id) || c.mirrorOf) { it.more = c.childCount || 0; it.mirror = true; it.dupe = seen.has(c.id); }
          else if (c.childCount !== 0) queue.push([it, c]);
          seen.add(c.id);
        };
        for (const c of e.children) add(r.kids, c);
        let n = 0;
        while (queue.length) {
          const [it, c] = queue.shift();
          let ce = null;
          if (count < LIMIT && Date.now() - t0 < 8000) {
            if (++n % 10 === 0) { progress(count); await new Promise((ok) => setTimeout(ok, 0)); }   // let the page breathe
            try { ce = await store.load(c.id); } catch (err) { ce = null; }
          }
          if (!ce) { it.more = c.childCount || 0; continue; }
          if (count + ce.children.length > LIMIT || (ce.truncated && ce.truncated > ce.children.length)) { it.more = ce.truncated || ce.children.length; continue; }
          for (const k of ce.children) add(it.kids, k);
        }
        root = r; walk().forEach(({ it }) => { if (it.dupe) it.locked = true; }); baseline(); applyLevel(); loadedOnce = true;
        locked = walk().some((x) => x.it.locked);
        draw(); repaint();
      })();
      try { await loading; }
      catch (err) { console.error("Lines tab:", err); fail(err); }
      finally { loading = null; }
    }
    let origKids = new Map();                 // parent id -> its lines' ids in their first order
    function baseline() {
      orig = new Map(); origKids = new Map();
      const rec = (p) => p.kids.forEach((it) => {
        if (it.dupe) return;                                          // listed twice: only the first one counts
        const n = store.node(it.id);
        if (!origKids.has(p.id)) origKids.set(p.id, []);
        origKids.get(p.id).push(it.id);
        orig.set(it.id, { parent: p.id, md: it.md, note: it.note, raw: n ? n.name || "" : "", noteRaw: n ? n.note || "" : "", inside: sizeOf(it) });
        rec(it);
      });
      rec(root);
    }
    const sizeOf = (it) => it.kids.reduce((s, k) => s + 1 + sizeOf(k), it.more || 0);
    // every item in order, with its parent and depth
    function walk(p = root, d = 0, out = []) { if (!p) return out; p.kids.forEach((it) => { out.push({ it, parent: p, depth: d }); walk(it, d + 1, out); }); return out; }
    function visible() { const out = []; const rec = (p, d) => p.kids.forEach((it) => { out.push({ it, parent: p, depth: d }); if (it.open) rec(it, d + 1); }); if (root) rec(root, 0); return out; }
    const find = (key) => walk().find((x) => x.it.key === key);
    function applyLevel() { for (const { it } of walk()) it.open = level === "all"; }

    /* ---------- what changed ---------- */
    function summary(r) {
      r = r || current();
      const s = { added: 0, changed: 0, moved: 0, removed: 0, inside: 0 };
      if (!r) return { ...s, text: "" };
      const seen = new Set();
      const rec = (p) => {
        const origOrder = origKids.get(p.id) || [], at = new Map(origOrder.map((id, k) => [id, k]));
        const kept = p.kids.filter((it) => it.id && orig.get(it.id) && orig.get(it.id).parent === p.id).map((it) => it.id);
        // lines that stayed under this parent but changed places: all but the longest run still in the old order
        const pos = kept.map((id) => at.get(id)), tails = [];
        for (const v of pos) { let lo = 0, hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < v) lo = m + 1; else hi = m; } tails[lo] = v; }
        s.moved += kept.length - tails.length;
        p.kids.forEach((it) => {
          if (!it.id) { if (it.md.trim() || hasText(it)) s.added++; }
          else {
            seen.add(it.id);
            const o = orig.get(it.id);
            if (o) {
              if (it.md !== o.md || it.note !== o.note) s.changed++;
              if (o.parent !== p.id) s.moved++;
            }
          }
          rec(it);
        });
      };
      rec(r);
      for (const g of removedTop(r)) { s.removed++; s.inside += g.inside; }
      const bits = [];
      if (s.added) bits.push(s.added + " new");
      if (s.changed) bits.push(s.changed + " changed");
      if (s.moved) bits.push(s.moved + " moved");
      if (s.removed) bits.push(s.removed + " removed" + (s.inside ? " (" + s.inside + " inside)" : ""));
      s.text = bits.join(", ");
      return s;
    }
    const hasText = (it) => it.kids.some((k) => k.md.trim() || hasText(k));
    function removedTop(r) {
      r = r || root;
      const seen = new Set(walk(r).map((x) => x.it.id).filter(Boolean));
      return [...orig].filter(([id, o]) => !seen.has(id) && (o.parent === r.id || seen.has(o.parent))).map(([id, o]) => ({ id, ...o }));
    }
    // the tree as it stands: in Text mode, the text read into a tree (without touching the list)
    function current() { return root && mode === "text" ? fromText() : root; }
    const dirty = () => !!(root && summary().text);

    /* ---------- drawing ---------- */
    function rowEl(x) {
      const { it, depth } = x;
      const o = it.id ? orig.get(it.id) : null;
      const row = el("div", "ollnrow" + (it.done ? " done" : "")); row.dataset.key = it.key; row.style.paddingLeft = (depth * 22) + "px"; row.setAttribute("role", "treeitem");
      const n = it.kids.length + (it.more || 0);
      const tw = el("button", "ollntw", n ? (it.open && it.kids.length ? "▾" : "▸") : ""); tw.type = "button"; tw.tabIndex = -1;
      if (n) { tw.title = it.open ? "Fold (Ctrl+.)" : "Open (Ctrl+.)"; tw.onclick = () => toggle(it); } else tw.disabled = true;
      const bu = el("span", "ollnbu", it.todo ? (it.done ? "☑" : "☐") : "•");
      const inp = el("input", "ollnin"); inp.type = "text"; inp.value = it.md; inp.placeholder = root.kids.length === 1 && !it.id && !it.md ? "Type the first line…" : "";
      inp.setAttribute("aria-label", "Line"); if (it.locked) { inp.readOnly = true; inp.title = "Encrypted text: edit it in the board's item editor"; }
      inp.addEventListener("input", () => { it.md = inp.value; setTag(tag, it); changed(); });
      inp.addEventListener("focus", () => { focusKey = it.key; });
      inp.addEventListener("keydown", (e) => keys(e, it, inp));
      const tag = el("span", "ollntag"); setTag(tag, it);
      const cnt = el("span", "ollncnt", it.dupe ? "shown above" : it.mirror ? "◇ mirror" + (n ? " · " + n + " inside" : "") : n ? (it.open && it.kids.length ? String(n) : n + " inside") : ""); if (!n && !it.mirror) cnt.hidden = true;
      if (it.mirror) cnt.title = it.dupe ? "This line is already in the list (through a mirror); edit it there" : "A mirror: its lines are edited at its original, so they aren't opened here";
      const x2 = el("button", "ollnx", "✕"); x2.type = "button"; x2.tabIndex = -1; x2.title = it.locked ? "" : (n ? "Remove this line and the " + n + " inside it (on Save)" : "Remove this line (on Save)");
      if (it.locked) x2.disabled = true; else x2.onclick = () => removeItem(it, true);
      if (!it.id && !it.md && root.kids.length === 1 && !depth) x2.hidden = true;
      const nb = el("button", "ollnnb", it.note || it.noteOpen ? "" : "+ Note"); nb.type = "button"; nb.tabIndex = -1; nb.title = "Add a note to this line (Shift+Enter)";
      if (it.note || it.noteOpen || it.locked) nb.hidden = true; else nb.onclick = () => openNote(it);
      const line = el("div", "ollnline"); line.append(tw, bu, inp, tag, cnt, nb, x2);
      row.append(line);
      if (it.note || it.noteOpen) {
        const nt = el("textarea", "ollnnote"); nt.rows = 1; nt.value = it.note; nt.placeholder = "Note… (Shift+Enter goes back to the line)"; nt.setAttribute("aria-label", "Note");
        if (it.locked) nt.readOnly = true;
        const fit = () => { nt.style.height = "auto"; nt.style.height = Math.min(nt.scrollHeight + 2, 220) + "px"; };
        nt.addEventListener("input", () => { it.note = nt.value; setTag(tag, it); fit(); changed(); });
        nt.addEventListener("keydown", (e) => {
          if ((e.key === "Enter" && e.shiftKey) || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!it.note.trim()) { it.noteOpen = false; it.note = ""; } focusKey = it.key; draw(); return; }
          e.stopPropagation();
        });
        row.append(nt); requestAnimationFrame(fit);
      }
      void o;
      return row;
    }
    const setTag = (t, it) => { t.textContent = t.dataset.t = tagOf(it); };
    function tagOf(it) {
      if (!it.id) return it.md.trim() ? "new" : "";
      const o = orig.get(it.id); if (!o) return "";
      return it.md !== o.md || it.note !== o.note ? "changed" : "";
    }
    function fail(err) {
      list.hidden = false; ta.hidden = true;
      list.replaceChildren(el("div", "ollnmsg", "The lines couldn't be shown here: " + (err && err.message || err) + ". Nothing was changed. Close the popup and try again, or edit the lines in the document."));
    }
    function progress(n) { if (!root && mode === "list") list.replaceChildren(el("div", "ollnmsg", "Reading the lines… " + n)); }
    function draw() { try { drawNow(); } catch (err) { console.error("Lines tab:", err); fail(err); } }
    /* Some Windows graphics drivers didn't paint the popup after the tab's contents changed (it showed only once
       another window was clicked). Ask for a fresh paint: the desktop app repaints the window, and the box is nudged
       onto its own layer for two frames in any browser. */
    function repaint() {
      try { if (window.wbDesktop && window.wbDesktop.repaint) window.wbDesktop.repaint(); } catch (e) { /* not the desktop app */ }
      const b = wrap.closest(".olpopbox") || wrap;
      b.style.willChange = "transform";
      requestAnimationFrame(() => requestAnimationFrame(() => { b.style.willChange = ""; try { if (window.wbDesktop && window.wbDesktop.repaint) window.wbDesktop.repaint(); } catch (e) { /* */ } }));
    }
    function drawNow() {
      lbl.textContent = rootName();
      lvSeg.mark(level); mdSeg.mark(mode);
      const tbtn = mdSeg.querySelector('[data-v="text"]'); tbtn.disabled = locked; if (locked) tbtn.title = "A line inside has encrypted text, so Text isn't available; edit in List";
      list.hidden = addBtn.hidden = mode !== "list"; ta.hidden = mode !== "text"; showLbl.hidden = lvSeg.hidden = mode !== "list";
      if (mode === "list") {
        list.replaceChildren();
        if (!root) { list.append(el("div", "ollnmsg", "Reading the lines…")); }
        else {
          if (!root.kids.length) root.kids.push(mk(null));
          for (const x of visible()) list.append(rowEl(x));
          if (root.kids.length === 1 && !root.kids[0].id && !root.kids[0].md && !orig.size) {
            const help = el("div", "ollnempty");
            help.append(el("b", null, "No lines inside " + rootName() + " yet."), el("br"),
              document.createTextNode("Type a line and press Enter for the next one. Tab puts a line inside the one above. Or paste a list: each line becomes its own line, indents kept."));
            list.append(help);
          }
        }
        hint.textContent = HINT_LIST;
        if (focusKey) { const r = list.querySelector(`.ollnrow[data-key="${focusKey}"] .ollnin`); if (r && document.activeElement !== r && wrap.isConnected && !host.hidden) { r.focus(); } }
      } else hint.textContent = HINT_TEXT;
      status();
    }
    function status() {
      const s = root ? summary() : { text: "" };
      sumEl.textContent = s.text ? "Not saved yet" : (root ? "No changes" : "");
      saveBtn.textContent = s.text ? "Save · " + s.text : "Save";
      saveBtn.disabled = !s.text || busy; discardBtn.disabled = !s.text || busy;
      bar.classList.toggle("on", !!s.text);
    }
    const rootName = () => { const n = store.node(rootId) || store.peek(rootId); return (n && render.plain(n.name || "").trim()) || "this line"; };
    let chT = null;
    function changed() { clearTimeout(chT); chT = setTimeout(status, 120); if (opts.onChange) opts.onChange(); }

    /* ---------- list editing ---------- */
    function focusItem(it, at) {
      focusKey = it.key; draw();
      const r = list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnin`);
      if (r) { r.focus(); const p = at == null ? r.value.length : Math.min(at, r.value.length); r.setSelectionRange(p, p); }
    }
    function toggle(it, open) {
      if (!it.kids.length && it.more) { opts.message && opts.message(it.mirror ? "That's a mirror: its lines are edited at its original, so they aren't opened here." : "Those " + it.more + " lines aren't shown here (a big branch); they're kept as they are."); return; }
      it.open = open == null ? !it.open : open; draw();
    }
    function siblings(it) { const x = find(it.key); return x ? x.parent.kids : []; }
    function keys(e, it, inp) {
      if (opts.onKey && opts.onKey(e, inp)) return;
      const k = e.key, ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.shiftKey && (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowRight")) return;   // the popup's tab keys
      if (k === "Escape") return;                                                                       // the popup asks
      e.stopPropagation();
      if (k === "Enter" && e.shiftKey && !ctrl) { e.preventDefault(); openNote(it); return; }
      if (k === "Enter" && !ctrl && !e.altKey) {
        e.preventDefault();
        const a = inp.selectionStart, rest = it.locked ? "" : inp.value.slice(inp.selectionEnd);
        if (!it.locked) { it.md = inp.value.slice(0, a); }
        const nu = mk(null); nu.md = rest;
        if (it.open && it.kids.length) it.kids.unshift(nu); else { const sib = siblings(it); sib.splice(sib.indexOf(it) + 1, 0, nu); }
        focusItem(nu, 0); changed(); return;
      }
      if (k === "Tab") { e.preventDefault(); if (e.shiftKey) outdent(it); else indent(it); return; }
      if (e.altKey && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); moveBy(it, k === "ArrowUp" ? -1 : 1); return; }
      if (!e.altKey && !ctrl && (k === "ArrowUp" || k === "ArrowDown")) {
        e.preventDefault();
        const v = visible(), i = v.findIndex((x) => x.it === it), to = v[i + (k === "ArrowUp" ? -1 : 1)];
        if (to) focusItem(to.it, inp.selectionStart); return;
      }
      if (ctrl && k === ".") { e.preventDefault(); toggle(it); return; }
      if (k === "Backspace" && !inp.value && inp.selectionStart === 0 && !it.locked) {
        if (it.kids.length || it.more) { opts.message && opts.message("This line has lines inside. Use ✕ to remove it with them."); return; }
        e.preventDefault();
        const v = visible(), i = v.findIndex((x) => x.it === it), prev = v[i - 1];
        if (!prev && visible().length === 1) return;
        removeItem(it, false); if (prev) focusItem(prev.it); else draw();
      }
    }
    function openNote(it) {
      if (it.locked) return;
      it.noteOpen = true; focusKey = it.key; draw();
      const nt = list.querySelector(`.ollnrow[data-key="${it.key}"] .ollnnote`);
      if (nt) { nt.focus(); nt.setSelectionRange(nt.value.length, nt.value.length); }
      repaint();
    }
    function removeItem(it, viaButton) {
      const sib = siblings(it), i = sib.indexOf(it); if (i < 0) return;
      sib.splice(i, 1);
      if (viaButton) { const v = sib[i] || sib[i - 1]; focusKey = v ? v.key : null; }
      draw(); changed();
    }
    function indent(it) {
      const sib = siblings(it), i = sib.indexOf(it); if (i <= 0) return;
      const prev = sib[i - 1]; sib.splice(i, 1); prev.kids.push(it); prev.open = true;
      focusItem(it, curAt()); changed();
    }
    function outdent(it) {
      const x = find(it.key); if (!x || x.parent === root) return;
      const up = find(x.parent.key), sib = up.parent.kids;
      x.parent.kids.splice(x.parent.kids.indexOf(it), 1);
      sib.splice(sib.indexOf(x.parent) + 1, 0, it);
      focusItem(it, curAt()); changed();
    }
    function moveBy(it, d) {
      const sib = siblings(it), i = sib.indexOf(it), j = i + d; if (j < 0 || j >= sib.length) return;
      sib.splice(i, 1); sib.splice(j, 0, it); focusItem(it, curAt()); changed();
    }
    const curAt = () => { const a = document.activeElement; return a && a.classList && a.classList.contains("ollnin") ? a.selectionStart : null; };

    addBtn.onclick = () => { const nu = mk(null); root.kids.push(nu); focusItem(nu, 0); };
    // Pasting several lines into a line: each becomes its own line, indents kept (relative to the first).
    list.addEventListener("paste", (e) => {
      const inp = e.target.closest && e.target.closest(".ollnin"); if (!inp) return;
      const t = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
      if (!/\n/.test(t.trim())) return;
      e.preventDefault();
      const x = find(inp.closest(".ollnrow").dataset.key); if (!x || x.it.locked) return;
      const parsed = parse(t); if (!parsed.length) return;
      const base = parsed[0].depth, it = x.it;
      const before = inp.value.slice(0, inp.selectionStart), after = inp.value.slice(inp.selectionEnd);
      it.md = before + parsed[0].md; if (parsed[0].note) it.note = (it.note ? it.note + "\n" : "") + parsed[0].note;
      const stack = [{ depth: base, item: it, parent: x.parent }];
      let last = it;
      for (const p of parsed.slice(1)) {
        const nu = mk(null); nu.md = p.md; nu.note = p.note || "";
        const d = Math.max(base, p.depth);
        while (stack.length > 1 && stack[stack.length - 1].depth >= d) stack.pop();
        const top = stack[stack.length - 1];
        if (d > top.depth) { top.item.kids.push(nu); top.item.open = true; stack.push({ depth: d, item: nu, parent: top.item }); }
        else { const sib = top.parent.kids; sib.splice(sib.indexOf(top.item) + 1, 0, nu); stack[stack.length - 1] = { depth: d, item: nu, parent: top.parent }; }
        last = nu;
      }
      last.md += after;
      focusItem(last, last.md.length - after.length); changed();
    });

    /* ---------- text mode ---------- */
    function toText() {
      const out = [];
      for (const { it, depth } of walk()) {
        const pad = "  ".repeat(depth);
        out.push(pad + "- " + (it.done ? "✓ " : "") + it.md + (it.more ? " ⟨" + it.more + " line" + (it.more === 1 ? "" : "s") + " kept⟩" : ""));
        if (it.note) for (const l of it.note.split("\n")) out.push(pad + "  > " + l);
      }
      return out.join("\n");
    }
    // text -> [{ depth, md, note, done }]
    function parse(t) {
      const out = [];
      let lastDepth = -1;
      for (const rawLine of t.replace(/\t/g, "  ").split(/\r?\n/)) {
        if (!rawLine.trim()) continue;
        const sp = /^ */.exec(rawLine)[0].length, body = rawLine.slice(sp);
        const nm = /^>\s?(.*)$/.exec(body);
        if (nm && out.length) { const prev = out[out.length - 1]; prev.note = prev.note == null ? nm[1] : prev.note + "\n" + nm[1]; continue; }
        let md = body.replace(/^(?:[-*•+]|\d+[.)])\s+/, "");
        let done = false;
        if (/^✓\s/.test(md)) { done = true; md = md.replace(/^✓\s+/, ""); }
        md = md.replace(KEPT, "");
        let depth = Math.floor(sp / 2);
        if (depth > lastDepth + 1) depth = lastDepth + 1;
        lastDepth = depth;
        out.push({ depth, md, note: null, done });
      }
      for (const p of out) p.note = p.note || "";
      return out;
    }
    // Text back into a tree: lines matched to the lines they were (same text first, then by place), so ids stay.
    function fromText() {
      const parsed = parse(ta.value), old = walk().map((x) => x.it);
      const a = old.map((it) => it.md.trim()), b = parsed.map((p) => p.md.trim());
      const n = a.length, m = b.length;
      const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      const match = new Array(m).fill(null);
      let i = 0, j = 0, gi = [], gj = [];
      const flushGap = () => { for (let k = 0; k < Math.min(gi.length, gj.length); k++) match[gj[k]] = old[gi[k]]; gi = []; gj = []; };
      while (i < n && j < m) {
        if (a[i] === b[j]) { flushGap(); match[j] = old[i]; i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) { gi.push(i); i++; }
        else { gj.push(j); j++; }
      }
      while (i < n) gi.push(i++);
      while (j < m) gj.push(j++);
      flushGap();
      const nr = { key: "root", id: root.id, kids: [], more: root.more, open: true }, stack = [{ depth: -1, item: nr }];
      parsed.forEach((p, k) => {
        const was = match[k];
        const it = was ? { ...was, kids: [], md: p.md, note: p.note } : Object.assign(mk(null), { md: p.md, note: p.note });
        while (stack[stack.length - 1].depth >= p.depth) stack.pop();
        stack[stack.length - 1].item.kids.push(it);
        stack.push({ depth: p.depth, item: it });
      });
      return nr;
    }
    function setMode(v) {
      if (v === mode || !root) return;
      if (v === "text" && locked) return;
      if (v === "text") { ta.value = toText(); mode = "text"; draw(); ta.focus(); }
      else { root = fromText(); mode = "list"; draw(); }
      repaint();
    }
    ta.addEventListener("input", () => changed());
    ta.addEventListener("keydown", (e) => {
      if (opts.onKey && opts.onKey(e, null)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowRight")) return;
      if (e.key === "Escape" || (e.key === "Enter" && e.shiftKey)) return;
      e.stopPropagation();
      if (e.key === "Tab") {                       // indent / outdent the lines the selection touches
        e.preventDefault();
        const v = ta.value, s = v.lastIndexOf("\n", ta.selectionStart - 1) + 1, en = ta.selectionEnd, block = v.slice(s, en);
        const nb = e.shiftKey ? block.replace(/^ {1,2}/gm, "") : block.replace(/^/gm, "  ");
        ta.setRangeText(nb, s, en, "select"); if (ta.selectionStart === ta.selectionEnd) ta.setSelectionRange(s, s + nb.length); changed();
      }
    });
    function setLevel(v) { level = v; if (opts.setLevel) opts.setLevel(v); if (root) { applyLevel(); draw(); } }

    /* ---------- saving ---------- */
    async function save() {
      if (!root || busy) return false;
      if (mode === "text") root = fromText();
      const s = summary(root); if (!s.text) return true;
      const gone = removedTop();
      if (gone.length) {
        const names = gone.slice(0, 3).map((g) => "“" + (render.plain(g.raw).trim() || "untitled").slice(0, 40) + "”").join(", ") + (gone.length > 3 ? " and " + (gone.length - 3) + " more" : "");
        const ok = await (opts.confirm ? opts.confirm("Delete " + gone.length + " line" + (gone.length === 1 ? "" : "s") + (s.inside ? " and the " + s.inside + " inside " + (gone.length === 1 ? "it" : "them") : "") + "?",
          names + ". The rest of the Save goes ahead too. Ctrl+Z undoes it (WorkFlowy's API has no trash).", { yes: "Delete and save", no: "Back to editing" }) : Promise.resolve(true));
        if (!ok) { draw(); return false; }
      }
      busy = true; status();
      const mark = store.undoMark();
      try {
        const place = (p, k, it) => {
          const pid = store.realId(p.id);
          const entry = store.peek(pid);
          let prev = null; for (let q = k - 1; q >= 0; q--) if (p.kids[q].id && !p.kids[q].dupe) { prev = p.kids[q]; break; }
          if (!entry) return (p.more || 0) + (prev ? p.kids.indexOf(prev) + 1 : 0);
          const ids = entry.children.map((c) => c.id).filter((id) => !it || id !== store.realId(it.id));
          if (!prev) return 0;
          const at = ids.indexOf(store.realId(prev.id));
          return at < 0 ? ids.length : at + 1;
        };
        const rec = (p) => {
          p.kids.forEach((it, k) => {
            if (!it.id) {
              if (!it.md.trim() && !hasText(it)) return;
              const idx = place(p, k, null);
              it.id = store.create(p.id, idx, namemd.fromMd(it.md), undefined);
              if (it.note.trim()) store.setNote(it.id, namemd.fromMd(it.note, { note: true }), { quiet: true });
            } else if (it.dupe) {
              return;                                                  // the line listed twice is saved where it's listed first
            } else {
              const o = orig.get(it.id);
              if (o && it.md !== o.md) store.rename(it.id, namemd.fromMd(it.md), { quiet: true, base: o.raw });
              if (o && it.note !== o.note) store.setNote(it.id, it.note.trim() ? namemd.fromMd(it.note, { note: true }) : "", { quiet: true, base: o.noteRaw });
              const pid = store.realId(p.id), cur = store.parentOf(store.realId(it.id)), entry = store.peek(pid);
              const idx = place(p, k, it);
              const at = entry ? entry.children.findIndex((c) => c.id === store.realId(it.id)) : -1;
              if (cur !== pid || at !== idx) store.move(it.id, p.id, idx, { from: o ? o.parent : undefined });
            }
            rec(it);
          });
        };
        rec(root);
        for (const g of gone) { const r = await store.remove(g.id); if (r && r.failed) opts.message && opts.message("Couldn't delete one line: " + r.failed.message); }
        if (store.squash) store.squash(mark, "saving the lines");
        store.touch([rootId]);
      } finally { busy = false; }
      // what is saved now is the new starting point
      const keepOpen = new Map(walk().map((x) => [x.it.id, x.it.open]));
      root.kids = root.kids.filter((it) => it.id || it.md.trim() || hasText(it));
      const clean = (p) => { p.kids = p.kids.filter((it) => it.id); p.kids.forEach(clean); }; clean(root);
      for (const { it } of walk()) { if (keepOpen.has(it.id)) it.open = keepOpen.get(it.id); }
      baseline();
      if (mode === "text") ta.value = toText();
      draw();
      return true;
    }
    function discard() { root = null; mode = "list"; loadedOnce = false; draw(); return load(); }
    discardBtn.onclick = () => discard();
    saveBtn.onclick = () => save();

    /* ---------- the question when closing with changes ---------- */
    function askClose() {
      return new Promise((done) => {
        if (ask) ask(null);
        const s = summary();
        askEl.replaceChildren(el("span", null, "Save the changes to the lines (" + s.text + ")?"));
        const b = (label, v, cls) => { const x = el("button", "ollnbtn" + (cls ? " " + cls : ""), label); x.type = "button"; x.onclick = () => finish(v); askEl.append(x); return x; };
        const sv = b("Save", "save", "ollnsave"); b("Don't save", "drop"); b("Keep editing", null);
        const finish = (v) => { askEl.hidden = true; ask = null; done(v); };
        ask = finish;
        askEl.hidden = false; sv.focus();
      });
    }

    return {
      load, dirty, save, discard, askClose,
      summary: () => summary(),
      count: () => { const n = store.node(rootId); return n && typeof n.childCount === "number" ? n.childCount : (store.peek(rootId) ? store.peek(rootId).children.length : null); },
      loaded: () => loadedOnce,
      repaint,
      focus() {
        repaint();
        if (mode === "text") { ta.focus(); return; }
        const r = (focusKey && list.querySelector(`.ollnrow[data-key="${focusKey}"] .ollnin`)) || list.querySelector(".ollnin");
        if (r) { r.focus(); r.setSelectionRange(r.value.length, r.value.length); }
      },
      input: () => { const a = document.activeElement; return a && wrap.contains(a) && (a.tagName === "INPUT" || a.tagName === "TEXTAREA") ? a : null; },
      preview(box) {
        box.replaceChildren();
        if (!root) { box.append(el("p", "olmsg", "Reading the lines…")); return; }
        const tree = current();
        const ul = (p) => {
          const u = el("ul", "ollnprev");
          for (const it of p.kids) {
            if (!it.md.trim() && !it.kids.length) continue;
            const li = el("li", it.done ? "done" : "");
            li.append(render.name(namemd.fromMd(it.md)));
            if (it.more) li.append(el("span", "olmsg", " (" + it.more + " lines inside)"));
            if (it.note.trim()) li.append(el("div", "ollnprevnote", it.note));
            if (it.kids.length) li.append(ul(it));
            u.append(li);
          }
          return u;
        };
        const u = ul(tree);
        box.append(u.children.length ? u : el("p", "olmsg", "Lines you add show here."));
      },
      destroy() { clearTimeout(chT); if (ask) ask(null); wrap.remove(); },
    };
  }
  ol.lines = { create, LIMIT };
})();
