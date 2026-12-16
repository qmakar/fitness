// Офлайн-кэш: сначала сеть (всегда сверяясь с сервером, чтобы обновления приходили сразу), без сети — из кэша. Карта и данные регионов кэшируются по мере открытия.
const CACHE = 'travel-v9';
const ASSETS = ['./', './index.html', './style.css?v=9', './app.js?v=9', './manifest.webmanifest', './icon-180.png', './icon-512.png',
  './vendor/maplibre-gl.js', './vendor/maplibre-gl.css', './vendor/topojson-client.min.js',
  './data/meta.json', './data/countries.json', './data/cities.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('travel-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
