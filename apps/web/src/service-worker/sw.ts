/// <reference lib="webworker" />

/**
 * Service Worker — Offline Support for OR Scheduler
 *
 * Strategy:
 *   - Cache-first for static assets (JS, CSS, images)
 *   - Network-first for API requests (fall back to IndexedDB)
 *   - Background sync for queued schedule changes made offline
 */

const CACHE_NAME = 'bytebros-or-scheduler-v1';

const STATIC_ASSETS = [
  '/',
  '/dashboard',
  '/scheduler',
  '/manifest.json',
];

declare const self: ServiceWorkerGlobalScope;

// ── Install ──
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Pre-caching static assets');
      return cache.addAll(STATIC_ASSETS);
    }),
  );
  self.skipWaiting();
});

// ── Activate ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

// ── Fetch ──
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API requests: network-first
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache successful GET responses
          if (request.method === 'GET' && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => {
          // Offline: try cache
          return caches.match(request).then(
            (cached) => cached || new Response('{"offline":true}', {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }),
    );
    return;
  }

  // Static assets: cache-first
  event.respondWith(
    caches.match(request).then(
      (cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      }),
    ),
  );
});

// ── Background Sync (for offline schedule changes) ──
self.addEventListener('sync', (event: any) => {
  if (event.tag === 'sync-schedule-changes') {
    event.waitUntil(syncScheduleChanges());
  }
});

async function syncScheduleChanges() {
  // TODO: Read queued changes from IndexedDB and replay them to the API
  console.log('[SW] Syncing offline schedule changes...');
}

export {};
