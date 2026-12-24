// Offline support for Dddothraki 3D-Chess: keep a copy of the app, use the network when it is there.
const CACHE = 'dddchess-18';
const FILES = ['./', './index.html', './app.js?v=18', './rules.js', './engine.js?v=18', './lessons.js?v=15', './i18n.js?v=15', './lang-nl.js?v=15', './lang-de.js?v=15',
  './board3d.js?v=18', './board2d.js?v=18', './ai-worker.js?v=18', './coach.js?v=18', './rating.js?v=18', './account.js?v=18', './games.js?v=18', './practice.js?v=18', './online.js?v=18', './puzzle.js?v=18', './puzzles.js?v=18', './openings.js?v=18', './optrain.js?v=18', './opnotes.js?v=18', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', '../dash/vendor/three.module.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('dddchess-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first (so updates arrive at once), the cache when offline or when the network is very slow
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const cached = () => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true }));
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy))); }
    return res;
  });
  const slow = new Promise(r => setTimeout(r, 2500)).then(cached);
  e.respondWith(Promise.race([net, slow.then(r => r || net)]).catch(() => cached().then(r => r || net)));
});
