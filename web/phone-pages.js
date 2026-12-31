/* ---------- Notes ---------- */
async function loadNotes() {
  if (!notesLoc) return;
  const data = await call("GET", `/nodes?parent_id=${notesLoc.id}`);
  if (data === null) return;
  const fresh = {};                                         // rebuilt each time, so a note deleted elsewhere drops off the list
  for (const n of (data && data.nodes) || []) {
    const enc = /wbenc1\.[A-Za-z0-9_-]{20,}/.test(n.note || "");       // text from the Encryption add-on
    fresh[n.id] = { id: n.id, name: n.name || "", note: n.note || "", enc, priority: n.priority };
  }
  for (const k of Object.keys(notesCache)) delete notesCache[k];
  Object.assign(notesCache, fresh);
  notesLoaded = true;
  draw();
}
function defaultNoteTitle() {
  const d = new Date();
  return "Page · " + d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
let noteRev = 0;                // changes each time a note is loaded, locked or unlocked
function drawNotesList(list) {
  if (!notesLoaded) { const m = document.createElement("div"); m.className = "empty"; m.textContent = waitText(); list.appendChild(m); return; }
  // New note button
  const newBtn = document.createElement("button"); newBtn.type = "button"; newBtn.className = "bulk"; newBtn.textContent = "＋ New page";
  newBtn.onclick = () => openNoteEditor(null);
  list.appendChild(newBtn);
  // Notes list sorted by priority (most recent first)
  const notes = Object.values(notesCache).sort((a, b) => (a.priority || 0) - (b.priority || 0));
  if (!notes.length) { const m = document.createElement("div"); m.className = "empty"; m.textContent = "No pages yet"; list.appendChild(m); return; }
  for (const n of notes) {
    const card = document.createElement("div"); card.className = "ncard";
    const body = document.createElement("div"); body.className = "nbody";
    const title = document.createElement("div"); title.className = "nt"; title.textContent = secretText(plain(n.name)) || "(untitled)";
    if (hasSecret(n)) title.insertAdjacentHTML("afterbegin", LOCK_SVG);
    const preview = document.createElement("div"); preview.className = "np";
    preview.textContent = allSecret(n.note) ? "Encrypted page" : wbNotes.shorten(secretText(pageText(n.note.slice(0, 6000))).slice(0, 1500), n).trim().slice(0, 200);
    body.append(title, preview); card.appendChild(body);
    card.onclick = () => openNoteEditor(n);
    list.appendChild(card);
  }
}
let currentNote = null;       // { id, name, note, enc, isNew }
let noteSaveTimer = null;
let noteTitleEdited = false;     // the title box was changed since the last save
const noteNameFromInput = () => $("noteTitle").value.replace(/\s+/g, " ").trim().slice(0, 200).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");   // names are stored as HTML text
let noteDirty = false;          // typed since the last save, so opening and closing a note never rewrites it
let noteUntouched = false;    // true if new note hasn't been edited yet
/* Encrypted words in a note. Unlocked, each encrypted part is shown as ⟦readable⟧ and can be edited; every save turns each ⟦…⟧ back
   into encrypted text (a part you didn't change keeps its old token). Locked, the note is read-only with 🔒 for each part, so nothing
   encrypted can be overwritten. The 🔒 button encrypts the selected words, or takes the encryption off the ⟦part⟧ the cursor is in. */
const HAS_TOK = /wbenc1\.[A-Za-z0-9_-]{59,}/;
const N_OPEN = "⟦", N_CLOSE = "⟧", N_REGION = /⟦([^⟦⟧]*)⟧/g, N_BRACKET = /[⟦⟧]/;
let noteEnc = null;          // { originals: [{ plain, token }], pass } while the open note is shown readable
// Encrypted text you can't read is shown as ‹secret› (‹secret 1›, ‹secret 2› … when there are several), so it reads as text, not a button.
const secretText = (v) => { const str = String(v || ""), n = (str.match(TOKEN) || []).length; let i = 0; return str.replace(TOKEN, () => (n === 1 ? "‹secret›" : `‹secret ${++i}›`)); };
const lockedNoteText = secretText;
const allSecret = (v) => HAS_TOK.test(v || "") && !String(v).replace(TOKEN, "").trim();       // nothing but encrypted text
const hasSecret = (n) => !!n && (HAS_TOK.test(n.note || "") || HAS_TOK.test(n.name || ""));
const LOCK_SVG = '<svg class="nlockic" viewBox="0 0 256 256" aria-hidden="true"><path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Z"/></svg>';
function noteRegionAt(v, a, b) {                          // the ⟦part⟧ the cursor is in (or the selection lies in), or null
  const re = new RegExp(N_REGION.source, "g"); let m;
  while ((m = re.exec(v)) !== null) { const s = m.index, e = s + m[0].length; if (a === b ? a > s && a < e : a >= s && b <= e) return { s, e, inner: m[1] }; }
  return null;
}
function noteBtnState() {                                 // what the header button does right now
  const cur = currentNote, ta = $("noteText");
  if (!cur || !(window.crypto && crypto.subtle)) return "none";
  if (ta.readOnly) return HAS_TOK.test(cur.note || "") ? "unlock" : "none";
  const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd;
  if (noteEnc && noteRegionAt(v, a, b)) return "decrypt";
  const inner = v.slice(a, b);
  return a !== b && inner.trim() && !N_BRACKET.test(inner) ? "encrypt" : "idle";
}
async function revealNote(v, p) {                        // tokens -> ⟦readable⟧, or null if one doesn't open with this passphrase
  const found = [...String(v).matchAll(TOKEN)], originals = [];
  let out = "", last = 0;
  for (const m of found) {
    let plainTxt = p === pass && decCache.has(m[0]) ? decCache.get(m[0]) : null;
    if (plainTxt == null) { try { plainTxt = await decryptToken(m[0], p); } catch (e) { return null; } }
    if (N_BRACKET.test(plainTxt)) return null;
    out += v.slice(last, m.index) + N_OPEN + plainTxt + N_CLOSE; originals.push({ plain: plainTxt, token: m[0] });
    last = m.index + m[0].length;
  }
  return { text: out + v.slice(last), originals };
}
/* Encrypted text ends where its letters, digits, - and _ end, so nothing of that kind may follow it directly: the two couldn't be told
   apart again and the text couldn't be decrypted. The rest of the word is encrypted too. (The Encrypt add-on does the same.) */
const RAW_TOK = /^wbenc1\.[A-Za-z0-9_-]{59}/;
function wordEnd(v, b) { while (b < v.length && /[A-Za-z0-9_-]/.test(v[b]) && !RAW_TOK.test(v.slice(b, b + 70))) b++; return b; }
function joinWords(text) {
  let out = "", i = 0;
  const v = text.replace(/⟦⟧/g, "");
  while (i < v.length) {
    const end = v[i] === N_OPEN ? v.indexOf(N_CLOSE, i) : -1;
    if (end < 0) { out += v[i++]; continue; }
    let inner = v.slice(i + 1, end); i = end + 1;
    for (;;) {                                               // the rest of the word, and encrypted parts right after it
      const w = wordEnd(v, i); inner += v.slice(i, w); i = w;
      const e2 = v[i] === N_OPEN ? v.indexOf(N_CLOSE, i) : -1; if (e2 < 0) break;
      inner += v.slice(i + 1, e2); i = e2 + 1;
    }
    out += (/wbenc1\.[A-Za-z0-9_-]{59,}$/.test(out) ? " " : "") + N_OPEN + inner + N_CLOSE + (RAW_TOK.test(v.slice(i, i + 70)) ? " " : "");
  }
  return out;
}
async function sealNote(text, enc) {                     // ⟦readable⟧ -> tokens; throws on a stray ⟦ or ⟧ so nothing readable is saved by mistake
  if (N_BRACKET.test(text.replace(N_REGION, ""))) throw new Error("A ⟦ or ⟧ is missing its partner, so the note wasn't saved");
  text = joinWords(text);
  const left = enc.originals.slice(), parts = [], re = new RegExp(N_REGION.source, "g");
  let out = "", last = 0, m;
  while ((m = re.exec(text)) !== null) {
    out += text.slice(last, m.index);
    if (m[1] !== "") {
      const k = left.findIndex((o) => o.plain === m[1]);
      const tok = k >= 0 ? left.splice(k, 1)[0].token : await encryptToken(m[1], enc.pass);
      out += tok; parts.push({ plain: m[1], token: tok });
    }
    last = m.index + m[0].length;
  }
  return { text: out + text.slice(last), originals: parts };
}
function noteLockUi() {                                   // the header button, the lock by the title, the line under the header and the locked panel
  const btn = $("noteLock"), hint = $("noteHint"), ta = $("noteText"), panel = $("noteLockedPanel"), cur = currentNote;
  const st = noteBtnState();
  btn.hidden = st === "none";
  btn.textContent = st === "unlock" ? "Unlock" : st === "decrypt" ? "Decrypt" : "Encrypt";
  btn.classList.toggle("dim", st === "idle");
  btn.setAttribute("aria-label", st === "unlock" ? "Unlock this note" : st === "decrypt" ? "Take the encryption off these words" : "Encrypt the selected words");
  $("noteEncMark").hidden = !(hasSecret(cur) || (noteEnc && N_BRACKET.test(ta.value)));
  const locked = st === "unlock", whole = locked && allSecret(cur.note);
  panel.hidden = !whole; ta.hidden = whole;
  if (whole) btn.hidden = true;                          // the panel's own Unlock is enough, and the title keeps the room
  hint.hidden = whole || !(locked || (noteEnc && N_BRACKET.test(ta.value)));
  hint.textContent = locked ? "Has encrypted text. Tap Unlock to read and edit it." : "Words between ⟦ ⟧ are encrypted when the note saves.";
  wbNotes.state({ shown: true, id: cur ? (cur.id || "new") : null, rev: noteRev, readOnly: !!ta.readOnly, locked, whole, unlocked: !!noteEnc });
  noteLinkUi();
}
// The address the cursor is in gets a button to open it: a typing box can't have links in it.
function noteLinkUi() {
  const a = $("noteLink"), ta = $("noteText"), at = ta.selectionStart, hit = currentNote && !ta.hidden && at === ta.selectionEnd ? urlsIn(ta.value).find((u) => at >= u.s && at <= u.e) : null;
  if (hit) { if (a.getAttribute("href") !== hit.url) { a.href = hit.url; a.textContent = "Open link ↗ " + shortUrl(hit.url); } } else { a.removeAttribute("href"); a.textContent = ""; }
  if (a.hidden === !hit) return;
  const h = a.offsetHeight; a.hidden = !hit; ta.scrollTop += a.offsetHeight - h;      // the text stays where it was under the finger
}
function pageLinks() {                                     // every address on the open page, once
  const cur = currentNote, urls = [...urlsIn($("noteText").value), ...(cur ? anchorsIn(cur.note) : [])].map((l) => l.url);
  return [...new Set(urls)];
}
document.addEventListener("selectionchange", () => { if (currentNote && document.activeElement === $("noteText")) noteLockUi(); });
["select", "keyup", "pointerup"].forEach((ev) => $("noteText").addEventListener(ev, () => { if (currentNote) noteLockUi(); }));
function showNoteLocked(cur) {
  const ta = $("noteText"), title = $("noteTitle");
  noteEnc = null; noteRev++; ta.value = lockedNoteText(pageText(cur.note)); ta.readOnly = true; title.readOnly = true; noteLockUi();
}
async function showNoteOpen(cur, p) {                     // false if the passphrase doesn't open every part
  const r = await revealNote(pageText(cur.note), p);
  if (!r || currentNote !== cur) return false;
  const ta = $("noteText"), title = $("noteTitle");
  noteEnc = { originals: r.originals, pass: p }; noteRev++; ta.value = r.text; ta.readOnly = false;
  title.readOnly = !!cur.line || HAS_TOK.test(cur.name || ""); noteLockUi();
  return true;
}
async function lockNoteEditor() {                         // Lock (or 5 minutes away): save what's open, sealed, then show it locked
  const cur = currentNote; if (!cur || !noteEnc) return;
  if (noteSaveTimer) { clearTimeout(noteSaveTimer); noteSaveTimer = null; }
  await saveNote();
  if (currentNote !== cur || noteDirty) return;            // the save failed: stay readable so nothing typed is lost (the status says why)
  showNoteLocked(cur);
}
// The passphrase for a note. With encrypted text to check it against, one entry; with none, twice, so a typo can't lock words away for good.
function askNotePass(onOk) {
  const cur = currentNote, proof = (String((cur && cur.note) || "").match(TOKEN) || [])[0] || findTokens()[0] || (Object.values(notesCache).map((x) => String(x.note || "").match(TOKEN)).find(Boolean) || [])[0] || null;
  openSheet((s) => {
    head(s, "Passphrase", proof ? "Your Encryption passphrase. It stays in this page's memory only; Lock, a reload or five minutes away forgets it." : "There's no encrypted text here to check it against, so type it twice. Use the same passphrase as on the desktop board, or it can't read these words.");
    const mk = (ph) => { const i = document.createElement("input"); i.type = "password"; i.placeholder = ph; i.autocomplete = "off"; i.setAttribute("aria-label", ph); i.style.cssText = "width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text);margin-top:8px;"; s.appendChild(i); return i; };
    const p1 = mk("Passphrase"), p2 = proof ? null : mk("Passphrase again");
    const msg = document.createElement("div"); msg.className = "sub"; msg.style.margin = "8px 0 0"; s.appendChild(msg);
    const row = document.createElement("div"); row.className = "row";
    const c = document.createElement("button"); c.type = "button"; c.textContent = "Cancel"; c.onclick = closeSheet;
    const g = document.createElement("button"); g.type = "button"; g.className = "go"; g.textContent = "OK";
    g.onclick = async () => {
      const v = p1.value; if (!v) { p1.focus(); return; }
      if (p2 && v !== p2.value) { msg.textContent = "The two passphrases don't match."; p2.select(); return; }
      g.disabled = true; msg.textContent = proof ? "Checking…" : "";
      if (proof) {
        try { decCache.set(proof, await decryptToken(proof, v)); }
        catch (e) { msg.textContent = "That passphrase doesn't open your encrypted text."; g.disabled = false; p1.select(); return; }
      }
      if (pass !== v) { pass = v; passOk = !!proof; failedTok.clear(); }            // the rest of the page unlocks too
      closeSheet(); cryptDraw(); onOk(v);
    };
    [p1, p2].forEach((i) => { if (i) i.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); g.onclick(); } }; });
    row.append(c, g); s.appendChild(row);
    setTimeout(() => p1.focus(), 50);
  });
}
async function noteCryptTap() {
  const cur = currentNote, ta = $("noteText"); if (!cur) return;
  if (!(window.crypto && crypto.subtle)) { toast("Encryption needs a secure address (https, or localhost)"); return; }
  if (ta.readOnly) {                                       // a locked note: open it
    if (!HAS_TOK.test(cur.note || "")) return;
    const open = async (p) => { if (!(await showNoteOpen(cur, p))) { if (currentNote === cur) toast("Some encrypted text in this note doesn't open with that passphrase"); } else ta.focus(); };
    if (pass !== null && passOk) return open(pass);
    return askNotePass(open);
  }
  const v = ta.value, a = ta.selectionStart, hit = noteRegionAt(v, a, ta.selectionEnd);
  let b = ta.selectionEnd;
  const put = (next, c1, c2) => { ta.value = next; ta.focus(); ta.setSelectionRange(c1, c2); ta.dispatchEvent(new Event("input")); noteLockUi(); };
  if (hit && noteEnc) { put(v.slice(0, hit.s) + hit.inner + v.slice(hit.e), hit.s, hit.s + hit.inner.length); toast("Decrypted: those words will be saved as plain text"); return; }
  if (a !== b && /\S/.test(v[b - 1])) { const w = wordEnd(v, b); if (w !== b) toast("The rest of the word is encrypted too"); b = w; }
  const inner = v.slice(a, b);
  if (a === b || !inner.trim()) { toast("Select words, then tap Encrypt"); return; }
  if (N_BRACKET.test(inner)) { toast("Part of that is already encrypted"); return; }
  const wrap = () => {
    const lead = inner.match(/^\s*/)[0], trail = inner.match(/\s*$/)[0];
    const next = v.slice(0, a) + lead + N_OPEN + inner.slice(lead.length, inner.length - trail.length) + N_CLOSE + trail + v.slice(b);
    put(next, b + 2, b + 2);
  };
  if (noteEnc) return wrap();
  const start = (p) => { if (currentNote !== cur) return; noteEnc = { originals: [], pass: p }; wrap(); };
  if (pass !== null && passOk) return start(pass);
  askNotePass(start);
}
$("noteLock").addEventListener("pointerdown", (e) => e.preventDefault());       // keep the selection and the keyboard in the note
$("noteLock").addEventListener("mousedown", (e) => e.preventDefault());
$("noteLock").onclick = noteCryptTap;
$("noteUnlockBig").onclick = noteCryptTap;
// note.line: any line of the outline, opened by an add-on (Document view) for its note. Its name isn't edited here, it can't be deleted here,
// nothing is kept for later when offline, and note.done(note) is called when the editor closes.
async function openNoteEditor(note) {
  const ed = $("noteEditor"), title = $("noteTitle"), text = $("noteText"), status = $("noteStatus");
  noteEnc = null; noteRev++; $("noteBack").textContent = note && note.line ? "‹ Back" : "‹ Pages"; $("noteBack").setAttribute("aria-label", note && note.line ? "Back" : "Back to pages");
  if (note) {
    const cur = currentNote = { ...note, isNew: false };
    title.value = secretText(plain(note.name)) || ""; title.readOnly = !!note.line || HAS_TOK.test(note.name || "");
    if (HAS_TOK.test(note.note || "")) {
      showNoteLocked(cur);
      if (pass !== null && passOk) { text.value = "Opening…"; if (!(await showNoteOpen(cur, pass)) && currentNote === cur) showNoteLocked(cur); }
    } else {
      text.value = pageText(note.note); text.readOnly = false;
    }
    noteUntouched = false;
  } else {
    // New note
    const newTitle = defaultNoteTitle();
    currentNote = { id: null, name: newTitle, note: "", enc: false, isNew: true };
    title.value = newTitle; title.readOnly = false;
    text.value = ""; text.readOnly = false;
    noteUntouched = true;
  }
  noteDirty = false; noteTitleEdited = false;
  status.textContent = ""; status.classList.remove("saving");
  noteLockUi();
  ed.classList.add("open");
  text.focus();
}
function closeNoteEditor() {
  if (noteSaveTimer) { clearTimeout(noteSaveTimer); noteSaveTimer = null; }
  const was = currentNote;
  $("noteEditor").classList.remove("open"); $("noteText").value = "";
  currentNote = null; noteEnc = null; noteLinkUi();
  wbNotes.state({ shown: false, id: null, rev: noteRev, readOnly: true, locked: false, whole: false, unlocked: false });   // a preview drops its readable text
  draw(); if (was && was.done) was.done(was);
}
wbNotes.start({ text: $("noteText"), bar: $("noteBar"), view: $("noteView"), box: $("noteEditor"), refreshList: () => { if (view === "notes") draw(); } });
let noteSaveChain = Promise.resolve();            // saves run one after another, so a slow first save can't be followed by a second "create"
function saveNote() { noteSaveChain = noteSaveChain.then(doSaveNote, doSaveNote); return noteSaveChain; }
// Changed elsewhere since this page was opened or last saved? The same check as the desktop's Pages window: asks when both
// sides changed the same thing. False: nothing is left to save.
async function noteFresh(cur, body, typed) {
  if (cur._chk && Date.now() - cur._chk < 45000) return true;
  const live = await liveNode(cur); if (!live) return true;
  cur._chk = Date.now();
  const loose = (s) => visibleText(s).replace(/\s+$/, ""), same = (a, b) => a === b || (cur._wrote && loose(a) === loose(b));
  const theirNote = !same(live.note, cur.note || ""), theirName = !same(live.name, cur.name || "");
  if (!theirNote && !theirName) return true;
  const clash = (theirNote && body.note !== undefined && body.note !== live.note) || (theirName && body.name !== undefined && body.name !== live.name);
  if (clash && window.confirm("This page was changed in WorkFlowy (or on another device) since you opened it.\n\nOK = replace it with your version\nCancel = keep the WorkFlowy version and drop your edit")) return true;
  const x = notesCache[cur.id], onScreen = currentNote === cur;
  if (theirName && (clash || body.name === undefined)) { cur.name = live.name; if (x) x.name = live.name; if (onScreen && (clash || !noteTitleEdited)) $("noteTitle").value = secretText(plain(live.name)); }
  if (clash) delete body.name;
  if (theirNote && (clash || body.note === undefined)) {
    if (!clash && onScreen && $("noteText").value !== typed) { cur._chk = 0; return true; }      // typed on during the check: the next save asks
    cur.note = live.note; if (x) { x.note = live.note; x.enc = HAS_TOK.test(live.note); }
    if (onScreen) {
      if (HAS_TOK.test(live.note)) { showNoteLocked(cur); if (pass !== null && passOk) await showNoteOpen(cur, pass); }
      else { noteEnc = null; noteRev++; $("noteText").value = pageText(live.note); $("noteText").readOnly = false; noteLockUi(); }
    }
  }
  if (clash && theirNote) { delete body.note; if (onScreen) { noteDirty = noteTitleEdited = false; clearTimeout(noteSaveTimer); noteSaveTimer = null; } }
  if (onScreen) toast(clash ? "Kept the page as it is in WorkFlowy" : "This page was changed elsewhere; you have the latest now");
  return Object.keys(body).length > 0;
}
async function doSaveNote() {
  const cur = currentNote;
  if (!cur || $("noteText").readOnly) return;
  const typed = $("noteText").value, status = $("noteStatus");
  // If new and untouched, don't create yet
  if (cur.isNew && noteUntouched) return;
  if (!noteDirty) return;
  const titled = noteTitleEdited;
  noteDirty = noteTitleEdited = false;                       // set again by anything typed while this save runs
  status.textContent = "Saving…"; status.classList.add("saving");
  try {
    let text = typed;
    const enc = noteEnc;
    if (enc && N_BRACKET.test(typed)) {                   // ⟦readable⟧ parts go to WorkFlowy encrypted, never as they are
      const sealed = await sealNote(typed, enc);
      text = sealed.text; enc.originals = sealed.originals;
    }
    text = pageStored(cur.note, text);
    if (cur.isNew) {
      // Create new note
      const nm = noteNameFromInput() || cur.name; cur.name = nm;
      const res = await call("POST", "/nodes", { parent_id: notesLoc.id, name: nm, note: text, position: "top" });
      const id = res && (res.item_id || res.id || (res.node && res.node.id));
      cur.id = id; cur.isNew = false; cur.note = text; cur._wrote = true; cur._chk = Date.now();
      notesCache[id] = { id, name: cur.name, note: text, enc: HAS_TOK.test(text), priority: -1e9 };
    } else {
      // Update existing note
      const body = {}; if (text !== (cur.note || "")) body.note = text;
      if (titled) { const nm = noteNameFromInput(); if (nm && nm !== cur.name) body.name = nm; }
      if (Object.keys(body).length && await noteFresh(cur, body, typed)) {
        await (cur.line ? callNet : call)("POST", `/nodes/${cur.id}`, body); cur._chk = Date.now(); cur._wrote = true;
        const x = notesCache[cur.id];                      // cur.note: what WorkFlowy now holds (sealed), so a later lock shows the right 🔒s
        if (body.note !== undefined) { cur.note = text; if (x) { x.note = text; x.enc = HAS_TOK.test(text); } }
        if (body.name) { cur.name = body.name; if (x) x.name = body.name; }
      }
    }
    const okText = offQueue.some((op) => (op.id || op.tmp) === cur.id) ? "Saved on this phone" : "Saved ✓";      // offline: waiting to be sent
    status.textContent = okText; status.classList.remove("saving");
    setTimeout(() => { if (status.textContent === okText) status.textContent = ""; }, 2000);     // gone again, so the title gets the room back
  } catch (e) {
    if (currentNote === cur) { noteDirty = true; if (titled) noteTitleEdited = true; }
    status.textContent = "Error: " + e.message; status.classList.remove("saving");
  }
}
document.addEventListener("visibilitychange", () => {      // leaving the page (app switch, tab closed) saves what was typed in the last second
  if (document.visibilityState === "hidden" && noteSaveTimer) { clearTimeout(noteSaveTimer); noteSaveTimer = null; saveNote(); }
});
$("noteTitle").addEventListener("input", () => {
  noteUntouched = false; noteDirty = true; noteTitleEdited = true;
  if (noteSaveTimer) clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(saveNote, 1000);
});
$("noteTitle").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("noteText").focus(); } });
$("noteText").addEventListener("input", () => {
  noteUntouched = false; noteDirty = true; if (noteEnc) noteLockUi(); else noteLinkUi();
  if (noteSaveTimer) clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(saveNote, 1000);
});
$("noteBack").onclick = async () => {
  if (currentNote && currentNote.isNew && noteUntouched) {
    // Discard untouched new note
    closeNoteEditor();
    return;
  }
  if (noteSaveTimer) { clearTimeout(noteSaveTimer); noteSaveTimer = null; }
  await saveNote();                                         // also waits for a save already under way
  if (currentNote && noteDirty) await saveNote();           // typed during that save, or it failed: once more
  if (currentNote && noteDirty) return askUnsavedPage();
  closeNoteEditor();
};
function askUnsavedPage() {                                 // the save failed: the page stays open unless you choose to drop the text
  openSheet((s) => {
    head(s, "This page isn't saved", $("noteStatus").textContent.replace(/^Error: /, "") || "The last change couldn't be saved.");
    sbtn(s, "Try again", () => { closeSheet(); $("noteBack").onclick(); });
    sbtn(s, "Copy the text", () => copyText($("noteText").value, null));
    sbtn(s, "Leave without saving", () => { closeSheet(); noteDirty = false; closeNoteEditor(); }, "danger");
    sbtn(s, "Keep editing", closeSheet, "cancel");
  });
}
$("noteMenu").onclick = () => {
  if (!currentNote) return;
  openSheet((s) => {
    head(s, secretText(plain(currentNote.name)) || "(untitled)", "Page options");
    const ta = $("noteText"), links = pageLinks();
    if (!ta.readOnly && ta.value.trim()) sbtn(s, "📋 Copy page text", () => { const t = ta.value.replace(/[⟦⟧]/g, ""); closeSheet(); copyText(t); });
    if (links.length) sbtn(s, "↗ Links on this page…", () => openSheet((s2) => {
      head(s2, "Links on this page", links.length === 1 ? "1 link" : links.length + " links");
      for (const u of links) s2.appendChild(linkEl(u, shortUrl(u), "sbtn"));
      sbtn(s2, "Close", closeSheet, "cancel");
    }));
    if (pass !== null || noteEnc) sbtn(s, "Lock encryption", () => { closeSheet(); lockCrypto("Locked"); });
    if (!currentNote.line) sbtn(s, "🗑 Delete page", () => {
      openSheet((s2) => {
        head(s2, "Delete page?", "This can't be undone.");
        sbtn(s2, "Delete", async () => {
          closeSheet();
          if (currentNote.id) {
            try {
              await call("DELETE", `/nodes/${currentNote.id}`);
              delete notesCache[currentNote.id];
              toast("Page deleted");
            } catch (e) { toast("Couldn't delete the page: " + e.message); return; }
          }
          closeNoteEditor();
        }, "danger");
        sbtn(s2, "Cancel", closeSheet, "cancel");
      });
    }, "danger");
    sbtn(s, "Close", closeSheet, "cancel");
  });
};
