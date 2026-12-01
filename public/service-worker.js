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
const SHELL_CACHE = 'ofsp-shell-v1';
const ASSET_CACHE = 'ofsp-assets-v1';
const KEEP_CACHES = [CACHE_NAME, STATIC_CACHE_NAME, SHELL_CACHE, ASSET_CACHE];
const SHELL_URL = '/';
const OFFLINE_URL = '/offline.html';
const LANDING_URL = '/landing-page.html';
const MAX_ASSETS = 160;
const NAVIGATION_TIMEOUT_MS = 6000;

/** Cache index.html and the hashed JS/CSS it references, so the app opens offline. */
async function precacheShell() {
  const shell = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(SHELL_URL, { cache: 'reload' });
    if (!response.ok) return;
    const html = await response.clone().text();
    await shell.put(SHELL_URL, response);
    const assetUrls = Array.from(new Set(html.match(/\/assets\/[^"'\s)]+/g) || []));
    const assets = await caches.open(ASSET_CACHE);
    await Promise.all(assetUrls.map((url) => assets.add(url).catch(() => undefined)));
  } catch (err) {
    console.warn('[Service Worker] Shell precache failed:', err);
  }
  try {
    await shell.add(new Request(OFFLINE_URL, { cache: 'reload' }));
  } catch {
    /* offline.html exists only in production builds */
  }
}

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE_NAME).then((cache) =>
        // Notification icons (they exist in /public).
        cache.addAll(['/icon-192x192.png', '/badge-72x72.png', '/sweet-potato_1.svg']).catch((err) => {
          console.warn('[Service Worker] Cache addAll failed:', err);
          // Don't fail installation if cache fails
        })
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

/** Keep the asset cache bounded (old hashed files pile up across deploys). */
async function trimAssets() {
  const cache = await caches.open(ASSET_CACHE);
  const keys = await cache.keys();
  const excess = keys.length - MAX_ASSETS;
  for (let i = 0; i < excess; i++) await cache.delete(keys[i]);
}

/** Hashed files never change: cache first, fill the cache on a miss. */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    await cache.put(request, response.clone());
    if (cacheName === ASSET_CACHE) trimAssets();
  }
  return response;
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

/**
 * Page loads: network first (fresh index.html after a deploy), falling back to
 * the cached shell when offline or on a very slow connection, and finally to
 * the offline page. The landing page falls back only to itself or offline.html.
 */
async function handleNavigation(request) {
  const url = new URL(request.url);
  const isLanding = url.pathname === LANDING_URL;
  const shell = await caches.open(SHELL_CACHE);
  const cachedShell = isLanding ? await shell.match(LANDING_URL) : await shell.match(SHELL_URL);
  try {
    const network = fetch(request);
    const response = await (cachedShell ? Promise.race([network, timeout(NAVIGATION_TIMEOUT_MS)]) : network);
    const type = response.headers.get('content-type') || '';
    if (response.ok && type.includes('text/html')) {
      shell.put(isLanding ? LANDING_URL : SHELL_URL, response.clone());
    }
    return response;
  } catch {
    if (cachedShell) return cachedShell;
    const offline = await shell.match(OFFLINE_URL);
    return offline || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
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
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }
  if (['/icon-192x192.png', '/badge-72x72.png', '/sweet-potato_1.svg'].includes(url.pathname)) {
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
});
