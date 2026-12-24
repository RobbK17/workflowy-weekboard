/* The main board in a real browser (Playwright's Chromium), against a fake WorkFlowy. "Today" is always Wednesday, Feb 10, 2027,
   10:20 in New York, so the tests don't depend on the day they run. Without Playwright they are skipped, unless
   REQUIRE_BROWSER=1 (as on GitHub). See test/README.md. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { world, until, sleep } = require("./lib/world.js");
let chromium = null; try { chromium = require("playwright").chromium; } catch (e) { if (process.env.REQUIRE_BROWSER) throw e; }
const skip = chromium ? false : "Playwright isn't installed (npm install --no-save playwright && npx playwright install chromium)";
const MON = "2027-02-08", TUE = "2027-02-09", WED = "2027-02-10", THU = "2027-02-11", FRI = "2027-02-12", NOW = new Date("2027-02-10T10:20:00-05:00");

let browser;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

// One test: its own WorkFlowy, board and browser window. A JavaScript error on the page fails it.
function board(name, seed, fn, opts = {}) {
  test(name, { skip, timeout: 60000 }, async () => {
    const w = await world(seed), errors = [], open = [];
    const page = async (url, more = {}) => {
      const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "America/New_York", locale: "en-US", ...more }); open.push(c);
      if (opts.storage) await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, opts.storage);
      const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => errors.push(e.message));
      await p.clock.install({ time: opts.now || NOW }); await p.goto(w.url + url); return p;
    };
    try {
      const p = await page("/?desktop=1");
      await until("the board to load", () => p.evaluate(() => /Updated/.test(document.getElementById("updText").textContent) && /Past due \d/.test(document.getElementById("counters").textContent)));
      await fn({ w, p, phone: () => page("/m", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), ...helpers(w, p) });
      assert.deepEqual(errors, [], "errors on the page");
    } finally { for (const c of open) await c.close(); w.stop(); }
  });
}
function helpers(w, p) {
  const col = (day) => p.locator(`#board [data-key="${day}"]`).first();
  const h = {
    col,
    // the cards of a day, as they read when you aren't typing in them
    cards: (day) => p.evaluate((k) => [...document.querySelectorAll(`#board [data-key="${k}"] .card`)].map((c) => { const t = c.querySelector("textarea.cd-live"); return t ? t.value : c.querySelector(".txt").textContent; }), day),
    card: async (day, text) => { const i = await until(`a card "${text}"`, async () => { const at = (await h.cards(day)).findIndex((t) => t.startsWith(text)); return at < 0 ? 0 : at + 1; }); return col(day).locator(".card").nth(i - 1); },
    sees: (day, text) => until(`"${text}" on ${day}`, async () => (await h.cards(day)).some((t) => t.includes(text))),
    count: (day) => col(day).locator("h2 .on").first().textContent(),
    past: async () => Number(/Past due (\d+)/.exec(await p.locator("#counters").textContent())[1]),
    add: async (day, text, key = "Enter") => { if (!(await col(day).locator("input.add").count())) await col(day).locator(".dtadd").first().click(); const box = col(day).locator("input.add").first(); await box.fill(text); await box.press(key); },
    undo: () => p.locator("#toastUndo").click(),
    later: async (sec) => { for (let s = 0; s < sec; s += 15) { await p.clock.fastForward(15000); await sleep(40); } await sleep(150); },      // timers fire as if the time had passed
    stored: (parent, list) => until(`WorkFlowy to have ${JSON.stringify(list)}`, async () => JSON.stringify(await w.names(parent)) === JSON.stringify(list)),
  };
  return h;
}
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
