/* Panes: your chosen nodes side by side, edited like text. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, node, WED } = require("./lib/board.js");
const SEED = [{ in: null, name: "Projects", type: "bullets" }, { in: "Projects", name: "One" }, { in: "One", name: "Child" }, { in: "Projects", name: "Two <b>bold</b>" }, { in: "Projects", name: "Three" }, { in: null, name: "Ideas", type: "bullets" }, { in: "Ideas", name: "Boat" }, { in: WED, name: "Budget" }];
const COLS = { kbCols: JSON.stringify([{ id: node(1), name: "Projects" }, { id: node(6), name: "Ideas" }]) };
function panes(name, fn, more = {}) {
  board("Panes: " + name, SEED, async (t) => {
    const { p } = t; await p.locator("#kbBtn").click();
    const col = (n) => p.locator(`#kbCols .kcol[data-id="${node(n)}"]`), lines = (n) => col(n).locator("textarea.pe-live").evaluateAll((l) => l.map((x) => x.value));
    await until("the lines", async () => (await lines(1)).length === 3);
    const line = (n, text) => until(`the line "${text}"`, async () => { const i = (await lines(n)).indexOf(text); return i < 0 ? null : col(n).locator("textarea.pe-live").nth(i); });
    await fn({ ...t, col, lines, line });
  }, { storage: { ...COLS, ...more } });
}
panes("each node is a column with its lines; opening them writes nothing", async ({ w, col, lines }) => {
  assert.deepEqual(await lines(1), ["One", "Two bold", "Three"]); assert.deepEqual(await lines(6), ["Boat"]); assert.match(await col(1).locator(".ksub").innerText(), /0 of 3 tasks done/); assert.deepEqual(await w.writes(), []);
});
panes("ticking a line", async ({ w, col }) => {
  await col(6).locator("input[type=checkbox]").first().click(); await until("done in WorkFlowy", async () => (await w.line("Boat")).completed); await until("the count", async () => /1 of 1 tasks done/.test(await col(6).locator(".ksub").innerText()));
});
panes("typing in a line saves it and keeps its formatting", async ({ p, line, stored }) => {
  const t = await line(1, "Two bold"); await t.focus(); await t.press("End"); await p.keyboard.type(" words"); await stored("Projects", ["One", "Two <b>bold words</b>", "Three"]);
});
panes("Enter adds a line below, and an empty one is never written", async ({ p, w, line, stored, lines }) => {
  let t = await line(1, "Three"); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await p.keyboard.type("Four"); await p.keyboard.press("Enter"); await stored("Projects", ["One", "Two <b>bold</b>", "Three", "Four"]);
  await until("the next, empty line", async () => (await lines(1)).length === 5); await p.keyboard.press("Escape"); await sleep(1500); assert.equal((await w.writes()).filter((x) => x.path === "/nodes").length, 1); assert.deepEqual(await lines(1), ["One", "Two bold", "Three", "Four"]);
});
panes("Tab puts a line under the one above, Shift+Tab takes it out again", async ({ p, line, stored }) => {
  await (await line(1, "Three")).focus(); await p.keyboard.press("Tab"); await stored("Two <b>bold</b>", ["Three"]); await stored("Projects", ["One", "Two <b>bold</b>"]);
  await until("the cursor is still in it", () => p.evaluate(() => document.activeElement.value === "Three")); await p.keyboard.press("Shift+Tab"); await stored("Projects", ["One", "Two <b>bold</b>", "Three"]);
});
panes("the add box adds to its own column", async ({ col, stored }) => {
  const a = col(6).locator("input.kaddin"); await a.fill("Car"); await a.press("Enter"); await stored("Ideas", ["Boat", "Car"]); await stored("Projects", ["One", "Two <b>bold</b>", "Three"]);
});
panes("deleting a line with lines inside asks, and Undo puts it back", async ({ p, line, stored, undo }) => {
  let n = 0; p.on("dialog", (d) => { n++; return d.accept(); });
  await (await line(1, "One")).focus(); await p.keyboard.press("Alt+Shift+D"); await stored("Projects", ["Two <b>bold</b>", "Three"]); assert.equal(n, 1);
  await undo(); await stored("Projects", ["One", "Two <b>bold</b>", "Three"]); await stored("One", ["Child"]);
});
panes("dragging ⠿ changes the order", async ({ col, stored }) => {
  await col(1).locator(".pl").nth(2).hover(); await col(1).locator(".pl").nth(2).locator(".grip").dragTo(col(1).locator(".pl").first(), { targetPosition: { x: 60, y: 2 } }); await stored("Projects", ["Three", "One", "Two <b>bold</b>"]);
});
panes("a line changed elsewhere isn't overwritten without asking", async ({ p, w, line, stored }) => {
  let asked = ""; p.on("dialog", (d) => { asked = d.message(); return d.dismiss(); });
  const t = await line(6, "Boat"); await t.focus(); await t.press("End"); await w.editElsewhere("Boat", { name: "Sailing boat" }); await p.keyboard.type(" trip"); await p.keyboard.press("Escape");
  await until("the question", () => asked); assert.match(asked, /changed in WorkFlowy/); await stored("Ideas", ["Sailing boat"]);
});
panes("a save that fails keeps the text", async ({ p, w, line, lines }) => {
  const t = await line(6, "Boat"); await t.focus(); await t.press("End"); await w.fail("POST", 500, 1); await p.keyboard.type(" trip"); await p.keyboard.press("Escape"); await sleep(1500); assert.deepEqual(await lines(6), ["Boat trip"]);
});
panes("opening Panes ends selecting", async ({ p }) => {
  await p.locator("#kbBack").click(); await p.evaluate(() => setSelMode(true)); await p.locator("#selAll").click(); assert.ok(await p.locator("#selbar").isVisible()); await p.locator("#kbBtn").click(); assert.ok(await p.locator("#selbar").isHidden()); assert.equal(await p.evaluate(() => sel.size), 0);
});
panes("folding a column, and going back to the board", async ({ p, col }) => {
  await col(1).locator("button[title='Fold this column']").click(); await until("folded", async () => (await col(1).locator("textarea.pe-live").count()) === 0);
  await p.locator("#kbBack").click(); await until("the board", () => p.locator("#board").isVisible()); assert.ok(await p.locator("#kanban").isHidden());
});
panes("typing on after Enter while the line above is still being saved", async ({ p, line, stored }) => {
  await p.route("**/nodes", async (r) => { await sleep(700); await r.continue(); });
  const t = await line(6, "Boat"); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.type("Car\nBike\nTrain", { delay: 40 }); await stored("Ideas", ["Boat", "Car", "Bike", "Train"]);
});
panes("typing on after Enter when that save fails loses nothing", async ({ p, w, line, lines }) => {
  let n = 0; await p.route("**/nodes", async (r) => { await sleep(500); if (n++) return r.continue(); return r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"WorkFlowy is down"}' }); });
  const t = await line(6, "Boat"); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.type("Car\nBike", { delay: 40 }); await sleep(1200);
  const l = await lines(6); assert.deepEqual(l.slice(0, 1), ["Boat"]); assert.match(l.join(" "), /Car Bike/); assert.deepEqual((await w.names("Ideas")).filter((x) => x !== "Boat" && x !== "Car Bike"), []);
});
panes("the add box takes lines typed one after the other on a slow connection", async ({ p, col, stored }) => {
  await p.route("**/nodes", async (r) => { await sleep(600); await r.continue(); });
  await col(6).locator("input.kaddin").focus(); await p.keyboard.type("Car\nBike\nTrain\n", { delay: 40 }); await stored("Ideas", ["Boat", "Car", "Bike", "Train"]);
});
panes("the add box when a line in the middle can't be saved: the first is shown, the others stay separate", async ({ p, w, col, lines, stored, undo }) => {
  let n = 0; await p.route("**/nodes", async (r) => { if (r.request().method() !== "POST") return r.continue(); await sleep(500); return ++n === 2 ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"WorkFlowy is down"}' }) : r.continue(); });
  const box = () => col(6).locator("input.kaddin"); await box().focus(); await p.keyboard.type("Car\nBike\nTrain\n", { delay: 40 });
  await until("the rest in the box", async () => (await box().inputValue()) === "Bike ⏎ Train"); assert.deepEqual(await lines(6), ["Boat", "Car"]); assert.match(await p.locator("#error").innerText(), /WorkFlowy is down/);
  await box().press("Enter"); await stored("Ideas", ["Boat", "Car", "Bike", "Train"]); await until("an empty box", async () => (await box().inputValue()) === ""); await undo(); await stored("Ideas", ["Boat", "Car"]); await until("one more Undo", () => p.evaluate(() => undoStack.length === 1));
});
board("Cards: typing on after Enter on a slow connection makes separate tasks", [{ in: WED, name: "Budget" }], async ({ p, col, stored }) => {
  await p.route("**/nodes", async (r) => { await sleep(600); await r.continue(); });
  const t = col(WED).locator("textarea.cd-live").last(); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.type("Car\nBike\nTrain", { delay: 40 }); await stored(WED, ["Budget", "Car", "Bike", "Train"]);
}, { storage: { liveCards: "1" } });
board("All-day notes: typing on after Enter on a slow connection makes separate notes", [{ in: WED, name: "Budget" }, { in: WED, name: "Closed !alld", type: "bullets" }], async ({ p, col, w }) => {
  await p.route("**/nodes", async (r) => { await sleep(600); await r.continue(); });
  const t = col(WED).locator("textarea.ad-line").last(); await t.focus(); await t.press("End"); await p.keyboard.press("Enter"); await sleep(300); await p.keyboard.type("One\nTwo", { delay: 40 });
  await until("both notes", async () => { const l = (await w.names(WED)).join("|"); return /One/.test(l) && /Two/.test(l) && !/One ?Two/.test(l); });
});

panes("the words for opening lines are Document view's, and columns fold", async ({ p, col }) => {
  const c = col(1), arrow = c.locator(".pl button.tg").first(); assert.equal(await arrow.getAttribute("title"), "Open this branch"); await arrow.click(); await until("the other word", async () => (await c.locator(".pl button.tg").first().getAttribute("title")) === "Close this branch");
  assert.equal(await c.getByRole("button", { name: "Open all branches" }).count(), 1); assert.equal(await c.getByRole("button", { name: "Close all branches" }).count(), 1);
  await c.getByRole("button", { name: "Fold this column" }).click(); await col(1).getByRole("button", { name: "Unfold this column" }).click(); await col(1).getByRole("button", { name: "Fold this column" }).waitFor();
  const left = await p.evaluate(() => [...document.querySelectorAll("#kanban button")].map((b) => b.title + " " + (b.getAttribute("aria-label") || "")).filter((t) => /expand|collapse/i.test(t))); assert.deepEqual(left, []);
});
