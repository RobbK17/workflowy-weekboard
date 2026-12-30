/* ---------- Inbox button: opens your Inbox node in the item window (I), count of open items, drop a task on it ---------- */
const inboxBtn = document.getElementById("inboxBtn"), inboxCnt = document.getElementById("inboxCnt");
const inboxCur = document.getElementById("inboxCur"), inboxClear = document.getElementById("inboxClear"), inboxPick = document.getElementById("inboxPick");
const inboxLink = document.getElementById("inboxLink"), inboxSetBtn = document.getElementById("inboxSetBtn"), inboxMsg = document.getElementById("inboxMsg");
wfPrefill(inboxLink);
function loadInboxNode() {
  try { const v = JSON.parse(localStorage.getItem("inboxNode") || "null"); if (v && typeof v.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v.id)) return { id: v.id, name: String(v.name || "Inbox").slice(0, 40) }; } catch (e) {}
  return null;
}
let inboxNode = loadInboxNode();
function saveInboxNode() { try { if (inboxNode) localStorage.setItem("inboxNode", JSON.stringify(inboxNode)); else localStorage.removeItem("inboxNode"); } catch (e) {} }
function inboxMsgSet(text, bad) { inboxMsg.textContent = text; inboxMsg.classList.toggle("err", !!bad); }
const inboxFormEl = document.getElementById("inboxForm");
function updateInboxUi() {
  inboxBtn.classList.toggle("unset", !inboxNode);
  inboxBtn.title = inboxNode ? `Open ${inboxNode.name} (I). Drop a task here to send it there.` : "Set your Inbox in Settings (I)";
  if (!inboxNode) inboxCnt.hidden = true;
  inboxCur.textContent = inboxNode ? `${inboxNode.name} (${inboxNode.id.slice(-12)})` : "Not set";
  inboxClear.hidden = !inboxNode;
  inboxFormEl.style.display = inboxNode ? "none" : "";
}
async function refreshInboxCount() {
  if (!inboxNode) return;
  const id = inboxNode.id;
  try {
    const d = await call("GET", `/nodes?parent_id=${id}`);
    if (!inboxNode || inboxNode.id !== id) return;
    if (d === null) throw new Error("gone");
    inboxCnt.textContent = String((d.nodes || []).filter((n) => !n.completedAt).length); inboxCnt.hidden = false;
    inboxCnt.title = "Open items directly in the Inbox";
  } catch (e) { inboxCnt.textContent = "?"; inboxCnt.hidden = false; }
}
function setInboxNode(id, name) { inboxNode = { id, name: (name || "Inbox").slice(0, 40) }; saveInboxNode(); updateInboxUi(); refreshInboxCount(); }
function openInbox() {
  if (!inboxNode) {
    setSettingsOpen(true); showSettingsSection("board");
    inboxMsgSet("Set your Inbox: pick one of your Plan day sources or paste its WorkFlowy link.");
    document.getElementById("inboxSetBox").scrollIntoView({ block: "center" }); inboxLink.focus();
    return;
  }
  openItem(inboxNode.id, true);
}
inboxBtn.onclick = openInbox;
inboxClear.onclick = () => { inboxNode = null; saveInboxNode(); updateInboxUi(); inboxMsgSet("Inbox removed."); };
inboxPick.addEventListener("mousedown", fillInboxPick); inboxPick.addEventListener("focus", fillInboxPick);
function fillInboxPick() {
  const keep = inboxPick.value; inboxPick.innerHTML = "";
  const o0 = document.createElement("option"); o0.value = ""; o0.textContent = planSources.length ? "Choose…" : "No Plan day sources yet"; inboxPick.appendChild(o0);
  for (const x of planSources) { const o = document.createElement("option"); o.value = x.id; o.textContent = x.name; inboxPick.appendChild(o); }
  inboxPick.value = keep;
}
inboxPick.onchange = () => {
  const x = planSources.find((y) => y.id === inboxPick.value); inboxPick.value = "";
  if (x) { setInboxNode(x.id, x.name); inboxMsgSet(`Inbox set to “${x.name}”.`); }
};
inboxSetBtn.onclick = async () => {
  inboxMsgSet("");
  const id0 = parseNodeLink(inboxLink.value);
  if (!id0) { inboxMsgSet("Paste the node's link (it ends in 12 letters and numbers) or its id.", true); return; }
  inboxSetBtn.disabled = true; inboxMsgSet(id0.length === 12 ? "Looking the node up (the first time this reads your outline, which can take a moment)…" : "Checking…");
  try {
    let id = id0, found = "";
    if (id0.length === 12) { const r = await api("/resolve?short=" + id0); id = r.id; found = r.name; }
    const data = await call("GET", `/nodes?parent_id=${id}`);
    if (data === null) throw new Error("WorkFlowy doesn't know that id.");
    if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = shownName((nd && nd.name) || ""); } catch (e) { /* falls back to "Inbox" */ } }
    setInboxNode(id, found || "Inbox"); inboxLink.value = WF_LINK;
    inboxMsgSet(`Inbox set to “${inboxNode.name}”.`);
  } catch (e) { inboxMsgSet(e.message, true); }
  inboxSetBtn.disabled = false;
};
inboxLink.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); inboxSetBtn.click(); } });
// drop a task (or a group) on the button to send it to the end of the Inbox
inboxBtn.addEventListener("dragover", (e) => { if (!inboxNode) return; e.preventDefault(); inboxBtn.classList.add("over"); });
inboxBtn.addEventListener("dragleave", () => inboxBtn.classList.remove("over"));
inboxBtn.addEventListener("drop", async (e) => {
  e.preventDefault(); inboxBtn.classList.remove("over");
  let it; try { it = JSON.parse(e.dataTransfer.getData("text/plain") || "{}"); } catch (x) { return; }
  if (it.reorder || !inboxNode || !it.id || it.from === inboxNode.id) return;
  const dest = inboxNode.id, name = it.name || "item";
  await act(async () => {
    const places = await keepPlaces([{ id: it.id, parent: it.from }]);
    await call("POST", `/nodes/${it.id}/move`, { parent_id: dest, position: "bottom" });
    await reloadParents([it.from]);
    refreshInboxCount();
    pushUndo(`Moved “${name}” to ${inboxNode ? inboxNode.name : "the Inbox"}`, async () => {
      places.begin(); await places.back(it.from, it.id);
      await reloadParents([it.from]); refreshInboxCount();
    });
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "i" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const a = document.activeElement;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
  if (document.querySelector(".modal:not([hidden])")) return;
  e.preventDefault(); openInbox();
});
setInterval(() => { if (!document.hidden) refreshInboxCount(); }, 120000);
window.addEventListener("focus", () => refreshInboxCount());
updateInboxUi(); refreshInboxCount();

