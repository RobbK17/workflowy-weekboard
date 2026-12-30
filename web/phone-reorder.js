// Long-press a free row to reorder it within the day. A time block, a priority pin, and a task inside a group stay put.
let press = null, swallowClick = false;
function dayRows() { return Array.from($("list").querySelectorAll(":scope > .card[data-id], :scope > .grp[data-id]")); }
function reorderTarget(node) {
  if (!node || !node.closest) return null;
  if (node.closest("input, textarea, select, a, .more, .zopen, .gbody, .gaddrow")) return null;
  const card = node.closest("#list > .card[data-reorder]");
  if (card) return card;
  const grp = node.closest("#list > .grp[data-reorder]");
  if (grp && node.closest(".ghrow")) return grp;
  return null;
}
function paintMobile(ids, id) {
  $("list").querySelectorAll(".drag-over-above, .drag-over-below").forEach((el) => el.classList.remove("drag-over-above", "drag-over-below"));
  if (!ids) return;
  const at = ids.indexOf(id);
  const row = (x) => $("list").querySelector(`:scope > [data-id="${CSS.escape(x)}"]`);
  if (at >= 0 && at < ids.length - 1) { const next = row(ids[at + 1]); if (next) next.classList.add("drag-over-above"); }
  else if (at > 0) { const prev = row(ids[at - 1]); if (prev) prev.classList.add("drag-over-below"); }
}
function slotAt(id, y) {
  const all = dayRows();
  const rest = all.filter((c) => c.dataset.id !== id);
  let target = null, above = false;
  for (const el of rest) {
    const rect = el.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) { target = el; above = true; break; }
    target = el; above = false;
  }
  return { ids: manualIds(all, id, target, above), all };
}
function placeFloat(y) {
  if (!press || !press.flo) return;
  const h = press.flo.offsetHeight || 48;
  press.flo.style.top = Math.round(y - h / 2) + "px";
}
function liftRow(y) {
  if (!press) return;
  press.lifted = true;
  swallowClick = true;
  if (navigator.vibrate) navigator.vibrate(50);
  press.row.classList.add("touch-dragging");
  $("list").classList.add("reordering");
  document.body.classList.add("reordering");
  const selNow = window.getSelection();
  if (selNow) selNow.removeAllRanges();
  const flo = press.row.cloneNode(true);
  flo.className = "touch-float card";
  flo.querySelectorAll("input, button").forEach((n) => n.remove());
  document.body.appendChild(flo);
  press.flo = flo;
  placeFloat(y);
  const { ids } = slotAt(press.id, y);
  paintMobile(ids, press.id);
  const tick = () => {
    if (!press || !press.lifted) return;
    const box = $("list").getBoundingClientRect(), yNow = press.yNow;
    let dy = 0;
    if (yNow < box.top + 60) dy = -Math.max(4, Math.ceil((box.top + 60 - yNow) / 6));
    else if (yNow > box.bottom - 60) dy = Math.max(4, Math.ceil((yNow - (box.bottom - 60)) / 6));
    if (dy) { $("list").scrollTop += dy; const s = slotAt(press.id, yNow); paintMobile(s.ids, press.id); press.ids = s.ids; }
    press.raf = requestAnimationFrame(tick);
  };
  press.raf = requestAnimationFrame(tick);
}
function endPress(commit) {
  const cur = press;
  press = null;
  if (!cur) return;
  clearTimeout(cur.timer);
  if (cur.raf) cancelAnimationFrame(cur.raf);
  if (cur.flo) cur.flo.remove();
  if (cur.row) cur.row.classList.remove("touch-dragging");
  $("list").classList.remove("reordering");
  document.body.classList.remove("reordering");
  $("list").querySelectorAll(".drag-over-above, .drag-over-below").forEach((el) => el.classList.remove("drag-over-above", "drag-over-below"));
  if (commit && cur.lifted && cur.ids) {
    const label = cur.row.querySelector(".gn, .t");
    const name = ((label && label.textContent) || "task").replace(/\s+/g, " ").trim().slice(0, 40);
    commitReorder(sel, cur.ids, cur.id, name || "task");
  }
}
async function commitReorder(dayKey, ids, id, name) {
  const shown = ids.indexOf(id);
  const wfPos = outlinePosition(dayKey, ids, id);
  const prev = sortCache[dayKey] ? sortCache[dayKey].slice() : null;
  const oldApi = (allOf[dayKey] || []).findIndex((n) => n.id === id);
  try {
    await call("POST", `/nodes/${id}/move`, { parent_id: dayKey, position: wfPos });
    try { await saveSortOrder(dayKey, ids.slice()); }
    catch (e) { err(e.message || "Moved the task, but the column order was not saved."); }
    await reloadDays([dayKey]);
    pushUndo(`Reordered “${name}” to position ${shown + 1}`, async () => {
      await call("POST", `/nodes/${id}/move`, { parent_id: dayKey, position: oldApi < 0 ? 0 : oldApi });
      if (prev) {
        sortCache[dayKey] = prev;
        await fetch("/sort-order", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parent: dayKey, order: prev }) });
      } else {
        sortCache[dayKey] = null;
        await fetch(`/sort-order?parent=${encodeURIComponent(dayKey)}`, { method: "DELETE" });
      }
      await reloadDays([dayKey]);
    });
  } catch (e) { err(e.message); }
}
$("list").addEventListener("selectstart", (e) => {
  if (document.body.classList.contains("reordering") || reorderTarget(e.target)) e.preventDefault();
});
$("list").addEventListener("touchstart", (e) => {
  if (press) endPress(false);
  if (e.touches.length !== 1 || view !== "day" || zoom.length) return;
  if ($("sheet").style.display === "block") return;
  const row = reorderTarget(e.target);
  if (!row) return;
  const t = e.touches[0];
  const timer = setTimeout(() => { if (press && press.row === row) liftRow(press.yNow); }, 500);
  press = { row, id: row.dataset.id, x: t.clientX, y: t.clientY, yNow: t.clientY, timer, lifted: false, flo: null, raf: 0, ids: null };
}, { passive: true });
$("list").addEventListener("touchmove", (e) => {
  if (!press) return;
  const t = e.touches[0];
  press.yNow = t.clientY;
  if (!press.lifted) {
    if (Math.hypot(t.clientX - press.x, t.clientY - press.y) > 10) { clearTimeout(press.timer); press = null; }
    return;
  }
  e.preventDefault();
  const box = $("list").getBoundingClientRect();
  if (t.clientY < box.top - 48 || t.clientY > box.bottom + 48 || t.clientX < box.left - 40 || t.clientX > box.right + 40) { endPress(false); return; }
  placeFloat(t.clientY);
  const slot = slotAt(press.id, t.clientY);
  press.ids = slot.ids;
  paintMobile(slot.ids, press.id);
}, { passive: false });
$("list").addEventListener("touchend", () => { if (press) endPress(!!press.lifted); });
$("list").addEventListener("touchcancel", () => { if (press) endPress(false); });
document.addEventListener("click", (e) => {
  if (!swallowClick) return;
  swallowClick = false;
  e.preventDefault(); e.stopPropagation();
}, true);

