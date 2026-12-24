/* The time blocking panel: dragging tasks onto the day's hours. Nothing is written until Save day. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, WED } = require("./lib/board.js");
const SEED = [{ in: WED, name: "Budget ~1h" }, { in: WED, name: "No length" }, { in: WED, name: "Call <b>Dana</b> ^2pm ~30m" }];
function blocks(name, fn, seed = SEED) {
  board("Time blocking: " + name, seed, async (t) => {
    const { p, col } = t; await col(WED).locator(".tbbtn").click(); const pool = (text) => p.locator("#tbPool .poolTask", { hasText: text }), at = (h, mi = 0) => p.locator(`#tbTimeline .tbArea[data-h="${h}"][data-mi="${mi}"]`), task = (text) => p.locator("#tbTimeline .tbTask", { hasText: text });
    await until("the panel", () => p.locator("#tbTimeline .tbTask").first().isVisible());
    let was; await until("the panel to stop sliding in", async () => { const x = (await p.locator("#tbPanel").boundingBox()).x, same = x === was; was = x; return same; }); await fn({ ...t, pool, at, task, save: async () => { p.once("dialog", (d) => d.accept().catch(() => {})); await p.locator("#tbSaveBtn").click(); } });
  });
}
blocks("a task dragged to an hour is written only on Save day", async ({ w, pool, at, task, save, stored }) => {
  await pool("Budget").dragTo(at(15, 30)); await until("it is on the timeline", async () => (await at(15, 30).locator(".tbTask", { hasText: "Budget" }).count()) === 1); assert.equal(await pool("Budget").count(), 0); assert.deepEqual(await w.writes(), []);
  await save(); await stored(WED, ["Budget ~1h ^15:30", "No length", "Call <b>Dana</b> ^2pm ~30m"]); assert.equal(await task("Budget").getAttribute("title"), "3:30 PM – 4:30 PM");
});
blocks("dragging a scheduled task moves it and keeps its length and formatting", async ({ at, task, save, stored }) => {
  await task("Call").dragTo(at(11)); await until("moved", async () => (await at(11).locator(".tbTask").count()) === 1); await save(); await stored(WED, ["Budget ~1h", "No length", "Call <b>Dana</b> ~30m ^11am"]);
});
blocks("a task without an estimate asks how long, and Cancel leaves it alone", async ({ p, w, pool, at, save, stored }) => {
  let answer = null, asked = 0; p.on("dialog", (d) => { asked++; return (answer === null ? d.dismiss() : d.accept(answer)).catch(() => {}); });
  await pool("No length").dragTo(at(16)); await until("the question", () => asked === 1); assert.equal(await pool("No length").count(), 1); assert.deepEqual(await w.writes(), []);
  answer = "45m"; await pool("No length").dragTo(at(16)); await until("on the timeline", async () => (await at(16).locator(".tbTask").count()) === 1); await save(); await stored(WED, ["Budget ~1h", "No length ^16:00 ~45m", "Call <b>Dana</b> ^2pm ~30m"]);
});
blocks("✕ takes a task off the schedule, and Cancel changes brings it back", async ({ p, w, pool, task, save, stored }) => {
  await task("Call").locator(".tbu").click(); await until("in the list again", async () => (await pool("Call").count()) === 1); p.once("dialog", (d) => d.accept().catch(() => {})); await p.locator("#tbCancelBtn").click(); await until("back", async () => (await task("Call").count()) === 1); assert.deepEqual(await w.writes(), []);
  await task("Call").locator(".tbu").click(); await save(); await stored(WED, ["Budget ~1h", "No length", "Call <b>Dana</b> ~30m"]);
});
blocks("dragging the lower edge changes the length", async ({ p, at, task, save, w }) => {
  const h = task("Call").locator(".tbRz"); await h.scrollIntoViewIfNeeded(); await task("Call").hover(); const a = await h.boundingBox(), row = (await p.locator("#tbTimeline .tbSlot").first().boundingBox()).height;
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + row * 2, { steps: 6 }); await p.mouse.up();
  await until("longer", async () => (await task("Call").getAttribute("title")) === "2 PM – 3:30 PM"); await save(); await until("saved", async () => (await w.names(WED)).some((n) => /~1h30m/.test(n)));
});
blocks("a save that fails says so and keeps the plan", async ({ p, w, pool, at, save, stored }) => {
  await pool("Budget").dragTo(at(9)); await w.fail("POST", 500, 1); await save(); await until("it says so", async () => /couldn't|failed|refused|not saved/i.test((await p.locator("#tbFootNote").innerText()) + (await p.locator("#error").innerText()))); assert.equal(await at(9).locator(".tbTask").count(), 1);
  await save(); await stored(WED, ["Budget ~1h ^9am", "No length", "Call <b>Dana</b> ^2pm ~30m"]);
});
