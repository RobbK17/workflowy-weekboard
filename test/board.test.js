/* The main board in a real browser, against a fake WorkFlowy (test/lib/board.js starts both). */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, TUE, WED, THU, FRI, NOW } = require("./lib/board.js");
const WEEK = [
  { in: "2027-02-01", name: "Renew passport" }, { in: MON, name: "Expense report" }, { in: MON, name: "Sent notes", done: true }, { in: TUE, name: "Fix login" },
  { in: TUE, name: "Old project", type: "bullets" }, { in: "Old project", name: "Left over" },
  { in: WED, name: "Budget draft !p1 ~2h" }, { in: WED, name: "Call dentist" }, { in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Release notes" }, { in: "Alpha", name: "Pricing page" }, { in: "Alpha", name: "Tell testers", done: true },
  { in: THU, name: "Pack" }, { in: FRI, name: "Call mom" },
];

/* ---------- the counts agree (review 1 and 2) ---------- */
board("today's open count is the same on the board, in the Today list and on the phone", WEEK, async ({ p, count, phone }) => {
  await until("4 open today", async () => (await count(WED)) === "4");
  await until("the Today list", async () => /4 open/.test(await p.locator("#side").textContent()));
  const m = await phone();
  await until("the phone's day", async () => /10\D*4/.test((await m.locator("body").innerText()).replace(/\s+/g, " ")));
});
board("Upcoming is the same on the desktop, in any week, and on the phone", [...WEEK, { in: "2027-02-24", name: "In 14 days" }, { in: "2027-02-25", name: "In 15 days" }], async ({ p, phone }) => {
  const soon = () => p.locator("#counters").textContent().then((t) => Number(/Upcoming (\d+)/.exec(t)[1]));
  await until("3 upcoming", async () => (await soon()) === 3); await p.locator("#next").click(); await sleep(600); await until("the same next week", async () => (await soon()) === 3);
  const m = await phone(); await m.evaluate(() => 0); await until("the phone", async () => /Upcoming 3/.test(await m.locator("#extras").innerText()));
});
board("Past due is the same in the sidebar, Plan day, the phone, and in another week", WEEK, async ({ p, past, phone }) => {
  await until("4 past due (tasks under bullets included)", async () => (await past()) === 4);
  await p.locator("#next").click(); await sleep(600); await until("the same next week", async () => (await past()) === 4);
  await p.locator("#today").click();
  await p.getByRole("button", { name: /Plan day/ }).first().click();
  await until("Plan day's list", async () => (await p.locator(".planpane .bgh").first().textContent()).startsWith("Past due (4)"));
  const m = await phone(); await until("the phone", async () => /Past due 4/.test(await m.locator("#extras").innerText()));
});
board("with Tasks under bullets off, a day says what it leaves out", WEEK, async ({ col, count }) => {
  assert.equal(await count(WED), "2");
  await until("the hint", async () => /\+ 2 under bullets/.test(await col(WED).innerText()));
  await col(WED).locator(".underb").click(); await until("they show", async () => (await count(WED)) === "4");
}, { storage: { nested: "off" } });

board("clicking a reminder opens it on a task with a priority, and typing hides the badges", [...WEEK, { in: WED, name: "Pay rent @3pm !p2 ~15m !every week" }], async ({ p, card }) => {
  const c = await card(WED, "Pay rent"), open = p.locator(".movepop");
  for (const i of [0, 1]) { await c.locator(".bellb").nth(i).click(); await until("the box", () => open.isVisible()); await p.keyboard.press("Escape"); await until("closed", async () => !(await open.count())); }
  await c.locator("textarea.cd-live").click(); await until("the badges to go", async () => !(await c.locator(".pbadge").isVisible()));
});

/* ---------- Add task (review 3, 4 and 7; the words themselves are in quickadd.js) ---------- */
board("Add task is a labelled button, and puts the cursor in the box", WEEK, async ({ p, col }) => {
  for (const d of [MON, TUE, WED, THU, FRI]) assert.equal(await col(d).locator(".dtadd").first().innerText(), "+ Add task");
  await col(THU).locator(".dtadd").first().click();
  await until("the cursor", () => p.evaluate(() => document.activeElement.matches("input.add")));
});
board("quick add: a day and time, a repeat, plain text, and as typed", WEEK, async ({ p, w, col, add, stored, undo }) => {
  await add(MON, "Timesheet fri 3pm !p2 ~15m"); await stored(FRI, ["Call mom", "Timesheet @3pm !p2 ~15m"]);
  await add(MON, "Gym every monday"); await stored("2027-02-15", ["Gym !every monday"]);
  await undo(); await stored("2027-02-15", []);
  await add(THU, "Buy milk"); await stored(THU, ["Pack", "Buy milk"]);
  await add(THU, "Watch Black Friday", "Shift+Enter"); await stored(THU, ["Pack", "Buy milk", "Watch Black Friday"]);
  await col(THU).locator("input.add").first().fill("Run every tue 7am"); await until("the hint", async () => /Tue, Feb 16.*every Tue.*7am/.test(await col(THU).locator(".addhint").textContent()));
  assert.equal((await w.line("Timesheet @3pm !p2 ~15m")).data.layoutMode, "todo"); assert.ok(p);
});
board("a task that couldn't be added goes back into its box", WEEK, async ({ w, col, add, stored }) => {
  await w.fail("POST", 500, 1); await add(THU, "Important thing");
  await until("the text back in the box", async () => (await col(THU).locator("input.add").first().inputValue()) === "Important thing");
  await col(THU).locator("input.add").first().press("Enter"); await stored(THU, ["Pack", "Important thing"]);
});

board("what you type while the last task is still saving isn't lost", WEEK, async ({ p, col, add, stored }) => {
  let go; const held = new Promise((r) => (go = r));
  await p.route(/\/api\/v1\/nodes$/, async (r) => { await held; await r.continue(); });
  await add(THU, "First"); await p.keyboard.type("Sec"); go(); await stored(THU, ["Pack", "First"]); await sleep(400);
  await p.keyboard.type("ond"); assert.equal(await col(THU).locator("input.add").first().inputValue(), "Second");
  await p.keyboard.press("Enter"); await stored(THU, ["Pack", "First", "Second"]); await sleep(300); assert.equal(await col(THU).locator("input.add").first().inputValue(), "");
});

/* ---------- the board keeps up with WorkFlowy (review 5) ---------- */
board("changes made in WorkFlowy show within 2 minutes, in days and in groups", WEEK, async ({ p, w, later, sees, col }) => {
  await w.editElsewhere("Call mom", { name: "Call mom and dad" }); await w.editElsewhere("Release notes", { name: "Release notes v2" });
  await later(75); assert.match(await p.locator("#updText").textContent(), /1 min ago/);
  await later(75); await sees(FRI, "Call mom and dad"); await until("the group", async () => col(WED).evaluate((c) => [...c.querySelectorAll("textarea")].some((t) => t.value === "Release notes v2") || c.innerText.includes("Release notes v2")));
});
board("the quiet refresh leaves you alone while you type, and catches up after", WEEK, async ({ p, w, col, later, sees, cards }) => {
  await col(THU).locator(".dtadd").first().click(); const box = col(THU).locator("input.add").first(); await box.fill("half a thought");
  await w.editElsewhere("Call mom", { name: "Call dad" }); await later(180);
  assert.equal(await box.inputValue(), "half a thought"); assert.ok(await p.evaluate(() => document.activeElement.matches("input.add"))); assert.deepEqual(await cards(FRI), ["Call mom"]);
  await box.press("Escape"); await later(45); await sees(FRI, "Call dad");
});
board("it says when WorkFlowy can't be reached, and recovers", WEEK, async ({ p, w, later }) => {
  await w.fail("GET", 503, 1000); await later(150); assert.match(await p.locator("#updText").textContent(), /Not updated since 10:2\d/);
  await w.fail("GET", 503, 0); await later(300); assert.match(await p.locator("#updText").textContent(), /^Updated/);
});
board("looking, waiting and refreshing never write to WorkFlowy", WEEK, async ({ p, w, card, later }) => {
  await (await card(WED, "Budget")).locator("textarea.cd-live").focus(); await p.keyboard.press("Escape");
  await later(300); await p.locator("#refresh").click(); await sleep(800);
  assert.deepEqual(await w.writes(), []);
});

/* ---------- cards ---------- */
board("markers are hidden on a card until you click in it (review 6)", [{ in: WED, name: "Standup ^3pm ~15m !p2 !every weekdays" }], async ({ p, w, cards, card }) => {
  assert.deepEqual(await cards(WED), ["Standup"]);
  const c = await card(WED, "Standup"); assert.match(await c.innerText(), /weekdays/);
  await c.locator("textarea.cd-live").focus(); assert.equal(await c.locator("textarea.cd-live").inputValue(), "Standup ^3pm ~15m !p2 !every weekdays");
  await p.keyboard.press("Escape"); await until("hidden again", async () => (await cards(WED))[0] === "Standup"); assert.deepEqual(await w.writes(), []);
});
board("the closed time blocking panel casts no shadow and can't be tabbed into (review 8)", WEEK, async ({ p, col }) => {
  const look = () => p.evaluate(() => { const s = getComputedStyle(document.getElementById("tbPanel")); return [s.visibility, s.boxShadow === "none"]; });
  assert.deepEqual(await look(), ["hidden", true]);
  await col(WED).locator(".tbbtn").click(); await until("it opens", async () => (await look()).join() === "visible,false");
});
board("priority, clock time and outline order decide the order of a day", [{ in: WED, name: "Plain" }, { in: WED, name: "Low !p4" }, { in: WED, name: "Late ^4pm" }, { in: WED, name: "Urgent !p1" }, { in: WED, name: "Early ^9am" }], async ({ cards }) =>
  assert.deepEqual(await cards(WED), ["Early", "Late", "Urgent", "Plain", "Low"]));
board("ticking a task, and Undo", WEEK, async ({ w, card, undo, count }) => {
  await (await card(FRI, "Call mom")).locator("input[type=checkbox]").first().click(); await until("done", async () => (await w.line("Call mom")).completed); await until("0 open", async () => (await count(FRI)) === "0");
  await undo(); await until("open again", async () => !(await w.line("Call mom")).completed);
});
board("editing a card in place keeps its formatting", [{ in: FRI, name: "Call <b>mom</b> today" }], async ({ p, card, stored }) => {
  const t = (await card(FRI, "Call mom")).locator("textarea.cd-live"); await t.focus(); await t.press("End"); await p.keyboard.type(" or tomorrow"); await p.keyboard.press("Escape");
  await stored(FRI, ["Call <b>mom</b> today or tomorrow"]);
});
board("deleting asks first, and Undo puts the task and its lines back in place", [{ in: FRI, name: "First" }, { in: FRI, name: "Trip", note: "in May" }, { in: "Trip", name: "Passport" }, { in: FRI, name: "Last" }], async ({ p, w, card, undo, stored }) => {
  const asked = []; let yes = false; p.on("dialog", (d) => { asked.push(d.message()); return yes ? d.accept() : d.dismiss(); });
  const del = async () => { const c = await card(FRI, "Trip"); await c.hover(); await c.locator(".del").click(); };
  await del(); await until("the question", () => asked.length); assert.match(asked[0], /1/); assert.deepEqual(await w.names(FRI), ["First", "Trip", "Last"], "No keeps it");
  yes = true; await del(); await stored(FRI, ["First", "Last"]);
  await undo(); await stored(FRI, ["First", "Trip", "Last"]); await stored("Trip", ["Passport"]); assert.equal((await w.line("Trip")).note, "in May");
});
board("moving a task to a date, and Undo to its old place", [{ in: THU, name: "One" }, { in: THU, name: "Two" }, { in: THU, name: "Three" }], async ({ p, card, undo, stored }) => {
  const c = await card(THU, "Two"); await c.hover(); await c.locator(".mv").click(); await p.locator(".movepop input[type=date]").fill("2027-03-01"); await p.locator(".movepop .go").click();
  await stored("2027-03-01", ["Two"]); await stored(THU, ["One", "Three"]); await undo(); await stored(THU, ["One", "Two", "Three"]);
});
board("dragging a card to another day moves it", WEEK, async ({ col, card, stored }) => {
  await (await card(THU, "Pack")).dragTo(col(FRI).locator("h2").first(), { sourcePosition: { x: 80, y: 6 } }); await stored(FRI, ["Call mom", "Pack"]); await stored(THU, []);
});

board("template blocks aren't past due, and tick themselves once their time has passed", [{ in: TUE, name: "Lunch ^12pm !blk" }, { in: WED, name: "Focus ^2pm !blk" }, { in: TUE, name: "Real task" }], async ({ w, past }) => {
  await until("Tuesday's block ticked", async () => (await w.state()).nodes.find((n) => n.name.startsWith("Lunch")).completed);
  assert.equal((await w.state()).nodes.find((n) => n.name.startsWith("Focus")).completed, false, "today's is still ahead"); assert.equal(await past(), 1);
});

/* ---------- nothing typed is lost ---------- */
for (const [answer, want] of [["keep yours", "Call mom tonight"], ["keep theirs", "Call mom and dad"]]) board("a card changed elsewhere while you edit it asks first: " + answer, WEEK, async ({ p, w, card, stored }) => {
  let asked = ""; p.on("dialog", (d) => { asked = d.message(); return answer === "keep yours" ? d.accept() : d.dismiss(); });
  const t = (await card(FRI, "Call mom")).locator("textarea.cd-live"); await t.focus(); await t.press("End"); await w.editElsewhere("Call mom", { name: "Call mom and dad" });
  await p.keyboard.type(" tonight"); await p.keyboard.press("Escape"); await until("the question", () => asked); assert.match(asked, /changed in WorkFlowy/); await stored(FRI, [want]);
});
board("a tag is added to the words WorkFlowy has now, also when it is busy; when it can't be asked nothing is written", WEEK, async ({ p, w, stored }) => {
  const prio = (v) => p.evaluate(async ([k, v]) => { const n = cache[k].find((x) => x.name.startsWith("Call mom")); await setMeta(n, k, null, "prio", v); }, [FRI, v]);
  const one = "/nodes/" + (await w.line("Call mom")).id;
  await w.editElsewhere("Call mom", { name: "Call mom and dad" }); await w.fail("GET", 429, 1, one); await prio(1); await stored(FRI, ["Call mom and dad !p1"]);
  await w.editElsewhere("Call mom and dad !p1", { name: "Call everyone !p1" }); await w.fail("GET", 500, 1, one); const n = (await w.writes()).length; await prio(2);
  assert.equal((await w.writes()).length, n, "nothing written"); await until("the message", () => p.evaluate(() => /couldn't check/.test(document.body.innerText))); assert.deepEqual(await w.names(FRI), ["Call everyone !p1"]);
});
board("a card isn't saved when it can't be checked: the text stays, and saving again works", WEEK, async ({ p, w, card, cards, stored }) => {
  const t = (await card(FRI, "Call mom")).locator("textarea.cd-live"); await t.focus(); await t.press("End"); await w.fail("GET", 500, 1, "/nodes/" + (await w.line("Call mom")).id); await p.keyboard.type(" at noon"); await p.keyboard.press("Escape");
  await until("marked as not saved", () => p.locator("#board textarea.notsaved").count()); assert.deepEqual(await cards(FRI), ["Call mom at noon"]); assert.deepEqual(await w.names(FRI), ["Call mom"]);
  const again = p.locator("#board textarea.notsaved"); await again.focus(); await p.keyboard.press("Escape"); await stored(FRI, ["Call mom at noon"]);
});
board("a save that fails keeps the text on the card, and it can be saved later", WEEK, async ({ p, w, card, cards, stored }) => {
  const t = (await card(FRI, "Call mom")).locator("textarea.cd-live"); await t.focus(); await t.press("End"); await w.fail("POST", 500, 1); await p.keyboard.type(" at noon"); await p.keyboard.press("Escape");
  await until("marked as not saved", () => p.locator("#board textarea.notsaved").count()); assert.deepEqual(await cards(FRI), ["Call mom at noon"]); assert.deepEqual(await w.names(FRI), ["Call mom"]);
  const again = p.locator("#board textarea.notsaved"); await again.focus(); await p.keyboard.press("Escape"); await stored(FRI, ["Call mom at noon"]);
});

/* ---------- the rest of the page ---------- */
board("settings are remembered after a reload", WEEK, async ({ p, cards }) => {
  assert.ok((await cards(MON)).includes("Sent notes"));
  await p.locator("#settingsBtn").click(); await p.locator("#optHide").check(); await p.keyboard.press("Escape"); await until("completed hidden", async () => !(await cards(MON)).includes("Sent notes"));
  await p.reload(); await until("the board", async () => (await cards(MON)).length); assert.ok(!(await cards(MON)).includes("Sent notes"));
});
board("search finds lines outside the week", WEEK, async ({ p }) => {
  await p.keyboard.press("Control+k"); await p.locator("#searchInput").fill("passport"); await p.getByText("Renew passport").first().waitFor();
});
// The server finds reminders by its own clock, so this one test runs on the real date, with a reminder two minutes ahead.
{ const at = new Date(Date.now() + 120000), ny = (o) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", ...o }).format(at), day = ny({}), hm = ny({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  if (hm > "00:04") board("a reminder pops up at its time", [{ in: day, name: `Call dentist @${hm}` }], async ({ p, later }) => {
    const pop = () => p.evaluate(() => [...document.querySelectorAll("body *")].some((e) => /^Snooze/.test(e.textContent.trim()) && e.checkVisibility()));
    await sleep(500); assert.equal(await pop(), false, "not before its time"); await later(150); await until("the popup", pop); assert.match(await p.locator("body").innerText(), /Call dentist/);
  }, { now: new Date() }); }
board("the phone page: add with words, tick, and Undo", WEEK, async ({ w, phone, stored }) => {
  const m = await phone(); await m.locator("#addin").fill("Pay rent 3/1 9am every month"); await until("the hint", async () => /Mar 1.*monthly.*9am/.test(await m.locator("#addhint").textContent())); await m.locator("#addin").press("Enter");
  await stored("2027-03-01", ["Pay rent @9am !every month"]);
  const row = m.locator("#list .card", { hasText: "Call dentist" }).first(); await row.locator("input[type=checkbox], .cb, [role=checkbox]").first().click(); await until("done", async () => (await w.line("Call dentist")).completed);
  await m.getByRole("button", { name: "Undo" }).first().click(); await until("open again", async () => !(await w.line("Call dentist")).completed);
});

/* ---------- hours in a day ---------- */
const BUSY = [{ in: THU, name: "Report !p1 ~4h" }, { in: THU, name: "Deck ~3h" }, { in: THU, name: "Clean up ~2h !p4" }, { in: THU, name: "Call ^2pm ~30m" }, { in: THU, name: "No idea" }, { in: FRI, name: "Dry run ~5h30m" }, { in: WED, name: "Review ~2h" }, { in: MON, name: "Old ~9h" }];
board("hours in a day: how full each day is, and one task to move when it's over", BUSY, async ({ p, col, stored, undo, count }) => {
  const cap = (d) => col(d).locator(".cap"); await until("the bars", async () => (await cap(THU).count()) === 1);
  assert.match(await cap(THU).innerText(), /9h 30m of 6h/); assert.match(await cap(THU).innerText(), /1 no est\./); assert.match(await cap(WED).innerText(), /2h of 6h/);
  assert.equal(await cap(MON).count(), 0, "not on a day gone by"); assert.equal(await count(THU), "5");
  assert.match(await cap(THU).innerText(), /3h 30m over\. Move Deck \(3h\) to Wed, Feb 10\?/, "not the urgent one or the one with a time; to the day with room");
  await cap(THU).getByRole("button", { name: "Move", exact: true }).click(); await stored(WED, ["Review ~2h", "Deck ~3h"]); await undo(); await stored(WED, ["Review ~2h"]);
  await cap(THU).getByRole("button", { name: "Don't suggest for this day" }).click(); await until("no suggestion", async () => (await cap(THU).locator(".capsug").count()) === 0); assert.match(await cap(THU).innerText(), /9h 30m of 6h/);
  await p.locator("#settingsBtn").click(); await p.locator("#optHours2").fill("0"); await p.locator("#optHours2").press("Tab"); await p.keyboard.press("Escape"); await until("turned off", async () => (await p.locator("#board .cap").count()) === 0);
}, { storage: { planHours: "6" } });

/* ---------- board filters ---------- */
const TAGS = [{ in: WED, name: "Budget #work" }, { in: WED, name: "Workshop #workshop" }, { in: WED, name: "Gym" }, { in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Release #work" }, { in: "Alpha", name: "Order cake" }, { in: THU, name: "Pay rent !p1 ~10m" }];
const seen = (p, day) => p.evaluate((k) => [...document.querySelectorAll(`#board [data-key="${k}"] textarea.cd-live`)].filter((t) => t.checkVisibility()).map((t) => t.value), day);
board("a board filter shows only its tasks, says what it hides, and never picks hidden ones", TAGS, async ({ p, col, count, add, stored }) => {
  await p.locator("#bfRow").getByText("+ Filter").click(); await p.locator("#bfSug").getByText("#work", { exact: true }).click(); await p.locator("#bfSave").click();
  await until("only #work", async () => JSON.stringify(await seen(p, WED)) === JSON.stringify(["Budget #work", "Release #work"])); assert.equal(await count(WED), "2 of 5"); assert.match(await col(WED).innerText(), /3 hidden/); assert.match(await p.locator("#bfRow").innerText(), /2 open shown, 4 hidden/);
  await add(WED, "Buy milk"); await until("it says so", async () => /not in the filter “#work”/.test(await p.locator("body").innerText())); await p.keyboard.press("Escape");
  await p.evaluate(() => { document.getElementById("toast").hidden = true; setSelMode(true); }); await p.locator("#selAll").click(); assert.deepEqual(await p.evaluate(() => [...sel.values()].map((s) => plain(s.n.name)).sort()), ["Budget #work", "Release #work"]); await p.locator("#selCancel").click();
  await p.reload(); await until("still on after a reload", async () => (await seen(p, WED)).length === 2);
  await col(WED).locator(".bfhid").click(); await until("all back", async () => (await seen(p, WED)).length === 6); await stored(THU, ["Pay rent !p1 ~10m"]);
  await p.locator("#bfRow").getByText("P1–P2").click(); await until("by priority", async () => (await seen(p, THU)).length === 1 && (await seen(p, WED)).length === 0);
}, { storage: { bfRow: "true" } });
board("a filter turns on and off by itself at its hours, and yours holds until then", TAGS, async ({ p, later }) => {
  const on = () => p.locator("#bfRow [aria-pressed=true]").innerText(); assert.equal(await on(), "Work", "10:20 is inside 9 to 10:25");
  await p.locator("#bfRow").getByText("All", { exact: true }).click(); await later(60); assert.equal(await on(), "All");
  await p.locator("#bfRow").getByText("P1–P2").click(); await later(300); assert.equal(await on(), "All", "its hours are over");
}, { storage: { bfRow: "true", boardFilters: JSON.stringify([{ name: "Work", q: "#work", auto: { days: [1, 2, 3, 4, 5], from: "09:00", to: "10:25" } }, { name: "P1–P2", q: "p:1-2" }]) } });
board("a filter it doesn't understand isn't saved", TAGS, async ({ p }) => {
  await p.locator("#bfRow").getByText("+ Filter").click(); for (const q of ["p:9", "due:week", "est:soon", ""]) { await p.locator("#bfQ").fill(q); await p.locator("#bfSave").click(); assert.match(await p.locator("#bfMsg").innerText(), q ? /Didn't understand/ : /Type what to show/); }
  assert.equal(await p.evaluate(() => localStorage.getItem("boardFilters")), null);
}, { storage: { bfRow: "true" } });
board("the filter row is off until you turn it on in Settings", TAGS, async ({ p }) => {
  assert.ok(await p.locator("#bfRow").isHidden()); await p.locator("#settingsBtn").click(); await p.locator("#optBf").check(); await p.keyboard.press("Escape"); await until("the row", async () => p.locator("#bfRow").isVisible());
});
board("a filter lets go of the selected tasks it hides, so Done can't tick them", TAGS, async ({ p, w }) => {
  const pick = (n) => p.evaluate((x) => { const k = "2027-02-10", t = cache[k].find((y) => y.name === x); sel.set(t.id, { n: t, k, bullet: null }); }, n);
  await p.evaluate(() => setSelMode(true)); await pick("Gym"); await pick("Budget #work"); await p.evaluate(() => updateSelBar()); assert.equal(await p.locator("#selCount").innerText(), "2 selected");
  await p.locator("#bfRow").getByText("Work", { exact: true }).click(); await until("one is let go", async () => (await p.locator("#selCount").innerText()) === "1 selected"); assert.match(await p.locator("#toast").innerText(), /1 selected task is hidden by “Work”/);
  await p.locator("#selDone").click(); await until("done", async () => (await w.line("Budget #work")).completed); assert.equal((await w.line("Gym")).completed, false);
}, { storage: { bfRow: "true", boardFilters: JSON.stringify([{ name: "Work", q: "#work" }]) } });

/* ---------- Review week ---------- */
const SLIP = [{ in: "2027-02-02", name: "Passport" }, { in: MON, name: "Expenses ~1h" }, { in: MON, name: "Subscriptions" }, { in: TUE, name: "Old idea <b>big</b>" }, { in: TUE, name: "Really done" }, { in: TUE, name: "Undecided" }, { in: TUE, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Inside" }, { in: "2027-02-15", name: "Full day ~6h" }];
const rvRow = (p, t) => p.locator("#rvSlip .rvli", { hasText: t });
board("Review week: nothing is saved before Save, then all of it, with one Undo", SLIP, async ({ p, w, stored, undo }) => {
  await p.locator("#rvBtn").click(); await until("the list", async () => (await p.locator("#rvSlip [data-rv]").count()) === 7); assert.match(await rvRow(p, "Passport").innerText(), /8 days late/);
  const go = p.locator("#rvGo"); assert.equal(await p.locator("#rvBtn").getAttribute("aria-pressed"), "true"); assert.ok(await go.isDisabled(), "nothing to save yet");
  await rvRow(p, "Expenses").getByText("Next week").click(); assert.equal(await rvRow(p, "Expenses").locator("select").inputValue(), "2027-02-16", "Monday is full");
  await rvRow(p, "Inside").getByText("Next week").click(); await rvRow(p, "Inside").locator("select").selectOption(THU);
  await rvRow(p, "Old idea").getByText("Drop").click(); await rvRow(p, "Really done").getByText("Done", { exact: true }).click(); await p.locator("#rvNote").fill("Too many <meetings>");
  assert.match(await p.locator("#rvCount").innerText(), /4 of 7/); assert.equal(await go.innerText(), "Save 5 changes"); assert.deepEqual(await w.writes(), []);
  await p.locator("#rvGo").click(); await until("it stays open, with the rest", async () => (await p.locator("#rvSlip [data-rv]").count()) === 3 && await go.isDisabled()); assert.match(await p.locator("#rvDone").innerText(), /Really done/);
  await stored("2027-02-16", ["Expenses ~1h"]); await stored(THU, ["Inside"]); await stored("Alpha", []); assert.deepEqual(await w.names(MON), ["Subscriptions"]);
  const dropped = await w.line("Old idea <b>big</b> #dropped"); assert.ok(dropped && dropped.completed); assert.ok((await w.line("Really done")).completed); assert.equal((await w.line("Undecided")).completed, false); assert.ok((await w.names(WED)).some((n) => /^Week review: Too many .*meetings.* !alld$/.test(n)));
  await undo(); await stored(MON, ["Expenses ~1h", "Subscriptions"]); await stored("Alpha", ["Inside"]); await until("undropped", async () => { const n = await w.line("Old idea <b>big</b>"); return n && !n.completed; }); await until("not done", async () => !(await w.line("Really done")).completed); await until("no note", async () => (await w.names(WED)).length === 0);
  await until("all back in the list", async () => (await p.locator("#rvSlip [data-rv]").count()) === 7); await p.locator("#rvBack").click(); assert.equal(await p.locator("#rvBtn").getAttribute("aria-pressed"), "false"); assert.ok(await p.locator("#board").isVisible());
}, { storage: { planHours: "6" } });
board("Review week: what was done, by day, without dropped tasks", [{ in: MON, name: "Sent notes ~30m", done: "2027-02-08T15:00:00-05:00" }, { in: TUE, name: "Fixed <b>login</b> ~1h", done: "2027-02-09T23:30:00-05:00" }, { in: TUE, name: "Gave up #dropped", done: "2027-02-09T10:00:00-05:00" }, { in: TUE, name: "Last week", done: "2027-02-05T10:00:00-05:00" }], async ({ p }) => {
  await p.locator("#rvBtn").click(); await until("the total", async () => /2 tasks · 1h 30m/.test(await p.locator("#rvDoneSum").innerText())); assert.match((await p.locator("#rvDays").innerText()).replace(/\s+/g, " "), /Mon 1 Tue 1 Wed 0/); assert.match(await p.locator("#rvDone").innerText(), /Fixed login/); assert.match(await p.locator("#rvSlip").innerText(), /Nothing slipped/);
});
board("Review week: leaving with choices asks, and a save that fails keeps the rest", SLIP, async ({ p, w }) => {
  let asked = 0; p.on("dialog", (d) => { asked++; return d.dismiss(); });
  await p.locator("#rvBtn").click(); await until("the list", async () => (await p.locator("#rvSlip [data-rv]").count()) === 7); await rvRow(p, "Subscriptions").getByText("Done", { exact: true }).click(); await rvRow(p, "Undecided").getByText("Done", { exact: true }).click();
  await p.keyboard.press("Escape"); assert.equal(asked, 1); await p.locator("#planBtn").click(); await p.locator("#kbBtn").click(); await p.locator("#rvBtn").click(); assert.equal(asked, 4); assert.ok(await p.locator("#review").isVisible()); assert.ok(await p.locator("#plan").isHidden());
  await w.fail("POST", 500, 1); await p.locator("#rvGo").click(); await until("it says so", async () => /Not everything was saved/.test(await p.locator("#rvInfo").innerText())); assert.equal(await p.locator("#rvSlip [aria-pressed=true]").count(), 2, "the choices are still there");
  await p.locator("#rvGo").click(); await until("saved", async () => (await w.line("Subscriptions")).completed && (await w.line("Undecided")).completed);
});
board("Review week: choices in several weeks are saved together, without leaving", [{ in: "2027-01-26", name: "From January" }, { in: "2027-02-02", name: "From last week" }, { in: MON, name: "From this week" }], async ({ p, w, stored, undo }) => {
  const n = (k) => until(k + " rows", async () => (await p.locator("#rvSlip [data-rv]").count()) === k), go = p.locator("#rvGo");
  await p.locator("#rvBtn").click(); await n(2); await rvRow(p, "From this week").getByText("Next week").click(); await p.locator("#rvNote").fill("This one");
  await p.locator("#rvPrev").click(); await n(1); assert.equal(await p.locator("#rvPlanHead").innerText(), "This week"); assert.match(await p.locator("#rvCount").innerText(), /0 of 1 decided · 1 in other weeks/); assert.equal(await p.locator("#rvNote").inputValue(), "");
  await p.locator("#rvNote").fill("Last one"); await rvRow(p, "From last week").getByText("Drop").click(); await p.locator("#rvPrev").click(); await n(1); await rvRow(p, "From January").getByText("This week").click(); assert.equal(await go.innerText(), "Save 5 changes");
  await p.locator("#rvNext").click(); await n(1); assert.equal(await p.locator("#rvSlip [aria-pressed=true]").count(), 1); assert.equal(await p.locator("#rvNote").inputValue(), "Last one"); assert.deepEqual(await w.writes(), []);
  await go.click(); await stored("2027-02-15", ["From this week"]); await stored(MON, []); await stored("2027-01-26", []); await until("dropped", async () => { const x = await w.line("From last week #dropped"); return x && x.completed; });
  await until("both notes", async () => { const s = (await w.state()).nodes.map((x) => x.name).join("|"); return /Week review: This one/.test(s) && /Week review: Last one/.test(s); }); await until("ready for more", () => go.isDisabled()); assert.ok(await p.locator("#review").isVisible());
  await undo(); await stored(MON, ["From this week"]); await stored("2027-01-26", ["From January"]); await until("undropped", async () => { const x = await w.line("From last week"); return x && !x.completed; }); await until("listed again", async () => (await p.locator("#rvSlip [data-rv]").count()) === 1);
  await p.locator("#planBtn").click(); assert.ok(await p.locator("#plan").isVisible()); assert.ok(await p.locator("#review").isHidden());
});
board("Review week: a reload comes back to the same week", [{ in: "2027-02-02", name: "From last week" }], async ({ p }) => {
  await p.locator("#rvBtn").click(); await p.locator("#rvPrev").click(); const r = await p.locator("#rvRange").innerText(); await p.reload(); await until("the same week", async () => (await p.locator("#rvRange").innerText()) === r && (await p.locator("#rvSlip [data-rv]").count()) === 1);
});

board("Review week: a drop that can't be ticked off doesn't keep its tag", [{ in: MON, name: "Old idea" }], async ({ p, w, undo }) => {
  let refuse = true; await p.route("**/complete", (r) => (refuse ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no"}' }) : r.continue()));
  await p.locator("#rvBtn").click(); await until("the list", async () => (await p.locator("#rvSlip [data-rv]").count()) === 1); await rvRow(p, "Old idea").getByText("Drop").click(); await p.locator("#rvGo").click();
  await until("it says so", async () => /Not everything was saved/.test(await p.locator("#rvInfo").innerText())); assert.ok(!/Dismiss/.test(await p.locator("#rvInfo").innerText())); const n = await w.line("Old idea"); assert.ok(n && !n.completed, "as it was");
  refuse = false; await p.locator("#rvGo").click(); await until("dropped", async () => { const d = await w.line("Old idea #dropped"); return d && d.completed; }); await undo(); await until("back", async () => { const b = await w.line("Old idea"); return b && !b.completed; });
});
board("Review week: no choice gets lost while saving, on a reload, or behind a selection", SLIP, async ({ p, w }) => {
  await p.evaluate(() => setSelMode(true)); await p.locator("#selAll").click(); await p.locator("#rvBtn").click(); assert.ok(await p.locator("#selbar").isHidden()); assert.equal(await p.evaluate(() => sel.size), 0);
  await until("the list", async () => (await p.locator("#rvSlip [data-rv]").count()) === 7); const leave = () => p.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))); assert.equal(await leave(), false, "nothing to lose yet");
  await rvRow(p, "Really done").getByText("Done", { exact: true }).click(); assert.equal(await leave(), true, "it asks before the page closes"); await p.route("**/complete", async (r) => { await sleep(700); await r.continue(); }); await p.locator("#rvGo").click();
  assert.ok(await rvRow(p, "Undecided").getByText("Drop").isDisabled()); await until("saved", async () => (await w.line("Really done")).completed); await until("usable again", async () => (await rvRow(p, "Undecided").count()) === 1 && rvRow(p, "Undecided").getByText("Drop").isEnabled()); assert.equal(await leave(), false);
});
board("Review week: open tasks never go to a week that is over", [{ in: "2027-01-19", name: "Way back" }], async ({ p }) => {
  const head = () => p.locator("#rvPlanHead").innerText(); await p.locator("#rvBtn").click(); assert.equal(await head(), "Next week"); for (let i = 0; i < 3; i++) await p.locator("#rvPrev").click(); await until("the task", async () => (await p.locator("#rvSlip [data-rv]").count()) === 1);
  assert.equal(await head(), "This week"); await rvRow(p, "Way back").getByText("This week").click(); assert.equal(await rvRow(p, "Way back").locator("select").inputValue(), WED);
});
board("hours in a day: says so when the time is in a group", [{ in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Write ~5h" }, { in: "Alpha", name: "Test ~4h" }], async ({ col }) => {
  await until("over", async () => /3h over\. The time is in groups/.test(await col(WED).innerText()));
}, { storage: { planHours: "6" } });

/* ---------- Capture ---------- */
board("shared text sets its day as if typed; page titles and days gone by don't", WEEK, async ({ p, w }) => {
  const open = async (q) => { const g = await p.context().newPage(); await g.clock.install({ time: NOW }); await g.goto(w.url + "/capture#" + new URLSearchParams(q)); return g; }, hint = (g) => g.locator("#hint").innerText(), type = async (g, t) => { await g.locator("#name").press("End"); await g.keyboard.type(t); };
  const a = await open({ text: "Buy milk tomorrow" }); assert.match(await hint(a), /Thu, Feb 11/); assert.equal(await a.locator("#days [aria-pressed=true]").innerText(), "Tomorrow"); await a.locator("#go").click(); await until("added tomorrow", async () => (await w.names(THU)).includes("Buy milk"));
  const b = await open({ text: "Buy milk tomorrow" }); await type(b, " 3pm"); assert.match(await hint(b), /Thu, Feb 11 · 🔔 3pm/); await b.locator("#days").getByText("Today").click(); assert.match(await hint(b), /Wed, Feb 10/, "another day by hand");
  const c = await open({ text: "Dinner was Nov 3, 2025" }); assert.equal(await hint(c), "", "a day gone by"); await type(c, " fri"); assert.match(await hint(c), /Fri, Feb 12/);
  const d = await open({ text: "Agenda for Friday https://example.com/a" }); assert.equal(await hint(d), "", "a page: its title and address"); const e = await open({ title: "Agenda for Friday", text: "See you tomorrow" }); assert.equal(await hint(e), "");
});
board("the capture page leaves a date in the page's title alone, and reads the words you type", WEEK, async ({ p, w }) => {
  const open = async (title) => { const q = await p.context().newPage(); await q.clock.install({ time: NOW }); await q.goto(w.url + "/capture#" + new URLSearchParams({ title })); return q; }, hint = (q) => q.locator("#hint").innerText(), type = async (q, t) => { await q.locator("#name").press("End"); await q.keyboard.type(t); };
  const a = await open("Results - Nov 3, 2025"); assert.equal(await hint(a), ""); await a.locator("#go").click(); await until("added to today", async () => (await w.names(WED)).includes("Results - Nov 3, 2025"));
  const b = await open("Agenda for Friday"); await b.locator("#name").press("Home"); await b.keyboard.type("Read: "); assert.equal(await hint(b), "", "still the title's Friday"); await type(b, " thu 3pm ~15m"); assert.match(await hint(b), /Thu, Feb 11 · 🔔 3pm/);
  const c = await open("Agenda for Friday"); await type(c, " thu 3pm ~15m"); assert.match(await hint(c), /Thu, Feb 11 · 🔔 3pm/); await c.keyboard.press("Enter"); await until("added on Thursday", async () => (await w.names(THU)).includes("Agenda for Friday @3pm ~15m"));
  const d = await open("Agenda"); await type(d, " Nov 3, 2025"); assert.match(await hint(d), /2025/, "another year is said");
});
board("the capture page adds a page's title, day words and link, and only when you press Add", WEEK, async ({ p, w, stored }) => {
  const mark = await p.locator("#capMark").getAttribute("href"); assert.match(mark, /^javascript:.*\/capture#title=/);
  const q = await p.context().newPage(); await q.clock.install({ time: NOW }); await q.goto(w.url + "/capture#" + new URLSearchParams({ title: "Contract <renewal> & co", url: "https://mail.example.com/m?a=1&copy=2", text: "please confirm" })); assert.deepEqual(await w.writes(), []);
  assert.equal(await q.locator("#name").inputValue(), "Contract <renewal> & co"); await q.locator("#name").press("End"); await q.keyboard.type(" fri 10am ~15m"); assert.match(await q.locator("#hint").innerText(), /Fri, Feb 12 · 🔔 10am/); await q.keyboard.press("Enter");
  await until("added", async () => (await w.names(FRI)).length === 2); const n = (await w.state()).nodes.find((x) => /^Contract/.test(x.name)); assert.match(n.name, /@10am ~15m$/); assert.ok(!/<renewal>/.test(n.name), "kept as text, not as a tag"); assert.match(n.note, /please confirm\nhttps:\/\/mail\.example\.com/);
  const r = await p.context().newPage(); await r.goto(w.url + "/capture#url=" + encodeURIComponent("javascript:alert(1)")); assert.equal(await r.locator("#name").inputValue(), ""); assert.ok(await r.locator("#linkRow").isHidden());
});
board("Android's Share menu: the text fills the form, a link inside it goes to the note", WEEK, async ({ p, w }) => {
  const man = (await w.json("/manifest.webmanifest")).body.share_target; assert.equal(man.action, "/share");
  const share = async (given) => {                              // as Android does it: another app posts the fields the manifest names
    const q = await p.context().newPage(); await q.clock.install({ time: NOW }); await q.goto("about:blank");
    await q.evaluate(([to, m, given]) => { const f = document.createElement("form"); f.method = m.method; f.action = to + m.action; f.enctype = m.enctype; for (const k of Object.keys(given)) { const i = document.createElement("textarea"); i.name = m.params[k]; i.value = given[k]; f.append(i); } document.body.append(f); f.submit(); }, [w.url, man, given]);
    await q.waitForURL("**/capture*"); return { q, name: await q.locator("#name").inputValue(), link: await q.locator("#linkText").textContent() };
  };
  let s = await share({ title: "", text: "Standing desks: a buyer's guide https://example.com/desks?a=1&b=2" }); assert.equal(s.name, "Standing desks: a buyer's guide"); assert.match(s.link, /https:\/\/example\.com\/desks\?a=1&b=2$/);
  assert.deepEqual(await w.writes(), []); await s.q.locator("#days").getByText("Tomorrow").click(); await s.q.locator("#go").click(); await until("added", async () => (await w.names(THU)).some((n) => n.startsWith("Standing desks"))); assert.match((await w.state()).nodes.find((n) => n.name.startsWith("Standing desks")).note, /example\.com\/desks/);
  s = await share({ text: "https://example.com/a_(b)" }); assert.equal(s.name, "example.com/a_(b)"); assert.match(s.link, /a_\(b\)$/);
  s = await share({ text: "See https://example.com/x." }); assert.equal(s.name, "See"); assert.match(s.link, /\/x$/);
  s = await share({ text: "Buy <milk> & eggs" }); assert.equal(s.name, "Buy <milk> & eggs"); assert.ok(await s.q.locator("#linkRow").isHidden());
  s = await share({ text: "word ".repeat(100) }); assert.ok(s.name.length < 130 && s.name.endsWith("…")); assert.match(s.link, /word word/);
});
