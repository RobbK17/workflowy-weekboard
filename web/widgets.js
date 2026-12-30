/* ---------- Sidebar widgets (Settings > Sidebar) ----------
   Under the calendar: Today (what is left of today, whatever week is shown), Waiting on (open lines tagged #waiting, the
   longest untouched first), Pinned lines and the Daily notes. Each can be switched off and moved; "stack" shows all of
   them, "tabs" one at a time. Choices: localStorage widgets ({ order, off }), wgLayout and wgPins ([{ id, name }]), shared
   between browsers with the other settings; wgTab and wgShut (folded) are this browser's own. POST /widgets reads the
   server's copy of the outline; nothing here downloads it more often than the board already does. */
const WG = { today: ["Today", "What is left today: events, timed tasks, then the rest. Shown whatever week you look at."], waiting: ["Waiting on", "Open lines tagged #waiting, the longest untouched first."],
  pins: ["Pinned lines", "Lines you open often. Right-click a card, or a line in Document view, to pin it."], notes: ["Daily notes", "The day's notes, with a box to add lines."] };
const wgEl = { today: document.getElementById("wgToday"), waiting: document.getElementById("wgWaiting"), pins: document.getElementById("wgPinned"), notes: outliner };
const wgGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const wgSetLs = (k, v) => { try { localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) {} };
const wgCfg = (() => {
  const c = wgGet("widgets", {}) || {}, order = (Array.isArray(c.order) ? c.order : []).filter((x, i, a) => WG[x] && a.indexOf(x) === i);
  for (const x of Object.keys(WG)) if (!order.includes(x)) order.push(x);
  return { order, off: new Set(Array.isArray(c.off) ? c.off.filter((x) => WG[x]) : ["notes"]) };
})();
let wgLay = "stack"; try { if (localStorage.getItem("wgLayout") === "tabs") wgLay = "tabs"; } catch (e) {}
let wgTab = "today"; try { wgTab = localStorage.getItem("wgTab") || "today"; } catch (e) {}
const wgShut = new Set([].concat(wgGet("wgShut", [])));
let wgPinList = [].concat(wgGet("wgPins", [])).filter((p) => p && typeof p.id === "string").slice(0, 50);
let wgData = null, wgAt = 0, wgErr = "", wgBusy = null, wgAll = false, wgTodayAsk = "";
const wgShown = () => wgCfg.order.filter((x) => !wgCfg.off.has(x));
const wgName = (raw) => digText(withMarker(raw || "", /(^|\s)#waiting(?=$|[\s.,;!?)<])/i, ""));

function wgLayout() {
  const shown = wgShown(), side = document.getElementById("side"), tabs = document.getElementById("wgTabs"), tabbed = wgLay === "tabs" && shown.length > 1;
  if (!shown.includes(wgTab)) wgTab = shown[0] || "";
  const notes = shown.includes("notes") && (!tabbed || wgTab === "notes");
  side.classList.toggle("tabbed", tabbed); side.classList.toggle("nonotes", !notes);
  wgCfg.order.forEach((x, i) => { wgEl[x].style.order = 10 + i; wgEl[x].hidden = !shown.includes(x) || (tabbed && wgTab !== x); });
  tabs.hidden = !tabbed; tabs.style.order = 9;
  tabs.replaceChildren(...(tabbed ? shown.map((x) => { const b = digEl("button", null, WG[x][0].replace(" lines", "")); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(x === wgTab)); b.onclick = () => { wgTab = x; wgSetLs("wgTab", x); wgLayout(); }; return b; }) : []));
  wgPaint();
}
function wgBox(x, info, rows, empty) {
  const box = wgEl[x], shut = wgShut.has(x) && wgLay !== "tabs", top = (box.querySelector(".wgl") || {}).scrollTop || 0;
  box.classList.toggle("shut", shut);
  const h = digEl("h3"), b = digEl("button", "wgh"); b.type = "button"; b.setAttribute("aria-expanded", String(!shut)); b.append(digEl("i", null, shut ? "▸" : "▾"), WG[x][0]);
  b.onclick = () => { if (wgLay === "tabs") return; if (shut) wgShut.delete(x); else wgShut.add(x); wgSetLs("wgShut", [...wgShut]); wgPaint(); };
  h.append(b, digEl("span", null, info || "")); box.replaceChildren(h);
  if (shut) return;
  const l = digEl("div", "wgl"); if (rows.length) l.append(...rows); else l.append(digEl("div", "wge", empty)); box.append(l); l.scrollTop = top;
}
function wgRow(o) {                                          // { text, sub, when, late, open, tick, x, dot, title, done }
  const r = digEl("div", "wgr" + (o.done ? " done" : ""));
  if (o.tick) { const c = digEl("input"); c.type = "checkbox"; c.setAttribute("aria-label", "Mark “" + o.text + "” done"); c.onchange = () => { c.disabled = true; o.tick(); }; r.append(c); }
  if (o.dot) { const d = digEl("i", "wgdot"); d.style.background = o.dot; r.append(d); }
  const t = digEl(o.open ? "button" : "span", "wgt", o.text); if (o.open) { t.type = "button"; t.onclick = o.open; } if (o.title) t.title = o.title; if (o.sub) t.append(digEl("small", null, o.sub)); r.append(t);
  if (o.when) r.append(digEl("span", "wgw" + (o.late ? " late" : ""), o.when));
  if (o.x) { const x = digEl("button", "wgx", "✕"); x.type = "button"; x.title = o.xt; x.setAttribute("aria-label", o.xt); x.onclick = o.x; r.append(x); }
  return r;
}
const wgOpen = (id) => openItem(id, true);
function wgOpenDoc(id) {                                     // a pinned line opens as a document, or in the item window without Document view
  const dv = window.wbOutline && window.wbOutline.autoColumns, sw = document.querySelector(".olswitch");
  if (dv && !(sw && sw.hidden)) { dv.open(); dv.choose(id); } else wgOpen(id);
}
function wgToday() {
  const k = key(todayDate());
  if (!(k in cache)) {
    wgBox("today", "", [], "Loading…");
    if (wgTodayAsk !== k) { wgTodayAsk = k; digRead([k]).then(() => calEnsure([k]).catch(() => {})).then(() => wgPaint(), () => {}).finally(() => { if (!(k in cache)) wgTodayAsk = ""; }); }
    return;
  }
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), timed = [], loose = [], ev = (CAL.on && CAL.days[k]) || { timed: [] };
  for (const e of ev.timed) if (e.e > nowM) timed.push({ at: e.s, o: { text: e.title || "(busy)", when: digClock(e.s), dot: e.color || "var(--accent)", title: digClock(e.s) + "–" + digClock(e.e) + (e.cal ? " · " + e.cal : "") } });
  const add = (n, b) => {
    if (n.completedAt || n.pending) return;
    const tb = timeBlockOf(n), rm = tb ? null : parseTime(plain(n.name)), at = tb ? tb.mins : rm ? rm.h * 60 + rm.mi : null, est = estOf(n);
    const o = { text: digText(n.name), sub: b ? "in " + digText(b.name) : "", open: () => wgOpen(n.id), tick: () => wgTick(n, k, b), when: at != null ? digClock(at) : est ? "~" + fmtMins(est) : "" };
    if (at != null) { o.late = at + (est || 30) < nowM; timed.push({ at, o }); } else loose.push(o);
  };
  for (const n of cache[k] || []) add(n);
  if (prefs.nested !== "off") for (const b of dayBullets[k] || []) for (const t of (nest[b.id] && nest[b.id].todos) || []) add(t, b);
  timed.sort((a, b) => a.at - b.at);
  const all = timed.map((x) => x.o).concat(loose), tasks = all.filter((o) => o.tick).length, free = calFreeOn() ? calDayFree(k) : null;
  const rows = all.slice(0, wgAll ? all.length : 8).map(wgRow);
  if (all.length > 8) { const m = digEl("button", "wgmore", wgAll ? "Show fewer" : `+ ${all.length - 8} more`); m.type = "button"; m.onclick = () => { wgAll = !wgAll; wgPaint(); }; rows.push(m); }
  wgBox("today", `${tasks} open` + (free && !free.over && !free.allBusy ? ` · ${fmtMins(free.free)} free` : ""), rows, (cache[k] || []).some((n) => n.completedAt) ? "All done for today." : "Nothing planned today.");
}
function wgTick(n, k, b) {
  const parent = b ? b.id : k;
  act(async () => {
    await call("POST", `/nodes/${n.id}/complete`); n.completedAt = Math.floor(Date.now() / 1000); mirrorSync(n);
    if (!b) await loadDay(k);
    pushUndo(`Completed “${shortName(n)}”`, async () => { await call("POST", `/nodes/${n.id}/uncomplete`); n.completedAt = null; await reloadParents([parent]); });
  });
}
function wgAge(at) {
  if (!at) return null;
  const d0 = todayDate(), d = new Date(at); d.setHours(0, 0, 0, 0); return Math.max(0, Math.round((d0 - d) / 864e5));
}
function wgWaiting() {
  const list = (wgData && wgData.waiting) || [];
  wgBox("waiting", wgData ? String(list.length) : "", list.map((x) => {
    const d = wgAge(x.modified);
    return wgRow({ text: wgName(x.name), sub: x.path.join(" › "), when: d == null ? "" : d === 0 ? "today" : d + (d === 1 ? " day" : " days"), late: d >= 7, open: () => wgOpen(x.id), title: d == null ? "" : "Last changed " + new Date(x.modified).toLocaleDateString() });
  }), wgErr || (wgData ? "Nothing. Add #waiting to a line to see it here until it's done." : "Loading…"));
}
function wgPins() {
  const got = new Map(((wgData && wgData.pins) || []).map((x) => [x.id, x]));
  wgBox("pins", wgPinList.length ? String(wgPinList.length) : "", wgPinList.map((p) => {
    const x = got.get(p.id), gone = x && x.gone;
    return wgRow({ text: digText(x && x.name != null ? x.name : p.name), sub: gone ? "Not in the outline any more" : x ? x.path.join(" › ") : "", done: x && x.done, open: gone ? null : () => wgOpenDoc(p.id), x: () => wbPins.toggle(p.id, p.name), xt: "Unpin" });
  }), "Right-click a card, or a line in Document view, and choose “Pin to the sidebar”.");
}
function wgPaint() {
  if (wgEl.today.contains(document.activeElement) && document.activeElement.type === "checkbox") document.activeElement.blur();
  if (!wgEl.today.hidden) wgToday(); if (!wgEl.waiting.hidden) wgWaiting(); if (!wgEl.pins.hidden) wgPins();
}
function wgLoad(fresh) {                                     // the waiting and pinned lines, from the server's copy
  const need = wgShown().some((x) => x === "waiting" || x === "pins"); if (!need) return Promise.resolve();
  if (wgBusy) return wgBusy;
  wgAt = Date.now();
  return (wgBusy = (async () => {
    try {
      const r = await fetch("/widgets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pins: wgPinList.map((p) => p.id), refresh: !!fresh }) }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
      wgData = j; wgErr = "";
    } catch (e) { wgErr = "Couldn't read these lines: " + e.message; }
    wgBusy = null; wgPaint();
  })());
}
let wgTimer = 0;
function wgBoardDrawn() {                                    // the board was drawn again: something may have changed
  wgPaint(); clearTimeout(wgTimer); wgTimer = setTimeout(() => { if (Date.now() - wgAt > 3000) wgLoad(); }, 1200);
}
window.wbPins = {
  has: (id) => wgPinList.some((p) => p.id === id),
  toggle(id, name) {
    const had = wbPins.has(id);
    if (!had && wgPinList.length >= 50) { showToast("50 lines are pinned already. Unpin one first.", false); return; }
    wgPinList = had ? wgPinList.filter((p) => p.id !== id) : wgPinList.concat({ id, name: String(name || "").slice(0, 300) });
    wgSetLs("wgPins", wgPinList); wgPaint(); if (!had) { wgBusy = null; wgLoad(); }
    showToast((had ? "Unpinned “" : "Pinned “") + digText(name).slice(0, 40) + "”" + (!had && wgCfg.off.has("pins") ? " (switch on Pinned lines in Settings > Sidebar to see it)" : ""), false);
  },
};
function wgSettings() {
  document.getElementById("wgSet").replaceChildren(...wgCfg.order.map((x, i) => {
    const r = digEl("div", "wgset"), l = digEl("label"), c = digEl("input"), s = digEl("span", null, WG[x][0]); c.type = "checkbox"; c.id = "wgOn-" + x; c.checked = !wgCfg.off.has(x); s.append(digEl("small", null, WG[x][1])); l.append(c, s);
    c.onchange = () => { if (c.checked) wgCfg.off.delete(x); else wgCfg.off.add(x); wgSave(); };
    const mv = (d, t, label) => { const b = digEl("button", null, t); b.type = "button"; b.title = label; b.setAttribute("aria-label", label + ": " + WG[x][0]); b.disabled = i + d < 0 || i + d >= wgCfg.order.length; b.onclick = () => { wgCfg.order.splice(i, 1); wgCfg.order.splice(i + d, 0, x); wgSave(); }; return b; };
    r.append(l, mv(-1, "↑", "Move up"), mv(1, "↓", "Move down")); return r;
  }));
  document.querySelectorAll("#wgLay button").forEach((b) => { b.classList.toggle("on", b.dataset.lay === wgLay); b.setAttribute("aria-pressed", String(b.dataset.lay === wgLay)); });
}
function wgSave() { wgSetLs("widgets", { order: wgCfg.order, off: [...wgCfg.off] }); wgSettings(); wgLayout(); if (!wgData) wgLoad(); }
document.querySelectorAll("#wgLay button").forEach((b) => { b.onclick = () => { wgLay = b.dataset.lay; wgSetLs("wgLayout", wgLay); wgSettings(); wgLayout(); }; });
setInterval(() => { if (!document.hidden && !wgEl.today.hidden && !wgEl.today.contains(document.activeElement)) wgToday(); }, 60000);     // the free time, and what is late
wgSettings(); wgLayout(); wgLoad();

