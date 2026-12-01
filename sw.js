/* X-Ray Eats service worker (v10): makes the app installable and opens instantly after the first visit.
   Network first for everything on this site, falling back to the cached copy when offline. Other sites (Open Food Facts) are never cached here. */
const VERSION = 'xray-eats-v12.2.1';
const SHELL = ['./', 'index.html', 'styles.css?v=12.2.1', 'analytics.js?v=12.2.1', 'estimator.js?v=12.2.1', 'label.js?v=12.2.1', 'score.js?v=12.2.1', 'profile.js?v=12.2.1', 'foods.js?v=12.2.1', 'similar.js?v=12.2.1', 'glossary.js?v=12.2.1', 'stores.js?v=12.2.1', 'lib/glossary.json?v=12.1', 'render.js?v=12.2.1', 'app.js?v=12.2.1', 'fredoka.woff2', 'favicon.svg?v=10', 'manifest.webmanifest?v=10', 'icons/icon-192.png?v=10', 'icons/lockup.svg?v=10', 'icons/lockup-dark.svg?v=12', 'lib/lib.json?v=11.0', 'lib/hero-pringles.webp?v=11'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\.(traineddata\.gz|wasm\.js)$/.test(url.pathname) || url.pathname.endsWith('/stats.html')) return; // big OCR files: let the browser cache them
  // Network first, but on a slow connection don't wait forever: after 3.5 s answer from the cache if there is a copy.
  // The network response still lands in the cache for next time.
  const fromCache = () => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : null));
  e.respondWith(new Promise(resolve => {
    let settled = false;
    const done = r => { if (!settled && r) { settled = true; resolve(r); } };
    const net = fetch(req).then(res => {
      if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    });
    const timer = setTimeout(() => fromCache().then(done).catch(() => {}), 3500);
    net.then(r => { clearTimeout(timer); done(r); })
      .catch(() => { clearTimeout(timer); fromCache().then(r => { if (r) done(r); else if (!settled) { settled = true; resolve(Response.error()); } }).catch(() => { if (!settled) { settled = true; resolve(Response.error()); } }); });
  }));
});
