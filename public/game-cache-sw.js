const CACHE_PREFIX = "ai-games-build-";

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
