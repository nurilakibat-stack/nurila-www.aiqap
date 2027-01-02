/* AIQAP service worker (v3.5): lets the site be installed on a phone and open its shell without a network.
   Network first: while online you always get the newest files; the saved copy is used only when the network fails.
   Never stored: /api/ (accounts, progress, AI), videos and any range request, other websites. */
const V = 'aiqap-3.5.0';
const SKIP = /\.(mp4|webm|mov)(\?|$)/i;
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    try {
      const html = await (await fetch('index.html', { cache: 'no-store' })).text();
      const urls = new Set(['./', 'index.html']);
      for (const m of html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|png|svg|ico|webmanifest)[^"]*)"/g)) if (!/^(https?:)?\/\//.test(m[1])) urls.add(m[1]);
      await Promise.all([...urls].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    } catch (err) {}
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('aiqap-') && k !== V) await caches.delete(k); await self.clients.claim(); })());
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || r.headers.has('range') || SKIP.test(u.pathname)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res && res.status === 200 && res.type === 'basic') { const c = await caches.open(V); c.put(r, res.clone()).catch(() => {}); }
      return res;
    } catch (err) {
      const c = await caches.open(V);
      return (await c.match(r, { ignoreSearch: false })) || (r.mode === 'navigate' ? (await c.match('./')) || (await c.match('index.html')) : undefined) || Response.error();
    }
  })());
});
