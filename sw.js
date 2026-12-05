// LADY KITES 交代管理: offline cache. Bump VERSION when files change.
const VERSION = 'lk-subs-2026-12-05a';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
const CDN = ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    await Promise.all(CDN.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // 毎回ネットから最新の index.html を読む（iPad の HTTP キャッシュを使わない）。4秒以内に届かなければ保存分で起動
    const net = fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
      .then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put('./index.html', cp)); } return r; });
    const slow = new Promise(res => setTimeout(() => caches.match('./index.html').then(h => h && res(h)), 4000));
    e.respondWith(Promise.race([net, slow]).catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin || /cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return r; })));
  }
});
