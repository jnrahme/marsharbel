// The room of the prayer pages. Contract: docs/specs/vigil-visual-revamp.md, Part 6.
const { test, expect, chromium } = require('@playwright/test');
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
      if (k === 'drawArrays') {
        window.drawn++;
        window.arrival?.push([window.last.uIn?.[0], window.last.uLit[0]]);
      }
      if (k === 'texImage2D') (window.uploads ??= []).push(new URL(a.at(-1).src).pathname);
      if (/^delete/.test(k)) { if (a[0] !== null && typeof a[0] !== 'object') throw new TypeError(k + ' takes no ' + typeof a[0]); window.alive?.delete(a[0]); } // As a real card does.
      if (/^uniform/.test(k)) window.last[a[0].name] = a.slice(1).map(v => v.length ? [...v] : v);
      return k === 'getExtension' ? (/debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : null) : k === 'getSyncParameter' ? (window.compiling ? 'NOT_YET' : 'SIGNALED') : k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getUniformLocation' ? { name: a[1] } : /^create/.test(k) ? (thing => { if (/Texture|Program/.test(k)) (window.alive ??= new Set()).add(thing); return thing; })({}) : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});
const room = page => page.locator('main > .hero > .prayer-room');
const drawing = page => page.evaluate(async () => { const a = window.drawn; await new Promise(go => setTimeout(go, 400)); return window.drawn - a; });

test('every room and mountain has just its own first picture, with or without .html', () => {
  const { paths: libraries } = require('./helpers/prayer-valley');
  expect(ROUTES.length).toBe(88 - libraries.length);
  const rules = [...readFileSync(at('.htaccess'), 'utf8').matchAll(/SetEnvIf Request_URI "([^"]+)" (!?)prayer_room/g)].map(m => [new RegExp(m[1]), !m[2]]);
  expect(rules.length).toBe(2);
  const named = route => rules.reduce((on, [rule, yes]) => rule.test(route) ? yes : on, false);
  const config = readFileSync(at('.htaccess'), 'utf8');
  const mountain = [...config.matchAll(/SetEnvIf Request_URI "([^"]+)" (!?)prayer_mountain/g)];
  for (const suffix of ['', '.html']) {
    const hinted = p => mountain.reduce((on, [, pattern, off]) =>
      new RegExp(pattern).test(p.route + suffix) ? !off : on, false);
    expect(PAGES.filter(p => named(p.route + suffix) !== p.room).map(p => p.route)).toEqual([]);
    expect(PAGES.filter(hinted).map(p => p.route).sort()).toEqual([...libraries].sort());
    expect(PAGES.filter(p => hinted(p) && named(p.route + suffix))).toEqual([]);
  }
  for (const [scene, image] of [['room', 'first-'], ['mountain', 'valley-first-']]) {
    const paths = [...config.matchAll(/Header add Link "<([^>]+)>; rel=preload; as=image; .*" env=prayer_(room|mountain)/g)]
      .filter(([, , group]) => group === scene).map(([, path]) => path).sort();
    expect(paths).toEqual(['tall', 'wide'].map(shape => '/media/prayer/' + image + shape + '.avif'));
  }
});

async function settled(row) {
  await expect(row).toHaveClass(/\bon\b/);
  await row.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  await expect.poll(() => row.evaluate(e => {
    const style = getComputedStyle(e);
    return style.opacity === '1' && (style.transform === 'none' || new DOMMatrix(style.transform).m42 === 0);
  })).toBe(true);
}

// The visual guide slides whole rows into place. Compare their final boxes, even below the fold.
async function reveal(page) {
  for (const row of await page.locator('main > .hero > .reveal-pending').all()) {
    await row.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await settled(row);
  }
}

for (let part = 0; part < 6; part++) test(`every prayer page opens in the cave of prayer, and every word has its own place: part ${part + 1}`, async ({ page }) => {
 test.setTimeout(90_000); await paper(page);
 for (const route of ROUTES.filter((_, i) => i % 6 === part)) await test.step(route, async () => {
  await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('load'); await expect(page.locator('main > .hero > .prayer-room'), route + ' comes to life').toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
  await reveal(page);
  const all = await page.evaluate(() => {
    const hero = document.querySelector('main > .hero'), after = getComputedStyle(hero, '::after'), box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const kids = [...hero.children].filter(e => !e.matches('.prayer-room') && e.getClientRects().length && getComputedStyle(e).position !== 'absolute');
    const steps = [...hero.querySelectorAll('.cta-row > .btn')].filter(e => e.getClientRects().length), chosen = steps.filter(e => getComputedStyle(e).backgroundImage.includes('gradient'));
    const moving = kids.filter(e => e.matches('.reveal-pending') && (!e.matches('.on') || getComputedStyle(e).opacity !== '1' || e.getAnimations().some(a => a.playState === 'running')));
    return { moving: moving.map(e => e.tagName), steps: steps.length, chosen: chosen.map(e => [e.textContent.trim(), getComputedStyle(e).color, getComputedStyle(e).backgroundImage]), aloud: steps.some(e => e.matches('.read-aloud-btn')), picture: after.backgroundImage, high: parseFloat(after.height), top: Math.round(hero.getBoundingClientRect().top), h1: getComputedStyle(hero.querySelector('h1')).color, boxes: kids.map(e => [e.tagName + '.' + e.className, ...box(e)]), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, menu: getComputedStyle(document.querySelector('.topbar')).getPropertyValue('--sc-ink').trim() };
  });
  expect(all.moving, route + ': reveal the rows before measuring them').toEqual([]);
  expect(all.picture, route).toContain(`first-${shape(page)}.webp`);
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
  const seen = () => page.evaluate(() => getComputedStyle(document.querySelector('.prayer-room canvas')).opacity); expect(await seen()).toBe('1');
  await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(400); expect(await page.evaluate(() => window.last.uWide)).toEqual([0]); expect(await seen(), 'the old shape is not drawn over the new one').toBe('0');
  await page.setViewportSize({ width: 560, height: 900 }); await page.waitForTimeout(200); expect(await seen()).toBe('1'); fail(); await page.waitForTimeout(400);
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
  await page.setViewportSize({ width: 1366, height: 768 }); await expect(room(page)).toHaveCount(0); expect(await page.evaluate(() => getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage)).toContain('first-wide.'); expect(await page.evaluate(() => window.alive.size)).toBe(0);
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

test('a phone that saves its battery keeps the fine picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'one screen is enough for a clock'); await paper(page);
  // Exactly 30 pictures a second, whatever is drawn. The clock is made up, so the test need not wait for it.
  await page.addInitScript(() => { const real = window.requestAnimationFrame; let t = 0; window.rounds = 0; window.requestAnimationFrame = f => real(() => { window.rounds++; f(t += 33.4); }); });
  await page.goto('/saint-charbel-prayer-for-healing'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
  const seen = await page.evaluate(async () => { const seen = new Set(), from = window.rounds; while (window.rounds < from + 240) { seen.add(window.scPrayerRoom.state.fine); await new Promise(go => setTimeout(go, 8)); } return { seen: [...seen], end: window.scPrayerRoom.state.fine, wide: document.querySelector('.prayer-room canvas').width }; });
  expect(seen.end, JSON.stringify(seen)).toBe(1); expect(seen.wide).toBeGreaterThanOrEqual(390);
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

test('long phone titles leave the top of the cross free in both directions', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'portrait windows');
  test.setTimeout(60_000);
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/saint-charbel-novena-day-9', '/saint-charbel-prayer-for-healing', '/ar/novena', '/ar/saint-charbel-prayer-for-healing']) {
      await page.goto(route); await expect(room(page)).toHaveClass(/is-lit/);
      expect(await page.evaluate(() => innerWidth)).toBe(width);
      const metrics = await room(page).evaluate(async box => {
        await document.fonts.ready;
        const h1 = box.parentElement.querySelector('h1'), text = document.createRange();
        text.selectNodeContents(h1);
        const plate = box.querySelector('i').getBoundingClientRect();
        // The top of the upright is at row 652 of the 1280 px portrait.
        return { size: parseFloat(getComputedStyle(h1).fontSize), clear: plate.top + plate.height * 652 / 1280 - text.getBoundingClientRect().bottom };
      });
      expect(metrics.size, route).toBeGreaterThanOrEqual(36);
      expect(metrics.clear, route + ' at ' + width).toBeGreaterThan(3);
    }
  }
});

test('the nine candles sit on the level shelf, smaller ones behind larger ones', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'checks the original pixels in both photographs');
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/saint-charbel-novena-day-9'); await expect(room(page)).toHaveClass(/is-lit/);
  const rooms = await page.evaluate(() => window.scPrayerRoom.state.rooms);
  // Flat stone measured on the source plates at 5x, excluding the lamp foot and the front and side faces.
  for (const [name, width, height, left, right] of [
    ['wide', 1672, 941, [994, 1044, 805, 822], [1125, 1214, 806, 831]],
    ['tall', 720, 1280, [364, 430, 1080, 1096], [454, 502, 1089, 1099]]
  ]) {
    const candles = rooms[name].candles, places = [0, 0];
    expect(candles).toHaveLength(9);
    for (const [i, [u, v, h]] of candles.entries()) {
      const x = u * width, y = v * height;
      const seat = [left, right].findIndex(([l, r, top, bottom]) => x >= l && x <= r && y >= top && y <= bottom);
      expect(seat, name + ' foot ' + (i + 1) + ' at ' + [x, y]).toBeGreaterThanOrEqual(0);
      places[seat]++;
      if (i) {
        expect(v).toBeGreaterThan(candles[i - 1][1]);
        expect(h).toBeGreaterThan(candles[i - 1][2]);
      }
    }
    expect(Math.min(...places)).toBeGreaterThanOrEqual(3);
    expect((candles[8][1] - candles[0][1]) * height).toBeGreaterThan(11);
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

const widths = [[980, 600], [980, 900], [1024, 768], [1024, 900], [1024, 901], [1366, 768], [1920, 600], [1920, 1080]];
async function resize(page, width, height) {
  // The resize event itself can arrive several frames after the automation command.
  await page.evaluate(() => {
    window.resized = new Promise(ok => window.addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(ok)), { once: true }));
  });
  await page.setViewportSize({ width, height });
  await page.evaluate(() => window.resized);
}

test('the edge of the glass clears the lamp and every candle on phones and tablets', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own windows');
  test.setTimeout(60_000);
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/saint-charbel-novena-day-9', '/ar/novena']) {
    await page.goto(route); await expect(room(page)).toHaveClass(/is-lit/);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [740, 360], [820, 1180], [844, 390], [979, 900]]) {
      await page.setViewportSize({ width, height });
      for (const size of [16, 32]) {
        const where = [route, width, size].join(' ');
        await page.evaluate(async px => {
          document.documentElement.style.fontSize = px + 'px';
          for (let i = 0; i < 3; i++) await new Promise(done => requestAnimationFrame(done));
        }, size);
        const measure = () => room(page).evaluate(box => {
          const b = box.getBoundingClientRect(), plate = box.querySelector('i').getBoundingClientRect();
          const hero = box.parentElement, panel = getComputedStyle(hero, '::before');
          // Grid row 3 begins after the title margin. Use the glass's own outer edge, even when its inset changes.
          const title = hero.querySelector('h1');
          const edge = title.getBoundingClientRect().bottom + parseFloat(getComputedStyle(title).marginBottom) + parseFloat(panel.top);
          const [, y, , h] = window.last.uFit, Y = v => b.y + (v - y) * b.height / h;
          const [, wick] = window.last.uWick, fire = window.last.uFire[0], feet = [];
          for (let i = 0; i < fire.length; i += 4) if (fire[i + 2]) feet.push(Y(fire[i + 1]));
          return {
            count: feet.length,
            shift: Math.max(Math.abs(plate.bottom - b.bottom), Math.abs(Y(wick) - (plate.y + wick * plate.height))),
            gap: edge - Math.max(Y(wick), Y(window.last.uWide[0] ? .875 : .857), ...feet)
          };
        });
        await expect.poll(async () => (await measure()).shift, { message: where }).toBeLessThan(2);
        const m = await measure();
        expect(m.count, where).toBe(route.endsWith('day-9') ? 9 : 0);
        expect(m.gap, where).toBeGreaterThan(5);
      }
    }
  }
});

test('the large Day 9 title leaves the upright free on the wide photograph below desktop size', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows');
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/saint-charbel-novena-day-9');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await expect(room(page)).toHaveClass(/is-lit/);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[600, 800], [740, 360], [820, 1180], [844, 390], [979, 900]]) {
    await resize(page, width, height);
    const { size, gap } = await room(page).evaluate(box => {
      const title = box.parentElement.querySelector('h1'), words = document.createRange();
      words.selectNodeContents(title);
      const plate = box.querySelector('i').getBoundingClientRect();
      // The wood begins at about 69% of the wide plate.
      return { size: parseFloat(getComputedStyle(title).fontSize), gap: plate.left + plate.width * .69 - words.getBoundingClientRect().right };
    });
    expect(size, String(width)).toBeGreaterThanOrEqual(width < 700 ? 64 : 80); // Where its column would not fit, the title gives way.
    expect(gap, String(width)).toBeGreaterThan(0);
  }
});

test('on a phone on its side with very large letters the title stands above the one who prays, not across him', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows');
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/saint-charbel-novena-day-6', '/st-john-paul-ii-prayer', '/de/gebete']) for (const [width, height] of [[422, 195], [284, 160], [320, 180], [334, 188], [480, 300]]) { // 844, 568, 640, 667 and 960 points wide, letters of 200 %.
    await page.setViewportSize({ width, height }); await page.goto(route); await expect(room(page)).toHaveClass(/is-lit/); await page.evaluate(() => document.fonts.ready);
    const ends = await room(page).evaluate(box => { const words = document.createRange(), plate = box.querySelector('i').getBoundingClientRect(); words.selectNodeContents(box.parentElement.querySelector('h1')); return (words.getBoundingClientRect().bottom - plate.top) / plate.height; });
    expect(ends, `${route} ${width}x${height}: the hood begins at .405 of the wide plate`).toBeLessThan(.405);
  }
});

test('the visual rosary actions clear the photograph before and after their reveal', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the initial row is below the fold');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/rosary-visual-guide');
  const row = page.locator('main > .hero > .cta-row');
  await expect(row).toHaveClass(/reveal-pending/);
  await page.evaluate(() => document.fonts.ready);
  await row.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  const gap = () => row.evaluate(e => e.parentElement.querySelector('.hero-figure').getBoundingClientRect().top - e.getBoundingClientRect().bottom);
  expect(await gap()).toBeGreaterThanOrEqual(0);
  await row.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await settled(row);
  expect(await gap()).toBeGreaterThanOrEqual(15);
});

test('the glass leaves the whole habit free and the lamp is mirrored with its picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'resizes the same desktop');
  test.setTimeout(90_000);
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/saint-charbel-novena-day-9', '/ar/novena', '/fr/neuvaine', '/de/gebete']) {
    await page.goto(route); await expect(room(page)).toHaveClass(/is-lit/);
    await page.evaluate(() => document.fonts.ready);
    let previous;
    for (const [width, height] of widths) {
      await resize(page, width, height);
      const where = [route, width, height].join(' ');
      const measure = () => room(page).evaluate(box => {
        const hero = box.parentElement, plate = box.querySelector('i').getBoundingClientRect(), rtl = document.dir === 'rtl';
        const [x, y, w, h] = window.last.uFit, [u, v] = window.last.uWick, [hem] = window.last.uMonkAt;
        const b = box.getBoundingClientRect(), col = parseFloat(getComputedStyle(hero, '::before').width);
        const X = a => (a - x) * b.width / w + b.x, Y = a => (a - y) * b.height / h + b.y;
        const lamp = plate.x + u * plate.width;
        return {
          column: col / hero.clientWidth, clear: (rtl ? innerWidth - X(hem) : X(hem)) - (innerWidth - hero.clientWidth) / 2 - col,
          mirrored: (w < 0) === rtl, lamp: [X(u), Y(v)], delta: Math.hypot(X(u) - (rtl ? innerWidth - lamp : lamp), Y(v) - plate.y - v * plate.height),
          above: Y(.291) - document.querySelector('.topbar').getBoundingClientRect().bottom, below: Math.min(innerHeight, b.bottom) - Y(.875)
        };
      });
      await expect.poll(async () => (await measure()).delta, { message: where }).toBeLessThan(2);
      const pose = await measure();
      expect(pose.column, where).toBeLessThanOrEqual(.401);
      expect(pose.clear, where).toBeGreaterThan(0);
      expect(pose.mirrored, where).toBe(true);
      expect(Math.min(pose.above, pose.below), where).toBeGreaterThan(0);
      if (height === 901) expect(Math.hypot(...previous.map((v, i) => pose.lamp[i] - v)), where).toBeLessThan(2);
      previous = pose.lamp;
    }
  }
});

test('the lamp is kindled softly, and nothing but light arrives', async ({ page }) => {
  await paper(page);
  await page.addInitScript(() => { window.arrival = []; });
  await page.goto('/saint-charbel-novena');
  await expect.poll(() => page.evaluate(() => window.scPrayerRoom?.state.time), { timeout: 20_000 }).toBeGreaterThan(2.2);
  const steps = await page.evaluate(() => window.arrival);
  // He who prays was a ghost for two seconds: one saw the stone through his back. He has been kneeling there all the time; the lamp shows him.
  expect(steps.every(([a]) => a === undefined), 'no part of the picture fades in').toBe(true);
  expect(steps[0][1]).toBe(0); expect(steps.at(-1)[1]).toBeGreaterThan(.95);
  expect(steps.some(([, light]) => light > .1 && light < .9)).toBe(true);
});

test('the first picture is the room itself before the lamp is lit, with the one who prays in it', async ({}, info) => withRoomCard(info, async page => {
  for (const [shape, width, height] of [['tall', 390, 844], ['wide', 1366, 768]]) for (const route of ['/saint-charbel-novena', '/ar/novena']) {
    await page.setViewportSize({ width, height }); await page.goto(route); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    const seen = await room(page).evaluate(async (box, shape) => {
      const canvas = box.querySelector('canvas'), gl = canvas.getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM), at = k => gl.getUniformLocation(program, k), [x, y, w, h] = gl.getUniform(program, at('uMonkAt'));
      const first = new Image(); first.src = `/media/prayer/first-${shape}.avif`; await first.decode();
      const W = 360, H = Math.round(W * first.naturalHeight / first.naturalWidth), paper = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
      canvas.width = first.naturalWidth; canvas.height = first.naturalHeight; gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(at('uFit'), 0, 0, 1, 1); gl.uniform2f(at('uSize'), canvas.width, canvas.height); gl.uniform3f(at('uEye'), 0, 0, 0); gl.uniform3f(at('uSky'), .66, .64, .58);
      for (const [k, v] of [['uTime', 0], ['uLit', 0], ['uDawn', .55], ['uFlip', 0]]) gl.uniform1f(at(k), v);
      const read = image => { paper.drawImage(image, 0, 0, W, H); return paper.getImageData(0, 0, W, H).data; };
      gl.drawArrays(gl.TRIANGLES, 0, 3); const live = read(canvas), still = read(first);
      gl.uniform4f(at('uMonkAt'), 9, 9, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); const empty = read(canvas);
      const far = (a, b, part) => { let sum = 0, n = 0; for (let v = part[1] * H | 0; v < part[3] * H; v++) for (let u = part[0] * W | 0; u < part[2] * W; u++) for (let c = 0; c < 3; c++) { sum += Math.abs(a[(v * W + u) * 4 + c] - b[(v * W + u) * 4 + c]); n++; } return sum / n; };
      const back = [x + w * .55, y + h * .6, x + w * .95, y + h * .9]; // His robe before the light stones.
      return { all: far(live, still, [0, 0, 1, 1]), him: far(live, still, back), without: far(empty, still, back) };
    }, shape);
    expect(seen.all, `${route} ${shape}: the same picture. After a change of the light run scripts/render-first-cave.mjs. ${JSON.stringify(seen)}`).toBeLessThan(5);
    expect(seen.him).toBeLessThan(7); expect(seen.without, 'he is in it').toBeGreaterThan(seen.him * 2.5);
  }
}));

async function withRoomCard(info, check) {
  test.skip(info.project.name !== 'laptop', 'opens a real card');
  test.setTimeout(90_000);
  const browser = await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({ baseURL: info.project.use.baseURL, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route(u => !['127.0.0.1', 'localhost'].includes(u.hostname), r => r.abort());
    await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; });
    const page = await context.newPage();
    test.skip(!await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info');
      return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    }), 'needs hardware rendering');
    await check(page);
  } finally { await browser.close(); }
}

test('the warm wool stops the dust and casts a shadow behind the hem', async ({}, info) => withRoomCard(info, async page => {
  for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/saint-charbel-novena-day-9'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    const results = await room(page).evaluate(box => {
      // Hold the lamp and camera still, take him away and put him back, then vary the time. Read the real shader.
      const gl = box.querySelector('canvas').getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM);
      const at = k => gl.getUniformLocation(program, k), value = k => gl.getUniform(program, at(k));
      const [left, top, width, height] = value('uFit'), [x, y, w, h] = value('uMonkAt');
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const patch = (u, v, dw, dh) => {
        const a = Math.floor((u - left) * W / width), b = Math.floor((v - top) * H / height);
        const cols = Math.floor(dw * W / width), rows = Math.floor(dh * H / height);
        const bytes = new Uint8Array(cols * rows * 4);
        gl.readPixels(a, H - b - rows, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        return bytes;
      };
      const part = (u, v, du, dv) => patch(x + u * w, y + v * h, du * w, dv * h);
      const draw = (amount, time) => {
        gl.uniform4f(at('uMonkAt'), amount ? x : 9, y, w, h); gl.uniform1f(at('uTime'), time); gl.drawArrays(gl.TRIANGLES, 0, 3); // Without him, and with him.
      };
      gl.uniform3f(at('uSky'), .66, .64, .58);
      const frames = [0, 1].map(amount => {
        draw(amount, 0);
        const tall = window.scPrayerRoom.state.kind === 'tall';
        return { back: part(.35, .31, .16, .46), shade: part(tall ? -.25 : -.32, .90, .19, .09), hem: part(.20, .98, .53, .02) };
      });
      const mean = (p, c = 0) => p.filter((_, i) => i % 4 === c).reduce((a, b) => a + b, 0) * 4 / p.length;
      const ratio = key => mean(frames[1][key]) / mean(frames[0][key]);
      let peak = 0;
      for (const t of [0, 1, 3, 7, 11]) {
        draw(1, t);
        const back = part(.35, .31, .16, .46);
        for (let i = 0; i < back.length; i += 4) peak = Math.max(peak, back[i]);
      }
      return { peak, red: mean(frames[1].back), blue: mean(frames[1].back, 2), shade: ratio('shade'), hem: ratio('hem') };
    });
    expect(results.peak, 'no moving white flecks on the wool').toBeLessThan(57);
    expect(results.red - results.blue).toBeGreaterThan(4);
    expect(results.red).toBeLessThan(28);
    expect(results.shade, 'floor away from the lamp').toBeLessThan(.72);
    expect(results.hem).toBeLessThan(.40);
  }
}));

function flameHeights(box) {
  const gl = box.querySelector('canvas').getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM);
  const at = k => gl.getUniformLocation(program, k), [x, y, w, h] = gl.getUniform(program, at('uFit'));
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, lamp = gl.getUniform(program, at('uWick'))[3] * H / h;
  // With the lamp off, only the candle flames can put white light above the wax.
  gl.uniform1f(at('uLit'), 0); gl.uniform1f(at('uDawn'), 0);
  return window.scPrayerRoom.state.rooms[window.scPrayerRoom.state.kind].candles.map(([u, v, body], i, group) => {
    gl.uniform4fv(at('uFire'), group.flatMap((c, n) => [...c, Number(n === i)]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const row = H - Math.round((v - body - y) * H / h), col = Math.round((u - x) * W / w);
    const rows = Math.ceil(lamp), pixels = new Uint8Array(7 * rows * 4);
    gl.readPixels(col - 3, row, 7, rows, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let tip = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 1] > 185 && pixels[i + 2] > 130) tip = Math.floor(i / 28) + 1;
    return tip / lamp;
  });
}

test('nine little flames vary in height and stay smaller than the lamp', async ({}, info) => withRoomCard(info, async page => {
  for (const [width, height] of [[390, 844], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/saint-charbel-novena-day-9'); await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    const heights = await room(page).evaluate(flameHeights);
    expect(Math.min(...heights), width + ' ' + heights).toBeGreaterThan(.16);
    expect(Math.max(...heights), width + ' ' + heights).toBeLessThan(.60);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(.08);
  }
}));

test('visible centres of the cross, lamp and all nine flames survive the handover from CSS', async ({}, info) => withRoomCard(info, async page => {
  for (const rtl of [false, true]) {
    // The daily pages are English. Exercise this same group of nine in the reflected room too.
    if (rtl) await page.route('**/saint-charbel-novena-day-9', async r => {
      const response = await r.fetch();
      await r.fulfill({ response, body: (await response.text()).replace(/<html[^>]*>/, '<html lang="ar" dir="rtl">') });
    });
    await page.goto('/saint-charbel-novena-day-9');
    await expect(room(page)).toHaveClass(/is-lit/, { timeout: 15_000 });
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of widths) {
      await resize(page, width, height);
      const live = await page.screenshot();
      const hide = await page.addStyleTag({ content: '.prayer-room { visibility: hidden !important }' });
      const still = await page.screenshot(); await hide.evaluate(e => e.remove());
      const seen = await page.evaluate(async shots => {
        const b = document.querySelector('.prayer-room > i').getBoundingClientRect(), rtl = document.dir === 'rtl';
        const X = u => Math.round(rtl ? innerWidth - b.x - b.width * u : b.x + b.width * u), Y = v => Math.round(b.y + b.height * v);
        const [lit, rock] = await Promise.all(shots.map(async png => {
          const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
          const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
          const g = c.getContext('2d'); g.drawImage(img, 0, 0);
          const pixels = g.getImageData(0, 0, c.width, c.height).data;
          return (x, y) => pixels[4 * (y * c.width + x) + 1];
        }));
        // The grain across the crossbar has the same edges before and after the lamp is struck.
        let xy = 0, xx = 0, yy = 0;
        for (let x = X(.712) - 46; x <= X(.712) + 46; x++) for (let y = Y(.35) - 38; y <= Y(.35) + 38; y++) {
          const a = lit(x, y + 3) - lit(x, y - 3), b = rock(x, y + 3) - rock(x, y - 3);
          xy += a * b; xx += a * a; yy += b * b;
        }
        const { wick, candles } = window.scPrayerRoom.state.rooms.wide;
        const flames = [wick, ...candles].map(([u, v, h = 0]) => {
          const x = X(u), y = Y(v - h - (h ? .008 : .015));
          let peak = 0;
          for (let i = x - 4; i <= x + 4; i++) for (let j = y - 4; j <= y + 4; j++) peak = Math.max(peak, lit(i, j));
          return x > 6 && x < innerWidth - 6 && Y(v) < innerHeight - 4 && peak > 216;
        });
        return { rtl, grain: xy / Math.sqrt(xx * yy), flames };
      }, [live, still].map(b => b.toString('base64')));
      const where = [width, height, rtl].join(' ');
      expect(seen.rtl, where).toBe(rtl);
      expect(seen.grain, where).toBeGreaterThan(.60);
      expect(seen.flames, where).toEqual(Array(10).fill(true));
    }
  }
}));

test('every action has a keyboard ring, including the second Arabic button', async ({ page }) => {
  for (const route of ['/saint-charbel-prayer-for-healing', '/ar/novena']) {
    await page.goto(route);
    await page.keyboard.press('Tab');
    const controls = page.locator('main > .hero .cta-row > .btn');
    expect(await controls.count()).toBeGreaterThanOrEqual(2);
    for (const button of await controls.all()) {
      await button.focus();
      await expect(button).toBeFocused();
      const ring = await button.evaluate(e => {
        const s = getComputedStyle(e);
        return [e.matches(':focus-visible'), s.outlineStyle, parseFloat(s.outlineWidth), s.outlineColor, s.boxShadow];
      });
      expect(ring.slice(0, 2)).toEqual([true, 'solid']);
      expect(ring[2]).toBeGreaterThanOrEqual(2);
      expect(ring[3]).not.toBe('rgba(0, 0, 0, 0)');
      if (wide(page)) {
        expect(ring[3]).toBe('rgb(255, 247, 227)');
        expect(ring[4]).toContain('rgb(23, 18, 13)');
      }
    }
  }
});

test('German prayer links use one column before they become narrower than nine rem', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own window');
  await page.goto('/de/gebete');
  const row = page.locator('main > .hero > .cta-row');
  await expect(row.locator('.btn').nth(1)).toBeVisible();
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 640 });
    const boxes = await row.evaluate(e => [...e.querySelectorAll('.btn')].map(b => [b.offsetWidth / e.clientWidth, b.offsetHeight / parseFloat(getComputedStyle(document.documentElement).fontSize)]));
    for (const [fraction, heightRem] of boxes) {
      expect(fraction).toBeGreaterThan(.98);
      expect(heightRem).toBeLessThan(9);
    }
  }
});

test('the revealed rosary title leaves its label readable in the composited image', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'normal and narrow doubled text');
  for (const zoom of [100, 200]) {
    if (zoom === 200) await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/rosary-visual-guide');
    await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
    await page.evaluate(() => document.fonts.ready);
    const label = page.locator('main > .hero > .kicker');
    await settled(page.locator('main > .hero > h1'));
    await settled(label);
    // A foreground veil changes the ink too. Compare pixels in the same places with only the glyphs removed.
    const ink = await label.screenshot();
    await label.evaluate(e => { e.style.webkitTextFillColor = 'transparent'; e.style.textShadow = 'none'; });
    const blank = await label.screenshot();
    const count = await page.evaluate(async shots => {
      const [a, b] = await Promise.all(shots.map(async data => {
        const i = new Image(); i.src = 'data:image/png;base64,' + data; await i.decode();
        const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
        const g = c.getContext('2d'); g.drawImage(i, 0, 0);
        return g.getImageData(0, 0, i.width, i.height).data;
      }));
      const linear = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
      const lum = (p, i) => .05 + .2126 * linear(p[i]) + .7152 * linear(p[i + 1]) + .0722 * linear(p[i + 2]);
      let visible = 0;
      for (let i = 0; i < a.length; i += 4) if (lum(a, i) / lum(b, i) >= 4.5) visible++;
      return visible;
    }, [ink, blank].map(b => b.toString('base64')));
    expect(count, 'composited gold strokes at 4.5:1 or higher').toBeGreaterThan(60);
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

test('one small portrait is preloaded and painted for both phone prayers, and the sharp stone follows', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'portrait phone');
  await paper(page);
  const hints = [...readFileSync(at('.htaccess'), 'utf8').matchAll(/Header add Link "(.*)" env=prayer_room/g)].map(m => m[1].replaceAll('\\"', '"'));
  const portrait = '/media/prayer/first-tall.avif', stone = '/media/prayer/cave-tall.avif';
  expect(hints).toHaveLength(2);
  expect(hints[1]).toContain(`<${portrait}>; rel=preload; as=image; type=image/avif`);
  for (const route of ['/saint-charbel-novena', '/saint-charbel-prayer-for-healing']) {
    await page.route(route, async r => {
      const response = await r.fetch();
      await r.fulfill({ response, headers: { ...response.headers(), link: hints.join(', ') } });
    });
    await page.goto(route);
    await expect(room(page)).toHaveClass(/is-lit/);
    const seen = await page.evaluate(() => ({
      css: getComputedStyle(document.querySelector('main > .hero'), '::after').backgroundImage,
      textures: window.uploads, files: performance.getEntriesByType('resource').filter(e => /(first|cave)-(tall|wide)\./.test(e.name)).map(e => [new URL(e.name).pathname, e.initiatorType])
    }));
    expect(seen.css).toContain(portrait);
    expect(seen.textures).toContain(stone);
    expect(seen.files.map(f => f[0])).toEqual([portrait, stone]); expect(seen.files[0][1]).toBe('link'); // The sharp stone comes after the first paint, and nothing is loaded twice.
  }
});

test('the room is light to carry', () => {
  expect(gzipSync(readFileSync(at('prayer-room.js')), { level: 9 }).length).toBeLessThanOrEqual(9 * 1024);
  const size = f => statSync(at('media', 'prayer', f)).size;
  for (const kind of ['wide', 'tall']) expect(size(`cave-${kind}.webp`) + size(`cave-${kind}-depth.webp`), kind).toBeLessThanOrEqual(125 * 1024);
  expect(size('cave-tall.avif')).toBeLessThanOrEqual(46 * 1024); expect(size('cave-wide.avif')).toBeLessThanOrEqual(80 * 1024);
  // At 1.6 Mbps the first picture shares the 150 ms allowance with the extra styles.
  expect(size('first-tall.avif')).toBeLessThanOrEqual(16 * 1024); expect(size('first-wide.avif')).toBeLessThanOrEqual(28 * 1024);
  expect(size('monk.webp') + size('green.webp')).toBeLessThanOrEqual(115 * 1024);
});

// While the letters of a title or of the small line above it are still on their way, others stand in for them. They must take the same number of lines, or the prayer would move
// under the reader's eyes. styles.css lets both stand only in columns of fixed widths, measured in their own letters. So two checks are enough for every window and every size of letters:
// no title takes another number of lines in any of these columns, and the window never narrows a column.
const ROOM_STYLES = (css => css.slice(css.indexOf('Prayer pages open inside a cave of prayer'), css.indexOf('@media (min-width: 61.25em)', css.indexOf('Prayer pages open inside a cave of prayer'))).replace(/^.*:lang\((ar|hi)\).*$/gm, ''))(readFileSync(at('styles.css'), 'utf8'));
const every = (text, pattern) => [...new Set([...text.matchAll(pattern)].map(m => +m[1]))].sort((a, b) => a - b), LINES = ROOM_STYLES.slice(ROOM_STYLES.indexOf('> .kicker { letter-spacing'));
const COLUMNS = { h1: every(ROOM_STYLES, /--fit: ([\d.]+)/g), '.kicker': every(LINES.slice(0, LINES.indexOf('> h1')), /max-inline-size: ([\d.]+)em/g) };
const LATE = ROUTES.filter(route => !/^\/(ar|hi|th|zh-Hans)\//.test(route)), PARTS = 4;
for (let part = 0; part < PARTS; part++) test(`no title and no small line has another number of lines while its letters are on their way: part ${part + 1}`, async ({}, info) => {
  test.skip(info.project.name !== 'phone', 'the small line has its narrow letters there'); test.setTimeout(120_000);
  // Phones, tablets and Macs place every letter exactly. A Linux browser without a screen rounds each of them to whole pixels, unless it is told not to; the columns are not made for that.
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block' });
  const exact = await page.evaluate(() => { const g = document.createElement('canvas').getContext('2d'), width = px => { g.font = `700 ${px}px serif`; return g.measureText('i').width / px; }; return Math.abs(width(13) - width(1300)) < .004; });
  if (!exact) await browser.close(); test.skip(!exact, 'this browser rounds letters to whole pixels');
  const bad = []; let seen = 0; expect(COLUMNS.h1.length).toBeGreaterThan(6); expect(COLUMNS['.kicker'].length).toBeGreaterThan(5);
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) || /\.(mp4|webm|mp3|js)$/.test(url.pathname), r => r.abort()); await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of LATE.filter((_, i) => i % PARTS === part)) {
    await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(async columns => {
      const wide = f => { const e = document.createElement('span'); e.textContent = 'Saint Charbel Novena'; e.style.cssText = `position:absolute;white-space:nowrap;font:700 40px ${f}`; document.body.append(e); const n = e.getBoundingClientRect().width; e.remove(); return n; };
      await Promise.all(["700 40px 'Room Title'", "700 13px 'Room Label'", "700 40px 'Cormorant Garamond'", '700 13px Manrope'].map(f => document.fonts.load(f)));
      if (wide("'Room Title', monospace") === wide('monospace') || wide("'Room Label', monospace") === wide('monospace')) return null; // Is there a face on this computer that can stand in?
      const all = [];
      for (const [what, late] of [['h1', 'Room Title'], ['.kicker', 'Room Label']]) {
        const e = document.querySelector('main > .hero > ' + what); if (!e) continue; const own = getComputedStyle(e).fontFamily; e.style.cssText += ';box-sizing:content-box;padding-inline:0;justify-self:start;transition:none';
        for (const column of columns[what]) for (const c of [column - .008, column, column + .008]) { // A little room to both sides: browsers round.
          e.style.setProperty(what === 'h1' ? 'inline-size' : 'max-inline-size', c + 'em'); const lines = [own, `'${late}', monospace`].map(f => { e.style.fontFamily = f; return Math.round(e.getBoundingClientRect().height); }); all.push([what, c, ...lines]);
        }
      }
      return all;
    }, COLUMNS);
    test.skip(!found, 'no Times or Arial of any kind on this computer'); seen += found.length;
    for (const [what, column, real, late] of found) if (Math.abs(real - late) > 3) bad.push(`${route} ${what}, ${column.toFixed(3)}em: ${late} instead of ${real}`);
  }
  await browser.close(); expect(seen).toBeGreaterThan(500); expect(bad).toEqual([]);
});
// The Arabic letters of the live site (-v3) are not in this repository, so that the host cannot serve them in an old state. The files of the version before (-v2) are the same, byte for byte.
const arabicLetters = page => page.route(/\/media\/fonts\/noto-(naskh|sans)-arabic-arabic-v3\.woff2/, r => r.fulfill({ contentType: 'font/woff2', body: readFileSync(at('media/fonts', path.basename(new URL(r.request().url()).pathname).replace('-v3', '-v2'))) }));
const ARABIC = ROUTES.filter(route => route.startsWith('/ar/'));
test('when a script of the menu is lost, its plain links can be read on the dark rock', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'phone and laptop cover it');
  test.setTimeout(90_000); const usual = page.viewportSize();
  for (const lost of [/\/nav\.js/, /\/menu-words\.js/]) for (const size of [usual, { width: 568, height: 320 }, { width: 844, height: 390 }]) { // In a low window the header stands free.
    await page.setViewportSize(size); await page.route(lost, r => r.abort()); await page.goto('/saint-charbel-prayer-for-healing'); await expect(page.locator('.topbar .links > a').first()).toBeVisible({ timeout: 15_000 }); await page.waitForTimeout(300);
    const all = await letters(page, '.topbar :is(.links > a, .nav-parent)'); expect(all.length, String(lost)).toBeGreaterThan(5); expect(letters.bad(all), `${lost} lost, ${size.width}x${size.height}`).toEqual([]); await page.unroute(lost);
  }
});
test('Arabic titles and small lines stand in the Arabic letters of the site, not in those of the device', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the letters are the same everywhere'); test.setTimeout(90_000); await arabicLetters(page); await page.emulateMedia({ reducedMotion: 'reduce' }); const cdp = await page.context().newCDPSession(page), bad = [];
  expect(ARABIC.length).toBeGreaterThan(15); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  for (const route of ARABIC) {
    await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => document.fonts.ready); const { root } = await cdp.send('DOM.getDocument');
    for (const [what, name] of [['h1', 'Noto Naskh Arabic'], ['.kicker', 'Noto Sans Arabic']]) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'main > .hero > ' + what }), { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId }), most = fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0];
      if (!most?.isCustomFont || !most.familyName.startsWith(name)) bad.push(`${route} ${what}: ${fonts.map(f => f.familyName + (f.isCustomFont ? ' (of the site)' : ' (of the device)')).join(', ')}`);
    }
    if (await page.locator('main > .hero > h1').evaluate(e => parseFloat(getComputedStyle(e).lineHeight) / parseFloat(getComputedStyle(e).fontSize) < 1.19)) bad.push(`${route}: the lines of the title touch each other`);
  }
  expect(bad).toEqual([]);
});
// Phones, tablets, laptops, on their side and upright, with usual letters, with letters of 32 points by the setting of the browser, and with a style that doubles them.
const SCREENS = [[320, 568], [360, 640], [390, 664], [430, 932], [480, 320], [510, 320], [568, 320], [600, 480], [640, 360], [768, 600], [768, 1024], [820, 1180], [844, 390], [844, 480], [844, 481], [932, 430], [960, 540], [979, 520], [1000, 500], [1024, 768], [1112, 834], [1366, 768], [1920, 1080]];
for (const letterSize of ['usual', 'large by the setting', 'doubled by a style']) for (const half of [0, 1]) test(`Arabic titles keep their lines while their letters are on their way, and never lie on the cross or on the one who prays: letters ${letterSize}, half ${half + 1}`, async ({}, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows'); test.setTimeout(240_000); const bad = []; let seen = 0;
  const { baseURL } = info.project.use, browser = await chromium.launch({ args: ['--font-render-hinting=none'] }), page = await browser.newPage({ baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block' });
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) || /\.(mp4|webm|mp3|js|webp|avif|jpg|png)$/.test(url.pathname) && !url.pathname.endsWith('/monk.webp'), r => r.abort()); await arabicLetters(page); await page.emulateMedia({ reducedMotion: 'reduce' });
  if (letterSize === 'large by the setting') await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
  for (const route of ARABIC.filter((_, i) => i % 2 === half)) {
    await page.goto(route, { waitUntil: 'domcontentloaded' }); if (letterSize === 'doubled by a style') await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); await page.evaluate(() => document.fonts.ready);
    const here = await page.evaluate(async () => {
      // The room as prayer-room.js builds it, without its picture, and the outline of the one who prays.
      const room = document.createElement('div'); room.className = 'prayer-room'; room.innerHTML = '<i></i>'; document.querySelector('main > .hero').append(room);
      for (const e of document.querySelectorAll('main > :not(.hero), body > footer')) e.style.display = 'none'; // Only the opening is looked at. The rest costs a slow machine most of its time.
      const img = await createImageBitmap(await (await fetch('/media/prayer/monk.webp')).blob()), g = new OffscreenCanvas(img.width, img.height).getContext('2d'); g.drawImage(img, 0, 0); window.monk = { w: img.width, h: img.height, data: g.getImageData(0, 0, img.width, img.height).data };
      const wide = f => { const e = document.createElement('span'); e.textContent = 'مار شربل'; e.style.cssText = `position:absolute;white-space:nowrap;font:700 40px ${f}`; document.body.append(e); const n = e.getBoundingClientRect().width; e.remove(); return n; };
      await Promise.all(["'Noto Naskh Arabic'", "'Noto Sans Arabic'", 'Manrope', "'Room Naskh'", "'Room Naskh Apple'", "'Room Arabic'", "'Room Arabic Apple'"].map(f => document.fonts.load(`700 40px ${f}`, 'مار').catch(() => {}))); // Linux has none of the three, and there a face that is missing is an error.
      return ["'Room Naskh'", "'Room Naskh Apple'", "Manrope, 'Room Arabic'", "Manrope, 'Room Arabic Apple'"].filter(f => Math.abs(wide(`${f}, monospace`) - wide('monospace')) > .5);
    });
    for (const [width, height] of SCREENS) {
      await page.setViewportSize({ width, height });
      const found = await page.evaluate(async ([here, width]) => {
        const hero = document.querySelector('main > .hero'), h = hero.querySelector('h1'), plate = hero.querySelector('.prayer-room > i'), box = e => e.getBoundingClientRect(), frame = () => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go)));
        for (let k = 0, same = 0, was = ''; k < 40 && same < 2; k++) { await frame(); const now = JSON.stringify([innerWidth, box(h), box(plate)]); same = now === was && innerWidth === width ? same + 1 : 0; was = now; }
        const out = [], lines = (e, f) => { e.style.fontFamily = f; const n = Math.round(box(e).height / parseFloat(getComputedStyle(e).lineHeight) * 2) / 2; e.style.fontFamily = ''; return n; };
        for (const what of ['h1', '.kicker']) { const e = hero.querySelector(':scope > ' + what); if (!e) continue; e.style.transition = 'none'; const real = lines(e, ''); for (const f of here.filter(f => f.startsWith('Manrope') === (what !== 'h1'))) out.push([what, f, real, lines(e, f + ', serif')]); }
        // Where he kneels and where the cross stands in the two pictures, mirrored for Arabic. All in parts of the picture.
        const p = box(plate), tall = getComputedStyle(hero).getPropertyValue('--room-shape').trim() === 'tall', left = document.documentElement.clientWidth - p.right, [at, foot, high] = tall ? [.285, .886, .31] : [.496, .954, .548];
        const mh = high * p.height, mw = mh * monk.w / monk.h, mx = left + (1 - at) * p.width - .54 * mw, my = p.top + p.height * (foot - high), cross = tall ? [[.265, .51, .342, .852], [.177, .571, .415, .627]] : [[.25, .164, .303, .87], [.196, .304, .358, .408]];
        const on = (x, y) => { const u = 1 - (x - mx) / mw, v = (y - my) / mh, a = (x - left) / p.width, b = (y - p.top) / p.height; return u >= 0 && u < 1 && v >= 0 && v < 1 && monk.data[(Math.floor(v * monk.h) * monk.w + Math.floor(u * monk.w)) * 4 + 3] > 127 || cross.some(([l, t, r, d]) => a >= l && a <= r && b >= t && b <= d); };
        const range = document.createRange(), walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let touch = 0;
        while (walk.nextNode()) for (const word of walk.currentNode.data.matchAll(/\S+/g)) { range.setStart(walk.currentNode, word.index); range.setEnd(walk.currentNode, word.index + word[0].length); for (const r of range.getClientRects()) for (let x = r.left + 2; x < r.right - 1; x += 3) for (let y = r.top + r.height * .28; y < r.bottom - r.height * .22; y += 3) if (on(x, y)) touch++; }
        return { out, touch, size: parseFloat(getComputedStyle(h).fontSize), over: document.documentElement.scrollWidth - innerWidth };
      }, [here, width]);
      seen += found.out.length; const where = `${route} ${width}x${height}`;
      for (const [what, f, real, late] of found.out) if (real !== late) bad.push(`${where} ${what}: ${late} lines in ${f} instead of ${real}`);
      if (found.touch > 2) bad.push(`${where}: the title lies on him or on the cross (${found.touch} points)`);
      if (found.size < 26 || found.over > 0) bad.push(`${where}: letters of ${found.size} points, ${found.over} points too wide`);
    }
  }
  await browser.close(); expect(bad).toEqual([]); test.skip(!seen, 'no Arabic Times, Arial or Geeza Pro on this computer');
});
test('a window only decides which column a title takes, and never narrows it', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows'); test.setTimeout(90_000); await page.emulateMedia({ reducedMotion: 'reduce' }); const bad = [];
  for (const route of ['/saint-charbel-novena-day-4', '/de/novene']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' }); await page.evaluate(() => document.fonts.ready);
    // A small window with usual letters is laid out like a large one with large letters: 160 points stand for a phone of 320 with letters of 200 %.
    for (let width = 150; width < 1400; width += width < 600 ? 7 : 61) for (const height of width < 600 ? [width * 2, Math.round(width * .56)] : [900]) {
      await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
      const [title, label, room] = await page.evaluate(() => { const h = document.querySelector('main > .hero > h1'), k = document.querySelector('main > .hero > .kicker'), s = getComputedStyle(h), l = getComputedStyle(k), em = parseFloat(s.fontSize); return [(h.clientWidth - parseFloat(s.paddingInlineEnd) - parseFloat(s.paddingInlineStart)) / em, l.maxInlineSize === 'none' ? null : parseFloat(l.maxInlineSize) / parseFloat(l.fontSize), h.getBoundingClientRect().width / parseFloat(l.fontSize)]; });
      if (!COLUMNS.h1.some(c => Math.abs(c - title) < 1.2 / 30)) bad.push(`${route} ${width}x${height}: title ${title.toFixed(3)}em`); if (label ? label > room + .1 : room < 24.95) bad.push(`${route} ${width}x${height}: small line ${label}em in ${room.toFixed(2)}em`);
    }
    // Wide windows are different: the page grows no wider than 1180 points, however large the letters are.
    for (const letters of [18, 20, 24, 32]) for (const width of [1366, 1440, 1680, 1920, 2048, 2560]) if (width / letters >= 61.25) {
      await page.setViewportSize({ width, height: 1000 }); await page.evaluate(n => { document.documentElement.style.fontSize = n + 'px'; return new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); }); }, letters);
      const [title, line, size] = await page.evaluate(() => { const h = document.querySelector('main > .hero > h1'), k = document.querySelector('main > .hero > .kicker'), s = getComputedStyle(h), em = parseFloat(s.fontSize); return [(h.clientWidth - parseFloat(s.paddingInlineEnd) - parseFloat(s.paddingInlineStart)) / em, h.getBoundingClientRect().width / parseFloat(getComputedStyle(k).fontSize), em]; });
      if (Math.abs(title - 7.525) > .04 || line < 26 || size < 40) bad.push(`${route} ${width}, letters of ${letters}: title ${title.toFixed(3)}em of ${size}, small line in ${line.toFixed(2)}em`);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  expect(bad).toEqual([]);
});

test('with larger letters set in the browser the photograph stands below the title, also before the scripts have come', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop' || info.project.use.browserName === 'firefox', 'a setting of Chrome, in its own windows');
  await page.route(/\.js(\?|$)/, r => r.abort()); await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 24, fixed: 20 } });
  for (const route of ['/saint-charbel-prayer-for-healing', '/saint-charbel-novena']) {
    await page.setViewportSize({ width: 1366, height: 768 }); await page.goto(route); const at = await page.evaluate(() => { const box = s => document.querySelector('main > .hero > ' + s).getBoundingClientRect(); return { title: box('h1').bottom, photo: box('.hero-figure').top }; });
    expect(at.photo, route).toBeGreaterThan(at.title);
  }
});
