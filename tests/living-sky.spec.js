// The living sky of the pages of light. Contract: docs/specs/vigil-visual-revamp.md, Part 7.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const letters = require('./helpers/letters');
const at = (...p) => path.join(__dirname, '..', ...p);
test.use({ serviceWorkers: 'block' });
const SKIES = {
  chapel: ['/history', '/saint-charbel', '/saint-charbel-tomb', '/ar/biography', '/de/biografie', '/fr/biographie'],
  sunrise: ['/news', '/videos', '/gallery', '/ar/news'],
  heaven: ['/testimonies', '/miracles/', '/privacy-policy', '/saint-charbel-oil', '/submit-testimony', '/pl/saint-charbel-medal', '/saints', '/ar/saints', '/st-rafqa', '/st-padre-pio', '/massabki-brothers', '/abouna-yaacoub', '/fr/toussaint']
};
const OTHERS = ['/', '/ar/', '/travel', '/visit-annaya', '/qadisha-valley', '/store', '/stories', '/prayer-library', '/saint-charbel-novena', '/litany-of-saint-charbel', '/ar/rosary', '/mystery-meditation', '/en/rosary'];
// Every other page that opens in this light, read from the pages themselves, with its English twin.
const LANGUAGES = ['', 'ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans'];
const PAGES = LANGUAGES.flatMap(lang => (existsSync(at(lang)) ? readdirSync(at(lang)) : []).filter(f => f.endsWith('.html')).map(f => ({ route: [lang && `/${lang}`, f.slice(0, -5)].join('/').replace(/^(?!\/)/, '/'), html: readFileSync(at(lang, f), 'utf8') }))).filter(p => /<main[^>]*site-shell/.test(p.html) && /<section class="hero[" ]/.test(p.html) && !/http-equiv="refresh"|<meta name="robots" content="[^"]*noindex/i.test(p.html)).map(({ route, html }) => ({ route, twin: /<link[^>]*hreflang="en"[^>]*>/.exec(html)?.[0].match(/href="https:\/\/marsharbel\.com([^"]*)"/)?.[1] || route }));
const box = page => page.locator('main > .hero > .living-sky');
const local = async context => {
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await arabicLetters(context);
};
// Tests that compare two engines create and isolate their own contexts below.
// Set up the default context only in tests that use it, so no third browser starts.
test.use({ context: async ({ context }, use) => { await local(context); await use(context); } });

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
    const h = document.querySelector('main > .hero'), s = getComputedStyle(h), layer = h.querySelector(':scope > .living-sky'), high = h.getBoundingClientRect().height, steps = [...h.querySelectorAll('.cta-row > .btn')].filter(e => e.getClientRects().length);
    const first = steps.filter(e => getComputedStyle(e).backgroundImage.includes('gradient'));
    const twin = document.querySelector('link[hreflang="en"]')?.href.split('/').at(-1);
    const action = twin === 'saint-charbel-movie' ? null : twin === 'saint-charbel-oil' ? steps.find(e => e.href?.endsWith('/saint-charbel-prayer-for-healing')) :
      steps.find(e => e.matches('.read-aloud-btn')) || steps.find(e => !e.matches('[aria-pressed], [aria-haspopup], [data-share], .share-btn'));
    let moves = 0;
    if (layer) { layer.remove(); moves = Math.abs(high - h.getBoundingClientRect().height); h.append(layer); }
    return { sky: s.getPropertyValue('--room') ? 'room' : s.getPropertyValue('--sky').trim(), alive: !!layer, vigil: document.documentElement.classList.contains('sc-vigil'), moves, required: !!action, chosen: first.includes(action), ink: first.map(e => getComputedStyle(e).color + ' on ' + getComputedStyle(e).backgroundImage), over: document.documentElement.scrollWidth - innerWidth };
  })); } return seen.get(route); };
  for (const { route, twin } of PAGES.filter((_, i) => i % 4 === part)) {
    const now = await look(route); if (!now.sky || now.sky === 'room') continue;
    if (now.vigil) expect(now.alive, route + ' has its living layer').toBe(true); expect(now.moves, route + ': the layer moves nothing').toBeLessThan(1); expect(now.over, route).toBeLessThanOrEqual(0);
    for (const ink of now.ink) expect(ink, route).toBe('rgb(255, 247, 227) on linear-gradient(rgb(125, 92, 47), rgb(92, 65, 29))'); expect(now.ink.length, route).toBe(Number(now.required));
    expect(now.chosen, route).toBe(now.required);
    if (twin !== route && PAGES.some(p => p.route === twin)) { const en = await look(twin); if (en.sky && en.sky !== 'room') expect(now.sky, `${route} and ${twin}`).toBe(en.sky); }
  }
});

test('Christmas Week, Oil and St Rafqa show one bronze action with legible ink', async ({ page }) => {
  for (const [route, href] of [['/saint-charbel-christmas-week', '#nine-days'], ['/st-rafqa', 'st-nimatullah'], ['/saint-charbel-oil', './saint-charbel-prayer-for-healing']]) {
    // The healing action must already be selected before Vigil arrives.
    if (route === '/saint-charbel-oil') await page.route('**/vigil.js*', request => request.abort());
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const action = page.locator(`main > .hero .cta-row > .btn[href="${href}"]`);
    await action.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(action).toBeInViewport();
    const gradients = await page.locator('main > .hero .cta-row > .btn').evaluateAll(buttons =>
      buttons.filter(e => getComputedStyle(e).backgroundImage.includes('gradient')).map(e => e.getAttribute('href')));
    expect(gradients).toEqual([href]);
    await expect(action).toHaveCSS('background-image', 'linear-gradient(rgb(125, 92, 47), rgb(92, 65, 29))');
    const readings = await letters(page, `main > .hero .cta-row > .btn[href="${href}"]`);
    expect(readings.length, route + ' visible text').toBeGreaterThan(0);
    expect(letters.bad(readings), route).toEqual([]);
    if (href === '#nine-days') {
      if (await page.evaluate(() => navigator.maxTouchPoints)) await action.tap({ timeout: 5000 });
      else await action.click({ timeout: 5000 });
      await expect(page).toHaveURL(/#nine-days$/);
      await expect(page.locator('#nine-days h2')).toBeInViewport();
    }
  }
});

for (const route of ['/de/miracles/', '/saint-charbel-christmas-week', '/privacy-policy']) {
  test(`no line runs outside the window at double text size on ${route}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sets its own window');
    for (const width of route.includes('christmas') ? [320, 980, 1024] : [320]) {
      await page.setViewportSize({ width, height: 640 });
      await page.goto(route);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; scroll-behavior: auto !important; }' });
      await page.evaluate(() => document.fonts.ready);
      if (route.includes('miracles')) await expect(page.locator('main > .hero h1')).toHaveCSS('hyphens', 'manual');
      if (route.includes('christmas')) {
        const calendar = page.locator('.cw-cal');
        const days = await calendar.evaluate(list => {
          const min = Math.min(list.clientWidth, 5 * parseFloat(getComputedStyle(document.documentElement).fontSize));
          return [...list.querySelectorAll('li b')].filter(day => {
            const r = document.createRange(); r.selectNodeContents(day);
            return r.getClientRects().length === 1 && day.parentElement.getBoundingClientRect().width >= min - 1;
          }).map(day => day.textContent);
        });
        expect(days, 'Dates stay together and the entries have room at ' + width).toHaveLength(14);
      }
      if (route === '/privacy-policy') {
        const app = page.locator('main .policy-list > li').filter({ hasText: 'iPhone' }).first();
        await expect(app).toHaveCSS('min-inline-size', '0px');
        await expect(app).toHaveCSS('overflow-wrap', 'anywhere');
      }
      const out = await page.evaluate(() => {
        // Hidden answers can retain a previous viewport's line boxes. Read the open answers too.
        document.querySelectorAll('main details').forEach(d => { d.open = true; });
        const main = document.querySelector('main'), walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), r = document.createRange(), bad = [];
        for (let node; (node = walker.nextNode());) {
          if (!node.data.trim() || node.parentElement.closest('script, style, .sr, .enc-said')) continue;
          r.selectNodeContents(node);
          if ([...r.getClientRects()].some(b => b.width > 0 && (b.left < -1 || b.right > innerWidth + 1))) bad.push(node.data.trim().slice(0, 50));
        }
        return { lines: bad, over: document.documentElement.scrollWidth - innerWidth };
      });
      expect(out, route + ' at ' + width).toEqual({ lines: [], over: 0 });
    }
  });
}

test('nobody waits for a photograph: at first only its colors are there', async ({ page }) => {
  const asked = []; page.on('request', r => { if (r.url().includes('/media/sky/')) asked.push(r.url()); }); await page.route('**/vigil.js*', r => r.abort());
  for (const route of ['/history', '/saints', '/news', '/testimonies']) { await page.goto(route); await page.waitForTimeout(300); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage), route).not.toContain('/media/sky/'); }
  expect(asked).toEqual([]); await page.evaluate(() => document.documentElement.classList.add('sc-sky-still')); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage)).toContain('/media/sky/heaven-');
});

test('no opening draws a ring around the sun', async ({}, info) => {
  test.skip(info.project.name !== 'laptop', 'no page is needed');
  // A circle from a formula ran into the titles of the saints and looked drawn with a compass. They open under the golden clouds.
  expect(readFileSync(at('living-sky.js'), 'utf8')).not.toMatch(/halo|mock sun/i); expect(readFileSync(at('styles.css'), 'utf8')).not.toMatch(/--sky:\s*halo/);
});

test('Saint of the Day reserves sky above the picture before the first draw', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'checks the initial portrait');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/living-sky.js*', route => route.abort());
  const space = () => page.locator('main > .hero').evaluate(hero => {
    const photo = hero.querySelector('.hero-figure').getBoundingClientRect();
    return [photo.top, photo.top - hero.querySelector('p').getBoundingClientRect().bottom];
  });
  await page.goto('/it/saint-of-the-day');
  await page.evaluate(() => document.fonts.ready);
  await expect(box(page)).toHaveCount(0);
  const [top, gap] = await space();
  expect(gap).toBeGreaterThan(60);
  await page.unroute('**/living-sky.js*');
  await paper(page); await page.reload(); await expect(box(page)).toHaveClass(/is-lit/);
  await page.evaluate(() => document.fonts.ready);
  expect(Math.abs((await space())[0] - top)).toBeLessThan(1);
});

test('the sunrise clears the photograph and caption in every Saint of the Day opening', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows');
  test.setTimeout(120_000);
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  const pages = PAGES.filter(({ twin }) => twin === '/saint-of-the-day');
  expect(pages).toHaveLength(12);
  for (const { route } of pages) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route); await expect(box(page), route).toHaveClass(/is-lit/);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[390, 844], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      const clear = () => box(page).evaluate(el => {
        const b = el.getBoundingClientRect(), [u, v, r] = window.last.uSun;
        const rtl = document.dir === 'rtl', x = rtl ? b.right - u : b.left + u, y = b.top + v;
        const figure = el.parentElement.querySelector('.hero-figure').getBoundingClientRect();
        const words = document.createRange(); words.selectNodeContents(el.parentElement.querySelector('p'));
        const end = words.getBoundingClientRect().bottom;
        const side = rtl ? x - figure.right : figure.left - x;
        return window.scLivingSky.state.kind === 'sunrise' && window.last.uBox[0] === innerWidth &&
          x > 24 && x < innerWidth - 24 && r > 48 && y > end + 16 && y < b.bottom - 32 &&
          (innerWidth < 1000 ? y < figure.top - 22 : side > r);
      });
      await expect.poll(clear, { message: route + ' ' + width }).toBe(true);
    }
  }
});

test('the sun follows the last line of News as the words wrap in either direction', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own windows');
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/news', '/ar/news']) {
    await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[390, 844], [320, 640], [740, 360]]) {
      await page.setViewportSize({ width, height });
      for (const size of [16, 32]) {
        await page.evaluate(async px => {
          document.documentElement.style.setProperty('font-size', px + 'px', 'important');
          for (let i = 0; i < 3; i++) await new Promise(done => requestAnimationFrame(done));
        }, size);
        const clear = () => box(page).evaluate(el => {
          const b = el.getBoundingClientRect(), y = b.top + window.last.uSun[1];
          const lines = document.createRange(); lines.selectNodeContents(el.parentElement.querySelector('p'));
          return Math.round(b.height) === window.last.uBox[1] && window.last.uBox[0] === innerWidth &&
            y > lines.getBoundingClientRect().bottom + 14 && b.bottom - y > 35;
        });
        await expect.poll(clear, { message: [route, width, size].join(' ') }).toBe(true);
      }
    }
  }
});

test('golden light opens below the menu and sunrise stays low above the cloud bank', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows');
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/testimonies', '/news']) {
      await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/);
      const { gap, level, below } = await box(page).evaluate(el => {
        const b = el.getBoundingClientRect(), y = window.last.uSun[1];
        const words = document.createRange(); words.selectNodeContents(el.parentNode.querySelector('p'));
        return { gap: y + b.top - document.querySelector('.topbar').getBoundingClientRect().bottom, level: y / b.height, below: y + b.top - words.getBoundingClientRect().bottom };
      });
      expect(gap, route).toBeGreaterThan(46);
      if (route === '/news') {
        expect(level).toBeGreaterThan(.6);
        if (width === 390) {
          expect(below).toBeGreaterThan(14); // The source clears the last word.
          expect(level).toBeLessThan(.86); // It is still above the fade to ivory.
        }
      }
      else expect(level).toBeLessThan(.5);
    }
  }
});

test('the verse follows the clouds closely on both Letters pages', async ({ page }) => {
  await paper(page);
  for (const route of ['/testimonies', '/ar/testimonies']) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const space = await page.evaluate(() => {
      const hero = document.querySelector('main > .hero'), verse = hero.nextElementSibling.querySelector('figure');
      const top = verse.getBoundingClientRect().top;
      return { belowClouds: top - hero.getBoundingClientRect().bottom, belowButton: top - hero.querySelector('.cta-row').getBoundingClientRect().bottom };
    });
    expect(space.belowButton, route).toBeGreaterThan(50);
    expect(space.belowClouds, route).toBeLessThan(16);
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

test('the brake: made-up phones, and both scripts brake alike', async ({}, info) => {
  test.skip(info.project.name !== 'laptop', 'no page is needed');
  // Exercise the actual shared resolution governor independently of the five-second arrival.
  const { resolution: make } = require('../scene-clock.js');
  for (const file of ['prayer-room.js', 'living-sky.js']) expect(readFileSync(at(file), 'utf8')).toContain("import('/scene-clock.js?v=20261230-4')");
  const run = (gap, seconds = 60) => { const b = make(), log = [1]; let t = 0, sum = 0, n = 0; while (t < seconds) { const g = gap(b.fine ** 2, t); t += g; sum += Math.min(g, .2); if (++n === 45 || sum > 1.6) { b.judge(sum / n); n = sum = 0; if (b.fine !== log.at(-1)) log.push(b.fine); } } return { end: b.fine, log }; };
  const beat = ms => Math.ceil(ms / 16.7 - 1e-6) * .0167;
  expect(run(() => .0167).log, 'a fast phone is left alone').toEqual([1]);
  expect(run(() => .0333).log, 'a battery is saved: one try, then the fine picture for good').toEqual([1, .71, 1]);
  expect(run((p, t) => t < 20 ? .0167 : .0333).end, 'it starts to save in the middle').toBe(1);
  expect(run((p, t) => t < 3 ? .045 : .0167).end, 'slow only while the page loads').toBe(1);
  expect(run((p, t) => t < 3 ? .06 : .0333).end, 'slow while the page loads, then saving').toBe(1);
  expect(run(p => beat(10 + 110 * p)).end, 'really slow').toBe(.5);
  expect(run(p => p > .6 ? .0333 : .0167, 20).end, 'half the points bring every beat').toBe(.71);
  expect(run(() => 1.25, 200).end, 'nothing helps').toBe(.5);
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
  const startChrome = () => chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== 'laptop') return; own = await startChrome(); const page = await own.newPage();
    real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }); await page.close();
  });
  test.afterAll(() => own?.close());
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== 'laptop', 'opens its own windows');
    test.skip(!real, 'needs a real graphics card');
    if (!own.isConnected()) own = await startChrome();
  });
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
    test.skip(!existsSync(kind.executablePath()), 'needs this browser of Playwright'); test.setTimeout(120_000); const before = () => {
      const real = window.matchMedia; window.matchMedia = q => /reduced-motion: ?reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q);
      window.waited = 0; const ask = WebGL2RenderingContext.prototype.getProgramParameter; WebGL2RenderingContext.prototype.getProgramParameter = function (...a) { const t = performance.now(), r = ask.apply(this, a); window.waited = Math.max(window.waited, performance.now() - t); return r; };
    };
    const look = async (by, route) => { const c = await by.newContext({ viewport: { width: 1366, height: 768 }, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await local(c); await c.addInitScript(before); const page = await c.newPage(); await page.goto(route); await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); await page.waitForTimeout(1400); const png = (await page.screenshot()).toString('base64'), waited = await page.evaluate(() => window.waited);
      const data = await page.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = 60; c.height = 30; const h = Math.min(innerHeight, document.querySelector('main > .hero').getBoundingClientRect().bottom - 100); c.getContext('2d').drawImage(i, innerWidth * .56, 60, innerWidth * .44, h - 60, 0, 0, 60, 30); return [...c.getContext('2d').getImageData(0, 0, 60, 30).data]; }, png); await c.close(); return { data, waited }; };
    // Compare the same pixels without holding two graphics cards at once.
    const samples = new Map();
    for (const route of ['/history', '/saints', '/news', '/testimonies']) samples.set(route, await look(own, route));
    await own.close();
    const other = await kind.launch();
    try {
      // Firefox gives the last Arabic line a taller ink box. Leave room for the sun above the fade.
      const context = await other.newContext({ viewport: { width: 740, height: 360 }, reducedMotion: 'reduce', baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' });
      await local(context);
      const page = await context.newPage();
      await page.goto('/ar/news');
      await expect(box(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
      await page.evaluate(() => document.fonts.ready);
      const gap = await box(page).evaluate(el => el.getBoundingClientRect().height - window.scLivingSky.state.sun[1]);
      expect(gap).toBeGreaterThan(35);
      await context.close();
      for (const [route, a] of samples) {
        const b = await look(other, route); let far = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.max(...[0, 1, 2].map(k => Math.abs(a.data[i + k] - b.data[i + k]))) > 40) far++; expect(far / 1800, route).toBeLessThan(.05); expect(b.waited, route).toBeLessThan(50);
      }
    } finally { await other.close(); }
  });
});

// Chrome 109, the last one for Windows 7 and 8.1, says yes to `selector(&)` and nests nothing; it cannot count only some children either. A real one was looked at on 2026-12-30.
test('a browser that only claims to nest styles keeps the golden opening, whole', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'opens its own window'); const old = await browser.newContext({ baseURL, viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' }); await local(old);
  await old.route(/\.css(\?|$)/, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replaceAll('animation-composition', 'not-known').replace(/:nth-(last-)?child\((\d+) of/g, ':nth-not-known($2 of') }); });
  const page = await old.newPage();
  for (const route of ['/how-did-saint-charbel-die', '/st-padre-pio', '/saint-charbel-tomb', '/saint-charbel-prayer-for-healing', '/saint-charbel-novena']) {
    await page.goto(route, { waitUntil: 'load' }); await page.waitForTimeout(400); await expect(page.locator('.living-sky, .prayer-room'), route).toHaveCount(0);
    const at = await page.evaluate(() => { const box = s => document.querySelector('main > .hero > ' + s).getBoundingClientRect(), k = box('.kicker'), h = box('h1'), f = box('.hero-figure'); return { gap: h.top - k.bottom, words: h.width, beside: f.left - h.right, level: h.top - f.top }; });
    expect(at.gap, `${route}: the title follows the small line`).toBeLessThan(60); expect(at.words, `${route}: the title has its whole column`).toBeGreaterThan(480); expect(at.beside, `${route}: the photograph stands beside it`).toBeGreaterThan(8); expect(at.level, route).toBeLessThan(120);
  }
  await old.close();
});

test('every gate for nested styles also asks for what came with them, and no question stands inside a drawn part', () => {
  let gates = 0;
  for (const file of readdirSync(at('.')).filter(f => f.endsWith('.css'))) {
    const css = readFileSync(at(file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), open = [];
    for (const [ask] of css.matchAll(/@supports (?!not )[^{]*selector\(&\)[^{]*/g)) { gates++; expect(ask, file).toContain('(animation-composition:'); }
    for (const [part] of css.matchAll(/[^{}"]*(?:"[^"]*"[^{}"]*)*[{}]/g)) {
      if (part.endsWith('}')) { open.pop(); continue; }
      const head = part.slice(0, -1).split(';').pop().trim(); // Before Chrome 130 and Safari 18.2 what stands in such a question is lost.
      if (/^@(media|supports|container)/.test(head)) expect(open.filter(h => /::(before|after)$/.test(h)), `${file}: ${head}`).toEqual([]);
      if (head.startsWith('@supports')) expect(open.filter(h => h && !h.startsWith('@')).map(h => h.slice(0, 80)), `${file}: Safari 16.5 forgets the rule around ${head}`).toEqual([]);
      open.push(head);
    }
  }
  expect(gates).toBeGreaterThan(1);
});

test('no script asks in words that stop it in an older browser', () => {
  // Firefox knows :has() from 121 on, and an unknown selector ends the script. Safari before 16.4 refuses a whole file for one look behind.
  for (const file of readdirSync(at('.')).filter(f => f.endsWith('.js') && !/\.min\.js$/.test(f))) {
    const code = readFileSync(at(file), 'utf8'); expect(code.match(/(?:querySelector(?:All)?|matches|closest)\([^)]*:has\([^)]*\)/g), file).toBeNull(); expect(code.match(/\(\?<[=!]/g), file).toBeNull();
  }
});
