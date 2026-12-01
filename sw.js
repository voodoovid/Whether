// Whether (or not) — offline copy (restored in v2.226).
// Online: every page load comes fresh from the network (so updates arrive) and refreshes the saved copy.
// Offline: the saved copy opens instead, and the app shows its last saved forecast.
// Weather data is never cached here; the app keeps its own last-good forecast.
// The cache name doesn't need bumping per release: network-first always prefers the live files.
const CACHE = 'whether-shell';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  const page = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Fetch by URL: a page (navigate) request can't be re-sent with new options.
      const res = await fetch(req.url, { cache: 'no-store' });
      if (res.ok) {
        const copy = res.clone();
        // Save pages under one key so ?v= update addresses don't pile up copies.
        cache.put(page ? './index.html' : req, copy).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = page ? await cache.match('./index.html') : await cache.match(req, { ignoreSearch: true });
      return hit || (page ? (await cache.match('./')) || Response.error() : Response.error());
    }
  })());
});
