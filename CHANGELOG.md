# Changelog

## 1.6.54 (2027-01-01)

**Simple mode shows the weekend on a weekend.** Part of the new look, still hidden behind `?look=new`. The usual look doesn't change.

- On a Saturday or Sunday, simple mode shows 7 days instead of 5, so today is on the board, and so is a task you add without a day. On Monday it shows 5 days again, also when the board was left open.
- If you choose a number of days in **Settings > Week board > Days shown**, or hide weekends, it stays that way.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.53 (2026-12-31)

**One box in the top bar that adds a task or searches.** Part of the new look, still hidden behind `?look=new`, and off until you turn it on. The usual look doesn't change.

- **Settings > Week board > Add / Search box in the top bar** puts the box in place of the Search button. It is kept in each browser, like the theme.
- **Add** takes the same words as **+ Add task**: "Dentist fri 3pm". It says where the task will go before you add it. Without a day it goes to today. Undo takes it back.
- **Search**, or Ctrl+K, lists the first results under the box, with the day or place of each. Enter opens the chosen one and never adds a task. The last line opens the search window. Esc goes back to Add, with what you were typing there.
- In a narrow window the box becomes a button, which opens it over the top bar.
- Simple mode keeps its own add box.

**Board filters are a list under a Filter button** in the new look, no longer a row above the week. The button shows the name of the filter that is on, with ✕ to show everything again. The list says when a filter turns on by itself, and has **Dim the others instead**.

**"Noon", and a time before the day, in every add box.** This one is in the usual look, on the phone and in quick capture too.

- "Massage saturday at noon" goes to Saturday with a 12 PM reminder. It went to today, with the words left in.
- "Massage 12pm saturday" sets the reminder too. The time stayed in the task's text before.
- "At 3" without am or pm, and "midnight", are still left as typed, as they can mean two things.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.52 (2026-12-31)

**Simple mode, with one box to add a task.** Part of the new look, still hidden behind `?look=new`, and off until you turn it on. The usual look doesn't change.

- **Settings > Week board > Simple mode** leaves the week, a box to add tasks, Plan day, Settings and reload. Your tasks and your other settings stay as they are, and turning it off brings everything back. It is kept in each browser, like the theme.
- **The add box** takes the same words as **+ Add task**: "Dentist fri 3pm". It says where the task will go before you add it. Without a day it goes to today. Undo takes it back.
- **Turn on more features**, at the bottom, adds Review week, hours in a day, board filters, time blocking, the sidebar, Search, Panes, Reports, Document view, your calendar feed, encryption and the Assistant (when the server has a model for it), one by one. Time blocking and Document view are settings of the server, so turning one on here also turns it on for your other browsers.
- Tasks that are already encrypted can always be unlocked, also while Encryption is off in simple mode.
- **Past due** shows at the bottom in red when something is, and opens the list beside the week.

**Fixed in the new look:** after typing in a task with a reminder, a priority or an estimate, the first click on a task below it could be lost, such as ticking it or opening its menu. The tasks now stay where they are until you let go of the mouse.

**Fixed in both looks:** in a narrow day the time blocking clock dropped to a line of its own. The icons now move closer together, and in very narrow days **+ Add task** becomes **+ Task**, so they stay on one line.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.51 (2026-12-31)

**Six color schemes for the new look.** Still hidden behind `?look=new`; the usual look doesn't change.

- Settings has a **Color** choice under Light, Dark and Auto, on the computer and on the phone: Indigo (as before), Ocean, Pine, Plum, Cocoa and Graphite. Each has light and dark colors.
- Past due, P1 to P4, reminders and Done keep their colors in every scheme.
- The choice is kept on each device by itself, like the theme. Document view and the capture page follow it.

Copy `index.html`, `mobile.html`, `capture.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.50 (2026-12-31)

**The new look on an iPhone reaches the edges of the screen.** Still hidden behind `?look=new`; the usual look doesn't change.

- In Safari, the strip behind the clock is indigo like the band, and the strip around the address bar matches the tabs. Safari had colored both like the page. The same on the capture page and in Document view.

Copy `index.html`, `mobile.html`, `capture.html`, `server.js` and the whole `web/` folder, then restart.

## Document view 1.7.43 (2026-12-31)

**The new look, part 3c: Document view on the phone page.** Still hidden: you only see it after opening the page once with `?look=new` (`?look=old` goes back). Needs board 1.6.49. The usual look doesn't change.

- **A dark band** with the document's name and path. **Outline**, **Writer** and **Info** sit just below it.
- **Badges:** a task's priority, time and estimate (`!p1`, `@4pm`, `~1h`) show as badges. The codes come back while you edit the line and are saved unchanged.
- **Checkboxes** are the page's own, and the line you picked is pale indigo with an outline. The bar above the keyboard has line icons.

Copy the `addons/docview/` folder, then restart.

## 1.6.49 (2026-12-31)

**The new look, part 3c: the phone page and the capture page.** Still hidden: you only see it after opening the page once with `?look=new` (`?look=old` goes back). The usual look doesn't change. On a phone, open `/m?look=new`.

- **A dark band on every tab**, with the week's buttons and the row of days in it. The chosen day is white, today keeps a thin outline when you look at another day, and a past day with open tasks has a pink dot and count. The day's name is short, so it stays on one line.
- **Cards, badges and checkboxes** are the desktop's, at the size they had: priorities in their own colors, a reminder or repeat in blue, green when done. **Past due** and **Upcoming** are a quiet line above the day.
- **Line icons** in the menus, in **Move or copy to…** and in Search.
- **Theme** in Settings: Light, Dark or Auto. It is kept on this phone and isn't shared with your other devices.
- **Document view** isn't in the ⋯ menu while its tab is showing. Switch the tab off and it is back.

Copy `index.html`, `mobile.html`, `capture.html`, `server.js` and the whole `web/` folder, then restart.

## Document view 1.7.42 (2026-12-31)

**The new look, part 3b, second half: Document view on the desktop.** Still hidden: you only see it after opening the board once with `?look=new` (`?look=old` goes back). The usual look and the phone page don't change.

- **One row above the text and one below:** the document's name, the four views, the path, then Hide completed, Details, Day and Export. The board's **Board | Document** switch, Esc and Ctrl+` go back to the board, and the **↻** in the top bar refreshes the board and the outline together.
- **Badges:** a task's priority, time and estimate (`!p1`, `@4pm`, `~1h`) show as badges, as on the board. The codes come back while you edit the line and are saved unchanged. Lines that aren't tasks show their text as it is.
- **Checkboxes** are the board's own: in the color of the priority, and green when done. The line you are on is pale indigo with an outline.
- **Details** has one way to add a note, and a shorter text under Versions. **Writer** keeps its separate sheets, without shadows and closer together.

Copy the `addons/docview/` folder, then restart.

## 1.6.48 (2026-12-31)

**The new look, part 3b: Plan day, Review week and Panes.** Still hidden: you only see it after opening the board once with `?look=new` (`?look=old` goes back). Nothing else about the usual look changes, apart from the words below.

- **Plan day:** today has a solid header with the counts and the limit bar. **+ Add** stands out and **+ Mirror** is quieter. **Add all…** and **Mirror all…** sit together on the right. A task listed under its own date doesn't repeat that date.
- **Review week:** three panels, a card for each task that slipped, priorities in their own colors, and the choice you made stands out: a new day is indigo, Done is green, Drop is gray.
- **Panes:** line icons in the column headers, checkboxes in the color of the priority, and today filled in on the calendar.
- On all three, **← Week board** is a link and the other buttons of that row are quieter.

**The same words in Panes and Document view** (in both looks). For lines, Panes now says **Open all branches** / **Close all branches** and **Open this branch** / **Close this branch**, not "expand" and "collapse". The arrows of a page and of the item window say so too. Columns are always **folded** and **unfolded**. The buttons do what they did before.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.47 (2026-12-30)

**The phone page is split into smaller files.** Nothing changes in how it looks or works.

- Most of `mobile.html` is now in 13 files in `web/`, named `phone…`: its styles, encryption, working offline, search, checklists, the calendar agenda, Pages, opened lines, the bottom sheet and its menus, mirrors, reminders with time blocks and repeats, Settings, and dragging to reorder. The server puts them back together, so your phone gets the same page as before.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder (it has 13 new files), then restart.

## 1.6.46 (2026-12-30)

**The phone page: one "Move or copy to…" menu.** Includes Document view 1.7.41.

- **→ Move or copy to…** is in the **⋯** menu of tasks, Inbox items, groups, sections, checklists, the lines of anything you opened, and the lines of Document view. It lists the next days or any date, the Inbox, Checklists, a group, the documents you opened last, and a search for any other line. It takes the place of the separate move items; **Move to today** and **Mirror to another day…** stay.
- **Move** takes everything inside along in one change, so notes, formatting, links and mirrors stay. (Making a group a checklist adds its mark, and one change for each bullet that becomes a task.) **Copy** leaves the original where it is and keeps formatting and notes, but not a repeat, so there aren't two that make a next one. It copies up to 300 lines and 12 levels, and no tables or attached files.
- **Checklists:** a checklist on a day can move to Checklists and keep showing on its day. A group can become a new checklist, with its plain bullets as tasks if you like. A single task or line goes into the checklist you choose. A list in Checklists can move onto a day.
- A checklist on a day has a **⋯** menu now.
- **Undo** takes any of it back. When a change with several steps fails halfway, the steps before it are taken back too.
- **Document view on the phone:** a line's **⋯** menu also has **📋 Copy text** and **📋 Copy with items**, which copies everything inside the line, opened or not, up to 1,000 lines.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` and `addons/docview/` folders, then restart.

## 1.6.45 (2026-12-30)

**Undo keeps its word.**

- **Board:** Undo of a delete brings back up to 12 levels under a line. When there were more, the message with the Undo button now says that part of it can't be restored, as the phone page already did.
- **Board:** when WorkFlowy doesn't confirm a line that Undo puts back, the board says so and lets you try again. Before, it said "Undone".
- **Phone page:** when WorkFlowy is busy, Undo waits and goes on by itself. Before, it stopped and you had to tap Undo again.
- **One copy of the shared code:** the board and the phone page each had their own copy of the code for formatted text, the marks in a task, mirrors, files and Undo. It is now in `web/shared.js`, so a fix reaches both.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder, then restart.

## 1.6.44 (2026-12-30)

**Nothing changes on screen.** More of `index.html` moved into `web/`, which makes the board easier to work on: the styles, Search, mirrors, reminders and repeats, Reports, Plan day, the Inbox, Pages, Groups and the sidebar widgets. The server puts them back as it serves the page, so the browser gets the same page as before.

Copy `index.html`, `mobile.html`, `server.js` and the whole `web/` folder (it has ten new files), then restart.

## 1.6.43 (2026-12-30)

**The phone page: Copy text, and web addresses that open.**

- **📋 Copy text** is in the **⋯** menu of tasks, Inbox items, groups, sections, checklists and the lines of anything you opened. It copies the text as you see it, without the marks for reminders, repeats and the like. An all-day note has it in its editor.
- **📋 Copy with items** (groups, sections, checklists) copies the title and the lines right under it, one per line, with ☐ or ☑ before a task.
- **📋 Copy page text** is in a page's **⋯** menu.
- **Links:** an `http://` or `https://` address in a task, an Inbox item, a checklist item, an all-day note or a line's note opens the site when you tap it. WorkFlowy's own links (words with an address behind them) do too. Long addresses are shortened on screen only. For the title of a group, section or checklist, **↗ Open** is in its **⋯** menu.
- **In a page:** put the cursor in an address and **Open link ↗** appears above the text. **⋯ > Links on this page…** lists them all.
- Locked text is never copied or made a link. Copying also works on an `http://` address, where browsers have no clipboard for pages.

Copy `index.html`, `mobile.html` and `server.js`, then restart.

## 1.6.42 (2026-12-29)

**Opening a group opens the group.** This works in both looks. Includes Document view 1.7.40.

- **The Groups window (G):** clicking a row opens the group itself, with everything under it. Before, it moved the board to that week, or opened the day in a pop-up when Plan day was open.
- **Show on its day** takes the place of **Go ▸**. It opens the day in a pop-up with the group marked. The week on the board stays as it is, with Plan day open or not.
- **Open groups in Document view** (Settings > Document view): groups open in Outline, and Esc goes back to where you were. Until you set it, it follows **Open Inbox in Document view**. Shift+click opens a group the other way.
- **Right-click a group,** on its card or in the Groups window: Open, Rename, Add a task, Move, Mirror, Star and Export.
- **Right-click a task in a group:** **Mirror to a date** keeps it in the group and shows it on the day too. **Move out to a date** takes it out of the group. Both have Undo.
- **A line in the board's window** and in Panes can be mirrored to a day from its right-click menu.
- **Phone page:** the tabs at the bottom have a color of their own and a clearer line above them, so a long page or document no longer runs into them.

Copy `index.html`, `mobile.html`, `server.js`, `web/` and the `addons/docview` folder, then restart.

## 1.6.41 (2026-12-29)

**The new look for 2.0 reaches Settings and the windows.** Still hidden: open the board once with `?look=new`, and with `?look=old` to go back. Without it, the board looks as before. Includes Encryption 0.3.4.

- **Settings:** a quiet list on the left with the open section raised, and a little more room. A choice of a few (Light, Dark, Auto) is a soft track with the chosen one raised. Checkboxes that are on are indigo; green is only for finished tasks.
- **Every window** (Search, Pages, Groups, Completed tasks, Saved filters, Board filters, Encrypted items, the digests, Move tasks, Encryption) has the same corners, title row, boxes and close button. So have the menus, the date and reminder boxes, time blocking and the messages at the bottom.
- **Line icons** take the place of the emoji in these windows too.
- Fixed in the new look: the time blocking panel had the dark band of the top bar, which hid its ✕.
- Plan day, Review week, Panes, Document view and the phone page are next.

Copy `index.html`, `mobile.html`, `server.js`, `web/` and `addons/crypt`, then restart.

## 1.6.40 (2026-12-29)

**The second part of the new look for 2.0** is in, still hidden. Open the board once with `?look=new` to see it in that browser, and with `?look=old` to go back. Without it, the board looks as before.

- **Top bar:** a dark indigo band with buttons of one height and no outlines. The name is "Week Board", the dates are shorter ("Feb 8 – 12"), and Settings is an icon.
- **Line icons** take the place of the emoji on the board, in the sidebar, the Reports menu and the top bar. Inbox, Pages, Groups, Reports, Plan day, Review week and Panes have a color. Calendar, Inbox, Pages, the lock and Document have the same icon as on the phone. Emoji you type in a task stay as they are, and so does the 🎉 of "All done".
- **Light, Dark or Auto:** Settings > Week board > Appearance, with the new look on. Each browser keeps its own choice, and add-ons follow it.
- The Past due count is red when there is something in it.
- Settings, Plan day, Review week, Panes, Document view, the other windows and the phone page still have the old look inside, so it isn't finished.
- Tests: the contrast check for a Saturday as today was skipped by mistake. It runs now, and passes.

Copy `index.html`, `mobile.html`, `server.js` and `web/`, then restart.

## 1.6.39 (2026-12-29)

Includes Document view 1.7.39.

- **Document view on the phone works without a connection, to read.** The last 8 documents you opened are saved whole. **⋯ > Keep offline** keeps one until you take it off (30 at most).
- **Editing is off** while there is no connection. A strip shows when the copy was saved, and the document is read again when you are back.
- **Search without a connection** looks in what is saved on the phone: the four weeks, the Inbox, Pages, Checklists, lines you opened, and saved documents. It says so above the results.
- Home is saved as its top level only, and a document up to about 5,000 lines. Info still needs a connection. Encrypted text is kept encrypted, and signing out removes the copies.

Copy `index.html`, `mobile.html`, `server.js` and the `addons/docview` folder, then restart.

## 1.6.38 (2026-12-29)

**The phone keeps the Inbox, Pages and Checklists without a connection.** Until now only the week was kept.

- **Saved as they load:** the Inbox, Pages, Checklists and every line you open. After a restart with no connection they show that copy, with "Saved" and the time. A line this phone never opened says that it has no saved copy.
- **Make changes offline** works there too: add, edit, tick and move. The changes wait on the phone and are sent when you are back.
- **Before sending**, a line outside the days is compared on its own. If its text was changed elsewhere, you are asked first. Something else added to the same list no longer matters.
- **A list made offline** can be opened and filled offline.
- Encrypted text is kept encrypted. Signing out removes the saved copy.
- Document view, Search and the calendar still need a connection.

Copy `index.html`, `mobile.html` and `server.js`, then restart.

## 1.6.37 (2026-12-26)

Includes Document view 1.7.38. Fixes from a review of 1.6.29 to 1.6.36, all on the phone.

- **A tab at the bottom reads the day again** when you leave an opened line with it. Until now something you had just added or ticked there could be missing on the week until you refreshed.
- **Past due and Upcoming** are away again while a line is open.
- **When encryption locks, nothing readable stays** in Search or another open sheet, or above an open note in Document view. Text you were typing stays.
- **Changes made offline** are no longer held back when encryption locks while the page asks about them.
- **Document view:** Info shows the level you choose in the path, stays on its line after a refresh, and a slow tap no longer changes the selected line later. The bar goes away when the selected line is out of sight.

Copy `index.html`, `mobile.html`, `server.js` and the `addons/docview` folder, then restart.

## 1.6.36 (2026-12-26)

- **Search on the phone numbers its results**, at the left edge, so you can see where you are in the list.
- **Show 30 more** at the end of the list brings the next results. Until now the list stopped at 30.

Copy `index.html`, `mobile.html` and `server.js`, then restart.

## 1.6.35 (2026-12-26)

- **Earlier searches on the phone** are remembered without the keyboard's search key or a tap on a result: also when you press the keyboard's **✓**, close Search, or type other words instead, if the search found something.

Copy `index.html`, `mobile.html` and `server.js`, then restart.

## 1.6.34 (2026-12-26)

Includes Document view 1.7.37.

- **Earlier searches on the phone:** **▾** at the right of the search box lists your last 10 searches, in Search on the day view and in Document view. Tap one to run it, **✕** to forget it, or **Clear all**. A search is remembered when you tap one of its results or press the keyboard's search key, and only on that phone.
- **How many were found:** Search on the phone says it beside **Include completed**, such as "12 found". It counts every match, also when only the first 30 are listed.
- **Pages** on the phone says how many there are under its name, such as "12 pages", as Inbox and Checklists say how many are open.
- **‹ in Document view on the phone** unselects the selected line when there is no document to go back to, and stays in the document. Before, it left for the tab you were on last.

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## 1.6.33 (2026-12-26)

Includes Document view 1.7.36.

- **More room on the phone:** Inbox, Pages and Checklists have their name in the top row, with how many are open, instead of the week and its arrows. The line with the name under it is gone. **Week** goes back to your day.
- **Document view on the phone** has **‹** only when there is a document, or a line in Info, to go back to. While the tabs are out of view (all switched off, or covered by the bar of a selected line) it stays, as the way out.

- **Search on an iPhone:** with the keyboard up, the results could get stuck after scrolling to their top, and the last ones were under the keyboard. Search now fits above the keyboard, and only the results scroll. The line that explains it is hidden while you type, for more room.

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## 1.6.32 (2026-12-26)

Includes Document view 1.7.35.

- **Search inside a document on the phone:** Search in Document view's ⋯ menu has a switch, **This document | Everything**, and starts on this document each time. When nothing is found there, it says how many matches there are in everything. The words you searched for are bold.
- The day view's Search is as it was. For add-ons and scripts: `/search` takes `in=<id>` to search inside one line.

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## 1.6.31 (2026-12-26)

Includes Document view 1.7.34.

- **A calmer phone page:** Inbox, Pages, Checklists and Document view are tabs at the bottom, with **Week** to go back to your day. Past due and Upcoming are a quiet line above the day, with the same numbers. The six boxed buttons are gone, and a place has the whole screen: no week above it.
- **You choose the tabs:** the phone page's Settings has a switch for each, under *Tabs at the bottom*. They are kept on that phone. With none on, there is no bar.
- The tabs stay under Document view too, while no line is selected. Its own bar takes their place when one is.
- **Open all branches** in Document view says how far it is in a strip above the list ("Opening branches… 120 of 1,240") and shows each level as it opens. After 400 it stops, says so, and **Open the rest** goes on. Refresh uses the strip as well.
- A big document no longer freezes for a while when it was read more than a minute ago: it was drawn again for every branch in it.
- **Info** shows one level, closed: **▸** opens a line in place, its name goes into it, and **Open all** opens every one. It starts closed each time.
- **Line icons** for the tabs, from the set the 2.0 look will use, filled for the tab you are on.
- **Search and Settings** are in Document view's ⋯ menu as well. A line you find is selected in the document, or in what holds it.
- The Document button of 1.6.30 is the **Doc** tab now.
- For add-ons: `window.wbTabs` instead of `window.wbExtras` and `window.wbSettings` (see `addons/ADDONS.md`).

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## Document view 1.7.33 (2026-12-26)

- **Info on the phone:** a third view beside Outline and Writer. It shows what is inside the line you are on, two levels deep with their sizes, and a tap goes into one. Below are numbers (words, characters, reading time, lines, headings, levels, links, tables, mirrors, tasks) and details (type, last changed, words in notes, versions kept).

Copy the `addons/docview` folder, then restart. It works with board 1.6.30.

## 1.6.30 (2026-12-26)

Includes Document view 1.7.32.

- **A Document button on the phone:** tick **Document button** in the phone page's Settings for a **📄 Document** button beside Pages and Checklists. It is kept on that phone, and only there while Document view is on for the phone.
- **Shortcuts on the phone:** the Inbox, Pages and Checklists you chose in the phone page's Settings are at the top of **Open a document**. Pages opens in Writer, where its notes show in full.
- For add-ons: `window.wbExtras` and `window.wbSettings` on the phone page (see `addons/ADDONS.md`).

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## 1.6.29 (2026-12-26)

Includes Document view 1.7.31.

- **Encrypted text in Document view on the phone works as in Pages.** Unlock once, in the phone page's ⋯ menu, in Document view's, or by tapping a 🔒 line twice, and it is readable everywhere. A note with encrypted text opens in the same editor as a page, and is saved encrypted. Lock, a reload or five minutes away hides it again.
- For add-ons: `window.wbCrypt` and `openNoteEditor({ …, line: true, done })` on the phone page (see `addons/ADDONS.md`).

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## Document view 1.7.30 (2026-12-26)

- **Where you are, on the phone:** the small line under the document's name is now the full path, from Home to the line you are on (**…** stands for levels that don't fit). Tap it for a list of every level, from Home down to the line you are on. A level inside the document selects that line; one above it opens as the document, and **‹** comes back.

Copy the `addons/docview` folder, then restart. It works with board 1.6.28.

## Document view 1.7.29 (2026-12-26)

- **On the phone, you can see which line you are on:** the last line you edited, ticked, moved or jumped to stays marked, and switching between Outline and Writer keeps that same line in view.
- **A tap selects, a second tap edits.** A selected line has the bar at the bottom, without the keyboard, so you can move, indent or complete it right away. While you are typing in one line, one tap on another goes on typing there.
- **Larger arrows** to open and close a line in Outline. The ⋯ menu now says **Open all branches** and **Close all branches**, the desktop's words, with a ✓ when the outline is that way already.

Copy the `addons/docview` folder, then restart. It works with board 1.6.28.

## Document view 1.7.28 (2026-12-26)

- **Writer on the phone:** Document view on the phone page has an **Outline | Writer** switch. Writer shows the document as a page, each main section on its own card, with its notes, tables and tick boxes. Tap a paragraph or heading to edit it right there; Enter adds a paragraph. **☰** jumps to a heading.

Copy the `addons/docview` folder, then restart. It works with board 1.6.28.

## 1.6.28 (2026-12-26)

Includes Document view 1.7.27.

- **Document view on the phone:** open any line of your outline as a document on the phone page and work in it as an indented list: fold, edit, add, move, complete, delete, notes and Undo. Off until you tick **Show on the phone** in Settings > Document view. It is then in the phone page's ⋯ menu, and as **Open as document** in the menu of a task, group or list. It needs a connection.
- For add-ons: `window.wbItemMenu` puts items in those menus on the phone (see `addons/ADDONS.md`).

Copy `index.html`, `mobile.html`, `server.js` and `addons/`, then restart.

## 1.6.27 (2026-12-25)

- **Clicking 🔔 or 🔁 on a card works again** when the task also has a priority or an estimate. The click hid the row above it, so the badge moved away from under the mouse and nothing opened.
- **The first part of the new look for 2.0** is in, but hidden: new colors, cards, badges and checkboxes for the board, in light and dark. Open the board once with `?look=new` to see it in that browser, and with `?look=old` to go back. The top bar, icons, Settings, Plan day, Panes, Document view and the phone page still have the old look, so it isn't finished. Without `?look=new` nothing changes.

Copy `index.html`, `mobile.html`, `server.js` and `web/`, then restart.

## 1.6.26 (2026-12-25)

- **A setting for keeping the outline somewhere else than WorkFlowy:** `STORAGE_MODULE` names a JavaScript file that keeps the outline and answers the board instead of WorkFlowy. It only works in local mode, and nothing changes unless you set it. For people who build on the board; how such a file works is in `docs/STORAGE.md`.

Copy `index.html`, `mobile.html` and `server.js`, then restart.

## 1.6.25 (2026-12-25)

Fixes from a code review of the board and its add-ons. Includes Document view 1.7.26, Markdown notes 1.0.2, Encryption 0.3.3 and AI Assistant 0.6.5. Copy `index.html`, `mobile.html`, `server.js`, `web/` and `addons/`, then restart.

- **Changes made elsewhere are no longer overwritten when WorkFlowy is busy.** Before saving, the board asks WorkFlowy whether the text was changed. When that question got no answer, it saved anyway; adding a priority could then put an older text back. Now a busy WorkFlowy is asked again, and when it can't be asked nothing is saved: you get a message and your text stays. Desktop, phone and Document view.
- **Damaged settings files are kept.** Card colors, shared desktop and phone settings, custom orders, Markdown and Document view settings that couldn't be read were replaced by the next save. They are now set aside as `.bad`, like the other settings files.
- **The warning about attached files** also works when the board has been idle for 10 minutes, and says so when it couldn't check. For this the outline copy may be downloaded again when you delete something.
- **Dragging tasks into your own order** kept working for 500 days and items, then every save failed. Now the order saved longest ago makes room.
- **Assistant:** a rename that puts letters right after encrypted text no longer makes it unreadable, and deleting a line at the top level can be undone.
- **Encryption:** changing the passphrase keeps words that were changed elsewhere while it ran, and waits when WorkFlowy is busy instead of stopping halfway. In the 🔒 panel, a wrong passphrase is called that, not "No token found", and text is only encrypted with the passphrase your encrypted text already uses: the same typo twice can no longer lock you out of it.
- **Export** no longer leaves out a line just added at the top level of the outline.
- **Document view** says so when a version of a tracked line couldn't be saved.
- **Markdown notes:** Enter in front of a list mark adds an empty line instead of a second mark.
- Removed code that nothing used.

## 1.6.24 (2026-12-24)

Fixes found while writing tests for Panes, Daily notes, time blocking and the phone page.

**There is a new folder to copy, `web`,** next to `server.js`. With `git pull` it comes by itself. **Restart the server right after updating:** until then the old one can't put the page together, and the board doesn't open properly.

- **Share from Android:** with the phone page installed on your home screen, **Week Board** is in the Share menu of other apps. The Add task form opens with the text filled in and the link in the note. Shared text such as "Buy milk tomorrow" sets its day; a page's title doesn't. Steps are in `docs/GUIDE.md`, "Capture".
- **Text typed after Enter goes to the new line.** On a slow connection, "Car, Enter, Bike, Enter" typed quickly became one line, "CarBike", because the new line only opens once the one above is saved. What you type meanwhile is now kept for the new line. This was so in Panes, Daily notes, cards you edit in place and all-day notes; the add box in Panes lost the text. When one of several quick lines can't be saved, the ones before it are shown (with Undo) and the rest stay in the box as separate lines (`Bike ⏎ Train`): Enter tries them again.
- **Time blocking:** letting go of a block's lower edge over the greyed-out Cancel or Save button left the drag stuck and ignored the new length.
- **Review week fills the page,** like Plan day and Panes, with **← Week board** at the top left and its button highlighted. Go through several weeks with ‹ and ›: your choices and notes are kept, **Save 5 changes** saves them all, and you stay in the review. Under older weeks, open tasks go to this week, not to a week that is over. Closing or reloading the page with choices you haven't saved asks first.
- **Selecting tasks** ends when you open Review week or Panes, so Complete and Delete can't change tasks that are out of sight.
- **Panes:** "0 of 3 tasks done" at the top of a column now changes when you tick a line.
- **Smaller pieces:** time blocking, Daily notes, Panes, hours, filters and Review week moved out of `index.html` into `web/`. The server puts them back as it serves the page, so nothing changes in the browser. The date words of the Add task box are now one file for the board, the phone page and `/capture`.

## 1.6.23 (2026-12-24)

Planning the week. Details are in `docs/GUIDE.md`, "Planning the week". There is a new file to copy, `capture.html`, with `index.html`, `mobile.html` and `server.js`.

- **Hours in a day** (off until you set it in Settings › Week board): how full today and later days are, and one task to move when a day is over.
- **Review week,** next to Plan day: what got done, what slipped, and how full next week is. Choose Next week, Drop or Done for each open task and save them together, with one Undo.
- **Board filters** (off until you turn them on in Settings › Week board): a row of buttons above the board that shows only some tasks (#work, P1–P2, 30 min or less, your own). A filter can turn on by itself at set hours.
- **Capture:** a bookmark button (Settings › Features) that adds a task from any web page, and steps for an iPhone Shortcut.
- **Upcoming means the 14 days after today everywhere.** The desktop counted from the end of the week on screen, so it showed fewer than the phone.
- Removed `BETA.md`, which described a different, multi-user board.
- The server keeps one more small file, `weekboard-moves.json` (how often a task was put off). `MOVES_STATE` moves it elsewhere.

## 1.6.22 (2026-12-23)

Tests for the main board, and two fixes they led to.

- **Add task no longer loses text.** What you typed while the task before it was still being saved disappeared when the board was drawn again. The text, its hint and the cursor now stay.
- **Signed out (hosted modes):** `/widgets` and `/digest-auto` answer "login required" like the other data addresses, instead of sending the sign-in page. They were already closed to anyone not signed in.
- **Tests:** `node test/run.js` runs all tests of the board and the add-ons, and GitHub runs them on every pull request. See `test/README.md`.

## License change (2026-12-23)

- The project is now under the **PolyForm Noncommercial License 1.0.0**: free for personal and other noncommercial use, no commercial use. It replaces the MIT license that was in the repository for a short time on the same day. The code is the same as 1.6.21.

## 1.6.21 (2026-12-23)

Counts that agree, a smarter Add task box, and a board that keeps itself up to date. Copy `index.html`, `mobile.html` and `server.js`, then restart.

- **Tasks under bullets show by default** on the desktop, as on the phone (Settings → Week board → Tasks under bullets: Group). If you chose Off yourself it stays Off, and a day now says what it leaves out ("+ 2 under bullets"; click to show them).
- **Past due means before today everywhere.** The sidebar counted only days before the week on screen, so it showed fewer than Plan day and the phone. It also counts tasks under bullets now, and leaves out template blocks.
- **Add task understands repeats and times** (desktop and phone): `Gym every monday` becomes a repeating task on the next Monday, and `Submit timesheet fri 3pm !p2 ~15m` goes to Friday with a 3pm reminder. Before, the first became "Gym every" and the second stayed on the day you typed it in. The hint under the box shows what will happen; Shift+Enter adds the text as typed. On the phone, `!p2` and `~15m` can now follow the day too.
- **The board refreshes by itself:** the days on screen are read again every 2 minutes while the board is visible, and when you come back to it. It waits while you type, drag or select. The bottom of the board says "Updated 1 min ago", or "Not updated since …" when WorkFlowy can't be reached.
- **`!every …` is hidden on cards** when you aren't typing in them; the 🔁 badge shows it. Same in the Today list and Plan day's Bring in, where the badge is new.
- **+ Add task is a labelled button** under each day again, not just an icon.
- **The grey shadow at the right edge** of the window is gone, and Tab no longer goes into the closed time blocking panel.
- **Add task box:** it could open without the cursor in it when the board was redrawn at the same moment.
- **Project:** a license, a shorter README with current screenshots, and the details moved to `docs/SETUP.md` and `docs/GUIDE.md`, with outdated statements corrected. Release notes up to 1.3.7 moved from the README to the end of this file. New test: `node test/quickadd.js`.

## 1.6.20 (2026-12-23)

The ten smaller QA findings. Includes Document view 1.7.25.

- **Reminders:** "In 30 min" and "In 1 hour" late in the evening set a time that had already passed that day. Now they say to move the task to tomorrow first (desktop and phone). A reminder in the hour the clocks skip goes off just after it, not an hour early.
- **Item window:** dragging a line sent the same move several times, one more after each redraw. Now it is one move per drag, in reading and in editing mode.
- **Phone:** swiping inside an opened bullet no longer changes the day behind it.
- **Too large requests** get an error answer instead of a cut connection.
- **Long-open boards:** redrawing no longer leaves a timer behind for every card.

## 1.6.19 (2026-12-23)

Text with a `<` in it. Includes AI Assistant 0.6.4.

- **New lines with a `<`** (`Send <draft> to Bo`, `a < b`) showed as an empty bullet in WorkFlowy. WorkFlowy decodes a new line's name once when it is created, and shows a name or note with a stray `<` as empty. The server now allows for both, for every line it creates: from the board, the phone, Document view, Undo, repeats and the assistant. 1.6.18 had fixed only edits of existing lines, and only for text that looked like a tag.
- **Notes and pages** with a `<` had the same problem, and are now stored so that WorkFlowy shows them.
- **Pages** (desktop and phone) show and save a page's words: `&lt;` reads as `<`, and formatting made in WorkFlowy is kept instead of showing as tags. HTML tags typed into a page are now kept as text.
- **Time-block templates and quick blocks** synced through WorkFlowy are stored without a bare `<`.

Lines that WorkFlowy already shows as empty can't be repaired by the board: type them again.

## 1.6.18 (2026-12-23)

The rest of the QA findings (17 and 19 to 34). Includes Document view 1.7.24 and AI Assistant 0.6.3.

- **Undo of a delete or a move** (desktop and phone) puts the line back in its old place instead of at the end.
- **Phone:** deleting a task says how many lines under it go too, and has Undo (up to 300 lines; the restored lines are new lines with the same text, as on the desktop).
- **Repeats:** `!every month` and `!every year` keep their day after a shorter month. Repeats go on after the server was off for more than a week (up to 180 days). A copy of a task with a date range keeps the range's length.
- **Reminders:** just before a push the server asks WorkFlowy whether the task is still open, so one you just ticked, deleted or gave another time isn't pushed.
- **Calendars:** events from Outlook and Exchange, which name time zones the Windows way ("Pacific Standard Time"), show at the right hour.
- **Done and saved filters** count a mirrored task once.
- **Daily notes:** after midnight the pane goes on to the new day (when nobody is typing in it). Before, it showed the new date over yesterday's page, and new lines went to yesterday.
- **Typed `<...>`** is kept as text. Before, `Send <draft> to Bo` could lose the word or damage the line. Other text is sent exactly as typed.
- **Tasks added or moved to a day** are under that day in the server's copy at once, not after the next refresh.
- **A refused WorkFlowy key** shows a message that says so, instead of sending you to the sign-in page again and again.
- **Settings files** are written to a new file first, so a full disk or a crash can't leave them empty. A damaged Day template, calendar or feature-switch file is kept as `….bad`.
- **AI Assistant:** the approval card says when a note's whole text is replaced, and shows how it starts now.
- **Own server with systemd (Option 2):** settings and the reminder and repeat memory are kept in `/var/lib/weekboard`; with the old service file they couldn't be saved. **Copy the new `weekboard.service` once** (README, Option 2). Docker and Fly.io are not affected.

## 1.6.17 (2026-12-23)

Edits and undos that could replace newer text from WorkFlowy or another device. Includes Document view 1.7.23.

- **Pages (desktop and phone):** a save checks whether the page was changed elsewhere, and asks which version to keep. If only you changed the title and they changed the text (or the other way round), both are kept.
- **Priority, estimate, time, reminder, repeat, checklist day and all-day order** are changed in the text WorkFlowy has now, so words edited elsewhere stay. Undo puts back only the tag when the text is newer.
- **Time blocking:** Save keeps newer words in a task, and asks about a note that was changed elsewhere. Tasks that tick themselves off do the same, and stay open if they were moved to a later time.
- **Item window, table cells, and the phone's edit, all-day note and checklist name sheets** ask before replacing text that was changed elsewhere; so does the phone's Undo of a text edit.
- **Phone:** setting a reminder or a repeat no longer removes links and formatting from the task.
- **Document view:** splitting and joining paragraphs in Writer, and undoing a name or note, use the same check.
- As with cards, a page or table cell is checked at most once every 45 seconds while you keep typing in it.

## 1.6.16 (2026-12-23)

Fixes for text that could be lost or damaged. Includes Document view 1.7.22, Encryption 0.3.2 and Markdown 1.0.1.

- **Encrypted text:** encrypting part of a word, or typing right after an encrypted part, joined the letters to the encrypted text, which then couldn't be decrypted. The rest of the word is now encrypted too, and a space goes after a locked 🔒 part.
- **Phone:** renaming a checklist with encrypted text in its name replaced that text, or saved it readable. It can't be renamed on the phone any more, like other encrypted lines.
- **Change passphrase** goes on when the tab is hidden; before, the rest was left on the old passphrase. The closing message says how many parts were left as they were.
- **A failed save** keeps what you typed in cards, card notes, all-day lines and lines in Panes and the item window, with a dashed outline, until it is saved. If the line was changed elsewhere meanwhile, the board asks first. A task or group that couldn't be added goes back into its add box.
- All-day lines are checked for changes made elsewhere before they are saved, as cards are.
- **Notes and Pages:** a title typed while a save was running was lost (phone and desktop).
- **Markdown:** Enter in the middle of a numbered line, with another numbered line below, deleted the rest of the line.
- **Phone:** a half-typed task in a group's add box stays when the page refreshes.
- **Document view:** a child typed after a pause on a blank line is saved, and a failed save in the editor popup is sent again.

## Document view 1.7.21 (2026-12-23)

- **Delete** is at the bottom of a line's menu, with its shortcut. It asks first when there are lines inside; Undo or Ctrl+Z builds the line again.
- Tables have a menu too: **Open table**, **Pin to the sidebar** and **Delete…**.

## Document view 1.7.20 (2026-12-23)

- **Insert a table:** **Table** in a line's type menu makes one with 2 columns and 3 rows and opens it, ready to type. An empty line becomes the table; otherwise it goes below the line.
- **Rows and columns** can be added, moved and deleted in the editor popup's grid: + below and beside it, ⋮ on a row or column, and Tab in the last cell adds a row. Deleting one with text asks first; Ctrl+Z brings it back.
- Fixed: undoing the deletion of a whole table could freeze the page, and earlier undo steps did nothing for a line that undo had brought back.

## Document view 1.7.19 (2026-12-23)

- **Tables in the editor popup:** Shift+Enter on a table shows it as a grid you can type in, under the note. Tab or Enter goes to the next cell; it saves as you pause, and only the cells you changed, with the same check for changes made elsewhere.
- A table's row opens its table with that row shaded, instead of an empty Name box. In a line's children, a table has an **Open table · n rows** link, and the preview shows its grid.
- Fixed: a "Note" heading with nothing under it in the popup.

## 1.6.15 (2026-12-23)

- **Sidebar widgets** (Settings > Sidebar): **Today**, **Waiting on** (`#waiting`), **Pinned lines** and **Daily notes**, each on or off, in any order, **Stacked** (each can be folded) or as **Tabs**. Daily notes is off until you switch it on. The choices and the pins are shared between browsers with the other settings.
- `POST /widgets` answers from the server's outline copy, and refreshes it for the widgets at most every half hour (or with the refresh button).
- The Inbox, Pages, Groups and Reports buttons have their own panel at the bottom of the sidebar, always in view.

## Document view 1.7.18 (2026-12-23)

- **Line types:** click a line's bullet or number, right-click the line, or press Alt+Shift+T: Bullet, Task, Numbered, Checklist (`!list`, and the lines right under it become tasks) and headings. Also for the children in the editor popup. One Ctrl+Z undoes a change.
- Typing `1. `, `# ` to `### ` or `- ` at the start of a line sets its type, as `[ ] ` does. A click on a task's box ticks it; numbered lines show their number, and Enter goes on with the next one.

## 1.6.14 (2026-12-23)

- **Files are recognized by name.** A line whose whole text is a file name (`Budget.xlsx`) gets a 📎 on the board, in Panes, in search, on the phone page and in Document view; click it to open the line in WorkFlowy, where the file is. WorkFlowy's API doesn't say which lines hold a file, so a typed file name gets one too, and a renamed attachment doesn't.
- **A warning before a file is deleted.** Deleting such a line, or a line with one anywhere inside it, says that Undo brings back the text but not the file (`POST /filelines` looks through the server's outline copy; it never asks WorkFlowy).

## Document view 1.7.17 (2026-12-23)

- Room for files on a line in the Details panel and Writer, for a storage that keeps files itself (the standalone app). Nothing changes on the WorkFlowy board.

## Document view 1.7.16 (2026-12-23)

- The 📎 in front of a file's line, and the same warning when deleting (Shift+Delete and the editor popup's children). Writer doesn't join a file's line to the one above, which would delete it.

## 1.6.13 (2026-12-22)

- **Lighter page loads:** the desktop page loads the add-ons' scripts as separate files (`/addon-js/…`) that the browser keeps until an add-on changes. The phone page still has them inside the page, so it works offline as before.

## Document view 1.7.15 (2026-12-22)

- **Versions open much faster for long lists:** when comparing versions, the order of a list is worked out once instead of once per line. The changes shown are the same.

## 1.6.12 (2026-12-22)

- **Smaller downloads:** the server gzips the board, the phone page and its larger JSON answers when the browser accepts it (the desktop page goes from about 1.3 MB to 0.35 MB). Behind Caddy, which already compressed them, nothing changes.

## 1.6.11 (2026-12-22)

- **Fewer WorkFlowy requests:** the sub-item counts on the cards come from the server's outline copy in one request (`POST /subcounts`) instead of one WorkFlowy request per task. A task the copy doesn't have yet is still counted live, and ↻ counts everything live.

## Document view 1.7.14 (2026-12-22)

- **Versions:** the saved files are readable only by the account that runs the board (existing ones are closed at start-up). When older versions still hold text you encrypted later, the Versions section says so and offers **Remove the old text…**, which asks first.
- **`.gitignore` covers every private file:** all settings files, the calendar addresses (`weekboard-calendar.json`), saved versions (`snapshots/`), environment files and start-up scripts. Before, only `sort-order.json` and `card-colors.json` were covered.

## Document view 1.7.13 (2026-12-22)

- Desktop app: the editor popup no longer flickers when you click between parts or move through the children; it asks for a fresh paint only when it opens and when the children arrive.

## Document view 1.7.12 (2026-12-22)

- Editor popup, children: Enter or Esc on an empty new child closes it and selects the child before it. On a Mac, Shift+delete deletes an empty or selected child. The children work like the columns: Enter after changing a child stops, and a selected child takes F2, Enter (add below), → (open), ← (parent) and type to jump.

## Document view 1.7.11 (2026-12-22)

- Editor popup: room under the Name, Note and Children headings, so the formatting buttons don't overlap the box below.
- Esc in a child stops typing and selects it (↑/↓ another, Enter or F2 edits); Esc again closes the popup.

## Document view 1.7.10 (2026-12-22)

- **Editor popup:** one bar on top (breadcrumb, preview switch, Done), Name and Note headings like Children with the formatting buttons beside the heading you're typing under, and the children indented one level. Keys in the children follow Document view's (Enter adds a child without splitting text, Shift+Enter note, Ctrl+Enter complete, Ctrl+Shift+↑/↓ move, Tab / Shift+Tab, Shift+Delete). Deleting a child no longer moves the children after it (one write instead of one per child), each save is one Ctrl+Z, deleting asks when the inside count isn't known, and the desktop app repaints the list after drawing.

## Document view 1.7.9 (2026-12-22)

- **Editor popup: name, note, and children together.** Shift+Enter opens one box with the line's name, its note, and its direct children. Each child can have its own note. A child with lines inside shows a count; opening it moves the popup to that child. The preview shows the children indented under the name and note.

## 1.6.10 (2026-12-22)

- **Day headers on one line again.** 1.6.9 moved a long count under the day name; now the whole header stays on one line. When the columns are too narrow for "Wed 23 · 3 open · 2h 30m", every header switches together to the count in a small grey badge followed by the time ("(3) 2h 30m"), and if that is still too wide, a shorter time ("(3) 2h30"). The day name, badge and time share one centre line; a past day with open tasks gets a red-tinted badge next to its ⚠. Hover the count for the full words ("3 open tasks · 2h 30m estimated"). In wider columns nothing changes, and the headers fit again when the window is resized.
- **Calendar: clicking a dot opens the day again.** Since 1.6.8 the calendar dots days the board hasn't read (from the outline copy), but clicking one of those did nothing, because the day pop-up only opened for days already read. It now reads the day first, then opens it.
- **Calendar rings follow Hide completed:** a ring (a day whose tasks are all done) only shows when completed tasks are shown; clicking it opens the pop-up with that day's done tasks. With completed tasks hidden there is no ring, and clicking such a day moves the board there, like any day without a dot. So no click opens an empty pop-up.

## 1.6.9 (2026-12-22)

- **Day headers in narrow columns:** the day name ("Wed 23") no longer breaks over two lines when the count is long ("3 open · 2h 30m"). The name stays together and the count moves under it, on the right.
- **Assistant (add-on 0.6.2):** the header button is just **✨** (hover says "Assistant"), like the 🔒 button, so the header takes less room.

## 1.6.8 (2026-12-22)

- **Calendar dots for the whole month.** The month calendar used to dot only days the board had already loaded (the week on screen, Past due and Upcoming), so earlier weeks and other months looked empty until you scrolled to them. It now asks the server once per month grid (`GET /calendar/counts?from=&to=`, from the outline copy: no WorkFlowy calls, at most a minute old) and dots every day: a **dot** for open tasks (**red** on a past day), a faint **ring** when everything that day is done. Hover a day for "Tue, Dec 8 · 3 open, 2 done". ‹ › to another month fills its dots too. Days the board has loaded use the live counts, so ticking a task changes its dot at once; tasks inside a day's bullets count when Nested is on.

## 1.6.7 (2026-12-22)

- **Settings > Add-ons** (desktop): the board's version and the version of each add-on in `addons/`, with **Loaded**, **Off** (not used in this mode) or **Problem** and the reason, which was only in the server's log before. It is read from the server each time you open it, and says so when the open page and the server are different versions.
- `GET /addons` also returns the board's version (`board`).
- **Calendar addresses on `vps` and `fly`:** the check that keeps the server off your own network now also covers every redirect and the address a name leads to, not only the address as typed. Public addresses that begin with `fc` or `fd` are no longer refused. On these boards a calendar on a private network (Tailscale included) has to be set in `CALENDAR_ICS_URLS`, which only the owner of the server can do; one added in Settings is refused. Calendars added in Settings are read over a direct connection there, not through a proxy set with `NODE_USE_ENV_PROXY`.
- **Settings** in a narrow window: the section tabs wrap onto a second row, so none is cut off.

Fixes for lost text and Undo:

- **Phone, Make changes offline:** the text of a page written or changed offline is now kept and sent. Before, only the title was, although it said "Saved". A page that is waiting says **Saved on this phone**.
- **Leaving a page that couldn't be saved** no longer drops the text. The phone asks (try again, copy the text, leave, keep editing), and so does the desktop when you open another page. An all-day note on the phone stays open too.
- **Deleting, moving, mirroring or completing several lines:** if WorkFlowy stops halfway, you can undo the part that was done, and a message says how far it got. If WorkFlowy asks to slow down, the board waits and goes on.
- **An Undo that fails** can be tried again, and goes on where it stopped.
- **Phone, waiting changes:** a task added and ticked offline is no longer added twice when the tick fails. A change to a line that was deleted elsewhere no longer holds up the rest: you see what you typed and can copy it or skip it.

Other fixes:

- **Calendars:** changing the free-time hours or the titles switch no longer resets the names, colors and hidden calendars. A repeating event whose end is a date without a time includes its last day.
- **Server:** a malformed request, or `index.html` being replaced, can no longer stop it.
- **Repeating tasks:** a day that can't be read is no longer taken for an empty one (which could add a second copy), and one refused task no longer blocks the others.
- **Reminders:** when one of ntfy and Pushover fails, only that one is tried again.
- **Template sync** no longer adds new "templates", "quick-blocks" and "servers" lines each time, and keeps the list of machines. Extra lines from before can be deleted by hand.
- **Filters:** `-p:`, `-est:`, `-due:`, `-is:done` and `-is:open` leave matches out. The minus was ignored before.
- **Mirrors:** exporting a mirror includes the lines inside it, and a line and its mirror in the same view both show theirs.
- **Search and filters** find lines added or changed while the outline copy was being downloaded.
- **A reorder that WorkFlowy refuses** is no longer kept on the board or offered for Undo.
- **Assistant (add-on 0.6.1):** safer deletes, exact Undo for moves and renames, renames that keep dates and links, and approval cards that show all the text. See its own changelog.
- **Hosted boards:** the digest settings go to the sign-in page when you are signed out.
- **Fly.io:** the image now includes the phone page, the icons and the add-ons.
- **Fly.io, permanent storage:** `fly.toml` now sets up a small volume and keeps every settings file on it. Before, settings could not be saved there. For a board that is already on Fly, see Option 3 in the README.

## Document view 1.7.7 (2026-12-22)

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

## Document view 1.7.6 (2026-12-22)

Fixes in the Document view add-on; the board itself is unchanged (1.6.6).

- **Editor popup:** closing it before the editor had loaded cleared the line's name and note, and closing it during the change check dropped what you had typed. Neither happens now. Bold italic and other nested formatting is kept.
- **Writer:** joining or splitting a paragraph right after typing no longer loses or repeats text, and clicking through an empty line no longer saves the word "(empty)".
- **Names with line breaks** keep them when you open the line and leave it without typing. Words typed after a date stay outside the date.
- **Changed elsewhere:** more typing while the question is open can't overwrite the other version, and when a name and its note both changed, you are asked about each.
- **Undo** works for changes made to a new line before WorkFlowy had answered. An answer read before your edit no longer puts the old text back.
- **Deleting:** if the lines inside can't be read, or the copy for undo can't be made, nothing is deleted and a message says so.
- **Leaving the page** with typed text that isn't saved yet asks first, also for a new line.
- **Long lists:** Outline, Manual columns and Writer say when only the first 2000 lines are shown; Outline and Manual columns hide **+ Add a line** there.
- **Shift+T** opens the day the selected line is in, **Export › This document** works when the document is Home, and a mirrored line keeps its ◆ after it is opened.

## 1.6.6 (2026-12-21)

- **Today digest, automatically.** Reports › Today digest has **⏰ Show this automatically at** a time (off by default) and **Weekdays only**. At that time the digest opens by itself, once a day; if the board wasn't open then, it opens the first time you open the board later that day. Opening or closing it counts as seen, and the day it was last shown is kept on the server (`GET`/`POST /digest-auto`, stored in the time-blocking state file), so all your browsers and the desktop app show it once between them. When the page is hidden (a background tab, or the desktop app in the tray) a notification "Today digest is ready" also appears; clicking it brings the board up with the digest.
- **Your week, automatically** (standalone): Reports › Your week has **⏰ Show last week's report automatically on Monday at** a time. On Monday at that time it opens last week's report (Mon–Sun); if the board wasn't open then, the first time it is opened later that week. If the Today digest opens at the same moment, Your week follows when you close it. Kept with the digest setting (`week` in `/digest-auto`).
- **Document view 1.7.5: Keyboard shortcuts list.** The strip of key hints at the bottom of Document view is replaced by a small **⌨ Keyboard shortcuts ?** button; it, **?** or **Ctrl+/** opens all the shortcuts for the current view as a list. A box in the list brings the strip back if you prefer it.
- **Time blocks that tick themselves:** a block you changed for one day in the ⏱ day panel, or made with **+ New block**, was saved without the hidden `!blk` tag, so it stayed open after its time. Both now get it, like the template's own blocks. **Right-click a task with a time** › **Tick it by itself after its time** adds the tag to any timed task (and **Don't tick it by itself** takes it off).
- **Export window:** with a long outline, the format tabs could shrink to a thin line in older browsers (and the standalone desktop app), leaving only the Formatted preview. The tab row, title and buttons now keep their size (Document view 1.7.4).

## 1.6.5.3 (2026-12-20)

- **Right-click a card: Move to a date… and Mirror to a date….** The card menu (live and plain cards) had no way to move or mirror; both open the 📅 pop-up, the second with Mirror already chosen.
- The places lists also recognise day pages named like "Mon, Dec 21, 2026" or with a `<time>` tag (as the standalone outline names them).

## 1.6.5.2 (2026-12-20)

- **Mirror icons instead of word tags.** A mirror shows a small **◆** and an original a **◇** (WorkFlowy's sign), right after the text, on the board, in Plan day, in Panes, in search results and on the phone. They take far less room than the "mirror" / "mirrored" tags.
- **Click or tap the diamond** for where the other copies are: on the desktop the list with each place's day and path (hover gives a short version); on the phone a sheet listing them, and tapping a day goes to it. In Panes the hover buttons (🔔 📅 ✕) now stop before the diamond, so it can always be clicked.

## 1.6.5.1 (2026-12-20)

- **Mirror places on a new day page:** a copy on a day whose page was made after the server's outline copy showed as a long id. The server now reads that day (and its parents) from WorkFlowy once and adds it to the copy, so the list says "Mon, Dec 21" with its path. A task the board just added on a day is matched to that day's page the same way.
- **Document view 1.7.3:** the Details status line no longer repeats "Mirrored in 1 other place"; the **Where it is** heading says it ("Where it is · mirrored in 1 other place" or "Where it is · a mirror").

## 1.6.5 (2026-12-20)

- **Where a mirror is.** Hover a **mirror** or **mirrored** tag on the board (cards, groups, Plan day, Panes) to see where the other copies are ("Original: Tue, Dec 15", "Mirror: Thu, Dec 17"); click it for a list of every place, with its path. A place on a day opens that day's pop-up; anything else opens in the item window.
- **Document view 1.7.2:** the Details pane of a mirrored line has **Where it is**: the original and every mirror, with their paths. Click one to open it there (its parent as the document, the line selected); Shift+click opens it in WorkFlowy.
- New server route `GET /mirrors?id=` (from the outline copy: the original and its mirrors, each with its path and its day). A mirror made in WorkFlowy itself shows after the copy's next refresh (at most once a minute).

## 1.6.4.1 (2026-12-20)

- **Phone search: Include completed.** The phone's search only ever found open lines. A new **Include completed** box (off by default, remembered on the phone) searches finished tasks too, and "No open matches" says so when the box is off. Results show the mirror / mirrored tags.

## 1.6.4 (2026-12-20)

- **Mirrors** (WorkFlowy's live copies; idea and first version by romuloalves, pull request #2). The Move to a date menu (cards, groups, Selector's Move to…) has a **Move | Mirror** switch; **Alt**+drop on a day column mirrors instead of moving; Plan day's Bring in rows have **+ Mirror**, and Past due and each extra source have **Mirror all…** (the Add all… preview, mirroring instead); a Panes calendar line's Move to a date has the same switch; the phone's task menu has **⧉ Mirror to another day…**. All with Undo, and a task already on that day is skipped. Mirrors get a **mirror** tag and originals a **mirrored** tag on the board, in Plan day, in Panes, in search results and on the phone. ✕ on a mirror removes only the mirror; an original with mirrors says to remove them first; Selector's Delete handles both. Ticking or editing one copy refreshes the others on screen. Plan day's Past due lists a mirrored task once.
- **Server:** the outline copy knows mirrors (`data.mirror`): a mirror's sub-items and text are its origin's, edits and ticks update every copy, removing a mirror removes only that row. `/api/v1` passes `POST` and `DELETE /nodes/:id/mirror` through. `/search` hits carry `mirror` (a mirror) or `mirrors` (a count, on an original).
- **Document view 1.7.1:** mirrored lines get WorkFlowy's ◆ bullet, and the Details pane says "Mirror of a line elsewhere" or "Mirrored in N other places". `GET /docview/children` adds `mirrorOf` / `mirrors` to each row, and lists a mirror's children from its origin.
- **Key proxy:** needs the Worker from 1.6.4 (already in `main` since pull request #10).

## 1.6.3 (2026-12-20)

- **Reports > Today digest:** a day at a glance: a schedule (calendar events and tasks with a time), the other open tasks with their reminder times, groups with open tasks, past due and done, with ‹ › for other days, Open Plan day, Copy as text and Save as HTML.
- **Export window** (Reports > Export…, a line's right-click menu on cards, in the Panes and in Daily notes, and Document view's Export ▾): Formatted, Markdown and Plain text the way WorkFlowy writes them, OPML in WorkFlowy's form, a Traverse document, and Word (.docx), with a preview, Download and Copy. New server route `GET /outline/export` (it uses the outline copy, refreshed at most once a minute).
- **Document view 1.7.0** (the Export window; see `addons/docview/README.md`).
- A hidden item in a pop-up menu stays hidden.

## 1.6.2 (2026-12-18)

- **Document view 1.6.0** (it was 1.3.0 here). New since 1.3.0: the editor popup edits the name or the note (Name | Note) as Markdown and keeps WorkFlowy's formatting, with a formatting bar for bold, italics, underline, strikethrough, code, links, text colors and highlights; colors and highlights show in every view; and, new in 1.6.0, **📅 Day** / Shift+T peeks at a day's tasks over the document and Shift+S sends the selected line to a day as a task with a link back. See `addons/docview/README.md`.
- **Day pop-up:** ‹ › go to the day before or after, and add-ons can open it for any day (`showDayPop(key, place)`). A click on something the pop-up redraws (its arrows, a tick) no longer closes it.

## 1.6.1 (2026-12-18)

- **Groups: Find all groups.** A button in the Groups window looks through every day page in the outline, not only the weeks you have opened in this browser, and lists every group with open tasks (notes bullets and `!list` checklists are left out, as on the board). What it finds replaces the remembered list. It uses WorkFlowy's full export, which WorkFlowy allows once a minute; pressing it again within the minute uses the last copy and says how old it is. New server route: `GET /groups/all`.
- **Plan day: Past due fixed.** It covers the same days as the sidebar's Past due for the planned day's week (with **All**, every month in the calendar, where it used to stop at 4 weeks), plus the days from there up to the day before the planned day. Open tasks inside groups on those days are listed too, under the group's name and date (and no longer repeated under Groups), and **Add all…** brings them in. The list is always shown, with "Nothing past due" when empty. Template time blocks (`!blk`) are left out, as in the sidebar.
- **Groups with Plan day open:** clicking a group opens its day in a pop-up and leaves Plan day as it was (it used to move the board behind Plan day, which changed the Past due count). The pop-up's **Show this week on the board** leaves Plan day.
- **3 days with Hide weekend** shows the next three weekdays (Friday shows Fri, Mon, Tue), and the arrows move three weekdays at a time. Hide weekend is now in Settings for 3 days as well as 5.

## 1.6.0 (2026-11-30)

- **Your calendar on the board, read-only.** Add a calendar's **secret iCal address** (Google Calendar: Settings for the calendar, Integrate calendar, **Secret address in iCal format**; Outlook and Fastmail have a similar "subscribe" link) in **Settings > Calendar**. The server reads the feed (nothing is written to the calendar or to WorkFlowy), keeps it for 10 minutes, and sends the browser only the events. The address itself is never sent to a browser. Several calendars can be added, each with a colour.
  - **Desktop:** all-day events show as a banner on the day, timed meetings as coloured bands in the time panel's timeline, and a task whose time block overlaps a busy meeting gets a red outline and a **⚠** line. **Free time** (a switch, with the hours it counts, 8 AM to 6 PM by default; meetings and your own time-blocked tasks both take time away, and an overlap is counted once) adds a row to each day: "2h unscheduled · 6h free", red when the estimates of tasks with no time are more than the free time, "Busy all day" for an all-day busy event. For today only the time from now counts, and the row says **left today** instead of **free**; once your hours are over for the day only the unscheduled estimate is shown (no free time, no red). Events set to "Free" (transparent) and declined invitations do not count as busy.
  - **Phone:** under the day's notes, a card shows "3 meetings · 2h unscheduled · 6h free" and the next meeting. Tap it for the day in time order: meetings, free gaps of 30 minutes or more, and any time-blocked task that overlaps a meeting (⚠). It is on by default; turn it off in the phone's Settings (**Show calendar agenda**), which also has the hours that count as free (shared with the desktop). The refresh button also refreshes the calendar.
  - The phone's opened day lists meetings and free gaps; one of your time blocks appears there only when it overlaps a busy meeting (⚠). The rest are in the day's list below.
  - The **free-time hours** are kept on the server, so the desktop, the phone and the assistant always use the same ones. Change them in either place; the other follows on its next load. They are saved in `weekboard-calendar.json`.
  - **Placing a task on the phone.** In a task's **🕐 Time block…** sheet, a row of **suggested starts** (the earliest free gap that fits the task, then up to three more) sets the time in one tap. In the opened calendar card, tap a **free gap** to choose one of the day's tasks that has no time; it is blocked at the start of that gap. Both skip meetings and your other time blocks, stay inside your free-time hours, and for today start from now. A task with no estimate becomes a 30-minute block. Undo works.
  - The phone's **Show calendar agenda** and **Free time counts** rows are switched off, with a line saying why, until the server has a calendar ("No calendar yet. Add one on the desktop board") or when the server is older than 1.6.0.
  - Blocks that start in the same half hour are listed earliest first in the time panel (they used to follow the order of the day's task list).
  - In the time panel, a long time block is one solid colour instead of a dark title bar over a pale body, and a red overlap outline goes round the whole block.
  - Events the calendar marks **Free / available** (Google's "Show as") are listed greyed but do not count as meetings or take free time; with only those, the phone says "2 events, none blocking".
  - **Assistant (add-on 0.6.0):** a read-only `get_calendar` tool answers "when am I free Thursday?" and "what meetings do I have?".
  - **Privacy:** the secret address lets anyone who has it read the calendar, so treat it like a password. It is stored in `weekboard-calendar.json` next to `server.js` (owner-only), or give it in `CALENDAR_ICS_URLS`. Hide titles turns every title into "Busy" on the server. On `vps` and `fly` the server refuses addresses that point at the server's own network.
  - **Limits:** up to 8 calendars, 8 MB each, 62 days per request. Repeat rules that use `BYYEARDAY`, `BYWEEKNO` or `BYHOUR` show only the first event. Step 4 of the plan (writing events to the calendar) is not built.

### Files changed

| File | Change |
|------|--------|
| `server.js` | Version 1.6.0. Reads iCal feeds (own parser: repeats, time zones, exceptions, cancelled and free events). New `GET /calendar` and `GET`/`POST /calendar/config`. Passes the calendar to add-ons |
| `index.html` | Version 1.6.0. Settings > Calendar; day banners; timeline overlay; overlap warning; free-time row |
| `mobile.html` | Version 1.6.0. Calendar agenda card, settings for it, refresh button also refreshes the calendar |
| `addons/assistant/backend.js`, `manifest.json`, `ASSISTANT.md` | Assistant 0.6.0. `get_calendar` (read-only) |
| `m-sw.js` | Restored: the phone's offline file (from 1.5.9.3) was missing, so the home screen couldn't open the phone page with no connection |
| `server.js` | The page's security policy lets the phone register `m-sw.js` (`worker-src 'self'`); before, the browser refused it |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.9.3 (2026-11-22)

- **The phone keeps four weeks without a connection.** After a load, this week, the week before it, and the two weeks after it stay on the phone. The home screen opens on that copy when the server does not answer, and shows when it was saved. **Make changes offline** in Settings, off by default and kept on this phone only, lets a check, an edit, an add, a move, or a reorder wait there. The day name's line counts the waiting changes. Back online, the phone reads those days before it sends. If they still match the saved copy, the changes go through, those days are read again, and a toast says they were saved. If a day changed, a prompt asks first. **Send anyway** writes the phone's changes over it. **Not now** leaves them waiting; tap the line under the day name to choose again. One that fails stays waiting, and the red bar names it. Turning the switch off, or **Sign out**, asks the same way and does not continue while one is still waiting.
- **A Panes line can be reordered within its level while editing.** The pencil (on by default; a calendar column is always editing) puts a **⠿** handle on each line. Dragging the handle moves that line among the lines with the same parent, at every level: the column, a bullet, a heading’s drawn group, or a Kanban title. The drop mark shows the place. WorkFlowy’s move gets the sibling index, and a completed line hidden by Hide completed still counts, so the line does not land short. The handle cannot carry a line out of its level, onto another column, onto the week board, or into the Inbox. **>** and **<** still change level. A card in reading mode still drags to change its parent. Reading mode has no handle. The Inbox window’s own handle is unchanged.
- **Checklists on the phone have their own list.** **Settings > Checklists location** names the WorkFlowy node, and it is shared with the phone's other settings. **☑ Checklists** is on the line under Past due, Upcoming and the Inbox, next to **📝 Pages**. A new checklist is made there. **Show on a day…** puts **☑ Name 2/5 ›** on one day and keeps the list in Checklists. **Not on a day** clears it. A checklist that already lives on a day stays there. **📝 All-day note** is in the header **⋯**, next to **＋ Add group…**. The notes stay in the amber band. The day's order is all-day notes, then untimed priority pins when **Priority pins above time blocks** is on, then those checklists, then time blocks, then the other tasks. With the switch off, the checklists follow the notes and the clock stays next.
- **Turning on Share settings across my devices names the choice.** When settings are already saved, the sheet says **This phone has different settings**. **Use the saved settings** puts that set on this phone. **Overwrite the saved settings with this phone** makes this phone the saved set. **Cancel** leaves sharing off.
- **The phone and the desktop board refetch shared settings after their own copy of the switch is gone.** `mobile-settings.json` and `desktop-settings.json` each store `follow`. Saving shared choices sets it. A phone with no `m.sync` value, or a browser with no `dsync` value, loads the saved choices and turns its share switch back on. That covers the home screen app, the phone page opened in a browser, and **Share these settings between browsers**. An explicit off stays off. Turning the switch off, or **Sign out**, writes `follow: false` and leaves the choices in the file. A file from before this change, with choices and no `follow` field, is treated as on.

### Files changed

| File | Change |
|------|--------|
| `index.html` | Version 1.5.9.3. Panes edit mode: a handle reorders a line among its siblings. A missing **Share these settings between browsers** switch is restored from the server's `follow` flag; turning it off or signing out clears that flag |
| `mobile.html` | Version 1.5.9.3. A missing **Share settings across my devices** switch is restored from the server's `follow` flag; turning it off or signing out clears that flag. Four saved weeks open offline; **Make changes offline** queues a check, edit, add, move, or reorder, and asks before sending if the day changed. **☑ Checklists** holds the lists; a day shows one only when it is attached. **All-day note** is in the header menu. The share sheet says **Use the saved settings** or **Overwrite the saved settings with this phone** |
| `m-sw.js` | Saves the phone page so the home screen can open it with no connection |
| `server.js` | Version 1.5.9.3. Phone and desktop settings files remember `follow`. Serves the phone's offline page file. Shared phone settings can store the Checklists location |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.9.2 (2026-11-22)

- **Daily notes.** The sidebar heading that said Daily page now says Daily notes. The previous and next arrows say day's notes. Empty states say daily notes.
- **Pages.** The undated Notes collection is labeled Pages: the desktop button and window, **+ New page**, search, the status count, delete, and **Settings > Week board > Pages**. On the phone, the button, the list heading, **＋ New page**, **‹ Pages**, and **Pages location** use the same name. A new page is titled "Page · " plus the date until you rename it. In the desktop window the search field fills the list column, **+ New page** is the full-width row under it, and the title bar closes with **✕** on the right. All-day notes, the notes bullet, and **Search notes** are unchanged.
- **Priority pins above time blocks.** Settings > Week board, directly under Sort by priority, and the same row in the phone's Settings. Off by default, so a column stays clock-first. On, untimed `!p1`–`!p4` form a band above the time blocks, and free cards stay below the clock. A card that has both a priority and a `^time` stays in the clock. The switch does nothing while Sort by priority is off. It is shared with other browsers and with the phone when settings sharing is on. Sharing it needs this `server.js`.

### Files changed

| File | Change |
|------|--------|
| `index.html` | Version 1.5.9.2. Daily notes heading; Pages button, window, and Week board setting; priority pins above the clock when that switch is on |
| `mobile.html` | Version 1.5.9.2. Pages button, list, editor, and Pages location; the same priority switch and day order |
| `server.js` | Version 1.5.9.2. `prioAbove` is accepted in the shared desktop and phone settings |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.9.1 (2026-11-22)

- **A downward drop lands on the slot the toast names.** The toast number is the 1-based place in the visible column. WorkFlowy's `position` is a 0-based index among every sibling under the day (notes, bullets and completed lines included), counted in priority order after the node is removed. The drop now sends that sibling index. A note above the cards used to make a one-step move downward compute the slot the card already occupied, so WorkFlowy left it there and the column snapped back.
- **Time-blocked cards stay in clock order.** A `^9am`-style card has no grip on the desktop and does not lift on a phone long-press. Saved drag order does not apply to it. A `!p1` at 4pm stays at 4pm under a normal 9am card. Change the order of timed cards in the time-blocking panel, which rewrites the `^time`. Moving the card to another day (desktop: drag the card body; phone: **Move to another day…**) still takes the time marker with it. A completed timed card stays in the clock band while it is visible. This refines 1.5.8, which gave a grip to every card that was not priority-pinned.
- **A free card can sit between two time blocks.** The drop line can rest in that gap, on the desktop and on the phone, and the saved order keeps the card there after a redraw. Timed cards themselves are not rearranged. With Order by priority on, `!p1`–`!p4` stay pinned, and a free card cannot pass a pin. A group stays pinned when it holds an urgent open task; a group whose most urgent open task is unprioritized can move. Nested tasks are not reorderable. With Order by priority off, any unscheduled card can be rearranged.
- **Phone long-press reorder.** On the day view only, a press of about half a second lifts a free row: a floating copy, a drop line, the position number, a short vibration when the phone allows it, and auto-scroll near the top and bottom of the list. Moving a finger before the lift, or off the list, cancels. The click that follows a lift does not open the task sheet. The checkbox and ⋯ do not start the timer. A sideways swipe still changes the day. A group moves from a long-press on its title row; tasks inside the group do not.
- **Dragging does not select the text underneath.** While a card is moving, the browser selection highlight is cleared and the board does not accept a new selection, so the highlight no longer paints across the background. Editing a card's text box still allows a cursor.
- **The version on screen is the page's own.** `server.js` no longer writes its `VERSION` over the version tag or the desktop corner. Each page shows the version in its file. A `server-version` tag carries the running server, and the corner and the phone menu add `· server …` only when that differs from the page. The GitHub update notice still compares the running server with `VERSION` in `server.js`.

### Files changed

| File | Change |
|------|--------|
| `index.html` | Same-day grip drop sends the WorkFlowy sibling index the toast names; time-blocked, pinned and nested rows stay put; a free card may land between time blocks; dragging suppresses text selection; the corner shows this file's version, and the server version only when it differs |
| `mobile.html` | Long-press reorder on the day view, with the same time-block, priority and between-blocks rules; dragging suppresses text selection; the phone undo toast stays on one line; the menu shows this file's version, and the server version only when it differs |
| `server.js` | Version 1.5.9.1. The update check reads an optional fourth part, so 1.5.9.1 is newer than 1.5.9. Pages keep their own version; the server writes only a `server-version` tag |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.8 (2026-11-21)

- **Day column drag-to-reorder.** Cards and groups in day columns can be reordered by dragging a grip handle (⠿) that appears on each card. The new position is written to WorkFlowy through its move API with a numeric index, and also saved as a local sort-order overlay. Undo is supported.
- **Hybrid priority pinning.** When "Order by priority" (prioSort) is ON, priority-marked cards (P1–P4) are pinned at the top of each column and have no grip handle — they cannot be reordered by drag. Unprioritized cards get grip handles and can be freely reordered among themselves. When prioSort is OFF, all cards can be reordered.
- **Right-click priority on plain cards.** Plain (non-live) cards now have a Priority row (P1–P4 / ✕) in their right-click context menu, matching the live-card menu. Setting a priority on an unprioritized card moves it into the pinned zone when prioSort is ON.
- **Weekend column reorder.** The same drag-to-reorder logic applies to weekend day sections, with the same pinned-card guards.
- **Drag indicators.** An accent-coloured line appears above or below the target card during a reorder drag, showing where the card will land.

### Files changed

| File | Change |
|------|--------|
| `index.html` | CSS for `.grip`, `.drag-over-above`, `.drag-over-below` on `.card` and `.grp`; `card()` conditional grip handle with pinned logic; `groupCard()` grip handle; day column and weekend section dragover/dragleave/drop handlers for same-column reorder with pinned guard; plain card right-click priority menu row; version 1.5.8 |

## 1.5.7 (2026-11-21)

- **Numeric position support in WorkFlowy API.** The WorkFlowy MCP server now accepts a 0-based integer index as the `position` parameter on `create_node` and `move_node`, in addition to `"top"` and `"bottom"`. WorkFlowy auto-calculates the priority between adjacent siblings.
- **Item view reorders sync to WorkFlowy.** Drag-to-reorder in the item view (both `pageLine` and `kbLine`/`kbWalk` paths) and the kanban item view now call the WorkFlowy move API with the numeric drop position before saving the local sort order, so the reorder persists in WorkFlowy itself, not just on the board.
- **`calcPriority()` handles numeric positions.** The search index priority calculator (renamed from `edgePriority()`) now computes midpoint priorities for numeric index positions, and `addToKids()` inserts nodes in priority-sorted order.
- **AI Assistant 0.5.1: `reorder_task` tool.** A new tool lets the AI reorder an item within its current parent to a specific 0-based position among siblings ("move X above Y", "put that first", "make it the third item"), without changing which parent it belongs to. The system prompt guides the AI on when to use `reorder_task` versus `move_task`. All existing tools also accept numeric position values.

### Files changed

| File | Change |
|------|--------|
| `server.js` | `edgePriority()` renamed to `calcPriority()` with numeric index support; `addToKids()` inserts in priority-sorted order; version 1.5.7 |
| `index.html` | Item view and kanban item view drop handlers call WorkFlowy move API with numeric position before `saveSortOrder()`; version 1.5.7 |
| `addons/assistant/backend.js` | `normalizePosition()` and `posLabel()` helpers; all move tools accept numeric position; new `reorder_task` tool (reorder within current parent); system prompt guidance for reordering vs moving; version 0.5.1 |

## 1.5.6.1 (2026-11-16)

- **Drag-to-reorder in item view.** Children of the open item can be reordered by dragging a grip handle (⠿) that appears on each top-level row. The new order is saved on the server (`/sort-order` endpoint) and persists across page reloads and browsers. Works in both read mode (`pageLine`) and live-edit mode (`kbLine`/`kbWalk`).
- **Sort order persistence.** A new `/sort-order` endpoint (`GET`/`PUT`/`DELETE`) stores custom child order per parent node in `sort-order.json`. The client caches sort data and applies it transparently before rendering.
- **Wider per-level indent (28px).** Item view indentation increased from 16px to 28px per level across all five rendering paths (`pageLine`, `kbLine`, `kbAddRow`, `kbTableGrid`, read-mode walk wrapper) for better visual hierarchy.
- **Groups tracker.** A new 📌 **Groups** button (and **G** keyboard shortcut) in the outline bar opens a Groups tracker modal. It scans loaded days and nested items for groups, keeps a persistent registry in `localStorage` (`grpReg`), and shows all groups with their open task counts. Groups can be filtered by Open, Starred or All. Star a group to pin it; remove stale groups from the registry. The badge on the button shows the total open task count across all tracked groups. The registry is exposed to other features via `window._grpReg()`.
- **Groups in Plan Day.** When Plan Day's Bring In is set to "Group" nesting, groups from the tracker registry appear as sources alongside regular plan sources. Each group shows its tasks and can be used to move items into the current day.
- **Notes window is now a floating dialog.** The Notes window (`#ntDialog`) is now an HTML `<dialog>` element instead of a fixed modal overlay. It is draggable (by its title bar) and resizable (by its edges), with a **Close** button, an SVG lock icon for encryption state, and a ruler strip below the toolbar. The dialog remembers its position and size within the session.
- **Outline bottom bar layout.** The Daily page's bottom row (`.outright`) now uses flex layout with buttons at 50% width, so Inbox, Notes, Reports and Groups fit neatly and wrap on narrow screens. The Reports button uses the 📊 icon.

### Files changed

| File | Change |
|------|--------|
| `server.js` | `/sort-order` endpoint (read/write/delete custom child order per parent); `DATA_PATHS` includes `/sort-order`; version 1.5.6.1 |
| `index.html` | Grip handles and drag-to-reorder in item view (both `pageLine` and `kbLine`/`kbWalk` paths); sort order client functions (`fetchSortOrder`, `saveSortOrder`, `clearSortOrder`, `applySortOrder`); 28px per-level indent; CSS for `.grip`, `.drag-over-above`, `.drag-over-below`, `.dragging`; Groups tracker (`#grpBtn`, `#grpModal`, `grpReg`, `grpStarred`, `grpScanLoaded`, `collectGroups`, `renderGroups`, `window._grpReg`); groups in Plan Day Bring In; Notes as floating `<dialog>` (`#ntDialog`, draggable, resizable, `.nt-close`, `.nt-ruler`, SVG lock icon); outline bottom bar flex layout (`.outright` 50% width, 📊 Reports); version 1.5.6.1 |
| `mobile.html` | Version 1.5.6.1 |

## 1.5.6 (unreleased)

- **Recommended: keep the WorkFlowy key out of the board (`workflowy-proxy/`).** A small Cloudflare Worker holds the real WorkFlowy key as a Cloudflare secret; the board is given a revocable proxy token (`WORKFLOWY_API_KEY=tok_…`) and the Worker's address (`WORKFLOWY_BASE_URL=https://…workers.dev/api/v1`). The Worker checks the token against `TENANT_TOKENS`, only passes on the requests the board makes (`GET /nodes-export`, `/targets`, `/nodes`, `/nodes/:id`; `POST /nodes`, `/nodes/:id`, `/nodes/:id/move|complete|uncomplete`; `DELETE /nodes/:id`; everything else 403), attaches the real key itself, and logs each call per token. Checked against every call the desktop page, the phone page, the server and the add-ons make: all are on the allowlist, so the board needs no changes. A leaked token is replaced with one command; the real key is rotated on Cloudflare without touching the board. The README now recommends it for every mode, and `workflowy-proxy/QUICKSTART.md` has the setup.
- **Setup files follow the recommendation.** `weekboard.env.example` (VPS) now lists `WORKFLOWY_BASE_URL` and `WORKFLOWY_API_KEY` together and explains the proxy token; an empty `WORKFLOWY_BASE_URL` still means WorkFlowy's own address. `fly.toml`'s comment shows `fly secrets set` with the proxy, and the direct-key form as the alternative. `TAILSCALE.md`'s start command uses the proxy pair, and suggests `chmod 600` for a script that holds it.
- **Proxy fixes on failure paths** (normal requests behave exactly as before): WorkFlowy unreachable now gives a clear `502 Couldn't reach WorkFlowy` instead of Cloudflare's error page; WorkFlowy's `Retry-After` is passed back with a 429; tokens are compared in constant time and every listed token is checked. `test-proxy.mjs` gains 9 checks (37 in all, offline). Redeploy with `npx wrangler deploy` to use them; a Worker deployed from the earlier version keeps working.
- **Assistant 0.4.1: time blocks and reminders can't be mixed up.** Asked to "block 20 minutes for gardening tomorrow at 2:32pm", the old 0.2.0 Assistant (which had no time block tool) typed `Gardening @2:32pm ~20m !blk` into the task: a reminder, an estimate and the Day template's marker, but no block. Now marker text typed into a name, rename, group or note (`@…`, `^…`, `~…`, `!p…`, `!blk`, `!list`, `!alld`, `!every`, `!1h`) is refused with a pointer to the right tool, and the model corrects itself in the same answer; ordinary text ("~3 apples", "@alex") passes. `add_task` takes a separate `reminder` time. Tool results show `[reminder …]` beside `[block …]`, and the instructions explain the difference and say to ask when only a time is given.
- **Startup line: the notes bullet is only mentioned when it matters.** It used to end with `notes bullet: "WB-Notes"`, as if that were a current setting. That bullet is retired (all-day notes are `!alld` bullets now), so the line now leaves it out, and says `old notes bullet: "…"` only when `NOTES_NAME` is set to another name. The comment above `NOTES_NAME` in `server.js` no longer mentions the board's rename pencil, which is gone.

### Files changed

| File | Change |
|------|--------|
| `weekboard.env.example`, `fly.toml`, `TAILSCALE.md` | Show the key proxy as the recommended setup, the direct key as the alternative |
| `workflowy-proxy/` | New: `worker.js`, `wrangler.toml`, `test-proxy.mjs`, `QUICKSTART.md`, `.gitignore` |
| `server.js` | Startup line mentions the old notes bullet only when `NOTES_NAME` is set; comment updated |
| `addons/assistant/` | 0.4.1: `backend.js`, `manifest.json`, `ASSISTANT.md`, `test/features.test.js` (9 new checks) |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.5 (2026-11-11)

- **AI Assistant 0.4.0: scheduling, priorities, Notes and the phone.** New tools: `set_time_block`, `set_estimate`, `set_priority` (writing the board's `^10am`, `~1h30m` and `!p1`–`!p4` markers), `day_schedule` (blocks, overlaps, free gaps), `workload` (per day against Plan day hours, sent by the page), `find_tasks` (the Saved filters engine), and `list_notes`, `read_note`, `create_note`, `append_to_note` (only under the notes node; appending never replaces). `add_task` takes `start`, `length` and `priority`. Read results explain each task's markers (`[P2 high · block 3:00 PM–4:30 PM · est 1h 30m]`); renames keep markers; model-written names keep `&` / `<` as typed and are escaped; approval cards show task words without markers. On the phone, `mobile.js` / `mobile.css` add **⋯ > ✨ Assistant…**, a full-screen chat with streaming, Stop, approval cards and Undo, **only when the server sets `AI_PHONE=1`** (otherwise the Assistant is desktop-only: no menu item, `/ai/status` reports `phone: false`, and phone requests get 403); the server leaves the board tools out for the phone (`context.client`), and deleting stays off there.
- **Assistant needs board 1.5.5, and Ollama gets more room.** The manifest now says `"board": "1.5.5"` (it uses `runFilter` and `window.wbMenu`), so an older board skips it with a reason. `OLLAMA_NUM_CTX` defaults to 16,384 instead of 8,192: with about 30 tools, the instructions and the board summary, 8,192 could quietly cut text.
- **Assistant: fewer WorkFlowy requests, and its tests in the repo.** Each day and group is read once per answer (a cache per request, cleared after an applied change); past `AI_WF_BUDGET` live reads (default 60) groups are taken from the outline copy; a 429 from WorkFlowy stops the reading and the tool reports the days it couldn't read instead of failing. `addons/assistant/test/` has fake WorkFlowy, Anthropic and Ollama servers and five suites (safety, streaming, features, requests, ollama; 90 checks); `node addons/assistant/test/run.js` starts fresh fakes and boards on free ports for each suite, keeps every state file in a temporary folder, and exits 1 on any failure.
- **Add-on hooks.** `server.js` gives add-ons `runFilter` (and `zonedParts`) in `core`. `mobile.html` calls each function in `window.wbMenu` when the ⋯ menu opens, so add-ons can add menu items.
- **AI Assistant 0.3.0: streaming, Stop and prompt caching.** Answers stream in (`POST /ai/chat` with `stream: true` answers in NDJSON: `round`, `delta`, `discard`, `step`, `applied`, `done` / `error`; without it, the old single JSON reply). **Send** turns into **Stop** while it works: it aborts the request, the server cancels the model call and asks nothing more, and the partial reply is kept as "stopped"; approved changes being applied still finish and send their Undo first (`applied`). Anthropic requests carry three `cache_control` points (tools + fixed instructions, today's context, the conversation so far): the system prompt is now a fixed part and a context part. Usage (calls, input, cache read / write, output) is counted for both providers and shown under each answer.
- **AI Assistant add-on 0.2.1 (beta), added to the repo.** `addons/assistant/` was only shipped separately before. Changes since 0.2.0: encrypted text (wbenc1) is shown to the model as `‹secret›` in every tool result, the board summary and standing instructions, so it never reaches the model or Anthropic; `rename_item` must keep every `‹secret›` and puts the original encrypted text back (refused before the approval card otherwise); new tasks, groups and notes can't contain `‹secret›`; `delete_item` also refuses the board's Inbox, the Notes node, Plan day sources, a notes bullet of any name, and anything that holds one of them; `inbox` means the Inbox set on the board (WorkFlowy's own only when none is set); `add_note` makes `!alld` all-day notes on the day instead of lines under the old notes bullet; the default Anthropic model is `claude-sonnet-5-5`. The page sends the Inbox and Notes node with each question.
- **Update notice stays on screen.** The "⬆ v… available" notice in the bottom-right corner no longer runs off the window. The corner was fixed at the sidebar's width (300px) and couldn't wrap; now it is at least that wide, grows for the notice, and in a narrow window the notice moves under the version.
- **Encryption add-on (crypt 0.3.1) docs and wording.** Its README now matches 0.3.1 (Alt+Shift+E, and a section on encrypted lines in Panes Edit mode), and the 🔒 Encrypt button's tooltip names Alt+Shift+E (or Ctrl+Shift+E). `page.js` was rebuilt; nothing else changes.
- **Version 1.5.5,** so boards on 1.5.4 are told about these changes.

### Upgrading

Replace `server.js`, `index.html` and `mobile.html`, and the `addons/crypt/` folder. To use the Assistant, add the `addons/assistant/` folder and start the server with `AI_PROVIDER` (see `addons/assistant/ASSISTANT.md`). Then **restart the server**.

### Files changed

| File | Change |
|------|--------|
| `server.js` | Add-on `core` gets `runFilter` and `zonedParts`; version 1.5.5 |
| `index.html` | The update notice in the footer stays on screen; version 1.5.5 |
| `mobile.html` | ⋯ menu calls `window.wbMenu` items from add-ons; version 1.5.5 |
| `addons/assistant/` | New in the repo: AI Assistant 0.4.0 (`backend.js`, `page.js`, `page.html`, `mobile.js`, `mobile.css`, `manifest.json`, `ASSISTANT.md`, `test/`): streaming, Stop, prompt caching, scheduling, priorities, Notes, the phone (with `AI_PHONE=1`) and tests |
| `addons/ADDONS.md` | Describes the Assistant |
| `addons/crypt/` | `README.md` for 0.3.1; tooltip wording in `page.src.js`; `page.js` rebuilt |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.4 (2026-11-11)

- **Markdown notes (optional add-on).** The new `addons/markdown` add-on makes the Notes window and the phone's note editor Markdown-aware: a **format bar** (bold, italic, code, link, heading, bulleted / numbered / task lists, quote, code block, rule) and an **Edit / Preview** switch. The preview is read-only and built without HTML (no images; links only for `http`, `https` and `mailto`, opened in a new tab). Supported: headings, bold, italic, inline code, code blocks, links, quotes, bullet / numbered / task lists (checkboxes are read-only) and rules. Notes open in Edit; a new note always does. Desktop shortcuts: Ctrl/Cmd+B, I and K. Nothing is added to the stored text. Without the add-on the board is as before.
- **It works with encryption.** Text inside `⟦ ⟧` is never parsed as Markdown, and the format bar never puts marks inside it (a selection that touches an encrypted part grows to cover it; a cursor inside one gets a message). The preview is cleared when a note locks, when the window or editor closes, and when the add-on is switched off.
- **Plain notes list.** The one-line previews in the notes list leave out the Markdown marks (`#`, `**`, `-`, links, fences) when **Plain notes list** is on (default). The stored text and Search are untouched.
- **Settings are kept on the server.** The desktop's new **Settings > Markdown** tab (on / off, open notes in Edit or Preview, format bar, keyboard shortcuts, plain notes list) is saved in `markdown-settings.json` next to `server.js` (`MARKDOWN_SETTINGS_FILE` moves it) through `GET` / `POST /markdown/settings`, so the desktop and the phone agree. The phone has no settings tab for add-ons; it reads them when a note opens and when the page comes back to the front. The page runs the add-on's code but treats it as off until the settings arrive, and stays off if the route is missing.
- **Add-ons reach the phone page.** An add-on manifest can now list `shared` (one file run on both pages, placed first), `mobileScript` and `mobileCss`; `mobile.html` has the two placeholders (`<!--@addons:script-->`, `/*@addons:css*/`). An older `mobile.html` just has no add-ons.
- **Note editor hooks.** The desktop Notes window and the phone note editor have the same hooks for add-ons: `wbNotes.mount(fn)` (the note's text box plus an empty strip above it and an empty area in its place), `wbNotes.onState(fn)` (open note, read-only, locked, unlocked, closed) and `wbNotes.snippet(fn)` (the list's preview text). They do nothing with no add-on, and a failing hook is logged and skipped.
- **The pages show the server's version.** `server.js` writes its own `VERSION` into the version tag and the label in the desktop page's corner when it serves them, so a version bump is one line in `server.js`.

### Upgrading

Replace `server.js`, `index.html` and `mobile.html`, add the `addons/markdown/` folder, then **restart the server**. The add-on starts on; turn it off under **Settings > Markdown**, or delete the folder to remove it.

### Files changed

| File | Change |
|------|--------|
| `server.js` | Add-on manifests accept `shared`, `mobileScript`, `mobileCss`; add-ons injected into the phone page; the pages get the running version; update hint names `mobile.html`; version 1.5.4 |
| `index.html` | `wbNotes` hooks and the empty bar and preview areas in the Notes window; note list preview goes through `wbNotes.snippet`; version 1.5.4 |
| `mobile.html` | The same hooks and areas in the note editor; add-on CSS and script placeholders; version 1.5.4 |
| `addons/markdown/` | New: `manifest.json`, `shared.js` (settings, renderer, snippet cleaner, format bar), `desktop.js`, `mobile.js`, `mobile.css`, `page.html` (styles and the Settings tab), `server.js` (the settings route), `README.md` |
| `README.md`, `CHANGELOG.md` | Updated |

## 1.5.3 (2026-11-10)

- **Time block a task on the phone page.** A task's ⋯ menu (on a day and inside a group) has **🕐 Time block…** / **🕐 Change time block…**. The sheet has a start time, a length (15m to 8h, in 15-minute steps) and the end time. It defaults to the task's current block, or the next half hour on today, or 9:00 on other days. Saving writes the desktop's markers (`^10:30am` / `^15:00`, and `~1h` when the length changes), so the block shows on the board's timeline. A task without an estimate is a 30-minute block, as on the desktop. **Remove time block** clears only the start time and keeps the estimate. Undo is offered. Formatting in the task (`<b>…</b>`, `&nbsp;`) is kept: the phone page now has the desktop's `withMarker()`, `timeBlockToken()` and `estToken()`.
- **Time block badge on the phone page, as on the desktop.** The grey "🕐 time · length" chip on its own row is replaced by the desktop's badge, floated to the right of the task's first line so a blocked task usually takes one line: blue (`--accent`) "3:00 PM · 1h 30m" (time only without an estimate, as on the desktop), green "▶ NOW" while today's block runs, yellow "⚠ 3:00 PM" when it overlaps another open block that day (the day's tasks and those inside its groups), faded when done. A 30-second timer flips ▶ NOW on and off without redrawing the list.
- **Hide estimates on the phone page.** **⋯ > Settings > Hide estimates** (off by default) leaves the ⏱ chip off tasks. A time block's badge still shows its length. It is part of **Share settings across my devices**.
- **Follows the Time blocking switch.** The phone page reads `tb` from `/features`; when **Writing features > Time blocking** is off on the board, the Time block item isn't offered.
- **Encrypt words in a phone note.** The phone page's note editor has an **Encrypt** button: it encrypts the selected words, or takes the encryption off the ⟦part⟧ the cursor is in. Encrypted parts are edited as `⟦readable⟧` text while unlocked and turned back into `wbenc1.` tokens on every save (`sealNote()`; an unchanged part keeps its token, a changed or new one is encrypted with `encryptToken()`, the add-on's format: PBKDF2-SHA256 ×600,000, AES-256-GCM, fresh salt and IV). A stray ⟦ or ⟧ stops the save. Locked, a note with tokens is read-only with 🔒 for each part. Before, any encrypted text made the whole note read-only, and only its first encrypted part was shown, without the rest of the note. The passphrase is checked against a token on the page or in the notes; with none, it is asked for twice. Lock, or five minutes away, saves an open note sealed and then shows it locked. The notes list preview now shows the note with 🔒 for encrypted parts instead of "(encrypted)". The title of a note with an encrypted body can be renamed while it is unlocked.
- **Notes count on the phone.** The phone page's **📝 Notes** button shows how many notes there are, like Past due, Upcoming and the Inbox. The notes are read with the page (and on ↻), not only when you open them.
- **Clearer phone note editor.** **Done** is now **‹ Notes**. The 🔒 icon button is a text button that says what it does: **Unlock** (locked note), **Encrypt** (greyed until words are selected), **Decrypt** (cursor in a ⟦part⟧); it follows the selection (`selectionchange`). A static grey Phosphor lock before the title marks a note with encrypted text, in the editor and the list (replacing the list's " 🔒" after the title and its faded card). Encrypted text you can't read is `‹secret›` / `‹secret 1›` … instead of 🔒, in the body, the title and the list preview; a note that is all encrypted shows "This note is encrypted" with an **Unlock** button (the header button is hidden then) and "Encrypted note" in the list. The note's **⋯** menu has **Lock encryption** while unlocked. No padlock emoji in the hint line. "Saved ✓" clears after 2 seconds and the header is tighter, so the title has more room.
- **Select from the card.** A card's hover bar is now [select] [📅] [✕]: the select button (a circle with a check, `SEL_ICON`) takes the empty third spot (`right: 60px`; on Panes cards that spot is 🔔), and 📅 joins the bar. A group has the same button on its top edge (absolute, so the name keeps its width). Clicking it picks the card or group and starts selecting (`selPick()`). While selecting, the button is hidden and each card's checkbox (a group's fold arrow) is replaced by a round marker (`.selmk`), filled with a tick when picked; clicking a card still toggles it. The bar's **Done selecting** is now **Cancel** (clears the selection and stops selecting; Esc does the same). The **☑ Selector** button is removed from the Daily page's bottom row (the code tolerates its absence), so Inbox, Notes and Reports fit; `.outright` also wraps rather than running off a narrow column.
- **Notes window on the desktop.** **📝 Notes** right of **📥 Inbox** (and the **N** key) opens a two-pane Notes window (`#ntModal`) instead of the item window: the notes node's children as a list (title, preview, lock marker, `‹secret›` placeholders, search, + New note, ↑/↓) and each note one line of title and the first line of its text, cut with …, so every note is the same height; "No text" when empty) and an editor (title and text, saved a second after typing through a save queue, on switching notes and on close; ⋯ > Delete note with Undo). Encryption goes through the Encrypt add-on's `wbcryptLive` (`unlock`, `reveal`, `seal`, `toggle`, `onLock`): **Encrypt** / **Decrypt** / **Unlock** as on the phone, Ctrl/Cmd+Shift+E, sealed on every save, and sealed and shown locked when the add-on locks or the window closes. The node comes from **Settings > Week board > Notes** (new `notesNode` key, part of desktop settings sharing) or, when that is empty, from the phone page's shared `notesLoc` (`GET /m/settings`). The button shows how many notes there are and is hidden while neither is set. A status bar (`.nt-foot`) shows the note count (or how many match the search) and, for the open note, Ln/Col (and the selection), words and characters, the encryption state and the save state (*Unsaved changes* / *Saving…* / *Saved 2:41 PM* / *Not saved: …* in red); the save state moved there from the note's header. **Set Notes** compares with the phone's location: the same node is ignored ("That's already your notes location"), so the board keeps following the phone; a different one asks **Use on this board only** / **Use for both** (also `POST /m/settings` `notesLoc`) / **Cancel**, naming each node (with the end of its id when the names match).
- **Stronger sign-in password check.** `passwordOk()` now compares scrypt hashes (N=16384, r=8, p=1, 32 bytes) in constant time instead of SHA-256. `BOARD_PASSWORD` can be a plain password (hashed with `BOARD_PASSWORD_SALT` or a built-in salt) or a `salt:hash` pair in hex (16–64 hex digit salt, 64 hex digit hash), so the password doesn't have to be stored in plain text. Any error in the check counts as a wrong password.

### Files changed

| File | Change |
|------|--------|
| `mobile.html` | Encrypt words in a note (Unlock / Encrypt / Decrypt button, title lock, ‹secret› placeholders, ‹ Notes back button, ⟦ ⟧ editing, passphrase sheet, lock saves sealed); Time block sheet and menu items; `withMarker`, `timeBlockToken`, `estToken`; desktop-style time block badge on the title line with ▶ NOW and overlap states; Hide estimates setting and its sharing; reads the Time blocking switch; version 1.5.3 |
| `server.js` | Shared phone settings accept `hideEst`; desktop settings sharing carries `notesNode`; scrypt password check with optional `salt:hash` `BOARD_PASSWORD`; version 1.5.3 |
| `index.html` | Notes window; select button in the card hover bar, selection markers, Selector button removed, Daily page row wraps; Notes button, N key and Settings > Week board > Notes; version 1.5.3 |

## 1.5.2 (2026-11-09)

- **Reminder and repeat badges on live cards.** The 🔔 bell badge (`@time` and `!1d`/`!1h`/`!1w` early alerts) and the 🔁 repeat badge now appear on live-edit cards. Previously they were only visible on plain (non-live) cards.
- **`@time` markers hidden everywhere.** `@9am`, `@09:00` etc. are now stripped by `dropMeta()`, so they no longer leak through on timeline block labels, sidebar items, the time block editor title, or any other view that called `dropMeta` without `dropTime`. This includes 24-hour times (`@14:30`) and markers inside formatting (`<b>@9am</b>`) or after a non-breaking space: `withMarker()` now widens every lead group of a pattern and reads the lead from the match itself.
- **`!1d` / `!1h` / `!1w` markers hidden everywhere.** (Shipped in 1.5.1 but documented here.) `LEAD_RE` is now part of `dropMeta()`, fixing places where early-alert markers were visible.
- **Hide estimates on cards (setting).** **Settings → Hide estimates on cards** removes the ⏱ badge from cards. Estimates still count toward column totals and time blocking. Off by default. It (and **Hide weekend**) is now carried by **Share these settings between browsers**.
- **Weekend header spacing fixed.** The icon row (Add task, Add group, Note) and all-day band in weekend sections now sit inside the column header, matching the weekday layout. Removed the extra gap between the header and the icon row on all columns.
- **Columns line up.** The day names, icon rows and first cards of every column, the weekend column included, start at the same height. The 14px above each column's first card is kept (it is room for the card's hover buttons, which were cut off without it); in the weekend column it sits under each day's header instead of above Saturday.
- **Time blocking clock moved to the icon row.** Today's time-blocking button is now a clock icon from the same Phosphor set as Add task, Add group and Note, at the right end of today's icon row. It no longer sits in the header, so the day name and counts keep their full width.
- **Plan Day "Bring in" column now scrolls.** Fixed a CSS specificity conflict (`.planpane > div:last-child` was overriding `.bring-list`'s flex) that prevented the Bring in list from scrolling when it had more items than fit on screen.
- **Past due section hidden when empty.** The "Past due (0)" header and "Nothing past due" message in the Bring in column are now hidden when there are no past-due tasks.
- **Security and code review minor fixes.** See below.

### Server fixes

- **Sign-in lockout can't be dodged with parallel attempts.** The failure count is read again after the password arrives, so wrong passwords sent at the same moment each count toward the 5-try lockout. Before, a batch of simultaneous attempts only counted as one.
- **No export retries inside the minute.** When the server has no outline copy (at startup, or after the idle purge) and the last download failed (for example WorkFlowy's once-a-minute limit), searches within that minute get the same error instead of asking WorkFlowy again and again.
- **Pages are built once.** `index.html` and `mobile.html` are filled in (add-ons, notes-bullet name, mode) once and kept until the file on disk changes; each request only adds its script nonce.
- **Repeating tasks remember finished series.** "Ended", "already copied" and "counter not found" marks are saved even when a run made no new copy, so a restart doesn't re-check them or log the same warning again.
- **One list of data routes.** The routes that answer 401 when signed out and the reserved add-on paths now come from one `DATA_PATHS` list.
- **Version.** `server.js` and the phone page now report 1.5.2, so the update check announces it.

### Files changed

| File | Change |
|------|--------|
| `index.html` | Bell/repeat badges on live cards; `TIME_RE` and `LEAD_RE` added to `dropMeta()`, `withMarker()` handles every lead group; hide-estimates setting (shared with Hide weekend); weekend header structure fix; column alignment and hover-button room; clock icon in today's icon row; Plan Day bring-in scroll fix; version 1.5.2 |
| `server.js` | Sign-in lockout fix; export retry throttle without an outline copy; page cache; repeating-task state saving; `DATA_PATHS`; `hideEst`/`hideWkend` accepted by shared settings; version 1.5.2 |
| `mobile.html` | Version 1.5.2 |

## 1.5.1 (2026-11-09)

- **Sync templates across machines via WorkFlowy.** When you run local mode on more than one computer, day templates and quick blocks can now be stored in a WorkFlowy node so every machine shares the same ones. In **Settings → Features → Sync templates via WorkFlowy**, name this server and paste the link to a WorkFlowy node you've created for it (e.g. `#weekboard-config`). The first machine pushes its local templates up; a second machine that connects sees the shared templates and, if its own differ, shows a side-by-side comparison so you can choose which to keep or defer the decision to next time. A `servers` child in the config node tracks which machines have synced and when. Off by default — templates stay local until you set this.
- **Edit Template panel: card-style sections.** The three sections (block list, Add blocks, Copy selected template to) are wrapped in bordered cards for better readability. Block rows have their own card background and border.
- **Edit Template panel: unified chip-based "Add blocks".** Quick blocks and schedule items are merged into one chip control with ⚡ icons, time labels, durations and a "+ Blank" chip. An action bar below has Select all / Deselect all, a date navigator for schedule items, and Add selected.
- **Edit Template panel: granular copy targets.** "Copy Mon to Mon–Fri" is replaced with tappable day chips and an "All" toggle, so you can copy a day's template to any combination of other days.
- **Timeline and pool autoscroll during drag.** Dragging an unscheduled task or quick block near the top or bottom edge of the timeline (or the unscheduled pool) now auto-scrolls smoothly.
- **Weekend column headers match weekdays.** Each weekend day now shows its own full header with open count and estimated time (e.g. "Sat 14   3 open · 2h 30m"), matching the weekday columns. The "Weekend" label is removed.
- **Edit Template panel: consistent row heights.** Time, duration and name fields in each block row are the same height.
- **Edit Template panel: chip labels truncate at 25 characters.** Long block names in the "Add blocks" chips are clipped with an ellipsis instead of stretching the chip.
- **Settings: Inbox and Sync forms hide when set.** Once the Inbox node or the Sync node is configured, the entry fields collapse to a summary line with a Remove button, matching the compact pattern used elsewhere.
- **Hide weekend toggle (5-day view).** Settings → "Hide weekend" appears when the span is set to 5 days. When enabled, the Saturday/Sunday column is hidden even if those days have open tasks. Disabled by default.

### Files changed

| File | Change |
|------|--------|
| `server.js` | `/features` now includes the server's hostname (used as the default server name for sync); version 1.5.1 |
| `index.html` | WorkFlowy template sync, Edit Template panel redesign (cards, unified chips, granular copy, autoscroll); version 1.5.1 |

## 1.5.0 (2026-11-08)

All-day notes no longer need a "WB-Notes" folder. They are plain bullets on the day, marked `!alld`, and the day can also hold checklists.

### Upgrading

Replace `server.js`, `index.html` and `mobile.html`, then **restart the server** and reload the phone page. Nothing is converted: old `WB-Notes` bullets keep showing their lines (after the new notes) until you delete them. An *empty* `WB-Notes` bullet on a past day is removed quietly (only while the Notes switch is on).

### What's new

- **All-day notes are bullets marked `!alld`.** The marker is hidden. Add `!alld1` to `!alld9` to set the order (lowest first; unnumbered notes follow in their place on the day). Desktop: right-click a note → **Order…**. Phone: the **Order** select in the note's edit sheet.
- **Checklists (`!list`).** On the Daily page, the add row's type button has a ☑ **Checklist** choice (type the name, press Enter); on the phone it is **+ Checklist**. Either creates a bullet marked `!list`; the desktop then opens its first item line. Its items are tasks. Checklists are left out of groups, counts and reminders.
- **The Daily page "Add to today" box is removed.** Add lines with the page's own **+ Add a task or line** row (a task there is a day task); Its type button (☐ / • / 1.) gained a ☑ Checklist choice. "Move notes in" and the rename pencil are gone.
- **Server fix:** the reminder and repeating-task scans skipped a hard-coded "WB-Notes". They now follow `NOTES_NAME` (and the legacy "WB-Notes"), and also skip `!list` and `!alld` bullets. `NOTES_NAME` is now only used to read old days.
- **Phone page link boxes start with `https://workflowy.com/#/`** (the unreleased 1.4.2 change).
- **Enter on a task line starts another task** (and on a numbered line another numbered line) in the editable Daily page and the board's outlines; it used to start a bullet. This is what makes a checklist easy to fill in.
- **A task added on the Daily page shows on the board straight away,** including one typed in the outline or added under a group. Typing in a Daily page line no longer holds back the board's redraw. (Lines added inside a checklist never show on the board.)
- **Phone page:** tap the day heading ("Wednesday, Oct 28 · Today ›") to open that day's whole outline in the zoom view: plain bullets, notes, groups, checklists and tasks, with the usual add row. The all-day note button uses the same note icon as the board. Only day notes sit inside the amber band (matching the board); checklist rows appear in their own plain card below, showing the done count ("☑ Packing 2/5 ›") and opening when tapped. Note text is 16px (up from 14px) and task titles are 15px. The add boxes are sized so the Add button can't slip past the right edge, and the checklist add box uses a 16px font so iOS doesn't zoom the page in when you tap it.
- **Day columns have one icon row:** a list-plus icon (Add task), a stack icon (Add group) and a note icon (All-day note). The task and group icons open an entry line beneath the row.
- **`WB-Notes` is retired:** nothing creates it any more (see Upgrading for what happens to old ones).
- The Notes switch (Settings → Features) covers checklists and all-day notes.

## 1.4.1 (2026-11-08)

Time blocking is now plan-then-Save (planned template blocks, Save and Cancel), opens from a right-click, template blocks stay out of the lists, and a new **Features** tab in Settings lets you turn off the features that write into WorkFlowy.

### Upgrading

Replace `server.js`, `index.html` and `mobile.html`, then **restart the server**. The switches are saved by the server in `weekboard-features.json` next to `server.js` (set `FEATURES_STATE` to put the file somewhere else). All four start on, so nothing changes until you turn one off.

### What's new

- **Feature switches (Settings → Features).** Four switches for the features that put things into WorkFlowy:
  - **Time blocking:** the panel, `^9am` times, quick blocks, the Day template and the automatic ticking of finished template blocks.
  - **Repeating tasks:** the server stops making copies of `!every` tasks, even with the board closed. `RECURRING=0` on the server still overrides the switch.
  - **Notes bullets:** creating the notes bullet and new note lines (all-day notes, the Daily page's add box and **Move bullets into notes**, and Notes on the phone page).
  - **Priority, estimate and reminder items:** the menu items that write `!p1`, `~30m` and `@2:30pm`.
  A feature that is off stays visible but greyed out, marked "· off in Settings" in menus with a hint on hover. Nothing already in WorkFlowy is changed, existing markers still show, and you can still type a marker yourself. The switches apply to every browser and to the phone page.
- **Blocks added to a day that doesn't exist yet now show up.** WorkFlowy creates a calendar day when the first thing is written under it, and its list of that new day can lag a moment. **Save** now reads the day again until the new blocks appear, and if the list still lags they show what was just created, so the block is on the timeline and the board straight away.
- **Template blocks are sorted by time.** In **Edit template…** each weekday lists its blocks earliest first, and a block moves to its place when you change its start time.
- **The Day template and quick blocks live on the server.** They used to sit in each browser (and travel only with **Share these settings between browsers**), so a second browser or computer showed an empty editor for a week that was already filled. They are now saved by the server in `weekboard-timeblocks.json` next to `server.js` (set `TIMEBLOCKS_STATE` to move it), and every browser reads the same ones. A browser that already has a template sends it up the first time it connects, if the server has none yet.
- **Start a weekday's template from the day.** In **Edit template…**, a **Use the N blocks on Wed, Oct 28** button copies the time-blocked tasks on the day shown in the panel into the weekday tab you are on (it asks first if that tab already has blocks). The template is separate from the tasks on a day, so an empty editor no longer looks like a mistake: it says so.
- **Time block… opens the panel.** Right-clicking a card and choosing **Time block…** now opens the full time blocking panel on that card's day (it used to open a small popup for that one task). This is also the way in on weekends, when today's 🕐 isn't on the board.
- **Template blocks stay out of Past due and Upcoming.** Blocks created from the template (tagged `!blk`) are left out of both lists, so a filled week doesn't flood Upcoming. Any template block still open on a day that has passed is marked done quietly when Past due loads, and loses its tag. Time-blocked tasks you made yourself still show.

### Files changed

| File | Change |
|------|--------|
| `server.js` | New `/features` switches (saved in `weekboard-features.json`, `FEATURES_STATE`), repeating tasks honour them; new `/timeblocks` store for the Day template, quick blocks, the show-template setting and left-out planned blocks (`weekboard-timeblocks.json`, `TIMEBLOCKS_STATE`); version 1.4.1 |
| `index.html` | Features tab in Settings, greyed-out items, **Time block…** opens the panel, template blocks left out of Past due and Upcoming; version 1.4.1 |
| `mobile.html` | Notes button and all-day note button follow the Notes switch; time blocks show as a chip and template blocks stay out of Past due and Upcoming; version 1.4.1 |
| `README.md`, `CHANGELOG.md` | Updated |

---

## 1.4.0 (2026-11-05)

Two major features: Mobile Notes on the phone page, and Time Blocking on the desktop board.

### Upgrading

1. Replace `server.js`, `index.html`, `mobile.html`, `README.md` and `CHANGELOG.md`.
2. **Restart the server.** The phone page now supports a Notes location setting.

### Mobile Notes (phone page)

Quick notes that sync with WorkFlowy, accessible from the phone page.

- **📝 Notes button** in the extras row (below Past due / Upcoming / Inbox), shown only after you configure a Notes location.
- **Notes location** (Settings): paste a WorkFlowy node link. Notes are stored as children of that node.
- **New note button** creates a note with the default title "Notes · Thu, Nov 5" (short date format, no year).
- **Full-screen editor** with auto-save (1-second debounce). Shows "Saving…" and "Saved ✓" status.
- **Delete via ⋯ menu** with confirmation prompt.
- **Empty notes discarded** if you tap Done without typing anything.
- **Encrypted notes** display as read-only (unlock with the passphrase to view).
- **Settings sync**: the Notes location is shared with your other devices when "Share settings across my devices" is on.

### Time Blocking (desktop board)

Schedule tasks to specific times on today's column.

- **Marker syntax**: Add `^9am`, `^9:30am`, or `^14:00` to a task's text to schedule it.
- **Blue pill badge** in the upper right of scheduled tasks showing "9 AM · 1h" (time + duration from estimate).
- **Green "▶ NOW" badge** when the current time falls within the task's scheduled window.
- **Yellow warning badge** for time conflicts (overlapping tasks).
- **Sorting**: Time-blocked tasks appear first (sorted by time), then unscheduled tasks below (sorted by priority).
- **🕐 button** on today's column header opens the time blocking panel.
- **Timeline panel**: A slide-out panel on the right showing:
  - Unscheduled tasks pool at the top (drag to schedule)
  - 30-minute increment timeline below (8 AM – 6 PM default working hours)
  - Drag a task from the pool to a time slot to schedule it
  - If the task has no estimate, you're prompted for a duration (default 30m)
- **Close** via ✕ button, click outside, or Escape key.

### Fixes after review

- **Notes button on the phone page no longer fails with "data is not iterable".** The note list was read as a plain list; WorkFlowy returns it inside `nodes`. The list is also rebuilt each time it loads, so a note deleted elsewhere drops off.
- **The ⋯ menu in the note editor works.** The editor covered the menu, so Delete note could not be tapped. The editor now sits under the menu.
- **Encrypted notes are recognised and stay read-only.** They were looked for as `[encrypted:` text, but the add-on writes `wbenc1.…`, so an encrypted note could be opened as plain text and overwritten when edited. They now open read-only, decrypted when the passphrase is unlocked.
- **Notes save once, in order.** A slow first save could be followed by a second "create" and make a duplicate note, and leaving the editor during a save could lose the note from the list. Saves now run one after another.
- **Notes save when you leave the page,** not only a second after you stop typing, and opening and closing a note without typing writes nothing.
- **Time-block badge moved to the lower right of the card,** so the hover buttons (Move and ✕) no longer cover it. Cards with a badge get a little extra room at the bottom.
- **Time blocking panel, tidied up.**
  - Cancel on the duration prompt now stops, so nothing is scheduled by accident. An invalid answer asks again, and an empty one schedules with no estimate.
  - Tasks at times like `^9:15am` or before or after working hours (`^7am`) now show in the panel; the grid stretches to include them.
  - Drag a scheduled task to another time to move it (the old `^` time is replaced, not repeated), or press its ✕ to take it off the schedule.
  - The ▶ NOW badge follows the clock every 30 seconds without redrawing the board.
- **Note titles are editable.** Tap the title at the top of the note editor to rename it. It saves with the note (a second after you stop typing, or when you tap Done). The new-note default "Notes · Thu, Nov 5" can be changed before you start. Titles of encrypted notes stay read-only. A title is plain text, so any bold or links in the old title are dropped when you rename.
- **Time blocking works on any day.**
  - The 🕐 panel has a day switcher: ‹ › arrows, a date box and a **Today** button. Open it from today's 🕐 and step to any other day to see that day's schedule and unscheduled tasks, and to drag tasks onto it.
  - Right-click any card and choose **Time block…** to open the panel on that card's day.
  - Time badges, the ⚠ conflict check and time-first sorting now apply on every day. ▶ NOW still shows only on today.
- **Markers are hidden on cards you type in, until you click in.** With **Edit cards in place** on, `!p1`, `~60m` and `^15:00` no longer show in the card's text. Their badges (P1, ⏱ 1h, 3 PM · 1h) show instead, on a line under the text for priority and estimate. Click into the card and the whole text, markers included, comes back for editing, and the badges step aside; leave it and they return. Leaving without a change saves nothing, and an edit keeps the markers unless you delete them. This also applies to tasks inside group cards.
- **A long time block fills its time in the panel.** A task of 1h from 3 PM now fills 3:00 to 4:00 as one block (and a 2h task fills two hours), instead of showing only in its first half hour. Blocks are drawn in half-hour steps, so a task that ends mid-slot fills that last slot.
- **Time blocks on the phone page.** Cards no longer show `^9am` or `!blk` as text. A time-blocked task shows one chip, such as "🕐 9:00 AM · 30m" (the length is its `~` estimate, 30m if none), and template blocks (`!blk`) are left out of Past due and Upcoming, as on the desktop, and time-blocked tasks sort first, earliest first, then by priority, as on the desktop. The panel itself stays desktop-only.
- **Time blocking templates can be added automatically (optional, off by default).** **Settings → Features** (the tab used to be called Writing; its wording now says which features write into WorkFlowy, with examples) has, under the Time blocking switch, a schedule for the server to write the Day template into WorkFlowy by itself: choose **Friday** (prepares next week) or **Monday** (prepares the current week), a time, and how many weeks (1 to 4, default 1), greyed out while Time blocking is off. It skips blocks already on a day and ones you left out, tags what it makes `!blk`, never adds a week twice, and catches up when the server starts if it was off. The panel works as before, and this is separate from it.
- **Time blocking is now plan, then Save.** Open a day and you see its real tasks plus that weekday's template blocks, faded and labelled "Planned:". Drag tasks, resize or edit blocks, drop quick blocks, add a block with **+ New block** (optionally into the template too), or press ✕ to leave a planned block out of that date. Nothing is written to WorkFlowy until you press **Save**, which lists what it will write and asks you to confirm; **Cancel** discards everything, and changing day or closing the panel with unsaved changes asks first. **Show my template on every day** (in the Day template foldout) turns the faded blocks off; it is on by default and kept on the server. **Edit template…** has a tab per weekday (time, length, name, **Copy Wed to Mon–Fri**), and **Save Nov 9–15 to WorkFlowy** writes a whole week's planned blocks at once. Blocks created from the template are tagged `!blk` (hidden like the other markers) and are marked done by themselves once their end time has passed. The template, quick blocks, the show/hide setting and left-out blocks are kept on the server (see below).
- **Plan day lists hide the markers.** The "Bring in" lists, the roll-forward dialog and the undo/confirm labels showed `!p1`, `~30m` and `^9am` as text. They now show the clean title with the P1 and ⏱ badges, as board cards do.
- **Done blocks stay on the timeline.** A checked-off time block remains in the time blocking panel, greyed with a ✓, so the day shows what happened. It can't be dragged or resized, and it still leaves the day's open total.
- **Quick blocks in the time blocking panel.** A new **Quick blocks** strip holds standard items: **Meeting** (30m), **Lunch** (1h) and **Appointment** (1h). Drag one onto the timeline and it asks how long (the usual length is filled in; Cancel adds nothing; an empty answer takes the usual length), then adds a task such as `Lunch ^12:00 ~45m` on the day the panel is showing. **+ New** adds your own (a name and a usual length), and ✕ on a chip removes it. The list is kept in the browser and shared with your other browsers when **Share these settings between browsers** is on (`tbPresets` is on the shared-settings list in `server.js` and `index.html`). **Restart the server** for the sharing.
- **Edit a time block from the panel.**
  - **Click a block** to open a small editor at the bottom of the panel: the start time (to the minute), the length (15-minute steps) and the **description**, which is the task's WorkFlowy note. **Save**, **Unschedule** and **Cancel**; Undo works. Saving a description alone leaves the time as it was; an encrypted note shows as read-only. Esc closes the editor first, then the panel.
  - **Drag a block's bottom edge** to change its length in 15-minute steps. A tip shows the new length and end time while you drag.
  - **The first line of a task's note shows under its title** on the block.
- **Week arrows moved to the header.** The ← This week → buttons are gone from the sidebar. The arrows now sit on either side of the date range at the top of the page, and clicking the date range (now a link) goes back to the current week.
- **The label in the desktop page's lower right** read "v1.3.9". It now follows the page's version, so it can't go stale.

### Files changed

| File | Change |
|------|--------|
| `server.js` | `cleanMobileSettings` now validates `notesLoc` for notes location; version 1.4.0 |
| `index.html` | Time blocking: marker parsing, badges, conflict detection, sorting, timeline panel; version 1.4.0 |
| `mobile.html` | Mobile Notes: notes location setting, notes button, notes list, full-screen editor with auto-save; version 1.4.0 |
| `README.md`, `CHANGELOG.md` | Updated |

---

## 1.3.9 (2026-11-06)

Priorities and estimates everywhere you see tasks, dates inside tasks in saved filters, tidier card buttons and popups, a dated today button on the phone, accessibility labels throughout, and the app icons.

### Upgrading

1. Replace `server.js`, `index.html`, `mobile.html`, `README.md` and `CHANGELOG.md`.
2. Add `icon-180.png`, `icon-192.png` and `icon-512.png` next to `server.js`, if you don't have them yet.
3. **Restart the server.** Saved filters, the phone page's settings and the phone page itself changed on the server side.

### Priorities and estimates on the phone page

- Tasks with `!p1`–`!p4` get a coloured left edge and a **P1**–**P4** badge. Tasks with `~45m` get a **⏱ 45m** badge. The markers are hidden from the task's text, as on the desktop board.
- **Sort by priority** (⋯ > Settings, on by default) lists urgent first and low last in each day, and within each day of Past due and Upcoming. A group sorts by its most urgent open task. The Inbox keeps its outline order.
- The setting is shared with your other devices when **Share settings across my devices** is on.

### Priorities and estimates in Panes, the Daily page and the item window

- Lines and cards with a priority get the same coloured edge. On outline lines, the edge sits next to the text at the line's own indent.
- In read mode, the markers are hidden and shown as **P1**–**P4** and **⏱** badges. In typing mode the markers stay in the text, so you can edit them, and the edge still shows.
- A Panes card that has a card colour keeps its colour stripe, and its priority shows as the badge.

### Saved filters: dates inside tasks

- A task that contains a WorkFlowy date (a date or date-and-time you inserted in WorkFlowy) is now due on **that date**. Otherwise it's due on the calendar day it sits on, as before.
  - A task sitting on today but dated next Tuesday shows under `due:nextweek`, not `due:today`.
  - A task outside the calendar with a date now counts for `due:` words, and is no longer `due:none`.
- Results outside a `due:` range now show their day as well, so a plain `p:1` filter shows each task's date and sorts by it.

### Accessibility

A scan of every control on the desktop and phone pages found five without a name that screen readers could announce. All five now have one:
- the task checkboxes on board cards, group cards, sub-item lists, the Daily page and Panes ("Done")
- the text box on cards you type in ("Task")
- the week arrows ← → ("Previous week", "Next week", with a tooltip)
- the date in Move tasks (now labelled "Move to")

A second scan found 36 desktop controls named only by their tooltip, which some screen readers don't read: refresh, the sidebar and Daily page buttons, the ✕ on every window, the outline line buttons (+ − < > ▾), the card's Move and Delete, the Panes column header buttons, the day and month arrows, and the ↗ links in report windows. Each now has a proper label, set where it's created and kept in step when its tooltip changes (Hide/Show the sidebar, Expand/Collapse). The phone page already had them. No runtime cost.

### Fixes

- **Priority and estimate changes work on formatted text.** A `!pN` or `~Nm` marker inside bold or italic, or after a non-breaking space, is now replaced when you set a new priority or estimate. Before, the old marker kept winning and a second one was added.
- **Saved filters work while WorkFlowy refuses the calendar lookup.** Every filter run now asks once for the calendar page (to show each result's day). A refusal such as a 429 used to fail the whole filter; now the results are listed without days, and only `due:` filters report the error.
- **The three reports open at one size.** Completed tasks, Saved filters and Encrypted items are 700 px wide and up to 700 px tall on the desktop page. The phone and narrow windows still fill the screen.
- **Phone page Sign out only shows in the hosted modes** (`vps`, `fly`), like the desktop page. In local mode there is no sign-in, and tapping it used to wipe the phone page's settings and land on a "not found" page. The server now tells the phone page which mode it runs in.
- **Phone today button shows the date.** The ⌂ in the phone page's header is now a small desk calendar: today's month over the day number (for example NOV / 5), same size as before. It updates itself just after midnight (one timer a day, no polling), and screen readers announce "Go to today, Thursday, November 5".
- **Reminder popup buttons on one line.** The bottom of the 🔔 popup is now a single row: **Save alerts** (Save early alerts only), **Remove** (when the task has a time) and a new **Cancel**, like the Repeat and Move popups.
- **Repeat popup shows only what applies.** The Mon–Sun boxes appear only for "Chosen weekdays…", and the ending options are hidden for "Does not repeat". Before, the weekday boxes always showed.
- **Fewer buttons on cards.** Hovering a week-board card now shows only **Move to a date** and **✕**. Reminder and Repeat moved to the right-click menu. Cards with "Edit cards in place" off now have a right-click menu too: Mark done, Set a reminder… (or Change the reminder…) and Repeat….
- **Set a reminder from the right-click menu.** Right-clicking a card you're editing now offers **Set a reminder…**, or **Change the reminder…** when the task already has a time. It opens the same popup as the 🔔 button, starting at the task's current time, and saves anything you've just typed first. In the same menu, the Estimate row is now 15m, 30m, 45m, 1h, 2h and 3h (1h30m is gone), so it fits on one line. When a task has no priority or no estimate, the ✕ shows as a subtle outline rather than a solid button.
- **"All done 🎉" is back,** on both pages. An empty day (and an empty weekend section or Plan day) says "All done 🎉" on the desktop board too, so the two pages match the other way round from 1.3.8.
- **App icons** (`icon-180.png`, `icon-192.png`, `icon-512.png`) are included, so installing the phone page as an app shows the icon. Browsers had logged an error for each missing icon.

### Files changed

| File | Change |
|------|--------|
| `server.js` | Dates inside tasks for `due:`, each result's day, the phone page's mode, the `prioSort` phone setting; version 1.3.9 |
| `index.html` | Priority edges and badges in Panes, the Daily page and the item window; card hover buttons (Move and ✕ only) and right-click menus; Reminder and Repeat popup fixes; "All done 🎉"; labels; version 1.3.9 |
| `mobile.html` | Priority and estimate badges, edges and sorting; Sort by priority setting; Sign out only when hosted; the dated today button with its midnight refresh; "All done 🎉"; version 1.3.9 |
| `icon-180.png`, `icon-192.png`, `icon-512.png` | Added |
| `tests/` | Added: the test suites (`verify*.js`, `syntax.js`, `a11y-scan.js`), `run-all.js` to run them all, and a short `README.md` |
| `README.md`, `CHANGELOG.md` | Updated |

### Tested

All against a stand-in WorkFlowy:

| Area | Checks |
|---|---|
| Saved filters, including the new date rule (dated tasks inside and outside the calendar, a task on today dated next week, `due:any` and `due:none`) | 29 |
| Phone page and desktop views in headless Edge (sort on and off, badges, edges, read and typing modes, the shared setting) | 12 |
| Sign out hidden in local mode, shown when hosted | 3 |
| Accessibility scan of both pages across 15 views and menus | no unnamed controls, and no controls named only by a tooltip |
| Card buttons, right-click menus, Reminder and Repeat popups, phone today button (including a faked-clock midnight flip) | checked on screen with screenshots; reviewed by Vera |

The 1.3.8 suites were rerun and still pass (see Tested under 1.3.8).

## 1.3.8 (2026-11-05)

Priorities, time estimates and saved filters, plus fixes from a code review and from a security and UI-consistency review.

### Upgrading

1. Replace `server.js`, `index.html`, `mobile.html` and `README.md`, and add `.gitignore`.
2. **Restart the server.** It has a new route, `/filter`.

Nothing else is needed. There are no new server settings, and existing settings files, card colours and sign-in sessions work as before (sessions still end at a restart, as always).

Two new browser settings come with the features below:
- **Sort by priority** is on by default. Tasks without a priority marker keep their outline order, so nothing moves until you add markers.
- **Plan day hours** is off (0) by default, which keeps the existing task-count meter.

### New: priorities

- Put `!p1` (urgent), `!p2` (high), `!p3` (medium) or `!p4` (low) in a task's text. A task with none is normal.
- Right-click a card: the **Priority** row sets one, or clears it if you click the current one again. Undo works.
- Cards get a coloured left edge: red, orange, blue or grey. With **Edit cards in place** off, the marker is hidden and a **P1**–**P4** badge shows instead.
- **Settings > Week board > Sort by priority** (on by default) shows urgent first, then high, medium, normal and low.
  - Within each level, outline order is kept.
  - A group card sorts by its most urgent open task.
  - Off gives the plain outline order.

### New: time estimates

- Put `~15m`, `~45m`, `~1h`, `~1h30m` or `~1.5h` in a task's text, or use the **Estimate** row in the card's right-click menu. Undo works.
- Each day's header shows the open time estimated, for example "4 open · 2h 15m". Hovering over it says how many open tasks have no estimate.
- **Settings > Plan day > Plan day hours**: set the hours you have for tasks, and the Plan day meter adds up estimates instead of counting tasks ("5h 30m of 6h planned").
  - The meter turns amber at 90% and red when over, and notes how many tasks have no estimate.
  - 0 keeps the task-count limit.
- The Add task box keeps markers after date words: `Call Bob fri !p1 ~30m` goes to Friday as "Call Bob !p1 ~30m".
- Push reminders leave the priority and estimate markers out of the message.

### New: saved filters

- **Reports > Saved filters** searches your whole outline (the same server copy as Search) and lists matching tasks with their priority, estimate, day and path. A footer totals the estimated time.
  - Tick a task to complete it.
  - Click a task to open it in the item window.
  - **↗** opens it in WorkFlowy.
- **Filter words** (the **?** button in the window lists them):
  - Ordinary words, `"phrases"` and `-words`; `#tag` and `@person` match whole words.
  - `p:1`, `p:1-2`, `p:none`, `p:any`
  - `due:today`, `tomorrow`, `overdue` (last 60 days), `week`, `nextweek`, `lastweek`, `7d`, `2026-11-04`, `2026-11-01..2026-11-15`, `none`, `any`
  - `est:none`, `est:any`, `est:<30m`, `est:>=1h`
  - `is:open` (the default), `is:done`, `is:any`, and `is:all` to include bullets as well as tasks
  - `under:"Project Alpha"`, `-under:Archive`
- One filter may hold up to 50 words. A date range may cover up to 120 days. Up to 500 results are listed.
- **Save…** names the current filter. Saved filters are kept in the browser, and shared when **Share these settings between browsers** is on. Four starters are included: Urgent and high, Overdue, This week, and This week with no estimate.
- **How dates are found:** WorkFlowy's API turns `2026-11` into the real calendar month node.
  - The server asks once per month and remembers the answer, then reads each day page's date from WorkFlowy's own date tag in its name.
  - It checks one day against the API before trusting the names. If the names can't be read, it asks WorkFlowy about each day instead, which is slower the first time.
  - Checked read-only on a real account (2,355 items, 58 day pages): `due:today`, `week`, `nextweek`, `overdue`, `none` and `any` all matched WorkFlowy's own day-by-day lookup exactly.

### Fixes from the code review

**Counted repeating tasks could repeat forever** (medium)
The `!every … xN` marker is read from the task's plain text, but the copy is made from the stored text, which can hold formatting. When the marker was bold, split by formatting (`<b>!every week</b> x3`) or came after a non-breaking space, the counter wasn't found and the copy kept the same `xN`, so the series never ended.
- The server now finds and lowers the counter in the stored text too.
- If it still can't find the counter, it makes no copy and logs `Repeating task <id>: couldn't find its xN counter…`.
- Repeats without a counter, and repeats ending on an `until` date, were never affected.

**Repeated outline downloads while WorkFlowy is rate-limiting** (low)
The one-minute gap between full-outline downloads was measured from the last *successful* download. After a refused (429) download, every search once the copy was over 5 minutes old asked WorkFlowy again and waited for that to fail. The gap now counts every attempt.

**`ASSUME_HTTPS=1` was honoured on Fly** (low, hosted modes)
`ASSUME_HTTPS` is meant only for a proxy on the same machine, but it checked `HOST` before the Fly default (`0.0.0.0`) was applied. It now checks the address the server actually listens on. Fly's own proxy always uses HTTPS, so this was a trap for a misconfiguration rather than an open hole.

**Failed sign-in records were not cleaned up** (low, hosted modes)
Addresses with 1 to 4 wrong passwords were never removed. Once the list passed 5,000 entries, the whole list was cleared, *including active lockouts*, which a guesser using many addresses could trigger on purpose.
- A record is now dropped once its last wrong password is more than 15 minutes old. Active lockouts are always kept.
- Old wrong passwords no longer count toward a new lockout.
- The "clear everything at 5,000" step is gone.
- The lockout itself is unchanged: 5 wrong passwords lock an address out for 15 minutes.

**Shared settings and card colours could lose a change** (very low)
`/d/settings`, `/m/settings` and `/colors` read their file, waited for the request body, then wrote, so two saves arriving together could overwrite each other. The file is now read after the body has arrived, so the read, merge and write happen in one uninterrupted step.

**Proxied API responses kept WorkFlowy's content type** (very low)
Responses passed through `/api/v1/...` copied WorkFlowy's `Content-Type`, so an HTML error page from upstream would have been served as a page from the board's own address. They're now always sent as `application/json`.

### Fixes from the security and UI-consistency review

- **Saved filters** are capped at 50 words, as noted above. Thousands of `#tag` words could otherwise keep the server busy for seconds.
- **Phone page Sign out** now clears the browser's storage, like the desktop page, so no Inbox, settings or names stay on a shared phone.
- **ntfy warning** in the README now says plainly that ntfy.sh topics are public, and points to `NTFY_TOKEN` or your own ntfy server for privacy.
- **Keyboard focus:** the Completed tasks, Encrypted items and Saved filters windows move focus into the window when it opens, and back to the Reports button when it closes.
- **Colours:**
  - Priority edges and badges, and the warning colours (meter over or near its limit, late badges, delete buttons, the update link, error text), now come from the theme, with lighter versions in dark mode.
  - The P1–P3 badges have at least 4.5:1 text contrast in both themes. P2 was 3.1:1.
  - Every priority edge stands out at least 3:1 from its card.
  - In dark mode, the browser's own controls (number and date boxes, drop-down lists, spin arrows and scrollbars) are drawn dark too. They used to stay white in Settings, Completed tasks, Saved filters and Move tasks.
  - The number boxes in Settings are all the same width (Plan day hours was wider than Plan day limit).
- **Phone page wording:** "Show completed" (it said "Show done" in one place and "Show completed tasks" in another), and "All done" without the 🎉, matching the desktop page.

### Added

- **`.gitignore`** keeps these out of git:
  - `envset.cmd` and `.env` files
  - the runtime files `desktop-settings.json`, `mobile-settings.json` and `card-colors.json`
  - backups (`*.bak*`), `.tmp/` and `node_modules/`
  - `.cursor/`, which can hold editor and staff access tokens
- **`CHANGELOG.md`**: this file.

### Not covered yet

- The phone page shows the priority and estimate markers as plain text, with no badges or sorting.
- The Panes, the Daily page and the item window don't show priority colours or badges.
- Date filters see the calendar day a task sits on, not a WorkFlowy date tag inside the task.

### Files changed

| File | Change |
|------|--------|
| `server.js` | Review fixes; priority and estimate markers; calendar lookups; `/filter` with its limits; markers left out of push reminders; version 1.3.8 |
| `index.html` | Priorities, estimates, Plan day hours, the Saved filters window, focus handling, theme colours; version 1.3.8 |
| `mobile.html` | Sign out clears storage; "Show completed" wording; version 1.3.8 |
| `README.md` | What's new, usage for the new features, ntfy warning, phone wording |
| `.gitignore`, `CHANGELOG.md` | New |

The new browser settings `prioSort`, `planHours` and `filters` are on the shared-settings list in both `server.js` and `index.html`.

### Tested

Everything was tested against a stand-in WorkFlowy server, and the `due:` filters were also checked read-only on a real account. 138 checks passed:

| Area | Checks | What they covered |
|---|---|---|
| Review fixes | 18 | Repeat counter in plain, bold and `&nbsp;` text; saves arriving at the same moment; rate limiting; HTTPS on Fly and behind a same-machine proxy; sign-in lockout; proxy content type |
| Filters and helpers | 27 | Marker reading and writing; Add-box date words with markers; every filter word and its errors; month lookups cached; unreadable day names falling back to per-day lookups |
| Board in headless Edge | 17 | Sort order; colour classes; day totals; the right-click Priority and Estimate rows saving and undoing; plain-card badges; the Plan day hours meter; the Saved filters window |
| Review fixes in Edge | 22 | 50-word cap; badge contrast in both themes; edge contrast in both themes; focus in and back for three windows; phone wording; no script errors |
| Real account, read-only | 6 | `due:today`, `week`, `nextweek`, `overdue`, `none` and `any` matched WorkFlowy's own lookup |
| Crypt add-on | 48 | Its own test suite, unaffected |

## 1.3.7

- **Repeating tasks.** Right-click a card and choose **Repeat…**. Pick every day, every weekday (Mon–Fri), every week, every 2 weeks, chosen weekdays (for example Mon, Wed, Fri), every month (same date or last day) or every year, and optionally an end date or a number of times. The server makes the next copy ahead of time, counted from the due date; if that date has already passed, it lands on the next date still ahead. See "Repeating tasks" below.
- **Undo for deletes.** Deleting a card, a line, a Daily page item or an all-day note shows a toast with **Undo**. It puts the item back with everything inside it, in its old place.
- **Save check.** Before a card or note is saved, the board checks that it hasn't been changed in WorkFlowy (or another tab) since you opened it. If it has, you choose: **OK** replaces it with your version, **Cancel** keeps the WorkFlowy version.
- **Unsaved status and leave-page warning.** Cards, notes, all-day notes and table cells show **Unsaved…** while a change waits to be saved (in the Daily page's save indicator, or a small pill at the bottom left), then **Saved ✓**. Closing or reloading the tab with a change waiting shows the browser's warning.
- **Tags and people are clickable.** `#tag` and `@person` in a card show with a grey underline, like in WorkFlowy, and a click searches your outline for that word. In a card you are editing, a click on a tag just places the cursor. `@2:30pm` and `@9` are reminder times, not people. WorkFlowy's API stores tags and mentions as plain text in the task, so nothing extra is saved.
- **Share settings between browsers.** **Settings > Week board > Share these settings between browsers** keeps your layout and options (columns, views, week start, all-day notes, panels and so on) on the server, so every browser with it switched on shows the same ones. A browser picks up changes when you return to its tab; turning it on in a second browser asks whether to use the shared settings or replace them. Window sizes and what is folded open stay per browser. The server also remembers the switch, in `desktop-settings.json`, so a browser that lost its saved data loads those choices again. Turning the switch off, or **Sign out**, tells the server to stop. It is a separate file from the phone's shared settings, and `MOBILE_SYNC=off` switches both off.
- **Phone page parity.** All-day notes, early-alert checkboxes, Repeat…, clickable tags and a Search screen (see "Using it on a phone or tablet").
- **Two tabs stay in step.** When you change something in one tab, the other refreshes by itself once you stop typing in it.
- **Tables** show as tables (with *Show as outline* and back), **Move to a day…** in the right-click menu, **early reminders** (`!1h`, `!1d`, `!1w`), a **weekend column** in the 5-day view, a **week start** choice (Monday or Sunday) for 7 days, **all-day notes** on each day, and the right-click menu on cards in the week board. Menus no longer show key hints, and the error bar has a **Dismiss** button.

## 1.3.6

- **A readable message when WorkFlowy is busy.** If WorkFlowy answers "Rate limit exceeded", the board now says "WorkFlowy is busy: too many requests at once. Wait about 4 seconds and try again." instead of showing the raw error.
- **Panes stays open after a reload.** Like Plan day, Panes is remembered for the browser tab, so reloading the page (or pulling to refresh) comes back to it. Closing it with **Week board** or **Esc** returns to the normal board on the next reload.
- **Plan day has the Week board button and title.** The Plan day view now starts with the same bar as Panes: a **← Week board** button on the left and the title **Plan day**.
- **Edit like a text editor (every Panes view).** This is on by default. In Outline, Cards and Kanban views and in Calendar columns, every card or line is a live text field. The Daily page works the same way, with a pencil / open-book button in its header: the notes bullet is read-only there (rename it from the ⋯ menu) and can't be deleted, and a task can't be made at the top of a day (tasks at the top belong on the board cards). The item window (opened from search, or from the Panes) works the same way, with its own pencil / open-book button in its top bar; the item's own name is not editable there yet. In Kanban, the right-click menu on a card has *Move to “<title>”* to send it to another title. The button in the column header switches between editing (a pencil) and reading (an open book, with the plain cards and the pop-up editor). **⋯ > Switch to reading / Switch to editing** does the same. Hide completed is now in Settings > Panes, and the calendar dots follow it. Click anywhere in a line and type, with no double-click and no edit box. Changes save about a second after you stop typing (the Panes bar shows *Saving…* and *Saved ✓*), and WorkFlowy's "busy" answers are waited out and retried. **↑ / ↓** (and **←** at the start, **→** at the end of a line) move between lines. **Enter** adds a new line at the end of the list the line belongs to: WorkFlowy can't insert a line in the middle, so on a line that isn't last the board says so. A new line is only created in WorkFlowy once you type something into it. **Tab** indents under the line above, **Shift+Tab** outdents, **Backspace** on an empty line removes it (a line that has lines or a note inside is never deleted this way), and **Esc** leaves the line. Lines containing protected (Encrypt) text still open the usual editor when clicked, and notes are still edited with the toggle off. It is remembered per column and is off by default. In Edit mode the hover buttons (`+ − > <` and ⌖) are hidden and the column shows a thin accent line along its top edge, and the header button shows a pencil (an open book in reading mode). The grey **(n)** hidden-line counts are hidden on lines you can type in. More keys replace them: **Alt+Enter** adds a line inside the current one, **Ctrl/Cmd+↓ / ↑** unfolds or folds it, **Ctrl/Cmd+Enter** ticks a task, **Shift+Enter** opens the line's note as a field right under it (Enter adds a line inside the note, Shift+Enter or Esc comes back to the line, ↓ from the line and ↑ from the start of the note move between them, an emptied note is removed; encrypted notes still use the pop-up editor), **Ctrl+Shift+→ / ←** zooms in or up one level, and **Alt+Shift+D** deletes the line (after asking; Ctrl+Shift+D also works on Windows). On a Mac, read Alt as **Option** and Ctrl as **Cmd** (zoom stays **Control+Shift+→ / ←**); the **⌨ Keys** list shows both. **Right-click a line** for a menu: line type (bullet, task, heading 1 to 3), move to the top or bottom of its list, open in WorkFlowy, copy the link and delete. **Ctrl+/** (or the **⌨ Keys** button in the Panes bar) lists all the shortcuts. **Alt+Shift+T** changes the line's type, stepping through bullet, task, numbered, heading 1 to 3 and back (it isn't Ctrl+Shift+T because browsers keep that for reopening a tab). **Encrypt add-on:** an encrypted line shows as a 🔒 row; click it or press Enter on it to unlock it and edit the readable text right there, and it closes again when you leave the line. **Alt+Shift+E (or Ctrl+Shift+E)** encrypts the selected words or the whole line, or takes the encryption off the part the cursor is in. **Undo:** deleting a line (or several) and **Tab** (indent) can be undone with the **Undo** button that appears for a few seconds, or **Alt+Shift+Z** (Ctrl/Cmd+Z when you are not typing in a line); an undone delete recreates the lines, with what was inside them, in their old place but with new links, and Shift+Tab (outdent) already had Undo. **Selecting several lines:** press **Shift+↓** at the end of a line (or **Shift+↑** at its start) to select it and the next line, keep pressing to extend, or **Shift+click** another line. **Delete** or **Backspace** removes them all after asking (lines inside them go too), **Esc** clears the selection, and right-click offers the same delete. **Pasting several lines** puts the first at the cursor and adds the rest at the end of the list, keeping their indentation (and turning `- [ ]` into tasks and `#` into headings). Outside Edit mode everything is as before. The Daily page is next.
- **Plan day and Panes no longer stay open together.** Opening Panes ends Plan day, and opening Plan day closes Panes, so the **Week board** button always takes you to the week board.
- **Several Kanban titles side by side.** In a Kanban column, a number selector next to the title drop-down (1 to 5, default 1) sets how many titles to show. Each shows in its own part of the column with its own drop-down, so you pick which titles. Choosing a title that is already showing swaps the two. The number and the choices are remembered for each column. Drag a card onto any title in the strip that appears while dragging, or onto a card to make it a child. Drag the handle between two titles to change their widths, or the right edge of the last title to make it wider or narrower (the column grows with it); double-click a handle for equal widths. To give every title the same width, set one by dragging, then choose **Make all titles the same width** in the column's **⋯** menu: every title takes the width of the one you set last (the first, if you haven't set one), and the column grows or shrinks to fit; the widths are remembered for each column.
- **Fill the whole pane view with one column.** Every column's header has a **⤢** button that makes that column fill the whole Panes area. Press **⤡** or **Esc** to get the other columns back. It is remembered for the browser tab, so a reload keeps it. In a Kanban column the titles stretch to fill the space in proportion to their saved widths; going back restores the widths you had.

## 1.3.4

- **Past day alerts.** A day on the board that has gone by and still has open tasks can be marked. In **Settings > Week board**, **Past day alerts** turns this on or off (on by default). When it is on, **Alert with count** shows a red **⚠ N open** at the top of the day, and **Highlight left edge** draws a red edge down the day's column. Use either or both. Past due itself works as before: it is only the days before the first day shown.
- **Home fixes.** Home's Outline view now works even when the server hasn't been restarted with the newest `server.js`, and the Home column no longer disappears when the page is reloaded.

## 1.3.3

- **WorkFlowy shortcuts as pane columns.** In **Settings > Panes > Add a column** you can type a WorkFlowy shortcut name such as `home` or `inbox` instead of a link, or pick one from the new **Use a WorkFlowy shortcut** list. The board looks up the node the shortcut points to and adds it by its real id, so the Outline, Kanban and zoom views all work on it. `server.js` gains two routes for this (`/targets` and `/resolve-target`), so **restart the server** after updating. A shortcut whose node has nothing under it yet can't be resolved; paste its link instead.
- **A top-level "Home" column.** **Settings > Panes > Top level (Home) > Add Home** adds a column holding everything at the very top of your outline. It works like any other column (Cards, Outline, Kanban, zoom, drag and drop, colours); new items you add land at the top level. It has no *Open in the item window* entry, because the top of the outline isn't a node. `server.js` treats the top level as the API's `None`, so **restart the server** after updating.
- **Lines grouped under H1 headings (Outline view).** In Home's Outline, each H1 heading shows the lines that follow it, up to the next H1, indented beneath it. The groups start open; close one with its ▾, or use Expand all / Collapse all (which also act on the groups). This is display only: nothing is moved in WorkFlowy. It is on by default for Home; the column's **⋯** menu has **Group lines under H1 headings** to turn it off (or on for another column). Lines drawn under a heading can't be outdented, and a line can only be indented under another line in the same group. Only H1 groups for now.

## 1.3.2

1.3.2 adds the Panes view on the desktop. `server.js` has a new `/colors` route (for card colours), so **restart the server** after updating.

- **Panes view (desktop).** The **Panes** button (the folded-sheet icon) next to **Plan day** (or the **B** key) switches the page to a Kanban-style view where each node you choose is a column. Choose them in **Settings > Panes**: paste a node's WorkFlowy link or id, **or a WorkFlowy shortcut name such as `home` or `inbox`** (or pick one from **Use a WorkFlowy shortcut**; the board turns it into the node's real id), pick one of your Plan day sources, paste a WorkFlowy link that has `?panes=…` to add every node it names, or add a **calendar** column. A column is expanded or collapsed to a narrow strip showing its name and card count (click the ▾ or the strip; **Fold columns / Unfold columns** do every column). Each column's header has a three-icon **view switch** (▦ **Cards**, ☰ **Outline**, ▥ **Kanban**); the **⋯** menu has the rest. **Cards** (the node's children as cards), **Outline** (a WorkFlowy-style tree, folded by default, and **click a line's bullet to zoom into it** (tasks have a ⌖ button on hover): the column then starts at that line, with a path above (Parent › Line: ‹ goes up one level, ⌂ goes straight to the top when you are two or more levels deep, any step goes back to it) that is remembered in this browser; ▾/▸ opens or folds a line, the small **⊞ / ⊟** buttons in the column header (also in the **⋯** menu) expand or collapse the whole column or day, any depth, tasks with check boxes), **Kanban** (the node's children are the *titles*, such as To do / Doing / Done: a drop-down at the top lists them with card counts and shows one title's cards at a time; the choice is remembered, choosing a title reads it again from WorkFlowy (the cards are always live; what is inside a card comes from the server's copy of your outline, which the ↻ in the Panes bar refreshes), and cards that have lines inside show ▸ with a count and open in place, where each line is a smaller card, to any depth. **Drag any card or line**: drop it on another card to make it a child of that card (it goes to the bottom of that card's lines), on a title (every title appears as a drop target while you drag) to make it a card of that title, or on another column. A card can't be dropped inside itself. Hover a card for **+** (add a line inside) and **−** (delete). **Card colours:** hover a card and press ● to give it one of six colours (red, orange, yellow, green, blue, purple) or none; the card gets a stripe and a faint tint. WorkFlowy has no colour for a bullet, so the colours are kept by the server in `card-colors.json` beside `server.js` (set `CARD_COLORS_FILE` to put it elsewhere), and every browser shows the same ones. This needs the 1.3.2 `server.js` (it has the `/colors` route), and a restart), plus Open in the item window, Move left / right and Remove. A **Calendar** column shows WorkFlowy's own calendar days: a strip of 3, 5 or 7 days (choose in the column's **⋯** menu; remembered per column) with a dot on days that have items (‹ › move by that many days, **Today** returns, 📅 opens a date picker to jump), and the chosen day's items below. **Everything edits in place**: click a card or an outline line to edit its text and note where it is (dates and formatting are kept; Enter saves, Esc cancels), use ☐/Bullet/Numbered in the editor to change a line's type, **+** adds a line under a line, **>** and **<** indent and outdent, **−** deletes, and **+ Add a card** at the bottom of a column or a day adds there (the small button beside the box cycles the new line's type: • bullet, ☐ task, 1. numbered; your last choice is remembered). Hover a card and press ⤢ (or Ctrl/Cmd-click) to open it in the item window instead. Drag a card to another column to move it there (to the bottom), or onto a calendar column to move it to the chosen day. **Hide done** hides completed lines; changes are undoable where the Daily page's are. **Drag a column's right edge to change its width** (double-click the edge to reset it). The column list, widths, views, collapsed columns and opened outline lines are saved in this browser. WorkFlowy's API can only place a line at the top or bottom of a level, so new lines go at the end of their level. Esc or **← Week board** returns; Plan day is unchanged.
- **Editing around a date keeps the date whole.** Editing the words before and after a WorkFlowy date (for example "Sun, Oct 25") in a card or line, on the desktop and on the phone page, no longer pulls words inside the date or corrupts it.

## 1.3.1

- **Encrypted items report.** **Reports > 🔒 Encrypted items** lists every item in your outline whose name or note holds text from the Encryption add-on, grouped by where it sits, with a badge for name, note or both (and how many encrypted values). Encrypted text is shown as 🔒 and the server never sends it, only the lock. Click an item to open it in the item window, **↗** opens it in WorkFlowy, **Refresh index** re-reads your outline (once a minute) and **Copy as text** copies the list. It reads the same outline index as Search, so a very recent change may need a refresh.

## 1.3.0 (since 1.2.1)

- **A phone page.** Open `/m` on your phone for a version built for small screens, while the desktop board stays exactly as it was. A strip of Mon–Sun chips at the top shows how many tasks are open each day; tap a day to see its tasks full width, or swipe the list left and right to change day. Tick a task to complete it, tap it (or its **⋯**) to edit it, move it to another day, or delete it, and type in the bar at the bottom to add a task to the day. **Show completed** reveals finished tasks, the **‹ ›** buttons change week, **⌂** jumps to today. Phones that open the main address are sent to `/m` automatically; **⋯ > Open the desktop page** in the phone page goes the other way for that session (or add `?desktop=1` to the address).
- **Install it like an app.** The board now has a web app manifest and icons, so on Android (Chrome menu > **Install app** / **Add to Home screen**) and iPhone (Safari Share > **Add to Home Screen**) it opens full-screen with its own icon and starts on the phone page. The install option only appears on an `https://` address (Option 3 or a Tailscale address; see "Using it on a phone" below).
- **Groups.** Tasks indented under a plain bullet show as a collapsible group (the bullet's name, an open count and its tasks), each with its own **+ Add task** that adds under that bullet. **⋯ > Settings > Tasks under bullets** chooses Group, Flatten (tasks listed in order, each tagged with its bullet) or Off. Old `WB-Notes` bullets, `!list` checklists and `!alld` notes are never treated as groups. Moving a grouped task puts it on the other day's top level. Each group header has its own **⋯** button: **Move group to top** (one request; Undo puts it back), **Move group to today**, and **Move group to another day…**. The group's tasks move with it. Creating or renaming groups stays on the desktop page.
- **Notes window (desktop, 1.5.3).** A **📝 Notes** button sits right of **📥 Inbox**, with the number of notes. Click it, or press **N** when you're not typing, to open the Notes window. It shows the same notes as the phone page: each note is an item under your notes node, its name is the title and its note is the text.
  - **Left:** **+ New note**, a **search** box (title and text; encrypted words aren't searched), and the notes, newest first. Each takes the same two lines: its title, then the first line of its text (both cut with … when long; hover for the full title, and "No text" when there's nothing yet); a grey lock marks a note with encrypted text, `‹secret›` stands for encrypted words, and a note that is all encrypted reads "Encrypted note". ↑ / ↓ move through the list.
  - **Right:** the open note. Click the title to rename it, type in the text below. It saves a second after you stop typing, and when you switch notes or close the window (the status bar shows when). A new note is titled "Notes · Tue, Nov 10" until you rename it, and goes to the top. **⋯ > Delete note** asks first, and **Undo** brings it back (with a new link).
  - **Status bar** along the bottom, like a code editor's: on the left, how many notes there are (or "2 of 9 notes match" while searching); on the right, for the open note, the line and column of the cursor (and how many characters are selected), words and characters, whether its encrypted parts are locked or unlocked, and the save state: *Unsaved changes*, *Saving…*, *Saved 2:41 PM*, or *Not saved* with the reason in red.
  - **Encryption (Encrypt add-on):** select words and press **Encrypt** (or Ctrl/Cmd+Shift+E; Alt+Shift+E). They show as `⟦…⟧` and are encrypted every time the note saves. A note with encrypted text opens read-only with `‹secret›`; **Unlock** asks for your passphrase (the add-on's own dialog) and shows each part as ⟦readable⟧ text you can edit. Put the cursor in a ⟦part⟧ and press **Decrypt** to save it as plain text again. **⋯ > Lock encryption**, or the add-on's idle lock, saves the note encrypted and shows it locked again; closing the window does the same. Without the add-on, encrypted notes are read-only.
  - **Where it finds your notes:** **Settings > Week board > Notes** (paste the node's link or id), or, if that is empty, the phone page's **Notes location** when the phone page shares its settings. The button is hidden while neither is set. **Set Notes** checks the phone's location first: the same node changes nothing (the board keeps following the phone); a different node asks **Use on this board only** (the phone keeps its own), **Use for both** (the phone's shared location changes too, so both pages use it), or **Cancel**.
- **Inbox button (desktop).** A **📥 Inbox** button sits just left of **Reports** under the Daily page, with a count of the open items directly in your Inbox. Click it, or press **I** when you're not typing, to open the Inbox in the item window, where you can edit everything in it (any item type); **← Panes** (or Esc) returns. Drag a task or group card onto the button to send it to the end of the Inbox (Undo puts it back). Set it in **Settings > Week board > Inbox** by pasting the node's WorkFlowy link or id, or by picking one of your Plan day sources. It is saved in this browser. Plan day is unchanged.
- **Open a bullet.** Click into any bullet to see and edit what is under it. On the desktop board a group card has an **Open ▸** button that opens the item view (everything under the bullet, any type, editable), and **← Panes** brings you back. On the phone page a **›** on a bullet, heading, group or section (or **› Open** in its **⋯** menu) opens that item as its own page: a **‹ Back** button and a breadcrumb (for example *Inbox › Project X › Sub idea*, tap a part to jump there) at the top, then everything under it, whatever its type. Each line has its own **›** to go one level deeper and its **⋯** menu (Edit, Open, Out one level, Move under…, Move to the Inbox, Change type, Delete). The row at the bottom adds a task, bullet or numbered item under the open item. Plan day is unchanged.
- **Past due and Upcoming.** Two buttons under the day strip show how many open tasks you have in the last 14 days before today and the next 14 days after it (counting tasks under bullets). Tap one to see them by day, oldest first; tap a day heading to jump to that day. In Past due, **Move all N to today…** moves everything shown to the end of today (it's undoable), and any task's **⋯** menu has **Move to today**.
- **Date words.** The add bar understands `tomorrow`, `fri`, `next mon`, `11/5`, `Nov 5`, `in 3 days` and `next week` at the end of the text: "Call dentist fri" adds "Call dentist" to Friday, and a hint under the box shows where it will go. Tap the hint to add the text to the current day exactly as typed.
- **Undo.** Completing or reopening a task, adding, editing, moving (including Move all to today) and reminder changes show a toast with **Undo** for a few seconds. **⋯ > Undo: …** in the main menu undoes the latest one later. Deleting can't be undone.
- **Reminders.** A task's **⋯** menu has **Set reminder…** / **Change reminder…**: pick a time (or In 30 minutes / In 1 hour for a task on today), or remove it. The time is stored in the task's text as `@HH:MM`, the same as on the desktop board, so push and popup reminders work from it. A reminder that comes from a WorkFlowy date tag, and any formatted or encrypted task, is changed on the desktop page.
- **Settings.** **⋯ > Settings** has: Tasks under bullets (Group / Flatten / Off), Show Past due, Show Upcoming (turning one off removes its button and skips its background loading), Show completed, and Week length (7 days Mon–Sun, 7 days Sun–Sat, or 5 days Mon–Fri). They are saved in that browser.
- **Unlock encryption (read-only).** Text made with the Encryption add-on shows as 🔒. **⋯ > Unlock encryption…** asks for your passphrase and then shows the decrypted text between ⟦ ⟧ in names and notes, for the day, the Inbox and its sections. The passphrase is checked against real encrypted text on screen, and a wrong one is refused. While unlocked, a green bar above the list says how many items on screen were opened (with a **Lock** button), and each opened item has a green left edge and a 🔓 so it stands out from plain items; items that stay locked are not marked. It is read-only: encrypted items still have no Edit on the phone, and nothing is ever re-encrypted or written back. The passphrase and the decrypted text stay in the page's memory only (never in browser storage, never sent anywhere); **⋯ > Lock encryption**, a reload, or five minutes away forgets them. It needs an `https://` address (or `localhost`), like the add-on. Text made with a different passphrase stays 🔒. Each token takes a moment to open (the key is derived 600,000 times), so a long list fills in a few items at a time.
- **Inbox sections.** In the Inbox, a heading (H1, H2 or H3) is a **section** that holds anything: tasks (with checkboxes), bullets and numbered lines, shown as a small outline under the heading and collapsible like a group. Every Inbox item's **⋯** menu has **⇥ Move under…** (lists the headings; the item goes to the end of the one you pick), and an item inside a section has **⇤ Out of section** (back to the end of the Inbox). Every item in the Inbox (bullets, numbered lines and headings, as well as tasks) has **✎ Edit** on its ⋯ menu, and a section or group header has **✎ Rename…**; Formatted text (a date, a link, bold) is edited as its visible words and keeps its tags where they are, the same way the desktop board does; only encrypted text has no Edit on the phone. A section has its own add row, **[type] [+ Add item] [Add]**: the type picker on the left (shows ☐, • or 1.; Task, Bullet or Numbered; your choice is remembered on that device), the text box, and an **Add** button (Enter does the same, and the box stays focused for the next item). A plain group has the same row without the picker (**+ Add task**), and its **⋯** menu moves the whole section to the top or to a day, changes its type, or deletes it while it is empty. Sections show one level, always (they ignore **Tasks under bullets**); plain bullets that hold tasks stay groups, and days are unchanged (a heading with tasks there is still a group). The Inbox count counts the items inside sections, not the headings. Phone page only; the desktop board is unchanged.
- **Add groups, move tasks in and out of groups, change types.** **⋯ > Add group…** (on a day or in the Inbox) asks for a name and a type (Bullet or Heading 1–3) and adds it at the end of that list. A group you add here shows even while it has no tasks (other bullets without tasks stay hidden, as before), and its **⋯** menu has **Delete group** while it is empty. A task's **⋯** menu has **Move to group…** (lists the groups on the same day or Inbox; the task goes to the end of the group) and, for a task already in a group, **Out of group** (back to the end of the day). These are for tasks only. When an Inbox is set, every item's **⋯** menu also has **📥 Move to <Inbox name>** (to the end of the Inbox; Undo puts it back). **Change type…** is on the ⋯ menu of items in the Inbox (and of Inbox groups), since days list only tasks and groups: Task, Bullet, Numbered, Heading 1, 2 or 3 (the Inbox keeps showing it as a line). Undo works for all of these.
- **Share settings across my devices (optional).** **⋯ > Settings > Share settings across my devices** is off by default and is a per-device switch. When it is on, that device loads the shared settings when the page opens (and when you return to it) and saves each change back to the server, so a second device you turn it on for gets the same Inbox, week length, Past due, Upcoming, completed-tasks and tasks-under-bullets choices. Collapsed groups stay on each device. The first time you turn it on, if the server already has shared settings you choose between using them and replacing them with this device's. If two devices change a setting at the same moment, the last one saved wins. The server keeps the choices, and whether phones should keep following them, in `mobile-settings.json` next to `server.js` (the folder must be writable). A home screen update can wipe the phone's own copy of the switch; the next launch then loads the shared choices again. Turning the switch off, or **Sign out**, tells the server to stop doing that. Set `MOBILE_SYNC=off` to turn the feature off for everyone.
- **Inbox.** In **⋯ > Settings > Inbox**, paste the link of a WorkFlowy node (an Inbox or quick-capture bullet; in WorkFlowy, open the node and copy the address-bar link, or paste its full id) and tap **Add Inbox**. An **📥 Inbox N** button then appears next to Past due and Upcoming, showing everything directly under that node: open tasks, groups (a bullet or heading holding tasks), and plain lines (bullets, headings and numbered lines, shown dashed without a checkbox). The number counts open tasks plus those lines. The box at the bottom adds to the Inbox (date words still work: "Dentist fri" goes to Friday). Each task's **⋯** menu has **Move to today** and **Move to another day…**, and **Move all N to today…** sorts the whole Inbox at once; every move has an Undo. **Remove** in Settings takes the button away. Settings shows the Inbox's id (the 12 characters from its WorkFlowy link) with a **Copy id** button for the full id. The Inbox is saved in that browser unless you turn on **Share settings across my devices** (below); the desktop board's Plan day sources are separate.
- The Daily page, search and encryption are on the desktop page for now. Text with formatting or encrypted text shows (encrypted as 🔒) but can only be edited on the desktop page.

## 1.2.1

- **Choose what a new line is.** The **Add under this line…** box (the **+** on a Daily page line, and in the search window's item editor) now has three small buttons: **• Bullet**, **☐ Task** and **1. Numbered**. Your last choice is remembered in this browser. You can also type `[] ` (task), `1. ` (numbered) or `- ` (bullet) at the start of a line to pick the type for just that line, and a pasted list keeps its `1.` numbered lines. If WorkFlowy refuses the type, the line is added as a plain bullet and a message says so.
- **Numbered lines show their numbers.** Lines whose WorkFlowy type is numbered now appear as **1.**, **2.**, **3.** on the Daily page, in the item editor and in the sub-item checklists on cards. The count restarts after any line that isn't numbered. (WorkFlowy lets a numbered list start from another number; the API doesn't report that, so the board always counts from 1.)
- **Change a line's type.** Open a line to edit it on the Daily page, in the search window's item editor, or from a sub-item on a card, and the same three buttons appear under the name box. Pick another, then press Enter or click away to save. Headings, quotes and code lines are left alone (no buttons), and board cards and group titles don't show them either, because turning a board task into a bullet would make it vanish from the board.
- **Sub-items on cards can be edited.** Click a sub-item's text in a card's checklist to edit it, with its note and type, the same way as on the Daily page. The card can't be dragged while you edit.
- **Editors are no longer wiped by background loads.** A slow WorkFlowy used to let a background refresh redraw the board and close the box you were typing in. The board now waits to redraw until the editor closes. Clicking a button inside an editor also no longer counts as "clicking away" (this fixed buttons doing nothing in Safari).
- **Encrypted text.** The board shows any text of the form `wbenc1.…` (the format of the optional **crypt** add-on) as a **🔒** wherever a name is displayed: cards, the Daily page, search results, the Done window, and push or popup reminders. This works even without the add-on and only changes how text is shown, never what is stored. The server also masks it in push reminder text, so a secret never goes to ntfy or Pushover. See "Encryption" below.
- **Add-on hooks.** Add-ons can now take part in the item editor: `boardHooks.on("editorOpen", …)` and `boardHooks.on("beforeSave", …)` (the second runs for the name and for the note), a `ctx.tools` row under the name box for small controls, and a way to keep an editor open while the add-on shows its own dialog. See `addons/ADDONS.md`.
- **New included add-on: crypt (Encryption).** Encrypt sensitive names and notes before they go into WorkFlowy, with an Encrypt/Unlock button in the editor, a 🔒 button in the header, a panel, a command-line tool, a **Settings > Encryption** tab, a one-entry unlock and a Change passphrase tool. See `addons/crypt/README.md` and "Encryption" below.

## 1.2.0 (since 1.1.1)

- **Reminders (1.2.0).** Put a time in a task (`@2:30pm`) or use WorkFlowy's date tag with a time, and the board shows a 🔔 badge, pops up when it's due, and can push to your phone through ntfy or Pushover. Right-click a card and choose **Set a reminder…** to set the time. New **Reminders** section in Settings. See "Reminders" below, including how to set up ntfy and Pushover. New settings: `REMINDER_TZ`, `NTFY_TOPIC`, `NTFY_URL`, `NTFY_TOKEN`, `PUSHOVER_TOKEN`, `PUSHOVER_USER`, `REMINDER_NESTED`, `REMINDER_STATE`.
- **Peek at Past due / Upcoming.** With a panel switched off, clicking its count at the bottom right shows the panel without changing the setting (press **📌** to keep it on, **✕** or the count to close it).
- **Adding in Group mode.** Each group card has a **+ Add task** box, and each day column has a stack **Add group** icon in its icon row.
- **Hide completed on the Daily page.** Ticked items and sub-items are left out of the Daily page too.
- **Optional add-ons.** `server.js` can load optional add-ons from an `addons` folder. Without one nothing changes. See `addons/ADDONS.md` if you want to build or install one.
