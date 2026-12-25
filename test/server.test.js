/* The main board's server, without a browser: who gets in, what is passed on to WorkFlowy, and what the server works out itself. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), http = require("http"), path = require("path"), { spawnSync } = require("child_process");
const { world, until, ROOT } = require("./lib/world.js");
const DAY = "2027-02-10";
// fetch() doesn't let a test choose the Host header, so this is a plain request
const raw = (url, { method = "GET", headers = {}, body } = {}) => new Promise((ok, no) => {
  const r = http.request(url, { method, headers }, (res) => { let t = ""; res.on("data", (c) => (t += c)); res.on("end", () => ok({ status: res.statusCode, headers: res.headers, text: t })); });
  r.on("error", no); r.end(body);
});
const withWorld = (name, seed, env, fn) => test(name, async () => { const w = await world(seed, env); try { await fn(w); } finally { w.stop(); } });

test("it won't start without DEPLOY_MODE, and says what to choose", () => {
  const env = { ...process.env, WORKFLOWY_API_KEY: "x" }; delete env.DEPLOY_MODE;
  const r = spawnSync(process.execPath, [path.join(ROOT, "server.js")], { env, encoding: "utf8", timeout: 10000 });
  assert.notEqual(r.status, 0); assert.match(r.stdout + r.stderr, /DEPLOY_MODE/);
});

withWorld("the WorkFlowy key never reaches the browser", [{ in: DAY, name: "Task" }], {}, async (w) => {
  for (const p of ["/", "/m", "/features", "/d/settings", "/addons", "/api/v1/nodes?parent_id=" + DAY]) assert.ok(!(await raw(w.url + p)).text.includes("test-key"), p);
});

withWorld("only the board's own endpoints are passed on", [], {}, async (w) => {
  for (const p of ["/api/v1/nodes-export", "/api/v1/account", "/api/v1/nodes/a/b/c", "/api/v1/nodes/..%2Fnodes-export"]) assert.equal((await raw(w.url + p)).status, 403, p);
  assert.equal((await w.api("PUT", "/api/v1/nodes/abc", {})).status, 405);
  assert.equal((await w.api("POST", "/api/v1/nodes", { parent_id: DAY, name: "x".repeat(1100000) })).status, 413);
  assert.equal((await w.writes()).length, 0);
});

withWorld("other websites can't read or change anything (local mode)", [{ in: DAY, name: "Task" }], {}, async (w) => {
  assert.equal((await raw(w.url + "/", { headers: { Host: "evil.example" } })).status, 421, "another host name (DNS rebinding)");
  const id = (await w.line("Task")).id;
  assert.equal((await raw(`${w.url}/api/v1/nodes/${id}`, { method: "DELETE", headers: { Origin: "https://evil.example" } })).status, 403);
  assert.deepEqual(await w.names(DAY), ["Task"]);
});

test("hosted mode: password, session cookie, sign-out and lockout", async () => {
  const w = await world([{ in: DAY, name: "Task" }], { DEPLOY_MODE: "vps", BOARD_PASSWORD: "correct horse battery", PUBLIC_URL: "https://board.example.com" });
  try {
    const H = { Host: "board.example.com", "X-Forwarded-Proto": "https", Origin: "https://board.example.com" };
    const login = (password) => raw(w.url + "/login", { method: "POST", headers: { ...H, "Content-Type": "application/x-www-form-urlencoded" }, body: "password=" + encodeURIComponent(password) });
    assert.equal((await raw(w.url + "/", { headers: { ...H, "X-Forwarded-Proto": "http" } })).status, 308, "http goes to https");
    assert.equal((await raw(w.url + "/", { headers: H })).status, 302, "the page asks to sign in");
    for (const p of ["/api/v1/nodes?parent_id=" + DAY, "/search?q=task", "/done", "/filter?q=x", "/features", "/outline/export"]) assert.equal((await raw(w.url + p, { headers: H })).status, 401, p);
    const cp = await raw(w.url + "/capture", { headers: H }); assert.equal(cp.status, 200, "the capture form opens"); assert.ok(!cp.text.includes("test-key"));
    // Android's Share menu: another app posts here, signed in or not. It only leads to the form
    for (const Origin of ["null", "https://evil.example"]) { const s = await raw(w.url + "/share", { method: "POST", headers: { ...H, Origin, "Content-Type": "application/x-www-form-urlencoded" }, body: "title=A+%26+b&text=x%0Ay&url=https%3A%2F%2Fe.com%2F%3Fa%3D1%26b&other=1" }); assert.equal(s.status, 303); assert.equal(s.headers.location, "/capture#title=A+%26+b&text=x%0Ay&url=https%3A%2F%2Fe.com%2F%3Fa%3D1%26b"); }
    assert.deepEqual(await w.writes(), []); assert.equal((await raw(w.url + "/login", { method: "POST", headers: { ...H, Origin: "https://evil.example" }, body: "password=x" })).status, 403, "everything else still refuses other sites");
    assert.equal((await raw(w.url + "/moves", { headers: H })).status, 401);
    for (const p of ["/widgets", "/subcounts"]) assert.equal((await raw(w.url + p, { method: "POST", headers: H, body: "{}" })).status, 401, p);
    const ok = await login("correct horse battery"), cookie = String(ok.headers["set-cookie"]);
    assert.equal(ok.status, 303); assert.match(cookie, /HttpOnly/i); assert.match(cookie, /Secure/i); assert.match(cookie, /SameSite=(Lax|Strict)/i);
    const C = { ...H, Cookie: cookie.split(";")[0] };
    assert.equal((await raw(w.url + "/", { headers: C })).status, 200);
    await raw(w.url + "/logout", { method: "POST", headers: C });
    assert.equal((await raw(w.url + "/", { headers: C })).status, 302, "signed out");
    for (let i = 0; i < 5; i++) assert.equal((await login("wrong")).status, 401);
    assert.equal((await login("correct horse battery")).status, 429, "locked out after 5 wrong tries, even with the right password");
  } finally { w.stop(); }
});

withWorld("text with < and & reaches WorkFlowy as it was typed", [{ in: DAY, name: "Old" }], {}, async (w) => {
  // WorkFlowy shows a line with a bare "<" as empty, so it has to be stored escaped, once
  await w.api("POST", "/api/v1/nodes", { parent_id: DAY, name: "a < b", layoutMode: "todo", position: "bottom" });
  await w.api("POST", "/api/v1/nodes", { parent_id: DAY, name: "Q&A with AT&T", layoutMode: "todo", position: "bottom" });
  await w.api("POST", "/api/v1/nodes/" + (await w.line("Old")).id, { name: "c < d" });
  assert.deepEqual(await w.names(DAY), ["c &lt; d", "a &lt; b", "Q&A with AT&T"]);
});

withWorld("search: every word, phrases, left-out words, notes and completed", [
  { in: null, name: "Projects", type: "bullets" }, { in: "Projects", name: "Weekly sync with Dana" }, { in: "Projects", name: "Sync files weekly", note: "about the budget" }, { in: "Projects", name: "Old sync", done: true },
], {}, async (w) => {
  const names = async (q, more = "") => { const r = await w.json(`/search?q=${encodeURIComponent(q)}${more}`); return JSON.stringify(r.body.results || r.body.items || r.body); };
  let t = await names("sync weekly"); assert.match(t, /Dana/); assert.match(t, /files/); assert.doesNotMatch(t, /Old sync/);
  t = await names('"weekly sync"'); assert.match(t, /Dana/); assert.doesNotMatch(t, /Sync files/);
  t = await names("sync -dana"); assert.doesNotMatch(t, /Dana/); assert.match(t, /Old sync/);
  assert.match(await names("budget"), /Sync files/); assert.doesNotMatch(await names("budget", "&notes=0"), /Sync files/);
  assert.doesNotMatch(await names("sync", "&done=0"), /Old sync/);
});

withWorld("saved filters: priority, estimate and words", [
  { in: null, name: "List", type: "bullets" }, { in: "List", name: "Urgent call !p1 ~15m" }, { in: "List", name: "Report !p2 ~2h" }, { in: "List", name: "No marks" }, { in: "List", name: "Finished !p1", done: true },
], {}, async (w) => {
  const got = async (q) => { const r = await w.json("/filter?q=" + encodeURIComponent(q)); assert.equal(r.status, 200, q); return JSON.stringify(r.body); };
  let t = await got("p:1"); assert.match(t, /Urgent/); assert.doesNotMatch(t, /Report|No marks|Finished/);
  t = await got("est:>=1h"); assert.match(t, /Report/); assert.doesNotMatch(t, /Urgent/);
  t = await got("p:none"); assert.match(t, /No marks/); assert.doesNotMatch(t, /Report/);
  assert.match(await got("p:1 is:done"), /Finished/);
});

withWorld("the calendar's counts keep tasks under bullets apart", [
  { in: DAY, name: "One" }, { in: DAY, name: "Two", done: true }, { in: DAY, name: "Group", type: "bullets" }, { in: "Group", name: "Under" }, { in: "Group", name: "Under, done", done: true },
], {}, async (w) => assert.deepEqual((await w.json(`/calendar/counts?from=${DAY}&to=${DAY}`)).body.days[DAY], { open: 1, done: 1, nested: 1 }));

test("a repeating task gets its next copy once", async () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), next = new Date(Date.parse(today) + 864e5).toISOString().slice(0, 10);
  const w = await world([{ in: today, name: "Water plants !every day x3", note: "both rooms" }, { in: today, name: "Just once" }], { RECURRING: "1" });
  try {
    for (let i = 0; i < 2; i++) assert.equal((await w.api("POST", "/recurring/run")).status, 200);
    assert.deepEqual(await w.names(next), ["Water plants !every day x2"], "one copy, with one time fewer to go");
    assert.equal((await w.line("Water plants !every day x2")).note, "both rooms");
    await w.api("POST", "/features", { rep: false });
    assert.equal((await w.api("POST", "/recurring/run")).status, 400, "switched off in Settings");
  } finally { w.stop(); }
});

test("a dropped repeating task: the next copy comes without the tag", async () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), w = await world([{ in: today, name: "Stretch !every day #dropped", done: true }, { in: today, name: "Read !every day #droppedoff" }], { RECURRING: "1" });
  try {
    for (let i = 0; i < 2; i++) await w.api("POST", "/recurring/run"); const made = (await w.state()).nodes.filter((n) => n.parent_id !== today && /!every/.test(n.name)).map((n) => n.name).sort();
    assert.deepEqual(made, ["Read !every day #droppedoff", "Stretch !every day"]);
  } finally { w.stop(); }
});

withWorld("settings are saved to disk, and a damaged file is kept", [], {}, async (w) => {
  await w.api("POST", "/features", { tb: false });
  assert.equal((await w.json("/features")).body.tb, false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(w.dir, "FEATURES_STATE.json"), "utf8")).tb, false);
  for (const b of ["null", "[]", "{bad"]) assert.equal((await raw(w.url + "/features", { method: "POST", headers: { Origin: w.url }, body: b })).status, 400, b);
});

withWorld("a damaged settings file is set aside, not written over", [], {}, async (w) => {
  const id = "00000000-0000-4000-8000-000000000001", bad = '{"cut off":';
  for (const [file, method, url, body] of [["CARD_COLORS_FILE", "POST", "/colors", { set: { [id]: "red" } }], ["DESKTOP_SETTINGS_FILE", "POST", "/d/settings", { settings: { span: "7" } }], ["MOBILE_SETTINGS_FILE", "POST", "/m/settings", { settings: { span: "7" } }],
    ["SORT_ORDER_FILE", "PUT", "/sort-order", { parent: DAY, order: [id] }], ["MARKDOWN_SETTINGS_FILE", "POST", "/markdown/settings", { shortcuts: false }], ["DOCVIEW_SETTINGS_FILE", "POST", "/docview/settings", { enabled: true }]]) {
    const f = path.join(w.dir, file + ".json"); fs.writeFileSync(f, bad);
    assert.equal((await w.api(method, url, body)).status, 200, file); assert.equal(fs.readFileSync(f + ".bad", "utf8"), bad, file + ".bad"); JSON.parse(fs.readFileSync(f, "utf8"));
  }
});

withWorld("a custom order can still be saved after 500 days: the oldest one goes", [], {}, async (w) => {
  const day = (i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), f = path.join(w.dir, "SORT_ORDER_FILE.json"), order = async (d) => (await w.json("/sort-order?parent=" + d)).body.order;
  fs.writeFileSync(f, JSON.stringify(Object.fromEntries(Array.from({ length: 500 }, (_, i) => [day(i), ["abcdef01"]]))));
  assert.equal((await w.api("PUT", "/sort-order", { parent: day(0), order: ["abcdef02"] })).status, 200); assert.equal(Object.keys(JSON.parse(fs.readFileSync(f, "utf8"))).length, 500);      // the first day is now the newest
  assert.equal((await w.api("PUT", "/sort-order", { parent: day(500), order: ["abcdef03"] })).status, 200);
  assert.deepEqual([await order(day(0)), await order(day(1)), await order(day(500))], [["abcdef02"], null, ["abcdef03"]]); assert.equal(Object.keys(JSON.parse(fs.readFileSync(f, "utf8"))).length, 500);
});

withWorld("the attached-file warning works after the outline copy was cleared, and says when it can't tell", [{ in: null, name: "Folder", type: "bullets" }, { in: "Folder", name: "Contract.pdf", type: "bullets" }], { IDLE_PURGE_MINUTES: "0.01" }, async (w) => {
  const id = (await w.line("Folder")).id, ask = async (x) => (await w.api("POST", "/filelines", { ids: [x] })).json();
  assert.deepEqual(await ask(id), { count: 1, names: ["Contract.pdf"] }, "no copy yet"); await until("the copy to be cleared", () => /index cleared/.test(w.log()));
  assert.deepEqual(await ask(id), { count: 1, names: ["Contract.pdf"] }, "cleared"); assert.deepEqual(await ask("not-in-the-copy"), { count: 0, names: [], unknown: true });
});
withWorld("the attached-file warning when the outline can't be read", [{ in: null, name: "Folder", type: "bullets" }], {}, async (w) => {
  await w.fail("GET", 500, 1); assert.deepEqual(await (await w.api("POST", "/filelines", { ids: [(await w.line("Folder")).id] })).json(), { count: 0, names: [], unknown: true });
});

withWorld("WorkFlowy's errors come through as errors", [{ in: DAY, name: "Task" }], {}, async (w) => {
  await w.fail("GET", 429, 1);
  const r = await w.json("/api/v1/nodes?parent_id=" + DAY); assert.equal(r.status, 429); assert.equal(r.body.retry_after, 1);
  assert.equal((await w.json("/api/v1/nodes?parent_id=" + DAY)).status, 200, "and the next one works");
});

withWorld("moves to a later day are counted, and moving back takes one off", [{ in: DAY, name: "Task" }], {}, async (w) => {
  const id = (await w.line("Task")).id, go = (to) => w.api("POST", `/api/v1/nodes/${id}/move`, { parent_id: to, position: "bottom" }), n = async () => (await w.json("/moves")).body.moves[id];
  await go(DAY); assert.equal(await n(), undefined, "a day it wasn't seen on: nothing to compare"); await w.json("/api/v1/nodes?parent_id=" + DAY); await go(DAY); assert.equal(await n(), undefined, "a new place on the same day");
  await go("2027-02-11"); await go("2027-02-12"); await go("2027-02-12"); assert.equal(await n(), 2, "the same day again doesn't count"); await go("2027-02-11"); assert.equal(await n(), 1);
  await w.fail("POST", 500, 1); await go("2027-02-20"); assert.equal(await n(), 1, "a move that failed doesn't count"); await w.api("DELETE", "/api/v1/nodes/" + id); assert.equal(await n(), undefined);
});
