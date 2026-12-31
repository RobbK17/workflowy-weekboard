/* The phone page's "Move or copy to…": one menu for a task, a group, a checklist and (from the Document view add-on) any line.
     openMoveTo(n, more)    more, for a line that isn't in this page's own lists: { from: { pid, day }, reload(), undoTo(label, run) }
   A move is one request, however much is inside. A copy is built line by line from what WorkFlowy has now, up to 300 lines and 12 levels.
   window.wbPlaces: functions that give more places, [{ id, name }] (Document view's recent documents). */

// Where a line is now: { pid, day }. day: the day or the Inbox its list belongs to, when it does.
function moveSource(n) {
  if (zoom.length && (zkids[zoomTop().id] || []).some((x) => x.id === n.id)) return { pid: zoomTop().id, day: zoom[0].day || null, zoomed: true };
  if (listsLoc && libraryList(n.id)) return { pid: listsLoc.id, day: null };
  return whereIs(n.id) || groupWhere(n.id) || { pid: n.parent_id || sel, day: null };
}
// The groups and headings it can go into: [{ b, day }]. A day shows one level only, so there it is for tasks; under an Inbox heading anything can go.
function moveGroups(n, from) {
  const fits = (b) => b.id !== n.id && b.id !== from.pid && !isChecklist(b), task = typeOf(n) === "todo";
  if (from.zoomed) return (zkids[from.pid] || []).filter((b) => fits(b) && /^(bullets|h[1-3])$/.test(typeOf(b))).map((b) => ({ b, day: from.day }));
  const days = [...new Set([from.day, view === "day" ? sel : null, inbox && inbox.id].filter(Boolean))];
  return days.flatMap((k) => (bullets[k] || []).filter((b) => fits(b) && (task || (inbox && k === inbox.id && isHead(b)))).map((b) => ({ b, day: k })));
}
const placeName = (k) => (inbox && k === inbox.id ? inbox.name : ISO_DAY.test(k || "") ? dayText(k) : "");
const lineName = (n) => dropRepeat(dropLeads(dropMeta(shown(n.name)))) || "(untitled)", mvName = (n) => { const x = lineName(n); return x.length > 32 ? x.slice(0, 31) + "…" : x; };      // without !list and the like

function openMoveTo(n, more) {
  const it = { n, ...more, from: (more && more.from) || moveSource(n), copy: false }, from = it.from;
  // what is right under it: for the text at the top, and for a new checklist
  it.kids = call("GET", `/nodes?parent_id=${n.id}`).then((d) => ((d && d.nodes) || []).slice().sort((a, b) => a.priority - b.priority)); it.kids.catch(() => {});
  openSheet((s) => {
    head(s, `“${mvName(n)}”`, placeName(from.day) ? (inbox && from.day === inbox.id ? "In " : "On ") + placeName(from.day) : " ");
    const sub = s.querySelector(".sub"), where = sub.textContent.trim();
    it.kids.then((k) => { if (k.length) sub.textContent = [where, `${k.length} line${k.length === 1 ? "" : "s"} inside`].filter(Boolean).join(" · "); }, () => {});
    const seg = mvEl("div", "mvseg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Move or copy");
    const sides = [["Move", false], ["Copy", true]].map(([label, v]) => { const b = mvEl("button", "", label); b.type = "button"; b.onclick = () => { it.copy = v; press(); }; seg.append(b); return [b, v]; });
    const press = () => { for (const [b, v] of sides) b.setAttribute("aria-pressed", String(v === it.copy)); for (const x of s.querySelectorAll("[data-here]")) x.hidden = !it.copy; };
    if (navigator.onLine === false) { sides[1][0].disabled = true; sides[1][0].title = "Copying needs a connection"; }
    s.append(seg);

    s.append(mvEl("div", "mvh", "To a day"));
    // today, tomorrow and next Monday; a day it is on already gives way to the next one
    const days = mvEl("div", "mvdays"), t0 = today(), three = [], toDay = (k) => ({ id: k, day: k, what: "to " + dayText(k) });
    for (const d of [t0, addDays(t0, 1), addDays(mondayOf(t0), 7), ...[2, 3, 4, 5].map((i) => addDays(t0, i))]) if (three.length < 3 && key(d) !== from.pid && !three.some((x) => key(x) === key(d))) three.push(d);
    for (const d of three.sort((a, b) => a - b)) {
      const k = key(d), b = mvEl("button", "", k === key(t0) ? "Today" : k === key(addDays(t0, 1)) ? "Tomorrow" : d.toLocaleDateString(undefined, { weekday: "long" })); b.type = "button";
      b.append(mvEl("small", "", d.toLocaleDateString(undefined, { month: "short", day: "numeric" }))); b.onclick = () => sendTo(it, toDay(k)); days.append(b);
    }
    const other = mvEl("button", "", "Other…"); other.type = "button"; other.append(mvEl("small", "", "Pick a date")); days.append(other); s.append(days);
    other.onclick = () => {
      if (other.dataset.open) return; other.dataset.open = "1"; const di = document.createElement("input"), row = mvEl("div", "row"), g = mvEl("button", "go", "To this date"); di.type = "date"; di.value = ISO_DAY.test(from.day || "") ? from.day : sel; di.setAttribute("aria-label", "Date"); g.type = "button";
      g.onclick = () => { if (ISO_DAY.test(di.value)) sendTo(it, toDay(di.value)); }; row.append(g); days.after(di, row);
    };

    s.append(mvEl("div", "mvh", "To a place"));
    const row = (icon, label, small, fn, next) => { const b = mvEl("button", "mvrow"); b.type = "button"; const t = mvEl("span", "mvt", label); if (small) t.append(mvEl("small", "", small)); const ic = mvEl("i"); signText(ic, icon); b.append(ic, t); if (next) b.append(mvEl("b", "", "›")); b.onclick = fn; s.append(b); return b; };
    if (from.zoomed && zoomParent()) row("⇤", "Out one level", "", () => sendTo(it, { id: zoomParent(), day: from.day, what: "out one level" }));
    else if (!from.zoomed && from.day && from.pid !== from.day) { const p = (bullets[from.day] || []).find((b) => b.id === from.pid), kind = p && inbox && from.day === inbox.id && isHead(p) ? "section" : "group"; row("⇤", `Out of its ${kind}`, "", () => sendTo(it, { id: from.day, day: from.day, what: `out of its ${kind}` })); }
    if (inbox && from.pid !== inbox.id) row("📥", inbox.name, "", () => sendTo(it, { id: inbox.id, day: inbox.id, what: "to " + inbox.name }));
    if (listsLoc && n.id !== listsLoc.id) {
      const list = isChecklist(n), there = from.pid === listsLoc.id;
      if (!there || !list) row("☑", "Checklists", list ? "" : "As a new checklist, or into one you have", () => (list ? sendList(it) : pickList(it)), true);
      else row("☑", "Checklists", "A second list, with its own ticks", () => sendTo(it, { id: listsLoc.id, what: "to Checklists" })).dataset.here = "1";      // it is there already: only to copy it
    }
    const groups = moveGroups(n, from);
    if (groups.length) row(newLook ? "☰" : "▸", "A group", from.zoomed ? "In this list" : [...new Set(groups.map((g) => placeName(g.day)))].join(", "), () => pickGroup(it, groups), true);
    const known = new Set([n.id, from.pid, inbox && inbox.id, listsLoc && listsLoc.id, "None"]), docs = [];
    for (const f of window.wbPlaces || []) try { for (const d of f()) if (!known.has(d.id)) { known.add(d.id); docs.push(d); } } catch (e) { console.error("Add-on places failed:", e); }
    if (docs.length) { s.append(mvEl("div", "mvh", "To a recent document")); for (const d of docs.slice(0, 3)) row("📄", shown(d.name) || "(untitled)", "", () => sendTo(it, { id: d.id, far: true, what: `to “${mvName(d)}”` })); }
    sbtn(s, "🔍 Search for another place…", () => {
      openSearch("", { onHit: (h) => sendTo(it, { id: h.id, far: true, what: `to “${mvName(h)}”` }) });
      $("sheet").querySelector("h3").textContent = `${it.copy ? "Copy" : "Move"} “${mvName(n)}” into…`; $("sheet").querySelector(".sub").textContent = "Tap the line it should go into.";
    });
    sbtn(s, "Cancel", closeSheet, "cancel"); press();
  });
}
function mvEl(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

/* ---------- its second steps ---------- */
function pickGroup(it, groups) {
  openSheet((s) => {
    head(s, `${it.copy ? "Copy" : "Move"} “${mvName(it.n)}”`, "Into which group?");
    for (const { b, day } of groups) { const x = sbtn(s, "▸ " + (shown(b.name) || "(untitled)"), () => sendTo(it, { id: b.id, day, what: `to “${mvName(b)}”` })); if (!it.from.zoomed && placeName(day)) x.append(mvEl("small", "mvs", placeName(day))); }
    sbtn(s, "Cancel", closeSheet, "cancel");
  });
}
async function pickList(it) {
  let kids; try { kids = await it.kids; } catch (e) { closeSheet(); err(e.message); return; }
  const { n, from } = it, seen = new Set([n.id, from.pid]), lists = [];
  for (const c of listsCache) if (!seen.has(c.id)) { seen.add(c.id); lists.push({ c, day: listDay(c) || null }); }
  for (const k of Object.keys(allOf).filter((k) => ISO_DAY.test(k) && (k === sel || k >= key(today()))).sort()) for (const c of allOf[k]) if (isChecklist(c) && !seen.has(c.id)) { seen.add(c.id); lists.push({ c, day: k }); }
  openSheet((s) => {
    head(s, `${it.copy ? "Copy" : "Move"} “${mvName(n)}”`, "Into which checklist?");
    if (wf.notes && (kids.length || typeOf(n) !== "todo")) sbtn(s, "＋ A new checklist", () => sendAsList(it, kids)).append(mvEl("small", "mvs", "It becomes a list of its own"));
    for (const { c, day } of lists) {
      const p = clProg[c.id], open = p ? p.total - p.done : null, info = [day ? "On " + dayText(day) : "", open === null ? "" : `${open} open item${open === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
      const b = sbtn(s, "☑ " + lineName(c), () => sendTo(it, { id: c.id, day: allOf[day] && allOf[day].some((x) => x.id === c.id) ? day : null, what: `to “${mvName(c)}”` }, { box: !kids.length && typeOf(n) !== "todo" })); if (info) b.append(mvEl("small", "mvs", info));
    }
    if (s.children.length === 2) s.append(mvEl("div", "sub", "No checklists yet"));
    sbtn(s, "Cancel", closeSheet, "cancel");
  });
}
// "Keep showing it on Wed": the list lives in Checklists and shows on that day too, like "Show on a day…"
function mvKeep(s, day) {
  const l = mvEl("label", "mvkeep"), t = mvEl("span", "mvt", "Keep showing it on " + dayText(day)), c = document.createElement("input"); c.type = "checkbox"; c.checked = true;
  t.append(mvEl("small", "", "The list is in Checklists, and on that day too")); l.append(t, c); s.append(l); return c;
}
function mvGo(s, it, fn) {
  const row = mvEl("div", "row"), c = mvEl("button", "", "Cancel"), g = mvEl("button", "go", it.copy ? "Copy" : "Move"); c.type = g.type = "button"; c.onclick = closeSheet; g.onclick = fn; row.append(c, g); s.append(row);
}
const toLists = (it) => ({ id: listsLoc.id, what: "to Checklists" });
function sendList(it) {
  const day = !it.copy && ISO_DAY.test(it.from.pid || "") ? it.from.pid : null; if (!day) return sendTo(it, toLists(it));
  openSheet((s) => { head(s, `Move “${mvName(it.n)}” to Checklists`, "It keeps its items and what is ticked."); const c = mvKeep(s, day); mvGo(s, it, () => sendTo(it, toLists(it), { pin: c.checked ? day : "" })); });
}
function sendAsList(it, kids) {
  const dots = kids.filter((k) => typeOf(k) === "bullets"), day = !it.copy && ISO_DAY.test(it.from.pid || "") ? it.from.pid : null;
  const go = (boxes, pin) => sendTo(it, toLists(it), { list: true, boxes: boxes ? dots : [], pin });
  if (!dots.length && !day) return go(false, "");
  openSheet((s) => {
    head(s, `“${mvName(it.n)}” as a checklist`, dots.length ? `${dots.length} of its ${kids.length} line${kids.length === 1 ? "" : "s"} ${dots.length === 1 ? "is a plain bullet" : "are plain bullets"}` : ""); let r = null, c = null;
    if (dots.length) { const opts = [["Give every line a tick box", dots.length === 1 ? "The bullet becomes a task" : `The ${dots.length} bullets become tasks`], ["Leave the bullets as they are", "They show in the list without a tick box"]].map(([a, b], i) => { const l = mvEl("label", "mvopt"), x = document.createElement("input"), t = mvEl("span", "mvt", a); x.type = "radio"; x.name = "mvbox"; x.checked = !i; t.append(mvEl("small", "", b)); l.append(x, t); s.append(l); return x; }); r = opts[0]; }
    if (day) c = mvKeep(s, day);
    mvGo(s, it, () => go(r && r.checked, c && c.checked ? day : ""));
  });
}

/* ---------- doing it ---------- */
// dest: { id, day?, far?, what }. opt: { list: mark it as a checklist, boxes: lines in it that become tasks, box: it becomes a task itself, pin: the day a list keeps showing on }
async function sendTo(it, dest, opt = {}) {
  const { n, from } = it, name = mvName(n); closeSheet();
  if (!it.copy && dest.id === from.pid) { toast("It's already there"); return; }
  if (n.id === dest.id) { toast("It can't go into itself"); return; }
  const days = [...new Set([from.day, dest.day, ISO_DAY.test(dest.id) ? dest.id : null].filter(Boolean))], lists = !!listsLoc && [from.pid, dest.id].some((id) => id === listsLoc.id || libraryList(id));
  const again = async () => { if (lists) await loadLists().catch(() => {}); await reloadDays(days); if (it.reload) await it.reload(); };
  const done = (label, run) => { const undo = async () => { await run(); await again(); }; if (it.undoTo) it.undoTo(label, undo); else pushUndo(label, undo); return again().catch((e) => err(e.message)); };
  try {
    if (dest.far || it.reload) await fitsIn(dest.id, n.id);
    if (it.copy) { const c = await copyLines(n, dest, opt); err(""); await done(`Copied “${name}” ${dest.what}${c.files ? ". Attached files stay with the original" : ""}`, () => call("DELETE", `/nodes/${c.id}`).then(() => removeNode(c.id))); return; }
    const type = (x, v) => async () => { const old = typeOf(x), set = async (t) => { await call("POST", `/nodes/${x.id}`, { layoutMode: t }); x.data = { ...(x.data || {}), layoutMode: t }; }; await set(v); return () => set(old); };
    const steps = (opt.boxes || []).map((k) => type(k, "todo")), pinned = listDay(n), leaves = !!listsLoc && from.pid === listsLoc.id;
    if (opt.box) steps.push(type(n, "todo"));
    if (opt.list && typeOf(n) === "todo") steps.push(type(n, "bullets"));
    if (opt.list || opt.pin || (leaves && pinned)) steps.push(() => markLine(n, (t) => { if (opt.list && !LIST_RE.test(plain(t))) t = withMarker(t, LIST_RE, "!list"); return withMarker(t, DAYPIN_RE, opt.pin ? "!d" + opt.pin : ""); }, [LIST_RE, DAYPIN_RE]));
    steps.push(async () => { const places = await keepPlaces([{ id: n.id, parent: from.pid }]); await call("POST", `/nodes/${n.id}/move`, { parent_id: dest.id, position: "bottom" }); return () => { places.begin(); return places.back(from.pid, n.id); }; });
    const undo = await inSteps(steps); removeNode(n.id); listsCache = listsCache.filter((x) => x.id !== n.id); err(""); draw(); await done(`Moved “${name}” ${dest.what}`, undo);
  } catch (e) { await again().catch(() => {}); err(e.message); }
}
// Runs changes that belong together; each gives back its undo. When one fails, the ones before it are taken back. Gives the undo of all of them,
// which goes on where it stopped when it is tried again.
async function inSteps(steps) {
  const did = [], back = async () => { while (did.length) { await patient(did[did.length - 1]); did.pop(); } };
  for (const f of steps) try { did.push(await patient(f)); }
  catch (e) { const some = did.length; let half = false; try { await back(); } catch (x) { half = true; } throw new Error((half ? "It wasn't moved, but some of its lines were changed: " : some ? "Nothing was moved: " : "") + e.message); }
  return back;
}
// A line can't go into itself or into something inside it, and not into a table.
async function fitsIn(dest, id) {
  const seen = new Set();
  for (let p = dest; p && p !== "None" && !seen.has(p); ) {
    if (p === id) throw new Error("It can't go into a line that is inside it.");
    seen.add(p); const r = await patient(() => callLive("GET", `/nodes/${p}`)), nd = r && (r.node || r);
    if (p === dest && nd && typeOf(nd) === "table") throw new Error("That is a table. Choose another place.");
    p = nd && nd.parent_id;
  }
}
async function copyLines(n, dest, opt) {
  const snap = await patient(() => snapshotTree({ ...n })), all = []; (function walk(s) { all.push(s); s.children.forEach(walk); })(snap); snap.name = await liveName(n);
  if (snap.truncated) throw new Error("It is too big to copy here (more than 300 lines or 12 levels). Moving it works.");
  if (all.some((s) => s.layoutMode === "table")) throw new Error("It has a table in it, which can't be copied here. Moving it works.");
  for (const s of all) if (REPEAT_RE.test(plain(s.name))) s.name = withMarker(s.name, REPEAT_RE, "");      // or both would make a next one
  if (DAYPIN_RE.test(plain(snap.name))) snap.name = withMarker(snap.name, DAYPIN_RE, "");
  if (opt.list) { snap.name = withMarker(snap.name, LIST_RE, "!list"); if (snap.layoutMode === "todo") snap.layoutMode = "bullets"; }
  if (opt.boxes && opt.boxes.length) for (const s of snap.children) if (s.layoutMode === "bullets") s.layoutMode = "todo";
  if (opt.box) snap.layoutMode = "todo";
  let made = 0; const run = async (fn) => { const r = await patient(fn); if (r && r.item_id && ++made < all.length && all.length > 5) toast(`Copying… ${made} of ${all.length}`); return r; };
  try { await restoreTree(dest.id, snap, run); }
  catch (e) { let left = false; if (snap.madeId) try { await patient(() => callLive("DELETE", `/nodes/${snap.madeId}`)); } catch (x) { left = true; } throw new Error((left ? "Only a part was copied: " : "Nothing was copied: ") + e.message); }
  return { id: snap.madeId, files: all.some((s) => isFileLine(s)) };
}
