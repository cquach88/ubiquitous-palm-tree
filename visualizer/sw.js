// Offline support for the installed app. Files are checked with the server on every load
// (so updates show up right away) and served from this cache when offline.
const CACHE = 'mirrorsea-v66';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png', './logo.png', './prismatic-c.png', './prismatic-c-studio.jpg', './prismatic-c-caustics.jpg', './vendor/hydra/hydra-synth.js'];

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
  // songs stream in pieces (range requests); let the browser fetch those itself, uncached,
  // since iPhones will not play audio that a service worker answered in one piece
  if (req.headers.has('range') || req.destination === 'audio' || req.destination === 'video' || /\.(mp3|m4a|wav|ogg)$/i.test(new URL(req.url).pathname)) return;
  // 'no-cache' checks with the server every time (a tiny "not modified" reply when nothing
  // changed), so an update shows up on the next load instead of up to 10 minutes later
  // (a navigation request cannot be copied with new options, so it is fetched by URL. If the
  // server redirected it, the browser is sent a plain redirect to the final address: Safari
  // shows a blank page when a service worker answers a page load with a followed redirect.)
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  const fresh = !sameOrigin ? fetch(req)
    : req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => (res.redirected ? Response.redirect(res.url, 302) : res))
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
