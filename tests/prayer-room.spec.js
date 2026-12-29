// The room of the prayer pages. Contract: docs/specs/vigil-visual-revamp.md, Part 6.
const { test, expect } = require('@playwright/test');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const letters = require('./helpers/letters');
const at = (...p) => path.join(__dirname, '..', ...p);
test.use({ serviceWorkers: 'block' });
// Every page of the site that opens in the room, read from the pages themselves.
const TWINS = ['litany-of-saint-charbel', 'saint-charbel-chaplet', '22nd-of-the-month', 'saint-charbel-prayer-request', 'rosary-intro', 'rosary-minibook', 'rosary-prayer-coach', 'rosary-visual-guide'];
const PAGES = ['', 'ar', 'de', 'en', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans'].flatMap(lang => readdirSync(at(lang)).filter(f => f.endsWith('.html')).map(f => [lang && `/${lang}`, f.slice(0, -5)].join('/').replace(/^(?!\/)/, '/'))).map(route => {
  const html = readFileSync(at(route.slice(1) + '.html'), 'utf8'), main = /<main[^>]*>/.exec(html)?.[0] || '', twin = /<link[^>]*hreflang="en"[^>]*>/.exec(html)?.[0].match(/href="[^"]*\/([^"\/]+)"/)?.[1];
  return { route, room: /<section class="hero/.test(html) && !html.includes('class="prayer-valley"') && (/prayer-page/.test(main) || /site-shell/.test(main) && TWINS.includes(twin)) };
});
const ROUTES = PAGES.filter(p => p.room).map(p => p.route);
const wide = page => page.viewportSize().width >= 980, shape = page => { const { width, height } = page.viewportSize(); return width >= 600 || width >= height ? 'wide' : 'tall'; };

test.beforeEach(({ context }) => context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()));

// This browser draws in software, which the room refuses. A card made of paper says yes to everything and writes down what is asked of it.
const paper = page => page.addInitScript(() => {
  window.drawn = 0; window.last = {};
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (kind !== 'webgl2' || !this.closest('.prayer-room')) return kind === 'webgl2' ? null : real.call(this, kind, ...rest);
    return window.card ??= new Proxy({}, { get: (_, k) => /^[A-Z0-9_]+$/.test(k) ? k : (...a) => {
      if (k === 'drawArrays') window.drawn++;
      if (/^delete/.test(k)) { if (a[0] !== null && typeof a[0] !== 'object') throw new TypeError(k + ' takes no ' + typeof a[0]); window.alive?.delete(a[0]); } // As a real card does.
      if (/^uniform/.test(k)) window.last[a[0].name] = a.slice(1).map(v => v.length ? [...v] : v);
      return k === 'getExtension' ? (/debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : null) : k === 'getSyncParameter' ? (window.compiling ? 'NOT_YET' : 'SIGNALED') : k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getUniformLocation' ? { name: a[1] } : /^create/.test(k) ? (thing => { if (/Texture|Program/.test(k)) (window.alive ??= new Set()).add(thing); return thing; })({}) : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});
const room = page => page.locator('main > .hero > .prayer-room');
const drawing = page => page.evaluate(async () => { const a = window.drawn; await new Promise(go => setTimeout(go, 400)); return window.drawn - a; });

test('86 pages open in the room, no page outside prayer does, and the server names the picture of just these', () => {
  expect(ROUTES.length).toBe(86);
  const rules = [...readFileSync(at('.htaccess'), 'utf8').matchAll(/SetEnvIf Request_URI "([^"]+)" (!?)prayer_room/g)].map(m => [new RegExp(m[1]), !m[2]]);
  expect(rules.length).toBe(2);
  const named = route => rules.reduce((on, [rule, yes]) => rule.test(route) ? yes : on, false);
  expect(PAGES.filter(p => named(p.route) !== p.room).map(p => p.route)).toEqual([]);
  expect(PAGES.filter(p => named(p.route + '.html') !== p.room).map(p => p.route)).toEqual([]);
});

for (let part = 0; part < 6; part++) test(`every prayer page opens in the cave of prayer, and every word has its own place: part ${part + 1}`, async ({ page }) => {
 test.setTimeout(90_000); await paper(page);
 for (const route of ROUTES.filter((_, i) => i % 6 === part)) await test.step(route, async () => {
  await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('load'); await expect(page.locator('main > .hero > .prayer-room'), route + ' comes to life').toHaveCount(1);
  const all = await page.evaluate(() => {
    const hero = document.querySelector('main > .hero'), after = getComputedStyle(hero, '::after'), box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const kids = [...hero.children].filter(e => !e.matches('.prayer-room') && e.getClientRects().length && getComputedStyle(e).position !== 'absolute');
    const steps = [...hero.querySelectorAll('.cta-row > .btn')].filter(e => e.getClientRects().length), chosen = steps.filter(e => getComputedStyle(e).backgroundImage.includes('gradient'));
    return { steps: steps.length, chosen: chosen.map(e => [e.textContent.trim(), getComputedStyle(e).color, getComputedStyle(e).backgroundImage]), aloud: steps.some(e => e.matches('.read-aloud-btn')), picture: after.backgroundImage, high: parseFloat(after.height), top: Math.round(hero.getBoundingClientRect().top + scrollY), h1: getComputedStyle(hero.querySelector('h1')).color, boxes: kids.map(e => [e.tagName + '.' + e.className, ...box(e)]), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, menu: getComputedStyle(document.querySelector('.topbar')).getPropertyValue('--sc-ink').trim() };
  });
  expect(all.picture, route).toContain(`cave-${shape(page)}.webp`);
  expect(all.h1).toBe('rgb(255, 247, 227)');
  expect(all.menu).toBe('#fff7e3');
  expect(all.over, route).toBeLessThanOrEqual(0);
  if (all.aloud || all.steps > 1) { // One clear next step: bronze on the page, gold on the glass.
    expect(all.chosen.length, `${route}: ${JSON.stringify(all.chosen)}`).toBe(1); expect(all.chosen[0][1], route).toBe(wide(page) ? 'rgb(23, 18, 13)' : 'rgb(255, 247, 227)'); expect(all.chosen[0][2], route).toContain(wide(page) ? 'rgb(236, 210, 154)' : 'rgb(125, 92, 47)');
  }
  for (let i = 0; i < all.boxes.length; i++) for (let k = i + 1; k < all.boxes.length; k++) {
    const [a, al, at0, ar, ab] = all.boxes[i], [b, bl, bt, br, bb] = all.boxes[k];
    expect(ar <= bl + 1 || br <= al + 1 || ab <= bt + 1 || bb <= at0 + 1, `${route}: ${a} and ${b} lie on each other`).toBe(true);
  }
  // Narrow windows: the title stands in the picture, the words on the glass that begins over its lower edge. Wide windows: all words in the room, its own picture below.
  const room = all.top + all.high, words = all.boxes.filter(([name]) => !/^(H1|SPAN\.kicker|FIGURE)/.test(name)), figure = all.boxes.find(([name]) => /^FIGURE/.test(name));
  if (wide(page)) { for (const w of words) expect(w[4], w[0]).toBeLessThanOrEqual(room - 40); if (figure) expect(figure[2]).toBeGreaterThanOrEqual(room); }
  else { expect(words[0][2], route + ': the glass lies over the edge of the picture, the words below its lamp').toBeGreaterThanOrEqual(room - 54); expect(words[0][2], route).toBeLessThanOrEqual(room); }
 });
});

for (const zoom of [100, 200]) test(`every letter on the rock and on the glass can be read, letters of ${zoom} percent`, async ({ page }) => {
  test.setTimeout(90_000);
  for (const route of ['/saint-charbel-novena-day-5', '/22nd-of-the-month', '/ar/novena', '/saint-charbel-prayer-for-healing', '/rosary-visual-guide', '/de/gebete']) {
    await page.goto(route); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` }); await page.waitForLoadState('networkidle'); await page.waitForTimeout(700);
    const all = await letters(page, 'main > .hero :is(.kicker, h1, p, a, button, blockquote, cite, li, strong), .topbar .brand'); expect(all.length, route).toBeGreaterThan(1); expect(letters.bad(all), route).toEqual([]);
  }
});

test('the lamp lives while it is seen, and rests out of sight and in a hidden tab', async ({ page }) => {
  await paper(page); await page.goto('/saint-charbel-prayer-for-healing');
  await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await expect(room(page)).toHaveAttribute('aria-hidden', 'true');
  expect(await room(page).evaluate(e => e.textContent + getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await drawing(page)).toBeGreaterThan(3);
  await expect.poll(() => page.evaluate(() => window.scPrayerRoom.state.lit), { timeout: 15_000 }).toBeGreaterThan(.9);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.querySelector('main > .hero').offsetHeight + innerHeight); });
  await expect.poll(() => drawing(page)).toBe(0);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => drawing(page)).toBeGreaterThan(3);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => drawing(page)).toBe(0);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => drawing(page)).toBeGreaterThan(3);
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open')); await expect.poll(() => drawing(page), 'under the open menu').toBe(0);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open')); await expect.poll(() => drawing(page)).toBeGreaterThan(3);
});

test('a picture that is asked for and no longer needed cannot end the room', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'turns its own window');
  await paper(page); await page.setViewportSize({ width: 560, height: 900 }); let fail; const held = new Promise(go => { fail = go; });
  await page.route('**/cave-wide-depth.webp', async r => { await held; await r.abort(); });
  await page.goto('/saint-charbel-prayer-for-healing'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(400); expect(await page.evaluate(() => window.last.uWide)).toEqual([0]);
  await page.setViewportSize({ width: 560, height: 900 }); await page.waitForTimeout(200); fail(); await page.waitForTimeout(400);
  await expect(room(page)).toHaveCount(1); expect(await page.evaluate(() => window.scPrayerRoom.state.kind)).toBe('tall'); expect(await drawing(page)).toBeGreaterThan(3);
});

test('the first picture may fail after the window has turned: the other one is fetched, and the room opens', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'turns its own window');
  await paper(page); await page.setViewportSize({ width: 390, height: 844 }); let fail, asked = 0; const held = new Promise(go => { fail = go; });
  await page.route('**/cave-tall-depth.webp', async r => { asked++; await held; await r.abort(); });
  await page.goto('/saint-charbel-prayer-for-healing', { waitUntil: 'domcontentloaded' }); await expect.poll(() => asked, { timeout: 15_000 }).toBe(1); await page.setViewportSize({ width: 1100, height: 800 }); fail();
  await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); expect(await page.evaluate(() => window.scPrayerRoom.state.kind)).toBe('wide');
});

test('a picture that does not come after the window has turned gives way to the still one that fits', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'turns its own window');
  await paper(page); await page.setViewportSize({ width: 390, height: 844 }); await page.route('**/cave-wide-depth.webp', r => r.abort()); await page.goto('/saint-charbel-novena-day-9'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await page.setViewportSize({ width: 1366, height: 768 }); await expect(room(page)).toHaveCount(0); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage)).toContain('cave-wide.webp'); expect(await page.evaluate(() => window.alive.size)).toBe(0);
});

for (const what of ['forced colors', 'Save-Data']) test(`${what} asked for later ends the room and gives everything back`, async ({ page }) => {
  await paper(page); await page.addInitScript(() => { const line = Object.assign(new EventTarget(), { saveData: false }); Object.defineProperty(navigator, 'connection', { configurable: true, value: line }); });
  await page.goto('/saint-charbel-novena-day-5'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  if (what === 'Save-Data') await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); }); else await page.emulateMedia({ forcedColors: 'active' });
  await expect(room(page)).toHaveCount(0); expect(await page.evaluate(() => 'scPrayerRoom' in window)).toBe(false); expect(await drawing(page)).toBe(0); expect(await page.evaluate(() => window.alive.size), 'textures and programs that are left').toBe(0);
});

test('nobody waits for the card, and the slowest frames ask for fewer points', async ({ page }) => {
  await paper(page); await page.addInitScript(() => { window.compiling = true; const real = window.requestAnimationFrame; let t = 0; window.requestAnimationFrame = f => real(() => f(t += window.slow || 16)); });
  await page.goto('/saint-charbel-prayer-for-healing'); await page.waitForFunction(() => document.querySelector('.prayer-room')); await page.waitForTimeout(700); expect(await drawing(page), 'not while the card still compiles').toBe(0);
  await page.evaluate(() => { window.compiling = false; }); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); expect(await page.evaluate(() => window.scPrayerRoom.state.fine)).toBe(1);
  await page.evaluate(() => { window.slow = 1250; }); await expect.poll(() => page.evaluate(() => window.scPrayerRoom.state.fine), { timeout: 10_000 }).toBeLessThan(.6);
});

test('letters twice as large stay inside a small window', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own window'); test.setTimeout(120_000); await page.setViewportSize({ width: 320, height: 640 });
  for (const route of ROUTES.filter((r, i) => i % 5 === 0 || /novena$|novene|litan|healing/.test(r))) {
    await page.goto(route, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    expect(await page.evaluate(() => [...document.querySelectorAll('main > .hero :is(.kicker, h1, p, a, li, blockquote, figcaption, img)')].filter(e => e.getClientRects().length).filter(e => { const rects = e.matches('img') ? [e.getBoundingClientRect()] : [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).flatMap(n => { const t = document.createRange(); t.selectNode(n); return [...t.getClientRects()]; }); return rects.some(r => r.right > 321 || r.left < -1); }).map(e => `${e.tagName} ${e.textContent.trim().slice(0, 30)}`)), route).toEqual([]);
  }
});

for (const route of ['/saint-charbel-prayer-for-pregnancy', '/saint-charbel-novena', '/ar/novena', '/saint-charbel-prayer-for-healing']) test(`no prayer moves when the styles of the living scenes come late: ${route}`, async ({ page }) => {
  let go; const held = new Promise(done => { go = done; }); await page.route('**/vigil.css*', async r => { await held; await r.continue(); });
  await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelectorAll('.prayer-card')[4]?.scrollIntoView({ block: 'start' }); }); // Somebody reads the fifth day.
  const read = () => page.evaluate(() => [...[...document.querySelectorAll('main > .hero > *, main > .section:not(:has(.prayer-grid)) .card')].filter(e => !e.matches('.prayer-room')).slice(0, 14).map(e => e.getBoundingClientRect().height), ...[...document.querySelectorAll('main .prayer-card, #nine-days > nav > .btn')].flatMap(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width]; })].map(Math.round));
  const before = await read(); expect(await page.evaluate(() => document.documentElement.classList.contains('sc-vigil'))).toBe(false); go(); await page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil')); await page.waitForTimeout(700); const after = await read();
  before.forEach((h, i) => expect(Math.abs(h - after[i]), `part ${i + 1}: ${h} and ${after[i]}`).toBeLessThanOrEqual(2));
});

for (const route of ['/saint-charbel-novena', '/ar/novena', '/de/novene', '/fr/neuvaine']) test(`every day of the novena begins below its candle: ${route}`, async ({ page }) => {
  for (const zoom of [100, 200]) {
    await page.goto(route); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` }); await page.waitForTimeout(400);
    const days = await page.evaluate(() => [...document.querySelectorAll('.prayer-grid > .prayer-card')].map(card => { const top = card.getBoundingClientRect().top, s = getComputedStyle(card, '::before'), t = document.createRange(); t.selectNodeContents(card.firstElementChild); return { candle: parseFloat(s.top) + parseFloat(s.height), text: t.getBoundingClientRect().top - top }; }));
    const columns = await page.evaluate(() => ['.prayer-grid > .prayer-card', '#nine-days > nav > .btn'].map(all => new Set([...document.querySelectorAll(all)].map(e => Math.round(e.getBoundingClientRect().left))).size)); if (zoom === 100) expect(columns, 'days and numbers beside each other').toEqual(wide(page) ? [3, 9] : page.viewportSize().width > 700 ? [2, 3] : [1, 3]);
    expect(days).toHaveLength(9); for (const [i, d] of days.entries()) { expect(d.candle, `day ${i + 1}`).toBeGreaterThan(60); expect(d.text, `day ${i + 1}, letters of ${zoom} percent`).toBeGreaterThanOrEqual(d.candle); }
  }
});

test('no candle stands on the one who prays, and all nine are in the picture, also with large letters', async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/saint-charbel-novena-day-9'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  const places = () => page.evaluate(async () => {
    const img = new Image(); img.src = '/media/prayer/monk.webp'; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const [mx, my, mw, mh] = window.last.uMonkAt, [x0, y0, cw, ch] = window.last.uFit, f = window.last.uFire[0];
    return Array.from({ length: 9 }, (_, i) => { const [x, y] = f.slice(i * 4, i * 4 + 2), u = (x - mx) / mw, v = (y - my) / mh; return { on: u > 0 && u < 1 && v > 0 && v < 1 ? g.getImageData(u * c.width, v * c.height, 1, 1).data[3] : 0, seen: x > x0 && x < x0 + cw && y > y0 && y < y0 + ch }; });
  });
  for (const p of await places()) expect(p).toEqual({ on: 0, seen: true });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); await page.waitForTimeout(400);
  for (const p of await places()) expect(p.seen).toBe(true);
});

test('the ring around the chosen button is seen on the glass and on the page', async ({ page }) => {
  for (const route of ['/saint-charbel-prayer-for-healing', '/ar/novena']) {
    await page.goto(route); await page.keyboard.press('Tab'); await page.locator('main > .hero .cta-row a').first().focus();
    const ring = await page.locator('main > .hero .cta-row a').first().evaluate(e => { const s = getComputedStyle(e); return [s.outlineStyle, parseFloat(s.outlineWidth), s.outlineColor, s.boxShadow]; });
    expect(ring[0]).toBe('solid'); expect(ring[1]).toBeGreaterThanOrEqual(2); if (wide(page)) { expect(ring[2]).toBe('rgb(255, 247, 227)'); expect(ring[3]).toContain('rgb(23, 18, 13)'); }
  }
});

test('forced colors get the plain page', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' }); await page.goto('/saint-charbel-prayer-for-healing'); await page.waitForTimeout(500);
  await expect(room(page)).toHaveCount(0); expect(await page.evaluate(() => [getComputedStyle(document.querySelector('main > .hero')).getPropertyValue('--room'), getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage.includes('cave')])).toEqual(['', false]);
});

for (const [route, candles] of [['/saint-charbel-novena-day-1', 1], ['/saint-charbel-novena-day-5', 5], ['/saint-charbel-novena-day-9', 9], ['/saint-charbel-prayer-for-anxiety', 0]]) test(`${route} has ${candles} candles`, async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(route);
  await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => (window.last.uFire?.[0] || []).filter((v, i) => i % 4 === 3 && v > .99).length)).toBe(candles);
  const places = await page.evaluate(() => { const f = window.last.uFire[0], w = window.last.uWick; return [w, ...Array.from({ length: 9 }, (_, i) => f.slice(i * 4, i * 4 + 2)).filter(p => p[0])]; });
  for (const [x, y] of places) { expect(x).toBeGreaterThan(.4); expect(x).toBeLessThan(.9); expect(y).toBeGreaterThan(.75); expect(y).toBeLessThan(.95); }
});

test('every day of the novena lights as many candles as days have been prayed', async ({ page }) => {
  test.setTimeout(90_000); await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const day of [2, 3, 4, 6, 7, 8]) { await page.goto('/saint-charbel-novena-day-' + day); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 }); await expect.poll(() => page.evaluate(() => (window.last.uFire?.[0] || []).filter((v, i) => i % 4 === 3 && v > .99).length), 'day ' + day).toBe(day); }
});

test('with less motion the lamp burns in one still picture, also when that is asked for midway', async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/ar/novena');
  await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  expect(await page.evaluate(() => window.last.uLit)).toEqual([1]);
  await expect.poll(() => drawing(page)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => drawing(page)).toBeGreaterThan(3);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => drawing(page)).toBe(0);
});

test('without a card, with Save-Data and after a lost card the still picture stays, and no word moves', async ({ browser }, info) => {
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, places = [];
  for (const kind of ['none', 'save', 'card', 'lost']) {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), page = await context.newPage(); await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (kind !== 'none') await paper(page); else await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest); }; });
    if (kind === 'save') await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    await page.goto('/saint-charbel-novena-day-5'); await page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil'));
    if (kind === 'card' || kind === 'lost') await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    if (kind === 'lost') { await page.evaluate(() => document.querySelector('.prayer-room canvas').dispatchEvent(new Event('webglcontextlost'))); await expect(room(page)).toHaveCount(0); expect(await drawing(page)).toBe(0); }
    if (kind === 'none' || kind === 'save') { await page.waitForTimeout(600); await expect(room(page)).toHaveCount(0); }
    await page.evaluate(() => document.fonts.ready);
    places.push(await page.evaluate(() => [...document.querySelectorAll('main > .hero > :not(.prayer-room), main > .section')].slice(0, 9).map(e => Math.round(e.getBoundingClientRect().top + scrollY))));
    await context.close();
  }
  for (const other of places.slice(1)) expect(other).toEqual(places[0]);
});

test('the room is light to carry', () => {
  expect(gzipSync(readFileSync(at('prayer-room.js')), { level: 9 }).length).toBeLessThanOrEqual(9 * 1024);
  const size = f => statSync(at('media', 'prayer', f)).size;
  for (const kind of ['wide', 'tall']) expect(size(`cave-${kind}.webp`) + size(`cave-${kind}-depth.webp`), kind).toBeLessThanOrEqual(125 * 1024);
  expect(size('monk.webp') + size('green.webp')).toBeLessThanOrEqual(115 * 1024);
});
