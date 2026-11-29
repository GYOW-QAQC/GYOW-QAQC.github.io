/* Offline support for /photo-names/ only (scope = this folder).
   Network first (fresh version when there is signal), cache when there is none. */
'use strict';
const CACHE = 'photo-names-v1';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  '/heic-converter/photo-kit.js', '/heic-converter/heic-worker.js', '/heic-converter/lib/libheif.js', '/heic-converter/lib/libheif.wasm',
  '/hub-rail.js', '/img/logo-320.webp', '/icons/icon-192.png', '/icons/maskable-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('photo-names-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; });
    net.catch(() => {});
    const timeout = new Promise((res) => setTimeout(res, 4000));
    try {
      const r = await Promise.race([net, timeout]);
      if (r) return r;
    } catch (x) { /* offline */ }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || net;
  })());
});
