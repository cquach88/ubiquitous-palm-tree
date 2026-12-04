// Offline support for the installed app. Files are checked with the server on every load
// (so updates show up right away) and served from this cache when offline.
const CACHE = 'mirrorsea-v23';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png', './logo.png', './head.jpg', './vendor/hydra/hydra-synth.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // 'no-cache' checks with the server every time (a tiny "not modified" reply when nothing
  // changed), so an update shows up on the next load instead of up to 10 minutes later
  // (a navigation request cannot be copied with new options, so it is fetched by URL; redirects
  // are handed back to the browser as they are, as it expects for page loads)
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  const fresh = !sameOrigin ? fetch(req)
    : req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', redirect: 'manual', credentials: 'same-origin' })
    : fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(
    fresh
      .then((res) => {
        if (res.ok && (res.type === 'basic' || res.type === 'cors')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
