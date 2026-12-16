'use strict';

/*
 * Last Line — Base Defense, service worker.
 *
 * Serves the game offline and keeps installed devices up to date.
 * Security rules:
 *  - Same-origin requests only; cross-origin and non-GET requests fall through untouched.
 *  - The precache list is fixed; arbitrary URLs are never stored during install.
 *  - Runtime caching stores only successful same-origin responses.
 *  - HTML navigations are network-first so a deployed update always wins over cache;
 *    versioned static assets are immutable (URL contains the version tag), so they are cache-first.
 */

const CACHE_VERSION = 'last-line-20261216-elements';
const VERSION_TAG = 'v=20261216-elements';

const PRECACHE_URLS = [
  './',
  `./index.html?${VERSION_TAG}`,
  `./styles.css?${VERSION_TAG}`,
  `./game.js?${VERSION_TAG}`,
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
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match(`./index.html?${VERSION_TAG}`))
        )
    );
    return;
  }

  // Versioned static assets: cache first.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
