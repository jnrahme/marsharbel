// The room of the prayer pages on a real graphics card, in every browser that Playwright has. GitHub's machines have no card: there these tests are skipped, and prayer-room.spec.js uses a card of paper.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const fs = require('node:fs');
const letters = require('./helpers/letters');
const PHONE = { viewport: { width: 390, height: 844 } }, WIDE = { viewport: { width: 1366, height: 768 } };
let browser, real;
test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'laptop') return;
  browser = await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); });
  await page.close();
});
test.afterAll(() => browser?.close());
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!real, 'needs a real graphics card'); });
const has = kind => fs.existsSync(kind.executablePath());
async function open(info, by, size, route, { zoom = 100, before } = {}) {
  const context = await by.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; }); if (before) await context.addInitScript(before);
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); const page = await context.newPage(); await page.goto(route); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
  await expect(page.locator('.prayer-room')).toHaveClass(/is-lit/, { timeout: 15_000 }); return { page, end: () => context.close() };
}

for (const [route, size, zoom] of [['/saint-charbel-prayer-for-healing', PHONE, 100], ['/ar/novena', PHONE, 100], ['/saint-charbel-prayer-for-healing', { viewport: { width: 320, height: 640 } }, 200], ['/saint-charbel-novena-day-9', PHONE, 200], ['/saint-charbel-novena', WIDE, 100], ['/ar/novena', WIDE, 200]])
  test(`every letter can be read while the lamp burns: ${route}, ${size.viewport.width} pixels, ${zoom} percent`, async ({}, info) => {
    const at = await open(info, browser, size, route, { zoom }); await at.page.waitForTimeout(2600);
    const all = await letters(at.page, 'main > .hero :is(.kicker, h1, p, a, button, blockquote, cite, li, strong), .topbar .brand', 3); expect(all.length).toBeGreaterThan(1); expect(letters.bad(all)).toEqual([]); await at.end();
  });

for (const [name, kind] of [['Firefox', firefox], ['WebKit', webkit]]) test(`${name} draws the same room and never waits long for the card`, async ({}, info) => {
  test.skip(!has(kind), 'needs this browser of Playwright'); test.setTimeout(90_000);
  const other = await kind.launch(), before = () => { // One finished picture in both; and a watch on the question that once held the page.
    const real = window.matchMedia; window.matchMedia = q => /reduced-motion: ?reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q);
    window.waited = 0; const ask = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (...a) { const t = performance.now(), r = ask.apply(this, a); window.waited = Math.max(window.waited, performance.now() - t); return r; };
  };
  try {
    for (const size of [WIDE, PHONE]) {
      const look = async by => { const at = await open(info, by, size, '/saint-charbel-novena-day-5', { before }); await at.page.waitForTimeout(1500); const png = (await at.page.screenshot()).toString('base64'), waited = await at.page.evaluate(() => window.waited);
        const c = await at.page.evaluate(async png => { const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const c = document.createElement('canvas'); c.width = 60; c.height = 40; const r = document.querySelector('.prayer-room').getBoundingClientRect(), q = img.naturalWidth / innerWidth, wide = innerWidth > 900; c.getContext('2d').drawImage(img, (wide ? .55 : 0) * innerWidth * q, (wide ? .15 : .28) * innerHeight * q, (wide ? .45 : 1) * innerWidth * q, (wide ? .7 : .2) * innerHeight * q, 0, 0, 60, 40); return [...c.getContext('2d').getImageData(0, 0, 60, 40).data]; }, png); await at.end(); return { c, waited }; };
      const a = await look(browser), b = await look(other); let far = 0; for (let i = 0; i < a.c.length; i += 4) if (Math.max(...[0, 1, 2].map(k => Math.abs(a.c[i + k] - b.c[i + k]))) > 40) far++;
      expect(far / 2400, `${size.viewport.width}`).toBeLessThan(.05); expect(b.waited).toBeLessThan(50);
    }
  } finally { await other.close(); }
});
