/* ---------- Time Blocking Panel ---------- */
const TB_WORK_START = 8, TB_WORK_END = 18;                // working hours (8 AM – 6 PM)
let tbPanelDay = null;
// Quick blocks: standard items (Meeting, Lunch, Appointment…) to drag onto the timeline. Each asks how long, then adds a task on that day.
const TB_DEFAULT_PRESETS = [{ name: "Meeting", mins: 30 }, { name: "Lunch", mins: 60 }, { name: "Appointment", mins: 60 }];
function tbPresets() {
  try { const v = JSON.parse(localStorage.getItem("tbPresets") || "null"); if (Array.isArray(v)) return v.filter((p) => p && typeof p.name === "string" && p.name.trim() && Number(p.mins) > 0).slice(0, 20).map((p) => ({ name: p.name.slice(0, 40), mins: Math.min(1440, Math.round(Number(p.mins))) })); } catch (e) { /* the starters */ }
  return TB_DEFAULT_PRESETS.map((p) => ({ ...p }));
}
function tbSavePresets(list) { try { localStorage.setItem("tbPresets", JSON.stringify(list)); } catch (e) { /* kept for this visit only */ } tbPush(); tbWfPush("presets"); }
// The Day template and the quick blocks are also kept on the server (/timeblocks), so a second browser or computer shows the same ones.
let tbPushTimer = null;
function tbPush() {
  clearTimeout(tbPushTimer);
  tbPushTimer = setTimeout(() => {
    const body = {}; try { for (const k of ["tbTemplate", "tbPresets", "tbSkips", "tbAuto"]) body[k] = localStorage.getItem(k); } catch (e) { return; }
    fetch("/timeblocks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => { /* the next change tries again */ });
  }, 600);
}
async function tbPull() {
  let j; try { j = await (await fetch("/timeblocks")).json(); } catch (e) { return false; }
  let changed = false, push = false;
  try {
    for (const k of ["tbTemplate", "tbPresets", "tbSkips", "tbAuto"]) {
      const sv = typeof j[k] === "string" ? j[k] : null, lv = localStorage.getItem(k);
      if (sv !== null && sv !== lv) { localStorage.setItem(k, sv); changed = true; }
      else if (sv === null && lv !== null) push = true;           // this browser has some the server hasn't seen yet
    }
  } catch (e) { return false; }
  if (push) tbPush();
  if (changed) { try { renderTbQuick(); if (document.getElementById("tbTpl") && !document.getElementById("tbTpl").hidden) openTbTpl(); renderTimelinePanel(); } catch (e) { /* the panel is not open */ } }
  return changed;
}
// ── WorkFlowy-based template sync (opt-in) ──
// When set, templates and quick blocks are stored as child nodes of a user-chosen WorkFlowy node.
// Child "templates" has note = JSON of the 7-day template; child "quick-blocks" has note = JSON array of presets.
// Child "servers" has note = JSON array of { name, lastSync } tracking which machines use it.
function tbSyncNode() { try { const v = localStorage.getItem("tbSyncNode"); return v && /^[0-9a-f-]{12,36}$/i.test(v) ? v : null; } catch (e) { return null; } }
function tbSyncGetName() { try { return localStorage.getItem("tbSyncName") || ""; } catch (e) { return ""; } }
function tbSyncPending() { try { return localStorage.getItem("tbSyncPending") === "1"; } catch (e) { return false; } }
let tbSyncIds = null; // { tpl: nodeId, presets: nodeId, servers: nodeId } — cached child IDs after first fetch
let tbWfPushTimer = null;
// Summarise a template object for display: "Mon: 3 blocks (Standup, Deep work, Lunch)"
function tbSyncSummary(tplJson) {
  let tpl; try { tpl = JSON.parse(tplJson || "{}"); } catch (e) { return "(invalid)"; }
  const lines = [];
  for (const [d, label] of TB_DAYS) {
    const blocks = Array.isArray(tpl[d]) ? tpl[d] : [];
    if (!blocks.length) { lines.push(`${label}: (empty)`); continue; }
    const names = blocks.slice(0, 4).map(b => b.name || "?").join(", ") + (blocks.length > 4 ? "…" : "");
    lines.push(`${label}: ${blocks.length} block${blocks.length > 1 ? "s" : ""} (${names})`);
  }
  return lines.join("\n");
}
async function tbWfFetchChildren(syncId) {
  const data = await call("GET", `/nodes?parent_id=${syncId}`);
  if (!data || !data.nodes) return null;
  tbSyncIds = {};
  const result = { tplNote: null, presetsNote: null, serversNote: null };
  for (const n of data.nodes) {
    const lname = (n.name || "").toLowerCase().trim();
    if (lname === "templates") { tbSyncIds.tpl = n.id; result.tplNote = n.note || null; }
    else if (lname === "quick-blocks" || lname === "quick blocks") { tbSyncIds.presets = n.id; result.presetsNote = n.note || null; }
    else if (lname === "servers") { tbSyncIds.servers = n.id; result.serversNote = n.note || null; }
  }
  return result;
}
async function tbWfPull() {
  const syncId = tbSyncNode(); if (!syncId || tbSyncPending()) return false;
  try {
    const ch = await tbWfFetchChildren(syncId);
    if (!ch) return false;
    let changed = false;
    if (ch.tplNote) { try { JSON.parse(ch.tplNote); localStorage.setItem("tbTemplate", ch.tplNote); changed = true; } catch (e) {} }
    if (ch.presetsNote) { try { JSON.parse(ch.presetsNote); localStorage.setItem("tbPresets", ch.presetsNote); changed = true; } catch (e) {} }
    if (changed) tbPush(); // keep local server in sync too
    tbWfRegisterServer(syncId);
    return changed;
  } catch (e) { console.warn("tbWfPull error:", e.message); return false; }
}
const newNodeId = (r) => (r && (r.item_id || r.id || (r.node && r.node.id))) || null;      // WorkFlowy answers a new line with item_id
const jsonNote = (json) => json.replace(/</g, "\\u003c");      // settings kept as JSON in a note: no "<" in it, since that empties a note in WorkFlowy
async function tbWfRegisterServer(syncId) {
  const name = tbSyncGetName(); if (!name) return;
  try {
    if (!tbSyncIds) await tbWfFetchChildren(syncId);
    let servers = [];
    if (tbSyncIds.servers) {
      const got = await call("GET", `/nodes/${tbSyncIds.servers}`), nd = got && (got.node || got);      // { node: … }
      try { servers = JSON.parse((nd && nd.note) || "[]"); } catch (e) { servers = []; }
      if (!Array.isArray(servers)) servers = [];
    }
    const now = new Date().toISOString();
    const idx = servers.findIndex(s => s.name === name);
    if (idx >= 0) servers[idx].lastSync = now; else servers.push({ name, lastSync: now });
    const note = jsonNote(JSON.stringify(servers));
    if (tbSyncIds.servers) {
      await call("POST", `/nodes/${tbSyncIds.servers}`, { note });
    } else {
      const r = await call("POST", "/nodes", { parent_id: syncId, name: "servers", note, layoutMode: "bullets", position: "bottom" });
      tbSyncIds.servers = newNodeId(r);
    }
  } catch (e) { console.warn("tbWfRegisterServer:", e.message); }
}
function tbWfPush(which) {
  const syncId = tbSyncNode(); if (!syncId || tbSyncPending()) return;
  clearTimeout(tbWfPushTimer);
  tbWfPushTimer = setTimeout(async () => {
    try {
      if (!tbSyncIds) { const ch = await tbWfFetchChildren(syncId); if (!ch) return; }
      // Create children if they don't exist yet
      if (!tbSyncIds.tpl) {
        const r = await call("POST", "/nodes", { parent_id: syncId, name: "templates", note: jsonNote(localStorage.getItem("tbTemplate") || "{}"), layoutMode: "bullets", position: "bottom" });
        tbSyncIds.tpl = newNodeId(r);
      }
      if (!tbSyncIds.presets) {
        const r = await call("POST", "/nodes", { parent_id: syncId, name: "quick-blocks", note: jsonNote(localStorage.getItem("tbPresets") || "[]"), layoutMode: "bullets", position: "bottom" });
        tbSyncIds.presets = newNodeId(r);
      }
      if (which === "tpl" || which === "both") {
        await call("POST", `/nodes/${tbSyncIds.tpl}`, { note: jsonNote(localStorage.getItem("tbTemplate") || "{}") });
      }
      if (which === "presets" || which === "both") {
        await call("POST", `/nodes/${tbSyncIds.presets}`, { note: jsonNote(localStorage.getItem("tbPresets") || "[]") });
      }
      tbWfRegisterServer(syncId);
    } catch (e) { console.warn("tbWfPush error:", e.message); }
  }, 800);
}
// Show a side-by-side comparison modal when local and remote templates differ.
// Returns a promise: "pull" | "push" | "defer"
function tbSyncCompare(remoteJson, localJson) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;";
    const box = document.createElement("div");
    box.style.cssText = "background:var(--bg,#fff);color:var(--text,#222);border-radius:10px;max-width:560px;width:90vw;max-height:80vh;overflow-y:auto;padding:20px;box-shadow:0 8px 32px rgba(0,0,0,.25);font-size:13px;";
    box.innerHTML = `<h3 style="margin:0 0 12px;font-size:16px;">Template Sync: Review</h3>
      <p style="margin:0 0 10px;color:var(--muted);font-size:12px;">The shared templates in WorkFlowy differ from what's on this machine. Choose which to keep.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div>
          <div style="font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;color:var(--accent,#3b82f6);">Shared (WorkFlowy)</div>
          <pre style="white-space:pre-wrap;font-size:11px;background:var(--card,#f8f8f8);border:1px solid var(--border,#ddd);border-radius:6px;padding:8px;margin:0;max-height:220px;overflow-y:auto;"></pre>
        </div>
        <div>
          <div style="font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;color:var(--accent,#3b82f6);">This machine</div>
          <pre style="white-space:pre-wrap;font-size:11px;background:var(--card,#f8f8f8);border:1px solid var(--border,#ddd);border-radius:6px;padding:8px;margin:0;max-height:220px;overflow-y:auto;"></pre>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" data-act="defer" style="padding:6px 14px;border:1px solid var(--border,#ddd);border-radius:6px;background:none;cursor:pointer;color:var(--text);font-size:13px;">Decide later</button>
        <button type="button" data-act="push" style="padding:6px 14px;border:1px solid var(--border,#ddd);border-radius:6px;background:none;cursor:pointer;color:var(--text);font-size:13px;">Use mine</button>
        <button type="button" data-act="pull" style="padding:6px 14px;border-radius:6px;background:var(--accent,#3b82f6);color:#fff;border:none;cursor:pointer;font-size:13px;">Use shared</button>
      </div>`;
    const pres = box.querySelectorAll("pre");
    pres[0].textContent = tbSyncSummary(remoteJson);
    pres[1].textContent = tbSyncSummary(localJson);
    box.querySelectorAll("button").forEach(btn => {
      btn.onclick = () => { overlay.remove(); resolve(btn.dataset.act); };
    });
    overlay.appendChild(box);
    overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); resolve("defer"); } };
    document.body.appendChild(overlay);
  });
}
function parseDurMins(t) {                                // "30m", "1h", "1h30m", "90" → minutes, or null
  t = String(t || "").trim().toLowerCase();
  let m = /^(\d{1,3})m?$/.exec(t); if (m) return Number(m[1]) || null;
  m = /^(\d{1,2}(?:\.\d{1,2})?)h(?:(\d{1,2})m)?$/.exec(t); if (m) return Math.round(Number(m[1]) * 60) + Number(m[2] || 0) || null;
  return null;
}
function askDurMins(label, def) {                         // asks until it gets a length; null when you cancel
  let shownDef = estToken(def).slice(1), msg = `How long is “${label}”? (for example 30m, 1h or 1h30m)`;
  for (;;) {
    const a = prompt(msg, shownDef);
    if (a === null) return null;
    if (!a.trim()) return def;
    const m = parseDurMins(a);
    if (m && m <= 1440) return m;
    shownDef = a; msg = "That isn't a length. Use something like 30m, 1h or 1h30m:";
  }
}
const tbEsc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Day template: blocks that each weekday should have (Mon: Standup 9:00 30m, Lunch 12:00 1h…). Applying one adds them to a day as ordinary tasks, skipping any already there.
// Each is tagged !blk and is marked done by itself once its time has passed, so a block you didn't tick never piles up in Past due.
const tbStartMins = (b) => { const m = /^(\d{1,2}):(\d{2})$/.exec(b.start || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
function tbTplGet() {
  const out = {}; for (let d = 0; d < 7; d++) out[d] = [];
  try {
    const v = JSON.parse(localStorage.getItem("tbTemplate") || "null");
    if (v && typeof v === "object") for (let d = 0; d < 7; d++) if (Array.isArray(v[d])) out[d] = v[d].filter((b) => b && typeof b.name === "string" && b.name.trim() && /^\d{1,2}:\d{2}$/.test(b.start) && Number(b.mins) > 0).slice(0, 30).map((b) => ({ name: b.name.slice(0, 60), start: b.start, mins: Math.min(1440, Math.round(Number(b.mins))) }));
  } catch (e) { /* none yet */ }
  for (let d = 0; d < 7; d++) out[d].sort((a, b) => tbStartMins(a) - tbStartMins(b));      // earliest first
  return out;
}
function tbTplSave(tpl) { try { localStorage.setItem("tbTemplate", JSON.stringify(tpl)); } catch (e) { /* kept for this visit only */ } tbPush(); tbWfPush("tpl"); }
const TB_DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const tbRangeLabel = (keys) => {                            // "Nov 9–15", or "Nov 30–Dec 6" across a month
  if (!keys.length) return "";
  const f = keyToDate(keys[0]), l = keyToDate(keys[keys.length - 1]);
  const m = (d) => d.toLocaleDateString(undefined, { month: "short" });
  if (keys.length === 1) return `${m(f)} ${f.getDate()}`;
  return f.getMonth() === l.getMonth() ? `${m(f)} ${f.getDate()}–${l.getDate()}` : `${m(f)} ${f.getDate()}–${m(l)} ${l.getDate()}`;
};
function tbWeekKeys() {                                    // the week of the day shown in the panel, from today on
  if (!tbPanelDay) return [];
  const tk = key(new Date()), w0 = startOfWeek(keyToDate(tbPanelDay));
  return [...Array(7)].map((_, i) => key(addDays(w0, i))).filter((k) => ISO_DAY.test(k) && k >= tk);
}
// A day that doesn't exist in WorkFlowy yet is created by the first write under it, and its list can lag a moment behind. Read it again until the new tasks are there; if it still lags, show them from what the create returned.
async function tbReloadDay(k, made) {
  const addMade = () => { for (const m of made) if (!(cache[k] || []).some((n) => n.id === m.id)) (cache[k] = cache[k] || []).push({ id: m.id, parent_id: k, name: m.name, note: "", priority: 1e9, data: { layoutMode: "todo" }, completedAt: null }); };
  const before = (cache[k] || []).slice();
  for (let i = 0; i < 4; i++) {
    await loadDay(k);
    if (made.every((m) => (cache[k] || []).some((n) => n.id === m.id))) return;
    for (const o of before) if (!(cache[k] || []).some((n) => n.id === o.id)) (cache[k] = cache[k] || []).push(o);   // a lagging list can come back short
    addMade(); if (typeof tbPanelDay !== "undefined" && tbPanelDay === k) renderTimelinePanel();
    await new Promise((r) => setTimeout(r, 600 * (i + 1)));
  }
  addMade();
}
async function tbFillWeek(keys) {
  if (tbChanged()) { showToast("Save or cancel your changes on this day first.", false); return; }
  if (!keys.length) { showToast("That week is already past. Open a current or future week in the panel.", false); return; }
  const tpl = tbTplGet(), label = tbRangeLabel(keys), plan = [];
  try {
    for (const k of keys) {
      const list = tpl[keyToDate(k).getDay()] || [];
      if (!list.length) continue;
      if (!cache[k]) await loadDay(k);
      for (const b of list) {
        const [h, mi] = b.start.split(":").map(Number);
        if ((tbSkipsGet()[k] || []).includes(tbKey(b.start, b.name))) continue;
        const there = (cache[k] || []).some((t) => { const tb = timeBlockOf(t); return tb && tb.mins === h * 60 + mi && sameName(dropMeta(shownVisible(t.name)), b.name); });
        if (!there) plan.push({ k, b, h, mi });
      }
    }
  } catch (err) { showError(err.message); return; }
  if (!plan.length) {
    const any = keys.some((k) => (tpl[keyToDate(k).getDay()] || []).length);
    showToast(any ? `${label} already has every template block.` : `No template blocks are saved for ${label}. Use Edit Template… to add some.`, false);
    return;
  }
  const dayCount = new Set(plan.map((p) => p.k)).size;
  if (!confirm(`Add ${plan.length} block${plan.length > 1 ? "s" : ""} across ${dayCount} day${dayCount > 1 ? "s" : ""} (${label})?`)) return;
  let made = 0; const byDay = {};
  try {
    for (const p of plan) {
      const name = `${tbEsc(p.b.name)} ${timeBlockToken(p.h, p.mi)} ${estToken(p.b.mins)} !blk`;
      const r = await call("POST", "/nodes", { parent_id: p.k, name, layoutMode: "todo", position: "bottom" });
      if (r && r.item_id) (byDay[p.k] = byDay[p.k] || []).push({ id: r.item_id, name });
      made++;
    }
  } catch (err) { showError(err.message); }
  for (const k of new Set(plan.map((p) => p.k))) { try { await tbReloadDay(k, byDay[k] || []); } catch (e) { /* shown next refresh */ } }
  if (tbPanelDay) renderTimelinePanel();
  render();
  if (made) showToast(`Added ${made} block${made > 1 ? "s" : ""} to ${label}`, false);
}
function closeTbTpl() { document.getElementById("tbTpl").hidden = true; if (tbPanelDay) renderTimelinePanel(); }
function openTbTpl(startWd) {
  const box = document.getElementById("tbTpl"); box.hidden = false;
  let wd = startWd != null ? startWd : (tbPanelDay ? keyToDate(tbPanelDay).getDay() : new Date().getDay());
  let tplSrcDay = tbPanelDay || key(new Date());
  const draw = () => {
    const tpl = tbTplGet(); box.innerHTML = "";
    // ── Header: title + close + day tabs ──
    const head = document.createElement("div"); head.className = "tpHead";
    const h = document.createElement("h3");
    const hText = document.createElement("span"); hText.textContent = "Edit Template";
    const hClose = document.createElement("button"); hClose.type = "button"; hClose.textContent = "✕"; hClose.title = "Close"; hClose.onclick = closeTbTpl;
    h.append(hText, hClose); head.appendChild(h);
    const tabs = document.createElement("div"); tabs.className = "tpTabs";
    for (const [d, label] of TB_DAYS) { const b = document.createElement("button"); b.type = "button"; b.textContent = label + (tpl[d].length ? ` (${tpl[d].length})` : ""); b.title = tpl[d].length ? `${tpl[d].length} block${tpl[d].length > 1 ? "s" : ""} in the ${label} template` : `No blocks in the ${label} template`; if (d === wd) b.className = "on"; b.onclick = () => { wd = d; draw(); }; tabs.appendChild(b); }
    head.appendChild(tabs); box.appendChild(head);
    // ── Scrollable body: block rows + add section ──
    const body = document.createElement("div"); body.className = "tpBody";
    // ── Card 1: Block rows ──
    const card1 = document.createElement("div"); card1.className = "tpCard";
    if (tpl[wd].length) {
      const sec = document.createElement("div"); sec.className = "tpSec"; sec.textContent = `${TB_DAYS.find((x) => x[0] === wd)[1]} blocks`; card1.appendChild(sec);
    }
    tpl[wd].forEach((b, i) => {
      const row = document.createElement("div"); row.className = "tpRow";
      const t = document.createElement("input"); t.type = "time"; t.step = 300; t.value = b.start; t.setAttribute("aria-label", "Start");
      const l = document.createElement("select"); l.setAttribute("aria-label", "Length");
      const steps = []; for (let m = 15; m <= 480; m += 15) steps.push(m); if (!steps.includes(b.mins)) steps.push(b.mins); steps.sort((x, y) => x - y);
      for (const m of steps) { const o = document.createElement("option"); o.value = m; o.textContent = fmtMins(m); l.appendChild(o); } l.value = String(b.mins);
      const n = document.createElement("input"); n.type = "text"; n.value = b.name; n.maxLength = 60; n.placeholder = "Name"; n.setAttribute("aria-label", "Name");
      const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.title = "Remove"; x.setAttribute("aria-label", "Remove this block");
      const commit = () => { const cur = tbTplGet(); if (/^\d{1,2}:\d{2}$/.test(t.value)) cur[wd][i].start = t.value; cur[wd][i].mins = Number(l.value); cur[wd][i].name = n.value.trim() || b.name; tbTplSave(cur); };
      l.onchange = n.onchange = commit;
      t.onchange = () => { commit(); draw(); };
      x.onclick = () => { const cur = tbTplGet(); cur[wd].splice(i, 1); tbTplSave(cur); draw(); };
      row.append(t, l, n, x); card1.appendChild(row);
    });
    if (!tpl[wd].length) { const e = document.createElement("div"); e.className = "tpNote"; e.textContent = "No blocks yet — add from below."; card1.appendChild(e); }
    body.appendChild(card1);
    // ── Card 2: Add blocks ──
    const card2 = document.createElement("div"); card2.className = "tpCard";
    const qList = tbPresets();
    const nextStart = () => { const cur = tbTplGet(); const last = cur[wd][cur[wd].length - 1]; if (!last) return "09:00"; const e2 = Number(last.start.slice(0, 2)) * 60 + Number(last.start.slice(3)) + last.mins; return String(Math.min(23, Math.floor(e2 / 60))).padStart(2, "0") + ":" + String(e2 % 60).padStart(2, "0"); };
    const goSrcDay = async (d) => { tplSrcDay = d; if (!cache[d]) await loadDay(d); draw(); };
    // Section header — just the label
    const addSec = document.createElement("div"); addSec.className = "tpSec"; addSec.textContent = "Add blocks"; card2.appendChild(addSec);
    // Build chip data: Quick blocks + schedule items (deduped)
    const chipData = [];
    for (const p of qList) chipData.push({ src: "quick", name: p.name, mins: p.mins, start: null, label: p.name, icon: "⚡" });
    const srcTasks = (cache[tplSrcDay] || []).filter((t) => timeBlockOf(t) && !t.pending);
    const qNamesLower = new Set(qList.map((p) => p.name.toLowerCase()));
    const schSorted = srcTasks.map((t) => { const tb = timeBlockOf(t); return { t, tb, dur: estOf(t) || 30 }; }).sort((a, b) => a.tb.mins - b.tb.mins);
    for (const { t: task, tb, dur } of schSorted) {
      const taskName = dropMeta(shownVisible(task.name)).trim().slice(0, 40) || "Block";
      if (qNamesLower.has(taskName.toLowerCase())) continue;
      chipData.push({ src: "sched", name: taskName, mins: dur, start: String(tb.h).padStart(2, "0") + ":" + String(tb.mi).padStart(2, "0"), label: taskName, time: fmtTimeBlock(tb.h, tb.mi) });
    }
    // Render chips
    const selected = new Set();
    const chipWrap = document.createElement("div"); chipWrap.className = "tpChips";
    const chips = [];
    for (let ci = 0; ci < chipData.length; ci++) {
      const cd = chipData[ci];
      const chip = document.createElement("button"); chip.type = "button"; chip.className = "tpChip";
      if (cd.src === "quick") { const ic = document.createElement("span"); ic.className = "cIcon"; ic.textContent = cd.icon; chip.appendChild(ic); }
      if (cd.src === "sched" && cd.time) { const tm = document.createElement("span"); tm.className = "cIcon"; tm.textContent = cd.time; chip.appendChild(tm); }
      const lbl = document.createElement("span"); lbl.className = "cLabel"; lbl.textContent = cd.label; chip.appendChild(lbl);
      const dur = document.createElement("span"); dur.className = "cDur"; dur.textContent = fmtMins(cd.mins); chip.appendChild(dur);
      chip.onclick = () => { if (selected.has(ci)) { selected.delete(ci); chip.classList.remove("on"); } else { selected.add(ci); chip.classList.add("on"); } updateBar(); };
      chipWrap.appendChild(chip); chips.push(chip);
    }
    // "+ Blank" as a dashed chip
    const blankChip = document.createElement("button"); blankChip.type = "button"; blankChip.className = "tpChip blank"; blankChip.textContent = "+ Blank";
    blankChip.onclick = () => { const cur = tbTplGet(); cur[wd].push({ name: "New block", start: nextStart(), mins: 30 }); tbTplSave(cur); draw(); };
    chipWrap.appendChild(blankChip);
    card2.appendChild(chipWrap);
    if (!chipData.length) { const empty = document.createElement("div"); empty.className = "tpNote"; empty.textContent = "No quick blocks or scheduled tasks — use + Blank or change the date."; card2.appendChild(empty); }
    // Action bar: Select all | ◀ date ▶ | Add selected (right)
    const addBar = document.createElement("div"); addBar.className = "addBar";
    const selAllBtn = document.createElement("button"); selAllBtn.type = "button"; selAllBtn.textContent = "Select all"; selAllBtn.style.cssText = "font-size: 11px; padding: 3px 8px; background: none; border: 1px solid var(--border); border-radius: 4px; cursor: pointer; color: var(--text);";
    selAllBtn.onclick = () => { const allOn = selected.size === chipData.length; selected.clear(); if (!allOn) chipData.forEach((_, i) => selected.add(i)); chips.forEach((c, i) => c.classList.toggle("on", selected.has(i))); updateBar(); };
    const srcNav = document.createElement("span"); srcNav.className = "srcNav";
    const srcPrev = document.createElement("button"); srcPrev.type = "button"; srcPrev.textContent = "◀"; srcPrev.title = "Previous day";
    const srcDate = document.createElement("input"); srcDate.type = "date"; srcDate.value = tplSrcDay;
    const srcNext = document.createElement("button"); srcNext.type = "button"; srcNext.textContent = "▶"; srcNext.title = "Next day";
    srcPrev.onclick = () => goSrcDay(addDayKey(tplSrcDay, -1));
    srcNext.onclick = () => goSrcDay(addDayKey(tplSrcDay, 1));
    srcDate.onchange = () => { if (srcDate.value) goSrcDay(srcDate.value); };
    srcNav.append(srcPrev, srcDate, srcNext);
    const addSelBtn = document.createElement("button"); addSelBtn.type = "button"; addSelBtn.className = "go"; addSelBtn.textContent = "Add selected"; addSelBtn.style.cssText = "margin-left: auto;";
    addSelBtn.onclick = () => { if (!selected.size) { showToast("Tap blocks to select them first", false); return; } const cur = tbTplGet(); for (const i of selected) { const cd = chipData[i]; cur[wd].push({ name: cd.name, start: cd.start || nextStart(), mins: cd.mins }); } tbTplSave(cur); draw(); };
    const countLabel = document.createElement("span"); countLabel.style.cssText = "font-size: 11px; color: var(--muted);";
    const updateBar = () => { countLabel.textContent = selected.size ? `${selected.size} selected` : ""; selAllBtn.textContent = selected.size === chipData.length && chipData.length ? "Deselect all" : "Select all"; };
    updateBar();
    addBar.append(selAllBtn, srcNav, addSelBtn, countLabel); card2.appendChild(addBar);
    body.appendChild(card2);
    // ── Card 3: Copy to days ──
    const card3 = document.createElement("div"); card3.className = "tpCard";
    const copySec = document.createElement("div"); copySec.className = "tpSec"; copySec.textContent = "Copy selected template to"; card3.appendChild(copySec);
    const copyWrap = document.createElement("div"); copyWrap.className = "addBar"; copyWrap.style.cssText = "gap: 4px; flex-wrap: wrap;";
    const copyTargets = new Set();
    const copyChips = [];
    for (const [d, label] of TB_DAYS) {
      if (d === wd) continue;
      const chip = document.createElement("button"); chip.type = "button"; chip.className = "tpChip"; chip.style.cssText = "padding: 3px 8px; font-size: 11px;";
      chip.textContent = label;
      chip.onclick = () => { if (copyTargets.has(d)) { copyTargets.delete(d); chip.classList.remove("on"); } else { copyTargets.add(d); chip.classList.add("on"); } };
      copyWrap.appendChild(chip); copyChips.push({ d, chip });
    }
    const copyAllBtn = document.createElement("button"); copyAllBtn.type = "button"; copyAllBtn.style.cssText = "font-size: 10px; padding: 2px 6px; background: none; border: 1px solid var(--border); border-radius: 4px; cursor: pointer; color: var(--text);"; copyAllBtn.textContent = "All";
    copyAllBtn.onclick = () => { const allOn = copyTargets.size === copyChips.length; copyTargets.clear(); if (!allOn) copyChips.forEach((c) => copyTargets.add(c.d)); copyChips.forEach((c) => c.chip.classList.toggle("on", copyTargets.has(c.d))); };
    const copyBtn = document.createElement("button"); copyBtn.type = "button"; copyBtn.className = "go"; copyBtn.style.cssText = "margin-left: auto; font-size: 12px;"; copyBtn.textContent = "Copy";
    copyBtn.onclick = () => {
      if (!copyTargets.size) { showToast("Select days to copy to", false); return; }
      const cur = tbTplGet(); if (!cur[wd].length) { showToast("Nothing to copy — add blocks first", false); return; }
      const names = [...copyTargets].map((d) => TB_DAYS.find((x) => x[0] === d)[1]).join(", ");
      if (!confirm(`Replace ${names} templates with the ${cur[wd].length} block${cur[wd].length > 1 ? "s" : ""} from ${TB_DAYS.find((x) => x[0] === wd)[1]}?`)) return;
      for (const d of copyTargets) cur[d] = cur[wd].map((b) => ({ ...b }));
      tbTplSave(cur); draw(); showToast(`Copied to ${names}`, false);
    };
    copyWrap.append(copyAllBtn, copyBtn); card3.appendChild(copyWrap);
    body.appendChild(card3);
    const note = document.createElement("div"); note.className = "tpNote"; note.textContent = "Blocks added from a template are marked done once their time has passed.";
    body.appendChild(note);
    box.appendChild(body);
    // ── Fixed footer: Apply + Done ──
    const foot = document.createElement("div"); foot.className = "tpFoot";
    const aKeys = tbWeekKeys(), aLabel = tbRangeLabel(aKeys), aTk = key(new Date());
    const aDayKey = tbPanelDay && tbPanelDay >= aTk ? tbPanelDay : null;
    const applyWrap = document.createElement("span"); applyWrap.className = "tbapply";
    const apply = document.createElement("button"); apply.type = "button"; apply.className = "go";
    apply.textContent = aDayKey ? `Apply to ${dayLabel(aDayKey)}` : (aKeys.length ? `Apply to ${aLabel}` : "Apply");
    apply.title = "Write template blocks into WorkFlowy. Blocks already there are skipped.";
    apply.disabled = !aDayKey && !aKeys.length;
    apply.onclick = () => { closeTbTpl(); aDayKey ? tbFillWeek([aDayKey]) : tbFillWeek(aKeys); };
    applyWrap.appendChild(apply);
    if (aDayKey && aKeys.length > 1) {
      const more = document.createElement("button"); more.type = "button"; more.className = "go tbapmore"; more.textContent = "▾";
      more.title = `Apply to ${aLabel} (all remaining days)`;
      const menu = document.createElement("div"); menu.className = "tbdrop"; menu.hidden = true;
      const allBtn2 = document.createElement("button"); allBtn2.type = "button"; allBtn2.textContent = `Apply to ${aLabel}`;
      allBtn2.onclick = () => { menu.hidden = true; closeTbTpl(); tbFillWeek(tbWeekKeys()); };
      menu.appendChild(allBtn2);
      more.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
      document.addEventListener("click", () => { menu.hidden = true; });
      applyWrap.append(more, menu);
    }
    const done = document.createElement("button"); done.type = "button"; done.textContent = "Done"; done.onclick = closeTbTpl;
    foot.append(done, applyWrap); box.appendChild(foot);
  };
  draw();
}
let blkBusy = false;
// Right-click a timed task: make it tick itself after its time (adds the hidden !blk tag), or stop that
function blkMenuItem(add, n, parent) {
  if (!n.pending && window.wbPins) { const id = mirrorBase(n); add(wbPins.has(id) ? "Unpin from the sidebar" : "Pin to the sidebar", () => wbPins.toggle(id, n.name)); }
  if (window.wbFiles && !n.pending) add("Attach a file…", () => window.wbFiles.pick(n.id));      // the standalone app only
  if (!wf.tb || n.completedAt || n.pending || !timeBlockOf(n)) return;
  const on = BLK_RE.test(plain(n.name));
  add(on ? "Don't tick it by itself" : "Tick it by itself after its time", () => act(async () => {
    const name = withMarker(await liveName(n), BLK_RE, on ? "" : "!blk");
    await call("POST", `/nodes/${n.id}`, { name }); n.name = name;
    await reloadParents([parent]);
    showToast(on ? "It stays open until you tick it" : "It ticks itself once its time has passed (like a template block)");
    autoCompleteBlocks();
  }));
}
async function autoCompleteBlocks() {
  if (!wf.tb) return;                      // template blocks whose time has passed are ticked, once; their !blk marker is removed so un-ticking one keeps it open
  if (blkBusy) return; blkBusy = true;
  try {
    const now = new Date(), tk = key(now), nowM = now.getHours() * 60 + now.getMinutes(); let did = 0, seen = 0;
    for (const k of Object.keys(cache)) {
      if (!ISO_DAY.test(k) || k > tk) continue;
      for (const n of cache[k] || []) {
        if (n.completedAt || n.pending || !BLK_RE.test(plain(n.name))) continue;
        const tb = timeBlockOf(n);
        if (k === tk && !(tb && nowM >= tb.mins + (estOf(n) || 30))) continue;
        if (did >= 30) break;
        const live = await liveNode(n).catch(() => null); if (!live) continue;            // nobody is watching: without WorkFlowy's own text nothing is written
        if (live.name !== n.name || live.completedAt) {                 // changed elsewhere (perhaps moved to a later time): look at it again as it is now
          n.name = live.name; if (live.completedAt) n.completedAt = live.completedAt;
          const t2 = timeBlockOf(n); seen++;
          if (n.completedAt || !BLK_RE.test(plain(n.name)) || (k === tk && !(t2 && nowM >= t2.mins + (estOf(n) || 30)))) continue;
        }
        const name = withMarker(n.name, BLK_RE, "");
        await call("POST", `/nodes/${n.id}`, { name }); n.name = name;
        await call("POST", `/nodes/${n.id}/complete`); n.completedAt = Math.floor(Date.now() / 1000); did++;
      }
    }
    if (did || seen) { if (!deferRedraw("render", render)) render(); if (tbPanelDay) renderTimelinePanel(); }
  } catch (e) { /* tries again in a minute */ } finally { blkBusy = false; }
}
setInterval(() => { if (!document.hidden) autoCompleteBlocks(); }, 60000);
function renderTbTplBar(box) {
  if (!tbFold(box, "Tpl", "Day template", renderTbQuick)) return;
  const auto = document.createElement("label"); auto.className = "tbauto"; auto.style.cssText = "display:flex;gap:6px;align-items:flex-start;font-size:12px;margin:2px 0 6px";
  const ac = document.createElement("input"); ac.type = "checkbox"; ac.checked = tbAuto(); ac.style.marginTop = "2px";
  const at = document.createElement("span"); at.textContent = "Show my template on every day (faded, until you save). Off: nothing appears on its own.";
  ac.onchange = () => { try { localStorage.setItem("tbAuto", ac.checked ? "1" : "0"); } catch (e) { /* this visit only */ } tbPush(); renderTimelinePanel(); };
  auto.append(ac, at); box.appendChild(auto);
  const bar = document.createElement("div"); bar.className = "tbtplbar";
  const keys = tbWeekKeys(), label = tbRangeLabel(keys);
  const tk = key(new Date());
  const edit = document.createElement("button"); edit.type = "button"; edit.textContent = "Edit Template…"; edit.title = "See and change the standard blocks for every weekday"; edit.onclick = () => openTbTpl();
  bar.appendChild(edit); box.appendChild(bar);
}
const tbOpen = (k) => { try { return localStorage.getItem("tbOpen" + k) === "1"; } catch (e) { return false; } };     // folded unless the person opened it
function tbFold(box, k, title, redraw) {
  const b = document.createElement("button"); b.type = "button"; b.className = "tbfold"; const o = tbOpen(k);
  b.textContent = (o ? "▾ " : "▸ ") + title; b.setAttribute("aria-expanded", o ? "true" : "false"); b.title = o ? "Hide" : "Show";
  b.onclick = () => { try { localStorage.setItem("tbOpen" + k, o ? "0" : "1"); } catch (e) { /* this visit only */ } redraw(); };
  box.appendChild(b); return o;
}
function renderTbQuick() {
  const box = document.getElementById("tbQuick"); if (!box) return;
  box.innerHTML = "";
  const qOpen = tbFold(box, "Quick", "Quick blocks", renderTbQuick);
  if (qOpen) {
  const wrap = document.createElement("div"); wrap.className = "tbqs"; box.appendChild(wrap);
  const list = tbPresets();
  list.forEach((p, i) => {
    const chip = document.createElement("span"); chip.className = "tbq"; chip.draggable = true;
    chip.title = "Drag onto the timeline. It asks how long.";
    chip.appendChild(document.createTextNode(`${p.name} · ${fmtMins(p.mins)}`));
    const x = document.createElement("button"); x.type = "button"; x.className = "tbqx"; x.textContent = "✕"; x.title = "Remove this quick block"; x.setAttribute("aria-label", "Remove " + p.name);
    x.onclick = (e) => { e.stopPropagation(); const l = tbPresets(); l.splice(i, 1); tbSavePresets(l); renderTbQuick(); };
    chip.appendChild(x);
    chip.addEventListener("dragstart", (e) => { e.dataTransfer.setData("application/x-timeblock", JSON.stringify({ preset: p })); });
    wrap.appendChild(chip);
  });
  const add = document.createElement("button"); add.type = "button"; add.className = "tbqadd"; add.textContent = "+ New";
  add.title = "Add a quick block of your own";
  add.onclick = () => {
    const nm = (prompt("Name for the quick block (for example Gym, Call, Commute):", "") || "").trim().slice(0, 40);
    if (!nm) return;
    const mins = askDurMins(nm, 30); if (!mins) return;
    const l = tbPresets(); l.push({ name: nm, mins }); tbSavePresets(l); renderTbQuick();
  };
  wrap.appendChild(add);
  }
  renderTbTplBar(box);
}
// ---- Time blocking panel: everything you do here is held as a draft until you press Save; Cancel throws it away.
// A draft belongs to one day: { patch: changes to real tasks, adds: new tasks, skips: planned blocks left out of this day, tplAdds/tplDels: changes to that weekday's template }.
let tbDraft = null;
const tbHM = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const tbKey = (start, name) => tbHM(tbStartMins({ start })) + "|" + String(name || "").trim().toLowerCase();
const tbAuto = () => { try { return localStorage.getItem("tbAuto") !== "0"; } catch (e) { return true; } };      // show the template on every day (on unless switched off)
function tbSkipsGet() { try { const v = JSON.parse(localStorage.getItem("tbSkips") || "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
function tbSkipsSave(o) {
  const tk = key(new Date()); for (const k of Object.keys(o)) if (k < tk || !Array.isArray(o[k]) || !o[k].length) delete o[k];
  try { localStorage.setItem("tbSkips", JSON.stringify(o)); } catch (e) { /* kept for this visit only */ }
  tbPush();
}
function tbDraftFor(k) { if (!tbDraft || tbDraft.day !== k) tbDraft = { day: k, patch: {}, base: {}, adds: [], skips: new Set(), tplAdds: [], tplDels: new Set() }; return tbDraft; }
const tbDraftOn = (k) => (tbDraft && tbDraft.day === k ? tbDraft : null);
const tbChanged = () => !!tbDraft && (Object.keys(tbDraft.patch).length + tbDraft.adds.length + tbDraft.skips.size + tbDraft.tplAdds.length + tbDraft.tplDels.size) > 0;
function tbViewTasks(k) {                                   // the day's real tasks with the draft's changes applied, plus its new ones
  const d = tbDraftOn(k), out = [];
  for (const n of cache[k] || []) { const p = d && d.patch[n.id]; out.push(p ? Object.assign({}, n, p, { _orig: n }) : n); }
  if (d) for (const a of d.adds) out.push({ id: a.tmp, name: a.name, note: a.note || "", completedAt: null, priority: 1e9, data: { layoutMode: "todo" }, _new: true });
  return out;
}
const tbHas = (k, mins, name) => tbViewTasks(k).some((t) => { const tb = timeBlockOf(t); return tb && tb.mins === mins && sameName(dropMeta(shownVisible(t.name)), name); });
function tbTplFor(k) {                                      // that weekday's template with the draft's template changes applied
  const d = tbDraftOn(k); let list = tbTplGet()[keyToDate(k).getDay()].slice();
  if (d) { list = list.filter((b) => !d.tplDels.has(tbKey(b.start, b.name))); for (const a of d.tplAdds) list.push({ ...a }); }
  return list.sort((a, b) => tbStartMins(a) - tbStartMins(b));
}
function tbPlanned(k) {                                     // template blocks this day doesn't have yet (and hasn't skipped). Today and later only.
  if (!wf.tb || !tbAuto() || !ISO_DAY.test(k) || k < key(new Date()) || !(k in cache)) return [];
  const d = tbDraftOn(k), saved = tbSkipsGet()[k] || [], out = [];
  for (const b of tbTplFor(k)) {
    const kk = tbKey(b.start, b.name), [h, mi] = b.start.split(":").map(Number);
    if (saved.includes(kk) || (d && d.skips.has(kk)) || tbHas(k, h * 60 + mi, b.name)) continue;
    out.push({ id: "p:" + kk, _planned: true, key: kk, tname: b.name, start: b.start, mins: b.mins, name: `${tbEsc(b.name)} ${timeBlockToken(h, mi)} ${estToken(b.mins)}`, note: "", completedAt: null });
  }
  return out;
}
function tbTplDrop(d, kk) { const i = d.tplAdds.findIndex((a) => tbKey(a.start, a.name) === kk); if (i >= 0) d.tplAdds.splice(i, 1); else d.tplDels.add(kk); }
function tbStageNode(n, fields) {                           // hold a change to a real or new task until Save
  const k = tbPanelDay, d = tbDraftFor(k);
  if (n._new) { const a = d.adds.find((x) => x.tmp === n.id); if (a) Object.assign(a, fields); }
  else {
    const orig = n._orig || n, p = Object.assign({}, d.patch[orig.id] || {}, fields);
    const from = d.base[orig.id] || (d.base[orig.id] = {});            // the text these changes were made to: Save compares it with WorkFlowy's
    for (const f of Object.keys(fields)) if (!d.patch[orig.id] || d.patch[orig.id][f] === undefined) from[f] = orig[f] || "";
    if ((p.name === undefined || p.name === orig.name) && (p.note === undefined || p.note === (orig.note || ""))) delete d.patch[orig.id]; else d.patch[orig.id] = p;
  }
  renderTimelinePanel();
}
function tbAddDraft(fields) { const d = tbDraftFor(tbPanelDay); d.adds.push({ tmp: "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: fields.name, note: fields.note || "" }); renderTimelinePanel(); }
function tbSkipPlanned(n) { const d = tbDraftFor(tbPanelDay); const i = d.tplAdds.findIndex((a) => tbKey(a.start, a.name) === n.key); if (i >= 0) d.tplAdds.splice(i, 1); else d.skips.add(n.key); renderTimelinePanel(); }
function tbCancelDraft() { tbDraft = null; renderTimelinePanel(); }
async function tbCreateBlock(preset, h, mi) {             // a quick block dropped on the timeline: ask the length, then plan it on the panel's day
  const mins = askDurMins(preset.name, preset.mins);
  if (!mins) return;
  tbAddDraft({ name: `${tbEsc(preset.name)} ${timeBlockToken(h, mi)} ${estToken(mins)}` });
}
const TOKEN_TEST = (t) => /wbenc1\./.test(String(t || ""));
async function tbApply(n, fields) {                       // an edit in the panel is held in the draft; nothing is written until Save
  const body = {}; for (const f of ["name", "note"]) if (fields[f] !== undefined) body[f] = fields[f];
  if (!Object.keys(body).length) return false;
  tbStageNode(n, body); return true;
}
async function tbSaveDay() {
  const k = tbPanelDay; if (!k || !wfGate("tb")) return;
  const d = tbDraftOn(k), planned = tbPlanned(k), lines = [];
  const when = (name) => { const t = timeBlockOf({ name }); return t ? fmtTimeBlock(t.h, t.mi) : "no time"; };
  const lenOf = (name) => { const t = timeBlockOf({ name }), e = estOf({ name }); return t ? fmtMins(e || 30) : ""; };
  if (d) {
    for (const [id, p] of Object.entries(d.patch)) {
      const o = (cache[k] || []).find((x) => x.id === id); if (!o) continue;
      const title = dropMeta(shownVisible(o.name)).slice(0, 40) || "(empty)", nm = p.name !== undefined ? p.name : o.name;
      const bits = []; if (when(o.name) !== when(nm)) bits.push(`${when(o.name)} → ${when(nm)}`); if (lenOf(o.name) !== lenOf(nm) && timeBlockOf({ name: nm })) bits.push(`length ${lenOf(o.name) || "30m"} → ${lenOf(nm)}`); if (p.note !== undefined) bits.push("description");
      lines.push(`Change “${title}”: ${bits.join(", ") || "edited"}`);
    }
    for (const a of d.adds) lines.push(`Add ${when(a.name)} “${dropMeta(shownVisible(a.name)).slice(0, 40)}” (${lenOf(a.name) || "30m"})`);
  }
  for (const p of planned) lines.push(`Add ${fmtTimeBlock(...p.start.split(":").map(Number))} “${p.tname}” (${fmtMins(p.mins)}) from your template`);
  if (d) {
    for (const kk of d.skips) lines.push(`Leave out “${kk.split("|")[1]}” on ${dayLabel(k)}`);
    if (d.tplAdds.length || d.tplDels.size) lines.push(`Update your ${TB_DAYS.find((x) => x[0] === keyToDate(k).getDay())[1]} template (${d.tplAdds.length} added, ${d.tplDels.size} removed)`);
  }
  if (!lines.length) { showToast("Nothing to save.", false); return; }
  const shown = lines.slice(0, 14).concat(lines.length > 14 ? [`…and ${lines.length - 14} more`] : []);
  if (!confirm(`Save to WorkFlowy on ${dayLabel(k)}?\n\n${shown.join("\n")}`)) return;
  const made = [];
  try {
    if (d) for (const [id, p] of Object.entries(d.patch)) {
      const n = (cache[k] || []).find((x) => x.id === id), from = d.base[id] || {}, live = await liveNode({ id }), w = Object.assign({}, p);
      if (live && w.name !== undefined && live.name !== from.name) w.name = takeMarks(live.name, w.name, [TIME_BLOCK_RE, EST_RE]);      // edited elsewhere: only the time and length change
      if (live && w.note !== undefined && live.note !== from.note && live.note !== w.note && !askMine("note", live.note)) delete w.note;
      if (Object.keys(w).length) await call("POST", `/nodes/${id}`, w);
      if (n) Object.assign(n, w); delete d.patch[id]; delete d.base[id];
    }
    if (d) for (const a of d.adds.slice()) {
      const r = await call("POST", "/nodes", { parent_id: k, name: a.name, ...(a.note ? { note: a.note } : {}), layoutMode: "todo", position: "bottom" });
      if (r && r.item_id) made.push({ id: r.item_id, name: a.name }); d.adds.splice(d.adds.indexOf(a), 1);
    }
    for (const p of planned) {
      const name = p.name + " !blk", r = await call("POST", "/nodes", { parent_id: k, name, layoutMode: "todo", position: "bottom" });
      if (r && r.item_id) made.push({ id: r.item_id, name });
    }
  } catch (err) { showError(err.message); try { await tbReloadDay(k, made); } catch (e) { /* shown on the next refresh */ } renderTimelinePanel(); render(); return; }
  if (d) {
    if (d.tplAdds.length || d.tplDels.size) {
      const t = tbTplGet(), wd = keyToDate(k).getDay();
      t[wd] = t[wd].filter((b) => !d.tplDels.has(tbKey(b.start, b.name)));
      for (const a of d.tplAdds) if (!t[wd].some((b) => tbKey(b.start, b.name) === tbKey(a.start, a.name))) t[wd].push({ ...a });
      tbTplSave(t);
    }
    if (d.skips.size) { const sk = tbSkipsGet(); sk[k] = [...new Set([...(sk[k] || []), ...d.skips])]; tbSkipsSave(sk); }
  }
  tbDraft = null;
  try { await tbReloadDay(k, made); } catch (e) { /* shown on the next refresh */ }
  if (tbPanelDay === k) renderTimelinePanel();
  render();
  showToast(`Saved ${dayLabel(k)}`, false);
}
function tbFootSync(plannedN) {
  const sv = document.getElementById("tbSaveBtn"), cn = document.getElementById("tbCancelBtn"), nt = document.getElementById("tbFootNote");
  if (!sv) return;
  const ch = tbChanged(); sv.disabled = !(ch || plannedN); cn.disabled = !ch;
  nt.textContent = (ch || plannedN) ? "Not saved to WorkFlowy yet. Cancel leaves everything as it is." : "Everything on this day is saved.";
}
// Drag the bottom edge of a block to change its length, in 15-minute steps (the length is the task's ~estimate).
function addResizeHandle(block, n, tb, dur) {
  const h = document.createElement("div"); h.className = "tbRz"; h.title = "Drag to change the length"; h.setAttribute("aria-hidden", "true");
  h.addEventListener("click", (e) => e.stopPropagation());
  h.addEventListener("dragstart", (e) => e.preventDefault());
  h.addEventListener("pointerdown", (e) => { try { h.setPointerCapture(e.pointerId); } catch (x) { /* the drag works without it */ } });      // so letting go over a greyed-out button (which gets no mouse events) still ends the drag
  h.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const slotH = (document.querySelector(".tbSlot") || { offsetHeight: 41 }).offsetHeight || 41, y0 = e.clientY;
    const tip = document.createElement("div"); tip.className = "tbtip"; document.body.appendChild(tip); h.classList.add("drag");
    const calc = (ev) => Math.max(15, Math.min(720, Math.round((dur + ((ev.clientY - y0) / slotH) * 30) / 15) * 15));
    const move = (ev) => { const d = calc(ev), end = tb.mins + d; tip.textContent = `${fmtMins(d)} · ends ${fmtTimeBlock(Math.floor(end / 60) % 24, end % 60)}`; tip.style.left = ev.clientX + 12 + "px"; tip.style.top = ev.clientY + 12 + "px"; };
    const up = (ev) => {
      document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); tip.remove(); h.classList.remove("drag");
      const d = calc(ev);
      if (d !== dur) tbApply(n, { name: withMarker(n.name, EST_RE, estToken(d)) }, "Length " + fmtMins(d));
    };
    document.addEventListener("mousemove", move); document.addEventListener("mouseup", up); move(e);
  });
  block.appendChild(h);
}
// Click a block: change its start, its length and its description (the WorkFlowy note) without leaving the panel.
let tbEditNode = null;
function closeTbEdit() { tbEditNode = null; document.getElementById("tbEdit").hidden = true; }
// Click a block: change its start, length (and name or description). Changes wait for Save. A planned block can be changed for this day only, or in the template too.
function openTbEdit(n, creating) {
  const isPlan = !!n._planned, isNew = !!n._new || !!creating, real = !isPlan && !isNew;
  const tb = creating ? { h: 9, mi: 0, mins: 540 } : timeBlockOf(n); if (!tb) return;
  const k = tbPanelDay, wdName = TB_DAYS.find((x) => x[0] === keyToDate(k).getDay())[1];
  tbEditNode = n;
  const $ = (id) => document.getElementById(id);
  const ed = $("tbEdit"), len = $("tbeLen"), start = $("tbeStart"), note = $("tbeNote"), nameIn = $("tbeName"), chk = $("tbeTplChk");
  $("tbeTitle").textContent = creating ? "New block" : (isPlan ? n.tname : dropMeta(shownVisible(n.name)) || "(empty)") + (isPlan ? " (planned from your template)" : "");
  $("tbeNameRow").hidden = real; nameIn.value = creating ? "" : isPlan ? n.tname : dropMeta(shownVisible(n.name));
  start.value = String(tb.h).padStart(2, "0") + ":" + String(tb.mi).padStart(2, "0");
  const est = isPlan ? n.mins : creating ? 30 : estOf(n), def = est || 30; len.innerHTML = "";
  const steps = []; for (let m = 15; m <= 480; m += 15) steps.push(m); if (!steps.includes(def)) steps.push(def); steps.sort((x, y) => x - y);
  for (const m of steps) { const o = document.createElement("option"); o.value = m; o.textContent = fmtMins(m) + (real && !est && m === 30 ? " (default)" : ""); len.appendChild(o); }
  len.value = String(def);
  const enc = !isPlan && !creating && TOKEN_TEST(n.note);
  $("tbeNoteL").hidden = note.hidden = isPlan; note.value = isPlan ? "" : creating ? "" : enc ? "(Encrypted note: open it on the card to edit)" : visibleText(n.note || ""); note.readOnly = enc;
  $("tbeTplRow").hidden = real || (isNew && !creating);
  chk.checked = !!creating && tbAuto();
  $("tbeTplTxt").textContent = creating ? `Also add it to my ${wdName} template (every ${wdName})` : `Change my ${wdName} template too (every ${wdName})`;
  const showEnd = () => { const m = /^(\d{1,2}):(\d{2})$/.exec(start.value); if (!m) { $("tbeEnd").textContent = ""; return; } const e2 = Number(m[1]) * 60 + Number(m[2]) + Number(len.value); $("tbeEnd").textContent = "ends " + fmtTimeBlock(Math.floor(e2 / 60) % 24, e2 % 60); };
  start.oninput = len.onchange = showEnd; showEnd();
  const un = $("tbeUn"), dt = $("tbeDelTpl");
  un.hidden = !!creating; un.textContent = isPlan ? "Skip this day" : isNew ? "Remove" : "Unschedule";
  dt.hidden = !isPlan;
  $("tbeSave").onclick = async () => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(start.value);
    if (!m) { showToast("Pick a start time.", false); return; }
    const h2 = Number(m[1]), mi2 = Number(m[2]), d2 = Number(len.value), hm = tbHM(h2 * 60 + mi2);
    if (isPlan || creating) {
      const nm = nameIn.value.trim().slice(0, 60);
      if (!nm) { showToast("Give it a name.", false); return; }
      const d = tbDraftFor(k), marked = `${tbEsc(nm)} ${timeBlockToken(h2, mi2)} ${estToken(d2)}`;
      if (isPlan) {
        if (nm === n.tname && hm === tbHM(tbStartMins(n)) && d2 === n.mins) { closeTbEdit(); return; }
        if (chk.checked) { tbTplDrop(d, n.key); d.tplAdds.push({ name: nm, start: hm, mins: d2 }); }
        else { const i = d.tplAdds.findIndex((a) => tbKey(a.start, a.name) === n.key); if (i >= 0) d.tplAdds.splice(i, 1); else d.skips.add(n.key); d.adds.push({ tmp: "n" + Date.now().toString(36), name: marked + " !blk", note: "" }); }   // still a template block: it ticks itself after its time
      } else if (chk.checked && tbAuto()) d.tplAdds.push({ name: nm, start: hm, mins: d2 });
      else d.adds.push({ tmp: "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: marked + " !blk", note: note.value.trim() });     // a block made here ticks itself after its time too
      closeTbEdit(); renderTimelinePanel(); return;
    }
    const fields = {};
    let name;
    if (isNew) name = `${tbEsc(nameIn.value.trim() || "Block")} ${timeBlockToken(h2, mi2)} ${estToken(d2)}`;
    else { name = (h2 === tb.h && mi2 === tb.mi) ? n.name : withMarker(n.name, TIME_BLOCK_RE, timeBlockToken(h2, mi2)); if (d2 !== def) name = withMarker(name, EST_RE, estToken(d2)); }
    fields.name = name;
    if (!enc) {
      const next = note.value.replace(/\s+$/, "");
      if (next !== visibleText(n.note || "").replace(/\s+$/, "")) {
        if (!isNew) { let theirs; try { theirs = await guardFresh(n._orig || n, "note"); } catch (e) { showError(e.message); return; } if (theirs != null) { note.value = visibleText(theirs); showToast("This note changed elsewhere. Check it and save again.", false); return; } }
        fields.note = next === "" ? "" : (isNew ? typedText(next) : applyEdit(n.note || "", next));
      }
    }
    closeTbEdit();
    await tbApply(n, fields);
  };
  un.onclick = async () => {
    closeTbEdit();
    if (isPlan) tbSkipPlanned(n);
    else if (isNew) { const d = tbDraftFor(k), i = d.adds.findIndex((x) => x.tmp === n.id); if (i >= 0) d.adds.splice(i, 1); renderTimelinePanel(); }
    else await tbApply(n, { name: withMarker(n.name, TIME_BLOCK_RE, "") });
  };
  dt.onclick = () => { closeTbEdit(); const d = tbDraftFor(k); tbTplDrop(d, n.key); renderTimelinePanel(); };
  $("tbeCancel").onclick = closeTbEdit;
  ed.hidden = false; (isPlan || isNew ? nameIn : note).focus({ preventScroll: true });
}
async function tbGoDay(k) {                               // show another day in the panel (loading it first when the board hasn't)
  if (!ISO_DAY.test(k)) return;
  if (tbDraft && tbDraft.day !== k && tbChanged()) {
    if (!confirm(`You have changes on ${dayLabel(tbDraft.day)} that aren't saved.\n\nOK = discard them and go to ${dayLabel(k)}\nCancel = stay`)) { document.getElementById("tbDate").value = tbPanelDay || tbDraft.day; return; }
  }
  if (tbDraft && tbDraft.day !== k) tbDraft = null;
  tbPanelDay = k; closeTbEdit();
  document.getElementById("tbDate").value = k;
  try { if (!cache[k]) await loadDay(k); } catch (err) { showError(err.message); }
  if (tbPanelDay === k) renderTimelinePanel();
}
/* ---------- Calendar overlay: read-only busy time from an iCal feed ----------
   The server reads the feed (Settings > Calendar) and answers /calendar with events. They are drawn beside the time blocks,
   as all-day banners on a day, and as "free time" next to a day's estimate. Nothing is ever written back or into WorkFlowy. */
const CAL = { on: false, titles: true, cals: [], days: {}, loaded: {}, error: "", pending: new Set(), offUntil: 0 };
const CAL_STALE_MS = 10 * 60 * 1000, calOpen = new Set();
const calAddDay = (k, n) => { const d = keyToDate(k); d.setDate(d.getDate() + n); return key(d); };
function calHours() {                                      // the server's hours (shared with the phone and the assistant); this browser's own copy only until they arrive
  if (CAL.hours && CAL.hours.to > CAL.hours.from) return [CAL.hours.from, CAL.hours.to];
  let a = 8, b = 18;
  try { const x = parseInt(localStorage.getItem("calFrom"), 10), y = parseInt(localStorage.getItem("calTo"), 10); if (x >= 0 && x < 24) a = x; if (y > 0 && y <= 24) b = y; } catch (e) {}
  return b > a ? [a, b] : [8, 18];
}
const calFreeOn = () => { try { return localStorage.getItem("calFree") !== "0"; } catch (e) { return true; } };
const calTime = (m) => fmtTimeBlock(Math.floor(m / 60) % 24, m % 60);
const calVisibleKeys = () => [...new Set([...weekDays().map(key), ...fullWeekKeys()])];
const calRedraw = () => { render(); if (tbPanelDay) renderTimelinePanel(); };
function calSplit(ev) {                                   // a timed event as one piece per local day, in minutes since that day's midnight
  const out = [], end = Math.max(ev.end, ev.start + 15 * 60000);
  let d = new Date(ev.start); d.setHours(0, 0, 0, 0);
  for (let guard = 0; guard < 14 && d.getTime() < end; guard++) {
    const next = new Date(d); next.setDate(next.getDate() + 1);
    const s = Math.max(ev.start, d.getTime()), e = Math.min(end, next.getTime());
    if (e > s) { const sd = new Date(s), ed = new Date(e); out.push({ k: key(d), s: sd.getHours() * 60 + sd.getMinutes(), e: e >= next.getTime() ? 1440 : ed.getHours() * 60 + ed.getMinutes() }); }
    d = next;
  }
  return out;
}
function calBuild(events, from, to) {
  const by = {}; for (const c of CAL.cals) by[c.id] = c;
  for (let k = from, g = 0; k <= to && g < 70; k = calAddDay(k, 1), g++) { CAL.days[k] = { all: [], timed: [] }; CAL.loaded[k] = Date.now(); }
  for (const ev of events) {
    const c = by[ev.cal] || {}, base = { id: ev.id, title: ev.title, loc: ev.loc || "", busy: ev.busy !== false, color: c.color || "#4285f4", cal: c.name || "" };
    if (ev.allDay) { for (let k = ev.startKey, g = 0; k <= ev.endKey && g < 70; k = calAddDay(k, 1), g++) if (CAL.days[k] && k >= from && k <= to) CAL.days[k].all.push(base); }
    else for (const seg of calSplit(ev)) if (CAL.days[seg.k] && seg.k >= from && seg.k <= to) CAL.days[seg.k].timed.push({ ...base, s: seg.s, e: seg.e });
  }
  for (let k = from, g = 0; k <= to && g < 70; k = calAddDay(k, 1), g++) CAL.days[k].timed.sort((a, b) => a.s - b.s || a.e - b.e);
}
async function calEnsure(keys, done, force) {             // fetch the days that are missing or older than ten minutes, then call done
  if (!force && Date.now() < CAL.offUntil) return;
  const need = keys.filter((k) => force || !CAL.loaded[k] || Date.now() - CAL.loaded[k] > CAL_STALE_MS);
  if (!need.length) return;
  need.sort(); const from = need[0]; let to = need[need.length - 1];
  if ((keyToDate(to) - keyToDate(from)) / 864e5 > 60) to = calAddDay(from, 60);
  const id = from + ">" + to; if (CAL.pending.has(id)) return;
  CAL.pending.add(id);
  try {
    const r = await fetch(`/calendar?from=${from}&to=${to}${force ? "&refresh=1" : ""}`);
    if (!r.ok) throw new Error(r.status === 401 ? "sign in again" : "the server answered " + r.status);
    const j = await r.json();
    CAL.titles = j.titles !== false; CAL.cals = j.calendars || []; if (j.hours) CAL.hours = j.hours;
    if (!j.on) { CAL.on = false; CAL.days = {}; CAL.loaded = {}; CAL.offUntil = Date.now() + 5 * 60 * 1000; CAL.error = ""; }
    else { CAL.on = true; CAL.offUntil = 0; calBuild(j.events || [], from, to); const bad = CAL.cals.filter((c) => !c.ok); CAL.error = bad.length ? bad.map((c) => c.name + ": " + (c.error || "not loaded yet")).join("; ") : ""; }
  } catch (e) {
    CAL.error = e.message || "couldn't reach the server"; for (const k of need) CAL.loaded[k] = Date.now() - CAL_STALE_MS + 60000;       // try again in a minute
  } finally { CAL.pending.delete(id); }
  if (done) done();
}
function calReset() { CAL.days = {}; CAL.loaded = {}; CAL.offUntil = 0; CAL.error = ""; calEnsure(calVisibleKeys(), calRedraw); }
function calRefresh() { CAL.offUntil = 0; return calEnsure([...calVisibleKeys(), ...(tbPanelDay ? [tbPanelDay] : [])], calRedraw, true); }
setInterval(() => { if (!document.hidden && CAL.on) calEnsure(calVisibleKeys(), calRedraw); }, 60000);
function calBand(k) {                                     // the day's all-day events, as a band under its title
  const d = CAL.on && CAL.days[k]; if (!d || !d.all.length) return null;
  const band = document.createElement("div"); band.className = "calband"; band.dataset.key = k;
  const open = calOpen.has(k), lim = 2, hide = !open && d.all.length > lim ? d.all.length - lim : 0;
  for (const e of d.all.slice(0, d.all.length - hide)) { const a = document.createElement("span"); a.className = "calev" + (e.busy ? "" : " free"); a.style.setProperty("--evc", e.color); a.textContent = e.title; a.title = e.title + (e.cal ? "  (" + e.cal + ")" : "") + (e.busy ? "" : "  · shown as free"); band.appendChild(a); }
  if (hide || (open && d.all.length > lim)) { const m = document.createElement("button"); m.type = "button"; m.className = "calmore"; m.textContent = hide ? `+ ${hide} more` : "Show less"; m.addEventListener("click", () => { if (open) calOpen.delete(k); else calOpen.add(k); render(); }); band.appendChild(m); }
  return band;
}
function calDayLoad(k) {                                  // the day's open tasks: time blocks as [start, end] minutes, and the estimate of the tasks with no time
  const blocks = []; let loose = 0;
  const add = (t) => { if (t.completedAt) return; const tb = timeBlockOf(t), e = estOf(t); if (tb) blocks.push([tb.mins, tb.mins + (e || 30)]); else loose += e; };
  for (const t of cache[k] || []) add(t);
  if (prefs.nested !== "off") for (const b of dayBullets[k] || []) for (const t of (nest[b.id] && nest[b.id].todos) || []) add(t);
  return { blocks, loose };
}
function calDayFree(k) {                                  // minutes of the counted hours that no meeting or time block of yours takes (from now, for today); null when unknown
  if (!CAL.on || !CAL.loaded[k]) return null;
  const now = new Date(), today = key(now); if (k < today) return null;
  const [a, b] = calHours(); let from = a * 60; const to = b * 60;
  if (k === today) from = Math.max(from, now.getHours() * 60 + now.getMinutes());
  const d = CAL.days[k] || { all: [], timed: [] }, load = calDayLoad(k), n = d.timed.filter((e) => e.busy).length, left = from > a * 60;      // left: part of today's hours has already passed
  if (to <= from) return { free: 0, busy: 0, n, from, to, loose: load.loose, over: k === today };       // today's hours are over: no free figure
  if (d.all.some((e) => e.busy)) return { free: 0, busy: to - from, n, from, to, allBusy: true, loose: load.loose, left };
  const iv = [...d.timed.filter((e) => e.busy).map((e) => [e.s, e.e]), ...load.blocks].map(([s, t]) => [Math.max(s, from), Math.min(t, to)]).filter(([s, t]) => t > s).sort((x, y) => x[0] - y[0]);
  let used = 0, last = from;
  for (const [s, t] of iv) { const st = Math.max(s, last); if (t > st) { used += t - st; last = t; } }
  return { free: to - from - used, busy: used, n, from, to, loose: load.loose, left };
}
function calPill(k) {                                     // "35m unscheduled · 6h free", on its own line under a day's title
  if (!calFreeOn()) return null;
  const f = calDayFree(k); if (!f) return null;
  if (f.over) { if (!f.loose) return null; const o = document.createElement("div"); o.className = "calfree"; o.textContent = `${fmtMins(f.loose)} unscheduled`; o.title = "The estimates of open tasks with no time. Your hours for today are over, so no free time is shown."; return o; }      // after hours: what is left, with no comparison
  const sp = document.createElement("div"), est = f.loose, word = f.left ? "left today" : "free"; sp.className = "calfree" + (est > f.free ? " over" : "");
  sp.textContent = f.allBusy ? "Busy all day" : (est ? `${fmtMins(est)} unscheduled · ${fmtMins(f.free)} ${word}` : `${fmtMins(f.free)} ${word}`);
  sp.title = (f.allBusy ? "An all-day event is marked busy. " : `${f.left ? "From now (the earlier part of your hours has passed) to " : "Between " + calTime(f.from) + " and "}${calTime(f.to % 1440)}, ${f.n} meeting${f.n === 1 ? "" : "s"} and your time-blocked tasks take ${fmtMins(f.busy)}. `) + (est ? (est > f.free ? `The estimates of tasks with no time (${fmtMins(est)}) are more than the free time.` : `The estimates of tasks with no time (${fmtMins(est)}) fit.`) : "Free time left.");
  return sp;
}
function calPanelDay(k) {                                 // the day's meetings laid out in side-by-side lanes for the time panel
  const d = CAL.on && CAL.days[k]; if (!d || !d.timed.length) return null;
  const evs = [], busy = [];
  for (const e of d.timed) { const s = Math.max(e.s, 300), t = Math.min(e.e, 1380); if (t <= s) continue; evs.push({ ...e, os: e.s, oe: e.e, s, e: t }); if (e.busy) busy.push([s, t]); }
  if (!evs.length) return null;
  const lanes = [];
  for (const e of evs) {
    let ln = lanes.find((l) => l[l.length - 1].e <= e.s);
    if (!ln) { if (lanes.length < 3) { ln = []; lanes.push(ln); } else ln = lanes.reduce((p, q) => (p[p.length - 1].e <= q[q.length - 1].e ? p : q)); }
    ln.push(e);
  }
  return { evs, lanes, busy };
}
function calSlotCol(cd, slotMins) {
  const col = document.createElement("div"); col.className = "tbCalCol"; col.style.width = (104 + 24 * (cd.lanes.length - 1)) + "px";
  for (const lane of cd.lanes) {
    const ln = document.createElement("div"); ln.className = "tbLane";
    const ev = lane.find((e) => e.s < slotMins + 30 && e.e > slotMins);
    if (ev) {
      const el = document.createElement("div"); el.className = "tbEv" + (ev.s >= slotMins ? " s" : "") + (ev.e <= slotMins + 30 ? " e" : "") + (ev.busy ? "" : " free");
      el.style.setProperty("--evc", ev.color);
      el.title = `${calTime(ev.os)} – ${calTime(ev.oe % 1440)}  ${ev.title}${ev.loc ? " · " + ev.loc : ""}${ev.cal ? "  (" + ev.cal + ")" : ""}${ev.busy ? "" : "  · shown as free"}`;
      if (ev.s >= slotMins) { const t = document.createElement("span"); t.className = "evt"; t.textContent = ev.title; el.appendChild(t); }
      ln.appendChild(el);
    }
    col.appendChild(ln);
  }
  return col;
}
function renderCalBar(k, clashN) {
  const bar = document.getElementById("tbCalBar"); if (!bar) return;
  if (!CAL.on) { bar.hidden = true; return; }
  const d = CAL.days[k] || { all: [], timed: [] };
  bar.hidden = false; bar.textContent = "";
  if (d.all.length) { const top = document.createElement("div"); top.className = "tbCalTop"; for (const e of d.all) { const c = document.createElement("span"); c.className = "calev" + (e.busy ? "" : " free"); c.style.setProperty("--evc", e.color); c.textContent = e.title; c.title = e.cal; top.appendChild(c); } bar.appendChild(top); }
  const line = document.createElement("div"); line.className = "tbCalLine";
  const meet = d.timed.filter((e) => e.busy).length, f = calDayFree(k);
  line.append("📅 " + (meet ? `${meet} meeting${meet === 1 ? "" : "s"}` : "No meetings") + (f && !f.over ? ` · ${fmtMins(f.free)} ${f.left ? "left today" : "free"} (${calTime(f.from)}–${calTime(f.to % 1440)})` : ""));
  const rf = document.createElement("button"); rf.type = "button"; rf.className = "tbCalRef"; rf.textContent = "↻"; rf.title = "Check the calendar again"; rf.setAttribute("aria-label", "Check the calendar again"); rf.onclick = calRefresh;
  line.appendChild(rf); bar.appendChild(line);
  if (clashN) { const w = document.createElement("div"); w.className = "tbWarn"; w.textContent = `⚠ ${clashN} time block${clashN === 1 ? " overlaps" : "s overlap"} a meeting`; bar.appendChild(w); }
  if (CAL.error) { const er = document.createElement("div"); er.className = "tbCalErr"; er.textContent = "Calendar problem: " + CAL.error; bar.appendChild(er); }
}
// Settings > Calendar
let calCfg = null;
const calMsg = (t, bad) => { const m = document.getElementById("calMsg"); m.textContent = t || ""; m.classList.toggle("bad", !!bad); };
async function calCfgLoad() { try { const r = await fetch("/calendar/config"); if (!r.ok) throw new Error(); calCfg = await r.json(); if (calCfg.hours) CAL.hours = calCfg.hours; calCfgDraw(); } catch (e) { calMsg("Couldn't reach the server.", true); } }
async function calCfgSave(body) {
  const r = await fetch("/calendar/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Not saved");
  calCfg = j; calCfgDraw(); calReset(); return j;
}
const calMine = () => (calCfg ? calCfg.calendars.filter((c) => !c.env) : []).map((c) => ({ id: c.id, name: c.name, color: c.color, on: c.on }));
function calCfgDraw() {
  const list = document.getElementById("calList"); list.textContent = "";
  document.getElementById("calTitles").checked = calCfg.titles !== false;
  if (calCfg.hours) { document.getElementById("calFrom").value = String(calCfg.hours.from); document.getElementById("calTo").value = String(calCfg.hours.to); }
  for (const c of calCfg.calendars) {
    const row = document.createElement("div"); row.className = "calrow";
    const col = document.createElement("input"); col.type = "color"; col.value = c.color; col.disabled = !!c.env; col.setAttribute("aria-label", "Colour of " + c.name);
    const nm = document.createElement("input"); nm.type = "text"; nm.value = c.name; nm.maxLength = 40; nm.disabled = !!c.env; nm.setAttribute("aria-label", "Calendar name");
    const on = document.createElement("label"); const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = c.on; cb.disabled = !!c.env; on.append(cb, " Show"); on.style.fontSize = "13px";
    const rm = document.createElement("button"); rm.type = "button"; rm.textContent = "Remove"; rm.hidden = !!c.env;
    const st = document.createElement("div"); st.className = "calstat" + (c.ok === false ? " bad" : "");
    st.textContent = (c.env ? "Set by CALENDAR_ICS_URLS on the server · " : "") + c.hint + " · " + (c.ok === false ? "Problem: " + c.error : c.ok ? "Connected" + (c.fetchedAt ? ", checked " + new Date(c.fetchedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "") : c.on ? "Not checked yet" : "Hidden");
    const save = async () => { try { calMsg(""); await calCfgSave({ calendars: calMine().map((x) => (x.id === c.id ? { ...x, name: nm.value.trim() || x.name, color: col.value, on: cb.checked } : x)) }); } catch (e) { calMsg(e.message, true); calCfgDraw(); } };
    col.onchange = save; nm.onchange = save; cb.onchange = save;
    rm.onclick = async () => { if (!confirm(`Remove "${c.name}" from the board? The calendar itself is not touched.`)) return; try { await calCfgSave({ calendars: calMine().filter((x) => x.id !== c.id) }); calMsg(`Removed ${c.name}.`); } catch (e) { calMsg(e.message, true); } };
    row.append(col, nm, on, rm, st); list.appendChild(row);
  }
  if (!calCfg.calendars.length) { const e = document.createElement("div"); e.style.cssText = "font-size:13px;color:var(--muted);padding:4px 8px"; e.textContent = "No calendar added yet."; list.appendChild(e); }
  const used = calCfg.calendars.filter((c) => c.on).length;
  document.getElementById("calStatus").textContent = `The server checks the calendar every ${calCfg.ttlMin} minutes.` + (used ? "" : " Add a calendar first.");
}
document.getElementById("calAddBtn").onclick = async () => {
  const name = document.getElementById("calName").value.trim(), url = document.getElementById("calUrl").value.trim();
  if (!url) { calMsg("Paste the calendar's secret iCal address first.", true); return; }
  const btn = document.getElementById("calAddBtn"); btn.disabled = true; calMsg("Adding…");
  try {
    const j = await calCfgSave({ calendars: [...calMine(), { name: name || "Calendar", url }] });
    const mine = j.calendars.filter((c) => !c.env), added = mine[mine.length - 1];
    if (added && added.ok === false) calMsg(`Added, but the server couldn't read it: ${added.error}`, true); else { calMsg("Added. Your meetings now show on the board."); document.getElementById("calName").value = ""; document.getElementById("calUrl").value = ""; }
  } catch (e) { calMsg(e.message, true); }
  btn.disabled = false;
};
document.getElementById("calTitles").onchange = async (e) => { try { await calCfgSave({ titles: e.target.checked }); } catch (err) { calMsg(err.message, true); } };
document.getElementById("calRefreshBtn").onclick = async () => { calMsg("Checking…"); await calRefresh(); await calCfgLoad(); calMsg(CAL.error ? "Problem: " + CAL.error : "Checked.", !!CAL.error); };
{
  const fr = document.getElementById("calFrom"), to = document.getElementById("calTo"), cbx = document.getElementById("calFreeCb"), [a, b] = calHours();
  for (let h = 0; h < 24; h++) fr.add(new Option(fmtTimeBlock(h, 0), String(h)));
  for (let h = 1; h <= 24; h++) to.add(new Option(fmtTimeBlock(h % 24, 0) + (h === 24 ? " (midnight)" : ""), String(h)));
  fr.value = String(a); to.value = String(b); cbx.checked = calFreeOn();
  const put = async () => {
    if (Number(to.value) <= Number(fr.value)) { calMsg("The end must be after the start. The last saved hours are used until you fix it.", true); return; }
    calMsg(""); CAL.hours = { from: Number(fr.value), to: Number(to.value) }; render(); if (tbPanelDay) renderTimelinePanel();
    try { localStorage.setItem("calFrom", fr.value); localStorage.setItem("calTo", to.value); } catch (e) {}
    try { await calCfgSave({ hours: CAL.hours }); calMsg("Saved. The phone uses the same hours."); } catch (err) { calMsg("Kept in this browser only: " + err.message, true); }
  };
  fr.onchange = put; to.onchange = put;
  cbx.onchange = () => { try { localStorage.setItem("calFree", cbx.checked ? "1" : "0"); } catch (e) {} render(); };
  document.querySelector('[data-sec="cal"][role="tab"]').addEventListener("click", calCfgLoad);
}

function openTimelinePanel(k) {
  if (!wfGate("tb")) return;
  tbPull(); tbWfPull();
  // If there's a pending merge decision, show the comparison
  if (tbSyncPending() && tbSyncNode()) tbWfResolvePending();
  const panel = document.getElementById("tbPanel"), shade = document.getElementById("tbShade");
  if (!panel.classList.contains("open")) { tbPanelDay = k; tbDraft = null; document.getElementById("tbDate").value = k; }
  panel.classList.add("open");
  shade.classList.add("open");
  tbGoDay(k);
  renderTimelinePanel();
}
async function tbWfResolvePending() {
  const syncId = tbSyncNode(); if (!syncId) return;
  try {
    const ch = await tbWfFetchChildren(syncId);
    if (!ch || !ch.tplNote) { try { localStorage.removeItem("tbSyncPending"); } catch (e) {} return; }
    const localJson = localStorage.getItem("tbTemplate");
    if (ch.tplNote === localJson) { try { localStorage.removeItem("tbSyncPending"); } catch (e) {} return; } // already in sync
    const choice = await tbSyncCompare(ch.tplNote, localJson);
    if (choice === "pull") {
      localStorage.setItem("tbTemplate", ch.tplNote);
      if (ch.presetsNote) localStorage.setItem("tbPresets", ch.presetsNote);
      tbPush(); localStorage.removeItem("tbSyncPending");
      showToast("Using shared templates from WorkFlowy", false);
      renderTimelinePanel();
    } else if (choice === "push") {
      localStorage.removeItem("tbSyncPending");
      tbWfPush("both");
      showToast("Pushed your templates to WorkFlowy", false);
    } else {
      // Still deferred
      showToast("Merge deferred — will ask again next time", false);
    }
  } catch (e) { console.warn("tbWfResolvePending:", e.message); }
}
function closeTimelinePanel(force) {
  if (force !== true && tbChanged() && !confirm("You have changes that aren't saved. Close and discard them?")) return;
  tbDraft = null; tbPanelDay = null; closeTbEdit(); closeTbTpl();
  document.getElementById("tbPanel").classList.remove("open");
  document.getElementById("tbShade").classList.remove("open");
}
// ── Autoscroll #tbTimeline while dragging near edges ──
(function () {
  const tl = document.getElementById("tbTimeline");
  if (!tl) return;
  let scrollRAF = 0;
  const EDGE = 48, SPEED = 6;
  tl.addEventListener("dragover", (e) => {
    const rect = tl.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const h = rect.height;
    let dir = 0;
    if (y < EDGE) dir = -1;
    else if (y > h - EDGE) dir = 1;
    if (dir && !scrollRAF) {
      const step = () => { tl.scrollTop += dir * SPEED; if (dir) scrollRAF = requestAnimationFrame(step); };
      scrollRAF = requestAnimationFrame(step);
    } else if (!dir && scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; }
  });
  tl.addEventListener("dragleave", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
  tl.addEventListener("drop", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
  tl.addEventListener("dragend", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
})();
// Also autoscroll #tbPool when dragging near its edges
(function () {
  const pool = document.getElementById("tbPool");
  if (!pool) return;
  let scrollRAF = 0;
  const EDGE = 36, SPEED = 4;
  pool.addEventListener("dragover", (e) => {
    const rect = pool.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const h = rect.height;
    let dir = 0;
    if (y < EDGE) dir = -1;
    else if (y > h - EDGE) dir = 1;
    if (dir && !scrollRAF) {
      const step = () => { pool.scrollTop += dir * SPEED; if (dir) scrollRAF = requestAnimationFrame(step); };
      scrollRAF = requestAnimationFrame(step);
    } else if (!dir && scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; }
  });
  pool.addEventListener("dragleave", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
  pool.addEventListener("drop", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
  pool.addEventListener("dragend", () => { if (scrollRAF) { cancelAnimationFrame(scrollRAF); scrollRAF = 0; } });
})();

function renderTimelinePanel() {
  if (!tbPanelDay) return;
  calEnsure([tbPanelDay], calRedraw);                       // meetings for this day, when the calendar is on
  { const dw = document.getElementById("tbDow"); if (dw) dw.textContent = keyToDate(tbPanelDay).toLocaleDateString(undefined, { weekday: "short" }); }
  const pool = document.getElementById("tbPool");
  const timeline = document.getElementById("tbTimeline");
  pool.innerHTML = "<h4>Unscheduled</h4>";
  renderTbQuick();
  timeline.innerHTML = "";
  
  const tasks = tbViewTasks(tbPanelDay);
  const scheduled = [], unscheduled = [];
  for (const n of tasks) {
    const tb = timeBlockOf(n);
    if (tb) scheduled.push({ n, tb, dur: estOf(n) || 30, done: !!n.completedAt });   // done blocks stay, greyed
    else if (!n.completedAt) unscheduled.push(n);
  }
  const planned = tbPlanned(tbPanelDay);                      // template blocks this day doesn't have yet: shown faded, written only on Save
  for (const p of planned) scheduled.push({ n: p, tb: timeBlockOf(p), dur: p.mins, done: false });
  tbFootSync(planned.length);
  
  // Pool of unscheduled tasks
  for (const n of unscheduled) {
    const el = document.createElement("div");
    el.className = "poolTask";
    el.textContent = dropMeta(shownVisible(n.name)).slice(0, 50) || "(empty)";
    el.draggable = true;
    el.dataset.id = n.id;
    el.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("application/x-timeblock", JSON.stringify({ id: n.id, name: shortName(n) }));
    });
    pool.appendChild(el);
  }
  if (!unscheduled.length) {
    const empty = document.createElement("div");
    empty.style.cssText = "font-size: 12px; color: var(--muted); padding: 8px 0;";
    empty.textContent = "All tasks are scheduled";
    pool.appendChild(empty);
  }
  
  // Timeline grid (30-min slots). It covers working hours, and stretches to include a task scheduled before or after them.
  let lo = TB_WORK_START, hi = TB_WORK_END;
  for (const sc of scheduled) { lo = Math.min(lo, Math.floor(sc.tb.mins / 60)); hi = Math.max(hi, Math.min(24, Math.ceil((sc.tb.mins + sc.dur) / 60))); }
  const cd = calPanelDay(tbPanelDay);                       // meetings as lanes beside the blocks; blocks that overlap one get a red outline
  if (cd) for (const ev of cd.evs) { lo = Math.min(lo, Math.floor(ev.s / 60)); hi = Math.max(hi, Math.ceil(ev.e / 60)); }
  const clash = (tb, dur) => !!cd && cd.busy.some(([s, e]) => tb.mins < e && tb.mins + dur > s);
  const clashN = scheduled.filter((x) => !x.done && clash(x.tb, x.dur)).length;
  const setTime = async (id, token, durToken) => {          // schedule or move: the old ^marker is replaced, not repeated
    const node = tbViewTasks(tbPanelDay).find((n) => n.id === id);
    if (!node) return;
    const name = withMarker(node.name, TIME_BLOCK_RE, token) + (durToken || "");
    if (name === node.name) return;
    tbStageNode(node, { name });                              // held until Save
  };
  for (let h = lo; h < hi; h++) {
    for (let half = 0; half < 2; half++) {
      const mi = half * 30;
      const slot = document.createElement("div");
      slot.className = "tbSlot" + (mi === 0 ? " hour" : "");
      const time = document.createElement("div");
      time.className = "tbTime";
      time.textContent = mi === 0 ? fmtTimeBlock(h, 0) : "";
      const area = document.createElement("div");
      area.className = "tbArea";
      area.dataset.h = h;
      area.dataset.mi = mi;

      // Tasks scheduled in this half hour (so ^9:15am shows in the 9:00 slot, with its exact time)
      const slotMins = h * 60 + mi;
      const here = scheduled.filter((s2) => s2.tb.mins >= slotMins && s2.tb.mins < slotMins + 30).sort((x, y) => x.tb.mins - y.tb.mins);      // earliest start first within the half hour
      for (const { n, tb, dur, done } of here) {
        const task = document.createElement("div");
        task.className = "tbTask";
        const lab = document.createElement("span"); lab.className = "tbl";
        const lt = document.createElement("span");
        lt.textContent = (done ? "✓ " : "") + (n._planned ? "Planned: " : "") + (tb.mins === slotMins ? "" : fmtTimeBlock(tb.h, tb.mi) + " ") + dropMeta(shownVisible(n.name)).slice(0, 40) + (dur > 30 ? ` (${fmtMins(dur)})` : "");
        lab.appendChild(lt);
        if (n._planned) { const bt = document.createElement("span"); bt.className = "blktag"; bt.textContent = "⏱ template"; bt.title = "From the day template — not yet written to WorkFlowy"; lab.appendChild(bt); }
        else if (BLK_RE.test(plain(n.name))) { const bt = document.createElement("span"); bt.className = "blktag"; bt.textContent = "⏱ from template"; bt.title = "Written from the day template"; lab.appendChild(bt); }
        const nline = (n.note && !TOKEN_TEST(n.note)) ? shownVisible(n.note).split("\n")[0].trim().slice(0, 80) : "";
        if (nline) { const ln = document.createElement("span"); ln.className = "tbn"; ln.textContent = nline; lab.appendChild(ln); }
        const isPlan = !!n._planned;
        const rm = document.createElement("button"); rm.type = "button"; rm.className = "tbu"; rm.textContent = "✕"; rm.title = isPlan ? "Leave it out of this day" : n._new ? "Remove it" : "Take it off the schedule"; rm.setAttribute("aria-label", rm.title);
        rm.onclick = async (e) => {
          e.stopPropagation();
          if (isPlan) tbSkipPlanned(n);
          else if (n._new) { const d = tbDraftFor(tbPanelDay), i = d.adds.findIndex((x) => x.tmp === n.id); if (i >= 0) d.adds.splice(i, 1); renderTimelinePanel(); }
          else tbStageNode(n, { name: withMarker(n.name, TIME_BLOCK_RE, "") });
        };
        task.append(lab); if (!done) task.append(rm);
        if (done) task.classList.add("done");
        if (isPlan) task.classList.add("tbPlan"); else if (n._new || n._orig) task.classList.add("tbEdited");
        task.draggable = !done && !isPlan;                     // drag to another time to move it
        task.addEventListener("dragstart", (e) => { e.dataTransfer.setData("application/x-timeblock", JSON.stringify({ id: n.id, name: shortName(n) })); });
        task.title = fmtTimeBlock(tb.h, tb.mi) + " – " + fmtTimeBlock(Math.floor((tb.mins + dur) / 60), (tb.mins + dur) % 60);
        if (!done && clash(tb, dur)) { task.classList.add("tbClash"); task.title += "  ⚠ overlaps a meeting"; }
        if (tb.mins + dur > slotMins + 30) task.classList.add("cont");     // runs on into the next slot(s)
        else if (!done && !n._planned) addResizeHandle(task, n, tb, dur);
        task.addEventListener("click", () => openTbEdit(n));
        area.appendChild(task);
      }
      // The rest of a long task: its length fills the slots it covers (a 1h task from 3 PM fills 3:00 to 4:00)
      for (const { n, tb, dur, done } of scheduled) {
        if (tb.mins >= slotMins || tb.mins + dur <= slotMins) continue;
        const bar = document.createElement("div");
        bar.className = "tbCont" + (tb.mins + dur <= slotMins + 30 ? " last" : "");
        bar.draggable = !done && !n._planned; if (done) bar.classList.add("done"); if (n._planned) bar.classList.add("tbPlan"); else if (n._new || n._orig) bar.classList.add("tbEdited");
        bar.title = dropMeta(shownVisible(n.name)).slice(0, 40) + ": " + fmtTimeBlock(tb.h, tb.mi) + " – " + fmtTimeBlock(Math.floor((tb.mins + dur) / 60), (tb.mins + dur) % 60);
        if (!done && clash(tb, dur)) { bar.classList.add("tbClash"); bar.title += "  ⚠ overlaps a meeting"; }
        bar.addEventListener("dragstart", (e) => { e.dataTransfer.setData("application/x-timeblock", JSON.stringify({ id: n.id, name: shortName(n) })); });
        bar.addEventListener("click", () => openTbEdit(n));
        if (!done && !n._planned && tb.mins + dur <= slotMins + 30) addResizeHandle(bar, n, tb, dur);
        area.appendChild(bar);
      }

      // Drop zone: schedule an unscheduled task, or move a scheduled one
      area.addEventListener("dragover", (e) => { e.preventDefault(); area.classList.add("over"); });
      area.addEventListener("dragleave", () => area.classList.remove("over"));
      area.addEventListener("drop", async (e) => {
        e.preventDefault();
        area.classList.remove("over");
        const data = e.dataTransfer.getData("application/x-timeblock");
        if (!data) return;
        const dropped = JSON.parse(data);
        if (dropped.preset) { await tbCreateBlock(dropped.preset, Number(area.dataset.h), Number(area.dataset.mi)); return; }
        const { id } = dropped;
        const node = tbViewTasks(tbPanelDay).find((n) => n.id === id);
        if (!node) return;
        const token = timeBlockToken(Number(area.dataset.h), Number(area.dataset.mi));
        let durToken = "";
        if (!estOf(node)) {                                   // no estimate yet: ask for a duration. Cancel stops, so nothing is scheduled by accident.
          let dur = "30m";
          for (;;) {
            const a2 = prompt(dur === "30m" ? "Duration (e.g. 30m, 1h):" : "That isn't a duration. Use something like 30m, 1h or 1h30m:", dur);
            if (a2 === null) return;
            const t = a2.trim().toLowerCase();
            if (!t) break;                                      // left empty: schedule with no estimate (30m is assumed)
            if (/^\d{1,3}m$|^\d{1,2}h(?:\d{1,2}m)?$/.test(t)) { durToken = " ~" + t; break; }
            dur = a2 || "x";
          }
        }
        await setTime(id, token, durToken);
      });

      slot.append(time, area);
      if (cd) slot.append(calSlotCol(cd, slotMins));
      timeline.appendChild(slot);
    }
  }
  renderCalBar(tbPanelDay, clashN);
}
// The ▶ NOW badge follows the clock without redrawing the board (so nothing being typed is disturbed).
function tickTimeBlocks() {
  const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
  for (const b of document.querySelectorAll(".tbbadge[data-s]")) {
    if (b.classList.contains("conflict")) continue;
    const done = !!b.closest(".card.done"), cur = !done && m >= Number(b.dataset.s) && m < Number(b.dataset.e);
    const want = cur ? "now" : "sched";
    if (!b.classList.contains(want)) { b.classList.remove("now", "sched"); b.classList.add(want); }
    b.textContent = cur ? "▶ NOW" : b.dataset.lab; b.title = cur ? b.dataset.win : "Time block";
  }
}
setInterval(() => { if (!document.hidden) tickTimeBlocks(); }, 30000);
document.getElementById("tbPrev").onclick = () => tbPanelDay && tbGoDay(addDayKey(tbPanelDay, -1));
document.getElementById("tbNext").onclick = () => tbPanelDay && tbGoDay(addDayKey(tbPanelDay, 1));
document.getElementById("tbToday").onclick = () => tbGoDay(key(new Date()));
document.getElementById("tbDate").onchange = (e) => { if (e.target.value) tbGoDay(e.target.value); };
document.getElementById("tbSaveBtn").onclick = tbSaveDay;
document.getElementById("tbCancelBtn").onclick = () => { if (tbChanged() && confirm("Throw away the changes you haven't saved on this day?")) tbCancelDraft(); };
document.getElementById("tbNewBtn").onclick = () => { if (tbPanelDay) openTbEdit({ id: "new", name: "", note: "" }, true); };
document.getElementById("tbShade").onclick = () => closeTimelinePanel();
document.getElementById("tbPanel").querySelector(".tbx").onclick = () => closeTimelinePanel();
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && tbPanelDay) { if (!document.getElementById("tbTpl").hidden) closeTbTpl(); else if (tbEditNode) closeTbEdit(); else closeTimelinePanel(); } });

