/* Ingredient X-Ray service worker (v8): makes the app installable and opens instantly after the first visit.
   Network first for everything on this site, falling back to the cached copy when offline. Other sites (Open Food Facts) are never cached here. */
const VERSION = 'xray-v8.0.0';
const SHELL = ['./', 'index.html', 'styles.css?v=8.0.0', 'analytics.js?v=8.0.0', 'estimator.js?v=8.0.0', 'label.js?v=8.0.0', 'score.js?v=8.0.0', 'profile.js?v=8.0.0', 'foods.js?v=8.0.0', 'similar.js?v=8.0.0', 'render.js?v=8.0.0', 'app.js?v=8.0.0', 'anton.woff2', 'inter.woff2', 'favicon.svg?v=3', 'manifest.webmanifest', 'icons/icon-192.png', 'lib/lib.json?v=8.0', 'lib/hero-pringles.webp?v=6.1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\.(traineddata\.gz|wasm\.js)$/.test(url.pathname) || url.pathname.endsWith('/stats.html')) return; // big OCR files: let the browser cache them
  e.respondWith(fetch(req).then(res => {
    if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
