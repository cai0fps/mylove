const CACHE_NAME = 'mylove-cache-v44';

const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './style.css',
  './config.json',
  './lyrics.json',
  './js/main.js',
  './js/audio.js',
  './js/ui.js',
  './js/timer.js',
  './js/wrapped.js',
  './js/lyrics.js',
  './tela-inicial/nova.jpg'
];

// Extensões de mídia que usam streaming / Range requests (não devem ser interceptadas no cache)
const MEDIA_REGEX = /\.(mp3|weba|webm|mp4|m4a|ogg)$/i;
// Arquivos de código/dados -> sempre busca na rede primeiro para evitar cache antigo
const NETWORK_FIRST_REGEX = /\.(html|css|js|json)$/i;

// instala e já força a nova versão
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
});

// ativa e remove caches antigos imediatamente
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// estratégia:
// - áudio/vídeo e requisições Range: direto da rede (evita bugs de seek e 206)
// - HTML, CSS, JS e JSON (config.json, lyrics.json): network first com fallback offline em cache
// - imagens locais: cache first com atualização em background
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // só trata GET
  if (request.method !== 'GET') return;

  // ignora requisições Range e arquivos de áudio/vídeo
  if (request.headers.has('range') || MEDIA_REGEX.test(url.pathname)) {
    return;
  }

  // HTML / navegação -> busca na rede primeiro
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('./index.html', responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./offline.html')))
    );
    return;
  }

  // arquivos locais de código e dados -> network first com fallback em cache (ignoreSearch para ?v=...)
  if (url.origin === location.origin && NETWORK_FIRST_REGEX.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(url.pathname, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  // imagens e demais arquivos locais -> cache first com atualização em background
  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseToCache);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
  }
});
