/* Puts a page together. index.html, mobile.html and capture.html hold comment lines with "@include web/words.js", and each is replaced
   by that file, so the browser still gets one page. Used by server.js and by the tests. The .js files in this folder run in the
   page, not on the server, and share one scope: the order of the include lines matters, as it did when it was all one file. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const INCLUDE = /^[ \t]*\/\*@include (web\/[a-z0-9-]+\.(?:js|css))\*\/[ \t]*\r?\n/gm;
const changed = (f) => fs.statSync(path.join(ROOT, f)).mtimeMs;
// { text, parts }: the page, and the files it was made from. Throws when one is missing.
function assemble(file) {
  const parts = [file];
  const text = fs.readFileSync(path.join(ROOT, file), "utf8").replace(INCLUDE, (_, f) => { parts.push(f); return fs.readFileSync(path.join(ROOT, f), "utf8"); });
  return { text, parts };
}
const stamp = (parts) => parts.map(changed).join(",");          // differs as soon as one of the files changes
module.exports = { assemble, stamp };
