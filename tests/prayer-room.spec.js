// The room of the prayer pages. Contract: docs/specs/vigil-visual-revamp.md, Part 6.
const { test, expect } = require('@playwright/test');
const { readFileSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
test.use({ serviceWorkers: 'block' });
const at = (...p) => path.join(__dirname, '..', ...p);
const ROUTES = ['/saint-charbel-prayer-for-healing', '/saint-charbel-novena-day-5', '/litany-of-saint-charbel', '/saint-charbel-chaplet', '/22nd-of-the-month', '/rosary-visual-guide', '/saint-charbel-prayer-request', '/st-francis-of-assisi-prayer', '/ar/novena', '/ar/litany-of-saint-charbel', '/de/der-22-des-monats', '/pl/modlitwy', '/ru/molitvy', '/fr/neuvaine'];
const wide = page => page.viewportSize().width >= 980;

test.beforeEach(({ context }) => context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()));

// This browser draws in software, which the room refuses. A card made of paper says yes to everything and writes down what is asked of it.
const paper = page => page.addInitScript(() => {
  window.drawn = 0; window.last = {};
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (kind !== 'webgl2' || !this.closest('.prayer-room')) return kind === 'webgl2' ? null : real.call(this, kind, ...rest);
    return window.card ??= new Proxy({}, { get: (_, k) => /^[A-Z0-9_]+$/.test(k) ? k : (...a) => {
      if (k === 'drawArrays') window.drawn++;
      if (/^uniform/.test(k)) window.last[a[0].name] = a.slice(1).map(v => v.length ? [...v] : v);
      return k === 'getExtension' ? (/debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : null) : k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getUniformLocation' ? { name: a[1] } : /^create/.test(k) ? {} : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});
const room = page => page.locator('main > .hero > .prayer-room');
const drawing = page => page.evaluate(async () => { const a = window.drawn; await new Promise(go => setTimeout(go, 400)); return window.drawn - a; });

for (const route of ROUTES) test(`${route} opens in the cave of prayer, and every word has its own place`, async ({ page }) => {
  await page.goto(route);
  const all = await page.evaluate(() => {
    const hero = document.querySelector('main > .hero'), after = getComputedStyle(hero, '::after'), box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const kids = [...hero.children].filter(e => !e.matches('.prayer-room') && e.getClientRects().length && getComputedStyle(e).position !== 'absolute');
    return { picture: after.backgroundImage, high: parseFloat(after.height), top: Math.round(hero.getBoundingClientRect().top + scrollY), h1: getComputedStyle(hero.querySelector('h1')).color, boxes: kids.map(e => [e.tagName + '.' + e.className, ...box(e)]), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, menu: getComputedStyle(document.querySelector('.topbar')).getPropertyValue('--sc-ink').trim() };
  });
  expect(all.picture).toContain(wide(page) ? 'cave-wide.webp' : 'cave-tall.webp');
  expect(all.h1).toBe('rgb(255, 247, 227)');
  expect(all.menu).toBe('#fff7e3');
  expect(all.over).toBeLessThanOrEqual(0);
  for (let i = 0; i < all.boxes.length; i++) for (let k = i + 1; k < all.boxes.length; k++) {
    const [a, al, at0, ar, ab] = all.boxes[i], [b, bl, bt, br, bb] = all.boxes[k];
    expect(ar <= bl + 1 || br <= al + 1 || ab <= bt + 1 || bb <= at0 + 1, `${a} and ${b} lie on each other`).toBe(true);
  }
  // Narrow windows: the title stands in the picture, the first words below it. Wide windows: all words in the room, its own picture below.
  const room = all.top + all.high, words = all.boxes.filter(([name]) => !/^(H1|SPAN\.kicker|FIGURE)/.test(name)), figure = all.boxes.find(([name]) => /^FIGURE/.test(name));
  if (wide(page)) { for (const w of words) expect(w[4], w[0]).toBeLessThanOrEqual(room - 40); if (figure) expect(figure[2]).toBeGreaterThanOrEqual(room); }
  else expect(words[0][2]).toBeGreaterThanOrEqual(room - 2);
});

test('the words on the rock and on the glass are easy to read', async ({ page }) => {
  for (const route of ['/saint-charbel-novena-day-5', '/22nd-of-the-month', '/ar/novena', '/saint-charbel-prayer-for-healing']) {
    await page.goto(route); await page.waitForLoadState('networkidle');
    const words = await page.evaluate(() => [...document.querySelectorAll('main > .hero > :is(.kicker, h1, p), .topbar .sc-menu-btn, .topbar .brand')].filter(e => e.getClientRects().length && !e.closest('.hero-figure')).map(e => {
      const text = document.createRange(); text.selectNodeContents(e); const r = text.getBoundingClientRect(), s = getComputedStyle(e);
      return { name: e.className || e.tagName, colour: s.color, large: parseFloat(s.fontSize) >= 24, x: r.left, y: r.top, width: r.width, height: r.height };
    }).filter(r => r.width > 4 && r.y + r.height < innerHeight && r.y >= 0));
    expect(words.length, route).toBeGreaterThan(1);
    await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important; } .topbar svg, .topbar img { opacity: 0 !important; }' });
    const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
    const bad = await page.evaluate(async ([picture, words]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + picture; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const light = (r, g, b) => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      return words.map(w => {
        const d = g.getImageData(Math.max(0, w.x), w.y, Math.max(1, Math.min(w.width, img.width - w.x)), Math.max(1, w.height)).data, ground = []; for (let i = 0; i < d.length; i += 4) ground.push(light(d[i], d[i + 1], d[i + 2])); ground.sort((a, b) => a - b);
        const ink = light(...w.colour.match(/[\d.]+/g).map(Number)), worst = [ground[Math.floor(ground.length * .02)], ground[Math.floor(ground.length * .98)]].map(q => (Math.max(q, ink) + .05) / (Math.min(q, ink) + .05));
        return [w.name, w.large, Math.min(...worst).toFixed(2)];
      }).filter(([, large, ratio]) => ratio < (large ? 3 : 4.5));
    }, [picture, words]);
    expect(bad, route).toEqual([]);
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
});

for (const [route, candles] of [['/saint-charbel-novena-day-1', 1], ['/saint-charbel-novena-day-5', 5], ['/saint-charbel-novena-day-9', 9], ['/saint-charbel-prayer-for-anxiety', 0]]) test(`${route} has ${candles} candles`, async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(route);
  await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => (window.last.uFire?.[0] || []).filter((v, i) => i % 4 === 3 && v > .99).length)).toBe(candles);
  const places = await page.evaluate(() => { const f = window.last.uFire[0], w = window.last.uWick; return [w, ...Array.from({ length: 9 }, (_, i) => f.slice(i * 4, i * 4 + 2)).filter(p => p[0])]; });
  for (const [x, y] of places) { expect(x).toBeGreaterThan(.4); expect(x).toBeLessThan(.9); expect(y).toBeGreaterThan(.75); expect(y).toBeLessThan(.95); }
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
    if (kind !== 'none') await paper(page);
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
