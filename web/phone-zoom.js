/* ---------- zoom: open a bullet, heading or group to see and edit everything under it ---------- */
const zoomTop = () => zoom[zoom.length - 1];
function openBtn(n) {
  const b = document.createElement("button"); b.type = "button"; b.className = "zopen"; b.textContent = "›";
  b.setAttribute("aria-label", "Open " + (shown(n.name) || "item")); b.onclick = (ev) => { ev.stopPropagation(); zoomInto(n); };
  return b;
}
async function loadZoom() {
  if (!zoom.length) return;
  const t = zoomTop();
  try { const d = await call("GET", `/nodes?parent_id=${t.id}`); zkids[t.id] = ((d && d.nodes) || []).sort((x, y) => x.priority - y.priority); }
  catch (e) { err(e.message); if (!zkids[t.id] && !/No saved copy/.test(e.message)) zkids[t.id] = []; }      // no copy: it says so, not that it is empty
}
async function zoomInto(n, meta) {
  closeSheet();
  if (!zoom.length) {
    const w = meta ? { pid: null, day: meta.day } : (whereIs(n.id) || groupWhere(n.id));
    zoom.push({ id: n.id, name: n.name, up: w ? w.pid : null, day: w ? w.day : null, from: w && inbox && w.day === inbox.id ? inbox.name : w && ISO_DAY.test(w.day || "") ? dayText(w.day) : "Board" });
  } else zoom.push({ id: n.id, name: n.name });
  delete zkids[n.id]; draw(); $("list").scrollTop = 0;
  await loadZoom(); draw();
}
// out of an opened line: the list it came from is read again, since things may have changed
function readAfterZoom(root) { if (root && root.day) reloadDays([root.day]); else loadWeek(true); if (listsLoc) loadLists().catch(() => {}); }
// one level back (or out of the zoom)
function zoomTo(depth) {
  const root = zoom[0], leaving = depth === 0;
  zoom = zoom.slice(0, depth); closeSheet(); err(""); draw();
  if (leaving) readAfterZoom(root);
  else loadZoom().then(draw);
}
const zoomParent = () => (zoom.length > 1 ? zoom[zoom.length - 2].id : zoom[0].up);
function drawZoom(list) {
  const top = zoomTop();
  $("dayname").textContent = dropMeta(shown(top.name)) || "(untitled)";
  const bar = document.createElement("div"); bar.className = "zbar";
  const back = document.createElement("button"); back.type = "button"; back.textContent = "‹ Back"; back.setAttribute("aria-label", "Back"); back.onclick = () => zoomTo(zoom.length - 1);
  bar.appendChild(back);
  const crumb = (label, depth, cur) => { const c = document.createElement("button"); c.type = "button"; c.className = "zc" + (cur ? " cur" : ""); c.textContent = label; if (!cur) c.onclick = () => zoomTo(depth); bar.appendChild(c); };
  const dayRoot = zoom[0].id === zoom[0].day;                      // opened from the day heading: the day is the first crumb, so it is not shown twice
  if (!dayRoot) crumb(zoom[0].from, 0, false);
  zoom.forEach((z, i) => { if (!(dayRoot && i === 0)) { const sep = document.createElement("span"); sep.textContent = "›"; bar.appendChild(sep); } const nm = dropMeta(shown(z.name)) || "(untitled)"; crumb(nm.length > 18 ? nm.slice(0, 17) + "…" : nm, i + 1, i === zoom.length - 1); });
  const lib = libraryList(top.id);
  if (lib) { const dayBtn = document.createElement("button"); dayBtn.type = "button"; const on = listDay(lib); dayBtn.textContent = on ? "On " + dayText(on) : "Show on a day"; dayBtn.onclick = () => openListDay(lib); bar.appendChild(dayBtn); }
  list.appendChild(bar);
  const kids = zkids[top.id];
  if (!kids) { const m = document.createElement("div"); m.className = "empty"; m.textContent = waitText(); list.appendChild(m); return; }
  if (!kids.length) { const m = document.createElement("div"); m.className = "empty"; m.textContent = "Nothing under this yet"; list.appendChild(m); }
  let num = 0;
  for (const c of kids) { if (typeOf(c) === "numbered") { num++; c._num = num; } else num = 0; list.appendChild(cardEl(c, null, true)); }
  const wrap = document.createElement("div"); wrap.className = "zadd";
  wrap.appendChild(addRowEl(top.id, "+ Add item", "Add an item to " + (shown(top.name) || "this item"), true, async (name, kind) => {
    const req = { parent_id: top.id, name, position: "bottom" }; if (kind !== "bullets") req.layoutMode = kind;
    const res = await call("POST", "/nodes", req);
    const id = res && (res.item_id || res.id || (res.node && res.node.id));
    (zkids[top.id] = zkids[top.id] || []).push({ id: id || "tmp" + Date.now(), name, note: "", priority: 1e9, completedAt: null, data: { layoutMode: kind } });
    err(""); draw(); focusZoomAdd();
    loadZoom().then(zoomRedraw).catch(() => {});
  }));
  list.appendChild(wrap);
}
function focusZoomAdd() { const a = document.querySelector("#list .zadd .gadd"); if (a) a.focus(); }
function zoomRedraw() {
  const cur = document.activeElement, isAdd = !!(cur && cur.classList && cur.classList.contains("gadd"));
  if (isAdd && cur.value) return;
  draw(); if (isAdd) focusZoomAdd();
}
function openZoomMenu(n) {
  const isTask = typeOf(n) === "todo";
  openSheet((s) => {
    head(s, shown(n.name) || "(empty)");
    if (plainEditable(n)) {
      sbtn(s, "✎ Edit", () => openEdit(n)); copyItem(s, n);
      if (isTask) sbtn(s, timeOf(plain(n.name)) ? "⏰ Change reminder…" : "⏰ Set reminder…", () => openReminder(n));
      if (isTask) sbtn(s, parseRepeat(plain(n.name)) ? "🔁 Change repeat…" : "🔁 Repeat…", () => openRepeat(n));
      if (isTask && wf.tb) sbtn(s, parseTimeBlock(plain(n.name)) ? "🕐 Change time block…" : "🕐 Time block…", () => openTimeBlock(n));
    } else { const p = document.createElement("div"); p.className = "sub"; p.textContent = "Encrypted text can only be edited on the desktop page."; s.appendChild(p); copyItem(s, n); }
    sbtn(s, "› Open", () => zoomInto(n));
    sbtn(s, "→ Move or copy to…", () => openMoveTo(n));
    sbtn(s, "⇄ Change type…", () => openType(n));
    addonItems(s, n);
    sbtn(s, "🗑 Delete", () => openDelete(n), "danger");
    sbtn(s, "Close", closeSheet, "cancel");
  });
}
