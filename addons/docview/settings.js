/* Document view: its settings, kept by the board's server so every browser agrees (and the version check, which runs on
   the server, can follow them).

     docview-settings.json next to the board (DOCVIEW_SETTINGS_FILE to put it elsewhere):
       { "enabled": false, "keepAllDays": 2, "inboxInDoc": false, "inboxView": "outline", "pagesInDoc": false }
     enabled      Document view is off until you turn it on (Settings > Document view). Off: no Board | Document switch,
                  Ctrl+` does nothing, and the server doesn't save new versions. Saved versions and tracked lines stay.
     keepAllDays  Versions: keep every version for this many days (2, 3, 5, 7 or 10), then the newest of each day.
     inboxInDoc   The board's Inbox button (and I) opens the Inbox in Document view instead of the board's window,
     inboxView    in this view: outline, columns (Auto), manual, writer, or last (the view you used last).
     pagesInDoc   The Pages button (and N) opens your Pages node in Document view's Writer view.
     notePopup    Shift+Enter / Edit opens the editor popup (name and note, Markdown editor with a preview); off: the
                  note box in the Details pane. On by default.
     onPhone      Document view on the phone page (/m) too, while enabled is on. Off by default.

     GET  /docview/settings  ->  { enabled, keepAllDays, inboxInDoc, inboxView, pagesInDoc, notePopup, onPhone, choices }
     POST /docview/settings  { any of those }  ->  the same */
"use strict";
const fs = require("fs");
const path = require("path");

const DAYS = [2, 3, 5, 7, 10];
const VIEWS = ["outline", "columns", "manual", "writer", "last"];
const DEFAULTS = { enabled: false, keepAllDays: 2, inboxInDoc: false, inboxView: "outline", pagesInDoc: false, notePopup: true, onPhone: false };
const FLAGS = ["enabled", "inboxInDoc", "pagesInDoc", "notePopup", "onPhone"];

module.exports = (ctx) => {
  const file = path.resolve(process.env.DOCVIEW_SETTINGS_FILE || path.join(__dirname, "..", "..", "docview-settings.json"));
  const readJson = ctx.readFileJson || ((f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } });      // the board keeps a damaged file as .bad
  let cache = null;
  function clean(x) {
    const out = { ...DEFAULTS };
    if (x && typeof x === "object") {
      for (const k of FLAGS) if (typeof x[k] === "boolean") out[k] = x[k];
      if (VIEWS.includes(x.inboxView)) out.inboxView = x.inboxView;
      if (DAYS.includes(Number(x.keepAllDays))) out.keepAllDays = Number(x.keepAllDays);
    }
    return out;
  }
  function get() {
    if (!cache) { cache = clean(readJson(file)); }
    return cache;
  }
  function save(next) {
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n"); fs.renameSync(tmp, file);
    cache = next;
  }
  const reply = (res, code, s) => ctx.sendJson(res, code, { ...s, choices: DAYS });
  async function route(req, res) {
    if (req.method === "GET") return reply(res, 200, get());
    let b; try { b = JSON.parse((await ctx.readBody(req, 4096)).toString() || "{}"); } catch (e) { return ctx.sendJson(res, 400, { error: "bad request" }); }
    if (!b || typeof b !== "object") return ctx.sendJson(res, 400, { error: "bad request" });
    for (const k of FLAGS) if (b[k] !== undefined && typeof b[k] !== "boolean") return ctx.sendJson(res, 400, { error: k + " must be true or false" });
    if (b.inboxView !== undefined && !VIEWS.includes(b.inboxView)) return ctx.sendJson(res, 400, { error: "inboxView must be one of " + VIEWS.join(", ") });
    if (b.keepAllDays !== undefined && !DAYS.includes(Number(b.keepAllDays))) return ctx.sendJson(res, 400, { error: "keepAllDays must be one of " + DAYS.join(", ") });
    const next = clean({ ...get(), ...b });
    try { save(next); } catch (e) { return ctx.sendJson(res, 500, { error: "The server could not write " + path.basename(file) + " (is the board folder writable?)" }); }
    reply(res, 200, next);
  }
  return {
    get, file, DAYS,
    routes: [{ method: "GET", path: "/docview/settings", handler: route }, { method: "POST", path: "/docview/settings", handler: route }],
  };
};
