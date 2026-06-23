// Service Worker für Progressive Web App
// Ermöglicht Offline-Funktionalität und App-Installation

const CACHE_NAME = 'reiseabrechnung-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/app.css',
  '/app.js',
  '/manifest.json',
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect fill="%23378ADD" width="192" height="192"/><text x="96" y="96" font-size="80" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="central">€</text></svg>'
];

// Installation: Cache wichtige Assets
self.addEventListener('install', (event) => {
  console.log('[SW] Installing Service Worker...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching assets');
        return cache.addAll(ASSETS_TO_CACHE.filter(url => !url.startsWith('data:')));
      })
      .then(() => self.skipWaiting())
  );
});

// Aktivierung: Alte Caches löschen
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Service Worker...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Network-first für Online, Cache-fallback für Offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Nur GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Externe URLs -> Network only
  if (url.origin !== location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses
        if (response && response.status === 200) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return response;
      })
      .catch(() => {
        // Fallback zu Cache wenn offline
        return caches.match(request)
          .then((response) => {
            if (response) {
              return response;
            }
            // Fallback Page
            if (request.destination === 'document') {
              return caches.match('/index.html');
            }
          });
      })
  );
});

// Background Sync für Daten-Upload wenn wieder online
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-abrechnungen') {
    event.waitUntil(
      // Hier könnten pending Abrechnungen synced werden
      Promise.resolve()
    );
  }
});

// Push Notifications (optional)
self.addEventListener('push', (event) => {
  const data = event.data?.json?.() || {};
  const options = {
    body: data.body || 'Neue Benachrichtigung',
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect fill="%23378ADD" width="192" height="192"/></svg>',
    badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="%23378ADD"/></svg>',
    tag: 'reiseabrechnung-notification'
  };

  event.waitUntil(
    self.registration.showNotification(
      data.title || 'Reiseabrechnung',
      options
    )
  );
});
