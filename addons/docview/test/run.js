#!/usr/bin/env node
/* Tests for the Outliner add-on, against a fake WorkFlowy: no network, no API key, nothing written outside a temporary
   folder. From the board's folder:   node addons/docview/test/run.js
   Starts the fake and a board (server.js in local mode), checks the /docview/children route, and checks that page.js
   is built from src/. Exit code 1 if anything fails. */
"use strict";
const { spawn, execFileSync } = require("child_process"), net = require("net"), fs = require("fs"), os = require("os"), path = require("path");
const HERE = __dirname, ADDON = path.resolve(HERE, ".."), SERVER = path.resolve(HERE, "../../../server.js");
const freePort = () => new Promise((ok, no) => { const s = net.createServer(); s.on("error", no); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
async function waitFor(url, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { await fetch(url); return; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
  throw new Error("didn't start: " + url);
}
const ID = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
let passed = 0, failed = 0;
function check(name, ok, info) { if (ok) { passed++; console.log("  ok   " + name); } else { failed++; console.log("  FAIL " + name + (info ? "  (" + info + ")" : "")); } }

(async () => {
  const procs = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wb-docview-test-"));
  const start = (file, env, log) => { const p = spawn(process.execPath, [file], { env: { ...process.env, ...env }, cwd: tmp, stdio: ["ignore", fs.openSync(path.join(tmp, log), "w"), fs.openSync(path.join(tmp, log), "a")] }); procs.push(p); return p; };
  try {
    const wfPort = await freePort(), port = await freePort(), WF = `http://127.0.0.1:${wfPort}`, B = `http://127.0.0.1:${port}`;
    start(path.join(HERE, "mock-workflowy.js"), { PORT: wfPort }, "workflowy.log");
    await waitFor(WF + "/__count");
    const st = (f) => path.join(tmp, f);
    start(SERVER, {
      PORT: port, DEPLOY_MODE: "local", WORKFLOWY_API_KEY: "test", WORKFLOWY_BASE_URL: WF, UPDATE_CHECK: "0",
      MOBILE_SETTINGS_FILE: st("m.json"), DESKTOP_SETTINGS_FILE: st("d.json"), CARD_COLORS_FILE: st("c.json"), SORT_ORDER_FILE: st("s.json"),
      MARKDOWN_SETTINGS_FILE: st("md.json"), FEATURES_STATE: st("f.json"), TIMEBLOCKS_STATE: st("t.json"), TIMEBLOCKS_FILE: st("t2.json"),
      REMINDER_STATE: st("r.json"), RECURRING_STATE: st("rc.json"), RECURRING: "0", NTFY_TOPIC: "", PUSHOVER_TOKEN: "", PUSHOVER_USER: "",
      DOCVIEW_SNAPSHOT_DIR: st("snapshots"), DOCVIEW_VERSION_MINUTES: "0", DOCVIEW_SETTINGS_FILE: st("dv.json"),
    }, "board.log");
    await waitFor(B + "/healthz");
    const get = async (p) => { const r = await fetch(B + p); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, json: j }; };

    console.log("Outliner add-on");
    let r = await get("/docview/children?id=None");
    check("top level answers 200", r.status === 200, r.status);
    const names = (r.json && r.json.children || []).map((c) => c.name);
    check("top level is in priority order", names.join("|") === "Projects|Reading list|Inbox|Professional|Class schedule|Big list", names.join("|"));
    const proj = r.json.children[0];
    check("child counts come with each line", proj.childCount === 2 && r.json.children[5].childCount === 2100, proj.childCount);
    check("layout and note come through", proj.layoutMode === "h1" && r.json.children[1].note.startsWith("Books"));

    r = await get("/docview/children?id=" + ID(22));
    check("a deep node has its path", r.status === 200 && r.json.path.map((p) => p.name).join(" › ") === "Projects › Book › Chapter one", JSON.stringify(r.json && r.json.path));
    check("the path carries ids", r.json.path[0].id === ID(1));
    check("its children are there", r.json.children.length === 1 && r.json.children[0].name === "Beat 1");

    r = await get("/docview/children?id=" + ID(10).replace(/-/g, "").slice(-12));
    check("a 12-character short id works", r.status === 200 && r.json.id === ID(10), r.status);
    check("completed lines are included, with their time", r.json.children.some((c) => c.completedAt === 1790000000));

    r = await get("/docview/children?id=" + ID(40));
    check("a huge list is capped at 2000 and says so", r.json.children.length === 2000 && r.json.truncated === 2100, r.json.children.length + "/" + r.json.truncated);

    r = await get("/docview/info?id=" + ID(10));
    const all = r.json && r.json.all, own = r.json && r.json.own;
    check("info counts a line and what is inside it", r.status === 200 && all.lines === 5 && all.depth === 1 && all.tasks === 2 && all.done === 1 && all.words === 17 && own.words === 1 && own.lines === 0, JSON.stringify(all));
    check("info: links count, encrypted text doesn't", all.links === 2 && all.secret === 1 && all.chars < 100, JSON.stringify(all));
    check("info lists what is inside, two levels", r.json.children.length === 5 && r.json.children[1].completedAt === 1790000000 && !JSON.stringify((await get("/docview/info?id=" + ID(1))).json.children[1].children).includes("Scene"));
    r = await get("/docview/info?id=" + ID(1));
    check("info: headings and levels", r.json.all.heads === 4 && r.json.all.depth === 4 && r.json.all.lines === 10 && r.json.children[1].lines === 3, JSON.stringify(r.json.all));
    const every = (await get("/search?q=e")).json, inOne = (await get("/search?q=e&in=" + ID(1))).json, lines = (await get("/docview/info?id=" + ID(1))).json.all.lines;
    check("search inside one line, with the number in everything", every.everywhere === undefined && inOne.everywhere === every.total && inOne.total > 0 && inOne.total <= lines && inOne.total < every.total, JSON.stringify([every.total, inOne.total, inOne.everywhere, lines]));
    check("search inside a line that isn't there", (await get("/search?q=e&in=" + ID(77777))).status === 404);
    r = await get("/docview/branches?id=" + ID(1));
    check("branches: every line that can be opened, once", r.status === 200 && r.json.branches > 0 && r.json.branches <= 10, JSON.stringify(r.json));
    check("branches: a table is one, a flat list has none", (await get("/docview/branches?id=" + ID(600))).json.branches === 1 && (await get("/docview/branches?id=" + ID(40))).json.branches === 0);
    check("branches: a line that isn't there, an odd id", (await get("/docview/branches?id=" + ID(77777))).status === 404 && (await get("/docview/branches?id=a%20b")).status === 400);
    r = await get("/docview/info?id=" + ID(600));
    check("info: a table is one line, its cells add words", r.json.all.lines === 1 && r.json.all.tables === 1 && r.json.all.heads === 0 && r.json.all.words > 20 && r.json.children[0].rows === 4, JSON.stringify(r.json.all));
    r = await get("/docview/info?id=" + ID(40));
    check("info: a huge list is counted, and its list cut", r.json.all.lines === 2100 && r.json.children.length === 500 && r.json.hidden === 1600);
    check("info: the whole outline, a line that isn't there, an odd id", (await get("/docview/info?id=None")).json.all.lines > 2100 && (await get("/docview/info?id=" + ID(77777))).status === 404 && (await get("/docview/info?id=a%20b")).status === 400);

    r = await get("/docview/children?id=" + ID(601));
    check("a table comes with its rows and cells", r.json.table && r.json.table.rows.length === 4 && r.json.table.rows[0].cells.map((c) => c.name).join("|") === "Week|Weekly Focus|Progress", JSON.stringify(r.json.table && r.json.table.rows[0]));
    check("each table row lists its cells", r.json.children[1].cells && r.json.children[1].cells[0] === "1", JSON.stringify(r.json.children[1]));
    r = await get("/docview/children?id=" + ID(612));
    check("a row knows its table, place and header", r.json.tableRow && r.json.tableRow.tableId === ID(601) && r.json.tableRow.index === 2 && r.json.tableRow.header[1] === "Weekly Focus", JSON.stringify(r.json.tableRow));

    r = await get("/docview/children?id=../etc");
    check("a bad id is refused", r.status === 400, r.status);
    r = await get("/docview/children?id=" + ID(999999));
    check("an unknown id is a 404 with a reason", r.status === 404 && /server's copy/.test(r.json.error), r.status);

    r = await get("/docview/children?id=None&refresh=1");
    check("a second fresh copy within a minute is throttled", r.status === 200 && r.json.throttled === true, JSON.stringify(r.json && r.json.throttled));

    const counts = await (await fetch(WF + "/__count")).json();
    check("all of that cost one WorkFlowy export and nothing else", counts["GET /nodes-export"] === 1 && Object.keys(counts).length === 1, JSON.stringify(counts));
    // (the write checks come after this count)

    // Writes from the views go through the board's /api/v1 proxy; the board updates its copy, so the next read agrees.
    const post = async (p, b) => { const r = await fetch(B + "/api/v1" + p, { method: "POST", headers: { "Content-Type": "application/json", Origin: B }, body: JSON.stringify(b || {}) }); return { status: r.status, json: await r.json().catch(() => null) }; };
    let w = await post("/nodes", { parent_id: ID(10), name: "Inserted second", position: 1 });
    r = await get("/docview/children?id=" + ID(10));
    check("a line added at position 1 shows second, straight away", w.status === 200 && r.json.children[1] && r.json.children[1].name === "Inserted second", JSON.stringify(r.json.children.map((c) => c.name).slice(0, 3)));
    const newId = w.json && w.json.item_id;
    w = await post("/nodes/" + newId + "/move", { parent_id: ID(1), position: 0 });
    r = await get("/docview/children?id=" + ID(1));
    check("a moved line shows in its new place, straight away", w.status === 200 && r.json.children[0].id === newId, JSON.stringify(r.json.children.map((c) => c.name)));
    w = await post("/nodes/" + newId, { name: "Renamed" });
    await post("/nodes/" + newId + "/complete");
    r = await get("/docview/children?id=" + ID(1));
    check("rename and complete show straight away", r.json.children[0].name === "Renamed" && !!r.json.children[0].completedAt, JSON.stringify(r.json.children[0]));

    // versions: track a line, a first version in workflowy_version.py's format, a new version after a change, the diff
    const vpost = async (p, b) => { const r = await fetch(B + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, json: j }; };
    r = await fetch(B + "/docview/cm?v=x");
    const cmText = await r.text();
    check("the editor popup's CodeMirror is served as a script", r.status === 200 && /javascript/.test(r.headers.get("content-type") || "") && cmText.includes("wbCM"), r.status + " " + r.headers.get("content-type"));
    // settings: off by default, kept on the server, only the allowed day counts
    r = await get("/docview/settings");
    check("Document view is off by default, keeping every version 2 days", r.status === 200 && r.json.enabled === false && r.json.keepAllDays === 2 && r.json.inboxInDoc === false && r.json.pagesInDoc === false && r.json.inboxView === "outline" && r.json.notePopup === true, JSON.stringify(r.json));
    r = await vpost("/docview/versions/check");
    check("while it is off the check saves nothing", r.json && /turned off/.test(r.json.result), JSON.stringify(r.json));
    r = await vpost("/docview/settings", { keepAllDays: 4 });
    check("only 2, 3, 5, 7 or 10 days are accepted", r.status === 400, String(r.status));
    r = await vpost("/docview/settings", { enabled: true, keepAllDays: 5 });
    let saved = null; try { saved = JSON.parse(fs.readFileSync(st("dv.json"), "utf8")); } catch (e) {}
    r = await vpost("/docview/settings", { inboxView: "sideways" });
    const r2 = await vpost("/docview/settings", { inboxInDoc: "yes" });
    check("Inbox and Pages options are checked", r.status === 400 && r2.status === 400, r.status + " " + r2.status);
    r = await vpost("/docview/settings", { inboxInDoc: true, inboxView: "writer", pagesInDoc: true });
    check("Inbox and Pages options are saved (off by default)", r.status === 200 && r.json.inboxInDoc === true && r.json.inboxView === "writer" && r.json.pagesInDoc === true, JSON.stringify(r.json));
    check("groups follow the Inbox setting until they have their own", r.json.groupsInDoc === true, JSON.stringify(r.json));
    r = await vpost("/docview/settings", { groupsInDoc: false }); check("and then keep it", r.json.groupsInDoc === false && r.json.inboxInDoc === true, JSON.stringify(r.json));
    r = await vpost("/docview/settings", { enabled: true, keepAllDays: 5 });
    check("turning it on is saved to the settings file", r.status === 200 && r.json.enabled === true && saved && saved.enabled === true && saved.keepAllDays === 5, JSON.stringify(saved));

    r = await vpost("/docview/versions/track", { id: ID(20), on: true });
    const first = r.json && r.json.saved;
    let snap = null; try { snap = JSON.parse(fs.readFileSync(path.join(tmp, "snapshots", ID(20), first), "utf8")); } catch (e) {}
    check("tracking a line saves a first version in workflowy_version.py's format", r.status === 200 && snap && snap.format === "workflowy-node-snapshot" && snap.version === 1 && snap.root_id === ID(20) && snap.root.children.length === 1, JSON.stringify(r.json));
    r = await vpost("/docview/versions/check");
    check("no new version when nothing changed", r.json && r.json.result === "no changes", JSON.stringify(r.json));
    for (const name of ["Something else", "Chapter one"]) await fetch(B + "/api/v1/nodes/" + ID(21), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    r = await vpost("/docview/versions/check");
    check("no new version when only WorkFlowy's own times differ (changed and changed back)", r.json && r.json.result === "no changes", JSON.stringify(r.json));
    await fetch(B + "/api/v1/nodes/" + ID(21), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Chapter one, revised" }) });
    r = await vpost("/docview/versions/check");
    const vl = await get("/docview/versions?id=" + ID(20));
    check("a change gives a new version, with its number of changes", vl.json && vl.json.tracked && vl.json.versions.length === 2 && vl.json.versions[0].changes === 1, JSON.stringify(vl.json && vl.json.versions));
    const df = vl.json && await get(`/docview/versions/diff?id=${ID(20)}&a=${vl.json.versions[1].file}&b=${vl.json.versions[0].file}`);
    check("the diff names the change", df && df.json && df.json.changes.length === 1 && df.json.changes[0].kind === "renamed" && df.json.changes[0].to === "Chapter one, revised", JSON.stringify(df && df.json));
    r = await get(`/docview/versions/diff?id=${ID(20)}&a=..%2F..%2Fetc%2Fpasswd&b=now`);
    check("version files outside the folder are refused", r.status === 400, String(r.status));

    // thinning follows "Keep every version for": two old versions from the same day, 3 days ago
    const vdir = path.join(tmp, "snapshots", ID(20)), stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const old = Date.now() - 3 * 86400000, body = fs.readFileSync(path.join(vdir, first));
    fs.writeFileSync(path.join(vdir, stamp(old) + ".json"), body); fs.writeFileSync(path.join(vdir, stamp(old + 60000) + ".json"), body);
    const nver = () => fs.readdirSync(vdir).length, rename = (n) => fetch(B + "/api/v1/nodes/" + ID(21), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n }) });
    const before = nver(); await rename("Chapter one, third"); await vpost("/docview/versions/check");
    check("with 5 days, versions from 3 days ago are all kept", nver() === before + 1, `${before} -> ${nver()}`);
    await vpost("/docview/settings", { keepAllDays: 2 });
    const mid = nver(); await rename("Chapter one, fourth"); await vpost("/docview/versions/check");
    check("with 2 days, only the newest of that day is kept", nver() === mid, `${mid} -> ${nver()}`);

    // versions are private files, and text encrypted after it was saved can be removed from them
    const modeOf = (p) => fs.statSync(p).mode & 0o777, win = process.platform === "win32";
    check("version files and folders are owner-only", win || (fs.readdirSync(vdir).filter((f) => f !== path.basename(first) && !f.startsWith(stamp(old).slice(0, 8))).every((f) => modeOf(path.join(vdir, f)) === 0o600) && modeOf(vdir) === 0o700 && modeOf(st("snapshots/marked.json")) === 0o600));
    const allText = () => fs.readdirSync(vdir).map((f) => fs.readFileSync(path.join(vdir, f), "utf8")).join("\n");
    const TOK = "wbenc1." + "B".repeat(70), setNote = (note) => fetch(B + "/api/v1/nodes/" + ID(22), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) });
    await rename("Bank PIN 4821"); await setNote("Vault code 7733"); await vpost("/docview/versions/check");
    r = await vpost("/docview/versions/scrub", { count: true });
    check("nothing is flagged before anything is encrypted", r.status === 200 && r.json.versions === 0, JSON.stringify(r.json));
    await rename("Bank PIN " + TOK); await setNote(TOK); await vpost("/docview/versions/check");
    r = await get("/docview/versions?id=" + ID(20));
    check("older versions with text encrypted later are flagged", r.json && r.json.exposed > 0, JSON.stringify(r.json && r.json.exposed));
    r = await vpost("/docview/versions/scrub", {});
    check("removing needs an explicit confirm", r.status === 400 && allText().includes("4821"), String(r.status));
    r = await vpost("/docview/versions/scrub", { count: true });
    check("counting changes nothing", r.json.versions > 0 && r.json.lines === 2 && allText().includes("4821") && allText().includes("7733"), JSON.stringify(r.json));
    const nfiles = nver(); r = await vpost("/docview/versions/scrub", { confirm: true });
    check("the old name and note are gone from every version, the versions stay", r.json.failed === 0 && !allText().includes("4821") && !allText().includes("7733") && nver() === nfiles, JSON.stringify(r.json));
    check("encrypted text and other lines are untouched", allText().includes(TOK) && allText().includes("Beat 1") && allText().includes('"name": "Book"'));
    r = await get("/docview/versions?id=" + ID(20));
    check("nothing is flagged afterwards, and the versions still open", r.json.exposed === 0 && r.json.versions.every((v) => v.lines != null), JSON.stringify(r.json.exposed));
    await rename("Bank card PIN " + TOK); await vpost("/docview/versions/check"); r = await vpost("/docview/versions/scrub", { count: true });
    check("changing only the readable words of an encrypted line flags nothing", r.json.versions === 0, JSON.stringify(r.json));

    // the cards' sub-item counts come from the outline copy
    const wfBefore = JSON.stringify(await (await fetch(WF + "/__count")).json());
    r = await vpost("/subcounts", { ids: [ID(10), ID(23), ID(40), ID(999999)] });
    check("sub-item counts come from the copy, and unknown lines are named", r.status === 200 && r.json.counts[ID(10)] === 5 && r.json.counts[ID(23)] === 0 && r.json.counts[ID(40)] === 2100 && r.json.missing.join() === ID(999999), JSON.stringify(r.json));
    check("counting them asks WorkFlowy nothing", JSON.stringify(await (await fetch(WF + "/__count")).json()) === wfBefore);
    r = await vpost("/subcounts", { ids: ["../x"] });
    check("bad ids are refused", r.status === 400, String(r.status));

    // answers are gzipped for a browser that takes it, and read the same either way
    const raw = (p, enc) => new Promise((ok, no) => require("http").get(B + p, { headers: enc ? { "Accept-Encoding": enc } : {} }, (x) => { const c = []; x.on("data", (d) => c.push(d)); x.on("end", () => ok({ enc: x.headers["content-encoding"] || "", len: x.headers["content-length"], body: Buffer.concat(c) })); }).on("error", no));
    const unzip = (b) => require("zlib").gunzipSync(b).toString(), noNonce = (s) => String(s).replace(/nonce="[^"]+"/g, "");
    for (const p of ["/", "/m", "/docview/children?id=" + ID(40)]) {
      const z = await raw(p, "gzip, deflate, br"), n = await raw(p, "");
      check(`${p.split("?")[0]} is gzipped, smaller and the same`, z.enc === "gzip" && n.enc === "" && z.body.length < n.body.length / 2 && Number(z.len) === z.body.length && noNonce(unzip(z.body)) === noNonce(n.body), z.body.length + "/" + n.body.length);
    }
    check("gzip refused (q=0) and small answers are sent as they are", (await raw("/", "gzip;q=0")).enc === "" && (await raw("/docview/settings", "gzip")).enc === "");

    await post("/nodes/" + ID(10), { name: "Quote #waiting" });
    const wg = async (b) => { const r = await fetch(B + "/widgets", { method: "POST", headers: { "Content-Type": "application/json", Origin: B }, body: JSON.stringify(b) }); return { status: r.status, json: await r.json().catch(() => null) }; };
    const w1 = await wg({ pins: [ID(1), "nope"] });
    check("the sidebar's widgets: waiting lines and pins from the outline copy", w1.status === 200 && w1.json.waiting.length === 1 && w1.json.waiting[0].id === ID(10) && w1.json.pins[0].id === ID(1) && w1.json.pins[1].gone === true, JSON.stringify(w1));
    check("odd widget requests are refused", (await wg({ pins: "x" })).status === 400);

    const page = await (await fetch(B + "/")).text();
    check("the board page has the Document view button and panel", page.includes('id="olBtn"') && page.includes('id="olPanel"'));
    // the scripts are separate files the browser may keep, run with the page's nonce, in the add-ons' order
    const srcs = [...page.matchAll(/<script nonce="([^"]+)" src="(\/addon-js\/[^"]+)"><\/script>/g)], mine = srcs.find((m) => /\/docview-0\./.test(m[2]));
    const csp = (await fetch(B + "/")).headers.get("content-security-policy") || "";
    check("the add-on script is a file with the page's nonce, not inside the page", mine && /script-src 'nonce-/.test(csp) && page.includes(`<script nonce="${mine[1]}">`) && !page.includes("GENERATED by build.js"));
    check("the add-on scripts come in order", srcs.map((m) => m[2].split("/")[2].split(".")[0]).filter((x) => !/^standalone/.test(x)).join() === "assistant-0,crypt-0,docview-0,markdown-0,markdown-1", srcs.map((m) => m[2]).join());
    const js = await fetch(B + mine[2]);
    check("it is page.js itself, and the browser may keep it", js.status === 200 && (await js.text()) === fs.readFileSync(path.join(ADDON, "page.js"), "utf8") && /immutable/.test(js.headers.get("cache-control")) && /^text\/javascript/.test(js.headers.get("content-type")));
    const oldJs = await fetch(B + "/addon-js/docview-0.0000000000000000.js"), none = await fetch(B + "/addon-js/nope-0.0000000000000000.js"), odd = await fetch(B + "/addon-js/..%2f..%2fserver.js");
    check("an old address gets today's script, not kept; unknown ones get 404", oldJs.status === 200 && oldJs.headers.get("cache-control") === "no-store" && none.status === 404 && odd.status === 404);
    const addons = await get("/addons");
    const me = (addons.json && (addons.json.addons || addons.json) || []).find && (addons.json.addons || addons.json).find((a) => a.id === "docview");
    check("the board lists the add-on as loaded", me && me.status === "loaded", JSON.stringify(me));

    await require("./client.js")(check);

    let built = true; try { execFileSync(process.execPath, [path.join(ADDON, "build.js"), "--check"], { stdio: "ignore" }); } catch (e) { built = false; }
    check("page.js is built from src/ (node build.js)", built);
  } catch (e) { failed++; console.log("  FAIL " + e.message); }
  finally {
    for (const p of procs) { try { p.kill(); } catch (e) {} }
    await new Promise((r) => setTimeout(r, 200));
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  }
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
