'use strict';

/*
 * Planetary Gun Defence, service worker.
 *
 * Serves the game offline and keeps installed devices up to date.
 * Security rules:
 *  - Same-origin requests only; cross-origin and non-GET requests fall through untouched.
 *  - The precache list is fixed; arbitrary URLs are never stored during install.
 *  - Runtime caching stores only successful same-origin responses.
 *  - HTML navigations are network-first so a deployed update always wins over cache;
 *    versioned static assets are immutable (URL contains the version tag), so they are cache-first.
 */

const CACHE_VERSION = 'planetary-gun-defence-20261222-v164';
const VERSION_TAG = 'v=20261222-v164';

const PRECACHE_URLS = [
  './',
  `./index.html?${VERSION_TAG}`,
  `./styles.css?${VERSION_TAG}`,
  `./game.js?${VERSION_TAG}`,
  `./supabase-config.js?${VERSION_TAG}`,
  `./cloud.js?${VERSION_TAG}`,
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './icon.png',
  './space-background.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  // HTML pages: network first so new deploys always arrive; fall back to cache offline.
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok && response.type === 'basic') {
            try {
              const cache = await caches.open(CACHE_VERSION);
              await cache.put(request, response.clone());
            } catch {
              // The network response is still usable if a cache write fails.
            }
          }
          return response;
        } catch {
          return (
            (await caches.match(request)) ||
            (await caches.match(`./index.html?${VERSION_TAG}`)) ||
            Response.error()
          );
        }
      })()
    );
    return;
  }

  // Versioned static assets: cache first.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        try {
          const cache = await caches.open(CACHE_VERSION);
          await cache.put(request, response.clone());
        } catch {
          // Ignore storage quota/private-mode failures; the response is still valid.
        }
      }
      return response;
    })()
  );
});
