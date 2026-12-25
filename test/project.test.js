/* The files agree with each other: one version number, scripts that parse, and links that lead somewhere. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), vm = require("vm");
const os = require("os"), { spawnSync } = require("child_process"), { assemble } = require("../web/pages.js");
const ROOT = path.resolve(__dirname, ".."), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the version is the same everywhere", () => {
  const v = /const VERSION = "([\d.]+)"/.exec(read("server.js"))[1];
  for (const f of ["index.html", "mobile.html"]) assert.equal(/<meta name="version" content="([^"]+)"/.exec(read(f))[1], v, f);
  assert.ok(read("README.md").includes(`**Version ${v}**`), "README.md");
  assert.match(read("CHANGELOG.md"), new RegExp("^## " + v.replace(/\./g, "\\.") + " ", "m"), "CHANGELOG.md");
});

test("the pages' scripts parse, and no conflict markers are left", () => {
  for (const f of ["index.html", "mobile.html", "capture.html"]) for (const m of assemble(f).text.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1], { filename: f });
  for (const f of ["index.html", "mobile.html", "server.js", "README.md", "CHANGELOG.md"]) assert.doesNotMatch(read(f), /^(<{7}|>{7}) /m, f);
});

test("every file in web/ is used, and none is left out of a page", () => {
  const pages = ["index.html", "mobile.html", "capture.html"].map(assemble), used = new Set(pages.flatMap((p) => p.parts));
  for (const f of fs.readdirSync(path.join(ROOT, "web"))) if (f !== "pages.js") assert.ok(used.has("web/" + f), f + " is in no page");
  for (const p of pages) { assert.doesNotMatch(p.text, /@include/, p.parts[0]); assert.match(p.text, /<\/html>\s*$/); }
  for (const f of ["Dockerfile", "dockerignore"]) assert.match(read(f), /\bweb\b/, f);
});

test("without the web folder the server says what is missing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wb-")); fs.copyFileSync(path.join(ROOT, "server.js"), path.join(dir, "server.js"));
  const r = spawnSync(process.execPath, ["server.js"], { cwd: dir, env: { ...process.env, WORKFLOWY_API_KEY: "x", PORT: "0" }, timeout: 10000, encoding: "utf8" }); fs.rmSync(dir, { recursive: true });
  assert.equal(r.status, 1); assert.match(r.stderr, /web folder is missing/);
});

test("links in the README and docs lead somewhere", () => {
  const anchors = (f) => new Set([...read(f).matchAll(/^#+ (.+)$/gm)].map((m) => m[1].trim().toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")));
  for (const f of ["README.md", "docs/SETUP.md", "docs/GUIDE.md", "docs/STORAGE.md"]) for (const m of read(f).matchAll(/\]\(([^)\s]+)\)|src="([^"]+)"/g)) {
    const link = m[1] || m[2]; if (/^(https?:|…)/.test(link)) continue;
    const [p, a] = link.split("#"), to = p ? path.join(path.dirname(f), p) : f;
    assert.ok(fs.existsSync(path.join(ROOT, to)), `${f}: ${link}`);
    if (a) assert.ok(anchors(to).has(a), `${f}: ${link}`);
  }
});

// The desktop app is a separate, private project that uses this one. Its code is never copied back here.
test("no file of the private desktop app is here", (t) => {
  const url = spawnSync("git", ["remote", "get-url", "origin"], { cwd: ROOT, encoding: "utf8" }).stdout || "";
  if (!/\/workflowy-weekboard(\.git)?\s*$/i.test(url)) return t.skip("not a copy of the public repository");
  for (const f of ["local", "desktop", "addons/standalone"]) assert.ok(!fs.existsSync(path.join(ROOT, f)), f + " belongs in the private repository");
});
