/* UG QR Attendance – Service Worker v1 */
const CACHE = 'ug-qr-v1';
const CORE  = ['/', '/index.html', '/manifest.json', '/css/main.css', '/css/components.css', '/css/dark.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(()=>{})).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Network-only for API and Firebase
  if (url.hostname !== location.hostname || url.pathname.startsWith('/api')) {
    e.respondWith(fetch(e.request).catch(()=>new Response('{"error":"offline"}',{headers:{'Content-Type':'application/json'}})));
    return;
  }
  // Cache-first for app files
  e.respondWith(caches.match(e.request).then(c => c || fetch(e.request).then(r => {
    if(r.ok && e.request.method==='GET') caches.open(CACHE).then(cache=>cache.put(e.request,r.clone()));
    return r;
  }).catch(()=>caches.match('/index.html'))));
});
