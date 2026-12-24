/* The Daily notes panel in the sidebar: the day's own lines, with a box to add more. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, TUE, WED } = require("./lib/board.js");
const SEED = [{ in: WED, name: "Meeting notes", type: "bullets" }, { in: "Meeting notes", name: "Agreed on <b>May</b>", type: "bullets" }, { in: WED, name: "Office closed !alld", type: "bullets" }, { in: WED, name: "Budget" }, { in: TUE, name: "Yesterday's line", type: "bullets" }];
function page(name, fn) {
  board("Daily notes: " + name, SEED, async (t) => {
    const { p } = t, lines = () => p.locator("#pageTree textarea.pe-live").evaluateAll((l) => l.map((x) => x.value));
    await until("the lines", async () => (await lines()).length > 0);
    const line = (text) => until(`the line "${text}"`, async () => { const i = (await lines()).indexOf(text); return i < 0 ? null : p.locator("#pageTree textarea.pe-live").nth(i); });
    await fn({ ...t, lines, line });
  }, { storage: { widgets: JSON.stringify({ order: ["notes", "today"], off: ["waiting", "pins"] }) } });
}
page("shows the day's lines, and the buttons go to other days", async ({ p, w, lines }) => {
  assert.ok((await lines()).includes("Meeting notes"));
  await p.locator("#pagePrev").click(); await until("yesterday", async () => JSON.stringify(await lines()) === JSON.stringify(["Yesterday's line"]));
  await p.locator("#pageNext").click(); await until("today again", async () => (await lines()).includes("Meeting notes")); assert.deepEqual(await w.writes(), []);
});
page("editing a line saves it", async ({ p, line, stored }) => {
  const t = await line("Meeting notes"); await t.focus(); await t.press("End"); await p.keyboard.type(" (draft)"); await stored(WED, ["Meeting notes (draft)", "Office closed !alld", "Budget"]);
});
page("a new line goes to the day it shows, not to today", async ({ p, lines, stored }) => {
  await p.locator("#pagePrev").click(); await until("yesterday", async () => (await lines()).includes("Yesterday's line"));
  const a = p.locator("#pageTree input.kaddin"); await a.fill("Forgot this"); await a.press("Enter"); await stored(TUE, ["Yesterday's line", "Forgot this"]);
});
page("text typed while a save fails stays", async ({ p, w, line, lines }) => {
  const t = await line("Meeting notes"); await t.focus(); await t.press("End"); await w.fail("POST", 500, 1); await p.keyboard.type("!!"); await p.keyboard.press("Escape"); await sleep(1500);
  assert.ok((await lines()).includes("Meeting notes!!")); assert.equal((await w.names(WED))[0], "Meeting notes");
});
page("typing on after Enter on a slow connection makes separate lines", async ({ p, line, w }) => {
  await p.route("**/nodes", async (r) => { await sleep(600); await r.continue(); });
  const t = await line("Meeting notes"); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.type("First\nSecond", { delay: 40 });
  await until("both lines", async () => { const l = await w.names(WED); return l.includes("First") && l.includes("Second"); });
});
