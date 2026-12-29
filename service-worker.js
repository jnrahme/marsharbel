// The privacy inventory reads the full storage name directly from this file.
const CACHE_NAME = 'st-charbel-pwa-v7';
const CACHE_PREFIX = CACHE_NAME.replace(/-v\d+$/, '-');
const OFFLINE_URL = '/';
const PRECACHE_URLS = [
  '/styles.css?v=20260922-1',
  '/menu-words.js',
  '/media/fonts/cormorant-garamond-latin-v1.woff2',
  '/media/fonts/manrope-latin-v1.woff2',
  '/manifest.webmanifest',
  '/pwa/icon-192-v2.png',
  '/pwa/icon-512-v2.png',
  '/pwa/apple-touch-icon.png'
];

// Cache Storage does not enforce HTTP cache directives. Keep private pages,
// signed requests and arbitrary query strings out of both reads and writes.
const privatePage = /\/(?:account|submit-testimony|testimony-review|feedback|feedback-review|daily-prayer|daily-prayer-admin|daily-prayer-result|404)(?:\.html)?\/?$/i;
const publicURL = url => {
  if (url.origin !== self.location.origin || url.hash || (url.search && !/^\?v=[\w.-]+$/.test(url.search))) return false;
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return false; }
  return !privatePage.test(path) && !/\.php(?:\/|$)/i.test(path);
};
const publicRequest = req => req.method === 'GET' && req.cache !== 'no-store' &&
  !req.headers.has('authorization') && !req.headers.has('range');

// Older scripts exposed personal addresses or could overwrite a newer draft.
// Only the current letter editors are safe to reuse during a connection failure.
const unsafeOfflineScript = url => {
  const legacyLetter = (url.pathname === '/submit-testimony.js' || url.pathname === '/home-letter.js') &&
    !['20261228-1', '20261228-2'].includes(url.searchParams.get('v'));
  return url.pathname === '/analytics-init.js' || url.pathname === '/feedback.js' || legacyLetter;
};

const isCode = url => /\.(?:js|mjs|css)$/i.test(url.pathname);
const isPage = url => /\.html$/i.test(url.pathname) || !/\.\w+$/.test(url.pathname);
const isPublic = response => response.status === 200 && !response.redirected &&
  !/(?:^|,)\s*(?:private|no-store)\b/i.test(response.headers.get('cache-control') || '');

const rightType = (url, response) => {
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (isPage(url)) return type === 'text/html';
  if (isCode(url)) {
    if (/\.css$/i.test(url.pathname)) return type === 'text/css';
    // Hostinger sends this legacy JavaScript type on both GET and HEAD.
    return type === 'application/x-javascript' || /^(?:text|application)\/(?:java|ecma)script$/.test(type);
  }
  if (/\.(?:json|webmanifest)$/i.test(url.pathname)) return /^application\/(?:manifest\+)?json$/.test(type);
  return !!type && type !== 'text/html' && type !== 'application/xhtml+xml';
};

// A challenge can answer 200 with HTML. Only the site's own document may
// replace a saved page. This checks the identity of the page, not its wording.
const isSitePage = (html, url) => {
  const link = html.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["']/i);
  return link && link[1] === 'https://marsharbel.com' + url.pathname;
};

const saveHomepage = async () => {
  const home = new URL(OFFLINE_URL, self.location.origin);
  const response = await fetch(home);
  if (!isPublic(response) || !rightType(home, response)) throw new Error('PWA_HOME_UNAVAILABLE');
  const html = await response.clone().text();
  if (!isSitePage(html, home)) throw new Error('PWA_HOME_MISMATCH');
  const cache = await caches.open(CACHE_NAME);
  await cache.put(OFFLINE_URL, response);

  // Read the list from this release. Stop on a block instead of starting a
  // parallel batch of requests or activating a cache full of challenge pages.
  const names = new Set(PRECACHE_URLS.map(path => new URL(path, home).href));
  for (const match of html.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)) {
    const url = new URL(match[1], home);
    if (publicURL(url)) names.add(url.href);
  }
  for (const name of names) {
    const asset = await fetch(name);
    if (!isPublic(asset) || !rightType(new URL(name), asset)) throw new Error('PWA_ASSET_UNAVAILABLE');
    await cache.put(name, asset);
  }
};

self.addEventListener('install', event => {
  event.waitUntil(saveHomepage().then(() => self.skipWaiting()));
});

// Keep existing public reading through the v6 upgrade. Recheck the old entries
// locally, one at a time, without fetching them or overwriting new install files.
const keepPublicReading = async (previous, current) => {
  for (const req of await previous.keys()) {
    const url = new URL(req.url);
    if (!publicRequest(req) || !publicURL(url) || unsafeOfflineScript(url) || await current.match(req)) continue;
    const response = await previous.match(req);
    if (!response || !isPublic(response) || !rightType(url, response)) continue;
    if (response.url && !publicURL(new URL(response.url))) continue;
    await savePublic(current, req, url, response);
  }
};

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const current = await caches.open(CACHE_NAME);
    for (const req of await current.keys()) {
      if (!publicRequest(req) || !publicURL(new URL(req.url))) await current.delete(req);
    }
    for (const key of await caches.keys()) {
      if (!key.startsWith(CACHE_PREFIX) || key === CACHE_NAME) continue;
      if (key === CACHE_PREFIX + 'v6') {
        // Running out of cache space must not retain private links or block activation.
        await keepPublicReading(await caches.open(key), current).catch(() => {});
      }
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// The CDN sends scripts and styles whole even for conditional GETs. Reuse a
// copy only when the server confirms its ETag. A refusal must not trigger a GET.
const currentCopy = async (req, url, saved) => {
  const copy = saved || await fetch(req.url, { cache: 'only-if-cached', mode: 'same-origin' });
  if (!isPublic(copy) || !rightType(url, copy)) return null;
  const version = copy.headers.get('etag');
  if (!version) return null;
  const now = await fetch(req.url, { method: 'HEAD', cache: 'no-store' });
  if (now.status === 403 || now.status === 429 || now.status >= 500) return now;
  if (now.ok && !rightType(url, now)) return Response.error();
  return isPublic(now) && now.headers.get('etag') === version ? copy : null;
};

const savePublic = async (cache, req, url, response) => {
  if (isPage(url) && !isSitePage(await response.clone().text(), url)) return;
  if (!isPublic(response)) return cache.delete(req);
  await cache.put(req, response);
};

const serve = async (event, url, start) => {
  const req = event.request;
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  if (!cache) return fetch(req);
  const saved = await cache.match(start ? OFFLINE_URL : req).catch(() => null);
  const networkFirst = req.mode === 'navigate' || req.destination === 'script' || req.destination === 'style' ||
    isCode(url) || isPage(url) || /\.(?:json|webmanifest)$/i.test(url.pathname);
  if (saved && !networkFirst) return saved;

  let response;
  try {
    const copy = isCode(url) ? await currentCopy(req, url, saved).catch(() => null) : null;
    if (copy && (saved || !copy.ok)) return copy;
    response = copy || await fetch(req);
  } catch {
    if (unsafeOfflineScript(url)) return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
    return saved || Response.error();
  }
  if (!start && response.status === 200 && !response.redirected && rightType(url, response)) {
    // A full or unavailable cache must not turn a successful visit into an error.
    event.waitUntil(savePublic(cache, req, url, response.clone()).catch(() => {}));
  }
  return response;
};

self.addEventListener('fetch', event => {
  const req = event.request;
  if (!publicRequest(req)) return;
  const url = new URL(req.url);
  const start = req.mode === 'navigate' && url.href === self.location.origin + '/?source=pwa';
  if (!start && !publicURL(url)) return;
  event.respondWith(serve(event, url, start));
});
