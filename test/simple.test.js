/* Simple mode and its add box (web/simple.js), a part of the new look: what it hides, adding a task by its words, Past due, turning
   features on one by one, and that nothing of it exists in the usual look or while it is off. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, TUE, WED, FRI } = require("./lib/board.js"), { lowContrast } = require("./lib/contrast.js");
const SEED = [{ in: "2027-02-04", name: "Send the invoice" }, { in: "2027-02-05", name: "Renew the pass !p1" }, { in: MON, name: "Send notes", done: true }, { in: WED, name: "Pack for the trip ~1h" }, { in: WED, name: "Pay rent @2pm" }, { in: FRI, name: "Call mom #home" }];
const SIMPLE = { storage: { look: "new", simple: "1" } };
const HIDDEN = { search: "#searchBtn", side: "#side", review: "#rvBtn", panes: "#kbBtn", tb: ".tbbtn", reports: "#reportsBtn", hours: "#board .cap", filters: "#simpleFilter", doc: ".olswitch" };
const shows = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility()), sel);
const saved = (p) => p.evaluate(() => { const o = { ...localStorage }; delete o.simple; delete o.simpleMore; return o; });

board("simple mode: the week, the add box, Plan day and Settings, and nothing else", SEED, async ({ p, col }) => {
  await until("the cards", async () => (await col(WED).locator(".card").count()) >= 2);
  for (const [k, sel] of Object.entries(HIDDEN)) assert.equal(await shows(p, sel), false, k);
  for (const sel of ["#simpleText", "#simpleGo", "#planBtn", "#settingsBtn", "#refresh", "#simpleTurn", "#prev", "#next", "#board .dtadd"]) assert.equal(await shows(p, sel), true, sel);
  assert.match(await col(WED).locator("h2").first().textContent(), /^Wed 10 · Today/); assert.match(await col(FRI).locator("h2").first().textContent(), /^Fri 12(?!.*Today)/);
  await p.locator("body").click({ position: { x: 700, y: 700 } });
  for (const k of ["b", "i", "n", "g", "Control+k", "Control+\\", "Control+`"]) { await p.keyboard.press(k); await sleep(60); }
  assert.equal(await p.locator(".modal:not([hidden])").count(), 0, "no window opened"); assert.equal(await shows(p, "#kanban"), false); assert.equal(await shows(p, "#side"), false); assert.equal(await p.evaluate(() => localStorage.getItem("sideHidden")), null);
  await col(WED).locator(".card").first().click({ button: "right" }); assert.doesNotMatch(await p.locator("#kbMenu").textContent(), /Time block|sidebar/); await p.keyboard.press("Escape");
  await p.locator("#planBtn").click(); assert.equal(await shows(p, "#plan"), true); await p.locator("#planBtn").click(); assert.equal(await shows(p, "#simpleText"), true);
}, SIMPLE);

board("the add box: says where a task goes, adds it there, and Undo takes it back", SEED, async ({ w, p, sees, cards, undo, stored }) => {
  const box = p.locator("#simpleText"), goes = p.locator("#simpleGoes"), says = async (text, want) => { await box.fill(text); assert.equal(await goes.textContent(), want); };
  await says("Buy milk", "Goes to today"); await says("Dentist fri 3pm", "Goes to Fri 12 with a 3:00 PM reminder"); await says("Taxes in 3 weeks", "Goes to Wed, Mar 3"); await says("Water plants every monday", "Goes to Mon 15, repeats every Mon".replace("Mon 15", "Mon, Feb 15")); await says("  ", "");
  await box.fill("Dentist fri 3pm"); await p.locator("#simpleGo").click(); await sees(FRI, "Dentist"); await stored(FRI, ["Call mom #home", "Dentist @3pm"]);
  assert.equal(await box.inputValue(), ""); assert.equal(await goes.textContent(), ""); assert.equal(await p.evaluate(() => document.activeElement.id), "simpleText", "ready for the next one");
  await undo(); await stored(FRI, ["Call mom #home"]);
  await box.fill("Buy milk"); await box.press("Enter"); await sees(WED, "Buy milk");
  await box.fill("Watch Fri"); await box.press("Shift+Enter"); await sees(WED, "Watch Fri");                       // exactly as typed, today
  await p.route("**/nodes", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"no"}' }) : r.continue()));
  await box.fill("Keep me fri"); await box.press("Enter"); await until("the text is back", async () => (await box.inputValue()) === "Keep me fri"); assert.equal(await goes.textContent(), "Goes to Fri 12"); assert.ok(!(await cards(FRI)).some((t) => /Keep/.test(t)));
  await box.press("Escape"); assert.equal(await box.inputValue(), ""); assert.equal(await goes.textContent(), "");
}, SIMPLE);

board("simple mode: Past due shows only when something is, and opens its list", SEED, async ({ p, sees }) => {
  const b = p.locator("#simpleLate"), list = () => shows(p, "#extras .late");
  await until("the count", async () => (await b.textContent()) === "Past due 2"); assert.equal(await list(), false);
  await b.click(); assert.equal(await list(), true); assert.equal(await p.locator("#extras .late .card").count(), 2); assert.equal(await shows(p, "#cal"), false); assert.equal(await shows(p, "#outliner"), false);
  await p.locator("#extras .xclose").click(); assert.equal(await list(), false); await b.click(); assert.equal(await list(), true);
  for (const n of [1, 0]) { await p.locator("#extras .late .card:not(.done) input[type=checkbox]").first().click(); await until("one less", async () => (await b.textContent()) === "Past due " + n); }
  assert.equal(await b.isVisible(), true, "still there to close the list"); await b.click(); assert.equal(await list(), false); assert.equal(await b.isVisible(), false);
}, SIMPLE);

board("simple mode: every feature can be turned on, is remembered, and going back changes nothing", SEED, async ({ w, p, col }) => {
  const sw = (k) => p.locator(`[data-feature=${k}]`); await p.locator("#simpleTurn").click(); assert.equal(await p.locator("#simpleList [role=switch]").count(), 11, "no Assistant without a model");
  for (const k of Object.keys(HIDDEN)) { await sw(k).click(); await until(k + " shows", () => shows(p, HIDDEN[k])); }
  assert.equal(await p.locator("#simpleHoursN").inputValue(), "6"); await p.locator("#simpleHoursN").fill("4"); await p.locator("#simpleHoursN").press("Tab"); await until("4 hours", async () => /of 4h/.test(await col(WED).locator(".cap").textContent()));
  await p.keyboard.press("Escape"); assert.equal(await p.locator("#simpleModal").isVisible(), false); assert.equal(await p.locator("#simpleLate").isVisible(), false, "the sidebar has it now");
  await p.locator("#simpleFilter").click(); await p.locator("#bfRow button", { hasText: "30 min" }).click(); await until("the filter is on", async () => /30 min/.test(await p.locator("#simpleFilter").textContent())); await p.locator("#simpleFilter").click(); await p.locator("#bfRow button", { hasText: "All" }).click();
  await p.reload(); await col(WED).locator(".card").first().waitFor(); for (const k of Object.keys(HIDDEN)) await until(k + " after a reload", () => shows(p, HIDDEN[k]));
  await p.locator("#simpleTurn").click(); for (const k of Object.keys(HIDDEN)) { await sw(k).click(); await until(k + " is gone", async () => !(await shows(p, HIDDEN[k]))); } await p.locator("#simpleDone").click();
  assert.equal(await p.evaluate(() => wf.tb), true, "time blocking stays on for other browsers");
  const before = await w.names(WED); await p.locator("#settingsBtn").click(); await p.locator("#optSimple").click(); await p.keyboard.press("Escape");
  for (const sel of ["#searchBtn", "#side", "#sideBtn", "#rvBtn", "#kbBtn", "#reportsBtn", "#refresh", "#verText"]) assert.equal(await shows(p, sel), true, sel);
  assert.equal(await shows(p, "#simpleAdd"), false); assert.equal(await shows(p, "#simpleFoot"), false); assert.deepEqual(await w.names(WED), before); assert.equal(await p.locator("#sideFoot #reportsBtn").count(), 1);
}, SIMPLE);

const LOCKED = "wbenc1.M2pgBoaqKpNJrzTMvXv-U45tb2vVfH1Tthj3qWcLfSswT4jbw8lHLfWXmCYJaKcR";      // "4711" with "old pass"
board("simple mode, Extras: encryption is out of the way until it is turned on, but what is locked can always be opened", [...SEED, { in: WED, name: "PIN " + LOCKED }], async ({ p, card }) => {
  const menu = async (t) => { await (await card(WED, t)).locator("textarea").first().click({ button: "right" }); const s = await p.locator("#kbMenu").textContent(); await p.keyboard.press("Escape"); await p.evaluate(() => document.activeElement.blur()); await sleep(150); return /Encrypt/.test(s); };
  assert.equal(await shows(p, "#cryptBtn"), false); assert.equal(await menu("Pay rent"), false); assert.equal(await menu("PIN"), true);
  await p.locator("#simpleTurn").click(); await p.locator("[data-feature=crypt]").click(); assert.equal(await shows(p, "#cryptBtn"), true); await p.locator("#simpleDone").click(); assert.equal(await menu("Pay rent"), true);
  await p.locator("#simpleTurn").click(); await p.locator("[data-feature=crypt]").click(); await p.locator("#simpleDone").click(); assert.equal(await shows(p, "#cryptBtn"), false);
  await (await card(WED, "PIN")).locator("textarea").first().click({ button: "right" }); await p.locator("#kbMenu button", { hasText: "Encrypt" }).click(); await p.locator(".crypt-dialog input").first().fill("old pass"); await p.keyboard.press("Enter");
  await until("it is open", async () => /4711/.test(await p.evaluate(() => [...document.querySelectorAll("#board textarea")].map((t) => t.value).join(" "))), 20000); assert.equal(await menu("PIN"), true, "and its encryption can be taken off");
}, SIMPLE);

board("simple mode, Extras: the calendar feed leads to its setup, and shows or hides the meetings", SEED, async ({ p }) => {
  let on = false, asked = 0; await p.route(/\/calendar\?/, (r) => { asked++; r.fulfill({ json: { on, titles: true, calendars: on ? [{ name: "Work", ok: true }] : [], events: on ? [{ id: "1", title: "Offsite", startKey: "2027-02-11", endKey: "2027-02-11", allDay: true, busy: true, color: "#4f46e5" }] : [] } }); });
  await p.reload(); await until("the board", () => shows(p, "#board .card")); await sleep(300); assert.equal(asked, 0, "not even asked for");
  await p.locator("#simpleTurn").click(); await p.locator("[data-feature=cal]").click(); await until("the setup", () => shows(p, "#calUrl")); assert.equal(await p.locator("#simpleModal").isVisible(), false); await p.keyboard.press("Escape");
  on = true; await p.reload(); await until("the meetings", async () => /Offsite/.test(await p.locator("#board").textContent())); await p.locator("#simpleTurn").click(); assert.equal(await p.locator("[data-feature=cal]").isChecked(), true);
  await p.locator("[data-feature=cal]").click(); await until("no meetings", async () => !/Offsite/.test(await p.locator("#board").textContent())); await p.locator("[data-feature=cal]").click(); await until("they are back", async () => /Offsite/.test(await p.locator("#board").textContent())); assert.equal(await p.locator("#simpleModal").isVisible(), true, "nothing to set up");
}, SIMPLE);

board("simple mode, Extras: the Assistant is offered only when the server has a model, and says where the text goes", SEED, async ({ p }) => {
  let provider = "ollama"; await p.route("**/ai/status", (r) => r.fulfill({ json: { enabled: true, configured: true, provider, model: "test", models: [], reachable: true } }));
  const row = () => p.locator("label.sfeat", { has: p.locator("[data-feature=ai]") });
  await p.reload(); await until("the status", () => p.evaluate(() => !!(aiStatus && aiStatus.enabled))); assert.equal(await shows(p, "#aiBtn"), false);
  await p.locator("#simpleTurn").click(); assert.doesNotMatch(await row().textContent(), /Anthropic/); await p.locator("[data-feature=ai]").click(); assert.equal(await shows(p, "#aiBtn"), true); await p.locator("[data-feature=ai]").click(); assert.equal(await shows(p, "#aiBtn"), false);
  provider = "anthropic"; await p.reload(); await until("the status", () => p.evaluate(() => !!(aiStatus && aiStatus.enabled))); await p.locator("#simpleTurn").click(); assert.match(await row().textContent(), /go to Anthropic/);
}, SIMPLE);

board("simple mode: trying it and going back leaves the settings of the full board alone", SEED, async ({ p }) => {
  const was = await saved(p), sw = async () => { await p.locator("#settingsBtn").click(); await p.locator("#optSimple").click(); await p.keyboard.press("Escape"); };
  await sw(); assert.equal(await shows(p, "#simpleText"), true); assert.equal(await shows(p, ".cap"), false); assert.equal(await shows(p, "#topFilter"), false); await p.reload(); await until("simple", () => shows(p, "#simpleText"));
  await sw(); assert.equal(await shows(p, ".cap"), true); assert.equal(await shows(p, "#topFilter"), true); assert.equal(await p.locator("#optBf").isChecked(), true); const now = await saved(p); delete now.settingsSection; delete was.settingsSection; assert.deepEqual(now, was);
}, { storage: { look: "new", planHours: "5", bfRow: "true" } });

board("simple mode is only in the new look, and off until it is turned on", SEED, async ({ p }) => {
  for (const sel of ["#simpleAdd", "#simpleFoot", "#simpleModal"]) assert.equal(await shows(p, sel), false, sel);
  for (const sel of ["#searchBtn", "#side", "#rvBtn", "#kbBtn", "#reportsBtn"]) assert.equal(await shows(p, sel), true, sel);
  await p.locator("#settingsBtn").click(); assert.equal(await shows(p, "#optSimple"), false); await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(() => document.body.classList.contains("simple") || "off" in document.body.dataset), false); await p.keyboard.press("Control+k"); assert.equal(await shows(p, "#searchModal"), true);
}, { storage: { simple: "1" } });

for (const colors of ["light", "dark"]) board(`simple mode is easy to read, ${colors}`, SEED, async ({ p, col }) => {
  await p.emulateMedia({ colorScheme: colors }); await until("the cards", async () => (await col(WED).locator(".card").count()) >= 2); await p.locator("#simpleText").fill("Dentist fri 3pm"); await p.mouse.move(700, 893); await sleep(200);
  const read = async (what) => { const { n, bad } = await p.evaluate(lowContrast); assert.ok(n > 20, n + " texts"); assert.deepEqual(bad, [], what); };
  await read("the board"); await p.locator("#simpleLate").click(); await read("Past due"); await p.locator("#simpleTurn").click(); await p.locator("[data-feature=filters]").click(); await p.locator("[data-feature=hours]").click(); await read("the window"); await p.locator("#simpleDone").click(); await p.locator("#simpleFilter").click(); await read("the filters");
  await p.setViewportSize({ width: 700, height: 800 }); await sleep(200); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scrolling");
}, SIMPLE);

const SAT = "2027-02-13", SUN = "2027-02-14", NEXT = "2027-02-15", at = (day, time = "10:20") => new Date(`${day}T${time}:00-05:00`);
const days = (p) => p.evaluate(() => [...document.querySelectorAll("#board .col")].map((c) => c.dataset.key)), on = (p) => p.evaluate(() => document.querySelector("#seg .on").dataset.span), WEEK = [MON, TUE, WED, "2027-02-11", FRI];
board("simple mode on a weekend: 7 days, so today and what is added to it are there, until a number is chosen", SEED, async ({ p, col, sees }) => {
  assert.deepEqual(await days(p), [...WEEK, SAT, SUN]); assert.match(await col(SAT).locator("h2").first().textContent(), /^Sat 13 · Today/); assert.equal(await p.evaluate(() => localStorage.getItem("span")), null);
  await p.locator("#simpleText").fill("Buy milk"); await p.locator("#simpleText").press("Enter"); await sees(SAT, "Buy milk");
  await p.locator("#settingsBtn").click(); await p.locator("#optSimple").click(); await until("5 days on the full board", async () => (await on(p)) === "5"); await p.locator("#optSimple").click(); await until("7 again", async () => (await on(p)) === "7");
  await p.locator("#seg [data-span='7']").click(); assert.equal(await p.evaluate(() => localStorage.getItem("span")), "7", "the one that is on can be chosen too");
  await p.locator("#seg [data-span='5']").click(); await until("5 days", async () => (await on(p)) === "5"); await p.reload(); await col(WED).locator(".card").first().waitFor(); assert.equal(await on(p), "5");
}, { ...SIMPLE, now: at(SAT) });
board("simple mode left open: 7 days when the weekend begins, 5 of the new week on Monday", SEED, async ({ p, later }) => {
  assert.deepEqual(await days(p), WEEK); await p.clock.setSystemTime(at(SAT, "00:01")); await later(15); await until("7 days", async () => (await days(p)).join() === [...WEEK, SAT, SUN].join());
  await p.clock.setSystemTime(at(NEXT, "00:01")); await later(15); await until("the new week", async () => { const d = await days(p); return d.length === 5 && d[0] === NEXT; });
}, { ...SIMPLE, now: at(FRI, "23:50") });
board("simple mode left open on another week: it stays there", SEED, async ({ p, later }) => {
  await p.locator("#prev").click(); await until("last week", async () => (await days(p))[0] === "2027-02-01"); await p.clock.setSystemTime(at(SAT, "00:01")); await later(15);
  await until("7 days of it", async () => { const d = await days(p); return d[0] === "2027-02-01" && d.length === 7; });
}, { ...SIMPLE, now: at(FRI, "23:50") });
for (const [name, storage] of [["the usual look", {}], ["the new look without simple mode", { look: "new" }], ["simple mode with weekends hidden", { ...SIMPLE.storage, hideWkend: "1" }]])
  board("a weekend in " + name + ": 5 days, as before", SEED, async ({ p }) => { assert.equal(await on(p), "5"); assert.equal((await days(p)).includes(SUN), false); }, { storage, now: at(SAT) });
