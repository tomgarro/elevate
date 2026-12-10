/* Service worker de Elevate: guarda la app para abrirla sin internet y muestra los avisos de los sábados. */
const CACHE = 'elevate-2.6.0';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/badge-96.png', 'icons/apple-touch-180.png', 'icons/favicon-32.png', 'icons/favicon-16.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/app.json')) return;   // la versión siempre se consulta a la red
  if (req.mode === 'navigate') {   // red primero (así llegan las versiones nuevas), caché si no hay internet
    e.respondWith(fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })).then((res) => { const c = res.clone(); caches.open(CACHE).then((k) => k.put('index.html', c)); return res; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Elevate', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', lang: 'es-AR',
    tag: d.tag || 'elevate', data: { url: d.url || self.registration.scope + '?m=sig' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) return c.navigate(url).then((w) => w && w.focus());
    return self.clients.openWindow(url);
  }));
});
