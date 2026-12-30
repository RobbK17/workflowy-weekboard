/* ---------- Encryption: read-only unlock ----------
   Encrypted text (wbenc1 tokens from the Encryption add-on) shows as a lock. "Unlock encryption" asks for the passphrase and shows the
   decrypted text between ⟦ ⟧. The passphrase and the decrypted text live in this page's memory only (never stored or sent); Lock, a reload
   or five minutes away forgets them. Same format as the add-on: wbenc1.<base64url(salt16 | iv12 | ciphertext+tag)>, PBKDF2-SHA256 x 600000, AES-256-GCM. */
let pass = null, passOk = false, hiddenAt = 0, decDraw = 0, decRunning = false;
const decCache = new Map(), pendingTok = new Set(), failedTok = new Set();       // token -> text; tokens waiting; tokens that did not open
const lockLabel = (t) => { if (decCache.has(t)) return "⟦" + decCache.get(t) + "⟧"; if (pass !== null && !failedTok.has(t)) pendingTok.add(t); return "🔒"; };
const shown = (raw) => plain(raw).replace(TOKEN, lockLabel);
const showNote = (txt) => String(txt).replace(TOKEN, lockLabel);
// true when some text of this item was opened by the unlock (so it can be marked)
const isOpened = (n) => decCache.size > 0 && [n.name, n.note].some((f) => (String(f || "").match(TOKEN) || []).some((t) => decCache.has(t)));
const unb64 = (str) => { const b = atob(str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=")); const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
async function decryptToken(token, passphrase) {
  const raw = unb64(token.slice(7)), salt = raw.slice(0, 16), iv = raw.slice(16, 28), ct = raw.slice(28);
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return new TextDecoder("utf-8", { fatal: true }).decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, ct));
}
// The other way, for words encrypted in a note: a fresh salt and IV every time, the add-on's exact format.
const b64u = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
async function encryptToken(text, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, new TextEncoder().encode(text)));
  const out = new Uint8Array(28 + ct.length); out.set(salt, 0); out.set(iv, 16); out.set(ct, 28);
  return "wbenc1." + b64u(out);
}
function tokensOf(list, set) { for (const n of list || []) for (const f of [n.name, n.note]) { const m = String(f || "").match(TOKEN); if (m) m.forEach((t) => set.add(t)); } }
// An add-on that shows encrypted text puts { tokens(), changed(locked) } in window.wbCrypt (board 1.6.29): tokens() gives the lines
// ({ name, note }) it has on the screen, to check a passphrase against; changed() is called when there is something to draw again,
// with true when encryption was locked and nothing readable may stay on the screen.
function cryptDraw(locked) { draw(); for (const x of window.wbCrypt || []) { try { x.changed(!!locked); } catch (e) { console.error("Add-on encryption hook failed:", e); } } }
function findTokens() {                                    // what the current view shows first, else anything loaded
  const own = new Set(); for (const x of window.wbCrypt || []) { try { tokensOf(x.tokens(), own); } catch (e) { console.error("Add-on encryption hook failed:", e); } }
  if (own.size) return [...own];
  const set = new Set(), k = view === "inbox" && inbox ? inbox.id : sel;
  if (zoom.length) tokensOf(zkids[zoom[zoom.length - 1].id], set);
  tokensOf(allOf[k], set); for (const b of bullets[k] || []) { tokensOf((nest[b.id] || {}).todos, set); tokensOf(sect[b.id], set); }
  if (!set.size) for (const g in allOf) tokensOf(allOf[g], set);
  return [...set];
}
async function runDecrypt() {
  if (decRunning || pass === null) return; decRunning = true;
  try {
    while (pass !== null && pendingTok.size) {
      const t = pendingTok.values().next().value; pendingTok.delete(t); const p0 = pass;
      try { const txt = await decryptToken(t, p0); if (pass !== p0) break; decCache.set(t, txt); passOk = true; }
      catch (e) { if (pass !== p0) break; if (!passOk) { lockCrypto("That passphrase doesn't open this text"); break; } failedTok.add(t); }
      clearTimeout(decDraw); decDraw = setTimeout(cryptDraw, 120);
    }
  } finally { decRunning = false; }
}
function lockCrypto(msg) { const readable = decCache.size > 0; pass = null; passOk = false; decCache.clear(); failedTok.clear(); pendingTok.clear(); lockNoteEditor(); if (readable) lockSheet(); cryptDraw(true); if (msg) toast(msg); }
// Nothing readable stays in an open sheet: it closes. One with text you typed, or with a question that waits for its answer, stays, with 🔒 for the words
function lockSheet() {
  const s = $("sheet"); if (s.style.display === "none") return;
  if (!s.dataset.waits && ![...s.querySelectorAll("textarea, input[type=text]")].some((x) => x.value.trim() && x.value !== x.was)) return closeSheet();
  const walk = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const n = walk.currentNode; if (n.data.includes("⟦")) n.data = n.data.replace(/⟦[^⟧]*⟧/g, "🔒"); }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") hiddenAt = Date.now();
  else if (pass !== null && hiddenAt && Date.now() - hiddenAt > 5 * 60000) lockCrypto("Encryption locked after 5 minutes away");
});
