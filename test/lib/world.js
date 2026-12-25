/* Starts a fake WorkFlowy and a real board (server.js) for one test, with every settings file in a temporary folder.
   Nothing touches your board's files, your key or the internet. */
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), net = require("net"), os = require("os"), path = require("path");
const mock = require("./mock-workflowy.js");
const ROOT = path.resolve(__dirname, "../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on("error", no); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
// Waits until fn() gives something true, and returns it. Says what it was waiting for when it never does.
async function until(what, fn, ms = 8000) {
  const end = Date.now() + ms; let last;
  for (;;) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } if (Date.now() > end) throw new Error(`waited ${ms / 1000}s for: ${what} (last: ${JSON.stringify(last)})`); await sleep(60); }
}
const STATE = ["MOBILE_SETTINGS_FILE", "DESKTOP_SETTINGS_FILE", "CARD_COLORS_FILE", "SORT_ORDER_FILE", "MARKDOWN_SETTINGS_FILE", "FEATURES_STATE", "TIMEBLOCKS_STATE", "MOVES_STATE", "REMINDER_STATE", "RECURRING_STATE", "CALENDAR_STATE", "DOCVIEW_SETTINGS_FILE"];

async function world(seed, env = {}) {
  const wf = await mock.start(seed), port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "weekboard-test-"));
  const clean = {};                                          // your own board's settings must not leak into the test
  for (const k of ["PATH", "SystemRoot", "TEMP", "TMP", "HOME"]) if (process.env[k]) clean[k] = process.env[k];
  const child = spawn(process.execPath, [path.join(ROOT, "server.js")], { cwd: dir, stdio: ["ignore", "pipe", "pipe"], env: {
    ...clean, PORT: String(port), DEPLOY_MODE: "local", WORKFLOWY_API_KEY: "test-key", WORKFLOWY_BASE_URL: wf.url, UPDATE_CHECK: "0", RECURRING: "0", REMINDER_TZ: "America/New_York", TZ: "America/New_York",
    ...Object.fromEntries(STATE.map((k) => [k, path.join(dir, k + ".json")])), DOCVIEW_SNAPSHOT_DIR: path.join(dir, "snapshots"), ...env } });
  let log = ""; child.stdout.on("data", (d) => (log += d)); child.stderr.on("data", (d) => (log += d));
  const url = "http://localhost:" + port, post = (p, b) => fetch(wf.url + p, { method: "POST", body: JSON.stringify(b) });
  const w = {
    url, dir, log: () => log,
    stop() { child.kill(); wf.stop(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows may still hold a file */ } },
    state: async () => (await fetch(wf.url + "/__state")).json(),
    // the names under a day or a line, in order
    async names(parent) { const { nodes } = await w.state(), up = nodes.find((n) => n.name === parent); return nodes.filter((n) => n.parent_id === (up ? up.id : parent)).sort((a, b) => a.priority - b.priority).map((n) => n.name); },
    async line(name) { return (await w.state()).nodes.find((n) => n.name === name); },
    writes: async () => (await w.state()).writes,
    async editElsewhere(name, set) { await post("/__edit", { id: (await w.line(name)).id, set }); },
    fail: (method, status, left, path) => post("/__fail", { method, status, left, ...(path ? { path } : {}) }),      // path: only requests for it, so a refresh in the background doesn't use it up
    api: (method, p, body) => fetch(url + p, { method, headers: { "Content-Type": "application/json", Origin: url }, body: body === undefined ? undefined : JSON.stringify(body) }),
    async json(p) { const r = await fetch(url + p); return { status: r.status, body: await r.json().catch(() => null) }; },
  };
  try { await until("the board to start", async () => (await fetch(url + "/healthz")).ok); } catch (e) { w.stop(); throw new Error(e.message + "\n" + log); }
  return w;
}
module.exports = { world, until, sleep, ROOT };
