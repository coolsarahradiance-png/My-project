// Сохраняет всё приложение на телефоне. Список файлов и версию подставляет сборка (vite.config.ts).
const PREFIX = 'ngimannit-app-'
const CACHE = PREFIX + "d46d4a993ca0"
const FILES = ["apple-touch-icon.png","assets/gentium-plus-cyrillic-400-normal-Gu4Obg3K.woff2","assets/gentium-plus-cyrillic-700-normal-BCDWXByb.woff2","assets/gentium-plus-cyrillic-ext-400-normal-BITAA1tA.woff2","assets/gentium-plus-cyrillic-ext-700-normal-BrbTfZpD.woff2","assets/gentium-plus-extra-400-normal-BPMnlyP7.woff2","assets/gentium-plus-extra-700-normal-B_ZXql8F.woff2","assets/gentium-plus-greek-400-normal-sKuwdKZf.woff2","assets/gentium-plus-greek-700-normal-urhr1f-u.woff2","assets/gentium-plus-greek-ext-400-normal-DID1gzPK.woff2","assets/gentium-plus-greek-ext-700-normal-DdgXITCT.woff2","assets/gentium-plus-latin-400-normal-vIBV3r76.woff2","assets/gentium-plus-latin-700-normal-BhfiBgMK.woff2","assets/gentium-plus-latin-ext-400-normal-DoYL2VJU.woff2","assets/gentium-plus-latin-ext-700-normal-D_OJMld-.woff2","assets/gentium-plus-vietnamese-400-normal-CrpjUHy1.woff2","assets/gentium-plus-vietnamese-700-normal-D-uB1irS.woff2","assets/index-B1NPrlRb.js","assets/index-B5S-ypox.css","assets/noto-sans-mongolian-mongolian-400-normal-B1EU8con.woff2","assets/prata-cyrillic-400-normal-DW7_UX1b.woff2","assets/prata-cyrillic-ext-400-normal-DAAsreUg.woff2","assets/prata-latin-400-normal-BQ_naqK_.woff2","assets/prata-vietnamese-400-normal-CGzfeX5Q.woff2","icon-192.png","icon-512.png","icon-maskable.png","index.html","manifest.webmanifest"]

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
