/* 財產標籤掃描：離線使用。
   只快取本資料夾內的固定檔案；掃描結果與照片不經過這裡，也不會被快取。 */
'use strict';
const PREFIX = 'property-tag-scanner-', CACHE = PREFIX + '8b2db5493835';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'];
const KNOWN = new Set(FILES.map(f => new URL(f, self.registration.scope).href));

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 同一網域可能還有其他專案，只清除自己的舊快取
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PREFIX) && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

/* 有網路時一律先取最新版，連不上或 4 秒沒有回應才用已存的版本 */
const fresh = async (key, req) => {
  const cache = await caches.open(CACHE), saved = await cache.match(key);
  const net = fetch(req, { cache: 'no-cache' }).then(async r => { if (r.ok && r.type === 'basic' && !r.redirected) await cache.put(key, r.clone()); return r; });
  if (!saved) return net;
  net.catch(() => {});
  return Promise.race([net.then(r => r.ok ? r : saved, () => saved), new Promise(r => setTimeout(r, 4000, saved))]);
};
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url); u.search = u.hash = '';
  const key = u.href.replace(/\/index\.html$/, '/');
  if (KNOWN.has(key)) e.respondWith(fresh(key, e.request.mode === 'navigate' ? key : e.request));
});
