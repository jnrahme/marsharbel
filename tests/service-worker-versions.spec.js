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
  const changed = new Map(), sent = [], asked = [];
  const server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (name === '/index.html') { res.writeHead(301, { Location: '/' }); return res.end(); }
    const file = [name, `${name}.html`, path.join(name, 'index.html')].map(p => path.join(ROOT, p)).find(isFile);
    if (!file) { res.writeHead(404); return res.end(); }
    const body = Buffer.concat([readFileSync(file), Buffer.from(changed.get(name) || '')]);
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache, must-revalidate',
      ETag: `"${createHash('sha256').update(body).digest('hex').slice(0, 16)};br"`, 'Content-Length': body.length };
    if (/\.(css|js)$/.test(name) && name !== '/service-worker.js') (req.method === 'HEAD' ? asked : sent).push(name);
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return { server, changed, sent, asked };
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

  test('without a network an unknown page shows the saved homepage', async ({ page, context }) => {
    await open(page, '/history');
    await context.setOffline(true);
    await page.goto(`${base}/st-rafqa`);
    await expect(page).toHaveURL(`${base}/`);
    await expect(page.locator('h1')).toBeVisible();
    // With every style it names: the list by hand had an older version of them, and the page was a bare list of links.
    const named = readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/<link[^>]*rel="stylesheet"/g).length;
    expect(await page.evaluate(() => [...document.styleSheets].filter(s => { try { return s.href && s.cssRules.length > 0; } catch (_) { return false; } }).length)).toBeGreaterThanOrEqual(named);
    await expect(page.locator('.sc-menu-btn').first()).toBeVisible();
    expect(await page.title()).toBe(/<title>([^<]*)<\/title>/.exec(readFileSync(path.join(ROOT, 'index.html'), 'utf8'))[1].replaceAll('&amp;', '&'));
  });

  test('without a network a page of another language leads to its own homepage, or to none', async ({ page, context }) => {
    await open(page, '/de/');
    await open(page, '/de/'); // The worker saves what is opened while it is at work, so not yet the very first page.
    await context.setOffline(true);
    await page.goto(`${base}/de/novene`);
    await expect(page).toHaveURL(`${base}/de/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    // The homepage names its files from its own place: at another address it was a bare list of links.
    expect(await page.evaluate(() => [...document.styleSheets].filter(s => s.href).every(s => s.cssRules.length > 0))).toBe(true);
    // Arabic has not been open: the browser says that there is no connection, and nobody gets an English page.
    await expect(page.goto(`${base}/ar/feast-day`)).rejects.toThrow(/ERR_/);
  });
});
