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
