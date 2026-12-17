/* Week Board phone page: offline copy (board 1.5.9.3 and newer).
   mobile.html registers this file. It keeps the last copy of the phone page (/m) so the home screen can open it with no
   connection; the saved weeks themselves are kept by the page (IndexedDB), not here.
     - The phone page: from the network first; a good answer (200, not a redirect to the sign-in page) replaces the saved
       copy. With no connection, the saved copy is shown.
     - The app icons and the manifest: the saved copy, refreshed in the background.
     - Everything else (WorkFlowy requests, settings, add-ons, the desktop board): not touched, straight to the server. */
"use strict";
const CACHE = "wb-phone-v1";
const PAGE = "/m";
const PAGES = new Set(["/m", "/m/", "/mobile.html"]);
const ASSETS = new Set(["/manifest.webmanifest", "/icon-180.png", "/icon-192.png", "/icon-512.png"]);

const good = (res) => res && res.ok && res.type === "basic" && !res.redirected;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try { const res = await fetch(PAGE, { credentials: "same-origin", cache: "no-store" }); if (good(res)) await c.put(PAGE, res); }
    catch (err) { /* saved on the next visit */ }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith("wb-phone-")) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (PAGES.has(url.pathname) && req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (good(res)) { const c = await caches.open(CACHE); await c.put(PAGE, res.clone()); }
        return res;
      } catch (err) {
        const saved = await caches.match(PAGE, { ignoreSearch: true });
        if (saved) return saved;
        throw err;
      }
    })());
    return;
  }

  if (ASSETS.has(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const saved = await c.match(url.pathname);
      const fresh = fetch(req).then((res) => { if (good(res)) c.put(url.pathname, res.clone()); return res; }).catch(() => null);
      if (saved) { e.waitUntil(fresh); return saved; }
      return (await fresh) || Response.error();
    })());
  }
});
