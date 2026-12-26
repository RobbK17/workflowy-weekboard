# Document view — roadmap

What is planned next, and ideas that are designed but parked. The README describes what exists today.

## Main line

| Step | Status |
|------|--------|
| Shared store, Auto Columns (read-only) | Done (0.1) |
| Editing in Auto Columns, WorkFlowy keys, undo | Done (0.2) |
| WorkFlowy tables in Columns | Done (0.3) |
| Details pane with note editing | Done (0.4) |
| Outline view — the same document as an indented tree, same editing and keys, switchable with Columns | Done (0.5) |
| Manual Columns — several branches open side by side | Done (0.6) |
| Writer view — the document as a page of text; paragraphs are lines; sections on sheets, heading list, Alt/Ctrl+G moving | Done (0.7–0.8) |
| Deleting in every view, with a question for branches and undo that builds the line again; Cuts removed | Done (0.9) |
| Versions of tracked lines (files next to the board, view and compare) and the change check before editing | Done (1.0) |
| Settings (on/off, days every version is kept), Inbox and Pages in Document view, lines inside a tracked line | Done (1.1–1.2) |
| Editor popup: Markdown editor (CodeMirror) with a preview, movable and resizable | Done (1.3) |
| Name / Note in the popup (names edited as Markdown), WorkFlowy colors and highlights everywhere | Done (1.4) |
| Formatting bar with text color and highlight; formatted notes (WorkFlowy formatting in notes) | Done (1.5) |
| Next ideas: one shared version history across computers (synced folder), restore from a version | — |
| Next: pick from the parked ideas below, or Writer extras (export to Markdown / Word, dragging sections in the heading list, word count) | — |

---

## Parked ideas

Designed in discussion on 15 Dec 2026, from features on Traverse's website, and put aside to finish the main line first. Suggested order when picked up: **templates and snippets**, then **draft status**, then **attributes**.

Constraint behind all three: WorkFlowy's API stores only a line's name, note, type (`layoutMode`) and completion. There is no field for extra data, so anything new has to live in the name, the note, other nodes, or outside WorkFlowy.

### 1. Templates and snippets

*Traverse:* start a new outline from a template; insert a reusable branch as a snippet.

**Design**

- Two WorkFlowy nodes, **Templates** and **Snippets**; their children are the templates and snippets. Location to decide (see questions).
- **Insert a snippet:** a key opens a picker of the Snippets node's children, with a preview; the chosen branch is **copied** below the selected line (one create call per line, in order, through the store's write queue). Option to insert a live **mirror** instead (the API's mirror endpoint).
- **Placeholders** such as `{{date}}` and `{{today}}` are filled in when inserting.
- **New from template:** an entry in the document picker; choose a template and where to put it, the copy is made and opens as the document.
- An insert can be undone (undo deletes what was added); a preview before inserting still helps.
- Effort: medium.

**Open questions**

- Where do Templates and Snippets live — under the `#weekboard-config` node, or elsewhere?
- Which placeholders are wanted?

### 2. Draft status

*Traverse:* mark a branch as Draft; Markdown export leaves it (and everything under it) out until Draft is cleared.

**Design**

- Stored as a WorkFlowy tag, **`#draft`**, in the line's name: visible in WorkFlowy, on the phone and in its search; survives moves and copies.
- In Columns: a *Draft* badge, the branch dimmed, a key to toggle it, and a **Hide drafts** switch beside Hide completed.
- When the Writer view and export exist, drafts are left out of export.
- Could instead be one of the attributes below (a yes/no field).
- Effort: small.

**Open questions**

- Tag (`#draft`) on its own, or as an attribute once attributes exist?
- Which key toggles it?

### 3. Attributes (custom fields)

*Traverse:* typed fields per line — text, number, date, URL, checkbox, and lookup (a list of choices) — organised with dividers, shown in an inspector, and used to filter the outline.

**Where the values could live**

| Option | Visible in WorkFlowy? | Survives copy / export? | Clutter |
|--------|-----------------------|-------------------------|---------|
| **A. `key:: value` lines at the end of the note** (e.g. `status:: in progress`, `due:: 2026-12-20`) | Yes, and searchable | Yes | Small, in notes only |
| B. Tags in the name (`#status-draft`) | Yes | Yes | On every line |
| C. A file on the board's server keyed by node id (like card colours and sort order) | No | No — Week Board only | None |

**Recommended design:** A for the values, plus a **config node** for the definitions.

- A child of `#weekboard-config`, e.g. **Attributes**, lists each field with its type and choices, one per line (e.g. `status: list: idea, drafting, review, done`).
- The Details pane shows a line's fields as a small editable form; values are written to the `key:: value` lines in its note.
- Columns gets a filter (e.g. status = drafting).
- The board's own markers (`!p1`–`!p4` priority, `~1h` estimate) could be shown alongside as read-only fields.
- Effort: large.

**Open questions**

- Is option A (note lines) with a config node acceptable?
- Which fields to start with?
- Filters: in Columns only, or also in the Outline view?

### 4. Formatting on the phone

Discussed on 26 Dec 2026, after Document view came to the phone page (1.7.27). For later fine-tuning.

*Today:* tapping a line on the phone edits its plain words, like F2 on the desktop. Formatting already there is kept, but none can be added.

**Design**

- **⋯ > Edit formatting** opens the line in a screen of its own, like the desktop's editor popup: the name with its marks (`**bold**`, `*italics*`, `~~struck~~`), and a bar with **B**, *I* and ~~S~~ for the selected words. Saved as WorkFlowy's own formatting.
- Tapping a line stays as it is, so everyday typing has no marks in it.
- `src/namemd.js` already turns a name into marks and back; add it to the phone's files in `build.js`. The save keeps the change check (`base`).
- Not chosen: marks in the line itself (colors and dates would show as long tags on a small screen), and a box that shows formatting as you type (trouble with autocorrect and the cursor on phones).
- Effort: small to medium.

**Open questions**

- Names only at first, or notes too?
- Also underline, links, colors and highlights, or only B / I / S?
- `**word**` typed in a new line on the phone: check that WorkFlowy makes it bold, as it does for the desktop's new lines.

### Also parked: Details pane extras

From the Details pane redesign (0.4), on hold:

- **Where it is:** the full path from the top of the outline (the breadcrumbs start at the document), each part clickable.
- **Board info:** the Week Board's markers on the line — priority (`!p1`–`!p4`), estimate (`~1h`), reminder (`@2:30pm`) and repeat — read-only at first.
