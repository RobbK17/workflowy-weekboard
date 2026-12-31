/* The new look on the phone page, Document view there, and the capture page (web/look-phone.css, hidden behind ?look=new): it changes nothing until it
   is turned on, all its text is easy to read, and what it draws differently still says and saves the same. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, WED, THU } = require("./lib/board.js"), { lowContrast } = require("./lib/contrast.js");
const SEED = [
  { in: "2027-02-02", name: "Renew passport ~30m" }, { in: MON, name: "Expense report !p3 ~30m" }, { in: WED, name: "Budget draft !p1 ~1h" }, { in: WED, name: "Call dentist @2:30pm !p2 ~15m !every week" }, { in: WED, name: "Review #work https://a.test/x ~45m" },
  { in: WED, name: "Now ^10am ~1h" }, { in: WED, name: "Later ^4pm" }, { in: WED, name: "Clash ^4:10pm !p3" }, { in: WED, name: "Water plants !p4" }, { in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Release notes ~1h" }, { in: WED, name: "Standup !p2 ~15m", done: true }, { in: THU, name: "Pack for trip" }, { in: "2027-02-16", name: "Offsite" },
  { name: "Tray", type: "bullets" }, { in: "Tray", name: "Look at chairs" }, { in: "Tray", name: "Old idea", type: "bullets" }, { name: "Papers", type: "bullets" }, { in: "Papers", name: "Trip ideas", type: "bullets", note: "Lisbon in spring https://b.test/y" }, { name: "Lists of mine", type: "bullets" }, { in: "Lists of mine", name: "Packing !list", type: "bullets" }, { in: "Packing !list", name: "Passport" }, { in: "Packing !list", name: "Chargers", done: true },
  { name: "Garden plan", type: "bullets" }, { in: "Garden plan", name: "Raised beds", type: "h2" }, { in: "Garden plan", name: "Order soil @4pm !p1 ~30m" }, { in: "Garden plan", name: "Paint the fence !p2", done: true }, { in: "Garden plan", name: "Oak boards", type: "bullets" }, { in: "Oak boards", name: "Ask at the yard !p3" },
];
const places = (m, w) => Promise.all(["Tray", "Papers", "Lists of mine"].map(async (n) => (await w.line(n)).id)).then((ids) => m.evaluate((ids) => { ["m.inbox", "m.notesLoc", "m.listsLoc"].forEach((k, i) => localStorage.setItem(k, JSON.stringify({ id: ids[i], name: ["Inbox", "Pages", "Checklists"][i] }))); }, ids));
const ready = (m, tabs) => until(tabs + " tabs", async () => (await m.locator("#tabs button").count()) === tabs);
async function open({ w, phone }, scheme = "light") { await w.api("POST", "/docview/settings", { enabled: true, onPhone: true }); const m = await phone(); await m.emulateMedia({ colorScheme: scheme }); await places(m, w); await m.reload(); await ready(m, 5); await until("the cards", async () => (await m.locator("#list .card").count()) > 5); return m; }
const css = (m, sel, k, pseudo) => m.evaluate(([s, k, p]) => getComputedStyle(document.querySelector(s), p)[k], [sel, k, pseudo]);
const tab = (m, id) => m.locator(`#tabs [data-tab=${id}]`).tap();
const NEW = { storage: { look: "new" } };

for (const scheme of ["light", "dark"]) board(`the new look on the phone, ${scheme}: every tab, sheet and page is easy to read`, SEED, async (b) => {
  const m = await open(b, scheme), check = async (what, least = 5) => { await sleep(300); const { n, bad } = await m.evaluate(lowContrast); assert.ok(n >= least, `${what}: only ${n} texts seen`); assert.deepEqual(bad, [], what); };
  const sheet = async (what, f) => { await f(); await until(what + " opens", () => m.locator("#sheet").isVisible()); await check(what); await m.evaluate(() => closeSheet()); await sleep(150); };
  await m.locator("#doneLabel").tap(); await check("Week", 30); await m.locator("#strip button").first().tap(); await check("a past day", 12); await m.locator("#strip button").nth(2).tap(); await sleep(200);
  for (const n of [0, 1]) { await m.locator("#extras button").nth(n).tap(); await check("Past due or Upcoming"); await m.locator("#extras button").nth(n).tap(); }
  await sheet("the menu", () => m.locator("#menu").tap()); await sheet("a task's menu", () => m.locator("#list .card .more").first().tap()); await sheet("Settings", () => m.evaluate(() => openSettings()));
  const dentist = () => m.locator("#list .card", { hasText: "Call dentist" }).locator(".more").tap(), item = (t) => m.locator("#sheet .sbtn", { hasText: t }).first().tap();
  for (const t of ["Edit", "reminder", "repeat", "ime block", "Move or copy", "Mirror", "Delete"]) await sheet(t, async () => { await dentist(); await sleep(150); await item(t); await sleep(250); });
  await sheet("Search", async () => { await m.evaluate(() => openSearch()); await m.locator("#sheet input").first().fill("re"); await until("results", async () => (await m.locator("#sheet .hit").count()) > 1); });
  await m.evaluate(() => toast("Moved to today", true)); await check("a message");
  for (const t of ["inbox", "notes", "lists"]) { await tab(m, t); await sleep(300); await check(t); }
  await tab(m, "notes"); await m.locator("#list .ncard").first().tap(); await until("the page", () => m.locator("#noteEditor").isVisible()); await sleep(400); await check("a page", 3); await m.locator("#noteEditor header button").first().tap(); await sleep(300);
  await m.evaluate((id) => window.wbOutline.phone.open(id), (await b.w.line("Garden plan")).id); await until("the document", async () => (await m.locator(".dvr").count()) >= 4); await check("Outline");
  await m.locator(".dvr .dvt", { hasText: "Order soil" }).tap(); await check("a picked line");
  for (const [i, n] of [[1, "Writer"], [2, "Info"]]) { await m.locator(".dvseg button").nth(i).tap(); await sleep(400); await check(n); }
  await m.goto(b.w.url + "/capture"); await until("the capture page", () => m.locator("textarea").first().isVisible()); await m.locator("textarea").first().fill("Reply to Dana fri 10am ~15m"); await check("capture", 4);
}, NEW);

for (const scheme of ["light", "dark"]) board(`the new look on the phone, ${scheme}: the agenda, a day's note, an open checklist, working offline and the assistant are easy to read`, SEED, async (b) => {
  const m = await open(b, scheme), check = async (what, least = 3) => { await sleep(300); const { n, bad } = await m.evaluate(lowContrast); assert.ok(n >= least, `${what}: only ${n} texts seen`); assert.deepEqual(bad, [], what); if (process.env.SHOTS) await m.screenshot({ path: `${process.env.SHOTS}/x-${what}-${scheme}.png` }); };
  await m.evaluate((k) => { const e = (s, t, o) => ({ s, e: t, title: "Team meeting", busy: true, ...o }); CAL.on = true; CAL.status = "on"; CAL.cals = [{ id: "a", name: "Work", ok: true }]; calAgendaOpen = true;
    for (const d of weekKeys()) { CAL.loaded[d] = Date.now(); CAL.days[d] = { all: [], timed: [] }; } CAL.days[k] = { all: [{ title: "Company day", busy: false }], timed: [e(660, 720), e(730, 760, { title: "Lunch", busy: false }), e(960, 1000)] }; dayNotes[k] = [{ id: "note", name: "Bring the laptop", data: {} }]; draw(); }, WED);
  await until("the agenda", () => m.locator(".agenda .arow").first().isVisible()); await check("agenda", 30); await m.evaluate(() => scrollTo(0, 500)); await check("agenda below", 30); await m.evaluate(() => scrollTo(0, 0));
  await tab(m, "lists"); await until("the checklist", async () => (await m.locator(".clbox").count()) > 0); await check("checklists"); await m.locator(".clbox").first().tap(); await sleep(400); await check("a checklist"); await tab(m, "week");
  await m.context().setOffline(true); await m.evaluate(() => dispatchEvent(new Event("offline"))); await sleep(300); await check("offline"); await m.context().setOffline(false); await m.evaluate(() => dispatchEvent(new Event("online")));
  await m.evaluate(() => { const box = document.getElementById("aiM"); if (!box) return; box.classList.add("open"); const log = document.getElementById("aiMLog"); for (const [c, t] of [["aihint", "Ask about your tasks"], ["aimsg user", "What is late?"], ["aimsg bot", "Two tasks are past due."], ["aistep done", "Read this week"], ["aistep bad", "Couldn't read Inbox"], ["aistep usage", "1,200 tokens"], ["aimsg err", "The assistant didn't answer."]]) { const d = document.createElement("div"); d.className = c; d.textContent = t; log.append(d); } });
  assert.ok(await m.locator("#aiM").isVisible(), "the assistant's panel is there"); await check("assistant", 8);
}, NEW);

board("the new look on the phone: a band on every tab, the chosen day is white, today keeps an outline, and past days stand out", SEED, async (b) => {
  const m = await open(b), BAND = "rgb(49, 46, 129)", chip = (n, k, inside = "") => css(m, `#strip button:nth-child(${n + 1}) ${inside}`, k);      // found and read in one step: the page may draw the days again at any time
  assert.equal(await css(m, "body > header", "backgroundColor"), BAND); assert.equal(await css(m, "#strip", "backgroundColor"), BAND); assert.equal(await css(m, 'meta[name="theme-color"]', "display"), "none"); assert.equal(await m.evaluate(() => document.querySelector('meta[name="theme-color"]').content), "#312e81");
  assert.match(await m.locator("#dayname").textContent(), /^Wed, Feb 10 · Today/); assert.equal(await chip(2, "backgroundColor"), "rgb(255, 255, 255)");
  await m.locator("#strip button").nth(3).tap(); await until("Thursday", async () => /^Thu, Feb 11/.test(await m.locator("#dayname").textContent()));
  assert.equal(await chip(3, "backgroundColor"), "rgb(255, 255, 255)"); assert.equal(await chip(2, "borderTopColor"), "rgb(255, 255, 255)"); assert.notEqual(await chip(2, "backgroundColor"), "rgb(255, 255, 255)"); assert.equal(await chip(0, "color", ".dc"), "rgb(255, 179, 191)");
  for (const t of ["inbox", "notes", "lists"]) { await tab(m, t); await sleep(200); assert.equal(await css(m, "body > header", "backgroundColor"), BAND, t); }
  // Safari colors the strips behind the clock and the address bar like what is pinned to that edge (iOS 26 and later); pinning must not move or cover anything
  const edge = await m.evaluate(() => { const at = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), c = getComputedStyle(e); return [c.position, Math.round(r.top), Math.round(r.bottom)]; }; return { top: at("body > header"), low: at("#tabs"), add: at("#addbar"), tall: innerHeight }; });
  assert.deepEqual(edge.top.slice(0, 2), ["sticky", 0]); assert.equal(edge.low[0], "sticky"); assert.equal(edge.low[2], edge.tall); assert.ok(edge.add[2] <= edge.low[1], "the tabs don't cover the add box");
  await tab(m, "week"); await m.locator("#strip button").nth(2).tap(); const box = await m.evaluate(() => { const { width, height } = document.querySelector("#list .card input[type=checkbox]").getBoundingClientRect(); return { width, height }; }); assert.ok(box.width >= 24 && box.height >= 24, "a checkbox stays as large as it was");
  assert.deepEqual(await m.locator("#list .card", { hasText: "Call dentist" }).locator(".chip").allTextContents().then((l) => l.map((t) => t.replace(/[^\w: ]/g, "").trim())), ["P2", "15m", "2:30 PM", "weekly"]);
  await m.setViewportSize({ width: 320, height: 640 }); await sleep(200); for (const t of ["week", "inbox", "notes", "lists"]) { await tab(m, t); await sleep(200); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a narrow phone doesn't scroll sideways: " + t); }
}, NEW);

board("the new look on the phone: Light, Dark or Auto is kept on this phone, and no other device gets it", SEED, async (b) => {
  const m = await open(b), bg = () => css(m, "body", "backgroundColor"), light = await bg(), sent = []; m.on("request", (r) => { if (r.method() === "POST") sent.push(r.postData() || ""); });
  await m.evaluate(() => openSettings()); const pick = (n) => m.locator(".tseg button", { hasText: n }).tap(), on = () => m.locator('.tseg [aria-pressed="true"]').allTextContents();
  assert.deepEqual(await on(), ["Auto"]); await pick("Dark"); assert.notEqual(await bg(), light); assert.deepEqual(await on(), ["Dark"]); await sleep(600); assert.ok(!sent.some((x) => /theme|dark/.test(x)), "the choice isn't sent anywhere");
  await m.reload(); await ready(m, 5); assert.notEqual(await bg(), light, "still dark after a reload"); await m.goto(b.w.url + "/capture"); assert.notEqual(await bg(), light, "the capture page follows it");
  await m.goto(b.w.url + "/m"); await ready(m, 5); await m.evaluate(() => openSettings()); await pick("Auto"); assert.equal(await bg(), light); await m.emulateMedia({ colorScheme: "dark" }); assert.notEqual(await bg(), light, "Auto follows the phone");
}, NEW);

board("the new look on the phone: Document view is in the ⋯ menu only while its tab is off, and the menu's signs are line icons", SEED, async (b) => {
  const m = await open(b), items = async () => { await m.locator("#menu").tap(); await sleep(250); const l = await m.locator("#sheet .sbtn").allTextContents(); await m.evaluate(() => closeSheet()); await sleep(150); return l; }, has = (l) => l.some((t) => /Document view/.test(t));
  assert.equal(has(await items()), false); await m.locator("#menu").tap(); await sleep(200); assert.equal(await m.locator("#sheet .sbtn", { hasText: "Settings" }).locator(".ic[data-i=sliders]").count(), 1); await m.evaluate(() => closeSheet());
  await m.evaluate(() => localStorage.setItem("m.tabsOff", '["doc"]')); await m.reload(); await ready(m, 4); assert.equal(has(await items()), true);
}, NEW);

board("the new look on the phone: Document view shows a task's codes as badges, and editing keeps them", SEED, async (b) => {
  const m = await open(b), row = m.locator(".dvr", { hasText: "Order soil" }).first(); await m.evaluate((id) => window.wbOutline.phone.open(id), (await b.w.line("Garden plan")).id); await until("the document", async () => (await m.locator(".dvr").count()) >= 4);
  assert.deepEqual((await row.locator(".pbadge, .bellb, .ebadge").allTextContents()).map((t) => t.replace(/[^\w: ]/g, "").trim()), ["P1", "4:00 PM", "30m"]); assert.ok(!/!p1|@4pm|~30m/.test(await row.locator(".dvt").textContent()));
  await row.locator(".dvt").tap(); await sleep(200); assert.ok(!/!p1/.test(await m.locator(".dvwhere").textContent()), "nor in the path"); await m.locator('.dvbar button[aria-label="Edit the text"]').tap();
  const ta = m.locator(".dvr textarea, .dved textarea").first(); await until("the text box", () => ta.isVisible()); assert.equal(await ta.inputValue(), "Order soil @4pm !p1 ~30m"); await ta.fill("Order more soil @4pm !p1 ~30m"); await m.locator('.dvbar button[aria-label="Done"]').tap();
  await until("it is saved", async () => (await b.w.names("Garden plan")).some((n) => n === "Order more soil @4pm !p1 ~30m"));
  await row.locator(".dvck").isVisible().catch(() => 0); await m.locator(".dvr", { hasText: "Order more soil" }).locator(".dvck").tap(); await until("it is done", async () => !!(await b.w.line("Order more soil @4pm !p1 ~30m")).completedAt);
}, NEW);

board("the usual look on the phone has none of it, and ?look=new turns it on there and on the capture page", SEED, async (b) => {
  const m = await open(b); assert.equal(await css(m, "body > header", "backgroundColor") === "rgb(49, 46, 129)", false); assert.match(await m.locator("#dayname").textContent(), /^Wednesday, Feb 10/); assert.equal(await m.locator("#list .ic").count(), 0);
  await m.evaluate(() => openSettings()); assert.equal(await m.locator(".tseg").count(), 0); await m.evaluate(() => closeSheet()); await m.locator("#menu").tap(); await sleep(200); assert.equal(await m.locator("#sheet .sbtn", { hasText: "Document view" }).textContent(), "📄 Document view");
  await m.goto(b.w.url + "/m?look=new"); await ready(m, 5); assert.equal(await css(m, "body > header", "backgroundColor"), "rgb(49, 46, 129)"); await m.goto(b.w.url + "/capture"); assert.equal(await css(m, "h1", "backgroundColor"), "rgb(49, 46, 129)");
  await m.goto(b.w.url + "/capture?look=old"); assert.notEqual(await css(m, "h1", "backgroundColor"), "rgb(49, 46, 129)");
});
