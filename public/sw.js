// Service worker with one job: show offline.html when a page is opened with no network.
// It stores only that page. Every other request passes untouched, so it never serves old code or old data.
//
// Raise VERSION when offline.html changes.
//
// Way out, if it ever has to go: replace this whole file with
//   self.addEventListener('install', () => self.skipWaiting())
//   self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()))
const VERSION = 1
const CACHE = `fungus-offline-v${VERSION}`
const PAGE = '/offline.html'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(PAGE, { cache: 'reload' }))))
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('fungus-offline-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(fetch(event.request).catch(() => caches.match(PAGE)))
})
