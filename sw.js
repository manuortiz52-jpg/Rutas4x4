/* Rutas 4x4 — funcionamiento sin conexión */
const SHELL = 'r4x4-shell-v14';
const FILES = ['./', 'index.html', 'app.js?v=14', 'app.css?v=14', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/mqtt.min.js', 'vendor/leaflet-rotate.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
const TILE_HOSTS = /(\.tile\.opentopomap\.org|tile\.openstreetmap\.org|www\.ign\.es)$/;
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/share')) {
    e.respondWith((async () => { const f = await e.request.formData(); const c = await caches.open('r4x4-share');
      for (const file of f.getAll('file')) if (file && file.name) await c.put('https://rutas4x4.local/share/' + encodeURIComponent(file.name), new Response(file));
      return Response.redirect('./?shared=1', 303); })());
    return;
  }
  if (e.request.method !== 'GET') return;
  if (TILE_HOSTS.test(u.hostname)) {
    e.respondWith(caches.open('r4x4-tiles').then(c => c.match(e.request.url)).then(r => r || fetch(e.request)));
    return;
  }
  if (u.origin === location.origin || u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(SHELL).then(c => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('index.html'))));
  }
});
