// Changes the assistant makes: what the approval card says, what is written, what Undo puts back, the delete guard, and cut-off replies.
const { W, A, B, C } = require("./urls");
const core = require("../../crypt/wbcrypt-core.js");
const j = (r) => r.json(), get = (p) => fetch(W + p).then(j);
const post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(u).origin }, body: JSON.stringify(b) }).then(j);
const d = new Date(), pad = (n) => String(n).padStart(2, "0"), TODAY = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const E = (n) => "eeeeeeee-0000-4000-8000-" + String(n).padStart(12, "0"), NL = "bbbbbbbb-0000-4000-8000-000000000000";
let pass = 0, fail = 0;
const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + n + (ok || x === undefined ? "" : "\n     " + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 500))); };
async function chat(script, board, extra) {
  await post(A + "/__script", script);
  const out = await post((board || B) + "/ai/chat", { messages: [{ role: "user", content: "go" }], writes: "ask", context: { today: TODAY, day: TODAY, scope: "board", sources: [], notesNode: { id: NL, name: "Notes" }, allowDelete: true }, ...(extra || {}) });
  return { out, card: out.pending && out.pending.actions[0], sent: JSON.stringify(await fetch(A + "/__reqs").then(j)) };
}
async function apply(out, skip) {
  await post(A + "/__script", [{ text: "Done." }]);
  const r = await post(B + "/ai/chat", { resume: out.pending.token, decisions: Object.fromEntries(out.pending.actions.map((a, i) => [a.id, i !== skip])) });
  return { ...r, sent: JSON.stringify(await fetch(A + "/__reqs").then(j)) };
}
const undo = async (r) => { for (const u of r.undo.slice().reverse()) await fetch(W + u.path, { method: u.method, body: u.body ? JSON.stringify(u.body) : undefined }); };
const kids = (n) => get("/__kids?of=" + E(n)), first = async (n, c) => (await kids(n)).slice(0, c).join(",");
const nameOf = async (n) => (await get("/nodes/" + E(n))).name;
(async () => {
  // Delete guard
  for (const [id, what, why] of [[3, "a day page (WorkFlowy's date tag)", "day pages"], [4, "a day page (plain date)", "day pages"], [2, "a month", "holds calendar days"], [1, "a year", "holds calendar days"]]) {
    const r = await chat([{ tool: "delete_item", input: { id: E(id) } }, { text: "Can't." }]);
    check("can't delete " + what, !r.out.pending && r.sent.includes(why), r.out);
  }
  let r = await chat([{ tool: "delete_item", input: { id: E(30) } }]);
  check("a task with a date in it can still be deleted", r.card && /can be undone/.test(r.card.summary), r.out);
  r = await chat([{ tool: "delete_item", input: { id: E(20) } }]);
  const gone = await apply(r.out), back = gone.undo && gone.undo[0] && gone.undo[0].restore;
  check("a top-level line that is deleted can be undone, as its card says", /can be undone/.test(r.card.summary) && back && back.parent === "None" && back.snap.name === "Other list" && back.snap.children.length === 1, gone.undo);
  await get("/__noexport?on=1");
  r = await chat([{ tool: "delete_item", input: { id: E(10) } }, { text: "Can't." }], C);
  check("without an outline copy nothing is deleted", !r.out.pending && /couldn't be read just now/.test(r.sent), r.out);
  await get("/__noexport?on=0");

  // Rename: dates, links, formatting, repeats
  r = await chat([{ tool: "rename_item", input: { id: E(30), name: "Pay January rent" } }]);
  check("rename card says the date is kept", r.card && r.card.summary.includes("keeps its date Mon, Dec 28, 2026"), r.card);
  await post(W + "/nodes/" + E(30), { name: (await nameOf(30)).replace("Pay rent", "Pay the rent") });      // edited in WorkFlowy meanwhile
  let done = await apply(r.out);
  check("rename keeps the date tag and the estimate", (await nameOf(30)) === 'Pay January rent <time startYear="2026" startMonth="12" startDay="28">Mon, Dec 28, 2026</time> ~15m', await nameOf(30));
  await undo(done);
  check("rename's Undo restores the live name, not the board's old copy", /^Pay the rent <time/.test(await nameOf(30)), await nameOf(30));
  r = await chat([{ tool: "rename_item", input: { id: E(31), name: "Skim the report & reply" } }]); await apply(r.out);
  check("rename keeps links and formatting whose words stay", (await nameOf(31)) === 'Skim <a href="https://example.com/a">the report</a> &amp; <b>reply</b>', await nameOf(31));
  r = await chat([{ tool: "rename_item", input: { id: E(31), name: "Something else" } }]);
  check("rename card says a link and formatting go", r.card && /removes the link "the report"; some formatting is removed/.test(r.card.summary), r.card);
  r = await chat([{ tool: "rename_item", input: { id: E(32), name: "Water the garden" } }]); await apply(r.out);
  check("rename keeps the repeat but not the words after it", (await nameOf(32)) === "Water the garden !every week", await nameOf(32));

  // Moves
  const before = await first(10, 5);
  r = await chat([{ tool: "move_many", input: { ids: [E(11), E(12), E(13)].join(","), parent: E(20) } }]); done = await apply(r.out);
  check("bulk move to the top keeps the order", (await first(20, 4)) === "Item 1,Item 2,Item 3,Already there", await kids(20));
  await undo(done);
  check("its Undo puts each item back in its place", (await first(10, 5)) === before, await kids(10));
  r = await chat([{ tool: "move_many", input: { ids: [E(11), E(12), E(13)].join(","), parent: E(20), position: "1" } }]); done = await apply(r.out, 1);
  check("bulk move to a numbered place keeps the order, without the unticked one", (await first(20, 3)) === "Already there,Item 1,Item 3", await kids(20));
  await undo(done);
  r = await chat([{ tool: "reorder_task", input: { id: E(14), position: 1 } }]); done = await apply(r.out);
  check("reorder", (await first(10, 3)) === "Item 1,Item 4,Item 2", await kids(10));
  await undo(done);
  check("reorder's Undo restores the old place", (await first(10, 5)) === before, await kids(10));

  // Adds that WorkFlowy stops partway
  r = await chat([{ tool: "add_group", input: { parent: TODAY, name: "Trip", tasks: "one | two | three" } }]);
  check("group card lists its tasks", r.card && r.card.detail === "- one\n- two\n- three", r.card);
  await get("/__fail?after=2"); done = await apply(r.out); await get("/__fail?after=-1");
  check("half-added group: Undo, board re-read, and an error line", done.changed && done.undo.length === 1 && done.undo[0].method === "DELETE" && /only partly done/.test((done.steps[0] || {}).error), done);
  check("half-added group: the model hears what is missing", /Not added: .{0,4}two.{0,8}three/.test(done.sent));
  r = await chat([{ tool: "add_note", input: { text: "a | b | c" } }]);
  await get("/__fail?after=1"); done = await apply(r.out); await get("/__fail?after=-1");
  check("half-added notes: Undo for the one that was added", done.changed && done.undo.length === 1, done);
  r = await chat([{ tool: "add_note", input: { text: "a | b" } }]);
  await get("/__fail?after=0"); done = await apply(r.out); await get("/__fail?after=-1");
  check("nothing added: no Undo", !done.changed && !done.undo.length, done);

  // Cards show all of the text
  r = await chat([{ tool: "add_task", input: { parent: TODAY, name: "Call Sam", note: "about the\ncontract" } }]);
  check("add_task card shows the note", r.card && r.card.detail === "Note: about the\ncontract", r.card);
  r = await chat([{ tool: "create_note", input: { title: "Plan", text: "line one\nline two" } }]);
  check("create_note card shows the text", r.card && r.card.detail === "line one\nline two", r.card);
  r = await chat([{ tool: "add_task", input: { parent: TODAY, name: "Short" } }]);
  check("a short change has no extra text", r.card && r.card.detail === "", r.card);

  // Replacing a note: the card says so, and shows what goes
  r = await chat([{ tool: "set_note", input: { id: E(12), text: "first text" } }]); if (r.card) await apply(r.out);
  r = await chat([{ tool: "set_note", input: { id: E(12), text: "second text" } }]);
  check("replacing a note says so, with the old text", r.card && /^Replace the whole note on /.test(r.card.summary) && /now 10 characters: "first text"/.test(r.card.summary) && /with: "second text"/.test(r.card.summary), r.card || r.out);
  r = await chat([{ tool: "set_note", input: { id: E(12), text: "more", mode: "append" } }]);
  check("adding to a note reads as before", r.card && /^Add to the note on /.test(r.card.summary), r.card);

  // Notes with encrypted words
  const old = (await get("/nodes/" + E(33))).note, tok = /wbenc1\.[A-Za-z0-9_-]+/.exec(old)[0];
  r = await chat([{ tool: "set_note", input: { id: E(33), text: "pin ‹secret›, email first" } }]);
  check("replacing a note that keeps ‹secret› gets a card", !!r.card, r.out);
  if (r.card) await apply(r.out);
  check("the encrypted part is put back", (await get("/nodes/" + E(33))).note === `pin ${tok}, email first`);
  r = await chat([{ tool: "set_note", input: { id: E(33), text: "email first" } }, { text: "no" }]);
  check("dropping ‹secret› is refused before the card", !r.out.pending && /must keep it exactly/.test(r.sent), r.out);
  r = await chat([{ tool: "set_note", input: { id: E(33), text: "x ‹secret›", mode: "append" } }, { text: "no" }]);
  check("‹secret› can't be appended", !r.out.pending, r.out);
  check("no encrypted text sent", !/wbenc1/.test(r.sent));

  // Replies that hit the output limit
  r = await chat([{ text: "First part of a list", stop: "max_tokens" }]);
  check("a cut-off reply says so", /^First part of a list\n\n\(The answer got too long/.test(r.out.reply), r.out.reply);
  r = await chat([{ tool: "create_note", input: { title: "Long", text: "abc" }, stop: "max_tokens" }, { text: "ok" }]);
  check("a cut-off change is not proposed", !r.out.pending && /this call was cut off/.test(r.sent), r.out);
  await post(A + "/__script", [{ tool: "create_note", input: { title: "Long", text: "abcdefghijkl" }, stop: "max_tokens", cutInput: 30 }, { text: "ok" }]);
  const st = await fetch(B + "/ai/chat", { method: "POST", headers: { "Content-Type": "application/json", Origin: B }, body: JSON.stringify({ stream: true, messages: [{ role: "user", content: "go" }], context: { today: TODAY, notesNode: { id: NL, name: "Notes" } } }) }).then((x) => x.text());
  check("the same when streamed", !/"pending"/.test(st) && /this call was cut off/.test(JSON.stringify(await fetch(A + "/__reqs").then(j))), st);
  console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.error("test crashed:", e); process.exit(1); });
