// Сохраняет всё приложение на телефоне. Список файлов и версию подставляет сборка (vite.config.ts).
const PREFIX = 'ngimannit-app-'
const CACHE = PREFIX + '__VERSION__'
const FILES = ['__FILES__']

self.addEventListener('install', e => {
  // Мимо обычного кэша браузера, чтобы не сохранить прошлую версию.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true })) ?? fetch(request)))
})
