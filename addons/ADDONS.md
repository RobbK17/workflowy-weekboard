# Add-ons: guide to installing and building them

Optional extras live in folders under `addons/`, next to `server.js`. With no `addons` folder (or an empty one) the board is the plain board.

**Add-ons are trusted code.** They run inside the board's server, with your WorkFlowy key and your whole outline in reach, and there is no sandbox. Install only add-ons from sources you trust, and read what an add-on does first. The board checks file names and routes, but it cannot make untrusted code safe.

## Installing and removing

Copy an add-on's folder into `addons/` and restart the board. To remove it, delete the folder and restart. `http://localhost:3000/addons` shows each add-on, its version and whether it loaded (and if not, why). A broken add-on never stops the board or the other add-ons from starting.

Included: **assistant** (AI Assistant, beta, 0.4.0). A chat panel on the desktop board (and on the phone page if the server sets `AI_PHONE=1`) that answers questions about your tasks, schedule and notes and, after you approve each change, adds, ticks, moves, renames and (if you allow it) deletes items, sets reminders, time blocks, estimates and priorities, and adds to your notes. It works with Ollama (stays on your computer) or Anthropic, is off unless the server is started with `AI_PROVIDER`, and in `vps` / `fly` mode also needs `AI_ALLOW_REMOTE=1`. Encrypted text is never sent to the model (it sees `‹secret›`). Answers stream in, with a Stop button, and Anthropic calls use prompt caching. It has a server part (`backend.js`) and needs board 1.5.5 or newer. See `addons/assistant/ASSISTANT.md`.

Also included: **markdown** (Markdown notes). A format bar and a read-only preview for the desktop Notes window and the phone's note editor. It needs board 1.5.4 or newer. See `addons/markdown/README.md`.

Also included: **docview** (Document view). Open one node of your outline as a document in four views (Auto columns, Manual columns, Outline, Writer), with editing, deleting with safeguards and versions of the lines you track. It is off until you turn it on in Settings > Document view, has a server part (`server.js`, `settings.js`, `versions.js`) and needs board 1.6.0 or newer. See `addons/docview/README.md`.

Also available: **crypt** (Encryption). Encrypts sensitive text before it goes into WorkFlowy, in the item editor, in a panel, and from the command line. It needs board 1.2.1 or newer and has no server part. See `addons/crypt/README.md`.

## Folder layout

```
addons/
  my-addon/
    manifest.json     required
    backend.js        optional: server part (any file name; set it in "server")
    page.html         optional: parts that are added to the page
    page.js           optional: script that runs after the board's own script
    shared.js         optional (1.5.4): code both the desktop and the phone page run, first
    mobile.js         optional (1.5.4): script for the phone page
    mobile.css        optional (1.5.4): styles for the phone page
    MY-ADDON.md       optional: the add-on's own docs (name it in "docs")
```

### manifest.json

```json
{
  "id": "my-addon",
  "name": "My Add-on",
  "version": "1.0.0",
  "description": "One sentence about what it does.",
  "requires": { "board": "1.1.0" },
  "localOnly": false,
  "server": "backend.js",
  "page": "page.html",
  "script": "page.js",
  "shared": "shared.js",
  "mobileScript": "mobile.js",
  "mobileCss": "mobile.css",
  "docs": "MY-ADDON.md"
}
```

- `id` must equal the folder name (lowercase letters, digits and dashes). `version` is `major.minor.patch`.
- `requires.board` is the oldest board version it works with. If the board is older, the add-on is skipped with a message.
- `localOnly: true` skips the add-on in `vps` and `fly` mode.
- `shared`, `mobileScript` and `mobileCss` (board 1.5.4) are for the phone page, see "The phone page" below.
- File names are plain names inside the add-on's folder (no paths).

### Server part (`backend.js` in the Assistant; named in the manifest's `server`)

Export a function that receives the board's helpers and returns the routes it wants:

```js
module.exports = (core) => ({
  routes: [
    { method: "GET", path: "/my-addon/ping", handler: (req, res, url) => core.sendJson(res, 200, { ok: true }) },
  ],
});
```

`core` gives you `KEY`, `BASE`, `REMOTE`, `sendJson`, `readBody`, `search`, `parseQuery`, `itemTree`, `ensureIndex`, `patchIndex`, `stripHtml`, `runFilter(q, today, weekStart)` (the Saved filters engine, board 1.5.5), `getIndex()` (the board's in-memory copy of the outline), `crypto`, and `readFileJson(file)` / `saveFile(file, text)` (board 1.6.25: a settings file read and written safely; a damaged one is kept as `.bad`), and `storage` (board 1.6.26: `null` with WorkFlowy; with a `STORAGE_MODULE`, what that storage shares with add-ons, see `docs/STORAGE.md`). Routes may be `GET` or `POST`, must look like `/lowercase/path`, and can't reuse a path the board or another add-on already has. Add-on routes sit behind the same login and cross-site checks as the rest of the board.

### Page parts (`page.html`)

Named sections, each wrapped in a comment pair, are added to the page. All are optional:

| Part | Where it goes |
|------|---------------|
| `css` | The board's stylesheet |
| `button` | The header, before the refresh button |
| `panel` | The page body (side panels, dialogs) |
| `tab` | The tab list in Settings |
| `pane` | The settings pane (give it `class="set-pane setpane"`, a matching `data-sec`, and `hidden`) |

```html
<!--@button--><button id="myBtn" type="button">Hi</button><!--/@button-->
<!--@css-->#myBtn { color: red; }<!--/@css-->
```

### Page script (`page.js`)

Runs after the board's own script and can use its top-level functions and variables (for example `weekDays()`, `call()`, `showToast()`). It gets the board's one-time script token automatically. Prefix your element ids and storage keys with your add-on's name to avoid clashes.

An add-on has just one desktop page script (`script`); with `shared` (below) it can also have a file that runs before it. If you keep your source in several files, join them into `page.js` with a small build step (the crypt add-on does this with `node build.js`; edit its sources, never its generated `page.js`).

### Editor hooks (board 1.2.1)

A page script can register for two moments in the item editor, through `boardHooks`. With nothing registered they do nothing, so the board works exactly as before.

```js
boardHooks.on("editorOpen", (ctx) => {
  // runs when an editor opens
  // ctx.node     the item being edited (its stored name and note)
  // ctx.title    the name's textarea     ctx.note   the note's textarea     ctx.box   the editor's container
  // ctx.tools    a row under the name box for small controls
  // ctx.save()   save as if Enter was pressed     ctx.cancel()   close without saving
  // ctx.onClose(fn)   call fn when the editor goes away, whether it was saved or cancelled
});

boardHooks.on("beforeSave", async (text, ctx) => {
  // runs when a name or note is about to be saved. text is the visible text, ctx = { node, field: "name" or "note" }
  // return the text to save instead, or throw an Error to stop the save: its message is shown and the editor stays open
  return text;
});
```

Notes for add-on authors:

- Hooks run for every editor: board cards, tasks inside a group, group titles, sub-items listed on a card, and lines on the Daily page and in the search window.
- `beforeSave` runs one after the other for each registered add-on, each getting the previous one's result, first for the name and then for the note. Return the text unchanged for a field you don't care about. If one throws, nothing is saved.
- `ctx.tools` is a flex row under the name box; put your own small controls in it (fall back to placing them after `ctx.title` if it is missing).
- While your add-on shows its own dialog (a passphrase prompt, say), set `ctx.box.dataset.hold = "1"` so the editor is not saved and closed when focus leaves it, and delete the attribute when the dialog goes away.
- While an editor is open the board delays any background redraw until it closes, so your controls are not wiped out by a reload.
- An error thrown inside `editorOpen` is logged to the console and ignored. An error thrown inside `beforeSave` stops the save, so use it only to refuse something deliberately.
- The board also shows any text matching `wbenc1.` plus 59 or more letters, digits, `-` or `_` as 🔒 wherever a name is displayed (and in push reminders), whether or not the crypt add-on is installed.

## The phone page (board 1.5.4)

The phone page (`mobile.html`, served at `/m`) now takes add-ons too. Three manifest keys:

| Key | What it is | Where it goes |
|-----|------------|---------------|
| `shared` | A script both pages run. Put code that the desktop and the phone have in common here (settings, a renderer, helpers). | The desktop page and the phone page, just before the add-on's own script on each |
| `script` | The desktop script, as before | The desktop page only |
| `mobileScript` | The phone's script | The phone page only, after `shared` |
| `mobileCss` | Styles for the phone page | The phone page's stylesheet |

Notes:

- The pages have a Content-Security-Policy, so add-on code always comes from the board's own server (no CDN scripts). The desktop page loads each script as a file under `/addon-js/`, which the browser keeps until the script changes (board 1.6.13; restart the server after editing one). The phone page has its scripts inside the page, so it works offline.
- The phone page has no settings tab for add-ons and no `page.html` parts. Keep an add-on's settings on the server (a route in `backend.js`) so both pages read the same ones; the Markdown add-on does this with `/markdown/settings`.
- Both scripts run after the page's own script and can use its top-level functions and variables (the phone's include `toast()`, `draw()` and `view`).
- **Phone menu items (board 1.5.5):** push a function onto `window.wbMenu` and it is called with the ⋯ menu's sheet each time the menu opens, so it can add a button with `sbtn(sheet, label, fn)` (call `closeSheet()` before opening your own screen). A failing item is logged and skipped. The Assistant uses this for **✨ Assistant…**. An old `mobile.html` without the add-on placeholders is served unchanged, so the phone just has no add-ons.
- **Items in a line's menu (board 1.6.28):** push a function onto `window.wbItemMenu` and it is called with `(sheet, line)` each time the menu of a task, a group, an opened line or a list opens on the phone. `line` has at least `id` and `name`; a line added offline has an id starting with `off`. Document view uses this for **📄 Open as document**.
- **Encrypted text on the phone (board 1.6.29):** push `{ tokens(), changed(locked) }` onto `window.wbCrypt`. `tokens()` gives the lines you show (`{ name, note }`), so a passphrase can be checked against them; `changed()` is called when text was opened, and `changed(true)` when encryption was locked: take everything readable off the screen. `lockLabel(token)` gives 🔒 or the words between ⟦ ⟧. Never store what it returns. `openNoteEditor({ id, name, note, line: true, done })` opens any line's note in the editor Pages uses.
- **A tab on the phone (board 1.6.31):** push `{ id, icon, label, says, available(), open(), active(), close() }` onto `window.wbTabs` for a tab at the bottom of the phone page, after Inbox, Pages and Lists. `icon` is a pair of SVG paths for a 256 by 256 box, the line and the filled one (Phosphor Icons fit), or any text. `available()` says whether it can be there at all; people switch it on or off in Settings (`says` is its name there). `open()` shows your own screen; when it leaves the tabs (`#tabs`) in view, `active()` says it is showing, so its tab is lit, and `close()` is called when another tab is tapped (call `drawTabs()` when it opens or closes). Call `draw()` when `available()` changes.
- Page code should treat the add-on as off until it knows otherwise (for example until its settings have loaded) and must never break the page if its route is missing.
- The pages show the version of the running `server.js`, so the first page load after an upgrade needs no edit to the HTML.

## Note editor hooks (board 1.5.4)

The desktop **Notes window** and the phone's **note editor** have the same hooks, through `wbNotes`. With nothing registered they do nothing. A hook that throws is logged and skipped; it never stops the note from opening or saving.

```js
wbNotes.mount((ctx) => {
  // runs once, when the editor exists (at once if you register late)
  // ctx.text           the note's <textarea>
  // ctx.bar            an empty strip above the text (hidden: set bar.hidden = false to show it)
  // ctx.view           an empty area in the text's place (hidden), for a preview
  // ctx.box            the editor's container (add a class here to hide ctx.text while previewing)
  // ctx.refreshList()  redraw the notes list (call it after a setting that changes the list's preview text)
});

wbNotes.onState((s) => {
  // runs when the open note or its state changes, not on every keystroke
  // s.shown     the editor is open          s.id        the note's id ("new" until its first save), or null
  // s.rev       changes each time a note is loaded, locked or unlocked
  // s.readOnly  the text can't be edited    s.locked    has encrypted text that is still locked
  // s.whole     the whole note is encrypted s.unlocked  ⟦readable⟧ encrypted text is open
});

wbNotes.snippet((text, note) => text);
// rewrites the preview text of a note in the list (display only, never saved, and after encrypted text has become ‹secret›)
// text is the first part of the note; the list shows the first non-empty line of what you return
```

Notes for add-on authors:

- Edits to the text should go through the browser's own typing (`document.execCommand("insertText")`, falling back to `setRangeText` plus an `input` event) so Undo works and the page's autosave sees the change.
- Hide the text box with a class on `ctx.box`, not with the `hidden` attribute: the page sets `hidden` on the text itself as the note locks and unlocks.
- Show nothing readable while the note is locked, closed or the add-on is off: when `onState` reports `shown: false`, `whole: true`, or the note locked (`rev` changed), clear anything you rendered from the text. Text inside `⟦ ⟧` is readable only while the note is unlocked.
- Keep hooks cheap. `onState` is called only when its values change, but `snippet` runs for every note each time the list is drawn.
- Never put note text into the page as HTML. Build elements and set `textContent`.

## Not included (on purpose)

No marketplace, permissions system or automatic installs. Keeping add-ons as plain folders keeps the board a small program with no dependencies.
