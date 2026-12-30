/* ---------- Mirrors (WorkFlowy's live copies): the same task on a second day. Ticking or editing either changes both;
   removing the mirror leaves the original. Idea and first version: romuloalves (pull request #2). Not with a storage that has none (docs/STORAGE.md). */
function mirrorTagEl(n) {
  const mine = isMirror(n), cnt = mirrorCount(n);
  if (!mine && !cnt) return null;
  const t = document.createElement("span"); t.className = "mirtag" + (mine ? "" : " orig");
  t.innerHTML = mine ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8 11.2 6 6 11.2.8 6Z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  t.setAttribute("aria-label", mine ? "Mirror: tap for where it is" : `Mirrored in ${cnt} other place${cnt === 1 ? "" : "s"}: tap for where`);
  if (n.id) {                                                  // tap: where the original and the mirrors are
    t.setAttribute("role", "button"); t.tabIndex = 0;
    const go = (e) => { e.preventDefault(); e.stopPropagation(); openMirrorPlaces(n); };
    t.addEventListener("click", go);
    t.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
  }
  return t;
}
function openMirrorPlaces(n) {
  openSheet(async (s) => {
    head(s, isMirror(n) ? "A mirror" : "Mirrored", shown(n.name));
    const box = document.createElement("div"); box.className = "sub"; box.textContent = "Looking it up…"; s.appendChild(box);
    sbtn(s, "Close", closeSheet, "cancel");
    let ps;
    try { ps = ((await getJson("/mirrors?id=" + encodeURIComponent(n.id))) || {}).places || []; }
    catch (e) { box.textContent = "Couldn't look it up: " + e.message; return; }
    if (!box.isConnected) return;                              // the sheet was closed or replaced meanwhile
    box.remove();
    const close = s.lastElementChild;
    for (const p of ps.slice().sort((a, b) => (b.role === "original") - (a.role === "original"))) {
      const where = p.day ? dayText(p.day) : (p.path || []).length ? p.path.slice(-2).map(shown).join(" › ") : "A new place (shows after the next refresh)";
      const b = document.createElement("button"); b.type = "button"; b.className = "sbtn"; b.style.cssText = "text-align:left;white-space:normal";
      const r1 = document.createElement("div"); r1.textContent = `${p.role === "original" ? "Original" : "Mirror"}${p.self ? " · this one" : ""}: ${where}`;
      const r2 = document.createElement("div"); r2.className = "sub"; r2.textContent = (p.path || []).map(shown).join(" › ");
      b.append(r1, r2);
      if (p.self || !p.day) b.disabled = !p.day || p.self;
      b.onclick = () => { closeSheet(); view = "day"; weekStart = startOf(keyToDate(p.day)); sel = p.day; draw(); loadWeek(); };
      s.insertBefore(b, close);
    }
  });
}
function openMirror(n) {
  openSheet((s) => {
    head(s, "Mirror to…", shown(n.name));
    const p = document.createElement("div"); p.className = "sub"; p.textContent = "A live copy on that day. The task stays where it is too."; s.appendChild(p);
    const t0 = today();
    for (const [label, d] of [["Today", t0], ["Tomorrow", addDays(t0, 1)], ["Next Monday", addDays(mondayOf(t0), 7)]]) sbtn(s, `${label} · ${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`, () => mirrorTo(n, key(d)));
    const di = document.createElement("input"); di.type = "date"; di.value = sel; s.appendChild(di);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Mirror to this date";
    g.onclick = () => { if (di.value) mirrorTo(n, di.value); };
    row.append(c, g); s.appendChild(row);
  });
}
async function mirrorTo(n, dest) {
  closeSheet();
  const from = whereIs(n.id), origin = mirrorOrigin(n) || n.id;
  if ((from && from.day === dest) || (cache[dest] || []).some((x) => x.id === origin || mirrorOrigin(x) === origin)) { toast("Already on that day"); return; }
  try {
    const r = await call("POST", `/nodes/${n.id}/mirror`, { parent_id: await dayLineId(dest), position: "bottom" });
    const days = [dest, from && from.day];
    await reloadDays(days); err("");
    if (r && r.item_id) pushUndo(`Mirrored “${shortText(n)}” to ${dayText(dest)}`, async () => { await call("DELETE", `/nodes/${r.item_id}/mirror`); await reloadDays(days); });
  } catch (e) { err(e.message); }
}
