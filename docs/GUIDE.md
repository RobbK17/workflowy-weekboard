# Week Board guide

Everything the board does, in detail. For a quick look see the [README](../README.md); to install it see [SETUP.md](SETUP.md). File names are relative to the project folder.

## Planning the week (1.6.23)

### Hours in a day

Set **Settings › Week board › Hours in a day** (the same number as Hours available in Plan day; 0 turns it off). Today and later days then show how full they are, from the estimates on open tasks (`~30m`, `~2h`): green, yellow from 90%, red when over. "2 no est." means two tasks have no estimate, so the day may be fuller than it looks.

A day that is over suggests one task to move, to the shown day with the most room. Tasks that are `!p1`, repeat, or have a time or date of their own are never suggested. **Move** does it (with Undo), **Choose…** lets you pick tasks and the day, and **✕** hides the suggestion for that day until you close the tab. Meetings from your calendar aren't counted.

### Review week

**Review week**, next to Plan day, shows three things side by side: what you completed, by day; what slipped; and how full next week is. On Monday and Tuesday it opens on the week that just ended.

For each open task choose **Next week** (it picks the first day with room, and you can change the day), **Drop** or **Done**. A dropped task is ticked off with the tag `#dropped` and left out of the Done list; nothing is deleted. Dropping a repeating task drops only that one: the next copy comes as usual, without the tag. The note is kept as an all-day note. With ‹ and › you can go through several weeks: the choices and notes you made stay. Nothing is saved until you press **Save changes** (top right), which saves them all, and one Undo takes all of it back. Closing or reloading the page before that asks first.

"Moved 4 times" counts how often a task was moved to a later day on the board or the phone, from this version on. Moving it to an earlier day takes one off; a new place on the same day, or a first day for a task from your Inbox, doesn't count. Only ids, days and counts are kept, in `weekboard-moves.json` next to the server.

### Board filters

Turn on **Settings › Week board › Board filters**. The row it adds above the board (a list under a **Filter** button in the new look) shows only some of the tasks. **+ Filter** suggests the tags on your board and your saved filters, or type your own:

| Type | Shows |
|---|---|
| `#work` | tasks with that tag (in the task, its note or its group's name) |
| `-#home` | tasks without it |
| `p:1-2`, `p:none` | by priority |
| `est:<=30m`, `est:none` | by estimate |
| `under:Alpha` | tasks in a group with that name |

Each day says how many tasks are hidden; click that to show everything. In **+ Filter** you can dim the others instead. A filter can also **turn on by itself**, for example #work on weekdays from 9:00 to 17:00. If you choose another one by hand, yours stays until the next switch. Hours, Past due and Upcoming always count every task. Selected tasks that a filter hides are no longer selected, so Move, Done and Delete only change what you can see.

### Capture

Add a task from any web page, or from another app on a phone or tablet.

- **Computer:** drag **+ Week** from Settings › Features to your browser's bookmarks bar. On any page, click it: a small window opens with the page's title, and its address goes into the note. Selected text goes there too. A date in the page's own title sets nothing. Type a day or time after the title (`fri 10am ~15m`) or click a day, then press Enter.
- **Android phone or tablet:** put the phone page on your home screen once, then **Week Board** is in the Share menu of other apps.
  1. Open `https://your-board-address/m` in Chrome, and sign in.
  2. Choose **⋮ > Add to Home screen > Install**. A plain shortcut isn't enough: it has to be installed. If you had it on your home screen before board 1.6.24, remove it and install it again.
  3. In any app, tap **Share** and choose **Week Board**. The form opens with the title or text filled in; a link goes into the note. Shared text without a link works as if you typed it: "Buy milk tomorrow" goes to tomorrow, and the form shows the day first. A page's title never sets a day, and neither does a date gone by. Pick a day or type one, then press **Add**.

  This needs an `https` address and a connection.
- **iPhone:** make a Shortcut once.
  1. In the Shortcuts app, add a new shortcut and turn on **Show in Share Sheet** for it.
  2. Add **URL Encode** with **Shortcut Input**.
  3. Add **Open URLs** with `https://your-board-address/capture#url=` followed by the **URL Encoded Text** from step 2.
  4. Name it "Week". It is then in the Share menu.

Nothing is added until you press Add. In hosted modes you have to be signed in in that browser; if you aren't, it says so and keeps your text.

## Using the board

**Columns and days**
- Choose **3**, **5**, or **7** days with **Days shown** in Settings → Week board. The default is 5 (Monday to Friday). 7 is Monday to Sunday. 3 is today plus the next two days.
- The day columns share the board's width evenly, so 5 days fit without sideways scrolling on a normal window (about 1100px wide or more with the sidebar open). Columns never get narrower than about 140px; below that the board scrolls sideways. Hiding the sidebar gives them more room.
- The arrows sit on either side of the date range in the header (1.4.0), so they stay put when you hide the sidebar. Use them to move between weeks (or 3-day blocks), and click the date range to jump back to the current week.
- The ↻ button in the header (after **Settings**, before the sidebar button) reloads everything from WorkFlowy.
- **Hide / show the sidebar:** the button at the right end of the header (or **Ctrl+\**, also **Cmd+\** on a Mac, even while typing in a box) hides the whole right-hand sidebar so the board or Plan day gets the full width. It's remembered in this browser. The ↻, the week arrows and the Past due / Upcoming counts stay visible.

**Tasks**
- Click **+ Add task** under a day's name, type, and press Enter. New tasks go to the bottom of that day. A day, a time and a repeat can go in the same line; see "Date words" below.
- Tick the checkbox to complete or un-complete a task.
- **Edit cards in place (Settings → Board, on by default).** Click a task's text on a day column, Past due or Upcoming and type; it saves a second after you stop or when you leave it. **Enter** moves to the next card; on the last card of a day it starts a new one (dropped if you leave it empty). **Esc** leaves the box. 🔔 and 📅 save what you typed first, so reminders and Move to a date work as before. The 🔔 📅 ✕ buttons appear on hover as a small bar on the card's top edge, so they never cover the text or the lock. Drag a card by pressing on it and moving before it has the cursor. **Shift+Enter** opens the card's note (Shift+Enter again goes back to the name; an emptied note closes). Tasks inside a group card are live too (no new card on Enter there; use “+ Add task”). **Ctrl/Cmd+Shift+E** (or Alt+Shift+E) encrypts the selected words, or the whole card, then the card closes as 🔒. A locked card opens with one click (or Enter on it): it asks for the passphrase if needed, shows the readable text in a live box, and locks again when you leave it. Without the Encrypt add-on, locked names still use double-click. Turn the setting off to go back to double-click.
- **Double-click a task's text to edit it right on the card.** The text turns into a box in place (the same editor as the Daily page): **Enter** saves, **Esc** cancels, clicking away saves, and a second box holds the task's note. Bold, links and other formatting are kept. The card can't be dragged while you're editing, and it works on nested tasks too. (Not available while Selector is on, since clicks pick cards then.)
  - **Group cards too:** double-click the group's name to rename the bullet in place, or double-click any task inside the group to edit it. Same box and keys as above, formatting kept. A group's name may use two lines and is cut after that; the "2 of 3 open" pill sits under the name, and the calendar icon stays at the top right of the card. Hovering it says "Double-click to rename".
- Click ✕ to delete (permanent, with a confirmation). If the task has sub-items, the confirmation says how many, because they are deleted too.
- Drag a task onto another day's column to move it (mouse only; this doesn't work by touch). Its sub-items move with it.
- **Sub-items:** a task that has lines underneath it shows a small **▸ 3 sub-items** button. Click it to open a checklist right on the card, nested as deep as the items go. Tick a sub-item to complete it, or click its text to edit it (with its note, and its type: bullet, task or numbered). Numbered sub-items show their numbers. To add or delete sub-items, use WorkFlowy, the Daily page, or the search item editor.
- **Hovering a card** shows two buttons at its top-right corner: **Move to a date** (calendar icon) and **✕** (delete). Reminder and Repeat are on the card's right-click menu (1.3.9).
- **Move to a date:** hover a task and click the calendar icon for a small menu: Today, Tomorrow, next Monday, or any date (type it or use the date picker). Cancel, Esc, or a click elsewhere closes it. The task moves to the bottom of that day's page, even a day outside the days shown. (Dragging a card onto a day column still works for days on the board.) In Group mode, the calendar icon on a group moves the whole bullet with all its tasks.
- The day header and add box stay in place while the task list scrolls.

<a id="mirrors"></a>**Mirrors** (1.6.4)
- A mirror is WorkFlowy's live copy of a line: the same task in a second place, with the same text, note and done state. Ticking or editing either one changes both, and removing the mirror leaves the original where it was. Use one when a task belongs to a project page or a group and you also want it on a day, or on two days.
- **Make one:** in the **Move to a date** menu (the calendar icon on a card, a group, or **Move to…** in Selector), or right-click a card and choose **Mirror to a date…**; switch **Move | Mirror** to Mirror and pick the day. A group, a task inside a group, and a line in the board's window or in Panes have it in their right-click menu too. Or hold **Alt** while dropping a card on a day column. In **Plan day**, a Bring in row has **+ Mirror** next to **+ Add**, and each list (Past due and your extra sources) has **Mirror all…** next to **Add all…**, with the same preview. A Panes calendar line's calendar icon has the same Move | Mirror switch. On the phone, a task's menu has **⧉ Mirror to another day…**. Each has Undo. A task that is already on that day (itself or a mirror of it) is left alone.
- **How they look:** a small **◆** after the text marks a mirror and **◇** the original (1.6.5.2; before that, "mirror" / "mirrored" tags), on cards, groups, Plan day, Panes, search results and the phone. WorkFlowy shows both with a diamond bullet; Document view does the same, and its Details pane says which one is the mirror.
- **Deleting:** ✕ on a mirror asks "Remove this mirror?" and removes only that copy. An original that still has mirrors can't be deleted (WorkFlowy refuses); remove its mirrors first. Selector's **Delete** removes the selected mirrors, and deletes an original when all of its mirrors are selected too. Plan day's Past due lists a mirrored task once.
- **Where the copies are** (1.6.5): hover the ◆ / ◇ for a short list ("Original: Tue, Dec 15 · Mirror: Thu, Dec 17"); click it (tap on the phone) for every place with its path. A place on a day opens that day's pop-up, anything else the item window. In Document view, the Details pane of a mirrored line has **Where it is**, and a click opens that place. The list comes from the server's outline copy, so a mirror made in WorkFlowy itself appears within a minute.
- **Moving** a mirror moves only that copy. A mirror's sub-items are the original's.
- Mirrors need WorkFlowy (a standalone board has none). With the key proxy, deploy the Worker from this version (it allows `POST` and `DELETE /nodes/:id/mirror`); an older Worker answers "Forbidden".
- Idea and first version: [@romuloalves](https://github.com/romuloalves) in pull request #2.

**⚙ Settings** (the button in the header, left of the sidebar button; it opens a window with the sections on the left and their options on the right: **Week board** (Days shown 3 / 5 / 7, Hide completed, Sort by priority, Past due, Past due range, Upcoming, Nested, Sub-items) and **Plan day** (Plan day limit, Plan day hours, Plan day sources) and **Reminders** (popups, browser notifications, push status; see "Reminders" below), plus one section for each installed add-on that has settings (the crypt add-on adds **Encryption** and the markdown add-on adds **Markdown**). It stays open while you change things; close it with ✕, Esc or a click outside. It reopens on the section you used last. All choices are remembered in your browser.)
- **Hide completed:** hides checked-off tasks, on the board and in the sidebar's Daily page (a ticked task there is hidden along with anything indented under it; the item editor opened from search still shows everything). Deleting a line with **−** still warns about the lines underneath, hidden or not.
- **Sort by priority:** on by default. Each day lists urgent tasks (`!p1`) first, then high, medium, tasks with no priority, and low (`!p4`) last. Within each level the outline order is kept, and a group card sorts by its most urgent open task. Off shows the plain outline order. Time-blocked cards stay in clock order above that list. **Priority pins above time blocks** (the row under this one, off by default) puts the untimed pins above the clock instead. A card with both a priority and a time stays in the clock either way. See "Priorities, time estimates and saved filters" below.
- **Past due:** adds a panel of open tasks from before today, whichever week you look at (1.6.21). The count is the same as in Plan day, and as on the phone with the default range of 2 weeks. A past day of the week on screen is in its column and in this panel. Choose how far back with **Past due range** just below it in Settings: 1, 2, 3 or 4 weeks, or All (default 2 weeks). The panel's title shows the range, for example **Past due (2 weeks)**, and a small **→ Today** button next to the count opens a preview to move the open ones to today.
- **Upcoming:** adds a panel of tasks in the 14 days after today, whichever week you look at, as on the phone (1.6.23). Both panels have a **▾ 3 open** button next to the title: click it to fold the panel up to just its header (it becomes **▸ 3 open**), and click again to open it. Whether each is folded is remembered in your browser.
- **Nested:** `Off`, `Group` or `Flatten`. It decides what the board does with a plain bullet that has tasks indented under it (for example a "Project Alpha" bullet with three todos beneath it). **Group** is the default (1.6.21), as on the phone page. **Off** leaves those tasks out, and the day then says how many, for example **+ 2 under bullets**; click it to show them. The choice is remembered in your browser. (The setting is called **Tasks under bullets**.)
  - **Group:** the bullet becomes one card with a ▾ arrow, its name, and a pill such as "2 of 3 open". Its tasks are a checklist inside the card, and you can tick them in place. The arrow hides or shows the checklist. Drag the card to move the bullet, and everything under it, to another day. The calendar icon on the card header does the same. Group cards are for ticking only; edit or delete the bullet and its tasks in WorkFlowy or from Daily page / search.
  - **Flatten:** each indented task becomes its own card in the day's column, with the bullet's name in small grey type above it (for example "Project Alpha ›"). These cards can be ticked, edited and deleted like any other. They can't be dragged to another day, because that would pull them out of their bullet, but the calendar icon moves one to a date of your choice (and takes it out of its bullet).
  - **Adding in Group mode:** each group card ends with a **+ Add task** box. Type a task and press Enter to add it to the bottom of the group; the box stays ready for the next one (Esc leaves it), and the toast has Undo. Under each day's add box there's a small **+ Add group**: type a name and press Enter to make a plain bullet at the bottom of that day. It appears as a card straight away, with its add box ready for the first task. An empty group stays visible in this browser tab; after a reload it shows again once it has a task. Neither control appears in Off or Flatten mode.
  - **Opening a group:** **Open ▸** on its card shows the group with everything under it. With **Settings → Document view → Open groups in Document view** on, it opens there in Outline, and Esc goes back; **Shift+click** opens it the other way.
  - **The Groups window** (the **Groups** button, or **G**) lists the groups of every day you have opened, and **Find all groups** looks through your whole outline. Click a row to open that group. **Show on its day** opens the day in a pop-up with the group marked, and leaves the week as it is. A star keeps a group at the top.
  - **Right-click** a group, on its card or in the Groups window, for Open, Rename, Add a task, Move, Mirror, Star and Export. Right-click a task inside a group for **Mirror to a date…** (it stays in the group and shows on the day too) and **Move out to a date…**.
  - Both modes keep the outline's order, count nested open tasks in each day's "N open", and work in the Past due and Upcoming panels too. **Hide completed** hides ticked nested tasks (and hides a group with nothing left open).
  - Only **one level down** is read: tasks directly under a plain bullet or heading that sits directly under a day. Old notes bullets (`WB-Notes`), checklists (`!list`) and all-day notes (`!alld`) are skipped on purpose, so what is inside them stays off the board.
  - **Cost:** the board makes one small request per plain bullet to find its tasks. They load in the background, are remembered until you press ↻, and the board redraws a moment later (never while you're typing in a box). With Past due on, and especially with "All", a long history means more requests. With Past due range on All, the count at the bottom leaves out tasks under bullets until the panel is open. Set Nested to Off if you don't use indented tasks.
- **Plan day limit:** how many open tasks fill the meter in Plan day (default 8). `0` turns the meter off.
- **Plan day hours:** the hours you have for tasks in a day (0 by default, which keeps the task-count meter above). When set, the meter adds up the day's time estimates instead, for example "5h 30m of 6h planned". It turns amber at 90% and red when over, and says how many open tasks have no estimate yet.
- **Plan day sources:** other WorkFlowy nodes, such as an Inbox or quick-capture bullet, whose open todos appear in Plan day's **Bring in** side. Type a name (optional), paste the node's link (WorkFlowy's address-bar link, `https://workflowy.com/#/<12 characters>`, or just the id) and click **Add**. Up to 6, saved in this browser, so each person adds their own node. How it works: the link ends in only the last 12 characters of the node's id, but the API wants the full id, so the board's server looks the full id up in the same in-memory copy of your outline that Search uses. The first time that reads your whole outline, which can take a moment, and the node has to exist in it. If you leave the name blank, it uses the node's own name from WorkFlowy (otherwise "Inbox"). The name is saved when you add the node, so rename it here if you rename it in WorkFlowy. Only open **todos directly under** the node are listed (plain bullets and completed tasks are left out). ✕ removes a source.
- **Sub-items:** shows the sub-item button on tasks (on by default). The counts are loaded in the background from the server's copy of your outline (it can be a few minutes behind changes made in WorkFlowy itself), remembered until you press ↻, which counts them live with one small request per visible task, and cards in Past due and Upcoming get them too. If you have a lot of open tasks and want fewer requests to WorkFlowy, turn this off. Which cards you've opened is remembered in your browser. With Hide completed on, completed sub-items are left out of the checklist (the count still includes them).

Past due always means before today. Upcoming always means the 14 days after today. A later day of the week on screen is in its column and in that panel.

**Sidebar (far right)**
- **Calendar:** click a day to jump the board to that week. If the day isn't on the board (outside the 3/5/7 days shown) and has a dot, clicking it opens a **popup** beside the sidebar with that day's tasks instead. The cards work as usual (tick, edit, move, delete, groups), there's an add box for the day, and **Show this week on the board** jumps there. Click the day again, press Esc or click elsewhere to close it. Days with no dot, and days already on the board, behave as before. Today is outlined, the days on screen are shaded, and a dot marks days with open tasks. The whole Monday-to-Sunday week you're looking at is loaded, so a 5-day view still shows dots for Saturday and Sunday (and other days only once the board has loaded them; with Nested set to Group or Flatten, tasks inside bullets count too).
- **Past due / Upcoming** panels appear under the calendar when switched on. When one is **switched off**, its open-task count shows at the bottom right, under the sidebar, with the version label to their right (for example `Past due 3  Upcoming 2`). Click a count to **peek** at that panel without changing the setting: it appears in its usual place (the 📌 and ✕ buttons and the highlighted count show it is temporary; if the Daily page is expanded it is folded away for the moment and restored when you close the peek). Click the count again or the panel's **✕** to close it; a reload also hides it. Press the panel's **📌** to pin it, which turns the setting on for good. Both ranges are read in the background so the counts are right, which costs the same requests as having the panels on (more with Past due set to All). Counts cover tasks directly on those days and, with Nested on, tasks under bullets.
- **Daily notes:** shows the notes on today's WorkFlowy day, nested like the outline (up to 12 levels; the pane scrolls when it's long). Tasks are left out: any todo sitting directly on the day appears on the board, not here. (A todo nested deeper, such as inside WB-Notes, still shows with a checkbox, since the board doesn't display those.) Click a line's text to edit it in place (see below). It reloads when you open the board, after you add a line, and with its own ↻ button.
  - The **⤢** button in the pane's header expands it to fill the whole sidebar (the calendar and Past due / Upcoming panels are hidden, and the add box stays underneath). Click **⤡** to go back to the calendar view. The pane starts **expanded** the first time; after that your choice is remembered in the browser.
  - The sidebar always fits the window. The calendar and the Past due / Upcoming panels keep their size, Daily notes takes the room that's left, and it scrolls inside itself (so the sidebar doesn't scroll as a whole, except on a very small window).
  - **Back and forward:** the **‹** and **›** arrows beside the title step the pane to the previous or next day's page, and the date next to the heading changes. The header stays on one line. When you're away from today the date turns into a link: click it to jump back to today. Everything in the pane works on any day (edit, add, indent, delete, expand and collapse). The add box underneath is part of the same panel and follows the day shown, so stepping back a day and adding a note writes to that day's WB-Notes bullet (see below).
  - **Expand and collapse:** a line that has lines underneath shows **▾** (open) or **▸** (collapsed) at its left. Click it to hide or show those lines. A collapsed line shows how many lines are hidden, for example `(3)`. The same arrows work in the item editor in the search window. Clicking **+** on a collapsed line opens it, and so does indenting a line under it. **This is only remembered in your browser:** WorkFlowy's API can't read or change which bullets are expanded, so collapsing here doesn't collapse anything in WorkFlowy, and the reverse.
  - **Editing a line in place:** click a line's text and it turns into a box right where it is, with the text selected. **Enter** saves, **Esc** cancels, and clicking away saves. A second box underneath holds the line's **note** (the smaller grey text WorkFlowy can show under a bullet). **Shift+Enter** starts a new line in the note, and saving an empty note removes it. A line that has a note shows its first line in small grey type under the title. Only what you changed is saved, and an empty title is ignored.
  - **Line type:** under the title box are three small buttons, **• Bullet**, **☐ Task** and **1. Numbered**, with the current one highlighted. Pick another and save to change the line's type. Numbered lines show **1.**, **2.**… in the pane and restart after any other line. Headings, quotes and code lines show no buttons and are never changed.
  - **Formatting survives.** WorkFlowy stores bold, italics and links as markup inside the text. The box shows only the words, and on saving, only the words you changed are replaced, so formatting around them stays. Words typed right after a bold word become bold, like in a normal editor. If a line's formatting can't be matched safely, the line is saved as plain text rather than risk garbling it.
  - Hover a line and click **<** to outdent it (offered on every line below the first level): it moves up one level and sits directly below its old parent. Lines that were under the old parent after it stay where they are. Outdenting a direct child of WB-Notes takes it out of the notes bullet and puts it on the day's page, and a todo moved there then shows on the board. If many lines have to be re-ordered to place it (more than 25), it asks first. In the item editor the opened item's own children can't be outdented. Undo puts the line back.
  - Hover a line and click **>** to indent it: it becomes the last child of the line above it and takes its own sub-bullets along. The first line in a group has no **>**, since there's nothing above it to indent under.
  - Hover a line and click **−** to delete it. It asks first, and anything under the line is deleted too (the confirmation says how many lines). The **−** is never offered on the notes bullet (WB-Notes) itself. Inside WB-Notes it only appears on lines that have nothing underneath, so a note with sub-bullets can't be removed in one click (delete its sub-bullets first). Deleting is permanent.
  - Hover a line and click **+** to add a new line under it (as its last child). The box stays open so you can add several in a row; press Enter to add and Esc to close. Above the box, **• Bullet / ☐ Task / 1. Numbered** choose what kind of line is added (remembered in this browser); starting the text with `[] `, `1. ` or `- ` picks the type for that line alone. **Pasting several lines** into that box adds them all at once, nested by their indent, keeping `1.` numbered lines (undo removes them).
- **Adding lines:** the Daily page has no separate add box. Use the page's own **+ Add a task or line** row at the bottom of the outline (or Enter on the last line). The ☐/•/1. button beside it picks the line type; lines go straight onto the day the page is showing, and a task there is a day task. **Paste a list** (several lines) and it goes in nested: two spaces (or a tab) per level, a leading `-` or `*` is dropped, and the indent is taken relative to the least-indented line.
  - **☑ Checklist** is a choice of the type button beside the add row (☐ task, • bullet, 1. numbered, ☑ checklist). Choose it, type the name and press Enter: the checklist is created and its first item line opens. A checklist is a bullet marked `!list` whose items are tasks; Enter on an item adds another task. Checklists show as ☑ on the page and the phone, and are left out of groups, counts and reminders.
  - There is no notes folder. Earlier versions had a notes bullet (`WB-Notes`), **Move notes in** and a rename pencil. All three are gone: old `WB-Notes` bullets are not converted, they keep showing their lines, and an empty one on a past day is removed quietly (only while the Notes switch is on).
  - If you rename the bullet directly in WorkFlowy, the board won't recognize it until you change the name here to match.

**Planning, moving and undoing** (**Plan day** is in the bar along the bottom, on the left, with the version number on the right. selecting starts from the select button in a card's hover bar; **Reports** is on the bottom row of the Daily page panel, under the add box)

- **Undo.** Moving a task, ticking or unticking it, deleting it, adding one, and every bulk action show a bar at the bottom with an **Undo** button (it stays for 10 seconds). **Ctrl+Z** (or **Cmd+Z**) undoes the latest one when you aren't typing in a box, and each press goes one step further back (up to 20). What Undo can and can't restore:
  - A moved task goes back to its old place in the day it came from.
  - A deleted task comes back in its old place with its note, its completed state and everything under it (up to about 300 lines, 12 levels deep), but as a **new copy** with new ids. Anything that pointed at the old one (links, mirrors) is not restored.
  - Not covered: deletes in the Daily page and item editor (their − buttons ask first and are permanent), tick boxes on group cards and sub-item checklists, and edits to text.
- **Selecting (the select button in a card's hover bar).** Hover a card and click the circle with a check, left of 📅 and ✕ (a group has it on its top edge) to select it and start selecting. While selecting, each card's checkbox (a group's fold arrow) shows a round marker instead, filled blue with a tick when picked. Click cards to pick several (they get a blue outline; clicking doesn't tick or edit them). A bar appears at the bottom: **Select all open**, **Move to…** (Today, Tomorrow, next Monday, or any date), **Complete**, **Delete** (asks first), and **Cancel** (or press Esc). A **group card** is picked as a whole (click anywhere on it except the fold arrow): moving it moves the bullet with its tasks, and deleting it deletes the bullet and everything under it. **Complete** skips groups (a group is a bullet, not a task) and says so; **Select all open** includes groups. Everything done from the bar can be undone in one step.
- **Move open tasks forward.** The **→ Today** button in the Past due panel opens a preview of those tasks. Untick any you want to leave, pick the date (it starts on today), and press **Move**. Plan day uses the same preview for **Send the rest to tomorrow…** and **Add all…**. It moves tasks that sit directly under a day. Tasks inside plain bullets (the Nested setting) stay where they are, so nothing leaves its bullet by surprise.
- **Date words in the Add task box.** End the text with a day and the task goes to that day instead of the column you typed in, for example `Call dentist fri`, `Pay rent in 3 days`, `Report 11/5`, `Party Nov 5th`, `Plan next week`. A grey hint under the box shows where it will go. It understands: `today`, `tomorrow` (`tmrw`), weekday names (`fri` is the next Friday coming up, `next fri` is the Friday of next week), `next week` (Monday), `in N days/weeks`, `M/D` and `M/D/YY`, and `Nov 5` / `5 Nov` (the next time that date comes round, or add a year). A trailing `on`, `by` or `due` is dropped (`Call mom on fri`). Text that's only a date word stays a normal task.
  - **A time after the day** sets a reminder: `Dentist fri 3pm`, `Call Bob tomorrow at 9:30am` or `Review 1/5 14:30` become `@3pm`, `@9:30am` and `@14:30` (1.6.21). So do **noon** and a time before the day: `Massage saturday at noon` and `Massage 12pm saturday` both become `@12pm` (1.6.53). A bare `at 3`, and `midnight`, stay in the text. A time without a day stays in the text, and so does everything when **Priority, estimate and reminder items** is off in Settings → Features. For a time block type `^3pm`.
  - **A repeat** (1.6.21): `Gym every monday`, `Stand-up every weekday 9am`, `Bins every other tuesday`, `Pay rent 1/1 every month x12`. It becomes the board's `!every` marker, on the first matching day. A repeat the board doesn't know (`every 1st monday`) is left as typed.
  - Priorities and estimates can follow: `Submit timesheet fri 3pm !p2 ~15m`.
  - **Shift+Enter** adds the text exactly as typed.
- **Plan day (📅 Plan day in the bottom bar).** Replaces the columns with one day in focus, today to start with. Left: that day's tasks as normal cards (tick, edit, move, delete, select), a count of open and done tasks, a meter against your **Plan day limit** (amber at the limit, red above it), or against your **Plan day hours** when you've set them, **Send the rest to tomorrow…**, and an Add task box. Right: **Bring in**, listing your past-due open tasks (as far back as the Past due range, at most 4 weeks) and the next three days' open tasks, each with a **+ Add** button that moves it to the day you're planning, and **Add all…** for the past-due list. Use ‹ › to plan another day. Click Plan day again to go back to the columns. Day pages that aren't loaded yet are fetched when you open it, so the first time takes a moment.
  - Plan day (and the day you're on) is remembered for the browser tab, so a reload brings you back to it instead of the board.
  - **Extra sources:** each node added under *Plan day sources* in Settings gets its own list (name and open count) on the Bring in side, below Past due. **+ Add** moves the task out of that node onto the planned day, and **Add all…** opens the same preview as Past due. Undo moves it back to the bottom of the node.
- **Reports ▸ Completed tasks (the Reports button, on the Daily page's bottom row).** Reports opens a small menu, and Completed tasks lists the tasks you finished, grouped by the **day you completed them** (not the day they sit on), newest first, with the time and where they live in your outline. Choose Today, Yesterday, This week, Last week, Last 7 days or Last 30 days. **Copy as text** puts a plain list on your clipboard for a stand-up or weekly review. It uses the same server copy of your outline as search, so it shows tasks anywhere in your outline, and **Refresh index** downloads a fresh copy (once a minute at most). Shows up to 1000 tasks.
- **Reports ▸ Saved filters.** Finds tasks anywhere in your outline by priority, date, estimate or words, and totals their estimated time. See "Saved filters" below.

**Search (🔍 Search nodes button in the header, or Ctrl+K)**
- Opens a search window over your **whole outline**. The search runs in `server.js`, not in the browser. The first time, the server downloads your outline through WorkFlowy's export (this can take a few seconds on a big outline) and keeps that one copy in its memory. Your browser only ever receives the 50 matches it asks for, and the item you open, never the whole outline.
- Every word you type must match, in any order. Put an exact phrase in "quotes", and put `-` in front of a word or phrase to leave matches out (for example `meeting -"weekly sync"`). Matches in the item's text are listed first, then the most recently changed.
- Results show 50 at a time, each with its path (the lines above it) and the match highlighted. Click **Show 50 more** at the bottom of the list to see the rest.
- **Filters:** *Include completed*, *Todos only*, and *Search notes* (the text under an item). They're remembered in your browser.
- Use the arrow keys and Enter, or click a result, to open it. Esc closes the window.
- The item opens in an **editor over the list**, inside the search window, so the Daily page in the sidebar stays as it was. Edit it like the Daily page: click the text to edit it in place (title and note), tick todos, **+** to add a child, **>** to indent, and **−** to delete a line. In this editor **−** only appears on lines with nothing underneath (so you delete a branch from its tips inward), and never on the opened item itself. Click **← Results** (or press Esc) to go back to the list with your search still in place. **Open in WorkFlowy ↗** jumps to the item in WorkFlowy, and **↻** in the editor's header downloads a fresh copy.
- The window's **Refresh index** button (and the **↻** in the item editor) downloads a fresh copy. WorkFlowy allows the export once a minute, so the server declines refreshes sooner than a minute apart (you'll see a note). The server also re-downloads on its own when the copy is more than 5 minutes old and you search.
- **Idle purge:** after 10 minutes without a search, the server throws its copy away, so nothing sits in memory while you aren't using search. The next search downloads it again (a few seconds). Change the time with `IDLE_PURGE_MINUTES` (`0` keeps it until the server stops).
- Edits made through the board or the item editor are applied to the server's copy as they happen, so they're searchable straight away.

**Update notice**
- The version label at the bottom right of the sidebar shows **⬆ vX.Y.Z available** (a link to the GitHub page) when GitHub has a newer version than the one you're running. To update, download the new `server.js` and `index.html`, replace yours, and restart.
- The server makes the check (at most once every 6 hours, only reading the version number) and stays quiet if it's offline. Turn it off with `UPDATE_CHECK=0`.

### Priorities, time estimates and saved filters

Like reminder times, priorities and estimates are short markers in the task's own text, so they travel with the task in WorkFlowy and nothing extra is stored.

**Priorities**

| Marker | Priority | Card edge and badge |
|--------|----------|---------------------|
| `!p1` | Urgent | Red, **P1** |
| `!p2` | High | Orange, **P2** |
| `!p3` | Medium | Blue, **P3** |
| (none) | Normal | None |
| `!p4` | Low | Grey, **P4** |

- **Set one** by typing the marker anywhere in the task (`Call the bank !p1`), or by right-clicking a card and clicking **P1**–**P4** in the **Priority** row. Click the highlighted one again, or **✕**, to remove it. The toast has Undo.
- **On the card:** a priority shows as a coloured left edge and a **P1**–**P4** badge. The marker (`!p1`) is hidden while you aren't editing, and it comes back when you click into the card (1.4.0). In 1.3.9 and earlier it stayed visible on cards you type in.
- **Elsewhere (1.3.9):** Panes, the Daily page and the item window show the same edge and badges. While you type in a line the markers stay in the text. A Panes card with a card colour keeps its colour stripe; its priority shows as the badge. The phone page shows the edge and badges on every task, and has its own **Sort by priority** in ⋯ > Settings (shared with your other devices when settings sharing is on).
- **Order:** with **Sort by priority** on (Settings > Week board, on by default), each day lists urgent first and low last. Tasks without markers keep their outline order, so nothing moves until you use them.

**Time estimates**

- **Set one** by typing `~15m`, `~45m`, `~1h`, `~1h30m` or `~1.5h` in the task, or by right-clicking a card and picking from the **Estimate** row (15m to 3h, or **✕** to remove it). The toast has Undo.
- **Day totals:** each day's header adds up the estimates of its open tasks, for example "4 open · 2h 15m". Hover over the time to see how many open tasks have no estimate.
- **Plan day:** set **Plan day hours** (Settings > Plan day) and the Plan day meter compares the estimated time with the hours you have, instead of counting tasks.
- **Add task box:** markers can follow the date words, so `Call Bob fri !p1 ~30m` adds "Call Bob !p1 ~30m" to Friday.
- Push reminders leave the markers out of the message.

**Saved filters (Reports ▸ Saved filters)**

The window lists tasks from your whole outline that match a filter, most urgent first, then by date. Each row shows the task's priority, estimate, day and where it sits in your outline, and the footer totals the estimated time.
- Tick a task to complete it.
- Click its name to open it in the item window.
- **↗** opens it in WorkFlowy.
- **Copy as text** puts the list on your clipboard.

Pick a saved filter from the list, or type one and press **Enter**. **?** shows what you can type:

| Type | Finds |
|------|-------|
| `call dentist` | Tasks containing every word, in the name or the note. `"exact phrase"` keeps words together; `-word` leaves matches out. |
| `#work`, `@alex` | Tags and people, as whole words (`#work` doesn't match `#workshop`). |
| `p:1`, `p:1-2`, `p:none`, `p:any` | By priority. |
| `due:today`, `due:tomorrow`, `due:week`, `due:nextweek`, `due:lastweek` | By the task's date: a WorkFlowy date inside the task if it has one, otherwise the calendar day it sits on. Weeks follow your week-start setting. |
| `due:overdue` | Open tasks on the last 60 days. |
| `due:7d`, `due:2026-11-04`, `due:2026-11-01..2026-11-15` | The next 7 days, one date, or a range (up to 120 days). |
| `due:none`, `due:any` | No date at all (not on a calendar day and no WorkFlowy date inside), or any date. |
| `est:none`, `est:any`, `est:<30m`, `est:>=1h` | By time estimate. |
| `is:done`, `is:any`, `is:all` | Completed tasks, open and completed, or bullets as well as tasks. Open tasks only is the default. |
| `-p:1`, `-due:week`, `-est:<30m`, `-is:done` | A minus leaves those tasks out. Tasks without a priority, date or estimate stay in. |
| `under:"Project Alpha"`, `-under:Archive` | Tasks with (or without) that text in any line above them. |

Combine them freely, for example `p:1-2 due:week #work` or `due:week est:none`.
- **Save…** stores the current filter under a name.
- **Delete** removes the chosen one.
- Saved filters are kept in your browser, and shared when **Share these settings between browsers** is on.
- Four starters are included: Urgent and high, Overdue, This week, and This week with no estimate.

**Limits and how it works**
- Filters read the same in-memory copy of your outline as Search. **Refresh index** downloads a fresh copy, at most once a minute.
- A filter can hold up to 50 words, and up to 500 results are listed (the count and total time cover them all).
- A task's date is a WorkFlowy date inside it (the first one, with or without a time) if it has one; otherwise it is the calendar day it sits on (1.3.9).
- To know which day a task sits on, the server asks WorkFlowy once for each month it needs and remembers the answer. It then reads each day page's date from WorkFlowy's own date tag in its name. If a month's day names can't be read, it asks about each day instead, which is slower the first time.

### Time blocking

Plan a day by the hour. Like priorities, the start time is a short marker in the task's own text, so it travels with the task in WorkFlowy and nothing extra is stored.

- **Set a time:** type `^9am`, `^9:30am`, `^2pm` or `^14:00` in a task, right-click the card and choose **Time block…** (it opens the panel on that day), then drag the task onto the timeline, or click a placed block to change its time. The length is the task's `~` estimate; with none, it is 30 minutes.
- **On the cards:** every day shows a blue badge with the time and length ("3 PM · 1h"), the badge is a green **▶ NOW** on today while the clock is inside the block, and a yellow **⚠** warns when two blocks overlap. Blocked tasks stay in time order. They have no grip: change that order in the panel, which rewrites the `^time`. Another card can be dropped between two of them and stays there. The badge sits in the card's lower right.
- **The panel:** the clock icon at the right end of today's icon row (beside Add task and Note) opens it. The top lists the day's **Unscheduled** tasks. Below is a timeline in half-hour steps (8 AM to 6 PM, stretching for tasks outside those hours). Drag an unscheduled task onto a time; if it has no estimate it asks how long (Cancel schedules nothing). Drag a placed block to move it, press its **✕** to take it off the schedule, and drag its bottom edge to change its length in 15-minute steps.
- **Save and Cancel:** nothing you do in the panel is written to WorkFlowy until you press **Save**. Dragging a task, resizing or editing a block, dropping a quick block, adding a block and leaving a planned block out all show on the timeline with a dashed outline, and the footer says "Not saved to WorkFlowy yet". **Save** lists exactly what it will write ("Change “Report”: no time → 3 PM", "Add 12 PM “Lunch” (1h) from your template") and asks you to confirm. **Cancel** throws every change away. Changing day or closing the panel with unsaved changes asks first.
- **Any day:** the ‹ › arrows, the date box and **Today** at the top of the panel change the day, and the weekday is shown beside the date.
- **Edit a block:** click it for a small editor with the start, the length and a **Description**, which is the task's WorkFlowy note. **Save**, **Unschedule** or **Cancel**; Undo works. Saving only the description leaves the time alone.
- **Quick blocks:** **Meeting** (30m), **Lunch** (1h) and **Appointment** (1h) sit above the timeline. Drag one onto a time and it asks how long, then stages a task such as `Lunch ^12:00 ~45m` on that day (written when you press **Save**). **+ New** adds your own (a name and a usual length), and **✕** on a chip removes it. The list is kept on the server with the Day template, so every browser shows the same one.
- **Day template and planned blocks:** each weekday can have standard blocks (**Edit template…** has a tab per weekday with time, length, name and **Copy Wed to Mon–Fri**). On today and later days the panel shows that weekday's template blocks faded and labelled "Planned:", unless the day already has a block with the same start and name. They are only shown: nothing exists in WorkFlowy until you press **Save**. **✕** on a planned block leaves it out of that date only (remembered). Click a planned block to change it for that day; the editor has a **Change my Wed template too** box when you want the change to stay. **+ New block** adds a block to the day, with a box to add it to the weekday's template too. **Show my template on every day** (in the Day template foldout) turns the faded blocks off or on; it is on by default and is saved on the server, so every browser agrees. **Save Nov 9–15 to WorkFlowy** writes the whole week's planned blocks in one go after asking. Blocks created from the template carry a hidden `!blk` tag and are marked done once their time has passed; they are left out of **Past due** and **Upcoming**, and any left open on a past day are ticked off quietly when Past due loads.
- **Done blocks:** a checked-off block stays on the timeline, greyed with a ✓ (it can't be moved), and drops out of the day's open total.
- **Not covered yet:** blocks don't send reminders (use `@2:30pm` for that), and the right-click **Time block…** is on the week board's cards only, not in Panes.

### Calendar (optional)

1. In Google Calendar, open the calendar's settings and copy **Secret address in iCal format** (a link ending `basic.ics`).
2. On the board, **Settings > Calendar**, paste it, give it a name and press **Add**. A bad address is reported straight away.
3. Open the time panel or the week: meetings show in the timeline and as banners, with a free-time row on each day. On the phone, the agenda card appears under the day's notes.

It is read-only. Anyone holding the secret address can read the calendar, so do not share it; resetting it in Google cancels the old one. Free time counts only the hours you choose (desktop **Settings > Calendar** or phone **Settings**; one setting, shared by both), and only meetings that show you as busy.

### Feature switches

Some features put things into WorkFlowy: markers in a task's text, tasks, bullets. **Settings → Features** switches them off one group at a time:

| Switch | Covers |
|--------|--------|
| **Time blocking** | The panel and today's clock button, `^9am` times written by the panel or drag, quick blocks, the Day template (planned blocks, **Save**, `!blk`) and the automatic ticking of finished template blocks |
| **Repeating tasks** | The server making the next copy of an `!every` task, even with the board closed, and the **Repeat…** menu item |
| **Notes bullets** | Writing `!alld` all-day notes and `!list` checklists (the all-day note icon, the ☑ Checklist choice, the Order… menu, and the same on the phone page), and the quiet removal of empty old `WB-Notes` bullets on past days |
| **Priority, estimate and reminder items** | The menu items and buttons that write `!p1`, `~30m` and `@2:30pm` |

**Time blocking templates** (in **Settings → Features**, under the Time blocking switch) is separate from the panel, which only shows your template until you press Save. Turn on **Add my template to the coming week automatically**, pick **Friday** or **Monday** and a time, and the server writes the Day template's blocks into WorkFlowy at that time. Friday adds **next week**; Monday adds **the week you're in**. **Weeks to add** (1 by default, up to 4) adds the weeks after that. It skips blocks already on a day and planned blocks you left out of a date, and it tags what it makes `!blk` like the panel does. It only runs while the server is running: if the server was off at the chosen time it catches up when it starts, and it never adds the same week twice. Saving a new schedule never fires for a time that has already passed. It is off until you turn it on, and **Time blocking** has to be on (the controls are greyed out when it is off).

A feature that is off stays visible but greyed out, with "· off in Settings" in menus and a hint on hover. Nothing already in WorkFlowy is changed or removed, existing markers still show, and you can still type a marker yourself. The switches are kept on the server, so every browser and the phone page follow them. They are saved in `weekboard-features.json` next to `server.js` (set `FEATURES_STATE` for another place). `RECURRING=0` on the server still overrides the repeating switch.

### Sharing templates across machines

If you use local mode on more than one computer (e.g. a desktop and a laptop), each machine keeps its own day templates and quick blocks. **Sync templates via WorkFlowy** lets every machine read and write the same templates through a dedicated WorkFlowy node, so a change on one machine shows up on all the others.

**Setup**

1. In WorkFlowy, create a node to hold the config — for example `#weekboard-config`. It can be anywhere in your tree; the board only touches children it creates inside it.
2. On the first machine, open **Settings → Features → Sync templates via WorkFlowy**.
3. In **This server's name**, give the machine a recognisable label (it defaults to the hostname). The name is stored in the WorkFlowy config node so you can tell which machines are using it.
4. Paste the WorkFlowy link or node ID into **WorkFlowy link or node id** and press **Set**.
   - If this machine already has templates, they are pushed to the config node (first-machine setup).
   - If the config node already has templates from another machine and this machine's differ, a side-by-side comparison shows both sets so you can choose **Use shared** (pull the shared ones) or **Use mine** (push yours). **Decide later** defers the choice until the next time you open the time-blocking panel.

On a second (or third) machine, repeat steps 2–4 with the same node link. The machine sees the shared templates and, if its own differ, shows the same comparison.

**How sync works**

- **Pull:** templates are read from WorkFlowy each time you open the time-blocking panel. If the remote templates differ from local, the comparison appears.
- **Push:** when you change a template or quick block, the update is written back to the WorkFlowy node (debounced, about a second after the last change).
- **Server registry:** a `servers` child in the config node tracks each machine's name and last-sync time.
- **Conflict resolution:** when remote and local templates disagree, the side-by-side modal lets you pick one set or defer. Deferred decisions re-appear next time the panel opens.

**Clearing sync**

Press **Clear** in the sync settings to disconnect this machine. Its local templates stay as they are; the shared config node is not changed.

### Repeating tasks

Type the repeat in the Add task box (`Gym every monday`), add `!every …` to a task, or right-click a card and choose **Repeat…** (1.3.9: the card no longer has a separate 🔁 button). The marker stays in the task's text in WorkFlowy. The board shows it as a 🔁 badge, and as text only while you type in the card:

| Write | Meaning |
|-------|---------|
| `!every day` · `!every 3 days` | every day · every 3 days |
| `!every weekdays` | Monday to Friday |
| `!every week` · `!every 2 weeks` | same weekday, every week or two |
| `!every mon,wed,fri` | the chosen weekdays |
| `!every month` · `!every month-end` | same date each month (the last day when the month is shorter) · the last day of each month |
| `!every year` | same date each year |

End it with `until 2027-06-30` or `x10` (10 times in all, counting this one), for example `Pay rent !every month x12`.

- The server looks at the pages from a week back to today every 10 minutes and, for each repeating task, makes the next copy on the next date after its due date (the date tag if it has one, otherwise the page it sits on). If that date has passed, it picks the next one still ahead. The copy keeps the note and a date tag's time, and carries the marker with its counter reduced, so the chain goes on by itself.
- A task is copied once. Completing it, or deleting the future copy, does not make another. Sub-items are not copied.
- The server must be running (it does this even with the board closed). Set `RECURRING=0` to switch it off, and `RECURRING_STATE` to a permanent file path (default: the system temp folder) so a restart cannot make copies twice.

### Reminders

A task becomes a reminder in either of two ways:

- **WorkFlowy's own date tag with a time.** In WorkFlowy type `!!` or `/date` and add a time, for example *Wed, Oct 28, 2026 at 2:30pm*. The reminder fires at that date and time, wherever the task sits. A date with no time is not a reminder.
- **A time in the task text.** Write `Call dentist @2:30pm`, `Stand-up @9:15` or `Pay rent @17:00`. The reminder is for the day page the task sits on. You can also right-click a card, choose **Set a reminder…** and pick a time, or **In 30 min** / **In 1 hour**; the board writes the `@time` for you. The popup ends with **Save alerts** (save the early alerts without changing the time), **Remove** (when the task has a time) and **Cancel**.

The time stays in the task in WorkFlowy, so the board stores nothing extra. If part of the task is encrypted (see "Encryption"), keep the `@time` outside the encrypted part so the reminder still works; popups and push messages show the encrypted part as 🔒. A card with a reminder shows a **🔔 2:30 PM** badge (with the date if it differs from the page). For `@time` reminders the badge replaces the `@` text, and clicking it changes or removes the time. A date tag's time is changed in WorkFlowy.

**Popup and browser notification (in the board)**

- When the time arrives, a popup appears at the top right with **✓ Complete**, a **Snooze…** menu (5, 10, 15, 20, 30, 45 or 60 minutes) and **Dismiss**. It works while the board is open in a tab, whichever week you're looking at, and only for open tasks.
- In **Settings → Reminders** you can turn the popups off, and press **Turn on** to also get a system notification (the browser asks permission once). Browsers only allow system notifications on `https://` addresses and on `localhost`.

**Push to your phone (board closed)**

The server sends a push at the task's time even when no browser is open. Set up one of these services, restart the server, then open **Settings → Reminders**: it shows whether push is on, and **Send a test** sends a test message.

*Option A: ntfy (free, easiest)*

1. Install the ntfy app on your phone (App Store or Google Play/F-Droid). Allow notifications for it when asked (needed on iOS).
2. In the app tap **+** and subscribe to a topic. Pick a long random name nobody could guess, such as `weekboard-k7q2x9m4zr81`. Leave the server as the default (ntfy.sh). **ntfy.sh topics are public, not private webhooks:** there is no sign-in, so anyone who knows or guesses the topic name can subscribe and read every reminder, including the task text. Treat the name like a password and never post it anywhere. For real privacy, reserve the topic with an ntfy account and set `NTFY_TOKEN`, or run your own ntfy server and set `NTFY_URL`.
3. Give the same name to the server as `NTFY_TOPIC`:
   - **Localhost:** `DEPLOY_MODE=local NTFY_TOPIC=weekboard-k7q2x9m4zr81 WORKFLOWY_API_KEY=... node server.js` (on Windows set the variables first, as in Option 1).
   - **Your own server:** add `NTFY_TOPIC=...` and `REMINDER_TZ=America/New_York` to `/etc/weekboard.env`, then `sudo systemctl restart weekboard`.
   - **Fly.io:** `fly secrets set NTFY_TOPIC=weekboard-k7q2x9m4zr81`, and add `REMINDER_TZ = "America/New_York"` under `[env]` in `fly.toml`, then `fly deploy`.
4. Open **Settings → Reminders**, check it says "On through ntfy", and press **Send a test**. The phone should buzz within a few seconds.

*Option B: Pushover (paid, polished)*

1. Create an account at pushover.net and install the Pushover app on your phone. There is a 30-day free trial, then a one-time fee of about $5 per platform.
2. Copy your **User Key** from the top of the Pushover dashboard. This is `PUSHOVER_USER`.
3. Open pushover.net/apps/build and create an application named "Week Board". Its API token is `PUSHOVER_TOKEN`.
4. Set both variables the same way as in Option A step 3 (environment, env file, or `fly secrets set PUSHOVER_TOKEN=... PUSHOVER_USER=...`) and restart.
5. In **Settings → Reminders** check it says "On through Pushover" and press **Send a test**.

You can set up both services; each reminder is then sent through both.

*Two optional extras*

- **Keep reminders off ntfy.sh:** run your own ntfy server and set `NTFY_URL` to its address (and `NTFY_TOKEN` if it needs a login). Reminder text then never goes through ntfy.sh.
- **Skip nested tasks for push:** set `REMINDER_NESTED=0` so push reminders ignore tasks nested under a bullet. This saves one WorkFlowy request per bullet every 3 minutes. Popups in the board are not affected.

**What the server watches and when it sends**

- Today's tasks, including tasks nested under a bullet, and the tasks directly on the next 7 days' pages, re-read every 3 minutes. A reminder you add less than 3 minutes ahead can be a little late. A date-tagged task fires on its tagged day anywhere in that range; an `@time` task waits for its own day's page.
- Push is sent up to 15 minutes late if the server was down, and is not sent twice. The list of what was already sent is kept in `REMINDER_STATE` (default: a file in the system temp folder).
- The server only polls WorkFlowy for reminders when push is set up, or when the board has been open in the last 10 minutes.

**Where it works**

| | Popup | Browser notification | Push |
|---|---|---|---|
| Localhost | Yes, while the board is open | Yes | Only while the server is running and your computer is awake |
| Your own server | Yes | Yes (needs `https://`) | Yes, always |
| Fly.io | Yes | Yes | Yes, always |

Set `REMINDER_TZ` on your own server and on Fly, because they run in UTC.

**If the test fails**

- *"No push service is set up":* the server didn't see the variable. Check you restarted it, and on Fly that you used `fly secrets` and redeployed.
- *An error from ntfy or Pushover:* the topic, token or user key is mistyped.
- *The test works but real reminders come at the wrong time:* `REMINDER_TZ` isn't set on a VPS or Fly server.

## Using it on a phone or tablet

The board is a web page, so a phone only needs to reach the server in its browser.

- **Hosted (Option 3, Fly.io):** open your `https://…fly.dev` address on the phone and sign in. This works anywhere, and is the simplest way to install it to the home screen.
- **Your own computer plus Tailscale (a Mac, say):** install Tailscale on the computer and on the phone or tablet (same account), turn on **HTTPS Certificates** in the Tailscale admin console (DNS page), then start the board as a private remote board and let Tailscale put HTTPS in front of it:
  ```
  DEPLOY_MODE=vps WORKFLOWY_API_KEY=your_key BOARD_PASSWORD=a-long-password-12+ PUBLIC_URL=https://your-mac.your-tailnet.ts.net ASSUME_HTTPS=1 node server.js
  tailscale serve --bg 3000
  ```
  Use your computer's real Tailscale name in `PUBLIC_URL` (shown in the Tailscale app, ending in `.ts.net`), open that address on the phone or tablet, and sign in with the board password. Only your own devices can reach it, and the computer must be on. `ASSUME_HTTPS=1` tells the board that the proxy on this same computer is already speaking HTTPS; it is ignored if the board listens on anything but this computer.
- **Home Wi-Fi without Tailscale:** the plain `local` mode only answers on this computer, so another device on your Wi-Fi can't use it. Use the Tailscale option above.

Phones open the phone page (`/m`); tablets 820px wide or narrower do too, while wider tablets (landscape) get the desktop board. Use **⋯ > Open the desktop page** on the phone page to switch.

**On the phone page: without a connection**

- **What you can read.** Four weeks, the Inbox, Pages, Checklists, and any line you opened before (the 500 read last). The page shows when that copy was saved. The last 8 documents opened in Document view are there too, to read only, and the ones with **⋯ > Keep offline**. **Search** looks in what is saved on the phone. The calendar needs a connection.
- **What you can change.** Turn on **⋯ > Settings > Make changes offline** on each phone. Changes wait on the phone and are sent when it is back online. Deleting a line needs a connection, unless you added it offline.
- **Changed elsewhere meanwhile?** You are asked before anything is written over. **Not now** keeps your changes waiting; tap the line at the top to choose later.
- **On the phone only.** The copy stays in this browser. Encrypted text stays encrypted, and **Sign out** removes it.

**On the phone page (1.5.9.1): Reorder a day**

- **Long-press to reorder.** On the day view, press a task for about half a second, then drag it up or down. A line shows where it will land, and the board vibrates once when it lifts, if the phone allows that. Let go to save. The order is the same one the desktop grip saves.
- **What does not lift.** A time-blocked task, a priority pin while **Sort by priority** is on, and a task inside a group stay put. Press the group title to move the group as one row. The checkbox and ⋯ do not start a drag. Moving your finger before the half-second is up scrolls the list instead.
- **Between time blocks.** A task that does lift can be dropped between two time-blocked tasks. The timed tasks stay in clock order.
- **Priority pins above time blocks.** In **⋯ > Settings**, under **Sort by priority**. Off by default. On, untimed priority tasks sit above the clock. A task with a time stays at that time.
- **Other gestures.** A sideways swipe still changes the day. Tap a task, or ⋯, and **Move or copy to…** still moves it to another day, time block included. Zoom, Inbox, Past due, Upcoming and Pages do not reorder this way.

**On the phone page (1.5.3): Time blocks and hiding estimates**

- **Time block a task.** Tap a task's **⋯** and choose **🕐 Time block…** (**🕐 Change time block…** when it has one). Pick a start time and a length (15 minutes to 8 hours); the sheet shows when it ends. On today it starts at the next half hour, on other days at 9:00. **Save** writes the same markers as the desktop panel: the start time (`^10:30am`) and, when you change the length, the task's estimate (`~1h`). The block then shows on the desktop board's timeline and as a badge on the phone. A task without an estimate is a 30-minute block. **Remove time block** takes off the start time and keeps the estimate. Undo works as for other changes, and bold or other formatting in the task is kept.
- **Time block badges.** A blocked task shows the desktop's badge at the right of its first line (a long title wraps underneath it), so most blocked tasks take a single line: **blue** with the time and length ("3:00 PM · 1h 30m"; just the time when the task has no estimate), **green ▶ NOW** while today's block is running (it follows the clock without reloading), **yellow ⚠** with the time when it overlaps another open block on the same day (tasks inside groups count), and faded once the task is done. Other chips (priority, estimate, reminder, repeat) stay on the line below.
- **Hide estimates.** **⋯ > Settings > Hide estimates** leaves the ⏱ estimate chip off tasks. A time block's badge still shows its length. With **Share settings across my devices** on, your other devices get the same choice.
- **Switched off on the board?** When **Settings > Writing features > Time blocking** is off on the desktop board, the phone's task menu has no Time block item.

**On the phone page (1.5.3): Encrypting words in a note**

- **The header.** **‹ Notes** (top left) goes back to the list; the note is saved as you type, so there is nothing to confirm. A grey lock before the title marks a note with encrypted text. It's only a marker, and the same lock shows in the notes list. The button on the right says what it will do: **Unlock**, **Encrypt** (greyed until you select words) or **Decrypt**.
- **Encrypt.** Select the words and tap **Encrypt**. The first time, it asks for your Encryption passphrase. If there's encrypted text it can check the passphrase against, you type it once; otherwise you type it twice so a typo can't lock words away. The words then show as `⟦7788⟧` and are encrypted when the note saves, a second after you stop typing. WorkFlowy only gets the `wbenc1.…` text, and the desktop board and the add-on read it with the same passphrase. On a phone, the system's Copy / Paste bar appears when you select; tap **Encrypt** in the header, not in that bar.
- **A locked note.** Encrypted text you can't read shows as `‹secret›` (`‹secret 1›`, `‹secret 2›` … when there are several), and the note is read-only. Tap **Unlock** and enter the passphrase (or unlock first with **⋯ > Unlock encryption…** on the main page). A note that is all encrypted shows "This note is encrypted" with an **Unlock** button in the middle. In the list, its preview reads "Encrypted note".
- **Edit an unlocked note.** Each encrypted part shows as ⟦readable⟧ text that you can change. A part you leave alone keeps its old encrypted text.
- **Decrypt.** Put the cursor inside a ⟦part⟧ and tap **Decrypt**; the words are saved as plain text.
- **Locking.** The note's **⋯ > Lock encryption**, the main page's **⋯ > Lock encryption**, a reload or five minutes away forgets the passphrase. An open note is saved encrypted first and then shown locked. Closing a note doesn't lock anything. If a ⟦ or ⟧ is left without its partner, the note isn't saved and the status line says why, so readable text never reaches WorkFlowy by mistake.
- **Not covered:** a note's title, and tasks or other lines on the phone, still can't be encrypted. Use the desktop board for those.

**On the phone page: copying text and opening links (1.6.43)**

- **Copy a line:** tap its **⋯**, then **📋 Copy text**. An all-day note has the button in its editor.
- **Copy a whole list:** **📋 Copy with items** in the **⋯** of a checklist, group or section copies the title and the lines right under it, with ☐ or ☑ before a task.
- **Move or copy to…:** **→ Move or copy to…** in the **⋯** of a task, group, section, checklist or opened line lists the next days (or any date), the Inbox, Checklists, a group, the documents you opened last in Document view, and a search for any other line. **Move** takes everything inside along, with notes, links and mirrors. **Copy** leaves the original where it is; a repeat isn't copied, nor are tables, attached files, or more than 300 lines or 12 levels. **Undo** takes either back.
- **To Checklists:** a checklist on a day moves there, and **Keep showing it on…** leaves it on its day too. A group can become a new checklist; its plain bullets can become tasks, so every line has a tick box. A single task or line goes into the checklist you choose.
- **Copy a page:** open it, then **⋯ > Copy page text**.
- **Open a web address:** tap it. Tapping the rest of the line opens its menu as before. In a page, put the cursor in the address and tap **Open link ↗**, or use **⋯ > Links on this page…**.
- **Encrypted text** is only copied while it is unlocked, and is copied readable.

**On the phone page: Pages**

- **Set it up:** open **⋯ > Settings > Pages location** and paste a WorkFlowy node link (or its id). Pages live as children of that node. **Remove** clears it. With **Share settings across my devices** on, your other devices get the same location.
- **Use it:** the **📝 Pages** button appears under Past due / Upcoming / Inbox, with the number of pages. **＋ New page** starts a page titled "Page · Thu, Nov 5". Tap the title to rename it, and type in the page below; it saves a second after you stop, and again when you leave the page. **‹ Pages** closes it, and an untouched new page is discarded. **⋯ > Delete page** asks first and can't be undone.
- **Good to know:** the title is plain text (bold or links in an old title are dropped when you rename), and a note with encrypted text opens read-only until you unlock it (see "Encrypting words in a note" above). This is separate from the day's **All-day notes** below.

**On the phone page: Checklists**

- **Set it up:** open **⋯ > Settings > Checklists location** and paste a WorkFlowy node link (or its id). Checklists live as children of that node. **Remove** clears it. With **Share settings across my devices** on, your other phones get the same location. That needs this `server.js`.
- **Use it:** **☑ Checklists** is on the line under Past due, Upcoming and the Inbox, beside **📝 Pages**, with the number of lists that still have an open item. **＋ New checklist** asks for a name and opens the list. Tap a row to check items, add one, or edit it. **⋯** renames or deletes the list, and **Show on a day…** puts the same list on one day. The day shows **☑ Name 2/5 ›**. **Not on a day** clears that. The list stays in Checklists either way.
- **On the day:** all-day notes come first. With **Priority pins above time blocks** on, untimed `!p1`–`!p4` come next, then the checklists, then time blocks, then the other tasks. With it off, the checklists follow the notes and the time blocks stay above the other tasks. A task that has a time stays in the time blocks. A checklist that was already a bullet on a day stays on that day. The old **☑ Checklist** button under the notes is gone. **📝 All-day note** is in the header **⋯**, next to **＋ Add group…**, and only on a day. The notes stay in the amber band.

**On the phone page (1.3.7):**

- **All-day notes.** Each day shows its notes in a box above the tasks. A note is a plain bullet on the day marked `!alld` (hidden; `!alld1` to `!alld9` set the order, lowest first). Lines under an old `WB-Notes` bullet show after them. Tap a note to edit, reorder (**Order** select) or delete it, tap **+ All-day note**, or tap **☑ Checklist** to add a `!list` checklist. A checklist shows in the box as a row with ☑, its done count ("2/5") and a › that opens it.
- **Early alerts.** The reminder sheet has **1 hour / 1 day / 1 week** checkboxes (`!1h`, `!1d`, `!1w`), plus **Save early alerts only**. A task without a time counts as 9:00 am. Removing the reminder removes its early alerts.
- **Repeat.** **🔁 Repeat…** in a task's menu opens the same choices as the desktop (every day, weekdays, week, 2 weeks, chosen weekdays, month, last day of the month, year, with an optional end date or number of times). The server makes the next copy, so it must be running.
- **Tags and people.** `#tag` and `@person` are grey and underlined; a tap opens **Search**, which is also in **⋯ > 🔍 Search…**. Tap a result to open it.
- Still desktop only: tables and the weekend column. The Sunday start is **Settings > Week length > 7 days (Sun–Sat)**.

## Markdown notes (optional add-on)

The included **markdown** add-on (`addons/markdown/`) makes pages Markdown-aware, on the desktop **Pages** window and in the **phone's page editor**. The text stays plain: the add-on only helps you type Markdown and shows a preview. Delete the folder, or turn it off under **Settings > Markdown**, and pages are as before.

- **Format bar.** Above the note: **B** bold, *I* italic, code, **Link**, **H** (press again for a smaller heading, then none), bulleted list, numbered list, task list (`- [ ]`), quote, code block and horizontal rule. Lists, tasks, quote and heading apply to every line you've selected, and press again to take them off. On the desktop, Ctrl/Cmd+B, Ctrl/Cmd+I and Ctrl/Cmd+K do bold, italic and link. Bold and the other buttons use the browser's typing, so Undo works. On the phone, the bar sits under the header and scrolls sideways.
- **Preview.** The **Preview** button at the end of the bar shows the note formatted; **Edit** brings the text back. Notes open in Edit (a new note always does); **Settings > Markdown > Open notes in** can open existing notes in Preview. The preview is read-only, including task checkboxes. A line break in a note stays a line break.
- **Supported:** headings (`#` to `######`), `**bold**`, `*italic*`, `` `code` ``, fenced code blocks, `[links](https://…)` and plain `https://` addresses, `>` quotes, `-` / `*` / `1.` lists (nested by indent), `- [ ]` / `- [x]` tasks and `---` rules. Images are not shown. Only `http`, `https` and `mailto` links are made (they open in a new tab); anything else shows as plain text. The preview is built without HTML, so a note can't run anything.
- **With encryption.** Text inside `⟦ ⟧` is shown as it is (highlighted) and never read as Markdown. The format bar leaves it alone: a selection that reaches into an encrypted part grows to cover all of it, and a cursor inside one gets a message. When a note locks (Lock, the idle lock, closing) the preview is cleared and shows the locked text.
- **Plain notes list.** With **Plain notes list** on (default), the one-line previews leave out `#`, `**`, `-`, link addresses and fences. Only the display changes.
- **Settings (desktop: Settings > Markdown).** Markdown in notes (on / off), Open notes in (Edit / Preview), Format bar, Keyboard shortcuts, Plain notes list. They are saved by the server in `markdown-settings.json` next to `server.js` (`MARKDOWN_SETTINGS_FILE` moves it), so the desktop and the phone use the same ones. The phone has no settings tab for add-ons; it reads them when a note opens and when the page comes back to the front, so a change shows on the phone the next time it opens a note. Until the settings arrive the add-on is off, so a page never flashes a bar that you've switched off.
- **Install.** Copy `addons/markdown/` next to `server.js` (with board 1.5.4 or newer) and restart. Details are in `addons/markdown/README.md`.

## Encryption (optional crypt add-on)

WorkFlowy can read what you store in it, so the included **crypt** add-on lets you encrypt the sensitive parts of a name or note *before* it goes into WorkFlowy. WorkFlowy then holds unreadable `wbenc1.…` text, and only someone with your passphrase can read it. Everything is done in your browser with AES-256-GCM; the passphrase is never saved, never sent to the board's server and never sent to WorkFlowy.

- **In the item editor:** select words and press the **🔒 Encrypt** button (or Alt+Shift+E (or Ctrl+Shift+E)), or press it with nothing selected to protect the whole name (`@times`, `#tags` and `@mentions` stay readable, so reminders still work). While you are unlocked, encrypted parts show as `⟦readable⟧` and are encrypted again when you save. The button is **🔓 Unlock** when a line holds encrypted text and you are locked.
- **Unlock once for the session:** click the **🔒** in the header, type your passphrase and press Enter. The button turns into a green **🔓 Unlocked**. The first time you choose the passphrase (typed twice, with a strength hint); after that one entry is enough, because a small check value is kept in the browser. It locks again after 5 idle minutes (changeable), when you hide the tab, or when you press **Lock now**.
- **Panel:** the green button opens a panel that encrypts and decrypts any text (this is also how you put encrypted text into a note), locks, and has **Change passphrase…**, which re-encrypts everything already in your outline with a new passphrase after showing you the counts.
- **Settings > Encryption:** **Enable encryption** (master switch: off hides the header padlock and leaves editors alone), **Encrypt inside the item editor**, and, when that is off, **Show `<<secret>>` instead of the long encrypted text**.
- **Command line:** `node addons/crypt/cli.js enc "text"` and `dec` work without the board.
- **What it doesn't hide:** the rest of a name, tags, dates, structure and any unencrypted notes stay readable, and WorkFlowy can still see roughly how long each secret is. Search can't see inside encrypted text. A lost passphrase can't be recovered.

Full details, the safety rules and the token format are in `addons/crypt/README.md`.

## AI Assistant (optional add-on, beta)

The included **assistant** add-on (`addons/assistant/`) adds a chat panel to the desktop board. Ask about your tasks in plain language ("What's on my plate today?", "Am I overbooked this week?", "What are my urgent tasks?"), or have it add tasks and groups, tick, move or rename items, set reminders, **time blocks, estimates and priorities** ("block 2 hours tomorrow at 10 for the budget"), add all-day notes, **read and add to your Notes**, and change what the board shows ("show next week"). It is desktop-only unless the server is started with `AI_PHONE=1`; then the phone has it in **⋯ > ✨ Assistant…**. **Nothing in WorkFlowy changes until you approve it** on a card, and applied changes can be undone from the board's toast. Answers appear as they're written, and a **Stop** button cancels one mid-way. With Anthropic, prompt caching keeps the cost of follow-up steps down.

- **Turning it on:** start the server with `AI_PROVIDER=ollama` (the model runs on your computer) or `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY` (the chat and the outline text it reads go to Anthropic). Then tick **Settings > Assistant > Enable AI Assistant** in each browser. In `vps` or `fly` mode it also needs `AI_ALLOW_REMOTE=1`, and then anyone who can sign in to the board can use it, and your Anthropic key.
- **Encrypted text stays private:** words you encrypted are shown to the model as `‹secret›` and never sent, with either provider. A rename has to keep every `‹secret›`, and the encrypted text is put back unchanged.
- **Deleting** is off unless you turn on **Allow deleting**, and it never removes day pages, your Inbox, your Notes node, a Plan day source, or anything that holds one of them.
- **Inbox:** "put it in my Inbox" uses the Inbox set on the board.

Setup, settings, the full list of what it can do, and troubleshooting are in `addons/assistant/ASSISTANT.md`. It is a beta: so far it has been tested against stand-in servers, not extensively against the real Ollama and Anthropic services.

## How it maps to WorkFlowy

- Each column is a day in your WorkFlowy **calendar** (for example `2026-10-23`). Tasks are that day's children.
- By default the board shows **todo items only**, directly under a day. Plain bullets, headers, quotes, and code blocks under a day are skipped, and so are todos nested under them (turn on **Nested** to show those under plain bullets and headings). A task's own sub-items are shown through its sub-items button.
- Tasks added on the board are created as todos under that day. Moving a task changes its parent, so it's moved, not copied.
- The board stores nothing itself. Every action is a live call to WorkFlowy.
- Lines added from the add box go straight onto the day the Daily page is showing (today unless you stepped back); a `[ ]` todo there is a day task and appears on the board.
- Changes you make in WorkFlowy appear on the board by themselves: it reads the days on screen again every 2 minutes while it is visible, and when you come back to it (1.6.21). It waits while you type, drag or select. The bottom of the board says when it last read WorkFlowy ("Updated 1 min ago"), or since when it couldn't. ↻ reloads everything at once, Past due and Upcoming included.
- **Line types.** The board reads and sets a line's type (`layoutMode`): `todo` for tasks, `bullets` for plain bullets and `numbered` for numbered lines (WorkFlowy's API documents the other values but accepts `numbered` too). Headings, quotes and code blocks are shown as they are and never changed by the board.

## Customizing

Edit the constants near the top of the `<script>` in `index.html`:

| Constant | Default | Meaning |
|----------|---------|---------|
| `LOOKAHEAD` | `14` | Days shown in Upcoming. |
| `MAX_MONTHS_BACK` | `60` | How far "All" looks back, in months. |
| `MAX_PARALLEL` | `6` | Simultaneous requests sent to WorkFlowy. |

Other easy changes:
- **New tasks at the top of a day:** in the add-task handler, change `position: "bottom"` to `"top"`.

## Known limitations

- Changes made in WorkFlowy take up to 2 minutes to appear on the days on screen. Past due and Upcoming are read again when you change weeks or press ↻. The phone page reads again when you come back to it.
- Dragging between days uses mouse events and doesn't work by touch.
- A task with a time, a priority (while **Sort by priority** is on) or a place inside a group can't be reordered by dragging; other tasks can, with the grip on the card.
- The Daily page pane can complete todos, edit text, add lines under a bullet, indent (**>**) and outdent (**<**) a line. It can't reorder lines, because the API can only place a moved or new line at the top or bottom of a parent, not right after a specific line. It can delete lines (**−**), except the notes bullet itself, and inside it only lines with nothing underneath. The item editor in search can delete only lines with nothing underneath, and never the opened item. New lines (from the add box or the **+** button) always go to the bottom of their parent. Outdent works by moving the line, then the lines that followed its parent, to the bottom of the grandparent, so a line with many later siblings means many requests.
- Calendar dots for days the board hasn't read come from the server's copy of your outline, which can be a few minutes behind.
- Search works on the server's copy of your outline. Changes made in WorkFlowy itself appear after a refresh (Refresh index) or once the copy is more than 5 minutes old. Edits made through the board are applied to the copy, but a new task added to a day may show with no path (calendar pages) until the next refresh.
- The whole outline is held in the server's memory while search is in use. That's fine for tens of thousands of items but heavy for very large outlines. It isn't encrypted, so the protection is the idle purge, the login (hosted modes) or localhost-only access (`local`), and your own disk and account security.
- Calendar day pages (such as 2026-10-23) can show up in results with their date as the path.
- Dragging a card to another day is remembered by Undo too, but touch screens still can't drag: use the calendar icon or the select button there.
- Settings, which lines you've collapsed, the last line type you picked for new lines, and the crypt add-on's switches and check value are stored in the browser (`localStorage`), so they're per browser.
- Day totals of estimated time, and the Plan day hours meter, are on the desktop board only. Priorities and estimates can be set from the right-click menu on desktop cards; elsewhere, including the phone page, type the markers into the task.
- Sorting by priority applies to the week board, Plan day and the phone page's days, Past due and Upcoming. Panes, the Daily page, the item window and the phone's Inbox keep the outline order.
- Saved filters' `due:overdue` looks back 60 days.
- The line-type buttons don't appear on board cards, group titles, or on headings, quotes and code lines. A numbered list that starts from a number other than 1 in WorkFlowy shows from 1 on the board.
- The board relies on WorkFlowy's calendar nodes and the API as documented at <https://beta.workflowy.com/api-reference/>. It is tested against a mock of that API (Saved filters' date lookups were also checked read-only on a real account), so report anything that behaves differently on yours.

- **Calendar column (Panes):** always live, with no pencil/book button. Click a line and type. Lines are tasks: the type can't be changed there and new lines are created as tasks. **Enter** goes to the next line, like a card; on the last line of a day it starts a new one. Shift+Enter (note), Ctrl/Cmd+Shift+E (encrypt) and Tab work as in the other panes. Task lines show 🔔 (reminder), 📅 (move to a date, with Undo) and ✕ (delete) when you hover over them; they hide while you type in the line.

- **Daily page add box.** The Daily page always has a **+ Add a task or line** box under its lines (it used to show only on an empty page). The small type button beside it chooses bullet, task or numbered line. The box at the bottom of the page still adds notes under the notes bullet. The all-day band on the week board refreshes after Daily page edits and when you come back to the tab.
- **All-day notes.** Under each day's title on the week board, the day's all-day notes (plain bullets marked `!alld`, plus lines under an old `WB-Notes` bullet) show in a tinted band, like an all-day strip on a calendar. Click a line to type in it (saved about a second after you pause); **Enter** adds another line at the bottom, and **Backspace** on an empty line removes it, and right-click on a note offers **Delete this note** (it asks first). A day with no notes shows a small note icon in the day's icon row (**Add an all-day note**), which creates a `!alld` bullet on the day the first time you type. Right-click a note → **Order…** sets `!alld1`–`!alld9`. Only the top level lines show. Settings → Week board has **All-day notes** (on/off) and **Note lines shown** (1, 2, 3, 5 or All, default 3); the rest fold under **+ n more** and **Show less**. The Weekend column has a band for each day. Notes with encrypted words show a 🔒 and can be edited around. Dragging a note to another day is not built yet.
- **Weekend column (5 days shown).** When Saturday or Sunday has tasks, an extra **Weekend** column appears after Friday, headed "Weekend · Sat 2 / Sun 1" (open tasks). It has a section for each day with its own add box, and you can drag tasks onto a section. It follows **Hide completed**, and it is hidden when both days have nothing to show. With 3 or 7 days it is not used.
- **Week starts on (7 days shown).** With 7 days the week starts on Monday. To start on Sunday, choose it in Settings, in **Week starts on**, which shows only while 7 days are selected. 3 and 5 days always start on Monday.
- **Right-click on a week-board card** opens a small menu: Mark done / Mark not done, Edit the note…, **Set a reminder…** (or **Change the reminder…** when the task has a time, 1.3.9), Repeat…, the Priority and Estimate rows, and Encrypt (or remove encryption). With **Edit cards in place** off, the menu is shorter: Mark done, Set a reminder… and Repeat…. It works on the text and on the rest of the card. Error messages at the top of the board have a **Dismiss** button.
- **Early reminders (1 hour, 1 day, 1 week before).** The 🔔 popup has **Also remind me before:** with three boxes, and you can tick any of them. They are stored in the task's text as `!1h`, `!1d` and `!1w` next to the `@time` (for example `Dentist @2:30pm !1d !1w`), so they travel with the task in WorkFlowy. A task with no time counts as 9:00 am, so `!1d` on it alerts at 9:00 am the day before. **Save early alerts only** keeps the time as it is. Each early alert shows the board popup and goes through ntfy or Pushover like a normal reminder, with a title such as "In 1 day · 14:30". An alert whose moment has already passed by more than 15 minutes when the server looks is skipped. The markers are hidden on the cards and shown as `🔔 2:30 PM · 1d` on the badge; Remove reminder clears them. On the phone page the markers show as part of the text, and removing a reminder there removes them too. Restart the server for the push side.
- **Move a line to a day.** Right-click any line in the Panes, the Daily page or the item window and choose **Move to a day…**. Pick a date in the popup (Today, Tomorrow, Mon, or any date). The line moves there with everything under it, at the bottom of the day. A bullet or numbered line becomes a task, because only tasks show on a day; headings keep their type and a note says they will not show until they are tasks. **Undo** puts the line back where it was, with its old type.
- **Tables (Daily page and item window).** A WorkFlowy table shows as a grid: the first row is the header. Click a cell to type in it; it saves about a second after you pause. Adding or removing rows and columns stays in WorkFlowy (the link under the grid opens it); "Show as outline" shows the table as plain lines (remembered in this browser); a "Show as grid" link on the Table line brings the grid back. Right-click a line and choose "Copy raw data (for support)" to copy its structure.
- **Disable the original double-click edit in read mode (Settings → Week board, and the same switch in Panes; off by default).** One global setting for the whole desktop. Ticked: read mode (the open-book button in Panes columns, the Daily page and the item window) only reads, and week-board cards and groups with “Edit cards in place” off no longer open the double-click editor (including a group's rename and sub-item clicks). Use the pencil to type. So that editing always has a path, ticking this also turns “Edit cards in place” on and locks it on (with a note), because week-board cards have no pencil. Checkboxes, buttons and Ctrl/Cmd+click to open an item still work.

- **Lines with encrypted words stay editable.** A line or card that contains locked (encrypted) words opens as a normal text box. Each locked part shows as 🔒 (🔒₁, 🔒₂ when there are several) and is saved back unchanged, so you can add or change the plain words around it without the passphrase. Removing a 🔒 asks first (saying no puts it back). Ctrl/Cmd+Shift+E on such a line unlocks the words (passphrase) so you can edit inside them. After you encrypt words with the hotkey the line stays open with the cursor after them; it locks when you leave it.
