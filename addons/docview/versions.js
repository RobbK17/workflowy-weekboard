/* Document view: versions of the lines you mark ("Track versions").

   Every few minutes (15 by default) the board's server looks at each marked line in its copy of your outline. When the
   line or anything under it changed since its newest version, it saves a new version: a JSON file in
   snapshots/<line id>/<time>.json, in the same format as workflowy_version.py ("workflowy-node-snapshot", version 1),
   so that script can diff (or restore) these files and its own snapshots show up here too.

   - To catch edits made in WorkFlowy itself, the check asks for a fresh copy of the outline when the server's copy is
     older than the check interval (WorkFlowy allows one export a minute; this asks at most once per check).
   - Nothing here writes to WorkFlowy. Versions are read-only copies; WorkFlowy stays the source of truth.
   - Old versions are thinned out: all from the last 2 days (Settings > Document view: 2, 3, 5, 7 or 10), then the newest of each day for 30 days, then the newest of
     each week. Only this add-on's own version files are removed (names like 20261216T151500Z.json).

   - Versions are readable copies, so the files are readable only by the account that runs the board (0600, folders 0700).
   - A line encrypted after it was saved is still readable in its older versions. "Remove the old text" (POST
     /docview/versions/scrub) replaces it there; nothing is removed until you ask.

   Settings (environment): DOCVIEW_SNAPSHOT_DIR (default: the board folder's "snapshots"), DOCVIEW_VERSION_MINUTES
   (default 15; 0 turns the automatic check off). With Document view turned off in Settings, the check saves nothing. */
"use strict";
const fs = require("fs");
const path = require("path");

const FORMAT = "workflowy-node-snapshot", VERSION = 1;
const FILE_RE = /^\d{8}T\d{6}Z(?:-\d+)?\.json$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DAY = 24 * 3600 * 1000;

module.exports = (ctx, opts = {}) => {
  const dir = path.resolve(opts.dir || process.env.DOCVIEW_SNAPSHOT_DIR || path.join(__dirname, "..", "..", "snapshots"));
  const minutes = Number(process.env.DOCVIEW_VERSION_MINUTES !== undefined ? process.env.DOCVIEW_VERSION_MINUTES : 15);
  const markedFile = path.join(dir, "marked.json");
  const settings = opts.settings || (() => ({ enabled: true, keepAllDays: 2 }));
  const keepAll = () => (Number(settings().keepAllDays) || 2) * DAY;

  /* ---------- marked lines ---------- */
  const readJson = ctx.readFileJson || ((f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } });      // the board keeps a damaged file as .bad
  function readMarked() { const d = readJson(markedFile); return d && d.nodes && typeof d.nodes === "object" ? d : { nodes: {} }; }
  // Owner-only files, written whole and then renamed. The mode is set again in case a leftover .tmp file had another one.
  function writePrivate(file, data) {
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
    fs.chmodSync(tmp, 0o600);
    fs.renameSync(tmp, file);
  }
  const makeDir = (d) => fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  function writeMarked(d) { makeDir(dir); writePrivate(markedFile, d); }
  // the folders of saved versions, one per line id
  function savedIds() { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && ID_RE.test(d.name)).map((d) => d.name); } catch (e) { return []; } }

  /* ---------- snapshots from the server's copy, in workflowy_version.py's format ---------- */
  const kidsOf = (idx, id) => (idx.kids.get(id) || []).slice().sort((a, b) => a.priority - b.priority);
  const iso = (t) => (t ? new Date(t > 1e12 ? t : t * 1000).toISOString() : null);
  function nodeOut(n) {
    return {
      id: n.id, name: n.name || "", note: n.note || null, parent_id: n.parent_id || null, priority: n.priority || 0,
      completed: !!n.completedAt, data: { layoutMode: n.layoutMode || "bullets" }, modifiedAt: n.modifiedAt || null, completedAt: n.completedAt || null,
    };
  }
  function treeOf(idx, id) {
    const top = idx.byId.get(id); if (!top) return null;
    const seen = new Set();
    const build = (n) => {
      seen.add(n.id);
      const out = nodeOut(n);
      out.children = kidsOf(idx, n.id).filter((c) => !seen.has(c.id)).map(build);       // mirrors can make lists loop
      return out;
    };
    return build(top);
  }
  const count = (t) => 1 + (t.children || []).reduce((s, c) => s + count(c), 0);
  const nodeDir = (id) => path.join(dir, id);
  function list(id) {
    let names = [];
    try { names = fs.readdirSync(nodeDir(id)).filter((f) => FILE_RE.test(f)); } catch (e) { return []; }
    // oldest first: by the UTC time in the name, then by the -2, -3 … added when two were saved in the same second
    const key = (f) => { const m = /^(\d{8}T\d{6}Z)(?:-(\d+))?\.json$/.exec(f); return [m[1], m[2] ? Number(m[2]) : 1]; };
    return names.sort((a, b) => { const x = key(a), y = key(b); return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]; });
  }
  function readSnap(id, file) {
    if (!FILE_RE.test(file)) throw Object.assign(new Error("not a version file"), { status: 400 });
    const s = JSON.parse(fs.readFileSync(path.join(nodeDir(id), file), "utf8"));
    if (!s || s.format !== FORMAT || s.version !== VERSION || !s.root || s.root_id !== s.root.id) throw Object.assign(new Error("not a version file"), { status: 400 });
    return s;
  }
  const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const timeOf = (file) => { const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/.exec(file); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0; };

  // Save a version of `id` if the list of changes since the newest one has anything in it (WorkFlowy's own numbers and times don't count). Returns the file name, or null when nothing changed.
  function snapshot(id) {
    const idx = ctx.getIndex(); if (!idx) return null;
    const tree = treeOf(idx, id); if (!tree) return null;
    const snap = { format: FORMAT, version: VERSION, captured_at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), root_id: id, root: tree };
    const have = list(id);
    if (have.length) { try { if (!diff(readSnap(id, have[have.length - 1]).root, tree).length) return null; } catch (e) { /* unreadable: write a new one */ } }
    makeDir(nodeDir(id));
    const base = stamp(new Date());
    let file = base + ".json";
    for (let k = 2; fs.existsSync(path.join(nodeDir(id), file)); k++) file = `${base}-${k}.json`;
    writePrivate(path.join(nodeDir(id), file), snap);
    thin(id);
    return file;
  }

  // All from the last 2 days (or the number set in Settings); then the newest of each day up to 30 days; then the newest of each week.
  function thin(id) {
    const now = Date.now(), keep = new Set(), seen = new Set();
    const files = list(id).reverse();                       // newest first
    for (const f of files) {
      const t = timeOf(f), age = now - t;
      if (age < keepAll()) { keep.add(f); continue; }
      const bucket = age < 30 * DAY ? "d" + Math.floor(t / DAY) : "w" + Math.floor((t / DAY + 3) / 7);
      if (!seen.has(bucket)) { seen.add(bucket); keep.add(f); }
    }
    for (const f of files) if (!keep.has(f)) { try { fs.unlinkSync(path.join(nodeDir(id), f)); } catch (e) { /* gone already */ } }
  }

  // Files saved before 1.7.14 could be read by other accounts on this computer: close them. Only this add-on's own files.
  function tighten() {
    const set = (p, mode) => { try { fs.chmodSync(p, mode); } catch (e) { /* not there, or not ours */ } };
    set(markedFile, 0o600);
    for (const id of savedIds()) { const files = list(id); if (!files.length) continue; set(nodeDir(id), 0o700); for (const f of files) set(path.join(nodeDir(id), f), 0o600); }
  }
  tighten();

  /* ---------- text that was encrypted after it was saved ----------
     A field (name or note) of an older version is "exposed" when the line has encrypted text now that this version didn't
     have, and the version holds words that aren't readable in the line now. "Now" is the board's copy of the outline, or
     the newest version that has the line when it is gone from the outline. */
  const TOKEN_RE = /wbenc1\.[A-Za-z0-9_-]{59,}/g;
  const REMOVED = "🔒 (text removed: this was encrypted later)";
  const tokensOf = (s) => String(s || "").match(TOKEN_RE) || [];
  const wordsOf = (s) => plain(String(s || "").replace(TOKEN_RE, " ")).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  function isExposed(old, now) {
    if (!old || old === REMOVED) return false;
    const had = new Set(tokensOf(old));
    if (!tokensOf(now).some((t) => !had.has(t))) return false;
    const readable = new Set(wordsOf(now));
    return wordsOf(old).some((w) => !readable.has(w));
  }
  // The exposed fields in one line's saved versions: [{ file, snap, hits: [{ node, field }] }]. read(id, file) gives a parsed version.
  function findExposed(id, read) {
    const idx = ctx.getIndex(), newest = new Map(), out = [];
    for (const file of list(id).reverse()) {
      let snap; try { snap = read(id, file); } catch (e) { continue; }
      const hits = [];
      const walk = (n) => {
        if (!newest.has(n.id)) newest.set(n.id, (idx && idx.byId.get(n.id)) || { name: n.name, note: n.note });
        const now = newest.get(n.id);
        for (const field of ["name", "note"]) if (isExposed(n[field], now[field])) hits.push({ node: n, field });
        for (const c of n.children || []) walk(c);
      };
      walk(snap.root);
      if (hits.length) out.push({ file, snap, hits });
    }
    return out;
  }
  // Replaces the exposed text in every saved version (or only counts it). Permanent: the old text isn't kept anywhere here.
  function scrub(countOnly) {
    const lines = new Set(); let versions = 0, failed = 0;
    for (const id of savedIds()) {
      for (const { file, snap, hits } of findExposed(id, readSnap)) {
        if (!countOnly) {
          for (const h of hits) h.node[h.field] = REMOVED;
          try { writePrivate(path.join(nodeDir(id), file), snap); } catch (e) { failed++; continue; }
        }
        versions++; for (const h of hits) lines.add(h.node.id);
      }
    }
    if (!countOnly) {
      snapCache.clear(); diffCache.clear();
      const d = readMarked(), idx = ctx.getIndex(); let changed = false;      // the list of tracked lines keeps their names too
      for (const [id, m] of Object.entries(d.nodes)) {
        const n = idx && idx.byId.get(id);
        if (n && m && isExposed(m.name, n.name)) { m.name = plain(n.name.replace(TOKEN_RE, "🔒")).slice(0, 120); changed = true; }
      }
      if (changed) { try { writeMarked(d); } catch (e) { failed++; } }
    }
    return { lines: lines.size, versions, failed };
  }

  /* ---------- the check every few minutes ---------- */
  let running = false, lastCheck = 0, lastResult = "", lastError = "";      // lastError: why the last check couldn't save a version (shown in the Details pane)
  async function check() {
    const marked = Object.keys(readMarked().nodes);
    if (!settings().enabled) { lastResult = "Document view is turned off in Settings"; return; }
    if (!marked.length || running) return;
    running = true;
    try {
      const idx0 = ctx.getIndex();
      const stale = !idx0 || Date.now() - idx0.at > Math.max(1, minutes) * 60 * 1000 - 30 * 1000;
      try { await ctx.ensureIndex(stale); } catch (e) { lastResult = "couldn't read the outline: " + e.message; return; }
      let saved = 0, failed = "";
      for (const id of marked) { try { if (snapshot(id)) saved++; } catch (e) { failed = e.message; console.error("Document view: couldn't save a version of " + id + ":", e.message); } }
      lastError = failed; lastCheck = Date.now(); lastResult = (saved ? `saved ${saved} new version${saved === 1 ? "" : "s"}` : failed ? "" : "no changes") + (failed ? (saved ? "; " : "") + "couldn't save a version: " + failed : "");
    } finally { running = false; }
  }
  if (minutes > 0) setInterval(() => { check().catch(() => {}); }, minutes * 60 * 1000).unref();

  /* ---------- what changed between two versions (the script's diff, as data) ---------- */
  function indexSnap(root) {
    const info = new Map();
    const add = (n, parent, i) => { info.set(n.id, { node: n, parent, index: i }); (n.children || []).forEach((c, k) => add(c, n.id, k)); };
    add(root, null, 0);
    return info;
  }
  const plain = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").trim();
  function missingUnder(n, other) { let c = 0; for (const k of n.children || []) c += (other.has(k.id) ? 0 : 1) + missingUnder(k, other); return c; }
  function diff(oldRoot, newRoot) {
    const A = indexSnap(oldRoot), B = indexSnap(newRoot), out = [];
    const kids = (info) => { const m = new Map(); for (const [id, x] of info) m.set(id, (x.node.children || []).map((c) => c.id)); return m; };
    const ka = kids(A), kb = kids(B);
    // Each line's place among the lines a parent has in both versions, worked out once per parent (a long list has many lines to look up).
    const placed = new Map();
    const places = (parent) => {
      let p = placed.get(parent);
      if (!p) {
        const os = ka.get(parent) || [], ns = kb.get(parent) || [], oset = new Set(os), nset = new Set(ns);
        const rank = (ids, inBoth) => new Map(ids.filter((c) => inBoth.has(c)).map((c, i) => [c, i]));
        placed.set(parent, (p = { before: rank(os, nset), after: rank(ns, oset) }));
      }
      return p;
    };
    const nm = (info, id) => (id && info.has(id) ? plain(info.get(id).node.name) : null);
    const walkNew = (n, parent) => {
      const o = A.get(n.id);
      if (o) {
        const on = o.node;
        if ((on.name || "") !== (n.name || "")) out.push({ kind: "renamed", id: n.id, from: plain(on.name), to: plain(n.name) });
        if ((on.note || "") !== (n.note || "")) out.push({ kind: "note", id: n.id, name: plain(n.name) });
        if (!!on.completed !== !!n.completed) out.push({ kind: n.completed ? "completed" : "uncompleted", id: n.id, name: plain(n.name) });
        const ol = (on.data && on.data.layoutMode) || "bullets", nl = (n.data && n.data.layoutMode) || "bullets";
        if (ol !== nl) out.push({ kind: "type", id: n.id, name: plain(n.name), from: ol, to: nl });
        if (n.id !== newRoot.id) {
          if (o.parent !== parent) out.push({ kind: "moved", id: n.id, name: plain(n.name), fromParent: nm(A, o.parent), toParent: nm(B, parent) });
          else {
            const p = places(parent);
            if (p.before.get(n.id) !== p.after.get(n.id)) out.push({ kind: "reordered", id: n.id, name: plain(n.name), parent: nm(B, parent) });
          }
        }
      } else if (parent === null || A.has(parent)) {
        out.push({ kind: "added", id: n.id, name: plain(n.name), parent: nm(B, parent), inside: missingUnder(n, A) });
      }
      for (const c of n.children || []) walkNew(c, n.id);
    };
    const walkOld = (n, parent) => {
      if (!B.has(n.id) && (parent === null || B.has(parent))) out.push({ kind: "deleted", id: n.id, name: plain(n.name), parent: nm(B, parent) || nm(A, parent), inside: missingUnder(n, B) });
      for (const c of n.children || []) walkOld(c, n.id);
    };
    walkNew(newRoot, null);
    walkOld(oldRoot, null);
    return out;
  }
  const diffCache = new Map();                              // "id|a|b|within" -> changes (version files never change)
  const snapCache = new Map();                              // "id|file" -> parsed version (a few, newest used)
  function snapOf(id, file) {
    const k = id + "|" + file;
    if (!snapCache.has(k)) { if (snapCache.size > 40) snapCache.delete(snapCache.keys().next().value); snapCache.set(k, readSnap(id, file)); }
    return snapCache.get(k);
  }
  // the ids of `within` and everything under it, in one tree (empty when it isn't there)
  function subtreeIds(root, within) {
    const out = new Set();
    const find = (n) => { if (n.id === within) return n; for (const c of n.children || []) { const f = find(c); if (f) return f; } return null; };
    const add = (n) => { out.add(n.id); for (const c of n.children || []) add(c); };
    const top = find(root); if (top) add(top);
    return out;
  }
  // the changes between two trees, only those inside `within` (in either tree) when it is given
  function diffWithin(oldRoot, newRoot, within) {
    const all = diff(oldRoot, newRoot);
    if (!within) return all;
    const ids = new Set([...subtreeIds(oldRoot, within), ...subtreeIds(newRoot, within)]);
    return all.filter((x) => ids.has(x.id));
  }
  function diffFiles(id, a, b, within) {
    const k = id + "|" + a + "|" + b + "|" + (within || "");
    if (!diffCache.has(k)) { if (diffCache.size > 500) diffCache.clear(); diffCache.set(k, diffWithin(snapOf(id, a).root, snapOf(id, b).root, within)); }
    return diffCache.get(k);
  }
  // A line inside a tracked branch: the nearest tracked line above it (from the server's copy of the outline).
  function coveredBy(id) {
    const marked = readMarked().nodes, idx = ctx.getIndex();
    if (!idx) return null;
    let n = idx.byId.get(id);
    for (let guard = 0; n && n.parent_id && guard < 200; guard++) {
      n = idx.byId.get(n.parent_id);
      if (n && marked[n.id]) return { id: n.id, name: plain(n.name) };
    }
    return null;
  }

  /* ---------- routes ---------- */
  const q = (req) => new URL(req.url, "http://x").searchParams;
  const badId = (id) => !id || !ID_RE.test(id);

  // GET /docview/versions?id=…  ->  { tracked, versions: [{ file, at, lines, changes }] (newest first), check: { minutes, last, result, error } }
  //   A line that isn't tracked itself but sits inside a tracked branch gets that branch's versions, counting only the
  //   changes inside the line's own branch:  { tracked: false, coveredBy: { id, name }, versions: [{ …, changes, present }] }
  async function versions(req, res) {
    const id = q(req).get("id");
    if (badId(id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    const tracked = !!readMarked().nodes[id];
    const own = list(id);
    let from = id, within = null, cover = null;
    if (!tracked) {
      try { await ctx.ensureIndex(false); } catch (e) { /* use what we have */ }
      cover = coveredBy(id);
      if (cover) { from = cover.id; within = id; }
    }
    const files = within ? list(from) : own;
    const out = files.map((f, k) => {
      let lines = null, changes = null, captured = null, present = true;
      try {
        const s = snapOf(from, f); captured = s.captured_at;
        if (within) { const ids = subtreeIds(s.root, within); present = ids.size > 0; lines = ids.size || null; } else lines = count(s.root);
        if (k > 0) changes = diffFiles(from, files[k - 1], f, within).length;
      } catch (e) { /* skip */ }
      return { file: f, at: captured || new Date(timeOf(f)).toISOString(), lines, changes, present };
    }).reverse();
    ctx.sendJson(res, 200, { tracked, coveredBy: cover, versions: out, ownVersions: within ? own.length : undefined, exposed: findExposed(from, snapOf).length, check: { minutes, last: lastCheck || null, result: lastResult, error: lastError, keepAllDays: settings().keepAllDays }, dir });
  }
  // POST /docview/versions/track { id, on, name }  ->  turns tracking on (and saves a first version) or off
  async function track(req, res) {
    let b; try { b = JSON.parse((await ctx.readBody(req, 4096)).toString() || "{}"); } catch (e) { return ctx.sendJson(res, 400, { error: "bad request" }); }
    if (badId(b.id)) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    const d = readMarked();
    let saved = null;
    if (b.on) {
      try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, 502, { error: e.message }); }
      const idx = ctx.getIndex();
      if (!idx || !idx.byId.get(b.id)) return ctx.sendJson(res, 404, { error: "That line isn't in the server's copy of your outline yet. Refresh (↻) and try again." });
      d.nodes[b.id] = { name: plain(b.name || idx.byId.get(b.id).name).slice(0, 120), since: new Date().toISOString() };
      try { writeMarked(d); saved = snapshot(b.id); } catch (e) { return ctx.sendJson(res, 500, { error: "couldn't write to " + dir + ": " + e.message }); }
    } else {
      delete d.nodes[b.id];
      try { writeMarked(d); } catch (e) { return ctx.sendJson(res, 500, { error: "couldn't write to " + dir + ": " + e.message }); }
    }
    ctx.sendJson(res, 200, { tracked: !!b.on, saved });
  }
  // GET /docview/versions/diff?id=…&a=<file>&b=<file|now>  ->  { changes: [...] }
  //   &in=<line id>: only the changes inside that line's branch (for a line inside a tracked branch)
  async function changes(req, res) {
    const p = q(req), id = p.get("id"), a = p.get("a"), b = p.get("b") || "now", within = p.get("in") || null;
    if (badId(id) || (within && badId(within))) return ctx.sendJson(res, 400, { error: "that isn't a node id" });
    try {
      let list;
      if (b === "now") {
        try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, 502, { error: e.message }); }
        const idx = ctx.getIndex(), now = idx && treeOf(idx, id);
        if (!now) return ctx.sendJson(res, 404, { error: "That line isn't in the server's copy of your outline any more." });
        list = diffWithin(snapOf(id, a).root, now, within);
      } else list = diffFiles(id, a, b, within);
      ctx.sendJson(res, 200, { changes: list });
    } catch (e) { ctx.sendJson(res, e.status || (e.code === "ENOENT" ? 404 : 500), { error: e.code === "ENOENT" ? "That version file isn't there any more." : e.message }); }
  }
  // POST /docview/versions/scrub { count: true }  ->  { lines, versions, failed }: how much text encrypted since is still readable
  // POST /docview/versions/scrub { confirm: true }  ->  the same, after replacing it in every saved version (can't be undone)
  async function scrubRoute(req, res) {
    let b; try { b = JSON.parse((await ctx.readBody(req, 4096)).toString() || "{}"); } catch (e) { return ctx.sendJson(res, 400, { error: "bad request" }); }
    if (!b || (b.count !== true) === (b.confirm !== true)) return ctx.sendJson(res, 400, { error: "send count or confirm" });
    try { await ctx.ensureIndex(false); } catch (e) { return ctx.sendJson(res, 502, { error: e.message }); }
    ctx.sendJson(res, 200, scrub(b.count === true));
  }
  // POST /docview/versions/check  ->  run the check now (also used by the tests)
  async function checkNow(req, res) { await check(); ctx.sendJson(res, 200, { last: lastCheck || null, result: lastResult }); }

  return {
    routes: [
      { method: "GET", path: "/docview/versions", handler: versions },
      { method: "POST", path: "/docview/versions/track", handler: track },
      { method: "GET", path: "/docview/versions/diff", handler: changes },
      { method: "POST", path: "/docview/versions/check", handler: checkNow },
      { method: "POST", path: "/docview/versions/scrub", handler: scrubRoute },
    ],
    check, snapshot, diff, dir,
  };
};
