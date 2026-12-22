// Offline support for the installed app. Files are checked with the server on every load
// (so updates show up right away) and served from this cache when offline.
const CACHE = 'pixelsea-v3';
const CORE = ['./', './index.html', './shaders.js', './audio.js', './show.js', './app.js', './manifest.webmanifest', './icon.svg', './logo.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pixelsea-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // songs stream in pieces (range requests); let the browser fetch those itself, uncached,
  // since iPhones will not play audio that a service worker answered in one piece
  if (req.headers.has('range') || req.destination === 'audio' || req.destination === 'video' || /\.(mp3|m4a|wav|ogg)$/i.test(url.pathname)) return;
  if (url.origin !== self.location.origin) return;
  // a navigation request cannot be copied with new options, so it is fetched by URL; a
  // followed redirect is handed back as a plain redirect (Safari shows a blank page otherwise)
  const fresh = req.mode === 'navigate'
    ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => (res.redirected ? Response.redirect(res.url, 302) : res))
    : fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(
    fresh
      .then((res) => {
        if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
