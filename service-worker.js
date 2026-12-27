const CACHE_NAME = 'st-charbel-pwa-v6';
const OFFLINE_URL = '/';  // Not /index.html: that answer was redirected, and browsers refuse it for a page.
const PRECACHE_URLS = [
  '/',
  '/styles.css?v=20260922-1',
  '/menu-words.js',
  '/media/fonts/cormorant-garamond-latin-v1.woff2',
  '/media/fonts/manrope-latin-v1.woff2',
  '/manifest.webmanifest',
  '/pwa/icon-192-v2.png',
  '/pwa/icon-512-v2.png',
  '/pwa/apple-touch-icon.png'
];

// The styles and scripts of the homepage are read from the homepage. A list by hand named an older version of them, and without
// a network the homepage came as a bare list of links.
const saveHomepage = async cache => {
  const page = await (await cache.match(OFFLINE_URL)).text();
  const names = [...page.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)].map(found => new URL(found[1], self.location.origin + OFFLINE_URL));
  await Promise.all(names.filter(name => name.origin === self.location.origin).map(name => cache.add(name.href).catch(() => {})));
};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS).then(() => saveHomepage(cache))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

// The delivery network sends scripts and styles whole, about 190 KB on every page, even when the browser
// only asks whether they have changed (measured on the live site, 27 December 2026). HEAD names the version
// (ETag) without the file. A copy is used only if the server names the same version at this moment, so a new
// page never gets an old style. Without a copy, a version or a network this gives null.
const currentCopy = async req => {
  const copy = await caches.match(req) || await fetch(req.url, { cache: 'only-if-cached', mode: 'same-origin' });
  const version = copy.ok && copy.headers.get('etag');
  if (!version) return null;
  const now = await fetch(req.url, { method: 'HEAD', cache: 'no-store' });
  return now.ok && now.headers.get('etag') === version ? copy : null;
};

// No network and no copy of the page: the visitor is sent to the homepage of the language, if it has been open before. Its words
// at another address would lose their styles and pictures, which it names from its own place. Without a copy of it the browser
// says itself that there is no connection.
const homeWithoutNetwork = async url => {
  const language = (url.pathname.match(/^\/(ar|fr|es|pt|it|de|pl|ru|hi|th|zh-Hans)(?=\/|$)/) || [])[1];
  const home = language ? `/${language}/` : OFFLINE_URL;
  return url.pathname !== home && await caches.match(home) ? Response.redirect(home) : Response.error();
};

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
          return response;
        })
        .catch(() => caches.match(req).then(cached => cached || homeWithoutNetwork(url)))
    );
    return;
  }

  const isVersionSensitiveAsset =
    req.destination === 'script' ||
    req.destination === 'style' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json');

  if (isVersionSensitiveAsset) {
    const isCode = url.pathname.endsWith('.js') || url.pathname.endsWith('.css');
    event.respondWith(
      (isCode ? currentCopy(req).catch(() => null) : Promise.resolve(null))
        .then(copy => copy || fetch(req))
        .then(response => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
          }
          return response;
        })
        .catch(() => caches.match(req).then(cached => cached || Response.error())) // The homepage is no script and no style.
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(response => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
        }
        return response;
      });
    })
  );
});
