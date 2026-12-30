/* Undo when it isn't easy: a line with very many levels, a line WorkFlowy doesn't confirm, and WorkFlowy asking to wait. On the board and on the phone page. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, WED, THU } = require("./lib/board.js");
const deep = (n) => [{ in: WED, name: "Level 0" }, ...Array.from({ length: n }, (_, i) => ({ in: "Level " + i, name: "Level " + (i + 1), type: "bullets" }))];
const SEED = [{ in: WED, name: "First" }, { in: WED, name: "Trip" }, { in: "Trip", name: "Passport", type: "bullets" }, { in: WED, name: "Last" }];
const del = async (p, card, name) => { p.on("dialog", (d) => d.accept()); const c = await card(WED, name); await c.hover(); await c.locator(".del").click(); await until("the message", () => p.locator("#toast").isVisible()); return p.locator("#toastMsg").textContent(); };
const onPhone = async (phone, name) => { const m = await phone(); const card = () => m.locator("#list .card", { hasText: name }).last(); await card().waitFor(); return { m, card, undo: () => m.locator("#toast button", { hasText: "Undo" }).tap(), menu: async (label) => { await card().locator("button.more").first().click(); await m.locator("#sheet").waitFor(); await m.locator("#sheet button", { hasText: label }).first().tap(); } }; };

board("deleting a line with more levels than Undo can bring back says so", deep(13), async ({ p, card }) => { assert.match(await del(p, card, "Level 0"), /part of it can't be restored/); });
board("a line with as many levels as Undo can bring back comes back whole, without that warning", deep(12), async ({ p, w, card, undo }) => {
  assert.doesNotMatch(await del(p, card, "Level 0"), /can't be restored/); await undo(); await until("the last level", async () => (await w.names("Level 11")).includes("Level 12"));
});
board("Undo of a delete that WorkFlowy doesn't confirm isn't called done, and goes on when tried again", SEED, async ({ p, w, card, undo, stored }) => {
  await del(p, card, "Trip"); await stored(WED, ["First", "Last"]); let lost = 1;
  await p.route("**/api/v1/nodes", (r) => (r.request().method() === "POST" && lost-- > 0 ? r.fulfill({ json: {} }) : r.continue()));
  await undo(); await until("it says so", async () => /didn't finish/.test(await p.locator("#toastMsg").textContent())); await undo(); await stored(WED, ["First", "Trip", "Last"]); await stored("Trip", ["Passport"]);
});
board("Phone: Undo waits when WorkFlowy is busy: a delete, a move and a tick", SEED, async ({ w, phone, stored }) => {
  const { m, card, menu, undo } = await onPhone(phone, "Trip"); const done = () => until("Undone", async () => /Undone/.test(await m.locator("#toast").textContent()));
  await menu("Delete"); await m.locator("#sheet button", { hasText: /^Delete/ }).first().tap(); await stored(WED, ["First", "Last"]); await w.fail("POST", 429, 1); await undo(); await done(); await stored(WED, ["First", "Trip", "Last"]); await stored("Trip", ["Passport"]);
  await menu("Move to another day"); await m.locator("#sheet button", { hasText: "Tomorrow" }).first().tap(); await stored(THU, ["Trip"]); await w.fail("GET", 429, 1); await undo(); await done(); await stored(WED, ["First", "Trip", "Last"]);
  await card().locator("input[type=checkbox]").tap(); await until("done", async () => (await w.line("Trip")).completed); await w.fail("POST", 429, 1); await undo(); await done(); await until("open again", async () => !(await w.line("Trip")).completed);
});
