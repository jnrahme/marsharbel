// Praying with the Angels. The scene on a real graphics card is tested in angel-live.spec.js.
const { test, expect: ask } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { readFileSync, readdirSync, existsSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const at = (...p) => path.join(__dirname, '..', ...p), ROUTE = '/angel-prayers';
const { ROUTES, MUTE, unreadable, misplaced, torn, paper, foot, colours, onHim } = require('./angel-prayers.cjs');
// GitHub's machines are several times slower than a laptop and run two tests at once: there everything gets more time. What a page does stays the same.
const { soft, wait } = require('./helpers/ways'), expect = soft ? ask.configure({ timeout: 30_000 }) : ask;
// Here and not only in the hook: on a busy machine the new window itself can take longer than the usual 30 seconds.
test.describe.configure({ timeout: wait(30_000) });
const COPY = JSON.parse(readFileSync(at('locales/en/angel-prayers-copy.json'), 'utf8')).copy;
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context }) => {
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; });
});

const view = page => page.locator('.angel-view');
const live = page => expect(view(page)).toHaveClass(/is-live/, { timeout: wait(15_000) });
const pictures = page => page.evaluate(async ms => { const a = card.pictures; await new Promise(go => setTimeout(go, ms)); return card.pictures - a; }, wait(350));
const state = page => page.evaluate(() => document.querySelector('.angel-view canvas').scene.state);
const shown = page => page.evaluate(async () => { const img = document.querySelector('.angel-view img'); await img.decode().catch(() => {}); return [img.currentSrc.split('/').pop(), img.naturalWidth > 0]; });
const way = page => page.evaluate(() => document.querySelector('.angel').classList.contains('is-way') ? parseFloat(getComputedStyle(document.querySelector('.angel-open')).marginBlockEnd) : 0); // How long the way is, in pixels: nothing where nothing moves.
// Where the page stands once it rests, and the place the scene shows there: read in one moment, however slow the machine is.
const rested = (page, before = null) => page.evaluate(async before => { const { scene } = document.querySelector('.angel-view canvas'); for (let still = 0, y = scrollY, p = -1, i = 0; i < 900 && (still < 4 || y === before && i < 60); i++) { await new Promise(go => requestAnimationFrame(go)); still = scrollY === y && scene.state.place === p ? still + 1 : 0; y = scrollY; p = scene.state.place; } return [scrollY, scene.state.place]; }, before);
const jump = (page, y) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
// Everything that jumps while the page opens, with its old and its new place; and what stands in its first picture. The page says that by itself: who asks it earlier (also the recorder of these tests does) makes the browser reckon a page whose stylesheets have not come, and then the browser returns to another place.
const noted = page => page.addInitScript(() => { window.shifts = []; const box = r => [r.x, r.y, r.width, r.height].map(Math.round).join(' '); new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.value > .002) shifts.push(`${e.value.toFixed(3)}: ${e.sources.map(s => `${s.node?.nodeName} .${s.node?.className ?? ''} from ${box(s.previousRect)} to ${box(s.currentRect)}`).join(', ')}`); }).observe({ type: 'layout-shift', buffered: true });
  window.middle = () => { const r = document.querySelectorAll('[data-eye]')[2].getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, innerHeight / 2)?.closest('[data-eye]')?.textContent.trim().slice(0, 60) || 'nothing'; }; // The words in the middle of the window: in wide windows they stand beside him.
  new PerformanceObserver((_, eye) => { eye.disconnect(); console.log(`first picture ${JSON.stringify({ words: middle(), y: scrollY, as: document.querySelector('main').className, way: getComputedStyle(document.querySelector('.angel-open')).marginBlockEnd })}`); }).observe({ type: 'paint', buffered: true }); });
const opens = async (page, address = '') => { const first = page.waitForEvent('console', { predicate: m => m.text().startsWith('first picture'), timeout: wait(30_000) }); await page.evaluate(address => { setTimeout(() => address ? location.assign(address) : location.reload(), 400); }, address); return JSON.parse((await first).text().slice(14)); };
const only = (info, name = 'laptop') => test.skip(info.project.name !== name, `runs once, on ${name}`);

test('every word stands as it is written in the catalog, and every Psalm names its source', async ({ page }, info) => {
  only(info); await page.goto(ROUTE);
  await expect(page).toHaveTitle(COPY.title);
  await expect(page.locator('main h1')).toHaveCount(1);
  await expect(page.locator('main h1')).toHaveText(COPY['opening.title']);
  expect(await page.locator('.angel-memory figcaption p').allTextContents()).toEqual(['opening.lead', 'picture.caption', 'picture.credit'].map(k => COPY[k]));
  await expect(page.locator('.angel-view img')).toHaveAttribute('alt', COPY['picture.alt']);
  const said = await page.locator('main article').evaluateAll(all => all.map(e => [e.querySelector('h2').textContent.trim(), (e.querySelector('blockquote') || e.querySelector('.angel-verse')).textContent.trim(), e.querySelector('.source-meta').textContent.trim()]));
  expect(said).toEqual(['guard', 'encamp', 'bless', 'praise', 'heavens', 'sight', 'guardian', 'michael'].map(k => [COPY[k + '.title'], COPY[k + '.text'], COPY[k + '.source']]));
  for (const [, , source] of said.slice(0, 6)) expect(source).toMatch(/^Psalm \d+:\d+.*Douay-Rheims$/);
  // The prayer to Saint Michael has the same words as in the prayer library. Commas, capitals and "St." follow the print that each page uses.
  await page.goto('/prayer-library'); const words = s => s.replace(/\bSt\.(?= Michael)/g, 'Saint').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  expect(words(await page.locator('#p-st-michael').innerText())).toContain(words(COPY['michael.text']));
});

test('the scene is a memory: one foot, no wings, no face, nothing to look up to, no miracle is promised', async ({ page }, info) => {
  only(info); await page.goto(ROUTE); const words = await page.locator('main').innerText();
  expect(words).toContain('This is an artistic scene of a personal memory, not Church teaching or a photograph.');
  expect(words).toContain('There stood one foot in a brown sandal, so great that the other could not be seen'); expect(words).not.toMatch(/\bwings?\b|\bface\b|\bmiracles?\b|\bheals?\b|\bguarantee|\bclimb|\bfeet\b/i);
});

test('the page is light to carry', () => {
  const packed = f => gzipSync(readFileSync(at(f))).length, size = f => statSync(at('media/prayer', f)).size, sum = all => all.reduce((n, f) => n + size(f), 0);
  expect(packed('angel-scene.js')).toBeLessThanOrEqual(12 * 1024); expect(packed('angel-scene.css')).toBeLessThanOrEqual(4 * 1024); expect(packed('angel-start.js'), 'the way itself, loaded with the page').toBeLessThanOrEqual(4 * 1024);
  expect(size('angel-earth-720.avif'), 'the first picture of a phone comes with the first words').toBeLessThanOrEqual(16 * 1024); expect(size('angel-earth-1200.avif')).toBeLessThanOrEqual(48 * 1024);
  for (const side of ['tall', 'wide']) expect(sum([`angel-${side}-below.avif`, `angel-${side}-robe.webp`, `angel-${side}-kinds.webp`, `angel-${side}-glow.webp`, 'angel-moon.avif']), `everything the scene loads, ${side}`).toBeLessThanOrEqual(190 * 1024);
  for (const f of readdirSync(at('media/prayer')).filter(f => /^angel-(earth|moon\.|tall|wide|whole|card|social)/.test(f))) expect(size(f), f).toBeLessThanOrEqual(110 * 1024);
});

test('the first words wait neither for the scene nor for a large picture', async ({ page, request }, info) => {
  only(info, 'phone'); for (const route of Object.values(ROUTES)) expect(await (await request.get(route)).text(), route).not.toMatch(/<script[^>]*angel-scene/);
  await page.goto(ROUTE); await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some(e => /angel-scene\.js/.test(e.name)))).toBe(true);
  const [styles, scene] = await page.evaluate(() => [/\/styles\.css/, /angel-scene\.js/].map(n => performance.getEntriesByType('resource').find(e => n.test(e.name))).map((e, i) => (i ? e.startTime : e.responseEnd)));
  expect(scene).toBeGreaterThanOrEqual(styles); expect(await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name.split('/').pop()).find(n => /^angel-(earth|whole)/.test(n))), 'the first picture').toBe('angel-earth-720.avif');
});

test('the scene is asked for when the first picture is on the screen, and it also comes where no browser can tell', async ({ page }, info) => {
  only(info); await page.addInitScript(() => { window.painted = 0; if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.element?.matches('.angel-view img')) window.painted = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true }); });
  const visit = async (width, height) => {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); const asked = () => page.evaluate(() => performance.getEntriesByType('resource').find(e => /angel-scene\.js/.test(e.name))?.startTime ?? 0); await expect.poll(asked, { timeout: wait(8000) }).toBeGreaterThan(0);
    return page.evaluate(() => ({ painted, asked: performance.getEntriesByType('resource').find(e => /angel-scene\.js/.test(e.name)).startTime, loaded: performance.getEntriesByType('navigation')[0].loadEventStart, times: document.querySelectorAll('script[src*="angel-scene"]').length }));
  };
  for (const [width, height] of [[390, 844], [1366, 768]]) { const s = await visit(width, height); expect(s.painted, `${width}x${height}`).toBeGreaterThan(0); expect(s.asked, `${width}x${height}: the picture goes first`).toBeGreaterThanOrEqual(s.painted); }
  let s = await visit(768, 768); expect(s.painted, 'a picture that fills the window is never named').toBe(0); expect(s.asked - s.loaded).toBeGreaterThan(1400);
  await page.addInitScript(() => Object.defineProperty(PerformanceObserver, 'supportedEntryTypes', { get: () => ['paint', 'resource'] })); s = await visit(390, 844); expect(s.asked - s.loaded, 'a browser that cannot tell').toBeGreaterThan(280);
  await page.waitForTimeout(wait(1600)); expect(await page.evaluate(() => document.querySelectorAll('script[src*="angel-scene"]').length), 'once').toBe(1);
});

// The free room beside him or below him is worked out in angel-scene.css, and where he stands in fit() of angel-scene.js. Here both are laid on each other, at the end of the way.
const WINDOWS = [[320, 568], [360, 640], [390, 664], [412, 915], [568, 320], [667, 375], [844, 390], [604, 640], [700, 600], [768, 768], [820, 1180], [725, 500], [800, 640], [883, 640], [1000, 800], [1000, 900], [1024, 768], [1180, 745], [1366, 768], [1920, 1080]];
const landed = async page => { await jump(page, await way(page)); await expect(page.locator('.angel')).toHaveClass(/is-there/); await page.evaluate(() => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go)))); };
const laid = async (page, width, height) => { await page.setViewportSize({ width, height }); await expect.poll(async () => (await state(page)).side).toBe(width / height >= 1.25 ? 'wide' : 'tall'); await landed(page); return onHim(page); };
for (const [language, route] of Object.entries(ROUTES)) test(`${language}: the first words stand beside him or below him, never on him`, async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const bad = [];
  for (const [width, height] of WINDOWS) { const [skin, silk] = await laid(page, width, height); if (skin > 1.2 || silk > 1.2) bad.push(`${width}x${height}: ${skin} % on his foot, ${silk} % on the silk`); }
  expect(bad).toEqual([]);
});
test('they leave him free with letters of 200 % and from right to left, too', async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page); const bad = []; let rtl = false;
  await page.route(url => url.pathname === ROUTE, async r => { const answer = await r.fetch(); r.fulfill({ response: answer, body: rtl ? (await answer.text()).replace(/<html[^>]*>/, '<html lang="en" dir="rtl">') : await answer.text() }); });
  for (rtl of [false, true]) for (const letters of [100, 200]) {
    await page.goto(ROUTE); await live(page); await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` }); await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [390, 844], [768, 768], [844, 390], [1024, 768], [1366, 768]]) { const [skin, silk] = await laid(page, width, height); if (skin > 2 || silk > 1.5) bad.push(`${rtl ? 'from right to left, ' : ''}${letters} %, ${width}x${height}: ${skin} % on his foot, ${silk} % on the silk`); }
  }
  expect(bad).toEqual([]);
});
test('letters that grow after the landing push the words down, not onto him', async ({ page }, info) => {
  only(info); await paper(page); await page.goto(ROUTE); await live(page); const bad = [];
  for (const [width, height] of [[320, 568], [390, 844], [768, 768], [1024, 768]]) for (const letters of ['', '150%', '200%', '']) {
    await page.setViewportSize({ width, height }); await page.evaluate(letters => { document.documentElement.style.fontSize = letters; }, letters); await landed(page);
    await expect.poll(async () => { const [skin, silk] = await onHim(page); return skin <= 2 && silk <= 1.5; }, { message: `${width}x${height}, letters ${letters || '100%'}`, timeout: wait(3000) }).toBe(true).catch(e => bad.push(e.message.split('\n')[0]));
  }
  expect(bad).toEqual([]);
});
for (const [language, route] of Object.entries(ROUTES)) test(`${language}: letters doubled after the landing leave him free, and every word stays whole and in its panel`, async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const bad = [];
  await page.setViewportSize({ width: 1024, height: 768 }); await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
  for (const [width, height] of [[320, 568], [390, 844], [768, 768], [844, 390], [901, 720], [1015, 768], [1024, 768], [1083, 768], [1280, 1024], [1366, 768], [1440, 900]]) {
    const [skin, silk] = await laid(page, width, height), where = `${width}x${height}`; if (skin > 2 || silk > 1.5) bad.push(`${where}: ${skin} % on his foot, ${silk} % on the silk`);
    bad.push(...(await page.evaluate(() => {
      const out = [], range = document.createRange(), lines = () => new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top))).size;
      for (const e of document.querySelectorAll('.angel-open :is(.btn, .share-trigger)')) { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) for (const word of w.currentNode.data.matchAll(/[^\s\-–—/]+/g)) { range.setStart(w.currentNode, word.index); range.setEnd(w.currentNode, word.index + word[0].length); if (e.checkVisibility() && innerWidth > 359 && lines() > 1) out.push(word[0] + ' is broken'); } }
      for (const e of document.querySelectorAll('.angel-glass :is(p, h1, h2)')) { const own = e.closest('.angel-glass').getBoundingClientRect(); range.selectNodeContents(e); if ([...range.getClientRects()].some(r => r.right > own.right + 1 || r.left < own.left - 1)) out.push(e.textContent.trim().slice(0, 20) + ' leaves its panel'); }
      return out;
    })).map(fault => `${where}: ${fault}`));
  }
  expect(bad).toEqual([]);
});
for (const still of ['less motion', 'no scripts']) test(`on the still picture the words leave him free, too: ${still}`, async ({ browser }, info) => {
  only(info); test.setTimeout(wait(90_000)); const context = await browser.newContext({ baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block', reducedMotion: 'reduce', javaScriptEnabled: still === 'less motion' }), page = await context.newPage(), bad = [];
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) || /\.(js|mp3)$/.test(url.pathname) && !/angel-/.test(url.pathname), r => r.abort());
  for (const route of Object.values(ROUTES)) {
    await page.goto(route, { waitUntil: 'load' });
    for (const [width, height] of [[320, 568], [390, 664], [412, 915], [600, 480], [768, 768], [844, 390], [1024, 768], [1366, 768]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(wait(60));
      // The sole and the small toe of the two plates, in widths of the picture (PLATES in angel-scene.js).
      const { wide, sole, toe, glass } = await page.evaluate(() => { const i = document.querySelector('.angel-view img').getBoundingClientRect(), g = document.querySelector('.angel-open .angel-glass').getBoundingClientRect(), wide = innerWidth / innerHeight >= 1.25; return { wide, sole: i.top + i.width * (wide ? .9107 * 941 / 1672 : .7249 * 1672 / 941), toe: i.left + i.width * .3487, glass: [g.top, g.right] }; });
      if (glass[0] < sole + 6 && !(wide && glass[1] < toe + (height > 540 ? .06 * width : 0))) bad.push(`${route} ${width}x${height}: the words begin at ${Math.round(glass[0])}, his sole ends at ${Math.round(sole)}`);
    }
  }
  await context.close(); expect(bad).toEqual([]);
});
test('no word on a button is ever broken, also in small windows that are hardly wider than high', async ({ page }, info) => {
  only(info); const bad = [];
  for (const route of Object.values(ROUTES)) { await page.goto(route); await page.evaluate(() => document.fonts.ready); for (const [width, height] of [[400, 320], [500, 400], [568, 320], [599, 480], [600, 480], [640, 480], [725, 500], [800, 640], [844, 390]]) {
    await page.setViewportSize({ width, height }); const title = (await page.locator('main h1').textContent()).trim(), found = (await torn(page)).filter(w => w && !(title === w && /^zh/.test(route.slice(1)))), size = await page.locator('main h1').evaluate(e => parseFloat(getComputedStyle(e).fontSize)); if (found.length) bad.push(`${route} ${width}x${height}: ${found.slice(0, 4).join(', ')}`); if (size < 24) bad.push(`${route} ${width}x${height}: a title of ${size} px`);
  } }
  expect(bad).toEqual([]);
});
test('in nearly square windows the beginning of the robe stays in sight', async ({ page }, info) => {
  only(info); await paper(page); await page.goto(ROUTE); await live(page);
  for (const [width, height] of [[604, 640], [700, 600], [768, 768], [900, 1000], [1000, 900]]) { await laid(page, width, height); const f = await foot(page), header = await page.locator('.topbar').evaluate(e => e.getBoundingClientRect().bottom); expect(f.top, `${width}x${height}: the hem over his foot`).toBeGreaterThan(header); expect((f.right - f.left) / width, `${width}x${height}: he stays immense`).toBeGreaterThan(.74); }
});
test('a turned phone gets the picture for its new shape, also in Safari, which learns of it only after the resize event', async ({ page }, info) => {
  only(info, 'phone'); await paper(page);
  await page.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = q => { const m = real(q); if (!/aspect-ratio/.test(q)) return m; let now = m.matches; addEventListener('resize', () => requestAnimationFrame(() => { now = m.matches; })); return { get matches() { return now; }, addEventListener() {}, removeEventListener() {} }; }; });
  await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBe('tall');
  for (const [width, height, side] of [[844, 390, 'wide'], [390, 844, 'tall']]) { await page.setViewportSize({ width, height }); await expect.poll(async () => (await state(page)).side).toBe(side); const f = await foot(page); expect(f.left).toBeGreaterThan(-1); expect(f.right).toBeLessThan(width + 1); expect(f.sole).toBeLessThan(height); }
});

test('no empty sheet comes after the printed prayers', async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); for (const route of Object.values(ROUTES)) {
    await page.goto(route); await page.setViewportSize({ width: 703, height: 1047 }); await page.emulateMedia({ media: 'print' });
    const [room, words, paint] = await page.locator('body > .footer').evaluate(e => { const s = getComputedStyle(e), all = [...e.querySelectorAll('a, p')].map(x => x.getBoundingClientRect()).filter(r => r.height); return [e.getBoundingClientRect().height, Math.max(...all.map(r => r.bottom)) - Math.min(...all.map(r => r.top)), s.backgroundImage]; });
    expect(room - words, `${route}: empty room in the footer`).toBeLessThan(40); expect(paint).toBe('none'); expect(await page.locator('body > .footer :is(a, p, span)').evaluateAll(all => [...new Set(all.filter(e => e.getClientRects().length).map(e => getComputedStyle(e).color))]), `${route}: black on white`).toEqual(['rgb(0, 0, 0)']); await page.emulateMedia({ media: null });
  }
});

test('the program for the card avoids what browsers read differently', () => {
  const code = readFileSync(at('angel-scene.js'), 'utf8');
  expect(code).not.toContain('smoothstep'); // with turned edges its result is undefined
  expect(code, 'pow() of a negative number is undefined').not.toMatch(/\bpow\(\(/);
  for (const main of code.match(/void (main|place)\([^)]*\)\{[\s\S]*?\n?\}(?=\n|`)/g)) expect(main, 'a program that leaves early draws nothing in Firefox').not.toMatch(/\breturn\b/);
  expect(code.match(/void main\(\)/g)).toHaveLength(2);
});

test('it lives while it is seen and rests in a hidden tab, under the menu, on paper and out of view', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page);
  const canvas = page.locator('.angel-view canvas');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  expect(await page.locator('.angel-sky').evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none');
  const lives = why => expect.poll(() => pictures(page), why).toBeGreaterThan(3), rests = why => expect.poll(() => pictures(page), why).toBe(0);
  await lives('seen');
  const hide = h => page.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await hide(true); await rests('hidden tab'); await hide(false); await lives('shown again');
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open')); await rests('open menu'); await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open')); await lives('menu closed');
  await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); await rests('printing'); await page.evaluate(() => dispatchEvent(new Event('afterprint'))); await lives('printed');
  await page.evaluate(() => { const far = document.createElement('div'); far.id = 'far'; far.style.height = '4000px'; document.querySelector('main').after(far); document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 1e6); }); await rests('out of view');
  await page.evaluate(() => { document.getElementById('far').remove(); scrollTo(0, 0); }); await lives('in view again');
});

test('the real menu button stops the scene, and closing it wakes the scene', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page);
  await page.locator('.sc-menu-btn').first().click(); await expect.poll(() => pictures(page)).toBe(0);
  await page.keyboard.press('Escape'); await expect.poll(() => pictures(page)).toBeGreaterThan(3);
});

test('the card is asked only after the first picture of the page is there', async ({ page }) => {
  await paper(page); let go; const held = new Promise(r => { go = r; });
  await page.route('**/angel-earth-*', async r => { await held; await r.continue(); });
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(wait(700));
  expect(await page.evaluate(() => card.asked)).toBe(0); go();
  await live(page); expect(await page.evaluate(() => card.asked)).toBe(1);
});

test('the place on the way is the place of the page: down, up, after a jump, with the keys and on a page opened again', async ({ page }, info) => {
  test.setTimeout(wait(120_000)); await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page), at = async (y, why) => { await expect.poll(async () => { const s = await state(page), here = await page.evaluate(() => scrollY); return Math.abs(s.place - Math.min(1, here / far)) < 1e-3 && Math.abs(here - y) < 2; }, { message: why }).toBe(true); };
  expect(far, 'five and a half windows').toBeCloseTo(5.5 * page.viewportSize().height, -1); expect((await state(page)).place, 'it begins with the Earth').toBe(0);
  const places = [.02, .11, .3, .48, .52, .77, .95, 1]; for (const p of [...places, ...places.slice().reverse()]) { await jump(page, p * far); await at(p * far, `jump to ${p}`); }
  // A hand moves on little by little, down and up again: at the same scroll it is the same place.
  await jump(page, 0); const seen = { down: new Map(), up: new Map() }; await page.mouse.move(200, 300);
  for (const way of ['down', 'up']) for (let i = 0; i < 24; i++) { const before = await page.evaluate(() => scrollY); await page.mouse.wheel(0, way === 'down' ? 240 : -240); const [y, p] = await rested(page, before); seen[way].set(Math.round(y), p); }
  let both = 0; for (const [y, p] of seen.down) if (seen.up.has(y)) { both++; expect(Math.abs(p - seen.up.get(y)), `at ${y} px`).toBeLessThan(2e-3); } expect(both, 'places that were passed both ways').toBeGreaterThan(12);
  if (info.project.name === 'laptop') for (const [key, y] of [['End', null], ['Home', 0], ['PageDown', null], ['Space', null]]) { await page.keyboard.press(key); await page.waitForTimeout(wait(500)); const here = await page.evaluate(() => scrollY); if (y !== null) expect(here).toBe(y); await at(here, key); }
  // Opened again, it is where it was.
  for (const p of [.4, 1.2]) { await jump(page, p * far); await page.waitForTimeout(wait(100)); await page.reload(); await live(page); await at(p * far, `opened again at ${p}`); await page.goto('/404.html').catch(() => {}); await page.goBack(); await live(page); await at(p * far, `on the way back to ${p}`); }
});

for (const how of ['the script comes late', 'everything comes as usual']) test(`a page opened again among the prayers shows the same words in its first picture, and nothing shifts: ${how}`, async ({ page }) => {
  const late = how === 'the script comes late'; // Where a request is held here, the browser keeps nothing, and the letters would come later than on a real second visit. So this page has only letters that the device knows.
  if (late) await page.route(/\/styles\.css/, async r => { const answer = await r.fetch(); await r.fulfill({ response: answer, body: (await answer.text()).replace(/@font-face\s*\{[^}]*\}/g, '') }); });
  await noted(page); await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page), words = () => page.evaluate(() => middle());
  expect(far).toBeGreaterThan(1000); await page.locator('[data-eye] >> nth=2').evaluate(e => { const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); }); await page.waitForTimeout(wait(600)); const before = await words(), y = await page.evaluate(() => scrollY); expect(before).not.toBe('nothing'); expect(y).toBeGreaterThan(far);
  let go = () => {}; if (late) { const held = new Promise(open => { go = open; }); await page.route('**/angel-start.js*', async r => { await held; await r.continue(); }); }
  const first = await opens(page); expect(first.words, 'also without its script the page has its full length and stands where it stood').toBe(before); expect(first.y).toBeCloseTo(y, -1); if (late) expect(first.as, 'its script has not come yet').toBe('angel is-way');
  go(); await live(page); await page.waitForTimeout(wait(400)); expect(await words()).toBe(before); expect(await page.evaluate(() => scrollY)).toBeCloseTo(y, -1); expect(await page.evaluate(() => shifts), 'what shifted').toEqual([]);
});

// The page decides that before its first layout, not when its scripts have come. Its picture changes from the Earth to his foot, but nothing jumps.
for (const how of ['the movement was stopped', 'data are saved', 'no card can draw it']) test(`where nothing moves the page is short from the beginning, and nothing shifts: ${how}`, async ({ page, baseURL }) => {
  await noted(page); await page.addInitScript(how => {
    if (/stopped/.test(how)) localStorage.setItem('scStill', '1'); if (/card/.test(how)) delete window.WebGL2RenderingContext;
    if (/saved/.test(how)) { const net = new EventTarget(); net.saveData = true; Object.defineProperty(navigator, 'connection', { configurable: true, value: net }); }
  }, how);
  let free, held; await page.route('**/angel-start.js*', async r => { await held; await r.continue(); });
  const short = async (where, y, address) => {
    held = new Promise(open => { free = open; }); const first = await opens(page, address); expect(first.as, `${where}: before its script has come`).toBe('angel is-there'); expect(parseFloat(first.way), where).toBeLessThan(100); expect(first.y, where).toBeCloseTo(y, -1); free();
    await expect.poll(() => shown(page), where).toEqual([expect.stringMatching(/^angel-whole-/), true]); await page.waitForTimeout(wait(700)); expect(await page.evaluate(() => scrollY), where).toBeCloseTo(y, -1); expect(await page.evaluate(() => shifts), `${where}: what shifted`).toEqual([]);
  };
  await short('opened', 0, new URL(ROUTE, baseURL).href);
  await page.locator('[data-eye] >> nth=3').evaluate(e => { const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); }); await page.waitForTimeout(wait(600)); const y = await page.evaluate(() => scrollY); expect(y).toBeGreaterThan(300);
  await short('opened again among the prayers', y);
});

// Whether a card is there is only known when one is asked for. Google's test has none.
test('where the card turns out to be missing the page grows short, and nothing jumps', async ({ page }) => {
  await noted(page); await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : real.call(this, kind, ...rest); }; });
  await page.goto(ROUTE); await expect.poll(() => way(page), 'no empty stretch').toBe(0); await expect.poll(() => shown(page)).toEqual([expect.stringMatching(/^angel-whole-/), true]); await page.waitForTimeout(wait(600)); await expect(page.locator('main h1')).toBeVisible(); expect(await page.evaluate(() => shifts), 'what shifted').toEqual([]);
});

test('nothing of the way plays by itself, and wherever the finger rests everything goes on living', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page);
  for (const p of [0, .33, .85]) { await jump(page, p * far); const [y, place] = await rested(page), { time } = await state(page); expect(place).toBeCloseTo(p, 2); await expect.poll(async () => (await state(page)).time, { message: 'it lives', timeout: wait(15_000) }).toBeGreaterThan(time + 1); expect((await state(page)).place, `at ${p}`).toBe(place); expect(await page.evaluate(() => scrollY)).toBe(y); expect(await pictures(page)).toBeGreaterThan(3); }
});

test('the picture follows the finger closely, and after a jump it is there at once', async ({ page }, info) => {
  only(info); await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page);
  const steps = (from, to) => page.evaluate(([from, to]) => { const { scene } = document.querySelector('.angel-view canvas'), out = []; scrollTo({ top: from, behavior: 'instant' }); scene.hold(0, 5, from / to[1]); scrollTo({ top: to[0], behavior: 'instant' }); for (let ms = 0; ms < 240; ms += 16) { scene.step(.016); out.push(scene.state.place * to[1]); } return out; }, [from, [to, far]]);
  const down = await steps(1000, 1100), up = await steps(1100, 1000); expect(down[0], 'a notch of the wheel is no jerk').toBeLessThan(1050); expect(down[8], '95 % after 140 ms').toBeGreaterThan(1094); expect(up[4], 'and back in 80').toBeLessThan(1006);
  for (let i = 1; i < down.length; i++) { expect(down[i]).toBeGreaterThanOrEqual(down[i - 1]); expect(down[i], 'it never swings over').toBeLessThanOrEqual(1100.01); }
  expect((await steps(200, 3000))[0], 'a jump').toBeCloseTo(3000, 0);
});

for (const [language, route] of Object.entries(ROUTES)) test(`${language}: title, first line and the way to the prayers stand in the first window, easy to read under the Earth`, async ({ page }, info) => {
  only(info); test.setTimeout(wait(90_000)); await paper(page); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: MUTE });
  for (const [width, height] of [[320, 568], [390, 664], [390, 844], [820, 1180], [844, 390], [640, 480], [700, 560], [720, 540], [1024, 768], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await jump(page, 0); await page.waitForTimeout(wait(150)); const where = `${width}x${height}`, box = s => page.locator(s).first().evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; });
    const header = await box('.topbar'), title = await box('main h1'), line = await box('.angel-open p'), link = await box('.angel-skip a');
    expect(title.top, `${where}: below the header`).toBeGreaterThanOrEqual(header.bottom - 1); expect(line.top, where).toBeGreaterThanOrEqual(title.bottom - 1); expect(link.top, where).toBeGreaterThanOrEqual(line.bottom - 1); expect(link.bottom, `${where}: the link can be tapped without scrolling`).toBeLessThanOrEqual(height); expect(Math.min(link.width, link.height), where).toBeGreaterThanOrEqual(44);
    expect(await misplaced(page), where).toEqual([]); expect(await unreadable(page), where).toEqual([]);
  }
});

test('one tap leads to the prayers at once, the way back leads to the Earth, and an address with the prayers in it opens there', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBeTruthy(); const height = page.viewportSize().height;
  const there = async () => { expect(await page.locator('#prayers').evaluate(e => e.getBoundingClientRect().top), 'the first prayer').toBeGreaterThan(40); expect(await page.locator('#prayers .angel-verse').evaluate(e => e.getBoundingClientRect().top), 'its first words').toBeLessThan(height * .6); };
  await page.locator('.angel-skip a').click(); await there(); await expect.poll(async () => (await state(page)).place).toBe(1); await expect(page.locator('.angel-skip a'), 'nobody has to skip anything any more').toBeHidden();
  await page.goBack(); await expect.poll(() => page.evaluate(() => scrollY)).toBe(0); await expect.poll(async () => (await state(page)).place).toBe(0); await expect(page.locator('.angel-skip a')).toBeVisible();
  await page.goto('/404.html').catch(() => {}); await page.goto(`${ROUTE}#prayers`); await live(page); await there(); expect((await state(page)).place).toBe(1);
});

for (const how of ['opened again', 'come back to']) test(`a tap on the way to the prayers counts at once, also while a page that was ${how} is still loading`, async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); await page.waitForTimeout(wait(600)); if (how === 'come back to') await page.goto('/404.html').catch(() => {});
  let go; const held = new Promise(open => { go = open; }); await page.route('**/same-page-manifest.js*', async r => { await held; await r.continue().catch(() => {}); });
  await (how === 'opened again' ? page.reload({ waitUntil: 'commit' }) : page.goBack({ waitUntil: 'commit' })); await page.waitForFunction(() => document.querySelector('.angel-view')?.way?.place === 0 && performance.getEntriesByType('paint').length); const height = page.viewportSize().height, top = () => page.locator('#prayers').evaluate(e => e.getBoundingClientRect().top);
  await page.locator('.angel-skip a').click(); await expect.poll(top, 'the first prayer').toBeLessThan(height * .6); await page.waitForTimeout(wait(200)); const y = await page.evaluate(() => scrollY); expect(await page.evaluate(() => document.readyState), 'the page is still loading').not.toBe('complete'); expect(await top()).toBeGreaterThan(40); expect(y).toBeGreaterThan(await way(page));
  go(); await page.waitForLoadState('load'); await page.waitForTimeout(wait(700)); expect(await page.evaluate(() => scrollY), 'nobody is thrown back when it has loaded').toBeCloseTo(y, -1); await expect(page).toHaveURL(/#prayers$/);
});

test('whoever goes on moving with the bar of the window is not held at the old place while a page is still loading', async ({ page }, info) => {
  only(info); await paper(page); await page.goto(ROUTE); await live(page); await page.waitForTimeout(wait(600)); let go; const held = new Promise(open => { go = open; }); await page.route('**/same-page-manifest.js*', async r => { await held; await r.continue().catch(() => {}); });
  await page.reload({ waitUntil: 'commit' }); await page.waitForFunction(() => document.querySelector('.angel-view')?.way?.place === 0 && performance.getEntriesByType('paint').length);
  expect(await page.evaluate(async () => { for (let i = 1; i <= 40; i++) { scrollTo({ top: i * 30, behavior: 'instant' }); await new Promise(next => requestAnimationFrame(next)); } return scrollY; }), 'no tap, no wheel, no key: only a scroll that goes on').toBe(1200); go();
});

test('one title: it leaves with the finger, waits out of sight, and stands under his foot when we have landed', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); await page.evaluate(() => document.fonts.ready); await expect(page.locator('h1')).toHaveCount(1); const far = await way(page), { height } = page.viewportSize();
  const seen = await page.evaluate(async ([far, height]) => { const out = [], glass = document.querySelector('.angel-open .angel-glass'); for (let y = 0; y <= far + 200; y += 40) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); const r = glass.getBoundingClientRect(); out.push([y, r.top, r.bottom, +getComputedStyle(glass.parentElement).opacity, getComputedStyle(glass.parentElement).pointerEvents]); } return out; }, [far, height]);
  const inside = ([, top, bottom]) => bottom > -80 && top < height + 80; let turns = 0;
  for (let i = 1; i < seen.length; i++) { const step = seen[i][1] - seen[i - 1][1]; if (Math.abs(step + 40) > 1.5) { turns++; expect(inside(seen[i]) || inside(seen[i - 1]), `at ${seen[i][0]} px it changes its place before our eyes`).toBe(false); } }
  expect(turns, 'it changes its place once').toBe(1); expect(seen[0][3]).toBe(1); if (await page.evaluate(() => innerWidth / innerHeight < 1.25)) for (const s of seen) if (s[1] + 40 < height * .25 && s[0] < far / 2) { expect(s[3], `${s[0]} px: gone before it lies on the Earth`).toBe(0); expect(s[4], 'and nobody taps what he cannot see').toBe('none'); }
  expect(seen.filter(s => s[0] > far / 2).every(s => s[3] === 1 && s[4] === 'auto')).toBe(true);
});

test('with enlarged letters and in a tiny window the title and the way to the prayers stay until they could be read', async ({ page }, info) => {
  only(info, 'phone'); test.setTimeout(wait(120_000)); await paper(page); await page.goto(ROUTE); await live(page); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: MUTE });
  for (const [width, height, letters] of [[390, 844, 100], [390, 664, 150], [390, 844, 200], [320, 568, 200], [342, 192, 100]]) {
    await page.setViewportSize({ width, height }); await page.evaluate(n => document.documentElement.style.setProperty('font-size', `${n}%`, 'important'), letters); await page.waitForTimeout(wait(900)); await jump(page, 0); await page.waitForTimeout(wait(300)); const far = await way(page), where = `${width}x${height}, letters of ${letters} %`; // After a change of the window the page holds the reader's place for a moment.
    const seen = await page.evaluate(async far => { const out = [], open = document.querySelector('.angel-open'), link = open.querySelector('.angel-skip a'); for (let y = 0; y < far * .5; y += 24) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); out.push([y, link.getBoundingClientRect().bottom, +getComputedStyle(open).opacity, getComputedStyle(open).pointerEvents]); } return out; }, far);
    const there = seen.find(s => s[1] <= height); expect(there, `${where}: the link comes into the window`).toBeTruthy(); expect(there[2], `${where}: it can be read then`).toBeGreaterThan(.9); expect(there[3], `${where}: and pressed`).toBe('auto');
    for (let i = 1; i < seen.length; i++) expect(seen[i][2], `${where}: it leaves once`).toBeLessThanOrEqual(seen[i - 1][2]); expect(seen.at(-1)[2], `${where}: and then it is gone`).toBe(0);
  }
});

test('a page that opens with letters of twice the size lets the way to the prayers be read, too', async ({ page }, info) => {
  only(info, 'phone'); test.setTimeout(wait(120_000)); await paper(page); await page.route(url => url.pathname === ROUTE, async r => { const answer = await r.fetch(); await r.fulfill({ response: answer, body: (await answer.text()).replace('</head>', '<style>html { font-size: 200% !important; }</style></head>') }); });
  for (const [width, height] of [[844, 390], [852, 393], [932, 430], [740, 360], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height }); await page.goto('about:blank'); await page.goto(ROUTE); await live(page); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait(500)); const where = `${width}x${height}`;
    const seen = await page.evaluate(async far => { const out = [], open = document.querySelector('.angel-open'), link = open.querySelector('.angel-skip a'); for (let y = 0; y < far * .5; y += 24) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(next => requestAnimationFrame(() => requestAnimationFrame(next))); out.push([y, link.getBoundingClientRect().bottom, +getComputedStyle(open).opacity, getComputedStyle(open).pointerEvents]); } return out; }, await way(page));
    const there = seen.find(s => s[1] <= height); expect(there, `${where}: the link comes into the window`).toBeTruthy(); expect(there[2], `${where}: it can be read then`).toBeGreaterThan(.9); expect(there[3], `${where}: and pressed`).toBe('auto'); expect(seen.at(-1)[2], `${where}: and then it is gone`).toBe(0);
  }
});

test('the falling light has a place of its own: it never lies on a word or on the header, and where there is no room it stays away', async ({ page }, info) => {
  only(info); test.setTimeout(wait(120_000)); await paper(page); const shines = [];
  for (const language of ['en', 'th']) { await page.goto(ROUTES[language] || ROUTE); await live(page); await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [390, 664], [390, 844], [820, 1180], [640, 480], [700, 560], [1024, 768], [455, 256], [667, 375], [844, 390], [1366, 768]]) for (const letters of [100, 150, 200]) {
      await page.setViewportSize({ width, height }); await page.evaluate(n => document.documentElement.style.setProperty('font-size', `${n}%`, 'important'), letters); await page.waitForTimeout(wait(100)); await jump(page, 0); await page.waitForTimeout(wait(60));
      const [high, hits] = await page.evaluate(async () => {
        const open = document.querySelector('.angel-open'), glass = open.querySelector('.angel-glass'), hits = new Set(); let high = 0;
        for (let y = 0; y < innerHeight * 2.6; y += Math.max(12, Math.round(innerHeight / 14))) {
          scrollTo({ top: y, behavior: 'instant' }); await new Promise(go => requestAnimationFrame(go)); if (+getComputedStyle(open).opacity < .5) break;
          const s = getComputedStyle(glass, '::after'), g = glass.getBoundingClientRect(), own = s.position === 'fixed', foot = (own ? innerHeight : g.bottom) - parseFloat(s.bottom), x = (own ? 0 : g.left) + parseFloat(s.left) + 10; high = parseFloat(s.height); if (!high) break;
          for (const e of document.querySelectorAll('.topbar :is(.brand, button, svg), .angel-open :is(h1, p, .angel-skip a)')) { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const range = document.createRange(); range.selectNodeContents(e); for (const r of e.matches('a, button, svg') ? [e.getBoundingClientRect()] : range.getClientRects()) if (r.width > 3 && r.height > 5 && r.right > x - 2 && r.left < x + 2 && r.bottom > foot - high + 2 && r.top < foot - 2) hits.add(`${e.localName} at ${y}`); }
        }
        return [high, [...hits]];
      });
      expect(hits, `${language} ${width}x${height}, letters of ${letters} %`).toEqual([]); if (high && letters === 100) shines.push(`${language} ${width}x${height}`);
    } }
  for (const shape of ['320x568', '390x664', '390x844', '820x1180', '700x560', '844x390', '1366x768']) for (const language of ['en', 'th']) expect(shines, 'where there is room, it shows the way down').toContain(`${language} ${shape}`);
  expect(shines).toContain('en 640x480');
});

test('before the scene is there the picture itself follows the finger, and without the scene there is no empty stretch', async ({ page }) => {
  const shape = () => page.locator('.angel-view img').evaluate(e => { const r = e.getBoundingClientRect(); return [r.width / r.height * e.naturalHeight / e.naturalWidth, +getComputedStyle(e).opacity]; });
  let fail; const held = new Promise(go => { fail = go; }); await page.route('**/angel-scene.js*', async r => { await held; await r.abort(); }); await paper(page); await page.goto(ROUTE, { waitUntil: 'domcontentloaded' }); await shown(page); const far = await way(page), earth = () => page.locator('.angel-view img').evaluate(e => { const r = e.getBoundingClientRect(); return [r.width, r.top + r.height / 2]; });
  expect(far).toBeGreaterThan(1000); const start = await earth(); await jump(page, far * .2); await expect.poll(async () => (await earth())[0]).toBeLessThan(start[0] * .5); expect((await earth())[1], 'it goes up with the finger').toBeLessThan(start[1]); await jump(page, 0); await expect.poll(async () => (await earth())[0]).toBeCloseTo(start[0], 0);
  for (const p of [.3, .5, .8, .93]) { await jump(page, far * p); await expect.poll(async () => { const [w, y] = await earth(), [, o] = await shape(), h = page.viewportSize().height; return o === 1 && w > start[0] * .3 && y > h * .1 && y < h * .6; }, `at ${p} the small Earth waits in the sky, nobody stands before the dark`).toBe(true); expect((await shown(page))[0], `at ${p} his foot is still larger than on his still picture: two of them would lie on each other when the scene comes`).toMatch(/^angel-earth-/); }
  await jump(page, far * .1); await page.waitForTimeout(wait(100)); const small = await earth(); await view(page).evaluate(e => e.classList.add('is-live')); await jump(page, far * .12); await page.waitForTimeout(wait(100)); expect(await earth(), 'no large Earth looks through while the scene comes').toEqual(small); await view(page).evaluate(e => e.classList.remove('is-live'));
  for (const turn of ['first', 'second']) { // Whoever begins at the prayers sees him behind them, not the dark; on the way there is no still foot.
    await jump(page, far + 500); await expect.poll(async () => (await shown(page))[0], `${turn}: behind the prayers`).toMatch(/^angel-whole-/); await expect.poll(async () => { const [own, seen] = await shape(); return [Math.abs(own - 1) < .02, seen]; }, 'he keeps his own shape').toEqual([true, 1]);
    await jump(page, far * .5); await expect.poll(async () => (await shape())[1] === 0 || /^angel-earth-/.test((await shown(page))[0]), 'no foot over the Moon').toBe(true);
    await jump(page, 0); await expect.poll(async () => (await shown(page))[0], `${turn}: and the Earth is there again`).toMatch(/^angel-earth-/); await expect.poll(async () => (await earth())[0]).toBeCloseTo(start[0], 0); expect((await shape())[1]).toBe(1);
  }
  await jump(page, far + 500); fail(); await expect.poll(() => way(page)).toBe(0); expect(await page.evaluate(() => scrollY), 'the words stay before the reader').toBeCloseTo(500, -1); await expect.poll(async () => (await shown(page))[0]).toMatch(/^angel-whole-/);
  await jump(page, 0); await expect.poll(async () => Math.abs((await shape())[0] - 1) < .02, 'also under the title he is not pressed into the square of the Earth').toBe(true); await expect(view(page)).toHaveClass(/is-whole/);
});

for (const late of ['the Moon', 'his foot']) test(`while ${late} is still on its way the picture goes on following the finger, and then the scene is there at once`, async ({ page }) => {
  let go; const held = new Promise(open => { go = open; }); await page.route(late === 'the Moon' ? '**/angel-moon.*' : /angel-(tall|wide)-below/, async r => { await held; await r.continue().catch(() => {}); }); await paper(page); await page.goto(ROUTE); await live(page);
  const far = await way(page), { height } = page.viewportSize(), earth = () => page.locator('.angel-view img').evaluate(e => { const r = e.getBoundingClientRect(); return [r.width, r.top + r.height / 2, +getComputedStyle(e).opacity]; }), whole = await earth();
  await jump(page, far * .1); await expect.poll(async () => (await state(page)).place, 'the Earth itself is there').toBeCloseTo(.1, 2); await expect(view(page)).toHaveClass(/is-live/);
  for (const p of [.3, .6]) { await jump(page, far * p); await expect(view(page), `at ${p} no old picture stands still`).not.toHaveClass(/is-live/); await expect.poll(async () => { const [w, y, o] = await earth(); return o === 1 && w < whole[0] * .6 && y > height * .1 && y < height * .6; }, `at ${p} the small Earth waits in the sky`).toBe(true); }
  await jump(page, far + 300); if (late === 'his foot') { await expect(view(page)).not.toHaveClass(/is-live/); await expect.poll(async () => (await shown(page))[0], 'behind the prayers he stands still').toMatch(/^angel-whole-/); }
  await jump(page, 0); await live(page); await expect.poll(async () => (await state(page)).place, 'back at the Earth it lives').toBe(0);
  await jump(page, far * .5); await expect(view(page)).not.toHaveClass(/is-live/); go(); await live(page); expect((await state(page)).place, 'the scene does not run after the finger').toBeCloseTo(.5, 2); await expect.poll(async () => (await pictures(page))).toBeGreaterThan(3);
});

test('the scene does not wait for the letters of a page: on a slow line it lives before everything has loaded', async ({ page }) => {
  let go; const held = new Promise(open => { go = open; }); await page.route('**/*.woff2', async r => { await held; await r.continue().catch(() => {}); }); await paper(page);
  try { await page.goto(ROUTES.hi || ROUTE, { waitUntil: 'commit' }); await live(page); expect(await page.evaluate(() => document.readyState), 'the letters are still on their way').not.toBe('complete'); expect(await way(page)).toBeGreaterThan(1000); } finally { go(); }
});

test('one missing picture never takes the journey away, and a missing first picture is no error', async ({ page }, info) => {
  only(info, 'phone'); const faults = []; page.on('pageerror', e => faults.push(e.message)); await paper(page); let refused = 0; await page.route('**/angel-earth-1200.*', r => { refused++; return r.fulfill({ status: 404, body: '' }); });
  await page.goto(ROUTE); await live(page); await expect.poll(() => refused, 'both forms of the finer Earth were asked for, each twice').toBe(4); await page.waitForTimeout(wait(500)); expect(refused, 'and then no more').toBe(4); expect((await state(page)).over).toBe(false); expect(await way(page)).toBeGreaterThan(1000); await jump(page, await way(page) * .5); await expect.poll(async () => (await state(page)).place).toBeCloseTo(.5, 2); await expect(view(page)).toHaveClass(/is-live/);
  await page.route('**/angel-earth-*', r => r.fulfill({ status: 404, body: '' })); await page.goto('/404.html').catch(() => {}); await page.goto(ROUTE); await expect.poll(() => way(page), 'the prayers follow the title').toBe(0); await expect.poll(async () => await shown(page)).toEqual([expect.stringMatching(/^angel-whole-/), true]); await page.waitForTimeout(wait(500)); expect(faults).toEqual([]);
});

test('a picture that is lost once is asked for again, and the journey goes on; what never comes is no error on the page', async ({ page }, info) => {
  only(info, 'phone'); test.setTimeout(wait(120_000)); const faults = []; page.on('pageerror', e => faults.push(e.message)); await paper(page);
  for (const [name, lost] of [['tall-robe', 1], ['tall-kinds', 1], ['tall-glow', 1], ['tall-below', 1], ['moon', 1], ['earth-720', 2]]) { // The page itself asks for the first Earth, then the scene does.
    let asked = 0; const cut = r => (++asked === lost ? r.abort() : r.continue().catch(() => {})), url = `**/angel-${name}.*`; await page.route(url, cut); await page.goto(ROUTE); await live(page);
    await jump(page, await way(page) * .8); await expect.poll(async () => (await state(page)).place, name).toBeCloseTo(.8, 1); await expect(view(page), `${name} was lost once`).toHaveClass(/is-live/, { timeout: wait(15_000) }); expect((await state(page)).over, name).toBe(false); expect(asked, name).toBeGreaterThan(lost); await page.unroute(url, cut);
  }
  await page.route('**/angel-moon.*', r => r.fulfill({ status: 404, body: '' })); await page.goto(ROUTE); await expect.poll(() => way(page), { message: 'without the Moon there is no journey', timeout: wait(15_000) }).toBe(0); await page.waitForTimeout(wait(300)); expect(faults).toEqual([]);
});

// He was one foot. While one picture fades into the other, both must stand in one place. Every moment is noted in which both can be seen: the four edges of the living foot, and the box of the still picture.
const both = page => page.addInitScript(() => { window.feet = []; const look = () => { requestAnimationFrame(look); const v = document.querySelector('.angel-view'), c = v?.querySelector('canvas'), img = v?.querySelector('img'); if (!v?.classList.contains('is-live') || !v.classList.contains('is-whole') || !c.scene?.state.foot || +getComputedStyle(c).opacity > .97 || !+getComputedStyle(img).opacity) return; const r = img.getBoundingClientRect(), y = r.top - v.getBoundingClientRect().top, [tall, l, k, arch, low] = innerWidth / innerHeight >= 1.25 ? [941 / 1672, .3487, .9211, .3486, .9107] : [1672 / 941, .0096, .7662, .4222, .7249], { left, right, top, sole } = c.scene.state.foot; feet.push([[left, right, top, sole], [r.left + r.width * l, r.left + r.width * k, y + r.width * tall * arch, y + r.width * tall * low], r.width / v.clientWidth, r.height / v.clientHeight]); }; requestAnimationFrame(look); }); // PLATES in angel-scene.js
for (const how of ['the page is opened again among the prayers', 'one tap leads to the prayers before the scene lives']) test(`his still picture and the living one are one foot: ${how}`, async ({ page }) => {
  await paper(page); await both(page); let go; const held = new Promise(open => { go = open; }), slow = () => page.route('**/angel-scene.js*', async r => { await held; await r.continue().catch(() => {}); });
  if (/again/.test(how)) { await page.goto(ROUTE); await live(page); await page.locator('[data-eye] >> nth=3').evaluate(e => { const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); }); await page.waitForTimeout(wait(600)); await slow(); await page.reload({ waitUntil: 'commit' }); }
  else { await slow(); await page.goto(ROUTE, { waitUntil: 'domcontentloaded' }); await page.locator('.angel-skip a').click(); }
  await expect(view(page), 'he stands there as a still picture').toHaveClass(/is-whole/); go(); await live(page); await page.waitForTimeout(wait(900));
  const seen = await page.evaluate(() => feet.slice()), slack = Math.max(2, page.viewportSize().width * .003);
  expect(seen.length, 'one fades into the other').toBeGreaterThan(soft ? 0 : 2); for (const [living, still, w, h] of seen) { for (const [i, edge] of ['left', 'right', 'top', 'sole'].entries()) expect(Math.abs(living[i] - still[i]), `${edge} of the living foot: ${living[i].toFixed(1)}, of the still one: ${still[i].toFixed(1)}`).toBeLessThan(slack); expect(w, 'the still picture fills the window').toBeGreaterThan(.99); expect(h).toBeGreaterThan(.99); }
  await expect.poll(() => page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'); return Math.abs(scene.state.shown - scene.where()); }), 'the eye is at the prayer').toBeLessThan(.02);
  // Then he goes to the place that belongs to this prayer, softly.
  const [soles, there] = await page.evaluate(async ms => { const { scene } = document.querySelector('.angel-view canvas'), soles = []; for (const end = performance.now() + ms; performance.now() < end;) { await new Promise(go => requestAnimationFrame(go)); soles.push(scene.state.foot.sole); } const { shown, time } = scene.state; scene.hold(shown, time); const { sole } = scene.state.foot; scene.free(); return [soles, sole]; }, wait(2200));
  expect(Math.abs(soles.at(-1) - there), `he stands at ${soles.at(-1)}, his place is ${there}`).toBeLessThan(1.5); expect(Math.max(...soles.slice(1).map((y, i) => Math.abs(y - soles[i]))), 'nothing hops').toBeLessThan(12);
});

test('a still picture that comes while he already lives is not seen, and it is whole when it is needed', async ({ page }, info) => {
  only(info, 'phone'); await paper(page); await both(page); let go, start; const held = new Promise(open => { go = open; }), later = new Promise(open => { start = open; });
  await page.route('**/angel-whole-*', async r => { await held; await r.continue().catch(() => {}); }); await page.route('**/angel-tall-robe.*', async r => { await later; await r.continue().catch(() => {}); });
  await page.goto(ROUTE); await live(page); await page.addStyleTag({ content: '.angel-view.is-live canvas { transition-duration: 4s !important; }' }); const asked = page.waitForRequest('**/angel-whole-*'); await page.locator('.angel-skip a').click(); await expect(view(page), 'his robe has not come yet').not.toHaveClass(/is-live/); await asked;
  start(); await live(page); go(); await expect(view(page)).toHaveClass(/is-whole/); await page.waitForTimeout(wait(500));
  expect(await page.evaluate(() => feet), 'no second foot').toEqual([]);
  await view(page).locator('canvas').dispatchEvent('webglcontextlost'); await expect(view(page)).not.toHaveClass(/is-live/); await expect(view(page).locator('img')).toHaveCSS('opacity', '1');
  expect(await page.evaluate(() => { const v = document.querySelector('.angel-view'), r = v.querySelector('img').getBoundingClientRect(); return [r.width / v.clientWidth, r.height / v.clientHeight].map(n => n > .99); })).toEqual([true, true]);
});

test('a card that is lost on the way shifts nothing', async ({ page }, info) => {
  only(info, 'phone'); await noted(page); await paper(page); await page.goto(ROUTE); await live(page); await jump(page, await way(page) * .3); await expect.poll(async () => (await state(page)).place).toBeCloseTo(.3, 2); await page.waitForTimeout(wait(600)); await page.evaluate(() => { shifts.length = 0; });
  await view(page).locator('canvas').dispatchEvent('webglcontextlost'); await expect.poll(() => way(page)).toBe(0); await expect.poll(() => shown(page)).toEqual([expect.stringMatching(/^angel-whole-/), true]); await page.waitForTimeout(wait(600)); expect(await page.evaluate(() => scrollY)).toBe(0); await expect(page.locator('main h1')).toBeVisible(); expect(await page.evaluate(() => shifts), 'what shifted').toEqual([]);
});

test('whoever reads a prayer keeps his line when something above him grows, as large letters do that come late', async ({ page, browserName }, info) => {
  only(info, 'phone'); test.skip(browserName === 'webkit', 'Safari holds no line, on no page'); await paper(page); await page.goto(ROUTE); await live(page); await page.locator('.angel-prayer >> nth=2').evaluate(e => e.scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(wait(700));
  const [before, after] = await page.evaluate(async () => { const all = document.querySelectorAll('.angel-prayer'), at = () => all[2].getBoundingClientRect().top, before = at(), box = document.createElement('div'); box.style.height = '120px'; all[0].before(box); await new Promise(go => setTimeout(go, 500)); return [before, at()]; }); expect(Math.abs(after - before)).toBeLessThan(2);
});

test('where the line breaks for good, the Earth stays behind the prayers and not the dark', async ({ page }, info) => {
  only(info, 'phone'); await paper(page); let broken = false; const kept = new Set(); await page.route('**/media/prayer/angel-*', r => { const url = r.request().url(); broken ||= /angel-moon/.test(url); if (!broken) kept.add(url); return kept.has(url) ? r.continue() : r.abort(); }); // What has come before lies in the browser's own memory.
  await page.goto(ROUTE); await expect.poll(() => broken, { timeout: wait(15_000) }).toBe(true); await expect.poll(() => way(page), 'without the Moon there is no journey').toBe(0);
  await expect.poll(() => shown(page), 'his still picture cannot come either').toEqual([expect.stringMatching(/^angel-earth-/), true]); await expect(view(page)).not.toHaveClass(/is-whole/); await expect(view(page).locator('img')).toHaveCSS('opacity', '1');
  expect(await view(page).locator('img').evaluate(e => { const r = e.getBoundingClientRect(); return r.width / r.height; }), 'in its own round shape').toBeCloseTo(1, 1);
});

test('a title that is leaving comes back for the keyboard and on paper', async ({ page }, info) => {
  only(info); await paper(page); await page.goto(ROUTE); await live(page); const { height } = page.viewportSize(), seen = () => page.locator('.angel-open').evaluate(e => +getComputedStyle(e).opacity); await jump(page, height * .45); await expect.poll(seen).toBe(0);
  await page.emulateMedia({ media: 'print' }); expect(await seen(), 'printed as black as the rest').toBe(1); await page.emulateMedia({ media: null }); await expect.poll(seen).toBe(0);
  await page.locator('.topbar a, .topbar button').first().focus(); for (let i = 0; i < 40 && !await page.evaluate(() => document.activeElement?.closest('.angel-open')); i++) await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement?.closest('.angel-open')), 'the keyboard reaches the title').toBe(true); expect(await seen()).toBe(1);
  // Under the Earth stand the title, one line and the way to the prayers; both buttons wait under his foot, but whoever comes with the keyboard sees where he is.
  const buttons = () => page.locator('.angel-open :is(.read-aloud-btn, .share-bar button)').evaluateAll(all => all.filter(e => e.offsetHeight).map(e => [+getComputedStyle(e).opacity, getComputedStyle(e).pointerEvents, e === document.activeElement])), held = () => page.evaluate(() => document.activeElement.matches('.angel-open button, .angel-open .read-aloud-btn'));
  await jump(page, 0); await expect.poll(async () => (await buttons()).every(([o, taps]) => o === 0 && taps === 'none')).toBe(true); expect((await buttons()).length).toBeGreaterThan(0);
  for (let i = 0; i < 4 && !await held(); i++) await page.keyboard.press('Tab'); expect(await held(), 'the keyboard reaches a button').toBe(true); await expect.poll(async () => (await buttons()).filter(b => b[2]).map(b => b[0])).toEqual([1]);
  await page.evaluate(() => { document.activeElement.blur(); document.querySelector('.angel-open .read-aloud-btn').setAttribute('aria-pressed', 'true'); }); await expect.poll(async () => (await buttons()).filter(([o, taps]) => o === 1 && taps !== 'none').length, 'while it reads aloud, the button that stops the voice is there').toBe(1); await page.evaluate(() => document.querySelector('.angel-open .read-aloud-btn').setAttribute('aria-pressed', 'false'));
  await jump(page, await way(page) + 40); await expect.poll(async () => (await buttons()).every(([o, taps]) => o === 1 && taps !== 'none'), 'after the landing both are there').toBe(true);
});

test('Stop and Play stand under one finger: pressed twice at the same spot, the journey goes on where it was', async ({ page }) => {
  test.setTimeout(wait(90_000)); await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page), button = page.locator('#sc-bar .sc-motion'), place = () => page.evaluate(() => scrollY); await page.mouse.move(120, 400);
  for (const p of [0, .3, .86, 1.5]) {
    if (p) { await jump(page, p * far + 300); await page.waitForTimeout(wait(300)); for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(wait(80)); } } // Up a little: the bar comes.
    let last; await expect.poll(async () => { const b = await button.boundingBox(), was = last; last = b && [Math.round(b.x), Math.round(b.y)].join(); return !!b && b.y >= 0 && last === was; }, `at ${p} the button stands in the window`).toBe(true);
    const box = await button.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, before = await place();
    await page.mouse.click(x, y); await expect.poll(() => way(page), `at ${p}: stopped`).toBe(0); await page.waitForTimeout(wait(900));
    await page.mouse.click(x, y); await expect.poll(() => way(page), `at ${p}: the second press meets the button, too`).toBeCloseTo(far, 0); await expect.poll(place, `at ${p}: and it goes on there`).toBeCloseTo(before, -1); await page.waitForTimeout(wait(400));
  }
});

test('no still version has an empty stretch: the prayers follow the title', async ({ browser }, info) => {
  test.setTimeout(wait(120_000));
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use;
  for (const kind of ['less motion', 'no scripts', 'no card', 'Save-Data', 'forced colours', 'stopped before', 'paper']) await test.step(kind, async () => {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block', javaScriptEnabled: kind !== 'no scripts', reducedMotion: kind === 'less motion' ? 'reduce' : 'no-preference', forcedColors: kind === 'forced colours' ? 'active' : 'none' }), page = await context.newPage(); await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (kind !== 'no scripts') await page.addInitScript(kind => { window.__MARSHARBEL_QA__ = { runner: 'test' }; if (kind === 'Save-Data') { const net = new EventTarget(); net.saveData = true; Object.defineProperty(navigator, 'connection', { configurable: true, value: net }); } if (kind === 'stopped before') localStorage.setItem('scStill', '1'); }, kind);
    if (!['no card', 'no scripts'].includes(kind)) await paper(page); await page.goto(ROUTE); if (kind === 'paper') { await live(page); await page.emulateMedia({ media: 'print' }); } await page.waitForTimeout(wait(kind === 'no card' ? 2500 : 700));
    const gap = await page.evaluate(() => { const a = document.querySelector('.angel-open .angel-glass').getBoundingClientRect(), b = document.querySelector('.angel-memory figcaption').getBoundingClientRect(); return b.top - a.bottom; });
    expect(gap, kind).toBeGreaterThanOrEqual(-1); expect(gap, `${kind}: from the title to the next words`).toBeLessThan(viewport.height * .5); if (kind !== 'paper') await expect(page.locator('.angel-skip a'), 'nothing to skip').toBeHidden(); await context.close();
  });
});

test('a turned phone and a window of another size keep the place on the way', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 390, height: 844 }); await page.goto(ROUTE); await live(page);
  for (const p of [.13, .47, .82]) {
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(wait(800)); await jump(page, p * await way(page)); await page.waitForTimeout(wait(150));
    for (const [width, height] of [[844, 390], [390, 844], [390, 700], [1366, 768], [1366, 600]]) { await page.setViewportSize({ width, height }); await expect.poll(async () => { const s = await state(page), here = await page.evaluate(() => scrollY); return Math.abs(here / await way(page) - p) < .003 && Math.abs(s.place - p) < .003; }, { message: `${p} at ${width}x${height}` }).toBe(true); await page.waitForTimeout(wait(750)); }
  }
});

test('the scroll belongs to the page: nothing catches it, and a sign of light shows the way down', async ({ page }, info) => {
  await page.addInitScript(() => { window.caught = []; const real = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, f, o) { if (/^(wheel|touchmove|touchstart|mousewheel)$/.test(type) && !(o && o.passive) && /angel-/.test(new Error().stack)) caught.push(type); return real.call(this, type, f, o); }; });
  await paper(page); await page.goto(ROUTE); await live(page); expect(await page.evaluate(() => caught)).toEqual([]); expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto'); expect(await page.locator('.angel-view').evaluate(e => [getComputedStyle(e).position, getComputedStyle(e.parentElement).pointerEvents])).toEqual(['sticky', 'none']);
  await page.mouse.move(150, 200); await page.mouse.wheel(0, 300); await expect.poll(() => page.evaluate(() => scrollY)).toBe(300); await jump(page, 0);
  const sign = () => page.locator('.angel-open .angel-glass').evaluate(e => { const s = getComputedStyle(e, '::after'), r = e.getBoundingClientRect(); return [s.animationName, s.animationIterationCount, s.content, parseFloat(s.height)]; }); expect(await sign()).toEqual(['angel-sign', 'infinite', '""', expect.any(Number)]);
  await jump(page, await way(page)); await expect.poll(async () => (await sign())[0], 'gone when we have landed').toBe('none'); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(ROUTE); await page.waitForTimeout(wait(400)); expect((await sign())[0]).toBe('none');
});

test('at his foot the window never shows more than the picture holds: no stripes at its side, no second sandal below', async ({ page }) => {
  test.setTimeout(wait(120_000)); await paper(page);
  for (const [width, height] of [[390, 844], [344, 882], [820, 1180], [1180, 820], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [844, 390], [500, 1700]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBeTruthy();
    // From where the scene draws him alone to the end of the way.
    const seen = await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'), wide = innerWidth / innerHeight >= 1.25, all = []; for (let q = wide ? .823 : .8901; q < 1.001; q += .005) { scene.hold(0, 8, Math.min(1, q)); all.push(scene.state.fit); } return all; });
    for (const [x, y, w, h] of seen) { expect(x, `${width}x${height}`).toBeGreaterThanOrEqual(-1e-6); expect(x + w, `${width}x${height}: right edge`).toBeLessThanOrEqual(.9851); expect(y, `${width}x${height}: never above the beginning of the robe`).toBeGreaterThanOrEqual(-1e-6); expect(y + h, `${width}x${height}: lower edge`).toBeLessThanOrEqual(width > height ? 1.1201 : 1.2601); }
    if (height < width * 3) expect(Math.min(...seen.map(s => s[2])) * 1.3, `${width}x${height}: on the way he is larger than the window`).toBeLessThan(seen.at(-1)[2]);
  }
});

test('he comes nearer all the way over the ground, larger than the window, and then stands whole above the words', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBeTruthy(); const { width, height } = page.viewportSize(), wide = width / height >= 1.25;
  const feet = await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'), all = []; for (let q = .62; q < 1.0001; q += .01) { scene.hold(0, 8, Math.min(1, q)); const f = scene.state.foot; all.push([q, f.right - f.left, f.sole]); } return all; }), nearest = feet.reduce((a, b) => (b[1] > a[1] ? b : a));
  expect(feet[0][1], 'far off').toBeLessThan(width * .1); for (const [i, f] of feet.entries()) if (i && f[0] <= nearest[0]) expect(f[1], `at ${f[0].toFixed(2)}`).toBeGreaterThan(feet[i - 1][1]);
  expect(nearest[1], 'larger than the window').toBeGreaterThan(width * (wide ? .85 : 1.3)); expect(nearest[0], 'before the words come').toBeLessThan(wide ? .87 : .93); expect(feet.at(-1)[1]).toBeLessThan(width * 1.01);
  for (const f of feet) expect(f[2], 'his sole stands in the window').toBeLessThan(height * 1.02);
  // The climax has room: before the first word comes one can look up at him, larger than the window, for half a window and more.
  const far = await way(page); await jump(page, far); await expect(page.locator('.angel')).toHaveClass(/is-there/); const top = await page.locator('.angel-open .angel-glass').evaluate(e => e.getBoundingClientRect().top), full = feet.find(f => f[1] >= width * (wide ? .7 : 1))[0], words = 1 - (height - top) / far;
  expect((words - full) * 5.5, 'in windows').toBeGreaterThan(wide ? .3 : .5);
});

test('the eye goes with the reader, his foot stays in sight, and nothing above the beginning of the robe is ever shown', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); const far = await way(page);
  const seen = [], end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i <= 8; i++) {
    await jump(page, far + (end - far) * i / 8); await page.waitForTimeout(wait(60)); const f = await foot(page), s = await state(page), { width, height } = page.viewportSize(); seen.push(s.shown);
    expect(s.fit[1], 'never above the upper edge of the picture').toBeGreaterThanOrEqual(0); expect(s.fit[1] + s.fit[3], 'never beyond the ground that goes on below the picture').toBeLessThanOrEqual(width > height ? 1.1201 : 1.2601);
    expect(f.top, `${i}: the hem`).toBeGreaterThan(0); expect(f.sole, `${i}: the sole`).toBeLessThan(height); expect(f.right - f.left, `${i}: immense`).toBeGreaterThan(width * .55);
  }
  expect(seen[0]).toBeLessThan(.12); expect(seen.at(-1)).toBeGreaterThan(.97); for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
});

test('whoever moves on after turning the phone is not taken back, and paper does not lose the place', async ({ page }, info) => {
  only(info); await page.setViewportSize({ width: 390, height: 844 }); await paper(page); await page.goto(ROUTE); await live(page); await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const middle = () => page.evaluate(() => { const all = [...document.querySelectorAll('[data-eye]')], mid = innerHeight / 2, i = all.findIndex(e => e.getBoundingClientRect().bottom > mid), r = all[i].getBoundingClientRect(); return [i, (mid - r.top) / r.height]; });
  await page.evaluate(() => { const r = document.querySelectorAll('[data-eye]')[2].getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }); await page.waitForTimeout(wait(150)); const before = await middle(); expect(before[0]).toBe(2);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(wait(900)); const after = await middle(); expect(after[0], 'the same prayer').toBe(2); expect(Math.abs(after[1] - before[1]), 'and the same line').toBeLessThan(.12);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150); await page.mouse.move(200, 400); await page.mouse.wheel(0, 900); await page.waitForTimeout(wait(200)); const own = await page.evaluate(() => scrollY); await page.waitForTimeout(wait(800)); expect(Math.abs(await page.evaluate(() => scrollY) - own), 'the reader leads').toBeLessThan(40);
  const place = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const y = scrollY; scrollTo(0, 300); dispatchEvent(new Event('afterprint')); return y; }); await page.waitForTimeout(wait(400)); expect(Math.abs(await page.evaluate(() => scrollY) - place), 'after printing').toBeLessThan(40);
});

test('with a light contrast theme the signs of the header can be seen, and a copied link leaves both buttons side by side', async ({ page }, info) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' }); await page.goto(ROUTE); expect(await page.locator('body > .topbar').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ forcedColors: 'none', colorScheme: null }); await page.goto(ROUTE); const tops = () => page.locator('.angel-open :is(.read-aloud-btn, .share-bar > button, .share-bar .share-btn)').evaluateAll(all => all.filter(e => e.offsetHeight).map(e => Math.round(e.getBoundingClientRect().top)));
  const status = page.locator('.angel-open .share-status'); test.skip(!await status.count(), 'no place for the word on this page'); const first = await tops(); await status.evaluate(e => { e.hidden = false; e.textContent = 'Link copied. Paste it into Instagram or any app.'; }); const now = await tops(); expect(new Set(now).size).toBe(new Set(first).size);
});

test('without a network the picture stays when the phone is turned, and a stop before the pictures have come is a stop', async ({ page, context }, info) => {
  only(info); const faults = []; page.on('pageerror', e => faults.push(e.message)); await page.setViewportSize({ width: 390, height: 844 }); await paper(page); await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBe('tall');
  await page.route('**/angel-wide-*', r => r.abort()); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(wait(500));
  let s = await state(page); expect(s.over).toBe(false); expect(s.side).toBe('tall'); await expect(view(page)).toHaveClass(/is-live/);
  await page.unroute('**/angel-wide-*'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(wait(200)); await page.setViewportSize({ width: 844, height: 390 }); await expect.poll(async () => (await state(page)).side).toBe('wide');
  // The robe is still on its way when somebody asks for calm; later they let it move again, in the middle of the prayers.
  let go, came; const held = new Promise(r => { go = r; }), asked = new Promise(r => { came = r; }); await page.setViewportSize({ width: 390, height: 844 }); await page.route('**/angel-tall-robe.webp', async r => { came(); await held; await r.continue(); }); await page.goto(ROUTE); await asked; await page.waitForTimeout(wait(200));
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(view(page)).toHaveClass(/is-whole/); await expect(view(page), 'no Earth stands before his still picture').not.toHaveClass(/is-live/); go(); await page.waitForTimeout(wait(300)); await page.emulateMedia({ reducedMotion: 'no-preference' }); await live(page);
  await expect.poll(async () => (await state(page)).side).toBe('tall'); s = await state(page); expect(s.place, 'he had stopped at the Earth and has not moved: there it goes on').toBe(0); expect(await way(page)).toBeGreaterThan(1000); expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => way(page)).toBe(0); await jump(page, 400); await page.emulateMedia({ reducedMotion: 'no-preference' }); await expect.poll(() => way(page)).toBeGreaterThan(1000);
  await expect.poll(async () => (await state(page)).place, 'in the middle of the prayers no journey begins').toBe(1); await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - await way(page) - 400)).toBeLessThan(5); expect(faults).toEqual([]);
});

test('the Earth does not reappear after a live scene loses its graphics context', async ({ page }) => {
  await paper(page);
  let release;
  const wait = new Promise(done => { release = done; });
  await page.route('**/angel-whole-*', async route => { await wait; await route.continue(); });
  try {
    await page.goto(ROUTE);
    await live(page);
    const request = page.waitForRequest('**/angel-whole-*');
    await view(page).locator('canvas').dispatchEvent('webglcontextlost');
    await request;
    await expect(view(page).locator('img')).toHaveCSS('opacity', '0');
    release();
    await expect(view(page)).toHaveClass(/is-whole/);
    await expect(view(page).locator('img')).toHaveCSS('opacity', '1');
    expect(await shown(page)).toEqual([expect.stringMatching(/^angel-whole-/), true]);
  } finally { release(); }
});

test('with less motion his foot stands still, also when that is asked for midway', async ({ page }) => {
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(ROUTE); await expect.poll(() => page.evaluate(() => !!document.querySelector('.angel-view canvas').scene), { timeout: wait(8000) }).toBe(true); await page.waitForTimeout(wait(500));
  expect(await page.evaluate(() => card.asked)).toBe(0); expect(await shown(page)).toEqual([expect.stringMatching(/^angel-whole-(tall|wide)\.webp$/), true]);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await live(page); await expect.poll(() => pictures(page)).toBeGreaterThan(3); await jump(page, await way(page) + 700); await page.waitForTimeout(wait(200));
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => pictures(page)).toBe(0); expect(await page.evaluate(() => scrollY), 'the words stay before the reader').toBeCloseTo(700, -1); const s = await state(page); expect(s.place, 'his foot is there').toBe(1); expect(await way(page), 'and no empty stretch').toBe(0); expect(s.drawing).toBe(false); expect(await page.evaluate(() => card.lost)).toBe(0);
});

test('without a card, with Save-Data, with forced colours and after a lost card the still picture stays, and no word moves', async ({ browser }, info) => {
  test.setTimeout(wait(180_000));
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, places = [];
  for (const kind of ['none', 'save', 'forced', 'card', 'lost', 'save later', 'forced later', 'forced later, heard last', 'no styles for the scene', 'no picture of the robe']) await test.step(kind, async () => {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), page = await context.newPage(), forcedLater = kind.startsWith('forced later');
    await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (kind !== 'none') await paper(page);
    await page.addInitScript(save => { const net = new EventTarget(); net.saveData = save; Object.defineProperty(navigator, 'connection', { configurable: true, value: net }); }, kind === 'save');
    if (kind === 'forced') await page.emulateMedia({ forcedColors: 'active' });
    // The stylesheet closes the way, and on a busy computer the browser tells of the shorter page before it tells why. Here always: the oldest listener hears first.
    if (kind === 'forced later, heard last') await page.addInitScript(() => matchMedia('(forced-colors: active)').addEventListener('change', () => { document.body.offsetHeight; dispatchEvent(new Event('scroll')); }));
    if (kind === 'no picture of the robe') await page.route('**/angel-*-robe.webp', r => r.abort());
    if (kind === 'no styles for the scene') await page.route('**/angel-scene.css*', r => r.abort());
    await page.goto(ROUTE);
    const stays = async (over = true) => {
      await expect(view(page)).not.toHaveClass(/is-live/); await expect.poll(() => shown(page), { timeout: wait(8000) }).toEqual([expect.stringMatching(/^angel-whole-/), true]);
      if (over && kind !== 'none') { await expect.poll(async () => (await state(page)).over).toBe(true); expect(await pictures(page)).toBe(0); }
    };
    if (['card', 'lost', 'save later'].includes(kind) || forcedLater) { await live(page); if (kind !== 'card') { const far = await way(page); expect(far).toBeGreaterThan(1000); await jump(page, far + 700); await expect(page.locator('.angel'), 'the page has seen the jump').toHaveClass(/is-there/); await page.waitForTimeout(wait(200)); } } else { await expect.poll(async () => (await shown(page))[0], { timeout: wait(8000) }).toMatch(/^angel-whole-/); await page.waitForTimeout(wait(400)); await stays(); }
    if (kind === 'lost') await page.evaluate(() => document.querySelector('.angel-view canvas').dispatchEvent(new Event('webglcontextlost')));
    if (kind === 'save later') await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); });
    if (forcedLater) await page.emulateMedia({ forcedColors: 'active' });
    if (['lost', 'save later'].includes(kind) || forcedLater) {
      await stays(); expect(await page.evaluate(() => scrollY), `${kind}: the words stay before the reader`).toBeCloseTo(700, -1); const c = await page.evaluate(() => card); expect(c.lost, 'the card is given back').toBe(1); expect(c.deleted, 'every picture on the card is given back').toBe(c.made);
      await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('pageshow')); dispatchEvent(new Event('resize')); document.querySelector('.angel-view canvas').scene.end(); }); expect(await pictures(page), 'nothing wakes it again').toBe(0); expect(await page.evaluate(() => card.lost)).toBe(1);
    }
    if (forcedLater) await page.emulateMedia({ forcedColors: 'none' });
    await page.evaluate(() => document.fonts.ready); const far = await way(page); if (kind === 'card') { await jump(page, far); await expect(page.locator('.angel')).toHaveClass(/is-there/); } else expect(far, `${kind}: no empty stretch`).toBe(0); await page.waitForTimeout(wait(60));
    if (kind !== 'no styles for the scene' && kind !== 'forced') places.push([kind, ...await page.evaluate(far => [...document.querySelectorAll('main :is(h1, h2, p, figcaption, .btn), .footer')].filter(e => !e.closest('.angel-skip')).map(e => Math.round(e.getBoundingClientRect().top + scrollY - far)), far)]);
    await context.close();
  });
  for (const other of places.slice(1)) expect(other.slice(1), other[0]).toEqual(places[0].slice(1));
});

test('a window turned while the other picture is loading, and a picture nobody needs any more, never end the scene', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 700, height: 1000 }); let fail; const held = new Promise(r => { fail = r; });
  await page.route('**/angel-wide-glow.webp', async r => { await held; await r.abort(); });
  await page.goto(ROUTE); await live(page); await expect.poll(async () => (await state(page)).side).toBe('tall');
  await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(wait(300)); expect((await state(page)).side, 'the old picture stays until the new one is there').toBe('tall');
  await page.setViewportSize({ width: 700, height: 1000 }); await page.waitForTimeout(wait(300)); fail(); await page.waitForTimeout(wait(400));
  expect(await state(page)).toMatchObject({ side: 'tall', over: false, ready: true }); expect(await pictures(page)).toBeGreaterThan(3);
  await page.unroute('**/angel-wide-glow.webp'); await page.setViewportSize({ width: 1000, height: 700 }); await expect.poll(async () => (await state(page)).side).toBe('wide'); expect(await pictures(page)).toBeGreaterThan(3);
});

test('a card that is taken away between two pictures gets every picture back', async ({ page }, info) => {
  only(info); let go; const held = new Promise(r => { go = r; }); await page.route('**/angel-*-robe.webp', async r => { await held; await r.continue(); }); await paper(page); await page.goto(ROUTE); await live(page);
  let made = -1; await expect.poll(async () => { const now = await page.evaluate(() => card.made), rests = now === made; made = now; return rests; }, { message: 'Earth and Moon have come', intervals: [700] }).toBe(true); expect((await state(page)).side, 'he has not').toBe('');
  const gone = page.evaluate(() => new Promise(done => { const canvas = document.querySelector('.angel-view canvas'), before = card.made; (function look() { if (card.made === before) return setTimeout(look, 0); canvas.dispatchEvent(new Event('webglcontextlost')); done([card.made - before, canvas.scene.state.side]); })(); })); go();
  const [came, side] = await gone; expect(came, 'in the middle of his pictures').toBeLessThan(4); expect(side).toBe(''); await expect.poll(() => page.evaluate(() => card.made - card.deleted)).toBe(0); expect(await way(page), 'no empty stretch').toBe(0);
});

test('turned while everything is still loading, it begins with the right picture', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 700, height: 1000 }); let go, came; const held = new Promise(r => { go = r; }), asked = new Promise(r => { came = r; });
  await page.route('**/angel-tall-glow.webp', async r => { came(); await held; await r.abort(); });
  await page.goto(ROUTE); await asked; await page.waitForTimeout(wait(200)); await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(wait(200)); go();
  await live(page); expect(await state(page)).toMatchObject({ side: 'wide', over: false });
});

// A clock of our own: every picture takes as long as `cost` says for the present fineness.
const clock = (page, cost) => page.addInitScript(cost => {
  let queue = [], now = 0, id = 0; window.cost = eval(cost); // a formula of this test
  window.requestAnimationFrame = f => { queue.push([++id, f]); return id; }; window.cancelAnimationFrame = i => { queue = queue.filter(q => q[0] !== i); };
  setInterval(() => { const q = queue; queue = []; now += window.cost(document.querySelector('.angel-view canvas')?.scene?.state.fine ?? 1); q.forEach(([, f]) => f(now)); }, 2);
}, cost);
test('a slow card gets fewer points, a quick one gets them back, and a vain attempt is taken back', async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page); await clock(page, 'fine => 10 + 30 * fine * fine'); await page.goto(ROUTE); await live(page);
  await expect.poll(async () => (await state(page)).fine, { timeout: wait(15_000) }).toBe(.5); await page.waitForTimeout(600); expect((await state(page)).fine).toBe(.5);
  await page.evaluate(() => { cost = () => 9; }); await expect.poll(async () => (await state(page)).fine, { timeout: wait(25_000) }).toBe(1);
});
test('a phone that saves its battery gives 30 pictures a second and keeps the fine one', async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page); await clock(page, '() => 33.4'); await page.addInitScript(() => { window.low = 1; setInterval(() => { low = Math.min(low, document.querySelector('.angel-view canvas')?.scene?.state.fine ?? 1); }, 1); }); await page.goto(ROUTE); await live(page);
  await expect.poll(() => page.evaluate(() => low), { timeout: wait(15_000) }).toBeLessThan(1); await expect.poll(async () => (await state(page)).fine, { timeout: wait(15_000) }).toBe(1); await page.waitForTimeout(1500); expect((await state(page)).fine).toBe(1);
});
test('pictures that take longer than a second are counted, too', async ({ page }, info) => {
  only(info); await paper(page); await clock(page, '() => 1500'); await page.goto(ROUTE); await live(page);
  await expect.poll(async () => (await state(page)).fine, { timeout: wait(15_000) }).toBeLessThan(.8); expect((await state(page)).over).toBe(false);
});

test('leaving the page ends the scene once; coming back from the memory of the browser goes on', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page);
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  await expect.poll(() => pictures(page)).toBeGreaterThan(3);
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); });
  expect(await pictures(page)).toBe(0); expect(await page.evaluate(() => [card.lost, card.deleted === card.made])).toEqual([1, true]);
});

test('without scripts the page is complete', async ({ browser }, info) => {
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, context = await browser.newContext({ javaScriptEnabled: false, viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL }), page = await context.newPage();
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); await page.goto(ROUTE);
  await expect(page.locator('.read-aloud-btn'), 'a button that could not speak').toBeHidden();
  for (const k of ['opening.title', 'guard.text', 'michael.text', 'how.text', 'more.library']) await expect(page.locator('main').getByText(COPY[k], { exact: true }).first()).toBeVisible();
  const picture = page.locator('.angel-view img'); await expect(picture).toBeVisible(); expect(await picture.evaluate(e => e.currentSrc)).toMatch(/angel-whole-(tall|wide)\.webp$/);
  await context.close();
});

test('every word is easy to read on the still pictures', async ({ page }) => {
  test.setTimeout(wait(120_000));
  for (const less of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: less }); await page.goto(ROUTE); await page.waitForLoadState('networkidle'); await shown(page); await page.addStyleTag({ content: MUTE });
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = Math.round(page.viewportSize().height * .7);
    for (let y = 0; y < end + step; y += step) {
      await page.evaluate(y => scrollTo(0, y), Math.min(y, end)); await page.waitForTimeout(wait(120));
      expect(await unreadable(page), `${less}, ${y} px down`).toEqual([]);
    }
  }
});

for (const letters of [100, 200]) test(`from 320 to 1920 px with ${letters}% letters nothing disappears, overlaps or leaves the window`, async ({ page }, info) => {
  only(info); test.setTimeout(wait(120_000));
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [740, 360], [820, 1180], [1024, 768], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); if (letters !== 100) await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait(150));
    expect(await page.evaluate(() => innerWidth)).toBe(width);
    expect(await misplaced(page), `${width}x${height}`).toEqual([]); if (letters === 100) expect(await torn(page), `${width}x${height}`).toEqual([]);
  }
});

test('the letters of both buttons have one size, and each button has room for a finger', async ({ page }) => {
  await page.goto(ROUTE); await expect(page.locator('.angel-open .share-bar button').first()).toBeVisible();
  const all = await page.locator('.angel-open :is(.read-aloud-btn, .share-bar button)').evaluateAll(b => b.map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [s.fontSize, s.fontFamily, s.fontWeight, Math.round(r.height), Math.round(r.top)]; }));
  expect(all.length).toBeGreaterThan(1); for (const one of all) expect(one).toEqual(all[0]); expect(all[0][3]).toBeGreaterThanOrEqual(44);
});

test('on every phone the whole foot stands above the first words, with the strap and the beginning of the robe', async ({ page }, info) => {
  only(info); test.setTimeout(wait(120_000)); await paper(page);
  for (const [width, height] of [[390, 844], [390, 664], [360, 740], [412, 915], [430, 932], [375, 667], [768, 1024], [820, 1180], [834, 1120], [1024, 1292]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await live(page); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait(120)); await page.evaluate(() => dispatchEvent(new Event('resize')));
    const f = await foot(page), where = `${width}x${height}`, title = await page.locator('.angel-open .angel-glass').evaluate(e => e.getBoundingClientRect().top), header = await page.locator('.topbar').evaluate(e => e.getBoundingClientRect().bottom);
    expect(f.left, where).toBeGreaterThan(-1); expect(f.right, where).toBeLessThan(width + 1); expect(f.right - f.left, `${where}: it takes the whole width`).toBeGreaterThan(width * .9);
    expect(f.sole, `${where}: the sole stands above the words`).toBeLessThan(title); expect(f.top, `${where}: the hem hangs below the header`).toBeGreaterThan(header);
  }
});

// iOS 15 and 16 and Chrome before 120 do not know the media feature `scripting`, so they keep the plain header, which stands above the picture and takes a part of the first window.
test('under the plain header of older browsers his foot, the title and the first line still share the first window', async ({ browser }, info) => {
  only(info); test.setTimeout(wait(150_000)); const older = css => css.replace(/\(\s*scripting\s*(:[^)]*)?\)/g, '(not-known)').replaceAll('(text-wrap: balance)', '(not-known: balance)').replace(/([;{]\s*)text-wrap:[^;}]*/g, '$1');
  for (const [route, noSvh] of [[ROUTES.en], [ROUTES.hi], [ROUTES.th], [ROUTES.en, true]]) for (const [width, height] of [[375, 548], [390, 844], [360, 640], [320, 568], [768, 1024], ...(route === ROUTES.en ? [[1366, 768], [1366, 650], [1024, 768], [844, 390]] : [[390, 548], [360, 581], [390, 581], [393, 600], [430, 681], [320, 640]])]) {
    const context = await browser.newContext({ viewport: { width, height }, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), page = await context.newPage();
    await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); await context.route(/\.css(\?|$)/, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: noSvh ? older(await a.text()).replace(/(\d)[sdl]vh\b/g, '$1none') : older(await a.text()) }); });
    await page.addInitScript(() => { const real = window.matchMedia; window.matchMedia = q => real.call(window, String(q).replace(/\(\s*scripting\s*(:[^)]*)?\)/g, '(not-known)')); });
    await paper(page);
    // The plain header has no motion control. Check the actual still image first,
    // then keep exercising the animated frame with the scene's test signal.
    for (const moving of [false, true]) {
      if (moving) await page.addInitScript(() => {
        const signal = matchMedia('(prefers-reduced-motion: reduce)');
        Object.defineProperty(window, 'scMotion', { get: () => () => signal, set() {}, configurable: true });
      });
      await page.goto(route);
      await expect(page.locator('.sc-menu-btn, .sc-motion')).toHaveCount(0);
      let sole, top;
      if (moving) {
        await live(page);
        ({ sole, top } = await foot(page));
      } else {
        await expect(view(page)).toHaveClass(/is-whole/);
        expect(await shown(page)).toEqual([expect.stringMatching(/^angel-whole-/), true]);
        expect(await page.evaluate(() => card.asked)).toBe(0);
        ({ sole, top } = await page.evaluate(() => {
          const image = document.querySelector('.angel-view img').getBoundingClientRect();
          const view = document.querySelector('.angel-view').getBoundingClientRect();
          const tall = innerWidth / innerHeight < 1.25;
          const y = image.top - view.top, h = image.width * (tall ? 1672 / 941 : 941 / 1672);
          return { sole: y + h * (tall ? .7249 : .9107), top: y + h * (tall ? .4222 : .3486) };
        }));
      }
      const at = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect();
        return { header: box('.topbar').height, view: box('.angel-view').top, glass: box('.angel-open .angel-glass').top, line: box('.angel-open p').bottom };
      });
      expect(at.header, 'the plain header').toBeGreaterThan(90);
      expect(at.line, `${width}x${height}: the first line`).toBeLessThanOrEqual(height);
      const where = `${route} ${width}x${height}${noSvh ? ' without svh' : ''} ${moving ? 'live' : 'still'}`;
      expect(sole, where).toBeGreaterThan(0);
      expect(sole + at.view, where + ' whole sandal in view').toBeLessThanOrEqual(width < height * 1.25 ? at.glass : height);
      if (height > 546) expect(top + at.view, where + ' clear of header').toBeGreaterThanOrEqual(at.header - 1);
    }
    await context.close();
  }
});

for (const [language, route] of Object.entries(ROUTES)) test(`${language}: the title and the first line stand in the first window, under his foot`, async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page);
  for (const [width, height] of [[320, 568], [390, 664], [390, 844]]) {
    await page.setViewportSize({ width, height }); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait(120)); await page.evaluate(() => dispatchEvent(new Event('resize')));
    for (const e of await page.locator('.angel-open :is(h1, p)').all()) expect(await e.evaluate(e => e.getBoundingClientRect().bottom), `${width}x${height}`).toBeLessThanOrEqual(height);
    const top = await page.locator('.angel-open .angel-glass').evaluate(e => e.getBoundingClientRect().top); expect((await foot(page)).sole, `${width}x${height}`).toBeLessThan(top + (width === 320 ? 56 : 1)); // on the smallest screen the longest words may touch the sole
  }
});

test('in wide windows no word of the title lies on his foot, also where people read from right to left', async ({ page }, info) => {
  only(info); test.setTimeout(wait(60_000)); await paper(page);
  for (const route of [ROUTES.en, ROUTES.ar, ROUTES.de].filter(Boolean)) for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const f = await foot(page), r = await page.locator('.angel-open .angel-glass').evaluate(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom }; }), rtl = route === ROUTES.ar;
    const apart = rtl ? r.left - f.right : f.left - r.right; expect(apart > -width * .045 || r.bottom < f.sole - height * .2, `${route} ${width}x${height}: ${JSON.stringify([f, r])}`).toBe(true);
  }
});

test('a phone turned on its side and back keeps the prayer that is being read', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 390, height: 844 }); await page.goto(ROUTE); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; } * { overflow-anchor: none !important; }' });
  const read = () => page.evaluate(() => { const mid = innerHeight / 2, e = [...document.querySelectorAll('[data-eye]')].find(e => e.getBoundingClientRect().bottom > mid); return e.querySelector('h1, h2')?.textContent; });
  await page.locator('[data-eye="0.82"]').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }); await page.waitForTimeout(wait(150)); const before = await read(); expect(before).toBe(COPY['guardian.title']);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(wait(900)); expect(await read()).toBe(before);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(wait(900)); expect(await read()).toBe(before);
});

test('one calm dusk leads to the foot of the page: the same colour over the whole width', async ({ page }, info) => {
  only(info);
  for (const [width, height] of [[390, 844], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' }); await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(wait(200));
    const top = await page.locator('.footer').evaluate(e => e.getBoundingClientRect().top), rows = await colours(page, 0, Math.round(top), width, 100);
    for (const [y, row] of rows.entries()) for (const k of [0, 1, 2]) { const all = row.map(c => c[k]); expect(Math.max(...all) - Math.min(...all), `${width} px wide, ${y} px down`).toBeLessThanOrEqual(3); }
  }
});

test('the header is easy to read over the Earth and over the silk, in windows of every width', async ({ page }, info) => {
  only(info); test.setTimeout(wait(90_000));
  for (const route of [ROUTES.en, ROUTES.ar].filter(Boolean)) for (const less of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: less }); await page.goto(route); await shown(page); await page.addStyleTag({ content: MUTE });
    for (const [width, height] of [[390, 844], [700, 640], [821, 800], [900, 800], [1024, 768], [1200, 750], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) { await page.setViewportSize({ width, height }); await shown(page); await page.waitForTimeout(wait(150)); expect(await unreadable(page), `${route}, ${less}, ${width}x${height}`).toEqual([]); }
  }
});

test('there are four sizes of letters, and the title never outgrows a phone', async ({ page }, info) => {
  only(info);
  for (const [width, height] of [[320, 568], [390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await expect(page.locator('.angel-open .share-bar button').first()).toBeVisible();
    const sizes = await page.evaluate(() => { const all = new Set(), t = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); while (t.nextNode()) if (t.currentNode.data.trim() && t.currentNode.parentElement.getClientRects().length && !t.currentNode.parentElement.closest('.sr-only, .visually-hidden')) all.add(parseFloat(getComputedStyle(t.currentNode.parentElement).fontSize)); return [...all]; });
    expect(sizes.length, `${width} px: ${sizes}`).toBe(4);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); if (width < 500) expect(await page.locator('main h1').evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeLessThanOrEqual(width * .16 + .1);
  }
});

test('on paper only the words are printed', async ({ page }, info) => {
  only(info); await page.goto(ROUTE); await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.angel-sky')).toBeHidden(); await expect(page.locator('.read-aloud-btn')).toBeHidden(); await expect(page.locator('.topbar'), 'a header that floats would lie on the words').toBeHidden(); await expect(page.getByText(COPY['guard.text'])).toBeVisible();
  expect(await page.getByText(COPY['guard.text']).evaluate(e => getComputedStyle(e).color)).toBe('rgb(0, 0, 0)');
});

test('no barrier for keyboard or screen reader, also while the scene lives', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page);
  const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(found.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('the page is found: links lead to it and away from it, and its pictures exist', async ({ page, request }, info) => {
  only(info); await page.goto(ROUTE);
  for (const href of await page.locator('main a').evaluateAll(a => a.map(e => e.getAttribute('href')))) expect((await request.get(href)).status(), href).toBe(200);
  for (const url of await page.locator('.angel-view :is(source, img)').evaluateAll(all => all.flatMap(e => [...(e.getAttribute('srcset') || '').split(',').map(s => s.trim().split(' ')[0]), e.getAttribute('src')]).filter(Boolean))) expect(existsSync(at(url.replace(/^\//, ''))), url).toBe(true);
  const social = await page.locator('meta[property="og:image"]').getAttribute('content'); expect(existsSync(at(new URL(social).pathname.slice(1)))).toBe(true);
  for (const from of ['/prayer-library', '/michael-story']) { await page.goto(from); await expect(page.locator('main a[href$="/angel-prayers"]').first(), from).toBeVisible(); }
  expect(readFileSync(at('api/v1/prayers.en.json'), 'utf8'), 'the link at the Prayer to Saint Michael is not part of the prayer in the apps').not.toContain('Psalms of the angels');
});

test('the one stop button of the site ends the journey at once, is remembered, and lets the scene go on', async ({ page }, info) => {
  only(info); await paper(page);
  // The button itself belongs to translate.js. Here its promise: an object like a media query, the same for every scene.
  await page.addInitScript(() => { const all = new EventTarget(); all.matches = sessionStorage.getItem('rest') === '1'; window.rest = on => { all.matches = on; sessionStorage.setItem('rest', on ? '1' : ''); all.dispatchEvent(new Event('change')); }; Object.defineProperty(window, 'scMotion', { get: () => () => all, set() {}, configurable: true }); });
  await page.goto(ROUTE); await live(page); const far = await way(page); await expect.poll(async () => (await state(page)).side).toBe('wide'); expect((await state(page)).place).toBe(0);
  for (const [p, y] of [[0, 0], [.4, 0], [1.3, .3]]) { // on the way he is there at once, among the prayers the words stay where they are; and Play leads back to where Stop was pressed
    await jump(page, p * far); await page.waitForTimeout(wait(250)); await page.evaluate(() => rest(true)); await expect.poll(() => pictures(page)).toBe(0); const s = await state(page); expect(s.place).toBe(1); expect(await way(page), 'no empty stretch').toBe(0); expect(await page.evaluate(() => scrollY)).toBeCloseTo(y * far, -1); await expect(view(page)).toHaveClass(/is-live/);
    await page.evaluate(() => rest(false)); await expect.poll(() => pictures(page)).toBeGreaterThan(3); expect(await way(page)).toBeCloseTo(far, 0); expect(await page.evaluate(() => scrollY)).toBeCloseTo(p * far, -1); await expect.poll(async () => (await state(page)).place).toBeCloseTo(Math.min(1, p), 2);
  }
  // Whoever has read on meanwhile keeps his line, and the way opens above him.
  await jump(page, .4 * far); await page.waitForTimeout(wait(250)); await page.evaluate(() => rest(true)); await expect.poll(() => way(page)).toBe(0); await jump(page, 300); await page.waitForTimeout(wait(150)); await page.evaluate(() => rest(false)); await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(far + 300, -1);
  await page.evaluate(() => rest(true)); await expect.poll(() => pictures(page)).toBe(0);
  await page.setViewportSize({ width: 700, height: 1000 }); await expect.poll(async () => (await state(page)).side).toBe('tall'); await page.waitForTimeout(wait(300)); expect(await pictures(page), 'a turned window is drawn once').toBe(0); expect((await state(page)).H).toBeGreaterThan((await state(page)).W);
  await page.evaluate(() => rest(false)); await expect.poll(() => pictures(page)).toBeGreaterThan(3);
  await page.evaluate(() => rest(true)); await page.reload(); await page.waitForTimeout(wait(700)); expect(await page.evaluate(() => card.asked), 'remembered: nothing begins').toBe(0); expect((await shown(page))[0]).toMatch(/^angel-whole-/); expect(await way(page)).toBe(0);
});
