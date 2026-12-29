// The living sky of the pages of light. Contract: docs/specs/vigil-visual-revamp.md, Part 7.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const letters = require('./helpers/letters');
const at = (...p) => path.join(__dirname, '..', ...p);
test.use({ serviceWorkers: 'block' });
const SKIES = {
  chapel: ['/history', '/saint-charbel', '/saint-charbel-tomb', '/ar/biography', '/de/biografie', '/fr/biographie'],
  halo: ['/saints', '/ar/saints', '/st-rafqa', '/st-padre-pio', '/massabki-brothers', '/abouna-yaacoub', '/fr/toussaint'],
  sunrise: ['/news', '/videos', '/gallery', '/ar/news'],
  heaven: ['/testimonies', '/miracles/', '/privacy-policy', '/saint-charbel-oil', '/submit-testimony', '/pl/saint-charbel-medal']
};
const OTHERS = ['/', '/ar/', '/travel', '/visit-annaya', '/qadisha-valley', '/store', '/stories', '/prayer-library', '/saint-charbel-novena', '/litany-of-saint-charbel', '/ar/rosary', '/mystery-meditation', '/en/rosary'];
// Every other page that opens in this light, read from the pages themselves, with its English twin.
const LANGUAGES = ['', 'ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans'];
const PAGES = LANGUAGES.flatMap(lang => (existsSync(at(lang)) ? readdirSync(at(lang)) : []).filter(f => f.endsWith('.html')).map(f => ({ route: [lang && `/${lang}`, f.slice(0, -5)].join('/').replace(/^(?!\/)/, '/'), html: readFileSync(at(lang, f), 'utf8') }))).filter(p => /<main[^>]*site-shell/.test(p.html) && /<section class="hero[" ]/.test(p.html) && !/http-equiv="refresh"|<meta name="robots" content="[^"]*noindex/i.test(p.html)).map(({ route, html }) => ({ route, twin: /<link[^>]*hreflang="en"[^>]*>/.exec(html)?.[0].match(/href="https:\/\/marsharbel\.com([^"]*)"/)?.[1] || route }));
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
      if (/^delete/.test(k)) { if (a[0] !== null && typeof a[0] !== 'object') throw new TypeError(k + ' takes no ' + typeof a[0]); window.alive?.delete(a[0]); } // As a real card does.
      if (/^uniform/.test(k)) window.last[a[0].name] = a.slice(1);
      return k === 'getExtension' ? (/debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : null) : k === 'getSyncParameter' ? 'SIGNALED' : k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getUniformLocation' ? { name: a[1] } : /^create/.test(k) ? (thing => { if (/Texture|Program/.test(k)) (window.alive ??= new Set()).add(thing); return thing; })({}) : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});
const drawing = page => page.evaluate(async () => { const a = window.drawn; await new Promise(go => setTimeout(go, 400)); return window.drawn - a; });

test('every family has its own sky, and pages with a look of their own have none', async ({ page }) => {
  test.setTimeout(90_000);
  const look = () => page.evaluate(() => { const h = document.querySelector('main > .hero'), s = h && getComputedStyle(h), a = h && getComputedStyle(h, '::after'); return { sky: s?.getPropertyValue('--sky').trim() || '', room: s?.getPropertyValue('--room').trim() || '', photo: s?.getPropertyValue('--sky-photo') || '', picture: a?.backgroundImage || '', ink: h?.querySelector('h1') ? getComputedStyle(h.querySelector('h1')).color : '', over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  for (const [sky, list] of Object.entries(SKIES)) for (const route of list) {
    await page.goto(route); const now = await look();
    expect(now.sky, route).toBe(sky); expect(now.room, route).toBe(''); expect(now.photo, route).toContain(sky === 'chapel' ? '/media/sky/chapel-' : '/media/sky/heaven-');
    expect(now.ink, route).toBe('rgb(35, 29, 22)'); expect(now.over, route).toBeLessThanOrEqual(0);
  }
  for (const route of OTHERS) { await page.goto(route); const now = await look(); expect(now.sky && !now.room, route).toBeFalsy(); expect(now.picture, route).not.toContain('/media/sky/'); }
});

for (let part = 0; part < 4; part++) test(`every opening of light comes to life, a translation under the sky of its English page: part ${part + 1}`, async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'the same on every screen'); test.setTimeout(120_000); await paper(page); await page.route(/\.(mp4|webm|mp3)(\?|$)/, r => r.abort()); const seen = new Map();
  const look = async route => { if (!seen.has(route)) { await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil') || document.readyState === 'complete'); await page.waitForTimeout(60); seen.set(route, await page.evaluate(() => {
    const h = document.querySelector('main > .hero'), s = getComputedStyle(h), layer = h.querySelector(':scope > .living-sky'), high = h.getBoundingClientRect().height, first = [...h.querySelectorAll(':scope > .cta-row > .btn')].filter(e => getComputedStyle(e).backgroundImage.includes('gradient')); let moves = 0;
    if (layer) { layer.remove(); moves = Math.abs(high - h.getBoundingClientRect().height); h.append(layer); }
    return { sky: s.getPropertyValue('--room') ? 'room' : s.getPropertyValue('--sky').trim(), alive: !!layer, vigil: document.documentElement.classList.contains('sc-vigil'), moves, ink: first.map(e => getComputedStyle(e).color + ' on ' + getComputedStyle(e).backgroundImage), over: document.documentElement.scrollWidth - innerWidth };
  })); } return seen.get(route); };
  for (const { route, twin } of PAGES.filter((_, i) => i % 4 === part)) {
    const now = await look(route); if (!now.sky || now.sky === 'room') continue;
    if (now.vigil) expect(now.alive, route + ' has its living layer').toBe(true); expect(now.moves, route + ': the layer moves nothing').toBeLessThan(1); expect(now.over, route).toBeLessThanOrEqual(0);
    for (const ink of now.ink) expect(ink, route).toBe('rgb(255, 247, 227) on linear-gradient(rgb(125, 92, 47), rgb(92, 65, 29))'); expect(now.ink.length, route).toBeLessThanOrEqual(1);
    if (twin !== route && PAGES.some(p => p.route === twin)) { const en = await look(twin); if (en.sky && en.sky !== 'room') expect(now.sky, `${route} and ${twin}`).toBe(en.sky); }
  }
});

test('nobody waits for a photograph: at first only its colors are there', async ({ page }) => {
  const asked = []; page.on('request', r => { if (r.url().includes('/media/sky/')) asked.push(r.url()); }); await page.route('**/vigil.js*', r => r.abort());
  for (const route of ['/history', '/saints', '/news', '/testimonies']) { await page.goto(route); await page.waitForTimeout(300); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage), route).not.toContain('/media/sky/'); }
  expect(asked).toEqual([]); await page.evaluate(() => document.documentElement.classList.add('sc-sky-still')); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage)).toContain('/media/sky/heaven-');
});

test('both mock suns and the ring stay in the picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows'); await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1024, 768], [1366, 768], [1920, 1080]]) for (const route of ['/saints', '/ar/saints']) {
    await page.setViewportSize({ width, height }); await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); const [x, y, r] = await page.evaluate(() => window.last.uSun);
    expect(x + r * 1.03 + 26, `${route} ${width}: to the side`).toBeLessThanOrEqual(width); expect(x - r * 1.03 - 26).toBeGreaterThanOrEqual(0); expect(y - r, `${route} ${width}: above`).toBeGreaterThanOrEqual(8); expect(r).toBeGreaterThan(70);
  }
});

const WORDS = 'main > .hero :is(.kicker, h1, p, a, button, blockquote, cite, figcaption, li, strong), .topbar .brand';
for (const zoom of [100, 200]) test(`every letter can be read on the still picture, letters of ${zoom} percent`, async ({ page }) => {
  test.setTimeout(120_000);
  for (const route of ['/history', '/saints', '/st-rafqa', '/news', '/testimonies', '/saint-charbel', '/ar/biography', '/de/biografie', '/submit-testimony', '/privacy-policy']) {
    await page.goto(route); await page.evaluate(() => document.documentElement.classList.add('sc-sky-still')); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` }); await page.waitForLoadState('networkidle'); await page.waitForTimeout(500); expect(letters.bad(await letters(page, WORDS)), route).toEqual([]);
    if (zoom > 100) { await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, innerHeight * .7); }); await page.waitForTimeout(200); expect(letters.bad(await letters(page, WORDS)), route + ', further down').toEqual([]); }
  }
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
    const still = await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage.includes('/media/sky/chapel-')); expect(still, kind).toBe(kind === 'lost'); // Where nothing can be painted the colors stay: a late photograph would be the largest thing everybody waits for.
    await page.evaluate(() => document.fonts.ready); if (kind !== 'colors') places.push(await page.evaluate(() => [...document.querySelectorAll('main > .hero > :not(.living-sky), main > .section')].slice(0, 9).map(e => Math.round(e.getBoundingClientRect().top + scrollY)))); await context.close();
  }
  for (const other of places.slice(1)) expect(other).toEqual(places[0]);
});

for (const what of ['forced colors', 'Save-Data']) test(`${what} asked for later ends the living picture and gives everything back`, async ({ page }) => {
  await paper(page); await page.addInitScript(() => { const line = Object.assign(new EventTarget(), { saveData: false }); Object.defineProperty(navigator, 'connection', { configurable: true, value: line }); });
  await page.goto('/news'); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  if (what === 'Save-Data') await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); }); else await page.emulateMedia({ forcedColors: 'active' });
  await expect(box(page)).toHaveCount(0); expect(await page.evaluate(() => 'scLivingSky' in window)).toBe(false); expect(await drawing(page)).toBe(0); expect(await page.evaluate(() => window.alive.size), 'textures and programs that are left').toBe(0);
});

test('the first picture may fail after the window has turned, and the slowest frames ask for fewer points', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'turns its own window');
  await paper(page); await page.addInitScript(() => { const real = window.requestAnimationFrame; let t = 0; window.requestAnimationFrame = f => real(() => f(t += window.slow || 16)); }); await page.setViewportSize({ width: 390, height: 844 }); let fail, asked = 0; const held = new Promise(go => { fail = go; });
  await page.route('**/chapel-tall.webp', async r => { asked++; await held; await r.abort(); }); await page.goto('/history', { waitUntil: 'domcontentloaded' }); await expect(box(page)).toHaveCount(1, { timeout: 15_000 }); await page.waitForTimeout(200); expect(asked).toBeGreaterThan(0); await page.setViewportSize({ width: 1100, height: 800 }); fail();
  await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); expect(await page.evaluate(() => window.scLivingSky.state.shape)).toBe('wide'); expect(await page.evaluate(() => window.scLivingSky.state.fine)).toBe(1);
  await page.evaluate(() => { window.slow = 1250; }); await expect.poll(() => page.evaluate(() => window.scLivingSky.state.fine), { timeout: 10_000 }).toBeLessThan(.6);
});

test('a picture that does not come after the window has turned gives way to the still one that fits', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'turns its own window');
  await paper(page); await page.setViewportSize({ width: 390, height: 844 }); await page.route('**/chapel-wide.webp', r => r.abort()); await page.goto('/history'); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await page.setViewportSize({ width: 1366, height: 768 }); await expect(box(page)).toHaveCount(0); expect(await page.evaluate(() => [document.documentElement.classList.contains('sc-sky-still'), window.alive.size])).toEqual([true, 0]);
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
      const page = await context.newPage(), errors = []; page.on('console', m => { if (/living-sky/.test(m.text())) errors.push(m.text()); }); await page.goto(route); await page.bringToFront(); await expect(box(page), route).toHaveClass(/is-lit/, { timeout: 15_000 }); await page.waitForTimeout(2600);
      const clip = await page.evaluate(() => { const r = document.querySelector('main > .hero').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top), width: innerWidth, height: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) - 90 }; }), shots = [];
      for (let i = 0; i < 2; i++) { shots.push((await page.screenshot({ clip, scale: 'css' })).toString('base64')); await page.waitForTimeout(1500); }
      const moved = await page.evaluate(async shots => { const read = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }, [a, b] = await Promise.all(shots.map(read)); let far = 0, n = 0; for (let i = 0; i < a.length; i += 4) { n++; if (Math.abs(a[i + 1] - b[i + 1]) > 5) far++; } return far / n; }, shots);
      expect(moved, `${route}: share of points that changed in a second and a half`).toBeGreaterThan(.02); expect(moved, route).toBeLessThan(.75);
      expect(letters.bad(await letters(page, WORDS, 2)), route).toEqual([]); expect(errors).toEqual([]); await page.close();
    }
    await context.close();
  });
  test('a real card gives everything back too, long openings move as well, and no seam stands above the sun', async ({}, info) => {
    test.setTimeout(120_000); const base = { baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' };
    for (const route of ['/history', '/saints']) { // The end of the picture on a card that knows what a texture is.
      const context = await own.newContext({ ...base, viewport: { width: 1366, height: 768 } }), page = await context.newPage(), errors = []; await local(context); page.on('pageerror', e => errors.push(e.message)); await context.addInitScript(() => { const line = Object.assign(new EventTarget(), { saveData: false }); Object.defineProperty(navigator, 'connection', { configurable: true, value: line }); });
      await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); if (route === '/saints') {
        await page.waitForTimeout(1800); const jump = await page.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); let most = 0; const { sun: [x, y, r] } = window.scLivingSky.state; for (const up of [.35, .5, .65, .8]) { const row = g.getImageData(Math.round(x) - 8, Math.round(y - r * up), 17, 1).data; for (let k = 4; k < row.length; k += 4) most = Math.max(most, Math.abs(row[k + 1] - row[k - 3])); } return most; }, (await page.screenshot({ scale: 'css' })).toString('base64')); expect(jump, 'from one point to the next above the sun').toBeLessThan(9);
      }
      const lost = await page.evaluate(async () => { const gl = document.querySelector('.living-sky canvas').getContext('webgl2'); navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); await new Promise(go => setTimeout(go, 200)); return [gl.isContextLost(), 'scLivingSky' in window]; }); expect(lost, route).toEqual([true, false]); expect(errors, route).toEqual([]); await context.close();
    }
    const context = await own.newContext({ ...base, viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await local(context);
    for (const route of ['/ar/videos', '/fr/music']) {
      const page = await context.newPage(); await page.goto(route); await page.addStyleTag({ content: 'html { font-size: 200% !important; scroll-behavior: auto !important; }' }); await page.bringToFront(); await expect(box(page), route).toHaveClass(/is-lit/, { timeout: 15_000 }); await page.evaluate(() => document.querySelector('main > .hero').scrollIntoView({ block: 'start' })); await page.waitForTimeout(2600); const shots = [];
      for (let i = 0; i < 2; i++) { shots.push((await page.screenshot({ scale: 'css' })).toString('base64')); await page.waitForTimeout(1500); }
      const moved = await page.evaluate(async shots => { const read = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 80, c.width, c.height - 80).data; }, [a, b] = await Promise.all(shots.map(read)); let far = 0, n = 0; for (let i = 0; i < a.length; i += 4) { n++; if (Math.abs(a[i + 1] - b[i + 1]) > 5) far++; } return far / n; }, shots); expect(moved, route).toBeGreaterThan(.02); await page.close();
    }
    await context.close();
  });
  for (const [name, kind] of [['Firefox', firefox], ['WebKit', webkit]]) test(`${name} draws the same light and never waits long for the card`, async ({}, info) => {
    test.skip(!existsSync(kind.executablePath()), 'needs this browser of Playwright'); test.setTimeout(120_000); const other = await kind.launch(), before = () => {
      const real = window.matchMedia; window.matchMedia = q => /reduced-motion: ?reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q);
      window.waited = 0; const ask = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (...a) { const t = performance.now(), r = ask.apply(this, a); window.waited = Math.max(window.waited, performance.now() - t); return r; };
    };
    try {
      for (const route of ['/history', '/saints', '/news', '/testimonies']) {
        const look = async by => { const c = await by.newContext({ viewport: { width: 1366, height: 768 }, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await local(c); await c.addInitScript(before); const page = await c.newPage(); await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); await page.waitForTimeout(1400); const png = (await page.screenshot()).toString('base64'), waited = await page.evaluate(() => window.waited);
          const data = await page.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = 60; c.height = 30; const h = Math.min(innerHeight, document.querySelector('main > .hero').getBoundingClientRect().bottom - 100); c.getContext('2d').drawImage(i, innerWidth * .56, 60, innerWidth * .44, h - 60, 0, 0, 60, 30); return [...c.getContext('2d').getImageData(0, 0, 60, 30).data]; }, png); await c.close(); return { data, waited }; };
        const a = await look(own), b = await look(other); let far = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.max(...[0, 1, 2].map(k => Math.abs(a.data[i + k] - b.data[i + k]))) > 40) far++; expect(far / 1800, route).toBeLessThan(.05); expect(b.waited, route).toBeLessThan(50);
      }
    } finally { await other.close(); }
  });
});
