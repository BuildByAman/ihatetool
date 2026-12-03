const CACHE_PREFIX = 'ihatetool-static-';
const CACHE_NAME = CACHE_PREFIX + 'v5';
const LEGACY_CACHE = 'jelly' + 'kit-replica-static-';
const ASSET_PREFIXES = ['/_next/static/', '/vendor/'];

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => (key.startsWith(CACHE_PREFIX) || key.startsWith(LEGACY_CACHE)) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const isAsset = ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      request.mode === 'navigate' || request.headers.has('Range') || !isAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    try {
      const live = await fetch(request);
      const contentType = live.headers.get('Content-Type') || '';
      const cacheControl = live.headers.get('Cache-Control') || '';
      if (cache && live.status === 200 && !live.redirected &&
          !/^(text\/html|text\/x-component)\b/i.test(contentType) &&
          !/\b(no-store|private)\b/i.test(cacheControl)) {
        await cache.put(request, live.clone()).catch(() => {});
      }
      return live;
    } catch {
      return (await cache?.match(request).catch(() => undefined)) || Response.error();
    }
  })());
});
