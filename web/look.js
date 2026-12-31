/* The new look for 2.0, the part that isn't CSS (hidden behind ?look=new, see web/look.css): the Light / Dark / Auto choice and the line icons.
   Runs in the head, after the styles and before the page is drawn, so a dark board doesn't flash white. */
const newLook = document.documentElement.dataset.look === "new";

// ---------- Light, Dark or Auto ----------
// Every dark rule, the add-ons' too, sits in "@media (prefers-color-scheme: dark)". Dark makes those always count, Light never, Auto gives them back.
let themePick = "auto"; try { const v = localStorage.getItem("theme"); if (v === "light" || v === "dark") themePick = v; } catch (e) { /* Auto */ }
const themeOwn = new WeakMap();                              // a dark rule -> its own condition
function themeApply() {
  const pick = newLook ? themePick : "auto";                 // the usual look follows the computer, as it always did
  const walk = (rules) => { for (const r of rules) {
    if (r.media && (themeOwn.has(r) || /prefers-color-scheme:\s*dark/.test(r.media.mediaText))) {
      if (!themeOwn.has(r)) themeOwn.set(r, r.media.mediaText);
      r.media.mediaText = pick === "dark" ? "all" : pick === "light" ? "not all" : themeOwn.get(r);
    } else if (r.cssRules && r.cssRules.length) walk(r.cssRules);
  } };
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch (e) { /* a style sheet of another site */ } }
  if (pick === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = pick;
}
const themeDark = () => (newLook && themePick !== "auto" ? themePick === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
function themeSet(v) {
  themePick = v; try { if (v === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", v); } catch (e) { /* for this visit only */ }
  themeApply();
}
if (newLook) {
  themeApply(); document.querySelector('meta[name="theme-color"]').content = "#312e81";
  window.addEventListener("storage", (e) => { if (e.key === "theme") { themePick = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "auto"; themeApply(); document.dispatchEvent(new Event("themechange")); } });      // changed in another tab
}

// ---------- Line icons ----------
// icoText(el, "🔔 2:30 PM") writes the text with each of these signs in its own <span class="ic">. The usual look shows the sign itself;
// web/look.css draws a line icon there instead. Only for words the board makes: a sign someone typed in a task stays as it is, and so does the 🎉 of "All done".
const ICO = { "🔔": "bell", "🔁": "repeat", "⏱": "clock", "⚠": "warn", "📅": "calendar", "📌": "pin", "⚡": "bolt", "🔒": "lock", "🔓": "unlock", "☐": "box", "☑": "review", "▦": "cards", "☰": "lines", "▥": "cols", "⊞": "open", "⊟": "shut", "⤢": "grow", "⤡": "shrink" };
const ICO_RE = new RegExp("(" + Object.keys(ICO).join("|") + ")", "u");
function icoText(el, text) {
  el.textContent = "";
  for (const t of text.split(ICO_RE)) {
    if (!ICO[t]) { if (t) el.append(t); continue; }
    const s = document.createElement("span"); s.className = "ic"; s.dataset.i = ICO[t]; s.textContent = t; s.setAttribute("aria-hidden", "true"); el.appendChild(s);
  }
}
const icoPart = (sign) => { if (!newLook) return document.createTextNode(sign); const s = document.createElement("span"); icoText(s, sign); return s.firstChild; };      // one sign, to put in front of other words
const icoHtml = (sign) => `<span class="ic" data-i="${ICO[sign]}" aria-hidden="true">${sign}</span>`;
