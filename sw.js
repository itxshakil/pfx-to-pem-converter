const DEBUG = false;

const APP_CACHE = 'v-0.7.0';
const OFFLINE_URL = '/offline.html';
const HOME_URL = '/';
const SHARE_URL = '/share-target/';

// A file on its way to the converter (shared to the app, or opened while another
// page was showing). Held in memory only, so it is never written to disk, and
// dropped as soon as the converter takes it.
let pendingFile = null;

const STATIC_ASSETS = [
    '/manifest.json',
    OFFLINE_URL,
];

// The converter runs in the browser, so the home page and everything it loads
// are enough to use it with no connection.
const APP_ASSETS = [
    '/css/app.css',
    '/css/custom.css',
    '/js/app.js',
    '/js/pfx-convert.js',
    '/js/cert-details.js',
    '/js/result.js',
    '/js/convert.js',
    '/js/vendor/forge.min.js',
];

const BLOG_CACHE_MAX_AGE = 7 * 24 * 60 * 60; // seconds in 1 week (7 days)

const log = (message, ...optionalParams) => {
    if (DEBUG) {
        console.debug(
            `%c Service Worker %c ${message}`,
            'background: #333; color: #fff; border-radius: 0.1em; padding: 0 0.3em; margin-right: 0.5em;',
            'background: #3498db; color: #fff; border-radius: 0.1em; padding: 0 0.3em;',
            ...optionalParams
        );
    }
};

const logError = (message, ...optionalParams) => {
    if (DEBUG) {
        console.error(
            `%c Service Worker %c ${message}`,
            'background: #f00; color: #fff; border-radius: 0.1em; padding: 0 0.3em; margin-right: 0.5em;',
            'background: #3498db; color: #fff; border-radius: 0.1em; padding: 0 0.3em;',
            ...optionalParams
        );
    }
};

// Cache request function with max entries and max age
const cacheRequest = async (cacheName, request, maxEntries = 50, maxAge = 60 * 60) => {
    if (!('caches' in self) || request.method !== 'GET') return fetch(request);

    try {
        const cache = await caches.open(cacheName);
        const cachedResponse = await cache.match(request);
        if (cachedResponse) {
            const cachedTime = new Date(cachedResponse.headers.get('date')).getTime();
            const isCacheOld = Date.now() - cachedTime > maxAge * 1000;
            if (isCacheOld) {
                await cache.delete(request);
            } else {
                return cachedResponse;
            }
        }

        const response = await fetch(request);
        if (response.ok) {
            const clonedResponse = response.clone();
            log('Caching New Resource', request.url);
            await cache.put(request, clonedResponse);

            const updatedKeys = await cache.keys();
            if (updatedKeys.length >= maxEntries) {
                await cache.delete(updatedKeys[0]);
            }
        }

        return response;
    } catch (error) {
        logError('Error caching request', error);
        return fetch(request); // fall back to network
    }
};

// Asset URLs carry a ?v= stamp only the server knows, so read them off the page.
const cacheConverter = async (cache) => {
    const page = await fetch(HOME_URL, { cache: 'reload' });
    if (!page.ok) throw new Error(`Home page returned ${page.status}`);

    const html = await page.clone().text();
    const assets = [...html.matchAll(/(?:href|src)="(\/(?:css|js)\/[^"]+)"/g)].map((match) => match[1]);
    await cache.addAll([...assets, '/js/vendor/forge.min.js']);
    await cache.put(HOME_URL, page);
};

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(APP_CACHE)
            .then(async (cache) => {
                await cache.addAll(STATIC_ASSETS);
                await cacheConverter(cache);
            })
            .then(() => self.skipWaiting())
            .catch(error => {
                logError('Error during installation', error);
                throw error;
            })
    );
});

self.addEventListener('activate', event => {
    log('Activated');
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key !== APP_CACHE).map((key) => caches.delete(key)));
        await self.clients.claim();
    })());
});

const handleAssetRequest = async (request) => {
    const cache = await caches.open(APP_CACHE);
    try {
        const cachedResponse = await cache.match(request);
        if (cachedResponse) return cachedResponse;

        const response = await fetch(request);
        if (response.ok && request.method === 'GET') {
            log('Caching New Resource', request.url);
            const clonedResponse = response.clone();
            // Drop the copy under the previous ?v= stamp.
            await cache.delete(request, { ignoreSearch: true });
            await cache.put(request, clonedResponse);
        }
        return response;
    } catch (error) {
        logError('Error handling asset request', error);
        // Offline, an asset under another ?v= stamp beats none: the cached page
        // can be older than the copy a blog visit fetched since.
        return (await cache.match(request, { ignoreSearch: true })) || Response.error();
    }
};

// Navigation requests: network-first so users always get fresh server-rendered
// HTML, but fall back to the cached page and finally the offline page when the
// network is unavailable.
const handleNavigationRequest = async (request) => {
    const { pathname } = new URL(request.url);
    const isHome = pathname === HOME_URL || pathname === '/index.php';

    try {
        const response = await fetch(request);
        // Keep the offline copy current. A page showing a form error is not worth keeping.
        if (isHome && response.ok && !response.headers.has('X-No-Offline-Copy')) {
            const cache = await caches.open(APP_CACHE);
            await cache.put(HOME_URL, response.clone());
        }
        return response;
    } catch (error) {
        log('Navigation offline, serving fallback', request.url);
        const cache = await caches.open(APP_CACHE);
        return (await cache.match(isHome ? HOME_URL : request)) || (await cache.match(OFFLINE_URL));
    }
};

const receiveShare = async (request) => {
    try {
        const file = (await request.formData()).get('file');
        pendingFile = file instanceof File ? file : null;
    } catch (error) {
        logError('Could not read the shared file', error);
        pendingFile = null;
    }
    // With no file, the converter page says so and asks for it.
    return Response.redirect('/?shared=1', 303);
};

self.addEventListener('message', event => {
    const { type, file } = event.data || {};
    if (type === 'keep-file') {
        pendingFile = file;
        event.ports[0].postMessage(true);
    } else if (type === 'take-file') {
        event.ports[0].postMessage(pendingFile);
        pendingFile = null;
    }
});

self.addEventListener('fetch', event => {
    const { request } = event;

    // Answered here, so the shared file never leaves the device.
    if (request.method === 'POST' && new URL(request.url).pathname === SHARE_URL) {
        event.respondWith(receiveShare(request));
        return;
    }

    // Only handle same-origin GET requests; let everything else hit the network
    // untouched (POST conversions, cross-origin CDN/analytics, etc.).
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith(handleNavigationRequest(request));
    } else if (STATIC_ASSETS.includes(url.pathname) || APP_ASSETS.includes(url.pathname)) {
        event.respondWith(handleAssetRequest(request));
    } else if (url.pathname.startsWith('/blogs/')) {
        event.respondWith(cacheRequest(APP_CACHE, request, 50, BLOG_CACHE_MAX_AGE));
    }
    // Other GETs fall through to the browser's default network handling.
});
