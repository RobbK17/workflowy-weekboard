/* STORAGE_MODULE (docs/STORAGE.md): the board on another storage than WorkFlowy, and that nothing changes without it.
   The other storage here is a second fake WorkFlowy, so a test can see which of the two the board talked to. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), os = require("os"), path = require("path"), { spawn, spawnSync } = require("child_process");
const { world, until, ROOT } = require("./lib/world.js"), mock = require("./lib/mock-workflowy.js");
const DAY = "2027-02-10", tmp = fs.mkdtempSync(path.join(os.tmpdir(), "weekboard-storage-"));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const file = (name, code) => { const f = path.join(tmp, name); fs.writeFileSync(f, code); return f; };
const module_ = (extra = "") => file("storage.js", `const fs = require("fs");
exports.start = ({ port }) => ({ base: process.env.OTHER_URL, key: "test-key", name: "elsewhere", about: "a test storage, board on " + port, ${extra}
  addons: { hello: 1 }, stop() { fs.appendFileSync(process.env.OTHER_STOPPED, "stopped;"); } });`);
const run = (env) => spawnSync(process.execPath, [path.join(ROOT, "server.js")], { encoding: "utf8", timeout: 10000, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot || "", PORT: "0", ...env } });
const htmlTag = async (w, p) => /<html[^>]*>/.exec(await (await fetch(w.url + p)).text())[0];

test("another storage: the board uses it, and never asks WorkFlowy", async () => {
  const other = await mock.start([{ in: DAY, name: "Kept elsewhere" }]), stopped = path.join(tmp, "stopped.txt");
  const w = await world([{ in: DAY, name: "In WorkFlowy" }], { STORAGE_MODULE: module_("refreshGapMs: 0, plainNames: true, mirrors: false,"), OTHER_URL: other.url, OTHER_STOPPED: stopped });
  const state = async () => (await fetch(other.url + "/__state")).json();
  try {
    const { body } = await w.json("/api/v1/nodes?parent_id=" + DAY);
    assert.deepEqual(body.nodes.map((n) => n.name), ["Kept elsewhere"]);
    assert.equal((await w.api("POST", "/api/v1/nodes", { parent_id: DAY, name: "a &lt; b" })).status, 200);
    assert.equal((await state()).writes[0].body.name, "a &lt; b", "plainNames: sent as it is");
    assert.equal((await w.json("/search?q=elsewhere")).status, 200);
    assert.ok((await state()).reads >= 2);
    const wf = await w.state(); assert.equal(wf.reads, 0, "WorkFlowy was read"); assert.equal(wf.writes.length, 0, "WorkFlowy was changed");
    for (const p of ["/", "/m"]) assert.match(await htmlTag(w, p), /data-storage="elsewhere" data-mirrors="off"/, p);
    assert.match(w.log(), /storage: a test storage, board on \d+/); assert.ok(!w.log().includes("test-key"));
  } finally { w.stop(); other.stop(); }
  if (process.platform !== "win32") await until("the storage to be stopped", () => fs.existsSync(stopped) && fs.readFileSync(stopped, "utf8") === "stopped;");
});

test("the outline can be downloaded again as soon as the storage allows", async () => {
  const other = await mock.start([{ in: DAY, name: "One" }]), env = { OTHER_URL: other.url, OTHER_STOPPED: path.join(tmp, "s2.txt") };
  const w = await world([], { STORAGE_MODULE: module_("refreshGapMs: 0,"), ...env });
  try {
    const reads = async () => (await (await fetch(other.url + "/__state")).json()).reads;
    await w.json("/search?q=one&refresh=1"); const a = await reads(); await w.json("/search?q=one&refresh=1");
    assert.ok(await reads() > a, "a second download right after the first");
    assert.doesNotMatch(await htmlTag(w, "/"), /data-mirrors/, "mirrors stay unless the storage says no");
  } finally { w.stop(); other.stop(); }
});

test("a program that started the board can ask it to stop", { timeout: 15000 }, async () => {
  const stopped = path.join(tmp, "quit.txt");
  const c = spawn(process.execPath, [path.join(ROOT, "server.js")], { cwd: tmp, stdio: ["ignore", "ignore", "ignore", "ipc"], env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot || "", PORT: "0", DEPLOY_MODE: "local", UPDATE_CHECK: "0", RECURRING: "0", STORAGE_MODULE: module_(), OTHER_URL: "http://127.0.0.1:9", OTHER_STOPPED: stopped } });
  c.send("quit");
  assert.equal(await new Promise((ok) => c.on("exit", ok)), 0); assert.equal(fs.readFileSync(stopped, "utf8"), "stopped;");
});

test("it stops instead of falling back to WorkFlowy when the storage isn't right", () => {
  const ok = { DEPLOY_MODE: "local", WORKFLOWY_API_KEY: "x" };
  const bad = [
    [{ STORAGE_MODULE: path.join(tmp, "missing.js") }, /couldn't be started/],
    [{ STORAGE_MODULE: file("nostart.js", "") }, /no start function/],
    [{ STORAGE_MODULE: file("throws.js", 'exports.start = () => { throw new Error("disk is full"); };') }, /disk is full/],
    [{ STORAGE_MODULE: file("promise.js", "exports.start = async () => ({ base: 'http://127.0.0.1:1', key: 'k', name: 'x' });") }, /base .*and key/],
    [{ STORAGE_MODULE: file("nokey.js", "exports.start = () => ({ base: 'http://127.0.0.1:1', name: 'x' });") }, /base .*and key/],
    [{ STORAGE_MODULE: file("name.js", "exports.start = () => ({ base: 'http://127.0.0.1:1', key: 'k', name: '\"><script>' });") }, /name in small letters/],
    [{ STORAGE_MODULE: module_(), DEPLOY_MODE: "vps", BOARD_PASSWORD: "correct horse battery", PUBLIC_URL: "https://board.example.com" }, /only works with DEPLOY_MODE=local/],
  ];
  for (const [env, says] of bad) { const r = run({ ...ok, ...env }); assert.equal(r.status, 1, String(says)); assert.match(r.stderr, says); }
});

test("without STORAGE_MODULE nothing is different", async () => {
  for (const env of [{}, { STORAGE_MODULE: "" }]) {
    const w = await world([{ in: DAY, name: "In WorkFlowy" }], env);
    try {
      for (const p of ["/", "/m"]) assert.equal(await htmlTag(w, p), '<html lang="en">', p);
      await w.api("POST", "/api/v1/nodes", { parent_id: DAY, name: "a &lt; b" });
      assert.equal((await w.writes())[0].body.name, "a &amp;lt; b", "WorkFlowy decodes a new name once");
      assert.match(w.log(), /API: http:/); assert.doesNotMatch(w.log(), /storage:/);
    } finally { w.stop(); }
  }
});
