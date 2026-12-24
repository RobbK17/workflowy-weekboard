// Fake WorkFlowy API for the Outliner add-on's tests (run by run.js). A small nested outline with headings, todos,
// a completed line, notes, inline HTML (including things that must not run), encrypted text, and one list with 2100
// children. Counts requests by endpoint (/__count).
"use strict";
const http = require("http");
const nodes = [];
let pri = 0;
const add = (id, parent, name, extra = {}) => { nodes.push({ id, parent_id: parent, name, note: "", priority: (pri += 100), completed: false, completedAt: null, data: { layoutMode: "bullets" }, createdAt: 1, modifiedAt: 1, ...extra }); return id; };
const ID = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

// Top level, deliberately listed out of priority order
add(ID(3), null, "Inbox");
add(ID(1), null, "Projects", { data: { layoutMode: "h1" }, priority: 1 });
add(ID(2), null, "Reading list", { note: "Books and articles\nsecond line" , priority: 2 });
add(ID(10), ID(1), "Website", { data: { layoutMode: "h2" } });
add(ID(11), ID(10), "Write <b>copy</b> for the <i>home</i> page", { data: { layoutMode: "todo" } });
add(ID(12), ID(10), "Old launch", { data: { layoutMode: "todo" }, completed: true, completedAt: 1790000000 });
add(ID(13), ID(10), 'Bad <a href="javascript:alert(1)">link</a> and <a href="https://example.com">good link</a><img src=x onerror="window.__pwned=1">');
add(ID(14), ID(10), "Secret wbenc1." + "A".repeat(70) + " here");
add(ID(15), ID(10), "> quoted", { data: { layoutMode: "quote-block" } });
add(ID(20), ID(1), "Book", { data: { layoutMode: "h2" } });
add(ID(21), ID(20), "Chapter one");
add(ID(22), ID(21), "Scene A");
add(ID(23), ID(22), "Beat 1");
add(ID(30), ID(3), "Call the bank", { data: { layoutMode: "todo" } });
// A deep path with long names, like a real conference-notes outline
let up = null;
["Professional", "Educational", "Conferences", "TechMentor - Seattle Aug 3 - 7", "Powershell Automation - Afternoon Session 8_3",
 "WMI industry standard DMTF - interface for vendors provide management interface to software and hardware [Demo-WMI.ps1]",
 "@{ } Hash table or associated array", "Expression={$_.ConvertToDatetime($_.InstallDate)}"].forEach((name, i) => { up = add(ID(500 + i), up, name); });
// A WorkFlowy table: rows are lines with no text, cells are the rows' children, the first row is the header
const SCHED = add(ID(600), null, "Class schedule");
const TBL = add(ID(601), SCHED, "Table", { data: { layoutMode: "table" } });
[["Week", "Weekly Focus", "Progress"], ["1", "Section 1 <b>all</b>", "S1 done"], ["2", "Section 2 lectures 17–42", "S2: 42/55"], ["3", "Section 3", "S3: 14/77"]]
  .forEach((cells, r) => { const row = add(ID(610 + r), TBL, ""); cells.forEach((c, k) => add(ID(650 + r * 10 + k), row, c)); });
const BIG = add(ID(40), null, "Big list");
for (let i = 0; i < 2100; i++) add(ID(1000 + i), BIG, "Item " + i);

// Writes, as WorkFlowy does them: position is "top", "bottom" or a 0-based index among ALL the parent's children
// (completed ones too) in priority order; inside the same parent the index is where the node ends up.
const writes = [];
let seq = 900000;
const kidsSorted = (pid) => nodes.filter((n) => (n.parent_id || null) === (pid === "None" ? null : pid)).sort((a, b) => a.priority - b.priority);
function place(n, pid, position) {
  const sibs = kidsSorted(pid).filter((x) => x !== n);
  let i = position === "top" ? 0 : position === "bottom" || position == null ? sibs.length : Math.max(0, Math.min(Number(position), sibs.length));
  sibs.splice(i, 0, n);
  n.parent_id = pid === "None" ? null : pid;
  sibs.forEach((x, k) => (x.priority = (k + 1) * 100));
}
function body(req, fn) { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => { let b = {}; try { b = JSON.parse(d || "{}"); } catch (e) {} fn(b); }); }
// WorkFlowy decodes the entities in a new line's name once (not in a note, and not when a line is changed), so the fake does too.
const decodeOnce = (s) => String(s == null ? "" : s).replace(/&(lt|gt|amp|quot|#39);/g, (m, e) => ({ lt: "<", gt: ">", amp: "&", quot: '"', "#39": "'" })[e]);
function write(path, b, send) {
  writes.push({ path, body: b });
  if (path === "/nodes") {
    const id = "00000000-0000-4000-8000-" + String(++seq).padStart(12, "0");
    const n = { id, parent_id: null, name: decodeOnce(b.name), note: b.note || "", priority: 0, completed: false, completedAt: null, data: { layoutMode: b.layoutMode || "bullets" }, createdAt: 2, modifiedAt: 2 };
    nodes.push(n); place(n, b.parent_id, b.position === undefined ? "top" : b.position);
    return send({ item_id: id });
  }
  const m = path.match(/^\/nodes\/([^/]+)(?:\/(move|complete|uncomplete))?$/);
  const n = m && nodes.find((x) => x.id === m[1]);
  if (!n) return send({ error: "not found" }, 404);
  if (m[2] === "move") place(n, b.parent_id, b.position);
  else if (m[2] === "complete") { n.completed = true; n.completedAt = 1790000500; }
  else if (m[2] === "uncomplete") { n.completed = false; n.completedAt = null; }
  else { if (typeof b.name === "string") n.name = b.name; if (typeof b.note === "string") n.note = b.note; if (b.layoutMode) n.data.layoutMode = b.layoutMode; }
  send({ status: "ok" });
}

const count = {};
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const send = (o, s = 200) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
  if (u.pathname === "/__count") return send(count);
  if (u.pathname === "/__writes") return send(writes);
  // an edit made in WorkFlowy itself (not through the board): /__edit?id=…&name=…[&note=…]
  if (u.pathname === "/__edit") { const n = nodes.find((x) => x.id === u.searchParams.get("id")); if (!n) return send({ error: "not found" }, 404); if (u.searchParams.has("name")) n.name = u.searchParams.get("name"); if (u.searchParams.has("note")) n.note = u.searchParams.get("note"); n.modifiedAt = Math.floor(Date.now() / 1000); return send({ ok: true }); }
  if (u.pathname === "/__kids") return send(kidsSorted(u.searchParams.get("parent_id") || "None").map((n) => ({ id: n.id, name: n.name, done: !!n.completedAt, layoutMode: n.data.layoutMode })));
  const key = req.method + " " + u.pathname.replace(/[0-9a-f-]{36}/g, ":id");
  count[key] = (count[key] || 0) + 1;
  if (u.pathname === "/nodes-export") return send({ nodes });
  if (u.pathname === "/nodes" && req.method === "GET") {
    const p = u.searchParams.get("parent_id");
    return send({ nodes: nodes.filter((n) => (n.parent_id || "None") === p) });
  }
  const m = u.pathname.match(/^\/nodes\/([^/]+)$/);
  if (m && req.method === "GET") { const n = nodes.find((x) => x.id === m[1]); return n ? send({ node: n }) : send({ error: "not found" }, 404); }
  if (req.method === "POST") return body(req, (b) => write(u.pathname, b, send));
  if (m && req.method === "DELETE") {                  // a line and everything under it
    const gone = new Set([m[1]]);
    for (let grew = true; grew;) { grew = false; for (const n of nodes) if (!gone.has(n.id) && gone.has(n.parent_id)) { gone.add(n.id); grew = true; } }
    if (!nodes.some((n) => n.id === m[1])) return send({ error: "not found" }, 404);
    writes.push({ path: u.pathname, method: "DELETE" });
    for (let i = nodes.length - 1; i >= 0; i--) if (gone.has(nodes[i].id)) nodes.splice(i, 1);
    return send({ status: "ok" });
  }
  if (u.pathname === "/targets") return send({ targets: [] });
  send({ error: "not in the fake" }, 404);
}).listen(Number(process.env.PORT), "127.0.0.1");
