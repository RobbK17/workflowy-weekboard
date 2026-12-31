#!/usr/bin/env node
/* Runs every test of the board and its add-ons:   node test/run.js
   No key and no internet needed. The browser tests are skipped when Playwright isn't installed (see test/README.md). */
"use strict";
const { spawnSync } = require("child_process"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const SUITES = [
  ["Main board", ["--test", "test/project.test.js", "test/server.test.js", "test/storage.test.js", "test/board.test.js", "test/groups.test.js", "test/undo.test.js", "test/moveto.test.js", "test/look.test.js", "test/lookphone.test.js", "test/schemes.test.js", "test/topbox.test.js", "test/simple.test.js", "test/panes.test.js", "test/dailypage.test.js", "test/timeblock.test.js", "test/phone.test.js", "test/docphone.test.js", "test/addons.test.js"]],
  ["Add task words", ["test/quickadd.js"]],
  ["Document view", ["addons/docview/test/run.js"]],
  ["Document view build", ["addons/docview/build.js", "--check"]],
  ["Encryption", ["addons/crypt/test.js"]],
  ["AI Assistant", ["addons/assistant/test/run.js"]],
];
const bad = [];
for (const [name, args] of SUITES) {
  if (!fs.existsSync(path.join(ROOT, args.find((a) => a.endsWith(".js"))))) { console.log(`\n== ${name}: not here, left out`); continue; }
  console.log(`\n== ${name}`);
  if (spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" }).status !== 0) bad.push(name);
}
console.log(bad.length ? `\nFAILED: ${bad.join(", ")}` : "\nAll tests passed.");
process.exit(bad.length ? 1 : 0);
