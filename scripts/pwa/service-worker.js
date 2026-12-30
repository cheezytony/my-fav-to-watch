/* eslint-disable no-restricted-globals */
// The web app's service worker. scripts/pwa/build-service-worker.mjs copies this to dist/sw.js after
// `expo export`, filling in the build's version and the files to keep offline.
//
// - Pages (navigations) go to the network first, so a new deploy shows up on the next launch. Offline, or when
//   the network takes longer than NAVIGATION_TIMEOUT_MS, the saved copy of the app opens instead.
// - Bundles, assets and icons come from the saved copy. Their names change with their contents, so a saved one
//   is never out of date.
// - API calls go to another host and are left alone. Offline, the app shows its saved TanStack Query data.
// - Google Fonts are kept in a cache of their own so the app looks right offline.

const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;

const SHELL_PREFIX = 'my-fav-to-watch-shell-';
const SHELL_CACHE = `${SHELL_PREFIX}${VERSION}`;
const FONT_CACHE = 'my-fav-to-watch-fonts';
const SHELL_URL = '/';
const NAVIGATION_TIMEOUT_MS = 4000;
// The newest app shell plus the one before it, so a tab still running the old bundle can load its lazy chunks.
const SHELLS_TO_KEEP = 2;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);

      await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // caches.keys() lists caches in the order they were made, so the newest older shell is last.
      const names = await caches.keys();
      const shells = names.filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE);
      const stale = shells.slice(0, Math.max(0, shells.length - (SHELLS_TO_KEEP - 1)));

      await Promise.all(stale.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

const withTimeout = (promise, ms) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

const openPage = async (request) => {
  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(SHELL_CACHE);

      await cache.put(SHELL_URL, response.clone());
    }

    return response;
  });

  try {
    return await withTimeout(network, NAVIGATION_TIMEOUT_MS);
  } catch {
    const saved = await caches.match(SHELL_URL, { cacheName: SHELL_CACHE });

    return saved ?? (await caches.match(SHELL_URL)) ?? network;
  }
};

const savedFirst = async (request) => {
  // This build's copy first: files without a hash in their name (the manifest, icons) can differ between builds.
  const saved =
    (await caches.match(request, { cacheName: SHELL_CACHE, ignoreSearch: true })) ??
    (await caches.match(request, { ignoreSearch: true }));

  if (saved) {
    return saved;
  }

  const response = await fetch(request);

  if (response.ok) {
    const cache = await caches.open(SHELL_CACHE);

    await cache.put(request, response.clone());
  }

  return response;
};

const fontStylesheet = async (event) => {
  const cache = await caches.open(FONT_CACHE);
  const saved = await cache.match(event.request);
  const network = fetch(event.request)
    .then(async (response) => {
      if (response.ok || response.type === 'opaque') {
        await cache.put(event.request, response.clone());
      }

      return response;
    })
    .catch(() => saved);

  if (saved) {
    event.waitUntil(network);

    return saved;
  }

  return network;
};

const fontFile = async (request) => {
  const cache = await caches.open(FONT_CACHE);
  const saved = await cache.match(request);

  if (saved) {
    return saved;
  }

  const response = await fetch(request);

  if (response.ok) {
    await cache.put(request, response.clone());
  }

  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(openPage(request));

      return;
    }

    if (url.pathname !== '/sw.js') {
      event.respondWith(savedFirst(request));
    }

    return;
  }

  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(fontStylesheet(event));

    return;
  }

  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(fontFile(request));
  }
});

// Web push: "did you watch it?" asks from the API when a scheduled watch ends. The message carries a title, a
// body, an app route to open, and a tag, so a second ask about the same watch replaces the first.
const APP_NAME = 'My Fav to Watch';

/** Only routes inside the app open from a notification. */
const safeRoute = (route) => (typeof route === 'string' && route.startsWith('/') && !route.startsWith('//') ? route : '/');

self.addEventListener('push', (event) => {
  let message = {};

  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data ? event.data.text() : '' };
  }

  const title = typeof message.title === 'string' && message.title ? message.title : APP_NAME;

  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof message.body === 'string' ? message.body : '',
      tag: typeof message.tag === 'string' ? message.tag : undefined,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: safeRoute(message.url) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const target = new URL(safeRoute(event.notification.data && event.notification.data.url), self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);

      if (open) {
        await open.focus();

        if ('navigate' in open) {
          await open.navigate(target);
        }

        return;
      }

      await self.clients.openWindow(target);
    })(),
  );
});
