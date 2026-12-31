/* ---------- Simple mode: today's board with less on it, plus one box to add a task ----------
   Part of the new look (web/look.css) and off until it is switched on in Settings > Week board > Appearance. It only hides:
   the board's own settings and the tasks stay as they are, so going back changes nothing. Kept in this browser, like the theme.
   simpleOn, simpleMore (the features switched on again) and simpleHas("search") are near the top of the script in index.html, as the board asks them early.
   The styles are in web/simple.css, by body[data-off~="search"]. */
const SIMPLE_FEATURES = [
  ["Planning", [["review", "Review week", "See what got done and what slipped, and plan the open tasks."], ["hours", "Hours in a day", "Shows how full each day is, from your time estimates."],
    ["filters", "Board filters", "Show only some tasks, such as #work or 30 min or less."], ["tb", "Time blocking", "Give tasks a place in the hours of a day."]]],
  ["More of the board", [["side", "Sidebar", "A calendar, your Inbox, Pages and notes beside the week."], ["search", "Search", "Find anything in your outline."], ["panes", "Panes", "Parts of your outline side by side."],
    ["reports", "Reports", "Completed tasks, saved filters and export."], ["doc", "Document view", "Read and write your outline as a document."]]],
  ["Extras", [["cal", "Calendar feed", "Your Google or iCal meetings as busy time in each day."], ["crypt", "Encryption", "Lock private words in a task with a passphrase."], ["ai", "Assistant", "Ask about your tasks in a chat. It asks you before it changes anything."]]],
];
const SIMPLE_KEYS = SIMPLE_FEATURES.flatMap(([, l]) => l.map(([k]) => k));
function simpleSave() { try { if (simpleOn) localStorage.setItem("simple", "1"); else localStorage.removeItem("simple"); localStorage.setItem("simpleMore", JSON.stringify([...simpleMore])); } catch (e) { /* for this visit only */ } }

function simpleApply() {
  const off = SIMPLE_KEYS.filter((k) => !simpleHas(k)), $ = (id) => document.getElementById(id);
  document.body.classList.toggle("simple", simpleOn); if (off.length) document.body.dataset.off = off.join(" "); else delete document.body.dataset.off;
  $("simpleAdd").hidden = !simpleOn; $("simpleFoot").hidden = !simpleOn;
  const rep = $("reportsBtn").parentNode, home = simpleOn && !simpleHas("side") ? document.querySelector("#foot .tools") : document.querySelector("#sideFoot .outright");
  if (rep.parentNode !== home) home.append(rep);             // its button lives in the sidebar; without one it goes beside Plan day
  if (!simpleHas("review") && document.body.classList.contains("rv")) $("rvBtn").click();
  if (!simpleHas("panes") && document.body.classList.contains("kb")) $("kbBtn").click();
  if (!simpleHas("tb") && tbPanelDay) closeTimelinePanel();
  if (!simpleHas("doc") && window.wbOutline && wbOutline.autoColumns) wbOutline.autoColumns.close();
  if (!simpleHas("crypt") && $("cryptPanel")) $("cryptPanel").hidden = true;
  if (!simpleHas("ai") && $("aiPanel") && !$("aiPanel").hidden) $("aiClose").click();
  if (!simpleHas("cal") && CAL.on) { CAL.on = false; calReset(); }
  if (!bfRowOn()) { bfSet(""); simpleFilterOpen(false); } $("optBf").checked = bfRowOn();
  if (simpleHas("side")) simpleLate = false;
  $("optSimple").checked = simpleOn; $("simpleMoreRow").hidden = !simpleOn;
}
function simpleSet(on) { simpleOn = newLook && on; simpleSave(); simpleApply(); render(); }
// One feature on or off. Some need a setting of the board's own to show anything: switching them on sets that too, switching them off leaves it.
function simpleFeature(k, on) {
  if (on) simpleMore.add(k); else simpleMore.delete(k);
  simpleSave();
  if (on) {
    const flip = (id) => { const c = document.getElementById(id); if (c && !c.checked) { c.checked = true; if (c.onchange) c.onchange(); else c.dispatchEvent(new Event("change")); } };
    if (k === "hours" && !planHours) simpleHours(6);
    if (k === "filters") flip("optBf");
    if (k === "tb" && !wf.tb) wfSave("tb", true);
    if (k === "side") setSidebarHidden(false, true);
    if (k === "doc") flip("olOptEnabled");
    if (k === "crypt") flip("cryptOptEnabled");
    if (k === "ai") flip("optAi");
    if (k === "cal") { CAL.offUntil = 0; calEnsure(calVisibleKeys(), () => { render(); if (!CAL.on && !CAL.error && simpleMore.has("cal") && !simpleModal.hidden) simpleCalSetup(); }); }      // none connected yet: on to its setup
  }
  simpleApply(); render();
}
function simpleCalSetup() { simpleClose(); setSettingsOpen(true); document.querySelector('.set-nav [data-sec="cal"]').click(); document.getElementById("calName").focus(); }
function simpleHours(v) { const el = document.getElementById("optHours2"); el.value = String(v); el.onchange(); }

// ---------- Past due: a count at the bottom, only when there is something, and its list beside the week ----------
function simpleLatePaint(n) {                                // n: how many are open, or null while they load
  const b = document.getElementById("simpleLate");
  if (n !== null) { b.dataset.n = n; b.textContent = `Past due ${n}`; }
  b.hidden = !simpleOn || simpleHas("side") || (!Number(b.dataset.n) && !simpleLate); b.setAttribute("aria-expanded", String(simpleLate));
  document.body.classList.toggle("simplelate", simpleOn && simpleLate);
}

// ---------- Filter: the board's filters in a list under a button, so the week stays where it is ----------
const simpleFilterBtn = document.getElementById("simpleFilter");
function simpleFilterOpen(on) { if (on) bfRowEl.style.top = simpleFilterBtn.getBoundingClientRect().bottom + 6 + "px"; document.body.classList.toggle("bfopen", on); simpleFilterBtn.setAttribute("aria-expanded", String(on)); }
function simpleFilterPaint() { simpleFilterBtn.hidden = !bfRowOn(); simpleFilterBtn.classList.toggle("on", !!bfOn); simpleFilterBtn.lastElementChild.textContent = bfOn ? bfOn.name : "Filter"; }
simpleFilterBtn.onclick = () => simpleFilterOpen(!document.body.classList.contains("bfopen"));
document.addEventListener("click", (e) => { if (!simpleFilterBtn.contains(e.target)) simpleFilterOpen(false); });

// ---------- The add box: the same words as in a day's own box ("Dentist fri 3pm"); without a day it goes to today ----------
const simpleInput = document.getElementById("simpleText"), simpleGoes = document.getElementById("simpleGoes");
const simpleDay = (k) => (k === key(todayDate()) ? "today" : weekDays().map(key).includes(k) ? keyToDate(k).toLocaleDateString(undefined, { weekday: "short" }) + " " + keyToDate(k).getDate() : dayLabel(k));
function simpleSays() {
  const text = simpleInput.value.trim(); simpleGoes.textContent = ""; if (!text) return;
  const today = key(todayDate()), p = parseDateWords(text, todayDate(), today), t = parseTime(p ? p.name : text), r = parseRepeat(p ? p.name : text), day = document.createElement("b");
  day.textContent = simpleDay(p ? p.k : today); simpleGoes.append("Goes to ", day);
  if (t) simpleGoes.append(` with a ${fmtTime(t.h, t.mi)} reminder`);
  if (r) simpleGoes.append(`, repeats ${repeatLabel(r)}`);
}
async function simpleAddNow(exact) {
  simpleInput.focus(); if (!simpleInput.value.trim()) return;
  await addTyped(simpleInput, "simple", key(todayDate()), exact, simpleSays);
  if (addDraft.has("simple")) simpleInput.value = addDraft.get("simple");      // couldn't be added: the text is back
  simpleSays();
}
addDrafted(simpleInput, "simple");
simpleInput.addEventListener("input", simpleSays);
simpleInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); simpleAddNow(e.shiftKey); }
  else if (e.key === "Escape") { if (simpleInput.value) { simpleInput.value = ""; addDraft.delete("simple"); simpleSays(); } else simpleInput.blur(); }
});
document.getElementById("simpleGo").onclick = () => simpleAddNow(false);

// ---------- "Turn on more features" ----------
const simpleModal = document.getElementById("simpleModal");
let simpleBack = null;
function simpleOpen(from) {
  const box = document.getElementById("simpleList"); box.textContent = ""; simpleBack = from;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  for (const [head, list] of SIMPLE_FEATURES) {
    const col = mk("section"); col.append(mk("h4", "", head)); box.append(col);
    for (const [k, name, what] of list) {
      if ((k === "doc" && !document.getElementById("olOptEnabled")) || (k === "crypt" && !document.getElementById("cryptOptEnabled"))) continue;      // the add-on isn't here
      const ai = k === "ai" && typeof aiStatus !== "undefined" && aiStatus; if (k === "ai" && !(ai && ai.enabled)) continue;      // only when the server has a model for it
      const row = mk("label", "sfeat"), c = mk("input", "sw"), t = mk("span"); c.type = "checkbox"; c.setAttribute("role", "switch"); c.dataset.feature = k; c.checked = simpleMore.has(k);
      t.append(mk("b", "", name), mk("small", "", what + (ai && ai.provider !== "ollama" ? " The chat and the text it reads go to Anthropic." : ""))); row.append(c, t); col.append(row);
      let hours = null;
      if (k === "hours") {
        hours = mk("label", "shours"); const n = mk("input"); n.type = "number"; n.id = "simpleHoursN"; n.min = "0.5"; n.max = "24"; n.step = "0.5"; hours.append(n, " hours for tasks"); col.append(hours);
        n.onchange = () => { if (Number(n.value) > 0) simpleHours(n.value); n.value = String(planHours); render(); };
      }
      const show = () => { if (hours) { hours.hidden = !c.checked; hours.firstChild.value = String(planHours || 6); } };
      c.onchange = () => { simpleFeature(k, c.checked); show(); }; show();
    }
  }
  simpleModal.hidden = false; box.querySelector("input").focus();
}
function simpleClose() { simpleModal.hidden = true; if (simpleBack && simpleBack.offsetParent) simpleBack.focus(); }
document.getElementById("simpleDone").onclick = document.getElementById("simpleClose").onclick = simpleClose;
simpleModal.addEventListener("click", (e) => { if (e.target === simpleModal) simpleClose(); });
document.getElementById("simpleTurn").onclick = (e) => simpleOpen(e.currentTarget);
document.getElementById("simpleMoreBtn").onclick = () => { setSettingsOpen(false); simpleOpen(settingsBtn); };
document.getElementById("simpleLate").onclick = () => setPeek("showLate", !simpleLate, true);
document.getElementById("optSimple").onchange = (e) => simpleSet(e.target.checked);

// A feature switched on in Settings shows in simple mode too. (Only a click there counts: switches set by the code don't send "change".)
for (const [id, k] of [["optBf", "filters"], ["optHours2", "hours"], ["optHours", "hours"], ["olOptEnabled", "doc"], ["wf_tb", "tb"], ["cryptOptEnabled", "crypt"], ["optAi", "ai"]]) document.addEventListener("change", (e) => {
  if (simpleOn && e.isTrusted && e.target.id === id && (e.target.type === "checkbox" ? e.target.checked : Number(e.target.value) > 0) && !simpleMore.has(k)) { simpleMore.add(k); simpleSave(); simpleApply(); render(); }
});

// The keys of what is hidden do nothing. First in line (capture, before the add-ons load), so it holds for all of them.
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("bfopen")) { e.stopImmediatePropagation(); simpleFilterOpen(false); simpleFilterBtn.focus(); return; }
  if (e.key === "Escape" && !simpleModal.hidden) { e.stopImmediatePropagation(); simpleClose(); return; }
  if (!simpleOn || e.altKey) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
  const what = mod ? (k === "k" ? "search" : k === "\\" ? "side" : e.code === "Backquote" ? "doc" : "") : typing ? "" : k === "b" ? "panes" : "ing".includes(k) ? "side" : "";
  if (what && !simpleHas(what)) { if (mod) e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
simpleApply();
