/* Rutas 4x4 — funcionamiento sin conexión */
const VER = '21';
const SHELL = 'r4x4-shell-v' + VER, FONTS = 'r4x4-fonts';
const FILES = ['./', 'index.html', 'acceso.js?v=' + VER, 'app.enc.json?v=' + VER, 'app.css?v=' + VER, 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/mqtt.min.js', 'vendor/leaflet-rotate.js', 'manifest.webmanifest', 'vp/index.json?v=' + VER, 'icon.svg', 'icon-192.png', 'icon-512.png'];
const TILE_HOSTS = /(\.tile\.opentopomap\.org|tile\.openstreetmap\.org|www\.ign\.es)$/;
const WAIT = 3500; // con cobertura muy mala no se espera más por la red: se abre la copia guardada
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())); });
// Solo queda la copia de la versión actual: si no, sin conexión se abría la más antigua
self.addEventListener('activate', e => { e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('r4x4-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const inTime = p => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('lento')), WAIT); p.then(r => { clearTimeout(t); ok(r); }, x => { clearTimeout(t); no(x); }); });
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
  if (e.request.mode === 'navigate' && u.origin === location.origin) {
    e.respondWith(inTime(fetch(e.request.url, {cache: 'no-cache'})).then(r => { if (!r.ok) throw 0; return r; })
      .catch(async () => (await (await caches.open(SHELL)).match('index.html')) || fetch(e.request)));
    return;
  }
  if (u.origin === location.origin) { // archivos de la app: la copia de esta misma versión y, si no está, la red
    e.respondWith(caches.open(SHELL).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
    return;
  }
  if (u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(FONTS).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; })));
  }
});
