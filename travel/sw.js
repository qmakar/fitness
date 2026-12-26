// Как в «Тренировках»: сеть в приоритете (правки приходят сразу), без сети — из кэша.
const CACHE = 'travel-v66';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'trips.js', 'vehicle3d.js', 'vendor/three/three.module.min.js', 'vendor/three/RoundedBoxGeometry.js', 'vendor/three/RoomEnvironment.js', 'img/plane.png', 'img/bus.png', 'img/car.png', 'img/train.png', 'img/ferry.png', 'img/walk.png', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png',
  'vendor/maplibre-gl.js', 'vendor/mp4-muxer.js', 'vendor/maplibre-gl.css', 'vendor/topojson-client.min.js',
  'data/meta.json', 'data/countries.json', 'data/cities.json', 'data/lakes.json', 'data/playmap.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('travel-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 9000);  // на медленном мобильном интернете ждём дольше, чтобы не подсунуть старую версию
      const res = await fetch(req, { signal: ctrl.signal, cache: 'no-cache' });
      clearTimeout(t);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
