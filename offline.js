// Lets the page open without internet. Online, the newest version always wins.
const CACHE = 'chess-training-1';
const FILES = ['./', 'app.js', 'plan.js', 'engine.js', 'lichess.js', 'login.js', 'store.js', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Lichess answers are never stored
  const key = e.request.mode === 'navigate' ? './' : e.request; // without the login code in the address
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  }).catch(async () => (await caches.match(key)) ?? Response.error()));
});
