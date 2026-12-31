/* ---------- bottom sheet ---------- */
let sheetLeft = null;        // what the sheet that is open does when it goes
const leaveSheet = () => { const f = sheetLeft; sheetLeft = null; if (f) f(); };
function openSheet(build) {
  leaveSheet();
  $("toast").style.display = "none";                       // the toast would sit on top of the sheet's buttons
  const s = $("sheet"); s.textContent = ""; delete s.dataset.waits; s.classList.remove("srch", "past"); build(s); for (const x of s.querySelectorAll("textarea, input[type=text]")) x.was = x.value;      // to tell what was typed (lockSheet)
  s.style.display = s.classList.contains("srch") ? "flex" : "block"; fitSearch(); $("shade").style.display = "block";
}
function closeSheet() { leaveSheet(); $("sheet").style.display = "none"; $("shade").style.display = "none"; $("sheet").textContent = ""; $("sheet").classList.remove("srch", "past"); fitSearch(); }
// The keyboard of an iPhone covers the page without making it smaller: the end of the results was under it, and a swipe that
// went past their top moved the whole page, which then kept the next swipes. So Search is fitted to the part that is in view,
// and only its results can be moved.
function fitSearch() {
  const s = $("sheet"), v = window.visualViewport, on = !!v && s.classList.contains("srch") && document.documentElement.clientHeight - v.height > 100;
  s.classList.toggle("kb", on); s.style.top = on ? `calc(${v.offsetTop}px + env(safe-area-inset-top) + 4px)` : ""; s.style.height = on ? `calc(${v.height}px - env(safe-area-inset-top) - 4px)` : "";
}
if (window.visualViewport) for (const ev of ["resize", "scroll"]) window.visualViewport.addEventListener(ev, fitSearch);
{
  let y0 = 0, x0 = 0; const still = (e) => {
    if (!$("sheet").classList.contains("srch") || !e.cancelable || e.touches.length > 1 || e.target.tagName === "INPUT") return;       // in the box, a swipe moves the cursor
    const r = e.target.closest && e.target.closest(".sres, .spast"), dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0; if (Math.abs(dx) > Math.abs(dy)) return;
    if (!r || (dy > 0 && r.scrollTop <= 0) || (dy < 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 1)) e.preventDefault();
  };
  for (const el of [$("sheet"), $("shade")]) { el.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive: true }); el.addEventListener("touchmove", still, { passive: false }); }
}
$("shade").onclick = closeSheet;
// The new look draws a line icon for the sign a menu item starts with. Only that first sign, which the page wrote: one in a task's own words stays.
const SIGNS = { ...ICO, "＋": "plus", "📝": "note", "🖥": "screen", "📋": "copy", "✎": "edit", "🗑": "trash", "⇡": "totop", "↦": "calendar", "→": "move", "⇄": "swap", "↗": "out", "↶": "undo", "⧉": "mirror", "›": "enter", "✨": "spark", "📄": "doc", "🔍": "search", "⚙": "sliders", "⏰": "bell", "🕐": "clock", "↻": "refresh", "📥": "inbox", "≡": "lines", "▸": "shut", "▾": "open", "✓": "check" };
function signText(el, text) {
  const m = newLook && /^(\S+?)\uFE0F?(\s[^]*)?$/u.exec(text), i = m && SIGNS[m[1]]; if (!i) { el.textContent = text; return; }
  const s = document.createElement("span"); s.className = "ic"; s.dataset.i = i; s.setAttribute("aria-hidden", "true"); s.textContent = m[1]; el.replaceChildren(s, m[2] || "");
}
function sbtn(parent, text, fn, cls) { const b = document.createElement("button"); b.type = "button"; b.className = "sbtn " + (cls || ""); signText(b, text); b.onclick = fn; parent.appendChild(b); return b; }
function head(parent, title, sub) {
  const h = document.createElement("h3"); h.textContent = title; parent.appendChild(h);
  if (sub) { const p = document.createElement("div"); p.className = "sub"; p.textContent = sub; parent.appendChild(p); }
}
let toastTimer = 0;
// One line. When a card title in “…” makes it wrap, shorten that title and keep the rest.
function fitToastTitle(span) {
  const msg = span.textContent;
  const q = msg.match(/^(.*)“([^”]*)”(.*)$/);
  if (!q || span.scrollWidth <= span.clientWidth + 1) return;
  const pre = q[1], title = q[2], post = q[3];
  let lo = 0, hi = title.length, best = "…";
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const cut = mid >= title.length ? title : title.slice(0, mid).trimEnd() + "…";
    span.textContent = pre + "“" + cut + "”" + post;
    if (span.scrollWidth <= span.clientWidth + 1) { best = cut; lo = mid + 1; }
    else hi = mid - 1;
  }
  span.textContent = pre + "“" + best + "”" + post;
}
function toast(msg, undoable) {
  const t = $("toast"); t.textContent = "";
  const m = document.createElement("span"); m.textContent = msg; t.appendChild(m);
  if (undoable) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Undo"; b.onclick = doUndo; t.appendChild(b); }
  t.style.display = "flex";
  fitToastTitle(m);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.display = "none"; }, undoable ? 7000 : 2600);
}
function pushUndo(label, run) { undoStack.push({ label, run }); if (undoStack.length > 20) undoStack.shift(); toast(label, true); }
async function doUndo() {
  const u = undoStack.pop(); $("toast").style.display = "none";
  if (!u) { toast("Nothing to undo"); return; }
  undoing = true;                                          // each request waits when WorkFlowy is busy
  try { const r = await u.run(); err(""); draw(); toast(r === false ? "Left as it is in WorkFlowy" : "Undone: " + u.label); } catch (e) {
    const again = !/\((400|403|404)\)/.test(e.message || "");      // refused for good: trying again can't help
    if (again) undoStack.push(u);
    err("Couldn't undo: " + e.message); draw();
    if (again) toast("Undo didn't finish. Try it again:", true);
  } finally { undoing = false; }
}
const shortText = (n) => { const x = shown(n.name) || "task"; return x.length > 32 ? x.slice(0, 31) + "…" : x; };

// add-ons put their own items in the menu of a task, a group, an opened line or a list here (window.wbItemMenu, board 1.6.28)
function addonItems(s, n) { for (const add of window.wbItemMenu || []) { try { add(s, n); } catch (e) { console.error("Add-on menu item failed:", e); } } }
function openMenu(n) {
  openSheet((s) => {
    head(s, shown(n.name) || "(empty)");
    const raw = n.name || "";
    const editable = !TOKEN.test(raw);                            // encrypted text is edited on the desktop page; formatted text keeps its tags
    TOKEN.lastIndex = 0;
    const w = whereIs(n.id), tk = key(today());
    const isTask = typeOf(n) === "todo";
    if (editable) {
      sbtn(s, "✎ Edit", () => openEdit(n)); copyItem(s, n);
      if (isTask) sbtn(s, timeOf(plain(n.name)) ? "⏰ Change reminder…" : "⏰ Set reminder…", () => openReminder(n));
      if (isTask) sbtn(s, parseRepeat(plain(n.name)) ? "🔁 Change repeat…" : "🔁 Repeat…", () => openRepeat(n));
      if (isTask && wf.tb) sbtn(s, parseTimeBlock(plain(n.name)) ? "🕐 Change time block…" : "🕐 Time block…", () => openTimeBlock(n));
    } else { const p = document.createElement("div"); p.className = "sub"; p.textContent = "Encrypted text can only be edited on the desktop page."; s.appendChild(p); copyItem(s, n); }
    if (w && w.day && w.day !== tk) sbtn(s, "↦ Move to today", () => moveTo(n, tk));
    sbtn(s, "→ Move or copy to…", () => openMoveTo(n));
    if (canMirror() && isTask) sbtn(s, "⧉ Mirror to another day…", () => openMirror(n));
    if (inbox && w && w.day === inbox.id) sbtn(s, "⇄ Change type…", () => openType(n));          // only in the Inbox: days list tasks and groups only
    addonItems(s, n);
    sbtn(s, "🗑 Delete", () => openDelete(n), "danger");
    sbtn(s, "Close", closeSheet, "cancel");
  });
}
function groupWhere(bid) { for (const k in bullets) if (bullets[k].some((x) => x.id === bid)) return { pid: k, day: k }; return null; }
// Moving a group moves its bullet, and the tasks inside it go along with it.
function openGroupMenu(b) {
  const w = groupWhere(b.id), tk = key(today());
  openSheet((s) => {
    const info = nest[b.id], cnt = info ? info.todos.length : 0;
    head(s, shown(b.name) || "(untitled)", `A group. Its ${cnt} task${cnt === 1 ? "" : "s"} move with it.`);
    sbtn(s, "› Open", () => zoomInto(b));
    if (plainEditable(b)) sbtn(s, "✎ Rename…", () => openEdit(b));
    copyItem(s, b); copyAllItem(s, b); linkItems(s, b);
    sbtn(s, "⇡ Move group to top", () => groupToTop(b));
    if (w && w.day !== tk) sbtn(s, "↦ Move group to today", () => moveGroup(b, tk));
    sbtn(s, "→ Move or copy to…", () => openMoveTo(b));
    if (inbox && w && w.day === inbox.id) sbtn(s, "⇄ Change type…", () => openType(b));
    addonItems(s, b);
    if (!cnt) sbtn(s, "🗑 Delete group", () => openDelete(b), "danger");
    sbtn(s, "Close", closeSheet, "cancel");
  });
}
const TYPES = [["todo", "☐ Task"], ["bullets", "• Bullet"], ["numbered", "1. Numbered"], ["h1", "H Heading 1"], ["h2", "H Heading 2"], ["h3", "H Heading 3"]];
function openType(n) {
  const cur = typeOf(n);
  openSheet((s) => {
    head(s, "Change type", shown(n.name));
    for (const [v, label] of TYPES) { const b = sbtn(s, (v === cur ? "✓ " : "") + label, () => setType(n, v)); if (v === cur) b.disabled = true; }
    sbtn(s, "Cancel", closeSheet, "cancel");
  });
}
async function setType(n, v) {
  closeSheet();
  const w = whereIs(n.id), old = typeOf(n), label = (TYPES.find((x) => x[0] === v) || [0, v])[1].replace(/^\S+\s/, "").toLowerCase();
  try {
    await call("POST", `/nodes/${n.id}`, { layoutMode: v });
    n.data = { ...(n.data || {}), layoutMode: v };
    err(""); await reloadDays([w && w.day]);
    const gone = !zoom.length && old === "todo" && v !== "todo" && !(inbox && w && w.day === inbox.id);       // a day lists tasks and groups only
    pushUndo(`“${shortText(n)}” is now a ${label}${gone ? ". It stays in WorkFlowy but isn't listed here" : ""}`, async () => { await call("POST", `/nodes/${n.id}`, { layoutMode: old }); n.data = { ...(n.data || {}), layoutMode: old }; await reloadDays([w && w.day]); });
  } catch (e) { err(e.message); }
}
function openAddGroup() {
  const parent = view === "inbox" ? inbox.id : sel;
  openSheet((s) => {
    head(s, "Add group", "Added at the end of " + (view === "inbox" ? inbox.name : dayText(sel)) + ". A group is a bullet or heading you can put tasks under.");
    const css = "width:100%;font:inherit;font-size:16px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);margin-top:8px;";
    const inp = document.createElement("input"); inp.type = "text"; inp.placeholder = "Group name"; inp.style.cssText = css; inp.setAttribute("aria-label", "Group name"); s.appendChild(inp);
    const ty = document.createElement("select"); ty.style.cssText = css; ty.setAttribute("aria-label", "Group type");
    for (const [v, l] of [["bullets", "Bullet"], ["h1", "Heading 1"], ["h2", "Heading 2"], ["h3", "Heading 3"]]) { const o = document.createElement("option"); o.value = v; o.textContent = l; ty.appendChild(o); }
    s.appendChild(ty);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Add group";
    g.onclick = async () => {
      const name = inp.value.replace(/\s+/g, " ").trim(); if (!name) { inp.focus(); return; }
      const body = { parent_id: parent, name: typedText(name), position: "bottom" }; if (ty.value !== "bullets") body.layoutMode = ty.value;
      closeSheet();
      try {
        const res = await call("POST", "/nodes", body);
        const id = res && (res.item_id || res.id || (res.node && res.node.id));
        if (id) { mine.add(id); saveMine(); }
        err(""); await reloadDays([parent]);
        const hint = mode === "group" ? "" : ". Set Tasks under bullets to Group to see it";
        if (id) pushUndo(`Added group “${name.length > 28 ? name.slice(0, 27) + "…" : name}”${hint}`, async () => { await call("DELETE", `/nodes/${id}`); mine.delete(id); saveMine(); removeNode(id); await reloadDays([parent]); });
        else toast("Group added" + hint);
      } catch (e) { err(e.message); }
    };
    row.append(c, g); s.appendChild(row);
    inp.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); g.onclick(); } };
    setTimeout(() => inp.focus(), 50);
  });
}
async function groupToTop(b) {
  closeSheet();
  const w = groupWhere(b.id); if (!w) return;
  try {
    const d = await call("GET", `/nodes?parent_id=${w.pid}`);                              // the order right now, so Undo can put it back
    const ids = ((d && d.nodes) || []).slice().sort((x, y) => x.priority - y.priority).map((x) => x.id);
    if (ids[0] === b.id) { toast("Already at the top"); return; }
    await call("POST", `/nodes/${b.id}/move`, { parent_id: w.pid, position: "top" });
    err(""); await reloadDays([w.day]);
    pushUndo(`Moved group “${shortText(b)}” to the top`, async () => { for (const id of ids) await call("POST", `/nodes/${id}/move`, { parent_id: w.pid, position: "bottom" }); await reloadDays([w.day]); });
  } catch (e) { err(e.message); }
}
async function moveGroup(b, dest) {
  closeSheet();
  const w = groupWhere(b.id), from = w ? w.pid : sel;
  if (from === dest) { toast("Already on that day"); return; }
  try {
    const places = await keepPlaces([{ id: b.id, parent: from }]);
    await call("POST", `/nodes/${b.id}/move`, { parent_id: dest, position: "bottom" });
    err(""); await reloadDays([dest, from]);
    pushUndo(`Moved group “${shortText(b)}” to ${dayText(dest)}`, async () => { places.begin(); await places.back(from, b.id); await reloadDays([dest, from]); });
  } catch (e) { err(e.message); }
}
function openEdit(n) {
  openSheet((s) => {
    head(s, typeOf(n) === "todo" ? "Edit task" : "Edit");
    const was = visibleText(n.name), multi = was.includes("\n");            // the visible words; any tags (a date, a link) are kept by applyEdit
    const ta = document.createElement("textarea"); ta.value = was; s.appendChild(ta);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "Save";
    g.onclick = async () => {
      const v = multi ? ta.value.trim() : ta.value.replace(/\s*\n\s*/g, " ").trim();
      if (!v || v === was) { closeSheet(); return; }
      g.disabled = true;
      try {
        const old = n.name, next = applyEdit(old, v);
        if (!(await mineOk(n, next))) { err(""); closeSheet(); draw(); return; }
        await call("POST", `/nodes/${n.id}`, { name: next }); n.name = next; err(""); closeSheet(); draw();
        pushUndo(`Edited “${shortText(n)}”`, () => undoText(n, old, next));
      }
      catch (e) { err(e.message); closeSheet(); }
    };
    row.append(c, g); s.appendChild(row);
    setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 50);
  });
}
