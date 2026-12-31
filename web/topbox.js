/* ---------- The new look's top bar: one box that adds a task or searches, and the Filter button ----------
   The box is off until it is switched on in Settings > Week board > Appearance, and kept in this browser, like the theme. Simple mode has its own
   box (web/simple.js), so this one is for the full board. The styles are in web/topbox.css. */
let boxPick = false; if (newLook) try { boxPick = localStorage.getItem("topBox") === "1"; } catch (e) { /* the Search button */ }
const tb$ = (id) => document.getElementById(id), topBox = tb$("topBox"), topText = tb$("topText"), topSays = tb$("topSays"), topHits = tb$("topHits"), topOpen = tb$("topOpen"), topGo = tb$("topGo");
const boxOn = () => boxPick && !simpleOn;

// ---------- What both add boxes share: where the task will go, and adding it (without a day it goes to today) ----------
const boxDay = (k) => (k === key(todayDate()) ? "today" : weekDays().map(key).includes(k) ? keyToDate(k).toLocaleDateString(undefined, { weekday: "short" }) + " " + keyToDate(k).getDate() : dayLabel(k));
function boxGoes(el, text, short) {
  el.textContent = ""; if (!(text = text.trim())) return;
  const today = key(todayDate()), p = parseDateWords(text, todayDate(), today), t = parseTime(p ? p.name : text), r = parseRepeat(p ? p.name : text), day = document.createElement("b");
  day.textContent = boxDay(p ? p.k : today); el.append("Goes to ", day);
  if (t) el.append(short ? `, ${fmtTime(t.h, t.mi)}` : ` with a ${fmtTime(t.h, t.mi)} reminder`);
  if (r) el.append(`, repeats ${repeatLabel(r)}`);
}
async function boxAdd(inp, draft, exact, says) {
  if (!inp.value.trim()) return;
  await addTyped(inp, draft, key(todayDate()), exact, says);
}

// ---------- Add or Search ----------
let topMode = "add", topAdd = "", topFind = "";              // what is typed in each: going back to Add never brings a search along
let topHitsFor = null, topActive = -1, topTimer = null, topToken = 0;
function topPaint() {
  const find = topMode === "find";
  tb$("topAddBtn").setAttribute("aria-pressed", String(!find)); tb$("topFindBtn").setAttribute("aria-pressed", String(find));
  topText.placeholder = find ? "Search your outline" : "Add a task, such as Dentist fri 3pm"; topText.setAttribute("aria-label", find ? "Search your outline" : "Add a task"); topText.enterKeyHint = find ? "search" : "done";
  topText.title = find ? "" : "Date words work: tomorrow, fri, next mon, 11/5, in 3 days. So do a time after them (fri 3pm) and repeats (every monday). Without a day it goes to today. Shift+Enter adds it exactly as typed.";
  if (find) { topText.setAttribute("role", "combobox"); topText.setAttribute("aria-controls", "topHits"); topText.setAttribute("aria-autocomplete", "list"); } else for (const a of ["role", "aria-controls", "aria-autocomplete", "aria-expanded", "aria-activedescendant"]) topText.removeAttribute(a);
  topGo.hidden = find || !topText.value.trim();
}
function topAddSays() { if (topMode !== "add") return; boxGoes(topSays, topText.value, true); topGo.hidden = !topText.value.trim(); }
function topSet(mode) {
  if (mode !== topMode) {
    if (topMode === "add") { topAdd = topText.value; if (!topFind) topFind = topAdd.trim(); } else topFind = topText.value;
    topMode = mode; topText.value = mode === "add" ? topAdd : topFind;
  }
  topShut(); topSays.textContent = ""; topPaint();
  if (mode === "find") { if (topText.value.trim()) topSearch(); } else topAddSays();
}
function topShut() { clearTimeout(topTimer); topToken++; topHits.hidden = true; topHits.textContent = ""; topHitsFor = null; topActive = -1; if (topMode === "find") { topText.setAttribute("aria-expanded", "false"); topText.removeAttribute("aria-activedescendant"); } }
const topRows = () => [...topHits.querySelectorAll("[role=option]")];
function topPick(i) { topActive = i; topRows().forEach((r, n) => { r.setAttribute("aria-selected", String(n === i)); if (n === i) { topText.setAttribute("aria-activedescendant", r.id); r.scrollIntoView({ block: "nearest" }); } }); }
// Where a result is, short: a task on a day says the day, anything else its last two levels.
function topWhere(path) { const p = path.map(maskTokens), last = p[p.length - 1] || "Top level"; return parseDayName(last) || p.slice(-2).join(" › ") || last; }
const parseDayName = (s) => { const m = /^((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*, [A-Z][a-z]{2})[a-z]* (\d{1,2})(, \d{4})?$/.exec(s.trim()); return m ? `${m[1]} ${m[2]}${m[3] && m[3].slice(2) !== String(todayDate().getFullYear()) ? m[3] : ""}` : ""; };
async function topSearch() {
  clearTimeout(topTimer); const q = topText.value.trim(), token = ++topToken; if (!q) { topShut(); topSays.textContent = ""; return; }
  if (!searchCount) topSays.textContent = "Reading your outline…";
  let r; const on = (c) => (c.checked ? "1" : "0");
  try { r = await api("/search?" + new URLSearchParams({ q, offset: "0", limit: "6", done: on(fCompleted), todos: on(fTodos), notes: on(fNotes) })); }
  catch (e) { if (token === topToken) { topShut(); topSays.textContent = "Couldn't search: " + e.message; } return; }
  if (token !== topToken || topMode !== "find") return;
  searchCount = r.count; topHits.textContent = ""; topHitsFor = q; topSays.textContent = r.total ? `${r.total.toLocaleString()} found` : "Nothing found";
  const row = (cls, go) => { const d = document.createElement("div"); d.className = cls; d.id = "topHit" + topHits.childElementCount; d.setAttribute("role", "option"); d.onclick = go; topHits.append(d); return d; };
  for (const h of r.hits) { const d = row("tophit", () => { topLeave(); openItem(h.id, true); }), w = document.createElement("small"); w.textContent = topWhere(h.path); d.append(hitTitle(h, r.terms), w); }
  row("topall", () => { const v = topText.value; topLeave(); searchInput.value = v; openSearch(); }).textContent = r.total > r.hits.length ? `All ${r.total.toLocaleString()} results` : "Open the search window";
  topHits.hidden = false; topText.setAttribute("aria-expanded", "true"); topPick(0);
}
function topLeave() { topSet("add"); topFold(); topText.blur(); }          // a result was opened: the next thing typed is a task again
function boxFind() {                                         // Ctrl+K: the box, unless it is off or something lies over it (a window, the Document view)
  if (boxOn() && !document.querySelector(".modal:not([hidden])")) {
    const at = topBox.classList.contains("fold") && !topBox.classList.contains("open") ? topOpen : topBox, r = at.getBoundingClientRect();
    if (at.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) { topUnfold(); topSet("find"); topText.focus(); topText.select(); return; }
  }
  openSearch();
}
// The Add half of the box, whatever it shows now: a task that couldn't be added comes back here, never into a search.
const topAdding = { isConnected: true, get value() { return topMode === "add" ? topText.value : topAdd; }, set value(v) { if (topMode === "add") topText.value = v; else topAdd = v; } };
topText.addEventListener("input", () => { if (topMode === "add") return topAddSays(); clearTimeout(topTimer); topTimer = setTimeout(topSearch, 150); });
const topAddNow = async (exact) => { topText.focus(); await boxAdd(topAdding, "top", exact, topAddSays); if (addDraft.has("top")) { topAdding.value = addDraft.get("top"); addDraft.delete("top"); } topAddSays(); };      // couldn't be added: the text is back
topText.addEventListener("keydown", async (e) => {
  if (e.isComposing) return;
  if (e.key === "Enter" && topMode === "add") { e.preventDefault(); topAddNow(e.shiftKey); }
  else if (e.key === "Enter") { e.preventDefault(); if (topText.value.trim() && topHitsFor !== topText.value.trim()) await topSearch(); const r = topRows()[topActive]; if (r && topMode === "find") r.click(); }      // typed faster than it searches: wait for these words' own results
  else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && topMode === "find" && !topHits.hidden) { e.preventDefault(); topPick(Math.max(0, Math.min(topRows().length - 1, topActive + (e.key === "ArrowDown" ? 1 : -1)))); }
  else if (e.key === "Escape") {
    e.stopPropagation();
    if (topMode === "find") topSet("add"); else if (topText.value) { topText.value = ""; topAddSays(); } else { topFold(); topText.blur(); }
  }
});
tb$("topAddBtn").onclick = () => { topSet("add"); topText.focus(); }; tb$("topFindBtn").onclick = () => { topSet("find"); topText.focus(); topText.select(); };
topGo.onclick = () => topAddNow(false);
topHits.addEventListener("mousedown", (e) => e.preventDefault());      // the box keeps the cursor
topBox.addEventListener("focusout", (e) => { if (topBox.contains(e.relatedTarget)) return; if (topMode === "find") topShut(); if (!topText.value.trim()) { topSet("add"); topFold(); } });
topText.addEventListener("focus", () => { if (topMode === "find" && topHits.hidden && topText.value.trim()) topSearch(); });
document.addEventListener("mousedown", (e) => { if (topBox.classList.contains("open") && !topBox.contains(e.target) && !topOpen.contains(e.target)) topFold(); });

// A narrow window: a button in its place, which opens the box over the top bar.
function topUnfold() { if (topBox.classList.contains("fold")) { topBox.classList.add("open"); topOpen.setAttribute("aria-expanded", "true"); } }
function topFold() { topBox.classList.remove("open"); topOpen.setAttribute("aria-expanded", "false"); }
topOpen.onclick = () => { topUnfold(); topText.focus(); };
function topFit() {
  if (!boxOn()) return;
  const room = topBox.parentNode.clientWidth - (topFilter.hidden ? 0 : topFilter.offsetWidth + 8), fold = room < 400;
  topBox.classList.toggle("fold", fold); topBox.parentNode.classList.toggle("folded", fold); if (!fold) topFold(); topOpen.hidden = !fold; topOpen.classList.toggle("tiny", room < 150);
}

// ---------- Filter: the board's filters in a list under a button, so the week stays where it is ----------
const topFilter = tb$("topFilter"), topFilterX = tb$("topFilterX");
const filterBtn = () => (simpleOn ? tb$("simpleFilter") : tb$("topFilterBtn"));
function filterOpen(on) {
  if (on) { const r = filterBtn().getBoundingClientRect(); bfRowEl.style.top = r.bottom + 6 + "px"; bfRowEl.style.right = Math.max(8, Math.min(innerWidth - 272, innerWidth - (simpleOn ? r.right : topFilter.getBoundingClientRect().right))) + "px"; }
  document.body.classList.toggle("bfopen", on); filterBtn().setAttribute("aria-expanded", String(on));
}
function filterPaint() {
  if (!newLook) return;                                      // the usual look keeps its row
  const s = tb$("simpleFilter"), on = bfRowOn();
  s.hidden = !on || !simpleOn; topFilter.hidden = !on || simpleOn; topFilterX.hidden = !bfOn;
  for (const b of [s, topFilter]) { b.classList.toggle("on", !!bfOn); b.querySelector(".fname").textContent = bfOn ? bfOn.name : "Filter"; }
  topFit();
}
function bfWhen(f) {                                         // a filter that turns on by itself: when is that?
  if (!f.auto || !f.auto.days.length) return "";
  const d = new Date(), hm = pad2(d.getHours()) + ":" + pad2(d.getMinutes()), say = (t) => fmtTime(...t.split(":").map(Number));
  if (f.auto.days.includes(d.getDay()) && f.auto.from <= hm && hm < f.auto.to) return "until " + say(f.auto.to);
  for (let i = 0; i < 8; i++) { const w = (d.getDay() + i) % 7; if (f.auto.days.includes(w) && (i || hm < f.auto.from)) return i ? `${DAY_NAMES[w]} ${say(f.auto.from)}` : `on at ${say(f.auto.from)}`; }
  return "";
}
if (newLook) {
  tb$("optBf").parentNode.querySelector("small").textContent = "Adds a Filter button at the top of the board. Pick a filter there to show only some tasks, such as #work.";
  for (const id of ["simpleFilter", "topFilterBtn"]) tb$(id).onclick = () => { const on = !document.body.classList.contains("bfopen"); filterOpen(on); if (on) { const f = bfRowEl.querySelector("[aria-pressed=true]") || bfRowEl.querySelector("button"); if (f) f.focus({ focusVisible: false }); } };
  topFilterX.onclick = () => { bfSet(""); render(); tb$("topFilterBtn").focus(); };
  document.addEventListener("click", (e) => { if (!filterBtn().contains(e.target)) filterOpen(false); });
  bfRowEl.addEventListener("keydown", (e) => { const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (!d) return; const l = [...bfRowEl.querySelectorAll("button")]; e.preventDefault(); l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); });
  window.addEventListener("resize", () => filterOpen(false));
  try { new ResizeObserver(topFit).observe(topBox.parentNode); } catch (e) { /* no observer: fitted when it is switched on */ }
}

function boxApply() {
  const on = boxOn(); document.body.classList.toggle("topbox", on); topBox.hidden = !on; if (!on) { topOpen.hidden = true; topBox.parentNode.classList.remove("folded"); topShut(); }
  tb$("searchBtn").hidden = on; tb$("optTopBox").checked = boxPick; tb$("topBoxRow").hidden = simpleOn;
  topPaint(); topAddSays(); filterPaint();
}
tb$("optTopBox").onchange = (e) => { boxPick = e.target.checked; try { if (boxPick) localStorage.setItem("topBox", "1"); else localStorage.removeItem("topBox"); } catch (err) { /* for this visit only */ } boxApply(); };
boxApply();
