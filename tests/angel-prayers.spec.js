// Praying with the Angels. The scene on a real graphics card is tested in angel-live.spec.js.
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { readFileSync, readdirSync, existsSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const at = (...p) => path.join(__dirname, '..', ...p), ROUTE = '/angel-prayers';
const { ROUTES, MUTE, unreadable, misplaced, torn, paper, foot, colours, onHim } = require('./angel-prayers.cjs');
const COPY = JSON.parse(readFileSync(at('locales/en/angel-prayers-copy.json'), 'utf8')).copy;
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context }) => {
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; });
});

const view = page => page.locator('.angel-view');
const live = page => expect(view(page)).toHaveClass(/is-live/, { timeout: 15_000 });
const pictures = page => page.evaluate(async () => { const a = card.pictures; await new Promise(go => setTimeout(go, 350)); return card.pictures - a; });
const state = page => page.evaluate(() => document.querySelector('.angel-view canvas').scene.state);
const shown = page => page.evaluate(async () => { const img = document.querySelector('.angel-view img'); await img.decode().catch(() => {}); return [img.currentSrc.split('/').pop(), img.naturalWidth > 0]; });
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
  expect(packed('angel-scene.js')).toBeLessThanOrEqual(12 * 1024); expect(packed('angel-scene.css')).toBeLessThanOrEqual(4 * 1024);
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
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); const asked = () => page.evaluate(() => performance.getEntriesByType('resource').find(e => /angel-scene\.js/.test(e.name))?.startTime ?? 0); await expect.poll(asked, { timeout: 8000 }).toBeGreaterThan(0);
    return page.evaluate(() => ({ painted, asked: performance.getEntriesByType('resource').find(e => /angel-scene\.js/.test(e.name)).startTime, loaded: performance.getEntriesByType('navigation')[0].loadEventStart, times: document.querySelectorAll('script[src*="angel-scene"]').length }));
  };
  for (const [width, height] of [[390, 844], [1366, 768]]) { const s = await visit(width, height); expect(s.painted, `${width}x${height}`).toBeGreaterThan(0); expect(s.asked, `${width}x${height}: the picture goes first`).toBeGreaterThanOrEqual(s.painted); }
  let s = await visit(768, 768); expect(s.painted, 'a picture that fills the window is never named').toBe(0); expect(s.asked - s.loaded).toBeGreaterThan(1400);
  await page.addInitScript(() => Object.defineProperty(PerformanceObserver, 'supportedEntryTypes', { get: () => ['paint', 'resource'] })); s = await visit(390, 844); expect(s.asked - s.loaded, 'a browser that cannot tell').toBeGreaterThan(280);
  await page.waitForTimeout(1600); expect(await page.evaluate(() => document.querySelectorAll('script[src*="angel-scene"]').length), 'once').toBe(1);
});

// The free room beside him or below him is worked out in angel-scene.css, and where he stands in fit() of angel-scene.js. Here both are laid on each other.
const WINDOWS = [[320, 568], [360, 640], [390, 664], [412, 915], [568, 320], [667, 375], [844, 390], [604, 640], [700, 600], [768, 768], [820, 1180], [725, 500], [800, 640], [883, 640], [1000, 800], [1000, 900], [1024, 768], [1180, 745], [1366, 768], [1920, 1080]];
const laid = async (page, width, height) => { await page.setViewportSize({ width, height }); await expect.poll(async () => (await state(page)).side).toBe(width / height >= 1.25 ? 'wide' : 'tall'); await page.evaluate(() => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go)))); return onHim(page); };
for (const [language, route] of Object.entries(ROUTES)) test(`${language}: the first words stand beside him or below him, never on him`, async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const bad = [];
  for (const [width, height] of WINDOWS) { const [skin, silk] = await laid(page, width, height); if (skin > 1.2 || silk > 1.2) bad.push(`${width}x${height}: ${skin} % on his foot, ${silk} % on the silk`); }
  expect(bad).toEqual([]);
});
test('they leave him free with letters of 200 % and from right to left, too', async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page); const bad = []; let rtl = false;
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
    await page.setViewportSize({ width, height }); await page.evaluate(letters => { document.documentElement.style.fontSize = letters; }, letters);
    await expect.poll(async () => { const [skin, silk] = await onHim(page); return skin <= 2 && silk <= 1.5; }, { message: `${width}x${height}, letters ${letters || '100%'}`, timeout: 3000 }).toBe(true).catch(e => bad.push(e.message.split('\n')[0]));
  }
  expect(bad).toEqual([]);
});
for (const [language, route] of Object.entries(ROUTES)) test(`${language}: letters doubled after the landing leave him free, and every word stays whole and in its panel`, async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const bad = [];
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
  only(info); test.setTimeout(90_000); const context = await browser.newContext({ baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block', reducedMotion: 'reduce', javaScriptEnabled: still === 'less motion' }), page = await context.newPage(), bad = [];
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) || /\.(js|mp3)$/.test(url.pathname) && !/angel-/.test(url.pathname), r => r.abort());
  for (const route of Object.values(ROUTES)) {
    await page.goto(route, { waitUntil: 'load' });
    for (const [width, height] of [[320, 568], [390, 664], [412, 915], [600, 480], [768, 768], [844, 390], [1024, 768], [1366, 768]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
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
  await page.goto(ROUTE); await live(page); expect((await state(page)).side).toBe('tall');
  for (const [width, height, side] of [[844, 390, 'wide'], [390, 844, 'tall']]) { await page.setViewportSize({ width, height }); await expect.poll(async () => (await state(page)).side).toBe(side); const f = await foot(page); expect(f.left).toBeGreaterThan(-1); expect(f.right).toBeLessThan(width + 1); expect(f.sole).toBeLessThan(height); }
});

test('no empty sheet comes after the printed prayers', async ({ page }, info) => {
  only(info); test.setTimeout(60_000); for (const route of Object.values(ROUTES)) {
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
  await page.goto(ROUTE, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(700);
  expect(await page.evaluate(() => card.asked)).toBe(0); go();
  await live(page); expect(await page.evaluate(() => card.asked)).toBe(1);
});

test('first the Earth, then the way, then his foot: once, and never for a reader who comes back into the middle', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); const { way } = await state(page); expect(way).toBeLessThanOrEqual(8);
  expect((await shown(page))[0]).toMatch(/^angel-earth-(720|1200)\.(avif|webp)$/); expect((await state(page)).time).toBeLessThan(way);
  await page.evaluate(way => document.querySelector('.angel-view canvas').scene.hold(0, way + .1), way); await page.waitForTimeout(100); expect(await page.evaluate(() => card.made - card.deleted), 'four pictures of his place, two empty ones and the sheet they are drawn on are left on the card').toBe(7);
  // Whoever reloads far down the page is already there.
  await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' })); await page.waitForTimeout(300); await page.reload(); await live(page); await page.waitForTimeout(200);
  if (await page.evaluate(() => scrollY > innerHeight)) expect((await state(page)).time).toBeGreaterThanOrEqual(way);
});

test('while we land the window never shows more than the picture holds: no stripes at its side, no second sandal below', async ({ page }) => {
  await paper(page);
  for (const [width, height] of [[390, 844], [344, 882], [820, 1180], [1180, 820], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [844, 390], [500, 1700]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await live(page);
    const seen = await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'), all = []; for (let t = 4; t < 9; t += .1) { scene.hold(0, t); all.push(scene.state.fit); } return all; });
    for (const [x, y, w, h] of seen) { expect(x, `${width}x${height}`).toBeGreaterThanOrEqual(0); expect(x + w, `${width}x${height}: right edge`).toBeLessThanOrEqual(.9851); expect(y).toBeGreaterThanOrEqual(0); expect(y + h, `${width}x${height}: lower edge`).toBeLessThanOrEqual(width > height ? 1.1201 : 1.2601); }
    if (height < width * 3) expect(seen[3][2], `${width}x${height}: we come nearer while we land`).toBeGreaterThan(seen.at(-1)[2] * 1.03);
  }
});

test('the eye goes with the reader, his foot stays in sight, and nothing above the beginning of the robe is ever shown', async ({ page }) => {
  await paper(page); await page.goto(ROUTE); await live(page); await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const seen = [], end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i <= 8; i++) {
    await page.evaluate(y => scrollTo(0, y), end * i / 8); await page.waitForTimeout(60); const f = await foot(page), s = await state(page), { width, height } = page.viewportSize(); seen.push(s.shown);
    expect(s.fit[1], 'never above the upper edge of the picture').toBeGreaterThanOrEqual(0); expect(s.fit[1] + s.fit[3], 'never beyond the ground that goes on below the picture').toBeLessThanOrEqual(width > height ? 1.1201 : 1.2601);
    expect(f.top, `${i}: the hem`).toBeGreaterThan(0); expect(f.sole, `${i}: the sole`).toBeLessThan(height); expect(f.right - f.left, `${i}: immense`).toBeGreaterThan(width * .55);
  }
  expect(seen[0]).toBeLessThan(.12); expect(seen.at(-1)).toBeGreaterThan(.97); for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
});

test('whoever moves on after turning the phone is not taken back, and paper does not lose the place', async ({ page }, info) => {
  only(info); await page.setViewportSize({ width: 390, height: 844 }); await paper(page); await page.goto(ROUTE); await live(page); await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const middle = () => page.evaluate(() => { const all = [...document.querySelectorAll('[data-eye]')], mid = innerHeight / 2, i = all.findIndex(e => e.getBoundingClientRect().bottom > mid), r = all[i].getBoundingClientRect(); return [i, (mid - r.top) / r.height]; });
  await page.evaluate(() => { const r = document.querySelectorAll('[data-eye]')[2].getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }); await page.waitForTimeout(150); const before = await middle(); expect(before[0]).toBe(2);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(900); const after = await middle(); expect(after[0], 'the same prayer').toBe(2); expect(Math.abs(after[1] - before[1]), 'and the same line').toBeLessThan(.12);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150); await page.mouse.move(200, 400); await page.mouse.wheel(0, 900); await page.waitForTimeout(200); const own = await page.evaluate(() => scrollY); await page.waitForTimeout(800); expect(Math.abs(await page.evaluate(() => scrollY) - own), 'the reader leads').toBeLessThan(40);
  const place = await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); const y = scrollY; scrollTo(0, 300); dispatchEvent(new Event('afterprint')); return y; }); await page.waitForTimeout(400); expect(Math.abs(await page.evaluate(() => scrollY) - place), 'after printing').toBeLessThan(40);
});

test('with a light contrast theme the signs of the header can be seen, and a copied link leaves both buttons side by side', async ({ page }, info) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' }); await page.goto(ROUTE); expect(await page.locator('body > .topbar').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
  await page.emulateMedia({ forcedColors: 'none', colorScheme: null }); await page.goto(ROUTE); const tops = () => page.locator('.angel-open :is(.btn, .share-bar > button, .share-bar .share-btn)').evaluateAll(all => all.filter(e => e.offsetHeight).map(e => Math.round(e.getBoundingClientRect().top)));
  const status = page.locator('.angel-open .share-status'); test.skip(!await status.count(), 'no place for the word on this page'); const first = await tops(); await status.evaluate(e => { e.hidden = false; e.textContent = 'Link copied. Paste it into Instagram or any app.'; }); const now = await tops(); expect(new Set(now).size).toBe(new Set(first).size);
});

test('without a network the picture stays when the phone is turned, and a stop before the pictures have come is a stop', async ({ page, context }, info) => {
  only(info); const faults = []; page.on('pageerror', e => faults.push(e.message)); await page.setViewportSize({ width: 390, height: 844 }); await paper(page); await page.goto(ROUTE); await live(page);
  await page.route('**/angel-wide-*', r => r.abort()); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500);
  let s = await state(page); expect(s.over).toBe(false); expect(s.side).toBe('tall'); await expect(view(page)).toHaveClass(/is-live/);
  await page.unroute('**/angel-wide-*'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200); await page.setViewportSize({ width: 844, height: 390 }); await expect.poll(async () => (await state(page)).side).toBe('wide');
  // The robe is still on its way when somebody asks for calm; later they let it move again, in the middle of the prayers.
  let go, came; const wait = new Promise(r => { go = r; }), asked = new Promise(r => { came = r; }); await page.setViewportSize({ width: 390, height: 844 }); await page.route('**/angel-tall-robe.webp', async r => { came(); await wait; await r.continue(); }); await page.goto(ROUTE); await asked; await page.waitForTimeout(200);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect(view(page)).toHaveClass(/is-whole/); go(); await page.waitForTimeout(300); await page.emulateMedia({ reducedMotion: 'no-preference' }); await live(page);
  s = await state(page); expect(s.time, 'the journey does not run behind the prayers').toBeGreaterThanOrEqual(s.way); expect(faults).toEqual([]);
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
  await paper(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(ROUTE); await expect.poll(() => page.evaluate(() => !!document.querySelector('.angel-view canvas').scene), { timeout: 8000 }).toBe(true); await page.waitForTimeout(500);
  expect(await page.evaluate(() => card.asked)).toBe(0); expect(await shown(page)).toEqual([expect.stringMatching(/^angel-whole-(tall|wide)\.webp$/), true]);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await live(page); await expect.poll(() => pictures(page)).toBeGreaterThan(3);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await expect.poll(() => pictures(page)).toBe(0); const s = await state(page); expect(s.time, 'the journey is over, his foot is there').toBeGreaterThanOrEqual(s.way); expect(s.drawing).toBe(false); expect(await page.evaluate(() => card.lost)).toBe(0);
});

test('without a card, with Save-Data, with forced colours and after a lost card the still picture stays, and no word moves', async ({ browser }, info) => {
  test.setTimeout(90_000);
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL } = info.project.use, places = [];
  for (const kind of ['none', 'save', 'forced', 'card', 'lost', 'save later', 'forced later', 'no styles for the scene', 'no picture of the robe']) await test.step(kind, async () => {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent, baseURL: baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), page = await context.newPage();
    await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (kind !== 'none') await paper(page);
    await page.addInitScript(save => { const net = new EventTarget(); net.saveData = save; Object.defineProperty(navigator, 'connection', { configurable: true, value: net }); }, kind === 'save');
    if (kind === 'forced') await page.emulateMedia({ forcedColors: 'active' });
    if (kind === 'no picture of the robe') await page.route('**/angel-*-robe.webp', r => r.abort());
    if (kind === 'no styles for the scene') await page.route('**/angel-scene.css*', r => r.abort());
    await page.goto(ROUTE);
    const stays = async (over = true) => {
      await expect(view(page)).not.toHaveClass(/is-live/); await expect.poll(() => shown(page), { timeout: 8000 }).toEqual([expect.stringMatching(/^angel-whole-/), true]);
      if (over && kind !== 'none') { await expect.poll(async () => (await state(page)).over).toBe(true); expect(await pictures(page)).toBe(0); }
    };
    if (['card', 'lost', 'save later', 'forced later'].includes(kind)) await live(page); else { await expect.poll(async () => (await shown(page))[0], { timeout: 8000 }).toMatch(/^angel-whole-/); await page.waitForTimeout(400); await stays(); }
    if (kind === 'lost') await page.evaluate(() => document.querySelector('.angel-view canvas').dispatchEvent(new Event('webglcontextlost')));
    if (kind === 'save later') await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); });
    if (kind === 'forced later') await page.emulateMedia({ forcedColors: 'active' });
    if (['lost', 'save later', 'forced later'].includes(kind)) {
      await stays(); const c = await page.evaluate(() => card); expect(c.lost, 'the card is given back').toBe(1); expect(c.deleted, 'every picture on the card is given back').toBe(c.made);
      await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('pageshow')); dispatchEvent(new Event('resize')); document.querySelector('.angel-view canvas').scene.end(); }); expect(await pictures(page), 'nothing wakes it again').toBe(0); expect(await page.evaluate(() => card.lost)).toBe(1);
    }
    if (kind === 'forced later') await page.emulateMedia({ forcedColors: 'none' });
    await page.evaluate(() => document.fonts.ready);
    if (kind !== 'no styles for the scene' && kind !== 'forced') places.push([kind, ...await page.evaluate(() => [...document.querySelectorAll('main :is(h1, h2, p, figcaption, .btn), .footer')].map(e => Math.round(e.getBoundingClientRect().top + scrollY)))]);
    await context.close();
  });
  for (const other of places.slice(1)) expect(other.slice(1), other[0]).toEqual(places[0].slice(1));
});

test('a window turned while the other picture is loading, and a picture nobody needs any more, never end the scene', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 700, height: 1000 }); let fail; const held = new Promise(r => { fail = r; });
  await page.route('**/angel-wide-glow.webp', async r => { await held; await r.abort(); });
  await page.goto(ROUTE); await live(page); expect((await state(page)).side).toBe('tall');
  await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(300); expect((await state(page)).side, 'the old picture stays until the new one is there').toBe('tall');
  await page.setViewportSize({ width: 700, height: 1000 }); await page.waitForTimeout(300); fail(); await page.waitForTimeout(400);
  expect(await state(page)).toMatchObject({ side: 'tall', over: false, ready: true }); expect(await pictures(page)).toBeGreaterThan(3);
  await page.unroute('**/angel-wide-glow.webp'); await page.setViewportSize({ width: 1000, height: 700 }); await expect.poll(async () => (await state(page)).side).toBe('wide'); expect(await pictures(page)).toBeGreaterThan(3);
});

test('turned while everything is still loading, it begins with the right picture', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 700, height: 1000 }); let go, came; const held = new Promise(r => { go = r; }), asked = new Promise(r => { came = r; });
  await page.route('**/angel-tall-glow.webp', async r => { came(); await held; await r.abort(); });
  await page.goto(ROUTE); await asked; await page.waitForTimeout(200); await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(200); go();
  await live(page); expect(await state(page)).toMatchObject({ side: 'wide', over: false });
});

// A clock of our own: every picture takes as long as `cost` says for the present fineness.
const clock = (page, cost) => page.addInitScript(cost => {
  let queue = [], now = 0, id = 0; window.cost = eval(cost); // a formula of this test
  window.requestAnimationFrame = f => { queue.push([++id, f]); return id; }; window.cancelAnimationFrame = i => { queue = queue.filter(q => q[0] !== i); };
  setInterval(() => { const q = queue; queue = []; now += window.cost(document.querySelector('.angel-view canvas')?.scene?.state.fine ?? 1); q.forEach(([, f]) => f(now)); }, 2);
}, cost);
test('a slow card gets fewer points, a quick one gets them back, and a vain attempt is taken back', async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page); await clock(page, 'fine => 10 + 30 * fine * fine'); await page.goto(ROUTE); await live(page);
  await expect.poll(async () => (await state(page)).fine, { timeout: 15_000 }).toBe(.5); await page.waitForTimeout(600); expect((await state(page)).fine).toBe(.5);
  await page.evaluate(() => { cost = () => 9; }); await expect.poll(async () => (await state(page)).fine, { timeout: 25_000 }).toBe(1);
});
test('a phone that saves its battery gives 30 pictures a second and keeps the fine one', async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page); await clock(page, '() => 33.4'); await page.addInitScript(() => { window.low = 1; setInterval(() => { low = Math.min(low, document.querySelector('.angel-view canvas')?.scene?.state.fine ?? 1); }, 1); }); await page.goto(ROUTE); await live(page);
  await expect.poll(() => page.evaluate(() => low), { timeout: 15_000 }).toBeLessThan(1); await expect.poll(async () => (await state(page)).fine, { timeout: 15_000 }).toBe(1); await page.waitForTimeout(1500); expect((await state(page)).fine).toBe(1);
});
test('pictures that take longer than a second are counted, too', async ({ page }, info) => {
  only(info); await paper(page); await clock(page, '() => 1500'); await page.goto(ROUTE); await live(page);
  await expect.poll(async () => (await state(page)).fine, { timeout: 15_000 }).toBeLessThan(.8); expect((await state(page)).over).toBe(false);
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
  test.setTimeout(120_000);
  for (const less of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: less }); await page.goto(ROUTE); await page.waitForLoadState('networkidle'); await shown(page); await page.addStyleTag({ content: MUTE });
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = Math.round(page.viewportSize().height * .7);
    for (let y = 0; y < end + step; y += step) {
      await page.evaluate(y => scrollTo(0, y), Math.min(y, end)); await page.waitForTimeout(120);
      expect(await unreadable(page), `${less}, ${y} px down`).toEqual([]);
    }
  }
});

for (const letters of [100, 200]) test(`from 320 to 1920 px with ${letters}% letters nothing disappears, overlaps or leaves the window`, async ({ page }, info) => {
  only(info); test.setTimeout(120_000);
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [740, 360], [820, 1180], [1024, 768], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); if (letters !== 100) await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150);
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
  only(info); test.setTimeout(120_000); await paper(page);
  for (const [width, height] of [[390, 844], [390, 664], [360, 740], [412, 915], [430, 932], [375, 667], [768, 1024], [820, 1180], [834, 1120], [1024, 1292]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await live(page); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); await page.evaluate(() => dispatchEvent(new Event('resize')));
    const f = await foot(page), where = `${width}x${height}`, title = await page.locator('.angel-open .angel-glass').evaluate(e => e.getBoundingClientRect().top), header = await page.locator('.topbar').evaluate(e => e.getBoundingClientRect().bottom);
    expect(f.left, where).toBeGreaterThan(-1); expect(f.right, where).toBeLessThan(width + 1); expect(f.right - f.left, `${where}: it takes the whole width`).toBeGreaterThan(width * .9);
    expect(f.sole, `${where}: the sole stands above the words`).toBeLessThan(title); expect(f.top, `${where}: the hem hangs below the header`).toBeGreaterThan(header);
  }
});

// iOS 15 and 16 and Chrome before 120 do not know the media feature `scripting`, so they keep the plain header, which stands above the picture and takes a part of the first window.
test('under the plain header of older browsers his foot, the title and the first line still share the first window', async ({ browser }, info) => {
  only(info); test.setTimeout(150_000); const older = css => css.replace(/\(\s*scripting\s*(:[^)]*)?\)/g, '(not-known)').replaceAll('(text-wrap: balance)', '(not-known: balance)').replace(/([;{]\s*)text-wrap:[^;}]*/g, '$1');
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
  only(info); test.setTimeout(60_000); await paper(page);
  for (const [width, height] of [[320, 568], [390, 664], [390, 844]]) {
    await page.setViewportSize({ width, height }); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); await page.evaluate(() => dispatchEvent(new Event('resize')));
    for (const e of await page.locator('.angel-open :is(h1, p)').all()) expect(await e.evaluate(e => e.getBoundingClientRect().bottom), `${width}x${height}`).toBeLessThanOrEqual(height);
    const top = await page.locator('.angel-open .angel-glass').evaluate(e => e.getBoundingClientRect().top); expect((await foot(page)).sole, `${width}x${height}`).toBeLessThan(top + (width === 320 ? 56 : 1)); // on the smallest screen the longest words may touch the sole
  }
});

test('in wide windows no word of the title lies on his foot, also where people read from right to left', async ({ page }, info) => {
  only(info); test.setTimeout(60_000); await paper(page);
  for (const route of [ROUTES.en, ROUTES.ar, ROUTES.de].filter(Boolean)) for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(route); await live(page); await page.evaluate(() => document.fonts.ready); const f = await foot(page), r = await page.locator('.angel-open .angel-glass').evaluate(e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom }; }), rtl = route === ROUTES.ar;
    const apart = rtl ? r.left - f.right : f.left - r.right; expect(apart > -width * .045 || r.bottom < f.sole - height * .2, `${route} ${width}x${height}: ${JSON.stringify([f, r])}`).toBe(true);
  }
});

test('a phone turned on its side and back keeps the prayer that is being read', async ({ page }, info) => {
  only(info); await paper(page); await page.setViewportSize({ width: 390, height: 844 }); await page.goto(ROUTE); await page.evaluate(() => document.fonts.ready); await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; } * { overflow-anchor: none !important; }' });
  const read = () => page.evaluate(() => { const mid = innerHeight / 2, e = [...document.querySelectorAll('[data-eye]')].find(e => e.getBoundingClientRect().bottom > mid); return e.querySelector('h1, h2')?.textContent; });
  await page.locator('[data-eye="0.82"]').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }); await page.waitForTimeout(150); const before = await read(); expect(before).toBe(COPY['guardian.title']);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(900); expect(await read()).toBe(before);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(900); expect(await read()).toBe(before);
});

test('one calm dusk leads to the foot of the page: the same colour over the whole width', async ({ page }, info) => {
  only(info);
  for (const [width, height] of [[390, 844], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height }); await page.goto(ROUTE); await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' }); await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(200);
    const top = await page.locator('.footer').evaluate(e => e.getBoundingClientRect().top), rows = await colours(page, 0, Math.round(top), width, 100);
    for (const [y, row] of rows.entries()) for (const k of [0, 1, 2]) { const all = row.map(c => c[k]); expect(Math.max(...all) - Math.min(...all), `${width} px wide, ${y} px down`).toBeLessThanOrEqual(3); }
  }
});

test('the header is easy to read over the Earth and over the silk, in windows of every width', async ({ page }, info) => {
  only(info); test.setTimeout(90_000);
  for (const route of [ROUTES.en, ROUTES.ar].filter(Boolean)) for (const less of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion: less }); await page.goto(route); await shown(page); await page.addStyleTag({ content: MUTE });
    for (const [width, height] of [[390, 844], [700, 640], [821, 800], [900, 800], [1024, 768], [1200, 750], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]]) { await page.setViewportSize({ width, height }); await shown(page); await page.waitForTimeout(150); expect(await unreadable(page), `${route}, ${less}, ${width}x${height}`).toEqual([]); }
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
  await page.goto(ROUTE); await live(page); expect((await state(page)).time).toBeLessThan((await state(page)).way);
  await page.evaluate(() => rest(true)); await expect.poll(() => pictures(page)).toBe(0); const s = await state(page); expect(s.time).toBeGreaterThanOrEqual(s.way); await expect(view(page)).toHaveClass(/is-live/);
  await page.setViewportSize({ width: 700, height: 1000 }); await expect.poll(async () => (await state(page)).side).toBe('tall'); await page.waitForTimeout(300); expect(await pictures(page), 'a turned window is drawn once').toBe(0); expect((await state(page)).H).toBeGreaterThan((await state(page)).W);
  await page.evaluate(() => rest(false)); await expect.poll(() => pictures(page)).toBeGreaterThan(3);
  await page.evaluate(() => rest(true)); await page.reload(); await page.waitForTimeout(700); expect(await page.evaluate(() => card.asked), 'remembered: nothing begins').toBe(0); expect((await shown(page))[0]).toMatch(/^angel-whole-/);
});
