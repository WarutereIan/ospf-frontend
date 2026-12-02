/**
 * Service Worker for Web Push Notifications
 * 
 * Handles:
 * - Offline support: app shell + hashed /assets cached, offline page fallback
 * - Push notification events
 * - Notification click events
 */

const CACHE_NAME = 'ofsp-push-v1';
const STATIC_CACHE_NAME = 'ofsp-static-v2';
// Offline support (app shell + hashed build assets). Bump the version to drop old caches.
const SHELL_CACHE = 'ofsp-shell-v2';
const ASSET_CACHE = 'ofsp-assets-v2';
const KEEP_CACHES = [CACHE_NAME, STATIC_CACHE_NAME, SHELL_CACHE, ASSET_CACHE];
const SHELL_URL = '/';
// The app's index.html, fetched by name: "/" itself is the public landing page
// (vercel.json redirects it), so it must never be stored as the app shell.
const SHELL_SOURCE_URL = '/index.html';
const OFFLINE_URL = '/offline.html';
const OFFLINE_SCRIPT_URL = '/offline.js';
const LANDING_URL = '/landing-page.html';
const STATIC_URLS = [
  '/icon-192x192.png',
  '/badge-72x72.png',
  '/sweet-potato_1.svg',
  '/landing-page.css',
  '/KOICA_official_logo_in_english.png',
  '/concern-logo.png',
  '/County-Government-of-Machakos.webp',
];
const MAX_ASSETS = 200;
const NAVIGATION_TIMEOUT_MS = 6000;

/*
 * Cache keys are plain URLs and every lookup ignores Vary: module scripts and
 * stylesheets are requested with `crossorigin` (CORS mode, may carry Origin),
 * while servers answer with `Vary: Origin`. Matching the stored response
 * strictly made offline reloads miss the cache and render a blank page.
 */
const MATCH = { ignoreVary: true };

function cacheKey(url) {
  const u = new URL(url, self.location.origin);
  return u.origin + u.pathname + u.search;
}

/** Hashed JS/CSS referenced by an HTML document (entry script, modulepreload, stylesheet). */
function assetUrlsIn(text) {
  return Array.from(new Set((text.match(/\/assets\/[^"'\s)?#]+/g) || []).map((u) => cacheKey(u))));
}

/** Fetch and store hashed assets that are not cached yet (plus fonts/images a CSS file references). */
async function cacheAssets(urls) {
  const cache = await caches.open(ASSET_CACHE);
  await Promise.all(
    urls.map(async (url) => {
      try {
        if (await cache.match(url, MATCH)) return;
        const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
        if (!response.ok) return;
        if (url.endsWith('.css')) {
          const nested = assetUrlsIn(await response.clone().text()).filter((u) => u !== url);
          await cache.put(url, response);
          await cacheAssets(nested);
          return;
        }
        await cache.put(url, response);
      } catch {
        /* offline or gone after a deploy: try again next time */
      }
    }),
  );
}

/** Store a fresh index.html and make sure every asset it needs to boot is cached. */
async function storeShell(response) {
  const html = await response.clone().text();
  const shell = await caches.open(SHELL_CACHE);
  await shell.put(SHELL_URL, response);
  await cacheAssets(assetUrlsIn(html));
  trimAssets();
}

/** Cache index.html and the hashed JS/CSS it references, so the app opens offline. */
async function precacheShell() {
  try {
    const response = await fetch(SHELL_SOURCE_URL, { cache: 'reload' });
    if (response.ok && !response.redirected) await storeShell(response);
  } catch (err) {
    console.warn('[Service Worker] Shell precache failed:', err);
  }
  const shell = await caches.open(SHELL_CACHE);
  for (const url of [OFFLINE_URL, OFFLINE_SCRIPT_URL]) {
    try {
      await shell.add(new Request(url, { cache: 'reload' }));
    } catch {
      /* offline.html exists only in production builds */
    }
  }
}

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE_NAME).then((cache) =>
        Promise.all(STATIC_URLS.map((url) => cache.add(url).catch(() => undefined))),
      ),
      precacheShell(),
    ])
  );
  // Activate immediately
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (!KEEP_CACHES.includes(cacheName)) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  // Take control of all clients immediately
  return self.clients.claim();
});

/** Keep the asset cache bounded (old hashed files pile up across deploys); never drop the shell's files. */
async function trimAssets() {
  const cache = await caches.open(ASSET_CACHE);
  const keys = await cache.keys();
  const excess = keys.length - MAX_ASSETS;
  if (excess <= 0) return;
  const shellResponse = await (await caches.open(SHELL_CACHE)).match(SHELL_URL);
  const keep = new Set(shellResponse ? assetUrlsIn(await shellResponse.text()) : []);
  let removed = 0;
  for (const key of keys) {
    if (removed >= excess) break;
    if (keep.has(cacheKey(key.url))) continue;
    await cache.delete(key, MATCH);
    removed++;
  }
}

/** Hashed files never change: cache first (by URL, whatever the request mode), fill the cache on a miss. */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = cacheKey(request.url);
  const cached = await cache.match(key, MATCH);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && (response.type === 'basic' || response.type === 'cors')) {
    await cache.put(key, response.clone());
    if (cacheName === ASSET_CACHE) trimAssets();
  }
  return response;
}

/** Small files that may change (offline page): network first, cached copy when offline. */
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const key = cacheKey(request.url);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(key, MATCH);
    if (cached) return cached;
    throw err;
  }
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

/** True when every hashed file the cached shell needs to start is in the cache. */
async function shellCanBoot(cachedShell) {
  const urls = assetUrlsIn(await cachedShell.clone().text()).filter((u) => /\.(js|css)$/.test(u));
  if (urls.length === 0) return false;
  const cache = await caches.open(ASSET_CACHE);
  const found = await Promise.all(urls.map((u) => cache.match(u, MATCH)));
  return found.every(Boolean);
}

async function offlineResponse() {
  const shell = await caches.open(SHELL_CACHE);
  const offline = await shell.match(OFFLINE_URL, MATCH);
  return offline || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
}

/**
 * Page loads: network first (fresh index.html after a deploy), falling back to
 * the cached shell when offline or on a very slow connection — but only if all
 * of its files are cached; otherwise the offline page (it reloads by itself
 * when the network is back), never a blank screen. The landing page falls back
 * only to itself or offline.html.
 */
async function handleNavigation(event) {
  const { request } = event;
  const url = new URL(request.url);
  // "/" is the public landing page: serve it directly (no app download, no redirect).
  const isLanding = url.pathname === LANDING_URL || url.pathname === '/';
  const shell = await caches.open(SHELL_CACHE);
  const cachedShell = await shell.match(isLanding ? LANDING_URL : SHELL_URL, MATCH);
  try {
    const network = fetch(url.pathname === '/' ? LANDING_URL : request);
    const response = await (cachedShell ? Promise.race([network, timeout(NAVIGATION_TIMEOUT_MS)]) : network);
    const type = response.headers.get('content-type') || '';
    if (response.ok && type.includes('text/html')) {
      if (isLanding) event.waitUntil(shell.put(LANDING_URL, response.clone()));
      else event.waitUntil(storeShell(response.clone()).catch(() => undefined));
    }
    return response;
  } catch {
    if (cachedShell && (isLanding || (await shellCanBoot(cachedShell)))) return cachedShell;
    return offlineResponse();
  }
}

// Fetch event - offline support for same-origin GET requests only (API calls are untouched).
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/service-worker.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }
  if (url.pathname === OFFLINE_SCRIPT_URL || url.pathname === OFFLINE_URL || url.pathname === '/landing-page.css') {
    event.respondWith(networkFirst(request, url.pathname === '/landing-page.css' ? STATIC_CACHE_NAME : SHELL_CACHE));
    return;
  }
  if (STATIC_URLS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE_NAME));
  }
});

// Push event - handle incoming push notifications
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push notification received');

  let notificationData = {
    title: 'New Notification',
    body: 'You have a new notification',
    icon: '/icon-192x192.png',
    badge: '/badge-72x72.png',
    data: {},
  };

  // Parse push data
  if (event.data) {
    try {
      const data = event.data.json();
      notificationData = {
        title: data.title || notificationData.title,
        body: data.body || data.message || notificationData.body,
        icon: data.icon || notificationData.icon,
        badge: data.badge || notificationData.badge,
        image: data.image,
        data: data.data || {},
        actions: data.actions || [],
        requireInteraction: data.requireInteraction || false,
        silent: data.silent || false,
        tag: data.tag || 'default',
        timestamp: Date.now(),
      };
    } catch (error) {
      console.error('[Service Worker] Error parsing push data:', error);
      // Use default notification data
    }
  }

  // Show notification
  event.waitUntil(
    self.registration.showNotification(notificationData.title, {
      body: notificationData.body,
      icon: notificationData.icon,
      badge: notificationData.badge,
      image: notificationData.image,
      data: notificationData.data,
      actions: notificationData.actions,
      requireInteraction: notificationData.requireInteraction,
      silent: notificationData.silent,
      tag: notificationData.tag,
      timestamp: notificationData.timestamp,
      vibrate: [200, 100, 200], // Vibration pattern for mobile devices
    })
  );
});

// Notification click event - handle user interaction with notifications
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification clicked:', event.notification.tag);

  event.notification.close();

  const notificationData = event.notification.data || {};
  const action = event.action;

  // Handle action buttons
  if (action === 'view' && notificationData.url) {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        // Check if there's already a window open with this URL
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if (client.url === notificationData.url && 'focus' in client) {
            return client.focus();
          }
        }
        // If no window is open, open a new one
        if (clients.openWindow) {
          return clients.openWindow(notificationData.url);
        }
      })
    );
    return;
  }

  // Default: open the app or navigate to the URL
  const urlToOpen = notificationData.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Check if there's already a window open
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          // If there's an open window, focus it and navigate to the URL
          if (notificationData.url) {
            return client.navigate(notificationData.url).then(() => client.focus());
          }
          return client.focus();
        }
      }
      // If no window is open, open a new one
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Notification close event (optional - for analytics)
self.addEventListener('notificationclose', (event) => {
  console.log('[Service Worker] Notification closed:', event.notification.tag);
  // Could send analytics event here
});

// Message event - handle messages from the main thread
self.addEventListener('message', (event) => {
  console.log('[Service Worker] Message received:', event.data);

  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  // The page lists the hashed files it loaded before this worker controlled it
  // (the current page's lazy chunks), so they are available offline too.
  if (event.data && event.data.type === 'CACHE_ASSETS' && Array.isArray(event.data.urls)) {
    const urls = event.data.urls
      .filter((u) => typeof u === 'string')
      .map((u) => new URL(u, self.location.origin))
      .filter((u) => u.origin === self.location.origin && u.pathname.startsWith('/assets/'))
      .map((u) => cacheKey(u.href));
    event.waitUntil(cacheAssets(urls));
  }
});
