// The mountain of prayer and Praying with the Angels: a stranger finds both from every page, in every language, and nothing of it is in his way.
// docs/home-doors.md. Names and addresses: scripts/qa/test_ways.py compares them with the catalogs and with the registry.
const { test, expect } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
const LANGS = ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans'];
const home = lang => (lang ? `/${lang}/` : '/');
const LIBRARY = { '': '/prayer-library', ar: '/ar/prayer-library', fr: '/fr/prieres', es: '/es/oraciones', pt: '/pt/oracoes', it: '/it/preghiere', de: '/de/gebete', pl: '/pl/modlitwy', ru: '/ru/molitvy' };
const library = lang => LIBRARY[lang] || '/prayer-library'; // Hindi, Thai and Chinese have no library of their own yet.
const doors = '.home-ways > .way-door', scene = /\/(ways-scene\.js|media\/ways\/(caves|monk)|media\/prayer\/angel-tall)/;

test.use({ serviceWorkers: 'block', launchOptions: async ({ browserName }, use) => {
  if (browserName !== 'chromium') return use({});
  await use({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
} });
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'other sizes are set inside the tests');
  test.setTimeout(120000);
  await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, route => route.abort());
  await arabicLetters(context);
  await context.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { runner: 'look' };
    window.drawn = 0;
    const gl = window.WebGL2RenderingContext?.prototype, draw = gl?.drawArrays, read = gl?.getParameter;
    if (!gl) return;
    gl.getParameter = function (p) { const value = read.call(this, p); return p === 0x9246 && /swiftshader|llvmpipe/i.test(value) ? 'QA' : value; }; // On the build server run the real picture on its software card too.
    gl.drawArrays = function (...args) { if (this.canvas.isConnected && this.canvas.closest?.('.way-door')) window.drawn++; return draw.apply(this, args); };
  });
});
const shown = img => img.evaluate(i => i.complete && i.naturalWidth > 0 && /\/media\/ways\//.test(i.currentSrc));
const near = page => page.evaluate(() => document.querySelector('.home-ways').scrollIntoView({ block: 'center', behavior: 'instant' }));

test('the two doors stand directly under the opening of every homepage, large, and each picture is the link', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  for (const lang of LANGS) {
    await page.goto(home(lang), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(() => [...document.querySelectorAll('.home-ways > .way-door')].map(door => {
      const r = door.getBoundingClientRect(), view = door.querySelector('.way-view').getBoundingClientRect(), name = door.querySelector('h2').getBoundingClientRect();
      return { path: door.pathname, top: r.top + scrollY, left: r.left, right: r.right, height: r.height, whole: Math.abs(view.width - r.width) < 2 && Math.abs(view.height - r.height) < 2, inside: name.left >= r.left && name.right <= r.right && name.bottom <= r.bottom };
    }));
    const { innerHeight: high, innerWidth: wide, opening } = await page.evaluate(() => ({ innerHeight, innerWidth, opening: document.querySelector('.home-cinematic-hero a:last-of-type').getBoundingClientRect().bottom + scrollY }));
    expect(found, lang).toHaveLength(2);
    expect(found[0].path, lang).toBe(library(lang));
    for (const door of found) {
      expect(door.height, lang).toBeGreaterThanOrEqual(high * .6);
      expect(door.whole && door.inside, lang).toBe(true);
      expect(door.left >= 0 && door.right <= wide, lang).toBe(true);
    }
    expect(found[0].top, `${lang}: nothing lies on the buttons of the opening`).toBeGreaterThan(opening);
    expect(found[0].top, `${lang}: they begin where the first window ends`).toBeLessThan(high * 1.12);
    if (phone) expect(found[1].top, lang).toBeGreaterThan(found[0].top + found[0].height); else expect(found[1].top, lang).toBe(found[0].top);
  }
});

test('one tap leads from the homepage to the caves and to the angel', async ({ page }) => {
  for (const lang of ['', 'fr', 'ar', 'th']) {
    for (const index of [0, 1]) {
      await page.goto(home(lang), { waitUntil: 'load' });
      const door = page.locator(doors).nth(index), path = await door.evaluate(a => a.pathname);
      await door.scrollIntoViewIfNeeded();
      // Whatever lies on the picture, a tap in its middle belongs to the link.
      expect(await door.evaluate(a => { const r = a.getBoundingClientRect(); return a.contains(document.elementFromPoint(r.left + r.width / 2, Math.max(r.top, 0) + (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / 2)); }), lang).toBe(true);
      await door.click();
      await page.waitForURL(url => url.pathname === path);
      await expect(page.locator('h1').first()).toBeVisible();
    }
  }
});

test('the menu shows both places with their picture: two taps from any page, and they are the first lines of the list', async ({ page }) => {
  for (const lang of LANGS) {
    await page.goto(lang ? `/${lang}/history` : '/history', { waitUntil: 'load' }).catch(() => {});
    if (!(await page.locator('.sc-menu-btn').count())) await page.goto(home(lang), { waitUntil: 'load' });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.sc-menu-scene'), 'no picture before the menu opens').toHaveCount(0);
    await page.locator('.sc-menu-btn').click();
    const pictures = page.locator('.sc-menu-door');
    await expect(pictures, lang).toHaveCount(2);
    await expect(page.locator('.sc-menu-scene')).toHaveCount(2);
    const list = await page.evaluate(() => [...document.querySelector('.links a[href$="#find-a-prayer"]').closest('.nav-sub').querySelectorAll('a')].slice(0, 3).map(a => [a.pathname, a.hash, a.hreflang]));
    const shown = await pictures.evaluateAll(all => all.map(a => [a.pathname, a.hash, a.hreflang]));
    expect(shown, lang).toEqual(list.slice(0, 2));
    expect(shown[0][0], lang).toBe(library(lang));
    expect(list[2][1], lang).toBe('#find-a-prayer');
    for (const n of [0, 1]) {
      await expect(pictures.nth(n)).toBeInViewport({ ratio: 1 });
      expect(await pictures.nth(n).evaluate(a => a.scrollWidth <= a.clientWidth + 1 && a.getBoundingClientRect().height >= 44), `${lang}: the name fits`).toBe(true);
    }
    if (['', 'ar', 'fr'].includes(lang)) {
      await pictures.nth(1).click();
      await page.waitForURL(url => url.pathname === shown[1][0]);
    }
  }
});

test('on a computer the list names both first, and the pictures stand below it where there is room', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'the wide form of the menu');
  for (const [path, width, height] of [['/news', 1366, 768], ['/saint-charbel-prayer-for-anxiety', 1440, 900], ['/ar/news', 1366, 768], ['/de/gebete', 1366, 768], ['/news', 1280, 700]]) {
    await page.setViewportSize({ width, height });
    await page.goto(path, { waitUntil: 'load' });
    await page.locator('.sc-menu-btn').click();
    await page.waitForTimeout(700);
    if (path === '/news') await expect(page.locator('.sc-menu-doors')).toBeVisible({ visible: height > 749 });
    for (const place of await page.locator('.nav-group > .sc-menu-place').all()) {
      await place.focus();
      const clash = await page.evaluate(() => {
        const box = document.querySelector('.sc-menu-doors'), list = document.querySelector('[aria-expanded="true"] + .nav-sub');
        if (!box.getClientRects().length || getComputedStyle(box).visibility === 'hidden' || !list) return '';
        const top = box.getBoundingClientRect().top;
        return [...list.querySelectorAll('a')].filter(a => a.getBoundingClientRect().bottom > top).map(a => a.textContent).join();
      });
      expect(clash, `${path} ${width}`).toBe('');
    }
  }
});

test('nothing of the moving picture is loaded before the page is there and a door is near', async ({ page }) => {
  const asked = [];
  let loaded = false;
  page.on('request', r => { if (scene.test(r.url())) asked.push([new URL(r.url()).pathname, loaded]); });
  await page.goto('/', { waitUntil: 'load' });
  loaded = true;
  expect(asked, 'before the page is loaded').toEqual([]);
  expect(await page.locator(`${doors} img`).evaluateAll(all => all.map(i => [i.loading, i.getAttribute('fetchpriority')]))).toEqual([['lazy', 'low'], ['lazy', 'low']]);
  await near(page);
  await expect.poll(() => asked.length, { timeout: 30000 }).toBeGreaterThan(0);
  // The same page, opened far below the doors: nobody asks for them.
  await page.goto('about:blank');
  asked.length = 0;
  await page.goto('/#follow-us', { waitUntil: 'load' });
  await page.waitForTimeout(3500);
  expect(asked).toEqual([]);
});

test('the doors live, the stop button holds them, and they go on', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  const drawn = () => page.evaluate(() => window.drawn);
  await expect.poll(drawn, { timeout: 60000 }).toBeGreaterThan(20);
  await expect(page.locator(`${doors} canvas`).first()).toHaveCSS('pointer-events', 'none');
  await page.locator('.sc-motion').evaluate(b => b.click());
  await page.waitForTimeout(400);
  const held = await drawn();
  await page.waitForTimeout(900);
  expect(await drawn(), 'held').toBe(held);
  await page.locator('.sc-motion').evaluate(b => b.click());
  await expect.poll(drawn, { timeout: 30000 }).toBeGreaterThan(held + 5);
});

for (const [name, prepare] of [
  ['with less motion', async page => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['when somebody saves data', async page => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }))],
  ['without WebGL', async page => page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; })],
]) test(`${name} the doors are complete as still pictures`, async ({ page }) => {
  await prepare(page);
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  await page.waitForTimeout(3000);
  await expect(page.locator(`${doors} .way-live`)).toHaveCount(0);
  for (const picture of await page.locator(`${doors} img`).all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => shown(picture)).toBe(true);
  }
});

test('nothing moves in its place while the doors arrive', async ({ page }, info) => {
  test.skip(info.project.use.browserName === 'webkit' || info.project.use.browserName === 'firefox', 'only Chromium tells');
  for (const path of ['/', '/prayer-library', '/fr/prieres', '/saint-charbel-prayer-for-anxiety']) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => { window.shifts = []; new PerformanceObserver(list => list.getEntries().forEach(e => { if (!e.hadRecentInput && e.value > .001) window.shifts.push([+e.value.toFixed(4), e.sources.map(s => s.node?.className || s.node?.nodeName)]); })).observe({ type: 'layout-shift', buffered: true }); });
    await page.waitForTimeout(1500);
    const door = page.locator('.way-door, .way-back').first();
    await door.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.shifts), path).toEqual([]);
  }
});

test('the angel stands directly under the mountain and before the finder, and under the entrance of the other libraries', async ({ page }) => {
  await page.goto('/prayer-library', { waitUntil: 'load' });
  const order = await page.evaluate(() => ['.prayer-valley', '.way-near', '#find-a-prayer'].map(s => document.querySelector(s).getBoundingClientRect().top + scrollY));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  for (const path of ['/prayer-library', '/ar/prayer-library', '/fr/prieres', '/de/gebete', '/saint-charbel-prayers', '/en/prayers']) {
    await page.goto(path, { waitUntil: 'load' });
    const door = page.locator('.way-near > .way-door');
    await expect(door).toHaveCount(1);
    await door.scrollIntoViewIfNeeded();
    await expect.poll(() => shown(door.locator('img'))).toBe(true);
    const goal = await door.evaluate(a => a.pathname);
    await door.click();
    await page.waitForURL(url => url.pathname === goal);
  }
});

test('every prayer of the mountain has its way back on the first screen', async ({ page }, info) => {
  await page.goto('/prayer-library', { waitUntil: 'load' });
  const caves = await page.locator('.pv-cave').evaluateAll(all => all.map(a => a.pathname));
  expect(caves).toHaveLength(12);
  for (const path of [...caves, '/ar/saint-charbel-prayer-for-anxiety', '/ar/novena', '/fr/neuvaine']) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const back = page.locator('.hero > .way-back');
    await expect(back, path).toHaveCount(1);
    if (info.project.name === 'phone') await expect(back, path).toBeInViewport({ ratio: 1 });
    expect((await back.boundingBox()).height, path).toBeGreaterThanOrEqual(44);
    expect(await back.evaluate(a => a.pathname), path).toBe(path.startsWith('/ar') ? '/ar/prayer-library' : path.startsWith('/fr') ? '/fr/prieres' : '/prayer-library');
  }
});

test('every name can be read on its picture, and enlarged letters stay inside', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  const light = rgb => rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  // The brightest colour behind the letters.
  const brightest = async shot => page.evaluate(async bytes => {
    const map = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' })), canvas = new OffscreenCanvas(map.width, map.height), pen = canvas.getContext('2d');
    pen.drawImage(map, 0, 0);
    const data = pen.getImageData(0, 0, map.width, map.height).data;
    let most = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) if (data[i] * 2 + data[i + 1] * 7 + data[i + 2] > most[0] * 2 + most[1] * 7 + most[2]) most = [data[i], data[i + 1], data[i + 2]];
    return most;
  }, [...shot]);
  for (const [path, part] of [['/', doors], ['/de/', doors], ['/prayer-library', '.way-near > .way-door'], ['/ar/prayer-library', '.way-near > .way-door'], ['/daily-prayer', '.way-near > .way-door']]) {
    for (const [width, letters] of [[390, 100], [320, 200], [1366, 100]]) {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path, { waitUntil: 'load' });
      await page.evaluate(size => { document.documentElement.style.setProperty('font-size', `${size}%`, 'important'); return document.fonts.ready; }, letters);
      for (const door of await page.locator(part).all()) {
        await door.scrollIntoViewIfNeeded();
        await expect.poll(() => shown(door.locator('img'))).toBe(true);
        const texts = await door.locator('h2, .way-note, .launch-english-qualifier').all();
        for (const text of texts) {
          const fits = await text.evaluate(el => { const box = el.closest('.way-door').getBoundingClientRect(), area = document.createRange(); area.selectNodeContents(el); return [...area.getClientRects()].every(r => r.left >= box.left && r.right <= box.right + 1 && r.bottom <= box.bottom); });
          expect(fits, `${path} ${width} ${letters}%`).toBe(true);
          const [ink, size] = await text.evaluate(el => { const s = getComputedStyle(el), found = [s.color.match(/\d+/g).slice(0, 3).map(Number), parseFloat(s.fontSize)]; el.style.setProperty('color', 'transparent', 'important'); el.style.setProperty('text-shadow', 'none', 'important'); return found; });
          await text.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); // Away from the bar at the top.
          await page.waitForTimeout(150);
          const behind = await brightest(await text.screenshot());
          expect((light(ink) + .05) / (light(behind) + .05), `${path} ${width} ${letters}% ${size}px`).toBeGreaterThanOrEqual(size >= 24 ? 3 : 4.5);
        }
      }
    }
  }
});
