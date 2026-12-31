/* The phone's "Move or copy to…" (web/moveto.js): days, the Inbox, groups, Checklists, any other line, and lines of Document view. */
"use strict";
const assert = require("node:assert/strict");
const { board, until, WED, THU, FRI } = require("./lib/board.js");
const SEED = [{ in: WED, name: "Water <b>the</b> plants !p1", note: "All of them" }, { in: WED, name: "Camping !list", type: "bullets" }, { in: "Camping !list", name: "Tent" }, { in: "Camping !list", name: "Stove" },
  { in: WED, name: "Garden", type: "bullets" }, { in: "Garden", name: "Buy soil" }, { in: "Garden", name: "Gate is 90 cm", type: "bullets" }, { in: "Garden", name: "Tools", type: "bullets" }, { in: "Tools", name: "Rake" },
  { name: "Tray", type: "bullets" }, { in: "Tray", name: "Letter" }, { name: "Lists", type: "bullets" }, { in: "Lists", name: "Groceries !list !d" + FRI, type: "bullets" }, { in: "Groceries !list !d" + FRI, name: "Milk" }, { name: "House", type: "bullets" }, { in: "House", name: "Paint", type: "bullets" }, { in: "Paint", name: "Hall", type: "bullets" }];
const GROC = "Groceries !list !d" + FRI, DAY = ["Water <b>the</b> plants !p1", "Camping !list", "Garden"];
function moving(name, fn) {
  board("Move or copy: " + name, SEED, async (t) => {
    const { w } = t; await w.api("POST", "/docview/settings", { enabled: true, onPhone: true });
    const m = await t.phone(), id = async (n) => (await w.line(n)).id;
    await m.evaluate(([a, b]) => { localStorage.setItem("m.inbox", JSON.stringify({ id: a, name: "Tray" })); localStorage.setItem("m.listsLoc", JSON.stringify({ id: b, name: "Lists" })); }, [await id("Tray"), await id("Lists")]);
    await m.reload(); await until("all read", () => m.evaluate(() => listsLoaded && extrasReady && !!nest[(bullets[sel] || []).find((b) => b.name === "Garden").id]));
    const h = { ...t, m, id,
      card: (s) => m.locator("#list .card", { hasText: s }).locator("button.more").first().tap(), group: () => m.locator("#list [aria-label='Group options']").first().tap(), list: (s) => m.locator("#list .nl.cl", { hasText: s }).locator("button.more").tap(),
      pick: (s) => m.locator("#sheet button:visible", { hasText: s }).first().tap(), to: async () => { await h.pick("Move or copy to"); await m.locator("#sheet .mvseg").waitFor(); }, sheet: () => m.locator("#sheet").innerText(),
      // said: a change with several steps is finished only when the message is there (WorkFlowy may show a part of it before)
      // a long name is shortened to fit the message, sooner where the letters are wider (GitHub's Linux)
      said: (re) => m.locator("#toast", { hasText: re }).waitFor(), undo: async () => { await m.locator("#toast button", { hasText: "Undo" }).tap(); await until("undone", () => m.evaluate(() => /^Undone/.test(document.getElementById("toast").textContent))); }, error: (re) => m.locator("#err", { hasText: re }).waitFor(), tab: (n) => m.locator(`#tabs [data-tab=${n}]`).tap() };
    await fn(h);
  });
}
moving("a task to another day, the Inbox, into a group and out of it, each with Undo", async ({ card, to, pick, stored, undo, said, sheet, m, w }) => {
  await card("Water"); await to(); assert.doesNotMatch(await sheet(), /Today/); await pick("Tomorrow"); await said(/^Moved “Water( the plants|[^”!<]*…)” to Thu, Feb 11/); await stored(THU, [DAY[0]]); await undo(); await stored(WED, DAY);
  await card("Water"); await to(); await pick("Tray"); await stored("Tray", ["Letter", DAY[0]]); await undo(); await stored(WED, DAY);
  await card("Water"); await to(); await pick("A group"); await pick("Garden"); await stored("Garden", ["Buy soil", "Gate is 90 cm", "Tools", DAY[0]]); await m.locator("#list .grp .card", { hasText: "Water" }).waitFor();
  await card("Water"); await to(); await pick("Out of its group"); await said(/^Moved .* out of its group/); await stored(WED, ["Camping !list", "Garden", DAY[0]]); await undo(); await stored("Garden", ["Buy soil", "Gate is 90 cm", "Tools", DAY[0]]);
  await card("Water"); await to(); await pick("Other"); await m.locator("#sheet input[type=date]").fill("2027-03-05"); await pick("To this date"); await stored("2027-03-05", [DAY[0]]); assert.equal((await w.line(DAY[0])).note, "All of them");
});
moving("a checklist from a day into Checklists, still showing on its day or not; and back onto a day", async ({ list, to, pick, stored, undo, said, m, tab, w }) => {
  await list("Camping"); await to(); await pick("Checklists"); await m.locator("#sheet", { hasText: "Keep showing it on Wed, Feb 10" }).waitFor(); await pick(/^Move$/); await said(/^Moved “Camping” to Checklists/);
  await stored("Lists", [GROC, `Camping !list !d${WED}`]); await m.locator("#list .nl.cl", { hasText: "Camping" }).waitFor(); await undo(); await stored(WED, DAY); await stored("Lists", [GROC]);
  await list("Camping"); await to(); await pick("Checklists"); await m.locator("#sheet .mvkeep input").uncheck(); await pick(/^Move$/); await stored("Lists", [GROC, "Camping !list"]); await until("off the day", async () => !(await m.locator("#list .nl.cl").count()));
  await tab("lists"); await m.locator("#list .nl.cl", { hasText: "Camping" }).waitFor(); await stored("Camping !list", ["Tent", "Stove"]);
  await list("Groceries"); await to(); assert.equal(await m.locator("#sheet .mvrow:visible", { hasText: "Checklists" }).count(), 0); await pick("Tomorrow"); await said(/^Moved .* to Thu/); await stored(THU, ["Groceries !list"]); await undo(); await stored("Lists", ["Groceries !list !d" + FRI, "Camping !list"]); assert.equal((await w.line("Milk")).name, "Milk");
});
moving("a group becomes a checklist; when WorkFlowy fails halfway nothing is changed", async ({ group, to, pick, stored, undo, m, w, error }) => {
  const type = async (n) => (await w.line(n)).data.layoutMode, start = async () => { await group(); await to(); await pick("Checklists"); await pick("A new checklist"); };
  await start(); assert.match(await m.locator("#sheet").innerText(), /2 of its 3 lines are plain bullets/); await pick(/^Move$/); await stored("Lists", [GROC, `Garden !list !d${WED}`]); assert.equal(await type("Gate is 90 cm"), "todo");
  await undo(); await stored(WED, DAY); assert.equal(await type("Gate is 90 cm"), "bullets"); assert.equal(await type("Tools"), "bullets");
  await start(); await m.locator("#sheet .mvopt", { hasText: "Leave the bullets" }).tap(); await m.locator("#sheet .mvkeep input").uncheck(); await pick(/^Move$/); await stored("Lists", [GROC, "Garden !list"]); assert.equal(await type("Tools"), "bullets"); await undo(); await stored(WED, DAY);
  await m.route("**/move", (r) => r.fulfill({ status: 500, body: "no" })); await start(); await pick(/^Move$/); await error(/Nothing was moved/); await stored(WED, DAY); assert.equal(await type("Tools"), "bullets"); await stored("Lists", [GROC]);
});
moving("a task goes into a checklist, also one on a day; a bullet gets a tick box there", async ({ card, to, pick, stored, undo, m, w, tab }) => {
  await card("Water"); await to(); await pick("Checklists"); assert.equal(await m.locator("#sheet button", { hasText: "A new checklist" }).count(), 0); await pick("Groceries"); await stored(GROC, ["Milk", DAY[0]]); await undo(); await stored(WED, DAY);
  await card("Water"); await to(); await pick("Checklists"); await pick("Camping"); await stored("Camping !list", ["Tent", "Stove", DAY[0]]); await m.locator("#list .nl.cl", { hasText: "0/3" }).waitFor(); await undo(); await stored(WED, DAY);
  await m.evaluate((x) => zoomInto(x), { id: (await w.line("Garden")).id, name: "Garden" }); await card("Gate"); await to(); await pick("Checklists"); await pick("Groceries"); await stored(GROC, ["Milk", "Gate is 90 cm"]); assert.equal((await w.line("Gate is 90 cm")).data.layoutMode, "todo");
  await undo(); await stored("Garden", ["Buy soil", "Gate is 90 cm", "Tools"]); assert.equal((await w.line("Gate is 90 cm")).data.layoutMode, "bullets");
});
moving("a copy keeps formatting, notes and what is inside, but not the repeat; Undo takes it away; a failed one leaves nothing", async ({ card, group, to, pick, stored, undo, said, m, w, error }) => {
  const under = async (id) => (await w.json(`/api/v1/nodes?parent_id=${id}`)).body.nodes.sort((a, b) => a.priority - b.priority);
  await w.editElsewhere(DAY[0], { name: "Water <b>the</b> plants !p1 !every week" }); await m.reload(); await m.locator("#list .card", { hasText: "Water" }).waitFor();
  await card("Water"); await to(); await pick(/^Copy$/); await pick("Tomorrow"); await said(/^Copied “Water( the plants|[^”!<]*…)” to Thu, Feb 11/); await stored(THU, [DAY[0]]); assert.deepEqual((await under(THU)).map((x) => x.note), ["All of them"]); await stored(WED, ["Water <b>the</b> plants !p1 !every week", "Camping !list", "Garden"]);
  await undo(); await stored(THU, []); await group(); await to(); await pick(/^Copy$/); await pick("Tomorrow"); await said(/^Copied/); await stored(THU, ["Garden"]); const g = (await under(THU))[0]; assert.deepEqual((await under(g.id)).map((x) => x.name), ["Buy soil", "Gate is 90 cm", "Tools"]); await undo(); await stored(THU, []);
  let n = 0; await m.route("**/api/v1/nodes", (r) => (r.request().method() === "POST" && ++n === 3 ? r.fulfill({ status: 500, body: "no" }) : r.fallback())); await group(); await to(); await pick(/^Copy$/); await pick("Tomorrow"); await error(/Nothing was copied/); await stored(THU, []);
});
moving("any other line, found by searching; but not into something inside it", async ({ group, to, pick, stored, undo, said, m, error, w }) => {
  const search = async (q) => { await group(); await to(); await pick("Search for another place"); assert.match(await m.locator("#sheet h3").innerText(), /^Move “Garden” into/); await m.locator("#sheet input[type=search]").fill(q); await m.clock.fastForward(500); await m.locator("#sheet .hit").first().tap(); };
  await search("Hall"); await said(/^Moved “Garden” to “Hall”/); await stored("Hall", ["Garden"]); await undo(); await stored(WED, DAY); const before = (await w.writes()).length;
  await search("Rake"); await error(/can't go into a line that is inside it/); await stored(WED, DAY); assert.equal((await w.writes()).length, before);
});
moving("a line of Document view: to a day, into a recent document, as a copy; ↶ undoes it there", async ({ m, w, stored, pick, to, said, id }) => {
  const line = (s) => m.locator("#dvPhone .dvr", { hasText: s }), more = async (s) => { await line(s).first().locator(".dvmore").tap(); await to(); }, back = () => m.locator("#dvPhone header").getByLabel("Undo", { exact: true }).tap();
  const doc = async (n) => { await m.evaluate((x) => { for (const f of window.wbItemMenu) openSheet((s) => f(s, x)); }, { id: await id(n), name: n }); await pick("Open as document"); await m.locator("#dvPhone .dvtitle", { hasText: n }).waitFor(); };
  await doc("Garden"); await line("Rake").or(line("Tools")).first().waitFor(); await doc("House"); await line("Paint").waitFor();
  await more("Paint"); await pick("Tomorrow"); await said(/↶ undoes it/); await stored(THU, ["Paint"]); await until("gone from the document", async () => !(await line("Paint").count())); await back(); await stored("House", ["Paint"]); await line("Paint").waitFor(); await stored(THU, []);
  await more("Paint"); assert.match(await m.locator("#sheet").innerText(), /To a recent document[\s\S]*Garden/); await pick("Garden"); await stored("Garden", ["Buy soil", "Gate is 90 cm", "Tools", "Paint"]); await back(); await stored("House", ["Paint"]); await line("Paint").waitFor();
  await more("Paint"); await pick(/^Copy$/); await pick("Tray"); await stored("Tray", ["Letter", "Paint"]); await stored("House", ["Paint"]); await back(); await stored("Tray", ["Letter"]); assert.equal((await w.line("Hall")).name, "Hall");
});
