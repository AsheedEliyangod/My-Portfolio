const CACHE_PREFIX = "ae-studio-offline-";
const CACHE = CACHE_PREFIX + "v2";
const OFFLINE_ASSETS = ["/offline.html", "/manifest.webmanifest", "/media/ae-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(OFFLINE_ASSETS)));
});

self.addEventListener("activate", event => {
  // Do not delete unrelated applications' caches on this origin.
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.mode !== "navigate" ||
      new URL(event.request.url).origin !== self.location.origin) return;
  // Network first: never serve an old game bundle or case study as the latest.
  // This is an offline fallback page, NOT full offline gameplay.
  event.respondWith(fetch(event.request).catch(async () => {
    try {
      const cached = await (await caches.open(CACHE)).match("/offline.html");
      if (cached) return cached;
    } catch { /* storage may be unavailable */ }
    return new Response("AE Studio is offline. Reconnect and reload to continue.", {
      status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }));
});
