# Document view (add-on, folder `docview`)

Open one node of your WorkFlowy outline as a **document** and work in it, Traverse-style, inside the Week Board. This version (1.7.43) has four views of the same document, **Auto columns**, **Manual columns**, **Outline** and **Writer**, and you can edit in all of them: change a line's text, add lines, make to-dos, indent and outdent, move lines, complete tasks, delete lines and undo. Names and notes open in an [editor popup](#the-editor-popup) with a Markdown editor and a live preview. Switch between the week board and Document view with the **Board | Document** switch in the header or **Ctrl+`**.

The add-on lives in the board's `addons/docview/` folder (id `docview`). Until 0.9.0 it was called `outliner`; if you still have an `addons/outliner/` folder, it is the old copy: keep only `docview`, then restart the board server.

Contents: [Using Document view](#using-document-view) · [Manual columns](#manual-columns) · [Outline view](#outline-view) · [Writer view](#writer-view) · [Editing](#editing) · [Deleting](#deleting) · [Versions](#versions) · [On the phone](#on-the-phone) · [Keyboard and mouse](#keyboard-and-mouse) · [Where the data comes from](#where-the-data-comes-from) · [What is remembered](#what-is-remembered) · [How it is built](#how-it-is-built) · [Server route](#server-route) · [Tests](#tests) · [Limits](#limits) · [Changes](#changes)

---

## Using Document view

### Turning it on

Document view is **off until you turn it on**: open the board's **⚙ Settings**, choose **Document view**, and tick **Enable Document view**. The Board | Document switch appears in the header and Ctrl+` starts working.

| Setting | What it does |
|---------|--------------|
| **Enable Document view** | Off (the default): no Board | Document switch, Ctrl+` does nothing, and the server saves no new versions. Your tracked lines and saved versions stay, and nothing in WorkFlowy changes. Turning it off while Document view is open closes it. |
| **Open Inbox in Document view** | Off by default. On: the board's 📥 **Inbox** button and the **I** key open your Inbox as the document, in Document view, instead of the board's window. |
| **Open the Inbox in** | The view it opens in: **Outline** (the default), Auto columns, Manual columns, Writer, or *the view I used last*. |
| **Open Pages in Document view** | Off by default. On: the 📝 **Pages** button and the **N** key open your Pages node in the **Writer** view, at the top of the page. |
| **Open groups in Document view** | Opening a group on the board (**Open ▸**, or a row of the Groups window) shows it in **Outline**, instead of in the board's window. Until you set it, it does what **Open Inbox in Document view** does. **Shift+click** opens it the other way. Needs board 1.6.42. |
| **Edit notes in the editor popup** | On by default. Shift+Enter, Edit / + Add a note, or a click on a note in Writer opens the [editor popup](#the-editor-popup). Off: the note opens in a plain box in the Details pane instead (as before 1.3.0); **Shift+Enter** or **Esc** finishes it. |
| **Show on the phone** | Off by default. On: Document view is on the phone page too, see [On the phone](#on-the-phone). |
| **Keep every version for** | 2 (the default), 3, 5, 7 or 10 days. Versions of tracked lines younger than this are all kept; older ones are thinned out (see [Versions](#versions)). Lowering it removes the extra older versions the next time each tracked line saves a new version. |

With the Inbox or Pages opened this way, going back to the board (**Board**, **Ctrl+`**, Esc) puts back the document you had, in its view, so the next **Document** opens it again. Choosing another document while you are there keeps that one instead. **Shift+click** the button, or **Shift+I** / **Shift+N**, opens the board's own window instead. Dropping a task on the Inbox button still sends it to the Inbox. The two options can't be ticked while Document view is off, and they need the Inbox / Pages node set in Settings > Week board.

These settings are kept by the board's server in `docview-settings.json`, next to the board, so every browser (and the server's version check) follows them.

### Opening it and choosing a document

The board's header has a **Board | Document** switch (Board shows columns of cards, Document shows nested columns), shown in both modes. Click **Document**, or press **Ctrl+`** (the key left of 1), to switch to Document view; click **Board** or press **Ctrl+`** again to go back to the week board. It works everywhere, also while you're typing.

- Switching back to Document view opens the document you had, where you left it (same view, same selected line). Choose another with the document button in the toolbar or **Shift+D**.
- Going back to the board refreshes the board's data (like its ↻ button) only if you changed something in Document view; the page isn't reloaded, so the board keeps its week, scroll position and panes.

The first time (or when you choose another document), it asks **which node to show as the document**:

| Group | What it lists |
|-------|---------------|
| **Recent** | Up to 8 documents you opened before, newest first. The last one is marked *Last opened* and is highlighted, so **Enter** opens it again. |
| **Top level of your outline** | **Home** (your whole outline) and every top-level node that has something inside. |
| **Matches** | Type in the box to search your whole outline by name (the board's own search; up to 40 results, completed items left out). |
| **From the link** | Paste a WorkFlowy link, a 12-character short id or a full id to open that node. |

**Esc** (or **Cancel**) goes back to the document you were on, or closes Document view if you haven't opened one yet. After a reload, Document view comes back on the same document without asking, like Panes.

The toolbar's **📄 document button** shows the document's name; click it (or press **Shift+D**) to choose another.

### Columns

The document's children are the first column. Selecting a line opens the next column with what is inside it, so the columns always show the path to the selected line, plus one *preview* column of the selected line's children.

- The selected line is highlighted in the accent colour; the lines selected in earlier columns (the path) are shaded grey.
- Each line shows its type marker (• bullet, ☐/☑ task, H1–H3 heading, ❝ quote, { } code, ▦ table), its inline styles (bold, italic, strike, code, links) and WorkFlowy's text colors and highlights, **≡** when it has a note, and how many items it holds with **›**.
- Completed lines are struck through. **Hide completed** leaves them out (a column with only completed lines says so).
- Encrypted text (from the crypt add-on) shows as 🔒, in lines and in notes, in every view.

**Zooming** makes a line the first column, so you can work deeper without the levels above taking space:

- **Shift+F** or **double-click** zooms into the selected line. On a line with nothing inside, it zooms into the column that line is in and keeps it selected.
- **Shift+U** walks back up: it zooms out one level and moves the selection to the line above. The new level appears on the left and the columns on the right stay open as far as the window allows. Pressing it again keeps walking up. At the top of the document it just moves the selection up a column.
- You can never zoom out above the document.

**Column width.** Columns are 280px wide when there's room. When one more column almost fits, they narrow (down to 240px) so the window is filled instead of leaving a gap. The columns Shift+U kept open are remembered: if they don't fit they are hidden, and more room (turning **Details** off, a wider window) shows them again. Arrow keys and clicks close the columns to the right of where you move, as you'd expect.

### Tables

WorkFlowy keeps a table as a line whose rows are lines with no text, each holding its cells; the first row is the header. Document view shows them so they read naturally, and the rows still open like any line:

- The table line is marked **▦**.
- Rows are named from their first cell, with the header's first cell in front when it is short: **Week 1**, **Week 2**… The header row shows as *Header*; a row with an empty first cell is **Row 3**, and so on. Breadcrumbs and column titles use the same names.
- Open a row (→) and each cell is labelled with its header: `Weekly Focus: Section 3 lectures 15–45`. Edit cells as usual (F2); a row itself has no text to edit.
- With the table line, a row or a cell selected, **Details** shows the whole table as a grid, with the selected row shaded and the selected cell outlined. It updates after you edit a cell.
- The [editor popup](#the-editor-popup) (**Shift+Enter**) shows the whole table too, and you can type straight into its cells. On a row, it opens the table with that row shaded.

### Breadcrumbs

The row under the toolbar shows the path from the document to the selected line, and updates as you move.

- Click a crumb to go back to that point. Crumbs above a line you zoomed into zoom out to there instead.
- The breadcrumbs always stay on one line. Long names are shortened (hover for the full name). When the path still doesn't fit, the levels after the document fold into a **…** button, oldest first, until it does; click **…** for a menu of those levels (arrow keys and Enter work, Esc closes just the menu). The document and the selected line are always shown, and older levels fold before the selected line is shortened.
- Zooming out briefly highlights the breadcrumbs and the status line says *Zoomed out to …*.

### Details pane

On the right (switch it with **Details**; hidden on narrow screens). Under a **Details** header:

- **Name and type.** The selected line's name, with a chip saying what it is: Bullet, Task, Heading 1–3, Quote, Code, Table, Table row, Table header or Table cell (a cell also shows its column's header).
- **Status.** *To do* / *Done*, how many items are inside, and when the line was last changed.
- **Note.** The note under its own **Note** label. With the Markdown add-on turned on, it is shown formatted, as in the board's Notes window; otherwise as text with clickable web links. **Edit** (or **+ Add a note**, or **Shift+Enter**) opens the line and its note in the [editor popup](#the-editor-popup).
- **Table.** When the line is a table, a row or a cell: the whole table as a grid (see [Tables](#tables)).
- **Versions.** **Track** and the saved versions of the line (see [Versions](#versions)).
- **Actions.** **Open in WorkFlowy ↗**, **Copy link** (the line's WorkFlowy address), **Zoom in**, and in the Manual and Outline views **Open whole branch** / **Close whole branch**.

### Toolbar

| Control | Does |
|---------|------|
| **← Week board** | Back to the week board (same as **Board** in the header, Esc or Ctrl+`). |
| **📄 Document ▾** | Choose another document. |
| **Hide completed** | Leave completed lines out. |
| **Details** | Show or hide the Details pane; the columns get its space at once. |
| **📅 Day** | Peek at a day's tasks without leaving the document (Shift+T). See [The day's tasks](#the-days-tasks). |
| **Export ▾** | Export this document, the selected line or the whole outline: Formatted, Markdown, Plain text, OPML, Traverse or Word. See [Export](#export). |
| Status | When the outline copy was made, or a short message (e.g. *Zoomed out to …*). |
| **↻** | Get a fresh copy of your outline from WorkFlowy (see below). |

### The day's tasks

**📅 Day** (or **Shift+T**) opens the board's day pop-up on top of the document: the day's tasks and groups, with **+ Add task** at the top. Tick, add, edit and drag tasks as on the board; **‹ ›** go to the day before or after; Esc or ✕ closes it and you are back on the same line. It opens on today, or on the selected line's day when that line is (or is inside) a day page of the calendar. **Show this week on the board** closes Document view and shows that week on the board.

**Shift+S** sends the selected line to a day as a task: choose **Today**, **Tomorrow**, **Next Monday** or another date. The task gets the line's text (with its formatting), and its note holds the link back to the line, which the board shows as a **↗** on the card; the line itself doesn't change. On a standalone board the link opens the line in Document view; on the WorkFlowy board it opens WorkFlowy. In Writer, press Esc first so the keys aren't typed.

These use the board's own page (board 1.6.2 or later, or the standalone 1.7.0); with an older board page, Document view says so.

### Export

The Export window, like WorkFlowy's: a preview, **Download** and **Copy**, and **Include completed lines**. Open it from Document view's **Export ▾** (this document, the selected line, the whole outline), from **Reports > Export…** on the board (the whole outline), or from a line's right-click menu on the board, in the Panes or in Daily notes (that line and what's inside it). The tab you used last is remembered.

| Tab | What you get |
| --- | --- |
| **Formatted** | The Markdown shown as a page. Copy puts the formatted page on the clipboard, so it pastes into Word, Outlook or Teams with its bold, colors and indents; Download saves it as a web page. |
| **Markdown** | As WorkFlowy writes it: the line's name first, then `- ` bullets indented two spaces a level, `- [ ]` / `- [x]` tasks, `#` headings, `> ` notes under their line, `**bold**`, `*italics*`, `~~struck~~`, `` `code` ``, `[links](…)`, `==colored or highlighted text==`, dates as their text. Download saves a `.md` file. |
| **Plain Text** | The same outline with no marks (`.txt`). |
| **OPML** | WorkFlowy's own OPML: the line itself on top, names keeping their formatting tags, notes, completed lines marked (`.opml`). |
| **Traverse** | A Traverse document (`(Traverse).opml`), see below. |
| **Word** | A Word file (`.docx`): the line's name as the title, H1–H3 as Word headings, bullets by level, ☐ / ☑ for tasks, notes in smaller grey text, bold, italics, strikethrough, code, text colors, highlights and links. The preview is the Formatted page. |

**Traverse.** The file is in the form Traverse (the Mac outliner) keeps its own documents in, so it opens in Traverse as a document of its own: tasks as Traverse tasks (to do / done, with when they were done), H1–H3 as headings, quote and code blocks as quote and code, a color or highlight over a whole line as that line's mark, notes as Traverse's Note, each line's id and when it last changed. Links from one line to another that are both in the file become Traverse node links, and the document opens in the view you exported from. Each export is a new Traverse document, so exporting again doesn't overwrite the first.

On the WorkFlowy board the export uses the outline copy (refreshed at most once a minute); the window says if it was older. A very large outline previews its first 1,500 lines; Download and Copy have them all.

---

## Manual columns

The same tree as the Outline view, laid out **left to right**, so several branches stay open side by side — to compare ideas, keep research beside a draft, or see how sections fit together. Choose **Manual** in the **Auto | Manual | Outline | Writer** switch (or press **Shift+V** until it shows).

- Each level is a **260px column**; an open line's children start level with it in the next column, joined by a bracket. Deep documents scroll sideways.
- **⊕ / ⊖** at the right of a line open and close its branch; a closed branch shows how many items it holds (`5 ⊕`).
- It shares the Outline view's **open branches** and **selected line**: open a branch in one and it's open in the other.

| Key | Does |
|-----|------|
| ↑ ↓ | The line above / below **in the same column**, whichever open branch it is in — so you can move between branches you are comparing |
| Home / End, Page Up / Down | First / last line in the column; 10 lines up / down |
| → | Go to the first child, opening the branch if it is closed. On a line with nothing inside, start its first line |
| ← or Backspace | Go to the parent. At the first column, zoom out one level |
| Ctrl+↓ / Ctrl+↑ | Open / close the selected line's branch |
| Shift+E / Shift+C | Open / close whole branch: the selected line and every line inside it, at every depth (see below) |

Everything in [Editing](#editing) works here too: **Enter** adds a line after the selected one's branch, **Tab** indents it under the line above (which opens), **Shift+Tab** moves it out after its parent, and **+ Add a line** at the bottom adds one at the end of the first column.

---

### Open or close a whole branch

In the Manual and Outline views, open or close a line's **whole branch** at once: **Shift+E** / **Shift+C** on the selected line, **Alt+click** on its ▸ / ⊕ (or ▾ / ⊖), or **Open whole branch** / **Close whole branch** in Details. Opening reads every line under it from the server's copy of the outline (no WorkFlowy requests) and stops at 1,500 open lines, saying so; the status line shows how many were opened or closed.

---

## Outline view

The same document as an indented tree. Switch with **Auto | Manual | Outline | Writer** in the toolbar, or **Shift+V** to go to the next view; all the views share the document, the zoom, the selected line, the Details pane, editing, notes and undo, so switching keeps your place (the Columns path is opened in the tree, and the tree's selected line becomes the Columns path).

- **▸ / ▾** before a line expand and collapse it (click it, or use the keys below).
- **Counts in a gutter.** The number at the left edge of a line is how many items it holds. The numbers sit in one column, so they line up whatever the depth; they are dimmer on lines that are already expanded. Faint **indent guides** join each level, and hovering a line highlights the whole row, its count included.
- What you expand is **remembered in this browser**. The first time you see the top level; the way to the selected line is always opened.
- Zooming works as in Columns: **Shift+F** (or double-click) makes the selected line the top of the tree, **Shift+U** zooms out one level and keeps your selection.

| Key | Does |
|-----|------|
| ↑ ↓, Home, End, Page Up/Down | Move through the visible lines |
| → | Expand the line; on an expanded line, go to its first child. On a line with nothing inside, start its first line |
| ← or Backspace | Collapse the line; on a collapsed line, go to its parent. At the top level, zoom out one level |
| Ctrl+↓ / Ctrl+↑ | Expand / collapse (WorkFlowy's keys) |
| Shift+E / Shift+C | Open / close whole branch: the selected line and every line inside it |
| Shift+V | Next view (Auto → Manual → Outline → Writer → Auto) |

Everything in [Editing](#editing) works the same way. **Enter** adds a line after the selected one (after everything under it, when it is expanded); **Tab** indents it under the line above (which then opens); **Shift+Tab** moves it out to just after its parent; **+ Add a line** at the bottom adds one at the end of the top level.

---

## Writer view

The same document as a **page of text** to read straight through and write in. Choose **Writer** in the **Auto | Manual | Outline | Writer** switch, or press **Shift+V** until it shows. It shares the document, the zoom, the selected line and the Details pane with the other views.

**How the page is made from your outline.** Every heading and paragraph is one WorkFlowy line, and what you type is saved to that line.

- A line **with lines inside it** is a **heading**. Its size comes from its depth (top level biggest), or from H1–H3 if you styled it that way in WorkFlowy. A line styled H1–H3 is a heading even with nothing inside.
- A line **with nothing inside** is a **paragraph**. Tasks keep their tick box (click it, or Ctrl+Enter); completed lines are struck through (or hidden with **Hide completed**); quote and code lines keep their look.
- A **note** shows in grey under its line. Click it, or press **Shift+Enter**, to edit the line and its note in the [editor popup](#the-editor-popup).
- A **table** shows as a grid; edit it in another view. Lines with encrypted text are shown but can't be edited.
- The document's name is the page title. The **heading list** on the left jumps to a section when clicked, and marks (and scrolls to) the section you are in. It lists every heading and **every top-level line** (each one is a section, even with nothing inside), so it matches the sheets one to one. It is a tree: by default it shows **two levels** (the top-level headings and the ones directly under them) plus the way to the section you are in; **▸ / ▾** open and close a heading's sub-headings, and **Show all / Two levels** at its top switches between every level and two. **Drag its right edge** to make it wider or narrower (or focus the edge and use ← →); double-click the edge to reset. The width is remembered in this browser. It hides when the window is narrow.
- **Open tasks.** Under the heading list, **Tasks** lists every open to-do on the page, in page order, each with the last two levels of where it sits (hover for the full path) and a count in the header. Click a task to go to it; click its **☐** to tick it off (it leaves the list; Ctrl+Z brings it back). **▸ / ▾** folds the section to one line; that is remembered in this browser. Open, it takes at most a third of the sidebar's height and scrolls on its own.
- **Sections on sheets.** Each top-level line of the document (or of the part you zoomed into) starts a new **section**, shown on its own white sheet with space between sheets. While you read inside a section, its name and number ("Section 4 of 11") stay pinned at the top of the page.
- Switching to Writer opens the page **where you were**: the selected line is scrolled into view, a third of the way down.

**Writing.**

| Key | What it does |
|-----|--------------|
| Type | Edits the paragraph or heading; it saves as you pause and when you leave it |
| Enter | New paragraph. In the middle of a paragraph it **splits** it: the rest becomes a new line right after. At the end of a heading, the new paragraph becomes the heading's first line. At the start of a paragraph, it adds an empty one above |
| Backspace at the start | **Joins** the paragraph to the one above: its text moves up (and its note is added to that paragraph's note), and the joined line is deleted. On an empty paragraph it deletes it |
| Delete at the end | Joins the next paragraph on, the same way |
| ↑ ↓ ← → | Move through the text; at the edge of a block they go to the next one |
| Tab / Shift+Tab | Indent / outdent the line. Indenting a paragraph under the one above turns that one into a heading |
| Ctrl+Shift+↑ / ↓ | Move the line up or down among its neighbours; on a heading this moves its **whole section** |
| Shift+Enter | Edit the line and its note in the editor popup |
| Ctrl+Enter | Complete / un-complete |
| Ctrl+Shift+Backspace | **Delete the line** you are in. A heading deletes its whole section, so it asks first (see [Deleting](#deleting)) |
| Ctrl+Z | Right after a split, join, delete or move: undoes it (a join puts the text and the line back). Otherwise the browser's own typing undo |
| Paste | Plain text only. Several lines pasted become several paragraphs |
| Alt+↑ / Alt+↓ | Previous / next heading (typing or not) |
| Alt+PgUp / Alt+PgDn | Previous / next section (sheet); Alt+PgUp in the middle of a section goes to its start first |
| Ctrl+G | **Go to a heading**: a box over the page; type part of its name (matches show with their path), ↑ ↓ to choose, Enter to go, Esc to close. Also **Go to…** at the top of the heading list |
| Esc | Stop typing. Then ↑ ↓ select a block, F2 or → types in it, Enter adds a paragraph after it, and the Shift+letter keys work (Shift+F/U zoom, Shift+V next view, Shift+D document) |

Bold, italics and links you already have are kept when you edit the words around them; Ctrl+B / Ctrl+I don't add formatting here. When a split moves formatted words to the new line, they arrive as plain text.

A heading with lines inside can't be joined to the one above; move or outdent those lines first.

**Long documents.** The page holds up to 5,000 lines. In a longer document it shows the 5,000 lines around the line you selected (a note at the top says which part), so switching to Writer always lands on your line; select a line further down in another view to move the window, or zoom in on a heading (Shift+F) to work on one part. Up to 20,000 lines are read.

---

## Editing

Every change shows at once and is saved to WorkFlowy in the background, in order, one request at a time. The status line says when something couldn't be saved; your outline is then read again so what you see matches WorkFlowy.

| Do | How |
|----|-----|
| Change a line's text | **F2**, or click the selected line again. Type, then **Enter** or **Esc** (save and stop) or click elsewhere. Text also saves itself when you pause. |
| Add a line | **Enter** adds a line below the selected one, and Enter after typing it goes on to another. The new line is a dashed placeholder until it has text; **Esc**, or Enter while it is empty, stops. **+ Add a line** at the bottom of a column adds one at the end. A line added after a task is a task. |
| Add a first child | **→** on a line with nothing inside opens an empty column and starts its first line. |
| Indent / outdent | **Tab** puts the line under the line above it (at the end); **Shift+Tab** moves it out, just after its parent. The selection follows the line. |
| Move a line | **Ctrl+Shift+↑ / ↓** (Cmd on a Mac) |
| Complete a task | **Ctrl+Enter** — again to un-complete |
| Edit the name and note | **Shift+Enter** (also while editing the line's text), **Edit** / **+ Add a note** in Details, or a click on a note in Writer. Opens the [editor popup](#the-editor-popup). |
| Make it a to-do | Type **`[ ] `** at the start of a line (or **`[x] `** for a done one, also `- [ ] `), as in WorkFlowy: the brackets disappear and the line gets a tick box. Works in every view, for new and existing lines |
| Change the type of a line | Click its **bullet** or number (in Details, the type under the name; for a task, right-click the line, as a click on its box ticks it), or press **Alt+Shift+T**: Bullet, Task, Numbered, Checklist, Heading 1 to 3. **Table** in the same menu inserts a table. The same for the children in the editor popup. **Checklist** adds `!list` to the name, as in the Daily notes, and makes the lines right under it tasks. One Ctrl+Z puts it all back |
| …while typing | At the start of a line: **`1. `** numbered, **`# `** **`## `** **`### `** headings, **`- `** a bullet. A line that already starts with such text is left as it is. A new line after a task or a numbered line is one too |
| Delete a line | **Delete** in the line's menu (click its bullet, or right-click the line), **Shift+Delete**, or **Ctrl+Shift+Backspace** (also while editing it). See [Deleting](#deleting) |
| Undo | **Ctrl+Z** undoes text and note changes, moves, indents, completing, adding a line (it deletes it again) and deleting (it builds the line again), newest first |

While editing a line: **↑ / ↓** save it and edit the line above or below; **Tab**, **Ctrl+Enter** and **Ctrl+Shift+↑ / ↓** work on the line you are editing and keep you editing.

Good to know:

- **Changed elsewhere? You're asked, never overwritten.** When you start editing a line or a note, Document view reads it live from WorkFlowy (one request). If it was changed elsewhere (in WorkFlowy itself, or by the board on another computer) and you haven't typed yet, you simply get the latest text, and the status line says so. The first save of every edit also checks that WorkFlowy still has the text your edit started from; if not, nothing is written and you choose **Keep theirs** (WorkFlowy's text; this button has the focus) or **Use mine** (your edit over it). In the Writer view the first check happens once you stay in a paragraph (not while moving through with the arrow keys), at most once a minute per line. WorkFlowy is always the source of truth.
- **Formatting is kept.** Bold, italics, links and dates stay; only the words you change are replaced (the board's own `applyEditCore`).
- A new line is only created once it has text: an empty new line just disappears when you leave it.
- **Encrypted lines** (🔒) can't be edited here, so the lock can never overwrite the real encrypted text. Use the board's item editor.
- **To-dos:** `[ ] ` or `[x] ` at the start of a line (new or existing) makes it a to-do, as in WorkFlowy (see the table above). A brand-new line's text is otherwise read by WorkFlowy as it does for any new line: starting it with `# ` makes a heading, and `**bold**` is bold.
- **Outdent stops at the first column.** Zoom out (Shift+U) first to move a line further out.
- When you go back to the board after making changes, the board refreshes its data (once everything is saved) so it shows them; the page itself isn't reloaded.
- If you try to leave the page while changes are still being saved, or with typed text that isn't saved yet, the browser asks first.

---


### The editor popup

**Shift+Enter**, **Edit** / **+ Add a note** in Details, or a click on a note in Writer opens the selected line in a box over Document view, in every view. (Turn off **Edit notes in the editor popup** in Settings > Document view to edit notes in the Details pane instead.)

- The popup shows the **name**, the **note**, and the **direct children** together. **Ctrl+Shift+↑** focuses the name, **Ctrl+Shift+↓** the note, **Ctrl+Shift+→** the children. It opens with the note focused. The preview shows the name, the note, and the children indented under them. A table shows its grid in the place of the children.
- **The name** is edited as Markdown and saved as WorkFlowy's own formatting: `**bold**`, `*italics*`, `~~struck~~`, `` `code` `` and `[text](address)`, so you can add or remove formatting by typing it. Underline, colors and highlights, and dates have no Markdown, so they show as their WorkFlowy tags (`<u>…</u>`, `<span class="colored bc-yellow">…</span>`, `<time …>…</time>`) and come back exactly as they were. A name stays one line, as in WorkFlowy: **Enter** goes to the note, and pasted line breaks become spaces. `[ ] ` at its start makes the line a to-do. A name you don't change is never saved again.
- **Formatting bar** (for the name or the note, whichever is open): **B**, *I*, U, ~~S~~, `</>` code and 🔗 link, plus **A▾** text color and **🖍▾** highlight. Select words and click; click again (or on already-marked words) to take it off. A color on words that already have one replaces it, a text color and a highlight can be combined, and **None** takes a color off (with nothing selected, a click inside colored words changes that colored stretch; anywhere else, the color goes on the whole line the cursor is on). Keys: **Ctrl+B / I / U**, **Ctrl+E** code, **Ctrl+Shift+X** strikethrough, **Ctrl+K** link, **Ctrl+Shift+H** the last color again (as in WorkFlowy). Colors offered: red, orange, yellow, green, teal, sky, blue, purple, pink, gray.
- **Colors show in the editor:** words inside a color tag take that color or highlight, underlined words are underlined, and the tags themselves are dimmed; a selection shows on highlighted words too (drawn over them, see-through).
- **The note** keeps WorkFlowy's own formatting too, as in WorkFlowy: it is shown as Markdown marks (`**bold**`, `*italics*`, `~~struck~~`, `` `code` ``, `[text](address)`, colors and underline as their tags) and saved back as WorkFlowy's formatting, so it shows in WorkFlowy as well. Markdown you type in a note (or that is already there, like `**bold**`) becomes WorkFlowy's formatting when the note is saved; headings, lists, quotes and ``` code blocks, which WorkFlowy notes don't have, stay as Markdown text for the Markdown add-on. A Windows path like `C:\Users` stays as typed. A note you don't change is never saved again.
- **The note** is edited in an editor made for Markdown (CodeMirror, the editor MarkEdit is built on): headings, **bold**, *italics*, links and code are styled as you type, lists and quotes continue when you press Enter, Tab indents, **Ctrl+F** finds and replaces, and **Ctrl+Z** undoes inside the box.
- **The preview** is drawn by the Markdown add-on's renderer (as in the board's Notes window); without the Markdown add-on it shows the text with clickable links. **Preview: ◧ Beside | ⬒ Below | ▭ Off** in the top bar puts it beside the editor (left and right), below it (top and bottom), or turns it off so the editor uses all the space. Beside is the default. Drag the **divider** between the editor and the preview to share the space differently; the share holds when you switch between Beside and Below. Double-click it for half and half. This browser remembers the choice and the shares.
- **One bar on top:** the drag handle, where the line is (its parent, a link back, and its name), the preview switch (◧ beside, ⬒ below, ▭ off) and **Done**. **Name**, **Note** and **Children** each have a small heading (click it to type there); the **formatting buttons** sit next to the heading of the part you're typing in and move with the cursor. The children sit one level in, under the line they belong to.
- **Children** lists the lines right under this one. Each child has its own name and can have its own note (**Add note**, or **Shift+Enter** on the child). A child with lines inside shows **n inside**; click that to open the child in the same popup. The parent name at the top goes back. **Add child** adds one at the end. Pasting several lines makes each one its own child. Children save as you pause, like the name and note, and each save is one **Ctrl+Z** in Document view.
  - **Keys in a child, as in Document view:** **Enter** adds a new child below (it never splits the text); **Enter** or **Esc** on an empty new child closes it again and selects the child before it; **Shift+Enter** opens the child's note (Shift+Enter or Esc in the note goes back); **Ctrl+Enter** completes it; **Ctrl+Shift+↑/↓** (or **Alt+↑/↓**) move it; **Tab** puts it under the child above, **Shift+Tab** moves it out, right after this line (either way it leaves the list); **Shift+Delete** or **Ctrl+Shift+Backspace** deletes it (on a Mac: **fn+Shift+Delete** or **Cmd+Shift+Delete**, or **Shift+Delete** on an empty child or a selected one); **↑/↓** go from child to child; **Ctrl+Shift+←** goes back to the note; **Enter** after changing a child saves it and stops (as in the columns), and Enter again adds one; **Esc** stops typing and selects the child, and **Esc** again closes the popup.
  - **A selected child works like a line in the columns:** **F2** edits it, **Enter** adds one below, **↑/↓** choose another, **→** opens it (its children, or a first one), **←** goes to the parent, typing jumps to the child starting with those letters, and Shift+Delete, Shift+Enter, Ctrl+Enter, Ctrl+Shift+↑/↓ and Tab act on it.
  - **Deleting asks first** when the child has lines inside, or when it isn't known yet whether it has (✕ does the same). **Backspace** on an empty child only removes one that isn't saved yet; a saved child is deleted only with Shift+Delete or ✕.
- **Tables.** On a table line, a **Table** section takes the place of Children: click a cell and type. **Tab** or **Enter** goes to the next cell, **Shift+Tab** back, **↑/↓** to the cell above or below, **Ctrl+Shift+→** from the note into the table and **Ctrl+Shift+←** back. The formatting buttons and keys work in cells as in the name, and the preview shows the grid as it will look. Only the cells you change are saved, as you pause, with the same change check as the name. **Rows and columns:** **+** below or beside the grid adds one, and **Tab** in the last cell adds a row. **⋮** on a row or **⋯** on a column's header (or a right-click on a cell, or **Alt+Shift+T**) adds one next to it, moves it or deletes it; **Alt+↑/↓** moves the row. The header row stays first. Deleting one with text in it asks first, and **Ctrl+Z** in Document view builds it again as new lines. A table with more rows than the popup shows can only have its cells edited. Cells with encrypted text show 🔒 and can't be edited here. A **row** opens its table with that row shaded and its first cell ready to type in. In the list of children, a table is marked **▦** with an **Open table · n rows** link, and its grid shows in the preview (the first 20 rows; 50 when the table itself is open).
- **Saving** is as you pause and when you close it (**Esc**, **Shift+Enter**, **Done**, or a click outside the box). It uses the same change check as editing in place: if WorkFlowy or another computer changed the name or note since the popup opened, you're asked which to keep. Afterwards **Ctrl+Z** in Document view undoes the changes, one save at a time.
- **Moving and resizing.** Drag the top bar (**⠿ Edit line**) to move the box, and drag its left, right or bottom edge or a bottom corner to resize it. It stays inside Document view. The place and size are remembered in this browser (as a share of the window, so they fit a different window too); **double-click the top bar** to put it back in the middle.
- **Encrypted lines** don't open (edit them in the board's item editor).
- The editor is loaded from the board the first time the popup opens (`/docview/cm`, about 350 KB, kept by the browser for a week). If it can't load, the note is a plain text box instead.

## Deleting

**Shift+Delete** (or **Ctrl+Shift+Backspace**, which also works while you're editing or typing) deletes the selected line, in every view. **Delete** is also at the bottom of a line's menu: click its bullet, right-click it, click its type in Details, or press Alt+Shift+T.

A **table** has a menu too: **Open table**, **Pin to the sidebar** and **Delete…**. In Writer view, right-click the table.

- A line with **nothing inside** is deleted straight away.
- A line **with lines inside** asks first: "Delete ‘Meeting Notes’ and the 42 lines inside it?" **Cancel** has the focus, so Enter or Esc doesn't delete by accident; Tab or ← → moves to **Delete**.
- After a delete, the status line says what was deleted, with an **Undo** button for 10 seconds. **Ctrl+Z** does the same later.
- **What undo can and can't bring back.** WorkFlowy's API deletes for good; there is no trash to restore from. So before deleting, Document view keeps a copy of the line and everything under it, and undo **builds it again** in the same place, with the same text, notes, types (headings, tasks, tables…) and completed state. It comes back as **new lines**: links to it (`workflowy.com/#/…`), mirrors of it and its creation date are not restored. A branch of more than **300 lines** isn't copied, so deleting it can't be undone here (the question says so).
- In the **Writer view**, joining two paragraphs deletes the joined line (its text, and its note, are in the paragraph above), and Backspace on an empty paragraph deletes it.
- The document you have open (or the line you zoomed into) can't be deleted from inside itself: zoom out first.

---

## Versions

Mark a line with **Track** (in the Details pane's **Versions** section) and the board's server keeps versions of it, and of everything under it, as it changes.

- **When.** While Document view is turned on, every 15 minutes the server looks at each tracked line. If it, or anything under it, changed since its newest version, a new version is saved; otherwise nothing is written. Edits made anywhere count: in Document view, on the week board, or in WorkFlowy itself (for those, the server asks WorkFlowy for a fresh copy of the outline when its copy is older than 15 minutes; WorkFlowy allows one a minute). Tracking a line saves its first version straight away.
- **Where.** Files next to the board: `snapshots/<line id>/<time>.json`, plus `snapshots/marked.json` (the tracked lines). They are in **the same format as `workflowy_version.py`** (`workflowy-node-snapshot`, version 1): the script can `diff` (or `restore`) the board's versions, and snapshots the script saves in that folder show up here.
- **Nothing is written to WorkFlowy.** Versions are read-only copies; there is no restore in Document view. WorkFlowy stays the source of truth: when a computer starts, it saves a new version of whatever WorkFlowy has now.
- **Kept.** Every version from the last 2 days (**Keep every version for** in Settings: 2, 3, 5, 7 or 10), then the newest of each day for 30 days, then the newest of each week. Only version files are removed (names like `20261216T151500Z.json`); other files in the folder are left alone.
- **Private.** Versions are readable copies of your lines, so only the account that runs the board can read the files.
- **Encrypting a tracked line.** Versions saved before you encrypted it still hold the readable text. The Versions section then says so and offers **Remove the old text…**, which asks first and replaces that text with a lock in *every* saved version. It can't be undone, and nothing is removed until you choose it. A line's earlier wording goes too when it has words that aren't readable in the line now. It covers this board's own version files only: not other computers' copies, backups, or WorkFlowy's own history. Restoring such a version with `workflowy_version.py` would put the lock text in place of the line.
- **In the Details pane.** **Track** / **Tracking ✓** switches tracking (turning it off keeps the saved versions). Below, the versions, newest first: when, how many lines, and how many changes since the one before (**Show all** when there are more than 8).
- **Lines inside a tracked line.** A line under a tracked line is already in its versions, so it has no **Track** button. Its Versions section says *Included in the versions of “Projects”* with a **Show** link (it selects that line; for the open document itself it lists its versions in a box). Below, only the versions that changed something in this line's branch are listed, with the number of changes *here* (“2 changes here”, or “first version with this line”), and clicking one shows only those changes.
- **What changed.** Click a version for a list of changes, **since the version before** or **from then to now** (now = the board's copy of your outline; ↻ for the very latest): *Changed* (old → new text), *Note*, *Done* / *Not done*, *Type*, *Moved*, *Reordered*, *Added* (with how many lines inside), *Deleted*. Click a change to go to that line. **Esc** closes the list.
- **Several computers.** Each computer that runs the board keeps its own versions, while it is running; they overlap but each can have gaps. A shared synced folder (see `DOCVIEW_SNAPSHOT_DIR` below) could give one history later.
- **Settings** (environment, before starting the board): `DOCVIEW_SNAPSHOT_DIR` (default: `snapshots` in the board's folder), `DOCVIEW_VERSION_MINUTES` (default 15; `0` turns the automatic check off).

---

## On the phone

With **Show on the phone** ticked (Settings > Document view, on the desktop board), the phone page (`/m`) has Document view too, in three views: **Outline**, an indented list like the [Outline view](#outline-view), **Writer**, the document as a page, and **Info**, what is inside a line and numbers about it. The switch under the name changes between them and keeps your place; the phone remembers which one you used. Open it from the **⋯** menu (**📄 Document view** opens the document you had, or asks for one), from the menu of a task, a group or a list: **📄 Open as document**, or with the **Doc** tab at the bottom (a switch in the phone page's own Settings takes it away). The tabs stay in view under a document; while a line is selected or you type, Document view's own bar takes their place.

In **Outline**:

| To | Do |
|----|----|
| Choose a document | Tap its name at the top: your Inbox, Pages and Checklists (when they are set in the phone page's Settings; Pages opens in Writer), recent ones, the top level of your outline, a search, or a pasted WorkFlowy link |
| Open and close a line | Tap **▾** / **▸**. What is open is remembered on this phone |
| Select a line | Tap it. The bar appears, without the keyboard: move, indent, complete, note, **⋯** more, **✎** edit, **✕** unselect |
| Edit a line | Tap the selected line again, or **✎**. While you are typing in a line, one tap on another goes on there. It saves when you tap elsewhere, press Enter or put the keyboard away. Formatting is kept |
| Add a line | **Enter** adds one below the line you are editing (after everything inside it); Enter on an empty one stops. Or **+ Add line** at the bottom. `[ ] `, `1. `, `# ` and `- ` at the start set its type |
| Indent, move, complete | The bar, on a selected line or while you type: **⇤ ⇥** out / under the line above, **↑ ↓** move, **☐** make it a task or complete it, **≡** note, **⋯** more, **✓** done |
| Move by hand | Hold a line, then drag: up and down for the place, left and right for the level |
| Copy | The line's **⋯**: **📋 Copy text** copies the line as it is shown. **📋 Copy with items** adds every line inside it, opened or not, two spaces further in for each level, with ☐ or ☑ before a task. Hidden completed lines are left out, a table inside gives its title only, and it stops at 1,000 lines (the button says so). Works without a connection for documents saved on the phone |
| Move or copy it elsewhere | The line's **⋯**: **→ Move or copy to…** a day, the Inbox, Checklists, a recent document or any line you search for. **↶** takes it back |
| Everything else | The line's **⋯**: note, type, a line inside it, open it as the document, delete |
| Undo | **↶** at the top |

In **Writer** you read and write:

- As on the desktop, a line with lines inside it is a heading and any other line is a paragraph. Each main section is on its own card. Main lines with nothing inside that follow each other share one card.
- **☰** (bottom right; it hides while you scroll down) lists the headings: tap one to go there, or type part of its name.
- Tap a paragraph or heading to select it, and again to edit it right there, with the same bar as in Outline. Tap a note to edit the note, or a tick box to complete a task.
- **Enter** adds a paragraph below; after a heading, it is the first one under that heading. **+ Add paragraph** adds one at the end. Unlike on the desktop, paragraphs are never split or joined here: Enter leaves the text as it is, and Backspace at the start does nothing.
- The whole document is read first, a few lists at a time. A very long one (more than 500 lines that have lines inside) ends in parts you tap to open on their own.

In **Info** you see the line you are on (or the document):

- **What is inside:** its lines, with how many lines and words each holds. **▸** opens one in place (**Open all** opens every one; they are closed again the next time). Tap a name to go into it, like opening the next column on the desktop; **‹** goes back the way you came. **✎ Edit** and **Show in Outline** take you to the line.
- **Numbers,** with everything inside or for the line only. Headings are counted as Writer shows them, a table counts as one line (its cells add words), and encrypted text isn't counted. Completed lines count, also when they are hidden.
- **Details:** type, when it and anything inside it was last changed, the words in notes, and how many versions are kept ([Versions](#versions) are turned on for a line on the desktop).
- The server counts from its copy of your outline, so a big branch is no problem.

**‹** goes back to the document you came from, and is only there when there is one: the tabs take you elsewhere. With a line selected it is there too, and unselects the line. Only when all the tabs are switched off does **‹** go back to your day. The top **⋯** hides completed lines, opens or closes all branches (a ✓ shows when it is that way already) gets a fresh copy from WorkFlowy, and has the phone page's **Search** and **Settings**. Search looks inside this document, at every level, until you switch it to **Everything**. A line you find is selected where it is: in this document, or in the line that holds it, opened as the document (**‹** comes back).

- **Where you are:** the small line under the name is the path from Home to the line you are on; **…** stands for levels in the middle that don't fit. Tap it for every level. A level inside the document selects that line; one above it opens as the document (**‹** comes back).
- **The line you are on** is marked with a blue edge: the last one you selected, edited, ticked, moved, opened the menu or note of, or jumped to. Switching views keeps it in view when it was on the screen, and opens what it is in; when you had scrolled away from it, what you were looking at stays instead.
- **Without a connection you can read, not edit.** The last 8 documents you opened are saved on the phone, whole (up to about 5,000 lines; Home only its top level). **⋯ > Keep offline** keeps a document until you take it off, 30 at most; those are saved again when the phone page opens and the copy is over half an hour old. A strip shows when the copy was saved. Info needs a connection. **Sign out** removes the copies.
- Changes here never go into the phone page's *Make changes offline* queue. When a save fails, you get what you typed back, to copy.
- A line or note changed elsewhere is never overwritten: it asks which text to keep.
- **Encrypted text** follows the phone page's own unlock, the same as Pages: **⋯ > Unlock encryption** (here or on the phone page), or a second tap on a 🔒 line. Its words then show between ⟦ ⟧ in both views, until you lock it, reload, or are away for five minutes. A note that has some opens in the editor Pages uses, and is saved encrypted; **↶** doesn't undo that. A line's own encrypted text is read here, but edited on the desktop board. Readable words are never stored on the phone.
- Tables are shown, not edited. Mirrored lines can't be deleted here.
- Not on the phone: splitting and joining paragraphs in Writer, the column views, the editor popup with its preview, formatting buttons, versions and export.

## Keyboard and mouse

While Document view is open it takes these keys before the board does, so the board's single-letter shortcuts (I, N, B…) don't fire underneath. Ctrl/Cmd shortcuts, such as Ctrl+K for search, still reach the board. **Ctrl+`** switches between the week board and Document view from anywhere, also while typing.

**In the columns**

| Key | Does |
|-----|------|
| ↑ ↓ | Previous / next line in the column |
| Page Up / Page Down | Up / down 10 lines |
| Home / End | First / last line |
| → | Go into the selected line (its first line is selected). If Shift+U left that column open, step back into it on the same line. On a line with nothing inside, an empty column opens and its first line starts (Esc without typing closes it again) |
| ← or Backspace | Back one column. From the first column, zoom out one level onto the line you came from (never above the document) |
| Letters | Jump to the next line starting with what you type. Type quickly to match more letters (`bo` → "Book"); the same letter again cycles |
| Shift+F | Zoom in |
| Shift+U | Zoom out one level and move up a line |
| Shift+O | Open the selected line in WorkFlowy (new tab) |
| Shift+D | Choose another document |
| Shift+T | Peek at a day's tasks (see [The day's tasks](#the-days-tasks)) |
| Shift+S | Send the selected line to a day as a task |
| F2 / Enter / Tab / Shift+Tab | Edit / new line / indent / outdent (see [Editing](#editing)) |
| Shift+Enter | Edit the line and its note in the editor popup |
| Ctrl+Enter, Ctrl+Shift+↑↓, Ctrl+Z | Complete, move line, undo |
| Shift+Delete (or Ctrl+Shift+Backspace) | Delete the selected line (see [Deleting](#deleting)) |
| Shift+V | Next view (Auto → Manual → Outline → Writer) |
| Ctrl+` | Back to the week board (and back here) |
| I / N on the board | With **Open Inbox / Pages in Document view** on: the Inbox / Pages here; **Shift+I / Shift+N** for the board's own window |
| Esc | Back to the week board (while editing: stop editing) |

Shift+letter commands go by the physical key, so they work with Caps Lock on. The keys keep working after you click **Hide completed** or **Details** (Space still ticks the box).

**In the document picker**

| Key | Does |
|-----|------|
| Typing | Search, or paste a link or id |
| ↑ ↓ | Move through the list |
| Enter | Open the highlighted node |
| Esc | Back to the current document (or close) |

**Mouse:** click a line to select it · click it again to edit · double-click to zoom in · **+ Add a line** at the bottom of a column · click a crumb to go back · click **…** for folded levels · click the 📄 button to change document.

The hint bar at the bottom of the panel repeats the main keys.

---

## Where the data comes from

Both views read the **server's copy of your outline** — the same copy the board's search uses — through the add-on's `GET /docview/children` route. Browsing costs **no WorkFlowy requests** once that copy is loaded.

- The first open may fetch WorkFlowy's full export to build the copy. WorkFlowy allows one export a minute.
- The copy refreshes itself when it is more than 5 minutes old, as for search.
- **↻** asks for a fresh copy. If that is too soon after the last export, the current copy is kept and the status line says *refresh again in a minute*.
- Edits made through the board pass through the server and update the copy straight away. Edits made in WorkFlowy itself appear after **↻** or once the copy is 5 minutes old.
- If you open a node the copy doesn't have yet (just created elsewhere), that one level is read live from WorkFlowy through the board's own request handling, and the column says *Read live from WorkFlowy*.
- When another tab of the board saves something, Document view forgets what it holds and reads it again from the copy.

The copy is the one the board already keeps, so its rules apply: it is cleared from the server's memory after `IDLE_PURGE_MINUTES` without use, and in the hosted modes (`vps`, `fly`) the route needs the sign-in.

---

## What is remembered

| Kept | Where | Key |
|------|-------|-----|
| The document | this browser (localStorage) | `ol.doc` |
| The node you zoomed into | this browser | `ol.root` |
| Recent documents (up to 8) | this browser | `ol.recent` |
| Hide completed, Details | this browser | `ol.hideDone`, `ol.details` |
| The view (Auto, Manual, Outline or Writer) and the lines expanded in the Outline and Manual views | this browser | `ol.view`, `ol.exp` |
| The width of the Writer view's heading list | this browser | `ol.wtocw` |
| The Settings > Document view options | the board's folder (server) | `docview-settings.json` |
| Tracked lines and their versions | the board's folder (server) | `snapshots/marked.json`, `snapshots/<line id>/<time>.json` |
| Whether the Writer view's Tasks section is open | this browser | `ol.wtasks` |
| Whether Document view is open, the selected path and column, the Outline's selected line | this tab (sessionStorage) | `ol.open`, `ol.sel`, `ol.ac`, `ol.osel` |
| Where the editor popup is and its size, and where its preview goes | this browser (localStorage) | `ol.popbox`, `ol.poplayout`, `ol.popsplit` |
| The document to go back to after an Inbox or Pages visit | this tab (sessionStorage) | `ol.prev` |

The keys start with `ol.` from the add-on's first name; they were kept through the rename so nothing you had set is lost. Apart from versions, nothing about the view is stored on the server. Your edits go to WorkFlowy (see [Editing](#editing)).

---

## How it is built

### Files

| File | What |
|------|------|
| `manifest.json` | Add-on manifest: id `docview`, needs board 1.6.0 or newer, and names the files below. |
| `page.html` | The parts the server places into `index.html`: `css`, `button` (the **Board | Document** switch) and `panel` (the Document view panel, picker, breadcrumbs row, Details pane and hint bar). |
| `page.js` | **Generated** by `build.js` from `src/`. This is the one script the board loads. Don't edit it. |
| `src/store.js` | `wbOutline.store` — the shared cache every view reads through. |
| `src/render.js` | `wbOutline.render` — safe name rendering and small display helpers. |
| `src/namemd.js` | `wbOutline.namemd` — a WorkFlowy name as Markdown and back, for the editor popup's Name mode (`toMd`, `fromMd`). Only WorkFlowy's tags come back; dates are kept exactly as WorkFlowy wrote them. |
| `src/grid.js` | `wbOutline.grid` — a table as a grid: to read (Details, the popup's preview) and to type in (the popup's Table section). |
| `src/types.js` | `wbOutline.types` — the menu of line types, and changing one (with checklists) as a single undo. |
| `src/edit.js` | `wbOutline.edit` — editing helpers: the words to edit, the words to read (encrypted text as 🔒), formatting-safe saving, encrypted-line check, and spotting `[ ] ` / `[x] ` to make a to-do. |
| `src/autocolumns.js` | The views: Auto columns, Manual columns and Outline, the document picker, breadcrumbs, Details pane, editing, deleting, the Board \| Document switch and keys. (The name dates from when it held only Auto Columns.) It shares its internals with the Writer view as `wbOutline._dv`. |
| `src/writer.js` | The Writer view: the page of text and its sheets, splitting, joining and deleting paragraphs, the heading list and moving fast. |
| `server.js` | The read-only `/docview/children` route, `/docview/cm` (the editor popup's CodeMirror), and the settings and versions routes from `settings.js` and `versions.js`. |
| `settings.js` | The add-on's settings (on/off, Inbox and Pages in Document view, the editor popup, days every version is kept): `docview-settings.json` and its route. |
| `versions.js` | Versions of tracked lines: the 15-minute check, snapshot files in `workflowy_version.py`'s format, thinning, the diff, and their routes. |
| `src/phone.js`, `src/phoneglue.js` | The phone page's list, and the few desktop functions the shared files need there. |
| `mobile.js` | **Generated** too: `phoneglue.js`, `store.js`, `render.js`, `edit.js` and `phone.js`, for the phone page. |
| `mobile.css` | Its styles. |
| `info.js` | The server's counting for the phone's Info view (`GET /docview/info`). |
| `build.js` | Joins `src/` into `page.js` and `mobile.js` (the board loads one script per add-on on each page). |
| `vendor/codemirror.js` | CodeMirror 6 (MIT licence) for the editor popup, built into one file. Served at `/docview/cm`, loaded only when the popup first opens. |
| `vendor/cm-src/` | How `codemirror.js` is built: `entry.js` (the editor setup), `html-stub.js`, `build.sh` (needs Node and npm) and CodeMirror's licence. |
| `test/run.js`, `test/mock-workflowy.js` | Tests against a fake WorkFlowy. |
| `test/client.js` | Tests of the page code that needs no browser (`edit.js`, `namemd.js`, `store.js`); `run.js` runs them. |
| `README.md` | This file. |

After editing anything in `src/`, run `node build.js` from the add-on's folder; `node build.js --check` exits 1 if `page.js` or `mobile.js` is out of date. Restart the server after any change: the board reads add-on files only when it starts.

### The store (`src/store.js`)

One cache for all views, so moving between views never fetches the same thing twice.

| Call | Does |
|------|------|
| `store.load(id, { fresh })` | Promise of the entry for a node: `{ id, name, note, layoutMode, completedAt, path, children, truncated, at, source }`. Uses the server's copy; falls back to one live WorkFlowy level when the copy doesn't know the node (`source: "live"`). `fresh: true` asks the server for a new export. |
| `store.peek(id)` | The cached entry, without fetching. |
| `store.node(id)` | The last seen copy of one node, from any list it appeared in. |
| `store.prefetch(id)` | Loads quietly in the background, at most two at a time. |
| `store.invalidate(id?)` | Forgets one entry, or all. |
| `store.refreshAll()` | One fresh export, then reloads what was cached. |
| `store.on(fn)` | Listen for `loaded`, `invalidated` and `error` events; returns an unsubscribe function. |
| `store.indexTime`, `store.throttled` | When the server's copy was made; whether the last fresh request came too soon. |

**Writes.** Each shows at once (the store changes its own records, so every view updates) and is queued; the queue sends one request at a time through the board's `call()` (so through the board's server, which keeps its copy of the outline up to date), retries after WorkFlowy's "busy" answer up to three times, and stops, shows the error and reads everything again if a write fails. Reads wait until queued writes are sent.

| Call | Does |
|------|------|
| `store.rename(id, name, { quiet })` | New stored text (`quiet`: don't redraw; the editor already shows it). |
| `store.create(parentId, index, name, layout)` | Adds a line; returns a temporary id that becomes the real one when WorkFlowy answers (`id` event). |
| `store.move(id, parentId, index)` | `index` among all the parent's children, completed ones included, as the API counts. |
| `store.setDone(id, done)` | Complete / un-complete. |
| `store.setNote(id, note, { quiet })` | The line's note. |
| `store.setLayout(id, layoutMode, { quiet })` | The line's type (`bullets`, `todo`, `h1`–`h3`, `quote-block`, `code-block`). |
| `store.remove(id)` | Deletes a line and everything under it, for good. Keeps a copy first (up to `store.REBUILD_MAX` = 300 lines) so undo can build it again as new lines; if that copy can't be made, nothing is deleted and it returns `{ failed: error }`. `store.countInside(id)` counts the lines under it. |
| `store.undo()` | Undoes the last change; returns a message. Undoing an add deletes the line; undoing a delete builds it again (`rebuilt` event). |
| `store.checkLive(id)`, `store.adopt(id, { name, note })` | The change check: read a line live from WorkFlowy; take its text without writing. `rename` and `setNote` take `{ base }`: the save first checks WorkFlowy still has `base`, and if not sends a `conflict` event instead of writing. |
| `store.pending`, `store.touch(ids)` | Writes not yet sent; tell views that these nodes changed. |

Entries older than a minute are returned at once and reloaded in the background. Requests for the same node at the same time share one fetch. The live fallback goes through the board's `call()` and `gate()`, so the board's rate-limit handling and its cap of 6 parallel requests apply.

### Rendering (`src/render.js`)

| Call | Does |
|------|------|
| `render.name(html)` | A node's name as DOM: keeps bold, italic, strike, underline, inline code and links, and WorkFlowy's colors and highlights (`colored c-…` / `bc-…`, drawn with the add-on's own `olclr-…` classes); dates are shown with a dotted underline; everything else keeps only its text. |
| `render.plain(html)` | The name as plain text (titles, type-to-jump, breadcrumbs). |
| `render.glyph(node)` | The line's type marker. |
| `render.link(id)` | The node's WorkFlowy address. |

Names are parsed in an inert `<template>` and copied element by element from an allow-list, never inserted as HTML. Links are kept only for `http(s):` and `mailto:` and open in a new tab. Event-handler attributes are renamed before parsing so the browser doesn't log CSP reports for them; no attribute is ever copied. Encrypted text is masked with the board's `maskTokens()`.

### The view (`src/autocolumns.js`)

Editing works on the selected line; a new line exists only on screen until it has text, then becomes `store.create`. The editor survives a redraw of its column.

State: the **document** (`doc`), the **first column's node** (`root`: the document or a line you zoomed into), the **selected path** (`sel`, one id per column) and the **active column** (`ac`). `sel` can run past the active column — those are the columns Shift+U kept open. Columns are drawn from the path; columns that don't fit are hidden (never before the active column and its preview). Column elements are cached per node and reused while their data is unchanged, so moving the selection only updates classes.

It uses these globals from the board's page: `api()`, `call()`, `gate()`, `maskTokens()` and `parseNodeLink()`, and listens on the board's `weekboard-changes` BroadcastChannel. It uses the board's `visibleText()` and `applyEditCore()` for editing, and its refresh button to reload the week board after changes. It exposes `window.wbOutline.autoColumns` with `open`, `close`, `focusOn`, `choose`, `pick`, `startEdit`, `startNew` and `setMode`, and `window.wbOutline._dv` (the document, zoom, selected line, Details, editing and deleting commands) for the Writer view. The script's globals (`wbOutline`) and element ids (`ol…`) keep the add-on's first name.

---

## Server route

`GET /docview/children?id=<id>[&refresh=1]`

- `id`: a full node id, the 12-character short id from a WorkFlowy link, or `None` for the top level. Anything else is refused with **400**.
- Tables: asking for a table line adds `table: { rows: [{ id, cells: [{ id, name }] }] }` (up to 500 rows, 40 cells) and gives each row child `cells: [names]`; asking for a row adds `tableRow: { tableId, index, header: [names], cells: [names] }` (index 0 is the header row).
- `refresh=1`: ask for a fresh export (at most one a minute; when it is too soon the current copy is used and `throttled` is `true`).

Answer:

```json
{
  "id": "…", "name": "…", "note": "…", "layoutMode": "bullets", "completedAt": null,
  "path": [{ "id": "…", "name": "…" }],
  "children": [{ "id": "…", "name": "…", "note": "…", "layoutMode": "todo", "completedAt": null, "childCount": 3 }],
  "truncated": 0, "indexTime": 1797340000000, "throttled": false
}
```

Editor: `GET /docview/cm` sends `vendor/codemirror.js` (the editor popup loads it with the page's nonce; its address carries a build number, so it is kept for a week).

Settings: `GET /docview/settings` → `{ enabled, keepAllDays, inboxInDoc, inboxView, pagesInDoc, notePopup, choices }`; `POST /docview/settings` with any of them (keepAllDays must be 2, 3, 5, 7 or 10; inboxView outline, columns, manual, writer or last). Saved in `docview-settings.json` next to the board (`DOCVIEW_SETTINGS_FILE` to put it elsewhere).

Versions: `GET /docview/versions?id=` (tracked?, `coveredBy` the nearest tracked line above, the versions newest first with lines and changes; for a covered line, the changes in its branch), `POST /docview/versions/track` `{ id, on }`, `POST /docview/versions/scrub` `{ count: true }` or `{ confirm: true }` (count, or permanently replace, text encrypted after it was saved), `GET /docview/versions/diff?id=&a=<file>&b=<file|now>&in=<line id>` (the changes as data; `in` keeps only the changes in that line's branch), `POST /docview/versions/check` (run the check now). Version file names are checked, so nothing outside the snapshots folder can be read.

Children come in WorkFlowy's order (by `priority`). A list with more than 2000 children returns the first 2000 and sets `truncated` to the full count. An id the copy doesn't know is **404** with a reason. The route only reads from the copy; it never calls WorkFlowy except through the board's `ensureIndex()` (the export).

---

## Tests

From the board's folder:

```
node addons/docview/test/run.js
```

It starts a fake WorkFlowy (`test/mock-workflowy.js`: headings, tasks, a completed line, notes, unsafe HTML, encrypted text, a deep path with long names, and a 2100-item list) and a local board, then checks:

- top-level order, child counts, layout types and notes;
- a deep node's path (with ids) and children;
- short ids, completed lines, the 2000-line cap;
- a bad id (400), an unknown id (404), and the one-a-minute refresh;
- that all of it cost **one** WorkFlowy export and nothing else;
- tables: a table's rows and cells, each row's cells, and a row's table, place and header;
- that writes through the board (add at a position, move, rename, complete) show in the copy straight away;
- versions: tracking saves a first version in `workflowy_version.py`'s format, no new version without a change, a new one (with its change count) after one, the diff names it, and file names outside the folder are refused;
- that the page has the button and panel, the script gets the page's nonce, the board lists the add-on as loaded, and `page.js` is built from `src/`.

Expected: **38 passed, 0 failed**. The fake WorkFlowy accepts writes the way WorkFlowy does (numeric positions, type changes and deletes included) and can list what it received (`/__writes`). These tests are not part of the board's `tests/run-all.js`; add a line there to include them.

---

## Limits

- **Deleting is for good** in WorkFlowy (its API has no trash). Undo here builds a deleted line again as new lines: links to it, mirrors of it and its creation date don't come back, and a branch of more than 300 lines can't be built again.
- **Encrypted lines and notes** can't be edited here.
- **Mirrors.** A mirror shows where it sits, but its contents show only under the original (the server's copy lists each node once).
- **Long lists.** Every view shows at most the first 2000 lines of a list and says how many there are.
- **Desktop only.** The phone page doesn't have Document view, and the Details pane (and the Writer view's heading list) hide on narrow windows.
- **Freshness.** Changes made in WorkFlowy itself appear after ↻ or within 5 minutes; before you edit a line, the change check reads it live.
- **Versions** are kept per computer, only while the board runs there, and can't be restored from Document view (use `workflowy_version.py restore` if you ever need to).

---

## Roadmap

What comes next, and parked ideas (templates and snippets, draft status, attributes) with their designs: see [ROADMAP.md](ROADMAP.md).

---

## Changes

1.7.43:

The new look on the phone page. It is hidden: you only see it after opening the page once with `?look=new` (needs board 1.6.49).

- **A dark band** with the document's name and path. **Outline**, **Writer** and **Info** sit just below it.
- **Badges:** a task's priority, time and estimate (`!p1`, `@4pm`, `~1h`) show as badges. The codes come back while you edit the line and are saved unchanged.
- **Checkboxes** are the page's own, and the line you picked is pale indigo with an outline. The bar above the keyboard has line icons.

1.7.42:

The board's new look, on the desktop. It is hidden: you only see it after opening the board once with `?look=new` (needs board 1.6.48).

- **One row above the text and one below:** the document's name, the four views, the path, then Hide completed, Details, Day and Export. The board's **Board | Document** switch, Esc and Ctrl+` go back to the board, and the **↻** in the top bar refreshes the board and the outline together.
- **Badges:** a task's priority, time and estimate (`!p1`, `@4pm`, `~1h`) show as badges, as on the board. The codes come back while you edit the line and are saved unchanged. Lines that aren't tasks show their text as it is.
- **Checkboxes** are the board's own: in the color of the priority, and green when done. The line you are on is pale indigo with an outline.
- **Details** has one way to add a note, and a shorter text under Versions. **Writer** keeps its separate sheets, without shadows and closer together.

1.7.41:

- **On the phone page, copy a line:** its **⋯** menu has **Copy text**, and **Copy with items** for the line and everything inside it. Needs board 1.6.43.
- **On the phone page, move or copy a line to another place:** **→ Move or copy to…** in its **⋯** menu, to a day, the Inbox, Checklists, another document or any line. **↶** takes it back. The documents you opened last are in the same menu elsewhere on the phone page. Needs board 1.6.46.

1.7.40:

- **Open groups in Document view** (Settings > Document view): opening a group on the board shows it in Outline. Until you set it, it follows the Inbox setting. Shift+click opens it the other way, and Esc goes back to where you were. Needs board 1.6.42.

1.7.39:

- **On the phone page, documents open without a connection,** to read only: the last 8 you opened, and those with **Keep offline** in the document's **⋯** menu. Choosing a document offline lists what is saved. With board 1.6.39, Search looks in them too.

1.7.38:

- **On the phone page, in Info:** a level chosen in the path is shown (**‹** comes back), a refresh stays on the line you were on, and a slow tap no longer changes the selected line after you have gone elsewhere.
- **On the phone page:** the bar goes away when the selected line is out of sight, so it can't change a line you don't see. The title above an open note is hidden when encryption locks. With a board older than 1.6.29, a note with encrypted text no longer opens in the editor for pages.

1.7.37:

- **On the phone page:** with a line selected and no document to go back to, **‹** unselects the line and stays in the document, as **✕** in the bar does. Before, it left Document view. See [On the phone](#on-the-phone).

1.7.36:

- **On the phone page:** **‹** is only there when there is a document, or a line in Info, to go back to. The tabs take you elsewhere. See [On the phone](#on-the-phone).

1.7.35:

- **On the phone page:** Search looks in the document you have open first, with a switch to **Everything** (board 1.6.32). See [On the phone](#on-the-phone).

1.7.34:

- **On the phone page:** Document view has a tab at the bottom (board 1.6.31), instead of the Document button of 1.7.32. See [On the phone](#on-the-phone).

1.7.33:

- **On the phone page:** the **Info** view: what is inside a line, and numbers about it. See [On the phone](#on-the-phone).

1.7.32:

- **On the phone page:** Inbox, Pages and Checklists are at the top of the list to choose a document from, and a **📄 Document** button can be shown beside Pages and Checklists (board 1.6.30). See [On the phone](#on-the-phone).

1.7.31:

- **On the phone page:** encrypted text opens with the same unlock as Pages, and notes that have some can be edited. Needs board 1.6.29; with an older one it stays 🔒. See [On the phone](#on-the-phone).

1.7.30:

- **On the phone page:** a tap on the small line under the name lists every level down to the line you are on, to go to one. See [On the phone](#on-the-phone).

1.7.29:

- **On the phone page:** the line you are on stays marked, and is the same one after switching between Outline and Writer. A tap selects a line, a second tap edits it, and the bar works on a selected line too. Larger arrows to open and close a line. See [On the phone](#on-the-phone).

1.7.28:

- **Writer on the phone page:** the document as a page, on cards. Tap a line to edit it there; **☰** jumps to a heading. See [On the phone](#on-the-phone).

1.7.27:

- **On the phone page:** Document view as an indented list, with folding, editing, dragging, notes and Undo. Off until **Show on the phone** is ticked; the ⋯ menu item works with an older board, **Open as document** needs board 1.6.28. See [On the phone](#on-the-phone).

1.7.26:

- **Changes made elsewhere:** when WorkFlowy can't say whether a line was changed, your edit isn't saved over it. A busy WorkFlowy is asked again; otherwise you see that it wasn't saved, with your text. Writer doesn't join two paragraphs it couldn't check.
- **Deleting:** says so when it couldn't check for attached files inside a line.
- **Versions:** the Details pane says so when a version of a tracked line couldn't be saved (a full disk, say).
- **Export:** a line just added at the top level of the outline is no longer left out.
- A damaged settings file or list of tracked lines is kept as `.bad` instead of being written over (board 1.6.25).

1.7.25:

- **Undo** says so when a part of the change was too big to bring back, instead of only "Undid".
- **Editor popup:** changing only the children refreshes the week board when you close Document view, also when you close it right after typing.
- **Versions:** a version is saved only when there is a change to show. Before, one with 0 changes could be saved. Those already saved stay.
- **Word export:** a completed line with a link or a color has one text color (gray).

1.7.24:

- **A document opened from a pasted WorkFlowy link:** lines you added or moved could disappear from the screen until a refresh (they were saved). The document now goes by its full id from the start.
- **Editor popup:** saving one child no longer changes the order of lines added elsewhere meanwhile. A child is moved only when you moved it, and a new one goes right after the child above it.

1.7.23:

- **Writer:** splitting a paragraph asks first if it was changed elsewhere. Joining reads both paragraphs from WorkFlowy first; if one was changed, it shows the latest text and doesn't join, because the joined line is deleted.
- **Undo** of a name or note asks before it replaces text that was changed elsewhere since. After **Keep theirs**, there is no undo step left for the edit that was dropped.
- Changing a line to or from a Checklist, and turning an empty line into a table, check for changes made elsewhere too.

1.7.22:

- **Fixed: a new child could be lost.** After a pause on a blank new child in the editor popup, what you typed in it was never saved.
- **Fixed: a failed save in the editor popup.** The name or note is sent again at the next pause or when you close the popup, as the message says, and the cursor stays in the popup. If it fails while closing, the message says the text wasn't saved and offers to copy it.

1.7.21:

- **Delete in a line's menu**, at the bottom, with its shortcut. It works as the keys do: it asks first when there are lines inside, and Undo or Ctrl+Z builds the line again.
- **Tables have a menu** (click ▦, right-click, or their type in Details): Open table, Pin to the sidebar, Delete….

1.7.20:

- **Insert a table:** **Table** in a line's type menu makes one with 2 columns and 3 rows (the first is the header) and opens it, ready to type. An empty line becomes the table; a line with text or lines inside stays as it is and the table goes below it. One Ctrl+Z removes it.
- **Rows and columns in the editor popup:** + adds one, ⋮ adds, moves or deletes one, and Tab in the last cell adds a row.
- Fixed: undoing the deletion of a whole table could freeze the page.
- Fixed: after Ctrl+Z brought a deleted line back, earlier undo steps for that line did nothing.
- WorkFlowy's API takes tables but doesn't list them among its line types, so a new table is read back; if it isn't one, you are told.

1.7.19:

- **Tables in the editor popup:** Shift+Enter on a table shows it as a grid you can type in, under the note. Tab or Enter goes to the next cell; it saves as you pause, and only the cells you changed.
- A table's row opens its table with that row shaded, instead of an empty Name box.
- In the popup's children, a table has an **Open table · n rows** link, and the preview shows its grid.
- **Fixed:** the popup showed a "Note" heading with nothing under it for a line that can't have a note. The link to the parent reads "Week 2" for a table's row, not "Parent".

1.7.18:

- **Line types:** click a line's bullet or number, right-click the line, or press Alt+Shift+T for a menu: Bullet, Task, Numbered, Checklist and headings. In every view and for the children in the editor popup. The menu also pins a line to the board's sidebar.
- Typing `1. `, `# ` to `### ` or `- ` at the start of a line sets its type, like `[ ] `. A click on a task's box ticks it. Numbered lines show their number.

1.7.17:

- The Details panel and Writer show the files on a line when the storage keeps files itself (the standalone app). Nothing changes on the WorkFlowy board.

1.7.16:

- **Files:** a line whose whole text is a file name gets a 📎 that opens it in WorkFlowy, where the file is. Deleting one, or a line with one inside, warns that Ctrl+Z brings back the text but not the file. (WorkFlowy's API doesn't say which lines hold a file, so the name decides.)

1.7.15:

- **Versions open much faster for long lists.** Comparing versions of a line with thousands of lines directly under it could hold up the whole board for seconds.

1.7.14:

- **Versions are private files.** Saved versions are now readable only by the account that runs the board; ones saved earlier are closed when the board starts.
- **Text you encrypted later can be removed from older versions.** When older versions still hold it, the Versions section says so, with **Remove the old text…**.

1.7.13:

- **Desktop app: no more flicker in the editor popup.** The fresh-paint request (for graphics drivers that left the popup blank) now happens once when the popup opens and once when its children arrive, not on every click or arrow key.

1.7.12:

- **Editor popup, children:** **Enter** (or **Esc**) on an empty new child closes it, as elsewhere in Document view, and selects the child before it; it no longer stays as a blank line.
- **On a Mac,** Shift+delete (the delete key above Return) deletes an empty child or a selected one, so you don't need fn.
- **The children now work like the columns:** Enter after changing a child saves it and stops (Enter again adds one), and a selected child takes the columns' keys: F2 edits, Enter adds below, → opens it, ← the parent, type to jump.

1.7.11:

- **Editor popup:** a little room under the Name, Note and Children headings, so the formatting buttons no longer touch the blue frame of the box below.
- **Esc in a child stops typing** and selects the child (as in Writer), instead of closing the popup. Then **↑/↓** choose another child, **F2** edits it again, Shift+Delete, Shift+Enter, Ctrl+Enter, Ctrl+Shift+↑/↓ and Tab work on it, and **Esc again** closes the popup.

1.7.10:

- **Editor popup: one bar on top** (where the line is, the preview switch and Done), **Name and Note headings** like Children with the formatting buttons beside the heading of the part you're typing in, and the children sit one level in.
- **Keys in the children follow Document view's:** Enter adds a new child without splitting the text (and never a second empty one), Shift+Enter is the child's note, Ctrl+Enter completes, Ctrl+Shift+↑/↓ move, Tab / Shift+Tab indent and outdent, Shift+Delete deletes, Ctrl+Shift+← goes back to the note. Backspace no longer deletes a saved child.
- **Fewer writes:** deleting a child no longer moves every child after it (removing the first of 50 children was 50 writes to WorkFlowy; now it's one).
- **One Ctrl+Z per save** of the children, instead of one per change.
- **Deleting asks** also when it isn't known yet whether a child has lines inside, and the question says when undo can't bring a big branch back.
- **Desktop app:** the children list asks for a fresh paint after it draws (some graphics drivers left it blank).

1.7.9:

- **Editor popup: name, note, and children together.** The popup no longer uses Name | Note | Lines tabs. It shows the line's name, its note, and its direct children in one box. Each child can have its own note. A child with lines inside shows a count; opening it moves the popup to that child. The preview shows the children indented under the name and note. Children save as you pause. See [The editor popup](#the-editor-popup).

1.7.8:

- **Editor popup: a Lines tab** for the lines inside the line you're editing, children and grandchildren too. Edit them as a nested list (Enter, Tab / Shift+Tab, Alt+↑/↓, notes, folding, pasting a list) or as indented text, with **Show: 1 level | All levels** and a live preview. Nothing is written until **Save**, which says what it will do; removing lines asks first, and one **Ctrl+Z** undoes the whole Save. An empty line shows **Lines +** and opens ready for the first line. See [The editor popup](#the-editor-popup).

1.7.7:

- **Enter after changing a line** that was already there saves it and stops; the line stays selected, and Enter again adds one below. While you are adding lines, Enter still goes straight on to the next. (Auto columns, Manual columns and Outline; Writer is unchanged.)
- **A new line looks like a placeholder** until you type in it: a faint dashed box that says "New line · Esc to finish", in place of the blue frame. As before, it is only added to WorkFlowy once it has text.
- **Fixed: text typed into a line you had just added** could be lost, if WorkFlowy confirmed the line while it was still open (after Tab, or in the editor popup), and the next new line could land at the end of the document.
- **Fixed: + Add a line in Auto columns** could open the new line in another column, and save it there, after zooming in or out.
- **Fixed: a failed save** closed the line you were typing in and dropped its text. The line now stays open. If the line itself is gone, a message gives you your text back.
- **Text that couldn't be saved** is shown in the error message, with **Copy text** to copy all of it in full. That covers new lines, edits and notes, also the ones still waiting when a save failed. The message stays until you dismiss it, and later failures add to it.
- **Outline:** the line under the mouse is marked with a small blue bar at the left, in place of the gray band.
- **Fixed: error messages** (such as "Couldn't save to WorkFlowy") were hidden behind Document view. They now show above it.
- **Fixed: the first click after editing a line** was ignored, and + Add a line in another column could close that column instead of adding the line. One click is enough now.
- **Fixed: a redraw while you type** in Auto columns could end the edit early.
- **Tab** keeps the line open for typing while the line above it is still loading.
- **When the outline can't be read** as you open Document view, it keeps your document and zoom and shows **Try again**, in place of the document chooser.
- Clicking a line and then quickly a breadcrumb no longer opens the wrong line for editing, and "Nothing inside." comes back when you leave a new line empty.

1.7.6 (fixes):

- **Editor popup:** closing it before the editor had loaded cleared the line's name and note, and closing it during the change check dropped what you had typed. Neither happens now. Bold italic and other nested formatting is kept.
- **Writer:** joining or splitting a paragraph right after typing no longer loses or repeats text, and clicking through an empty line no longer saves the word "(empty)".
- **Names with line breaks** keep them when you open the line and leave it without typing. Words typed after a date stay outside the date.
- **Changed elsewhere:** more typing while the question is open can't overwrite the other version, and when a name and its note both changed, you are asked about each.
- **Undo** works for changes made to a new line before WorkFlowy had answered. An answer read before your edit no longer puts the old text back.
- **Deleting:** if the lines inside can't be read, or the copy for undo can't be made, nothing is deleted and a message says so.
- **Leaving the page** with typed text that isn't saved yet asks first, also for a new line.
- **Long lists:** Outline, Manual columns and Writer say when only the first 2000 lines are shown; Outline and Manual columns hide **+ Add a line** there.
- **Shift+T** opens the day the selected line is in, **Export › This document** works when the document is Home, and a mirrored line keeps its ◆ after it is opened.

1.7.5:

- **Keyboard shortcuts list:** the strip of key hints at the bottom is replaced by a small **⌨ Keyboard shortcuts ?** button. It, **?** (when not typing) or **Ctrl+/** (Cmd+/ on a Mac, also while typing) opens every shortcut for the view you are in as a list; Esc closes it. **Also show them at the bottom of Document view** in the list brings the strip back (kept per browser).

1.7.4:

- Export window: the format tabs (Formatted, Markdown, …) could shrink to a thin line under a long preview in the desktop app; the tab row, title and buttons now keep their size.

1.7.3:

- The Details status line no longer says "Mirrored in N other places"; the **Where it is** heading carries it.

1.7.2:

- **Where it is:** the Details pane of a mirrored line lists the original and every mirror with their paths; a click opens that place (its parent as the document, the line selected), Shift+click opens it in WorkFlowy. Uses the board's `GET /mirrors` (board 1.6.5).

1.7.1:

- **Mirrors:** a mirrored line (WorkFlowy's live copy) and its original get WorkFlowy's ◆ bullet in every view, and the Details pane says "Mirror of a line elsewhere" or "Mirrored in N other places". A mirror's lines are its original's. `GET /docview/children` adds `mirrorOf` (on a mirror) or `mirrors` (a count, on an original). Needs board 1.6.4.

1.7.0:

- **Export window** (Export ▾ in the toolbar; also Reports > Export… and a line's right-click menu on the board): Formatted, Markdown, Plain text, OPML (WorkFlowy's form), Traverse (a Traverse document with node links and the view you exported from) and Word (.docx), with a preview, Download and Copy (`src/export.js`, `src/opml.js`; the board's `GET /outline/export`). Needs board 1.6.3 (or the standalone 1.7.0).

1.6.0:

- **The day's tasks from Document view.** **📅 Day** / Shift+T opens the board's day pop-up over the document (tasks, groups, + Add task, ‹ › for the day before or after). Shift+S sends the selected line to Today, Tomorrow, Next Monday or another day as a task whose note links back to the line (a ↗ on the board's card). Needs board 1.6.2 (or the standalone 1.7.0).

1.5.0:

- **Formatting bar and colors in the editor popup** (name and note; the highlight swatches show their colors; a color with nothing selected goes on the whole line): bold, italics, underline, strikethrough, code, link, text color and highlight, with Ctrl+B / I / U, Ctrl+E, Ctrl+Shift+X, Ctrl+K and Ctrl+Shift+H (last color). Colors show in the editor, with the tags dimmed.
- **Notes keep WorkFlowy's formatting.** WorkFlowy notes can be bold, colored and so on, like names: the popup edits them as Markdown marks and saves WorkFlowy's own formatting (typed Markdown such as `**bold**` becomes real bold when the note is saved; headings, lists and code blocks stay as text). The Details pane, Writer and the popup's preview now show a note's formatting and colors (before, notes showed as plain text).

1.4.0:

- **Name | Note in the editor popup.** The editor works on the name or the note (Ctrl+Shift+↑ / ↓); the preview shows both. The name is edited as Markdown and saved as WorkFlowy's own formatting, so bold, italics, strikethrough, code and links can be added or removed by typing. Underline, colors, highlights and dates stay as their WorkFlowy tags and come back unchanged. The small name box at the top is gone.
- **Colors and highlights.** WorkFlowy's text colors and highlights now show in every view, the Details pane and the popup's preview (before, only the words showed).

1.3.0:

- **Editor popup.** Shift+Enter, Edit / + Add a note in Details, or a click on a note in Writer opens the line's name and note in a box over Document view. The note is edited in a Markdown editor (CodeMirror, the editor MarkEdit is built on): styling as you type, lists that continue, find and replace, undo. It saves as you type and when you close it, with the same change check and undo as before. CodeMirror is loaded from the board the first time the popup opens (`/docview/cm`, `vendor/codemirror.js`).
- **Preview.** Drawn by the Markdown add-on's renderer. **Preview: Beside | Below | Off** in the popup's top bar puts it beside or below the editor, or turns it off. Beside and Below split the space evenly; drag the divider between the editor and the preview to change that, and the split holds when you switch between them (double-click the divider for half and half).
- **Move and resize.** Drag the popup's top bar to move it and its edges or bottom corners to resize it; double-click the top bar to center it. This browser remembers the place, the size, the layout and the split.
- **Setting.** **Edit notes in the editor popup** in Settings > Document view (on by default); off goes back to the note box in the Details pane.

1.2.1:

- Encrypted text in notes now shows as 🔒 in the Writer view, the Details pane and the change-check message, as it does everywhere else (it showed the long wbenc1… text).

1.2.0:

- **Inbox and Pages in Document view** (Settings > Document view, both off by default): the Inbox button / I opens the Inbox as the document, in the view you choose (Outline by default); the Pages button / N opens your Pages node in the Writer view. Going back to the board puts back the document you had. Shift+click (or Shift+I / Shift+N) opens the board's window.

1.1.0:

- **Settings > Document view**: **Enable Document view** (off by default; off hides the Board | Document switch and Ctrl+` and pauses saving versions) and **Keep every version for** 2, 3, 5, 7 or 10 days (was always 2). Kept on the server in `docview-settings.json`, so every browser follows them.

1.0.0:

- **Versions**: **Track** a line (Details pane) and the board's server saves a version of it, and of everything under it, whenever it changed (checked every 15 minutes, including edits made in WorkFlowy itself). Files next to the board, in `workflowy_version.py`'s format; thinned out over time. Click a version to see what changed, since the one before or up to now. Nothing is written to WorkFlowy. Lines inside a tracked line show its versions, counting only the changes in their own branch.
- **Change check**: before you edit a line or note, it's read live from WorkFlowy, and the first save of each edit checks it wasn't changed elsewhere meanwhile; if it was, you choose **Keep theirs** or **Use mine**. An edit made on another computer or in WorkFlowy is never overwritten unasked.

0.9.0:

**Name**
- The add-on's folder and id are now **`docview`** (was `outliner`), and its route is `/docview/children`. Saved settings (last document, view, open branches) are kept.

**Switching between the board and Document view**
- A **Board | Document** switch in the board's header (replacing the ◫ Document view button; shown in both modes), with icons: columns of cards for Board, nested columns for Document.
- **Ctrl+`** switches between the week board and Document view from anywhere, also while typing.
- Switching to Document view reopens the document you had, where you left it, instead of asking which document every time.

**Editing, in every view**
- **Deleting**: **Shift+Delete** or **Ctrl+Shift+Backspace** deletes the selected line. A line with lines inside asks first (with the count). An **Undo** button shows for 10 seconds, and Ctrl+Z builds a deleted line again (as new lines; up to 300 lines).
- Typing **`[ ] `** or **`[x] `** at the start of a line makes it a to-do (done for `[x]`), as in WorkFlowy.
- Undoing **adding a line** now works: it deletes the line again.

**Writer view**
- **Cuts is gone.** Joining deletes the joined line (its note is added to the paragraph above), and Backspace on an empty paragraph deletes it.
- A **Tasks** section under the heading list shows every open to-do on the page with where it sits; click to go there, ☐ to tick it off.
- The heading list also shows top-level lines with nothing inside, so it matches the sections (sheets) one to one; Alt+↑/↓ and Ctrl+G include them too.
- Sections (sheets) come only from top-level lines; a line styled H1 deeper down is a large heading on its sheet, not a new sheet.
- Headings four or more levels down are dark and bold (16px) with a faint line at their left, instead of small and grey.

**Fixed**
- A line you had just added in Auto columns couldn't be selected by clicking it until the view was redrawn.

0.8.1:

- Writer view: faster moving: **Alt+↑ / Alt+↓** previous / next heading, **Alt+PgUp / Alt+PgDn** previous / next section, **Ctrl+G** (or **Go to…** in the heading list) to go to a heading by name.
- Writer view: the heading list is collapsible (▸ / ▾), showing two levels by default plus the way to your section; **Show all / Two levels** at its top.
- Writer view: a line you jump to (from the heading list, or with the keys) is no longer hidden under the pinned section name.

0.8.0:

- Writer view: **sections on sheets**. Each top-level line, and any H1 line, starts a section on its own sheet; the current section's name stays pinned at the top while you scroll.
- Writer view: the heading list's right edge can be dragged to resize it (remembered per browser; double-click resets).
- Writer view: long documents. The page now holds 5,000 lines (was 1,500), and in a longer document it shows the part around the selected line instead of always the first lines, so the line you came from is on the page.
- Writer view: switching to it, opening a document or zooming scrolls the page to the line you had selected (a third of the way down) and shows its section in the heading list, which also follows as you move.
- Writer view: a table no longer stays on "Loading the table…"; the grid appears once it has loaded.

0.7.0:

- **Writer view**: the document as a page of text. Lines with lines inside are headings, the rest are paragraphs, notes show under their line; Enter splits a paragraph, Backspace at the start joins it to the one above, and joined or removed lines go to a **Cuts** line at the end of the document instead of being deleted. A heading list on the left jumps to sections; Ctrl+Shift+↑/↓ moves a section. **Shift+V** now goes Auto → Manual → Outline → Writer.
- Saving no longer makes the add-on throw away and reread everything it had loaded (the board's "something changed" message for its own saves is now ignored), so views don't flicker while you type.
- Undoing a move works even when the line's new place isn't loaded any more.

0.6.2:

- Clearer wording for opening and closing: the key hints say **open/close line** (→/← in Outline, Ctrl+↓/↑ in Manual) and **open/close whole branch** (Shift+E/C); the Details buttons are **Open whole branch** / **Close whole branch**, and the status says e.g. "Opened 34 lines in this branch."
- Shift+letter commands (Shift+E, Shift+C, Shift+F…) now work on keyboards that don't report the physical key, such as over remote desktop; before, they jumped to a line starting with that letter.
- A table's header row reads "Header" in every view.

0.6.1:

- **Expand all / Collapse all** for a line's whole branch in the Manual and Outline views: Shift+E / Shift+C, Alt+click on the caret or ⊕/⊖, or the buttons in Details. Capped at 1,500 open lines.

0.6.0:

- **Manual columns**: the tree left to right, several branches open side by side; ⊕/⊖ per line; ↑/↓ within the same column across branches; shares open branches and selection with the Outline view.
- The view switch is now **Auto | Manual | Outline**, and **Shift+V** moves to the next view.

0.5.1:

- Renamed: the feature is **Document view** (header button **◫ Document view**), and its views are **Columns** and **Outline**. Saved settings are unchanged.

0.5.0:

- **Outline view**: the document as an indented tree with expand/collapse remembered per browser; **Columns | Outline** switch and **Shift+V**; same selection, zoom, Details, editing, notes and undo as Columns; Ctrl+↓/↑ expand and collapse.

0.4.0:

- Details pane redesigned: a Details header, name with a type chip, status row with when the line last changed, the note under its own **Note** label (formatted with the Markdown add-on when it is on, links clickable), the table under **Table**, and actions with **Copy link**.
- Notes can be edited: **Shift+Enter**, **Edit** or **+ Add a note**; saved as you type, undoable. (1.3.0: in the editor popup.)
- The server route also sends each line's last-changed time (`modifiedAt`).

0.3.0:

- WorkFlowy tables: ▦ marker, rows named from their first cell ("Week 1"), cells labelled with their header, the whole table as a grid in Details. Rows stay openable. The server route returns rows, cells and header for this.

0.2.0:

- Editing in Auto Columns with WorkFlowy's keys: F2 or click again to edit, Enter for a new line, Tab / Shift+Tab, Ctrl+Enter, Ctrl+Shift+↑/↓, Ctrl+Z; **+ Add a line**.
- Enter now adds a line (→ still goes into a line).
- → on a line with nothing inside opens an empty column to add its first line.
- Writes are queued in the store, saved in order, with undo.
- The week board reloads after Columns closes if anything changed.

0.1.0, built up during first use:

- Auto Columns, read-only, from the server's copy of the outline.
- Document picker on every open: recent documents, top level, search, pasted links.
- Breadcrumbs follow the selection; one line, own row, shortened names, folding into **…**.
- Shift+F zooms into a line or, on a line with nothing inside, its column; works with Caps Lock and after clicking a checkbox.
- Shift+U walks back up the zoom path, keeping columns open to fill the window; the kept path returns when there is more room.
- Columns narrow (280 → 240px) to fill the window; Details' space goes to the columns at once.
- "Focus" renamed "zoom" throughout.
