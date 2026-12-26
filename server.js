// WorkFlowy week board: tiny proxy that keeps your API key off the browser.
// Run:  DEPLOY_MODE=local WORKFLOWY_API_KEY=your_key node server.js   (Node 18+)
// Open: http://localhost:3000
// DEPLOY_MODE is required: local, vps or fly (see docs/SETUP.md).

const pages = (() => {                                    // puts the pieces in web/ into the pages
  try { return require("./web/pages.js"); }
  catch (e) { console.error("The web folder is missing next to server.js. Since 1.6.24 it holds parts of the board: copy it here too, then start again."); process.exit(1); }
})();
const VERSION = "1.6.32";

const http = require("http");
const https = require("https");
const net = require("net");
const dns = require("dns");
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
// The name of the old per-day notes bullet (retired: new all-day notes are "!alld" bullets). Only used to read days that still have one,
// and to keep it out of task scans. Set NOTES_NAME only if you once renamed that bullet.
const NOTES_NAME = (process.env.NOTES_NAME || "").trim() || "WB-Notes";
// An old all-day notes bullet (named by NOTES_NAME, and "WB-Notes") is skipped when scanning for tasks. Checklists ("!list") and all-day notes ("!alld") are skipped too.
const skipsAsNotes = (rawName) => { const t = stripHtml(String(rawName || "")).trim().toLowerCase(); return t === NOTES_NAME.toLowerCase() || t === "wb-notes" || /(^|\s)!(?:list|alld[1-9]?)(?=$|[\s.,;!?)])/i.test(t); };
const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------- Where is this running? (a required choice, there is no default) ----------
   local  this computer only: reachable only from http://localhost, no login.
   vps    your own server behind Caddy (or nginx): HTTPS is done by the proxy, a password login is required.
   fly    Fly.io: HTTPS is done by Fly, a password login is required.
   Anything other than "local" is reachable from other machines, so it refuses to start without a password and
   the https:// address you'll use. */
const MODES = {
  local: "this computer only (http://localhost, no login; nothing else on the network can reach it)",
  vps: "your own server behind Caddy or nginx (HTTPS from the proxy, password login required)",
  fly: "Fly.io (HTTPS from Fly, password login required)",
};
const MODE = (process.env.DEPLOY_MODE || "").trim().toLowerCase();
if (!MODES[MODE]) {
  console.error(`
Choose where you are running the Workflowy Week Board by setting DEPLOY_MODE to one of:

  local   ${MODES.local}
  vps     ${MODES.vps}
  fly     ${MODES.fly}

${process.env.DEPLOY_MODE ? `"${process.env.DEPLOY_MODE}" is not one of them.\n\n` : ""}Examples:
  Mac/Linux:   DEPLOY_MODE=local WORKFLOWY_API_KEY=your_key node server.js
  Windows cmd: set DEPLOY_MODE=local   (then set WORKFLOWY_API_KEY=..., then node server.js)
  PowerShell:  $env:DEPLOY_MODE="local"

vps and fly also need BOARD_PASSWORD and PUBLIC_URL. See "Choose how to run it" in docs/SETUP.md.
`);
  process.exit(1);
}
const REMOTE = MODE !== "local";

/* ---------- Another place for the outline (STORAGE_MODULE) ----------
   Not set, as for nearly everyone: the outline is your WorkFlowy account and nothing here runs. Set, it names a JavaScript file that keeps
   the outline somewhere else and answers WorkFlowy's API calls itself. Only in local mode. What such a file must do: docs/STORAGE.md. */
const STORE = loadStorage((process.env.STORAGE_MODULE || "").trim());
function loadStorage(file) {
  if (!file) return null;
  const fail = (why) => { console.error(`STORAGE_MODULE (${file}): ${why} See docs/STORAGE.md.`); process.exit(1); };
  if (REMOTE) fail("another storage only works with DEPLOY_MODE=local.");
  let s;
  try {
    const mod = require(path.resolve(__dirname, file));
    if (typeof mod.start !== "function") fail("it has no start function.");
    s = mod.start({ port: PORT });
  } catch (e) { fail(`it couldn't be started (${e.message}).`); }
  // no address or key: stop here, so the board never falls back to workflowy.com with somebody else's outline
  if (!s || !/^https?:\/\/./.test(s.base || "") || typeof s.key !== "string" || !s.key) fail("start() must give back base (an http address) and key.");
  if (!/^[a-z][a-z0-9-]{0,30}$/.test(s.name || "")) fail("start() must give back a name in small letters.");
  let stopped = false;
  const stop = () => { if (stopped) return; stopped = true; try { if (s.stop) s.stop(); } catch (e) { console.error("The storage couldn't stop cleanly:", e.message); } };
  process.on("exit", stop);
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(sig, () => { stop(); process.exit(0); });
  process.on("message", (m) => { if (m === "quit") { stop(); process.exit(0); } });     // a program that started the board can ask it to stop
  return s;
}
const KEY = STORE ? STORE.key : process.env.WORKFLOWY_API_KEY;
const BASE = (STORE ? STORE.base : process.env.WORKFLOWY_BASE_URL || "https://workflowy.com/api/v1").replace(/\/$/, "");

if (!KEY) {
  console.error("Set WORKFLOWY_API_KEY first (get one at https://workflowy.com/api-key).");
  process.exit(1);
}

const BOARD_PASSWORD = process.env.BOARD_PASSWORD || "";
const SESSION_DAYS = Number(process.env.SESSION_DAYS) > 0 ? Number(process.env.SESSION_DAYS) : 7;
let PUBLIC = null;                    // the https address you visit (remote modes)
const isLoopback = (h) => ["127.0.0.1", "localhost", "::1", "[::1]"].includes(h);
if (REMOTE) {
  const problems = [];
  if (BOARD_PASSWORD.length < 12) problems.push("BOARD_PASSWORD must be set, to a password of at least 12 characters.");
  try {
    PUBLIC = new URL(process.env.PUBLIC_URL || "");
    if (PUBLIC.protocol !== "https:") throw new Error("not https");
  } catch (e) {
    problems.push("PUBLIC_URL must be the https:// address you will visit, for example https://board.example.com");
  }
  if (problems.length) {
    console.error(`DEPLOY_MODE=${MODE} is reachable from other machines, so it needs:\n  - ${problems.join("\n  - ")}`);
    process.exit(1);
  }
} else if (process.env.HOST && !isLoopback(process.env.HOST)) {
  console.error("DEPLOY_MODE=local only listens on this computer, so HOST must be 127.0.0.1 or unset. Use DEPLOY_MODE=vps or fly to be reachable from elsewhere.");
  process.exit(1);
}
// local: always this computer. vps: this machine (Caddy talks to it locally). fly: all interfaces (Fly's proxy needs that).
// ASSUME_HTTPS=1: for a proxy on this same computer that doesn't send X-Forwarded-Proto (for example `tailscale serve`). Only honoured while the board listens on this computer alone.
const HOST = REMOTE ? (process.env.HOST || (MODE === "fly" ? "0.0.0.0" : "127.0.0.1")) : "127.0.0.1";
const ASSUME_HTTPS = process.env.ASSUME_HTTPS === "1" && REMOTE && isLoopback(HOST);

// Only the node endpoints the board needs. The browser never gets the full export: search runs here (see below).
// Ids are letters, digits, "-" and "_" only (no slashes, dots or %-escapes), so a path can't be bent toward another endpoint.
const ALLOWED = /^\/api\/v1\/nodes(\/[A-Za-z0-9_-]{1,64}(\/(move|complete|uncomplete|mirror))?)?$/;
const ALLOWED_METHODS = ["GET", "POST", "DELETE"];
const MAX_BODY = 1024 * 1024;                  // largest request body the board may send through (1 MB)
const UPSTREAM_TIMEOUT_MS = 30 * 1000;         // give up on WorkFlowy after 30 seconds
const EXPORT_TIMEOUT_MS = 120 * 1000;          // the full export can be big, so it gets longer

/* ---------- Search index (lives only in this server's memory) ----------
   The whole outline is downloaded once through WorkFlowy's export, kept here, and searched here. The browser only
   ever receives the page of matches it asks for, and the one item it opens.
   - WorkFlowy limits the export to one request a minute, so a refresh is never made sooner than that.
   - The copy is re-downloaded when it is older than INDEX_MAX_AGE_MS and someone searches.
   - The copy is thrown away after IDLE_PURGE_MINUTES without a search (0 = never), so nothing sits in memory
     while you aren't using it. The next search downloads it again.
   - Edits that pass through this server (from the board or the item editor) are applied to the copy as they happen. */
const IDLE_PURGE_MINUTES = process.env.IDLE_PURGE_MINUTES === undefined ? 10 : Number(process.env.IDLE_PURGE_MINUTES);
const INDEX_MAX_AGE_MS = 5 * 60 * 1000;
const REFRESH_MIN_GAP_MS = STORE && Number.isFinite(STORE.refreshGapMs) ? STORE.refreshGapMs : 60 * 1000;
const ITEM_DEPTH = 12;

let idx = null;            // { byId: Map, kids: Map(parentId -> [nodes]), at }
let lastAttemptAt = 0;     // failed attempts count too, so a 429 isn't retried on every search
let lastError = null;      // why the last download failed (given back while a retry would be too soon)
let lastUse = Date.now();
let loading = null;

// Encrypted text from the Encryption add-on ("wbenc1." + letters, digits, "-", "_"). Anything that leaves this server as a
// message (push reminders) shows a lock instead, so an encrypted value is never sent to a push service as a long string.
const maskTokens = (s) => String(s).replace(/wbenc1\.[A-Za-z0-9_-]{59,}/g, "🔒");

function stripHtml(s) {
  if (!s) return "";
  if (!/[<&]/.test(s)) return s;
  return s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

/* Text on its way to WorkFlowy. It keeps names and notes as HTML, and a "<" that isn't one of its own tags makes the whole name or note
   show as empty, so such a "<" goes out as &lt; whoever wrote it. Creating a line also decodes the name once (changing one doesn't, and
   notes never are), so a new line's name gets its entities escaped once more (not for a storage that keeps a new name as it comes: plainNames).
   storedBody: what WorkFlowy will hold; sentBody: what to send. */
const LONE_LT = /<(?!\/?(?:a|b|i|u|s|em|strong|del|mark|code|span|time|mention|br|sub|sup)(?:\s(?:"[^"<]*"|'[^'<]*'|[^"'<>])*)?\/?>)/gi;
function storedBody(body) {
  if (!body || typeof body !== "object") return body;
  const out = { ...body };
  for (const f of ["name", "note"]) if (typeof out[f] === "string") out[f] = out[f].replace(LONE_LT, "&lt;");
  return out;
}
function sentBody(method, p, body) {
  const out = storedBody(body);
  if (!(STORE && STORE.plainNames) && method === "POST" && /^\/nodes\/?$/.test(p) && out && typeof out.name === "string") out.name = out.name.replace(/&(?=(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);)/gi, "&amp;");
  return out;
}

// The top level of the outline has no parent node; it is kept under the key "None", the same word the WorkFlowy API uses for it.
const TOP = "None";
function addToKids(index, parentId, node) {
  const key = parentId || TOP;
  let list = index.kids.get(key);
  if (!list) index.kids.set(key, (list = []));
  // Insert in priority order so the list stays sorted
  const p = node.priority;
  let i = 0;
  while (i < list.length && list[i].priority < p) i++;
  list.splice(i, 0, node);
}

function makeNode(r) {
  const name = r.name || "", note = r.note || "";
  return {
    id: r.id, parent_id: r.parent_id && r.parent_id !== TOP ? r.parent_id : null, priority: r.priority || 0,
    name, note, lname: stripHtml(name).toLowerCase(), lnote: note ? stripHtml(note).toLowerCase() : "",
    layoutMode: (r.data && r.data.layoutMode) || "bullets",
    completedAt: r.completedAt || null, modifiedAt: r.modifiedAt || 0,
    // mirrors (WorkFlowy's data.mirror): a mirror shows another line (its origin); an origin lists its mirrors
    files: (r.data && Array.isArray(r.data.files) && r.data.files.length && r.data.files) || null,      // the standalone app's attachments (WorkFlowy sends none)
    mirrorOrigin: mirrorField(r, "origin_id"), mirrorIds: mirrorField(r, "mirror_ids"),
  };
}
function mirrorField(r, k) {
  const m = r && r.data && r.data.mirror;
  if (!m) return null;
  if (k === "origin_id") return typeof m.origin_id === "string" && m.origin_id ? m.origin_id : null;
  const l = Array.isArray(m.mirror_ids) ? m.mirror_ids.filter((x) => typeof x === "string" && x) : [];
  return l.length ? l : null;
}
// what WorkFlowy would send as data, for answers built from the copy
function nodeData(n) {
  const d = { layoutMode: n.layoutMode };
  if (n.files) d.files = n.files;
  if (n.mirrorOrigin) d.mirror = { origin_id: n.mirrorOrigin };
  else if (n.mirrorIds) d.mirror = { mirror_ids: n.mirrorIds };
  return d;
}
// a mirror's lines are its origin's (WorkFlowy lists the origin's children under a mirror)
const kidsSource = (n) => (n && n.mirrorOrigin && idx && idx.byId.has(n.mirrorOrigin) ? n.mirrorOrigin : n && n.id);

function buildIndex(list) {
  const index = { byId: new Map(), kids: new Map(), at: Date.now() };
  for (const r of list) {
    if (!r || !r.id) continue;
    const n = makeNode(r);
    index.byId.set(n.id, n);
    addToKids(index, n.parent_id, n);
  }
  for (const n of index.byId.values()) {               // a mirror's text and done state are its origin's
    const o = n.mirrorOrigin && index.byId.get(n.mirrorOrigin);
    if (o) { n.name = o.name; n.note = o.note; n.lname = o.lname; n.lnote = o.lnote; n.completedAt = o.completedAt; }
  }
  return index;
}

function fetchFailure(e) {
  const cause = e.cause ? (e.cause.code || e.cause.message || String(e.cause)) : "";
  return `${e.message}${cause ? " (" + cause + ")" : ""}`;
}

// Changes made while a download is under way may be missing from it: they are noted here and applied to the new copy too.
let journal = null;
async function downloadIndex() {
  journal = [];
  try { await downloadCopy(); } finally { journal = null; }
}
async function downloadCopy() {
  let upstream;
  lastAttemptAt = Date.now();
  try {
    upstream = await fetch(BASE + "/nodes-export", { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(EXPORT_TIMEOUT_MS) });
  } catch (e) {
    console.error(`Export request to ${BASE} failed:`, fetchFailure(e));
    const err = new Error("upstream failed: " + fetchFailure(e)); err.status = 502; throw err;
  }
  if (!upstream.ok) {
    const err = new Error(`WorkFlowy export failed (${upstream.status})${upstream.status === 429 ? ": the export is limited to once a minute, try again shortly" : ""}`);
    err.status = upstream.status; throw err;
  }
  const data = await upstream.json();
  idx = buildIndex(Array.isArray(data.nodes) ? data.nodes : []);
  const missed = journal || []; journal = null;
  for (const args of missed) { try { patchIndex(...args); } catch (e) { /* the next download has it */ } }
}

// Makes sure there is a copy to search. Returns { throttled } where throttled means a fresh copy was asked for
// (or needed) but couldn't be fetched yet, so the existing copy was used.
async function ensureIndex(wantFresh) {
  lastUse = Date.now();
  if (loading) { try { await loading; } catch (e) { if (!idx) throw e; } }
  const age = idx ? Date.now() - idx.at : Infinity;
  const tooSoon = Date.now() - lastAttemptAt < REFRESH_MIN_GAP_MS;
  if (idx && !wantFresh && age < INDEX_MAX_AGE_MS) return { throttled: false };
  if (idx && tooSoon) return { throttled: wantFresh };
  if (!idx && tooSoon && lastError) throw lastError;   // no copy and the last try just failed: don't ask WorkFlowy again within the minute
  try {
    loading = downloadIndex();
    await loading;
    lastError = null;
    return { throttled: false };
  } catch (e) {
    lastError = e;
    if (idx) return { throttled: true };          // e.g. rate limited: keep using the last copy
    throw e;
  } finally { loading = null; }
}

if (IDLE_PURGE_MINUTES > 0) {
  setInterval(() => {
    if (idx && Date.now() - lastUse > IDLE_PURGE_MINUTES * 60 * 1000) {
      idx = null;
      console.log(`Search index cleared from memory after ${IDLE_PURGE_MINUTES} minutes idle.`);
    }
  }, Math.min(30 * 1000, Math.max(500, IDLE_PURGE_MINUTES * 30 * 1000))).unref();
}

// ---- query: words (all must match), "exact phrase", -word / -"phrase" to leave matches out ----
function parseQuery(q) {
  const include = [], exclude = [];
  const re = /(-?)"([^"]*)"?|(-?)(\S+)/g;
  let m;
  while ((m = re.exec(q.toLowerCase()))) {
    const neg = (m[1] || m[3]) === "-";
    const text = (m[2] !== undefined ? m[2] : m[4]).trim();
    if (text) (neg ? exclude : include).push(text);
  }
  return { include, exclude };
}

function pathNames(n) {
  const out = [];
  let p = n.parent_id ? idx.byId.get(n.parent_id) : null;
  for (let guard = 0; p && guard < 60; guard++) {
    out.unshift(stripHtml(p.name) || "(empty)");
    p = p.parent_id ? idx.byId.get(p.parent_id) : null;
  }
  return out;
}

function noteSnippet(n, terms) {
  const plainNote = stripHtml(n.note);
  const lower = plainNote.toLowerCase();
  if (lower.length !== plainNote.length) return plainNote.slice(0, 100);
  for (const t of terms) {
    const i = lower.indexOf(t);
    if (i !== -1) {
      const start = Math.max(0, i - 30);
      return (start ? "…" : "") + plainNote.slice(start, start + 100) + (start + 100 < plainNote.length ? "…" : "");
    }
  }
  return "";
}

const wordRes = new Map();
function hasTerm(text, t, whole) {
  if (!whole) return text.includes(t);
  let re = wordRes.get(t);
  if (!re) {      // the term must not sit inside a longer word ("nature" is not in "signature")
    re = new RegExp(`(?<![\\p{L}\\p{N}_])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "u");
    if (wordRes.size > 500) wordRes.clear();
    wordRes.set(t, re);
  }
  return re.test(text);
}

// The ids of every line inside one, at any depth. A mirror's lines are its original's.
function idsInside(id) {
  const inside = new Set(), seen = new Set(), todo = [kidsSource(idx.byId.get(id))];
  while (todo.length) {
    const src = todo.pop(); if (seen.has(src)) continue; seen.add(src);
    for (const c of idx.kids.get(src) || []) { inside.add(c.id); todo.push(kidsSource(c)); }
  }
  return inside;
}

// params.whole: match whole words only (used by the assistant; the Search window keeps matching parts of words)
// params.within: only lines inside this one; the answer's "everywhere" is then how many match in the whole outline
function search(params) {
  const { include: terms, exclude } = parseQuery(params.q);
  if (!terms.length) return { terms, total: 0, hits: [], ...(params.within ? { everywhere: 0 } : {}) };
  let found = [];
  for (const n of idx.byId.values()) {
    if (!params.done && n.completedAt) continue;
    if (params.todos && n.layoutMode !== "todo") continue;
    let ok = true;
    for (const t of exclude) {
      if (hasTerm(n.lname, t, params.whole) || (params.notes && hasTerm(n.lnote, t, params.whole))) { ok = false; break; }
    }
    if (!ok) continue;
    let nameHit = true;
    for (const t of terms) {
      const a = hasTerm(n.lname, t, params.whole);
      if (!a) nameHit = false;
      if (!a && !(params.notes && hasTerm(n.lnote, t, params.whole))) { ok = false; break; }
    }
    if (ok) found.push({ n, nameHit });
  }
  const everywhere = found.length;
  if (params.within) { const inside = idsInside(params.within); found = found.filter(({ n }) => inside.has(n.id)); }
  found.sort((a, b) => (b.nameHit - a.nameHit) || (b.n.modifiedAt - a.n.modifiedAt));
  const hits = found.slice(params.offset, params.offset + params.limit).map(({ n, nameHit }) => ({
    id: n.id, name: stripHtml(n.name), path: pathNames(n),
    todo: n.layoutMode === "todo", done: !!n.completedAt, nameHit,
    ...(n.mirrorOrigin ? { mirror: true } : n.mirrorIds ? { mirrors: n.mirrorIds.length } : {}),
    snippet: nameHit ? "" : noteSnippet(n, terms),
  }));
  return { terms, total: found.length, hits, ...(params.within ? { everywhere } : {}) };
}

function sortedKids(id) {
  return (idx.kids.get(id) || []).slice().sort((a, b) => a.priority - b.priority);
}

// Mirrors can make loops: a line inside its own copy is shown without its lines. The same line in two places shows them in both.
function itemTree(n, depth, inside = new Set(), left = { n: 50000 }) {
  const src = kidsSource(n), go = depth > 1 && !inside.has(src) && left.n > 0;
  left.n--;
  if (go) inside.add(src);
  const children = go ? sortedKids(src).map((c) => itemTree(c, depth - 1, inside, left)) : [];
  if (go) inside.delete(src);
  return { id: n.id, name: n.name, note: n.note, data: nodeData(n), completedAt: n.completedAt, children };
}

// Sends a whole text answer, gzipped when the browser takes it and it is big enough to be worth it. The packing runs off the
// main thread, so the answer leaves a moment after this returns: res.answered says one is on its way.
const GZIP_MIN = 1400;
const takesGzip = (req) => String(req.headers["accept-encoding"] || "").split(",").some((x) => { const [enc, ...p] = x.toLowerCase().split(";").map((s) => s.trim()); return enc === "gzip" && !p.some((q) => /^q=0(\.0*)?$/.test(q)); });
function sendText(res, status, headers, text) {
  if (res.answered || res.headersSent) return;
  res.answered = true;
  const plain = Buffer.from(text);
  const send = (body, extra) => { if (res.destroyed) return; res.writeHead(status, { ...headers, Vary: "Accept-Encoding", ...extra, "Content-Length": body.length }); res.end(body); };
  if (!res.gzip || plain.length < GZIP_MIN) return send(plain);
  zlib.gzip(plain, { level: 5 }, (err, packed) => (err ? send(plain) : send(packed, { "Content-Encoding": "gzip" })));
}
// WorkFlowy refusing the board's key is not the visitor being signed out: a 401 would send the page to the sign-in form, which can't help.
const KEY_REFUSED = "WorkFlowy refused the board's API key (401). Check WORKFLOWY_API_KEY on the server, then restart it.";
function sendJson(res, status, obj) {                       // the board's own "signed out" answer is written by guard(), not here
  if (status === 401) { status = 502; obj = { error: KEY_REFUSED }; }
  sendText(res, status, { "Content-Type": "application/json", "Cache-Control": "no-store" }, JSON.stringify(obj));
}

/* POST /filelines { ids } -> { count, names, unknown? }: the lines that look like an attached file (the whole line is a file name),
   among these lines and everything inside them. WorkFlowy's API says nothing about files, so the name is all there is.
   For the warning before a delete: Undo brings the text back, not the file. Without a copy (it is cleared when idle) one is
   downloaded, but the answer doesn't wait longer than FILE_WAIT_MS for it. unknown: true when it couldn't look inside a line. */
const FILE_WAIT_MS = 2500;
const FILE_LINE = /^[^\\/:*?"<>|\r\n]{1,200}\.(?:pdf|docx?|dotx?|xlsx?|xlsm|xltx|csv|tsv|pptx?|potx|odt|ods|odp|rtf|txt|md|pages|numbers|key|png|jpe?g|gif|webp|bmp|tiff?|heic|svg|ico|psd|ai|mp3|m4a|wav|flac|ogg|mp4|m4v|mov|avi|mkv|webm|zip|7z|rar|gz|tar|json|xml|html?|eml|msg|ics|vsdx?|one|epub|dwg)$/i;
const looksLikeFile = (name) => FILE_LINE.test(stripHtml(name || "").replace(/(?:^|\s)[#@!][^\s.]+(?=\s|$)/g, " ").trim());
async function serveFileLines(req, res) {
  let ids;
  try { ids = JSON.parse((await readBody(req, 64 * 1024)).toString()).ids; } catch (e) { /* answered below */ }
  if (!Array.isArray(ids) || ids.length > 1000 || ids.some((x) => typeof x !== "string")) return sendJson(res, 400, { error: "ids must be a list" });
  if (!idx) await Promise.race([ensureIndex(false).catch(() => {}), new Promise((r) => setTimeout(r, FILE_WAIT_MS))]);
  const names = [], seen = new Set(), stack = idx ? ids.slice() : [], unknown = !idx || ids.some((id) => !idx.byId.has(id));
  let count = 0;
  while (stack.length) {
    const n = idx.byId.get(stack.pop());
    if (!n || seen.has(n.id)) continue;
    seen.add(n.id);
    if (n.mirrorOrigin) continue;                                    // deleting a mirror leaves the original, and its lines
    if (looksLikeFile(n.name)) { count++; if (names.length < 5) names.push(stripHtml(n.name).trim()); }
    for (const c of idx.kids.get(n.id) || []) stack.push(c.id);
  }
  sendJson(res, 200, { count, names, ...(unknown ? { unknown } : {}) });
}

/* The sidebar's widgets: POST { pins: [id, …], refresh } -> { waiting: [{ id, name, path, modified }], pins: [{ id, name, path,
   done } or { id, gone }] }. waiting: open lines with #waiting in the name or note, the longest untouched first (names keep
   their markup, the page draws them). Uses the copy it has for half an hour, so an open board doesn't make downloads. */
const WAIT_RE = /(^|\s)#waiting(?=$|[\s.,;!?)])/i, WIDGET_MAX_AGE = 30 * 60 * 1000;
const inMs = (t) => (t ? (t > 1e11 ? t : t * 1000) : 0);              // WorkFlowy counts in seconds
async function serveWidgets(req, res) {
  let b; try { b = JSON.parse((await readBody(req, 64 * 1024)).toString() || "{}"); } catch (e) { b = null; }
  if (!b || (b.pins && (!Array.isArray(b.pins) || b.pins.length > 200 || b.pins.some((x) => typeof x !== "string")))) return sendJson(res, 400, { error: "bad request" });
  try {
    if (b.refresh || !idx || Date.now() - idx.at > WIDGET_MAX_AGE) await ensureIndex(!!b.refresh); else lastUse = Date.now();
    const path = (n) => pathNames(n).slice(-2).map(maskTokens), waiting = [];
    for (const n of idx.byId.values()) if (!n.completedAt && !n.mirrorOrigin && (n.lname.includes("#waiting") || n.lnote.includes("#waiting")) && (WAIT_RE.test(n.lname) || WAIT_RE.test(n.lnote))) waiting.push(n);
    waiting.sort((x, y) => x.modifiedAt - y.modifiedAt);
    sendJson(res, 200, {
      waiting: waiting.slice(0, 100).map((n) => ({ id: n.id, name: maskTokens(n.name), path: path(n), modified: inMs(n.modifiedAt) })),
      pins: (b.pins || []).map((id) => { const n = idx.byId.get(id); return n ? { id, name: maskTokens(n.name), path: path(n), done: !!n.completedAt } : { id, gone: true }; }),
    });
  } catch (e) { sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message }); }
}

// Where a mirrored line lives: its original and every mirror, each with its path and, when it sits on a calendar day,
// that day ("2026-12-21"). Used by the board's mirror tags and Document view's Details pane.
const MON_NUM = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
function dayOfName(name) {                     // WorkFlowy names a calendar day "Dec 21, 2026"; the standalone outline "<time …>Mon, Dec 21, 2026</time>"
  const t = /<time\b[^>]*\bstartYear="(\d{4})"[^>]*\bstartMonth="(\d{1,2})"[^>]*\bstartDay="(\d{1,2})"/i.exec(String(name || ""));
  if (t && !/startHour=/i.test(t[0])) return `${t[1]}-${t[2].padStart(2, "0")}-${t[3].padStart(2, "0")}`;
  const m = stripHtml(name || "").trim().match(/^(?:[A-Z][a-z]{2}[a-z]*,? )?([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})$/);
  return m && MON_NUM[m[1]] ? `${m[3]}-${String(MON_NUM[m[1]]).padStart(2, "0")}-${m[2].padStart(2, "0")}` : "";
}
function dayNodeId(k) {                        // the calendar line for a day, when the copy has it
  for (const n of idx.byId.values()) if (dayOfName(n.name) === k) return n.id;
  return "";
}
function mirrorPlaces(n) {
  const o = idx.byId.get(n.mirrorOrigin || n.id);
  if (!o) return [];
  const ids = [...new Set([o.id, ...(o.mirrorIds || []), n.id])];
  return ids.map((id) => idx.byId.get(id)).filter(Boolean).map((x) => {
    const onKey = DAY_KEY.test(x.parent_id || "");                   // a line the board added: its parent is still the date
    const parent = onKey ? dayNodeId(x.parent_id) || x.parent_id : x.parent_id;
    const day = onKey ? x.parent_id : (idx.byId.get(x.parent_id) ? dayOfName(idx.byId.get(x.parent_id).name) : "");
    const path = idx.byId.has(parent) ? pathNames({ parent_id: parent }) : [];        // ends with the parent's name; [] = not in the copy
    return { id: x.id, role: x.id === o.id ? "original" : "mirror", self: x.id === n.id, parent_id: parent, day, path };
  });
}
// A copy whose parent is newer than the outline copy (a day page made today, say): read the parent and its parents from
// WorkFlowy (a few lines, once) and add them to the copy, so the place gets its day and path.
async function fillParents(n) {
  const o = idx.byId.get(n.mirrorOrigin || n.id);
  const rows = [o, ...((o && o.mirrorIds) || []).map((id) => idx.byId.get(id)), n].filter(Boolean);
  for (const r of rows) {
    if (DAY_KEY.test(r.parent_id || "") && !dayNodeId(r.parent_id)) {      // added by the board under "2026-12-15": find that day's line
      let real = null; try { real = await calId(r.parent_id); } catch (e) { /* leave it */ }
      if (real) { removeFromKids(r.parent_id, r); r.parent_id = real; addToKids(idx, real, r); }
    }
    let pid = r.parent_id;
    for (let hop = 0; hop < 6 && pid && !DAY_KEY.test(pid) && !idx.byId.has(pid); hop++) {
      let got; try { got = await wfGet(`/nodes/${encodeURIComponent(pid)}`); } catch (e) { break; }
      const nd = got && got.ok && got.json && (got.json.node || got.json);
      if (!nd || nd.id !== pid) break;
      const m = makeNode(nd);
      idx.byId.set(m.id, m); addToKids(idx, m.parent_id, m);
      pid = m.parent_id;
    }
  }
}
// The month calendar's dots: for each day from..to, how many tasks sit on it (open / done), and how many open tasks are
// inside its plain bullets and headings (the board adds those when Nested is on). From the outline copy, so one request
// and no WorkFlowy calls; days the board has loaded use its live counts instead.
async function serveCalCounts(url, res) {
  const from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
  if (!DAY_KEY.test(from) || !DAY_KEY.test(to) || to < from || (Date.parse(to) - Date.parse(from)) / 864e5 > 62) return sendJson(res, 400, { error: "from and to: dates, at most 62 days apart" });
  try {
    await ensureIndex(false);
    const parents = new Map();                                     // day key -> the lines that are that day (its calendar line, and the date itself for lines the board just added)
    for (const n of idx.byId.values()) { const k = dayOfName(n.name); if (k && k >= from && k <= to) { if (!parents.has(k)) parents.set(k, []); parents.get(k).push(n.id); } }
    const days = {};
    for (let k = from; k <= to; k = addDaysKey(k, 1)) {
      const c = { open: 0, done: 0, nested: 0 };
      for (const pid of [...(parents.get(k) || []), k]) {
        for (const n of idx.kids.get(pid) || []) {
          if (n.layoutMode === "todo") { if (n.completedAt) c.done++; else c.open++; continue; }
          if (!/^(bullets|h[1-3])$/.test(n.layoutMode)) continue;
          for (const t of idx.kids.get(kidsSource(n)) || []) if (t.layoutMode === "todo" && !t.completedAt) c.nested++;
        }
      }
      if (c.open || c.done || c.nested) days[k] = c;
    }
    sendJson(res, 200, { days, indexTime: idx.at });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}
// How many lines sit directly under each task, for the cards' "3 sub-items" button. From the outline copy, so a whole board
// costs one request here and none to WorkFlowy. POST { ids } -> { counts: { id: n }, missing: [ids the copy doesn't have] }.
const SUBCOUNT_MAX = 1000;
async function serveSubCounts(req, res) {
  let body; try { body = await readJson(req, 128 * 1024); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
  const ids = body.ids;
  if (!Array.isArray(ids) || ids.length > SUBCOUNT_MAX || !ids.every((x) => typeof x === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(x))) return sendJson(res, 400, { error: `ids: a list of at most ${SUBCOUNT_MAX} line ids` });
  try {
    await ensureIndex(false);
    const counts = {}, missing = [];
    for (const id of ids) {
      const n = idx.byId.get(id);
      if (n) counts[id] = (idx.kids.get(kidsSource(n)) || []).length; else missing.push(id);
    }
    sendJson(res, 200, { counts, missing, indexTime: idx.at });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}
async function serveMirrors(url, res) {
  try {
    await ensureIndex(false);
    const n = idx.byId.get(url.searchParams.get("id") || "");
    if (!n) return sendJson(res, 404, { error: "That line isn't in the server's copy of your outline yet. Try again in a minute." });
    await fillParents(n);
    sendJson(res, 200, { places: mirrorPlaces(n), indexTime: idx.at });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

async function serveSearch(url, res) {
  const p = url.searchParams;
  try {
    const { throttled } = await ensureIndex(p.get("refresh") === "1");
    const limit = Math.min(200, Math.max(1, Number(p.get("limit")) || 50));
    const offset = Math.max(0, Number(p.get("offset")) || 0), within = p.get("in") || "";
    if (within && !idx.byId.has(within)) return sendJson(res, 404, { error: "That line isn't in the server's copy of your outline. It may be new (refresh) or deleted." });
    const r = search({ within, q: p.get("q") || "", notes: p.get("notes") !== "0", done: p.get("done") !== "0", todos: p.get("todos") === "1", offset, limit });
    sendJson(res, 200, { ...r, offset, count: idx.byId.size, indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

// Tasks ticked off between two moments (epoch seconds), newest first. Used by the board's "Done" window.
const DONE_LIMIT = 1000;
const doneSeconds = (n) => (n.completedAt > 1e11 ? n.completedAt / 1000 : n.completedAt);   // tolerate milliseconds
// A mirrored task is one task: of an original and its mirrors only the first in the list counts (the original, when it is there).
function oncePerTask(list) {
  const ids = new Set(list.map((x) => x.n.id)), seen = new Set();
  return list.filter(({ n }) => {
    const o = n.mirrorOrigin; if (!o) return true;
    if (ids.has(o) || seen.has(o)) return false;
    seen.add(o); return true;
  });
}
function doneList(from, to) {
  let found = [];
  for (const n of idx.byId.values()) {
    if (!n.completedAt) continue;
    const t = doneSeconds(n);
    if (t >= from && t < to) found.push({ n, t });
  }
  found = oncePerTask(found);
  found.sort((a, b) => b.t - a.t);
  return {
    total: found.length,
    hits: found.slice(0, DONE_LIMIT).map(({ n, t }) => ({ id: n.id, name: stripHtml(n.name), path: pathNames(n), completedAt: t, todo: n.layoutMode === "todo" })),
  };
}

// Items whose name or note holds text from the Encryption add-on. Only the lock symbol leaves the server, never the encrypted text.
const ENC_LIMIT = 2000;
const ENC_RE = /wbenc1\.[A-Za-z0-9_-]{59,}/g;
function encryptedList() {
  const found = [];
  for (const n of idx.byId.values()) {
    const a = String(n.name || "").match(ENC_RE) || [], b = String(n.note || "").match(ENC_RE) || [];
    if (!a.length && !b.length) continue;
    found.push({ n, inName: a.length > 0, inNote: b.length > 0, tokens: a.length + b.length, path: pathNames(n).map(maskTokens) });
  }
  found.sort((x, y) => x.path.join(" › ").localeCompare(y.path.join(" › ")) || (x.n.priority - y.n.priority));
  const snip = (t) => { const x = maskTokens(stripHtml(t)).replace(/\s+/g, " ").trim(); return x.length > 120 ? x.slice(0, 119) + "…" : x; };
  return {
    total: found.length, tokens: found.reduce((a, f) => a + f.tokens, 0),
    hits: found.slice(0, ENC_LIMIT).map(({ n, inName, inNote, tokens, path }) => ({
      id: n.id, name: snip(n.name), note: inNote ? snip(n.note) : "", path, inName, inNote, tokens,
      todo: n.layoutMode === "todo", done: !!n.completedAt, layoutMode: n.layoutMode,
    })),
  };
}
async function serveEncrypted(url, res) {
  try {
    const { throttled } = await ensureIndex(url.searchParams.get("refresh") === "1");
    sendJson(res, 200, { ...encryptedList(), limit: ENC_LIMIT, count: idx.byId.size, indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

async function serveDone(url, res) {
  const p = url.searchParams;
  const from = Number(p.get("from")), to = Number(p.get("to"));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return sendJson(res, 400, { error: "from and to (epoch seconds) are required" });
  try {
    const { throttled } = await ensureIndex(p.get("refresh") === "1");
    sendJson(res, 200, { ...doneList(from, to), limit: DONE_LIMIT, count: idx.byId.size, indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

// Every group in the outline, for the Groups window's "Find all groups": the plain bullets and headings on each calendar
// day page that have tasks right inside them, with how many are open. The page leaves out notes bullets and checklists.
// A day page is a line whose name is a date (no time) inside a month inside a year, as WorkFlowy's calendar makes them.
const DAY_RE = /^\s*<time\b(?=[^>]*\bstartYear="(\d{4})")(?=[^>]*\bstartMonth="(\d{1,2})")(?=[^>]*\bstartDay="(\d{1,2})")(?![^>]*\bstartHour=)[^>]*>/i;
function allGroups() {
  const out = [];
  let days = 0;
  for (const n of idx.byId.values()) {
    const m = DAY_RE.exec(n.name);
    if (!m || n.layoutMode === "todo") continue;
    const month = n.parent_id && idx.byId.get(n.parent_id), year = month && month.parent_id && idx.byId.get(month.parent_id);
    if (!year || !/^\d{4}$/.test(stripHtml(year.name).trim())) continue;
    days++;
    const k = `${m[1]}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`;
    for (const b of idx.kids.get(n.id) || []) {
      if (!/^(bullets|h[1-3])$/.test(b.layoutMode)) continue;
      const todos = (idx.kids.get(kidsSource(b)) || []).filter((t) => t.layoutMode === "todo");     // a mirrored group: its origin's tasks
      if (!todos.length) continue;
      out.push({ id: b.id, k, name: b.name, priority: b.priority, data: { layoutMode: b.layoutMode }, open: todos.filter((t) => !t.completedAt).length, total: todos.length });
    }
  }
  return { groups: out, days };
}
async function serveAllGroups(url, res) {
  try {
    const { throttled } = await ensureIndex(url.searchParams.get("refresh") === "1");
    sendJson(res, 200, { ...allGroups(), indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

// A line and everything inside it (or the whole outline), flat, from the outline copy: Document view builds OPML
// from it (Export). ?root=<id> (none = everything), ?refresh=1 to ask for a fresh copy (WorkFlowy: once a minute).
async function serveOutlineExport(url, res) {
  try {
    const { throttled } = await ensureIndex(url.searchParams.get("refresh") === "1");
    const root = url.searchParams.get("root") || "";
    const pick = (n) => ({ id: n.id, parent_id: n.parent_id, priority: n.priority, name: n.name, note: n.note, layoutMode: n.layoutMode, completedAt: n.completedAt, modifiedAt: n.modifiedAt });
    const out = [];
    // A mirror's lines belong to its original, so they are added under the mirror as copies, with ids of their own.
    let room = 50000;
    const copies = (m, id, inside) => {
      const src = kidsSource(m);
      if (inside.has(src)) return;                                    // a mirror inside its own original
      const on = new Set(inside).add(src);
      for (const c of idx.kids.get(src) || []) {
        if (room-- <= 0) return;
        const cid = id + "~" + c.id;
        out.push({ ...pick(c), id: cid, parent_id: id });
        copies(c, cid, on);
      }
    };
    const isCopy = (n) => kidsSource(n) !== n.id;
    const above = (n) => { const on = new Set(); for (let p = n, i = 0; p && i < 60; i++) { p = p.parent_id ? idx.byId.get(p.parent_id) : null; if (p) on.add(kidsSource(p)); } return on; };
    if (root) {
      const r = idx.byId.get(root);
      if (!r) return sendJson(res, 404, { error: "That line isn't in the outline copy. Refresh and try again." });
      const walk = (n, on) => { out.push(pick(n)); if (isCopy(n)) return copies(n, n.id, on); const at = new Set(on).add(n.id); for (const c of idx.kids.get(n.id) || []) walk(c, at); };
      walk(r, new Set());
    } else for (const n of idx.byId.values()) { out.push(pick(n)); if (isCopy(n)) copies(n, n.id, above(n)); }
    sendJson(res, 200, { nodes: out, root: root || null, indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

// WorkFlowy links end in the last 12 characters of a node's full id. The API wants the full id, so look it up here.
async function serveResolve(url, res) {
  const p = url.searchParams;
  const short = (p.get("short") || "").toLowerCase();
  if (!/^[0-9a-f]{12}$/.test(short)) return sendJson(res, 400, { error: "that isn't a 12-character WorkFlowy link id" });
  try {
    const { throttled } = await ensureIndex(p.get("refresh") === "1");
    const hits = [];
    for (const n of idx.byId.values()) if (n.id.toLowerCase().endsWith("-" + short) || n.id.toLowerCase() === short) hits.push(n);
    if (!hits.length) return sendJson(res, 404, { error: "no node ends in that id (is it in your outline? try Refresh index in Search)", throttled });
    if (hits.length > 1) return sendJson(res, 409, { error: "more than one node matches that id" });
    sendJson(res, 200, { id: hits[0].id, name: stripHtml(hits[0].name || ""), throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

/* ---------- WorkFlowy shortcuts (keys such as home or inbox) ----------
   WorkFlowy lets a key stand for a node (a shortcut you set up, or the system Inbox). The board stores real node ids, so these two
   routes list the keys and turn one into the node's id and name. */
async function wfGet(p) {
  const r = await fetch(BASE + p, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  let json = null; try { json = await r.json(); } catch (e) { /* not JSON */ }
  return { status: r.status, ok: r.ok, json };
}
async function serveTargets(res) {
  try {
    const r = await wfGet("/targets");
    if (!r.ok) return sendJson(res, r.status === 404 ? 404 : 502, { error: "WorkFlowy didn't return its shortcut list (" + r.status + ")" });
    const arr = Array.isArray(r.json) ? r.json : (r.json && (r.json.targets || r.json.items)) || [];
    const targets = arr.map((t) => ({ key: String((t && t.key) || ""), type: String((t && t.type) || ""), name: t && t.name != null ? stripHtml(String(t.name)) : null })).filter((t) => /^[A-Za-z0-9_-]{1,40}$/.test(t.key));
    sendJson(res, 200, { targets });
  } catch (e) { sendJson(res, 502, { error: fetchFailure(e) }); }
}
async function serveResolveTarget(url, res) {
  const key = (url.searchParams.get("key") || "").trim();
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(key)) return sendJson(res, 400, { error: "that isn't a shortcut name" });
  try {
    const nameOf = (n) => stripHtml(String((n && n.name) || "")).slice(0, 80);
    // 1. ask for the node by its key
    let r = await wfGet("/nodes/" + encodeURIComponent(key));
    let node = r.ok && r.json ? (r.json.node || r.json) : null;
    if (node && node.id && node.id !== key) return sendJson(res, 200, { id: node.id, name: nameOf(node) || key });
    // 2. otherwise list what is under it: every child names its parent's real id
    r = await wfGet("/nodes?parent_id=" + encodeURIComponent(key));
    if (r.status === 404 || r.status === 400) return sendJson(res, 404, { error: `WorkFlowy has no shortcut called “${key}”. Check the names in Settings > Panes, or paste the node's link.` });
    if (!r.ok) return sendJson(res, 502, { error: "WorkFlowy answered " + r.status });
    const kids = (r.json && r.json.nodes) || [], pid = kids.length && kids[0].parent_id;
    if (!pid) return sendJson(res, 409, { error: `“${key}” has nothing under it yet, so its id can't be read. Paste its link instead.` });
    const p = await wfGet("/nodes/" + encodeURIComponent(pid));
    const pn = p.ok && p.json ? (p.json.node || p.json) : null;
    sendJson(res, 200, { id: pid, name: nameOf(pn) || key });
  } catch (e) { sendJson(res, 502, { error: fetchFailure(e) }); }
}

async function serveItem(url, res) {
  const p = url.searchParams;
  try {
    const { throttled } = await ensureIndex(p.get("refresh") === "1");
    if (p.get("id") === TOP) {                                       // the top level of the outline, as one item
      return sendJson(res, 200, { item: { id: TOP, name: "Home", note: "", data: { layoutMode: "bullets" }, completedAt: null, children: sortedKids(TOP).map((c) => itemTree(c, ITEM_DEPTH - 1)) }, path: [], indexTime: idx.at, throttled });
    }
    const n = idx.byId.get(p.get("id") || "");
    if (!n) return sendJson(res, 404, { error: "item not found" });
    sendJson(res, 200, { item: itemTree(n, ITEM_DEPTH), path: pathNames(n), indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
  }
}

// ---- keep the copy in step with edits that pass through this server ----
function removeFromKids(parentId, node) {
  const list = idx.kids.get(parentId || TOP);
  if (list) { const i = list.indexOf(node); if (i !== -1) list.splice(i, 1); }
}
function calcPriority(parentId, position) {
  const list = idx.kids.get(parentId || TOP) || [];
  if (!list.length) return 100;
  list.sort((a, b) => a.priority - b.priority);
  if (position === "top") return list[0].priority - 100;
  if (position === "bottom" || position == null) return list[list.length - 1].priority + 100;
  // Numeric index: 0-based position among siblings
  const idx_pos = Math.max(0, Math.min(Number(position), list.length));
  if (idx_pos === 0) return list[0].priority - 100;
  if (idx_pos >= list.length) return list[list.length - 1].priority + 100;
  return (list[idx_pos - 1].priority + list[idx_pos].priority) / 2;
}
function dropSubtree(n) {
  detachMirror(n);
  for (const c of (idx.kids.get(n.id) || []).slice()) dropSubtree(c);
  idx.kids.delete(n.id);
  idx.byId.delete(n.id);
}
// a mirror going away: its origin no longer lists it
function detachMirror(n) {
  if (!n || !n.mirrorOrigin) return;
  const o = idx.byId.get(n.mirrorOrigin);
  if (o && o.mirrorIds) { o.mirrorIds = o.mirrorIds.filter((x) => x !== n.id); if (!o.mirrorIds.length) o.mirrorIds = null; }
}
// a mirror and its origin share one text and done state: change every copy in the outline copy
function applyShared(n, fn) {
  const origin = n.mirrorOrigin || n.id;
  const o = idx.byId.get(origin);
  if (o) fn(o);
  for (const id of (o && o.mirrorIds) || []) { const x = idx.byId.get(id); if (x) fn(x); }
  if (!o) fn(n);
}

// A day can be named by its date ("2026-12-23"), and the Inbox by "inbox"; the copy knows them by id only. Look the id up, so a
// line added or moved there is in the right place in the copy at once.
function patchCopy(method, pathname, reqBody, resBody) {
  const p = reqBody && reqBody.parent_id;
  if ((!idx && !journal) || typeof p !== "string" || !/^(\d{4}-\d{2}-\d{2}|[a-z]{2,20})$/.test(p)) return patchIndex(method, pathname, reqBody, resBody);
  return (async () => {
    let id = null;
    try {
      const c = calIds.get(p); if (c && !c.id) calIds.delete(p);      // it may have been made by this very write
      id = await calId(p);
      for (let at = id, i = 0; at && i < 4 && idx && !idx.byId.has(at); i++) {      // a new day page, and maybe a new month and year above it
        const r = await wfGet("/nodes/" + encodeURIComponent(at)), d = r.ok && r.json ? (r.json.node || r.json) : null;
        if (!d || d.id !== at || !idx || idx.byId.has(at)) break;
        const n = makeNode(d); idx.byId.set(n.id, n); addToKids(idx, n.parent_id, n); at = n.parent_id;
      }
    } catch (e) { /* as before: right after the next refresh */ }
    patchIndex(method, pathname, id ? { ...reqBody, parent_id: id } : reqBody, resBody);
  })();
}
function patchIndex(method, pathname, reqBody, resBody) {
  if (journal) journal.push([method, pathname, reqBody, resBody]);
  if (!idx) return;
  const m = pathname.match(/^\/api\/v1\/nodes(?:\/([^/]+)(?:\/(move|complete|uncomplete|mirror))?)?$/);
  if (!m) return;
  const id = m[1], action = m[2];
  if (action === "mirror" && method === "POST") {                   // a new mirror: one row; its lines stay on the origin
    const newId = resBody && resBody.item_id, originId = (resBody && resBody.origin_id) || id;
    if (!newId || !reqBody || !reqBody.parent_id || idx.byId.has(newId)) return;      // already in the copy
    const o = idx.byId.get(originId);
    const n = makeNode({
      id: newId, parent_id: reqBody.parent_id, priority: calcPriority(reqBody.parent_id, reqBody.position),
      name: o ? o.name : "", note: o ? o.note : "", data: { layoutMode: o ? o.layoutMode : "bullets", mirror: { origin_id: originId } },
      completedAt: o ? o.completedAt : null, modifiedAt: Math.floor(Date.now() / 1000),
    });
    idx.byId.set(n.id, n);
    addToKids(idx, n.parent_id, n);
    if (o) { o.mirrorIds = (o.mirrorIds || []).filter((x) => x !== newId).concat(newId); }
    return;
  }
  if (action === "mirror" && method === "DELETE") {                 // remove a mirror only; the origin stays
    const n = id && idx.byId.get(id);
    if (n && n.mirrorOrigin) { detachMirror(n); removeFromKids(n.parent_id, n); idx.kids.delete(n.id); idx.byId.delete(n.id); }
    return;
  }
  if (!id && method === "POST") {                                   // create
    const newId = resBody && resBody.item_id;
    if (!newId || !reqBody || idx.byId.has(newId)) return;
    const todo = String(reqBody.name || "").match(/^- \[( |x|X)\]\s+([\s\S]*)$/);
    const n = makeNode({
      id: newId, parent_id: reqBody.parent_id, name: todo ? todo[2] : reqBody.name, note: reqBody.note,
      priority: calcPriority(reqBody.parent_id, reqBody.position),
      data: { layoutMode: reqBody.layoutMode || (todo ? "todo" : "bullets"), files: reqBody.files },
      completedAt: todo && todo[1] !== " " ? Math.floor(Date.now() / 1000) : null,
      modifiedAt: Math.floor(Date.now() / 1000),
    });
    idx.byId.set(n.id, n);
    addToKids(idx, n.parent_id, n);
    return;
  }
  const n = id && idx.byId.get(id);
  if (method === "DELETE" && id) {
    if (n && n.mirrorOrigin) { detachMirror(n); removeFromKids(n.parent_id, n); idx.kids.delete(n.id); idx.byId.delete(n.id); return; }   // a mirror: that row only
    if (n) { removeFromKids(n.parent_id, n); dropSubtree(n); }
    return;
  }
  if (method !== "POST" || !n) return;
  const now = Math.floor(Date.now() / 1000);
  if (action === "complete") applyShared(n, (x) => { x.completedAt = now; x.modifiedAt = now; });
  else if (action === "uncomplete") applyShared(n, (x) => { x.completedAt = null; x.modifiedAt = now; });
  else if (action === "move" && reqBody) {
    removeFromKids(n.parent_id, n);
    n.priority = calcPriority(reqBody.parent_id, reqBody.position);
    n.parent_id = reqBody.parent_id && reqBody.parent_id !== TOP ? reqBody.parent_id : null;
    addToKids(idx, n.parent_id, n);
    n.modifiedAt = now;
  } else if (!action && reqBody) {                                   // update (a mirror's text is its origin's: change every copy)
    applyShared(n, (x) => {
      if (typeof reqBody.name === "string") { x.name = reqBody.name; x.lname = stripHtml(reqBody.name).toLowerCase(); }
      if (typeof reqBody.note === "string") { x.note = reqBody.note; x.lnote = stripHtml(reqBody.note).toLowerCase(); }
      if (typeof reqBody.layoutMode === "string") x.layoutMode = reqBody.layoutMode;
      x.modifiedAt = now;
    });
  }
}

/* ---------- Update check (is there a newer version on GitHub?) ----------
   Reads the VERSION line of server.js on GitHub (cached for 6 hours) and reports it to the page.
   Set UPDATE_CHECK=0 to turn it off, or UPDATE_URL to point at another raw copy of server.js. */
const UPDATE_CHECK = process.env.UPDATE_CHECK !== "0";
const UPDATE_URL = process.env.UPDATE_URL || "https://raw.githubusercontent.com/robbk17/workflowy-weekboard/main/server.js";
const REPO_URL = (process.env.UPDATE_URL ? "" : "https://github.com/robbk17/workflowy-weekboard");
const UPDATE_TTL_MS = 6 * 60 * 60 * 1000;
let updateCache = null;   // { latest, at }

async function serveUpdate(res) {
  if (!UPDATE_CHECK) return sendJson(res, 200, { current: VERSION, latest: null, disabled: true });
  if (!updateCache || Date.now() - updateCache.at > UPDATE_TTL_MS) {
    let latest = null;
    try {
      const r = await fetch(UPDATE_URL, { signal: AbortSignal.timeout(8000) });
      if (r.ok) { const m = (await r.text()).match(/const VERSION = "(\d+\.\d+\.\d+(?:\.\d+)?)"/); if (m) latest = m[1]; }
    } catch (e) { /* offline or blocked: just no answer */ }
    updateCache = { latest, at: Date.now() - (latest ? 0 : UPDATE_TTL_MS - 10 * 60 * 1000) };   // retry a failure after 10 min
  }
  return sendJson(res, 200, { current: VERSION, latest: updateCache.latest, url: REPO_URL });
}

/* ---------- Access control ---------- */
const SESSION_COOKIE = "__Host-wb_session";     // __Host- means: HTTPS only, this exact site, no subdomains
const sessions = new Map();                      // token -> expiry time (lost on restart: you just sign in again)
const failures = new Map();                      // client address -> { count, until }
const MAX_FAILS = 5, LOCKOUT_MS = 15 * 60 * 1000;

function applySecurityHeaders(res) {
  // Scripts only run if they carry this one-time token (a fresh one for every page load), so injected script is refused.
  res.nonce = crypto.randomBytes(16).toString("base64");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy",
    `default-src 'self'; script-src 'nonce-${res.nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; ` +
    "connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'");
  if (REMOTE) res.setHeader("Strict-Transport-Security", "max-age=31536000");
}

function clientIp(req) {
  if (REMOTE) {
    if (MODE === "fly" && req.headers["fly-client-ip"]) return String(req.headers["fly-client-ip"]);
    const xff = String(req.headers["x-forwarded-for"] || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];       // the proxy adds the real client address last
  }
  return req.socket.remoteAddress || "unknown";
}

function hostAllowed(req) {
  const host = String(req.headers.host || "").toLowerCase();
  if (REMOTE) return host === PUBLIC.host.toLowerCase();
  return isLoopback(host.replace(/:\d+$/, ""));        // localhost / 127.0.0.1 / [::1] on any port
}

// Writes (POST/DELETE) must come from this site's own page, so another website can't make requests for you.
function originAllowed(req) {
  const origin = req.headers.origin;
  // A browser sends "Origin: null" for a form posted from a page whose Referrer-Policy is no-referrer (the sign-in form). The browser-set Sec-Fetch-Site still tells us it was this site.
  if (origin === "null") return req.headers["sec-fetch-site"] === "same-origin";
  if (origin) {
    try { const h = new URL(origin).host.toLowerCase(); return REMOTE ? h === PUBLIC.host.toLowerCase() : isLoopback(h.replace(/:\d+$/, "")); }
    catch (e) { return false; }
  }
  const site = req.headers["sec-fetch-site"];
  return !site || site === "same-origin" || site === "none";
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
function sessionValid(req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const exp = token && sessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(token); return false; }
  return true;
}
function scryptBoard(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 32, { N: 16384, r: 8, p: 1 });
}
function parseBoardPasswordHash(stored) {
  const parts = String(stored || "").split(":");
  if (parts.length === 2 && /^[0-9a-f]{16,64}$/i.test(parts[0]) && /^[0-9a-f]{64}$/i.test(parts[1])) {
    return { salt: parts[0], hash: Buffer.from(parts[1], "hex") };
  }
  return null;
}
function passwordOk(given) {
  const stored = BOARD_PASSWORD;
  if (!stored) return false;
  try {
    const parsed = parseBoardPasswordHash(stored);
    if (parsed) {
      const next = scryptBoard(given, parsed.salt);
      return next.length === parsed.hash.length && crypto.timingSafeEqual(next, parsed.hash);
    }
    const salt = process.env.BOARD_PASSWORD_SALT || "workflowy-weekboard-board-password-v1";
    const a = scryptBoard(given, salt);
    const b = scryptBoard(stored, salt);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (e) {
    return false;
  }
}
const sessionCookie = (value, maxAge) => `${SESSION_COOKIE}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;

function loginPage(message) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in - Workflowy Week Board</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f5f7; color: #1f2933; }
  @media (prefers-color-scheme: dark) { body { background: #16191d; color: #e6e8eb; } input { background: #22272e; color: inherit; } }
  form { width: min(320px, 90vw); display: flex; flex-direction: column; gap: 12px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  input, button { font: inherit; padding: 9px 10px; border-radius: 6px; border: 1px solid #9aa5b1; }
  button { cursor: pointer; font-weight: 600; }
  .err { color: #c0392b; margin: 0; font-size: 14px; }
</style></head><body>
<form method="post" action="/login">
  <h1>Workflowy Week Board</h1>
  ${message ? `<p class="err">${message}</p>` : ""}
  <input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
  <button type="submit">Sign in</button>
</form></body></html>`;
}

function sendHtml(res, status, html, extra) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...(extra || {}) });
  res.end(html);
}

async function handleLogin(req, res) {
  if (req.method === "GET") return sendHtml(res, 200, loginPage(""));
  if (req.method !== "POST") { res.writeHead(405); return res.end(); }
  const ip = clientIp(req);
  const lockedOut = () => {
    const r = failures.get(ip);
    if (!r || r.until <= Date.now()) return false;
    const mins = Math.ceil((r.until - Date.now()) / 60000);
    sendHtml(res, 429, loginPage(`Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.`));
    return true;
  };
  if (lockedOut()) return;
  const raw = await readBody(req, 4096).catch(() => null);
  // Look again after the body has arrived: attempts sent at the same moment must each see the others' misses.
  // From here to failures.set below there is no await, so the count read here is the one that gets increased.
  if (lockedOut()) return;
  const rec = failures.get(ip);
  const given = raw ? (new URLSearchParams(raw.toString()).get("password") || "") : "";
  if (raw && passwordOk(given)) {
    failures.delete(ip);
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, Date.now() + SESSION_DAYS * 86400000);
    return sendHtml(res, 303, "", { Location: "/", "Set-Cookie": sessionCookie(token, SESSION_DAYS * 86400) });
  }
  const fresh = !rec || Date.now() - (rec.at || 0) > LOCKOUT_MS;    // old misses from another day don't count toward a lockout
  const next = { count: (fresh ? 0 : rec.count) + 1, until: 0, at: Date.now() };
  if (next.count >= MAX_FAILS) { next.until = Date.now() + LOCKOUT_MS; next.count = 0; }
  failures.set(ip, next);
  console.warn(`Failed sign-in from ${ip}${next.until ? " (locked out for 15 minutes)" : ""}`);
  await new Promise((r) => setTimeout(r, 500));          // slows down guessing
  return sendHtml(res, 401, loginPage("Wrong password."));
}

// Runs before every request. Returns true when the request may continue to the normal routes.
async function guard(req, res, url) {
  applySecurityHeaders(res);
  if (url.pathname === "/healthz") { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("ok"); return false; }

  if (!hostAllowed(req)) {
    res.writeHead(421, { "Content-Type": "text/plain" });
    res.end(REMOTE ? `Use ${PUBLIC.origin}` : "Open this at http://localhost");
    return false;
  }
  const writes = !["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (writes && url.pathname !== "/share" && !originAllowed(req)) {      // /share comes from another app; it saves nothing, it only opens the capture form
    const seen = `origin ${req.headers.origin || "(none)"}, sec-fetch-site ${req.headers["sec-fetch-site"] || "(none)"}, host ${req.headers.host || "(none)"}`;
    console.error(`Blocked a ${req.method} to ${url.pathname}: ${seen}; this board expects ${REMOTE ? PUBLIC.host : "localhost"}`);
    res.writeHead(403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: `cross-site request blocked (${seen}; expected ${REMOTE ? PUBLIC.host : "localhost"})` }));
    return false;
  }
  if (!REMOTE) return true;

  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  if (proto !== "https" && !ASSUME_HTTPS) {                 // the proxy must be speaking HTTPS to the browser
    if (!writes) { res.writeHead(308, { Location: PUBLIC.origin + req.url }); res.end(); }
    else { res.writeHead(400, { "Content-Type": "text/plain" }); res.end("HTTPS required"); }
    return false;
  }
  if (url.pathname === "/login") { await handleLogin(req, res); return false; }
  if (url.pathname === "/logout" && req.method === "POST") {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) sessions.delete(token);
    res.writeHead(204, { "Set-Cookie": sessionCookie("", 0) });
    res.end();
    return false;
  }
  if (url.pathname === "/share") return true;             // goes on to that form
  if (url.pathname === "/capture" && req.method === "GET") return true;      // only a form, with no data in it: it asks you to sign in when you press Add
  if (APP_ASSETS.has(url.pathname)) return true;          // the manifest and icons are fetched without the sign-in cookie
  if (sessionValid(req)) return true;
  const isData = url.pathname.startsWith("/api/") || DATA_PATHS.has(url.pathname) || addonPaths.has(url.pathname);
  if (isData) { res.writeHead(401, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: "login required" })); }
  else { res.writeHead(302, { Location: "/login" }); res.end(); }
  return false;
}

if (REMOTE) {
  setInterval(() => {                                       // forget expired sessions and old lockouts
    const now = Date.now();
    for (const [t, exp] of sessions) if (exp < now) sessions.delete(t);
    // Keep active lockouts. Everything else goes once its last miss is older than the lockout, so the map can't fill up
    // with stale entries, and a flood of new addresses can't wipe the lockouts.
    for (const [ip, r] of failures) if (r.until < now && now - (r.at || 0) > LOCKOUT_MS) failures.delete(ip);
  }, 10 * 60 * 1000).unref();
}

// Settings are written to a new file that then takes the old one's place, so a full disk or a crash halfway never leaves an empty file.
function saveFile(file, text, opts) {
  const tmp = file + ".tmp";
  try { fs.writeFileSync(tmp, text, opts); fs.renameSync(tmp, file); }
  catch (e) {
    try { fs.unlinkSync(tmp); } catch (x) { /* not made */ }
    if (!["EBUSY", "EACCES", "EPERM", "EROFS", "EXDEV"].includes(e.code)) throw e;
    fs.writeFileSync(file, text, opts);                       // only this file can be written, not its folder (a file mounted into a container)
  }
}
// A settings file that is there but can't be read as JSON is set aside (".bad"), so the next save doesn't replace what could still be repaired.
function readFileJson(file) {
  let text; try { text = fs.readFileSync(file, "utf8"); } catch (e) { return null; }
  try { return JSON.parse(text); }
  catch (e) {
    if (text.trim()) { try { fs.renameSync(file, file + ".bad"); console.error(`${path.basename(file)} is damaged. It was kept as ${path.basename(file)}.bad, and the default settings are used.`); } catch (x) { /* it stays where it is */ } }
    return null;
  }
}
async function readJson(req, limit) {                       // a request's JSON object; anything else ("null", a list, bad JSON, too large) throws, and the routes answer 400
  const x = JSON.parse((await readBody(req, limit)).toString() || "{}");
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("expected a JSON object");
  return x;
}
const READ_PAST = 16 * 1024 * 1024;                       // how much more than the limit is read (and dropped) before the connection is cut
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0, over = false;
    req.on("data", (c) => {
      size += c.length;
      if (limit && size > limit) {                           // read the rest without keeping it, so the sender gets the answer instead of a cut connection
        over = true; chunks.length = 0;
        if (size > limit + READ_PAST) { reject(new Error("body too large")); req.destroy(); }
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => (over ? reject(new Error("body too large")) : resolve(Buffer.concat(chunks))));
    req.on("error", reject);
  });
}

/* ---------- Add-ons ----------
   Each folder in addons/ with a manifest.json is an optional add-on (see addons/README.md). Add-ons are trusted code:
   they run inside this server with your WorkFlowy key. Install only ones you trust. Without an addons/ folder the board is
   exactly the plain board. */
const APP_ASSETS = new Set(["/manifest.webmanifest", "/icon-180.png", "/icon-192.png", "/icon-512.png", "/m-sw.js"]);
const APP_MANIFEST = {
  name: "Workflowy Week Board", short_name: "Week Board", description: "Your WorkFlowy tasks by day",
  start_url: "/m", scope: "/", display: "standalone", orientation: "any", background_color: "#f4f5f7", theme_color: "#2f6fed",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/icon-180.png", sizes: "180x180", type: "image/png" }],
  // Android: once the board is on the home screen, "Week Board" is in the Share menu of other apps. The text comes in the body, so it isn't in any log.
  share_target: { action: "/share", method: "POST", enctype: "application/x-www-form-urlencoded", params: { title: "title", text: "text", url: "url" } },
};
// The board's JSON routes: signed out, these answer 401 instead of redirecting to the sign-in page.
const DATA_PATHS = new Set(["/moves", "/widgets", "/digest-auto", "/search", "/mirrors", "/calendar/counts", "/subcounts", "/filelines", "/groups/all", "/outline/export", "/item", "/done", "/filter", "/encrypted", "/resolve", "/update-check", "/addons", "/reminders", "/reminders/test", "/recurring/run", "/features", "/timeblocks", "/m/settings", "/d/settings", "/colors", "/sort-order", "/targets", "/resolve-target", "/calendar", "/calendar/config"]);
const CORE_PATHS = new Set(["/", "/capture", "/share", "/index.html", "/m", "/mobile.html", ...APP_ASSETS, "/login", "/logout", "/healthz", ...DATA_PATHS]);
/* ---------- Phone page settings shared between devices ----------
   Off unless a device turns on "Share settings across my devices" on the phone page. Only a few known choices are kept
   (week length, Past due, Upcoming, completed tasks, tasks under bullets, Inbox), in one small file next to server.js.
   The file also remembers `follow`: whether a phone that lost its own copy should load these choices again.
   A settings save turns that on. Turning the switch off, or signing out, turns it off and leaves the choices in place.
   MOBILE_SYNC=off disables it for everyone. */
const MOBILE_SYNC = String(process.env.MOBILE_SYNC || "").toLowerCase() !== "off";
const MOBILE_SETTINGS_FILE = process.env.MOBILE_SETTINGS_FILE || path.join(__dirname, "mobile-settings.json");
function cleanMobileSettings(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("settings must be an object");
  const out = {};
  if (x.nested !== undefined) { if (!["group", "flatten", "off"].includes(x.nested)) throw new Error("bad nested"); out.nested = x.nested; }
  if (x.span !== undefined) { if (!["5", "7", "7s"].includes(x.span)) throw new Error("bad span"); out.span = x.span; }
  for (const k of ["showLate", "showSoon", "showDone", "prioSort", "prioAbove", "hideEst"]) if (x[k] !== undefined) { if (typeof x[k] !== "boolean") throw new Error("bad " + k); out[k] = x[k]; }
  if (x.inbox !== undefined) {
    if (x.inbox === null) out.inbox = null;
    else if (x.inbox && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x.inbox.id))) out.inbox = { id: String(x.inbox.id).toLowerCase(), name: String(x.inbox.name || "Inbox").slice(0, 30) };
    else throw new Error("bad inbox");
  }
  if (x.notesLoc !== undefined) {
    if (x.notesLoc === null) out.notesLoc = null;
    else if (x.notesLoc && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x.notesLoc.id))) out.notesLoc = { id: String(x.notesLoc.id).toLowerCase(), name: String(x.notesLoc.name || "Notes").slice(0, 30) };
    else throw new Error("bad notesLoc");
  }
  if (x.listsLoc !== undefined) {
    if (x.listsLoc === null) out.listsLoc = null;
    else if (x.listsLoc && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x.listsLoc.id))) out.listsLoc = { id: String(x.listsLoc.id).toLowerCase(), name: String(x.listsLoc.name || "Checklists").slice(0, 30) };
    else throw new Error("bad listsLoc");
  }
  return out;
}
const writeMobileSettings = (doc) => saveFile(MOBILE_SETTINGS_FILE, JSON.stringify(doc, null, 2));
async function serveMobileSettings(req, res) {
  if (!MOBILE_SYNC) return sendJson(res, req.method === "GET" ? 200 : 403, { enabled: false, error: req.method === "GET" ? undefined : "Settings sharing is turned off on this server (MOBILE_SYNC=off)." });
  const load = () => readFileJson(MOBILE_SETTINGS_FILE);
  if (req.method === "GET") {
    const saved = load();
    const settings = saved && saved.settings ? saved.settings : null;
    // A file saved before `follow` existed still means the phone had sharing on.
    const follow = saved && typeof saved.follow === "boolean" ? saved.follow : !!settings;
    return sendJson(res, 200, { enabled: true, settings, updated: saved ? saved.updated || null : null, follow });
  }
  let body;
  try { body = await readJson(req, 16 * 1024); }
  catch (e) { return sendJson(res, 400, { error: "bad request" }); }
  // Remember or forget the switch without touching the saved choices or their timestamp.
  if (body.settings === undefined || body.settings === null) {
    if (body.follow !== true && body.follow !== false) return sendJson(res, 400, { error: "bad request" });
    const saved = load() || {};
    const doc = { settings: saved.settings || {}, updated: saved.updated || new Date().toISOString(), follow: body.follow };
    try { writeMobileSettings(doc); }
    catch (e) { console.error("Could not save the phone settings:", e.message); return sendJson(res, 500, { error: "The server could not write " + path.basename(MOBILE_SETTINGS_FILE) + " (is the board folder writable?)" }); }
    return sendJson(res, 200, { enabled: true, settings: doc.settings, updated: doc.updated, follow: doc.follow });
  }
  let settings;
  try { settings = cleanMobileSettings(body.settings); } catch (e) { return sendJson(res, 400, { error: e.message }); }
  // Read, merge and write with no await in between, so two saves at once can't drop each other's changes.
  const saved = load();
  const merged = { ...((saved && saved.settings) || {}), ...settings };
  const doc = { settings: merged, updated: new Date().toISOString(), follow: body.follow === false ? false : true };
  try { writeMobileSettings(doc); }
  catch (e) { console.error("Could not save the phone settings:", e.message); return sendJson(res, 500, { error: "The server could not write " + path.basename(MOBILE_SETTINGS_FILE) + " (is the board folder writable?)" }); }
  return sendJson(res, 200, { enabled: true, settings: merged, updated: doc.updated, follow: doc.follow });
}
/* ---------- Desktop board settings shared between browsers (optional, per browser, off by default) ----------
   GET /d/settings -> { enabled, settings: { key: "value" }, updated, follow }.  POST { settings: { key: "value" | null } } merges (null removes).
   POST { follow: true|false } remembers the switch without changing the saved choices.
   Only the board's preference keys are accepted (never window sizes or what is folded open). Uses the same MOBILE_SYNC switch.
   `follow` is whether a browser that lost its own copy of the switch should load these choices again. */
const DESKTOP_SETTINGS_FILE = process.env.DESKTOP_SETTINGS_FILE || path.join(__dirname, "desktop-settings.json");
const DESKTOP_KEYS = new Set(["hideDone", "showLate", "showSoon", "showSubs", "liveCards", "allDay", "allDayLines", "pastAlert", "pastCount", "pastEdge", "nested", "span", "weekStartDay", "lateRange", "doneRange", "planSources", "planLimit", "notesName", "inboxNode", "notesNode", "kbCols", "kbViews", "kbHideDone", "kbAddType", "kbOpenLines", "kbEditOn", "kbReadEdit", "kbTableOutline", "kbCalDays", "kbGroup", "addType", "kbLane", "kbLaneN", "kbLaneX", "remind", "prioSort", "prioAbove", "planHours", "filters", "tbPresets", "tbTemplate", "hideEst", "hideWkend", "boardFilters", "bfOthers", "bfRow", "widgets", "wgLayout", "wgPins"]);
const writeDesktopSettings = (doc) => saveFile(DESKTOP_SETTINGS_FILE, JSON.stringify(doc, null, 2));
async function serveDesktopSettings(req, res) {
  if (!MOBILE_SYNC) return sendJson(res, req.method === "GET" ? 200 : 403, { enabled: false, error: req.method === "GET" ? undefined : "Settings sharing is turned off on this server (MOBILE_SYNC=off)." });
  const load = () => readFileJson(DESKTOP_SETTINGS_FILE);
  if (req.method === "GET") {
    const saved = load();
    const settings = saved && saved.settings && typeof saved.settings === "object" && !Array.isArray(saved.settings) ? saved.settings : {};
    // A file saved before `follow` existed still means a browser had sharing on.
    const follow = saved && typeof saved.follow === "boolean" ? saved.follow : Object.keys(settings).length > 0;
    return sendJson(res, 200, { enabled: true, settings, updated: saved ? saved.updated || null : null, follow });
  }
  let body;
  try { body = await readJson(req, 128 * 1024); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
  const x = body && body.settings;
  if (x === undefined || x === null) {
    if (body.follow !== true && body.follow !== false) return sendJson(res, 400, { error: "bad request" });
    const saved = load() || {};
    const kept = saved.settings && typeof saved.settings === "object" && !Array.isArray(saved.settings) ? saved.settings : {};
    const doc = { settings: kept, updated: saved.updated || new Date().toISOString(), follow: body.follow };
    try { writeDesktopSettings(doc); }
    catch (e) { console.error("Could not save the desktop settings:", e.message); return sendJson(res, 500, { error: "The server could not write " + path.basename(DESKTOP_SETTINGS_FILE) + " (is the board folder writable?)" }); }
    return sendJson(res, 200, { enabled: true, settings: kept, updated: doc.updated, follow: doc.follow });
  }
  if (typeof x !== "object" || Array.isArray(x)) return sendJson(res, 400, { error: "settings must be an object" });
  // Read, merge and write with no await in between, so two saves at once can't drop each other's changes.
  const saved = load();
  const merged = { ...((saved && saved.settings) || {}) };
  for (const [k, v] of Object.entries(x)) {
    if (!DESKTOP_KEYS.has(k)) continue;
    if (v === null) delete merged[k];
    else if (typeof v === "string" && v.length <= 20000) merged[k] = v;
    else return sendJson(res, 400, { error: "bad value for " + k });
  }
  const doc = { settings: merged, updated: new Date().toISOString(), follow: body.follow === false ? false : true };
  try { writeDesktopSettings(doc); }
  catch (e) { console.error("Could not save the desktop settings:", e.message); return sendJson(res, 500, { error: "The server could not write " + path.basename(DESKTOP_SETTINGS_FILE) + " (is the board folder writable?)" }); }
  return sendJson(res, 200, { enabled: true, settings: merged, updated: doc.updated, follow: doc.follow });
}
/* ---------- Card colours (the Board's coloured cards) ----------
   WorkFlowy's API has no colour for a bullet, so the colours live in a small file next to this server (card-colors.json)
   and every browser that opens the board shows the same ones. GET /colors -> { colors: { nodeId: "red" } };
   POST /colors { set: { nodeId: "red" | null } } changes some (null removes). */
const COLORS_FILE = process.env.CARD_COLORS_FILE || path.join(__dirname, "card-colors.json");
const CARD_COLORS = ["red", "orange", "yellow", "green", "blue", "purple"];
const COLORS_MAX = 5000;
function readColors() { const d = readFileJson(COLORS_FILE); return d && typeof d.colors === "object" && d.colors ? d : { colors: {} }; }
async function serveColors(req, res) {
  if (req.method === "GET") { const saved = readColors(); return sendJson(res, 200, { colors: saved.colors, updated: saved.updated || null, palette: CARD_COLORS }); }
  let body;
  try { body = await readJson(req, 64 * 1024); }
  catch (e) { return sendJson(res, 400, { error: "bad request" }); }
  const set = body && body.set;
  if (!set || typeof set !== "object" || Array.isArray(set)) return sendJson(res, 400, { error: "expected { set: { id: colour|null } }" });
  // Read, merge and write with no await in between, so two saves at once can't drop each other's changes.
  const colors = { ...readColors().colors };
  for (const [id, c] of Object.entries(set)) {
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return sendJson(res, 400, { error: "bad id" });
    if (c === null) delete colors[id];
    else if (CARD_COLORS.includes(c)) colors[id] = c;
    else return sendJson(res, 400, { error: "unknown colour" });
  }
  if (Object.keys(colors).length > COLORS_MAX) return sendJson(res, 400, { error: `too many coloured cards (the limit is ${COLORS_MAX})` });
  const doc = { colors, updated: new Date().toISOString() };
  try { saveFile(COLORS_FILE, JSON.stringify(doc, null, 1)); }
  catch (e) { console.error("Could not save the card colours:", e.message); return sendJson(res, 500, { error: "The server could not write " + path.basename(COLORS_FILE) + " (is the board folder writable?)" }); }
  return sendJson(res, 200, { colors, updated: doc.updated, palette: CARD_COLORS });
}
/* ---------- Sort order: a persistent custom order for children of any node ----------
   GET /sort-order?parent=<id> -> { order: ["id1","id2",...] | null }.
   PUT /sort-order { parent: "<id>", order: ["id1","id2",...] } saves.
   DELETE /sort-order?parent=<id> removes the custom order. */
const SORT_ORDER_FILE = process.env.SORT_ORDER_FILE || path.join(__dirname, "sort-order.json");
const SORT_ORDER_MAX = 500;           // parents with a custom order; past this the one saved longest ago goes (WorkFlowy has the order too)
function readSortOrder() { const d = readFileJson(SORT_ORDER_FILE); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; }
const writeSortOrder = (data) => saveFile(SORT_ORDER_FILE, JSON.stringify(data, null, 1));
const SORT_ID_RE = /^[a-f0-9-]{6,50}$/i;
async function serveSortOrder(req, res, url) {
  if (req.method === "GET") {
    const parentId = url.searchParams.get("parent");
    if (!parentId || !SORT_ID_RE.test(parentId)) return sendJson(res, 400, { error: "bad parent id" });
    const data = readSortOrder();
    return sendJson(res, 200, { order: data[parentId] || null });
  }
  if (req.method === "DELETE") {
    const parentId = url.searchParams.get("parent");
    if (!parentId || !SORT_ID_RE.test(parentId)) return sendJson(res, 400, { error: "bad parent id" });
    const data = readSortOrder();
    if (data[parentId]) { delete data[parentId]; try { writeSortOrder(data); } catch (e) { return sendJson(res, 500, { error: "could not write " + path.basename(SORT_ORDER_FILE) }); } }
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === "PUT") {
    let body;
    try { body = await readJson(req, 128 * 1024); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
    const pid = body && body.parent;
    const order = body && body.order;
    if (!pid || !SORT_ID_RE.test(pid)) return sendJson(res, 400, { error: "bad parent id" });
    if (!Array.isArray(order) || !order.every((x) => typeof x === "string" && SORT_ID_RE.test(x))) return sendJson(res, 400, { error: "order must be an array of ids" });
    if (order.length > 500) return sendJson(res, 400, { error: "too many items" });
    const data = readSortOrder();
    delete data[pid]; data[pid] = order;                                 // last in the file: saved most recently
    for (const old of Object.keys(data).slice(0, -SORT_ORDER_MAX)) delete data[old];
    try { writeSortOrder(data); } catch (e) { return sendJson(res, 500, { error: "could not write " + path.basename(SORT_ORDER_FILE) }); }
    return sendJson(res, 200, { ok: true });
  }
  res.writeHead(405); res.end();
}

const addons = [];                    // { id, name, version, description, status, error, docs }
const addonRoutes = new Map();        // "METHOD /path" -> handler
const addonPaths = new Set();         // paths the login guard should treat as data
const addonParts = { css: [], button: [], panel: [], tab: [], pane: [] };
const addonScripts = [];              // desktop page scripts, in order (an add-on's shared code comes just before its own script): { name, url, text }
const addonMobile = { css: [], scripts: [] };   // the same for the phone page (mobile.html)
const versionAtLeast = (have, need) => {
  const a = String(have).split(".").map(Number), b = String(need).split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return x > y; }
  return true;
};
function loadAddons() {
  const root = path.join(__dirname, "addons");
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch (e) { return; }
  for (const dir of dirs) {
    const base = path.join(root, dir);
    if (!fs.existsSync(path.join(base, "manifest.json"))) continue;
    const entry = { id: dir, name: dir, version: "?", description: "", status: "error", error: "" };
    addons.push(entry);
    const staged = { parts: {}, scripts: [], mobileScripts: [], mobileCss: null, routes: [] };
    try {
      let m;
      try { m = JSON.parse(fs.readFileSync(path.join(base, "manifest.json"), "utf8")); } catch (e) { throw new Error("manifest.json is not valid JSON"); }
      entry.name = String(m.name || dir).slice(0, 60); entry.version = String(m.version || "?").slice(0, 20);
      entry.description = String(m.description || "").slice(0, 300);
      if (m.docs && /^[\w.-]+$/.test(m.docs)) entry.docs = m.docs;
      if (m.id !== dir || !/^[a-z0-9-]{1,32}$/.test(dir)) throw new Error("the manifest id must match the folder name (lowercase letters, digits, dashes)");
      if (!/^\d+\.\d+\.\d+$/.test(entry.version)) throw new Error("the manifest needs a version like 1.0.0");
      const need = m.requires && m.requires.board;
      if (need && !versionAtLeast(VERSION, need)) throw new Error(`needs board ${need} or newer (this is ${VERSION}); update server.js, index.html and mobile.html`);
      if (m.localOnly && REMOTE) { entry.status = "skipped"; entry.error = "only works in local mode"; continue; }
      const file = (key) => {
        const f = m[key];
        if (!f) return null;
        if (!/^[\w.-]+$/.test(f)) throw new Error(`bad file name for "${key}"`);
        const full = path.join(base, f);
        if (!fs.existsSync(full)) throw new Error(`${f} is missing`);
        return full;
      };
      if (m.page) {
        const html = fs.readFileSync(file("page"), "utf8");
        for (const name of Object.keys(addonParts)) {
          const mm = html.match(new RegExp(`<!--@${name}-->([\\s\\S]*?)<!--/@${name}-->`));
          if (mm) staged.parts[name] = mm[1];
        }
      }
      // "shared" is one file both pages run first; then "script" is the desktop glue and "mobileScript" / "mobileCss" the
      // phone's. The desktop page loads its scripts as files the browser keeps (serveAddonScript); the phone page has its
      // copies inline, so the page it saves for offline use is complete.
      const shared = m.shared ? fs.readFileSync(file("shared"), "utf8") : null;
      if (shared) { staged.scripts.push(shared); staged.mobileScripts.push(shared); }
      if (m.script) staged.scripts.push(fs.readFileSync(file("script"), "utf8"));
      if (m.mobileScript) staged.mobileScripts.push(fs.readFileSync(file("mobileScript"), "utf8"));
      if (m.mobileCss) staged.mobileCss = fs.readFileSync(file("mobileCss"), "utf8");
      if (m.server) {
        const mod = require(file("server"))({ REMOTE, KEY, BASE, UPSTREAM_TIMEOUT_MS, stripHtml, ensureIndex, search, parseQuery, itemTree, patchIndex: patchCopy, sentBody, storedBody, readBody, sendJson, getIndex: () => idx, readFileJson, saveFile, crypto, runFilter, zonedParts, storage: STORE ? STORE.addons || {} : null, calendar: { on: () => calendarOn(), events: (from, to) => calendarEvents(from, to), tz: () => REMINDER_TZ, hours: () => calConfigLoad().hours } });
        for (const r of (mod && mod.routes) || []) {
          if (!r || !["GET", "POST"].includes(r.method) || typeof r.handler !== "function" || !/^\/[a-z0-9/_-]{1,60}$/.test(r.path || "")) throw new Error("it declared a route the board can't accept");
          if (CORE_PATHS.has(r.path) || r.path.startsWith("/api/") || r.path.startsWith("/addon-js/") || addonRoutes.has(`${r.method} ${r.path}`)) throw new Error(`route ${r.path} is already in use`);
          staged.routes.push(r);
        }
      }
      for (const [name, text] of Object.entries(staged.parts)) addonParts[name].push(text);
      staged.scripts.forEach((text, i) => {
        const name = `${dir}-${i}`;
        addonScripts.push({ name, text, url: `/addon-js/${name}.${crypto.createHash("sha256").update(text).digest("hex").slice(0, 16)}.js` });
      });
      addonMobile.scripts.push(...staged.mobileScripts);
      if (staged.mobileCss) addonMobile.css.push(staged.mobileCss);
      for (const r of staged.routes) { addonRoutes.set(`${r.method} ${r.path}`, r.handler); addonPaths.add(r.path); }
      entry.status = "loaded";
    } catch (e) {
      entry.status = "error"; entry.error = e.message;
      console.error(`Add-on "${dir}" not loaded: ${e.message}`);
    }
  }
  const ok = addons.filter((a) => a.status === "loaded").map((a) => `${a.id} ${a.version}`);
  if (ok.length) console.log(`Add-ons loaded: ${ok.join(", ")}`);
}
loadAddons();
// Fill the page's add-on placeholders (they are simply removed when nothing is installed).
function withAddons(page) {
  for (const name of Object.keys(addonParts)) {
    const tag = name === "css" ? "/*@addons:css*/" : `<!--@addons:${name}-->`;
    page = page.split(tag).join(addonParts[name].join("\n"));
  }
  return page.split("<!--@addons:script-->").join(addonScripts.map((s) => `<script nonce="${NONCE_SLOT}" src="${s.url}"></script>`).join("\n"));
}
// GET /addon-js/<add-on>-<n>.<fingerprint>.js. The address changes whenever the script does, so the browser can keep it for
// good. A page from before an update asks for the old address: it gets the script there is now, which isn't kept.
function serveAddonScript(url, res) {
  const m = /^\/addon-js\/([a-z0-9-]+)\.[0-9a-f]{16}\.js$/.exec(url.pathname), s = m && addonScripts.find((x) => x.name === m[1]);
  if (!s) return sendJson(res, 404, { error: "no such add-on script" });
  sendText(res, 200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": s.url === url.pathname ? "private, max-age=31536000, immutable" : "no-store" }, s.text);
}
// The phone page has two placeholders: the CSS comment /*@addons:css*/ and <!--@addons:script-->. An older mobile.html
// without them is served unchanged, so the phone just has no add-ons.
function withMobileAddons(page) {
  page = page.split("/*@addons:css*/").join(addonMobile.css.join("\n"));
  return page.split("<!--@addons:script-->").join(addonMobile.scripts.map((t) => `<script>\n${t}\n</script>`).join("\n"));
}

/* ---------- Priorities, time estimates and saved filters ----------
   "!p1" to "!p4" in a task's text is its priority (1 urgent, 2 high, 3 medium, 4 low; none is normal), and "~45m", "~1h",
   "~1h30m" or "~1.5h" its time estimate. Like reminder times they live in the task text, so nothing else is stored.
   GET /filter?q=…&today=YYYY-MM-DD&ws=mon runs a saved filter over the whole outline (the same copy Search uses). */
const PRIO_RE = /(^|\s)!p([1-4])(?=$|[\s.,;!?)<])/i;
const EST_RE = /(^|\s)~(?:(\d{1,2}(?:\.\d{1,2})?)h(?:(\d{1,2})m)?|(\d{1,3})m)(?=$|[\s.,;!?)<])/i;
function parsePrio(text) { const m = PRIO_RE.exec(String(text || "")); return m ? Number(m[2]) : 0; }
function parseEst(text) {
  const m = EST_RE.exec(String(text || ""));
  if (!m) return 0;
  return m[4] ? Number(m[4]) : Math.round(Number(m[2]) * 60) + Number(m[3] || 0);
}
function dropMeta(s) {
  const cut = (re) => (t) => t.replace(new RegExp(re.source, "gi"), (m, lead) => (lead ? " " : ""));
  return cut(EST_RE)(cut(PRIO_RE)(String(s || ""))).replace(/\s{2,}/g, " ").trim();
}
const PRIO_RANK = [3.5, 1, 2, 3, 4];                      // by priority number; no priority sorts between medium and low

// Which calendar day a task sits on. The API turns "2026-11" or "2026-11-04" into the real calendar node, so each month is
// looked up once; its day pages are then read from the outline copy by the day number in their names. A month whose names
// can't be read safely is looked up one day at a time instead.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const calIds = new Map();                                  // "calendar" | "YYYY-MM" | "YYYY-MM-DD" -> { id, at }
const CAL_MISS_MS = 10 * 60 * 1000;                        // a page that didn't exist yet is asked about again after this long
const DUE_MAX_DAYS = 120, OVERDUE_DAYS = 60, FILTER_LIMIT = 500;
const FILTER_MAX_TERMS = 50;                               // words, phrases and under: values in one filter; thousands of #tag words would keep the server busy
async function calId(key) {
  const c = calIds.get(key);
  if (c && (c.id || Date.now() - c.at < CAL_MISS_MS)) return c.id;
  const r = await wfGet("/nodes/" + encodeURIComponent(key));
  if (!r.ok && r.status !== 404) throw new Error(`WorkFlowy answered ${r.status} for the calendar page ${key}`);
  const node = r.ok && r.json ? (r.json.node || r.json) : null;
  const id = node && node.id ? node.id : null;
  calIds.set(key, { id, at: Date.now() });
  return id;
}
function dayNumber(name) {
  const raw = String(name || "");
  const t = /<time\b[^>]*\bstartDay="(\d+)"/i.exec(raw); if (t) return Number(t[1]);
  const s = stripHtml(raw);
  const iso = /\b\d{4}-\d{2}-(\d{2})\b/.exec(s); if (iso) return Number(iso[1]);
  const m = /(?:^|\D)(\d{1,2})(?=\D|$)/.exec(s); return m ? Number(m[1]) : 0;
}
async function calDays(keys) {                             // day node id -> "YYYY-MM-DD", for the days asked about that have a page
  const out = new Map(), want = new Set(keys);
  for (const mk of [...new Set(keys.map((k) => k.slice(0, 7)))]) {
    const mid = await calId(mk);
    if (!mid) continue;
    const [y, mo] = mk.split("-").map(Number), last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const seen = new Map();
    let readable = true;
    for (const c of idx.kids.get(mid) || []) {
      const d = dayNumber(c.name);
      if (!d || d > last || seen.has(d)) { readable = false; break; }
      seen.set(d, c.id);
    }
    if (readable && seen.size) {                           // check one against the API before trusting the names
      const [d0, id0] = seen.entries().next().value;
      if ((await calId(`${mk}-${String(d0).padStart(2, "0")}`)) !== id0) readable = false;
    }
    if (readable) { for (const [d, id] of seen) { const k = `${mk}-${String(d).padStart(2, "0")}`; if (want.has(k)) out.set(id, k); } continue; }
    for (const k of keys) if (k.startsWith(mk)) { const id = await calId(k); if (id) out.set(id, k); }
  }
  return out;
}
function dayOf(n, dayIds) {
  let p = n;
  for (let i = 0; p && i < 60; i++) {
    const pid = p.parent_id;
    if (!pid) return null;
    if (ISO_DAY.test(pid)) return pid;                     // added through the board since the last download: kept under the date key
    const k = dayIds.get(pid); if (k) return k;
    p = idx.byId.get(pid);
  }
  return null;
}
function tagDay(raw) {                                    // WorkFlowy's own date in a task (<time startYear="2026" startMonth="11" startDay="10" …>), with or without a time
  const m = /<time\b([^>]*)>/i.exec(String(raw || ""));
  if (!m) return null;
  const a = {}; for (const x of m[1].matchAll(/(\w+)="(\d+)"/g)) a[x[1]] = Number(x[2]);
  if (!a.startYear || !(a.startMonth >= 1 && a.startMonth <= 12) || !(a.startDay >= 1 && a.startDay <= 31)) return null;
  return `${a.startYear}-${String(a.startMonth).padStart(2, "0")}-${String(a.startDay).padStart(2, "0")}`;
}
// The calendar day a task sits on, read from the day page's own date (calendar > year > month > day), for showing and sorting
// results outside a due: range. null when it isn't on the calendar or the day page has no date in its name.
function calendarDay(n, rootId) {
  let p = n;
  for (let i = 0; p && i < 60; i++) {
    const pid = p.parent_id;
    if (!pid) return null;
    if (ISO_DAY.test(pid)) return pid;
    const d = idx.byId.get(pid), m = d && idx.byId.get(d.parent_id), y = m && idx.byId.get(m.parent_id);
    if (rootId && y && y.parent_id === rootId) {
      const t = tagDay(d.name); if (t) return t;
      let mk = null; for (const [k, v] of calIds) if (v.id === m.id && /^\d{4}-\d{2}$/.test(k)) { mk = k; break; }      // a month already looked up through the API
      const dn = dayNumber(d.name);
      return mk && dn >= 1 && dn <= 31 ? `${mk}-${String(dn).padStart(2, "0")}` : null;
    }
    p = d;
  }
  return null;
}
function underNode(n, rootId) {
  let p = n;
  for (let i = 0; p && i < 60; i++) {
    const pid = p.parent_id;
    if (!pid) return false;
    if (pid === rootId || ISO_DAY.test(pid)) return true;
    p = idx.byId.get(pid);
  }
  return false;
}

// ---- filter words: p:1-2  due:week  est:<30m  is:done  under:"Project"  plus ordinary search words, "phrases" and -words ----
function minutesOf(v) {
  const m = /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?$/.exec(v);
  return m && (m[1] || m[2]) ? Math.round(Number(m[1] || 0) * 60) + Number(m[2] || 0) : null;
}
function dueRange(v, today, ws) {
  const dow = keyDate(today).getUTCDay(), wk = addDaysKey(today, -(ws === "sun" ? dow : (dow + 6) % 7));
  const named = { today: [0, 0], tomorrow: [1, 1], yesterday: [-1, -1], overdue: [-OVERDUE_DAYS, -1] }[v];
  if (named) return [addDaysKey(today, named[0]), addDaysKey(today, named[1])];
  if (v === "week") return [wk, addDaysKey(wk, 6)];
  if (v === "nextweek") return [addDaysKey(wk, 7), addDaysKey(wk, 13)];
  if (v === "lastweek") return [addDaysKey(wk, -7), addDaysKey(wk, -1)];
  let m = /^(\d{1,3})d$/.exec(v); if (m) return [today, addDaysKey(today, Math.max(1, Number(m[1])) - 1)];
  if (ISO_DAY.test(v)) return [v, v];
  m = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/.exec(v); if (m && m[1] <= m[2]) return [m[1], m[2]];
  return null;
}
function parseFilter(q, today, ws) {
  const f = { prio: null, est: null, due: null, state: "open", types: "todo", under: [], notUnder: [], not: { prio: [], est: [], due: [] }, errors: [] };
  const text = String(q || "").replace(/(^|\s)(-?)(p|due|est|is|under):(?:"([^"]*)"?|(\S*))/gi, (all, lead, neg, key, quoted, bare) => {
    const v = (quoted !== undefined ? quoted : bare || "").trim().toLowerCase();
    key = key.toLowerCase();
    const put = (k, x) => { if (neg) f.not[k].push(x); else f[k] = x; };      // -p:1 leaves matches out
    if (key === "under") { if (v) (neg ? f.notUnder : f.under).push(v); return lead || " "; }
    if (key === "p") {
      const m = /^([1-4])(?:-([1-4]))?$/.exec(v);
      if (v === "none" || v === "any") put("prio", v);
      else if (m) put("prio", [Number(m[1]), Number(m[2] || m[1])].sort());
      else f.errors.push(`p:${v} (use p:1, p:1-2, p:none or p:any)`);
    } else if (key === "est") {
      const m = /^(<=|>=|<|>)?(.+)$/.exec(v), mins = m ? minutesOf(m[2]) : null;
      if (v === "none" || v === "any") put("est", v);
      else if (mins !== null) put("est", { op: m[1] || "<=", mins });
      else f.errors.push(`est:${v} (use est:none, est:any, est:<30m or est:>=1h)`);
    } else if (key === "due") {
      if (v === "none" || v === "any") put("due", v);
      else {
        const r = dueRange(v, today, ws);
        if (!r) f.errors.push(`due:${v} (use today, tomorrow, overdue, week, nextweek, 7d, a date like 2026-11-04, or a range like 2026-11-01..2026-11-15)`);
        else if ((keyDate(r[1]) - keyDate(r[0])) / 86400000 >= DUE_MAX_DAYS) f.errors.push(`due:${v} covers more than ${DUE_MAX_DAYS} days`);
        else put("due", r);
      }
    } else if (key === "is") {
      if (neg) { if (v === "done") f.state = "open"; else if (v === "open") f.state = "done"; else f.errors.push(`-is:${v} (use -is:done or -is:open)`); }
      else if (["open", "done", "any"].includes(v)) f.state = v;
      else if (v === "todo") f.types = "todo";
      else if (v === "all") f.types = "all";
      else f.errors.push(`is:${v} (use is:open, is:done, is:any or is:all)`);
    }
    return lead || " ";
  });
  f.text = text.trim();
  return f;
}
async function runFilter(q, today, ws) {
  const f = parseFilter(q, today, ws);
  if (f.errors.length) return { error: "Didn't understand " + f.errors.join("; ") };
  const { include, exclude } = parseQuery(f.text);
  if (include.length + exclude.length + f.under.length + f.notUnder.length > FILTER_MAX_TERMS) return { error: `That filter has too many words (the limit is ${FILTER_MAX_TERMS}).` };
  const whole = (t) => /^[#@]/.test(t);                   // #tag and @person match whole words ("#work" isn't "#workshop")
  let dayIds = null, calRoot = null;
  const dues = [f.due, ...f.not.due].filter(Boolean), ranges = dues.filter(Array.isArray), dated = dues.length > ranges.length;
  if (ranges.length) {
    const keys = new Set();
    for (const r of ranges) for (let k = r[0]; k <= r[1]; k = addDaysKey(k, 1)) keys.add(k);
    dayIds = await calDays([...keys]);
  }
  // due:none / due:any need the calendar page; without a due: word it only supplies each result's day, so a refusal (say a 429) leaves the days blank instead of failing the filter.
  try { calRoot = await calId("calendar"); } catch (e) { if (dues.length) throw e; calRoot = null; }
  if (!idx) throw Object.assign(new Error("The outline copy was cleared; try again."), { status: 503 });
  const prioIs = (c, pr) => (c === "none" ? !pr : c === "any" ? !!pr : pr >= c[0] && pr <= c[1]);
  const estIs = (c, est) => (c === "none" ? !est : c === "any" ? !!est : !!est && { "<": est < c.mins, "<=": est <= c.mins, ">": est > c.mins, ">=": est >= c.mins }[c.op]);
  const dueIs = (c, day, has) => (c === "none" ? !has : c === "any" ? has : !!day && day >= c[0] && day <= c[1]);
  let found = [];
  for (const n of idx.byId.values()) {
    if (f.types === "todo" && n.layoutMode !== "todo") continue;
    if (f.state === "open" ? n.completedAt : f.state === "done" ? !n.completedAt : false) continue;
    const pr = parsePrio(n.lname), est = parseEst(n.lname);
    if ((f.prio && !prioIs(f.prio, pr)) || f.not.prio.some((c) => prioIs(c, pr))) continue;
    if ((f.est && !estIs(f.est, est)) || f.not.est.some((c) => estIs(c, est))) continue;
    if (exclude.some((t) => hasTerm(n.lname, t, whole(t)) || hasTerm(n.lnote, t, whole(t)))) continue;
    if (!include.every((t) => hasTerm(n.lname, t, whole(t)) || hasTerm(n.lnote, t, whole(t)))) continue;
    if (f.under.length || f.notUnder.length) {
      const lp = pathNames(n).map((x) => x.toLowerCase());
      if (!f.under.every((u) => lp.some((x) => x.includes(u))) || f.notUnder.some((u) => lp.some((x) => x.includes(u)))) continue;
    }
    // A WorkFlowy date in the task is its due date; otherwise it is due on the calendar day it sits on.
    const tagged = tagDay(n.name);
    let day = tagged;
    if (dayIds && !day) day = dayOf(n, dayIds);
    if (dues.length) {
      const has = dated && (!!tagged || underNode(n, calRoot));
      if ((f.due && !dueIs(f.due, day, has)) || f.not.due.some((c) => dueIs(c, day, has))) continue;
    }
    if (!day) day = calendarDay(n, calRoot);
    found.push({ n, pr, est, day });
  }
  found = oncePerTask(found);
  found.sort((a, b) => PRIO_RANK[a.pr] - PRIO_RANK[b.pr] || (a.day || "9999").localeCompare(b.day || "9999") || b.n.modifiedAt - a.n.modifiedAt);
  const open = found.filter((x) => !x.n.completedAt);
  return {
    total: found.length,
    estTotal: open.reduce((s, x) => s + x.est, 0),
    noEst: open.filter((x) => !x.est).length,
    hits: found.slice(0, FILTER_LIMIT).map(({ n, pr, est, day }) => ({
      id: n.id, name: maskTokens(stripHtml(n.name)), path: pathNames(n).map(maskTokens),
      todo: n.layoutMode === "todo", done: !!n.completedAt, prio: pr, est, day,
    })),
    limit: FILTER_LIMIT,
  };
}
async function serveFilter(url, res) {
  const p = url.searchParams;
  const today = ISO_DAY.test(p.get("today") || "") ? p.get("today") : zonedParts(Date.now()).key;
  try {
    const { throttled } = await ensureIndex(p.get("refresh") === "1");
    const r = await runFilter(p.get("q") || "", today, p.get("ws") === "sun" ? "sun" : "mon");
    if (r.error) return sendJson(res, 400, { error: r.error });
    sendJson(res, 200, { ...r, count: idx.byId.size, indexTime: idx.at, throttled });
  } catch (e) {
    sendJson(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message || fetchFailure(e) });
  }
}

/* ---------- Reminders ----------
   A task with a time in its text, like "Call dentist @2:30pm" or "@14:30", is a reminder for the day page it sits on.
   Nothing extra is stored in WorkFlowy: the time is part of the task. The board shows a bell badge and a popup,
   and this server can also send a push (ntfy or Pushover) when the time arrives, even with the board closed. */
const TIME_RE = /(^|\s)@(\d{1,2})(?::(\d{2}))?\s?([ap])\.?m\.?(?=$|[\s.,;!?)])|(^|\s)@(\d{1,2}):(\d{2})(?=$|[\s.,;!?)])/i;
function parseTime(text) {
  const m = TIME_RE.exec(text || "");
  if (!m) return null;
  let h, mi;
  if (m[4]) { h = Number(m[2]); mi = Number(m[3] || 0); if (h < 1 || h > 12) return null; h = (h % 12) + (m[4].toLowerCase() === "p" ? 12 : 0); }
  else { h = Number(m[6]); mi = Number(m[7]); if (h > 23) return null; }
  if (mi > 59) return null;
  return { h, mi, token: m[0].trim() };
}
// Early alerts: "!1h", "!1d" and "!1w" in a task's text remind you 1 hour, 1 day or 1 week before its time (9:00 when it has no time).
const LEAD_RE = /(^|\s)!(1[hdw])(?=$|[\s.,;!?)])/gi;
const LEAD_INFO = { "1h": { label: "1 hour", hours: 1 }, "1d": { label: "1 day", days: 1 }, "1w": { label: "1 week", days: 7 } };
const NO_TIME_H = 9;
function parseLeads(text) { const o = new Set(); for (const m of String(text || "").matchAll(LEAD_RE)) o.add(m[2].toLowerCase()); return ["1h", "1d", "1w"].filter((c) => o.has(c)); }
function dropLeads(text) { return String(text || "").replace(LEAD_RE, (m) => (/^\s/.test(m) ? " " : "")); }
const REMINDER_TZ = process.env.REMINDER_TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
try { new Intl.DateTimeFormat("en-US", { timeZone: REMINDER_TZ }); } catch (e) { console.error(`REMINDER_TZ "${REMINDER_TZ}" is not a time zone name (for example America/New_York).`); process.exit(1); }
const NTFY_TOPIC = (process.env.NTFY_TOPIC || "").trim();
const NTFY_URL = (process.env.NTFY_URL || "https://ntfy.sh").replace(/\/+$/, "");
const NTFY_TOKEN = (process.env.NTFY_TOKEN || "").trim();
const PUSHOVER_TOKEN = (process.env.PUSHOVER_TOKEN || "").trim();
const PUSHOVER_USER = (process.env.PUSHOVER_USER || "").trim();
const PUSH_ON = !!(NTFY_TOPIC || (PUSHOVER_TOKEN && PUSHOVER_USER));
const REMINDER_NESTED = process.env.REMINDER_NESTED !== "0";
const REMINDER_STATE = process.env.REMINDER_STATE || path.join(require("os").tmpdir(), "weekboard-reminders.json");
const REM_SCAN_MS = 3 * 60 * 1000, REM_WINDOW_MS = 15 * 60 * 1000, REM_MAX_BULLETS = 20;

function zonedParts(ts) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: REMINDER_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const o = {}; for (const p of f.formatToParts(new Date(ts))) o[p.type] = p.value;
  return { key: `${o.year}-${o.month}-${o.day}`, utc: Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) };
}
function zonedEpoch(key, h, mi) {                       // the moment key + h:mi happens in REMINDER_TZ
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = guess - (zonedParts(guess).utc - guess), at = guess - (zonedParts(first).utc - first);
  return zonedParts(at).utc === guess ? at : Math.max(first, at);      // an hour skipped by the clock change: just after it (2:30 becomes 3:30), not before
}
const rem = { key: "", items: [], scannedAt: 0, scanning: null, lastClient: 0, sent: {}, part: new Map(), error: "" };      // part: which services already got an alert that failed with another
try { rem.sent = JSON.parse(fs.readFileSync(REMINDER_STATE, "utf8")) || {}; } catch (e) {}
function remSaveSent() {
  const cut = Date.now() - 2 * 86400000;
  for (const k of Object.keys(rem.sent)) if (rem.sent[k] < cut) delete rem.sent[k];
  try { saveFile(REMINDER_STATE, JSON.stringify(rem.sent)); } catch (e) {}
}
async function remKids(parent) {
  const r = await fetch(`${BASE}/nodes?parent_id=${encodeURIComponent(parent)}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`WorkFlowy answered ${r.status}`);
  const j = await r.json();
  return Array.isArray(j.nodes) ? j.nodes : [];
}
function parseTag(raw) {                                   // WorkFlowy's own date tag: <time startYear="2026" startMonth="10" startDay="28" startHour="14" startMinute="30">
  const m = /<time\b([^>]*)>/i.exec(raw || "");
  if (!m) return null;
  const a = {}; for (const x of m[1].matchAll(/(\w+)="(\d+)"/g)) a[x[1]] = Number(x[2]);
  if (!a.startYear || !a.startMonth || !a.startDay || a.startHour === undefined || a.startMinute === undefined) return null;   // a date with no time isn't a reminder
  if (a.startHour > 23 || a.startMinute > 59) return null;
  const p2 = (n) => String(n).padStart(2, "0");
  return { key: `${a.startYear}-${p2(a.startMonth)}-${p2(a.startDay)}`, h: a.startHour, mi: a.startMinute };
}
function remItem(n, pageKey) {                              // returns a list: the reminder at the task's time, and one for each early alert
  if (n.completedAt) return [];
  const raw = n.name || "";
  const tag = parseTag(raw);
  const text0 = stripHtml(raw.replace(/<time\b[^>]*>.*?<\/time>/gi, ""));
  const leads = parseLeads(text0), text = dropRepeat(dropLeads(text0));
  const t = tag || parseTime(text);
  if (!t && !leads.length) return [];
  const day = tag ? tag.key : pageKey, h = t ? t.h : NO_TIME_H, mi = t ? t.mi : 0;
  const time = `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
  const name = maskTokens(dropMeta((t && t.token) ? text.replace(t.token, "") : text)) || "(task)";
  const out = [];
  if (t) out.push({ id: n.id, day, time, at: zonedEpoch(day, h, mi), name, lead: null });
  for (const c of leads) {
    const L = LEAD_INFO[c]; let at;
    if (L.hours) at = zonedEpoch(day, h, mi) - L.hours * 3600000;
    else { const [y, m, d] = day.split("-").map(Number); at = zonedEpoch(new Date(Date.UTC(y, m - 1, d - L.days)).toISOString().slice(0, 10), h, mi); }
    out.push({ id: n.id, day, time, at, name, lead: c, leadLabel: L.label });
  }
  return out;
}
async function remScan() {
  if (rem.scanning) return rem.scanning;
  rem.scanning = (async () => {
    try {
      const key = zonedParts(Date.now()).key;
      const [ky, km, kd] = key.split("-").map(Number);
      const nextKey = (i) => { const d = new Date(Date.UTC(ky, km - 1, kd + i)); return d.toISOString().slice(0, 10); };
      const nodes = await remKids(key);
      const items = [];
      const todos = nodes.filter((n) => n.data && n.data.layoutMode === "todo");
      if (REMINDER_NESTED) {
        const bullets = nodes.filter((n) => !(n.data && n.data.layoutMode === "todo") && !skipsAsNotes(n.name)).slice(0, REM_MAX_BULLETS);
        for (const b of bullets) { try { for (const n of await remKids(b.id)) if (n.data && n.data.layoutMode === "todo") todos.push(n); } catch (e) {} }
      }
      for (const n of todos) items.push(...remItem(n, key));
      for (let i = 1; i <= 7; i++) {                       // a date tag on a task sitting on a coming day page still fires on its own day; plain @times wait for their day
        const k = nextKey(i);
        try { for (const n of await remKids(k)) if (n.data && n.data.layoutMode === "todo") items.push(...remItem(n, k)); } catch (e) {}
      }
      items.sort((a, b) => a.at - b.at);
      rem.key = key; rem.items = items; rem.scannedAt = Date.now(); rem.error = "";
    } catch (e) { rem.error = e.message; rem.scannedAt = Date.now(); }
    finally { rem.scanning = null; }
  })();
  return rem.scanning;
}
// Sends to each service that is set up, except those in `had`. One failing doesn't keep the other from being tried; the error says which got it (e.sent).
async function pushSend(title, message, had = new Set()) {
  const sent = [], failed = [];
  const click = REMOTE ? PUBLIC.origin : undefined;
  if (NTFY_TOPIC && !had.has("ntfy")) try {
    const headers = { "Content-Type": "application/json" };
    if (NTFY_TOKEN) headers.Authorization = `Bearer ${NTFY_TOKEN}`;
    const r = await fetch(NTFY_URL, { method: "POST", headers, body: JSON.stringify({ topic: NTFY_TOPIC, title, message, tags: ["bell"], click }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`ntfy answered ${r.status}`);
    sent.push("ntfy");
  } catch (e) { failed.push(/^ntfy/.test(e.message) ? e.message : "ntfy: " + e.message); }
  if (PUSHOVER_TOKEN && PUSHOVER_USER && !had.has("Pushover")) try {
    const r = await fetch("https://api.pushover.net/1/messages.json", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: PUSHOVER_TOKEN, user: PUSHOVER_USER, title, message, url: click }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`Pushover answered ${r.status}`);
    sent.push("Pushover");
  } catch (e) { failed.push(/^Pushover/.test(e.message) ? e.message : "Pushover: " + e.message); }
  if (failed.length) { const e = new Error(failed.join("; ") + (sent.length ? ` (sent with ${sent.join(", ")})` : "")); e.sent = sent; throw e; }
  return sent;
}
// The list can be a few minutes old: ask WorkFlowy just before a push. False when the task was ticked, deleted, or given another time.
async function remStillDue(it) {
  try {
    const r = await wfGet("/nodes/" + encodeURIComponent(it.id));
    if (r.status === 404) return false;
    const n = r.ok && r.json ? (r.json.node || r.json) : null;
    if (!n || typeof n.name !== "string") return true;
    return remItem(n, it.day).some((x) => x.day === it.day && x.time === it.time && x.lead === it.lead);
  } catch (e) { return true; }                               // can't tell: rather one too many than none
}
async function remTick() {
  if (!PUSH_ON && Date.now() - rem.lastClient > 10 * 60 * 1000) return;       // nobody to tell: don't poll WorkFlowy
  if (Date.now() - rem.scannedAt > REM_SCAN_MS || rem.key !== zonedParts(Date.now()).key) await remScan();
  if (!PUSH_ON) return;
  const now = Date.now();
  let changed = false;
  for (const it of rem.items) {
    const k = `${it.id}|${it.day}|${it.time}` + (it.lead ? `|${it.lead}` : "");
    if (it.at > now || now - it.at > REM_WINDOW_MS || rem.sent[k]) continue;
    rem.sent[k] = now; changed = true;                                          // marked first, so a slow push can't send twice
    remStillDue(it).then((due) => (due ? pushSend(it.lead ? `In ${it.leadLabel} · ${it.day === zonedParts(now).key ? "" : it.day + " "}${it.time}` : `Reminder · ${it.time}`, it.name, rem.part.get(k)) : null))
      .then(() => { rem.part.delete(k); })
      .catch((e) => {                                                            // tried again in half a minute, but only with the service that failed
        console.error("Reminder push failed:", e.message);
        rem.part.set(k, new Set([...(rem.part.get(k) || []), ...(e.sent || [])])); delete rem.sent[k];
        if (rem.part.size > 200) rem.part.delete(rem.part.keys().next().value);
      });
  }
  if (changed) remSaveSent();
}
setInterval(() => { remTick().catch(() => {}); }, 30 * 1000).unref();
setTimeout(() => { remTick().catch(() => {}); }, 5000).unref();

/* ---------- Repeating tasks ----------
   A task with "!every week" (and friends) in its text gets its next copy made ahead of time, on the next date after its due date.
   Patterns: !every day | weekdays | week | month | month-end | year | 2 weeks | 3 days | mon,wed,fri   then optionally  until 2027-06-30  and/or  x10 (that many in all).
   The server looks at the pages from a week back to today every few minutes. The copy carries the same marker (with x counted down),
   so the chain goes on by itself. A date that has passed is skipped: the copy lands on the next date that is still ahead. */
const DOW_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DOW_PAT = "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";
const REPEAT_RE = new RegExp(`(^|\\s)!every\\s+(weekdays|month-end|(?:\\d+\\s*)?(?:day|week|month|year)s?|(?:${DOW_PAT})(?:\\s*,\\s*(?:${DOW_PAT}))*)(?:\\s+until\\s+(\\d{4}-\\d{2}-\\d{2}))?(?:\\s+x(\\d+))?(?=$|[\\s.,;!?)<])`, "i");
function parseRepeat(text) {
  const m = REPEAT_RE.exec(String(text || ""));
  if (!m) return null;
  const spec = m[2].toLowerCase().replace(/\s+/g, " ");
  let kind, n = 1, days = null;
  if (spec === "weekdays") kind = "weekdays";
  else if (spec === "month-end") kind = "month-end";
  else if (/^(\d+\s*)?(day|week|month|year)s?$/.test(spec)) { const q = /^(\d+)?\s*(day|week|month|year)s?$/.exec(spec); n = Math.max(1, Number(q[1] || 1)); kind = q[2]; }
  else { kind = "dows"; days = [...new Set(spec.split(/\s*,\s*/).map((d) => DOW_NAMES.indexOf(d.slice(0, 3))))].sort((a, b) => a - b); }
  return { kind, n, days, spec: m[2], until: m[3] || null, count: m[4] ? Number(m[4]) : null, token: m[0], lead: m[1] };
}
function keyDate(key) { const [y, mo, d] = key.split("-").map(Number); return new Date(Date.UTC(y, mo - 1, d)); }
function dateKey(d) { return d.toISOString().slice(0, 10); }
function addDaysKey(key, k) { const d = keyDate(key); d.setUTCDate(d.getUTCDate() + k); return dateKey(d); }
function addMonthsKey(key, k, endOfMonth, onDay) {            // onDay: the day of the month the series is really on (the 31st, now on the 28th)
  const d = keyDate(key), day = onDay || d.getUTCDate();
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(endOfMonth ? last : Math.min(day, last));
  return dateKey(t);
}
function nextRepeatKey(rep, from) {
  switch (rep.kind) {
    case "day": return addDaysKey(from, rep.n);
    case "week": return addDaysKey(from, 7 * rep.n);
    case "month": return addMonthsKey(from, rep.n, false);
    case "month-end": return addMonthsKey(from, 1, true);
    case "year": return addMonthsKey(from, 12 * rep.n, false);
    case "weekdays": { let k = addDaysKey(from, 1); while ([0, 6].includes(keyDate(k).getUTCDay())) k = addDaysKey(k, 1); return k; }
    case "dows": { let k = addDaysKey(from, 1); for (let i = 0; i < 7 && !rep.days.includes(keyDate(k).getUTCDay()); i++) k = addDaysKey(k, 1); return k; }
  }
  return null;
}
// The marker is read from the plain text, but the copy is made from the stored name, which may wrap it in formatting
// (<b>!every week x3</b>) or put &nbsp; before it. Returns null when a counter can't be found there, so a counted
// series is never copied with its count unchanged (which would repeat it forever).
function nextRepeatName(name, rep, tok) {
  if (name.includes(rep.token)) return name.replace(rep.token, tok);
  if (rep.count === null) return name;                       // nothing to count down: the marker can stay as it is
  const re = /(!every\b[\s\S]*?(?:\s|&nbsp;|>)x)(\d+)(?=$|[\s.,;!?)<&])/i;
  const m = re.exec(name);
  if (!m || Number(m[2]) !== rep.count) return null;
  return name.replace(re, (all, pre) => pre + (rep.count - 1));
}
function dropRepeat(s) { return String(s || "").replace(REPEAT_RE, (m, lead) => (lead ? " " : "")).replace(/\s{2,}/g, " ").trim(); }
function repeatTarget(rep, due, today, onDay) {             // the next date after the due date; when that has passed already, the first one still ahead
  if (rep.kind === "month" || rep.kind === "year") {         // counted from the due date itself: going month by month would stay on the 28th after February
    const step = (rep.kind === "year" ? 12 : 1) * rep.n;
    for (let i = 1; i <= 800; i++) { const k = addMonthsKey(due, step * i, false, onDay); if (k > today) return k; }
    return null;
  }
  let k = nextRepeatKey(rep, due);
  for (let i = 0; k && k <= today && i < 800; i++) k = nextRepeatKey(rep, k);
  return k;
}
function shiftTag(raw, key) {                               // move WorkFlowy's own date tag to another day, keeping its time and, for a range, its length
  return raw.replace(/<time\b([^>]*)>[^<]*<\/time>/i, (all, attrs) => {
    const hasT = /startHour="\d+"/.test(attrs) && /startMinute="\d+"/.test(attrs);
    const [y, mo, d] = key.split("-").map(Number);
    let a = attrs.replace(/startYear="\d+"/, `startYear="${y}"`).replace(/startMonth="\d+"/, `startMonth="${mo}"`).replace(/startDay="\d+"/, `startDay="${d}"`);
    const num = (k) => { const m = new RegExp(`\\b${k}="(\\d+)"`).exec(attrs); return m ? Number(m[1]) : null; };
    const dayText = (dt) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getUTCDay()]}, ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][dt.getUTCMonth()]} ${dt.getUTCDate()}`;
    const timeText = (h, mi) => `, ${((h + 11) % 12) + 1}:${String(mi).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
    let label = dayText(keyDate(key));
    if (hasT) label += timeText(num("startHour"), num("startMinute"));
    if (num("endYear") && num("endMonth") && num("endDay")) {
      const days = Math.max(0, Math.round((Date.UTC(num("endYear"), num("endMonth") - 1, num("endDay")) - Date.UTC(num("startYear"), num("startMonth") - 1, num("startDay"))) / 86400000));
      const e = keyDate(addDaysKey(key, days));
      a = a.replace(/endYear="\d+"/, `endYear="${e.getUTCFullYear()}"`).replace(/endMonth="\d+"/, `endMonth="${e.getUTCMonth() + 1}"`).replace(/endDay="\d+"/, `endDay="${e.getUTCDate()}"`);
      label += " - " + dayText(e) + (num("endHour") !== null && num("endMinute") !== null ? timeText(num("endHour"), num("endMinute")) : "");
    }
    return `<time ${a.trim()}>${label}</time>`;
  });
}
const REC_STATE = process.env.RECURRING_STATE || path.join(require("os").tmpdir(), "weekboard-recurring.json");
const RECURRING_ON = process.env.RECURRING !== "0";
const REC_UPTO = "#upto", REC_BACK_DAYS = 180;                // done[REC_UPTO]: the last day whose page was looked at completely; done["day:<id>"]: see recurringRun
const rec = { done: {}, running: null, last: 0, made: 0, error: "" };
try { rec.done = JSON.parse(fs.readFileSync(REC_STATE, "utf8")) || {}; } catch (e) { rec.done = {}; }
function recSave() { try { const keep = Object.keys(rec.done).slice(-2000); const o = {}; for (const k of keep) o[k] = rec.done[k]; if (rec.done[REC_UPTO]) o[REC_UPTO] = rec.done[REC_UPTO]; saveFile(REC_STATE, JSON.stringify(o)); } catch (e) {} }
const undropped = (name) => name.replace(/(?:\s|&nbsp;)+#dropped(?![\p{L}\p{N}_-])/giu, "");      // Review week's Drop is about this one: the next copy doesn't get its tag
function recSame(name) {                                    // what makes two copies "the same task": text without the date tag, the time, the counter
  return stripHtml(String(name || "").replace(/<time\b[^>]*>.*?<\/time>/gi, "")).replace(/\s+x\d+(?=$|\s)/gi, "").replace(/\s+/g, " ").trim().toLowerCase();
}
async function recMake(parentKey, body) {
  const r = await fetch(`${BASE}/nodes`, { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(sentBody("POST", "/nodes", { parent_id: parentKey, ...body, layoutMode: "todo", position: "bottom" })), signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  if (!r.ok) throw new Error(`WorkFlowy answered ${r.status} while creating a repeat`);
  const made = await r.json().catch(() => ({}));
  try { await patchCopy("POST", "/api/v1/nodes", storedBody({ parent_id: parentKey, ...body, layoutMode: "todo", position: "bottom" }), made); } catch (e) { /* the next refresh has it */ }
  return made;
}

// ---- Writing features: switches for the features that put things into WorkFlowy. Kept in a small file so they apply to every browser and to the phone page.
const FEATURES_FILE = process.env.FEATURES_STATE || path.join(__dirname, "weekboard-features.json");
const FEATURE_KEYS = ["tb", "rep", "notes", "mark"];          // time blocking, repeating tasks, notes bullets, priority/estimate/reminder items
let features = { tb: true, rep: true, notes: true, mark: true };
try { const f = readFileJson(FEATURES_FILE); for (const k of FEATURE_KEYS) if (f && f[k] === false) features[k] = false; } catch (e) { /* none saved: all on */ }
async function serveFeatures(req, res) {
  if (req.method === "POST") {
    let body; try { body = await readJson(req, 4096); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
    for (const k of FEATURE_KEYS) if (body && typeof body[k] === "boolean") features[k] = body[k];
    try { saveFile(FEATURES_FILE, JSON.stringify(features)); } catch (e) { return sendJson(res, 500, { error: "Couldn't save the writing-feature switches: " + e.message }); }
  }
  sendJson(res, 200, { ...features, repForced: !RECURRING_ON, hostname: require("os").hostname() });
}
// ---- How often a task was put off, for Review week ("moved 4 times"): counted here when the board or the phone moves a task to
// a later day; moving it to an earlier day (or Undo) takes one off. A new place on the same day, or a first day for a task from the Inbox, isn't
// putting it off. Only ids, days and counts are kept, for tasks moved in the last half year.
const MOVES_FILE = process.env.MOVES_STATE || path.join(__dirname, "weekboard-moves.json"), MOVES_MAX = 2000;
let moves = {};
try { const f = readFileJson(MOVES_FILE); for (const [id, m] of Object.entries(f || {})) if (/^[A-Za-z0-9_-]{1,64}$/.test(id) && m && Number.isInteger(m.n) && ISO_DAY.test(m.day || "") && Number(m.at)) moves[id] = { n: m.n, day: m.day, at: Number(m.at) }; } catch (e) { /* none saved yet */ }
// Which day a line was last seen on (a task in a group: the group's day), from the lists the pages read, so a move knows where it came from. In memory only.
const daySeen = new Map(), DAY_SEEN_MAX = 20000, seenDay = (parent) => (ISO_DAY.test(String(parent || "")) ? String(parent) : daySeen.get(parent));
function seeDay(id, day) { daySeen.delete(id); if (day) daySeen.set(id, day); if (daySeen.size > DAY_SEEN_MAX) daySeen.delete(daySeen.keys().next().value); }
function noteList(parent, text) {
  const day = seenDay(parent); if (!day) return;
  try { for (const n of JSON.parse(text).nodes || []) if (n && typeof n.id === "string") seeDay(n.id, day); } catch (e) { /* not a list */ }
}
function noteMove(method, apiPath, sent) {
  const m = /^\/nodes\/([A-Za-z0-9_-]{1,64})(\/move)?$/.exec(apiPath); if (!m) return;
  const id = m[1], old = moves[id];
  if (method === "DELETE") { daySeen.delete(id); if (!old) return; delete moves[id]; }
  else {
    if (!m[2]) return;
    const to = seenDay(sent && sent.parent_id), from = daySeen.get(id) || (old && old.day);
    seeDay(id, to);
    if (!to || !from || to === from) return;
    const n = Math.max(0, (old ? old.n : 0) + (to > from ? 1 : -1));
    if (n) moves[id] = { n, day: to, at: Date.now() }; else if (old) delete moves[id]; else return;
  }
  const keep = Object.entries(moves).filter((x) => Date.now() - x[1].at < 183 * 864e5).sort((a, b) => b[1].at - a[1].at).slice(0, MOVES_MAX);
  moves = Object.fromEntries(keep);
  try { saveFile(MOVES_FILE, JSON.stringify(moves)); } catch (e) { /* the move itself worked; this count is a nicety */ }
}
// ---- Time blocking data (the Day template and the quick blocks list), kept here so every browser sees the same ones, with or without "Share these settings".
const TIMEBLOCKS_FILE = process.env.TIMEBLOCKS_STATE || path.join(__dirname, "weekboard-timeblocks.json");
const tbLoad = () => { return readFileJson(TIMEBLOCKS_FILE) || {}; };
const tbSaveFile = (cur) => saveFile(TIMEBLOCKS_FILE, JSON.stringify(cur));
// "Prepare a week ahead": on a trigger day (Friday → next week, Monday → this week) and time, write the Day template's blocks for the coming week(s) into WorkFlowy.
function weekAutoClean(v) {
  if (!v || typeof v !== "object") return null;
  const day = v.day === "mon" ? "mon" : "fri", m = /^(\d{1,2}):(\d{2})$/.exec(String(v.time || ""));
  const time = m && +m[1] < 24 && +m[2] < 60 ? String(+m[1]).padStart(2, "0") + ":" + m[2] : "18:00";
  const weeks = Math.min(4, Math.max(1, Math.round(Number(v.weeks)) || 1));
  return { on: v.on === true, day, time, weeks };
}
async function serveTimeblocks(req, res) {
  if (req.method === "POST") {
    let body; try { body = await readJson(req, 64 * 1024); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
    const cur = tbLoad();
    for (const k of ["tbTemplate", "tbPresets", "tbSkips", "tbAuto"]) { const v = body && body[k]; if (typeof v === "string" && v.length <= 30000) cur[k] = v; else if (v === null) delete cur[k]; }
    if (body && body.weekAuto) {
      const n = weekAutoClean(body.weekAuto), o = weekAutoClean(cur.weekAuto);
      if (n) cur.weekAuto = { ...n, since: o && o.on === n.on && o.day === n.day && o.time === n.time ? (cur.weekAuto.since || Date.now()) : Date.now() };   // a new schedule never fills a trigger that has already passed
    }
    try { tbSaveFile(cur); } catch (e) { return sendJson(res, 500, { error: "Couldn't save the time blocking data: " + e.message }); }
  }
  const cur = tbLoad(); const out = {}; for (const k of ["tbTemplate", "tbPresets", "tbSkips", "tbAuto"]) out[k] = typeof cur[k] === "string" ? cur[k] : null;
  out.weekAuto = weekAutoClean(cur.weekAuto) || { on: false, day: "fri", time: "18:00", weeks: 1 };
  out.weekAutoLast = cur.weekAutoLast || null;
  out.tb = features.tb;
  sendJson(res, 200, out);
}
/* ---------- Today digest, shown automatically ----------
   { on, time: "08:30", weekdays, last: "2026-12-21" } kept in the time-blocking state file (no new file to set up).
   The board pages open the digest at that time, or on load later that day if it hasn't been shown; `last` is the day it
   was last shown, so every browser and the desktop app show it once a day between them. */
const DIGEST_DEF = { on: false, time: "08:30", weekdays: true, last: null, week: { on: false, time: "08:30", last: null } };   // week: Your week (standalone), on Mondays, last = that Monday
function digestClean(x) {
  const o = { ...DIGEST_DEF };
  if (x && typeof x === "object") {
    if (typeof x.on === "boolean") o.on = x.on;
    if (typeof x.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)) o.time = x.time;
    if (typeof x.weekdays === "boolean") o.weekdays = x.weekdays;
    if (typeof x.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.last)) o.last = x.last;
    const w = x.week && typeof x.week === "object" ? x.week : {};
    o.week = { on: typeof w.on === "boolean" ? w.on : false, time: typeof w.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(w.time) ? w.time : "08:30",
      last: typeof w.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(w.last) ? w.last : null };
  }
  return o;
}
async function serveDigestAuto(req, res) {
  if (req.method === "POST") {
    let body; try { body = await readJson(req, 4096); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
    const cur = tbLoad(), d = digestClean(cur.digestAuto);
    const day = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (body && typeof body.seen === "string") { if (day(body.seen) && (!d.last || body.seen > d.last)) d.last = body.seen; }
    else if (body && typeof body.seenWeek === "string") { if (day(body.seenWeek) && (!d.week.last || body.seenWeek > d.week.last)) d.week.last = body.seenWeek; }
    else if (body && body.week && typeof body.week === "object") d.week = digestClean({ week: { ...d.week, ...body.week, last: d.week.last } }).week;
    else Object.assign(d, digestClean({ ...d, ...body, last: d.last, week: d.week }));
    cur.digestAuto = d;
    try { tbSaveFile(cur); } catch (e) { return sendJson(res, 500, { error: "Couldn't save the digest setting: " + e.message }); }
  }
  sendJson(res, 200, digestClean(tbLoad().digestAuto));
}

/* ---------- Calendar overlay (read-only) ----------
   Reads one or more private iCal (ICS) feeds, such as Google Calendar's "Secret address in iCal format", and shows them on the
   board as busy time. Nothing is ever written back to the calendar, and events are never copied into WorkFlowy. The feed addresses
   are kept in weekboard-calendar.json next to server.js (or in CALENDAR_ICS_URLS) and are never sent to a browser: the pages
   only receive events. Feeds are fetched at most every CALENDAR_REFRESH_MIN minutes (default 10). */
const CAL_FILE = process.env.CALENDAR_STATE || path.join(__dirname, "weekboard-calendar.json");
const CAL_TTL_MS = Math.max(1, Number(process.env.CALENDAR_REFRESH_MIN) || 10) * 60 * 1000;
const CAL_MAX_BYTES = 8 * 1024 * 1024, CAL_MAX_CALS = 8, CAL_MAX_RANGE_DAYS = 62;
const CAL_COLORS = ["#4285f4", "#0b8043", "#8e24aa", "#e67c73", "#f6bf26", "#039be5", "#616161", "#d50000"];
const calCache = new Map();                                // calendar id -> { at, tried, events, name, owner, err }
const calInflight = new Map();

/* --- time zones --- */
const calDtf = new Map();
function calTzOk(tz) { try { new Intl.DateTimeFormat("en-CA", { timeZone: tz }); return true; } catch (e) { return false; } }
// Outlook and Exchange name zones the Windows way ("Pacific Standard Time"). From Unicode's list of Windows zones.
const CAL_WIN_TZ = new Map(("Dateline Standard Time=Etc/GMT+12|UTC-11=Etc/GMT+11|Aleutian Standard Time=America/Adak|Hawaiian Standard Time=Pacific/Honolulu|Marquesas Standard Time=Pacific/Marquesas|Alaskan Standard Time=America/Anchorage|UTC-09=Etc/GMT+9|Pacific Standard Time (Mexico)=America/Tijuana|UTC-08=Etc/GMT+8|Pacific Standard Time=America/Los_Angeles|US Mountain Standard Time=America/Phoenix|Mountain Standard Time (Mexico)=America/Mazatlan|Mountain Standard Time=America/Denver|Yukon Standard Time=America/Whitehorse|Central America Standard Time=America/Guatemala|Central Standard Time=America/Chicago|Easter Island Standard Time=Pacific/Easter|Central Standard Time (Mexico)=America/Mexico_City|Canada Central Standard Time=America/Regina|SA Pacific Standard Time=America/Bogota|Eastern Standard Time (Mexico)=America/Cancun|Eastern Standard Time=America/New_York|Haiti Standard Time=America/Port-au-Prince|Cuba Standard Time=America/Havana|US Eastern Standard Time=America/Indiana/Indianapolis|Turks And Caicos Standard Time=America/Grand_Turk|Paraguay Standard Time=America/Asuncion|Atlantic Standard Time=America/Halifax|Venezuela Standard Time=America/Caracas|Central Brazilian Standard Time=America/Cuiaba|SA Western Standard Time=America/La_Paz|Pacific SA Standard Time=America/Santiago|Newfoundland Standard Time=America/St_Johns|Tocantins Standard Time=America/Araguaina|E. South America Standard Time=America/Sao_Paulo|SA Eastern Standard Time=America/Cayenne|Argentina Standard Time=America/Argentina/Buenos_Aires|Greenland Standard Time=America/Godthab|Montevideo Standard Time=America/Montevideo|Magallanes Standard Time=America/Punta_Arenas|Saint Pierre Standard Time=America/Miquelon|Bahia Standard Time=America/Bahia|UTC-02=Etc/GMT+2|Azores Standard Time=Atlantic/Azores|Cape Verde Standard Time=Atlantic/Cape_Verde|UTC=UTC|Coordinated Universal Time=UTC|GMT Standard Time=Europe/London|Greenwich Standard Time=Atlantic/Reykjavik|Sao Tome Standard Time=Africa/Sao_Tome|Morocco Standard Time=Africa/Casablanca|W. Europe Standard Time=Europe/Berlin|Central Europe Standard Time=Europe/Budapest|Romance Standard Time=Europe/Paris|Central European Standard Time=Europe/Warsaw|W. Central Africa Standard Time=Africa/Lagos|Jordan Standard Time=Asia/Amman|GTB Standard Time=Europe/Bucharest|Middle East Standard Time=Asia/Beirut|Egypt Standard Time=Africa/Cairo|E. Europe Standard Time=Europe/Chisinau|Syria Standard Time=Asia/Damascus|West Bank Standard Time=Asia/Hebron|South Africa Standard Time=Africa/Johannesburg|FLE Standard Time=Europe/Kiev|Israel Standard Time=Asia/Jerusalem|South Sudan Standard Time=Africa/Juba|Kaliningrad Standard Time=Europe/Kaliningrad|Sudan Standard Time=Africa/Khartoum|Libya Standard Time=Africa/Tripoli|Namibia Standard Time=Africa/Windhoek|Arabic Standard Time=Asia/Baghdad|Turkey Standard Time=Europe/Istanbul|Arab Standard Time=Asia/Riyadh|Belarus Standard Time=Europe/Minsk|Russian Standard Time=Europe/Moscow|E. Africa Standard Time=Africa/Nairobi|Volgograd Standard Time=Europe/Volgograd|Iran Standard Time=Asia/Tehran|Arabian Standard Time=Asia/Dubai|Astrakhan Standard Time=Europe/Astrakhan|Azerbaijan Standard Time=Asia/Baku|Russia Time Zone 3=Europe/Samara|Mauritius Standard Time=Indian/Mauritius|Saratov Standard Time=Europe/Saratov|Georgian Standard Time=Asia/Tbilisi|Caucasus Standard Time=Asia/Yerevan|Afghanistan Standard Time=Asia/Kabul|West Asia Standard Time=Asia/Tashkent|Qyzylorda Standard Time=Asia/Qyzylorda|Ekaterinburg Standard Time=Asia/Yekaterinburg|Pakistan Standard Time=Asia/Karachi|India Standard Time=Asia/Kolkata|Sri Lanka Standard Time=Asia/Colombo|Nepal Standard Time=Asia/Kathmandu|Central Asia Standard Time=Asia/Almaty|Bangladesh Standard Time=Asia/Dhaka|Omsk Standard Time=Asia/Omsk|Myanmar Standard Time=Asia/Yangon|SE Asia Standard Time=Asia/Bangkok|Altai Standard Time=Asia/Barnaul|W. Mongolia Standard Time=Asia/Hovd|North Asia Standard Time=Asia/Krasnoyarsk|N. Central Asia Standard Time=Asia/Novosibirsk|Tomsk Standard Time=Asia/Tomsk|China Standard Time=Asia/Shanghai|North Asia East Standard Time=Asia/Irkutsk|Singapore Standard Time=Asia/Singapore|W. Australia Standard Time=Australia/Perth|Taipei Standard Time=Asia/Taipei|Ulaanbaatar Standard Time=Asia/Ulaanbaatar|Aus Central W. Standard Time=Australia/Eucla|Transbaikal Standard Time=Asia/Chita|Tokyo Standard Time=Asia/Tokyo|North Korea Standard Time=Asia/Pyongyang|Korea Standard Time=Asia/Seoul|Yakutsk Standard Time=Asia/Yakutsk|Cen. Australia Standard Time=Australia/Adelaide|AUS Central Standard Time=Australia/Darwin|E. Australia Standard Time=Australia/Brisbane|AUS Eastern Standard Time=Australia/Sydney|West Pacific Standard Time=Pacific/Port_Moresby|Tasmania Standard Time=Australia/Hobart|Vladivostok Standard Time=Asia/Vladivostok|Lord Howe Standard Time=Australia/Lord_Howe|Bougainville Standard Time=Pacific/Bougainville|Russia Time Zone 10=Asia/Srednekolymsk|Magadan Standard Time=Asia/Magadan|Norfolk Standard Time=Pacific/Norfolk|Sakhalin Standard Time=Asia/Sakhalin|Central Pacific Standard Time=Pacific/Guadalcanal|Russia Time Zone 11=Asia/Kamchatka|New Zealand Standard Time=Pacific/Auckland|UTC+12=Etc/GMT-12|Fiji Standard Time=Pacific/Fiji|Chatham Islands Standard Time=Pacific/Chatham|UTC+13=Etc/GMT-13|Tonga Standard Time=Pacific/Tongatapu|Samoa Standard Time=Pacific/Apia|Line Islands Standard Time=Pacific/Kiritimati").split("|").map((x) => { const i = x.lastIndexOf("="); return [x.slice(0, i).toLowerCase(), x.slice(i + 1)]; }));
function calTzName(id) {                                   // a TZID as a zone name this server knows, or "" when it can't tell
  const t = String(id || "").trim(); if (!t) return "";
  const win = CAL_WIN_TZ.get(t.toLowerCase()); if (win && calTzOk(win)) return win;
  if (calTzOk(t)) return t;
  const m = /([A-Za-z_]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?)$/.exec(t); return m && calTzOk(m[1]) ? m[1] : "";      // "/mozilla.org/20050126_1/Europe/Berlin"
}
function calTzWall(tz, ms) {                               // what the clock on the wall of `tz` reads at `ms`, as a UTC number
  let f = calDtf.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }); calDtf.set(tz, f); }
  const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second);
}
function calTzEpoch(tz, y, mo, d, h, mi, s) {              // the moment the wall clock of `tz` reads y-mo-d h:mi:s
  const guess = Date.UTC(y, mo - 1, d, h, mi, s || 0);
  let at = guess - (calTzWall(tz, guess) - guess);
  at = guess - (calTzWall(tz, at) - at);
  if (calTzWall(tz, at) !== guess) { const t0 = guess - 30 * 36e5; at = guess - (calTzWall(tz, t0) - t0); }   // that wall time doesn't exist (clocks went forward): use the offset from before, so 2:00 becomes 3:00
  return at;
}

/* --- reading the file --- */
function calLines(text) {
  const out = [];
  for (const l of String(text).replace(/\r\n?/g, "\n").split("\n")) {
    if ((l[0] === " " || l[0] === "\t") && out.length) out[out.length - 1] += l.slice(1); else out.push(l);
  }
  return out;
}
function calProp(line) {
  let colon = -1, q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') q = !q; else if (c === ":" && !q) { colon = i; break; } }
  if (colon < 1) return null;
  const parts = []; let cur = "", pq = false;
  for (const c of line.slice(0, colon)) { if (c === '"') pq = !pq; if (c === ";" && !pq) { parts.push(cur); cur = ""; } else cur += c; }
  parts.push(cur);
  const name = parts.shift().toUpperCase(), params = {};
  for (const p of parts) { const e = p.indexOf("="); if (e > 0) params[p.slice(0, e).toUpperCase()] = p.slice(e + 1).replace(/^"|"$/g, ""); }
  return { name, params, value: line.slice(colon + 1) };
}
const calText = (v) => String(v).replace(/\\[nN]/g, " ").replace(/\\([,;\\])/g, "$1").replace(/\s+/g, " ").trim();
function calDate(value, params, defTz) {                  // a DATE or DATE-TIME value
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(value).trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (m[4] === undefined) return { date: true, y, mo, d, key: `${m[1]}-${m[2]}-${m[3]}`, ms: Date.UTC(y, mo - 1, d) };
  const h = +m[4], mi = +m[5], s = +(m[6] || 0);
  const tz = m[7] ? "UTC" : ((params && calTzName(params.TZID)) || defTz);
  return { date: false, y, mo, d, h, mi, s, tz, ms: tz === "UTC" ? Date.UTC(y, mo - 1, d, h, mi, s) : calTzEpoch(tz, y, mo, d, h, mi, s) };
}
function calDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v).trim());
  if (!m) return null;
  const ms = ((+m[2] || 0) * 7 + (+m[3] || 0)) * 864e5 + (+m[4] || 0) * 36e5 + (+m[5] || 0) * 6e4 + (+m[6] || 0) * 1e3;
  return m[1] === "-" ? -ms : ms;
}
const CAL_DAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function calRule(value, defTz) {
  const r = { freq: "", interval: 1, count: null, untilDn: null, untilMs: null, byDay: [], byMonthDay: [], byMonth: [], bySetPos: [], wkst: 1, unsupported: false };
  for (const part of String(value).split(";")) {
    const e = part.indexOf("="); if (e < 1) continue;
    const k = part.slice(0, e).toUpperCase(), v = part.slice(e + 1);
    if (k === "FREQ") r.freq = v.toUpperCase();
    else if (k === "INTERVAL") r.interval = Math.max(1, parseInt(v, 10) || 1);
    else if (k === "COUNT") r.count = Math.max(0, parseInt(v, 10) || 0);
    else if (k === "UNTIL") { const d = calDate(v, {}, defTz); if (d) { r.untilMs = d.ms; r.untilDn = Math.floor(Date.UTC(d.y, d.mo - 1, d.d) / 864e5); r.untilDate = d.date; } }
    else if (k === "BYDAY") { for (const t of v.split(",")) { const m = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(t.trim()); if (m) r.byDay.push({ ord: m[1] ? parseInt(m[1], 10) : 0, wd: CAL_DAYS[m[2].toUpperCase()] }); } }
    else if (k === "BYMONTHDAY") r.byMonthDay = v.split(",").map(Number).filter((n) => n && Math.abs(n) <= 31);
    else if (k === "BYMONTH") r.byMonth = v.split(",").map(Number).filter((n) => n >= 1 && n <= 12);
    else if (k === "BYSETPOS") r.bySetPos = v.split(",").map(Number).filter((n) => n && Math.abs(n) <= 366);
    else if (k === "WKST") r.wkst = CAL_DAYS[v.toUpperCase()] ?? 1;
    else if (k === "BYYEARDAY" || k === "BYWEEKNO" || k === "BYHOUR" || k === "BYMINUTE" || k === "BYSECOND") r.unsupported = true;
  }
  return r;
}
function calParse(text, defTz) {                          // -> { name, owner, events }
  const cal = { name: "", owner: "", events: [] };
  let ev = null, alarm = false;
  for (const line of calLines(text)) {
    const p = calProp(line); if (!p) continue;
    if (p.name === "BEGIN" && p.value.toUpperCase() === "VALARM") { alarm = true; continue; }
    if (p.name === "END" && p.value.toUpperCase() === "VALARM") { alarm = false; continue; }
    if (alarm) continue;                                  // a reminder inside an event has its own SUMMARY and DESCRIPTION
    if (p.name === "BEGIN" && p.value.toUpperCase() === "VEVENT") { ev = { uid: "", title: "", loc: "", start: null, end: null, dur: null, rule: null, ex: new Set(), rdates: [], recId: null, busy: true, cancelled: false, declined: false, attendees: [] }; continue; }
    if (p.name === "END" && p.value.toUpperCase() === "VEVENT") { if (ev && ev.start) cal.events.push(ev); ev = null; continue; }
    if (!ev) { if (p.name === "X-WR-CALNAME") cal.name = calText(p.value); continue; }
    switch (p.name) {
      case "UID": ev.uid = p.value.trim(); break;
      case "SUMMARY": ev.title = calText(p.value); break;
      case "LOCATION": ev.loc = calText(p.value); break;
      case "DTSTART": ev.start = calDate(p.value, p.params, defTz); break;
      case "DTEND": ev.end = calDate(p.value, p.params, defTz); break;
      case "DURATION": ev.dur = calDuration(p.value); break;
      case "RRULE": ev.rule = calRule(p.value, defTz); break;
      case "EXDATE": for (const v of p.value.split(",")) { const d = calDate(v, p.params, defTz); if (d) ev.ex.add(d.date ? d.key : d.ms); } break;
      case "RDATE": for (const v of p.value.split(",")) { const d = calDate(v.split("/")[0], p.params, defTz); if (d) ev.rdates.push(d); } break;
      case "RECURRENCE-ID": ev.recId = calDate(p.value, p.params, defTz); break;
      case "STATUS": if (/^CANCELLED$/i.test(p.value.trim())) ev.cancelled = true; break;
      case "TRANSP": if (/^TRANSPARENT$/i.test(p.value.trim())) ev.busy = false; break;
      case "X-MICROSOFT-CDO-BUSYSTATUS": if (/^FREE$/i.test(p.value.trim())) ev.busy = false; break;
      case "ATTENDEE": if (/^DECLINED$/i.test(p.params.PARTSTAT || "")) ev.attendees.push(p.value.replace(/^mailto:/i, "").toLowerCase()); break;
      default: break;
    }
  }
  const m = /@/.test(cal.name) ? cal.name.toLowerCase() : "";
  cal.owner = m;
  if (m) for (const e of cal.events) if (e.attendees.includes(m)) e.declined = true;       // a meeting you turned down doesn't take your time
  return cal;
}

/* --- repeating events, worked out on the event's own wall clock so a 9am meeting stays at 9am across daylight saving --- */
const calDn = (y, mo, d) => Math.floor(Date.UTC(y, mo - 1, d) / 864e5);
const calYmd = (n) => { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
const calDow = (n) => (((n + 4) % 7) + 7) % 7;
const calDim = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
const calKey = (n) => { const o = calYmd(n); return `${String(o.y).padStart(4, "0")}-${String(o.mo).padStart(2, "0")}-${String(o.d).padStart(2, "0")}`; };
function calMonthDays(r, y, mo, s) {                      // the days of one month a MONTHLY/YEARLY rule picks, ascending
  const dim = calDim(y, mo), first = calDn(y, mo, 1);
  let days = null;
  if (r.byDay.length) {
    const set = new Set();
    for (const { ord, wd } of r.byDay) {
      const all = []; for (let d = 1; d <= dim; d++) if (calDow(first + d - 1) === wd) all.push(d);
      if (!ord) all.forEach((d) => set.add(d)); else { const d = ord > 0 ? all[ord - 1] : all[all.length + ord]; if (d) set.add(d); }
    }
    days = [...set];
    if (r.byMonthDay.length) { const md = new Set(r.byMonthDay.map((d) => (d > 0 ? d : dim + d + 1))); days = days.filter((d) => md.has(d)); }
  } else if (r.byMonthDay.length) {
    days = [...new Set(r.byMonthDay.map((d) => (d > 0 ? d : dim + d + 1)))].filter((d) => d >= 1 && d <= dim);
  } else days = s.d <= dim ? [s.d] : [];
  days.sort((a, b) => a - b);
  if (r.bySetPos.length) { const pick = new Set(); for (const p of r.bySetPos) { const d = p > 0 ? days[p - 1] : days[days.length + p]; if (d) pick.add(d); } days = [...pick].sort((a, b) => a - b); }
  return days.map((d) => first + d - 1);
}
function calRuleDays(r, s, limitDn) {                     // ascending day numbers, from DTSTART up to limitDn (and the rule's own end)
  const startDn = calDn(s.y, s.mo, s.d), out = [], cap = 20000;
  const end = Math.min(limitDn, r.untilDn != null ? r.untilDn + 1 : Infinity);        // one day of slack: UNTIL is exact, and is checked on each occurrence
  const monthOk = (n) => !r.byMonth.length || r.byMonth.includes(calYmd(n).mo);
  if (r.freq === "DAILY") {
    for (let n = startDn; n <= end && out.length < cap; n += r.interval) {
      if (!monthOk(n)) continue;
      if (r.byMonthDay.length) { const o = calYmd(n), dim = calDim(o.y, o.mo); if (!r.byMonthDay.some((d) => (d > 0 ? d : dim + d + 1) === o.d)) continue; }
      if (r.byDay.length && !r.byDay.some((b) => b.wd === calDow(n))) continue;
      out.push(n);
    }
  } else if (r.freq === "WEEKLY") {
    const w0 = startDn - ((calDow(startDn) - r.wkst + 7) % 7);
    const wds = r.byDay.length ? r.byDay.map((b) => b.wd) : [calDow(startDn)];
    for (let ws = w0; ws <= end && out.length < cap; ws += 7 * r.interval) {
      const days = wds.map((wd) => ws + ((wd - r.wkst + 7) % 7)).sort((a, b) => a - b);
      for (const n of days) if (n >= startDn && n <= end && monthOk(n)) out.push(n);
    }
  } else if (r.freq === "MONTHLY") {
    let y = s.y, mo = s.mo;
    while (calDn(y, mo, 1) <= end && out.length < cap) {
      if (!r.byMonth.length || r.byMonth.includes(mo)) for (const n of calMonthDays(r, y, mo, s)) if (n >= startDn && n <= end) out.push(n);
      mo += r.interval; while (mo > 12) { mo -= 12; y++; }
    }
  } else if (r.freq === "YEARLY") {
    const months = r.byMonth.length ? [...r.byMonth].sort((a, b) => a - b) : [s.mo];
    for (let y = s.y; calDn(y, 1, 1) <= end && out.length < cap; y += r.interval) {
      for (const mo of months) for (const n of calMonthDays(r, y, mo, s)) if (n >= startDn && n <= end) out.push(n);
    }
  } else out.push(startDn);
  return r.count != null ? out.slice(0, r.count) : out;
}
function calInstances(ev, winFromMs, winToMs, defTz) {   // [{ startMs, endMs, startKey, endKey, allDay }] of one event inside the window
  const s = ev.start, allDay = s.date;
  let span;                                               // how long one occurrence lasts
  if (allDay) { const e = ev.end && ev.end.date ? ev.end : null; span = e ? Math.max(1, calDn(e.y, e.mo, e.d) - calDn(s.y, s.mo, s.d)) : (ev.dur ? Math.max(1, Math.round(ev.dur / 864e5)) : 1); }
  else span = ev.end && !ev.end.date ? Math.max(0, ev.end.ms - s.ms) : (ev.dur != null ? Math.max(0, ev.dur) : 0);
  const make = (startMs, startDn) => allDay
    ? { allDay: true, startMs, endMs: startMs + span * 864e5, startKey: calKey(startDn), endKey: calKey(startDn + span - 1) }
    : { allDay: false, startMs, endMs: startMs + span, startKey: "", endKey: "" };
  const inWin = (i) => i.endMs >= winFromMs && i.startMs <= winToMs;
  const out = [];
  const startDn = calDn(s.y, s.mo, s.d);
  const at = (n) => { const o = calYmd(n); return allDay ? Date.UTC(o.y, o.mo - 1, o.d) : (s.tz === "UTC" ? Date.UTC(o.y, o.mo - 1, o.d, s.h, s.mi, s.s) : calTzEpoch(s.tz, o.y, o.mo, o.d, s.h, s.mi, s.s)); };
  const skip = (i, n) => ev.ex.has(allDay ? calKey(n) : i.startMs);
  if (ev.rule && ev.rule.freq && !ev.rule.unsupported) {
    const limitDn = Math.floor(winToMs / 864e5) + 1;
    const un = ev.rule.untilMs;
    for (const n of calRuleDays(ev.rule, s, limitDn)) {
      const i = make(at(n), n);
      if (un != null && (allDay || ev.rule.untilDate ? n > ev.rule.untilDn : i.startMs > un)) continue;      // an end given as a date includes that whole day
      if (inWin(i) && !skip(i, n)) { i.recKey = allDay ? calKey(n) : i.startMs; out.push(i); }
    }
  } else {
    const i = make(s.ms, startDn); i.recKey = allDay ? s.key : s.ms;
    if (inWin(i) && !skip(i, startDn)) out.push(i);
  }
  for (const r of ev.rdates) {
    const rn = calDn(r.y, r.mo, r.d), i = make(r.date ? Date.UTC(r.y, r.mo - 1, r.d) : r.ms, rn);
    i.recKey = r.date ? r.key : r.ms;
    if (inWin(i) && !skip(i, rn) && !out.some((o) => o.recKey === i.recKey)) out.push(i);
  }
  return out;
}
function calExpand(parsed, winFromMs, winToMs, defTz) {   // all events of one parsed feed inside the window
  const overrides = new Map(), res = [];
  for (const e of parsed.events) if (e.recId) { if (!overrides.has(e.uid)) overrides.set(e.uid, new Set()); overrides.get(e.uid).add(e.recId.date ? e.recId.key : e.recId.ms); }
  for (const e of parsed.events) {
    if (e.cancelled || e.declined) continue;
    const hidden = !e.recId && overrides.get(e.uid);
    for (const i of calInstances(e, winFromMs, winToMs, defTz)) {
      if (hidden && hidden.has(i.recKey)) continue;
      res.push({ uid: e.uid, title: e.title, loc: e.loc, busy: e.busy, ...i });
    }
  }
  return res;
}

/* --- settings, fetching, cache --- */
function calConfigLoad() {
  const cfg = readFileJson(CAL_FILE) || {};
  const list = Array.isArray(cfg.calendars) ? cfg.calendars.filter((c) => c && typeof c.url === "string" && c.url) : [];
  const env = String(process.env.CALENDAR_ICS_URLS || "").split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  env.forEach((line, i) => {                               // "Name|address" or just the address
    const bar = line.indexOf("|"), named = bar > 0 && !/^(https?|webcal):/i.test(line);
    list.push({ id: "env" + (i + 1), name: named ? line.slice(0, bar).trim() : "Calendar " + (i + 1), url: named ? line.slice(bar + 1).trim() : line, color: CAL_COLORS[list.length % CAL_COLORS.length], on: true, env: true });
  });
  const h = cfg.hours || {}, from = Number.isInteger(h.from) && h.from >= 0 && h.from < 24 ? h.from : 8, to = Number.isInteger(h.to) && h.to > from && h.to <= 24 ? h.to : (from < 18 ? 18 : 24);
  return { titles: cfg.titles !== false, hours: { from, to }, calendars: list };
}
function calConfigSave(cfg) {
  const keep = cfg.calendars.filter((c) => !c.env).map((c) => ({ id: c.id, name: c.name, url: c.url, color: c.color, on: c.on !== false }));
  saveFile(CAL_FILE, JSON.stringify({ titles: cfg.titles !== false, hours: cfg.hours, calendars: keep }, null, 1), { mode: 0o600 });
}
function calUrlClean(u, guard = REMOTE) {                  // null when the address can't be used
  let x; try { x = new URL(String(u).trim().replace(/^webcal:/i, "https:")); } catch (e) { return null; }
  if (!/^https?:$/.test(x.protocol)) return null;
  const h = x.hostname.toLowerCase().replace(/\.$/, "");
  if (guard && (h === "localhost" || /\.(localhost|local|internal|lan)$/.test(h) || (net.isIP(h.replace(/^\[|\]$/g, "")) && !calIpPublic(h.replace(/^\[|\]$/g, ""))))) return null;   // a signed-in visitor can't point the server at your own network
  return x.toString();
}
// Hosted boards may only read calendars from the public internet. The address is checked as typed, again after every redirect, and
// once more when its name is looked up (the connection uses exactly the addresses that were checked).
const calV4Private = new net.BlockList(), calV6Public = new net.BlockList(), calV6Odd = new net.BlockList(), calNat64 = new net.BlockList();
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]]) calV4Private.addSubnet(a, n, "ipv4");
calV6Public.addSubnet("2000::", 3, "ipv6");
calV6Odd.addSubnet("2002::", 16, "ipv6"); calV6Odd.addSubnet("2001::", 32, "ipv6");      // these carry an IPv4 address inside
calNat64.addSubnet("64:ff9b::", 96, "ipv6");              // an IPv6-only network reaches IPv4 hosts through these: the last 32 bits are the IPv4 address
function calIpPublic(ip) {
  const a = String(ip).split("%")[0], v = net.isIP(a);
  if (v === 4) return !calV4Private.check(a, "ipv4");
  if (v === 6 && calNat64.check(a, "ipv6")) {
    const p = new URL(`http://[${a}]/`).hostname.slice(1, -1).split("::")[1].split(":").map((x) => parseInt(x || "0", 16)), lo = p.pop(), hi = p.pop() || 0;
    return calIpPublic([hi >> 8, hi & 255, lo >> 8, lo & 255].join("."));
  }
  return v === 6 && calV6Public.check(a, "ipv6") && !calV6Odd.check(a, "ipv6");
}
const CAL_BLOCKED = "that address can't be used" + (REMOTE ? ": it leads to a private network" : "");
function calLookup(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err);
    if (!list.length || !list.every((x) => calIpPublic(x.address))) return cb(new Error(CAL_BLOCKED));
    if (opts.all) cb(null, list); else cb(null, list[0].address, list[0].family);
  });
}
const calUnpackOne = (buf, enc) => new Promise((resolve, reject) => {
  const o = { maxOutputLength: CAL_MAX_BYTES, finishFlush: zlib.constants.Z_SYNC_FLUSH }, done = (e, out) => (e ? reject(e) : resolve(out));
  if (enc === "gzip" || enc === "x-gzip") zlib.gunzip(buf, o, done);
  else if (enc === "br") zlib.brotliDecompress(buf, { maxOutputLength: CAL_MAX_BYTES }, done);
  else if (enc === "deflate") (buf.length && (buf[0] & 15) === 8 ? zlib.inflate : zlib.inflateRaw)(buf, o, done);      // some servers leave out the zlib header
  else reject(new Error("unknown"));
});
async function calUnpack(buf, header) {                    // undoes Content-Encoding, last one first
  const encs = String(header || "").toLowerCase().split(",").map((x) => x.trim()).filter((x) => x && x !== "identity");
  if (encs.length > 3) throw new Error("the calendar sent a file that couldn't be unpacked");
  for (const enc of encs.reverse()) {
    if (!buf.length) break;
    try { buf = await calUnpackOne(buf, enc); }
    catch (e) { throw new Error(e.code === "ERR_BUFFER_TOO_LARGE" ? "the calendar file is too large" : "the calendar sent a file that couldn't be unpacked (" + enc.slice(0, 20) + ")"); }
  }
  return buf.toString("utf8");
}
function calGetOnce(url, signal, guard) {                  // { to } for a redirect, or { body, enc }
  return new Promise((resolve, reject) => {
    const opts = { signal, headers: { "User-Agent": "weekboard-calendar", Accept: "text/calendar, text/plain, */*", "Accept-Encoding": "gzip, deflate, br" } };
    if (guard) { opts.agent = false; opts.lookup = calLookup; }      // a direct connection: through a proxy, the proxy would look the name up and nothing could be checked. Without the guard, Node's own proxy settings apply.
    const req = (url.startsWith("https:") ? https : http).get(url, opts, (res) => {
      const fail = (m) => { reject(new Error(m)); req.destroy(); };
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) { resolve({ to: res.headers.location }); req.destroy(); return; }
      if (res.statusCode < 200 || res.statusCode > 299) return fail("the calendar answered " + res.statusCode);
      if (Number(res.headers["content-length"] || 0) > CAL_MAX_BYTES) return fail("the calendar file is too large");
      const chunks = []; let size = 0;
      res.on("data", (c) => { size += c.length; if (size > CAL_MAX_BYTES) return fail("the calendar file is too large"); chunks.push(c); });
      res.on("end", () => resolve({ body: Buffer.concat(chunks), enc: res.headers["content-encoding"] }));
      res.on("error", reject);
    });
    req.on("error", reject);
  });
}
// trusted: the address comes from CALENDAR_ICS_URLS, which only the owner of the server can set, so its own host may be private.
// A redirect to another host is checked like any other address.
async function calGet(address, trusted) {
  const signal = AbortSignal.timeout(15000);               // for all the hops together
  let url = calUrlClean(address, REMOTE && !trusted), guard = REMOTE && !trusted;
  if (!url) throw new Error(CAL_BLOCKED);
  const own = new URL(url).hostname;
  try {
    for (let hop = 0; hop <= 5; hop++) {
      const r = await calGetOnce(url, signal, guard);
      if (r.to === undefined) return await calUnpack(r.body, r.enc);
      let next = null; try { next = new URL(r.to, url); } catch (e) { /* not an address */ }
      guard = REMOTE && !(trusted && next && next.hostname === own);
      url = next && calUrlClean(next.toString(), guard);
      if (!url) throw new Error(CAL_BLOCKED);
    }
  } catch (e) { if (signal.aborted) throw new Error("the calendar didn't answer in time"); if (e.code) throw new Error("couldn't reach the calendar (" + e.code + ")"); throw e; }
  throw new Error("the calendar address redirects too many times");
}
const calHint = (u) => { try { const x = new URL(u); return x.hostname + " …" + u.slice(-5); } catch (e) { return "…" + String(u).slice(-5); } };
async function calFetch(c) {
  if (calInflight.has(c.id)) return calInflight.get(c.id);
  const job = (async () => {
    const old = calCache.get(c.id) || {};
    try {
      const text = await calGet(c.url, c.env === true);
      if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("that address isn't an iCal feed");
      const parsed = calParse(text, REMINDER_TZ);
      calCache.set(c.id, { at: Date.now(), tried: Date.now(), events: parsed, name: parsed.name, err: "" });
    } catch (e) {
      calCache.set(c.id, { ...old, tried: Date.now(), err: String(e.message || e) });
    } finally { calInflight.delete(c.id); }
  })();
  calInflight.set(c.id, job);
  return job;
}
const calStale = (c, force) => { const e = calCache.get(c.id); if (!e) return true; if (force) return Date.now() - (e.tried || 0) > 30000; return Date.now() - (e.err ? e.tried : e.at) > (e.err ? 60000 : CAL_TTL_MS); };
function calendarOn() { return calConfigLoad().calendars.some((c) => c.on !== false); }
async function calendarEvents(fromKey, toKey, force) {
  const cfg = calConfigLoad(), cals = cfg.calendars.filter((c) => c.on !== false);
  await Promise.all(cals.filter((c) => calStale(c, force)).map(calFetch));
  const pad = 864e5, winFrom = calTzEpoch(REMINDER_TZ, ...fromKey.split("-").map(Number), 0, 0, 0) - pad, winTo = calTzEpoch(REMINDER_TZ, ...toKey.split("-").map(Number), 23, 59, 59) + pad;
  const events = [], status = [];
  for (const c of cals) {
    const e = calCache.get(c.id);
    status.push({ id: c.id, name: c.name, color: c.color, ok: !!e && !e.err, error: e ? e.err : "", fetchedAt: e && e.at ? e.at : 0 });
    if (!e || !e.events) continue;
    for (const ev of calExpand(e.events, winFrom, winTo, REMINDER_TZ)) {
      events.push({ id: c.id + ":" + ev.uid + ":" + (ev.allDay ? ev.startKey : ev.startMs), cal: c.id, title: cfg.titles ? ev.title || "(no title)" : "Busy", loc: cfg.titles ? ev.loc : "", allDay: ev.allDay, start: ev.startMs, end: ev.endMs, startKey: ev.startKey, endKey: ev.endKey, busy: ev.busy });
    }
  }
  events.sort((a, b) => a.start - b.start || a.end - b.end);
  return { events, calendars: status, titles: cfg.titles };
}
async function serveCalendar(req, res, url) {
  const key = /^\d{4}-\d{2}-\d{2}$/;
  const today = zonedParts(Date.now()).key;
  const from = url.searchParams.get("from") || today;
  if (!key.test(from)) return sendJson(res, 400, { error: "from and to must be YYYY-MM-DD, with to not before from" });
  const to = url.searchParams.get("to") || addDaysKey(from, 6);
  if (!key.test(to) || to < from) return sendJson(res, 400, { error: "from and to must be YYYY-MM-DD, with to not before from" });
  if ((keyDate(to) - keyDate(from)) / 864e5 > CAL_MAX_RANGE_DAYS) return sendJson(res, 400, { error: "ask for at most " + CAL_MAX_RANGE_DAYS + " days at a time" });
  if (!calendarOn()) return sendJson(res, 200, { on: false, events: [], calendars: [], titles: true, hours: calConfigLoad().hours });
  try { sendJson(res, 200, { on: true, hours: calConfigLoad().hours, ...(await calendarEvents(from, to, url.searchParams.get("refresh") === "1")) }); }
  catch (e) { sendJson(res, 500, { error: "Couldn't read the calendar: " + e.message }); }
}
function calConfigView(cfg) {
  return { titles: cfg.titles, hours: cfg.hours, ttlMin: Math.round(CAL_TTL_MS / 60000), calendars: cfg.calendars.map((c) => { const e = calCache.get(c.id); return { id: c.id, name: c.name, color: c.color, on: c.on !== false, env: !!c.env, hint: calHint(c.url), ok: e ? !e.err : null, error: e ? e.err : "", fetchedAt: e && e.at ? e.at : 0 }; }) };
}
async function serveCalendarConfig(req, res) {
  if (req.method === "POST") {
    let body; try { body = await readJson(req, 64 * 1024); } catch (e) { return sendJson(res, 400, { error: "bad request" }); }
    const cur = calConfigLoad(), envOnes = cur.calendars.filter((c) => c.env), mine = new Map(cur.calendars.filter((c) => !c.env).map((c) => [c.id, c]));
    const next = [];
    const sent = Array.isArray(body.calendars) ? body.calendars : [...mine.values()].map((c) => ({ id: c.id }));        // no list sent (only the titles switch, say): leave the calendars as they are
    for (const c of sent) {
      if (!c || typeof c !== "object" || c.remove) continue;
      const old = c.id && mine.get(String(c.id));
      const url = c.url ? calUrlClean(c.url) : old && old.url;
      if (!url) return sendJson(res, 400, { error: c.url ? "That address can't be used. Paste the calendar's secret iCal address (https://…/basic.ics)." : "A calendar needs an address." });
      const given = (k) => (c[k] === undefined && old ? old[k] : c[k]);                      // what isn't sent stays as it was
      const color = /^#[0-9a-f]{6}$/i.test(given("color") || "") ? given("color") : CAL_COLORS[next.length % CAL_COLORS.length];
      next.push({ id: old ? old.id : "c" + crypto.randomBytes(4).toString("hex"), name: String(given("name") || "").trim().slice(0, 40) || "Calendar", url, color, on: given("on") !== false });
    }
    if (next.length + envOnes.length > CAL_MAX_CALS) return sendJson(res, 400, { error: "At most " + CAL_MAX_CALS + " calendars." });
    for (const c of next) { const old = mine.get(c.id); if (!old || old.url !== c.url) calCache.delete(c.id); }
    let hours = cur.hours;
    if (body.hours !== undefined) {
      const f = body.hours && body.hours.from, t = body.hours && body.hours.to;
      if (!Number.isInteger(f) || !Number.isInteger(t) || f < 0 || f > 23 || t < 1 || t > 24 || t <= f) return sendJson(res, 400, { error: "The free-time hours need a start (0-23) and a later end (1-24)." });
      hours = { from: f, to: t };
    }
    const next2 = { titles: body.titles === undefined ? cur.titles : body.titles !== false, hours, calendars: [...next, ...envOnes] };
    try { calConfigSave(next2); } catch (e) { return sendJson(res, 500, { error: "Couldn't save the calendar settings: " + e.message }); }
    await Promise.all(next.filter((c) => c.on !== false && calStale(c, true)).map(calFetch));       // so a bad address is reported now, not later
  }
  sendJson(res, 200, calConfigView(calConfigLoad()));
}
const wkAuto = { running: null };
const wkDow = (key) => keyDate(key).getUTCDay();
const wkMarkers = (name) => stripHtml(String(name || "")).replace(/(^|\s)(!p[1-4]|!blk|~(?:\d{1,2}(?:\.\d{1,2})?h(?:\d{1,2}m)?|\d{1,3}m)|\^\d{1,2}(?::\d{2})?\s*(?:am|pm)?)(?=$|[\s.,;!?)])/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
function wkBlockMins(name) {
  const m = /(^|\s)\^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=$|[\s.,;!?)])/i.exec(stripHtml(String(name || "")));
  if (!m) return null;
  let h = +m[2], mi = +(m[3] || 0); const ap = (m[4] || "").toLowerCase();
  if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
  return h * 60 + mi;
}
const wkToken = (h, mi) => (h >= 12 ? `^${h}:${String(mi).padStart(2, "0")}` : mi ? `^${h}:${String(mi).padStart(2, "0")}am` : `^${h}am`);
const wkEst = (m) => { const h = Math.floor(m / 60), r = m % 60; return "~" + (h ? h + "h" + (r ? r + "m" : "") : r + "m"); };
async function weekAutoRun() {
  if (wkAuto.running) return wkAuto.running;
  wkAuto.running = (async () => {
    const cur = tbLoad(), cfg = weekAutoClean(cur.weekAuto);
    if (!features.tb || !cfg || !cfg.on) return;
    const now = Date.now(), today = zonedParts(now).key, want = cfg.day === "mon" ? 1 : 5, [th, tm] = cfg.time.split(":").map(Number);
    let trig = today; while (wkDow(trig) !== want) trig = addDaysKey(trig, -1);
    let at = zonedEpoch(trig, th, tm); if (at > now) { trig = addDaysKey(trig, -7); at = zonedEpoch(trig, th, tm); }
    const done = cur.weekAutoDone || {};
    if (at < (cur.weekAuto.since || 0) || done[trig]) return;
    let tpl = {}, skips = {}; try { tpl = JSON.parse(cur.tbTemplate || "{}") || {}; } catch (e) {} try { skips = JSON.parse(cur.tbSkips || "{}") || {}; } catch (e) {}
    const made = cur.weekAutoMade || {};
    const first = cfg.day === "mon" ? trig : addDaysKey(trig, 3);
    let n = 0, err = "";
    try {
      for (let i = 0; i < cfg.weeks * 7; i++) {
        const dk = addDaysKey(first, i); if (dk < today) continue;
        const list = Array.isArray(tpl[wkDow(dk)]) ? tpl[wkDow(dk)] : []; if (!list.length) continue;
        const have = await remKids(dk), left = (skips[dk] || []).map((x) => String(x).toLowerCase());
        for (const b of list) {
          const mm = /^(\d{1,2}):(\d{2})$/.exec(b && b.start || ""), nm = String(b && b.name || "").trim(), len = Math.round(Number(b && b.mins));
          if (!mm || !nm || !(len > 0)) continue;
          const h = +mm[1], mi = +mm[2], mins = h * 60 + mi, sk = String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") + "|" + nm.toLowerCase(), mk = dk + "|" + sk;
          if (left.includes(sk) || made[mk] || have.some((x) => wkBlockMins(x.name) === mins && wkMarkers(x.name) === wkMarkers(nm))) continue;
          const name = `${nm.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")} ${wkToken(h, mi)} ${wkEst(len)} !blk`;
          await recMake(dk, { name }); made[mk] = 1; n++;
        }
      }
    } catch (e) { err = e.message; console.error("Prepare a week ahead:", e.message); }
    const fresh = tbLoad(); fresh.weekAutoMade = made;
    for (const k of Object.keys(made)) if (k.slice(0, 10) < addDaysKey(today, -14)) delete made[k];
    if (!err) { const d = fresh.weekAutoDone || {}; d[trig] = 1; for (const k of Object.keys(d)) if (k < addDaysKey(today, -60)) delete d[k]; fresh.weekAutoDone = d; }
    fresh.weekAutoLast = { at: Date.now(), made: n, error: err, from: first, weeks: cfg.weeks };
    try { tbSaveFile(fresh); } catch (e) { console.error("Prepare a week ahead: couldn't save progress:", e.message); }
  })().finally(() => { wkAuto.running = null; });
  return wkAuto.running;
}
setInterval(() => { weekAutoRun().catch(() => {}); }, 5 * 60 * 1000).unref(); setTimeout(() => { weekAutoRun().catch(() => {}); }, 30000).unref();
async function recurringRun() {
  if (!features.rep) return 0;                              // switched off in Settings → Features
  if (rec.running) return rec.running;
  rec.running = (async () => {
    let made = 0;
    const doneBefore = JSON.stringify(rec.done);
    try {
      const today = zonedParts(Date.now()).key;
      const cache = new Map(); const kids = async (k) => { if (!cache.has(k)) cache.set(k, await remKids(k)); return cache.get(k); };      // a day that can't be read is not an empty day
      let problem = "";
      const later = (e) => { if (!/answered 4(00|03|04)\b/.test(e.message)) whole = false; if (/\b429\b/.test(e.message)) throw e; problem = e.message; console.error("Repeating tasks:", e.message); };      // this one is tried again next time; the others go on (unless WorkFlowy says to slow down)
      // Pages from a week back to today (further back when the server was off longer): a copy then waits for its date, one step ahead.
      const week = addDaysKey(today, -7), far = addDaysKey(today, -REC_BACK_DAYS), upto = typeof rec.done[REC_UPTO] === "string" ? rec.done[REC_UPTO] : week;
      let whole = true;                                      // no page so far had a problem
      for (let page = upto < far ? far : upto < week ? upto : week; page <= today; page = addDaysKey(page, 1)) {
        let list; try { list = (await kids(page)).slice(); } catch (e) { later(e); continue; }
        if (REMINDER_NESTED) {
          const bullets = list.filter((n) => !(n.data && n.data.layoutMode === "todo") && !skipsAsNotes(n.name)).slice(0, REM_MAX_BULLETS);
          for (const b of bullets) { try { list.push(...(await remKids(b.id))); } catch (e) { later(e); } }
        }
        for (const n of list) try {
          if (!(n.data && n.data.layoutMode === "todo")) continue;
          const raw = undropped(n.name || ""), rep = parseRepeat(stripHtml(raw.replace(/<time\b[^>]*>.*?<\/time>/gi, "")) || raw);
          if (!rep || rec.done[n.id]) continue;
          const tag = parseTag(raw) || (/<time\b/i.test(raw) ? (() => { const a = /startYear="(\d+)"[^>]*startMonth="(\d+)"[^>]*startDay="(\d+)"/.exec(raw); return a ? { key: `${a[1]}-${String(a[2]).padStart(2, "0")}-${String(a[3]).padStart(2, "0")}` } : null; })() : null);
          const due = tag ? tag.key : page;
          if (rep.count !== null && rep.count <= 1) { rec.done[n.id] = "end"; continue; }
          // "Every month" on the 31st lands on Feb 28: the copy's id remembers the 31, as long as the copy stays on that date.
          const mark = rec.done["day:" + n.id], onDay = mark && mark.on === due ? mark.day : keyDate(due).getUTCDate();
          const target = repeatTarget(rep, due, today, onDay);
          const keepDay = (id) => { if (id && (rep.kind === "month" || rep.kind === "year") && keyDate(target).getUTCDate() < onDay) rec.done["day:" + id] = { day: onDay, on: target }; };
          if (!target || (rep.until && target > rep.until)) { rec.done[n.id] = "end"; continue; }
          const same = recSame(raw);
          const there = (await kids(target)).find((o) => o.id !== n.id && recSame(o.name) === same);
          if (there) { keepDay(there.id); rec.done[n.id] = target; continue; }   // already there
          const tok = rep.lead + "!every " + rep.spec + (rep.until ? " until " + rep.until : "") + (rep.count !== null ? " x" + (rep.count - 1) : "");
          const name = nextRepeatName(tag ? shiftTag(raw, target) : raw, rep, tok);
          if (name === null) { rec.done[n.id] = "unparsed"; console.warn(`Repeating task ${n.id}: couldn't find its x${rep.count} counter in the stored text, so no copy was made.`); continue; }
          const copy = await recMake(target, { name, ...(n.note ? { note: n.note } : {}) }); keepDay(copy && copy.item_id);
          cache.delete(target); rec.done[n.id] = target; made++; rec.made++;
        } catch (e) { later(e); }
        if (whole && page > (rec.done[REC_UPTO] || "")) rec.done[REC_UPTO] = page;
      }
      rec.error = problem;
    } catch (e) { rec.error = e.message; console.error("Repeating tasks:", e.message); }
    finally { rec.last = Date.now(); rec.running = null; if (made || JSON.stringify(rec.done) !== doneBefore) recSave(); }   // "end" and "already there" marks are kept too
    return made;
  })();
  return rec.running;
}
if (RECURRING_ON) { setInterval(() => { recurringRun().catch(() => {}); }, 10 * 60 * 1000).unref(); setTimeout(() => { recurringRun().catch(() => {}); }, 20000).unref(); }
async function serveRecurringRun(res) {
  if (!RECURRING_ON) return sendJson(res, 400, { error: "Repeating tasks are switched off on this server (RECURRING=0)." });
  if (!features.rep) return sendJson(res, 400, { error: "Repeating tasks are switched off in Settings → Features." });
  const made = await recurringRun();
  sendJson(res, 200, { made, error: rec.error });
}
async function serveReminders(url, res) {
  rem.lastClient = Date.now();
  if (url.searchParams.get("fresh") === "1" || Date.now() - rem.scannedAt > 90 * 1000 || rem.key !== zonedParts(Date.now()).key) await remScan();
  sendJson(res, 200, { now: Date.now(), tz: REMINDER_TZ, items: rem.items, error: rem.error, push: { ntfy: !!NTFY_TOPIC, pushover: !!(PUSHOVER_TOKEN && PUSHOVER_USER) } });
}
async function serveReminderTest(res) {
  if (!PUSH_ON) return sendJson(res, 400, { error: "No push service is set up. Set NTFY_TOPIC (or PUSHOVER_TOKEN and PUSHOVER_USER) on the server and restart it." });
  try { sendJson(res, 200, { sent: await pushSend("Week Board test", "Push notifications are working.") }); }
  catch (e) { sendJson(res, 502, { error: e.message }); }
}

// The two pages are filled in once (add-ons, the notes-bullet name, the mode) and kept until the file on disk changes.
// Only the script nonce differs per request, so each <script> gets a placeholder that is swapped for it.
const NONCE_SLOT = "__WB_NONCE__";
const pageCache = new Map();                              // file -> { parts, stamp, text }
function cachedPage(file, addons) {
  const c = pageCache.get(file);
  let made, stamp, text;
  try {
    if (c && c.stamp === pages.stamp(c.parts)) return c.text;
    made = pages.assemble(file); stamp = pages.stamp(made.parts); text = made.text;
  } catch (e) { if (c) return c.text; throw e; }           // being replaced right now: keep serving the last good copy
  if (c && !/<\/html>\s*$/.test(text)) return c.text;       // only half written so far
  if (addons === "mobile") text = withMobileAddons(text);
  else if (addons) text = withAddons(text);
  if (STORE) text = text.replace("<html", `<html data-storage="${STORE.name}"${STORE.mirrors === false ? ' data-mirrors="off"' : ""}`);
  text = text
    .replace(/(<meta name="notes-name" content=")[^"]*(")/, (_, a, b) => a + escapeAttr(NOTES_NAME) + b)   // the configured notes-bullet name
    .replace(/(<meta name="remote" content=")[^"]*(")/, (_, a, b) => a + (REMOTE ? "1" : "0") + b)
    .replace(/(<meta name="server-version" content=")[^"]*(")/, (_, a, b) => a + VERSION + b)   // the page keeps its own version; this is the running server, shown only when the two differ
    .replace(/<script>/g, `<script nonce="${NONCE_SLOT}">`);
  pageCache.set(file, { parts: made.parts, stamp, text });
  return text;
}

// What another app shares (Android's Share menu) goes to the capture form, after the # like the bookmark button's. Nothing is saved here.
async function serveShare(req, res) {
  let given = new URLSearchParams();
  if (req.method === "POST") { try { given = new URLSearchParams(String(await readBody(req, 256 * 1024))); } catch (e) { /* far too long: the empty form */ } }
  const out = new URLSearchParams();
  for (const [k, n] of [["title", 300], ["text", 1000], ["url", 2000]]) { const v = (given.get(k) || "").slice(0, n); if (v) out.set(k, v); }
  res.writeHead(303, { Location: "/capture" + (String(out) ? "#" + out : ""), "Cache-Control": "no-store" }); res.end();
}

async function handleRequest(req, res) {
  let url;
  try { url = new URL(req.url, "http://localhost"); } catch (e) { res.writeHead(400); return res.end(); }
  if (!(await guard(req, res, url))) return;

  if (req.method === "GET" && url.pathname === "/update-check") return serveUpdate(res);
  if (req.method === "GET" && url.pathname === "/search") return serveSearch(url, res);
  if ((req.method === "GET" || req.method === "POST") && url.pathname === "/digest-auto") return serveDigestAuto(req, res);
  if (req.method === "GET" && url.pathname === "/mirrors") return serveMirrors(url, res);
  if (req.method === "GET" && url.pathname === "/calendar/counts") return serveCalCounts(url, res);
  if (req.method === "POST" && url.pathname === "/widgets") return serveWidgets(req, res);
  if (req.method === "POST" && url.pathname === "/filelines") return serveFileLines(req, res);
  if (req.method === "POST" && url.pathname === "/subcounts") return serveSubCounts(req, res);
  if (req.method === "GET" && url.pathname === "/item") return serveItem(url, res);
  if (req.method === "GET" && url.pathname === "/resolve") return serveResolve(url, res);
  if (req.method === "GET" && url.pathname === "/targets") return serveTargets(res);
  if (req.method === "GET" && url.pathname === "/resolve-target") return serveResolveTarget(url, res);
  if (req.method === "GET" && url.pathname === "/done") return serveDone(url, res);
  if (req.method === "GET" && url.pathname === "/moves") return sendJson(res, 200, { moves: Object.fromEntries(Object.entries(moves).map(([id, m]) => [id, m.n]).filter((x) => x[1] > 0)) });
  if (req.method === "GET" && url.pathname === "/groups/all") return serveAllGroups(url, res);
  if (req.method === "GET" && url.pathname === "/outline/export") return serveOutlineExport(url, res);
  if (req.method === "GET" && url.pathname === "/filter") return serveFilter(url, res);
  if (req.method === "GET" && url.pathname === "/encrypted") return serveEncrypted(url, res);
  if (req.method === "GET" && url.pathname === "/reminders") return serveReminders(url, res);
  if (req.method === "POST" && url.pathname === "/reminders/test") return serveReminderTest(res);
  if (req.method === "POST" && url.pathname === "/recurring/run") return serveRecurringRun(res);
  if (url.pathname === "/timeblocks" && (req.method === "GET" || req.method === "POST")) return serveTimeblocks(req, res);
  if (req.method === "GET" && url.pathname === "/calendar") return serveCalendar(req, res, url);
  if (url.pathname === "/calendar/config" && (req.method === "GET" || req.method === "POST")) return serveCalendarConfig(req, res);
  if (url.pathname === "/features" && (req.method === "GET" || req.method === "POST")) return serveFeatures(req, res);
  if (url.pathname === "/m/settings" && (req.method === "GET" || req.method === "POST")) return serveMobileSettings(req, res);
  if (url.pathname === "/d/settings" && (req.method === "GET" || req.method === "POST")) return serveDesktopSettings(req, res);
  if (url.pathname === "/colors" && (req.method === "GET" || req.method === "POST")) return serveColors(req, res);
  if (url.pathname === "/sort-order") return serveSortOrder(req, res, url);
  if (req.method === "GET" && url.pathname.startsWith("/addon-js/")) return serveAddonScript(url, res);
  if (req.method === "GET" && url.pathname === "/addons") return sendJson(res, 200, { board: VERSION, addons });
  const addonHandler = addonRoutes.get(`${req.method} ${url.pathname}`);
  if (addonHandler) return addonHandler(req, res, url);

  if (url.pathname.startsWith("/api/")) {
    if (!ALLOWED.test(url.pathname)) {
      res.writeHead(403, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "endpoint not allowed" }));
    }
    if (!ALLOWED_METHODS.includes(req.method)) {
      res.writeHead(405, { "Content-Type": "application/json", Allow: ALLOWED_METHODS.join(", ") });
      return res.end(JSON.stringify({ error: "method not allowed" }));
    }
    try {
      let body;
      if (req.method === "POST") {
        try { body = await readBody(req, MAX_BODY); }
        catch (e) { res.writeHead(413, { "Content-Type": "application/json", Connection: "close" }); return res.end(JSON.stringify({ error: "request too large" })); }
      }
      const apiPath = url.pathname.replace("/api/v1", "");
      let sent = null;
      if (body && body.length) try { sent = JSON.parse(body.toString()); body = Buffer.from(JSON.stringify(sentBody(req.method, apiPath, sent))); } catch (e) { /* not JSON: WorkFlowy says so */ }
      const upstream = await fetch(BASE + apiPath + url.search, {
        method: req.method,
        headers: {
          Authorization: `Bearer ${KEY}`,
          ...(body && body.length ? { "Content-Type": "application/json" } : {}),
        },
        body: body && body.length ? body : undefined,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      const text = await upstream.text();
      if (upstream.status === 401) return sendJson(res, 401);
      if (upstream.ok && ["POST", "DELETE"].includes(req.method)) {
        try { await patchCopy(req.method, url.pathname, storedBody(sent), text ? JSON.parse(text) : null); }
        catch (e) { /* the copy just stays as it was until the next refresh */ }
        noteMove(req.method, apiPath, sent);
      }
      if (upstream.ok && req.method === "GET" && apiPath === "/nodes") noteList(url.searchParams.get("parent_id"), text);
      // Always JSON: an HTML error page from upstream must never be served as a page from the board's own address.
      return sendText(res, upstream.status, { "Content-Type": "application/json; charset=utf-8" }, text);
    } catch (e) {
      // Node's fetch hides the real reason in e.cause (DNS, TLS, proxy, timeout...)
      const cause = e.cause ? (e.cause.code || e.cause.message || String(e.cause)) : "";
      console.error(`Upstream request to ${BASE} failed:`, e.message, cause);
      res.writeHead(502, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: `upstream failed: ${e.message}${cause ? " (" + cause + ")" : ""}` }));
    }
  }

  if (APP_ASSETS.has(url.pathname)) {
    const type = url.pathname.endsWith(".png") ? "image/png" : url.pathname.endsWith(".js") ? "application/javascript; charset=utf-8" : "application/manifest+json";
    try {
      const body = url.pathname === "/manifest.webmanifest" ? JSON.stringify(APP_MANIFEST) : fs.readFileSync(path.join(__dirname, url.pathname.slice(1)));
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "public, max-age=86400" });
      return res.end(body);
    } catch (e) { res.writeHead(404); return res.end("not found"); }
  }
  if (url.pathname === "/share") return serveShare(req, res);
  if (url.pathname === "/capture") {
    let page;
    try { page = cachedPage("capture.html"); } catch (e) { res.writeHead(404); return res.end("The capture page (capture.html) is not installed."); }
    return sendText(res, 200, { "Content-Type": "text/html; charset=utf-8" }, page.split(NONCE_SLOT).join(res.nonce));
  }
  if (url.pathname === "/m" || url.pathname === "/m/" || url.pathname === "/mobile.html") {
    let page;
    try { page = cachedPage("mobile.html", "mobile"); } catch (e) { res.writeHead(404); return res.end("The phone page (mobile.html) is not installed."); }
    return sendText(res, 200, { "Content-Type": "text/html; charset=utf-8" }, page.split(NONCE_SLOT).join(res.nonce));
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    let page;
    try { page = cachedPage("index.html", true); } catch (e) { res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("The board page (index.html, or a file in the web folder) can't be read. If it is being updated, reload in a moment."); }
    return sendText(res, 200, { "Content-Type": "text/html; charset=utf-8" }, page.split(NONCE_SLOT).join(res.nonce));
  }

  res.writeHead(404);
  res.end("not found");
}
// One request that goes wrong is answered with an error; it must never stop the server for everyone.
const server = http.createServer((req, res) => {
  res.gzip = takesGzip(req);
  handleRequest(req, res).catch((e) => {
    console.error(`${req.method} ${String(req.url).split("?")[0]} failed:`, e);
    if (res.answered) return;                                  // its answer is already on the way
    if (!res.headersSent) sendJson(res, 500, { error: "The board's server hit an error: " + e.message });
    else res.end();
  });
});

// Your key has full access to your outline: "local" listens on this computer only; the other modes require a login.
server.listen(PORT, HOST, () => {
  const where = REMOTE ? PUBLIC.origin : `http://localhost:${PORT}`;
  console.log(`Workflowy Week Board v${VERSION} running at ${where}  (mode: ${MODE}, listening on ${HOST}:${PORT}, ${STORE ? `storage: ${STORE.about || STORE.name}` : `API: ${BASE}`}${NOTES_NAME !== "WB-Notes" ? `, old notes bullet: "${NOTES_NAME}"` : ""})`);
  if (REMOTE) console.log(`Login required. Sessions last ${SESSION_DAYS} day${SESSION_DAYS === 1 ? "" : "s"}.`);
});
