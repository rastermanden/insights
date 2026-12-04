// Service worker for "Insights of Math and Physics".
// Strategy: network-first for navigations (so deploys propagate), cache-first
// for fonts (immutable), stale-while-revalidate for other static assets so a
// changed stylesheet or script reaches users without a cache version bump,
// with a tiny offline fallback to the landing page.
//
// Pages on the Carbon shell link styles.css?v=N and carbon.js?v=N. A returning
// visitor's first load after a deploy is still served by the previous worker,
// which has no entry under the new URLs, so the page gets fresh files instead of
// stale cached ones (stale-while-revalidate only updates the cache for the next
// load). One rule: whenever styles.css or carbon.js changes, bump N in those
// pages and in the precache list below, and bump CACHE_VERSION.

const CACHE_VERSION = 'insights-v2';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles.css',
  './styles.css?v=2',
  './carbon.js?v=2',
  './pwa.js',
  './fonts/ibm-plex-sans-latin.woff2',
  './fonts/ibm-plex-mono-latin-400.woff2',
  './fonts/ibm-plex-mono-latin-500.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/favicon-16.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only handle same-origin requests; let the browser fetch CDN resources directly.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  const isFont = url.pathname.endsWith('.woff2');
  event.respondWith(
    caches.match(request).then((cached) => {
      const refresh = () => fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
      if (cached) {
        if (!isFont) refresh().catch(() => {});
        return cached;
      }
      return refresh();
    })
  );
});
