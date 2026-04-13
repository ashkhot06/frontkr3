const CACHE_NAME = 'notes-pwa-v3';

const ASSETS = [
  '/pr13-14/',
  '/pr13-14/index.html',
  '/pr13-14/app.js',
  '/pr13-14/manifest.json',
  '/pr13-14/icons/favicon-16x16.png',
  '/pr13-14/icons/favicon-32x32.png',
  '/pr13-14/icons/favicon-48x48.png',
  '/pr13-14/icons/favicon-64x64.png',
  '/pr13-14/icons/favicon-128x128.png',
  '/pr13-14/icons/favicon-256x256.png',
  '/pr13-14/icons/favicon-512x512.png',
  'https://unpkg.com/chota@latest'
];

self.addEventListener('install', event => {
  console.log('[SW] Установка Service Worker');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Кэширование ресурсов...');
        return cache.addAll(ASSETS);
      })
      .then(() => {
        console.log('[SW] Все ресурсы закэшированы');
        return self.skipWaiting();
      })
      .catch(err => {
        console.error('[SW] Ошибка кэширования:', err);
      })
  );
});

self.addEventListener('activate', event => {
  console.log('[SW] Активация Service Worker');
  
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Удаление старого кэша:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => {
      console.log('[SW] Service Worker активирован, берём управление');
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    return;
  }
  
  if (event.request.url.startsWith('chrome-extension://')) {
    return;
  }
  
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          console.log('[SW] Из кэша:', event.request.url);
          return cachedResponse;
        }
        
        console.log('[SW] Из сети:', event.request.url);
        return fetch(event.request)
          .then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then(cache => {
                cache.put(event.request, responseClone);
              });
            }
            return networkResponse;
          })
          .catch(() => {
            if (event.request.headers.get('accept').includes('text/html')) {
              return caches.match('/pr13-14/index.html');
            }
            return new Response('Страница недоступна офлайн', {
              status: 503,
              statusText: 'Service Unavailable'
            });
          });
      })
  );
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});