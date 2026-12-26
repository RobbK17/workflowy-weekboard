/* The new look (web/look.css, hidden behind ?look=new): it changes nothing until it is turned on, and all its text is easy to read. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, TUE, WED, THU, FRI } = require("./lib/board.js");
const SAT = "2027-02-13";
const WEEK = [
  { in: "2027-02-01", name: "Renew passport" }, { in: MON, name: "Expense report !p3 ~30m" }, { in: MON, name: "Sent notes !p1", done: true }, { in: TUE, name: "Fix login !p1 ~2h" }, { in: TUE, name: "Old call @9am" },
  { in: WED, name: "Budget draft !p1 ~2h" }, { in: WED, name: "Call dentist @2:30pm !p2 ~15m !every week" }, { in: WED, name: "Review #work !p2" }, { in: WED, name: "Alpha", type: "bullets" },
  { in: "Alpha", name: "Release notes !p3 ~1h" }, { in: "Alpha", name: "Pricing page @4pm" }, { in: "Alpha", name: "Tell testers !p2", done: true }, { in: WED, name: "Water plants !p4" }, { in: WED, name: "Now ^10am ~1h" }, { in: WED, name: "Later ^4pm" }, { in: WED, name: "Clash ^4:10pm" },
  { in: THU, name: "Pack" }, { in: "Pack", name: "Passport" }, { in: "Pack", name: "Chargers", done: true }, { in: THU, name: "Rent @9am !every month" }, { in: FRI, name: "Call mom ~45m" }, { in: SAT, name: "Fix the bike ~1h" },
];
const FULL = { planHours: "4" };                                   // over the limit today, so the red bar and its words are measured too

// Every visible text whose contrast with what is behind it is under 4.5:1. Runs in the page.
function lowContrast() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a.slice(0, 3)), y = lum(b.slice(0, 3)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const behind = (el) => { const up = []; for (let e = el; e; e = e.parentElement) up.unshift(e); let c = [255, 255, 255, 1]; for (const e of up) { const s = getComputedStyle(e), b = rgba(s.backgroundColor); c = over([b[0], b[1], b[2], b[3]], c); } return c; };
  const fade = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const bad = new Map(); let n = 0;
  const look = (el, text, color) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), o = fade(el);
    if (!text.trim() || !r.width || !r.height || s.visibility === "hidden" || o < 0.05 || el.closest(":disabled, [aria-disabled=true], .grip")) return;
    if (!rgba(color || s.color)[3]) return;                          // the layer that underlines tags behind a card you can type in
    n++; const bg = behind(el), fg = rgba(color || s.color), got = ratio(over([fg[0], fg[1], fg[2], fg[3] * o], bg), bg);
    if (got < 4.5) bad.set((el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + String(el.className).split(" ").join(".")) + ` "${text.trim().slice(0, 24)}"`, got.toFixed(2));
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) if (!t.parentElement.closest("script, style, header")) look(t.parentElement, t.data);      // the top bar comes in the next part
  for (const f of document.querySelectorAll("textarea, input:not([type=checkbox], [type=radio])")) if (f.value) look(f, f.value); else look(f, f.placeholder || "", getComputedStyle(f, "::placeholder").color);
  return { n, bad: [...bad].map(([k, v]) => `${v}  ${k}`) };
}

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
  await until("the solid header", () => sat.locator(".colhead").evaluate((e) => getComputedStyle(e).backgroundColor === "rgb(79, 70, 229)"));      // the board may just be drawing it again const { bad } = await p.evaluate(lowContrast); assert.deepEqual(bad, []);
}, { storage: { look: "new" } });

board("the usual look stays until ?look=new, and ?look=old brings it back", WEEK, async ({ p, w, col }) => {
  const look = () => p.evaluate(() => [document.documentElement.dataset.look || "", getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()].join(" "));
  const OLD = " rgb(244, 245, 247) #2f6fed", NEW = "new rgb(246, 246, 248) #4f46e5", open = async (q) => { await p.goto(w.url + "/?desktop=1" + q); await col(WED).waitFor(); };
  assert.equal(await look(), OLD); assert.equal(await col(WED).locator(".metarow .bellb").count(), 0);
  await open("&look=new"); assert.equal(await look(), NEW); await open(""); assert.equal(await look(), NEW, "it is remembered");
  await open("&look=old"); assert.equal(await look(), OLD); await open(""); assert.equal(await look(), OLD);
});
