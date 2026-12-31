/* Outliner add-on: the shared store. Every view (Auto Columns now; Outline, Manual Columns and Writer later) reads
   nodes through this one cache, so moving between views never fetches the same thing twice.

   Where the data comes from: the add-on's /docview/children route, which answers from the server's copy of the outline
   (no WorkFlowy request per click). If the server's copy doesn't know a node yet, the store reads that one level live
   through the board's own call()/gate(), so the board's rate-limit handling and parallel cap apply.

     wbOutline.store.load(id, { fresh })  -> Promise<entry>   entry: { id, name, note, layoutMode, completedAt, path, children, at, source, truncated }
     wbOutline.store.peek(id)             -> entry | undefined   (no fetching)
     wbOutline.store.node(id)             -> the last seen copy of one node (from any list it appeared in)
     wbOutline.store.prefetch(id)         -> loads quietly in the background, at most two at a time
     wbOutline.store.invalidate(id?)      -> forget one entry (or all); the next load reads again
     wbOutline.store.refreshAll()         -> asks the server for a fresh copy of the outline, then reloads what is cached
     wbOutline.store.on(fn)               -> fn({ type: "loaded" | "invalidated" | "error", id, error }) ; returns an unsubscribe
     wbOutline.store.indexTime            -> when the server's copy was made (ms), or 0
     wbOutline.store.throttled            -> true when the last fresh request came too soon after another (WorkFlowy: one export a minute)

   Stale entries (older than maxAge) are still returned at once and reloaded in the background.

   Writes (each shows at once, then goes to WorkFlowy in order, one at a time, through the board's own call()):
     store.rename(id, name, { quiet })              quiet: don't redraw (the editor already shows the text)
     store.create(parentId, index, name, layout)    -> the new line's id (a temporary id until WorkFlowy answers)
     store.move(id, parentId, index)                index among ALL the parent's children (completed ones too), as the API counts
     store.setDone(id, done)
     store.setNote(id, note, { quiet })            the line's note (WorkFlowy notes are plain text with optional formatting)
     store.undo()                                   -> a message, or "" when there was nothing to undo
     store.pending                                  -> how many writes haven't reached WorkFlowy yet
   Nothing is ever deleted: a new line is only created once it has text, and undoing an added line isn't possible.
   A failed write is announced with a "writeError" event that lists what wasn't saved (autocolumns.js shows it), and what the store holds is read again from the server. */
(function () {
  "use strict";
  const TOP = "None";
  const entries = new Map();          // id -> entry
  const nodes = new Map();            // id -> node as last seen
  const inflight = new Map();         // id -> Promise
  const subs = new Set();
  const emit = (ev) => { for (const fn of subs) { try { fn(ev); } catch (e) { console.error("Outliner listener failed:", e); } } };

  const store = {
    maxAge: 60 * 1000,
    indexTime: 0,
    throttled: false,
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    peek(id) { return entries.get(id || TOP); },
    node(id) { return nodes.get(id); },
    load(id, opts) { return load(id || TOP, opts || {}); },
    prefetch(id) { if (!id || entries.has(id) || inflight.has(id)) return; queue.push(id); pump(); },
    invalidate(id) {
      if (id) entries.delete(id); else entries.clear();
      emit({ type: "invalidated", id: id || null });
    },
    async refreshAll() {
      const ids = [...entries.keys()];
      entries.clear();
      const first = ids[0] || TOP;
      await load(first, { fresh: true });                        // one fresh export for everyone
      await Promise.all(ids.slice(1).map((id) => load(id, {}).catch(() => {})));
    },
  };

  const usable = (data) => data && Array.isArray(data.children);
  // nodes holds ONE record per node: the object in its parent's children list once that is loaded, so an edit made
  // through any view changes what every view shows.
  function remember(entry) {
    for (const c of entry.children) nodes.set(c.id, c);
    if (entry.id !== TOP) {
      const own = { id: entry.id, name: entry.name, note: entry.note, layoutMode: entry.layoutMode, completedAt: entry.completedAt, modifiedAt: entry.modifiedAt, childCount: entry.truncated || entry.children.length, files: entry.files, mirrorOf: entry.mirrorOf, mirrors: entry.mirrors };
      const had = nodes.get(entry.id);
      if (entry.label && !(had && had.label)) own.label = entry.label;   // keep the label its table gave it ("Header"), so every view reads the same
      if (had) Object.assign(had, own); else nodes.set(entry.id, own);
    }
    for (const p of entry.path) if (!nodes.has(p.id)) nodes.set(p.id, { id: p.id, name: p.name });
  }

  async function fromServer(id, fresh) {
    const data = await api("/docview/children?id=" + encodeURIComponent(id) + (fresh ? "&refresh=1" : ""));
    if (!usable(data)) throw new Error("The server's answer had no children list.");
    store.indexTime = data.indexTime || 0;
    if (fresh) store.throttled = !!data.throttled;
    const entry = {
      id: data.id, name: data.name || "", note: data.note || "", layoutMode: data.layoutMode || "bullets",
      completedAt: data.completedAt || null, modifiedAt: data.modifiedAt || null, path: data.path || [], children: data.children,
      truncated: data.truncated || 0, at: Date.now(), source: "copy",
      table: data.table || null, tableRow: data.tableRow || null, files: data.files, mirrorOf: data.mirrorOf, mirrors: data.mirrors,
    };
    labelTable(entry);
    return entry;
  }
  /* Tables: rows have no text of their own, so they get a label from their first cell ("Week 1", using the header's
     first cell when it is short), the header row is "Header", and in a row the cells get their header as cellLabel. */
  const txt = (h) => (window.wbOutline.render ? window.wbOutline.render.plain(h || "") : String(h || "")).trim();
  function rowLabel(index, header, cells) {
    if (index === 0) return "Header";
    const h0 = txt(header[0]), c0 = txt(cells[0]);
    if (!c0) return "Row " + (index + 1);
    return h0 && h0.length <= 20 && c0.length <= 30 ? h0 + " " + c0 : c0;    // "Week 1"; a long header or cell: just the cell
  }
  function labelTable(entry) {
    if (entry.table) {
      const header = (entry.children[0] && entry.children[0].cells) || [];
      entry.children.forEach((c, k) => { if (!txt(c.name)) c.label = rowLabel(k, header, c.cells || []); });
    }
    if (entry.tableRow) {
      const { index, header, cells } = entry.tableRow;
      if (!txt(entry.name)) entry.label = index === 0 ? "Header row" : rowLabel(index, header, cells);
      if (index > 0) entry.children.forEach((c, k) => { if (header[k] && txt(header[k])) c.cellLabel = txt(header[k]); });
    }
  }
  const mirrorOf = (n) => { const m = n && n.data && n.data.mirror; return m && m.origin_id ? { mirrorOf: m.origin_id } : m && Array.isArray(m.mirror_ids) && m.mirror_ids.length ? { mirrors: m.mirror_ids.length } : {}; };
  // One level read straight from WorkFlowy, for a node the server's copy doesn't have yet (just created elsewhere, say).
  const SHORT = /^[0-9a-f]{12}$/i;                                    // the id in a WorkFlowy link
  async function fromWorkflowy(id) {
    const r = await gate(() => call("GET", "/nodes?parent_id=" + encodeURIComponent(id)));
    if (r === null) throw new Error("WorkFlowy doesn't know this item any more.");
    const kids = ((r && r.nodes) || []).slice().sort((a, b) => a.priority - b.priority).map((n) => ({
      id: n.id, name: n.name || "", note: n.note || "", layoutMode: (n.data && n.data.layoutMode) || "bullets",
      completedAt: n.completedAt || null, modifiedAt: n.modifiedAt || null, childCount: null,   // childCount unknown: one level only
      ...mirrorOf(n),
    }));
    if (SHORT.test(id) && kids.length && r.nodes[0].parent_id) id = r.nodes[0].parent_id;      // its lines know its full id
    const known = nodes.get(id) || {};
    return { id, name: known.name || "", note: known.note || "", layoutMode: known.layoutMode || "bullets", completedAt: known.completedAt || null,
      path: [], children: kids, truncated: 0, at: Date.now(), source: "live", mirrorOf: known.mirrorOf, mirrors: known.mirrors };
  }

  function load(id, opts) {
    id = real(id);
    let have = entries.get(id);
    if (have && have.local && have.layoutMode === "table" && !have.table) have = null;   // a table made here: its grid comes from the server
    if (have && !opts.fresh) {
      if (Date.now() - have.at > store.maxAge && !inflight.has(id)) fetchInto(id, false).catch(() => {});   // stale: answer now, reload quietly
      return Promise.resolve(have);
    }
    if (inflight.has(id) && !opts.fresh) return inflight.get(id);
    return fetchInto(id, !!opts.fresh);
  }
  function fetchInto(id, fresh) {
    const p = (async () => {
      let entry;
      for (let first = true; ; first = false) {
        while (store.pending) await idle();                        // a read never overtakes a write still on its way
        id = real(id);                                               // a new line has its real id by now
        const before = writes; entry = null;
        try { entry = await fromServer(id, fresh && first); }
        catch (e) {
          if (id === TOP || !/isn't in the server's copy/.test(e.message)) throw e;
          if (SHORT.test(id)) try { entry = await fromServer(id, true); } catch (e2) { /* not in a fresh copy either: ask WorkFlowy itself */ }
          if (!entry) entry = await fromWorkflowy(id);
        }
        if (writes === before) break;                              // something was written meanwhile: this answer may be older, read again
      }
      if (entry.id !== id && SHORT.test(id)) {            // asked by the short id of a link: from here on it goes by its full id
        const from = id; id = entry.id; idMap.set(from, id); entries.set(id, entry); emit({ type: "id", from, to: id });
      } else { entries.set(id, entry); if (entry.id !== id) entries.set(entry.id, entry); }
      remember(entry);
      emit({ type: "loaded", id, entry });
      return entry;
    })();
    const key = id; inflight.set(key, p);
    p.catch((error) => emit({ type: "error", id, error })).finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
    return p;
  }

  const queue = [];
  let running = 0;
  function pump() {
    while (running < 2 && queue.length) {
      const id = queue.shift();
      if (entries.has(id) || inflight.has(id)) continue;
      running++;
      fetchInto(id, false).catch(() => {}).finally(() => { running--; pump(); });
    }
  }

  /* ---------- writes ---------- */
  const ops = [];                     // waiting to be sent, in order
  let sending = false, idleWaiters = [], tmpSeq = 0, writes = 0;   // writes: how many were made (fetchInto compares it)
  const idMap = new Map();            // temporary id -> real id, once WorkFlowy answers
  // A deleted line that undo built again has a new id: the old one leads to it, so earlier undo steps still find the line.
  const real = (id) => { for (let k = 0; k < 50 && idMap.has(id); k++) id = idMap.get(id); return id; };
  const undoStack = [];
  store.pending = 0;
  function idle() { return store.pending ? new Promise((r) => idleWaiters.push(r)) : Promise.resolve(); }
  const now = () => Math.floor(Date.now() / 1000);
  const bump = (id) => { const e = entries.get(id); if (e) e.v = (e.v || 0) + 1; };
  const kidsOf = (id) => { const e = entries.get(id); return e ? e.children : null; };
  function parentIdOf(id) {
    for (const [pid, e] of entries) if (e.children.some((c) => c.id === id)) return pid;
    return null;
  }
  function changed(ids) {
    for (const id of ids) bump(id);
    // tables hold copies of their cells' text (row labels, the grid): read them again once the write is saved
    for (const [id, e] of [...entries]) if (e.table && !ids.includes(id)) { entries.delete(id); emit({ type: "invalidated", id }); }
    emit({ type: "changed", ids });
  }

  let ownAt = 0;                      // when this page last wrote: the board's "something changed" message that follows is ours
  function send(op) {
    ownAt = Date.now(); writes++;
    if (store.onWrite) store.onWrite();                                // the view: the week board has to read again
    store.pending++;
    ops.push(op);
    if (!sending) drain();
  }
  async function drain() {
    sending = true;
    while (ops.length) {
      const op = ops[0];
      let tries = 0;
      for (;;) {
        try { if (!op.skip) await op.run(); break; }
        catch (e) {
          if (e.retryAfter && tries++ < 3) { await new Promise((r) => setTimeout(r, Math.max(1, e.retryAfter) * 1000)); continue; }
          failed(op, e); break;
        }
      }
      ops.shift(); store.pending--; ownAt = Date.now();
    }
    sending = false;
    const w = idleWaiters; idleWaiters = []; w.forEach((r) => r());
    emit({ type: "saved" });
  }
  function failed(op, e) {
    // what is lost: this write and the ones waiting behind it, the newest text once per line, and how many had no text
    const texts = new Map(), added = new Set();
    let others = 0;
    const lost = ops.filter((o) => !o.skip);
    for (const o of lost) if (o.field && o.value) { const id = real(o.id); texts.set(id + "|" + o.field, { id, field: o.field, value: o.value }); if (o.adds) added.add(id); }
    for (const o of lost) if (!(o.field && o.value) && !added.has(real(o.id))) others++;   // ticking off a line that is lost itself doesn't count
    emit({ type: "writeError", error: e, what: op.what, lost: [...texts.values()], others });
    // Later writes may depend on this one; drop them and read everything again from the server's copy.
    store.pending -= ops.length - 1; ops.length = 1;
    undoStack.length = 0;
    for (const id of [...entries.keys()]) entries.delete(id);
    emit({ type: "invalidated", id: null });
  }
  const post = (path, body) => call("POST", path, body);

  function insertChild(parentId, index, child) {
    const list = kidsOf(parentId);
    if (list) list.splice(Math.max(0, Math.min(index, list.length)), 0, child);
    const p = nodes.get(parentId); if (p && p.childCount !== null) p.childCount = (p.childCount || 0) + 1;   // null: not known, stays so
  }
  function removeChild(parentId, id) {
    const list = kidsOf(parentId);
    let at = -1;
    if (list) { at = list.findIndex((c) => c.id === id); if (at >= 0) list.splice(at, 1); }
    const p = nodes.get(parentId); if (p && p.childCount) p.childCount -= 1;
    return at;
  }

  /* A save that first makes sure the line still says `base` in WorkFlowy (the text your edit started from). If it was
     changed elsewhere meanwhile, nothing is written and a "conflict" event lets the page ask: keep theirs, or use mine.
     Used for the first save of each edit, so an edit made elsewhere is never overwritten without asking. When WorkFlowy can't
     be asked, the save isn't made either: a busy answer is tried again (drain), anything else is a failed save. */
  const conflicts = new Map();        // "id|field" -> the conflict event waiting for an answer
  const fieldKey = (id, field) => real(id) + "|" + field;
  function guarded(id, field, value, base, write, u) {              // u: this edit's undo; an edit that wasn't written has nothing to undo
    return async () => {
      const held = conflicts.get(fieldKey(id, field));
      if (held) { held.mine = value; if (u) u.dead = true; return; }                     // still being asked about: nothing is written, the answer uses the newest text
      if (base === undefined) return write();
      const d = await call("GET", "/nodes/" + encodeURIComponent(real(id))), live = d && d.node ? (d.node[field] || "") : null;
      if (live !== null && live !== (base || "") && live !== (value || "")) {
        const ev = { type: "conflict", id, field, theirs: live, mine: value };
        conflicts.set(fieldKey(id, field), ev); if (u) u.dead = true; emit(ev); return;
      }
      return write();
    };
  }
  // The question was answered: saves of that field still waiting are dropped (the newest is in ev.mine), and new ones go through.
  store.settleConflict = (ev) => {
    const k = fieldKey(ev.id, ev.field);
    for (const op of ops) if (op.field && fieldKey(op.id, op.field) === k) { ev.mine = op.value; op.skip = true; if (op.u) op.u.dead = true; }
    conflicts.delete(k);
  };
  store.asking = (id) => conflicts.has(fieldKey(id, "name")) || conflicts.has(fieldKey(id, "note"));

  // Every write takes a temporary id too, also after WorkFlowy gave the line its real one (undo may still hold the old id).
  store.rename = (id, name, opts = {}) => {
    id = real(id);
    const n = nodes.get(id); if (!n || n.name === name) return;
    const old = n.name;
    n.name = name; n.modifiedAt = now();
    const own = entries.get(id); if (own) own.name = name;
    const u = opts.noUndo ? null : { what: "the edit", undo: () => store.rename(id, old, { noUndo: true, base: name }) };      // only over the text this edit wrote; anything newer is asked about
    if (u) undoStack.push(u);
    send({ what: "saving text", id, field: "name", value: name, u, run: guarded(id, "name", name, opts.base, () => post("/nodes/" + encodeURIComponent(real(id)), { name }), u) });
    if (!opts.quiet) changed([parentIdOf(id), id].filter(Boolean));
  };

  store.setNote = (id, note, opts = {}) => {
    id = real(id);
    const n = nodes.get(id); if (!n || (n.note || "") === note) return;
    const old = n.note || "";
    n.note = note; n.modifiedAt = now();
    const own = entries.get(id); if (own) { own.note = note; own.modifiedAt = n.modifiedAt; }
    const u = opts.noUndo ? null : { what: "the note", undo: () => store.setNote(id, old, { noUndo: true, base: note }) };
    if (u) undoStack.push(u);
    send({ what: "saving a note", id, field: "note", value: note, u, run: guarded(id, "note", note, opts.base, () => post("/nodes/" + encodeURIComponent(real(id)), { note }), u) });
    if (!opts.quiet) changed([parentIdOf(id), id].filter(Boolean));
  };

  store.setDone = (id, done, opts = {}) => {
    id = real(id);
    const n = nodes.get(id); if (!n || !!n.completedAt === !!done) return;
    n.completedAt = done ? now() : null;
    const own = entries.get(id); if (own) own.completedAt = n.completedAt;
    if (!opts.noUndo) undoStack.push({ what: done ? "completing" : "un-completing", undo: () => store.setDone(id, !done, { noUndo: true }) });
    send({ what: done ? "completing" : "un-completing", id, run: () => post("/nodes/" + encodeURIComponent(real(id)) + (done ? "/complete" : "/uncomplete")) });
    changed([parentIdOf(id), id].filter(Boolean));
  };

  // A line's type: bullets, todo, h1, h2, h3, quote-block, code-block…
  store.setLayout = (id, layoutMode, opts = {}) => {
    id = real(id);
    const n = nodes.get(id); if (!n || (n.layoutMode || "bullets") === layoutMode) return;
    const old = n.layoutMode || "bullets";
    n.layoutMode = layoutMode; n.modifiedAt = now();
    const own = entries.get(id); if (own) { own.layoutMode = layoutMode; own.local = true; }
    if (!opts.noUndo) undoStack.push({ what: "the change of type", undo: () => store.setLayout(id, old, { noUndo: true }) });
    send({ what: "changing the type", id, run: () => post("/nodes/" + encodeURIComponent(real(id)), { layoutMode }) });
    if (!opts.quiet) changed([parentIdOf(id), id].filter(Boolean));
  };

  // A numbered line's number: its place in the run of numbered lines it is in
  store.numberOf = (id) => {
    const e = entries.get(parentIdOf(id)); if (!e) return 1;
    let k = 1; for (let i = e.children.findIndex((c) => c.id === id) - 1; i >= 0 && e.children[i].layoutMode === "numbered"; i--) k++;
    return k;
  };

  store.create = (parentId, index, name, layoutMode, opts = {}) => {
    parentId = real(parentId);
    const tmp = "tmp-" + (++tmpSeq);
    const child = { id: tmp, name, note: "", layoutMode: layoutMode || "bullets", completedAt: null, childCount: 0, ...(opts.files ? { files: opts.files } : {}) };
    insertChild(parentId, index, child);
    nodes.set(tmp, child);
    const pe = entries.get(parentId);
    entries.set(tmp, { id: tmp, name, note: "", layoutMode: child.layoutMode, completedAt: null, children: [], truncated: 0, at: Date.now(), source: "copy", local: true,
      path: pe ? [...pe.path, ...(parentId === TOP ? [] : [{ id: parentId, name: pe.name }])] : [] });
    // undo: delete it again (by its real id once WorkFlowy has given it one)
    if (!opts.noUndo) undoStack.push({ what: "adding a line", undo: () => store.remove(real(tmp), { noUndo: true }) });
    send({
      what: "adding a line", id: tmp, field: "name", value: name, adds: true,
      run: async () => {
        const body = { parent_id: real(parentId), name, position: index };
        if (layoutMode && layoutMode !== "bullets") body.layoutMode = layoutMode;
        if (opts.files) body.files = opts.files;                     // standalone: the files of a line that is built again
        const r = await post("/nodes", body);
        const realId = r && r.item_id;
        if (!realId) throw new Error("WorkFlowy didn't return the new line's id.");
        idMap.set(tmp, realId);
        child.id = realId; nodes.delete(tmp); nodes.set(realId, child);
        const e = entries.get(tmp); if (e) { entries.delete(tmp); e.id = realId; entries.set(realId, e); }
        emit({ type: "id", from: tmp, to: realId });
      },
    });
    changed([parentId]);
    return tmp;
  };

  // index: where the line ends up among ALL of the new parent's children (completed ones too), as the API counts.
  store.move = (id, parentId, index, opts = {}) => {
    id = real(id); parentId = real(parentId);
    const from = parentIdOf(id) || real(opts.from); if (!from) return;   // opts.from: undo knows where the line is even when that isn't loaded
    const n = nodes.get(id); if (!n) return;
    let oldIndex = removeChild(from, id); if (oldIndex < 0 && opts.fromIndex != null) oldIndex = opts.fromIndex;   // opts.fromIndex: where it was, when that list isn't loaded
    insertChild(parentId, index, n);
    // paths below the moved line changed: forget those entries (they are read again, after this write, when needed)
    for (const [eid, e] of [...entries]) if (eid !== id && e.path.some((p) => p.id === id)) entries.delete(eid);
    const own = entries.get(id), pe = entries.get(parentId);
    if (own && pe) own.path = [...pe.path, ...(parentId === TOP ? [] : [{ id: parentId, name: pe.name }])];
    if (!opts.noUndo) undoStack.push({ what: "the move", undo: () => store.move(id, from, oldIndex, { noUndo: true, from: parentId }) });
    send({ what: "moving a line", id, run: () => post("/nodes/" + encodeURIComponent(real(id)) + "/move", { parent_id: real(parentId), position: index }) });
    changed([from, parentId]);
  };

  /* Deleting: the line and everything under it, for good (WorkFlowy's API has no trash). A copy is kept first, so undo
     can build it again: as new lines with the same text, notes, types and completed state (links to it, mirrors of it
     and its creation date don't come back). Big branches (over REBUILD_MAX lines) aren't kept: those can't be undone. */
  const REBUILD_MAX = 300;
  store.REBUILD_MAX = REBUILD_MAX;
  async function snapshot(id, budget) {
    const n = nodes.get(id);
    const s = { id, name: n ? n.name : "", note: (n && n.note) || "", layoutMode: (n && n.layoutMode) || "bullets", done: !!(n && n.completedAt), files: (n && n.files) || null, children: [], count: 0 };
    if (n && n.childCount !== 0) {                                   // null: read live, so not known yet; look
      if (budget.left <= 0) { budget.over = true; return s; }
      const e = await store.load(id);
      for (const c of e.children) {
        if (--budget.left < 0) { budget.over = true; break; }
        const k = await snapshot(c.id, budget);
        s.children.push(k); s.count += 1 + k.count;
      }
      if (e.truncated) { s.count += e.truncated - e.children.length; budget.over = true; }   // the store only holds the first 2000
    }
    return s;
  }
  // How many lines are under it (read from the server's copy); for "Delete X and the N lines inside it?"
  store.countInside = async (id) => { const b = { left: 20000 }; const s = await snapshot(id, b); return s.count; };
  // What to say before deleting a line that is, or has inside it, what looks like an attached file ("" when there is none)
  store.fileWarning = async (id) => {
    const render = window.wbOutline.render, n = nodes.get(real(id));
    if (!n || n.mirrorOf || document.documentElement.dataset.storage === "local") return "";
    let count = render.isFile(n) ? 1 : 0, names = count ? [render.plain(n.name).trim()] : [], unknown = false;
    try {
      const r = await fetch("/filelines", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [real(id)] }), signal: AbortSignal.timeout(3000) });
      if (r.ok) { const j = await r.json(); unknown = !!j.unknown; if (j.count > count) { count = j.count; names = j.names; } }
    } catch (e) { unknown = true; /* no answer: only this line is known */ }
    if (!count) return unknown && n.childCount !== 0 ? "Couldn't check for attached files inside. Ctrl+Z brings back the lines' text, but not files." : "";
    const list = names.slice(0, 3).map((x) => "“" + x.slice(0, 60) + "”").join(", ") + (count > 3 ? " and " + (count - 3) + " more" : "");
    return "📎 " + (count === 1 ? list + " looks like an attached file. Ctrl+Z brings back the line's text, but not the file." : "These look like attached files: " + list + ". Ctrl+Z brings back the lines' text, but not the files.");
  };
  function rebuild(s, parentId, index) {
    const id = store.create(parentId, index, s.name, s.layoutMode, { noUndo: true, files: s.files });
    if (s.id && real(s.id) === s.id && s.id !== id) idMap.set(s.id, id);
    if (s.note) store.setNote(id, s.note, { noUndo: true, quiet: true });
    if (s.done) store.setDone(id, true, { noUndo: true });
    s.children.forEach((c, k) => rebuild(c, id, k));
    return id;
  }
  // Returns null when the line is already gone, { failed: error } when the copy for undo couldn't be made (nothing is deleted then).
  store.remove = async (id, opts = {}) => {
    id = real(id);
    if (!nodes.get(id)) return null;
    const budget = { left: REBUILD_MAX };
    let snap = null;
    if (!opts.noUndo) { try { snap = await snapshot(id, budget); } catch (e) { return { failed: e }; } id = real(id); }
    const n = nodes.get(id); if (!n) return null;                    // gone while it was being read
    const from = parentIdOf(id) || real(opts.from) || null;
    let index = from ? removeChild(from, id) : -1; if (index < 0 && opts.index != null) index = opts.index;
    for (const [eid, e] of [...entries]) if (eid === id || e.path.some((p) => p.id === id)) entries.delete(eid);
    nodes.delete(id);
    const label = (n.name ? "“" + n.name.replace(/<[^>]*>/g, "").slice(0, 40) + "”" : "the line");
    if (!opts.noUndo) {
      const can = snap && !budget.over && from;
      undoStack.push({ what: "deleting " + label, undo: can ? () => { const nid = rebuild(snap, from, Math.max(0, index)); emit({ type: "rebuilt", id: nid }); } : null,
        cant: "Deleting " + label + " can't be undone here: it had more than " + REBUILD_MAX + " lines inside." });
    }
    send({ what: "deleting a line", id, run: () => call("DELETE", "/nodes/" + encodeURIComponent(real(id))) });
    changed([from].filter(Boolean));
    return { from, index, inside: snap ? snap.count : null };
  };

  /* The change check: read a line live from WorkFlowy (one request) before you edit it, so an edit made elsewhere (in
     WorkFlowy itself, or on another computer) is never overwritten by text this page loaded earlier.
     Returns { name, note, changed: { name, note } }, or null when it can't tell (a new line, writes still being saved,
     or WorkFlowy didn't answer); the caller then edits as usual. */
  store.checkLive = async (id) => {
    const rid = real(id);
    if (!nodes.get(id) || String(rid).startsWith("tmp-") || store.pending) return null;
    let d;
    try { d = await call("GET", "/nodes/" + encodeURIComponent(rid)); } catch (e) { return null; }
    const n = d && d.node, mine = nodes.get(id);
    if (!n || !mine || store.pending) return null;
    const name = n.name || "", note = n.note || "";
    return { name, note, changed: { name: name !== (mine.name || ""), note: note !== (mine.note || "") } };
  };
  // The files on a line changed (the standalone app): show them. No write here; its add-on has saved them.
  store.setFiles = (id, files) => {
    const n = nodes.get(id), own = entries.get(id); if (!n && !own) return;
    for (const x of nodes.values()) if (x.id === id || x.mirrorOf === id) { x.files = files; changed([parentIdOf(x.id), x.id].filter(Boolean)); }
    if (own) own.files = files;
    emit({ type: "files", id });
  };
  // Take WorkFlowy's text for a line (after the change check): no write, no undo; views redraw.
  store.adopt = (id, live) => {
    const n = nodes.get(id); if (!n) return;
    if (live.name !== undefined) n.name = live.name;
    if (live.note !== undefined) n.note = live.note;
    const own = entries.get(id); if (own) { if (live.name !== undefined) own.name = live.name; if (live.note !== undefined) own.note = live.note; }
    changed([parentIdOf(id), id].filter(Boolean));
  };

  store.undo = (floor = 0) => {                                  // floor: don't go below this undoMark()
    let u = null;
    while (!u && undoStack.length > floor) { u = undoStack.pop(); if (u.dead) u = null; }
    if (!u) return "";
    if (!u.undo) return u.cant || "That can't be undone here.";
    u.undo();
    return u.partly ? "Undid the rest of " + u.what + ". " + u.partly : "Undid " + u.what + ".";
  };
  // A line seen only inside another answer (a table's cell): enough of a record to rename it. A real one is never replaced.
  store.know = (id, name) => { if (!nodes.has(real(id))) nodes.set(real(id), { id: real(id), name }); };
  store.saved = () => idle();                                    // resolves when nothing is waiting to be written
  store.drop = (id) => { entries.delete(real(id)); };            // read this line again next time (a table that was just made has no grid here yet)
  store.touch = (ids) => changed(ids.filter(Boolean));          // "these changed": views redraw them
  store.parentOf = parentIdOf;
  // Everything pushed since `mark` becomes one undo (the editor popup's Lines tab saves many changes at once).
  store.squash = (mark, what) => {
    const parts = undoStack.splice(mark);
    if (parts.length < 2) { undoStack.push(...parts); return; }
    const live = parts.filter((u) => !u.dead), stuck = live.find((u) => !u.undo || u.partly), can = live.some((u) => u.undo);
    // partly: said after the undo, for a part that was too big to build again
    undoStack.push({ what, partly: stuck ? stuck.partly || stuck.cant : "", undo: !can && stuck ? null : () => { for (const u of parts.reverse()) if (u.undo && !u.dead) u.undo(); }, get dead() { return parts.every((x) => x.dead); }, cant: stuck ? stuck.partly || stuck.cant : undefined });
  };
  store.did = (what, undo) => undoStack.push({ what, undo });      // a change made outside this store that ↶ can take back (the phone page's Move or copy to…)
  store.undoMark = () => undoStack.length;       // the Writer view groups its edits (a join = a rename + a delete) into one undo
  store.realId = real;

  // store.quiet(): set by the view; true while a board write it caused itself (the day pop-up, "Send to a day") can't
  // touch the open document, so the document isn't read and drawn again (which lost your place on the screen).
  store.quiet = null;
  // Another tab of the board saved something: what we hold may be out of date. (The board itself uses this channel.)
  // The board sends the same message (half a second later) for this page's own writes; those are already known here,
  // so they don't throw away what is loaded (that would empty the views while you type).
  try { const ch = new BroadcastChannel("weekboard-changes"); ch.onmessage = () => { if (store.pending || Date.now() - ownAt < 2500 || (store.quiet && store.quiet())) return; store.invalidate(); }; } catch (e) { /* single tab */ }

  window.wbOutline = window.wbOutline || {};
  window.wbOutline.store = store;
  window.wbOutline.TOP = TOP;
})();
