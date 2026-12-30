/* ---------- Groups tracker: persists discovered groups in localStorage, with starring ---------- */
{
  const grpModal = document.getElementById("grpModal"), grpBody = document.getElementById("grpBody");
  const grpBtn = document.getElementById("grpBtn"), grpCnt = document.getElementById("grpCnt");
  const grpFilter = document.getElementById("grpFilter"), grpInfo = document.getElementById("grpInfo");
  const grpFoot = document.getElementById("grpFoot");

  // --- Persistent registry: { id: { name, k (dayKey), open, total, ts } } ---
  // Saved to localStorage so groups survive across page loads and week navigation.
  let grpReg = {};
  try { grpReg = JSON.parse(localStorage.getItem("grpReg") || "{}"); } catch (e) {}
  function saveReg() { try { localStorage.setItem("grpReg", JSON.stringify(grpReg)); } catch (e) {} }

  // Starred group IDs (persisted)
  let grpStarred = new Set();
  try { grpStarred = new Set(JSON.parse(localStorage.getItem("grpStarred") || "[]")); } catch (e) {}
  function saveStarred() { try { localStorage.setItem("grpStarred", JSON.stringify([...grpStarred])); } catch (e) {} }

  // Scan loaded dayBullets/nest and update the registry with fresh data.
  // Only registers bullets that actually have child tasks (real groups).
  function grpScanLoaded() {
    let changed = false;
    for (const k of Object.keys(dayBullets)) {
      for (const b of dayBullets[k] || []) {
        const info = nest[b.id];
        if (!info) continue;                              // not loaded yet
        const todos = info.todos || [];
        if (!todos.length) {
          // Bullet with no tasks — remove from registry if it was there
          if (grpReg[b.id]) { delete grpReg[b.id]; changed = true; }
          continue;
        }
        const open = todos.filter((t) => !t.completedAt).length;
        const total = todos.length;
        const name = shownVisible(b.name) || "(empty)";
        const prev = grpReg[b.id];
        if (!prev || prev.name !== name || prev.k !== k || prev.open !== open || prev.total !== total) {
          grpReg[b.id] = { name, k, open, total, ts: Date.now() };
          changed = true;
        }
      }
    }
    if (changed) saveReg();
  }

  // Build the display list from the registry
  function collectGroups() {
    return Object.entries(grpReg)
      .map(([id, g]) => ({ id, ...g, starred: grpStarred.has(id) }))
      .sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || (b.k > a.k ? 1 : b.k < a.k ? -1 : 0));
  }

  function renderGroups() {
    grpScanLoaded();                                      // refresh from live data first
    const filter = grpFilter.value;
    let groups = collectGroups();
    if (filter === "open") groups = groups.filter((g) => g.open > 0 || g.starred);
    else if (filter === "starred") groups = groups.filter((g) => g.starred);
    grpBody.textContent = "";
    if (!groups.length) {
      const e = document.createElement("div"); e.className = "grpm-empty";
      e.textContent = filter === "starred" ? "No starred groups yet. Star a group to keep it at the top."
        : filter === "open" ? "No groups with open tasks."
        : "No groups found yet. Groups are remembered as you navigate through weeks with Nested set to Group, or use Find all groups.";
      grpBody.appendChild(e);
      grpInfo.textContent = "";
      grpFoot.textContent = grpNote;
      return;
    }
    let lastDay = null;
    for (const g of groups) {
      if (g.k !== lastDay) {
        lastDay = g.k;
        const dh = document.createElement("div"); dh.className = "grpm-day";
        dh.textContent = dayLabel(g.k);
        grpBody.appendChild(dh);
      }
      const row = document.createElement("div"); row.className = "grpm-row";

      const star = document.createElement("button"); star.type = "button"; star.className = "grpm-star" + (g.starred ? " on" : "");
      star.textContent = g.starred ? "★" : "☆"; star.title = g.starred ? "Unstar" : "Star to keep at top";
      star.addEventListener("click", (e) => {
        e.stopPropagation();
        if (grpStarred.has(g.id)) grpStarred.delete(g.id); else grpStarred.add(g.id);
        saveStarred(); renderGroups();
      });

      const name = document.createElement("span"); name.className = "grpm-name"; name.textContent = g.name;

      const stat = document.createElement("span");
      stat.className = "grpm-stat" + (g.open === 0 && g.total > 0 ? " alldone" : "");
      stat.textContent = g.total === 0 ? "empty" : g.open === 0 ? "✓ all done" : `${g.open}/${g.total} open`;

      const go = document.createElement("button"); go.type = "button"; go.className = "grpm-go";
      go.textContent = "Show on its day"; go.title = `Open ${dayLabel(g.k)} in a pop-up, with this group marked`;
      go.addEventListener("click", (e) => { e.stopPropagation(); closeGrpModal(); showGroupOnDay(g.id, g.k); });
      const openIt = (e) => { closeGrpModal(); openGroup(g.id, e.shiftKey); };
      name.tabIndex = 0; name.setAttribute("role", "button"); name.title = "Open this group";
      name.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); openIt(e); } });

      row.append(star, name, stat, go);
      row.addEventListener("click", openIt);
      row.addEventListener("contextmenu", (e) => {
        const b = (dayBullets[g.k] || []).find((x) => x.id === g.id) || { id: g.id, name: g.name };
        groupMenu(e, b, g.k, { row, leave: closeGrpModal, after: (to, mode) => { if (mode !== "mirror" && grpReg[g.id]) { grpReg[g.id].k = to; saveReg(); } if (!grpModal.hidden) renderGroups(); } });
      });
      grpBody.appendChild(row);
    }
    const totalOpen = groups.filter((g) => g.open > 0).length;
    grpInfo.textContent = `${groups.length} group${groups.length !== 1 ? "s" : ""}`;
    grpFoot.textContent = (totalOpen ? `${totalOpen} with open tasks` : "All caught up") + (grpNote ? " · " + grpNote : "");
  }

  // Find all groups: the server looks through the whole outline (in WorkFlowy, its full export, at most once a minute).
  // What it finds replaces the remembered list; days loaded on the board are then refreshed from live data as usual.
  const grpFindAll = document.getElementById("grpFindAll");
  let grpNote = "";
  grpFindAll.onclick = async () => {
    grpFindAll.disabled = true; grpFindAll.textContent = "Finding…";
    try {
      const d = await api("/groups/all?refresh=1");
      const found = new Set();
      for (const g of d.groups || []) {
        if (isNotesName(plain(g.name)) || isChecklist(g) || alldMark(g)) continue;
        found.add(g.id);
        grpReg[g.id] = { name: shownVisible(g.name) || "(empty)", k: g.k, open: g.open, total: g.total, ts: Date.now() };
      }
      for (const id of Object.keys(grpReg)) if (!found.has(id)) delete grpReg[id];
      saveReg();
      const mins = Math.round((Date.now() - (d.indexTime || Date.now())) / 60000);
      grpNote = `Looked through ${d.days} day${d.days === 1 ? "" : "s"}: ${found.size} group${found.size === 1 ? "" : "s"}` +
        (d.throttled && mins >= 1 ? ` (from a copy ${mins} min old; WorkFlowy allows one full copy a minute)` : "");
      renderGroups();
      grpUpdateBtn();
    } catch (e) {
      grpNote = ""; showToast("Couldn't look for groups: " + e.message);
    } finally { grpFindAll.disabled = false; grpFindAll.textContent = "Find all groups"; }
  };

  function openGrpModal() { grpNote = ""; grpModal.hidden = false; modalFocusIn(grpModal, grpFilter); renderGroups(); }
  function closeGrpModal() { grpModal.hidden = true; modalFocusBack(grpModal); }

  grpBtn.onclick = openGrpModal;
  document.getElementById("grpClose").onclick = closeGrpModal;
  grpModal.addEventListener("click", (e) => { if (e.target === grpModal) closeGrpModal(); });
  grpFilter.onchange = renderGroups;

  // Remove a group from the registry (e.g. if it was deleted)

  // Update the Groups button visibility and badge whenever the board renders
  function grpUpdateBtn() {
    const hasGroups = prefs.nested === "group";
    grpBtn.hidden = !hasGroups;
    if (!hasGroups) return;
    grpScanLoaded();                                      // persist any newly discovered groups
    const groups = collectGroups();
    const oc = groups.filter((g) => g.open > 0).length;
    if (oc > 0) { grpCnt.textContent = oc; grpCnt.hidden = false; }
    else { grpCnt.hidden = true; }
  }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !grpModal.hidden && !kbMenu.hidden) { kbMenu.hidden = true; e.stopPropagation(); } }, true);      // Esc closes a row's menu first
  // Keyboard shortcut: G to toggle, Esc to close
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !grpModal.hidden) { e.stopPropagation(); closeGrpModal(); return; }
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key === "g" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!grpModal.hidden) { closeGrpModal(); return; }
      if (prefs.nested === "group") { e.preventDefault(); openGrpModal(); }
    }
  });

  // Load group tasks for Plan day — fetches from API for groups not already in nest[]
  async function grpLoadForPlan(force) {
    grpScanLoaded();
    const toFetch = Object.entries(grpReg)
      .filter(([id, g]) => g.open > 0 || force)
      .filter(([id]) => force || !nest[id]);
    await Promise.all(toFetch.map(async ([id]) => {
      try {
        const data = await call("GET", `/nodes?parent_id=${id}`);
        nest[id] = { todos: (data && data.nodes ? data.nodes : []).filter((n) => n.data && n.data.layoutMode === "todo").sort((a, b) => a.priority - b.priority) };
        // Update registry with fresh counts
        const todos = nest[id].todos;
        const open = todos.filter((t) => !t.completedAt).length;
        if (grpReg[id]) { grpReg[id].open = open; grpReg[id].total = todos.length; grpReg[id].ts = Date.now(); }
      } catch (e) { /* group may have been deleted; leave nest empty */ }
    }));
    if (toFetch.length) saveReg();
  }

  // Update a single group's registry entry from nest[] (called after a task is moved out/in)
  function grpRefreshOne(id) {
    const info = nest[id];
    if (!info || !grpReg[id]) return;
    const todos = info.todos || [];
    if (!todos.length) { delete grpReg[id]; saveReg(); return; }
    grpReg[id].open = todos.filter((t) => !t.completedAt).length;
    grpReg[id].total = todos.length;
    grpReg[id].ts = Date.now();
    saveReg();
  }

  window._grpStar = { has: (id) => grpStarred.has(id), toggle: (id) => { if (grpStarred.has(id)) grpStarred.delete(id); else grpStarred.add(id); saveStarred(); if (!grpModal.hidden) renderGroups(); } };
  // Expose for render() and renderPlan() to call
  window._grpUpdateBtn = grpUpdateBtn;
  window._grpReg = () => grpReg;
  window._grpLoadForPlan = grpLoadForPlan;
  window._grpRefreshOne = grpRefreshOne;
}

// ── WorkFlowy template sync settings ──
const tbSyncNameEl = document.getElementById("tbSyncName"), tbSyncLinkEl = document.getElementById("tbSyncLink"), tbSyncSetEl = document.getElementById("tbSyncSet");
const tbSyncClearEl = document.getElementById("tbSyncClear"), tbSyncMsgEl = document.getElementById("tbSyncMsg"), tbSyncCurEl = document.getElementById("tbSyncCur");
const tbSyncSetRowEl = document.getElementById("tbSyncSetRow"), tbSyncFormEl = document.getElementById("tbSyncForm");
wfPrefill(tbSyncLinkEl);
// Default the server name to hostname if not yet set
if (!tbSyncGetName() && serverHostname) { try { localStorage.setItem("tbSyncName", serverHostname); } catch (e) {} }
tbSyncNameEl.value = tbSyncGetName() || serverHostname || "";
tbSyncNameEl.onchange = () => { const v = tbSyncNameEl.value.trim().slice(0, 30); try { if (v) localStorage.setItem("tbSyncName", v); else localStorage.removeItem("tbSyncName"); } catch (e) {} };
function tbSyncMsgSet(text, bad) { tbSyncMsgEl.textContent = text; tbSyncMsgEl.style.color = bad ? "var(--err,#c33)" : "var(--muted)"; }
function updateTbSyncUi() {
  const id = tbSyncNode(), pending = tbSyncPending(), name = tbSyncGetName();
  const isSet = !!id;
  tbSyncSetRowEl.hidden = !isSet;
  tbSyncFormEl.style.display = isSet ? "none" : "";
  if (isSet) {
    const label = name ? `${name} — ` : "";
    tbSyncCurEl.textContent = pending ? `${label}${id.slice(-12)} · merge pending` : `${label}${id.slice(-12)}`;
  }
}
tbSyncSetEl.onclick = async () => {
  tbSyncMsgSet("");
  const name = tbSyncNameEl.value.trim();
  if (!name) { tbSyncMsgSet("Give this server a name first (e.g. Mac mini).", true); tbSyncNameEl.focus(); return; }
  try { localStorage.setItem("tbSyncName", name.slice(0, 30)); } catch (e) {}
  const id0 = parseNodeLink(tbSyncLinkEl.value);
  if (!id0) { tbSyncMsgSet("Paste the node's link (it ends in 12 letters and numbers) or its id.", true); return; }
  tbSyncSetEl.disabled = true; tbSyncMsgSet("Checking…");
  try {
    let id = id0;
    if (id0.length === 12) { const r = await api("/resolve?short=" + id0); id = r.id; }
    const data = await call("GET", `/nodes?parent_id=${id}`);
    if (data === null) throw new Error("WorkFlowy doesn't know that node id.");
    // Save the sync node
    localStorage.setItem("tbSyncNode", id);
    try { localStorage.removeItem("tbSyncPending"); } catch (e) {}
    tbSyncIds = null;
    tbSyncLinkEl.value = "";
    // Inspect what's already in the config node
    const ch = await tbWfFetchChildren(id);
    const remoteJson = ch && ch.tplNote;
    const localJson = localStorage.getItem("tbTemplate");
    const remoteHasData = remoteJson && remoteJson !== "{}" && remoteJson !== "null";
    const localHasData = localJson && localJson !== "{}" && localJson !== "null";
    if (!remoteHasData && localHasData) {
      // Case 2: Config empty, local has data → first-machine setup, push
      tbWfPush("both");
      tbSyncMsgSet("Sync node set. Pushed your templates to WorkFlowy.");
    } else if (!remoteHasData && !localHasData) {
      // Case 3: Both empty
      tbSyncMsgSet("Sync node set. No templates yet — they'll sync when you add some.");
    } else if (remoteHasData && !localHasData) {
      // Case 1: Remote has data, local is empty → pull (new machine)
      await tbWfPull();
      tbSyncMsgSet("Sync node set. Pulled shared templates from WorkFlowy.");
    } else if (remoteHasData && localHasData && remoteJson !== localJson) {
      // Case 4: Both have different data → show comparison
      const choice = await tbSyncCompare(remoteJson, localJson);
      if (choice === "pull") {
        localStorage.setItem("tbTemplate", remoteJson);
        if (ch.presetsNote) localStorage.setItem("tbPresets", ch.presetsNote);
        tbPush();
        tbSyncMsgSet("Using shared templates from WorkFlowy.");
      } else if (choice === "push") {
        tbWfPush("both");
        tbSyncMsgSet("Pushed your local templates to WorkFlowy.");
      } else {
        // Defer: mark pending, don't sync either direction
        try { localStorage.setItem("tbSyncPending", "1"); } catch (e) {}
        tbSyncMsgSet("Deferred — will ask again next time you open time blocking.");
      }
    } else {
      // Already in sync
      tbSyncMsgSet("Sync node set. Templates are already in sync.");
    }
    tbWfRegisterServer(id);
    updateTbSyncUi();
  } catch (e) { tbSyncMsgSet(e.message, true); }
  tbSyncSetEl.disabled = false;
};
tbSyncClearEl.onclick = () => {
  localStorage.removeItem("tbSyncNode"); localStorage.removeItem("tbSyncPending"); tbSyncIds = null;
  updateTbSyncUi(); tbSyncMsgSet("Sync removed. Templates stay local now.");
};
tbSyncLinkEl.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); tbSyncSetEl.click(); } });
updateTbSyncUi();

