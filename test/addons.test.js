/* The add-ons on a real board, for what their own tests can't reach. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const { world, until } = require("./lib/world.js"), { board, node, WED } = require("./lib/board.js"), core = require("../addons/crypt/wbcrypt-core.js");
const opened = async (text, pass) => { let out = text; for (const t of core.findTokens(text)) out = out.replace(t.token, "[" + await core.decrypt(t.token, pass).catch(() => "?") + "]"); return out; };

test("a line added or moved to the top level is there in the outline copy, as the export reads it", async () => {
  const w = await world([{ in: null, name: "Old top line", type: "bullets" }, { in: "Old top line", name: "Inside", type: "bullets" }]);
  try {
    await w.json("/search?q=old"); await w.api("POST", "/api/v1/nodes", { parent_id: "None", name: "New top line", position: "bottom" }); await w.api("POST", `/api/v1/nodes/${(await w.line("Inside")).id}/move`, { parent_id: "None", position: "bottom" });
    const r = (await w.json("/outline/export?refresh=1")).body; assert.equal(r.throttled, true, "still the first copy"); assert.deepEqual(r.nodes.filter((n) => !n.parent_id).map((n) => n.name).sort(), ["Inside", "New top line", "Old top line"]);
  } finally { w.stop(); }
});

test("a version that couldn't be saved is reported", async () => {
  const w = await world([{ in: null, name: "Doc", type: "bullets" }]);
  try {
    const id = (await w.line("Doc")).id, check = async () => { await w.api("POST", "/docview/versions/check", {}); return (await w.json("/docview/versions?id=" + id)).body.check; };
    await w.api("POST", "/docview/settings", { enabled: true }); await w.api("POST", "/docview/versions/track", { id, on: true, name: "Doc" }); let c = await check(); assert.equal(c.result, "no changes"); assert.equal(c.error, "");
    const dir = path.join(w.dir, "snapshots", id); fs.renameSync(dir, dir + "-kept"); fs.writeFileSync(dir, "in the way"); c = await check(); assert.match(c.result, /couldn't save a version/); assert.ok(c.error);
    fs.unlinkSync(dir); fs.renameSync(dir + "-kept", dir); c = await check(); assert.equal(c.error, "", "gone once it works again");
  } finally { w.stop(); }
});

// "4711" and "secret", encrypted with "old pass", and "x" with "another"; made for these tests
const PIN = "wbenc1.M2pgBoaqKpNJrzTMvXv-U45tb2vVfH1Tthj3qWcLfSswT4jbw8lHLfWXmCYJaKcR", DOOR = "wbenc1.-dXmGwErxMyN6OgtaLkuyTIa4PlGQjmmRHi8cy5oq1P47F3--bR-Giv1QTDzM_Hckwc", ELSE = "wbenc1.sRbiFkQY_dQIqjsE_0SH36uUFrTOnczuJ_aO55IVo18Ytp0FhKy4WZrBxQcS";
const seed = [{ in: null, name: "PIN " + PIN, type: "bullets" }, { in: null, name: "Door " + DOOR, type: "bullets" }, { in: WED, name: "Task" }];
board("Encryption: changing the passphrase keeps words changed meanwhile, and waits when WorkFlowy is busy", seed, async ({ w, p }) => {
  await p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; });
  await p.fill("#cryptPass", "old pass"); await p.fill("#cryptText", PIN); await p.click("#cryptDec"); await until("unlocked", () => p.evaluate(() => wbcryptLive.unlocked()), 20000); assert.equal(await p.inputValue("#cryptOut"), "4711");
  await p.click("#cryptChange"); await p.locator(".crypt-dialog input").nth(0).fill("new pass"); await p.locator(".crypt-dialog input").nth(1).fill("new pass"); await p.locator(".crypt-dialog button", { hasText: "Scan and review" }).click();
  const go = p.locator(".crypt-dialog button", { hasText: "Re-encrypt 2 items" }); await go.waitFor({ timeout: 30000 });
  await w.editElsewhere("PIN " + PIN, { name: "PIN of the new card " + PIN }); await w.fail("POST", 429, 1, "/nodes/" + node(2)); await go.click();
  await until("done", () => p.evaluate(() => /^Done\. 2 items/.test((document.querySelector(".crypt-dialog p") || {}).textContent)), 30000);
  const at = async (n) => (await w.state()).nodes.find((x) => x.id === node(n)).name; assert.equal(await opened(await at(1), "new pass"), "PIN of the new card [4711]"); assert.equal(await opened(await at(2), "new pass"), "Door [secret]");
});
board("Encryption: the panel says when the passphrase is wrong", seed, async ({ p }) => {
  await p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; }); const says = async (pass, text) => { await p.fill("#cryptPass", pass); await p.fill("#cryptText", text); await p.evaluate(() => { document.getElementById("cryptMsg").textContent = ""; }); await p.click("#cryptDec"); return until("a message", () => p.locator("#cryptMsg").textContent()); };
  assert.match(await says("wrong", "my PIN " + PIN), /Wrong passphrase/); assert.match(await says("wrong", "no secrets here"), /No wbenc1/);
  assert.match(await says("old pass", `my PIN ${PIN} and ${ELSE}`), /except 1 part/); assert.match(await p.inputValue("#cryptOut"), /^my PIN 4711 and wbenc1\./);
});
board("Encryption: the panel only encrypts with the passphrase your encrypted text uses", seed, async ({ p }) => {
  await p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; }); const locked = () => p.evaluate(() => !wbcryptLive.unlocked()), msg = (re) => until(String(re), async () => re.test(await p.locator("#cryptMsg").textContent()), 20000);
  const encrypt = async (pass) => { await p.fill("#cryptPass", pass); await p.fill("#cryptPass2", pass); await p.fill("#cryptText", "new secret"); await p.click("#cryptEnc"); };
  await encrypt("old pasz"); await msg(/not the passphrase your encrypted text uses.*Nothing was encrypted/); assert.equal(await p.inputValue("#cryptOut"), ""); assert.ok(await locked());
  await p.fill("#cryptPass", "another"); await p.fill("#cryptText", ELSE); await p.click("#cryptDec"); await msg(/stays locked/); assert.equal(await p.inputValue("#cryptOut"), "x"); assert.ok(await locked(), "opened with another passphrase: not used for what comes next");
  await encrypt("old pass"); await msg(/^Encrypted\./); assert.equal(await opened(await p.inputValue("#cryptOut"), "old pass"), "[new secret]"); assert.ok(!(await locked()));
  await p.click("#cryptLock"); await until("locked", locked); await p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; }); await encrypt("old pasz"); await msg(/not the passphrase your encrypted text uses/); assert.ok(await locked());
  await p.evaluate((t) => localStorage.setItem("wbcrypt.check", t), ELSE); await encrypt("old pass"); await msg(/^Encrypted\./);      // changed on another device: this browser remembered an older one, but it opens your encrypted text
});
board("Encryption: with nothing encrypted yet, the panel takes the passphrase you choose", [{ in: WED, name: "Task" }], async ({ p }) => {
  await p.evaluate(() => { document.getElementById("cryptPanel").hidden = false; }); await p.fill("#cryptPass", "first one"); await p.fill("#cryptPass2", "first one"); await p.fill("#cryptText", "hello"); await p.click("#cryptEnc");
  await until("encrypted", async () => /^Encrypted\./.test(await p.locator("#cryptMsg").textContent())); assert.equal(await opened(await p.inputValue("#cryptOut"), "first one"), "[hello]");
});

board("Markdown notes: Enter in front of a list mark is an ordinary new line", [{ in: WED, name: "Task" }], async ({ p }) => {
  const enter = async (text, at) => { await p.evaluate(([text, at]) => {
    document.getElementById("mdt")?.remove(); const d = document.createElement("div"); d.id = "mdt"; d.innerHTML = '<div class="b"></div><textarea></textarea><div class="v"></div>'; d.style.cssText = "position:fixed;inset:0;z-index:99999;background:#fff"; document.body.append(d);
    const ta = d.querySelector("textarea"); ta.value = text; wbMd.settings.enabled = true; wbMd.attach({ text: ta, bar: d.querySelector(".b"), view: d.querySelector(".v"), box: d }, { toast() {} }).onState({ shown: true, id: "x", rev: 1, readOnly: false, locked: false, whole: false, unlocked: false }); ta.focus(); ta.setSelectionRange(at, at);
  }, [text, at]); await p.keyboard.press("Enter"); return p.inputValue("#mdt textarea"); };
  assert.equal(await enter("- one\n- two", 6), "- one\n\n- two"); assert.equal(await enter("- one\n- two", 0), "\n- one\n- two"); assert.equal(await enter("- one", 5), "- one\n- "); assert.equal(await enter("- one two", 5), "- one\n-  two"); assert.equal(await enter("- one\n- ", 8), "- one\n");
});
