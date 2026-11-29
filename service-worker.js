
/* ==========================================
   GAAWOW EMS PWA V4
   SAFE UPDATE MANAGEMENT
   ONLINE-ONLY MODE
   ========================================== */

"use strict";

const CACHE_PREFIX = "gaawow-ems-pwa-";
const SW_VERSION = "v4";

/* INSTALL */
self.addEventListener("install", event => {
  console.info("GAAWOW EMS SW installed:", SW_VERSION);

  // Do not force activation during an active session.
  // New versions wait for user approval.
});

/* ACTIVATE */
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {

      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter(name => name.startsWith(CACHE_PREFIX))
          .map(name => caches.delete(name))
      );

      await self.clients.claim();

      console.info("GAAWOW EMS SW activated:", SW_VERSION);

    })()
  );
});

/* USER-APPROVED UPDATE */
self.addEventListener("message", event => {

  if (event.data === "GAAWOW_SKIP_WAITING") {
    self.skipWaiting();
  }

});

/* ONLINE-ONLY POLICY
   No offline cache.
   No Supabase/API caching.
   No offline success simulation.
   All application requests use normal network handling.
*/
