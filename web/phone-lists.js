function dayChecklists(k) {
  const local = (allOf[k] || []).filter(isChecklist);
  const pinned = listsCache.filter((c) => listDay(c) === k && !local.some((n) => n.id === c.id));
  return local.concat(pinned);
}
function checklistRow(c) {
  const d = document.createElement("div"); d.className = "nl cl"; const pr = clProg[c.id];
  const ti = document.createElement("span"); ti.className = "cl-t"; ti.append(icoPart("☑"), " " + (dropMeta(shown(c.name)) || "(checklist)"));
  const ct = document.createElement("span"); ct.className = "cl-n"; ct.textContent = pr ? `${pr.done}/${pr.total}` : "";
  const ch = document.createElement("span"); ch.className = "cl-c"; ch.textContent = "›"; ch.setAttribute("aria-hidden", "true");
  d.append(ti, ct, ch); d.setAttribute("aria-label", "Open checklist " + (dropMeta(shown(c.name)) || "") + (pr ? `, ${pr.done} of ${pr.total} done` : ""));
  d.onclick = () => zoomInto(c);
  return d;
}
function withMore(row, c) {
  const more = document.createElement("button"); more.type = "button"; more.className = "more"; more.textContent = "⋯"; more.setAttribute("aria-label", "Checklist options");
  more.onclick = (ev) => { ev.stopPropagation(); openListMenu(c); }; row.appendChild(more); return row;
}
function checklistBand(k) {
  const items = dayChecklists(k);
  if (!items.length) return null;
  const clbox = document.createElement("div"); clbox.className = "clbox"; clbox.setAttribute("aria-label", "Checklists");
  for (const c of items) clbox.appendChild(withMore(checklistRow(c), c));
  return clbox;
}
// A checklist is a !list bullet under the Checklists location. Show on a day puts that same list on one day.
function openChecklist() {
  if (!listsLoc) return;
  openSheet((s) => {
    head(s, "New checklist");
    const ta = document.createElement("textarea"); ta.placeholder = "Name of the checklist"; ta.rows = 1; s.appendChild(ta);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Create";
    g.onclick = async () => {
      const v = ta.value.replace(/\s*\n\s*/g, " ").trim();
      if (!v) { closeSheet(); return; }
      g.disabled = true;
      try {
        const name = escapeMarkup(v) + " !list";
        const r = await call("POST", "/nodes", { parent_id: listsLoc.id, name, layoutMode: "bullets", position: "bottom" });
        const node = { id: r.item_id, parent_id: listsLoc.id, name, note: "", priority: 1e9, data: { layoutMode: "bullets" }, completedAt: null };
        listsCache.push(node); clProg[node.id] = { done: 0, total: 0 }; err(""); closeSheet(); draw(); zoomInto(node);
      } catch (e) { err(e.message); closeSheet(); }
    };
    row.append(c, g); s.appendChild(row);
    setTimeout(() => ta.focus(), 50);
  });
}
function libraryList(id) { return listsCache.find((c) => c.id === id) || null; }
function openListDay(n) {
  openSheet((s) => {
    const cur = listDay(n);
    head(s, "Show on a day", (dropMeta(shown(n.name)) || "Checklist") + (cur ? " · " + dayText(cur) : ""));
    const setDay = async (day) => {
      closeSheet();
      try { await markLine(n, (t) => withMarker(t, DAYPIN_RE, day ? "!d" + day : ""), [DAYPIN_RE]); const z = zoom.find((x) => x.id === n.id); if (z) z.name = n.name; err(""); draw(); }
      catch (e) { err(e.message); }
    };
    const t0 = today();
    for (const [label, d] of [["Today", t0], ["Tomorrow", addDays(t0, 1)], ["Next Monday", addDays(mondayOf(t0), 7)]]) sbtn(s, `${label} · ${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`, () => setDay(key(d)));
    const di = document.createElement("input"); di.type = "date"; di.value = cur || key(t0); s.appendChild(di);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Show on this date";
    g.onclick = () => { if (!ISO_DAY.test(di.value)) return; setDay(di.value); };
    row.append(c, g); s.appendChild(row);
    if (cur) sbtn(s, "Not on a day", () => setDay(""), "danger");
  });
}
function openRenameList(n) {
  if (!plainEditable(n)) return;                               // the box would show, and save, something else than the encrypted text
  openSheet((s) => {
    head(s, "Rename checklist");
    const ta = document.createElement("textarea"); ta.rows = 1; ta.value = dropMeta(shown(n.name)); s.appendChild(ta);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Save";
    g.onclick = async () => {
      const v = ta.value.replace(/\s*\n\s*/g, " ").trim();
      if (!v) { closeSheet(); return; }
      g.disabled = true;
      const day = listDay(n), next = escapeMarkup(v) + " !list" + (day ? " !d" + day : "");
      try { if (await mineOk(n, next)) { await call("POST", `/nodes/${n.id}`, { name: next }); n.name = next; } const z = zoom.find((x) => x.id === n.id); if (z) z.name = n.name; err(""); closeSheet(); draw(); }
      catch (e) { err(e.message); closeSheet(); }
    };
    row.append(c, g); s.appendChild(row);
    setTimeout(() => ta.focus(), 50);
  });
}
function openListMenu(n) {                                  // of a list in Checklists, or one that is a line on a day itself
  const lib = libraryList(n.id), day = lib ? listDay(n) : (whereIs(n.id) || {}).day;
  openSheet((s) => {
    head(s, dropMeta(shown(n.name)) || "Checklist", ISO_DAY.test(day || "") ? "On " + dayText(day) : "Not on a day");
    if (lib) sbtn(s, "Show on a day…", () => openListDay(n));
    sbtn(s, "→ Move or copy to…", () => openMoveTo(n));
    if (plainEditable(n)) sbtn(s, "✎ Rename", () => openRenameList(n));
    else { const p = document.createElement("div"); p.className = "sub"; p.textContent = "Encrypted text can only be edited on the desktop page."; s.appendChild(p); }
    copyItem(s, n); copyAllItem(s, n); linkItems(s, n);
    addonItems(s, n);
    sbtn(s, "🗑 Delete", () => openDelete(n), "danger");
    sbtn(s, "Close", closeSheet, "cancel");
  });
}
async function loadLists() {
  if (!listsLoc) { listsCache = []; listsLoaded = false; return; }
  const data = await call("GET", `/nodes?parent_id=${listsLoc.id}`);
  if (data === null) { listsCache = []; listsLoaded = true; draw(); return; }
  listsCache = ((data && data.nodes) || []).filter(isChecklist).sort((a, b) => a.priority - b.priority);
  await Promise.all(listsCache.map(async (c) => {
    try { const d = await call("GET", `/nodes?parent_id=${c.id}`), tasks = ((d && d.nodes) || []).filter((x) => x.data && x.data.layoutMode === "todo"); clProg[c.id] = { done: tasks.filter((x) => x.completedAt).length, total: tasks.length }; } catch (e) { /* no count */ }
  }));
  listsLoaded = true;
  draw();
}
function drawListsList(list) {
  if (!listsLoaded) { const m = document.createElement("div"); m.className = "empty"; m.textContent = waitText(); list.appendChild(m); return; }
  const newBtn = document.createElement("button"); newBtn.type = "button"; newBtn.className = "bulk"; newBtn.textContent = "＋ New checklist";
  newBtn.onclick = () => { if (!wf.notes) { toast(wfHint + "."); return; } openChecklist(); };
  list.appendChild(newBtn);
  if (!listsCache.length) { const m = document.createElement("div"); m.className = "empty"; m.textContent = "No checklists yet"; list.appendChild(m); return; }
  const box = document.createElement("div"); box.className = "clbox"; box.setAttribute("aria-label", "Checklists");
  for (const c of listsCache) {
    const row = checklistRow(c);
    const day = listDay(c);
    if (day) { const tag = document.createElement("span"); tag.className = "cl-n"; tag.textContent = dayText(day); row.insertBefore(tag, row.lastChild); }
    box.appendChild(withMore(row, c));
  }
  list.appendChild(box);
}
