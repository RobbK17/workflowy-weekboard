# Tests

```
node test/run.js
```

This runs everything: the main board and the add-ons. It needs no WorkFlowy key and never touches your outline or settings: each test starts its own board against a fake WorkFlowy, with its files in a temporary folder.

The browser tests need Playwright, once per computer. Without it they are skipped, and the rest still runs.

```
npm install --no-save playwright
npx playwright install chromium
```

| File | Checks |
|---|---|
| `board.test.js` | The desktop board and the phone page in a browser: counts that agree, Add task, refreshing, editing, moving, deleting, Undo, failed saves, reminders |
| `groups.test.js` | Groups: opening one, its day, the right-click menus, mirroring, and Open groups in Document view |
| `moveto.test.js` | The phone's Move or copy to…: days, the Inbox, groups, Checklists, any other line, and lines of Document view |
| `undo.test.js` | Undo when it isn't easy: many levels, a line WorkFlowy doesn't confirm, and WorkFlowy asking to wait |
| `look.test.js` | The new look (`?look=new`): text contrast in light and dark, badges, today's header, Settings and every window, the line icons, Light / Dark / Auto, and that nothing changes without it |
| `lookphone.test.js` | The new look on the phone page, Document view there and the capture page: text contrast in light and dark, the band, the theme kept on the phone, badges, and that nothing changes without it |
| `schemes.test.js` | The color schemes of the new look: the choice in Settings, kept on each device, colors that never change, and text contrast in every scheme. `SCHEME=pine` before a run puts any browser test in that scheme |
| `simple.test.js` | Simple mode of the new look: what it hides, the add box, Past due, turning features on, and that going back changes nothing |
| `topbox.test.js` | The new look's Add / Search box and Filter button: adding by words, quick results, that a search never adds a task, narrow windows |
| `panes.test.js`, `dailypage.test.js`, `timeblock.test.js` | Panes, the Daily notes panel, and time blocking with real drags |
| `phone.test.js` | The phone page with touch: the sheet's buttons, groups, Past due, working offline |
| `docphone.test.js` | Document view on the phone page: the setting, editing with the bar, dragging, notes, changes made elsewhere, failed saves, encrypted text |
| `addons.test.js` | The add-ons on a real board: changing the passphrase, the 🔒 panel, list marks in notes, export and versions |
| `server.test.js` | The server: sign-in, what other sites can't do, what is passed on to WorkFlowy, search, filters, repeats, settings files |
| `storage.test.js` | `STORAGE_MODULE`: a board on another storage, and that nothing changes without it |
| `quickadd.js` | The words Add task understands, in both pages |
| `project.test.js` | One version number everywhere, scripts that parse, links that work |
| `lib/` | The fake WorkFlowy and the code that starts a board for a test |

Only one part, or one test by name:

```
node --test test/server.test.js
node --test --test-name-pattern="Undo" test/board.test.js
```

**Adding a browser test:** copy one in `board.test.js`. It gets a list of lines to start with and helpers such as `add(day, text)`, `cards(day)` and `stored(day, names)` (waits until WorkFlowy has exactly those lines). Today is always Wednesday, Feb 10, 2027, 10:20.

GitHub runs all of this on every pull request (`.github/workflows/test.yml`).
