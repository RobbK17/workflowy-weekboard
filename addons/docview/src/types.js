/* Outliner add-on: a line's type (Bullet, Task, Numbered, headings, Checklist).
     wbOutline.types.menu(at, node, opts)   -> the menu of types. at: an element or { x, y }; node: { id, name, layoutMode };
                                               opts.pick(type) is called with the choice; opts.extra: [[label, fn], …] below the types;
                                               opts.del: [label, fn, shortcut], in red at the bottom;
                                               opts.table(): the menu has Table, which calls this (making it is the view's job)
     wbOutline.types.list(at, label, items, esc) -> any small menu that looks and works the same; items: [glyph, label, fn, on, class, shortcut] or null for a line;
                                               esc(): called when the menu is closed without a choice (where the cursor goes back to)
     wbOutline.types.set(id, type)          -> changes a line (a promise); one Ctrl+Z puts everything back
     wbOutline.types.isList(name)           -> true for a checklist (a bullet with !list in its name, as in the Daily notes)
   Making a line a checklist adds !list to its name and makes the lines right under it tasks. */
(function () {
  "use strict";
  const ol = window.wbOutline;
  if (!ol || !ol.store || !ol.render || !ol.edit) return;
  const { store, render, edit } = ol;
  const LIST = /(^|\s)!list(?=$|[\s.,;!?)<])/i;
  const TYPES = [["bullets", "•", "Bullet"], ["todo", "☐", "Task"], ["numbered", "1.", "Numbered"], ["list", "☑", "Checklist"], ["h1", "H1", "Heading 1"], ["h2", "H2", "Heading 2"], ["h3", "H3", "Heading 3"]];
  const isList = (name) => LIST.test(render.plain(name || ""));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  async function set(id, type) {
    let n = store.node(id); if (!n || n.layoutMode === "table") return false;
    const was = isList(n.name);
    if ((type === "list" || was) && type !== (was ? "list" : "") && edit.locked(n.name)) throw new Error("This line has encrypted text; edit it in the board's item editor.");
    if (type === "list") await store.load(id);                        // its lines, before anything changes
    n = store.node(id); if (!n) return false;
    const mark = store.undoMark(), name = n.name || "";
    if (type === "list") {
      if (!was) store.rename(id, name + " !list", { base: name });
      store.setLayout(id, "bullets");
      const e = store.peek(id);
      for (const c of (e ? e.children.slice() : [])) if (["bullets", "numbered"].includes(c.layoutMode || "bullets") && !isList(c.name)) store.setLayout(c.id, "todo", { quiet: true });
      store.touch([id]);
    } else {
      if (was) store.rename(id, name.replace(LIST, "").trim(), { base: name });
      store.setLayout(id, type);
    }
    store.squash(mark, "the change of type");
    return true;
  }

  let box = null, back = null, onEsc = null;
  function close(refocus) {
    if (!box) return; onEsc = null;
    const had = box.contains(document.activeElement); box.remove(); box = null;
    if (refocus && had && back && back.isConnected) back.focus({ preventScroll: true });
    back = null;
  }
  function menu(at, node, opts) {
    const cur = isList(node.name) ? "list" : node.layoutMode || "bullets";
    const items = TYPES.map(([t, g, label]) => [g, label, () => { if (t !== cur) opts.pick(t); }, t === cur]);
    if (opts.table) items.push(["▦", "Table", opts.table]);
    if (opts.extra && opts.extra.length) items.push(null, ...opts.extra.map(([label, fn]) => ["", label, fn]));
    if (opts.del) items.push(null, ["", opts.del[0], opts.del[1], undefined, "olgdel", opts.del[2]]);
    list(at, "Line type", items);
  }
  function list(at, title, items, esc) {
    close(); back = document.activeElement; onEsc = esc;
    box = el("div", "oltypes"); box.setAttribute("role", "menu"); box.setAttribute("aria-label", title);
    const item = ([glyph, label, fn, on, cls, hint]) => {
      const b = el("button", [on ? "on" : "", cls || ""].join(" ").trim()); b.type = "button"; b.setAttribute("role", on == null ? "menuitem" : "menuitemradio"); if (on != null) b.setAttribute("aria-checked", String(!!on));
      b.append(el("b", null, glyph), el("span", null, label)); if (hint) b.append(el("small", null, hint)); b.onclick = () => { close(true); fn(); }; box.append(b); return b;
    };
    let first = null;
    for (const it of items) { if (!it) { box.append(el("hr")); continue; } const b = item(it); if (it[3]) first = b; }
    document.body.append(box);
    const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y }, w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
    box.style.top = (r.bottom + 4 + h > innerHeight - 8 ? Math.max(8, r.top - h - 4) : r.bottom + 4) + "px";
    (first || box.querySelector("button")).focus({ preventScroll: true });
  }
  document.addEventListener("mousedown", (e) => { if (box && !box.contains(e.target)) close(); }, true);
  window.addEventListener("resize", () => close());
  // on the window, before the views' own keys (this file loads before them)
  window.addEventListener("keydown", (e) => {
    if (!box) return;
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); const f = onEsc; close(true); if (f) f(); return; }
    if (e.key === "Shift" || e.key === "Alt" || e.key === "Control" || e.key === "Meta") return;
    e.stopImmediatePropagation();
    const l = [...box.querySelectorAll("button")], i = l.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); l[(i + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length].focus(); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); l[e.key === "Home" ? 0 : l.length - 1].focus(); }
    else if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey) {   // a letter jumps to a type (1, 2, 3: the headings)
      e.preventDefault(); const k = e.key.toLowerCase(), hit = l.slice(i + 1).concat(l).find((b) => { const t = b.children[1].textContent.toLowerCase(); return /\d/.test(k) ? t === "heading " + k : t.startsWith(k); }); if (hit) hit.focus();
    }
  }, true);
  ol.types = { TYPES, menu, list, set, isList, close, get open() { return !!box; } };
})();
