// The live clothes on a real graphics card. GitHub's machines have none: there every test is skipped, and store.spec.js uses a stand-in.
// Each test repeats a fault that Astra found on 2026-12-29.
const { test, expect, chromium, firefox } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, WIDE = { viewport: { width: 1366, height: 768 } };
let browser, real;
test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'laptop') return;
  browser = await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); });
  await page.close();
});
test.afterAll(() => browser?.close());
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!real, 'needs a real graphics card'); });

async function open(info, size, hash, { routes = {}, before, by = browser } = {}) {
  const context = await by.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  await context.route(url => url.hostname !== '127.0.0.1', r => r.abort()); for (const [glob, answer] of Object.entries(routes)) await context.route(glob, answer);
  if (before) await context.addInitScript(before);
  const page = await context.newPage(), errors = []; page.on('pageerror', e => { if (!/network|fetch/i.test(e.message)) errors.push(e.message); }); page.on('console', m => { if (/wardrobe/.test(m.text())) errors.push(m.text()); });
  await page.goto('/store#' + hash); const section = page.locator(/kids|baby|toddler/.test(hash) ? '#kids' : '#clothing');
  await section.evaluate(e => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, e.getBoundingClientRect().top + scrollY); });
  return { page, section, errors, end: () => context.close(), front: () => section.evaluate(e => e.wardrobe?.front), state: () => section.evaluate(e => e.wardrobe?.state) };
}
const wears = (at, key, side = 0) => expect.poll(async () => { const f = await at.front(); return f && [f.key, f.stands, f.sides[side]]; }, { timeout: 8000 }).toEqual([key, true, true]);

for (const [name, answer] of [['do not come', r => r.abort()], ['come empty', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' })]]) for (const [on, size] of [['phone', PHONE], ['wide', WIDE]])
  test(`when its styles ${name} there is no scene, and the page keeps its height: ${on}`, async ({}, info) => {
    const at = await open(info, size, 'clothing', { routes: { '**/store-live.css*': answer } }); await at.page.waitForTimeout(1200);
    const high = () => at.section.evaluate(e => e.offsetHeight), first = await high(); await at.page.waitForTimeout(1000);
    expect(await high()).toBe(first); expect(first).toBeLessThan(2000); await expect(at.section.locator('canvas')).toHaveCount(0); await expect(at.section.locator('.collection-stage img')).toBeVisible(); await at.end();
  });

test('a direct link to a piece keeps every view of every piece', async ({}, info) => {
  const at = await open(info, WIDE, 'high-neck-tee'), { section } = at;
  await expect(section).toHaveClass(/is-live/, { timeout: 10000 }); await wears(at, 'high-neck/charbel');
  await section.locator('.collection-flip').click(); await wears(at, 'high-neck/charbel', 1);
  await expect.poll(async () => Math.cos((await at.state()).items[2][2])).toBeLessThan(-.98);
  await section.locator('button[data-piece="denim"]').click(); await wears(at, 'denim/charbel');
  for (const design of ['iron', 'charbel']) { await section.locator('select').selectOption(design); await wears(at, `denim/${design}`); }
  expect(at.errors).toEqual([]); await at.end();
});

for (const [name, size] of [['phone', PHONE], ['wide', WIDE]]) test(`from near the eye stays before the cloth: ${name}`, async ({}, info) => {
  test.setTimeout(120_000);
  for (const [hash, pieces, designs] of [['clothing', ['denim', 'crew', 'high-neck', 'pants', 'caps'], ['charbel']], ['kids', ['baby', 'toddler'], ['charbel', 'always']]]) {
    const at = await open(info, size, hash), { section } = at; await expect(section).toHaveClass(/is-live/, { timeout: 10000 });
    for (const piece of pieces) for (const design of designs) {
      await section.locator(`button[data-piece="${piece}"]`).click(); await section.locator('select').selectOption(design); await wears(at, `${piece}/${design}`);
      for (let turn = 0; turn < 2; turn++) {
        await section.locator('.collection-zoom').click(); await expect.poll(async () => Math.abs((await at.state()).cam.vz)).toBeLessThan(.02); await at.page.waitForTimeout(250);
        expect((await at.state()).cam.z, `${piece} ${design} ${turn}`).toBeGreaterThan(.2); // The eye sees from .1 on; the cloth is up to .07 thick.
        await section.locator('.collection-zoom').click(); const flip = section.locator('.collection-flip'); if (!await flip.isVisible() || piece === 'pants') break; await flip.click(); await at.page.waitForTimeout(500);
      }
    }
    expect(at.errors).toEqual([]); await at.end();
  }
});

test('a picture that does not come brings the photograph back, and nobody else waits for it', async ({}, info) => {
  const at = await open(info, WIDE, 'high-neck-tee', { routes: { '**/high-neck-iron-back.webp': () => {} } }), { section } = at; await wears(at, 'high-neck/charbel');
  await section.locator('select').selectOption('iron'); await expect(section).not.toHaveClass(/is-live/, { timeout: 3000 });
  await section.locator('button[data-piece="crew"]').click(); await wears(at, 'crew/iron'); await expect(section).toHaveClass(/is-live/); await at.end();
});

test('on a model the enlarge button is there and works', async ({}, info) => {
  const at = await open(info, WIDE, 'joggers'), { section } = at; await wears(at, 'pants/charbel');
  await section.locator('.collection-flip').click(); await expect(section).toHaveClass(/is-photo/);
  const photo = section.locator('.collection-stage img'), zoom = section.locator('.collection-zoom'); await expect(zoom).toBeVisible(); await at.page.waitForTimeout(1700);
  const wide = () => photo.evaluate(e => e.getBoundingClientRect().width), before = await wide(); await zoom.click(); await expect.poll(wide).toBeGreaterThan(before * 1.2); await at.end();
});

test('with less motion the next piece stands there, also after a look from near', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing'), { section } = at; await wears(at, 'denim/charbel');
  await section.locator('.collection-zoom').click(); await at.page.waitForTimeout(700); await at.page.emulateMedia({ reducedMotion: 'reduce' });
  await section.locator('button[data-piece="crew"]').click(); await wears(at, 'crew/charbel'); expect((await at.state()).items[1][5]).toBe(0); await at.end();
});

test('pictures are given back after they are on the card, and an ended scene asks for nothing', async ({}, info) => {
  test.setTimeout(60_000);
  const at = await open(info, WIDE, 'kids', { before: () => { window.held = 0; const make = window.createImageBitmap, close = ImageBitmap.prototype.close; window.createImageBitmap = async (...a) => { const b = await make(...a); window.held++; return b; }; ImageBitmap.prototype.close = function () { window.held--; return close.call(this); }; } }), { section, page } = at;
  await wears(at, 'baby/always'); const designs = await section.locator('select option').evaluateAll(l => l.map(o => o.value));
  for (const piece of ['toddler', 'baby']) { await section.locator(`button[data-piece="${piece}"]`).click(); for (const d of designs) { await section.locator('select').selectOption(d); await page.waitForTimeout(90); } }
  await wears(at, `baby/${designs.at(-1)}`); await expect.poll(() => page.evaluate(() => window.held), { timeout: 12000 }).toBeLessThanOrEqual(1);
  const asked = []; await section.evaluate(e => e.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(section.locator('canvas')).toHaveCount(0); await expect(section).not.toHaveClass(/is-live|is-photo/); page.on('request', q => {
    const src = new URL(q.url()).pathname;
    if (/^\/media\/store\/(garden\/|collection\/(baby|toddler)-)/.test(src)) asked.push(src);
  });
  await section.locator('select').selectOption('iron'); await page.waitForTimeout(700); expect(asked.filter(src => src !== '/media/store/collection/baby-iron-front.webp')).toEqual([]); await expect(section.locator('.collection-stage img')).toBeVisible();
  expect(await section.evaluate(e => 'wardrobe' in e)).toBe(false); await at.end();
});

// ---- Found in the second round, 2026-12-29.
const seen = async at => (await at.state()).items.filter(g => g[7]).map(g => g[1]);
const colours = (at, photo, spots) => at.page.screenshot().then(png => at.section.evaluate(async (e, { png, photo, spots }) => { // How far the cloth in front is from its photograph, at places of the print.
  const read = async src => { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const pen = c.getContext('2d', { willReadFrequently: true }); pen.drawImage(img, 0, 0); return (x, y, n) => { const d = pen.getImageData(Math.max(0, Math.round(x - n)), Math.max(0, Math.round(y - n)), 2 * n + 1, 2 * n + 1).data; let s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / (d.length / 4); return s; }; };
  const shot = await read('data:image/png;base64,' + png), real = await read(photo), wide = await new Promise(go => { const i = new Image(); i.onload = () => go(i.naturalWidth); i.src = photo; }), box = e.querySelector('canvas').getBoundingClientRect(), stage = e.querySelector('.collection-stage').getBoundingClientRect(), away = [];
  for (const [u, v, back] of spots) { const [x, y] = e.wardrobe.where(back ? 1 - u : u, v), X = x + box.left, Y = y + box.top; if (X < stage.left + 8 || X > stage.right - 60 || Y < Math.max(90, stage.top + 8) || Y > Math.min(innerHeight, stage.bottom) - 60) continue; const a = shot(X * devicePixelRatio, Y * devicePixelRatio, 4), b = real(u * wide, v * wide, 5); away.push(Math.max(...a.map((c, k) => Math.abs(c - b[k])))); }
  away.sort((a, b) => a - b); return { n: away.length, middle: away[away.length >> 1] };
}, { png: png.toString('base64'), photo, spots }));

test('from near the cloth shows its own print, not what hangs behind it', async ({}, info) => {
  test.setTimeout(120_000);
  for (const [hash, list] of [['clothing', [['denim', 'charbel', 'back', .42], ['crew', 'iron', 'front', .45], ['high-neck', 'charbel', 'back', .39], ['pants', 'charbel', 'front', .34]]], ['kids', [['baby', 'always', 'front', .34], ['baby', 'still', 'back', .24], ['toddler', 'always', 'front', .44]]]]) {
    const at = await open(info, WIDE, hash, { before: () => { const real = window.matchMedia; window.matchMedia = q => /reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q); } }), { section, page } = at; await expect(section).toHaveClass(/is-live/, { timeout: 10000 });
    for (const [piece, design, view, y] of list) {
      await section.locator(`button[data-piece="${piece}"]`).click(); await section.locator('select').selectOption(design); await wears(at, `${piece}/${design}`); const other = view === 'back' && piece === 'baby', near = other ? .008 : .02; if (other) { await section.locator('.collection-flip').click(); await wears(at, `${piece}/${design}`, 1); }
      await section.evaluate(e => e.querySelector('.collection-stage').scrollIntoView({ block: 'center' })); await section.locator('.collection-zoom').click(); await page.waitForTimeout(400);
      const photo = await section.locator('.collection-stage img').getAttribute('src'), spots = []; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) spots.push([.5 + a * near, y + b * near, other]);
      const far = await colours(at, photo, spots); expect(far.n, piece).toBeGreaterThan(20); expect(far.middle, piece).toBeLessThan(26); await section.locator('.collection-zoom').click();
    }
    expect(at.errors).toEqual([]); await at.end();
  }
});

test('Firefox draws the same stand and the same canopy', async ({}, info) => {
  test.skip(!fs.existsSync(firefox.executablePath()), 'needs the Firefox of Playwright'); test.setTimeout(90_000);
  const fox = await firefox.launch(), still = () => { const real = window.matchMedia; window.matchMedia = q => /reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q); };
  try {
    for (const [hash, top] of [['clothing', .08], ['kids', .10]]) { // The post and the roof stand here, above every garment.
      const look = async by => { const at = await open(info, WIDE, hash, { by, before: still }); await expect(at.section).toHaveClass(/is-live/, { timeout: 15000 }); await at.page.waitForTimeout(2500); const png = (await at.page.screenshot()).toString('base64');
        const c = await at.section.evaluate(async (e, { png, top }) => { const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const c = document.createElement('canvas'); c.width = 40; c.height = 40; const s = e.querySelector('.collection-stage').getBoundingClientRect(), q = img.naturalWidth / innerWidth, w = s.width * .5; c.getContext('2d').drawImage(img, (s.left + s.width / 2 - w / 2) * q, Math.max(0, s.top + s.height * top) * q, w * q, s.height * .16 * q, 0, 0, 40, 40); return [...c.getContext('2d').getImageData(0, 0, 40, 40).data]; }, { png, top }); await at.end(); return c; };
      const [a, b] = [await look(browser), await look(fox)]; let far = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 48) far++;
      expect(far / 1600, hash).toBeLessThan(.06);
    }
  } finally { await fox.close(); }
});

test('on a model the enlarged photograph stays in its frame, and the button that closes it stays free', async ({}, info) => {
  for (const size of [PHONE, { ...PHONE, viewport: { width: 320, height: 480 } }]) {
    const at = await open(info, size, 'joggers'), { section, page } = at; await section.locator('.collection-flip').click(); await expect(section).toHaveClass(/is-photo/); await page.waitForTimeout(1700);
    const zoom = section.locator('.collection-zoom'); await zoom.click(); await page.waitForTimeout(500); await expect(zoom).toHaveAttribute('aria-pressed', 'true');
    const hit = await section.evaluate(e => { // The photograph lets touches through; here it is asked what is seen on top.
      const photo = e.querySelector('.collection-stage img'), zoom = e.querySelector('.collection-zoom'), words = e.querySelector('.collection-heading > p:last-of-type'); photo.style.pointerEvents = 'auto';
      const on = (el, spots) => { el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect(); return spots.map(([x, y]) => document.elementFromPoint(b.left + b.width * x, b.top + b.height * y)); }, all = [.02, .25, .5, .75, .98].flatMap(x => [.1, .5, .9].map(y => [x, y]));
      return { button: on(zoom, [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]]).filter(x => zoom.contains(x)).length, words: on(words, all).filter(x => x === photo).length };
    });
    expect(hit, 'the whole round button is free, and nothing lies over the words').toEqual({ button: 5, words: 0 });
    await zoom.click(); await expect(zoom).toHaveAttribute('aria-pressed', 'false'); await at.end();
  }
});

test('what was not chosen leaves the stand when its picture is late, and comes with it', async ({}, info) => {
  let free; const held = new Promise(go => { free = go; });
  const at = await open(info, PHONE, 'kids', { routes: { '**/toddler-always-front.webp': async r => { await held; await r.continue(); } } }), { section } = at; await wears(at, 'baby/always');
  await section.locator('button[data-piece="toddler"]').click(); await section.locator('select').selectOption('love'); await wears(at, 'toddler/love'); await at.page.waitForTimeout(1500);
  const now = await seen(at); expect(now.length).toBeGreaterThan(3); expect(now.filter(k => !k.startsWith('toddler/'))).toEqual([]); await expect(section).toHaveClass(/is-live/);
  free(); await expect.poll(() => seen(at)).toContain('toddler/always'); await at.end();
});

for (const [name, size, hash, key] of [['touch', PHONE, 'high-neck-tee', 'high-neck'], ['mouse', WIDE, 'high-neck-tee', 'high-neck'], ['toddler', PHONE, 'toddler-tee', 'toddler']]) test(`turned over while the next design comes round, the scene stays: ${name}`, async ({}, info) => {
  const at = await open(info, size, hash), { section, page } = at; await wears(at, `${key}/${key === 'toddler' ? 'always' : 'charbel'}`); await page.waitForTimeout(2200);
  await section.locator('select').selectOption('iron'); await page.waitForTimeout(120); await section.locator('.collection-flip').click();
  await wears(at, `${key}/iron`, 1); await expect(section).toHaveClass(/is-live/); await page.waitForTimeout(1500); await expect(section).toHaveClass(/is-live/);
  await expect.poll(async () => Math.cos((await at.state()).items.find(g => g[1] === `${key}/iron`)[2])).toBeLessThan(-.98); await at.end();
});

test('from near the word on the back stays in the picture while the air moves', async ({}, info) => {
  const at = await open(info, PHONE, 'baby-one-piece'), { section, page } = at; await section.locator('select').selectOption('still'); await wears(at, 'baby/still'); await section.locator('.collection-flip').click(); await wears(at, 'baby/still', 1); await page.waitForTimeout(1500);
  await section.locator('.collection-zoom').click(); await page.waitForTimeout(1600);
  const edges = []; for (let i = 0; i < 26; i++) { edges.push(...await section.evaluate(e => { const s = e.querySelector('.collection-stage').getBoundingClientRect(), c = e.querySelector('canvas').getBoundingClientRect(); return [[.548, .24], [.452, .24]].map(([u, v]) => { const [x, y] = e.wardrobe.where(u, v); return Math.min(x + c.left, innerWidth - x - c.left, y + c.top - s.top, s.bottom - y - c.top); }); })); await page.waitForTimeout(300); }
  expect(Math.min(...edges)).toBeGreaterThan(8); await at.end();
});

test('nothing is drawn while the photograph of the page is shown instead', async ({}, info) => {
  let free; const held = new Promise(go => { free = go; });
  const at = await open(info, WIDE, 'high-neck-tee', { routes: { '**/high-neck-iron-back.webp': async r => { await held; await r.continue(); } }, before: () => { window.drawn = 0; const real = WebGL2RenderingContext.prototype.drawElements; WebGL2RenderingContext.prototype.drawElements = function (...a) { if (this.canvas.closest?.('#clothing')) window.drawn++; return real.apply(this, a); }; } }), { section, page } = at; await wears(at, 'high-neck/charbel');
  await section.locator('select').selectOption('iron'); await expect(section).not.toHaveClass(/is-live/, { timeout: 3000 }); await page.waitForTimeout(3500);
  const first = await page.evaluate(() => window.drawn); await page.waitForTimeout(1000); expect(await page.evaluate(() => window.drawn) - first).toBe(0);
  free(); await wears(at, 'high-neck/iron'); await expect(section).toHaveClass(/is-live/); const then = await page.evaluate(() => window.drawn); await page.waitForTimeout(500); expect(await page.evaluate(() => window.drawn)).toBeGreaterThan(then); await at.end();
});

for (const how of ['ended twice', 'the card is lost']) test(`${how} before the meadow has come: no flowers are asked for`, async ({}, info) => {
  let free, asked = 0, waiting = 0; const held = new Promise(go => { free = go; });
  const at = await open(info, WIDE, 'kids', { routes: { '**/garden/garden-*.webp': async r => { waiting++; await held; await r.continue(); }, '**/garden/flowers.webp': r => { asked++; return r.continue(); } } }), { section, page } = at;
  await expect.poll(() => waiting, { timeout: 10000 }).toBe(1); await section.evaluate((e, how) => { const w = e.wardrobe; if (how === 'ended twice') { w.destroy(); w.destroy(); } else e.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }, how);
  await expect(section.locator('canvas')).toHaveCount(0); free(); await page.waitForTimeout(1200); expect(asked).toBe(0); expect(at.errors).toEqual([]); await at.end();
});

test('less motion in the middle of a new design leaves no picture behind on the card', async ({}, info) => {
  const at = await open(info, WIDE, 'trucker-cap', { before: () => { window.kept = 0; for (const [n, d] of [['createTexture', 1], ['deleteTexture', -1]]) { const real = WebGL2RenderingContext.prototype[n]; WebGL2RenderingContext.prototype[n] = function (...a) { if (this.canvas.closest?.('#clothing') && (d > 0 || a[0])) window.kept += d; return real.apply(this, a); }; } } }), { section, page } = at; await wears(at, 'caps/charbel'); await page.waitForTimeout(4000);
  const first = await page.evaluate(() => window.kept); await section.locator('select').selectOption('iron'); await expect.poll(async () => (await at.front()).key).toBe('caps/iron'); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(400); await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => page.evaluate(() => window.kept), { timeout: 9000 }).toBe(first); await at.end();
});

test('with less motion nothing stands there before its picture has come', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { routes: { '**/baby-always-front.webp': () => {} }, before: () => { const real = window.matchMedia; window.matchMedia = q => /reduced-motion: reduce/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real.call(window, q); } });
  await expect.poll(async () => (await at.state())?.ready, { timeout: 10000 }).toBe(true); await at.page.waitForTimeout(800); const f = await at.front(); expect([f.key, f.stands]).toEqual(['', false]); await at.end();
});

test('butterflies pass behind the clothes', async () => { // Drawn before every garment, without a mark in the depth: they never lie over a print.
  const code = fs.readFileSync(path.join(__dirname, '../store-wardrobe.js'), 'utf8'); expect(code.match(/draw\(M\.fly/g)).toHaveLength(1); expect(code.indexOf('draw(M.fly')).toBeLessThan(code.indexOf('put(P.solid, e); solids(); Object.assign(e, PURE)')); expect(code.indexOf('draw(M.fly')).toBeGreaterThan(code.indexOf('gl.disable(gl.DEPTH_TEST); draw(M.flora'));
});
