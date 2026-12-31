/* ---------- Board filters: show only part of the week ----------
   They work on the tasks already on the board, so nothing is asked of WorkFlowy. Cards that don't match stay in the page
   (hidden or dimmed), so dragging a card between two others still knows about the ones in between. */
const bfRowEl = document.getElementById("bfRow"), bfModal = document.getElementById("bfModal");
const BF_DEFAULTS = [{ name: "P1–P2", q: "p:1-2" }, { name: "30 min or less", q: "est:<=30m" }];
function bfParse(q) {                                        // -> { test(node, group) } or { bad: "what it didn't understand" }
  const tests = [], bad = [];
  const has = (n, w) => { const t = (plain(n.name) + "\n" + plain(n.note || "")).toLowerCase(); if (!/^[#@]/.test(w)) return t.includes(w); for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!/[\p{L}\p{N}_-]/u.test(t[i + w.length] || " ")) return true; return false; };
  for (const m of String(q || "").matchAll(/(-?)(?:(p|est|under|due|is):)?(?:"([^"]*)"?|(\S+))/gi)) {
    const neg = !!m[1], k = (m[2] || "").toLowerCase(), v = (m[3] !== undefined ? m[3] : m[4]).trim().toLowerCase(); let f = null, r;
    if (!v) continue;
    if (!k) f = (n, b) => has(n, v) || !!(b && has(b, v));
    else if (k === "under") f = (n, b) => !!b && plain(b.name).toLowerCase().includes(v);
    else if (k === "p") { if (v === "none") f = (n) => !prioOf(n); else if (v === "any") f = (n) => !!prioOf(n); else if ((r = /^([1-4])(?:-([1-4]))?$/.exec(v))) { const a = Math.min(r[1], r[2] || r[1]), z = Math.max(r[1], r[2] || r[1]); f = (n) => prioOf(n) >= a && prioOf(n) <= z; } }
    else if (k === "est") {
      if (v === "none") f = (n) => !estOf(n); else if (v === "any") f = (n) => !!estOf(n);
      else if ((r = /^(<=|>=|<|>)?(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?$/.exec(v)) && (r[2] || r[3])) { const mins = Math.round(Number(r[2] || 0) * 60) + Number(r[3] || 0), op = r[1] || "<="; f = (n) => { const e = estOf(n); return !!e && (op === "<" ? e < mins : op === "<=" ? e <= mins : op === ">" ? e > mins : e >= mins); }; }
    }
    if (f) tests.push(neg ? (n, b) => !f(n, b) : f); else bad.push(m[0].trim());
  }
  if (bad.length) return { bad: bad.join(" ") + (/(^|\s)-?(due|is):/i.test(bad.join(" ")) ? " (due: and is: only work in Reports > Saved filters)" : "") };
  return tests.length ? { test: (n, b) => tests.every((t) => t(n, b)) } : { bad: "" };
}
const BF_HM = /^([01]\d|2[0-3]):[0-5]\d$/;
function bfList() {
  let l = BF_DEFAULTS; try { const v = JSON.parse(localStorage.getItem("boardFilters") || "null"); if (Array.isArray(v)) l = v; } catch (e) {}
  return l.filter((f) => f && typeof f.name === "string" && f.name && typeof f.q === "string" && bfParse(f.q).test).slice(0, 12)
    .map((f) => ({ name: f.name.slice(0, 30), q: f.q, auto: f.auto && Array.isArray(f.auto.days) && BF_HM.test(f.auto.from || "") && BF_HM.test(f.auto.to || "") && f.auto.from < f.auto.to ? { days: f.auto.days.filter((d) => d >= 0 && d <= 6), from: f.auto.from, to: f.auto.to } : null }));
}
const bfStore = (l) => { try { localStorage.setItem("boardFilters", JSON.stringify(l)); } catch (e) {} };
const bfRowOn = () => { if (!simpleHas("filters")) return false; try { return localStorage.getItem("bfRow") === "true"; } catch (e) { return false; } };      // off until it is switched on in Settings
const bfOthers = (v) => { try { localStorage.setItem("bfOthers", v); } catch (e) {} };
const bfDim = () => { try { return localStorage.getItem("bfOthers") === "dim"; } catch (e) { return false; } };
let bfOn = null, bfEdit = -1;                                 // the filter in use { name, q, test }, kept for this browser tab
function bfSet(name) {
  const f = bfRowOn() && name ? bfList().find((x) => x.name === name) : null; bfOn = f ? { ...f, test: bfParse(f.q).test } : null;
  try { if (bfOn) sessionStorage.setItem("bfOn", bfOn.name); else sessionStorage.removeItem("bfOn"); } catch (e) {}
}
// A filter with hours turns on and off by itself; picking another by hand holds until the next such switch.
const bfDue = () => { const d = new Date(), hm = pad2(d.getHours()) + ":" + pad2(d.getMinutes()), f = bfList().find((x) => x.auto && x.auto.days.includes(d.getDay()) && x.auto.from <= hm && hm < x.auto.to); return f ? f.name : ""; };
function bfTick(quiet) {
  if (!bfRowOn()) return;
  let was = ""; const now = bfDue(); try { was = sessionStorage.getItem("bfAuto") || ""; } catch (e) {}
  if (now === was) return;
  try { sessionStorage.setItem("bfAuto", now); } catch (e) {}
  bfSet(now); if (!quiet) redrawSoon();
}
{ let n = ""; try { n = sessionStorage.getItem("bfOn") || ""; } catch (e) {} bfSet(n); bfTick(true); }
const bfOut = (n, b) => !!bfOn && !bfOn.test(n, b);
const bfEntryOut = (e) => !!bfOn && (e.kind === "group" ? !e.todos.some((t) => !bfOut(t, e.b)) && !bfOn.test(e.b) : bfOut(e.n, e.b));
function bfMark(e, el) { if (bfEntryOut(e)) el.classList.add("fout"); return el; }
function bfOpenOf(k) { let n = 0; for (const t of cache[k] || []) if (!t.completedAt && !bfOut(t)) n++; if (prefs.nested !== "off") for (const b of dayBullets[k] || []) for (const t of (nest[b.id] && nest[b.id].todos) || []) if (!t.completedAt && !bfOut(t, b)) n++; return n; }
const bfOpen = (k, open) => (bfOn && open ? `${bfOpenOf(k)} of ${open}` : open);
function bfHidden(ents) {
  if (!bfOn || bfDim()) return null;
  const n = ents.reduce((s, e) => s + (e.kind === "group" ? e.todos.filter((t) => !(e.hideDone && t.completedAt) && bfOut(t, e.b)).length : bfOut(e.n, e.b) ? 1 : 0), 0); if (!n) return null;
  const b = document.createElement("button"); b.type = "button"; b.className = "bfhid"; b.textContent = `${n} hidden`; b.title = `Not in the filter “${bfOn.name}”. Click to show everything.`; b.onclick = () => { bfSet(""); render(); };
  return b;
}
// Selected tasks a filter hides are let go, also when the filter switched on by itself: Move, Done and Delete never touch what you can't see.
function bfUnpick() {
  if (!bfOn || bfDim() || planMode || !sel.size) return;
  let n = 0; for (const [id, s] of [...sel]) if (s.group ? bfEntryOut({ kind: "group", b: s.n, todos: ((nest[id] && nest[id].todos) || []).filter((t) => !t.completedAt) }) : bfOut(s.n, s.bullet)) { sel.delete(id); n++; }
  if (n) { updateSelBar(); showToast(`${n} selected task${n === 1 ? " is" : "s are"} hidden by “${bfOn.name}”, so ${n === 1 ? "it isn't" : "they aren't"} selected any more`, false); }
}
function bfPaint() {
  bfUnpick();
  const board = document.getElementById("board"); board.classList.toggle("bfhide", !!bfOn && !bfDim()); board.classList.toggle("bfdim", !!bfOn && bfDim());
  if (newLook) filterPaint();
  bfRowEl.hidden = !bfRowOn(); if (bfRowEl.hidden) return;
  const held = document.activeElement && bfRowEl.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  bfRowEl.textContent = "";
  const add = (id, text, title, on, go, when) => { const b = document.createElement("button"); b.type = "button"; b.dataset.f = id; b.textContent = text; if (when) { const s = document.createElement("small"); s.textContent = when; b.append(s); } b.title = title; if (on !== null) b.setAttribute("aria-pressed", String(on)); b.onclick = go; bfRowEl.appendChild(b); if (held === id) b.focus(); };
  add("", newLook ? "All tasks" : "All", "Show every task", !bfOn, () => { bfSet(""); render(); });
  for (const f of bfList()) { const on = !!bfOn && bfOn.name === f.name; add("f:" + f.name, f.name, `Show only: ${f.q}` + (f.auto ? ` (turns on by itself, ${f.auto.from} to ${f.auto.to})` : ""), on, () => { bfSet(on ? "" : f.name); render(); }, newLook ? bfWhen(f) : ""); }
  if (newLook) { bfRowEl.append(document.createElement("hr")); add("dim", bfDim() ? "Hide the others instead" : "Dim the others instead", "What happens to the tasks a filter leaves out", null, () => { bfOthers(bfDim() ? "hide" : "dim"); render(); }); }
  add("+", newLook ? "+ New filter…" : "+ Filter", "Add, change or remove filters", null, () => bfOpenWin());
  if (bfOn) { const days = [...new Set([...weekDays().map(key), ...(span === 5 && !prefs.hideWkend ? fullWeekKeys() : [])])], all = days.reduce((s, k) => s + openCount(k), 0), n = days.reduce((s, k) => s + bfOpenOf(k), 0), i = document.createElement("span"); i.className = "bfinfo"; i.textContent = `${n} open shown, ${all - n} ${bfDim() ? "dimmed" : "hidden"}`; bfRowEl.appendChild(i); }
}
const bf$ = (id) => document.getElementById(id);
function bfForm(i) {
  const l = bfList(), f = l[i]; bfEdit = f ? i : -1;
  bf$("bfFormHead").textContent = f ? `Change “${f.name}”` : "New filter"; bf$("bfSave").textContent = f ? "Save" : "Add filter"; bf$("bfNew").hidden = !f; bf$("bfMsg").textContent = "";
  bf$("bfQ").value = f ? f.q : ""; bf$("bfName").value = f && f.name !== f.q ? f.name : ""; bf$("bfAuto").checked = !!(f && f.auto); bf$("bfWhen").hidden = !(f && f.auto);
  bf$("bfFrom").value = f && f.auto ? f.auto.from : "09:00"; bf$("bfTo").value = f && f.auto ? f.auto.to : "17:00";
  const on = f && f.auto ? f.auto.days : [1, 2, 3, 4, 5]; bf$("bfDays").textContent = "";
  for (const d of [1, 2, 3, 4, 5, 6, 0]) { const b = document.createElement("button"); b.type = "button"; b.dataset.d = d; b.textContent = DAY_NAMES[d].slice(0, 2); b.setAttribute("aria-label", DAY_NAMES[d]); b.setAttribute("aria-pressed", String(on.includes(d))); b.onclick = () => b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); bf$("bfDays").appendChild(b); }
}
function bfDraw() {
  const l = bfList(); bf$("bfList").textContent = "";
  l.forEach((f, i) => {
    const r = document.createElement("div"), s = document.createElement("span"), sm = document.createElement("small"), e = document.createElement("button"), x = document.createElement("button"); r.className = "bfr";
    s.textContent = f.name; sm.textContent = [f.name !== f.q && f.q, f.auto && `${f.auto.days.map((d) => DAY_NAMES[d]).join(", ")}, ${f.auto.from} to ${f.auto.to}`].filter(Boolean).join(" · "); s.appendChild(sm);
    e.type = x.type = "button"; e.textContent = "Change"; e.onclick = () => { bfForm(i); bf$("bfQ").focus(); };
    x.textContent = "Remove"; x.onclick = () => { bfStore(l.filter((_, j) => j !== i)); if (bfOn && bfOn.name === f.name) bfSet(""); bfForm(-1); bfDraw(); render(); };
    r.append(s, e, x); bf$("bfList").appendChild(r);
  });
  const tags = new Map(); for (const k in cache) for (const n of [...cache[k], ...(dayBullets[k] || []).flatMap((b) => (nest[b.id] && nest[b.id].todos) || [])]) for (const m of plain(n.name).matchAll(/(?:^|\s)(#[\p{L}\p{N}_-]+)/gu)) tags.set(m[1].toLowerCase(), (tags.get(m[1].toLowerCase()) || 0) + 1);
  const have = new Set(l.map((f) => f.q)), sug = [...[...tags].sort((a, b) => b[1] - a[1]).map((t) => ({ name: t[0], q: t[0] })).slice(0, 8), ...fltList().filter((f) => bfParse(f.q).test)].filter((f) => !have.has(f.q));
  bf$("bfSug").textContent = ""; for (const f of sug) { const b = document.createElement("button"); b.type = "button"; b.textContent = f.name; b.title = f.q; b.onclick = () => { bf$("bfQ").value = f.q; bf$("bfName").value = f.name === f.q ? "" : f.name; bf$("bfSave").focus(); }; bf$("bfSug").appendChild(b); }
  document.querySelectorAll("#bfOth button").forEach((b) => { const on = (b.dataset.o === "dim") === bfDim(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
}
function bfOpenWin() { bfModal.hidden = false; bfForm(-1); bfDraw(); modalFocusIn(bfModal, bf$("bfQ")); }
function bfCloseWin() { bfModal.hidden = true; modalFocusBack(bfModal); }
bf$("bfClose").onclick = bfCloseWin; bfModal.addEventListener("click", (e) => { if (e.target === bfModal) bfCloseWin(); });
bf$("bfNew").onclick = () => bfForm(-1); bf$("bfAuto").onchange = () => { bf$("bfWhen").hidden = !bf$("bfAuto").checked; };
document.querySelectorAll("#bfOth button").forEach((b) => (b.onclick = () => { bfOthers(b.dataset.o); bfDraw(); render(); }));
bf$("bfForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = bf$("bfQ").value.trim(), name = bf$("bfName").value.trim() || q.slice(0, 30), r = bfParse(q), l = bfList(), say = (t) => { bf$("bfMsg").textContent = t; };
  if (!r.test) return say(q ? "Didn't understand " + r.bad : "Type what to show, for example #work.");
  if (l.some((f, i) => i !== bfEdit && f.name.toLowerCase() === name.toLowerCase())) return say(`There is already a filter called “${name}”.`);
  if (bfEdit < 0 && l.length >= 12) return say("12 filters is the most that fit. Remove one first.");
  let auto = null;
  if (bf$("bfAuto").checked) {
    auto = { days: [...document.querySelectorAll("#bfDays [aria-pressed=true]")].map((b) => Number(b.dataset.d)), from: bf$("bfFrom").value, to: bf$("bfTo").value };
    if (!auto.days.length) return say("Choose at least one day."); if (!(auto.from && auto.to && auto.from < auto.to)) return say("The end time has to be after the start time.");
  }
  const f = { name, q, auto }, old = bfEdit >= 0 ? l[bfEdit].name : "";
  if (bfEdit >= 0) l[bfEdit] = f; else l.push(f);
  bfStore(l); if (bfEdit < 0 || (bfOn && bfOn.name === old)) bfSet(name); bfTick(); bfForm(-1); bfDraw(); render(); if (old) return; bfCloseWin();
});
{ const o = document.getElementById("optBf"); o.checked = bfRowOn(); o.onchange = () => { try { localStorage.setItem("bfRow", String(o.checked)); } catch (e) {} if (!o.checked) { bfSet(""); try { sessionStorage.removeItem("bfAuto"); } catch (e) {} } else bfTick(); render(); }; }

