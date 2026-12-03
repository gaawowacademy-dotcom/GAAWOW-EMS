/* GAAWOW EMS PWA v5 — online-only, no caching of data */

"use strict";

const CACHE_PREFIX = "gaawow-ems-pwa-";
const SW_VERSION = "v5";

self.addEventListener("install", function () {
  console.info("GAAWOW EMS SW installed:", SW_VERSION);
  // New versions wait for user approval (no forced activation).
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    (async function () {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(function (n) { return n.startsWith(CACHE_PREFIX); })
          .map(function (n) { return caches.delete(n); })
      );
      await self.clients.claim();
      console.info("GAAWOW EMS SW activated:", SW_VERSION);
    })()
  );
});

self.addEventListener("message", function (event) {
  if (event.data === "GAAWOW_SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Required for installability. Pass-through only: nothing is cached.
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
