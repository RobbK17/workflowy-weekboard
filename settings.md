# Settings

This is the current Settings copy for the desktop board and the phone page. Labels and help text were shortened so each option says what it does in one line.

Desktop: **Settings** in the header.  
Phone: **⋯ → Settings**.

## What changed

- Labels now name the action. Examples: **Don't open the editor on click**, **Hide weekends**, **Tasks under bullets**, **Show past due**, **Show upcoming**.
- Help text is one short sentence. Safety notes stayed, just shorter.
- Desktop **Week board** is grouped into **Board**, **Cards**, **Other days**, and **Editing**.
- **Week starts on** now stays hidden unless 7 days are shown.
- Phone settings use the same names as desktop where the option is the same.
- Feature-off messages now say **Settings → Features**.

A few phone labels stay different on purpose. See [Phone and desktop differences](#phone-and-desktop-differences).

## Desktop

### Week board

**Board** — How the week is laid out.

| Setting | Help |
|---------|------|
| Days shown | 3 is today and the next two days. |
| Hide weekends | Skip Saturday and Sunday. With 3 days, shows the next three weekdays. Shown for 3 or 5 days. |
| Week starts on | Used when 7 days are shown. |
| All-day notes | Show each day's notes at the top of its column. |
| Note lines shown | Extra lines fold under “+ n more”. |

**Cards** — What appears on each day.

| Setting | Help |
|---------|------|
| Hide completed | Hide ticked tasks. |
| Sort by priority | !p1 first, then !p2, !p3, no priority, then !p4. Off keeps outline order. |
| Priority above time blocks | Untimed !p1–!p4 sit above timed tasks. Needs Sort by priority. |
| Hide estimates on cards | Hides the ⏱ badge. Totals and time blocking still use estimates. |
| Tasks under bullets | Group: one card per bullet. Flatten: each task is its own card. Off: hide them. |
| Show sub-items | Show a count, and a checklist you can open. |

**Other days** — Tasks outside the days on the board.

| Setting | Help |
|---------|------|
| Show past due | Open tasks from before today, whichever week you look at. |
| Past due range | How far back to look. Also used by Plan day's Bring in. |
| Past day alerts | Mark a past day that still has open tasks. |
| Alert with count | Show “⚠ 3 open” at the top of the day. |
| Highlight left edge | Draw a red edge on the day's column. |
| Show upcoming | Tasks in the 14 days after the days shown. |

**Editing** — How you change a line.

| Setting | Help |
|---------|------|
| Don't open the editor on click | In read mode, clicking a line won't open the editor. Use the pencil to type. |
| Edit cards in place | Click a card to type. Off: double-click to edit. Locked on while click-to-edit is off, so cards can still be edited. |

**Inbox** — The Inbox button, or I, opens this node. Drop a task on the button to send it there.

**Pages** — The Pages button, or N, opens this node. Use the same node as the phone's Pages setting.

| Setting | Help |
|---------|------|
| Share settings across browsers | Keep layout and options on the server so your browsers match. |

### Plan day

| Setting | Help |
|---------|------|
| Task limit | Open tasks that fill the meter. 0 turns the meter off. |
| Hours available | If set, the meter uses time estimates instead of task count. 0 uses the task limit. |
| Sources | Other WorkFlowy nodes whose open tasks you can bring into a day. |

### Panes

**Pane columns** — Each node below becomes a column. Children become cards. Panes, or B, opens this view.

| Setting | Help |
|---------|------|
| Don't open the editor on click | Same setting as Week board. |
| Hide completed | Hide ticked tasks in panes and calendar dots. |
| Top level (Home) | One column with everything at the top of your outline. |
| Calendar column | WorkFlowy's calendar days, editable in place. |
| Use a Plan day source | Add one you already have as a column. |
| Use a WorkFlowy shortcut | Home, Inbox, or any shortcut you set up. |

### Reminders

| Setting | Help |
|---------|------|
| Reminder popups | Show a popup when a task's time arrives. |
| Browser notifications | Also show a system notification. |
| Push to your phone | Sent at the task's time even when the board is closed, once ntfy or Pushover is set on the server. |
| How reminders work | Add @2:30pm to a task, or use the bell. The reminder is for the day the task is on. |

### Features

**What the board may write** — Turn off a feature if you don't want it written into WorkFlowy. Buttons stay visible but greyed out. Existing text is left alone.

| Setting | Help |
|---------|------|
| Time blocking | Writes ^9am times and !blk template blocks, and ticks those blocks after their time. |
| Time blocking templates | The server can add your weekday template on a schedule. Days that already have those blocks are skipped. |
| Add my template automatically | Off until you turn it on. |
| Every | Friday adds next week. Monday adds this week. |
| Weeks to add | How many weeks ahead to fill. |
| Sync templates via WorkFlowy | Share day templates across machines through a WorkFlowy node. Off until you set a node. |
| Repeating tasks | The server creates the next copy of a task marked !every week, even with the board closed. |
| Notes bullets | Lets the board create note lines under a day, Daily notes, and phone Pages. |
| Priority, estimates, and reminders | Menus can write !p1, ~30m, and @2:30pm. You can still type them yourself. |

### Calendar

**Calendar** — Show a Google Calendar or iCal feed as busy time. Read-only: nothing is written back.

The secret iCal address is treated like a password and stays on the server. In Google Calendar: Settings → calendar → Integrate calendar.

| Setting | Help |
|---------|------|
| Show event titles | Off shows every event as “Busy”. |
| Show free time on each day | Shows remaining free hours next to the day's estimates. |
| Free time counts | Only these hours count as free. |
| Refresh | Checked every few minutes. |

### Assistant

Shown when the assistant is configured on the server.

| Setting | Help |
|---------|------|
| Enable AI Assistant | Turns the assistant on in this browser. |
| Model | Leave empty to use the server default. |
| Default scope | What “my tasks” means when you don't name a date. |
| Standing instructions | Preferences sent with every message, this browser only. |
| Changes | Ask before each change, or look only. |
| Allow deleting | It can propose deletes. You still approve each one. |

### Encryption

| Setting | Help |
|---------|------|
| Enable encryption | Shows the padlock and editor tools. Existing encrypted text is unchanged. |
| Encrypt inside the item editor | Adds Encrypt / Unlock in editors. Off: use the 🔒 panel instead. |
| Show <<secret>> instead of encrypted text | Used when the editor option is off. Leave each <<secret>> as it is. |

### Document view

| Setting | Help |
|---------|------|
| Enable Document view | Adds the Board \| Document switch and Ctrl+`. Versions stay if you turn it off. |
| Keep every version for | Keep every save for this many days, then thin older versions. |
| Open Inbox in Document view | Inbox and I open Document view. Shift+click still opens the board window. |
| Open the Inbox in | Outline, Auto columns, Manual columns, Writer, or the view used last. |
| Open Pages in Document view | Pages and N open Writer view. Shift+click still opens the board window. |
| Edit notes in the editor popup | Opens notes in a Markdown editor over Document view. |

### Markdown

Saved on the server, so desktop and phone match. The phone has no Markdown settings tab.

| Setting | Help |
|---------|------|
| Markdown in notes | Format bar and preview in Notes. Your notes are unchanged. |
| Open notes in | Edit, or the read-only preview. New notes always open in Edit. |
| Format bar | Bold, italic, lists, and more above the note. |
| Keyboard shortcuts | Cmd/Ctrl+B, I, and K while writing a note. |
| Plain notes list | Hide Markdown marks in the notes list. |

### Add-ons

What this board is running. Restart the server after updating an add-on.

## Phone

Open **⋯ → Settings**. Choices are saved in this browser unless **Share settings across devices** is on.

| Setting | Help |
|---------|------|
| Week length | How many days to show, and which day the week starts on. |
| Tasks under bullets | Group: one group per bullet. Flatten: each task on its own. Off: hide them. |
| Show completed | Show ticked tasks. |
| Sort by priority | !p1 first, then !p2, !p3, no priority, then !p4. Off keeps outline order. |
| Priority above time blocks | Untimed !p1–!p4 sit above timed tasks. Needs Sort by priority. |
| Hide estimates | Hides the ⏱ badge. Time blocks still show their length. |
| Show past due | Open tasks from the last 14 days. |
| Show upcoming | Tasks in the next 14 days. |
| Show calendar agenda | Meetings and free time from the desktop calendar. Read-only. Add the calendar in desktop **Settings → Calendar**. |
| Free time counts | Only these hours count as free. |
| Make changes offline | Keep edits on this phone until they can be sent. |
| Inbox | The Inbox button opens this node. Paste a WorkFlowy link. |
| Pages | The Pages button opens this node. Use the same node as the desktop Pages setting. |
| Checklists | The Checklists button opens this node. Paste a WorkFlowy link. |
| Share settings across devices | Keep these choices on the server so your phones match. |

## Phone and desktop differences

These stay different because the phone and desktop controls are not the same:

| Desktop | Phone | Why |
|---------|-------|-----|
| Hide completed | Show completed | The phone checkbox is the reverse: on means ticked tasks are shown. |
| Days shown, Hide weekends, Week starts on | Week length | The phone combines day count and week start in one list. |
| Hide estimates on cards | Hide estimates | The phone has no cards. |
| Show past due, with a range | Show past due, last 14 days | The phone always looks back 14 days. |
| Show upcoming, 14 days after the days shown | Show upcoming, next 14 days | The phone always looks ahead 14 days. |
| Pages | Pages | Same node. Desktop still says “phone's Pages location” in one help line; the phone setting is now **Pages**. |
| — | Show calendar agenda, Make changes offline, Checklists | Phone-only. |

## Old names

Use these when reading older notes or the README:

| Old name | Current name |
|----------|--------------|
| Disable the original double-click edit in read mode | Don't open the editor on click |
| Hide weekend | Hide weekends |
| Nested | Tasks under bullets |
| Sub-items | Show sub-items |
| Past due | Show past due |
| Upcoming | Show upcoming |
| Priority pins above time blocks | Priority above time blocks |
| Share these settings between browsers | Share settings across browsers |
| Plan day limit | Task limit |
| Plan day hours | Hours available |
| Notes | Notes bullets |
| Priority, estimate and reminder items | Priority, estimates, and reminders |
| Settings → Writing features | Settings → Features |
| Pages location / Checklists location | Pages / Checklists |
| Share settings across my devices | Share settings across devices |
