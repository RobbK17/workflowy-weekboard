/* A fake WorkFlowy for the main board's tests: a small outline in memory that answers the endpoints the board uses.
   It copies the parts of WorkFlowy that have caused bugs: a place is "top", "bottom" or an index among all the children, and a
   new line's name has its entities decoded once. A day has a line of its own (its id is not its date), and a line can be mirrored. Controls, used by the tests: /__state (every line, and what was written),
   /__edit (a change made in WorkFlowy itself, not through the board) and /__fail (refuse the next requests, or only those for one path). */
"use strict";
const http = require("http");
const decodeOnce = (s) => String(s == null ? "" : s).replace(/&(lt|gt|amp|quot|#39);/g, (m, e) => ({ lt: "<", gt: ">", amp: "&", quot: '"', "#39": "'" })[e]);

// seed: [{ in: parent (a day like "2027-02-10", or the name of an earlier line), name, type, done (true, or when), note }]
function start(seed) {
  let nodes = [], seq = 0;
  const writes = [], fail = { method: "", status: 0, left: 0, path: "" };
  let reads = 0;
  const now = () => Math.floor(Date.now() / 1000);
  const kids = (p) => nodes.filter((n) => n.parent_id === p).sort((a, b) => a.priority - b.priority);
  const place = (n, parent, position) => {
    const sibs = kids(parent).filter((x) => x !== n);
    const i = position === "bottom" ? sibs.length : position === "top" || position == null ? 0 : Math.max(0, Math.min(Number(position), sibs.length));
    sibs.splice(i, 0, n); n.parent_id = parent;
    sibs.forEach((x, k) => (x.priority = (k + 1) * 100));
  };
  const make = (parent, b, position) => {
    const n = { id: "00000000-0000-4000-8000-" + String(++seq).padStart(12, "0"), parent_id: parent, name: b.name || "", note: b.note || "", priority: 0,
      completed: false, completedAt: null, data: { layoutMode: b.layoutMode || "bullets" }, createdAt: now(), modifiedAt: now() };
    nodes.push(n); place(n, parent, position); return n;
  };
  for (const s of seed || []) {
    const up = nodes.find((n) => n.name === s.in);
    const n = make(up ? up.id : s.in || null, { name: s.name, note: s.note, layoutMode: s.type || "todo" }, "bottom");
    if (s.done) { n.completed = true; n.completedAt = s.done === true ? now() - 600 : Date.parse(s.done) / 1000; }
  }
  const dayId = (k) => "00000000-0000-4000-9000-0000" + k.replace(/-/g, ""), DAY = /^00000000-0000-4000-9000-0000(\d{4})(\d\d)(\d\d)$/;
  const parentOf = (p) => { const d = DAY.exec(p || ""); return d ? d.slice(1).join("-") : !p || p === "None" ? null : p; };
  const source = (p) => { const n = nodes.find((x) => x.id === p); return (n && n.data.mirror && n.data.mirror.origin_id) || p; };      // a mirror shows its original's lines

  const server = http.createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const u = new URL(req.url, "http://x"), p = u.pathname;
      const send = (o, s = 200) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
      let b = {}; try { b = JSON.parse(raw || "{}"); } catch (e) { return send({ error: "not JSON" }, 400); }
      if (p === "/__state") return send({ nodes, writes, reads });
      if (p === "/__edit") { const n = nodes.find((x) => x.id === b.id); Object.assign(n, b.set, { modifiedAt: now() }); return send({}); }
      if (p === "/__fail") { Object.assign(fail, { path: "" }, b); return send({}); }
      if (req.headers.authorization !== "Bearer test-key") return send({ error: "unauthorized" }, 401);
      if (fail.left > 0 && (!fail.method || fail.method === req.method) && (!fail.path || fail.path === p)) { fail.left--; return send({ error: "refused by the test", retry_after: 1 }, fail.status); }
      if (req.method === "GET") reads++; else writes.push({ method: req.method, path: p, body: b });
      if (p === "/nodes-export") return send({ nodes });
      if (p === "/targets") return send({ targets: [] });
      if (p === "/nodes" && req.method === "GET") return send({ nodes: kids(source(parentOf(u.searchParams.get("parent_id")))) });
      if (p === "/nodes") return send({ item_id: make(parentOf(b.parent_id), { ...b, name: decodeOnce(b.name) }, b.position).id });
      const day = /^\/nodes\/(\d{4}-\d\d-\d\d)$/.exec(p); if (day && req.method === "GET") return send({ node: { id: dayId(day[1]), name: day[1], parent_id: null, data: { layoutMode: "bullets" } } });
      const m = /^\/nodes\/([^/]+)(?:\/(move|complete|uncomplete|mirror))?$/.exec(p), n = m && nodes.find((x) => x.id === m[1]);
      if (!n) return send({ error: "not found" }, 404);
      if (req.method === "GET") return send({ node: n });
      if (m[2] === "mirror") {
        const o = nodes.find((x) => x.id === source(n.id));
        if (req.method === "DELETE") { nodes = nodes.filter((x) => x !== n); o.data.mirror = { mirror_ids: o.data.mirror.mirror_ids.filter((x) => x !== n.id) }; return send({ status: "ok" }); }
        const c = make(parentOf(b.parent_id), { name: o.name, note: o.note, layoutMode: o.data.layoutMode }, b.position); c.data.mirror = { origin_id: o.id };
        o.data.mirror = { mirror_ids: [...((o.data.mirror || {}).mirror_ids || []), c.id] }; return send({ item_id: c.id, origin_id: o.id });
      }
      if (req.method === "DELETE") {
        const gone = new Set([n.id]);
        for (let more = true; more;) { more = false; for (const x of nodes) if (!gone.has(x.id) && gone.has(x.parent_id)) { gone.add(x.id); more = true; } }
        nodes = nodes.filter((x) => !gone.has(x.id)); return send({ status: "ok" });
      }
      if (m[2] === "move") place(n, parentOf(b.parent_id), b.position);
      else if (m[2]) { n.completed = m[2] === "complete"; n.completedAt = n.completed ? now() : null; }
      else { for (const k of ["name", "note"]) if (typeof b[k] === "string") n[k] = b[k]; if (b.layoutMode) n.data = { ...n.data, layoutMode: b.layoutMode }; }
      n.modifiedAt = now(); send({ status: "ok" });
    });
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ url: "http://127.0.0.1:" + server.address().port, stop: () => { server.closeAllConnections && server.closeAllConnections(); server.close(); } })));
}
module.exports = { start };
