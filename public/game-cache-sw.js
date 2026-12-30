const CACHE_PREFIX = "ai-games-build-";
const APP_SHELL_CACHE = "ai-games-offline-shell-v1";
const OFFLINE_ROUTE = "/offline-games";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Keep the offline library page and its Next.js static chunks available
  // after they have been visited once while online.
  if (request.mode === "navigate" && url.pathname === OFFLINE_ROUTE) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(APP_SHELL_CACHE);
          await cache.put(OFFLINE_ROUTE, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(OFFLINE_ROUTE);
        return cached || new Response("Offline game library is not available yet. Open it once while online.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })());
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cache = await caches.open(APP_SHELL_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
    return;
  }

  const parts = url.pathname.split("/");
  if (parts[1] !== "api" || parts[2] !== "game-assets" || parts.length < 7) return;
  const gameId = parts[4];
  const buildSha = parts[5];
  if (!/^[0-9a-f-]{36}$/i.test(gameId) || !/^[a-f0-9]{64}$/i.test(buildSha)) return;

  const cacheName = `${CACHE_PREFIX}${gameId}-${buildSha}`;
  const cacheUrl = new URL(
    `/__game_cache/${gameId}/${buildSha}/${parts.slice(6).join("/")}`,
    self.location.origin,
  ).toString();

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(cacheUrl);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      await cache.put(cacheUrl, response.clone());
    }
    return response;
  })());
});
