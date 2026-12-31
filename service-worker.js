const CACHE_NAME = 'st-charbel-pwa-v6';
const OFFLINE_URL = '/';  // Not /index.html: that answer was redirected, and browsers refuse it for a page.
const PRECACHE_URLS = [
  '/styles.css?v=20261230-4',
  '/menu-words.js?v=20261230-4',
  '/letters-globe.js?v=20261230-4', // Letters that were saved with the version before ask for this one.
  '/media/fonts/cormorant-garamond-latin-v1.woff2',
  '/media/fonts/manrope-latin-v1.woff2',
  '/manifest.webmanifest',
  '/pwa/icon-192-v2.png',
  '/pwa/icon-512-v2.png',
  '/pwa/apple-touch-icon.png'
];

// The reviewed headers use several older addresses for the same files.
// Give those exact requests a fresh network and offline address together.
// Leave other query strings alone, including versions from a later release.
const sharedCode = new Map([
  ['/app.js', ['']],
  ['/media-motion.js', ['']],
  ['/scene-clock.js', ['']],
  ['/menu-words.js', ['']],
  ['/angel-start.js', ['']],
  ['/angel-scene.js', ['']],
  ['/translate.js', ['20260922-1', '20261002-share-2']],
  ['/nav.js', ['20260922-1', '20261002-share-2']],
  ['/letters-globe.js', ['2']],
  ['/home.css', ['20261003-1']],
  ['/styles.css', ['20260922-1', '20260923-1', '20260925-1', '20261002-share-2', '20261002-locale-exact-1',
    '20261003-1', '20261008-1', '20261013-art-1', '20261013-face-crop-1', '20261013-movie-1', '20261209-heading']]
]);
const codeAddress = url => {
  if (url.pathname === '/vigil.js' && /^\?v=[12]$/.test(url.search)) return url.origin + '/vigil.js?v=3';
  if (url.pathname === '/vigil.css' && url.search === '?v=1') return url.origin + '/vigil.css?v=2';
  const versions = sharedCode.get(url.pathname);
  return versions && (url.search === '?v=20261230-1' || versions.some(v => url.search === (v ? '?v=' + v : '')))
    ? url.origin + url.pathname + '?v=20261230-4' : url.href;
};

// The styles and scripts of the homepage are read from the homepage. A list by hand named an older version of them, and without
// a network the homepage came as a bare list of links.
const saveHomepage = async cache => {
  const home = await fetch(OFFLINE_URL);
  if (!home.ok || home.redirected) throw new Error(OFFLINE_URL);
  const page = await home.clone().text();
  const names = [...page.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)].map(found => new URL(found[1], self.location.origin + OFFLINE_URL));
  // One failed file must leave the earlier worker and its complete set in charge.
  const assets = names.filter(name => name.origin === self.location.origin).map(codeAddress);
  await cache.addAll([...new Set([...PRECACHE_URLS.map(path => self.location.origin + path), ...assets])]);
  await cache.put(OFFLINE_URL, home);
};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(saveHomepage).then(() => self.skipWaiting())
  );
});

// The Cache API keeps complete addresses. Skip mail links and the private
// routes covered by the server's no-store rule, including localized forms.
const privateAddress = url => {
  const hash = new URLSearchParams(url.hash.slice(1));
  if (['token', 'token_hash', 'access_token', 'refresh_token'].some(key => url.searchParams.has(key) || hash.has(key))) return true;
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return true; }
  return /\/(?:account|submit-testimony|testimony-review|feedback|feedback-review|daily-prayer|daily-prayer-admin|daily-prayer-result|404)(?:\.html)?\/?$/i.test(path);
};

// Copies from before the stop button move without asking whether the reader wants it. They are not kept: without a network such a
// scene stands still until its new script has come once. From these versions on the scripts ask; later ones stay as well.
const asking = { 'art-gallery': '20261230-1', store: '20261231-2', store3d: '6', 'store-rail': '5' };
const deaf = url => {
  const script = /^\/(letters-globe|media-motion|angel-(?:start|scene)|art-gallery|store(?:3d|-rail)?)\.js$/.exec(url.pathname);
  return !!script && (url.searchParams.get('v') || '').localeCompare(asking[script[1]] || '20261230-4', 'en', { numeric: true }) < 0;
};

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const older = (await caches.keys()).filter(key => key.startsWith('st-charbel-pwa-') && key !== CACHE_NAME);
    await Promise.all(older.map(key => caches.delete(key)));
    const cache = await caches.open(CACHE_NAME);
    const stale = (await cache.keys()).filter(req => { const url = new URL(req.url); return privateAddress(url) || deaf(url); });
    await Promise.all(stale.map(req => cache.delete(req)));
    await self.clients.claim();
  })());
});

// The browser's HTTP cache and the worker's offline copies are independent.
const remember = (event, response, req = event.request) => {
  const discard = /(?:^|,)\s*no-store\s*(?:,|$)/i.test(response.headers.get('Cache-Control') || '') ||
    (response.url && privateAddress(new URL(response.url)));
  if (discard || (response.ok && response.status !== 206)) {
    const copy = discard ? null : response.clone();
    event.waitUntil(caches.open(CACHE_NAME).then(cache => copy ? cache.put(req, copy) : cache.delete(req)).catch(() => {}));
  }
  return response;
};

// The delivery network sends scripts and styles whole, about 190 KB on every page, even when the browser
// only asks whether they have changed (measured on the live site, 27 December 2026). HEAD names the version
// (ETag) without the file. A copy is used only if the server names the same version at this moment, so a new
// page never gets an old style. Without a copy, a version or a network this gives null.
const saved = async (req, options) => (await caches.open(CACHE_NAME)).match(req, options);
const currentCopy = async req => {
  const copy = await saved(req) || await fetch(req.url, { cache: 'only-if-cached', mode: 'same-origin' });
  const version = copy.ok && copy.headers.get('etag');
  if (!version) return null;
  const now = await fetch(req.url, { method: 'HEAD', cache: 'no-store' });
  return now.ok && now.headers.get('etag') === version ? copy : null;
};

// Without a network the saved page is shown, also if its address has other words behind the question mark: the installed app opens
// /?source=pwa. A page that was never open gets the message of the browser, at its own address: a reload brings it when the network
// is back. The homepage in its place took the address away and said nothing about the network.
const savedPage = async req => await saved(req) || await saved(req, { ignoreSearch: true }) || Response.error();

// Earlier versions copied private URLs or could erase a newer draft. Never
// revive those versions on a failed request. Current letter editors can
// still open offline at their own versioned addresses.
const offlineAsset = async (req, url) => {
  const legacyLetter = (url.pathname === '/submit-testimony.js' || url.pathname === '/home-letter.js') &&
    !['20261228-1', '20261228-2'].includes(url.searchParams.get('v'));
  if (url.pathname === '/analytics-init.js' || url.pathname === '/feedback.js' || legacyLetter) {
    return new Response('', { headers: { 'Content-Type': 'application/javascript' } });
  }
  return await saved(req) || (url.href !== req.url && await saved(url.href)) || Response.error();
};

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.cache === 'no-store' || privateAddress(url)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(response => remember(event, response))
        .catch(() => savedPage(req))
    );
    return;
  }

  const isVersionSensitiveAsset =
    req.destination === 'script' ||
    req.destination === 'style' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json') ||
    !/\.\w+$/.test(url.pathname); // A page that a script reads: the last page of a book asks the shelf for the next one.

  if (isVersionSensitiveAsset) {
    const isCode = url.pathname.endsWith('.js') || url.pathname.endsWith('.css');
    const address = isCode ? codeAddress(url) : req.url;
    const asset = address === req.url ? req : new Request(address, req);
    event.respondWith(
      (isCode ? currentCopy(asset).catch(() => null) : Promise.resolve(null))
        .then(copy => copy || fetch(asset))
        .then(response => remember(event, response, asset))
        .catch(() => offlineAsset(asset, url))
    );
    return;
  }

  event.respondWith(
    saved(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(response => remember(event, response));
    })
  );
});
