// The mountain of prayer and Praying with the Angels: a stranger finds both from every page, in every language, and nothing of it is in his way.
// docs/home-doors.md. Names and addresses: scripts/qa/test_ways.py compares them with the catalogs and with the registry.
const { test, expect } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
const LANGS = ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans'];
const home = lang => (lang ? `/${lang}/` : '/');
const LIBRARY = { '': '/prayer-library', ar: '/ar/prayer-library', fr: '/fr/prieres', es: '/es/oraciones', pt: '/pt/oracoes', it: '/it/preghiere', de: '/de/gebete', pl: '/pl/modlitwy', ru: '/ru/molitvy' };
const library = lang => LIBRARY[lang] || '/prayer-library'; // Hindi, Thai and Chinese have no library of their own yet.
const OWN = Object.keys(LIBRARY).filter(Boolean).map(library); // These have no mountain. A pair of low doors leads to the English one and to the angels.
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
const shown = img => img.evaluate(i => i.complete && i.naturalWidth > 0 && /\/media\/(ways|menu)\//.test(i.currentSrc));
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

test('nothing of the moving picture is loaded before the page is there, somebody moves and a door is near', async ({ page }, info) => {
  const asked = [];
  let loaded = false;
  page.on('request', r => { if (scene.test(r.url())) asked.push([new URL(r.url()).pathname, loaded]); });
  await page.goto('/', { waitUntil: 'load' });
  loaded = true;
  expect(asked, 'before the page is loaded').toEqual([]);
  // Whoever only looks at the opening pays nothing for it. Where a door already stands in the first window it may begin by itself.
  const below = await page.locator(doors).first().evaluate(e => e.getBoundingClientRect().top >= innerHeight * .9);
  if (info.project.name === 'phone') expect(below).toBe(true);
  await page.waitForTimeout(3500);
  if (below) expect(asked, 'nobody has moved yet').toEqual([]);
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

test('a phone is turned while the doors live, are stopped or rest behind the menu: no picture is pulled out of shape', async ({ page }, info) => {
  const { width, height } = info.project.use.viewport;
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  await page.waitForFunction(selector => document.querySelectorAll(`${selector} canvas`).length === 2, doors, { timeout: 60000 });
  const worst = () => page.evaluate(selector => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(() => go(Math.max(...[...document.querySelectorAll(`${selector} canvas`)].map(c => Math.abs(c.width / c.height / (c.clientWidth / c.clientHeight) - 1))))))), doors);
  const turned = async how => { for (const [w, h] of [[height, width], [width, height], [width, height - 90], [width, height]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForFunction(w => innerWidth === w, w); expect(await worst(), `${how}, ${w}x${h}`).toBeLessThan(.02); } };
  await turned('alive');
  await page.locator('.sc-motion').evaluate(b => b.click());
  const held = await page.evaluate(() => window.drawn);
  await turned('stopped');
  expect(await page.evaluate(() => window.drawn) - held, 'each new shape is drawn, and nothing more').toBeLessThanOrEqual(24);
  await page.locator('.sc-motion').evaluate(b => b.click());
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
  await turned('behind the menu');
});

// The numbers are the milliseconds between two pictures. The scene stands still here: only the test counts.
test('a page that stands still for a moment keeps the fine picture; a phone that is really slow gets a lighter one, and at last a still one', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on every size');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const story = async (...runs) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.addScriptTag({ url: '/ways-scene.js' });
    return page.evaluate(runs => runs.map(([pictures, ...gaps]) => { for (let i = 0; i < pictures; i++) window.scWays.judge(gaps[i % gaps.length]); const [door] = window.scWays.state; return door.over ? 'still' : door.level; }), runs);
  };
  expect(await story([13, 16.7], [1, 190], [13, 16.7], [1, 900], [140, 16.7]), 'the page was busy twice').toEqual([0, 0, 0, 0, 0]);
  expect(await story([14, 40], [14, 20], [14 * 10, 16.7], [14 * 12, 16.7]), 'busy for longer: lighter, and after some seconds fine again').toEqual([1, 1, 1, 0]);
  expect(await story([14, 33.4], [14, 33.4], [140, 33.4]), 'it only saves its battery: fewer points win no time').toEqual([1, 0, 0]);
  expect(await story([13, 33.4], [1, 190], [14, 33.4], [140, 33.4]), 'the same with a hitch').toEqual([0, 1, 0, 0]);
  expect(await story([14, 16.7, 50], [14, 16.7, 50], [140, 16.7, 50]), 'one picture quick, one slow').toEqual([1, 0, 0]);
  expect(await story([14, 60], [14, 30], [14, 30], [140, 20]), 'lighter pictures help').toEqual([1, 2, 1, 1]);
  expect(await story([14, 250], [14, 250], [14, 250]), 'nothing helps: the finished picture').toEqual([1, 2, 'still']);
  // Whatever made the page busy may end slowly. That looks like a slow phone, but it does not stay so.
  expect(await story([14, 45], [14, 38], [14, 32], [14 * 21, 16.7], [14 * 21, 16.7], [14 * 21, 16.7]), 'busy, and slowly quiet again: the fine picture returns').toEqual([1, 2, 2, 1, 0, 0]);
  expect(await story([14, 45], [14, 35], [14, 28], [14 * 21, 16.7], [14, 35], [14, 28], [14 * 80, 16.7], [14, 16.7]), 'a slow phone that seemed quiet for a while is asked more rarely').toEqual([1, 2, 2, 1, 2, 2, 2, 1]);
});

for (const [name, prepare] of [
  ['after the movement was stopped on another page', async page => page.addInitScript(() => localStorage.setItem('scStill', '1'))],
  ['with less motion', async page => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['when somebody saves data', async page => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }))],
  ['without WebGL', async page => page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; })],
]) test(`${name} the doors are complete as still pictures`, async ({ page }) => {
  await prepare(page);
  const asked = [];
  page.on('request', r => { if (scene.test(r.url())) asked.push(new URL(r.url()).pathname); });
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  await page.waitForTimeout(3000);
  await expect(page.locator(`${doors} .way-live`)).toHaveCount(0);
  if (name !== 'without WebGL') expect(asked, 'and nothing of the scene is loaded').toEqual([]);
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

test('the angel stands directly under the mountain and before the finder, and under the entrance of the other libraries, with the mountain beside him', async ({ page }) => {
  await page.goto('/prayer-library', { waitUntil: 'load' });
  const order = await page.evaluate(() => ['.prayer-valley', '.way-near', '#find-a-prayer'].map(s => document.querySelector(s).getBoundingClientRect().top + scrollY));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  for (const path of ['/prayer-library', '/saint-charbel-prayers', '/en/prayers', '/ar/prayers', ...OWN]) {
    await page.goto(path, { waitUntil: 'load' });
    const all = page.locator('.way-near > .way-door'), goals = await all.evaluateAll(all => all.map(a => a.pathname));
    expect(goals, path).toHaveLength(OWN.includes(path) ? 2 : 1);
    // The homepage of these languages shows the mountain on the door to their library, so there it can be entered.
    if (OWN.includes(path)) expect(goals[0], path).toBe('/prayer-library');
    for (const [index, goal] of goals.entries()) {
      if (index || !['/fr/prieres', '/ar/prayer-library'].includes(path)) await page.goto(path, { waitUntil: 'load' });
      await all.nth(index).scrollIntoViewIfNeeded();
      await expect.poll(() => shown(all.nth(index).locator('img')), path).toBe(true);
      await all.nth(index).click();
      await page.waitForURL(url => url.pathname === goal);
      await expect(page.locator(goal === '/prayer-library' ? '.pv-cave' : '.angel-verse')).toHaveCount(goal === '/prayer-library' ? 12 : 8);
    }
  }
});

// How far down the first prayer may begin is asked in prayer-mountain.spec.js (two windows).
test('the door of the library lies: low on a phone, the whole foot beside the name, and nothing of it runs into its neighbours', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  for (const path of ['/prayer-library', '/ar/prayers', '/en/prayers', '/saint-charbel-prayers']) {
    for (const [width, height] of [[320, 568], [375, 548], [360, 640], [390, 664], [390, 844], [430, 932], [820, 1180]]) {
      await page.setViewportSize({ width, height });
      await page.goto(path, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const at = await page.evaluate(() => {
        const box = e => e.getBoundingClientRect(), near = document.querySelector('.way-near'), door = near.firstElementChild, name = box(door.querySelector('.way-name')), go = box(door.querySelector('.way-go')), d = box(door);
        return { width: d.width, height: d.height, inside: name.top >= d.top && name.bottom <= d.bottom && go.bottom <= d.bottom + 1, clear: go.height < 1 || go.top >= name.bottom - 1 || go.left >= name.right - 1 || go.right <= name.left + 1, above: d.top - box(near.previousElementSibling).bottom, below: box(near.nextElementSibling).top - d.bottom };
      });
      const where = `${path} ${width}x${height}`;
      expect(at.height, where).toBeGreaterThanOrEqual(height < 650 ? 56 : 132); // In a low window it is one line of words, his foot at its end.
      // On the page of the mountain the finder waits below; elsewhere a long note may take one more line.
      expect(at.height, where).toBeLessThan(width >= 600 ? height * .4 : path === '/prayer-library' ? Math.min(200, height * .24) : 200);
      expect(at.width, where).toBeGreaterThan(at.height * 1.7);
      expect(at.inside && at.clear, `${where}: name and arrow stand in it, side by side or one below the other`).toBe(true);
      expect(Math.min(at.above, at.below), `${where}: its gold rim is 7 px wide`).toBeGreaterThanOrEqual(7);
    }
  }
  // In a window that is too low for it, the list of the finder still leads to the angels.
  await page.setViewportSize({ width: 360, height: 512 });
  await page.goto('/prayer-library', { waitUntil: 'load' });
  await expect(page.locator('.way-near')).toBeHidden();
  await expect(page.locator('#prayer-finder-grid a[href$="angel-prayers"]')).toBeVisible();
});

// prayer-mountain.spec.js asks the same in round numbers. These are the windows that Safari and Chrome really leave on a phone while their bars are there.
test('on every phone the first prayer ends within two windows, also when the verse of the mountain is open', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/prayer-library', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[360, 640], [360, 654], [375, 553], [375, 629], [390, 664], [393, 659], [402, 681], [412, 783], [428, 745], [430, 739], [440, 763]]) {
    await page.setViewportSize({ width, height });
    for (const open of [false, true]) {
      await page.evaluate(open => {
        scrollTo({ top: 0, behavior: 'instant' });
        if (open) sessionStorage.setItem('scPrayerWell', JSON.stringify({ date: new Date().toDateString(), page: '/saint-charbel-prayer-for-anxiety', seen: true }));
        else sessionStorage.removeItem('scPrayerWell');
        document.dispatchEvent(new Event('visibilitychange'));
      }, open);
      const where = `${width}x${height}, verse ${open ? 'open' : 'closed'}`;
      await expect(page.locator('.pv-verse'), where).toBeVisible({ visible: open });
      await expect(page.locator('.way-near > .way-door'), where).toBeVisible();
      expect(await page.locator('.prayer-finder-card h3 a').first().evaluate(e => e.getBoundingClientRect().bottom / innerHeight), where).toBeLessThanOrEqual(2);
    }
  }
});

test('the libraries without the mountain: both doors are low and side by side, and the first prayer stays near', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  test.setTimeout(240000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const first = () => page.locator('.way-near + section a').first().evaluate(e => e.getBoundingClientRect().bottom + scrollY);
  for (const path of OWN) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [360, 640], [390, 664], [390, 844], [430, 932], [820, 1180], [1366, 768]]) {
      await page.setViewportSize({ width, height }); await page.waitForFunction(w => innerWidth === w, width);
      const { doors: [a, b], above, below, pair } = await page.evaluate(() => {
        const box = e => e.getBoundingClientRect(), near = document.querySelector('.way-near'), all = [...near.children].map(box);
        return { doors: all.map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height })), above: all[0].top - box(near.previousElementSibling).bottom, below: box(near.nextElementSibling).top - all[1].bottom, pair: box(near).height };
      });
      const where = `${path} ${width}x${height}`, stacked = path === '/de/gebete' && width < 360; // Its name is one long word.
      for (const door of [a, b]) {
        expect(door.left >= 7 && door.right <= width - 7, `${where}: the gold rim stays in the window`).toBe(true);
        if (width < 600) expect(door.height, where).toBeLessThanOrEqual(width < 360 ? 200 : 190); // Russian needs three lines for "in English" on the smallest phone.
        else expect(door.height, where).toBeLessThanOrEqual(height * .5);
        expect(door.height, `${where}: a finger finds it`).toBeGreaterThanOrEqual(120);
      }
      if (stacked) expect(b.top - a.bottom, where).toBeGreaterThanOrEqual(14);
      else {
        expect([b.top, b.height], where).toEqual([a.top, a.height]);
        expect(Math.max(a.left, b.left) - Math.min(a.right, b.right), `${where}: two rims stand between them`).toBeGreaterThanOrEqual(14);
      }
      expect(Math.min(above, below), `${where}: nothing touches the rim`).toBeGreaterThanOrEqual(7);
      if (width >= 600) continue;
      const down = await first(), gone = await page.addStyleTag({ content: '.way-near { display: none !important; }' });
      expect(down - await first() - pair, `${where}: the first prayer moves down by the doors and a little air, by nothing else`).toBeLessThanOrEqual(20);
      await gone.evaluate(e => e.remove());
    }
  }
});

// Where a point of a picture stands in its door. It fills its place (object-fit: cover) and is held at `object-position`.
const spots = (page, selector) => page.locator(selector).evaluateAll(all => all.map(door => {
  const box = e => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; };
  const img = door.querySelector('img'), at = box(img), style = getComputedStyle(img), high = at.bottom - at.top, wide = at.right - at.left, size = Math.max(wide / img.naturalWidth, high / img.naturalHeight), [x, y] = style.objectPosition.split(' ').map(v => parseFloat(v) / 100);
  const name = door.querySelector('.way-name'), range = document.createRange(); range.selectNodeContents(name.querySelector('h2'));
  return { door: box(door), name: box(name), words: box(range), go: box(door.querySelector('.way-go')), lines: new Set([...range.getClientRects()].map(r => Math.round(r.top))).size,
    left: at.left + (wide - img.naturalWidth * size) * x, top: at.top + (high - img.naturalHeight * size) * y, across: img.naturalWidth * size, down: img.naturalHeight * size };
}));

test('in a wide window the names leave the pictures free: the well, the toes, and the arrow beside the sandal', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[600, 900], [820, 1180], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/prayer-library', { waitUntil: 'load' });
    await page.locator('.way-near img').scrollIntoViewIfNeeded();
    await expect.poll(() => shown(page.locator('.way-near img'))).toBe(true);
    await page.evaluate(() => document.fonts.ready);
    const [angel] = await spots(page, '.way-near > .way-door');
    expect(angel.lines, `${width}: Praying with / the Angels`).toBe(2);
    expect(angel.go.left - angel.words.right, `${width}: the arrow belongs to the name`).toBeLessThan(70);
    expect(angel.left + angel.across * .349 - angel.go.right, `${width}: the arrow stands beside the sandal, not on it`).toBeGreaterThan(4);
    for (const path of ['/de/gebete', '/ar/prayer-library']) {
      await page.goto(path, { waitUntil: 'load' });
      for (const img of await page.locator('.way-near img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => shown(img)).toBe(true); }
      await page.evaluate(() => document.fonts.ready);
      const [mountain, foot] = await spots(page, '.way-near > .way-door');
      expect(mountain.words.top - (mountain.top + mountain.down * .787), `${path} ${width}: the well with its stones stands above the name`).toBeGreaterThan(0);
      expect(mountain.top + mountain.down * .72, `${path} ${width}: and the caves above the well are there`).toBeGreaterThan(mountain.door.top + 40);
      expect(foot.words.top - (foot.top + foot.down * .8), `${path} ${width}: his toes stand above the name`).toBeGreaterThan(0);
    }
  }
});

test('a link into the finder shows its heading and the first prayer, not the lower half of a door', async ({ page }) => {
  for (const path of ['/prayer-library', '/ar/prayer-library']) {
    await page.goto(`${path}#find-a-prayer`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const at = () => page.evaluate(() => { const y = e => e.getBoundingClientRect(); return [Math.max(...[...document.querySelectorAll('.way-near > .way-door')].map(d => y(d).bottom)), y(document.querySelector('#find-a-prayer > h2')).top, y(document.querySelector('.prayer-finder-card h3')).bottom - innerHeight].map(Math.round); });
    await expect.poll(async () => { const [door, name, card] = await at(); return door <= 0 && name >= 60 && name < 200 && card < 0; }, { message: `${path}: ${await at()}` }).toBe(true);
  }
});

test('whoever comes with the Tab key sees the whole frame of a door', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, selector] of [['/', '.home-ways > .way-door'], ['/prayer-library', '.way-near > .way-door'], ['/fr/prieres', '.way-near > .way-door']]) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const door of await page.locator(selector).all()) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      // The link before it has the focus; then one press.
      await door.evaluate(e => { const all = [...document.querySelectorAll('a[href], button, input, select, summary, [tabindex="0"]')].filter(x => x.checkVisibility() && !x.disabled); all[all.indexOf(e) - 1].focus({ preventScroll: true }); });
      await page.keyboard.press('Tab');
      await expect(door, path).toBeFocused();
      await expect.poll(() => door.evaluate(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e), edge = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth); return edge >= 14 && r.top - edge >= 0 && r.bottom + edge <= innerHeight; }), path).toBe(true);
    }
  }
});

test('on the page of the daily prayer both doors stand side by side as arches', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  await page.goto('/daily-prayer', { waitUntil: 'load' });
  for (const [width, height] of [[320, 568], [390, 664], [390, 844], [430, 932], [820, 1180], [1366, 768]]) {
    await page.setViewportSize({ width, height }); await page.waitForFunction(w => innerWidth === w, width);
    const [a, b] = await page.locator('.way-both > .way-door').evaluateAll(all => all.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }));
    expect(Math.max(...[1, 2, 3].map(i => Math.abs(a[i] - b[i]))), `${width}: equally high, equally large`).toBeLessThan(.1);
    expect(b[0], `${width}`).toBeGreaterThan(a[0] + a[2]);
    expect(a[3] / a[2], `${width}: an arch, no slit`).toBeGreaterThan(1.3);
    expect(a[3] / a[2], `${width}: an arch, no slit`).toBeLessThan(1.7);
    if (width === 390) for (const img of await page.locator('.way-both img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => shown(img)).toBe(true); expect(await img.evaluate(i => [i.currentSrc.split('/').pop(), i.getAttribute('fetchpriority')]), 'small doors, small pictures, after the picture of the page').toEqual([expect.stringMatching(/-480\.avif$/), 'low']); }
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

// Thai and Chinese have no spaces between their words, so a new line may begin inside.
test('no name is torn apart, in no language and with no size of letters, and every door stays in the middle of its phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  test.setTimeout(420000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const pages = [...LANGS.map(lang => [home(lang), doors]), ['/daily-prayer', '.way-both > .way-door'], ...['/prayer-library', '/ar/prayers', ...OWN].map(path => [path, '.way-near > .way-door']),
    ...['/saint-charbel-prayer-for-anxiety', '/ar/novena', '/de/novene', '/es/novena', '/fr/neuvaine', '/it/novena', '/pl/nowenna', '/pt/novena', '/ru/novena'].map(path => [path, '.way-back'])];
  const measure = selector => page.evaluate(async selector => {
    await new Promise(go => requestAnimationFrame(() => { document.getAnimations().filter(a => a instanceof CSSTransition).forEach(a => a.finish()); requestAnimationFrame(go); }));
    return [...document.querySelectorAll(selector)].map(door => {
      const box = door.getBoundingClientRect(), area = document.createRange(), walk = document.createTreeWalker(door, NodeFilter.SHOW_TEXT), wrong = [];
      for (let text; (text = walk.nextNode());) {
        if (!text.data.trim() || text.parentElement.matches('.way-go')) continue;
        for (const word of text.data.matchAll(/[^\s\u00a0]+/g)) {
          area.setStart(text, word.index); area.setEnd(text, word.index + word[0].length);
          const parts = [...area.getClientRects()];
          if (!/[\u0e00-\u0e7f\u4e00-\u9fff]/.test(word[0]) && new Set(parts.map(r => Math.round(r.top))).size > 1) wrong.push(`${word[0]} is torn`);
          if (parts.some(r => r.left < box.left - .5 || r.right > box.right + .5 || r.top < box.top - .5 || r.bottom > box.bottom + .5)) wrong.push(`${word[0]} leaves its door`);
        }
      }
      return { wrong, middle: Math.round((box.left + box.right - innerWidth) / 2), sideways: document.documentElement.scrollWidth > innerWidth };
    });
  }, selector);
  const letters = size => page.evaluate(size => { document.documentElement.style.setProperty('font-size', `${size}%`, 'important'); return document.fonts.ready; }, size);
  for (const [path, selector] of pages) {
    await page.goto(path, { waitUntil: 'load' });
    for (const [width, height, size] of [[320, 568, 100], [320, 568, 150], [320, 568, 200], [390, 844, 150], [390, 844, 200], [600, 900, 200], [820, 1180, 200]]) {
      await page.setViewportSize({ width, height });
      await letters(size);
      const found = await measure(selector), where = `${path} ${width}x${height} ${size}%`;
      expect(found.length, where).toBe(selector === doors || path === '/daily-prayer' || OWN.includes(path) ? 2 : 1);
      expect(found.flatMap(door => door.wrong), where).toEqual([]);
      expect(found.some(door => door.sideways), where).toBe(false);
      if (selector === doors && width < 600) expect(found.map(door => door.middle), where).toEqual([0, 0]);
    }
  }
  // The menu, with its longest names.
  await page.setViewportSize({ width: 320, height: 568 });
  for (const lang of ['de', 'fr', 'ru']) {
    await page.goto(home(lang), { waitUntil: 'load' });
    await letters(200);
    await page.locator('.sc-menu-btn').click();
    await expect(page.locator('.sc-menu-door')).toHaveCount(2);
    expect((await measure('.sc-menu-door')).flatMap(door => door.wrong), `menu ${lang}`).toEqual([]);
  }
});

test('every name can be read on its picture, and enlarged letters stay inside', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  const light = rgb => rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  // The brightest colour behind the lines of letters. The box around them may be larger and touch the rim of the door.
  const brightest = async (shot, lines) => page.evaluate(async ([bytes, lines]) => {
    const map = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' })), canvas = new OffscreenCanvas(map.width, map.height), pen = canvas.getContext('2d');
    pen.drawImage(map, 0, 0);
    let most = [0, 0, 0];
    for (const [left, top, width, height] of lines) {
      const data = pen.getImageData(Math.floor(left * map.width), Math.floor(top * map.height), Math.max(1, Math.ceil(width * map.width)), Math.max(1, Math.ceil(height * map.height))).data;
      for (let i = 0; i < data.length; i += 4) if (data[i] * 2 + data[i + 1] * 7 + data[i + 2] > most[0] * 2 + most[1] * 7 + most[2]) most = [data[i], data[i + 1], data[i + 2]];
    }
    return most;
  }, [[...shot], lines]);
  for (const [path, part] of [['/', doors], ['/de/', doors], ['/prayer-library', '.way-near > .way-door'], ['/ar/prayers', '.way-near > .way-door'], ['/ar/prayer-library', '.way-near > .way-door'], ['/de/gebete', '.way-near > .way-door'], ['/daily-prayer', '.way-near > .way-door']]) {
    for (const [width, letters, height = 844] of [[390, 100], [320, 200], [375, 100, 548], [360, 150, 640], [820, 200], [1366, 100]]) {
      await page.setViewportSize({ width, height });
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
          const lines = await text.evaluate(el => { const box = el.getBoundingClientRect(), area = document.createRange(); area.selectNodeContents(el); return [...area.getClientRects()].filter(r => r.width > 1).map(r => { const left = Math.max(r.left, box.left), top = Math.max(r.top, box.top); return [(left - box.left) / box.width, (top - box.top) / box.height, (Math.min(r.right, box.right) - left) / box.width, (Math.min(r.bottom, box.bottom) - top) / box.height]; }); });
          expect(lines.length, path).toBeGreaterThan(0);
          const behind = await brightest(await text.screenshot(), lines);
          expect((light(ink) + .05) / (light(behind) + .05), `${path} ${width} ${letters}% ${size}px`).toBeGreaterThanOrEqual(size >= 24 ? 3 : 4.5);
        }
      }
    }
  }
});
