# AI Assistant Changelog

## 0.6.5

- A rename that puts letters right after encrypted text no longer makes that text unreadable: a space goes in between.
- Deleting a line at the top level of the outline can be undone too, as the approval card says.

## 0.6.4

- Names and notes with a `<` in them are stored so that WorkFlowy shows them. Before, it could show them as empty. (Needs board 1.6.19.)

## 0.6.3

- The approval card says when a note's whole text is replaced, with its length and how it starts now.

## 0.6.2

- The header button is just **✨** (hover or a screen reader says "Assistant"), so the header takes less room.

## 0.6.1

- **Undo of the assistant's changes** can be tried again if WorkFlowy stops it partway: it goes on where it stopped instead of repeating the steps already undone. (Works with board 1.6.7.)
- **Deleting:** calendar days, months and years are now really refused, and so is an item holding your Inbox, Notes or a Plan day source right after a restart (before, that check could be skipped). The card says so when an item is too large for Undo to restore all of it.
- **Undo** puts a moved or reordered item back in its old place, not at the top, and a rename back to the text the task had just before.
- **Renaming** keeps a WorkFlowy date, and links and formatting whose words are still there. The card says when a link or formatting goes. Ordinary words after a repeat (`!every week the plants`) or `@5` are no longer copied into the new name.
- **Approval cards** show all the text a change writes (notes, a group's tasks, long names).
- **Bulk moves** keep the items' order.
- **A group or all-day notes stopped partway** by WorkFlowy can be undone, and the assistant hears what is missing.
- **Notes with encrypted words** can be replaced when each `‹secret›` is kept.
- **Long answers:** the limit is higher, and an answer that still gets cut off says so. A change that was cut off is not proposed.
- **Stop** also works while a board tool runs, and a saved chat can't be opened while an answer is arriving.
- New test group: `changes`.
- Files changed: `backend.js`, `page.js`, `page.html`, `mobile.js`, `mobile.css`, `manifest.json`, `ASSISTANT.md`, `test/`.

## 0.5.0

- **Bulk move** (`move_many`): move 2–20 items to the same destination in one call. Each item gets its own checkbox on the approval card, so you can approve or decline individually. "Move all those to Friday" or "move tasks 1–5 to Inbox" now works in one step instead of repeated `move_task` calls.
- **Task notes** (`set_note`): set or append to an item's note field (the note shown under a task, not the Notes window). Mode `replace` overwrites the note; mode `append` adds to the end. Encrypted parts (`‹secret›`) are preserved on replace, following the same rules as rename.
- **Peek and pin Past due / Upcoming** (`peek_section`, `pin_section`): the assistant can open the Past due or Upcoming column as a temporary peek (like clicking the counter link in the bar), or pin it permanently (like clicking the 📌). Desktop board tools — no approval needed.
- System prompt updated with guidance on when to use bulk moves, task notes, and peek/pin.
- Files changed: `backend.js`, `page.js`, `manifest.json`, `ASSISTANT.md`.

## 0.4.1

- **Marker guard for time blocks and reminders**: names, renames, groups and notes with typed markers (`@…`, `^…`, `~…`, `!p…`, `!blk`, `!list`, `!alld`, `!every`, `!1h`) are refused with a pointer to the right tool, so the model fixes them itself (it had written "Gardening @2:32pm ~20m !blk", a reminder and a template marker, when asked for a block). Ordinary text such as "~3 apples" or "@alex" is fine.
- `add_task` takes a `reminder` time, separate from the block's `start`.
- What it reads now says `[reminder 3:00 PM]` as well as `[block …]`, and the instructions spell out the difference and to ask when "at 3" is unclear.

## 0.4.0

- **Time blocks and estimates**: `set_time_block`, `set_estimate`, `day_schedule` (blocks, overlaps, free gaps), `workload` (per day against your Plan day hours), and `add_task` with `start`, `length` and `priority`. What it reads shows each task's markers in plain words.
- **Priorities**: `set_priority`, and `find_tasks` with the board's Saved filter words (needs board 1.5.5).
- **Your Notes**: `list_notes`, `read_note`, `create_note`, `append_to_note`, only in the notes node the board uses.
- Renames keep a task's markers; text the model writes keeps `&` and `<` as typed (escaped for WorkFlowy); approval cards show a task's words without its markers.
- The phone page can have the Assistant (⋯ > ✨ Assistant…, needs board 1.5.5), but only when the server sets `AI_PHONE=1`; by default it is desktop-only and the server refuses phone requests.
- While an answer streams, a model's words before a tool now stay above the step they led to.
- Fewer WorkFlowy requests: each day and group is read once per answer (again after a change); past `AI_WF_BUDGET` live reads, groups come from the board's outline copy; a "busy" answer from WorkFlowy gives a partial result that says which days are missing.
- Needs board 1.5.5 (it uses the filter engine and the phone menu hook that version adds). Ollama's default context is now 16,384 tokens (`OLLAMA_NUM_CTX`), since the larger tool list didn't fit well in 8,192.
- Tests in `test/`: fake WorkFlowy, Anthropic and Ollama servers and five suites (90 checks), run with `node addons/assistant/test/run.js`.

## 0.3.0

- **Streaming**: answers stream in as they are written (Anthropic and Ollama), with a **Stop** button that cancels the answer and the model call. Steps show as they happen; approved changes hand over their Undo as soon as they're applied.
- **Prompt caching with Anthropic**: the tools and fixed instructions, today's context (board summary) and the conversation so far are cached, so later steps and questions re-read them at a tenth of the price. Writing to the cache costs a little more than normal input, once.
- A grey line under each answer shows model calls, input tokens (and cached), and output tokens.
- The server still answers the old way (one JSON reply) when the page doesn't ask for a stream.

## 0.2.1

- **Encrypted text**: shown to the model as `‹secret›` everywhere (tasks, notes, search results, paths, the board summary, the item editor's reply), so neither the model nor Anthropic receives encrypted text. A rename has to keep every `‹secret›`, and each is put back as the original encrypted text; new tasks and notes can't contain one.
- Deleting never removes your Inbox, your Notes node, a Plan day source, a day's notes bullet (any name) or anything that holds one of them.
- `inbox` means the Inbox set on the board; WorkFlowy's own Inbox only when none is set.
- "Add a note" makes an all-day note (`!alld`) on the day, as the board does, instead of a line under the old notes bullet.
- The default Anthropic model is now `claude-sonnet-5-5`.
