/* The new look (web/look.css, hidden behind ?look=new): it changes nothing until it is turned on, and all its text is easy to read. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const { board, until, sleep, MON, TUE, WED, THU, FRI } = require("./lib/board.js"), { lowContrast } = require("./lib/contrast.js");
const SAT = "2027-02-13";
const WEEK = [
  { in: "2027-02-01", name: "Renew passport" }, { in: MON, name: "Expense report !p3 ~30m" }, { in: MON, name: "Sent notes !p1", done: true }, { in: TUE, name: "Fix login !p1 ~2h" }, { in: TUE, name: "Old call @9am" },
  { in: WED, name: "Budget draft !p1 ~2h" }, { in: WED, name: "Call dentist @2:30pm !p2 ~15m !every week" }, { in: WED, name: "Review #work !p2" }, { in: WED, name: "Alpha", type: "bullets" },
  { in: "Alpha", name: "Release notes !p3 ~1h" }, { in: "Alpha", name: "Pricing page @4pm" }, { in: "Alpha", name: "Tell testers !p2", done: true }, { in: WED, name: "Water plants !p4" }, { in: WED, name: "Now ^10am ~1h" }, { in: WED, name: "Later ^4pm" }, { in: WED, name: "Clash ^4:10pm" },
  { in: THU, name: "Pack" }, { in: "Pack", name: "Passport" }, { in: "Pack", name: "Chargers", done: true }, { in: THU, name: "Rent @9am !every month" }, { in: FRI, name: "Call mom ~45m" }, { in: SAT, name: "Fix the bike ~1h" },
];
const FULL = { planHours: "4" };                                   // over the limit today, so the red bar and its words are measured too

for (const scheme of ["light", "dark"]) board(`the new look, ${scheme}: all text on the board has at least 4.5:1 contrast`, WEEK, async ({ p, col }) => {
  await p.emulateMedia({ colorScheme: scheme }); await until("the cards", async () => (await col(WED).locator(".card").count()) >= 4); await sleep(300);
  const check = async (what) => { const { n, bad } = await p.evaluate(lowContrast); assert.ok(n > 60, `${what}: only ${n} texts seen`); assert.deepEqual(bad, [], what); };
  await check("the board"); await p.mouse.move(700, 895);
  await col(THU).locator(".card").first().hover(); await sleep(250); await check("a card under the mouse");
  for (const d of [WED, FRI]) { await col(d).locator(".dtadd").first().click(); await check("an empty box for a new task"); await col(d).locator("input.add").first().fill("Dentist fri 3pm"); await until("the hint", async () => (await col(d).locator(".addhint").textContent()).length > 5); await check("typing a new task"); await p.keyboard.press("Escape"); }
  await p.setViewportSize({ width: 1000, height: 900 }); await sleep(400); await check("a narrow window");
}, { storage: { look: "new", ...FULL } });

board("the new look: badges share one row, today has a solid header, and done is green", WEEK, async ({ p, card, col }) => {
  const c = await card(WED, "Call dentist"); assert.deepEqual(await c.locator(".metarow > *").allTextContents().then((l) => l.map((t) => t.replace(/[^\w: ]/g, "").trim())), ["P2", "15m", "2:30 PM", "weekly"]); assert.equal(await c.locator(".metarow").count(), 1);
  const css = (l, k) => l.evaluate((e, k) => getComputedStyle(e)[k], k);
  assert.equal(await css(col(WED).locator(".colhead").first(), "backgroundColor"), "rgb(79, 70, 229)");
  assert.equal(await css((await card(MON, "Sent notes")).locator("input[type=checkbox]"), "backgroundColor"), "rgb(21, 128, 61)");
  await c.locator(".bellb").first().click(); await until("the reminder box opens", () => p.locator(".movepop").isVisible());
}, { storage: { look: "new" } });

board("the new look: first cards line up across the week, and a Saturday can be today", WEEK, async ({ p, col }) => {
  const top = (day) => col(day).locator(".card").first().boundingBox().then((b) => Math.round(b.y)), head = (day) => col(day).locator("h2").first().boundingBox().then((b) => Math.round(b.y));
  await until("the cards", async () => (await col(FRI).locator(".card").count()) > 0); assert.equal(await top(MON), await top(THU)); assert.equal(await head(WED), await head(THU)); assert.equal(await top(WED), await top(THU));
  await p.clock.setFixedTime(new Date("2027-02-13T10:20:00-05:00")); await p.reload(); const sat = p.locator(".wksec.istoday"); await sat.waitFor();
  await until("the solid header", () => sat.locator(".colhead").evaluate((e) => getComputedStyle(e).backgroundColor === "rgb(79, 70, 229)"));      // the board may just be drawing it again
  const { bad } = await p.evaluate(lowContrast); assert.deepEqual(bad, []);
}, { storage: { look: "new" } });

board("the usual look stays until ?look=new, and ?look=old brings it back", WEEK, async ({ p, w, col }) => {
  const look = () => p.evaluate(() => [document.documentElement.dataset.look || "", getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()].join(" "));
  const OLD = " rgb(244, 245, 247) #2f6fed", NEW = "new rgb(246, 246, 248) #4f46e5", open = async (q) => { await p.goto(w.url + "/?desktop=1" + q); await col(WED).waitFor(); };
  assert.equal(await look(), OLD); assert.equal(await col(WED).locator(".metarow .bellb").count(), 0);
  await open("&look=new"); assert.equal(await look(), NEW); await open(""); assert.equal(await look(), NEW, "it is remembered");
  await open("&look=old"); assert.equal(await look(), OLD); await open(""); assert.equal(await look(), OLD);
});

const SIGN = /[\u{1F300}-\u{1FAFF}\u2600-\u26FF\u23F0-\u23F3\u{1F500}-\u{1F5FF}]/u;
board("the new look: line icons take the place of the signs, but not of one in a task's own words", [...WEEK, { in: THU, name: "Buy a 🔔 for the bike" }], async ({ p, col, sees }) => {
  await sees(THU, "Buy a 🔔 for the bike");
  const seen = await p.evaluate((src) => {                          // signs on the board and in the top bar that are still drawn as text
    const re = new RegExp(src, "u"), out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) { const e = t.parentElement, r = e.getBoundingClientRect(); if (re.test(t.data) && r.width && r.height && parseFloat(getComputedStyle(e).fontSize) > 0 && !e.closest("script, style, .card .txt")) out.push(t.data.trim()); }
    return out;
  }, SIGN.source);
  assert.deepEqual(seen, []); assert.equal(await col(THU).locator('.txt > .ic, .cd-live .ic').count(), 0);
  const icons = await p.evaluate(() => [...document.querySelectorAll(".ic")].filter((e) => !getComputedStyle(e, "::before").maskImage.startsWith("url(")).map((e) => e.dataset.i)); assert.deepEqual(icons, [], "every icon has a drawing");
  assert.equal(await p.locator("#settingsBtn").innerText().then((t) => t.includes("Settings")), true, "a screen reader still hears Settings");
  for (const b of ["#searchBtn", "#settingsBtn", "#refresh", "#sideBtn", "#prev", "#next"]) assert.equal((await p.locator(b).boundingBox()).height, 34, b);
  assert.equal(await p.locator("#range").textContent(), "Feb 8 – 12");
}, { storage: { look: "new" } });

const COLORS = () => ["body", "header", ".card", ".colhead", ".panel"].map((q) => getComputedStyle(document.querySelector(q)).backgroundColor).concat(getComputedStyle(document.body).color, getComputedStyle(document.documentElement).colorScheme);
board("the new look: Light, Dark and Auto", WEEK, async ({ p, col }) => {
  const colors = () => p.evaluate(COLORS), pick = async (t) => { await p.locator("#settingsBtn").click(); await p.locator(`#themeSeg [data-theme-pick=${t}]`).click(); assert.equal(await p.locator("#themeSeg .on").textContent(), { light: "Light", dark: "Dark", auto: "Auto" }[t]); await p.keyboard.press("Escape"); };
  await p.emulateMedia({ colorScheme: "light" }); const light = await colors(); await p.emulateMedia({ colorScheme: "dark" }); const dark = await colors(); assert.notDeepEqual(light, dark, "Auto follows the computer");
  await pick("light"); assert.deepEqual(await colors(), light, "Light on a dark computer"); await p.reload(); await col(WED).waitFor(); assert.deepEqual(await colors(), light, "it is remembered");
  await p.emulateMedia({ colorScheme: "light" }); await pick("dark"); assert.deepEqual(await colors(), dark, "Dark on a light computer"); assert.equal(await p.evaluate(() => themeDark()), true);
  await until("the cards", async () => (await col(WED).locator(".card").count()) >= 4); await sleep(300); assert.deepEqual((await p.evaluate(lowContrast)).bad, []);
  await pick("auto"); assert.deepEqual(await colors(), light); await p.emulateMedia({ colorScheme: "dark" }); assert.deepEqual(await colors(), dark, "Auto follows it again");
}, { storage: { look: "new" } });

board("the usual look has no theme choice, and doesn't use a saved one", WEEK, async ({ p }) => {
  await p.emulateMedia({ colorScheme: "light" }); assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(244, 245, 247)"); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme || ""), "");
  await p.locator("#settingsBtn").click(); assert.equal(await p.locator("#themeSeg").isVisible(), false); assert.equal(await p.locator("#range").textContent(), "Feb 8 – Feb 12, 2027");
}, { storage: { theme: "dark" } });

test("the new look: a place has the same icon on the phone and on the desktop", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), phone = require("../web/pages.js").assemble("mobile.html").text, css = read("web/look-base.css") + read("web/look.css");
  const tab = (id) => phone.match(new RegExp(`\\n  ${id}: \\["([^"]+)"`))[1], lock = phone.match(/const LOCK_SVG = '.*?<path d="([^"]+)"/)[1], has = (sel, d) => assert.ok(css.includes(`${sel} { --i: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='${d}'/%3E`), sel);
  has('.ic[data-i="calendar"]', tab("week")); has('.ic[data-i="inbox"]', tab("inbox")); has('.ic[data-i="page"]', tab("notes")); has('.ic[data-i="lock"]', lock); has("#cryptBtn", lock);
  has("#olBtn .olico", read("addons/docview/src/phone.js").match(/DOC_ICON = \["([^"]+)"/)[1]);
});

// Opens Settings (every section) and each window, menu and message in turn, the way a click does.
async function everyWindow(p, each) {
  const shut = () => p.mouse.click(700, 700);
  const show = async (what, open, wait) => { await open(); await until(what + " opens", () => p.locator(wait).first().isVisible()); await sleep(350); await each(what); await p.keyboard.press("Escape"); await p.evaluate(() => { for (const m of document.querySelectorAll(".modal:not([hidden])")) m.hidden = true; }); };
  await p.locator("#settingsBtn").click(); for (const b of await p.locator(".set-nav button").all()) if (await b.isVisible()) { await b.click(); await sleep(60); await each("Settings, " + (await b.textContent()).trim()); } await p.keyboard.press("Escape");
  await show("Search", async () => { await p.locator("#searchBtn").click(); await p.keyboard.type("re"); }, ".sr"); await show("Pages", () => p.locator("#notesBtn").click(), ".nt-item"); await p.evaluate(() => document.getElementById("ntClose").click());
  await show("Groups", () => p.locator("#grpBtn").click(), "#grpModal .modal-box"); await show("Reports", () => p.locator("#reportsBtn").click(), "#reportsPop"); await show("Board filters", () => p.evaluate(() => bfOpenWin()), "#bfModal .modal-box");
  for (const [n, id, box] of [["Completed tasks", "repDone", "#doneModal"], ["Saved filters", "repFlt", "#fltModal"], ["Encrypted items", "repEnc", "#encModal"], ["Today digest", "repToday", "#digModal"]]) await show(n, async () => { await p.locator("#reportsBtn").click(); await p.locator("#" + id).click(); }, box + " .modal-box");
  await show("Move tasks", () => p.evaluate((k) => openRoll({ title: "Move tasks", items: (cache[k] || []).filter((n) => !n.completedAt).map((n) => ({ n, k })), dest: k }), WED), "#rollModal .modal-box");
  await show("the menu of a card", () => p.locator(".col.today .card").first().click({ button: "right" }), ".pop.fixed:not([hidden]) .kmrow"); await shut(); await show("the reminder box", () => p.locator(".col.today .bellb").first().click(), ".movepop"); await shut();
  await show("Unlock", () => p.locator("#cryptBtn").click(), ".crypt-dialog"); await show("Encryption", () => p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; }), "#cryptPanel"); await p.evaluate(() => { document.getElementById("cryptPanel").hidden = true; });
  await show("the time blocking panel", () => p.locator(".tbbtn").first().click(), "#tbPanel.open"); await show("a message", () => p.evaluate(() => showToast("Moved to Thu 11.", true)), ".toast");
}
for (const scheme of ["light", "dark"]) board(`the new look, ${scheme}: Settings and every window are easy to read, with line icons`, [...WEEK, { name: "Papers", type: "bullets" }, { in: "Papers", name: "Trip ideas", note: "Lisbon in spring" }], async ({ p, w }) => {
  const id = (await w.line("Papers")).id; await w.api("POST", "/docview/settings", { enabled: true }); await p.evaluate((id) => localStorage.setItem("notesNode", JSON.stringify({ id, name: "Pages" })), id);
  await p.emulateMedia({ colorScheme: scheme }); await p.reload(); await until("the cards", async () => (await p.locator(".card").count()) >= 8); await sleep(300); const seen = [], wrong = [];
  await everyWindow(p, async (what) => {
    const { bad } = await p.evaluate(lowContrast); seen.push(what);
    const signs = await p.evaluate((src) => { const re = new RegExp(src, "u"), out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { const e = t.parentElement, r = e.getBoundingClientRect(); if (re.test(t.data) && r.width && r.height && parseFloat(getComputedStyle(e).fontSize) > 0 && !e.closest("script, style, .grpm-star")) out.push("sign " + t.data.trim()); } return out; }, SIGN.source);
    wrong.push(...[...bad, ...signs].map((x) => what + ": " + x));
  });
  assert.deepEqual(wrong, []);
  assert.ok(seen.length >= 26, seen.join(", "));
}, { storage: { look: "new", ...FULL } });

board("the new look: a panel's own title row isn't the top bar, and the open section and a chosen option are raised", WEEK, async ({ p, col }) => {
  const css = (q, k) => p.locator(q).first().evaluate((e, k) => getComputedStyle(e)[k], k); await col(WED).waitFor();
  await p.locator(".tbbtn").first().click(); await until("the panel", () => p.locator("#tbPanel.open").isVisible()); assert.equal(await css("#tbPanel header", "backgroundColor"), "rgba(0, 0, 0, 0)"); assert.equal(await css("body > header", "backgroundColor"), "rgb(49, 46, 129)"); await p.keyboard.press("Escape");
  await p.locator("#settingsBtn").click(); for (const q of [".set-nav .on", "#seg .on"]) { assert.equal(await css(q, "backgroundColor"), "rgb(255, 255, 255)", q); assert.equal(await css(q, "color"), "rgb(67, 56, 202)", q); }
}, { storage: { look: "new" } });

// Plan day, Review week and Panes (part 3b)
const PLACES = [...WEEK, { in: "2027-02-04", name: "Old survey" }, { in: "2027-02-15", name: "Workshop ~3h45m" }, { in: "2027-02-16", name: "Site visit ~5h" }, { name: "Garden", type: "bullets" }, { in: "Garden", name: "Buy soil !p1 ~30m" }, { in: "Garden", name: "Raised beds", type: "bullets", note: "Two of them" }, { in: "Raised beds", name: "Order wood !p2" }, { in: "Garden", name: "Dig", done: true }, { name: "Site", type: "bullets" }, { in: "Site", name: "Doing", type: "bullets" }, { in: "Doing", name: "Photos !p3" }, { name: "Tray", type: "bullets" }, { in: "Tray", name: "Read the lease !p2 ~20m" }];
async function openPlan(p) { await p.locator("#planBtn").click(); await until("the tasks to bring in", async () => (await p.locator(".brow").count()) > 6); await sleep(300); }
async function openReview(p) {
  await p.locator("#rvBtn").click(); await until("what slipped", async () => (await p.locator("#rvSlip .rvli").count()) >= 4); await sleep(200);
  for (const [t, a] of [["Expense report", "to"], ["Fix login", "done"], ["Old call", "drop"]]) await p.locator("#rvSlip .rvli", { hasText: t }).locator(`[data-a=${a}]`).click();
}
for (const scheme of ["light", "dark"]) board(`the new look, ${scheme}: Plan day, Review week and Panes are easy to read, with line icons`, PLACES, async ({ p, w }) => {
  const id = async (n) => (await w.line(n)).id, [g, s, t] = [await id("Garden"), await id("Site"), await id("Tray")]; p.on("dialog", (d) => d.accept());
  await p.evaluate(([g, s, t]) => { localStorage.setItem("kbCols", JSON.stringify([{ id: g, name: "Garden" }, { id: s, name: "Site" }, { id: "@cal1", name: "Calendar", kind: "calendar" }, { id: t, name: "Tray" }])); localStorage.setItem("kbViews", JSON.stringify({ [g]: "outline", [s]: "kanban" })); }, [g, s, t]);
  await p.emulateMedia({ colorScheme: scheme }); await p.reload(); await until("the cards", async () => (await p.locator(".card").count()) >= 8); const wrong = [];
  const check = async (what) => {
    await p.mouse.move(700, 893); await sleep(250); const { n, bad } = await p.evaluate(lowContrast); assert.ok(n > 30, `${what}: only ${n} texts seen`);
    const signs = await p.evaluate(() => [...document.querySelectorAll("#plan .ic, #review .ic, #kanban .ic")].filter((e) => e.getBoundingClientRect().width && !getComputedStyle(e, "::before").maskImage.startsWith("url(")).map((e) => "no drawing for " + e.dataset.i)); wrong.push(...[...bad, ...signs].map((x) => what + ": " + x));
  };
  await openPlan(p); await check("Plan day, over the limit"); await p.locator(".phead .nav").last().click(); await until("the next day", async () => /Thursday/.test(await p.locator(".phead h2").innerText())); await sleep(300); await check("Plan day, another day");
  await openReview(p); await check("Review week");
  await p.locator("#kbBtn").click(); await until("the panes", async () => (await p.locator("#kbCols .pl").count()) >= 8); await check("Panes, editing");
  for (const b of await p.locator('#kbCols .kfb[aria-pressed="true"]').all()) await p.locator('#kbCols .kfb[aria-pressed="true"]').first().click(); await until("the cards", async () => (await p.locator("#kbCols .kcard").count()) >= 2); await p.locator("#kbCols .kcard").first().hover(); await check("Panes, reading");
  assert.deepEqual(wrong, []);
}, { storage: { look: "new", ...FULL } });

board("the new look: Plan day's header, dates only where they help, and Review week's choices", PLACES, async ({ p }) => {
  const css = (l, k) => l.evaluate((e, k) => getComputedStyle(e)[k], k), INDIGO = "rgb(79, 70, 229)";
  await openPlan(p); for (const q of [".phead", ".meter"]) assert.equal(await css(p.locator(".planpane.today > " + q), "backgroundColor"), INDIGO, q);
  const date = (t) => p.locator(".brow", { hasText: t }).first().locator(".bd").textContent(); assert.equal(await date("Old survey"), "Thu, Feb 4"); assert.equal(await date("Rent"), "", "it sits under its date");
  const add = await p.locator(".bglate .mini").first().boundingBox(), mir = await p.locator(".bglate .mini").last().boundingBox(); assert.ok(mir.x - add.x - add.width < 12, "Add all and Mirror all sit together");
  await openReview(p); const row = (t) => p.locator("#rvSlip .rvli", { hasText: t }); assert.equal(await css(row("Fix login").locator("[data-a=done]"), "backgroundColor"), "rgb(220, 252, 231)"); assert.equal(await css(row("Fix login").locator(".tgp1"), "borderTopWidth"), "0px");
}, { storage: { look: "new", ...FULL } });

board("the usual look of Plan day keeps the date in every row", PLACES, async ({ p }) => { await openPlan(p); assert.equal(await p.locator(".brow", { hasText: "Rent" }).locator(".bd").textContent(), "Thu, Feb 11"); });

// Document view on the desktop (part 3b): the four views of one document
const DOC = [{ in: WED, name: "Standup" }, { name: "Alpha plan", type: "bullets" }, { in: "Alpha plan", name: "Overview", type: "h2" }, { in: "Alpha plan", name: "A new look and an app." , type: "bullets" }, { in: "Alpha plan", name: "Goals", type: "h2" }, { in: "Goals", name: "Keep every task safe", type: "bullets", note: "Backups run daily" }, { in: "Alpha plan", name: "Next steps", type: "h2" },
  { in: "Next steps", name: "Write notes !p1 ~1h", type: "todo" }, { in: "Next steps", name: "Update prices @4pm #work !p2", type: "todo" }, { in: "Next steps", name: "Email <b>beta</b> testers !p3 ~30m", type: "todo", done: true }, { in: "Next steps", name: "Order cake", type: "todo" }, { in: "Next steps", name: "Lunch ~30m", type: "bullets" }];
async function openDoc({ p, w }, view) {
  const id = async (n) => (await w.line(n)).id, doc = await id("Alpha plan"), next = await id("Next steps"), task = await id("Write notes !p1 ~1h"); await w.api("POST", "/docview/settings", { enabled: true });
  await p.evaluate(([d, n, t, v]) => { for (const [k, x] of [["doc", d], ["root", d], ["view", v], ["exp", [n]]]) localStorage.setItem("ol." + k, JSON.stringify(x)); for (const [k, x] of [["sel", [n, t]], ["ac", 1], ["osel", t], ["open", true]]) sessionStorage.setItem("ol." + k, JSON.stringify(x)); }, [doc, next, task, view]);
  await p.reload(); await until("the document", async () => (await p.locator("#olPanel :is(.olrow, .wblk):visible").count()) >= 5); await sleep(400);
}
const docRow = (p, t) => p.locator("#olPanel :is(.olrow, .wblk):visible", { hasText: t }).first();
for (const scheme of ["light", "dark"]) board(`the new look, ${scheme}: Document view is easy to read in all four views`, DOC, async (b) => {
  const { p } = b, wrong = []; await p.emulateMedia({ colorScheme: scheme }); await openDoc(b, "columns");
  const check = async (what) => { await sleep(200); const { n, bad } = await p.evaluate(lowContrast); assert.ok(n > 25, `${what}: only ${n} texts seen`); wrong.push(...bad.map((x) => what + ": " + x)); };
  for (const v of ["Auto", "Manual", "Outline", "Writer"]) {
    await p.locator("#olViewSw button", { hasText: v }).click(); await until(v, async () => (await p.locator("#olPanel :is(.olrow, .wblk):visible").count()) >= 5); await check(v);
    await docRow(p, "Keep every task").or(docRow(p, "Goals")).first().hover(); await check(v + ", a line under the mouse");
    if (v !== "Writer") { await docRow(p, "Order cake").click({ button: "right" }); await until("the menu", () => p.locator(".oltypes").first().isVisible()); await check(v + ", a line's menu"); await p.keyboard.press("Escape"); }
  }
  await docRow(p, "Write notes").locator(".wtx").click(); await check("Writer, typing"); await p.keyboard.press("Escape");
  await p.locator("#olExpBtn").click(); await check("Export"); await p.keyboard.press("Escape"); await p.locator("#olKeysBtn").click(); await check("Keyboard shortcuts"); await p.keyboard.press("Escape");
  await p.locator("#olDocBtn").click(); await until("the picker", () => p.locator("#olPick").isVisible()); await check("the document picker"); await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 1000, height: 900 }); await check("a narrow window"); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(wrong, []);
}, { storage: { look: "new" } });

board("the new look: Document view has one row above the text, and the board's switch and ↻ do the rest", DOC, async (b) => {
  const { p } = b; await openDoc(b, "columns"); const y = async (q) => { const r = await p.locator(q).boundingBox(); return r.y + r.height / 2; };
  for (const q of ["#olViewSw", "#olCrumbs", "#olStatus"]) assert.ok(Math.abs((await y(q)) - (await y("#olDocBtn"))) < 6, q); assert.ok(Math.abs((await y("#olKeysBtn")) - (await y("#planBtn"))) < 6, "one row below too");
  for (const q of ["#olClose", "#olRefresh", "header .wnav"]) assert.equal(await p.locator(q).first().isVisible(), false, q); assert.equal((await p.locator("#olCrumbs").innerText()).replace(/\s+/g, " ").trim(), "Next steps › Write notes");
  const asked = []; p.on("request", (r) => asked.push(r.url())); await p.locator("#refresh").click();
  await until("the board and the outline are both read again", () => asked.some((a) => /docview\/children.*refresh=1/.test(a)) && asked.some((a) => !/docview/.test(a))); await p.locator("#olPanel .olrow", { hasText: "Order cake" }).first().click(); await p.keyboard.press("Escape"); await until("Esc goes back to the board", async () => !(await p.locator("#olPanel").isVisible())); assert.ok(await p.locator("header .wnav").first().isVisible());
}, { storage: { look: "new" } });

board("the new look: Document view shows a task's codes as badges, and they come back unchanged while editing", DOC, async (b) => {
  const { p, w } = b, NAME = "Write notes !p1 ~1h", has = async (n) => until("saved: " + n, async () => { try { return !!(await w.line(n)); } catch (e) { return false; } });
  const badges = (t) => docRow(p, t).locator(".pbadge, .bellb, .ebadge").allTextContents().then((l) => l.map((x) => x.replace(/[^\w: ]/g, "").trim()));
  await openDoc(b, "outline"); assert.deepEqual(await badges("Write notes"), ["P1", "1h"]); assert.deepEqual(await badges("Update prices"), ["P2", "4 PM"]); assert.equal(await docRow(p, "Update prices").locator(".olt").evaluate((e) => { const c = e.cloneNode(true); c.querySelectorAll(".pbadge, .bellb, .ebadge").forEach((x) => x.remove()); return c.textContent.trim(); }), "Update prices #work");
  assert.deepEqual(await badges("testers"), ["P3"], "a done task has no estimate"); assert.match(await docRow(p, "Lunch").innerText(), /Lunch ~30m/, "a line that isn't a task keeps its text");
  await docRow(p, "Write notes").click(); await p.keyboard.press("F2"); const box = p.locator("#olPanel input.oledit"); await until("the editor", () => box.isVisible()); assert.equal(await box.inputValue(), NAME);
  await p.keyboard.press("Home"); await p.keyboard.type("Re"); await p.keyboard.press("Escape"); await has("ReWrite notes !p1 ~1h");
  await p.locator("#olViewSw button", { hasText: "Writer" }).click(); const tx = docRow(p, "ReWrite").locator(".wtx"); await tx.waitFor(); assert.equal(await tx.textContent(), "ReWrite notes !p1 ~1h", "the codes stay in the text");
  const size = () => tx.locator(".olcode").first().evaluate((e) => getComputedStyle(e).fontSize); assert.equal(await size(), "0px"); await tx.click(); assert.notEqual(await size(), "0px"); await p.keyboard.press("End"); await p.keyboard.type(" @9am"); await docRow(p, "Overview").locator(".wtx").click();
  await has("ReWrite notes !p1 ~1h @9am"); await until("the new code is a badge", async () => (await tx.locator('.olcode[data-k="t"]').count()) === 1 && (await size()) === "0px"); assert.equal(await tx.locator('.olcode[data-k="t"]').getAttribute("data-b"), "9 AM");
  const ck = docRow(p, "Order cake").locator(".wck"); await ck.click(); await until("ticked, green", () => docRow(p, "Order cake").locator(".wck").evaluate((e) => getComputedStyle(e).backgroundColor === "rgb(21, 128, 61)"));
}, { storage: { look: "new" } });

board("the usual look of Document view keeps its rows and shows the codes as text", DOC, async (b) => {
  const { p } = b; await openDoc(b, "outline"); assert.match(await docRow(p, "Write notes").innerText(), /Write notes !p1 ~1h/); for (const q of ["#olClose", "#olRefresh"]) assert.ok(await p.locator(q).isVisible(), q);
  assert.equal(await p.locator("#olPanel :is(.olcode, .pbadge)").count(), 0); assert.match(await p.locator("#olStatus").innerText(), /Outline copy/);
});

for (const look of ["new", "old"]) board(`after typing in a task with badges, the first click on the next task lands (${look} look)`, [{ in: WED, name: "Pay rent @2pm !p1" }, { in: WED, name: "Pack" }, { in: WED, name: "Third" }], async ({ p, card, stored }) => {
  const box = async (t) => (await card(WED, t)).locator("textarea").first(), badges = async () => (await card(WED, "Pay rent")).locator(".bellb").isVisible();
  const tick = async (t, hold) => { const b = await (await card(WED, t)).locator("input[type=checkbox]").first().boundingBox(); await p.mouse.move(b.x + 8, b.y + 8); await p.mouse.down(); await sleep(hold); await p.mouse.up(); };
  await (await box("Pay rent")).click(); await sleep(100); await (await box("Pack")).click({ button: "right" }); assert.equal(await p.locator("#kbMenu").isVisible(), true, "the menu"); await until("the badges are back", badges); await p.keyboard.press("Escape");
  await (await box("Pay rent")).click(); await sleep(100); await tick("Pack", 80); await until("ticked", async () => (await (await card(WED, "Pack")).getAttribute("class")).includes("done"));
  await (await box("Pay rent")).click(); await p.keyboard.press("End"); await p.keyboard.type(" today"); await tick("Third", 700); await until("ticked after a change, held for long", async () => (await (await card(WED, "Third")).getAttribute("class")).includes("done"));
  await stored(WED, ["Pay rent @2pm !p1 today", "Pack", "Third"]); await until("the badges are back", badges); assert.equal(await p.evaluate(() => pressBox === null && !pressWait.length && !document.querySelector(".pressing")), true);
}, { storage: { look } });

// The label is shortened only when the full one doesn't fit. Fonts differ from computer to computer, so this asks the page instead of naming a width.
for (const look of ["new", "old"]) for (const font of ["", "Verdana, 'DejaVu Sans'"]) board(`the icons under a day title stay on one line in narrow days (${look} look${font ? ", wide letters" : ""})`, [{ in: WED, name: "Test !p1" }], async ({ p, col }) => {
  if (font) await p.addStyleTag({ content: `body, button { font-family: ${font} !important; }` });
  const row = () => p.evaluate(() => {
    const c = document.querySelector(".col.today"), b = document.getElementById("board"), v = [...c.querySelectorAll(".daytools > *")].filter((e) => e.offsetWidth), had = b.classList.contains("dt1");
    const off = () => { const y = v.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }); return Math.max(...y) - Math.min(...y); };
    const r = { n: v.length, off: off(), text: v[0].textContent, clock: v[v.length - 1].classList.contains("tbbtn") };
    b.classList.add("dt1"); v[0].textContent = "+ Add task"; r.fits = off() < 3; v[0].textContent = r.text; b.classList.toggle("dt1", had); return r;
  });
  const seen = new Set();
  for (const w of [1440, 1220, 1200, 1160, 1120, 1080, 1040, 960, 800, 1440]) {
    await p.setViewportSize({ width: w, height: 900 }); let r; await until(`one line at ${w}, with the right label`, async () => { r = await row(); return r.off < 3 && r.text === (r.fits ? "+ Add task" : "+ Task"); });
    assert.equal(r.n, 4); assert.equal(r.clock, true); seen.add(r.text);
  }
  assert.deepEqual([...seen].sort(), ["+ Add task", "+ Task"]); assert.equal((await row()).text, "+ Add task"); assert.equal(await col(WED).locator(".dtadd").first().getAttribute("aria-label"), "Add task");
}, { storage: { look } });
