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
  await menu("Dana"); await pick("Edit"); const a = m.locator("#sheet textarea, #sheet input[type=text]").first(); await until("the cursor", () => a.evaluate((x) => x === document.activeElement)); const v = await a.inputValue(); assert.equal(v, "Call Dana"); await a.fill(v + " today"); await pick("Save"); await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana today</b>", "Alpha"]);
});
phone("a task changed elsewhere isn't overwritten without asking", async ({ m, w, menu, pick, stored }) => {
  let asked = ""; m.on("dialog", (d) => { asked = d.message(); return d.dismiss(); });
  await menu("Dana"); await pick("Edit"); const a = m.locator("#sheet textarea, #sheet input[type=text]").first(); await until("the cursor", () => a.evaluate((x) => x === document.activeElement)); await a.fill("Call Dana later"); await w.editElsewhere("Call <b>Dana</b>", { name: "Call Dana and Bo" }); await pick("Save"); await until("the question", () => asked); await stored(WED, ["Budget !p1 ~2h", "Call Dana and Bo", "Alpha"]);
});
phone("a tag is added to the words WorkFlowy has now, also when it is busy; when it can't be asked nothing is written", async ({ m, w, stored }) => {
  const mark = (tag) => m.evaluate(async ([k, tag]) => { const n = allOf[k].find((x) => /Dana/.test(x.name)); try { await markLine(n, (t) => withMarker(t, PRIO_RE, tag), [PRIO_RE]); return ""; } catch (e) { return e.message; } }, [WED, tag]);
  const one = "/nodes/" + (await w.line("Call <b>Dana</b>")).id;
  await w.editElsewhere("Call <b>Dana</b>", { name: "Call Dana and Bo" }); await w.fail("GET", 429, 1, one); assert.equal(await mark("!p1"), ""); await stored(WED, ["Budget !p1 ~2h", "Call Dana and Bo !p1", "Alpha"]);
  await w.editElsewhere("Call Dana and Bo !p1", { name: "Call Bo and Dana" }); await w.fail("GET", 500, 1, one); assert.match(await mark("!p2"), /couldn't check/); assert.deepEqual(await w.names(WED), ["Budget !p1 ~2h", "Call Bo and Dana", "Alpha"]);
});
phone("moving a task to tomorrow, and Undo to its old place", async ({ m, menu, pick, stored }) => {
  await menu("Budget"); await pick("Move or copy to"); await pick("Tomorrow"); await stored(THU, ["Pack", "Budget !p1 ~2h"]); await m.locator("#toast button", { hasText: "Undo" }).click(); await stored(WED, ["Budget !p1 ~2h", "Call <b>Dana</b>", "Alpha"]);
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
  await tab("inbox"); await m.locator("#list", { hasText: "Letter" }).waitFor(); assert.match((await tabs()).join(), /Inbox 2 \*/); const head = () => m.locator("header").first().innerText().then((x) => x.replace(/\s+/g, " ").trim()), week = () => m.locator("#prevW, #nextW, #today").evaluateAll((l) => l.filter((b) => b.offsetWidth).length); assert.deepEqual([await head(), await week(), await m.locator("#dayname").isVisible()], ["Mine 2 open ↻ ⋯", 0, false]); assert.deepEqual([await m.locator("#strip").isVisible(), await m.locator("#extras").isVisible(), await m.locator("#addbar").isVisible()], [false, false, true]); await tab("notes"); await m.locator("#list", { hasText: "Page one" }).waitFor(); assert.equal(await head(), "Pages 1 page ↻ ⋯"); assert.deepEqual(await m.evaluate(() => { const says = () => { draw(); return document.getElementById("range").textContent; }, all = { ...notesCache }; notesCache.x = { id: "x", name: "Two", note: "" }; const two = says(); for (const k in notesCache) delete notesCache[k]; const none = says(); Object.assign(notesCache, all); return [two, none, says()]; }), ["2 pages", "", "1 page"]); assert.match((await tabs()).join(), /,Pages \*,/); await tab("lists"); await m.locator("#list", { hasText: "Packing" }).waitFor(); await until("its count", async () => /Lists 1/.test((await tabs()).join())); assert.equal(await head(), "Checklists 1 open ↻ ⋯"); await m.evaluate(() => { view = "notes"; zoomInto(notesLoc); }); await m.locator("#list .zbar").waitFor(); assert.deepEqual([await week(), await m.locator("#dayname").isVisible()], [0, true]); await tab("week"); await m.locator("#list", { hasText: "Alpha" }).waitFor(); assert.match(await head(), /^‹ Week Board Feb .* ›/); assert.deepEqual([await week(), await m.locator("#dayname").isVisible()], [3, true]); assert.ok(await m.locator("#strip").isVisible());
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
phone("Search remembers the searches that were used, on this phone", async ({ m, w }) => {
  const box = m.locator("#sheet input[type=search]"), drop = m.locator("#sheet .sbox button"), list = () => m.locator("#sheet .spast .st").allInnerTexts(), search = async (t) => { await box.fill(t); await m.clock.fastForward(500); }, open = () => m.evaluate(() => { closeSheet(); openSearch(""); }), hits = () => m.locator("#sheet .sres .sbtn");
  await open(); assert.equal(await drop.isVisible(), false, "nothing to choose from yet"); await search("nowhere"); await m.locator("#sheet .sres", { hasText: "No open matches" }).waitFor(); await open(); assert.equal(await drop.isVisible(), false, "found nothing: not kept");
  await search("alpha"); await hits().first().tap(); await open(); await box.fill("budget"); await box.press("Enter"); await hits().first().waitFor(); await drop.tap(); assert.deepEqual(await list(), ["budget", "alpha"]); assert.equal(await drop.getAttribute("aria-expanded"), "true"); assert.equal(await m.locator("#sheet .sres").isVisible(), false); assert.ok(await m.locator("#sheet .cancel").isVisible());
  await m.locator("#sheet .spast .st", { hasText: "alpha" }).tap(); assert.equal(await box.inputValue(), "alpha"); await m.locator("#sheet .sres", { hasText: "Alpha" }).waitFor(); assert.equal(await m.locator("#sheet .spast").count(), 0);
  await drop.tap(); await drop.tap(); assert.equal(await m.locator("#sheet .spast").count(), 0); await drop.tap(); await box.fill("x"); assert.equal(await m.locator("#sheet .spast").count(), 0, "typing closes it");
  for (let i = 1; i <= 11; i++) { await box.fill("word " + i); await box.press("Enter"); } await box.fill("WORD 5"); await box.press("Enter"); await m.reload(); await m.locator("#list .card").first().waitFor(); await open(); await drop.tap(); assert.deepEqual(await list(), ["WORD 5", "word 11", "word 10", "word 9", "word 8", "word 7", "word 6", "word 4", "word 3", "word 2"]);
  await m.locator("#sheet .spast .sx").first().tap(); assert.equal((await list()).join(), "word 11,word 10,word 9,word 8,word 7,word 6,word 4,word 3,word 2"); await m.evaluate(() => { const v = window.visualViewport; Object.defineProperty(v, "height", { configurable: true, get: () => 420 }); v.dispatchEvent(new Event("resize")); });
  const r = await m.locator("#sheet .spast").evaluate((e) => [e.scrollHeight > e.clientHeight, e.clientHeight > 120]); assert.deepEqual(r, [true, true]); const end = await m.locator("#sheet .cancel").boundingBox(); assert.ok(end.y + end.height <= 420);
  await m.locator("#sheet .sall").tap(); assert.equal(await drop.isVisible(), false); await open(); assert.equal(await drop.isVisible(), false); await m.evaluate(() => { localStorage.setItem("searches", "{broken"); closeSheet(); openSearch(""); }); assert.equal(await drop.isVisible(), false); assert.deepEqual(await w.writes(), []);
});
phone("Search says how many were found, also those that are not listed", async ({ m, w }) => {
  const n = m.locator("#sheet .sopt b"), says = (t) => until(t || "nothing", async () => { const x = await n.innerText(); if (x !== t) throw new Error(x); return true; }), search = async (t) => { await m.locator("#sheet input[type=search]").fill(t); await m.clock.fastForward(500); };
  await m.evaluate(() => openSearch("")); await says(""); await search("result"); await says("34 found"); assert.equal(await m.locator("#sheet .sres .hit").count(), 30); assert.equal(await m.locator("#sheet .sres .more").innerText(), "Show 4 more");
  const [a, b] = [await m.locator("#sheet .sopt input").boundingBox(), await n.boundingBox()]; assert.ok(Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 4 && b.x > a.x + 150, "on the same line, at the right");
  await m.locator("#sheet .sopt input").tap(); await says("35 found"); await m.locator("#sheet .sopt input").tap(); await says("34 found"); await search("result 34"); await says("1 found"); await search("nowhere"); await m.locator("#sheet .sres", { hasText: "No open matches" }).waitFor(); await says(""); await search("result"); await says("34 found"); await search(""); await says("");
  await m.route("**/search?*", (r) => r.fulfill({ status: 502, json: { error: "no luck" } })); await search("result"); await m.locator("#sheet .sres", { hasText: "Couldn't search" }).waitFor(); await says(""); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Many", type: "bullets" }, ...Array.from({ length: 34 }, (_, i) => ({ in: "Many", name: "Result " + (i + 1) })), { in: "Many", name: "Result old", done: true }]);
phone("Search remembers a search without Enter: a tap, the keyboard's ✓, Close, or other words", async ({ m, w }) => {
  const box = m.locator("#sheet input[type=search]"), found = () => until("found", async () => /found/.test(await m.locator("#sheet .sopt b").innerText())), search = async (t) => { await box.fill(t); await m.clock.fastForward(500); await found(); }, kept = () => m.evaluate(() => pastSearches().join()), start = async () => { await m.evaluate(() => { closeSheet(); localStorage.removeItem("searches"); openSearch(""); }); await m.clock.fastForward(100); }, blur = () => box.evaluate((x) => x.blur());
  await start(); await search("alpha"); assert.equal(await kept(), "", "still typing"); await m.locator("#sheet .sres .sbtn").first().tap(); assert.equal(await kept(), "alpha", "a result was tapped");
  await start(); await search("alpha"); await blur(); assert.equal(await kept(), "alpha", "✓"); assert.ok(await m.locator("#sheet .sbox button").isVisible());
  await start(); await box.focus(); await search("alpha"); await m.locator("#sheet .cancel").tap(); assert.equal(await kept(), "alpha", "Close"); await start(); await box.focus(); await search("alpha"); await m.evaluate(() => document.getElementById("shade").click()); assert.equal(await kept(), "alpha", "beside it");
  await start(); await box.focus(); await search("alpha"); await box.fill(""); assert.equal(await kept(), "alpha", "emptied"); await search("budget"); await search("dana"); assert.equal(await kept(), "budget,alpha", "other words"); await m.evaluate(() => closeSheet()); assert.equal(await kept(), "dana,budget,alpha");
  await start(); await box.focus(); await search("bud"); await blur(); assert.equal(await kept(), "bud"); await box.focus(); await search("budget"); await blur(); assert.equal(await kept(), "budget", "no halves"); await m.evaluate(() => { closeSheet(); openSearch(""); }); await box.focus(); await search("budget !p1"); await blur(); assert.equal(await kept(), "budget !p1,budget", "an older one stays");
  await start(); await box.focus(); await box.fill("alpha"); await blur(); assert.equal(await kept(), ""); await m.clock.fastForward(500); await found(); await until("late results", async () => (await kept()) === "alpha");
  await m.locator("#sheet .sbox button").tap(); await m.locator("#sheet .spast .sx").tap(); await m.evaluate(() => closeSheet()); assert.equal(await kept(), "", "forgotten stays forgotten"); await m.evaluate(() => openSearch("alpha")); await found(); await m.evaluate(() => closeSheet()); assert.equal(await kept(), "", "a tapped tag isn't a search you typed"); assert.deepEqual(await w.writes(), []);
});
phone("Search numbers its results, and shows the rest of them 30 at a time", async ({ m, w }) => {
  const nums = () => m.evaluate(() => [...document.querySelectorAll("#sheet .hit")].map((x) => +x.dataset.n)), more = m.locator("#sheet .sres .more"), upTo = (n) => until(n + " listed", async () => (await nums()).length === n), search = async (t) => { await m.locator("#sheet input[type=search]").fill(t); await m.clock.fastForward(500); };
  await m.evaluate(() => openSearch("")); await search("entry"); await upTo(30); assert.equal(await more.innerText(), "Show 30 more");
  assert.equal(await m.locator("#sheet .hit").nth(6).evaluate((x) => getComputedStyle(x, "::before").content), '"7"');
  await m.locator("#sheet .sres").evaluate((x) => { x.scrollTop = 99999; }); const at = await m.locator("#sheet .sres").evaluate((x) => x.scrollTop);
  await m.route("**/search?*", (r) => r.fulfill({ status: 502, json: { error: "no luck" } })); await more.tap(); await m.locator("#sheet .sres", { hasText: "Couldn't search: no luck" }).waitFor(); assert.equal((await nums()).length, 30, "what was there stays"); assert.equal(await more.innerText(), "Show 30 more"); await m.unroute("**/search?*");
  await more.tap(); await upTo(60); assert.equal(await m.locator("#sheet .sres", { hasText: "Couldn't" }).count(), 0); assert.ok(await m.locator("#sheet .sres").evaluate((x) => x.scrollTop) >= at, "the list stays where it was"); assert.equal(await more.innerText(), "Show 4 more");
  await more.tap(); await upTo(64); assert.equal(await more.count(), 0); assert.deepEqual(await nums(), Array.from({ length: 64 }, (_, i) => i + 1));
  assert.equal(new Set(await m.locator("#sheet .hit > div:first-child").allInnerTexts()).size, 64, "each one once"); assert.equal(await m.locator("#sheet .sopt b").innerText(), "64 found");
  await search("entry 64"); await upTo(1); assert.deepEqual(await nums(), [1], "a new search starts at 1"); assert.equal(await more.count(), 0); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Long list", type: "bullets" }, ...Array.from({ length: 64 }, (_, i) => ({ in: "Long list", name: "Entry " + (i + 1) }))]);
phone("a tab out of an opened line reads its day again, and Past due and Upcoming are away while it is open", async ({ m, w }) => {
  await m.evaluate((id) => { inbox = { id, name: "Tray" }; draw(); }, (await w.line("Tray")).id); const extras = () => m.locator("#extras").isVisible(); assert.ok(await extras()); await m.locator("#list .gh", { hasText: "Alpha" }).first().waitFor(); await m.evaluate(() => zoomInto(bullets[sel].find((b) => b.name === "Alpha"))); await m.locator("#list .zbar").waitFor(); assert.equal(await extras(), false);
  await w.editElsewhere("Budget !p1 ~2h", { name: "Budget for May !p1" }); assert.equal(await m.locator("#list", { hasText: "Budget for May" }).count(), 0); await m.locator("#tabs [data-tab=week]").tap(); await m.locator("#list .card", { hasText: "Budget for May" }).waitFor(); assert.ok(await extras()); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Tray", type: "bullets" }]);
const HIDDEN = "wbenc1.M2pgBoaqKpNJrzTMvXv-U45tb2vVfH1Tthj3qWcLfSswT4jbw8lHLfWXmCYJaKcR";      // "4711", encrypted with "old pass"
phone("locking encryption leaves nothing readable in a sheet, and loses no typed text and no question", async ({ m, w }) => {
  const shows = () => m.locator("#sheet").innerText(), open = () => m.locator("#sheet").isVisible(), unlock = async () => { await m.evaluate(async (t) => { pass = "old pass"; passOk = true; decCache.set(t, await decryptToken(t, pass)); draw(); }, HIDDEN); };
  await unlock(); await m.evaluate(() => openSearch("")); await m.locator("#sheet input[type=search]").fill("door"); await m.clock.fastForward(500); await m.locator("#sheet .hit", { hasText: "4711" }).waitFor(); await m.evaluate(() => lockCrypto("Locked")); assert.equal(await open(), false); assert.ok(!(await m.locator("body").innerText()).includes("4711"));
  await unlock(); await m.evaluate(() => openSheet((s) => { head(s, "Door ⟦4711⟧"); const t = document.createElement("textarea"); t.value = "before"; s.append(t); })); await m.locator("#sheet textarea").fill("typed"); await m.evaluate(() => lockCrypto("Locked")); assert.equal(await m.locator("#sheet textarea").inputValue(), "typed"); assert.match(await shows(), /Door 🔒/); assert.ok(!(await shows()).includes("4711"));
  // a question about waiting changes stays; closed in any way, it is answered with "Not now"
  await unlock(); await m.evaluate(() => { window.said = null; askSend({ days: [], groups: true }).then((x) => { window.said = x; }); }); await m.evaluate(() => lockCrypto("Locked")); assert.match(await shows(), /Not now/); await m.evaluate(() => closeSheet()); await until("answered", async () => (await m.evaluate(() => window.said)) === false);
  await m.evaluate(() => { window.said = null; askGone({ t: "edit", name: "Mine" }).then((x) => { window.said = x; }); openSettings(); }); await until("answered", async () => (await m.evaluate(() => window.said)) === false); assert.ok(await open()); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: WED, name: "Door " + HIDDEN }]);
/* ---------- the Inbox, Pages, Checklists and opened lines without a connection ---------- */
const PLACES = [...SEED, { in: null, name: "Tray", type: "bullets" }, { in: "Tray", name: "Letter" }, { in: "Tray", name: "Errands", type: "bullets" }, { in: "Errands", name: "Stamps" }, { in: "Errands", name: "Near the station", type: "bullets" }, { in: null, name: "Papers", type: "bullets" }, { in: "Papers", name: "Page one", type: "bullets", note: "first text" }, { in: null, name: "Lists of mine", type: "bullets" }, { in: "Lists of mine", name: "Packing !list", type: "bullets" }, { in: "Packing !list", name: "Socks" }, { in: "Packing !list", name: "Hat", done: true }];
function places(name, fn) {
  phone(name, async (h) => {
    const { m, w } = h, id = async (n) => (await w.line(n)).id;
    await m.evaluate(([a, b, c]) => { for (const [k, x, n] of [["m.inbox", a, "Tray"], ["m.notesLoc", b, "Papers"], ["m.listsLoc", c, "Lists"]]) localStorage.setItem(k, JSON.stringify({ id: x, name: n })); localStorage.setItem("m.offline", "1"); }, [await id("Tray"), await id("Papers"), await id("Lists of mine")]);
    // the page itself comes from its saved copy (m-sw.js); a new page then has only what the phone kept
    const settled = async () => { await until("all read", () => m.evaluate(() => listsLoaded && extrasReady && !fillingWindow)); await m.clock.fastForward(2000); await m.evaluate(() => keptSave()); await sleep(200); };
    await m.reload(); await settled();
    const offline = async () => { await m.evaluate(() => navigator.serviceWorker.ready); await m.context().setOffline(true); await m.reload(); await m.locator("#tabs [data-tab=inbox]").waitFor(); await h.card("Budget").waitFor(); };
    const online = async () => { await m.context().setOffline(false); await m.evaluate(() => window.dispatchEvent(new Event("online"))); for (let i = 0; i < 4; i++) { await m.clock.fastForward(2000); await sleep(80); } };
    await fn({ ...h, id, settled, offline, online, tab: (n) => m.locator(`#tabs [data-tab=${n}]`).tap(), list: (text) => m.locator("#list", { hasText: text }).waitFor() });
  }, PLACES);
}
places("offline after a restart: the Inbox, Pages, Checklists and an opened line show their saved copy", async ({ m, w, id, offline, tab, list }) => {
  const near = await id("Near the station"); await offline();
  await tab("inbox"); await list("Letter"); await list("Stamps"); assert.match(await m.locator("#offNote").innerText(), /^Saved Feb 10/);
  await m.evaluate(() => zoomInto(allOf[inbox.id].find((n) => n.name === "Errands"))); await list("Near the station"); await list("Stamps");      // every line, not only the tasks
  await m.evaluate((x) => zoomInto({ id: x, name: "Near the station" }), near); await list("No saved copy on this phone yet"); assert.equal(await m.locator("#list", { hasText: "Nothing under this yet" }).count(), 0);
  await tab("notes"); await list("Page one"); await m.locator("#list .ncard").first().locator(".nbody").tap(); assert.equal(await m.locator("#noteText").inputValue(), "first text"); await m.locator("#noteBack").tap();
  await tab("lists"); await list("Packing"); await list("1/2"); assert.deepEqual(await w.writes(), []);
});
places("offline changes in the Inbox, a page and a checklist wait through a restart, and are sent once", async ({ m, w, offline, online, tab, list, stored }) => {
  await offline(); await tab("inbox"); await list("Letter"); await m.locator("#addin").fill("Thought of this"); await m.locator("#addin").press("Enter"); await list("Thought of this");
  await tab("notes"); await list("Page one"); await m.locator("#list .ncard").first().locator(".nbody").tap(); await m.locator("#noteText").fill("second text"); await m.clock.fastForward(1200); await until("kept", async () => m.evaluate(() => offQueue.length === 2)); await m.locator("#noteBack").tap();
  await tab("lists"); await list("Packing"); await m.evaluate(() => zoomInto(listsCache[0])); await m.locator("#list .card", { hasText: "Socks" }).locator("input[type=checkbox]").first().click(); await until("three", () => m.evaluate(() => offQueue.length === 3));
  await m.evaluate(() => persistLive()); await m.reload(); await m.locator("#tabs [data-tab=inbox]").waitFor(); await tab("inbox"); await list("Thought of this"); await tab("notes"); await list("second text"); await tab("lists"); await list("2/2"); assert.deepEqual(await w.writes(), []);
  await w.editElsewhere("Letter", { name: "Letter to Bo" });                    // another line of the same list: nothing to ask
  await online(); await stored("Tray", ["Letter to Bo", "Errands", "Thought of this"]); await until("the page", async () => (await w.line("Page one")).note === "second text"); await until("ticked", async () => (await w.line("Socks")).completed);
  assert.equal((await w.writes()).filter((x) => x.path === "/nodes").length, 1); assert.equal(await m.locator("#sheet").isVisible(), false); await tab("inbox"); await list("Letter to Bo");
});
places("an offline change to a page that was changed elsewhere asks first", async ({ m, w, offline, online, tab, list }) => {
  await offline(); await tab("notes"); await list("Page one"); await m.locator("#list .ncard").first().locator(".nbody").tap(); await m.locator("#noteText").fill("mine"); await m.clock.fastForward(1200); await until("kept", () => m.evaluate(() => offQueue.length === 1)); await m.locator("#noteBack").tap();
  await w.editElsewhere("Page one", { note: "theirs" }); await online(); await m.locator("#sheet", { hasText: "This line changed" }).waitFor(); assert.match(await m.locator("#sheet").innerText(), /“Page one” was changed/); assert.deepEqual(await w.writes(), []);
  await m.locator("#sheet button", { hasText: "Not now" }).tap(); assert.match(await m.locator("#offNote").innerText(), /1 change waiting. A line changed elsewhere/); await m.evaluate(() => loadWeek(true)); await m.locator("#offNote").tap(); await m.locator("#sheet", { hasText: "This line changed" }).waitFor();      // reading it again doesn't forget what the change was made on
  assert.equal((await w.line("Page one")).note, "theirs"); await m.locator("#sheet button", { hasText: "Send anyway" }).tap(); await until("sent", async () => (await w.line("Page one")).note === "mine");
});
places("a list made offline can be filled offline, and a line moved to the Inbox is in it", async ({ m, w, offline, online, tab, list, stored, menu, pick }) => {
  await offline(); await menu("Dana"); await pick("Move or copy to"); await pick("Tray"); await tab("inbox"); await list("Dana");
  await m.evaluate(async () => { const r = await call("POST", "/nodes", { parent_id: listsLoc.id, name: "Shop !list", layoutMode: "bullets", position: "bottom" }); await call("POST", "/nodes", { parent_id: r.item_id, name: "Milk", layoutMode: "todo", position: "bottom" }); zoomInto({ id: r.item_id, name: "Shop !list" }); }); await list("Milk");
  await online(); await stored("Shop !list", ["Milk"]); await stored("Tray", ["Letter", "Errands", "Call <b>Dana</b>"]); await list("Milk"); assert.equal(await m.evaluate(() => zoom[0].id.startsWith("off")), false);
});
places("a change made online is in the saved copy, and signing out leaves none", async ({ m, w, offline, tab, list }) => {
  await tab("inbox"); await list("Letter"); await m.evaluate(async () => { const n = allOf[inbox.id].find((x) => x.name === "Letter"); await call("POST", `/nodes/${n.id}`, { name: "Letter, signed" }); await keptSave(); }); await offline(); await tab("inbox"); await list("Letter, signed");
  await m.evaluate(async () => { clearTimeout(keptTimer); keptDirty.clear(); await idbDeleteDb(); }); await m.reload(); await m.locator("#tabs [data-tab=inbox]").waitFor(); await tab("inbox"); await list("No saved copy on this phone yet");      // as Sign out does
});

/* ---------- Copy text, and web addresses that open (1.6.43) ---------- */
const LONG = "https://example.com/reports/2027/february/summary-of-everything.html?id=42";
const COPY = [...PLACES, { in: WED, name: "Read " + LONG + ". Then #tidy @5pm !p2" }, { in: WED, name: 'See <a href="https://workflowy.com/help">the manual</a> (https://a.test/x_(y)) or javascript:alert(1)' }, { in: WED, name: "PIN " + HIDDEN }, { in: WED, name: "Mind the gap https://b.test/ !alld", type: "bullets" }, { in: "Packing !list", name: "Tickets https://c.test/t", type: "bullets" }, { in: "Papers", name: "Links page", type: "bullets", note: "Start\n[docs](https://d.test/docs) and https://e.test/one, end" }];
function copying(name, fn) {
  phone(name, async (h) => {
    const { m, w } = h, id = async (n) => (await w.line(n)).id;
    await m.evaluate(([a, b, c]) => { for (const [k, x, n] of [["m.inbox", a, "Tray"], ["m.notesLoc", b, "Papers"], ["m.listsLoc", c, "Lists"]]) localStorage.setItem(k, JSON.stringify({ id: x, name: n })); }, [await id("Tray"), await id("Papers"), await id("Lists of mine")]);
    await m.context().route(/\.test\/|example\.com|workflowy\.com/, (r) => r.fulfill({ body: "site" })); await m.reload(); await h.card("Budget").waitFor(); await until("all read", () => m.evaluate(() => listsLoaded && extrasReady));
    await m.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.copied = t; } } }));
    const copied = async (want) => { await until("Copied", () => m.evaluate(() => window.copied != null)); assert.equal(await m.evaluate(() => { const t = window.copied; window.copied = null; return t; }), want); };
    const opens = async (loc) => { const [p] = await Promise.all([m.context().waitForEvent("page"), loc.tap()]); await p.waitForURL(/^http/); const u = p.url(); await p.close(); return u; };
    await fn({ ...h, copied, opens, id, tab: (n) => m.locator(`#tabs [data-tab=${n}]`).tap(), sheet: () => m.locator("#sheet").innerText() });
    assert.deepEqual(await w.writes(), [], "nothing is written");
  }, COPY);
}
copying("Copy text gives the line as it reads, and is not there for locked text", async ({ m, menu, pick, copied, sheet }) => {
  await menu("Budget"); await pick("Copy text"); await copied("Budget"); assert.equal(await m.locator("#sheet").isVisible(), false);
  await menu("Read "); await pick("Copy text"); await copied("Read " + LONG + ". Then #tidy");
  await menu("PIN"); assert.doesNotMatch(await sheet(), /Copy text/); await m.evaluate(() => closeSheet());
  await m.locator("#list .nl", { hasText: "Mind the gap" }).tap({ position: { x: 5, y: 8 } }); await pick("Copy text"); await copied("Mind the gap https://b.test/");
});
copying("Copy with items: a checklist and a group; unlocked text copies without its brackets", async ({ m, tab, copied, pick, card, menu }) => {
  await m.evaluate((t) => { pass = "x"; passOk = true; decCache.set(t, "4711"); draw(); }, HIDDEN); await menu("PIN"); await pick("Copy text"); await copied("PIN 4711");
  await m.locator("#list .grp", { hasText: "Alpha" }).locator("[aria-label='Group options']").tap(); await m.locator("#sheet button:enabled", { hasText: "Copy with items" }).tap(); await copied("Alpha\n☐ Release notes");
  await tab("lists"); await m.locator("[aria-label='Checklist options']").first().tap(); await m.locator("#sheet button:enabled", { hasText: "Copy with items" }).tap(); await copied("Packing\n☐ Socks\n☑ Hat\n- Tickets https://c.test/t");
});
copying("without a clipboard (an http address) the older way of copying is used", async ({ m, menu, pick }) => {
  await m.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined }); document.addEventListener("copy", () => { window.old = document.activeElement.value; }); });
  await menu("Budget"); await m.locator("#sheet button", { hasText: "Copy text" }).tap(); await until("copied", () => m.evaluate(() => window.old === "Budget")); await m.locator("#toast", { hasText: /^Copied/ }).waitFor();
});
copying("a web address on a line opens the site, and the rest of the line its menu", async ({ m, card, opens }) => {
  const a = card("Read ").locator("a.wlink"); assert.equal(await a.count(), 1); assert.match(await a.textContent(), /^example\.com\/.*…$/); assert.equal(await opens(a), LONG); assert.equal(await m.locator("#sheet").isVisible(), false);
  assert.deepEqual(await card("See the manual").locator("a.wlink").evaluateAll((l) => l.map((x) => [x.textContent, x.getAttribute("href"), x.rel])), [["the manual", "https://workflowy.com/help", "noopener noreferrer"], ["a.test/x_(y)", "https://a.test/x_(y)", "noopener noreferrer"]]);
  assert.equal(await opens(m.locator("#list .nl a.wlink")), "https://b.test/"); await card("Read ").locator(".t").tap({ position: { x: 5, y: 8 } }); await m.locator("#sheet", { hasText: "Edit" }).waitFor();
});
copying("a page: Open link at the cursor, the list of links, and Copy page text", async ({ m, tab, pick, copied, opens }) => {
  await tab("notes"); await m.locator("#list .ncard", { hasText: "Links page" }).locator(".nbody").tap(); const text = m.locator("#noteText"), link = m.locator("#noteLink"), at = (word) => text.evaluate((t, x) => { t.focus(); const i = t.value.indexOf(x) + 2; t.setSelectionRange(i, i); }, word);
  await at("Start"); await until("no link", async () => !(await link.isVisible())); await at("https://e"); await link.waitFor(); assert.equal(await link.textContent(), "Open link ↗ e.test/one"); assert.equal(await opens(link), "https://e.test/one");
  await at("https://d"); await until("the other", async () => (await link.getAttribute("href")) === "https://d.test/docs"); await at("Start"); await until("away", async () => !(await link.isVisible()));
  await m.locator("#noteMenu").tap(); await pick("Links on this page"); assert.deepEqual(await m.locator("#sheet a").evaluateAll((l) => l.map((x) => x.href)), ["https://d.test/docs", "https://e.test/one"]); await m.evaluate(() => closeSheet());
  await m.locator("#noteMenu").tap(); await pick("Copy page text"); await copied("Start\n[docs](https://d.test/docs) and https://e.test/one, end");
});
phone("the tabs at the bottom stand apart from the cards and the page, in light and dark, and can be read", async ({ m }) => {
  await m.evaluate(() => { inbox = { id: "x", name: "Inbox" }; drawTabs(); });
  for (const colorScheme of ["light", "dark"]) {
    await m.emulateMedia({ colorScheme });
    const c = await m.evaluate(() => { const css = (x, p) => getComputedStyle(x)[p], bar = document.getElementById("tabs"); return { bar: css(bar, "backgroundColor"), line: css(bar, "borderTopColor"), card: css(document.querySelector("#list .card"), "backgroundColor"), page: css(document.body, "backgroundColor"), words: css(bar.querySelector("button:not(.on)"), "color"), on: css(bar.querySelector(".on"), "color") }; });
    const lum = (s) => { const [r, g, b] = s.match(/\d+/g).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const k of ["card", "page"]) assert.ok(c.bar !== c[k] && ratio(c.line, c[k]) >= 1.6, `${colorScheme}: the line above the tabs against the ${k}: ${ratio(c.line, c[k]).toFixed(2)}`);
    for (const k of ["words", "on"]) assert.ok(ratio(c.bar, c[k]) >= 4.5, `${colorScheme} ${k}: ${ratio(c.bar, c[k]).toFixed(2)}`);
  }
});
