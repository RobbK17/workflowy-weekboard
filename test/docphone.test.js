/* Document view on the phone page: turned on from the desktop's settings, then folding, editing, moving and deleting by touch. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, sleep, WED } = require("./lib/board.js");
const SEED = [{ in: WED, name: "Budget" }, { in: WED, name: "Plan", type: "bullets" }, { in: "Plan", name: "First <b>big</b> step", type: "bullets" }, { in: "First <b>big</b> step", name: "Inside", type: "bullets" },
  { in: "Plan", name: "Buy wood" }, { in: "Plan", name: "Paint", type: "bullets" }];
// a tap selects a line, the second one edits it; while another line is being edited, one is enough
const twice = async (l) => { const typing = await l.page().locator(".dved").count(); await l.tap(); if (!typing) await l.tap(); };
function doc(name, fn, seed = SEED) {
  board("Phone Document view: " + name, seed, async (t) => {
    await t.w.api("POST", "/docview/settings", { enabled: true, onPhone: true });
    const m = await t.phone(), list = m.locator("#dvPhone .dvlist"), text = () => m.evaluate(() => [...document.querySelectorAll("#dvPhone .dvr")].map((r) => { const b = r.querySelector("textarea"), d = Math.round(parseFloat(r.style.getPropertyValue("--d")) || 0); return "-".repeat(d) + (b ? "|" + b.value : r.querySelector(".dvt").textContent); }));
    const line = (s) => list.locator(".dvr", { hasText: s }).first(), key = (label) => m.locator("#dvPhone .dvbar").getByLabel(label, { exact: true }).tap(), shows = (want) => until(JSON.stringify(want), async () => { const got = await text(); if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(JSON.stringify(got)); return true; });
    await m.locator("#list .gh, #list .card", { hasText: "Plan" }).first().waitFor();
    const h = { ...t, m, line, key, shows, text, list, saved: () => until("saved", async () => !/Saving/.test(await m.locator("#dvPhone header small").innerText())),
      tap: (s) => twice(line(s).locator(".dvt")), fold: (s) => line(s).locator("button.dvf").tap(), sheet: (s) => m.locator("#sheet button", { hasText: s }).first().tap(), answer: (s) => m.locator(".dvask button", { hasText: s }).tap() };
    h.open = async () => { await until("the menu item", async () => { await m.locator("#menu").tap(); if (await m.locator("#sheet button", { hasText: "Document view" }).count()) return true; await m.evaluate(() => closeSheet()); return false; });
      await h.sheet("Document view"); await m.locator("#sheet .dvfind").fill("Plan"); await m.clock.fastForward(400); await m.locator("#sheet .dvhits button", { hasText: "Plan" }).first().tap(); await shows(["First big step", "Buy wood", "Paint"]); };
    await fn(h);
  });
}
board("Phone Document view: off until it is ticked, and gone when Document view is off", SEED, async ({ w, p, phone }) => {
  const items = async () => { const m = await phone(); await sleep(400); await m.locator("#menu").tap(); const n = await m.locator("#sheet button", { hasText: "Document view" }).count(); await m.context().close(); return n; };
  assert.equal(await items(), 0); await w.api("POST", "/docview/settings", { enabled: true }); assert.equal(await items(), 0); await w.api("POST", "/docview/settings", { onPhone: true }); assert.equal(await items(), 1);
  await w.api("POST", "/docview/settings", { enabled: false }); assert.equal(await items(), 0);
  await p.reload(); await until("the setting", () => p.evaluate(() => { const c = document.getElementById("olOptPhone"); return c && c.checked && c.disabled; }));      // on the desktop: ticked, but greyed while Document view is off
  assert.equal((await w.api("POST", "/docview/settings", { onPhone: "yes" })).status, 400);
});
doc("reading writes nothing; folding is remembered; the way back", async ({ w, m, open, fold, shows }) => {
  await open(); await fold("First"); await shows(["First big step", "-Inside", "Buy wood", "Paint"]);
  await m.locator("#dvPhone header").getByLabel("Back").tap(); assert.equal(await m.locator("#dvPhone").isVisible(), false);
  await m.locator("#menu").tap(); await m.locator("#sheet button", { hasText: "Document view" }).tap(); await shows(["First big step", "-Inside", "Buy wood", "Paint"]); assert.deepEqual(await w.writes(), []);
});
doc("from a group's menu, and deeper into a line and back", async ({ m, line, sheet, shows }) => {
  await m.evaluate(() => openGroupMenu(bullets[sel].find((b) => b.name === "Plan"))); await sheet("Open as document"); await shows(["First big step", "Buy wood", "Paint"]);
  await line("First").locator(".dvmore").tap(); await sheet("Open as document"); await shows(["Inside"]); await m.locator("#dvPhone header").getByLabel("Back").tap(); await shows(["First big step", "Buy wood", "Paint"]);
});
doc("editing keeps the formatting, and Enter goes on to a new line", async ({ w, m, open, tap, shows, stored, saved }) => {
  await open(); await tap("First"); await m.keyboard.press("End"); await m.keyboard.type(" today"); await m.keyboard.press("Enter"); await m.keyboard.type("Second"); await m.keyboard.press("Enter"); await m.keyboard.press("Enter");
  await shows(["First big step today", "Second", "Buy wood", "Paint"]); await saved(); await stored("Plan", ["First <b>big</b> step today", "Second", "Buy wood", "Paint"]); assert.equal((await w.writes()).length, 2);
});
doc("the bar moves the line while you type, and the text box is never replaced", async ({ m, open, tap, key, shows, stored, saved }) => {
  await open(); await tap("Buy wood"); await m.evaluate(() => { window.box = document.querySelector("#dvPhone textarea"); window.blurs = 0; window.box.addEventListener("blur", () => window.blurs++); });
  await key("Under the line above"); await shows(["First big step", "-Inside", "-|Buy wood", "Paint"]); await key("Move up"); await shows(["First big step", "-|Buy wood", "-Inside", "Paint"]);
  await m.keyboard.type("!"); await key("Out one level"); await shows(["First big step", "-Inside", "|Buy wood!", "Paint"]); await key("Move down"); await shows(["First big step", "-Inside", "Paint", "|Buy wood!"]);
  assert.deepEqual(await m.evaluate(() => [window.box === document.activeElement, window.blurs]), [true, 0]); await key("Done"); await saved(); await stored("Plan", ["First <b>big</b> step", "Paint", "Buy wood!"]);
});
doc("a new line goes under the one above before it has text; an empty one leaves nothing", async ({ w, m, open, key, shows, stored, saved, list }) => {
  await open(); await list.locator(".dvadd").tap(); await key("Under the line above"); await shows(["First big step", "Buy wood", "Paint", "-|"]); await m.keyboard.type("[ ] Brush"); await key("Done"); await saved(); await stored("Paint", ["Brush"]);
  assert.equal((await w.line("Brush")).data.layoutMode, "todo"); const n = (await w.writes()).length; await list.locator(".dvadd").tap(); await key("Done"); await sleep(200); assert.equal((await w.writes()).length, n);
});
doc("completing, hiding completed lines, and Undo", async ({ w, m, open, line, sheet, shows, saved }) => {
  await open(); await line("Buy wood").locator(".dvck").tap(); await until("done", async () => (await w.line("Buy wood")).completed); await m.locator("#dvPhone header").getByLabel("Document menu").tap(); await sheet("Hide completed"); await shows(["First big step", "Paint"]);
  await m.locator("#dvPhone header").getByLabel("Undo").tap(); await shows(["First big step", "Buy wood", "Paint"]); await saved(); assert.ok(!(await w.line("Buy wood")).completed);
});
doc("deleting asks, says how much is inside, and Undo builds it again", async ({ m, open, line, sheet, answer, shows, stored }) => {
  await open(); await line("First").locator(".dvmore").tap(); await sheet("Delete"); await m.locator(".dvask", { hasText: "1 line inside" }).waitFor(); await answer("Cancel"); await shows(["First big step", "Buy wood", "Paint"]);
  await line("First").locator(".dvmore").tap(); await sheet("Delete"); await answer("Delete"); await stored("Plan", ["Buy wood", "Paint"]); await m.locator("#dvPhone header").getByLabel("Undo").tap(); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint"]); await stored("First <b>big</b> step", ["Inside"]);
});
doc("notes: added, and kept when they were changed elsewhere", async ({ w, m, open, line, sheet, answer, saved }) => {
  const box = m.locator("#dvPhone .dvnote textarea"), save = m.locator("#dvPhone .dvnote button", { hasText: "Save" });
  await open(); await line("Paint").locator(".dvmore").tap(); await sheet("Add a note"); await box.fill("Two coats\n5 < 6"); await save.tap(); await saved(); await until("the note", async () => (await w.line("Paint")).note === "Two coats\n5 &lt; 6");
  await line("Paint").locator(".dvn").tap(); await box.fill("Three coats"); await w.editElsewhere("Paint", { note: "Blue paint" }); await save.tap(); await answer("Keep what is in WorkFlowy"); await line("Blue paint").waitFor(); assert.equal((await w.line("Paint")).note, "Blue paint");
});
doc("a line changed elsewhere isn't overwritten without asking", async ({ w, m, open, tap, key, answer, stored, shows }) => {
  await open(); await tap("Paint"); await m.keyboard.press("End"); await m.keyboard.type(" red"); await w.editElsewhere("Paint", { name: "Paint blue" }); await key("Done"); await m.locator(".dvask", { hasText: "Paint blue" }).waitFor(); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint blue"]);
  await answer("Use mine"); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint red"]); await shows(["First big step", "Buy wood", "Paint red"]);
});
doc("a save that fails gives your text back, and nothing is kept for later", async ({ w, m, open, tap, key, answer }) => {
  await m.evaluate(() => localStorage.setItem("m.offline", "1")); await open(); await tap("Paint"); await m.keyboard.press("End"); await m.keyboard.type(" red"); await m.context().setOffline(true); await key("Done");
  await m.locator(".dvask .dvlost").waitFor(); assert.equal(await m.locator(".dvask .dvlost").inputValue(), "Paint red"); await answer("Close"); assert.equal(await m.evaluate(() => offQueue.length), 0); await m.context().setOffline(false); assert.deepEqual(await w.writes(), []);
});
doc("hold and drag: the place by up and down, the level by left and right", async ({ m, open, line, shows, stored, saved, fold }) => {
  await open(); await fold("First"); await shows(["First big step", "-Inside", "Buy wood", "Paint"]); const c = await m.context().newCDPSession(m), mid = async (s) => { const b = await line(s).boundingBox(); return { x: b.x + 150, y: b.y + b.height / 2, h: b.height }; };
  const drag = async (from, dx, y) => { const a = await mid(from), at = (type, x, yy) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: yy }] }); await at("touchStart", a.x, a.y); await m.clock.runFor(600); await m.locator(".dvdrop").waitFor(); for (let i = 1; i <= 4; i++) await at("touchMove", a.x + (dx * i) / 4, a.y + ((y - a.y) * i) / 4); await at("touchEnd"); };
  let to = await mid("Inside"); await drag("Paint", 24, to.y + to.h / 2 + 4); await shows(["First big step", "-Inside", "-Paint", "Buy wood"]); await saved(); await stored("First <b>big</b> step", ["Inside", "Paint"]);
  await m.clock.runFor(500); to = await mid("First"); await drag("Paint", -40, to.y - 10); await shows(["Paint", "First big step", "-Inside", "Buy wood"]); await saved(); await stored("Plan", ["Paint", "First <b>big</b> step", "Buy wood"]);
});
doc("the day behind it shows what you changed", async ({ m, open, tap, key }) => {
  await open(); await tap("Buy wood"); await m.keyboard.press("End"); await m.keyboard.type(" and glue"); await key("Done"); await m.locator("#dvPhone header").getByLabel("Back").tap(); await m.locator("#list").getByText("Buy wood and glue").waitFor();
});
doc("tables and encrypted text are shown, not edited", async ({ w, m, fold, tap, line, text }) => {
  await m.locator("#menu").tap(); await m.evaluate(() => closeSheet()); await m.evaluate(async () => window.wbOutline.phone.open((bullets[sel].find((b) => b.name === "Plan")).id)); await line("Prices").waitFor(); await fold("Prices"); await m.locator(".dvgrid td", { hasText: "Oak" }).waitFor(); assert.deepEqual(await m.locator(".dvgrid tr").evaluateAll((l) => l.map((r) => [...r.children].map((c) => c.textContent))), [["Wood", "Cost"], ["Oak", "40"]]);
  await tap("🔒"); await m.locator("#sheet", { hasText: "Unlock encryption" }).waitFor(); await m.evaluate(() => closeSheet()); assert.equal(await m.locator("#dvPhone textarea").count(), 0); assert.ok(!(await text()).join().includes("wbenc1")); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: "Plan", name: "Prices", type: "table" }, { in: "Prices", name: "row 0", type: "bullets" }, { in: "row 0", name: "Wood" }, { in: "row 0", name: "Cost" }, { in: "Prices", name: "row 1", type: "bullets" }, { in: "row 1", name: "Oak" }, { in: "row 1", name: "40" }, { in: "Plan", name: "wbenc1." + "A".repeat(70), type: "bullets" }]);
const LONG = [...SEED, ...Array.from({ length: 30 }, (_, i) => [{ in: "Plan", name: "Part " + i, type: "bullets" }, { in: "Part " + i, name: "Words of part " + i + ". ".repeat(3) + "More to read here.", type: "bullets" }, { in: "Part " + i, name: "Task of " + i }]).flat()];
const page = (m) => m.evaluate(() => [...document.querySelectorAll("#dvPhone .dvsheet")].map((s) => [...s.querySelectorAll(".dvb")].map((b) => (b.classList.contains("dvh") ? "# " : "") + b.querySelector(".dvt").textContent)));
const writer = async ({ m, open }) => { await open(); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); };
const opened = async (m) => { await m.evaluate(() => window.wbOutline.phone.open(bullets[sel].find((b) => b.name === "Plan").id)); await m.locator("#dvPhone .dvr").first().waitFor(); };
doc("Writer: headings, sheets, ticking, and reading writes nothing", async (h) => {
  const { m, w, saved } = h; await writer(h); await until("the page", async () => JSON.stringify(await page(m)) === JSON.stringify([["# First big step", "Inside"], ["Buy wood", "Paint"]])); assert.deepEqual(await w.writes(), []);
  await m.locator(".dvb", { hasText: "Buy wood" }).locator(".dvck").tap(); await until("done", async () => (await w.line("Buy wood")).completed); await saved(); assert.equal((await w.writes()).length, 1); assert.ok(await m.locator(".dvsheet").count());
  await m.locator("#dvPhone header").getByLabel("Document menu").tap(); assert.equal(await m.locator("#sheet button", { hasText: "all branches" }).count(), 0); await h.sheet("Hide completed"); assert.deepEqual(await page(m), [["# First big step", "Inside"], ["Paint"]]);
});
const typing = (m) => m.evaluate(() => [...document.querySelectorAll("#dvPhone .dvsheet")].map((s) => [...s.children].map((b) => { const t = b.querySelector("textarea"), h = b.classList.contains("dvh") ? "# " : ""; return t ? h + "|" + t.value : h + (b.querySelector(".dvt") || b).textContent; })));
const reads = (m, want) => until(JSON.stringify(want), async () => { const got = await typing(m); if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(JSON.stringify(got)); return true; });
doc("Writer: a tap makes the line a text box right there; formatting is kept", async (h) => {
  const { m, stored, key, saved } = h; await writer(h); await twice(m.locator(".dvb", { hasText: "First" }).locator(".dvt")); await reads(m, [["# |First big step", "Inside"], ["Buy wood", "Paint"]]); assert.ok(await m.evaluate(() => document.activeElement.classList.contains("dvta")));
  await m.keyboard.press("End"); await m.keyboard.type(" now"); await twice(m.locator(".dvb", { hasText: "Paint" }).locator(".dvt")); await reads(m, [["# First big step now", "Inside"], ["Buy wood", "|Paint"]]); await m.keyboard.press("End"); await m.keyboard.type("ing"); await key("Done");
  await reads(m, [["# First big step now", "Inside"], ["Buy wood", "Painting"]]); await saved(); await stored("Plan", ["First <b>big</b> step now", "Buy wood", "Painting"]);
});
doc("Writer: Enter adds a paragraph and never splits; after a heading it is the first one under it", async (h) => {
  const { m, stored, key, saved, w } = h; await writer(h); await twice(m.locator(".dvb", { hasText: "Inside" }).locator(".dvt")); await m.keyboard.press("Home"); await m.keyboard.press("Enter"); await reads(m, [["# First big step", "Inside", "|"], ["Buy wood", "Paint"]]);
  await m.keyboard.type("Second"); await m.keyboard.press("Enter"); await m.keyboard.press("Backspace"); await reads(m, [["# First big step", "Inside", "|Second"], ["Buy wood", "Paint"]]); await m.keyboard.press("Home"); await m.keyboard.press("Backspace"); await key("Done"); await saved(); await stored("First <b>big</b> step", ["Inside", "Second"]);
  await twice(m.locator(".dvb", { hasText: "First" }).locator(".dvt")); await m.keyboard.press("Enter"); await m.keyboard.type("Opening"); await key("Done"); await saved(); await stored("First <b>big</b> step", ["Opening", "Inside", "Second"]);
  await m.locator(".dvadd").tap(); await reads(m, [["# First big step", "Opening", "Inside", "Second"], ["Buy wood", "Paint", "|"]]); await m.keyboard.type("Last"); await key("Done"); await saved(); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint", "Last"]); assert.equal((await w.writes()).length, 3);
});
doc("Writer: the bar moves the paragraph, also to another card, without closing the keyboard", async (h) => {
  const { m, stored, key, saved } = h; await writer(h); await twice(m.locator(".dvb", { hasText: "Buy wood" }).locator(".dvt")); await m.evaluate(() => { window.box = document.querySelector("#dvPhone textarea"); window.blurs = 0; window.box.addEventListener("blur", () => window.blurs++); });
  await key("Move down"); await reads(m, [["# First big step", "Inside"], ["Paint", "|Buy wood"]]); await key("Move up"); await key("Under the line above"); await reads(m, [["# First big step", "Inside", "|Buy wood"], ["Paint"]]); await key("Move up"); await reads(m, [["# First big step", "|Buy wood", "Inside"], ["Paint"]]);
  assert.deepEqual(await m.evaluate(() => [window.box === document.activeElement, window.blurs]), [true, 0]); await key("Out one level"); await reads(m, [["# First big step", "Inside"], ["|Buy wood", "Paint"]]); await key("Done"); await saved(); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint"]);
});
doc("Writer: a line changed elsewhere asks first, and a failed save gives the text back", async (h) => {
  const { m, w, key, answer, stored } = h; await writer(h); await twice(m.locator(".dvb", { hasText: "Paint" }).locator(".dvt")); await m.keyboard.press("End"); await m.keyboard.type(" red"); await w.editElsewhere("Paint", { name: "Paint blue" }); await key("Done"); await answer("Keep what is in WorkFlowy"); await m.locator(".dvb", { hasText: "Paint blue" }).waitFor(); await stored("Plan", ["First <b>big</b> step", "Buy wood", "Paint blue"]);
  await twice(m.locator(".dvb", { hasText: "Buy wood" }).locator(".dvt")); await m.keyboard.press("End"); await m.keyboard.type(" soon"); await m.context().setOffline(true); await key("Done"); await m.locator(".dvask .dvlost").waitFor(); assert.equal(await m.locator(".dvask .dvlost").inputValue(), "Buy wood soon"); await answer("Close"); await m.context().setOffline(false);
});
doc("Writer: a line far down stays where it is on the screen when it is tapped", async (h) => {
  const { m, key } = h; await opened(m); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); const b = m.locator(".dvb", { hasText: "Words of part 20" }); await b.scrollIntoViewIfNeeded(); await sleep(200); const y = (await b.boundingBox()).y; await twice(b.locator(".dvt")); await m.locator(".dved").waitFor(); const y2 = (await m.locator(".dved").boundingBox()).y; assert.ok(Math.abs(y - y2) < 60, y + " " + y2);
  await key("Done"); await m.evaluate(() => { document.querySelector(".dvlist").scrollTop = 0; }); const t = async (s) => (await m.locator(s).boundingBox()).y, was = await t(".dvb:has-text(\"First\") .dvt"); await twice(m.locator(".dvb", { hasText: "First" }).locator(".dvt")); assert.ok(Math.abs((await t(".dvta")) - was) < 2);      // the words don't move at all
}, LONG);
doc("Writer: jump to a heading, and the place is kept between the views", async (h) => {
  const { m } = h; await opened(m); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvb", { hasText: "Task of 29" }).waitFor(); const top = (sel) => m.evaluate((sel) => { const l = document.querySelector("#dvPhone .dvlist").getBoundingClientRect().top, e = [...document.querySelectorAll("#dvPhone " + sel)].find((x) => x.getBoundingClientRect().bottom > l + 13); return e.querySelector(".dvt").textContent; }, sel);
  await m.locator(".dvjump").tap(); await m.locator("#sheet .dvfind").fill("part 2"); assert.equal(await m.locator("#sheet .dvgo").count(), 11); await m.locator("#sheet .dvgo", { hasText: "Part 21" }).tap(); await until("Part 21", async () => (await top(".dvb")) === "Part 21");
  await m.locator(".dvb", { hasText: "Task of 21" }).locator(".dvck").tap(); await h.saved(); assert.equal(await top(".dvb"), "Part 21"); await m.locator(".dvseg button", { hasText: "Outline" }).tap(); assert.ok(await m.evaluate(() => { const l = document.querySelector("#dvPhone .dvlist").getBoundingClientRect(), b = [...document.querySelectorAll("#dvPhone .dvr")].find((x) => /Part 21/.test(x.textContent)).getBoundingClientRect(); return b.top >= l.top && b.bottom <= l.bottom; }));
  await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await until("back", async () => (await top(".dvb")) === "Part 21"); await m.locator("#dvPhone header").getByLabel("Back").tap(); await m.locator("#menu").tap(); await h.sheet("Document view"); await m.locator(".dvsheet").first().waitFor();
}, LONG);
doc("Writer: a part that can't be read says so and can be tried again", async (h) => {
  const { m } = h; await opened(m); let bad = true; await m.route("**/docview/children?*", (r) => (bad && !/refresh/.test(r.request().url()) ? r.fulfill({ status: 502, json: { error: "no" } }) : r.continue())); await m.evaluate(() => { for (const c of window.wbOutline.store.peek(bullets[sel].find((b) => b.name === "Plan").id).children) window.wbOutline.store.drop(c.id); });
  await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvstub").waitFor(); bad = false; await m.locator(".dvstub").tap(); await m.locator(".dvb", { hasText: "Inside" }).waitFor();
});
const current = (m) => m.evaluate(() => { const l = document.querySelector("#dvPhone .dvlist").getBoundingClientRect(), c = [...document.querySelectorAll("#dvPhone .dvcur")]; return c.map((x) => { const b = x.getBoundingClientRect(); return x.querySelector(".dvt").textContent + (b.top >= l.top - 1 && b.top < l.bottom ? "" : " (off the screen)"); }); });
doc("the line you were on stays marked, and is the same one in the other view", async (h) => {
  const { m, tap, key, line, shows, open } = h; await open(); assert.deepEqual(await current(m), []); await tap("Paint"); await key("Done"); assert.deepEqual(await current(m), ["Paint"]);
  await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await until("Paint in Writer", async () => (await current(m)).join() === "Paint"); await twice(m.locator(".dvb", { hasText: "Inside" }).locator(".dvt")); await key("Done"); assert.deepEqual(await current(m), ["Inside"]);
  await m.locator(".dvseg button", { hasText: "Outline" }).tap(); await shows(["First big step", "-Inside", "Buy wood", "Paint"]); assert.deepEqual(await current(m), ["Inside"]);      // its folded parent is opened
  await line("Buy wood").locator(".dvck").tap(); assert.deepEqual(await current(m), ["Buy wood"]); await m.locator(".dvadd").tap(); await m.keyboard.type("New one"); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await until("the new line", async () => (await current(m)).join() === "New one"); await h.saved(); assert.deepEqual(await current(m), ["New one"]);      // also once WorkFlowy gave it its id
});
doc("a long document: the marked line is on the screen after switching, both ways", async (h) => {
  const { m, line, key } = h; await opened(m); await twice(line("Part 7").locator(".dvt")); await key("Done"); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvb", { hasText: "Task of 29" }).waitFor(); await sleep(400); assert.deepEqual(await current(m), ["Part 7"]);
  await m.locator(".dvjump").tap(); await m.locator("#sheet .dvgo", { hasText: "Part 25" }).tap(); await until("Part 25", async () => (await current(m)).join() === "Part 25"); await twice(m.locator(".dvb", { hasText: "Words of part 25" }).locator(".dvt")); await key("Done"); await m.locator(".dvseg button", { hasText: "Outline" }).tap(); await sleep(200); assert.match((await current(m)).join(), /^Words of part 25[^(]*$/);
}, LONG);
doc("a tap selects a line without the keyboard, the bar works on it, and a second tap edits it", async (h) => {
  const { m, w, line, key, shows, saved, open, fold } = h, bar = m.locator("#dvPhone .dvbar"), once = (s) => line(s).locator(".dvt").tap(), typing = () => m.locator("#dvPhone textarea").count();
  await open(); assert.equal(await bar.isVisible(), false); await once("Paint"); assert.deepEqual([await current(m), await typing(), await bar.isVisible()], [["Paint"], 0, true]); await once("Buy wood"); assert.deepEqual([await current(m), await typing()], [["Buy wood"], 0]); assert.deepEqual(await w.writes(), []);
  await key("Move down"); await shows(["First big step", "Paint", "Buy wood"]); await key("Under the line above"); await shows(["First big step", "Paint", "-Buy wood"]); await key("Out one level"); await shows(["First big step", "Paint", "Buy wood"]); await key("Task, or complete it"); await saved(); assert.ok((await w.line("Buy wood")).completed); assert.deepEqual([await current(m), await typing()], [["Buy wood"], 0]);
  await once("Buy wood"); assert.equal(await typing(), 1); await key("Done"); assert.deepEqual([await typing(), await bar.isVisible()], [0, true]); await key("Edit the text"); assert.ok(await m.evaluate(() => document.activeElement.classList.contains("dvta"))); await key("Done"); await key("Unselect"); assert.deepEqual([await current(m), await bar.isVisible()], [[], false]);
  await once("Paint"); await fold("First"); assert.equal(await bar.isVisible(), false); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvb", { hasText: "Inside" }).locator(".dvt").tap(); assert.deepEqual([await current(m), await typing(), await bar.isVisible()], [["Inside"], 0, true]); await m.locator(".dvb", { hasText: "Inside" }).locator(".dvt").tap(); assert.equal(await typing(), 1);
});
doc("the menu shows when every branch is open or closed already", async (h) => {
  const { m, open, fold, line } = h, state = async () => { await m.locator("#dvPhone header").getByLabel("Document menu").tap(); const l = await m.locator("#sheet button", { hasText: /all branches/ }).evaluateAll((x) => x.map((b) => (/✓/.test(b.textContent) ? "✓" : "") + (b.disabled ? "off" : "on"))); await m.evaluate(() => closeSheet()); return l; };      // [unfold, fold]
  await open(); assert.deepEqual(await state(), ["on", "✓off"]); await fold("First"); assert.deepEqual(await state(), ["✓off", "on"]); await fold("First"); await m.locator("#dvPhone header").getByLabel("Document menu").tap(); await h.sheet("Open all branches"); await line("Inside").waitFor(); assert.deepEqual(await state(), ["✓off", "on"]);
  await m.locator("#dvPhone header").getByLabel("Document menu").tap(); await h.sheet(/^▸ Close all branches/); assert.deepEqual(await state(), ["on", "✓off"]); await fold("First"); await line("Inside").locator(".dvmore").tap(); await h.sheet("Open as document"); await m.locator(".empty").waitFor(); assert.deepEqual(await state(), []);      // nothing to fold here
});
doc("where you are: every level down to the line, to go to one of them", async (h) => {
  const { m, w, open, line, fold, shows, sheet } = h, where = m.locator("#dvPhone .dvwhere"), list = () => m.locator("#sheet .dvgo").evaluateAll((l) => l.map((b) => "-".repeat(Number(b.style.getPropertyValue("--d"))) + b.textContent + (b.classList.contains("now") ? " *" : "")));
  await open(); const above = await where.innerText(); assert.match(above, /^Home › .*Plan$/); await where.tap(); const first = await list(); assert.equal(first[0], "Home"); assert.equal(first[first.length - 1], "Plan *"); await m.evaluate(() => closeSheet());
  await fold("First"); await line("Inside").locator(".dvt").tap(); await until("the parents", async () => /› Plan › First big step › Inside$/.test(await where.innerText())); await where.tap(); assert.deepEqual((await list()).slice(-3), ["Plan", "-First big step", "--Inside *"]); await sheet("First big step"); assert.deepEqual(await current(m), ["First big step"]); assert.equal(await m.locator("#dvPhone textarea").count(), 0);
  await where.tap(); await m.locator("#sheet .dvgo", { hasText: /^Plan$/ }).tap(); assert.deepEqual(await current(m), []); assert.equal(await where.innerText(), above);
  await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvb", { hasText: "Inside" }).locator(".dvt").tap(); await where.tap(); await sheet("First big step"); assert.deepEqual(await current(m), ["First big step"]); await m.locator(".dvseg button", { hasText: "Outline" }).tap();
  await where.tap(); await m.locator("#sheet .dvgo", { hasText: "Home" }).tap(); await until("Home", async () => (await m.locator("#dvPhone .dvtitle").innerText()).startsWith("Home")); await until("just Home", async () => (await where.innerText()) === "Home"); await where.tap(); assert.ok(!(await m.locator("#sheet", { hasText: "Above this document" }).count())); await m.evaluate(() => closeSheet()); await m.locator("#dvPhone header").getByLabel("Back").tap(); await shows(["First big step", "-Inside", "Buy wood", "Paint"]);
  await m.locator("#dvPhone .dvpick").tap(); await m.locator("#sheet .dvfind").waitFor(); assert.deepEqual(await w.writes(), []);      // the name still chooses a document
});
doc("a path that doesn't fit loses its middle, not Home or the line you are on", async (h) => {
  const { m, open, fold, line } = h, small = m.locator("#dvPhone .dvwhere small"); await open(); await fold("First"); await fold("A rather long"); await line("The last one").locator(".dvt").tap();
  await until("the short path", async () => /^Home › … › .*The last one$/.test(await small.innerText())); assert.ok(await small.evaluate((x) => x.scrollWidth <= x.clientWidth)); await m.locator("#dvPhone .dvwhere").tap(); assert.equal(await m.locator("#sheet .dvgo", { hasText: "First big step" }).count(), 1);
}, [...SEED, { in: "First <b>big</b> step", name: "A rather long name for a line in the middle", type: "bullets" }, { in: "A rather long name for a line in the middle", name: "The last one", type: "bullets" }]);
// "4711" and "secret", encrypted with "old pass"; "x" with another one (the same as in addons.test.js)
const PIN = "wbenc1.M2pgBoaqKpNJrzTMvXv-U45tb2vVfH1Tthj3qWcLfSswT4jbw8lHLfWXmCYJaKcR", DOOR = "wbenc1.-dXmGwErxMyN6OgtaLkuyTIa4PlGQjmmRHi8cy5oq1P47F3--bR-Giv1QTDzM_Hckwc", ELSE = "wbenc1.sRbiFkQY_dQIqjsE_0SH36uUFrTOnczuJ_aO55IVo18Ytp0FhKy4WZrBxQcS";
const SECRET = [...SEED, { in: "Plan", name: "Code " + PIN, type: "bullets" }, { in: "Plan", name: "Safe", type: "bullets", note: "Behind the door: " + DOOR + " ok" }];
const unlocking = async (h) => {
  const { m, line } = h; await m.locator("#menu").tap(); await m.evaluate(() => closeSheet()); await opened(m); await line("Code").waitFor();
  h.readable = () => m.evaluate(() => { const t = document.getElementById("dvPhone").textContent + document.getElementById("sheet").textContent + document.getElementById("noteText").value; return ["4711", "secret"].filter((w) => t.includes(w)); });
  h.unlock = async (p) => { await m.locator("#dvPhone header").getByLabel("Document menu").tap(); await h.sheet("Unlock encryption"); await m.locator("#sheet input[type=password]").fill(p); await m.locator("#sheet .go").tap(); };
  h.lock = async () => { await m.locator("#dvPhone header").getByLabel("Document menu").tap(); await h.sheet("Lock encryption"); };
};
doc("encrypted text: Unlock shows it in both views, Lock takes it away, and it is never stored", async (h) => {
  const { m, w, line } = h; await unlocking(h); assert.deepEqual(await h.readable(), []); await h.unlock("wrong"); await m.locator("#sheet", { hasText: "doesn't open" }).waitFor(); assert.deepEqual(await h.readable(), []); await m.evaluate(() => closeSheet());
  await h.unlock("old pass"); await until("readable", async () => (await h.readable()).length === 2); assert.match(await line("Code").innerText(), /Code ⟦4711⟧/); await m.locator(".dvseg button", { hasText: "Writer" }).tap(); await m.locator(".dvb", { hasText: "⟦secret⟧" }).waitFor();
  await m.locator(".dvseg button", { hasText: "Outline" }).tap(); await line("Code").locator(".dvmore").tap(); await h.sheet("Open as document"); await until("open", async () => /⟦4711⟧/.test(await m.locator(".dvtitle").innerText())); const kept = await m.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)); assert.ok(!/4711|secret/.test(kept), kept); assert.match(kept, /Code 🔒/);
  await m.locator("#dvPhone header").getByLabel("Back").tap(); await line("Code").waitFor(); await line("Code").locator(".dvt").tap(); await m.locator("#dvPhone .dvwhere").tap(); await until("in the list", async () => (await m.locator("#sheet").innerText()).includes("4711")); await m.evaluate(() => lockCrypto("Locked")); assert.deepEqual(await h.readable(), []); await line("Code").waitFor(); assert.deepEqual(await h.readable(), []);
  await h.unlock("old pass"); await until("readable", async () => (await h.readable()).length === 2); await m.locator("#dvPhone header").getByLabel("Back").tap(); await m.evaluate(() => lockCrypto("Locked")); assert.deepEqual(await h.readable(), []); assert.deepEqual(await w.writes(), []);
}, SECRET);
doc("a note with encrypted text opens as in Pages, and is saved encrypted", async (h) => {
  const { m, w, line } = h, ta = m.locator("#noteText"), back = m.locator("#noteBack"); await unlocking(h); await line("Safe").locator(".dvn").tap(); await m.locator("#noteEditor.open").waitFor(); assert.ok(await ta.evaluate((x) => x.readOnly)); assert.equal(await back.innerText(), "‹ Back"); assert.ok(await m.locator("#noteTitle").evaluate((x) => x.readOnly));
  await m.locator("#noteMenu").tap(); assert.equal(await m.locator("#sheet button", { hasText: "Delete" }).count(), 0); await m.evaluate(() => closeSheet()); await m.locator("#noteLock").tap(); assert.equal(await m.locator("#sheet input[type=password]").count(), 1); await m.locator("#sheet input[type=password]").fill("old pass"); await m.locator("#sheet .go").tap(); await until("open", async () => (await ta.inputValue()) === "Behind the door: ⟦secret⟧ ok");
  assert.ok(await m.locator("#noteTitle").evaluate((x) => x.readOnly)); await ta.fill("Behind the door: ⟦secret⟧ and ⟦new words⟧"); await back.tap(); await until("saved", async () => /and wbenc1/.test((await w.line("Safe")).note)); const note = (await w.line("Safe")).note; assert.ok(note.includes(DOOR)); assert.ok(!/secret|new words|⟦/.test(note)); assert.ok(!JSON.stringify(await w.writes()).includes("new words"));
  await until("shown", async () => (await line("Safe").innerText()).includes("⟦new words⟧")); await h.lock(); await until("locked", async () => /🔒 and 🔒/.test(await line("Safe").innerText())); assert.ok(!(await line("Safe").innerText()).includes("new words"));
  await m.evaluate(() => openNoteEditor({ id: "x", name: "P", note: "" })); assert.equal(await back.innerText(), "‹ Pages"); await m.evaluate(() => closeNoteEditor());
}, SECRET);
doc("encrypted text: a line asks to unlock, its name isn't edited, and nothing is kept for later offline", async (h) => {
  const { m, w, line } = h; await m.evaluate(() => localStorage.setItem("m.offline", "1")); await unlocking(h); await twice(line("Code").locator(".dvt")); await m.locator("#sheet input[type=password]").fill("old pass"); await m.locator("#sheet .go").tap(); await until("open", async () => (await h.readable()).length === 2); await line("Code").locator(".dvt").tap(); await m.locator("#toast", { hasText: "desktop board" }).waitFor(); assert.equal(await m.locator("#dvPhone textarea").count(), 0);
  await m.evaluate(() => { offlineOn = true; }); await line("Safe").locator(".dvn").tap(); await until("the note", async () => (await m.locator("#noteText").inputValue()).includes("⟦secret⟧")); await m.context().setOffline(true); await m.locator("#noteText").fill("Changed ⟦secret⟧"); await m.locator("#noteBack").tap(); await m.locator("#sheet", { hasText: "isn't saved" }).waitFor(); assert.equal(await m.evaluate(() => offQueue.length), 0); await m.context().setOffline(false); assert.deepEqual(await w.writes(), []);
}, [...SECRET, { in: "Plan", name: "Other " + ELSE, type: "bullets" }]);
doc("Inbox, Pages and Checklists are shortcuts when they are set, once, and Pages opens in Writer", async (h) => {
  const { m, w, open, line, shows } = h, id = async (n) => (await w.line(n)).id, chosen = () => m.locator("#sheet .dvhits").evaluate((x) => [...x.children].map((c) => (c.classList.contains("dvgrp") ? "= " : "") + (c.firstElementChild ? c.firstElementChild.textContent : c.textContent)));
  const pick = async (t) => { await m.locator("#dvPhone .dvpick").tap(); await m.locator("#sheet .dvgrp", { hasText: "Top level" }).waitFor(); await m.locator("#sheet .dvhits button", { hasText: t }).first().tap(); }, view = () => m.locator(".dvseg button[aria-pressed=true]").innerText();
  await open(); await m.locator("#dvPhone .dvpick").tap(); await m.locator("#sheet .dvgrp", { hasText: "Top level" }).waitFor(); assert.ok(!(await chosen()).includes("= Shortcuts")); await m.evaluate(() => closeSheet());
  await m.evaluate(([a, b]) => { inbox = { id: a, name: "In tray" }; notesLoc = { id: b, name: "My pages" }; }, [await id("Tray"), await id("Papers")]); await pick("In tray"); await line("Letter").waitFor(); assert.equal(await view(), "Outline"); await m.locator("#dvPhone .dvpick").tap(); await m.locator("#sheet .dvgrp", { hasText: "Top level" }).waitFor();
  const l = await chosen(); assert.deepEqual(l.slice(0, 4), ["= Shortcuts", "📥 In tray", "📝 My pages", "= Recent"]); assert.ok(!l.slice(3).some((x) => /Tray|Papers|In tray|My pages/.test(x)), l.join("|")); await m.evaluate(() => closeSheet());
  await pick("My pages"); await m.locator(".dvsheet", { hasText: "third line" }).waitFor(); assert.equal(await view(), "Writer"); await pick("In tray"); await line("Letter").waitFor(); assert.equal(await view(), "Outline"); assert.equal(await m.evaluate(() => localStorage.getItem("m.doc.view")), null);
  await pick("My pages"); await m.locator(".dvsheet").first().waitFor(); await m.locator(".dvseg button", { hasText: "Outline" }).tap(); await line("Page one").waitFor(); await pick("In tray"); await line("Letter").waitFor(); assert.equal(await view(), "Outline"); assert.deepEqual(await w.writes(), []);
}, [...SEED, { in: null, name: "Tray", type: "bullets" }, { in: "Tray", name: "Letter" }, { in: null, name: "Papers", type: "bullets" }, { in: "Papers", name: "Page one", type: "bullets", note: "first line\nsecond line\nthird line" }]);
doc("the Document button: off until it is ticked in the phone's Settings, and gone when Document view is off", async (h) => {
  const { m, w, open } = h, b = m.locator("#extras button", { hasText: "Document" }), tickIt = async () => { await m.evaluate(() => openSettings()); await m.locator("#sheet .srow", { hasText: "Document button" }).locator("input").tap(); await m.evaluate(() => closeSheet()); };
  await open(); await m.locator("#dvPhone header").getByLabel("Back").tap(); assert.equal(await b.count(), 0); await m.evaluate((x) => { notesLoc = { id: x, name: "P" }; listsLoc = { id: x, name: "C" }; draw(); }, (await w.line("Plan")).id); await tickIt(); assert.equal(await b.count(), 1);
  assert.equal(await b.evaluate((x) => [...x.parentNode.children].map((y) => y.textContent.replace(/[^A-Za-z]/g, "")).join()), "Pages,Checklists,Document"); await m.evaluate(() => { for (const x of document.querySelectorAll("#extras .dvrow b")) x.textContent = "88"; }); for (const width of [390, 360]) { await m.setViewportSize({ width, height: 800 }); assert.deepEqual(await b.evaluate((x) => [...x.parentNode.children].map((y) => y.scrollWidth <= y.clientWidth + 1)), [true, true, true], width + " wide"); }
  await b.tap(); await m.locator("#dvPhone .dvlist").waitFor(); await m.locator("#dvPhone header").getByLabel("Back").tap(); await m.reload(); await b.waitFor(); await w.api("POST", "/docview/settings", { onPhone: false }); await m.reload(); await until("gone", async () => !(await b.count())); await m.evaluate(() => openSettings()); assert.equal(await m.locator("#sheet .srow", { hasText: "Document button" }).count(), 0); assert.deepEqual(await w.writes(), []);
});
