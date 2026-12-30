/* ---------- Notes button: opens your notes node (the phone page's Notes) in the item window (N), with how many notes it holds ----------
   Set here, or taken from the phone page's Notes location when that is shared (/m/settings). Hidden while neither is set. */
const notesBtn = document.getElementById("notesBtn"), notesCnt = document.getElementById("notesCnt");
const notesCur = document.getElementById("notesCur"), notesClear = document.getElementById("notesClear"), notesFormEl = document.getElementById("notesForm");
const notesLink = document.getElementById("notesLink"), notesSetBtn = document.getElementById("notesSetBtn"), notesMsg = document.getElementById("notesMsg");
wfPrefill(notesLink);
function loadNotesNode() {
  try { const v = JSON.parse(localStorage.getItem("notesNode") || "null"); if (v && typeof v.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v.id)) return { id: v.id, name: String(v.name || "Pages").slice(0, 40) }; } catch (e) {}
  return null;
}
let notesNode = loadNotesNode(), phoneNotes = null;
const notesWhere = () => notesNode || phoneNotes;
function saveNotesNode() { try { if (notesNode) localStorage.setItem("notesNode", JSON.stringify(notesNode)); else localStorage.removeItem("notesNode"); } catch (e) {} }
function notesMsgSet(text, bad) { notesMsg.textContent = text; notesMsg.classList.toggle("err", !!bad); }
function updateNotesUi() {
  const w = notesWhere();
  notesBtn.hidden = !w;
  notesBtn.title = w ? `Open ${w.name} (N)` : "";
  if (!w) notesCnt.hidden = true;
  notesCur.textContent = notesNode ? `${notesNode.name} (${notesNode.id.slice(-12)})` : phoneNotes ? `From the phone page: ${phoneNotes.name} (${phoneNotes.id.slice(-12)})` : "Not set";
  notesClear.hidden = !notesNode;
  notesFormEl.style.display = notesNode ? "none" : "";
}
async function refreshNotesCount() {
  const w = notesWhere(); if (!w) return;
  try {
    const d = await call("GET", `/nodes?parent_id=${w.id}`);
    if (notesWhere() !== w) return;
    if (d === null) throw new Error("gone");
    notesCnt.textContent = String((d.nodes || []).length); notesCnt.hidden = false; notesCnt.title = "Pages in it";
  } catch (e) { notesCnt.textContent = "?"; notesCnt.hidden = false; }
}
async function loadPhoneNotes() {                          // the phone page's Notes location, when it shares its settings
  try {
    const j = await fetch("/m/settings").then((r) => (r.ok ? r.json() : null));
    const v = j && j.enabled && j.settings && j.settings.notesLoc;
    const next = v && typeof v.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(v.id) ? { id: v.id, name: String(v.name || "Pages").slice(0, 40) } : null;
    if (JSON.stringify(next) === JSON.stringify(phoneNotes)) return;
    phoneNotes = next; updateNotesUi(); if (!notesNode) refreshNotesCount();
  } catch (e) { /* no phone settings: the button follows this browser's setting only */ }
}
function openNotes() { const w = notesWhere(); if (w) ntOpen(); }
notesBtn.onclick = openNotes;
notesClear.onclick = () => { notesNode = null; saveNotesNode(); updateNotesUi(); refreshNotesCount(); notesMsgSet(phoneNotes ? "Removed. The button now uses the phone page's Pages location." : "Pages removed."); };
notesSetBtn.onclick = async () => {
  notesMsgSet("");
  const id0 = parseNodeLink(notesLink.value);
  if (!id0) { notesMsgSet("Paste the node's link (it ends in 12 letters and numbers) or its id.", true); return; }
  notesSetBtn.disabled = true; notesMsgSet(id0.length === 12 ? "Looking the node up (the first time this reads your outline, which can take a moment)…" : "Checking…");
  try {
    let id = id0, found = "";
    if (id0.length === 12) { const r = await api("/resolve?short=" + id0); id = r.id; found = r.name; }
    const data = await call("GET", `/nodes?parent_id=${id}`);
    if (data === null) throw new Error("WorkFlowy doesn't know that id.");
    if (!found) { try { const one = await call("GET", `/nodes/${id}`); const nd = one && (one.node || one); found = shownName((nd && nd.name) || ""); } catch (e) { /* falls back to "Notes" */ } }
    const pick = { id, name: (found || "Pages").slice(0, 40) };
    notesLink.value = WF_LINK;
    if (phoneNotes && phoneNotes.id === id) { notesMsgSet(`That's already your Pages location (from the phone page), so nothing changed.`); }
    else if (phoneNotes) notesAskWhich(pick);              // the phone uses another node: ask before splitting them
    else { notesNode = pick; saveNotesNode(); updateNotesUi(); refreshNotesCount(); notesMsgSet(`Pages set to “${notesNode.name}”.`); }
  } catch (e) { notesMsgSet(e.message, true); }
  notesSetBtn.disabled = false;
};
notesLink.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); notesSetBtn.click(); } });
// The phone page already has a (different) notes location: this board only, both (changes the phone's shared location too), or cancel.
function notesAskWhich(pick) {
  notesMsgSet(""); const box = notesMsg;
  const same = phoneNotes.name === pick.name, tag = (x) => (same ? `${x.name} (…${x.id.slice(-6)})` : x.name);      // two nodes with one name: tell them apart
  const q = document.createElement("div"); q.textContent = `The phone page uses “${tag(phoneNotes)}”. Use “${tag(pick)}” on this board instead?`;
  const row = document.createElement("div"); row.className = "notesask"; row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px";
  const mk = (label, fn, title) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; if (title) b.title = title; b.onclick = fn; row.appendChild(b); return b; };
  mk("Use on this board only", () => {
    notesNode = pick; saveNotesNode(); updateNotesUi(); refreshNotesCount();
    notesMsgSet(`Pages set to “${pick.name}” on this board. The phone page keeps “${phoneNotes.name}”.`);
  }, "The phone page keeps its own Pages location");
  const both = mk("Use for both", async () => {
    both.disabled = true;
    try {
      const r = await fetch("/m/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: { notesLoc: { id: pick.id, name: pick.name.slice(0, 30) } } }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `The server answered ${r.status}`);
      phoneNotes = { id: pick.id, name: pick.name.slice(0, 30) }; notesNode = null; saveNotesNode(); updateNotesUi(); refreshNotesCount();
      notesMsgSet(`Pages set to “${pick.name}” here and on the phone page (phones that share their settings pick it up when they next load).`);
    } catch (e) { both.disabled = false; notesMsgSet("Couldn't change the phone page's location: " + e.message + " You can still use it on this board only.", true); notesMsg.appendChild(row); }
  }, "Also changes the phone page's Pages location (shared settings)");
  mk("Cancel", () => notesMsgSet("Nothing changed."));
  box.append(q, row);
}
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !notesWhere()) return;
  const a = document.activeElement;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
  if (document.querySelector(".modal:not([hidden])")) return;
  e.preventDefault(); openNotes();
});
setInterval(() => { if (!document.hidden) refreshNotesCount(); }, 120000);
window.addEventListener("focus", () => { loadPhoneNotes(); refreshNotesCount(); });
updateNotesUi(); refreshNotesCount(); loadPhoneNotes();

/* ---------- Notes window: the notes node as a list of notes on the left and the open note on the right ----------
   Like the phone page's notes: each note is a child of the notes node (its name is the title, its note the text), it saves a second after
   you stop typing, and new notes go to the top. With the Encrypt add-on, words can be encrypted: Encrypt wraps the selection as ⟦…⟧, which
   is sealed into wbenc1 text on every save; Unlock shows a locked note as ⟦readable⟧ text; Decrypt takes the encryption off one part.
   Locked encrypted text shows as ‹secret›, and a locked note can't be edited, so nothing encrypted can be overwritten. */
const ntDialog = document.getElementById("ntDialog"), ntList = document.getElementById("ntList"), ntSearch = document.getElementById("ntSearch");
const ntTitle = document.getElementById("ntTitle"), ntText = document.getElementById("ntText"), ntStatus = document.getElementById("ntStatus");
const ntCryptBtn = document.getElementById("ntCrypt"), ntHint = document.getElementById("ntHint"), ntPop = document.getElementById("ntPop");
const NT_TOK = /wbenc1\.[A-Za-z0-9_-]{59,}/, NT_TOKG = /wbenc1\.[A-Za-z0-9_-]{59,}/g, NT_BR = /[⟦⟧]/;
const NT_LOCK = '<svg class="nt-lockic" viewBox="0 0 256 256" aria-hidden="true"><path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Z"/></svg>';
const ntSecret = (v) => { const str = String(v || ""), n = (str.match(NT_TOKG) || []).length; let i = 0; return str.replace(NT_TOKG, () => (n === 1 ? "‹secret›" : `‹secret ${++i}›`)); };
const ntAllSecret = (v) => NT_TOK.test(v || "") && !String(v).replace(NT_TOKG, "").trim();
const ntHas = (n) => !!n && (NT_TOK.test(n.note || "") || NT_TOK.test(n.name || ""));
const ntCrypto = () => (window.wbcryptLive && window.wbcryptLive.ready() ? window.wbcryptLive : null);
const ntDefaultTitle = () => "Page · " + new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const ntNameFromInput = () => ntTitle.value.replace(/\s+/g, " ").trim().slice(0, 200).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
let ntRev = 0;
let ntNotes = [], ntLoaded = false, ntCur = null, ntEnc = null, ntDirty = false, ntUntouched = false, ntTitleEdited = false, ntTimer = null, ntChain = Promise.resolve(), ntLockHooked = false, ntWhere = null;

async function ntLoad() {
  const w = notesWhere(); if (!w) return;
  ntWhere = w;
  try {
    const d = await call("GET", `/nodes?parent_id=${w.id}`);
    if (d === null) throw new Error("WorkFlowy doesn't know the Pages node any more. Set it again in Settings > Week board > Pages.");
    ntNotes = ((d && d.nodes) || []).map((n) => ({ id: n.id, name: n.name || "", note: n.note || "", priority: n.priority || 0 })).sort((a, b) => a.priority - b.priority);
    ntLoaded = true;
  } catch (e) { ntLoaded = true; ntNotes = []; ntList.textContent = ""; const m = document.createElement("div"); m.className = "nt-none"; m.textContent = e.message; ntList.appendChild(m); return; }
  ntRenderList();
}
let ntFootQ = 0;
const ntFootSoon = () => { if (!ntFootQ) ntFootQ = requestAnimationFrame(() => { ntFootQ = 0; ntFoot(); }); };
ntText.addEventListener("focus", ntFootSoon); ntText.addEventListener("blur", ntFootSoon);
function ntRenderList() {
  ntFootSoon();
  const q = ntSearch.value.trim().toLowerCase();
  ntList.textContent = "";
  const shown = ntNotes.filter((n) => !q || (ntSecret(plain(n.name)) + "\n" + ntSecret(pageText(n.note))).toLowerCase().includes(q));
  if (!ntLoaded) { const m = document.createElement("div"); m.className = "nt-none"; m.textContent = "Loading…"; ntList.appendChild(m); return; }
  if (!shown.length) { const m = document.createElement("div"); m.className = "nt-none"; m.textContent = q ? "No pages match." : "No pages yet."; ntList.appendChild(m); return; }
  for (const n of shown) {
    const b = document.createElement("button"); b.type = "button"; b.className = "nt-item" + (ntCur && ntCur.id === n.id ? " on" : ""); b.dataset.id = n.id;
    const t = document.createElement("div"); t.className = "t"; t.textContent = ntSecret(plain(n.name)) || "(untitled)";
    if (ntHas(n)) t.insertAdjacentHTML("afterbegin", NT_LOCK);
    const first = ntAllSecret(n.note) ? "Encrypted page" : (wbNotes.shorten(ntSecret(pageText(n.note.slice(0, 6000))).slice(0, 1500), n).split("\n").find((l) => l.trim()) || "").trim().slice(0, 200);
    const p = document.createElement("div"); p.className = "p" + (first ? "" : " none"); p.textContent = first || "No text";
    b.title = ntSecret(plain(n.name)) || "(untitled)";
    b.append(t, p);
    b.onclick = () => { if (!ntCur || ntCur.id !== n.id) ntShow(n); };
    ntList.appendChild(b);
  }
}
ntList.addEventListener("keydown", (e) => {                 // ↑ / ↓ move between notes, Enter opens one (buttons already open on Enter)
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const items = [...ntList.querySelectorAll(".nt-item")]; const i = items.indexOf(document.activeElement); if (i < 0) return;
  e.preventDefault(); const j = Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))); items[j].focus();
});
ntSearch.addEventListener("input", ntRenderList);

// what the Encrypt button does right now: "none" (hidden), "unlock", "encrypt", "decrypt" or "idle" (greyed)
function ntBtnState() {
  const c = ntCrypto(), cur = ntCur;
  if (!cur || !c) return "none";
  if (ntText.readOnly) return NT_TOK.test(cur.note || "") ? "unlock" : "none";
  const a = ntText.selectionStart, b = ntText.selectionEnd, r = c.toggle(ntText.value, a, b);
  if (r && r.mode === "remove") return "decrypt";
  return a !== b && r && r.mode === "wrap" ? "encrypt" : "idle";
}
function ntUi() {
  ntFootSoon();
  const cur = ntCur, st = ntBtnState();
  document.getElementById("ntEhead").hidden = !cur;
  document.getElementById("ntEmpty").hidden = !!cur;
  const locked = !!cur && ntText.readOnly && NT_TOK.test(cur.note || ""), whole = locked && ntAllSecret(cur.note);
  ntText.hidden = !cur || whole;
  document.getElementById("ntBar").hidden = !cur || whole;
  ntDrawRuler();
  document.getElementById("ntLocked").hidden = !whole;
  document.getElementById("ntUnlockBig").hidden = !ntCrypto();
  ntCryptBtn.hidden = st === "none" || whole;
  ntCryptBtn.classList.toggle("dim", st === "idle");
  ntCryptBtn.title = st === "unlock" ? "Unlock this note to read and edit it" : st === "decrypt" ? "Take the encryption off these words" : "Encrypt the selected words (Ctrl/Cmd+Shift+E)";
  document.getElementById("ntMark").style.display = cur && (ntHas(cur) || (ntEnc && NT_BR.test(ntText.value))) ? "" : "none";
  const noAddon = locked && !ntCrypto();
  ntHint.hidden = !cur || (whole && !noAddon) || !(locked || (ntEnc && NT_BR.test(ntText.value)));
  ntHint.textContent = noAddon ? "Has encrypted text. Turn on the Encrypt add-on (Settings > Encryption) to read and edit it." : locked ? "Has encrypted text. Unlock it to read and edit it." : "Words between ⟦ ⟧ are encrypted when the note saves.";
  if (whole && noAddon) document.querySelector("#ntLocked p").textContent = "This note is encrypted. Turn on the Encrypt add-on to read it.";
  else document.querySelector("#ntLocked p").textContent = "This note is encrypted.";
  wbNotes.state({ shown: ntDialog.open, id: cur ? (cur.id || "new") : null, rev: ntRev, readOnly: !!ntText.readOnly, locked, whole, unlocked: !!ntEnc });
}
function ntShowLocked() { ntEnc = null; ntRev++; ntText.value = ntSecret(pageText(ntCur.note)); ntText.readOnly = true; ntTitle.readOnly = true; ntUi(); }
async function ntOpenSealed() {                             // a locked note: ask for the passphrase if needed, then show it readable
  const c = ntCrypto(), cur = ntCur; if (!c || !cur) return false;
  ntHook();
  if (!c.unlocked()) { const ok = await c.unlock(); if (!ok || ntCur !== cur) return false; }
  const r = await c.reveal(pageText(cur.note));
  if (ntCur !== cur) return false;
  if (r.failed) { showToast("Some encrypted text in this note doesn't open with your passphrase", false); return false; }
  ntEnc = { originals: r.originals }; ntRev++; ntText.value = r.text; ntText.readOnly = false; ntTitle.readOnly = NT_TOK.test(cur.name || ""); ntUi();
  return true;
}
function ntHook() {                                           // when Encrypt locks (idle, Lock now), the open note is saved sealed first, then shown locked
  if (ntLockHooked || !window.wbcryptLive) return; ntLockHooked = true;
  window.wbcryptLive.onLock(async () => {
    if (!ntEnc || !ntCur) return;
    const cur = ntCur; await ntFlush();
    if (ntCur === cur && !ntDirty) ntShowLocked();
  });
}
async function ntLeaveOk() {                                  // before another page (or none) takes the editor's place: false keeps the text that couldn't be saved
  await ntFlush();
  if (ntDirty && ntCur) await ntFlush();                      // typed during that save, or it failed: once more
  if (!ntDirty || !ntCur) return true;
  if (!confirm("The page couldn't be saved (" + ntStatus.textContent.replace(/^Not saved: /, "") + "). Leave it anyway and lose the last change?")) return false;
  ntDirty = false; return true;
}
async function ntShow(n) {                                    // open a note (null: a new one)
  if (!(await ntLeaveOk())) return;
  ntPop.hidden = true;
  ntCur = n ? { ...n, isNew: false } : { id: null, name: ntNameSafe(ntDefaultTitle()), note: "", isNew: true };
  ntEnc = null; ntRev++; ntDirty = false; ntTitleEdited = false; ntUntouched = !n; ntSavedAt = null;
  ntSetStatus(n ? "Saved" : "New page, not saved yet");
  ntTitle.value = n ? ntSecret(plain(n.name)) : ntDefaultTitle(); ntTitle.readOnly = !!n && NT_TOK.test(n.name || "");
  if (n && NT_TOK.test(n.note || "")) { ntShowLocked(); const c = ntCrypto(); if (c && c.unlocked()) await ntOpenSealed(); }
  else { ntText.value = pageText(ntCur.note); ntText.readOnly = false; }
  ntUi(); ntRenderList();
  if (!ntText.hidden) { ntText.focus(); if (!n) ntText.setSelectionRange(0, 0); }
}
const ntNameSafe = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function ntSave() { ntChain = ntChain.then(ntDoSave, ntDoSave); return ntChain; }
function ntFlush() { clearTimeout(ntTimer); ntTimer = null; return ntSave(); }
// Changed elsewhere since this page was opened or last saved? Asks when both sides changed the same thing. False: WorkFlowy's
// text was kept and is shown now, and there is nothing to save. A title or text only they changed is taken over as it is.
async function ntFresh(cur, req, typed) {
  if (cur._chk && Date.now() - cur._chk < 45000) return true;
  const live = await liveNode(cur); if (!live) return true;
  cur._chk = Date.now();
  const loose = (s) => visibleText(s).replace(/\s+$/, ""), same = (a, b) => a === b || (cur._wrote && loose(a) === loose(b));      // WorkFlowy may tidy what this page wrote itself
  const theirNote = !same(live.note, cur.note || ""), theirName = !same(live.name, cur.name || "");
  if (!theirNote && !theirName) return true;
  const clash = (theirNote && req.note !== undefined && req.note !== live.note) || (theirName && req.name !== undefined && req.name !== live.name);
  if (clash && window.confirm("This page was changed in WorkFlowy (or another tab) since you opened it.\n\nOK = replace it with your version\nCancel = keep the WorkFlowy version and drop your edit")) return true;
  const x = ntNotes.find((y) => y.id === cur.id), onScreen = ntCur === cur;
  if (theirName && (clash || req.name === undefined)) { cur.name = live.name; if (x) x.name = live.name; if (onScreen && (clash || !ntTitleEdited)) ntTitle.value = ntSecret(plain(live.name)); }
  if (clash) delete req.name;
  if (theirNote && (clash || req.note === undefined)) {
    if (!clash && onScreen && ntText.value !== typed) { cur._chk = 0; return true; }      // typed on during the check: the next save asks
    cur.note = live.note; if (x) x.note = live.note;
    if (onScreen) {
      if (NT_TOK.test(live.note)) { ntShowLocked(); const c = ntCrypto(); if (c && c.unlocked()) await ntOpenSealed(); }
      else { ntEnc = null; ntRev++; ntText.value = pageText(live.note); ntText.readOnly = false; ntUi(); }
    }
  }
  if (clash && theirNote) delete req.note;
  if (clash && onScreen && theirNote) { ntDirty = ntTitleEdited = false; clearTimeout(ntTimer); }
  if (onScreen) showToast(clash ? "Kept the page as it is in WorkFlowy" : "This page was changed elsewhere; you have the latest now", false);
  return Object.keys(req).length > 0;
}
async function ntDoSave() {
  const cur = ntCur;
  if (!cur || !ntDirty || ntText.readOnly) return;
  if (cur.isNew && ntUntouched) return;
  const typed = ntText.value, titled = ntTitleEdited, nm = titled ? ntNameFromInput() : "";
  ntDirty = ntTitleEdited = false;                        // set again by anything typed while this save runs
  ntSetStatus("Saving…", "busy");
  try {
    let body = typed;
    if (ntEnc && NT_BR.test(typed)) {                      // ⟦readable⟧ parts go to WorkFlowy encrypted, never as they are
      const c = ntCrypto(); if (!c) throw new Error("The Encrypt add-on is off, so the encrypted words weren't saved");
      const r = await c.seal(typed, ntEnc.originals); body = r.text; ntEnc.originals = r.originals;
    }                                                     // (⟦ ⟧ typed by hand in a plain note are saved as they are)
    body = pageStored(cur.note, body);
    const where = ntWhere || notesWhere();
    if (cur.isNew) {
      const name = nm || cur.name;
      const res = await call("POST", "/nodes", { parent_id: where.id, name, note: body, position: "top" });
      cur.id = res && (res.item_id || res.id || (res.node && res.node.id)); cur.isNew = false; cur.name = name; cur.note = body; cur._wrote = true; cur._chk = Date.now();
      ntNotes.unshift({ id: cur.id, name, note: body, priority: -1e9 });
    } else {
      const req = {}; if (body !== (cur.note || "")) req.note = body; if (nm && nm !== cur.name) req.name = nm;
      if (Object.keys(req).length && await ntFresh(cur, req, typed)) {
        await call("POST", `/nodes/${cur.id}`, req); cur._chk = Date.now(); cur._wrote = true;
        const x = ntNotes.find((y) => y.id === cur.id);
        for (const f of ["name", "note"]) if (req[f] !== undefined) { cur[f] = req[f]; if (x) x[f] = req[f]; }
      }
    }
    if (ntCur === cur) { ntSavedAt = new Date(); ntSetStatus(ntDirty ? "Unsaved changes" : "Saved " + ntSavedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })); ntFoot(); }
    ntRenderList(); refreshNotesCount();
  } catch (e) {
    if (ntCur === cur) { ntDirty = true; if (titled) ntTitleEdited = true; }
    ntSetStatus("Not saved: " + e.message, "bad");
  }
}
const ntLater = () => { clearTimeout(ntTimer); ntTimer = setTimeout(ntSave, 1000); ntSetStatus("Unsaved changes"); };
let ntSavedAt = null;
function ntSetStatus(text, kind) { ntStatus.textContent = text; ntStatus.className = kind || ""; }
// The status bar: note count (or how many match the search) on the left; for the open note: line and column, words and characters,
// whether its encrypted text is locked or open, and when it was saved.
function ntFoot() {
  const total = ntNotes.length, q = ntSearch.value.trim();
  const match = q ? ntList.querySelectorAll(".nt-item").length : total;
  document.getElementById("ntCount").textContent = !ntLoaded ? "Loading pages…" : q ? `${match} of ${total} page${total === 1 ? "" : "s"} match` : `${total} page${total === 1 ? "" : "s"}`;
  const pos = document.getElementById("ntPos"), words = document.getElementById("ntWords"), lk = document.getElementById("ntLockSt");
  if (!ntCur || ntText.hidden) { pos.textContent = ""; words.textContent = ""; }
  else {
    const v = ntText.value, before = v.slice(0, ntText.selectionStart), line = before.split("\n").length, col = before.length - before.lastIndexOf("\n");
    const sel = ntText.selectionEnd - ntText.selectionStart;
    pos.textContent = document.activeElement === ntText ? `Ln ${line}, Col ${col}${sel ? ` (${sel} selected)` : ""}` : "";
    const plainV = v.replace(/[⟦⟧]/g, ""), w = (plainV.match(/\S+/g) || []).length;
    words.textContent = `${w} word${w === 1 ? "" : "s"} · ${plainV.length} character${plainV.length === 1 ? "" : "s"}`;
  }
  const encN = ntCur ? (String(ntCur.note || "").match(NT_TOKG) || []).length : 0;
  const open = !!ntEnc && NT_BR.test(ntText.value);
  lk.className = open ? "open" : "";
  lk.textContent = !ntCur ? "" : open ? "Encrypted parts unlocked" : encN ? `${encN} encrypted part${encN === 1 ? "" : "s"}, locked` : "";
  if (!ntCur) ntSetStatus("");
}
ntText.addEventListener("input", () => { ntUntouched = false; ntDirty = true; ntLater(); if (ntCrypto()) ntCrypto().touch && ntCrypto().touch(); ntUi(); });
ntTitle.addEventListener("input", () => { ntUntouched = false; ntDirty = true; ntTitleEdited = true; ntLater(); });
ntTitle.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ntText.focus(); } });
document.addEventListener("selectionchange", () => { if (ntDialog.open && document.activeElement === ntText) ntUi(); });
["select", "keyup", "mouseup"].forEach((ev) => ntText.addEventListener(ev, () => { if (ntCur) ntUi(); }));

async function ntCryptTap() {
  const c = ntCrypto(), cur = ntCur; if (!cur) return;
  if (!c) { showToast("Turn on the Encrypt add-on (Settings > Encryption) to encrypt words", false); return; }
  if (ntText.readOnly) { if (NT_TOK.test(cur.note || "")) { if (await ntOpenSealed()) ntText.focus(); } return; }
  const a = ntText.selectionStart, b = ntText.selectionEnd, r = c.toggle(ntText.value, a, b);
  if (!r || r.error || (a === b && r.mode !== "remove")) { showToast(a === b ? "Select words, then press Encrypt" : (r && r.error) || "Can't encrypt that", false); return; }
  if (r.mode === "wrap" && !c.unlocked()) { ntHook(); const ok = await c.unlock(); if (!ok || ntCur !== cur) return; }
  ntHook();
  if (!ntEnc) ntEnc = { originals: [] };
  ntText.value = r.next; ntText.focus();
  if (r.mode === "wrap") ntText.setSelectionRange(r.b, r.b); else ntText.setSelectionRange(r.a, r.b);
  ntText.dispatchEvent(new Event("input"));
  if (r.mode === "remove") showToast("Decrypted: those words will be saved as plain text", false);
}
ntCryptBtn.addEventListener("mousedown", (e) => e.preventDefault());     // keep the selection in the note
ntCryptBtn.onclick = ntCryptTap;
document.getElementById("ntUnlockBig").onclick = ntCryptTap;
ntText.addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && e.shiftKey && (e.altKey ? !(e.ctrlKey || e.metaKey) : (e.ctrlKey || e.metaKey))) { e.preventDefault(); ntCryptTap(); }
});

// ⋯ menu: Delete note, Lock encryption (while unlocked)
document.getElementById("ntMenu").onclick = (e) => {
  e.stopPropagation();
  if (!ntPop.hidden) { ntPop.hidden = true; return; }
  ntPop.textContent = "";
  const add = (label, fn, cls) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; if (cls) b.className = cls; b.onclick = () => { ntPop.hidden = true; fn(); }; ntPop.appendChild(b); };
  const c = ntCrypto();
  if (c && c.unlocked()) add("Lock encryption", () => { const btn = document.getElementById("cryptLock"); if (btn) btn.click(); else ntLockNow(); });
  const rulerOn = !ntRuler.hidden;
  add(rulerOn ? "Hide ruler" : "Show ruler", ntToggleRuler);
  add("Delete page", ntDelete, "danger");
  ntPop.hidden = false;
  const mr = document.getElementById("ntMenu").getBoundingClientRect();
  ntPop.style.top = (mr.bottom + 4) + "px";
  ntPop.style.right = (window.innerWidth - mr.right) + "px";
  const f = ntPop.querySelector("button"); if (f) f.focus();
};
async function ntLockNow() {                                  // without the add-on's own Lock button: save sealed, then show the note locked
  if (ntEnc) { await ntFlush(); if (!ntDirty && ntCur) ntShowLocked(); }
}
document.addEventListener("click", (e) => { if (!ntPop.hidden && !e.target.closest("#ntPop, #ntMenu")) ntPop.hidden = true; });

// ── Column ruler ──
const ntRuler = document.getElementById("ntRuler"), ntRulerC = document.getElementById("ntRulerC");
let ntRulerShown = false;
try { ntRulerShown = localStorage.getItem("ntRuler") === "1"; } catch (e) {}
function ntDrawRuler() {
  if (!ntRulerShown || ntText.hidden) { ntRuler.hidden = true; return; }
  ntRuler.hidden = false;
  const cs = getComputedStyle(ntText);
  const font = cs.fontSize + " " + cs.fontFamily;
  const dpr = window.devicePixelRatio || 1;
  // Measure a single character width using the textarea's font
  const ctx = ntRulerC.getContext("2d");
  ctx.font = font;
  const cw = ctx.measureText("M").width;   // character cell width
  // Ruler should match the textarea's visible width (inside its padding)
  const pad = parseFloat(cs.paddingLeft) || 16;
  const tw = ntText.clientWidth - pad * 2;
  const cols = Math.floor(tw / cw);
  const w = ntRuler.clientWidth;
  ntRulerC.width = w * dpr; ntRulerC.height = 20 * dpr;
  ntRulerC.style.width = w + "px";
  ctx.scale(dpr, dpr);
  // Colours
  const dark = themeDark();
  const tickColor = dark ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.18)";
  const numColor = dark ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.38)";
  ctx.font = "10px system-ui, sans-serif";
  ctx.textBaseline = "bottom";
  for (let i = 1; i <= cols; i++) {
    const x = i * cw;   // ruler padding matches textarea padding via container padding
    const tall = i % 10 === 0;
    const mid = i % 5 === 0;
    ctx.strokeStyle = tickColor;
    ctx.beginPath();
    ctx.moveTo(x, tall ? 4 : mid ? 8 : 12);
    ctx.lineTo(x, 18);
    ctx.stroke();
    if (tall) {
      ctx.fillStyle = numColor;
      ctx.textAlign = "center";
      ctx.fillText(String(i), x, 13);
    }
  }
}
function ntToggleRuler() {
  ntRulerShown = !ntRulerShown;
  try { if (ntRulerShown) localStorage.setItem("ntRuler", "1"); else localStorage.removeItem("ntRuler"); } catch (e) {}
  ntDrawRuler();
}
// Redraw ruler on resize (window and dialog drag-resize)
{ let rRaf; const schedRuler = () => { cancelAnimationFrame(rRaf); rRaf = requestAnimationFrame(ntDrawRuler); };
  window.addEventListener("resize", schedRuler);
  try { new ResizeObserver(schedRuler).observe(ntText); } catch (e) {} }
async function ntDelete() {
  const cur = ntCur; if (!cur) return;
  if (cur.isNew) { ntCur = null; ntUi(); ntRenderList(); return; }
  if (!confirm(`Delete the page “${ntTitle.value || "(untitled)"}”?`)) return;
  clearTimeout(ntTimer); ntTimer = null; await ntChain;
  try {
    await call("DELETE", `/nodes/${cur.id}`);
    const was = ntNotes.find((x) => x.id === cur.id) || cur, parent = (ntWhere || notesWhere()).id;
    ntNotes = ntNotes.filter((x) => x.id !== cur.id); ntCur = null; ntEnc = null; ntUi(); ntRenderList(); refreshNotesCount();
    pushUndo(`Deleted the page “${ntSecret(plain(was.name)) || "(untitled)"}”`, async () => {
      const res = await call("POST", "/nodes", { parent_id: parent, name: was.name, note: was.note, position: "top" });      // nothing after this can fail, so a retry can't add it twice
      ntNotes.unshift({ id: res && (res.item_id || res.id), name: was.name, note: was.note, priority: -1e9 }); ntRenderList(); refreshNotesCount();
    });
  } catch (e) { showError("Couldn't delete the page: " + e.message); }
}

async function ntOpen() {
  if (!ntDialog.open) {
    /* Centre the dialog on first open; subsequent opens keep the last position */
    if (!ntDialog.dataset.placed) {
      const bw = window.innerWidth, bh = window.innerHeight;
      const dw = Math.min(1040, bw * 0.96), dh = Math.min(bh * 0.84, 760);
      ntDialog.style.left = Math.max(0, (bw - dw) / 2) + "px";
      ntDialog.style.top = Math.max(0, (bh - dh) * 0.38) + "px";
      ntDialog.dataset.placed = "1";
    }
    ntDialog.show();
  }
  modalFocusIn(ntDialog, ntSearch);
  ntLoaded = false; ntRenderList(); ntHook();
  await ntLoad();
  if (ntCur) { const fresh = ntNotes.find((x) => x.id === ntCur.id); if (!fresh) { ntCur = null; ntEnc = null; } }
  ntUi();
}
async function ntCloseWin() {
  ntPop.hidden = true;
  if (!(await ntLeaveOk())) return;
  if (ntEnc && ntCur) ntShowLocked();                         // nothing readable stays on screen behind a closed window
  ntDialog.close(); modalFocusBack(ntDialog);
  ntUi();                                                     // tells add-ons the window is closed (a preview must drop its readable text)
}
wbNotes.start({ text: ntText, bar: document.getElementById("ntBar"), view: document.getElementById("ntView"), box: document.querySelector(".nt-main"), refreshList: ntRenderList });
document.getElementById("ntClose").onclick = ntCloseWin;
document.getElementById("ntNew").onclick = () => ntShow(null);
/* Drag the floating dialog by its title bar */
{
  const hd = ntDialog.querySelector(".sm-head");
  let dx = 0, dy = 0, dragging = false;
  hd.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, input")) return;             // don't drag when clicking Close or a control
    dragging = true; dx = e.clientX - ntDialog.offsetLeft; dy = e.clientY - ntDialog.offsetTop;
    hd.setPointerCapture(e.pointerId);
  });
  hd.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const x = Math.max(0, Math.min(e.clientX - dx, window.innerWidth - 80));
    const y = Math.max(0, Math.min(e.clientY - dy, window.innerHeight - 40));
    ntDialog.style.left = x + "px"; ntDialog.style.top = y + "px";
  });
  hd.addEventListener("pointerup", () => { dragging = false; });
  hd.addEventListener("lostpointercapture", () => { dragging = false; });
}
ntDialog.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.stopPropagation(); e.preventDefault();
  if (!ntPop.hidden) { ntPop.hidden = true; document.getElementById("ntMenu").focus(); return; }
  if (document.querySelector(".crypt-modal, .crypt-back")) return;     // the add-on's passphrase dialog handles its own Esc
  ntCloseWin();
});

