# Another storage for the outline

The board keeps your outline in WorkFlowy. With `STORAGE_MODULE` it uses something else: a JavaScript file you write, which keeps the outline and answers the same API calls as WorkFlowy. The board and its add-ons then work as they always do.

**You don't need this to use the board.** While `STORAGE_MODULE` isn't set, none of it runs.

```
DEPLOY_MODE=local STORAGE_MODULE=/path/to/my-storage.js node server.js
```

- It only works with `DEPLOY_MODE=local`. With `vps` or `fly` the server refuses to start.
- A relative path starts at the folder of `server.js`.
- `WORKFLOWY_API_KEY` and `WORKFLOWY_BASE_URL` are ignored, so nothing goes to WorkFlowy. If your file can't be started, the server stops; it never falls back to WorkFlowy.
- The file runs inside the server with all its rights. Only use one you trust.

## What the file must do

It exports `start({ port })`, where `port` is the board's own port. `start` returns this right away (not a promise):

| Field | Required | What it is |
|---|---|---|
| `base` | Yes | The address that answers the API calls, for example `http://127.0.0.1:3001` |
| `key` | Yes | The board sends it with each request as `Authorization: Bearer …`. Make a new random one at each start, and refuse requests without it |
| `name` | Yes | A short name in small letters. The pages get it as `data-storage` on `<html>` |
| `about` | No | Shown in the start-up line, for example `my file, 1200 lines` |
| `refreshGapMs` | No | The least time between two downloads of the whole outline. Without it 60000, WorkFlowy's limit |
| `plainNames` | No | `true` if a new line's name is kept exactly as it is sent. WorkFlowy decodes it once, so the board escapes it once more unless you set this |
| `mirrors` | No | `false` if it has no mirrors. The board then hides them |
| `addons` | No | An object that add-ons get as `core.storage` |
| `stop()` | No | Called once when the server stops. It can't wait for anything, so save as you go |

A program that starts the server with an IPC channel can send it the message `quit` to stop it.

The name `local` is special: with it the pages behave as on a standalone board. They leave out what only makes sense in WorkFlowy, such as the warning about files attached there.

## The calls to answer

They are those of [WorkFlowy's API](https://workflowy.com/api-reference/), with JSON in and out:

| Call | Answer |
|---|---|
| `GET /nodes?parent_id=…` | `{ "nodes": […] }`, the lines directly under a parent |
| `GET /nodes/:id` | `{ "node": {…} }` |
| `POST /nodes` | Creates a line: `{ "item_id": "…" }` |
| `POST /nodes/:id` | Changes the name, note or layout |
| `POST /nodes/:id/move` | Moves it to `parent_id` and `position` |
| `POST /nodes/:id/complete`, `…/uncomplete` | Ticks and unticks it |
| `DELETE /nodes/:id` | Deletes it and everything under it |
| `POST /nodes/:id/mirror`, `DELETE /nodes/:id/mirror` | Makes and removes a mirror, unless `mirrors` is `false` |
| `GET /nodes-export` | `{ "nodes": […] }`, the whole outline |
| `GET /targets` | `{ "targets": […] }`, WorkFlowy's shortcuts. An empty list is fine |

A parent can also be a day, such as `2027-02-10`. `test/lib/mock-workflowy.js`, the fake WorkFlowy of the tests, answers most of these calls and is a good place to start.
