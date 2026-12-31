/* The color schemes of the new look (web/schemes.css): the choice in Settings, on each device by itself, and text that is easy to read in all of them.
   To run every readability test of the new look in one scheme:   SCHEME=pine node --test test/look.test.js test/lookphone.test.js   (tests that name an indigo color then fail) */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, TUE, WED, THU } = require("./lib/board.js"), { lowContrast } = require("./lib/contrast.js");
const SEED = [{ in: MON, name: "Expense report !p3 ~30m" }, { in: TUE, name: "Fix login !p1 ~2h" }, { in: WED, name: "Budget draft !p1 ~3h" }, { in: WED, name: "Call dentist @2:30pm !p2 ~2h !every week" }, { in: WED, name: "Review #work !p3" }, { in: WED, name: "Sent notes", done: true }, { in: THU, name: "Water plants !p4" }];
const NAMES = ["indigo", "ocean", "pine", "plum", "cocoa", "graphite"], NEW = { storage: { look: "new", planHours: "4" } };
// the colors a scheme changes and the ones it must leave alone, read in one step
const look = (p) => p.evaluate(() => { const s = getComputedStyle(document.documentElement), v = (l) => l.map((k) => s.getPropertyValue(k).trim()); return { scheme: document.documentElement.dataset.scheme || "", band: getComputedStyle(document.querySelector("body > header, h1")).backgroundColor, own: v(["--band", "--accent", "--accent-text", "--today", "--today-edge", "--soon", "--tint"]), kept: v(["--p1", "--p2", "--p3", "--p4", "--s1", "--s2", "--s3", "--late", "--done", "--remind", "--text", "--bg", "--card"]), bar: document.querySelector('meta[name="theme-color"]').content }; });
const hex = (rgb) => "#" + rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");

for (const colors of ["light", "dark"]) board(`color schemes, ${colors}: each has its own colors, keeps the ones that mean something, and is easy to read`, SEED, async ({ p, col }) => {
  await p.emulateMedia({ colorScheme: colors }); await until("the cards", async () => (await col(WED).locator(".card").count()) >= 3); await p.mouse.move(700, 893);
  const seen = {};
  for (const n of NAMES) {
    await p.evaluate((n) => schemeSet(n), n); await sleep(200); const l = await look(p); seen[n] = l;
    assert.equal(l.scheme, n === "indigo" ? "" : n); assert.equal(hex(l.band), l.own[0], n); assert.equal(l.bar, l.own[0], n + ": the browser's bar"); assert.deepEqual(l.kept, seen.indigo.kept, n);
    if (n !== "indigo") l.own.forEach((c, i) => assert.notEqual(c, seen.indigo.own[i], `${n}: color ${i} is still indigo's`));
    const { n: count, bad } = await p.evaluate(lowContrast); assert.ok(count > 40, count + " texts"); assert.deepEqual(bad, [], n);
  }
  assert.equal(new Set(NAMES.map((n) => seen[n].band)).size, NAMES.length);
}, NEW);

board("color schemes: chosen in Settings, remembered, with Light and Dark, and the same in another tab", SEED, async ({ p, w, col }) => {
  await p.locator("#settingsBtn").click(); const row = p.locator("#schemeRow"), on = () => row.locator("[aria-pressed=true]").allTextContents();
  assert.deepEqual(await row.locator("button").allTextContents(), ["Indigo", "Ocean", "Pine", "Plum", "Cocoa", "Graphite"]); assert.deepEqual(await on(), ["Indigo"]);
  for (const n of NAMES) {                                        // a circle shows the colors you get
    await row.locator(`[data-scheme-pick=${n}]`).click(); assert.deepEqual((await on()).map((t) => t.toLowerCase()), [n]);
    const [circle, page] = await p.evaluate((n) => { const s = getComputedStyle(document.querySelector(`#schemeRow [data-scheme-pick=${n}]`)), r = getComputedStyle(document.documentElement); return [["--c1", "--c2"], ["--band", "--head"]].map((l, i) => l.map((k) => (i ? r : s).getPropertyValue(k).trim())); }, n);
    assert.deepEqual(circle, page, n);
  }
  await row.locator("[data-scheme-pick=pine]").click(); const light = await look(p); await p.locator("#themeSeg [data-theme-pick=dark]").click(); const dark = await look(p);
  assert.equal(dark.scheme, "pine"); assert.notEqual(dark.band, light.band); assert.equal(dark.bar, dark.own[0]); await p.locator("#themeSeg [data-theme-pick=auto]").click(); await p.keyboard.press("Escape");
  await p.reload(); await col(WED).waitFor(); assert.deepEqual(await look(p), light, "it is remembered");
  const other = await p.context().newPage(); await other.goto(w.url + "/capture"); assert.equal((await look(other)).band, light.band, "the capture page");
  await other.evaluate(() => schemeSet("plum")); await until("the first tab follows", async () => (await look(p)).scheme === "plum"); await p.locator("#settingsBtn").click(); assert.deepEqual(await on(), ["Plum"]); await p.keyboard.press("Escape");
  await other.evaluate(() => schemeSet("indigo")); assert.equal(await other.evaluate(() => localStorage.getItem("scheme")), null); await until("Indigo again", async () => (await look(p)).scheme === "");
  await p.evaluate(() => localStorage.setItem("scheme", "constructor")); await p.reload(); await col(WED).waitFor(); assert.equal((await look(p)).scheme, "", "an unknown name is Indigo");
}, { storage: { look: "new" } });

board("color schemes on the phone: chosen in Settings, easy to tap, and kept on that phone", SEED, async ({ p, phone }) => {
  const m = await phone(); await m.evaluate(() => localStorage.setItem("look", "new")); await m.reload(); await until("the days", async () => (await m.locator("#strip button").count()) >= 5);
  await m.evaluate(() => openSettings()); const c = m.locator("#sheet .swatch"); assert.equal(await c.count(), 6);
  const boxes = await m.evaluate(() => [...document.querySelectorAll("#sheet .swatch")].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.left, r.right, r.top]; }));
  for (const [w, h, l, r, t] of boxes) { assert.ok(w >= 44 && h >= 44, `${w} by ${h}`); assert.ok(l >= 0 && r <= 390); assert.equal(t, boxes[0][4], "one row"); }
  await c.nth(1).tap(); assert.equal(await c.nth(1).getAttribute("aria-pressed"), "true"); const l = await look(m); assert.equal(l.scheme, "ocean"); assert.equal(hex(l.band), l.own[0]);
  assert.equal((await look(p)).scheme, "", "the computer keeps its own");
}, { storage: { look: "new" } });

board("color schemes: the usual look has none, and doesn't use a saved one", SEED, async ({ p }) => {
  assert.equal(await p.evaluate(() => document.documentElement.dataset.scheme || ""), ""); assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()), "#2f6fed");
  await p.locator("#settingsBtn").click(); assert.equal(await p.locator("#schemeRow").isVisible(), false);
}, { storage: { scheme: "pine" } });
