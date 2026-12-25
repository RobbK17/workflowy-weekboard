# Workflowy Week Board

Your WorkFlowy tasks as a week: each day is a column, and everything you do on the board (add, tick, edit, move, delete) is saved straight back to WorkFlowy. Free for noncommercial use, self-hosted, no account and no database.

![The week board, with sample tasks: five days and the weekend as columns, a calendar and today's list on the right](docs/weekboard.png)

**Version 1.6.25** · [What changed](CHANGELOG.md) · [Guide](docs/GUIDE.md) · [Setup](docs/SETUP.md)

## What it does

- **Week board.** 3, 5 or 7 days side by side. Drag tasks between days, edit them in place, and undo.
- **Quick add.** Type `Submit timesheet fri 3pm !p2 ~15m` or `Gym every monday` and it lands on the right day with its reminder, priority, estimate and repeat.
- **Plan day.** Today beside everything past due and coming up, with a meter for how much fits.
- **Review week.** See what got done and what slipped, then move, drop or tick off each task.
- **Hours in a day.** See which days are too full, with a suggestion for what to move.
- **Board filters.** Show only #work, or let it switch by itself from 9 to 5.
- **Capture.** Add a task from any web page with a bookmark button, or from the Share menu on Android and iPhone.
- **Time blocking, reminders and repeats.** A timeline for the day, alerts in the browser or pushed to your phone, and tasks that come back by themselves.
- **Search, saved filters and reports** over your whole outline.
- **A phone page** you can add to your home screen.
- **Your calendar, read-only,** from Google, Outlook or any iCal link.

Priorities, times and repeats are short markers in the task's own text (`!p1`, `~30m`, `@3pm`, `!every week`), so they stay in WorkFlowy if you stop using the board.

| Plan day | Phone |
|---|---|
| <img src="docs/plan-day.png" width="560" alt="Plan day: today's tasks on the left, past-due and upcoming tasks to bring in on the right"> | <img src="docs/phone.png" width="200" alt="The phone page showing one day"> |

## Try it on your computer

You need [Node.js](https://nodejs.org) 18 or newer and a [WorkFlowy API key](https://workflowy.com/api-key). There is nothing to `npm install`.

```
git clone https://github.com/RobbK17/workflowy-weekboard.git
cd workflowy-weekboard
```

**Mac or Linux**
```
DEPLOY_MODE=local WORKFLOWY_API_KEY=your_key_here node server.js
```

**Windows (PowerShell)**
```
$env:DEPLOY_MODE="local"
$env:WORKFLOWY_API_KEY="your_key_here"
node server.js
```

Then open <http://localhost:3000>. In this mode only your own computer can reach the board.

**Your API key can read, change and delete your whole outline.** Keep it out of git and screenshots. For regular use, a small free Cloudflare Worker can hold the key so the board never sees it: see [Keep your WorkFlowy key out of the board](docs/SETUP.md#keep-your-workflowy-key-out-of-the-board-recommended).

## Use it from other devices

| Where | Good for | Steps |
|---|---|---|
| Your own server | Always on, your own address | [Setup, option 2](docs/SETUP.md#option-2-your-own-server-deploy_modevps) |
| Fly.io | Always on, no server to look after | [Setup, option 3](docs/SETUP.md#option-3-flyio-deploy_modefly) |
| Tailscale | Private, only your own devices | [TAILSCALE.md](TAILSCALE.md) |

These modes need a password and HTTPS.

## Add-ons

They are in `addons/` and optional; delete a folder and the board works without it.

| Add-on | What it adds |
|---|---|
| [Document view](addons/docview/README.md) | A branch of your outline as a document: columns, outline or a page of text |
| [Encryption](addons/crypt/README.md) | Encrypts words in your browser before they reach WorkFlowy |
| [Markdown](addons/markdown/README.md) | A format bar and preview for pages |
| [AI Assistant](addons/assistant/ASSISTANT.md) (beta) | Plan and edit by chat, with Ollama or Anthropic; nothing changes until you approve it |

## Good to know

- Changes made in WorkFlowy appear on the board within about 2 minutes, or at once with ↻.
- It is for one person: one WorkFlowy key, one password.
- More in [Known limitations](docs/GUIDE.md#known-limitations), [Troubleshooting](docs/SETUP.md#troubleshooting) and [Security](docs/SETUP.md#security).

Found a problem or have an idea? [Open an issue](https://github.com/RobbK17/workflowy-weekboard/issues). Changing the code? `node test/run.js` runs the [tests](test/README.md).

## License

Free for personal and other noncommercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE). You can use, change and share the code for those purposes, but commercial use is not allowed. To ask about commercial use, [open an issue](https://github.com/RobbK17/workflowy-weekboard/issues).

The bundled editor, CodeMirror, has [its own MIT license](addons/docview/vendor/cm-src/LICENSE-codemirror.txt). This is an independent project, not made or endorsed by WorkFlowy.
