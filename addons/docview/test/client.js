/* Tests for the page code that needs no browser: edit.js, namemd.js (Markdown to a name) and store.js, run in a sandbox
   against a small fake of the board's api()/call(). Used by run.js: module.exports = async (check) => {} */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = path.resolve(__dirname, "../src"), BOARD = path.resolve(__dirname, "../../../web/pages.js");
const later = () => { let ok; const p = new Promise((r) => (ok = r)); return { p, ok }; };
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };

function sandbox(files, globals) {
  const box = vm.createContext(Object.assign({ console, setTimeout, clearTimeout }, globals));
  box.window = box;
  // the board's own editing helpers, taken from the page as they are (web/shared.js)
  const html = require(BOARD).assemble("index.html").text, a = html.indexOf("const entityCache = {};"), b = html.indexOf("/* ---------- WorkFlowy lines ---------- */");
  if (a < 0 || b < a) throw new Error("the board's editing helpers weren't found in the page");
  const ENT = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": "\u00a0", "&quot;": '"' };
  box.DOMParser = class { parseFromString(e) { return { body: { textContent: ENT[e] || e } }; } };
  vm.runInContext(html.slice(a, b), box);
  for (const f of files) {
    // namemd's last step (tidy) needs a page; it only closes tags that were left open, so the marks are tested without it
    vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8").replace("return tidy(parse(0, s.length))", "return parse(0, s.length)"), box, { filename: f });
  }
  return box;
}

// A fake WorkFlowy: tree is { id: { name, note, kids: [ids] } }. hold/fail let a test pause or break one request.
function storeOf(tree, opts = {}) {
  const log = [], env = { log, hold: null, fail: null, tree };
  const row = (id) => ({ id, name: tree[id].name, note: tree[id].note || "", layoutMode: "bullets", completedAt: null, modifiedAt: 1, childCount: tree[id].kids.length, ...(tree[id].extra || {}) });
  let seq = 0;
  const box = sandbox(["store.js"], {
    showError() {}, gate: (f) => f(),
    async api(u) {
      const id = decodeURIComponent(/id=([^&]+)/.exec(u)[1]);
      if (env.fail && env.fail(id)) throw new Error("server down");
      if (!tree[id] || tree[id].liveOnly) throw new Error("That line isn't in the server's copy");
      const answer = { ...row(id), path: [], children: tree[id].kids.map(row), truncated: tree[id].total || 0 };
      if (env.hold) await env.hold.p;
      return answer;
    },
    async call(m, u, b) {
      const id = decodeURIComponent((/^\/nodes\/([^/]+)/.exec(u) || [])[1] || ""), n = tree[id];
      if (m === "GET" && u.startsWith("/nodes?")) return { nodes: tree[decodeURIComponent(u.split("=")[1])].kids.map((k, i) => ({ ...row(k), priority: i })) };
      if (m === "GET" && env.failGet) { const e = env.failGet; env.failGet = null; throw e; }
      if (m === "GET") { if (env.holdGet) await env.holdGet.p; return { node: { name: n.name, note: n.note || "" } }; }
      log.push(m + " " + u + (b ? " " + JSON.stringify(b) : ""));
      if (env.refuse) throw new Error("no");
      if (u === "/nodes") { const nid = "real-" + ++seq; tree[nid] = { name: b.name, kids: [] }; tree[b.parent_id].kids.splice(b.position, 0, nid); return { item_id: nid }; }
      if (m === "DELETE") { for (const k in tree) tree[k].kids = tree[k].kids.filter((x) => x !== id); return {}; }
      if (u.endsWith("/move")) { for (const k in tree) tree[k].kids = tree[k].kids.filter((x) => x !== id); tree[b.parent_id].kids.splice(b.position, 0, id); return {}; }
      if (b && b.name !== undefined) n.name = b.name;
      if (b && b.note !== undefined) n.note = b.note;
      return {};
    },
  });
  env.store = box.wbOutline.store;
  return env;
}
const tree = () => ({ None: { name: "", kids: ["a", "b"] }, a: { name: "A", kids: ["a1", "a2"] }, a1: { name: "A1", kids: [] }, a2: { name: "A2", kids: [] }, b: { name: "B", kids: [] } });

module.exports = async (check) => {
  const { edit, namemd } = sandbox(["edit.js", "namemd.js"], {}).wbOutline;
  const eq = (name, got, want) => check(name, got === want, JSON.stringify(got));

  eq("words typed after a date stay outside it", edit.retype('<time startYear="2026">Dec 22</time>', "Dec 22 lunch"), '<time startYear="2026">Dec 22</time> lunch');
  eq("a name with a line break is unchanged when nothing was typed", edit.retype("a<br>b", edit.flat("a<br>b")), "a<br>b");
  eq("typing in it keeps the line break", edit.retype("one\ntwo", "one two more"), "one\ntwo more");
  eq("typing after a special space keeps it", edit.retype("a&nbsp;b", "a b c"), "a&nbsp;b c");

  const md = (s) => { try { return namemd.fromMd(s); } catch (e) { return "threw: " + e.message; } };
  for (const [from, to] of [["***x*** more", "<b><i>x</i></b> more"], ["**a *b***", "<b>a <i>b</i></b>"], ["*a **b***", "<i>a <b>b</b></i>"], ["***a** b*", "<i><b>a</b> b</i>"], ["***a* b**", "<b><i>a</i> b</b>"], ["**a** and *b*", "<b>a</b> and <i>b</i>"], ["a * b", "a * b"], ["2 ** 3", "2 ** 3"]])
    eq("Markdown " + from, md(from), to);

  // undo for a line that had a temporary id when it was changed
  let e = storeOf(tree()), s = e.store;
  await s.load("None"); await s.load("a");
  const tmp = s.create("None", 2, "New", "bullets");
  s.move(tmp, "a", 2); s.rename(tmp, "Newer");
  await settle();
  const id = s.realId(tmp);
  s.undo(); await settle();
  eq("undo of a rename works after the line got its real id", e.tree[id].name, "New");
  s.undo(); await settle();
  check("undo of a move works after the line got its real id", e.tree.None.kids[2] === id && s.parentOf(id) === "None" && s.peek("None").children.every(Boolean), JSON.stringify(e.tree.None.kids));

  // a write made while a list is being read
  e = storeOf(tree()); s = e.store; await s.load("None");
  e.hold = later(); s.invalidate("None"); const p = s.load("None"); await settle();
  s.rename("a", "Edited"); const h = e.hold; e.hold = null; await settle(); h.ok(); await p;
  eq("an answer older than your edit doesn't replace it", s.node("a").name, "Edited");

  // conflicts
  e = storeOf(tree()); s = e.store; await s.load("None");
  const asked = []; s.on((ev) => { if (ev.type === "conflict") asked.push(ev); });
  e.tree.a.name = "Theirs"; e.holdGet = later();
  s.rename("a", "Mine", { base: "A" }); s.rename("a", "Mine too"); e.holdGet.ok(); await settle();
  check("a second save doesn't overwrite the other change", e.tree.a.name === "Theirs" && asked.length === 1, e.tree.a.name);
  eq("the question holds the newest text", asked[0] && asked[0].mine, "Mine too");
  s.settleConflict(asked[0]); s.adopt("a", { name: "Theirs" }); s.rename("a", "After"); await settle();
  eq("saving works again once it is answered", e.tree.a.name, "After");

  // deleting
  e = storeOf(tree()); s = e.store; await s.load("None"); e.fail = (x) => x === "a";
  let r = await s.remove("a"); await settle();
  check("nothing is deleted when the copy for undo can't be made", r && r.failed && e.tree.None.kids.includes("a") && !!s.node("a") && !e.log.length, e.log.join());
  const live = tree(); live.b.liveOnly = true; live.b.kids = ["c"]; live.c = { name: "C", kids: ["c1"] }; live.c1 = { name: "C1", kids: [] };
  e = storeOf(live); s = e.store; await s.load("b");
  check("a line read live has an unknown number of lines", s.node("c").childCount === null);
  eq("its lines are counted before deleting", await s.countInside("c"), 1);

  const mir = tree(); mir.a.extra = { mirrorOf: "b" };
  e = storeOf(mir); s = e.store; await s.load("None"); await s.load("a");
  eq("a mirrored line stays marked after it is opened", s.node("a").mirrorOf, "b");

  e = storeOf(tree()); s = e.store; await s.load("None"); e.refuse = true;
  let ev = null; s.on((x) => { if (x.type === "writeError" && !ev) ev = x; });
  const nid = s.create("None", 0, "New line", "bullets"); s.rename(nid, "New line, longer"); s.setDone(nid, true);
  s.rename("a", "A first"); s.rename("a", "A second"); s.setNote("b", "A note"); s.setDone("b", true);
  await settle();
  eq("a failed save lists all the text that is lost, the newest per line", ev.lost.map((x) => x.field + ":" + x.value).join("|"), "name:New line, longer|name:A second|note:A note");
  eq("and counts the lost changes that have no text", ev.others, 1);
  eq("nothing after the failed save is sent", e.log.length, 1);

  // undo after a deleted line was built again: older steps still find it under its new id
  {
    const env = storeOf(tree()), st = env.store; await st.load("None"); await st.load("a");
    st.rename("a1", "A1 typed"); await settle(); await st.remove("a1"); await settle();
    st.undo(); await settle(); const nid = st.realId("a1");
    check("a line built again answers to its old id", nid !== "a1" && env.tree[nid].name === "A1 typed", nid);
    st.undo(); await settle(); eq("an older undo reaches the line built again", env.tree[nid].name, "A1");
    // a line made into a table here has no grid yet: it is read again, not answered from this page's copy
    const before = st.peek("a"); st.setLayout("a", "table"); await settle(); const now = await st.load("a");
    check("a line made into a table is read again", now !== before && !now.local);
  }

  // a table's cell, known only from the table's own answer (the editor popup's grid)
  {
    const env = storeOf(tree()), st = env.store;
    st.know("a1", "A1"); st.rename("a1", "A1 new", { quiet: true, base: "A1" }); await settle();
    check("a cell whose row was never opened can be saved", env.tree.a1.name === "A1 new" && env.log.length === 1, JSON.stringify(env.log));
    await st.load("a"); st.know("a2", "old"); check("a line that is loaded keeps its own record", st.node("a2").name === "A2" && st.node("a2").note === "", JSON.stringify(st.node("a2")));
    let asked = null; st.on((ev) => { if (ev.type === "conflict") asked = ev; });
    env.tree.a2.name = "changed in WorkFlowy"; st.rename("a2", "mine", { quiet: true, base: "A2" }); await settle();
    check("a cell changed elsewhere isn't overwritten", asked && asked.theirs === "changed in WorkFlowy" && env.tree.a2.name === "changed in WorkFlowy", JSON.stringify(asked));
  }

  // The change check can't be made: a busy WorkFlowy is asked again, anything else is a failed save. Never written unchecked.
  for (const [what, err, asks, fails] of [["busy", Object.assign(new Error("busy"), { retryAfter: 1 }), 1, 0], ["no answer", new Error("down"), 0, 1]]) {
    const t = tree(), env = storeOf(t), st = env.store, seen = []; st.on((ev) => seen.push(ev.type)); await st.load("None");
    t.b.name = "B phone"; env.failGet = err; st.rename("b", "mine", { base: "B" }); await st.saved();
    check("check fails (" + what + "): text changed elsewhere stays", t.b.name === "B phone" && seen.filter((x) => x === "conflict").length === asks && seen.filter((x) => x === "writeError").length === fails, t.b.name + " " + seen);
  }

  // Undo writes only over the text its edit wrote: newer text (or text you chose to keep) is never put back to the old one.
  {
    const t = tree(), env = storeOf(t), st = env.store, asked = []; st.on((ev) => { if (ev.type === "conflict") asked.push(ev); });
    await st.load("None"); st.rename("b", "B1"); await st.saved(); t.b.name = "B phone"; st.undo(); await st.saved();
    check("undo of a name changed elsewhere since asks first", t.b.name === "B phone" && asked.length === 1, t.b.name + " " + asked.length);
  }
  {
    const t = tree(), env = storeOf(t), st = env.store; await st.load("None");
    st.rename("b", "B1", { base: "B" }); st.rename("b", "B2"); st.setNote("b", "n"); st.undo(); st.undo(); st.undo(); await st.saved();
    check("plain undo, one step at a time", t.b.name === "B" && t.b.note === "", t.b.name + "|" + t.b.note);
  }
  {
    const t = tree(), env = storeOf(t), st = env.store; let ev = null; st.on((x) => { if (x.type === "conflict") ev = x; });
    await st.load("None"); st.rename("a", "A1x"); await st.saved(); t.b.name = "B phone"; st.rename("b", "mine", { base: "B" }); await st.saved();
    check("the line is being asked about", st.asking("b") && !st.asking("a"));
    st.settleConflict(ev); st.adopt("b", { name: ev.theirs }); st.undo(); await st.saved();
    check("after Keep theirs, undo goes to the edit before it", t.b.name === "B phone" && t.a.name === "A", t.b.name + "|" + t.a.name);
  }
};
