const { test, expect } = require('@playwright/test');
const { createHash } = require('node:crypto');
const { createServer } = require('node:http');
const { existsSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const isFile = file => existsSync(file) && statSync(file).isFile();

// Like the delivery network of the live site: scripts and styles come whole with 200, whatever the browser asks.
// `sent` lists the files that went out with their bytes, `asked` the questions for a version alone.
function liveLikeServer() {
  const changed = new Map(), sent = [], asked = [], link = { down: false };
  const overrides = new Map(), requests = [], types = { ...TYPES };
  const server = createServer((req, res) => {
    // setOffline does not stop what the service worker itself fetches, so the server has to hang up too.
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (link.down || link.unavailable?.includes(name)) return req.socket.destroy();
    requests.push([req.method, name]);
    if (overrides.has(name)) {
      const { status = 200, type = 'text/html', body = '', cache = 'no-cache' } = overrides.get(name);
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': cache });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (name === '/index.html') { res.writeHead(301, { Location: '/' }); return res.end(); }
    const file = [name, `${name}.html`, path.join(name, 'index.html')].map(p => path.join(ROOT, p)).find(isFile);
    if (!file) { res.writeHead(404); return res.end(); }
    const body = Buffer.concat([readFileSync(file), Buffer.from(changed.get(name) || '')]);
    const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache, must-revalidate',
      ETag: `"${createHash('sha256').update(body).digest('hex').slice(0, 16)};br"`, 'Content-Length': body.length };
    if (/\.(css|js)$/.test(name) && name !== '/service-worker.js') (req.method === 'HEAD' ? asked : sent).push(name);
    if (new URL(req.url, 'http://x').searchParams.has('uncached')) headers['Cache-Control'] = 'private, no-store, max-age=0';
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return { server, changed, sent, asked, link, overrides, requests, types };
}

test.describe('scripts and styles in the service worker', () => {
  let live, base;
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== 'phone', 'the size of the window plays no part');
    live = liveLikeServer();
    await new Promise(ready => live.server.listen(0, '127.0.0.1', ready));
    base = `http://127.0.0.1:${live.server.address().port}`;
  });
  test.afterEach(() => live && new Promise(done => { live.server.closeAllConnections(); live.server.close(done); }));

  const open = async (page, address) => {
    live.sent.length = live.asked.length = 0;
    await page.goto(base + address, { waitUntil: 'load' });
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.waitForLoadState('networkidle');
    return [...live.sent];
  };

  // Cache.match ignores fragments. Inspect the full stored addresses too.
  const savedURLs = page => page.evaluate(async () => {
    const name = (await caches.keys()).find(k => k.startsWith('st-charbel-pwa-'));
    return (await (await caches.open(name)).keys()).map(request => request.url);
  });

  test('the worker never saves personal links, private forms or no-store responses', async ({ page }) => {
    await open(page, '/history');
    const paths = ['/daily-prayer-result?r=confirm-unsub&token=synthetic', '/history?%74oken=other',
      '/ar/submit-testimony', '/daily-prayer-result.html', '/stories?uncached=1',
      '/history?check=fetch#access_token=synthetic'];
    await open(page, paths[0]);
    await open(page, '/history?check=nav#access_token=synthetic');
    for (const address of paths.slice(1)) {
      expect(await page.evaluate(async address => (await fetch(address)).ok, address)).toBe(true);
    }
    await page.waitForLoadState('networkidle');
    const cached = await page.evaluate(async paths => Promise.all(paths.map(async p => !!(await caches.match(p)))), paths);
    expect(cached).toEqual(paths.map(() => false));
    expect((await savedURLs(page)).filter(url => url.includes('?check='))).toEqual([]);
  });

  test('a worker update removes old private links and preserves ordinary offline reading', async ({ page }) => {
    await open(page, '/history');
    await open(page, '/history'); // The first visit installs the worker. The second goes through it.
    expect(await page.evaluate(async () => !!(await caches.match('/history')))).toBe(true);
    const entries = ['/history?token=synthetic', '/daily-prayer-result', '/ar/submit-testimony.html',
      '/history?check=legacy#access_token=synthetic'];
    await page.evaluate(async entries => {
      const name = (await caches.keys()).find(k => k.startsWith('st-charbel-pwa-'));
      const cache = await caches.open(name);
      const other = await caches.open('unrelated-reader');
      await other.put('/outside-this-app', new Response('untouched'));
      for (const address of entries) await cache.put(address, new Response('legacy'));
    }, entries);
    expect(await savedURLs(page)).toContain(base + entries.at(-1));
    live.changed.set('/service-worker.js', '\n// Simulate an update\n');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const active = new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true }));
      await registration.update();
      await active;
    });
    // controllerchange can precede completion of the activate event's cleanup.
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    const results = await page.evaluate(async paths => Promise.all(paths.map(async p => !!(await caches.match(p)))), [...entries, '/history']);
    expect(results).toEqual([...entries.map(() => false), true]);
    expect((await savedURLs(page)).filter(url => url.includes('?check='))).toEqual([]);
    expect(await page.evaluate(async () => (await caches.match('/outside-this-app'))?.text())).toBe('untouched');
  });

  test('a connection failure cannot revive scripts that copied personal addresses or erased newer letters', async ({ page }) => {
    await open(page, '/history');
    const scripts = ['/analytics-init.js', '/feedback.js?v=20261007-1', '/submit-testimony.js?v=20260923-3',
      '/home-letter.js?v=20260925-1'];
    await page.evaluate(async scripts => {
      const name = (await caches.keys()).find(k => k.startsWith('st-charbel-pwa-'));
      const cache = await caches.open(name);
      for (const url of scripts) await cache.put(url, new Response('window.oldScript = true;', {
        headers: { 'Content-Type': 'application/javascript', ETag: '"old"' }
      }));
    }, scripts);
    live.link.unavailable = scripts.map(url => url.split('?')[0]);
    const results = await page.evaluate(async scripts => Promise.all(scripts.map(async url => {
      try { return await (await fetch(url)).text(); } catch { return ''; }
    })), scripts);
    expect(results).toEqual(scripts.map(() => ''));
  });

  test('a file that a page has loaded is not loaded again, and a changed file comes at once', async ({ page }) => {
    const first = await open(page, '/history');
    expect(first).toEqual(expect.arrayContaining(['/styles.css', '/nav.js', '/same-page-manifest.js']));
    const second = await open(page, '/st-rafqa');
    expect(second.filter(name => first.includes(name)), 'loaded a second time').toEqual([]);
    expect(live.asked, 'the server was asked for the version').toEqual(expect.arrayContaining(['/styles.css', '/nav.js']));

    // A release: the same address, another file.
    live.changed.set('/styles.css', ':root{--released:now}');
    const third = await open(page, '/st-rafqa');
    expect(third).toEqual(['/styles.css']);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--released'))).toBe('now');
    expect(await open(page, '/history')).toEqual([]);
  });

  test('without a network the homepage is there with its styles, and an unknown page keeps its address', async ({ page, context }) => {
    await open(page, '/history');
    await context.setOffline(true);
    live.link.down = true;
    // The browser says that there is no connection. When it is back, a reload brings the page.
    await expect(page.goto(`${base}/st-rafqa`)).rejects.toThrow(/ERR_/);
    // The browser's error page arrives a moment after that refusal, and would cut off the next navigation.
    await expect(page).toHaveURL(/^chrome-error:/);
    for (const home of ['/', '/?source=pwa']) { // The second is the start of the installed app.
      await page.goto(base + home);
      await expect(page.locator('h1')).toBeVisible();
      // With every style it names: a list by hand had an older version of them, and the page was a bare list of links.
      const named = readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<link[^>]*rel="stylesheet"/g).length;
      expect(await page.evaluate(() => [...document.styleSheets].filter(s => { try { return s.href && s.cssRules.length > 0; } catch (_) { return false; } }).length), home).toBeGreaterThanOrEqual(named);
      await expect(page.locator('.sc-menu-btn').first()).toBeVisible();
    }
    live.link.down = false;
    await context.setOffline(false);
    await page.goto(`${base}/st-rafqa`);
    await expect(page).toHaveURL(`${base}/st-rafqa`);
    await expect(page.locator('h1')).toContainText('Rafqa');
  });

  test('a page that a script reads comes from the network as long as there is one', async ({ page, context }) => {
    await open(page, '/francis-story');
    const shelf = () => page.evaluate(() => fetch('./stories').then(r => r.text()).then(text => text.includes('A new book on the shelf')));
    expect(await shelf()).toBe(false);
    live.changed.set('/stories', '<!-- A new book on the shelf -->');
    expect(await shelf(), 'the shelf of today').toBe(true);
    await context.setOffline(true);
    live.link.down = true;
    expect(await shelf(), 'and without a network the last one').toBe(true);
  });

  test('a block or challenge never replaces a working offline page or script', async ({ page, context }) => {
    await open(page, '/history');
    for (const status of [403, 429, 503, 200]) {
      live.overrides.set('/', { status, body: '<title>Verify you are human</title>' });
      const answer = await page.goto(base + '/');
      expect(answer.status()).toBe(status);
      await expect(page).toHaveTitle('Verify you are human');
      live.overrides.set('/app.js', { status, body: '<h1>Browser check</h1>' });
      live.requests.length = 0;
      const code = await page.evaluate(() => fetch('/app.js').then(r => r.status).catch(() => 0));
      expect(code).toBe(status === 200 ? 0 : status);
      expect(live.requests.filter(([, name]) => name === '/app.js')).toEqual([['HEAD', '/app.js']]);
    }
    await context.setOffline(true);
    live.link.down = true;
    await page.goto(base + '/?source=pwa');
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => caches.match('/app.js').then(r => r.headers.get('content-type')))).toBe('text/javascript');
  });

  test('private, authenticated, partial and wrong-type responses stay out of Cache Storage', async ({ page }) => {
    await open(page, '/history');
    const cases = [
      ['/account', {}], ['/ar/submit-testimony.html', {}], ['/feedback-review/', {}],
      ['/daily-prayer-result?confirmation=fixture', {}], ['/public.json?token=fixture', {}],
      ['/csp-report.php', {}], ['/private.json', { cache: 'private, max-age=600' }],
      ['/volatile.json', { cache: 'max-age=0, no-store' }], ['/wrong.json', { type: 'text/html' }],
      ['/wrong.js', { type: 'text/plain' }], ['/partial.json', { status: 206 }], ['/authorized.json', {}], ['/failed.json', { status: 503 }]
    ];
    for (const [address, reply] of cases) {
      const name = address.split('?')[0];
      live.overrides.set(name, { body: '{}', type: 'application/json', ...reply });
    }
    live.overrides.set('/public.json', { body: '{}', type: 'application/json' });
    const paths = cases.map(([address]) => address);
    await page.evaluate(async addresses => {
      for (const address of addresses) {
        const headers = address === '/authorized.json' ? { Authorization: 'fixture' } : {};
        await fetch(address, { headers }).then(r => r.text());
      }
      await fetch('/public.json').then(r => r.text());
    }, paths);
    await expect.poll(() => page.evaluate(async () => !!await caches.match('/public.json'))).toBe(true);
    const stored = await page.evaluate(async addresses => Promise.all(addresses.map(async address => !!await caches.match(address))), paths);
    expect(paths.filter((_, i) => stored[i])).toEqual([]);
    live.overrides.set('/public.json', { body: '{}', type: 'application/json', cache: 'no-store' });
    await page.evaluate(() => fetch('/public.json').then(r => r.text()));
    await expect.poll(() => page.evaluate(async () => !!await caches.match('/public.json'))).toBe(false);
  });

  const installFromBlank = async page => {
    live.overrides.set('/blank', { body: '<title>Install test</title>' });
    await page.goto(base + '/blank');
    return page.evaluate(async () => {
      const registration = await navigator.serviceWorker.register('/service-worker.js');
      const worker = registration.installing;
      if (!worker) return registration.active ? 'activated' : 'redundant';
      return new Promise(resolve => {
        const check = () => {
          if (['redundant', 'activated'].includes(worker.state)) resolve(worker.state);
        };
        worker.addEventListener('statechange', check);
        check();
      });
    });
  };

  test('the v6 upgrade preserves public reading without replaying requests or migrating unsafe copies', async ({ page }) => {
    await page.goto(base + '/manifest.webmanifest');
    await page.evaluate(async () => {
      const old = await caches.open('st-charbel-pwa-v6');
      await old.add('/history');
      const put = (path, type, body, cache = 'public') => old.put(path, new Response(body, {
        headers: { 'Content-Type': type, 'Cache-Control': cache }
      }));
      await put('/menu-words.js', 'text/javascript', 'old');
      await put('/home-letter.js?v=20260925-1', 'text/javascript', 'legacy');
      await put('/private.json', 'application/json', '{}', 'no-store');
      await put('/data.json#access_token=synthetic', 'application/json', '{}');
      await put('/account?token=synthetic', 'text/html', '<link rel="canonical" href="https://marsharbel.com/account">');
      await put('/ar/%66eedback', 'text/html', '<link rel="canonical" href="https://marsharbel.com/ar/%66eedback">');
      await put('/stories', 'text/html', '<title>Verify you are human</title>');
      await put('/wrong.js', 'text/html', '<title>Security verification</title>');
    });
    live.requests.length = 0;
    expect(await installFromBlank(page)).toBe('activated');
    expect(live.requests.filter(([, name]) => name === '/history')).toEqual([]);
    expect(await page.evaluate(() => caches.has('st-charbel-pwa-v6'))).toBe(false);
    const migrated = (await savedURLs(page)).map(key => key.slice(base.length));
    expect(migrated).toContain('/history');
    for (const prefix of ['/private.json', '/data.json', '/account', '/ar/%66eedback', '/stories', '/wrong.js', '/home-letter.js?v=20260925-1']) {
      expect(migrated.some(key => key.startsWith(prefix)), prefix).toBe(false);
    }
    expect(await page.evaluate(async () => (await caches.match('/menu-words.js')).text()))
      .toBe(readFileSync(path.join(ROOT, 'menu-words.js'), 'utf8'));
    live.link.down = true;
    await page.goto(base + '/history');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('Hostinger JavaScript installs offline and reuses the confirmed version', async ({ page }) => {
    live.types['.js'] = 'application/x-javascript; charset=UTF-8';
    expect(await installFromBlank(page)).toBe('activated');
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const script = '/menu-words.js';
    const cached = () => page.evaluate(async name => (await caches.match(name))?.headers.get('content-type'), script);
    expect(await cached()).toBe(live.types['.js']);
    live.requests.length = 0;
    const read = () => page.evaluate(name => fetch(name).then(r => r.status).catch(() => 0), script);
    expect(await read()).toBe(200);
    expect(live.requests.filter(([, name]) => name === script)).toEqual([['HEAD', script]]);
    live.overrides.set(script, { type: 'text/html', body: '<title>Security verification</title>' });
    expect(await read()).toBe(0);
    expect(await cached()).toBe(live.types['.js']);
    expect(live.requests.filter(([, name]) => name === script)).toEqual([['HEAD', script], ['HEAD', script]]);
  });

  test('a challenged first install stops before requesting the asset list', async ({ page }) => {
    live.overrides.set('/', { body: '<title>Security verification</title>' });
    const state = await installFromBlank(page);
    expect(state).toBe('redundant');
    expect(live.sent).toEqual([]);
    expect(await page.evaluate(async () => !!await caches.match('/'))).toBe(false);
  });
});
