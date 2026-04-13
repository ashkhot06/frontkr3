const CACHE_NAME = 'app-shell-v3';

const STATIC_ASSETS = [
  '/', '/index.html', '/app.js', '/manifest.json',
  '/icons/favicon-16x16.png', '/icons/favicon-32x32.png',
  '/icons/favicon-48x48.png', '/icons/favicon-64x64.png',
  '/icons/favicon-128x128.png', '/icons/favicon-256x256.png', '/icons/favicon-512x512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/socket.io/')) return;
  event.respondWith(caches.match(event.request).then(res => res || fetch(event.request)));
});

self.addEventListener('push', (event) => {
  let data = { title: 'Уведомление', body: '', id: null };
  if (event.data) {
    try {
      data = event.data.json();
    } catch(e) {
      data.body = event.data.text();
    }
  }
  
  const options = {
    body: data.body,
    icon: '/icons/favicon-128x128.png',
    badge: '/icons/favicon-48x48.png',
    data: { id: data.id }
  };
  
  if (data.id) {
    options.actions = [{ action: 'snooze', title: '⏰ Отложить на 5 минут' }];
  }
  
  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  if (event.action === 'snooze') {
    let id = event.notification.data.id;
    if (typeof id === 'string') {
      id = parseInt(id, 10);
    }
    console.log('Snooze id:', id);
    
    event.waitUntil(
      fetch(`/snooze?id=${id}`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
      .then(response => response.json())
      .then(data => console.log('Snooze result:', data))
      .catch(err => console.error('Snooze error:', err))
    );
  } else {
    event.waitUntil(clients.openWindow('/'));
  }
});