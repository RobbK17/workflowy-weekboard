/* What the browser tests share: a browser (Playwright's Chromium), one board per test, and helpers to read it. "Today" is always
   Wednesday, Feb 10, 2027, 10:20 in New York, so the tests don't depend on the day they run. Without Playwright they are
   skipped, unless REQUIRE_BROWSER=1 (as on GitHub). See test/README.md. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { world, until, sleep } = require("./world.js");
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
      if (process.env.SCHEME) await c.addInitScript((v) => localStorage.setItem("scheme", v), process.env.SCHEME);      // the whole test in another color scheme (test/README.md)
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
    stored: async (parent, list) => { let got; try { await until("it", async () => JSON.stringify(got = await w.names(parent)) === JSON.stringify(list)); } catch (e) { throw new Error(`WorkFlowy should have ${JSON.stringify(list)} but has ${JSON.stringify(got)}`); } },
  };
  return h;
}
const node = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");      // the id of the nth line a test starts with
module.exports = { board, until, sleep, node, MON, TUE, WED, THU, FRI, NOW };
