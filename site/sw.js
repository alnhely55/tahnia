/* تهنئة بالفيديو — service worker */
const VERSION = 'tahnia-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const CORE_URLS = CORE.map(p => new URL(p, self.registration.scope).toString());
const INDEX_URL = new URL('./index.html', self.registration.scope).toString();

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(CORE.map(async p => {
      try { await cache.add(new Request(p, { cache: 'reload' })); } catch (e) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // صفحات: الشبكة أولاً، والكاش لو مفيش نت
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(VERSION);
        cache.put(INDEX_URL, fresh.clone()).catch(() => {});
        return fresh;
      } catch (e) {
        const cache = await caches.open(VERSION);
        return (await cache.match(INDEX_URL)) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // ملفات ثابتة: الكاش أولاً مع تحديث في الخلفية
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req);
    if (hit) {
      fetch(req).then(r => { if (r && r.ok) cache.put(req, r.clone()).catch(() => {}); }).catch(() => {});
      return hit;
    }
    try {
      const r = await fetch(req);
      if (r && r.ok) cache.put(req, r.clone()).catch(() => {});
      return r;
    } catch (e) {
      return hit || Response.error();
    }
  })());
});
