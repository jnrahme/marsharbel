// The living sky of the pages of light. Contract: docs/specs/vigil-visual-revamp.md, Part 7.
const { test, expect, chromium } = require('@playwright/test');
const { readFileSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const at = (...p) => path.join(__dirname, '..', ...p);
test.use({ serviceWorkers: 'block' });
const SKIES = {
  chapel: ['/history', '/saint-charbel', '/saint-charbel-tomb', '/ar/biography', '/de/biografie', '/fr/biographie'],
  halo: ['/saints', '/ar/saints'],
  sunrise: ['/news', '/videos', '/gallery', '/ar/news'],
  heaven: ['/testimonies', '/miracles/', '/privacy-policy', '/saint-charbel-oil', '/st-rafqa', '/submit-testimony', '/fr/toussaint', '/pl/saint-charbel-medal']
};
const OTHERS = ['/', '/ar/', '/travel', '/visit-annaya', '/qadisha-valley', '/store', '/stories', '/prayer-library', '/saint-charbel-novena', '/litany-of-saint-charbel', '/ar/rosary', '/mystery-meditation', '/en/rosary'];
const routes = Object.values(SKIES).flat();
const box = page => page.locator('main > .hero > .living-sky');
const local = context => context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
test.beforeEach(({ context }) => local(context));

// A card made of paper says yes to everything and writes down what is asked of it. See prayer-room.spec.js.
const paper = page => page.addInitScript(() => {
  window.drawn = 0; window.last = {};
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (kind !== 'webgl2' || !this.closest('.living-sky')) return kind === 'webgl2' ? null : real.call(this, kind, ...rest);
    return window.card ??= new Proxy({}, { get: (_, k) => /^[A-Z0-9_]+$/.test(k) ? k : (...a) => {
      if (k === 'drawArrays') window.drawn++;
      if (/^uniform/.test(k)) window.last[a[0].name] = a.slice(1);
      return k === 'getExtension' ? (/debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : null) : k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getUniformLocation' ? { name: a[1] } : /^create/.test(k) ? {} : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});
const drawing = page => page.evaluate(async () => { const a = window.drawn; await new Promise(go => setTimeout(go, 400)); return window.drawn - a; });

test('every family has its own sky, and pages with a look of their own have none', async ({ page }) => {
  test.setTimeout(90_000);
  const look = () => page.evaluate(() => { const h = document.querySelector('main > .hero'), s = h && getComputedStyle(h), a = h && getComputedStyle(h, '::after'); return { sky: s?.getPropertyValue('--sky').trim() || '', room: s?.getPropertyValue('--room').trim() || '', picture: a?.backgroundImage || '', ink: h?.querySelector('h1') ? getComputedStyle(h.querySelector('h1')).color : '', over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  for (const [sky, list] of Object.entries(SKIES)) for (const route of list) {
    await page.goto(route); const now = await look();
    expect(now.sky, route).toBe(sky); expect(now.room, route).toBe(''); expect(now.picture, route).toContain(sky === 'chapel' ? '/media/sky/chapel-' : '/media/sky/heaven-');
    expect(now.ink, route).toBe('rgb(35, 29, 22)'); expect(now.over, route).toBeLessThanOrEqual(0);
  }
  for (const route of OTHERS) { await page.goto(route); const now = await look(); expect(now.sky && !now.room, route).toBeFalsy(); expect(now.picture, route).not.toContain('/media/sky/'); }
});

// The words against the real pixels under them, on the whole opening.
async function pale(page) {
  const words = await page.evaluate(() => [...document.querySelectorAll('main > .hero :is(.kicker, h1, p, a:not(.btn), blockquote, cite, figcaption, li), .topbar .sc-menu-btn, .topbar .brand')].filter(e => e.getClientRects().length && e.textContent.trim() && !e.querySelector('p, li, blockquote, cite, figcaption') && !e.closest('.sr, .living-sky, .card, .movie-glance')).map(e => {
    const text = document.createRange(); text.selectNodeContents(e); const r = text.getBoundingClientRect(), s = getComputedStyle(e); return { name: `${e.tagName} ${e.textContent.trim().slice(0, 24)}`, colour: s.color, large: parseFloat(s.fontSize) >= 24, x: r.left, y: r.top + scrollY, width: r.width, height: r.height };
  }).filter(r => r.width > 4 && r.height > 4));
  await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; } .topbar svg, .topbar img, .kicker { border-color: transparent !important; } .topbar svg { opacity: 0 !important; }' });
  const high = Math.ceil(Math.max(...words.map(w => w.y + w.height)) + 8), picture = (await page.screenshot({ scale: 'css', fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: high } })).toString('base64');
  return page.evaluate(async ([picture, words]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + picture; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const light = (r, g, b) => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    return words.map(w => {
      const d = g.getImageData(Math.max(0, w.x), w.y, Math.max(1, Math.min(w.width, img.width - w.x)), Math.max(1, w.height)).data, ground = []; for (let i = 0; i < d.length; i += 4) ground.push(light(d[i], d[i + 1], d[i + 2])); ground.sort((a, b) => a - b);
      const ink = light(...w.colour.match(/[\d.]+/g).map(Number)), worst = Math.min(...[.02, .98].map(k => ground[Math.floor(ground.length * k)]).map(q => (Math.max(q, ink) + .05) / (Math.min(q, ink) + .05))); return [w.name, w.large, +worst.toFixed(2)];
    }).filter(([, large, ratio]) => ratio < (large ? 3 : 4.5));
  }, [picture, words]);
}

test('the words are easy to read on the still picture', async ({ page }) => {
  test.setTimeout(90_000);
  for (const route of ['/history', '/saints', '/news', '/testimonies', '/saint-charbel', '/ar/biography', '/de/biografie', '/submit-testimony', '/privacy-policy']) { await page.goto(route); await page.waitForLoadState('networkidle'); expect(await pale(page), route).toEqual([]); }
});

test('it moves while it is seen, and rests out of sight, in a hidden tab and under the open menu', async ({ page }) => {
  await paper(page); await page.goto('/history'); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await expect(box(page)).toHaveAttribute('aria-hidden', 'true'); expect(await box(page).evaluate(e => e.textContent + getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await drawing(page)).toBeGreaterThan(3);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.querySelector('main > .hero').offsetHeight + innerHeight); }); await expect.poll(() => drawing(page)).toBe(0);
  await page.evaluate(() => scrollTo(0, 0)); await expect.poll(() => drawing(page)).toBeGreaterThan(3);
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open')); await expect.poll(() => drawing(page)).toBe(0);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open')); await expect.poll(() => drawing(page)).toBeGreaterThan(3);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await expect.poll(() => drawing(page)).toBe(0);
});

test('with less motion it is one finished picture', async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/saints'); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await expect.poll(() => drawing(page)).toBe(0); expect(await page.evaluate(() => window.last.uIn)).toEqual([1]);
});

test('without a card, with Save-Data, with forced colors and after a lost card the still picture stays, and no word moves', async ({ browser: one }, info) => {
  test.setTimeout(60_000); const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, places = [];
  for (const kind of ['none', 'save', 'colors', 'card', 'lost']) {
    const context = await one.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block', forcedColors: kind === 'colors' ? 'active' : 'none' }), page = await context.newPage(); await local(context); if (kind !== 'none') await paper(page);
    if (kind === 'save') await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    await page.goto('/history'); if (kind !== 'colors') await page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil'));
    if (kind === 'card' || kind === 'lost') await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    if (kind === 'lost') { await page.evaluate(() => document.querySelector('.living-sky canvas').dispatchEvent(new Event('webglcontextlost'))); await expect(box(page)).toHaveCount(0); expect(await drawing(page)).toBe(0); }
    if (['none', 'save', 'colors'].includes(kind)) { await page.waitForTimeout(600); await expect(box(page)).toHaveCount(0); }
    await page.evaluate(() => document.fonts.ready); if (kind !== 'colors') places.push(await page.evaluate(() => [...document.querySelectorAll('main > .hero > :not(.living-sky), main > .section')].slice(0, 9).map(e => Math.round(e.getBoundingClientRect().top + scrollY)))); await context.close();
  }
  for (const other of places.slice(1)) expect(other).toEqual(places[0]);
});

test('it is light to carry', () => {
  expect(gzipSync(readFileSync(at('living-sky.js')), { level: 9 }).length).toBeLessThanOrEqual(7 * 1024);
  const size = f => statSync(at('media', 'sky', f + '.webp')).size;
  for (const page of [['heaven-wide', 'heaven-sea'], ['heaven-top', 'heaven-sea'], ['chapel-wide', 'leaves'], ['chapel-tall', 'leaves']]) expect(page.reduce((n, f) => n + size(f), 0), page.join()).toBeLessThanOrEqual(32 * 1024);
});

/* ---- On a real graphics card. GitHub's machines have none. ---- */
test.describe('on a real card', () => {
  let own, real;
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== 'laptop') return; own = await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] }); const page = await own.newPage();
    real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }); await page.close();
  });
  test.afterAll(() => own?.close());
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!real, 'needs a real graphics card'); });
  for (const [name, size] of [['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['wide', { viewport: { width: 1366, height: 768 } }]]) test(`it moves plainly and calmly, and every word stays easy to read: ${name}`, async ({}, info) => {
    test.setTimeout(120_000); const context = await own.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await local(context);
    for (const route of ['/history', '/saints', '/news', '/testimonies', '/ar/biography']) {
      const page = await context.newPage(), errors = []; page.on('console', m => { if (/living sky/.test(m.text())) errors.push(m.text()); }); await page.goto(route); await page.bringToFront(); await expect(box(page), route).toHaveClass(/is-lit/, { timeout: 15_000 }); await page.waitForTimeout(2600);
      const clip = await page.evaluate(() => { const r = document.querySelector('main > .hero').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top), width: innerWidth, height: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) - 90 }; }), shots = [];
      for (let i = 0; i < 2; i++) { shots.push((await page.screenshot({ clip, scale: 'css' })).toString('base64')); await page.waitForTimeout(1500); }
      const moved = await page.evaluate(async shots => { const read = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }, [a, b] = await Promise.all(shots.map(read)); let far = 0, n = 0; for (let i = 0; i < a.length; i += 4) { n++; if (Math.abs(a[i + 1] - b[i + 1]) > 5) far++; } return far / n; }, shots);
      expect(moved, `${route}: share of points that changed in a second and a half`).toBeGreaterThan(.02); expect(moved, route).toBeLessThan(.75);
      expect(await pale(page), route).toEqual([]); expect(errors).toEqual([]); await page.close();
    }
    await context.close();
  });
});
