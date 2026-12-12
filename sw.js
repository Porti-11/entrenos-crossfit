/* Funciona sin internet: guarda la app en el dispositivo. Con internet siempre carga la última versión. */
const CACHE = 'wodia-20261212-150611';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './fonts/barlow-400.woff', './fonts/barlow-500.woff', './fonts/barlow-600.woff', './fonts/barlow-condensed-600.woff', './fonts/barlow-condensed-700.woff', './fonts/archivo-700.woff', './fonts/archivo-800.woff'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (req.mode === 'navigate' || (same && (url.pathname.endsWith('/') || url.pathname.endsWith('.html')))) {
    // la página: primero internet (siempre pregunta si hay versión nueva), si no hay, la guardada
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => {
      if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', cp)); }
      return r;
    }).catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./'))));
    return;
  }
  if (same) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
      return r;
    })));
  }
});
// Notificaciones de Wodia («¡Ya tienes plaza!», recordatorios): se muestran aunque la app esté cerrada
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Wodia', {
      body: d.body || '', icon: './icons/icon-192.png', badge: './icons/badge-96.png', tag: d.tag || 'wodia', renotify: true,
      data: { url: d.url || './' }
    }),
    // si la app está abierta, que se actualice ya (mensajes del chat, campanita)
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { cs.forEach((c) => { try { c.postMessage({ wodia: 'push', url: d.url || './' }); } catch (x) {} }); }).catch(() => {})
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) {
      if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) { c.postMessage({ wodia: 'abrir', url }); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});
