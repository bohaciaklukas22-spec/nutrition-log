/* Keeps the whole app in the phone, so it opens without internet. The version changes with every build. */
const V = 'nutrition-log-f43a485f', FILES = ["app.js", "figtree-ext.woff2", "figtree.woff2", "foods.json", "icon2-180.png", "icon2-192.png", "icon2-512.png", "index.html", "manifest.webmanifest", "usda.json", "zxing.js", "zxing_reader.wasm"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('nutrition-log-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
