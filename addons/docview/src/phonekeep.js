/* Documents kept on the phone, to read without a connection. Only in mobile.js (see build.js), before phone.js.

   A document you open is saved whole (GET /docview/whole: the same answers /docview/children gives, for every list in it), and
   again after you change it. The last RECENT_MAX stay, and the ones with "Keep offline" until you take that off; those are read
   again when the phone page opens. Home is saved as its top level only, so the phone never holds the whole outline unasked.
   They are in the phone page's own database (wbOff, board 1.5.9.3), so Sign out removes them. Encrypted text is saved as it is
   in WorkFlowy, encrypted.

     shelf.away            true while what is shown comes from here: nothing can be changed then
     shelf.answer(path)    the answer to a /docview/children request, or null
     shelf.save(id)        reads and saves one document
     shelf.list()          what is saved, the last used first: [{ id, name, at, keep, lines, partial }]                          */
const shelf = (() => {
  const RECENT_MAX = 8, KEEP_MAX = 30, STALE = 30 * 60 * 1000, KEY = "doc:", INDEX = "docs";
  const can = typeof idbGet === "function" && typeof offDb === "function", subs = [];
  let index = {}, books = null, chain = Promise.resolve();            // index: what is saved; books: the documents themselves, read when they are needed
  const ready = can ? idbGet(INDEX).then((v) => { if (v && typeof v === "object") index = { ...v, ...index }; }, () => {}) : Promise.resolve();
  const drop = async (id) => { const db = await offDb(); return new Promise((ok, no) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").delete(KEY + id); tx.oncomplete = ok; tx.onerror = () => no(tx.error); }); };
  const list = () => Object.entries(index).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.used - a.used);
  // a document as it is used here: its lists, and which list each line is in
  function bind(id, b) { const up = new Map(), row = new Map(); for (const p in b.lists) for (const c of b.lists[p].children) if (!row.has(c.id)) { up.set(c.id, p); row.set(c.id, c); } return { id, at: b.at, root: b.root, lists: b.lists, up, row }; }
  async function open() {
    await ready; if (books) return books;
    const m = new Map(); for (const { id } of list()) { try { const b = await idbGet(KEY + id); if (b && b.lists) m.set(id, bind(id, b)); } catch (e) { /* this one can't be read */ } }
    return (books = books || m);
  }
  function pathIn(b, id) {                                            // the levels above a line, from Home
    const out = [], seen = new Set(); let p = b.up.get(id);
    for (; p && p !== b.root && !seen.has(p); p = b.up.get(p)) { seen.add(p); const n = b.row.get(p) || {}; out.unshift({ id: p, name: n.name || "" }); }
    const r = b.lists[b.root]; return id === b.root ? r.path : [...r.path, ...(b.root === "None" ? [] : [{ id: b.root, name: r.name }]), ...out];
  }
  const newest = () => [...books.values()].sort((a, b) => b.at - a.at);
  async function find(id) {
    await open(); const short = /^[0-9a-f]{12}$/i.test(id) && id.toLowerCase(), all = newest();
    for (const b of all) {
      const at = short ? [...Object.keys(b.lists), ...b.row.keys()].find((x) => x.replace(/-/g, "").toLowerCase().endsWith(short)) : id;
      if (at && b.lists[at]) return { b, id: at, data: { ...b.lists[at], path: pathIn(b, at) } };
      const n = at && b.row.get(at); if (n && n.childCount === 0) return { b, id: at, data: { ...n, children: [], truncated: 0, path: pathIn(b, at) } };
    }
    return null;
  }
  const say = (type) => { for (const fn of subs) fn(type); };
  const me = {
    away: false, can, list, ready,
    on(fn) { subs.push(fn); },
    has: (id) => !!index[id], kept: (id) => !!(index[id] && index[id].keep),
    // every read says whether the board answered
    net(ok) { if (me.away === !ok) return; me.away = !ok; say(ok ? "back" : "away"); },
    async answer(path) {
      if (!can) return null; const hit = await find(decodeURIComponent((/[?&]id=([^&]*)/.exec(path) || [])[1] || "None"));
      return hit && { ...JSON.parse(JSON.stringify(hit.data)), indexTime: hit.b.at, throttled: false };
    },
    async savedAt(id) { if (!can) return 0; const hit = await find(id); return hit ? hit.b.at : 0; },
    save(id) { if (!can || !id || String(id).startsWith("tmp-")) return Promise.resolve(false); return (chain = chain.then(() => put(id)).catch(() => false)); },
    async keep(id, on) {
      await ready; if (!on) { if (index[id]) { index[id].keep = false; await tidy(); } return true; }
      if (list().filter((x) => x.keep).length >= KEEP_MAX) throw new Error(`${KEEP_MAX} documents are kept already. Take one off first.`);
      if (!(await me.save(id)) && !index[id]) throw new Error("Couldn't save it on this phone.");
      index[id].keep = true; await tidy(); return true;
    },
    async freshen() { await ready; for (const x of list()) if (x.keep && Date.now() - x.at > STALE && !me.away) await me.save(x.id); },
    // for the phone page's Search and opened lines (window.wbSaved)
    async lines() { if (!can) return []; await open(); const out = []; for (const b of newest()) for (const [id, n] of [...(b.root === "None" ? [] : [[b.root, b.lists[b.root]]]), ...b.row]) { const where = () => { const path = pathIn(b, id); return { ids: path.map((p) => p.id), path: path.map((p) => p.name) }; }; out.push({ id, name: n.name || "", note: n.note || "", done: !!n.completedAt, todo: n.layoutMode === "todo", mirror: !!n.mirrorOf, mirrors: n.mirrors || 0, where }); } return out; },
    async kids(id) { if (!can) return null; const hit = await find(id); return hit && hit.data.children.map((c, k) => ({ id: c.id, parent_id: hit.id, name: c.name, note: c.note, priority: k, completedAt: c.completedAt, modifiedAt: c.modifiedAt, data: { layoutMode: c.layoutMode } })); },
  };
  async function put(id) {
    await ready; const d = await send("/docview/whole?id=" + encodeURIComponent(id)); if (!d || !d.lists || !d.lists[d.id]) return false;
    const at = Date.now(), b = { at, root: d.id, lists: d.lists }, was = index[d.id];
    await idbSet(KEY + d.id, b); if (books) books.set(d.id, bind(d.id, b));
    index[d.id] = { name: d.id === "None" ? "Home" : plain(d.lists[d.id].name || "").replace(TOKEN, "🔒").trim().slice(0, 120) || "(empty)", at, used: at, keep: !!(was && was.keep), lines: d.lines, partial: !!d.partial };
    await tidy(); return true;
  }
  async function tidy() {
    const loose = list().filter((x) => !x.keep).slice(RECENT_MAX);
    for (const x of loose) { delete index[x.id]; if (books) books.delete(x.id); await drop(x.id); }
    await idbSet(INDEX, index); say("saved");
  }
  return me;
})();
if (shelf.can) window.wbSaved = { lines: shelf.lines, kids: shelf.kids };
