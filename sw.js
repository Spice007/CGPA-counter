const CACHE_VERSION = 'v12';
const SHELL_CACHE = `spicecgpa-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `spicecgpa-runtime-${CACHE_VERSION}`;

const APP_SHELL_ASSETS = [
    '/',
    '/welcome.html',
    '/index.html',
    '/login.html',
    '/signup.html',
    '/help.html',
    '/reset-password.html',
    '/offline.html',
    '/manifest.json',
    '/src/css/style.css',
    '/src/css/mobile.css',
    '/src/js/app.js',
    '/src/js/auth.js',
    '/src/js/mobile.js',
    '/src/js/pwa.js',
    '/src/img/hero-campus.jpg',
    '/src/icons/icon.svg',
    '/src/icons/logo-lockup.svg',
    '/src/icons/icon-192.png',
    '/src/icons/icon-512.png',
    '/src/icons/icon-maskable-192.png',
    '/src/icons/icon-maskable-512.png',
    '/src/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE).then(async (cache) => {
            await Promise.allSettled(
                APP_SHELL_ASSETS.map((assetUrl) =>
                    cache.add(new Request(assetUrl, { cache: 'reload' }))
                )
            );
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    const validCaches = new Set([SHELL_CACHE, RUNTIME_CACHE]);
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => !validCaches.has(key))
                    .map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

async function networkFirstWithFallback(request, fallbackUrl) {
    const url = new URL(request.url);
    const cacheKey = url.pathname === '/' ? '/index.html' : url.pathname;

    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(cacheKey, networkResponse.clone());
        }
        return networkResponse;
    } catch (err) {
        const cachedExact = await caches.match(request);
        if (cachedExact) return cachedExact;

        const cachedPath = await caches.match(cacheKey);
        if (cachedPath) return cachedPath;

        if (fallbackUrl) {
            const fallbackResponse = await caches.match(fallbackUrl);
            if (fallbackResponse) return fallbackResponse;
        }
        throw err;
    }
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(request);
    const networkPromise = fetch(request)
        .then((response) => {
            if (response && response.ok && response.type === 'basic') {
                cache.put(request, response.clone());
            }
            return response;
        })
        .catch(() => null);

    return cached || (await networkPromise);
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // Never intercept external origins (API server, Google OAuth, CDNs) or API/OAuth callbacks
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api') || url.pathname === '/auth-callback.html') return;

    if (request.mode === 'navigate' || request.destination === 'document') {
        event.respondWith(networkFirstWithFallback(request, '/offline.html'));
        return;
    }

    if (url.pathname.startsWith('/src/icons/')) {
        event.respondWith(staleWhileRevalidate(request));
        return;
    }

    event.respondWith(networkFirstWithFallback(request, null));
});
