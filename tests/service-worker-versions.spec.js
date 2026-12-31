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
  const server = createServer((req, res) => {
    // setOffline does not stop what the service worker itself fetches, so the server has to hang up too.
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (link.down || link.unavailable?.includes(name)) return req.socket.destroy();
    if (name === '/index.html') { res.writeHead(301, { Location: '/' }); return res.end(); }
    const file = [name, `${name}.html`, path.join(name, 'index.html')].map(p => path.join(ROOT, p)).find(isFile);
    if (!file) { res.writeHead(404); return res.end(); }
    const body = Buffer.concat([readFileSync(file), Buffer.from(changed.get(name) || '')]);
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache, must-revalidate',
      ETag: `"${createHash('sha256').update(body).digest('hex').slice(0, 16)};br"`, 'Content-Length': body.length };
    if (/\.(css|js)$/.test(name) && name !== '/service-worker.js') (req.method === 'HEAD' ? asked : sent).push(name);
    if (new URL(req.url, 'http://x').searchParams.has('uncached')) headers['Cache-Control'] = 'private, no-store, max-age=0';
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return { server, changed, sent, asked, link };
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

  const renew = async page => {
    live.changed.set('/service-worker.js', '\n// Simulate an update\n');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const active = new Promise(done => navigator.serviceWorker.addEventListener('controllerchange', () => done(), { once: true }));
      await registration.update();
      await active;
    });
    // controllerchange can precede completion of the activate event's cleanup.
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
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
    await renew(page);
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

  for (const missing of ['/home.css', '/letters-globe.js']) test(`without ${missing} the earlier worker stays in charge`, async ({ page }) => {
    live.link.unavailable = [missing];
    await page.goto(base + '/menu-words.js');
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.register('/service-worker.js');
      const worker = reg.installing || reg.waiting || reg.active;
      return new Promise(resolve => {
        const check = () => { if (['redundant','activated'].includes(worker.state)) resolve(worker.state); };
        worker.addEventListener('statechange', check);
        check();
      });
    });
    expect(state).toBe('redundant');
  });

  test('after the update Letters keep a globe without a network, and no saved scene moves past a stop', async ({ page }) => {
    await open(page, '/history');
    // What earlier releases saved. The first ones move without asking whether the reader has stopped the movement.
    const deaf = ['/letters-globe.js?v=2', '/media-motion.js', '/angel-start.js', '/angel-scene.js', '/art-gallery.js?v=20261228-3', '/store.js?v=20261230-2', '/store3d.js?v=4', '/store-rail.js?v=4'];
    // The scripts of this release, at the addresses its own pages use, know the stop and stay.
    const own = [['art.js', 'art-gallery'], ['store.html', 'store'], ['store.html', 'store-rail'], ['store.js', 'store3d']].map(([file, name]) => {
      const [address] = readFileSync(path.join(ROOT, file), 'utf8').match(new RegExp(`/${name}\\.js\\?v=[\\w-]+`)) || [];
      expect(address, `${name}.js in ${file}`).toBeTruthy();
      return address;
    });
    const kept = ['/read-aloud.js', '/store-rack.js?v=3', '/prayer-finder.js?v=20260925-1', ...own];
    await page.evaluate(async urls => {
      const cache = await caches.open((await caches.keys()).find(k => k.startsWith('st-charbel-pwa-')));
      for (const url of urls) await cache.put(url, new Response('window.earlier = true;', { headers: { 'Content-Type': 'application/javascript' } }));
    }, [...deaf, ...kept]);
    await renew(page);
    live.link.down = true;
    const read = urls => page.evaluate(urls => Promise.all(urls.map(url => fetch(url).then(r => r.text(), () => 'nothing'))), urls);
    const [globe, ...others] = await read(deaf);
    expect(globe, 'the globe of this release').toContain('scMotion');
    expect(others).toEqual(others.map(() => 'nothing'));
    expect(await read(kept)).toEqual(kept.map(() => 'window.earlier = true;'));
  });

  test('returning readers use the new motion scripts and styles even with obsolete offline copies', async ({ page }) => {
    await open(page, '/history');
    const scenes = ['/angel-start.js', '/angel-scene.js', '/letters-globe.js?v=2', '/media-motion.js', '/scene-clock.js'];
    const old = [...scenes, '/translate.js?v=20260922-1', '/app.js', '/styles.css?v=20260922-1', '/home.css?v=20261003-1',
      '/menu-words.js', '/vigil.js?v=1', '/vigil.js?v=2', '/vigil.css?v=1', '/nav.js?v=20260922-1', '/nav.js?v=20261230-1'];
    await page.evaluate(async urls => {
      const cache = await caches.open((await caches.keys()).find(k => k.startsWith('st-charbel-pwa-')));
      for (const url of urls) await cache.put(url, new Response('window.obsolete = true;', {
        headers: { 'Content-Type': 'application/javascript', ETag: '"obsolete"' }
      }));
    }, old);
    await page.evaluate(paths => Promise.all(paths.map(async url => (await fetch(url)).text())), scenes);
    await open(page, '/');
    await expect(page.locator('.sc-motion')).toBeVisible();
    await page.locator('.sc-motion').click();
    const urls = await savedURLs(page);
    for (const path of old) {
      const name = path.split('?')[0];
      expect(urls, name).toContain(base + name + '?v=' + (name === '/vigil.js' ? '3' : name === '/vigil.css' ? '2' : '20261230-4'));
    }
    // A tab opened before the worker took over can still ask for the earlier addresses.
    live.link.down = true;
    const legacy = await page.evaluate(async paths => Promise.all(paths.map(async path =>
      (await (await fetch(path)).text()).includes('window.obsolete'))), old);
    expect(legacy).toEqual(old.map(() => false));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
    await expect(page.locator('.sc-motion')).toHaveAccessibleName(require('../locales/en/common.json')['motion.play']);
    expect(await page.evaluate(() => window.obsolete)).toBeUndefined();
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
});
