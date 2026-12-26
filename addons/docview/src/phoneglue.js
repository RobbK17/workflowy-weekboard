/* The shared files (store.js, render.js, edit.js) use the desktop board's api(), call(), gate() and maskTokens(). On the
   phone they get these. The phone page has a call() of its own, but that one keeps changes for later when there is no
   connection; the store must be told that a save failed. Only in mobile.js (see build.js). */
const send = async (url, method, body) => {
  let res;
  try { res = await fetch(url, { method: method || "GET", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw new Error("No connection to the board."); }
  if (res.status === 401) { location.href = "/login"; throw new Error("Signed out."); }
  if (res.ok) return res.status === 204 ? null : res.json().catch(() => null);
  let said = {}; try { said = JSON.parse(await res.text()) || {}; } catch (e) { /* not JSON */ }
  const e = new Error(res.status === 429 ? "WorkFlowy is busy." : (typeof said.error === "string" && said.error) || "The server answered " + res.status + ".");
  e.status = res.status; if (res.status === 429) e.retryAfter = Number(said.retry_after) || 2;
  throw e;
};
const api = (path) => send(path);
const call = async (method, path, body) => { try { return await send("/api/v1" + path, method, body); } catch (e) { if (e.status === 404 && method === "GET") return null; throw e; } };
const gate = (fn) => fn();
// Encrypted text: 🔒, or its words between ⟦ ⟧ once the phone page is unlocked, by the page's own lockLabel(). Only with a
// page that says when it is locked again (board 1.6.29); with an older one it stays 🔒.
const maskTokens = (s) => String(s == null ? "" : s).replace(TOKEN, (t) => (typeof cryptDraw === "function" ? lockLabel(t) : "🔒")).replace(/wbenc1\.[A-Za-z0-9_-]{20,}/g, "🔒");
