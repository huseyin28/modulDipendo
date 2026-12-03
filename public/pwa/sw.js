// ÇelsanApp service worker
// Uygulama her zaman güncel veriyle çalışmalı, bu yüzden sayfa ve API cevapları önbelleğe alınmaz.
// Sadece internet yokken gösterilecek "bağlantı yok" sayfası ve ikonlar saklanır.
const CACHE = 'celsanapp-v1'
const OFFLINE_URL = '/public/pwa/offline.html'
const PRECACHE = [OFFLINE_URL, '/public/pwa/icon-192.png', '/public/pwa/icon-512.png']

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)))
    self.skipWaiting()
})

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    )
})

self.addEventListener('fetch', event => {
    // Sadece sayfa açılışlarına karışıyoruz; API, Dipendo ve dosya istekleri olduğu gibi ağa gider
    if (event.request.mode !== 'navigate') return
    event.respondWith(
        fetch(event.request).catch(() => caches.match(OFFLINE_URL))
    )
})
