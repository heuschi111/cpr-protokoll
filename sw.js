// Offline-Cache.
// Startseite und Manifest: zuerst aus dem Netz (damit Updates und neue Icons sofort ankommen),
// ohne Netz aus dem Cache. Alles andere: aus dem Cache, im Hintergrund aktualisiert.
const CACHE = 'cpr-protokoll-v33';
const FILES = ['./', './index.html', './manifest.json', './app-icon-180.png', './app-icon-192.png', './app-icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const networkFirst = e.request.mode === 'navigate' || url.pathname.endsWith('/') ||
                       url.pathname.endsWith('index.html') || url.pathname.endsWith('manifest.json');

  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fromNet = () => fetch(e.request, { cache: 'no-cache' })
      .then(res => { if (res && res.ok) cache.put(e.request, res.clone()); return res; });

    if (networkFirst){
      // Netz mit 3 s Zeitlimit, danach Cache (wichtig bei schlechtem Empfang im Einsatz)
      const timeout = new Promise(r => setTimeout(() => r(null), 3000));
      const res = await Promise.race([fromNet().catch(() => null), timeout]);
      return res || cached || fromNet();
    }
    const net = fromNet().catch(() => cached);
    return cached || net;
  }));
});
