/* The files agree with each other: one version number, scripts that parse, and links that lead somewhere. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, ".."), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the version is the same everywhere", () => {
  const v = /const VERSION = "([\d.]+)"/.exec(read("server.js"))[1];
  for (const f of ["index.html", "mobile.html"]) assert.equal(/<meta name="version" content="([^"]+)"/.exec(read(f))[1], v, f);
  assert.ok(read("README.md").includes(`**Version ${v}**`), "README.md");
  assert.match(read("CHANGELOG.md"), new RegExp("^## " + v.replace(/\./g, "\\.") + " ", "m"), "CHANGELOG.md");
});

test("the pages' scripts parse, and no conflict markers are left", () => {
  for (const f of ["index.html", "mobile.html", "capture.html"]) for (const m of read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1], { filename: f });
  for (const f of ["index.html", "mobile.html", "server.js", "README.md", "CHANGELOG.md"]) assert.doesNotMatch(read(f), /^(<{7}|>{7}) /m, f);
});

test("links in the README and docs lead somewhere", () => {
  const anchors = (f) => new Set([...read(f).matchAll(/^#+ (.+)$/gm)].map((m) => m[1].trim().toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")));
  for (const f of ["README.md", "docs/SETUP.md", "docs/GUIDE.md"]) for (const m of read(f).matchAll(/\]\(([^)\s]+)\)|src="([^"]+)"/g)) {
    const link = m[1] || m[2]; if (/^(https?:|…)/.test(link)) continue;
    const [p, a] = link.split("#"), to = p ? path.join(path.dirname(f), p) : f;
    assert.ok(fs.existsSync(path.join(ROOT, to)), `${f}: ${link}`);
    if (a) assert.ok(anchors(to).has(a), `${f}: ${link}`);
  }
});
