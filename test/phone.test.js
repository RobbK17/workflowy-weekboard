/* The phone page (/m) with a phone-sized window and touch. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, MON, TUE, WED, THU } = require("./lib/board.js");
const SEED = [{ in: MON, name: "Late one" }, { in: WED, name: "Budget !p1 ~2h" }, { in: WED, name: "Call <b>Dana</b>" }, { in: WED, name: "Alpha", type: "bullets" }, { in: "Alpha", name: "Release notes" }, { in: THU, name: "Pack" }];
function phone(name, fn, seed = SEED) {
  board("Phone: " + name, seed, async (t) => {
    const m = await t.phone(), cards = () => m.locator("#list .card .t").evaluateAll((l) => l.map((x) => x.textContent)), card = (text) => m.locator("#list .card", { hasText: text }).last(), menu = async (text) => { await card(text).locator("button.more").first().click(); await m.locator("#sheet").waitFor(); };
    await until("the day", async () => (await cards()).length > 0); await fn({ ...t, m, cards, card, menu, pick: (label) => m.locator("#sheet button", { hasText: label }).first().click() });
  });
}
phone("the day strip changes the day, and the arrows the week", async ({ m, w, cards }) => {
  await m.locator("#strip button", { hasText: "11" }).first().click(); await until("Thursday", async () => (await cards()).some((x) => /Pack/.test(x))); await m.locator("#nextW").click(); await until("next week", async () => !(await cards()).some((x) => /Pack/.test(x)));
  await m.locator("#today").click(); await until("today", async () => (await cards()).some((x) => /Budget/.test(x))); assert.deepEqual(await w.writes(), []);
});
phone("editing a task keeps its formatting and its tags", async ({ m, menu, pick, stored }) => {
  await menu("Dana"); await pick("Edit"); const a = m.locator("#sheet textarea, #sheet input[type=text]").first(); const v = await a.inputValue(); assert.equal(v, "Call Dana"); await a.fill(v + " today"); await pick("Save"); await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana today</b>", "Alpha"]);
});
phone("a task changed elsewhere isn't overwritten without asking", async ({ m, w, menu, pick, stored }) => {
  let asked = ""; m.on("dialog", (d) => { asked = d.message(); return d.dismiss(); });
  await menu("Dana"); await pick("Edit"); const a = m.locator("#sheet textarea, #sheet input[type=text]").first(); await a.fill("Call Dana later"); await w.editElsewhere("Call <b>Dana</b>", { name: "Call Dana and Bo" }); await pick("Save"); await until("the question", () => asked); await stored(WED, ["Budget !p1 ~2h", "Call Dana and Bo", "Alpha"]);
});
phone("a tag is added to the words WorkFlowy has now, also when it is busy; when it can't be asked nothing is written", async ({ m, w, stored }) => {
  const mark = (tag) => m.evaluate(async ([k, tag]) => { const n = allOf[k].find((x) => /Dana/.test(x.name)); try { await markLine(n, (t) => withMarker(t, PRIO_RE, tag), [PRIO_RE]); return ""; } catch (e) { return e.message; } }, [WED, tag]);
  const one = "/nodes/" + (await w.line("Call <b>Dana</b>")).id;
  await w.editElsewhere("Call <b>Dana</b>", { name: "Call Dana and Bo" }); await w.fail("GET", 429, 1, one); assert.equal(await mark("!p1"), ""); await stored(WED, ["Budget !p1 ~2h", "Call Dana and Bo !p1", "Alpha"]);
  await w.editElsewhere("Call Dana and Bo !p1", { name: "Call Bo and Dana" }); await w.fail("GET", 500, 1, one); assert.match(await mark("!p2"), /couldn't check/); assert.deepEqual(await w.names(WED), ["Budget !p1 ~2h", "Call Bo and Dana", "Alpha"]);
});
phone("moving a task to tomorrow, and Undo to its old place", async ({ m, menu, pick, stored }) => {
  await menu("Budget"); await pick("Move to another day"); await pick("Tomorrow"); await stored(THU, ["Pack", "Budget !p1 ~2h"]); await m.locator("#toast button", { hasText: "Undo" }).click(); await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana</b>", "Alpha"]);
});
phone("deleting a task, and Undo", async ({ m, menu, pick, stored }) => {
  m.on("dialog", (d) => d.accept()); await menu("Dana"); await pick("Delete"); await sleep(300); const yes = m.locator("#sheet button", { hasText: /^(Yes, )?Delete/ }); if (await yes.count()) await yes.first().click().catch(() => {});
  await stored(WED, ["Budget !p1 ~2h", "Alpha"]); await m.locator("#toast button", { hasText: "Undo" }).click(); await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana</b>", "Alpha"]);
});
phone("ticking a task inside a group", async ({ m, w }) => {
  await m.locator("#list").getByText("Release notes").first().waitFor(); await m.locator("#list .card", { hasText: "Release notes" }).last().locator("input[type=checkbox]").last().click(); await until("done", async () => (await w.line("Release notes")).completed); assert.equal((await w.line("Alpha")).completed, false);
});
phone("Past due lists older tasks", async ({ m }) => { await m.locator("#extras").getByText(/Past due/).click(); await m.locator("#list").getByText("Late one").waitFor(); });
phone("offline without the setting: it says so and keeps what you typed", async ({ m, w }) => {
  await m.context().setOffline(true); await m.locator("#addin").fill("Bought offline"); await m.locator("#addin").press("Enter"); await until("the message", async () => /You're offline/.test(await m.locator("#err").innerText())); assert.equal(await m.locator("#addin").inputValue(), "Bought offline"); assert.deepEqual(await w.writes(), []);
});
phone("offline: changes wait, and are sent once the connection is back", async ({ m, w, card, stored }) => {
  await m.evaluate(() => localStorage.setItem("m.offline", "1")); await m.reload(); await card("Budget").waitFor(); await sleep(1500); await m.context().setOffline(true); await card("Budget").locator("input[type=checkbox]").click(); await m.locator("#addin").fill("Bought offline"); await m.locator("#addin").press("Enter"); await until("it shows", async () => m.locator("#list").getByText("Bought offline").count()); assert.deepEqual(await w.writes(), []);
  await m.context().setOffline(false); await m.evaluate(() => window.dispatchEvent(new Event("online"))); for (let i = 0; i < 6; i++) { await m.clock.fastForward(5000); await sleep(100); }
  await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana</b>", "Alpha", "Bought offline"]); await until("ticked", async () => (await w.line("Budget !p1 ~2h")).completed); assert.equal((await w.writes()).filter((x) => x.path === "/nodes").length, 1, "added once");
});
phone("the tabs: a place each, with its count, a switch in Settings, and Week to go back", async ({ m, w }) => {
  const tabs = () => m.locator("#tabs button").evaluateAll((l) => l.map((b) => b.querySelector("small").textContent + (b.querySelector("b") ? " " + b.querySelector("b").textContent : "") + (b.classList.contains("on") ? " *" : ""))), id = async (n) => (await w.line(n)).id, tab = (n) => m.locator(`#tabs [data-tab=${n}]`).tap();
  assert.equal(await m.locator("#tabs").isVisible(), false); const ids = [await id("Tray"), await id("Papers"), await id("Lists of mine")]; await m.evaluate(([a, b, c]) => { for (const [k, x] of [["m.inbox", a], ["m.notesLoc", b], ["m.listsLoc", c]]) localStorage.setItem(k, JSON.stringify({ id: x, name: "Mine" })); }, ids); await m.reload(); await until("the tabs", async () => { const t = (await tabs()).join(); if (t !== "Week *,Inbox 2,Pages,Lists 1") throw new Error(t); return true; });
  await tab("inbox"); await m.locator("#list", { hasText: "Letter" }).waitFor(); assert.match((await tabs()).join(), /Inbox 2 \*/); const head = () => m.locator("header").first().innerText().then((x) => x.replace(/\s+/g, " ").trim()), week = () => m.locator("#prevW, #nextW, #today").evaluateAll((l) => l.filter((b) => b.offsetWidth).length); assert.deepEqual([await head(), await week(), await m.locator("#dayname").isVisible()], ["Mine 2 open ↻ ⋯", 0, false]); assert.deepEqual([await m.locator("#strip").isVisible(), await m.locator("#extras").isVisible(), await m.locator("#addbar").isVisible()], [false, false, true]); await tab("notes"); await m.locator("#list", { hasText: "Page one" }).waitFor(); assert.equal(await head(), "Pages ↻ ⋯"); await tab("lists"); await m.locator("#list", { hasText: "Packing" }).waitFor(); await until("its count", async () => /Lists 1/.test((await tabs()).join())); assert.equal(await head(), "Checklists 1 open ↻ ⋯"); await m.evaluate(() => { view = "notes"; zoomInto(notesLoc); }); await m.locator("#list .zbar").waitFor(); assert.deepEqual([await week(), await m.locator("#dayname").isVisible()], [0, true]); await tab("week"); await m.locator("#list", { hasText: "Alpha" }).waitFor(); assert.match(await head(), /^‹ Week Board Feb .* ›/); assert.deepEqual([await week(), await m.locator("#dayname").isVisible()], [3, true]); assert.ok(await m.locator("#strip").isVisible());
  await m.locator("#list .gh", { hasText: "Alpha" }).first().waitFor(); await m.evaluate(() => zoomInto(bullets[sel].find((b) => b.name === "Alpha"))); await m.locator("#list .zbar").waitFor(); await tab("inbox"); await m.locator("#list", { hasText: "Letter" }).waitFor(); assert.equal(await m.locator("#list .zbar").count(), 0);
  await m.evaluate(() => openSettings()); await m.locator("#sheet .tabrow", { hasText: "Inbox" }).locator("input").tap(); await m.evaluate(() => closeSheet()); assert.deepEqual(await tabs(), ["Week *", "Pages", "Lists 1"]); await m.locator("#list", { hasText: "Alpha" }).waitFor(); await m.reload(); await until("remembered", async () => /^Week \*,Pages,Lists/.test((await tabs()).join())); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Tray", type: "bullets" }, { in: "Tray", name: "Letter" }, { in: "Tray", name: "Bill" }, { in: null, name: "Papers", type: "bullets" }, { in: "Papers", name: "Page one", type: "bullets", note: "text" }, { in: null, name: "Lists of mine", type: "bullets" }, { in: "Lists of mine", name: "Packing !list", type: "bullets" }, { in: "Packing !list", name: "Socks" }, { in: "Packing !list", name: "Hat", done: true }]);
phone("Search fits above the keyboard, and only its results move", async ({ m, w }) => {
  const kb = (h, top) => m.evaluate(([h, top]) => { const v = window.visualViewport; Object.defineProperty(v, "height", { configurable: true, get: () => h }); Object.defineProperty(v, "offsetTop", { configurable: true, get: () => top }); v.dispatchEvent(new Event("resize")); }, [h, top]);      // as an iPhone does it: the page keeps its size
  const box = (s) => m.locator(s).evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }), full = await m.evaluate(() => document.documentElement.clientHeight), res = "#sheet .sres";
  // a swipe of dy on what is there: true when the page may move with it
  const swipe = (sel, dy) => m.locator(sel).first().evaluate((el, dy) => { const at = (y) => [new Touch({ identifier: 1, target: el, clientX: 50, clientY: y })], ev = (t, y) => { const e = new TouchEvent(t, { bubbles: true, cancelable: true, touches: at(y), targetTouches: at(y), changedTouches: at(y) }); el.dispatchEvent(e); return !e.defaultPrevented; }; ev("touchstart", 300); return ev("touchmove", 300 + dy); }, dy);
  await m.evaluate(() => openSearch("")); await m.locator("#sheet input[type=search]").fill("result"); await m.clock.fastForward(500); await until("the results", async () => (await m.locator(res + " .sbtn").count()) === 25);
  assert.equal((await box("#sheet"))[1], full); const free = await box(res); assert.ok(free[1] - free[0] > 200, free.join()); assert.ok((await box("#sheet .cancel"))[1] <= full);
  await kb(420, 60); assert.deepEqual(await box("#sheet"), [64, 480]); assert.ok((await box("#sheet .cancel"))[1] <= 480); const r = await box(res); assert.ok(r[1] - r[0] > 120, r.join()); assert.equal(await m.locator("#sheet .sub").first().isVisible(), false);
  assert.deepEqual([await swipe(res + " .sbtn", 40), await swipe(res + " .sbtn", -40), await swipe("#sheet h3", 40), await swipe("#sheet h3", -40), await swipe("#shade", -40)], [false, true, false, false, false], "at the top: only up");
  await m.locator(res).evaluate((e) => { e.scrollTop = 99999; }); assert.ok((await m.locator(res + " .sbtn").last().boundingBox()).y < 480); assert.deepEqual([await swipe(res + " .sbtn", 40), await swipe(res + " .sbtn", -40)], [true, false], "at the end: only down"); assert.equal(await m.locator("#sheet").evaluate((e) => e.scrollTop), 0);
  await kb(full, 0); assert.equal((await box("#sheet"))[1], full); assert.ok(await m.locator("#sheet .sub").first().isVisible()); await kb(420, 60); await m.evaluate(() => { closeSheet(); openSettings(); }); assert.deepEqual(await m.evaluate(() => { const s = document.getElementById("sheet"); return [s.className, s.style.top, s.style.height, s.style.display]; }), ["", "", "", "block"]); assert.ok(await swipe("#sheet h3", 40)); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Many", type: "bullets" }, ...Array.from({ length: 25 }, (_, i) => ({ in: "Many", name: "Result " + (i + 1) }))]);
