/* Outliner add-on: server side. One read-only route answers from the server's copy of your outline (the same copy search
   uses), so browsing columns costs no WorkFlowy requests once the copy is loaded.

     GET /docview/children?id=<id>[&refresh=1]
       id: a full node id, the 12-character short id from a WorkFlowy link, or "None" for the top level.
       refresh=1 asks for a fresh copy of the outline (WorkFlowy allows one export a minute; when it is too soon the
       current copy is used and "throttled" is true).
       -> { id, name, note, layoutMode, completedAt, path: [{ id, name }], children: [ ...node ], truncated, indexTime, throttled,
            table?, tableRow? }
          each child: { id, name, note, layoutMode, completedAt, modifiedAt, childCount }   (children in WorkFlowy's order)

     Tables. WorkFlowy stores a table as a line with layoutMode "table"; its children are the rows (lines with no text)
     and each row's children are its cells. The first row is the header.
       - asking for a table adds  table: { rows: [{ id, cells: [{ id, name }] }] }  and each row child gets  cells: [names]
       - asking for a row adds    tableRow: { tableId, index (0 = the header row), header: [names], cells: [names] }

   Settings (settings.js): GET / POST /docview/settings, { enabled (off by default), keepAllDays }.

   Versions (versions.js): GET /docview/versions, POST /docview/versions/track, GET /docview/versions/diff and
   POST /docview/versions/check; see that file.

   GET /docview/branches?id=<id>[&done=hide]  ->  { id, branches }: how many lines inside it can be opened, for the phone's
   "Open all branches". Each counts once, a table as one, and with done=hide completed lines are left out.
   GET /docview/whole?id=<id>  ->  { id, lists: { <id>: what /docview/children says }, lines, partial, indexTime }: a whole document,
   up to about 5000 lines, for the phone to keep (src/phonekeep.js).
   Numbers about a line (info.js): GET /docview/info.

   Nothing here changes your outline. */
"use strict";

const TOP = "None";
const MAX_CHILDREN = 2000;
const MAX_WHOLE = 5000;                                     // lines in one document kept on the phone, about
const MAX_ROWS = 500, MAX_CELLS = 40;                       // tables: rows and cells returned with a table                                  // a column with more than this shows the first 2000
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const SHORT_RE = /^[0-9a-f]{12}$/i;

module.exports = (ctx) => {
  const shortCache = new Map();                             // short id -> full id, rebuilt when the copy changes
  let shortFor = 0;

  function find(idx, id) {
    if (id === TOP) return null;
    const n = idx.byId.get(id);
    if (n || !SHORT_RE.test(id)) return n || undefined;
    if (shortFor !== idx.at) { shortCache.clear(); shortFor = idx.at; }
    const want = id.toLowerCase();
    if (!shortCache.has(want)) {
      let full = null;
      for (const k of idx.byId.keys()) if (k.replace(/-/g, "").toLowerCase().endsWith(want)) { full = k; break; }
      shortCache.set(want, full);
    }
    const full = shortCache.get(want);
    return full ? idx.byId.get(full) : undefined;
  }

  // a mirror's lines are its origin's (as WorkFlowy lists them)
  const srcOf = (idx, id) => { const n = idx.byId.get(id); return n && n.mirrorOrigin && idx.byId.has(n.mirrorOrigin) ? n.mirrorOrigin : id; };
  const kidsOf = (idx, id) => (idx.kids.get(srcOf(idx, id)) || []).slice().sort((a, b) => a.priority - b.priority);
  const fileInfo = (n) => (n && n.files ? { files: n.files } : {});                    // the standalone app's files on a line
  const mirrorInfo = (n) => (n && n.mirrorOrigin ? { mirrorOf: n.mirrorOrigin } : n && n.mirrorIds && n.mirrorIds.length ? { mirrors: n.mirrorIds.length } : {});
  const row = (idx, n) => ({
    id: n.id, name: n.name, note: n.note || "", layoutMode: n.layoutMode || "bullets",
    completedAt: n.completedAt || null, modifiedAt: n.modifiedAt || null, childCount: (idx.kids.get(srcOf(idx, n.id)) || []).length,
    ...fileInfo(n), ...mirrorInfo(n),
  });

  function pathOf(idx, n) {
    const out = [];
    let p = n && n.parent_id ? idx.byId.get(n.parent_id) : null;
    for (let guard = 0; p && guard < 100; guard++) {
      out.unshift({ id: p.id, name: p.name });
      p = p.parent_id ? idx.byId.get(p.parent_id) : null;
    }
    return out;
  }

  async function children(req, res) {
    const url = new URL(req.url, "http://x");
    const id = (url.searchParams.get("id") || TOP).trim();
    if (id !== TOP && !ID_RE.test(id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    let throttled = false;
    try { ({ throttled } = await ctx.ensureIndex(url.searchParams.get("refresh") === "1")); }
    catch (e) { return ctx.sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message }); }
    const idx = ctx.getIndex();
    if (!idx) return ctx.sendJson(res, 503, { error: "The outline copy isn't loaded yet. Try again in a moment." });
    const n = find(idx, id);
    if (n === undefined) return ctx.sendJson(res, 404, { error: "That item isn't in the server's copy of your outline. It may be new (refresh) or deleted." });
    ctx.sendJson(res, 200, { ...answer(idx, n), indexTime: idx.at, throttled });
  }
  function answer(idx, n) {
    const realId = n ? n.id : TOP;
    const all = kidsOf(idx, realId);
    const cellsOf = (rowId) => kidsOf(idx, rowId).slice(0, MAX_CELLS).map((c) => ({ id: c.id, name: c.name }));
    let table, tableRow;
    if (n && n.layoutMode === "table") table = { rows: all.slice(0, MAX_ROWS).map((r) => ({ id: r.id, cells: cellsOf(r.id) })) };
    const parent = n && n.parent_id ? idx.byId.get(n.parent_id) : null;
    if (parent && parent.layoutMode === "table") {
      const rows = kidsOf(idx, parent.id);
      tableRow = { tableId: parent.id, index: rows.findIndex((r) => r.id === n.id), header: rows.length ? cellsOf(rows[0].id).map((c) => c.name) : [], cells: cellsOf(n.id).map((c) => c.name) };
    }
    return {
      id: realId,
      name: n ? n.name : "Home",
      note: n ? n.note || "" : "",
      layoutMode: n ? n.layoutMode || "bullets" : "bullets",
      completedAt: n ? n.completedAt || null : null,
      modifiedAt: n ? n.modifiedAt || null : null,
      path: n ? pathOf(idx, n) : [],
      ...fileInfo(n), ...mirrorInfo(n),
      children: all.slice(0, MAX_CHILDREN).map((c) => (table ? { ...row(idx, c), cells: cellsOf(c.id).map((x) => x.name) } : row(idx, c))),
      truncated: all.length > MAX_CHILDREN ? all.length : 0,
      ...(table ? { table } : {}),
      ...(tableRow ? { tableRow } : {}),
    };
  }

  // Every list of one document in one answer, for the phone to keep: what children() says for each, the ones nearest the top
  // first. Home is its top level only. Only the document's own list has a path; the phone works out the others.
  async function whole(req, res) {
    const id = (new URL(req.url, "http://x").searchParams.get("id") || TOP).trim();
    if (id !== TOP && !ID_RE.test(id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message }); }
    const idx = ctx.getIndex(); if (!idx) return ctx.sendJson(res, 503, { error: "The outline copy isn't loaded yet. Try again in a moment." });
    const top = find(idx, id); if (top === undefined) return ctx.sendJson(res, 404, { error: "That item isn't in the server's copy of your outline. It may be new (refresh) or deleted." });
    const root = top ? top.id : TOP, lists = {}, todo = [root], seen = new Set([root]); let lines = 0, partial = false;
    for (let k = 0; k < todo.length; k++) {
      if (k && lines >= MAX_WHOLE) { partial = true; break; }
      const a = answer(idx, todo[k] === TOP ? null : idx.byId.get(todo[k])); if (k) delete a.path; lists[todo[k]] = a; lines += a.children.length; if (a.truncated) partial = true;
      if (root !== TOP) for (const c of a.children) if (c.childCount && !seen.has(c.id)) { seen.add(c.id); todo.push(c.id); }
    }
    ctx.sendJson(res, 200, { id: root, lists, lines, partial, indexTime: idx.at });
  }

  // The same lines children() would list, level by level, so the number is the one the phone page reaches
  async function branches(req, res) {
    const url = new URL(req.url, "http://x"), id = (url.searchParams.get("id") || TOP).trim(), hide = url.searchParams.get("done") === "hide";
    if (id !== TOP && !ID_RE.test(id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message }); }
    const idx = ctx.getIndex(); if (!idx) return ctx.sendJson(res, 503, { error: "The outline copy isn't loaded yet. Try again in a moment." });
    const n = find(idx, id); if (n === undefined) return ctx.sendJson(res, 404, { error: "That item isn't in the server's copy of your outline. It may be new (refresh) or deleted." });
    const top = n ? n.id : TOP, seen = new Set([top]), todo = n && n.layoutMode === "table" ? [] : [top];
    while (todo.length) for (const c of kidsOf(idx, todo.pop()).slice(0, MAX_CHILDREN)) {
      if (seen.has(c.id) || (hide && c.completedAt) || !(idx.kids.get(srcOf(idx, c.id)) || []).length) continue;
      seen.add(c.id); if (c.layoutMode !== "table") todo.push(c.id);
    }
    ctx.sendJson(res, 200, { id: top, branches: seen.size - 1 });
  }

  // versions of the lines you mark (versions.js): snapshot files next to the board, never written to WorkFlowy
  // settings (settings.js): on/off and how long every version is kept, shared by every browser
  const fs = require("fs"), path = require("path");
  const settings = require("./settings.js")(ctx);
  const versions = require("./versions.js")(ctx, { settings: settings.get });
  // the note editor popup's CodeMirror (vendor/codemirror.js), fetched the first time the popup opens; its address
  // carries a build number (CM_BUILD in src/autocolumns.js), so it can be kept for a week
  let cmFile = null;
  function codemirror(req, res) {
    try { if (!cmFile) cmFile = fs.readFileSync(path.join(__dirname, "vendor", "codemirror.js")); }
    catch (e) { return ctx.sendJson(res, 404, { error: "vendor/codemirror.js is missing" }); }
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "private, max-age=604800", "X-Content-Type-Options": "nosniff", "Content-Length": cmFile.length });
    res.end(cmFile);
  }
  return { routes: [{ method: "GET", path: "/docview/children", handler: children }, { method: "GET", path: "/docview/whole", handler: whole }, { method: "GET", path: "/docview/branches", handler: branches }, { method: "GET", path: "/docview/cm", handler: codemirror }, ...settings.routes, ...versions.routes, ...require("./info.js")(ctx).routes] };
};
