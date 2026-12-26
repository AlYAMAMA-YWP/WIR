// Al Sawary WIR & GIS — Governance-Safe Service Worker (Network-First for Data)
const CACHE_NAME = 'swri-wir-shell-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Never intercept cross-origin APIs (GitHub API, Raw GitHub, map tile providers)
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname;
  const isDataOrHtml =
    req.mode === 'navigate' ||
    pathname.endsWith('/database.json') ||
    pathname.endsWith('.geojson') ||
    pathname.endsWith('.html') ||
    pathname === '/WIR' ||
    pathname === '/WIR/';

  if (isDataOrHtml) {
    // Strict Network-First policy: always fetch latest database.json / HTML from server
    const fetchOpts = pathname.endsWith('/database.json') ? { cache: 'no-store' } : undefined;
    event.respondWith(
      fetch(req, fetchOpts)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for versioned Vite assets & static alert audio clips
  if (pathname.includes('/assets/') || pathname.includes('/audio/alerts/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
  }
});
