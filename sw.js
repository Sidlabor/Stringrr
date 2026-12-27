/* STRINGRR – offline cache. Při změně souborů zvyš verzi. */
const V = 'stringrr-v4';
const FILES = ['./', 'index.html', 'css/app.css', 'js/data.js', 'db/index.js', 'js/arrange.js', 'js/online.js', 'js/audio.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // vlastní soubory vždy ověř na serveru (obejde HTTP cache), offline vezmi uloženou kopii
    fetch(e.request, new URL(e.request.url).origin === location.origin ? { cache: 'no-cache' } : {}).then(r => {
      if (r.ok && (new URL(e.request.url).origin === location.origin || e.request.url.includes('fonts.'))) {
        const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp));
      }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
