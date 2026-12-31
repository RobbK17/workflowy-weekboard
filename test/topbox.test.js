/* The new look's Add / Search box in the top bar and its Filter button (web/topbox.js): adding by words, quick results, that a search never adds
   a task, the filter list, a narrow window, and that nothing of it exists in the usual look or while it is off. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, WED, THU, FRI } = require("./lib/board.js"), { lowContrast } = require("./lib/contrast.js");
const SEED = [{ in: "Alpha", name: "Dentist phone number" }, { in: "Alpha", name: "Find a new dentist" }, { in: MON, name: "Dentist: ask about the invoice" }, { in: WED, name: "Pay rent @2pm !p1" }, { in: WED, name: "Water plants" }, { in: THU, name: "Pack #work" }, { in: FRI, name: "Call mom" }];
const FILTERS = JSON.stringify([{ name: "#work", q: "#work", auto: { days: [0, 1, 2, 3, 4, 5, 6], from: "23:50", to: "23:55" } }, { name: "P1–P2", q: "p:1-2" }]);
const BOX = { storage: { look: "new", topBox: "1", bfRow: "true", boardFilters: FILTERS } };
const shows = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility()), sel);
const hits = (p) => p.locator("#topHits .tophit .st").allTextContents();
const writes = async (w) => (await w.writes()).length;

board("the Add box: says where a task goes, adds it there, and Undo takes it back", SEED, async ({ p, sees, cards, undo, stored }) => {
  const box = p.locator("#topText"), goes = p.locator("#topSays"), says = async (text, want) => { await box.fill(text); assert.equal(await goes.textContent(), want); };
  assert.equal(await shows(p, "#searchBtn"), false); assert.equal(await shows(p, "#topGo"), false);
  await says("Buy milk", "Goes to today"); await says("Dentist fri 3pm", "Goes to Fri 12, 3:00 PM"); await says("Massage saturday at noon", "Goes to Sat, Feb 13, 12:00 PM"); await says("Massage 12pm saturday", "Goes to Sat, Feb 13, 12:00 PM"); await says("Taxes in 3 weeks", "Goes to Wed, Mar 3"); await says(" ", "");
  await box.fill("Dentist fri 3pm"); await box.press("Enter"); await sees(FRI, "Dentist"); await stored(FRI, ["Call mom", "Dentist @3pm"]); assert.equal(await box.inputValue(), ""); assert.equal(await p.evaluate(() => document.activeElement.id), "topText", "ready for the next one");
  await undo(); await stored(FRI, ["Call mom"]);
  await box.fill("Buy milk"); await p.locator("#topGo").click(); await sees(WED, "Buy milk"); await box.fill("Watch Fri"); await box.press("Shift+Enter"); await sees(WED, "Watch Fri");
  await p.route("**/nodes", async (r) => { if (r.request().method() !== "POST") return r.continue(); await sleep(400); await r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no"}' }); });
  await box.fill("Keep me fri"); await box.press("Enter"); await until("the text is back", async () => (await box.inputValue()) === "Keep me fri"); assert.equal(await goes.textContent(), "Goes to Fri 12");
  await box.press("Enter"); await p.keyboard.press("Control+k"); await box.fill("dentist"); await sleep(900); assert.equal(await box.inputValue(), "dentist", "a failed task doesn't land in the search"); await box.press("Escape"); assert.equal(await box.inputValue(), "Keep me fri");
  await box.press("Escape"); assert.equal(await box.inputValue(), ""); assert.ok(!(await cards(FRI)).some((t) => /Keep/.test(t)));
}, BOX);

board("Search in the box: quick results, Enter opens one, and it never adds a task", SEED, async ({ w, p }) => {
  const box = p.locator("#topText"), n = await writes(w), item = () => shows(p, "#itemPane");
  await box.fill("Call the bank fri"); await p.keyboard.press("Control+k"); assert.equal(await p.locator("#topFindBtn").getAttribute("aria-pressed"), "true"); assert.equal(await p.locator("#searchModal").isVisible(), false);
  assert.equal(await box.inputValue(), "Call the bank fri", "typed in the wrong half: it comes along"); await box.fill("dentist"); await until("3 results", async () => (await hits(p)).length === 3); assert.equal(await p.locator("#topSays").textContent(), "3 found");
  assert.equal(await box.getAttribute("aria-expanded"), "true"); assert.equal(await box.getAttribute("aria-activedescendant"), "topHit0"); await box.press("ArrowDown"); assert.equal(await p.locator("#topHits [aria-selected=true]").getAttribute("id"), "topHit1");
  const second = (await hits(p))[1].replace(/^☐ /, ""); await box.press("Enter"); await until("the item", item); assert.ok((await p.locator("#searchModal").innerText()).includes(second) || (await p.locator("#itemTree textarea").first().inputValue()).includes(second));
  await p.keyboard.press("Escape"); await until("closed", async () => !(await item())); if (await p.locator("#searchModal").isVisible()) await p.keyboard.press("Escape");
  assert.equal(await p.locator("#topAddBtn").getAttribute("aria-pressed"), "true", "back to Add"); assert.equal(await box.inputValue(), "Call the bank fri", "the task being typed is still there");
  await p.locator("#topFindBtn").click(); assert.equal(await box.inputValue(), "dentist"); await box.fill("pay rent"); await box.press("Enter"); await until("Enter waits for these words", item); await p.keyboard.press("Escape"); await until("closed", async () => !(await p.locator("#searchModal").isVisible()));
  await p.keyboard.press("Control+k"); await box.fill("zzz nothing"); await until("nothing", async () => (await p.locator("#topSays").textContent()) === "Nothing found"); await box.fill("dentist"); await until("results", async () => (await hits(p)).length === 3);
  await p.locator("#topHits .topall").click(); assert.equal(await p.locator("#searchModal").isVisible(), true); assert.equal(await p.locator("#searchInput").inputValue(), "dentist"); await p.keyboard.press("Control+k"); assert.equal(await p.locator("#searchModal").isVisible(), true, "the window keeps Ctrl+K"); await p.keyboard.press("Escape");
  await p.locator("#topFindBtn").click(); await until("results", async () => (await hits(p)).length === 3); await p.mouse.click(700, 800); assert.equal(await shows(p, "#topHits"), false, "a click elsewhere closes them");
  await p.route("**/search?*", (r) => r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no"}' })); await box.fill("mom"); await until("says why", async () => /^Couldn't search/.test(await p.locator("#topSays").textContent())); await box.press("Enter"); await sleep(200); assert.equal(await writes(w), n, "nothing was written");
}, BOX);

board("where a result is: the day, or its last two levels", SEED, async ({ p }) => {
  const at = (path) => p.evaluate((x) => topWhere(x), path);
  assert.equal(await at(["2027", "February", "Thu, Feb 11, 2027"]), "Thu, Feb 11"); assert.equal(await at(["2026", "December", "Thu, Dec 10, 2026"]), "Thu, Dec 10, 2026"); assert.equal(await at(["Home", "Health", "Contacts"]), "Health › Contacts"); assert.equal(await at(["Mondays"]), "Mondays"); assert.equal(await at([]), "Top level");
}, BOX);

board("Filter: a list under a button, its name and ✕ while one is on, and no row", SEED, async ({ p, cards }) => {
  const btn = p.locator("#topFilterBtn"), row = (t) => p.locator("#bfRow button", { hasText: t }), seen = async () => (await p.locator("#board .card:visible").count());
  await until("the cards", async () => (await cards(WED)).length >= 2); const all = await seen(); assert.equal(await shows(p, "#bfRow"), false); assert.equal(await btn.locator(".fname").innerText(), "Filter");
  await btn.click(); assert.equal(await shows(p, "#bfRow"), true); assert.match(await row("#work").innerText(), /on at 11:50 PM/); assert.equal(await p.evaluate(() => document.activeElement.textContent), "All tasks"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter");
  await until("filtered", async () => (await seen()) === 1); assert.equal(await shows(p, "#bfRow"), false, "it closes"); assert.equal(await btn.locator(".fname").innerText(), "P1–P2"); assert.equal(await shows(p, "#topFilterX"), true);
  await btn.click(); assert.equal(await row("P1").getAttribute("aria-pressed"), "true"); await row("Dim the others").click(); await until("dimmed", async () => (await seen()) === all); await btn.click(); await row("Hide the others").click(); await until("hidden again", async () => (await seen()) === 1);
  await btn.click(); await p.keyboard.press("Escape"); assert.equal(await shows(p, "#bfRow"), false); assert.equal(await p.evaluate(() => document.activeElement.id), "topFilterBtn");
  await p.locator("#topFilterX").click(); await until("everything", async () => (await seen()) === all); assert.equal(await btn.locator(".fname").innerText(), "Filter"); assert.equal(await shows(p, "#topFilterX"), false);
  await btn.click(); await row("New filter").click(); assert.equal(await p.locator("#bfModal").isVisible(), true); await p.keyboard.press("Escape"); await p.locator("#kbBtn").click(); assert.equal(await shows(p, "#topFilter"), false, "not in Panes");
}, BOX);

board("a narrow window: the box folds into a button and opens over the bar", SEED, async ({ p, sees }) => {
  const box = p.locator("#topText"), inside = () => p.evaluate(() => { const v = [...document.querySelectorAll("body > header button, body > header h1, #topFilter")].filter((e) => e.checkVisibility() && !e.closest("#topBox")).map((e) => e.getBoundingClientRect()); return v.every((r) => r.right <= innerWidth + 1); });
  for (const w of [1440, 1100, 960, 820, 640, 480]) {
    await p.setViewportSize({ width: w, height: 800 }); await sleep(150); assert.equal(await inside(), true, `nothing sticks out at ${w}`); assert.notEqual(await shows(p, "#topBox"), await shows(p, "#topOpen"), `the box or the button at ${w}`);
    if (await shows(p, "#topBox")) assert.ok((await box.boundingBox()).width > 60, `room to type at ${w}`);
    const over = await p.evaluate(() => { const a = document.getElementById("next").getBoundingClientRect(), b = document.querySelector(".hsearch").getBoundingClientRect(); return b.top < a.bottom && b.left < a.right - 1; }); assert.equal(over, false, `no overlap at ${w}`);
  }
  await p.locator("#topOpen").click(); assert.equal(await shows(p, "#topBox"), true); await box.fill("Buy milk"); await box.press("Enter"); await sees(WED, "Buy milk"); await box.press("Escape"); assert.equal(await shows(p, "#topBox"), false);
  await p.keyboard.press("Control+k"); assert.equal(await shows(p, "#topBox"), true); assert.equal(await p.locator("#topFindBtn").getAttribute("aria-pressed"), "true"); await p.mouse.click(240, 600); assert.equal(await shows(p, "#topBox"), false);
}, BOX);

board("off until it is switched on in Settings, and simple mode keeps its own box", SEED, async ({ p }) => {
  assert.equal(await shows(p, "#searchBtn"), true); for (const s of ["#topBox", "#topOpen", "#topFilter"]) assert.equal(await shows(p, s), false, s);
  await p.keyboard.press("Control+k"); assert.equal(await p.locator("#searchModal").isVisible(), true); await p.keyboard.press("Escape");
  await p.locator("#settingsBtn").click(); await p.locator("#optTopBox").check(); assert.equal(await shows(p, "#topBox"), true); assert.equal(await p.evaluate(() => localStorage.getItem("topBox")), "1");
  await p.locator("#optSimple").check(); assert.equal(await shows(p, "#topBox"), false); assert.equal(await shows(p, "#topBoxRow"), false); assert.equal(await shows(p, "#simpleAdd"), true); await p.locator("#optSimple").uncheck(); assert.equal(await shows(p, "#topBox"), true);
  assert.match(await p.locator("label:has(#optBf) small").textContent(), /^Adds a Filter button/);
  await p.locator("#optTopBox").uncheck(); assert.equal(await shows(p, "#searchBtn"), true); assert.equal(await p.evaluate(() => localStorage.getItem("topBox")), null);
}, { storage: { look: "new" } });

board("the usual look has none of it, and keeps its filter row", SEED, async ({ p }) => {
  for (const s of ["#topBox", "#topOpen", "#topFilter", "#topBoxRow"]) assert.equal(await shows(p, s), false, s); assert.equal(await shows(p, "#searchBtn"), true); assert.match(await p.locator("label:has(#optBf) small").textContent(), /^Adds a row of buttons/); assert.equal(await shows(p, "#bfRow"), true); assert.match(await p.locator("#bfRow").innerText(), /All\s*#work\s*P1–P2\s*\+ Filter/);
}, { storage: { topBox: "1", bfRow: "true", boardFilters: FILTERS } });

for (const theme of ["light", "dark"]) board(`the Add / Search box is easy to read, ${theme}`, SEED, async ({ p }) => {
  const check = async (what) => { const r = await p.evaluate(lowContrast); assert.ok(r.n > 20); assert.deepEqual(r.bad, [], what); };
  await p.locator("#topText").fill("Dentist fri 3pm"); await check("Add"); await p.keyboard.press("Control+k"); await p.locator("#topText").fill("dentist"); await until("results", async () => (await hits(p)).length === 3); await check("Search"); await p.keyboard.press("Escape");
  await p.locator("#topFilterBtn").click(); await check("the filter list"); await p.locator("#bfRow button", { hasText: "P1" }).click(); await p.locator("#topFilterBtn").click(); await check("a filter on");
}, { storage: { ...BOX.storage, theme, scheme: process.env.SCHEME || "indigo" } });
