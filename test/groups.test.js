/* Groups: opening one opens the group itself (in the board's window, or in Document view), its day is one button away, and the same right-click menu everywhere. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, WED, THU, FRI } = require("./lib/board.js");
const FAR = "2027-01-06";
const SEED = [{ in: WED, name: "Loose task" }, { in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Pricing page" }, { in: "Alpha", name: "Tell testers" },
  { in: FAR, name: "Old thing" }, { in: FAR, name: "Beta", type: "bullets" }, { in: "Beta", name: "Ship it" }];
const menu = (p) => p.locator("#kbMenu button:visible").allTextContents();
const pick = (p, t) => p.locator("#kbMenu").getByRole("button", { name: t, exact: true }).click();
const group = (p, name) => p.locator(`#board .grp:has(.gt:text-is("${name}"))`);
const range = (p) => p.locator("#range").textContent();
const row = (p, name) => p.locator(`.grpm-row:has(.grpm-name:text-is("${name}"))`);
// The Groups window; with w, after "Find all groups" found Beta, on a day that isn't on the board.
const window_ = async (p, w) => { if (w) { const id = (await w.line("Beta")).id; await p.route("**/groups/all*", (r) => r.fulfill({ json: { groups: [{ id, k: FAR, name: "Beta", data: { layoutMode: "bullets" }, open: 1, total: 1 }], days: 2, indexTime: Date.now() } })); }
  await p.locator("#grpBtn").click(); if (w) { await p.locator("#grpFindAll").click(); await until("Beta in the list", () => row(p, "Beta").count()); } };
const itemOpen = (p, text) => until("the board's window shows " + text, async () => (await p.locator("#itemPane").isVisible()) && (await p.locator("#searchModal").evaluate((e) => [e.innerText, ...[...e.querySelectorAll("textarea")].map((t) => t.value)].join(" "))).includes(text));

for (const plan of [false, true]) board(`a row of the Groups window opens the group, and "Show on its day" its day with the group marked${plan ? ", with Plan day open" : ""}`, SEED, async ({ p, w }) => {
  await group(p, "Alpha").waitFor(); if (plan) await p.locator("#planBtn").click();
  const was = await range(p), same = async () => { assert.equal(await range(p), was, "the week stays"); assert.equal(await p.locator("#plan").isVisible(), plan, "Plan day stays as it was"); };
  await window_(p, w); await row(p, "Beta").locator(".grpm-name").click(); await itemOpen(p, "Ship it"); assert.equal(await p.locator("#grpModal").isVisible(), false); assert.equal(await p.locator("#dayPop").isVisible(), false); await same();
  await p.keyboard.press("Escape"); await until("the window closes", async () => !(await p.locator("#searchModal").isVisible())); await same();
  await window_(p); await row(p, "Beta").hover(); await row(p, "Beta").locator(".grpm-go").click();
  await until("the day, with Beta marked", () => p.locator('#dayPop .grp.found:has(.gt:text-is("Beta"))').isVisible()); assert.match(await p.locator("#dayPop .dp-head").innerText(), /Jan 6/); assert.equal(await p.locator("#dayPop .found").count(), 1); await same();
  await p.locator("#dayPop .found .gopen").click(); await itemOpen(p, "Ship it"); assert.equal(await p.locator("#dayPop").isVisible(), false, "the pop-up doesn't cover the window");
});

board("a group's right-click menu: mirror, move, rename, add a task, star", SEED, async ({ p, w }) => {
  const g = group(p, "Alpha"), open = async () => { await g.locator(".gt").click({ button: "right" }); await until("the menu", () => p.locator("#kbMenu").isVisible()); };
  await g.waitFor(); await open(); assert.deepEqual((await menu(p)).filter((t) => t !== "Export…"), ["Open", "Rename…", "Add a task", "Move to a date…", "Mirror to a date…", "Star it in Groups"]);
  await pick(p, "Mirror to a date…"); await until("Mirror is chosen", async () => (await p.locator(".movepop .mmode .on").textContent()) === "Mirror"); await p.locator(".movepop input[type=date]").fill(THU); await p.locator(".movepop .go").click();
  await until("Alpha on Thursday", () => p.locator(`#board [data-key="${THU}"] .grp`).count()); assert.equal(await p.locator(`#board [data-key="${WED}"] .grp`).count(), 1, "and still on Wednesday");
  const wed = p.locator(`#board [data-key="${WED}"] .grp`), openW = async () => { await wed.locator(".gt").click({ button: "right" }); await until("the menu", () => p.locator("#kbMenu").isVisible()); };
  await openW(); await pick(p, "Add a task"); await until("the box", () => p.evaluate(() => document.activeElement.classList.contains("gadd"))); await p.keyboard.type("Third"); await p.keyboard.press("Enter"); await until("the task", async () => (await w.names("Alpha")).includes("Third")); await p.keyboard.press("Escape");
  await openW(); await pick(p, "Star it in Groups"); await openW(); assert.ok((await menu(p)).includes("Remove the star")); await p.keyboard.press("Escape");
  await openW(); await pick(p, "Rename…"); await until("the name box", () => p.locator(".grp .pe-title").isVisible()); await p.locator(".grp .pe-title").fill("Alpha two"); await p.keyboard.press("Enter"); await until("the new name", async () => (await w.names(WED)).includes("Alpha two"));
});

for (const live of [true, false]) board(`a task in a group can be mirrored to a day, or moved out${live ? "" : ", with editing in place off"}`, SEED, async ({ p, w }) => {
  const task = (t) => group(p, "Alpha").locator(".si").nth(t), open = async (t) => { await task(t).locator(live ? "textarea" : ".st2").click({ button: "right" }); await until("the menu", () => p.locator("#kbMenu").isVisible()); };
  await group(p, "Alpha").waitFor(); await open(0); const l = await menu(p); assert.ok(l.indexOf("Mirror to a date…") >= 0 && l.indexOf("Mirror to a date…") < l.indexOf("Move out to a date…"), l.join());
  await pick(p, "Mirror to a date…"); await p.locator(".movepop input[type=date]").fill(FRI); await p.locator(".movepop .go").click(); await until("it on Friday", () => p.locator(`#board [data-key="${FRI}"] .card`).count()); assert.deepEqual(await w.names("Alpha"), ["Pricing page", "Tell testers"]);
  await open(1); await pick(p, "Move out to a date…"); await p.locator(".movepop input[type=date]").fill(THU); await p.locator(".movepop .go").click(); await until("it on Thursday", async () => (await w.names(THU)).includes("Tell testers")); assert.deepEqual(await w.names("Alpha"), ["Pricing page"]);
  await p.locator("#toastUndo").click(); await until("Undo puts it back", async () => (await w.names("Alpha")).length === 2);
}, live ? {} : { storage: { liveCards: "0" } });

board("the menu of a row in the Groups window: Esc closes only the menu, and a moved group changes its day", SEED, async ({ p, w }) => {
  await group(p, "Alpha").waitFor(); await window_(p, w); const open = async () => { await row(p, "Beta").locator(".grpm-name").click({ button: "right" }); await until("the menu", () => p.locator("#kbMenu").isVisible()); };
  await open(); assert.ok((await menu(p)).includes("Show on its day")); await p.keyboard.press("Escape"); await sleep(80); assert.equal(await p.locator("#kbMenu").isVisible(), false); assert.equal(await p.locator("#grpModal").isVisible(), true);
  await open(); await pick(p, "Move to a date…"); await p.locator(".movepop input[type=date]").fill(FRI); await p.locator(".movepop .go").click(); await until("Beta on Friday", async () => (await w.names(FRI)).includes("Beta"));
  await row(p, "Beta").hover(); await row(p, "Beta").locator(".grpm-go").click(); await until("its new day", async () => /Feb 12/.test(await p.locator("#dayPop .dp-head").innerText()) && (await p.locator("#dayPop .found").count()) === 1);
  await p.keyboard.press("Escape"); await window_(p); await row(p, "Alpha").locator(".grpm-name").click({ button: "right" }); await pick(p, "Rename…"); await until("the name box, on its day", () => p.locator("#dayPop .found .pe-title").isVisible());
});

board("a line in the board's window can be mirrored to a day", SEED, async ({ p, w }) => {
  await group(p, "Alpha").locator(".gopen").click(); await itemOpen(p, "Pricing page"); const line = p.locator("#itemTree textarea.pe-live").filter({ visible: true });
  await until("its lines", async () => (await line.count()) >= 2); const i = await line.evaluateAll((l) => l.findIndex((t) => t.value === "Pricing page")); await line.nth(i).click({ button: "right" }); await pick(p, "Mirror to a day…");
  await p.locator(".movepop input[type=date]").fill(FRI); await p.locator(".movepop .go").click(); await until("it on Friday", () => p.locator(`#board [data-key="${FRI}"] .card`).count()); assert.deepEqual(await w.names("Alpha"), ["Pricing page", "Tell testers"]);
});

board("Open groups in Document view: follows the Inbox switch until it is set, and Shift opens the other way", SEED, async ({ p, w }) => {
  const set = async (x) => { await w.api("POST", "/docview/settings", x); await p.reload(); await group(p, "Alpha").waitFor(); await sleep(300); }, doc = () => p.locator("#olPanel").isVisible();
  await set({ enabled: true, inboxInDoc: true }); await p.locator("#planBtn").click(); await window_(p); await row(p, "Alpha").locator(".grpm-name").click();
  await until("the group in Document view", async () => (await doc()) && /Pricing page/.test(await p.locator("#olPanel").innerText())); assert.match(await p.locator("#olDocBtn").innerText(), /Alpha/);
  await p.keyboard.press("Escape"); await until("back", async () => !(await doc())); assert.equal(await p.locator("#plan").isVisible(), true, "back on Plan day"); await p.locator("#planBtn").click();
  await group(p, "Alpha").locator(".gopen").click({ modifiers: ["Shift"] }); await itemOpen(p, "Pricing page"); assert.equal(await doc(), false);
  await set({ groupsInDoc: false }); await group(p, "Alpha").locator(".gopen").click(); await itemOpen(p, "Pricing page"); assert.equal(await doc(), false, "its own switch wins");
});
