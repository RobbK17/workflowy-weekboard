/* ---------- Hours in a day: how full a day is, and what could move when it is over ---------- */
const capSkip = new Set(); try { for (const k of JSON.parse(sessionStorage.getItem("capSkip") || "[]")) capSkip.add(String(k)); } catch (e) {}
function capFor(k) {                                         // null: no hours set, a day gone by, or not read yet
  if (!planHours || !simpleHas("hours") || k < key(todayDate()) || !(k in cache)) return null;
  const t = estFor(k), cap = planHours * 60;
  return { ...t, cap, over: Math.max(0, t.mins - cap), room: Math.max(0, cap - t.mins) };
}
// What may move: open tasks right on the day with an estimate. Urgent ones, and any with a time, a date or a repeat, stay.
const capMovable = (k) => (cache[k] || []).filter((n) => { const p = plain(n.name); return !n.completedAt && !n.pending && estOf(n) && prioOf(n) !== 1 && !timeBlockOf(n) && !parseTime(p) && !parseTag(n.name) && !parseRepeat(p) && !BLK_RE.test(p) && !isMirror(n); });
const capGrouped = (k) => prefs.nested !== "off" && (dayBullets[k] || []).some((b) => ((nest[b.id] && nest[b.id].todos) || []).some((t) => !t.completedAt && estOf(t)));
function capSuggest(k, over) {                               // the smallest task that brings the day back within its hours, to the shown day with most room
  const days = weekDays().map(key).filter((d) => d !== k).map((d) => ({ d, c: capFor(d) })).filter((x) => x.c && x.c.room > 0).sort((a, b) => b.c.room - a.c.room || (a.d < b.d ? -1 : 1));
  const fits = capMovable(k).map((n) => ({ n, est: estOf(n), to: (days.find((x) => x.c.room >= estOf(n)) || {}).d })).filter((x) => x.to);
  const rank = (x) => -PRIO_RANK[prioOf(x.n)];
  return fits.sort((a, b) => (b.est >= over) - (a.est >= over) || (a.est >= over ? a.est - b.est : b.est - a.est) || rank(a) - rank(b))[0] || null;
}
function capEl(k) {
  const c = capFor(k); if (!c) return null;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const box = mk("div", "cap" + (c.over ? " over" : "")), bar = mk("div", "mbar" + (c.over ? " over" : c.mins >= c.cap * 0.9 ? " warn" : "")), fill = mk("div"), l = mk("div", "capl");
  fill.style.width = Math.min(100, Math.round((c.mins / c.cap) * 100)) + "%"; bar.appendChild(fill);
  l.append(mk("b", "", `${c.mins ? fmtMins(c.mins) : "0h"} of ${fmtMins(c.cap)}`)); if (c.none) { const n = mk("span", "", `${c.none} no est.`); n.title = `${c.none} open task${c.none === 1 ? " has" : "s have"} no estimate, so the day may be fuller than it looks. Add ~30m to a task, or right-click it.`; l.append(n); }
  box.append(bar, l);
  if (c.over && !capSkip.has(k)) {
    const s = capSuggest(k, c.over), w = mk("div", "capsug"), q = mk("span", "q"), row = mk("div", "row"), all = capMovable(k);
    q.append(mk("b", "", `${fmtMins(c.over)} over. `));
    if (s) {
      q.append("Move ", mk("b", "", shortName(s.n)), ` (${fmtMins(s.est)}) to ${dayLabel(s.to)}?`);
      const go = mk("button", "prim", "Move"); go.type = "button"; go.onclick = () => act(() => moveMany([{ id: s.n.id, from: k, name: shortName(s.n) }], s.to)); row.append(go);
    } else q.append(all.length ? "No day shown has room for one of its tasks." : capGrouped(k) ? "The time is in groups. Move a task from one, or the whole group." : "What's left is urgent, has a set time or has no estimate.");
    if (all.length) { const o = mk("button", "", "Choose…"); o.type = "button"; o.onclick = () => openRoll({ title: `Move tasks from ${dayLabel(k)}`, items: all.map((n) => ({ n, k })), dest: s ? s.to : addDayKey(k, 1) }); row.append(o); }
    const x = mk("button", "x", "✕"); x.type = "button"; x.title = "Don't suggest for this day"; x.setAttribute("aria-label", x.title);
    x.onclick = () => { capSkip.add(k); try { sessionStorage.setItem("capSkip", JSON.stringify([...capSkip].slice(-60))); } catch (e) {} render(); };
    w.append(q, row, x); box.append(w);
  }
  return box;
}

