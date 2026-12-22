/*
 * sw.js — lets the home-screen app open without internet.
 * Every file is kept in a cache. The app opens from the cache straight away and quietly fetches
 * fresh copies in the background. When a new VERSION installs, the page reloads itself once (index.html),
 * so an update shows up right away. New versions skip the browser's HTTP cache when they install.
 * Bump VERSION when files are added or removed.
 */
const VERSION = 'lk-v71';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/tokens.css', 'css/app.css', 'fonts/manrope.woff2', 'vendor/d3.min.js', 'data/seed.js',
  'js/dash-shim.js', 'js/lkcore.js', 'js/hover.js', 'js/meals.js', 'js/forge.js', 'js/camp.js',
  'js/planner.js', 'js/notes.js', 'js/health.js', 'js/habits.js', 'js/routine.js', 'js/supps.js', 'js/work.js', 'js/mover.js', 'js/money.js', 'js/goals.js', 'js/trust.js', 'js/gold.js', 'js/today.js',
  'js/backup.js', 'js/pages.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const key = req.mode === 'navigate' ? 'index.html' : req;
    const hit = await cache.match(key, {ignoreSearch: req.mode === 'navigate'});
    const fresh = fetch(req).then((res) => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    return hit || (await fresh) || new Response('Offline', {status: 503, statusText: 'Offline'});
  }));
});
