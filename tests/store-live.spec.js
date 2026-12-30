// The live clothes on a real graphics card. GitHub's machines have none: there every test is skipped, and store.spec.js uses a stand-in.
// Each test repeats a fault that Astra found on 2026-12-29.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, WIDE = { viewport: { width: 1366, height: 768 } };
let browser, real;
const startChrome = () => chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function withBrowser(engine, check) {
  if (engine === chromium) return check(browser);
  await browser.close();
  const other = await engine.launch();
  try { return await check(other); } finally { await other.close(); browser = await startChrome(); }
}
test.beforeAll(async ({}, info) => {
  if (info.project.name !== 'laptop') return;
  browser = await startChrome();
  const page = await browser.newPage();
  real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); });
  await page.close();
});
test.afterAll(() => browser?.close());
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!real, 'needs a real graphics card'); });

// Ask the renderer for a stationary pose for pixel comparisons. A real OS motion
// preference returns the ordinary photograph and is exercised separately.
function atRest() {
  let draw;
  Object.defineProperty(window, 'scWardrobe', {
    set(value) { draw = value; },
    get() { return (canvas, options) => draw(canvas, { ...options, still: () => true }); }
  });
}

async function open(info, size, hash, { routes = {}, before, setup, by = browser } = {}) {
  const context = await by.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  const blocked = new Set();
  await context.route(url => url.hostname !== '127.0.0.1', r => {
    const url = new URL(r.request().url());
    blocked.add(url.host + url.pathname);
    return r.abort();
  });
  for (const [glob, answer] of Object.entries(routes)) await context.route(glob, answer);
  if (before) await context.addInitScript(before);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => {
    // WebKit can report the deliberate offline interception as an access check on history traversal.
    if (e.message.endsWith(' due to access control checks.') && [...blocked].some(url => e.message.includes(url))) return;
    if (!/network|fetch/i.test(e.message)) errors.push(e.message);
  });
  page.on('console', m => { if (/^wardrobe\b/.test(m.text())) errors.push(m.text()); });
  await setup?.(page);
  await page.goto(hash ? '/store#' + hash : '/store'); const section = page.locator(/kids|baby|toddler/.test(hash) ? '#kids' : '#clothing');
  if (hash) await section.evaluate(e => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, e.getBoundingClientRect().top + scrollY); });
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

test('the piece that is shown on a model leaves the stand, so nothing looks out from under the photograph', async ({}, info) => {
  const at = await open(info, WIDE, 'joggers'), { section } = at; await wears(at, 'pants/charbel'); const hangs = async () => (await at.state()).items.find(([, key]) => key === 'pants/charbel')[7];
  expect(await hangs()).toBe(true); await section.locator('.collection-flip').click(); await expect(section).toHaveClass(/is-photo/); await expect.poll(hangs).toBe(false);
  await section.locator('.collection-flip').click(); await expect(section).not.toHaveClass(/is-photo/); await wears(at, 'pants/charbel', 1); expect(await hangs()).toBe(true); await at.end();
});

test('the meadow goes over into the evening without a bright line, and its sky begins without an edge', async ({}, info) => {
  const at = await open(info, WIDE, 'kids'), { section, page } = at; await expect(section).toHaveClass(/is-live/, { timeout: 15000 });
  const seam = () => section.evaluate(e => Math.round(e.getBoundingClientRect().bottom)); await expect.poll(async () => { await section.evaluate(e => scrollBy({ top: e.getBoundingClientRect().bottom - 400, behavior: 'instant' })); await page.waitForTimeout(500); return seam(); }, { message: 'the page has come to rest', timeout: 10000 }).toBe(400);
  const shot = await page.screenshot({ clip: { x: 10, y: 330, width: 40, height: 150 } }); expect(await seam(), 'and stays there').toBe(400); const rows = await page.evaluate(async url => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = 1; c.height = i.height; const pen = c.getContext('2d'); pen.drawImage(i, 0, 0, 1, i.height); const d = pen.getImageData(0, 0, 1, i.height).data; return Array.from({ length: i.height }, (_, y) => .2126 * d[y * 4] + .7152 * d[y * 4 + 1] + .0722 * d[y * 4 + 2]); }, 'data:image/png;base64,' + shot.toString('base64'));
  const meadow = Math.max(...rows.slice(0, 40)); expect(Math.max(...rows.slice(40)), rows.map(Math.round).join(' ')).toBeLessThan(meadow + 6); expect(Math.max(...rows.slice(-20))).toBeLessThan(60);
  expect(await section.evaluate(e => { const above = e.previousElementSibling; above.classList.remove('is-live'); return [getComputedStyle(e).backgroundImage.includes('gradient(' + getComputedStyle(above).backgroundColor), above.id]; })).toEqual([true, 'clothing']); await at.end();
});

test('from near the toddler tee keeps its collar', async ({}, info) => {
  const at = await open(info, WIDE, 'toddler-tee'), { section, page } = at; await wears(at, 'toddler/always');
  for (const design of ['always', 'charbel']) { await section.locator('select').selectOption(design); await wears(at, 'toddler/' + design); await section.locator('.collection-zoom').click(); await page.waitForTimeout(1800);
    const free = await section.evaluate(e => { const top = e.querySelector('.collection-stage').getBoundingClientRect().top - e.querySelector('canvas').getBoundingClientRect().top; return e.wardrobe.where(.5, .14)[1] - top; }); expect(free, design + ': the picture fades above its frame').toBeGreaterThan(40); await section.locator('.collection-zoom').click(); await page.waitForTimeout(500); }
  await at.end();
});

test('a model returns to the plain photograph even before the motion change event arrives', async ({}, info) => {
  const at = await open(info, PHONE, 'joggers', { before: () => {
    const media = window.matchMedia.bind(window);
    window.matchMedia = query => {
      const list = media(query);
      if (query.includes('prefers-reduced-motion')) list.addEventListener('change', e => {
        if (e.matches) e.stopImmediatePropagation();
      }, { capture: true });
      return list;
    };
  } });
  const { section, page } = at;
  await wears(at, 'pants/charbel');
  await section.locator('.collection-flip').click();
  await expect(section).toHaveClass(/is-photo/);
  await expect(section.locator('.collection-stage img')).toHaveAttribute('data-lit', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(section).not.toHaveClass(/is-live|is-photo/);
  await expect(section.locator('.collection-stage img')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(section).toHaveClass(/is-photo/);
  await at.end();
});

test('with less motion the next piece stands there, also after a look from near', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing'), { section } = at; await wears(at, 'denim/charbel');
  await section.locator('.collection-zoom').click(); await at.page.waitForTimeout(700); await at.page.emulateMedia({ reducedMotion: 'reduce' });
  await section.locator('button[data-piece="crew"]').click();
  await expect(section).not.toHaveClass(/is-live/);
  await expect(section.locator('.collection-stage img')).toHaveCSS('opacity', '1');
  await expect(section.locator('.collection-stage img')).toHaveAttribute('src', /crew-charbel-front/);
  await at.page.emulateMedia({ reducedMotion: 'no-preference' });
  await wears(at, 'crew/charbel');
  await expect(section).toHaveClass(/is-live/);
  await expect.poll(async () => (await at.state()).items[1][5]).toBeLessThan(.01);
  await at.end();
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
    const at = await open(info, WIDE, hash, { before: atRest }), { section, page } = at; await expect(section).toHaveClass(/is-live/, { timeout: 10000 });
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
  for (const [hash, top] of [['clothing', .08], ['kids', .10]]) { // The post and the roof stand here, above every garment.
      const look = async by => { const at = await open(info, WIDE, hash, { by, before: atRest }); await expect(at.section).toHaveClass(/is-live/, { timeout: 15000 }); await at.page.waitForTimeout(2500); const png = (await at.page.screenshot()).toString('base64');
        const c = await at.section.evaluate(async (e, { png, top }) => { const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const c = document.createElement('canvas'); c.width = 40; c.height = 40; const s = e.querySelector('.collection-stage').getBoundingClientRect(), q = img.naturalWidth / innerWidth, w = s.width * .5; c.getContext('2d').drawImage(img, (s.left + s.width / 2 - w / 2) * q, Math.max(0, s.top + s.height * top) * q, w * q, s.height * .16 * q, 0, 0, 40, 40); return [...c.getContext('2d').getImageData(0, 0, 40, 40).data]; }, { png, top }); await at.end(); return c; };
      const [a, b] = [await look(browser), await withBrowser(firefox, look)]; let far = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 48) far++;
      expect(far / 1600, hash).toBeLessThan(.06);
  }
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

test('at rest nothing stands there before its picture has come', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { routes: { '**/baby-always-front.webp': () => {} }, before: atRest });
  await expect.poll(async () => (await at.state())?.ready, { timeout: 10000 }).toBe(true);
  await at.page.waitForTimeout(800);
  const f = await at.front();
  expect([f.key, f.stands]).toEqual(['', false]);
  // A pending lazy image must participate in layout for the browser to request it.
  const photo = at.section.locator('.collection-stage img');
  await expect(photo).toHaveCSS('opacity','0');
  expect(await photo.evaluate(e => e.offsetWidth)).toBeGreaterThan(0);
  await at.end();
});

test('butterflies pass behind the clothes', async () => { // Drawn before every garment, without a mark in the depth: they never lie over a print.
  const code = fs.readFileSync(path.join(__dirname, '../store-wardrobe.js'), 'utf8'); expect(code.match(/draw\(M\.fly/g)).toHaveLength(1); expect(code.indexOf('draw(M.fly')).toBeLessThan(code.indexOf('put(P.solid, e); solids(); Object.assign(e, PURE)')); expect(code.indexOf('draw(M.fly')).toBeGreaterThan(code.indexOf('gl.disable(gl.DEPTH_TEST); draw(M.flora'));
});

// Each visit owns one coherent selection, even when the browser restores native controls late.
for (const engine of [chromium, firefox, webkit]) test(`Back restores both collections before the first drawing in ${engine.name()}`, async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(60_000);
  await withBrowser(engine, async by => {
    const at = await open(info, { ...PHONE, isMobile: engine !== firefox }, 'kids', { by });
    const { page, section } = at, adult = page.locator('#clothing');
    await section.locator('[data-piece="toddler"][type=button]').click();
    await section.locator('select').selectOption('still');
    await section.locator('.collection-flip').click();
    await wears(at, 'toddler/still', 1);
    await expect(page).toHaveURL(/#kids$/);
    for (const visit of [() => page.reload(), async () => { await page.goto('/store-collection.css'); await page.goBack(); }]) {
      await visit();
      await section.evaluate(e => e.scrollIntoView({ behavior: 'instant' }));
      await expect(section.locator('select')).toHaveValue('still');
      await expect(section.locator('.collection-stage img')).toHaveAttribute('src', /toddler-still-front/);
      await wears(at, 'toddler/still', 1);
    }
    await adult.evaluate(e => { e.querySelector('select').selectedIndex = -1; window.dispatchEvent(new Event('pageshow')); });
    await expect(adult.locator('select')).toHaveValue('charbel');
    await adult.locator('button[data-piece="caps"]').click();
    await expect(adult.locator('.collection-stage img')).toHaveAttribute('src', /caps-charbel-front/);
    await page.evaluate(() => { location.hash = 'baby-one-piece'; });
    await expect(section.locator('.collection-stage img')).toHaveAttribute('src', /baby-still-front/);
    const entries = await page.evaluate(() => history.length);
    await section.locator('button[data-piece=toddler]').click();
    await expect(page).toHaveURL(/#toddler-tee$/);
    await section.locator('.collection-flip').click();
    await page.reload();
    await expect(section.locator('.collection-stage img')).toHaveAttribute('src', /toddler-still-front/);
    await page.evaluate(() => { location.hash = 'high-neck-tee'; });
    await expect(adult.locator('.collection-stage img')).toHaveAttribute('data-piece', 'high-neck');
    await adult.locator('button[data-piece=pants]').click();
    await adult.locator('select').selectOption('iron');
    await expect(page).toHaveURL(/#joggers$/);
    expect(await page.evaluate(() => history.length)).toBe(entries + 1);
    await page.reload();
    await expect(adult.locator('.collection-stage img')).toHaveAttribute('src', /pants-iron-front/);
    expect(at.errors).toEqual([]);
    await at.end();
  });
});

test('only a decoded model gets a frame and its messages have an opaque ground', async ({}, info) => {
  let release;
  const held = new Promise(go => { release = go; });
  const at = await open(info, PHONE, 'joggers', { routes: { '**/pants-charbel-model.webp': async r => { await held; await r.abort(); } } });
  const { section } = at, flip = section.locator('.collection-flip');
  await wears(at, 'pants/charbel');
  await flip.click();
  for (const name of ['loading', 'error']) {
    const text = section.locator('.collection-' + name);
    await expect(text).toBeVisible();
    await expect(text).toHaveCSS('background-color', 'rgb(255, 253, 248)');
    await expect(section.locator('.collection-stage img')).toBeHidden();
    await expect(section.locator('.collection-zoom')).toBeHidden();
    release();
  }
  await flip.click();
  await wears(at, 'pants/charbel', 1);
  await expect(section.locator('.collection-error')).toBeHidden();
  await at.end();
});

test('the pale background covers the last line with 200% type at 320 pixels', async ({}, info) => {
  const at = await open(info, { ...PHONE, viewport: { width: 320, height: 480 } }, 'clothing');
  await at.page.mouse.wheel(0, 1); // The first user scroll releases the initial link before visiting Kids.
  await at.page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  for (const id of ['clothing', 'kids']) {
    const head = at.page.locator('#' + id + ' .collection-heading');
    await head.evaluate(e => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await expect(at.page.locator('#' + id)).toHaveClass(/is-live/, { timeout: 10000 });
    const paper = await head.evaluate(e => {
      const ground = getComputedStyle(e, '::before');
      return [ground.backgroundImage, e.getBoundingClientRect().bottom - parseFloat(ground.bottom) - e.lastElementChild.getBoundingClientRect().bottom];
    });
    expect(paper[0]).toContain('gradient');
    expect(paper[1]).toBeGreaterThanOrEqual(56);
  }
  await at.end();
});

for (const late of ['front', 'back']) test(`a late baby ${late} installs both photographs after a flip`, async ({}, info) => {
  let release;
  const held = new Promise(go => { release = go; }), completed = [];
  const at = await open(info, PHONE, 'kids', { routes: {
    '**/baby-still-*.webp': async route => {
      if (route.request().url().endsWith(late + '.webp')) await held;
      await route.continue();
      completed.push(route.request().url());
    }
  } });
  const { section } = at;
  await wears(at, 'baby/always');
  await section.locator('select').selectOption('still');
  await section.locator('.collection-flip').click();
  await expect.poll(() => completed.some(src => src.endsWith((late === 'front' ? 'back' : 'front') + '.webp'))).toBe(true);
  if (late === 'front') {
    await wears(at, 'baby/still', 1);
    await expect(section).toHaveClass(/is-live/);
  } else expect(await seen(at)).not.toContain('baby/still');
  release();
  await wears(at, 'baby/still', 1);
  await expect(section).toHaveClass(/is-live/);
  await expect.poll(async () => (await at.state()).items.every(g => g[7] && g[6].every(Boolean))).toBe(true);
  await at.end();
});

test('only the enlarged print holds the native 2700px photograph', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { before: () => {
    const gl = WebGL2RenderingContext.prototype, bind = gl.bindTexture, upload = gl.texImage2D, drop = gl.deleteTexture;
    const full = new Set();
    gl.bindTexture = function (slot, t) { this.bound = t; return bind.apply(this, arguments); };
    gl.texImage2D = function (...args) {
      if (this.canvas.closest('#kids') && args.at(-1)?.naturalWidth === 2700) full.add(this.bound);
      return upload.apply(this, args);
    };
    gl.deleteTexture = function (t) { full.delete(t); return drop.apply(this, arguments); };
    window.fullCount = () => full.size;
  } });
  const { section, page } = at;
  await section.locator('select').selectOption('still');
  await section.locator('.collection-flip').click();
  await wears(at, 'baby/still', 1);
  const count = () => page.evaluate(() => window.fullCount());
  expect(await count()).toBe(0);
  for (const close of ['.collection-zoom', '.collection-flip']) {
    await section.locator('.collection-zoom').click();
    await expect.poll(count).toBe(1);
    await section.locator(close).click();
    await expect.poll(count).toBe(0);
  }
  await at.end();
});

test('the margin, menu, printing and accessibility modes stop both drawings', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: () => {
    const proto = WebGL2RenderingContext.prototype, draw = proto.drawElements;
    window.framesDrawn = { clothing: 0, kids: 0 };
    proto.drawElements = function (...args) {
      const id = this.canvas.closest('.collection')?.id;
      if (id) window.framesDrawn[id]++;
      return draw.apply(this, args);
    };
  } });
  const { page, section } = at;
  await wears(at, 'denim/charbel');
  const boundary = async y => {
    await page.mouse.wheel(0, 1);
    await page.evaluate(y => scrollBy({ top: document.querySelector('#kids').getBoundingClientRect().top - y, behavior: 'instant' }), y);
    await page.waitForTimeout(300);
  };
  const activity = async () => {
    await page.waitForTimeout(180);
    const first = await page.evaluate(() => ({ ...window.framesDrawn }));
    await page.waitForTimeout(320);
    const next = await page.evaluate(() => window.framesDrawn);
    return [next.clothing > first.clothing, next.kids > first.kids];
  };
  await boundary(384);
  await expect(page.locator('#kids')).toHaveClass(/is-live/, { timeout: 10000 });
  expect(await activity()).toEqual([true, true]);
  await boundary(36);
  expect(await activity()).toEqual([false, true]);
  await boundary(384);
  const hide = hidden => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  expect(await activity()).toEqual([false, false]);
  await hide(false);
  expect(await activity()).toEqual([true, true]);
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
  expect(await activity()).toEqual([false, false]);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
  for (const mode of [{ media: 'print' }, { media: 'screen', forcedColors: 'active' }, { forcedColors: 'none', reducedMotion: 'reduce' }]) {
    await page.emulateMedia(mode);
    await expect(section).not.toHaveClass(/is-live/);
    await expect(section.locator('.collection-stage img')).toHaveCSS('opacity', '1');
    expect(await activity()).toEqual([false, false]);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await activity()).toEqual([true, true]);
  await at.end();
});

test('switching on data saving leaves only the chosen photograph to load', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { before: () => {
    Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: false }) });
  } });
  await wears(at, 'baby/always');
  const { section, page } = at;
  await page.evaluate(() => {
    navigator.connection.saveData = true;
    navigator.connection.dispatchEvent(new Event('change'));
  });
  await expect(section.locator('canvas')).toHaveCount(0);
  const requested = new Set();
  page.on('request', r => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/media/store/collection/toddler-')) requested.add(path.split('/').pop());
  });
  await section.locator('button[data-piece="toddler"]').click();
  await expect(section.locator('.collection-stage img')).toHaveAttribute('data-lit', '');
  await page.waitForTimeout(650);
  expect([...requested]).toEqual(['toddler-always-front.webp']);
  await at.end();
});

test('both stands reduce cloth work on long frames and recover', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: () => {
    const frame = requestAnimationFrame;
    // Feed long intervals to the cloth without tying the result to the test machine's speed.
    let stamp = 0, time = 0;
    window.requestAnimationFrame = fn => frame(t => {
      if (stamp !== t) { stamp = t; time += window.slowStand ? 40 : 16.67; }
      fn(time);
    });
  } });
  await wears(at, 'denim/charbel');
  await at.page.mouse.wheel(0, 1);
  await at.page.evaluate(() => scrollBy({ top: document.querySelector('#kids').getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' }));
  await expect(at.page.locator('#kids')).toHaveClass(/is-live/, { timeout: 10000 });
  const work = () => at.page.locator('.collection').evaluateAll(els => els.map(e => e.wardrobe.state.busy));
  await at.page.evaluate(() => { window.slowStand = true; });
  await expect.poll(work).toEqual([true, true]);
  await at.page.evaluate(() => { window.slowStand = false; });
  await expect.poll(work, { timeout: 10000 }).toEqual([false, false]);
  await at.end();
});

// Measure the pixels drawn by the real programs. Source windows are in the reviewed
// photographs, not renderer UVs, shader uniforms or the selected image in the DOM.
const studies = {
  denim: [1, .202, .797, .085, .96],
  crew: [1, .166, .834, .085, .96],
  'high-neck': [.94, .17, .832, .085, .96],
  pants: [.93, .036, .965, .1, .62],
  caps: [.4, .16, .851, 0, 1],
  baby: [.8, .067, .932, .07, .80],
  toddler: [.8, .129, .869, .075, .84]
};
async function measurePrint(at, piece, design, view, crop, rear = 0, composed = false) {
  const shot = composed && (await at.page.screenshot({ animations: 'disabled' })).toString('base64');
  const src = fs.readFileSync(path.join(__dirname, '../media/store/collection', [piece, design, view].join('-') + '.webp')).toString('base64');
  return at.section.evaluate(async (el, { piece, crop, rear, spec, src, shot, view }) => {
    const ref = new Image();
    ref.src = 'data:image/webp;base64,' + src;
    await ref.decode();
    const read = (image, width, height) => {
      const c = document.createElement('canvas');
      c.width = width; c.height = height;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (image === ref && view === 'model') {
        ctx.fillStyle = '#f5f0e8';
        ctx.fillRect(0,0,width,height);
      }
      ctx.drawImage(image, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height).data;
      return (x, y, radius) => {
        let sum = [0, 0, 0], count = 0;
        for (let j = Math.floor(y - radius); j <= y + radius; j++) for (let i = Math.floor(x - radius); i <= x + radius; i++) {
          const start = (j * width + i) * 4;
          for (let k = 0; k < 3; k++) sum[k] += data[start + k];
          count++;
        }
        return sum.map(v => v / count);
      };
    };
    const canvas = el.querySelector('canvas'), box = canvas.getBoundingClientRect(), stage = el.querySelector('.collection-stage').getBoundingClientRect();
    const q = canvas.width / box.width, garden = el.id === 'kids', phone = innerWidth < 600;
    const [size, top, bottom, drop, wide] = spec, hat = piece === 'caps', high = (bottom - top) * size;
    const span = Math.max((hat ? .91 : high + (garden ? .62 : .235)) / stage.height, wide / stage.width);
    const mid = hat ? -.216 : -(drop + high / 2) + (garden ? .20 : .045);
    const centreX = stage.left - box.left + stage.width / 2 + (!garden && innerWidth > 860 ? box.width * .028 : 0);
    const centreY = stage.top - box.top + stage.height / 2;
    const lens = 1.02 * Math.min(stage.height / 1.23, stage.width) * 3.6 * (phone ? 1.02 : 1);
    // Read the back buffer in the same task as the draw, before compositing clears it.
    el.wardrobe.paint();
    const photo = read(ref, 1080, 1080);
    const page = new Image();
    if (shot) { page.src = 'data:image/png;base64,' + shot; await page.decode(); }
    const screen = shot ? read(page, page.width, page.height) : read(canvas, canvas.width, canvas.height);
    const dpi = page.width / innerWidth, cam = el.wardrobe.state.cam;
    const reverse = Math.cos(el.wardrobe.state.items.find(g => g[1] === piece + '/' + el.querySelector('.collection-stage img').dataset.pattern)?.[2]) < 0;
    // Project the independent source windows onto the composited page, including
    // the DOM controls, caption and heading. The model is an 0.8 aspect print
    // within a paper frame. Deliberately never read its CSS transform.
    function onPage(u, v, depth) {
      if (view === 'model') {
        const h = stage.height * .88, w = h * .8, length = Math.max(h - 48, w - 28);
        const zoom = el.querySelector('.is-enlarged'), a = (zoom ? -.8 : -1.2) * Math.PI / 180;
        const pivot = h * (zoom ? .46 : -.12), scale = zoom ? 1.3 : 1;
        const x = 14 + u * length - .48 * (length - w + 28) - w / 2, y = 14 + v * length - pivot;
        return [stage.left + stage.width / 2 + scale * (x * Math.cos(a) - y * Math.sin(a)),
          stage.top + stage.height * .04 + pivot + scale * (x * Math.sin(a) + y * Math.cos(a)), length * scale];
      }
      if (hat) {
        const scale = lens / (cam.z - depth);
        return [box.left + centreX + (u - .5) * size * scale,
          box.top + centreY + (cam.y + .311 + (v - .5) * size + depth * .035) * scale, size * scale];
      }
      const [x, y] = el.wardrobe.where(reverse ? 1-u : u, v);
      const seam = ({ denim: .024, crew: .022, 'high-neck': .016, pants: .021, baby: .012, toddler: .014 })[piece] * size;
      const k = cam.z / (cam.z - seam);
      return [box.left + centreX + (x - centreX) * k, box.top + centreY + (y - centreY) * k, size * lens / (cam.z - seam)];
    }
    const [left, up, right, down] = crop;
    const angle = rear * 2 * Math.PI / 7, facing = rear ? -1 : 1;
    const points = [];
    for (let j = 0; j < 20; j++) for (let i = 0; i < 26; i++) {
      const u = left + (right - left) * (i + .5) / 26, v = up + (down - up) * (j + .5) / 20;
      const x = (u - .5) * size * facing;
      const depth = hat ? .156 * Math.sqrt(Math.max(0, 1 - ((.65 - v) / .472) ** 2.78 - (u - .5) ** 2 / .198)) - .08 : (garden ? .011 : .021) * facing;
      if (shot) {
        const [x, y, scale] = onPage(u, v, depth), r = Math.max(1, scale * dpi * (right-left) / 52);
        const sample = x => photo(x * 1080, v * 1080, r * 1080 / (scale * dpi));
        points.push([x * dpi, y * dpi, r, sample(u), sample(1-u)]);
        continue;
      }
      const z = .8 * (Math.cos(angle) - 1) + depth * Math.cos(angle) - x * Math.sin(angle);
      const scale = q * lens / (span * lens - z);
      const X = q * centreX + scale * ((.80 + depth) * Math.sin(angle) + x * Math.cos(angle));
      const Y = q * centreY + scale * (hat ? mid + .175 + (v - .5) * size + depth * .035 : mid + drop + (v - top) * size);
      const r = Math.max(1, scale * size * (right - left) / 52), sample = x => photo(x * 1080, v * 1080, r * 1080 / (scale * size));
      points.push([X, Y, r, sample(u), sample(1 - u)]);
    }
    // Allow a couple of pixels for seams and subpixel rasterization, never a reflection.
    function compare(index) {
      let best = { error: Infinity };
      for (const dx of [-2, -1, 0, 1, 2]) for (const dy of [-2, -1, 0, 1, 2]) {
        const pairs = points.map(p => [screen(p[0] + dx, p[1] + dy, p[2]), p[index]]);
        let total = 0, ab = 0, aa = 0, bb = 0;
        for (let k = 0; k < 3; k++) {
          const mean = side => pairs.reduce((sum, p) => sum + p[side][k], 0) / pairs.length;
          const actual = mean(0), expected = mean(1);
          // Rear garments can be shaded by the front row. Check their fabric
          // colour within that range and measure the actual print against plain cloth.
          const light = rear ? Math.max(.78, Math.min(1.05, actual / expected)) : 1;
          for (const [screen, src] of pairs) {
            const a = screen[k] - actual, b = src[k] - expected;
            total += Math.abs(screen[k] - src[k] * light);
            aa += a * a; bb += b * b; ab += a * b;
          }
        }
        const error = total / (3 * pairs.length);
        if (error < best.error) best = { error, correlation: ab / (Math.sqrt(aa * bb) || 1) };
      }
      if (!Number.isFinite(best.error)) throw new Error('The reference window fell outside the visible photograph');
      return { error: +best.error.toFixed(2), correlation: +best.correlation.toFixed(2) };
    }
    return { ...compare(3), flipped: compare(4).error };
  }, { piece, rear, crop, spec: studies[piece], src, shot, view });
}

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  for (const [hash, list] of [
    ['clothing', [
      ['denim', 'charbel', 'back', [.386, .34, .614, .56]],
      ['crew', 'charbel', 'front', [.395, .28, .605, .56]],
      ['caps', 'charbel', 'front', [.26, .31, .74, .51]],
      ['high-neck', 'crown', 'back', [.388, .259, .612, .538]],
      ['high-neck', 'crown', 'front', [.395, .298, .61, .37], 1],
      ['pants', 'crown', 'front', [.327, .225, .389, .50]],
      ['pants', 'crown', 'back', [.359, .275, .64, .40], 2]
    ]],
    ['kids', [
      ['baby', 'found', 'front', [.40, .22, .60, .50]],
      ['baby', 'love', 'back', [.44, .222, .56, .348], 0, -3],
      ['baby', 'always', 'back', [.445, .223, .555, .345], 0, 3],
      ['baby', 'always', 'back', [.437, .22, .563, .35], 1],
      ['toddler', 'love', 'front', [.39, .28, .61, .595]],
      ['toddler', 'love', 'back', [.425, .29, .575, .438], 1],
      ['toddler', 'found', 'front', [.386, .285, .614, .37], 1]
    ]]
  ]) test(`drawn ${hash} prints match photographs and orientation on ${label}`, async ({}, info) => {
    test.setTimeout(65_000);
    const at = await open(info, size, hash, { before: atRest }), { section } = at;
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await expect(section.locator('canvas')).toHaveCSS('opacity', '1');
    for (const [piece, design, view, crop, turns = 0, rear = 0] of list) {
      if (!rear) {
        await section.locator('button[data-piece="' + piece + '"]').evaluate(b => b.click());
        await section.locator('select').selectOption(design);
        for (let i = 0; i < turns; i++) await section.locator('.collection-flip').evaluate(b => b.click());
        await wears(at, piece + '/' + design, turns ? 1 : 0);
        await expect(section.locator('.collection-stage img')).toHaveAttribute('data-view', view);
      } else await expect.poll(() => seen(at)).toContain(piece + '/' + design);
      await section.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const value = await measurePrint(at, piece, design, view, crop, rear);
      const title = [piece, design, view, rear, JSON.stringify(value)].join(' ');
      console.log(title);
      expect.soft(value.error, title).toBeLessThan(rear ? 22 : 16);
      expect.soft(value.correlation, title).toBeGreaterThan(rear ? .65 : .80);
      if (piece === 'high-neck' && view === 'front' || piece === 'caps' || piece === 'toddler' && design === 'found') expect.soft(value.error + 2, title).toBeLessThan(value.flipped);
    }
    expect(at.errors).toEqual([]);
    await at.end();
  });
}

// Capture the actual GL output before the browser composites the header and controls.
async function swatch(section, [x, y, w, h]) {
  return section.evaluate((e, [x, y, w, h]) => {
    const canvas = e.querySelector('canvas'), r = canvas.getBoundingClientRect(), stage = e.querySelector('.collection-stage').getBoundingClientRect();
    const copy = document.createElement('canvas'), scale = canvas.width / r.width;
    copy.width = 128; copy.height = 48;
    const ctx = copy.getContext('2d');
    const cx = stage.left - r.left + stage.width * .5 + (e.id === 'clothing' && innerWidth > 860 ? r.width * .028 : 0);
    e.wardrobe.paint();
    ctx.drawImage(canvas, (cx + stage.height * x) * scale, (stage.top - r.top + stage.height * y) * scale, stage.height * w * scale, stage.height * h * scale, 0, 0, 128, 48);
    return [...ctx.getImageData(0, 0, 128, 48).data];
  }, [x, y, w, h]);
}
const countPixels = (data, matches) => {
  let count = 0;
  for (let i = 0; i < data.length; i += 4) if (matches(data[i], data[i + 1], data[i + 2], i)) count++;
  return count;
};

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  test(`the sewn canopy and soft flowers are visible on ${label}`, async ({}, info) => {
    let release;
    const held = new Promise(go => { release = go; });
    const at = await open(info, size, 'kids', { before: atRest, routes: { '**/garden/flowers.webp': async r => { await held; await r.continue(); } } });
    const { section } = at;
    await expect.poll(async () => (await seen(at)).length, { timeout: 10000 }).toBe(7);
    const roof = await swatch(section, [-.30, .09, .60, .19]);
    const canvas = countPixels(roof, (r, g, b) => r > 148 && r - g > 37 && r - b > 48);
    expect.soft(canvas).toBeGreaterThan(800);
    const meadow = [-.47, .84, .94, .18], before = await swatch(section, meadow);
    release();
    await expect.poll(async () => {
      const after = await swatch(section, meadow);
      return countPixels(after, (r, g, b, i) => Math.abs(r - before[i]) + Math.abs(g - before[i + 1]) + Math.abs(b - before[i + 2]) > 68);
    }).toBeGreaterThan(250);
    // Replace solitary blooms with the full spray in the instance buffer.
    // The extra silhouette must be visible in this viewport.
    const different = await section.evaluate(e => {
      const c = e.querySelector('canvas'), gl = c.getContext('webgl2');
      const draw = gl.drawElementsInstanced, photo = document.createElement('canvas');
      photo.width = 600; photo.height = 300;
      const ctx = photo.getContext('2d', { willReadFrequently:true });
      function sample() {
        e.wardrobe.paint();
        ctx.drawImage(c,0,c.height/2,c.width,c.height/2,0,0,600,300);
        return ctx.getImageData(0,0,600,300).data;
      }
      const original = sample();
      gl.drawElementsInstanced = function (mode,count,type,offset,n) {
        if (n >= 30) {
          const seeds = new Float32Array(n*4);
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.getVertexAttrib(4,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));
          gl.getBufferSubData(gl.ARRAY_BUFFER,0,seeds);
          for (let i=3; i<seeds.length; i+=4) if (seeds[i] >= 4) seeds[i] -= 4;
          gl.bufferSubData(gl.ARRAY_BUFFER,0,seeds);
          gl.drawElementsInstanced = draw;
        }
        return draw.apply(this,arguments);
      };
      return sample().reduce((n,x,i) => n + (i%4 === 0 && Math.abs(x-original[i]) > 12),0);
    });
    console.log(label,'poppy pixels', different);
    expect(different).toBeGreaterThan(40);
    await at.end();
  });

  test(`the cap has a closed mesh back and a clear crown on ${label}`, async ({}, info) => {
    const at = await open(info, size, 'clothing', { before: atRest }), { section } = at;
    await expect.poll(async () => (await seen(at)).length, { timeout: 10000 }).toBe(5);
    // With denim selected, the rear of the black cap extends towards the trousers.
    if (label === 'laptop') {
      const rear = await swatch(section, [-.536, .385, .055, .067]);
      expect.soft(countPixels(rear, (r,g,b) => Math.max(r,g,b) < 54)).toBeGreaterThan(5200);
    }
    await section.locator('button[data-piece="caps"]').click();
    await wears(at, 'caps/charbel');
    await section.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const crown = await swatch(section, [-.021, .35, .042, .029]);
    expect(countPixels(crown, (r,g,b) => Math.max(r,g,b) > 84)).toBeLessThan(65);
    await at.end();
  });
}

test('cuffs drop by the body and the light hem stays close to the photographed cloth', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: atRest }), { section } = at;
  for (const [piece, u, v, ratio] of [['denim', .897, .752, .77], ['crew', .884, .783, .79], ['pants', .699, .91, .69]]) {
    await section.locator('button[data-piece="' + piece + '"]').click();
    await wears(at, piece + '/charbel');
    const width = await section.evaluate(async (e, [u, v]) => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const x = (u, v) => e.wardrobe.where(u, v)[0];
      return (x(u, v) - x(1 - u, v)) / (x(.58, .31) - x(.42, .31)) * .08 / (u - .5);
    }, [u, v]);
    expect(width, piece).toBeLessThan(ratio);
    expect(width, piece).toBeGreaterThan(.35);
    if (piece === 'crew') {
      const hem = await measurePrint(at, 'crew', 'charbel', 'front', [.434, .758, .566, .786]);
      expect(hem.error).toBeLessThan(18);
    }
  }
  await at.end();
});

test('a repeated frame timestamp never empties the jacket hook', async ({}, info) => {
  const at = await open(info, PHONE, 'clothing', { before: () => {
    const next = requestAnimationFrame;
    let stamp;
    window.requestAnimationFrame = callback => next(t => {
      if (!window.holdTime || !stamp) stamp = t;
      callback(stamp);
    });
  } });
  await wears(at, 'denim/charbel');
  await at.page.waitForTimeout(2800);
  await at.page.evaluate(() => { window.holdTime = true; });
  await at.page.waitForTimeout(160);
  await at.page.evaluate(() => { window.holdTime = false; });
  await at.page.waitForTimeout(400);
  const value = await measurePrint(at, 'denim', 'charbel', 'back', [.386, .34, .614, .56]);
  expect(value.correlation, JSON.stringify(value)).toBeGreaterThan(.76);
  await at.end();
});

test('the visor continues out of the sweatband, with a peg under the crown and room beside it', async ({}, info) => {
  const at = await open(info, WIDE, 'joggers', { before: atRest }), { section } = at;
  await wears(at, 'pants/charbel');
  await expect.poll(async () => (await seen(at)).length, { timeout: 10000 }).toBe(5);
  const settled = () => section.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await settled();
  // From the joggers, black material must cross every vertical slice from crown to tip,
  // within the lower edge of the cap. A disconnected or drooping bill leaves daylight.
  const side = await swatch(section, [.478, .375, .174, .063]), black = (r,g,b) => Math.max(r,g,b) < 71;
  const columns = Array(128).fill(0);
  countPixels(side, (r,g,b,i) => { if (black(r,g,b)) columns[i / 4 % 128]++; });
  expect.soft(Math.min(...columns), 'unbroken visor').toBeGreaterThan(3);
  const peg = await swatch(section, [.347, .400, .087, .074]);
  expect.soft(countPixels(peg, (r,g,b) => r > 75 && r < 175 && r > g * 1.45 && b < 73), 'curved cedar support').toBeGreaterThan(410);
  await section.locator('button[data-piece="caps"]').click(); await wears(at, 'caps/charbel'); await settled();
  const front = await swatch(section, [0, .475, .28, .016]);
  const width = countPixels(front, black) / front.length * 4 * .56;
  expect(width).toBeGreaterThan(.27);
  expect(width).toBeLessThan(.43);
  await at.end();
});

// Advance the ordinary solver by 32ms per display frame, independent of host contention.
function steadyClock() {
  const frame = requestAnimationFrame;
  let last = -1, clock = 0;
  window.requestAnimationFrame = fn => frame(t => {
    if (last !== t) { last = t; clock += 32; }
    fn(clock);
  });
}
test('the settled adult stand breathes in every two seconds, even between gusts', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: steadyClock });
  await wears(at, 'denim/charbel');
  await expect.poll(async () => (await seen(at)).length, { timeout: 10000 }).toBe(5);
  const ranges = await at.section.evaluate(async e => {
    const frame = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 100; i++) await frame();
    const positions = [];
    for (let i = 0; i < 190; i++) {
      await frame();
      positions.push(e.wardrobe.where(.5, .245)[0]);
    }
    return positions.slice(62).map((_, i) => {
      const set = positions.slice(i, i + 63);
      return Math.max(...set) - Math.min(...set);
    });
  });
  expect(Math.min(...ranges)).toBeGreaterThan(3);
  expect(Math.max(...ranges)).toBeLessThan(40);
  await at.end();
});

test('repeated mouse brushes cannot fold the hem up the chest', async ({}, info) => {
  const at = await open(info, WIDE, 'high-neck-tee', { before: steadyClock });
  await wears(at, 'high-neck/charbel');
  const length = await at.section.evaluate(async e => {
    const frame = () => new Promise(requestAnimationFrame), api = e.wardrobe;
    for (let i = 0; i < 95; i++) await frame();
    const height = () => api.where(.5, .80)[1] - api.where(.5, .21)[1], baseline = height(), ratios = [];
    for (let i = 0; i < 75; i++) {
      const [x,y] = api.where(.5, .72);
      for (let j = -20; j <= 20; j++) api.touch(x + j * 5, y, i % 2 ? 5 : -5, 0);
      await frame();
      ratios.push(height() / baseline);
    }
    return Math.min(...ratios);
  });
  expect(length).toBeGreaterThan(.90);
  await at.end();
});

test('the first phone window clears the returning menu and shows the garment, tabs and name', async ({}, info) => {
  const at = await open(info, PHONE, '', { before: atRest });
  for (const id of ['clothing', 'kids']) {
    const section = at.page.locator('#' + id);
    await section.evaluate(e => scrollBy({ top: e.getBoundingClientRect().top, behavior: 'instant' }));
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    const natural = await section.evaluate(async e => {
      await document.fonts.ready;
      scrollBy({ top: e.getBoundingClientRect().top, behavior: 'instant' });
      const y = e.querySelector('.room-kicker').getBoundingClientRect().top;
      const space = y - document.getElementById('sc-bar').getBoundingClientRect().bottom;
      location.hash = '#' + e.id;
      return [y, space];
    });
    expect.soft(natural[0], id).toBeGreaterThanOrEqual(76);
    expect.soft(natural[1], id).toBeGreaterThanOrEqual(8);
    await expect.poll(() => section.evaluate(e => Math.abs(e.querySelector('canvas').offsetHeight - e.offsetHeight))).toBeLessThan(2);
    const boxes = await section.evaluate(e => {
      const box = sel => e.querySelector(sel).getBoundingClientRect();
      const kicker = box('.room-kicker'), h = box('.collection-info [data-piece]:not([hidden]) h3');
      const sizes = [...e.querySelectorAll('.collection-heading > *, .collection-info h3, .collection-info p:not(.sr), .collection-pieces button, .collection-select span, figcaption span')].filter(n => n.offsetWidth).map(n => parseFloat(getComputedStyle(n).fontSize));
      const glass = getComputedStyle(e.querySelector('.collection-inner'), '::before');
      return {
        window: [innerWidth, innerHeight, document.documentElement.scrollWidth],
        gap: kicker.top,
        top: box('.collection-stage').top, tabs: box('.collection-pieces').bottom, name: [h.top, h.bottom],
        glass: glass.backdropFilter, sizes: [...new Set(sizes)]
      };
    });
    expect(boxes.window).toEqual([390,844,390]);
    expect.soft(boxes.gap, id).toBeGreaterThanOrEqual(122); // 68px bar, 2px gap, 44px strip, 8px air
    expect(boxes.top).toBeGreaterThan(boxes.gap);
    expect(boxes.tabs).toBeLessThan(boxes.name[0]);
    expect.soft(boxes.name[1], id).toBeLessThanOrEqual(836);
    expect.soft(boxes.glass).toContain('blur(16px)');
    expect.soft(Math.min(...boxes.sizes)).toBeGreaterThanOrEqual(13);
    expect.soft(boxes.sizes.length, boxes.sizes.join(',')).toBeLessThanOrEqual(4);
  }
  await at.end();
});

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  test('every enlarged baby back keeps its shoulders and print below the menu on ' + label, async ({}, info) => {
    const at = await open(info, size, 'kids', { before: atRest }), { section } = at;
    await expect(section).toHaveClass(/is-live/, { timeout: 10000 });
    for (const design of ['charbel','michael','found','iron','still','always','love']) {
      await section.locator('select').selectOption(design);
      if (await section.locator('.collection-stage img').getAttribute('data-view') !== 'back') await section.locator('.collection-flip').evaluate(b => b.click());
      await wears(at, 'baby/' + design, 1);
      await expect(section.locator('.collection-zoom')).toBeVisible();
      await section.evaluate((e, partial) => {
        const top = partial ? e.querySelector('.collection-stage').getBoundingClientRect().top + 40 : e.getBoundingClientRect().top;
        scrollBy({ top, behavior: 'instant' });
      }, design === 'found');
      await section.locator('.collection-zoom').evaluate(b => b.click());
      const frame = await section.evaluate(async e => {
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const api = e.wardrobe, canvas = e.querySelector('canvas').getBoundingClientRect(), rect = e.querySelector('.collection-stage').getBoundingClientRect();
        const mark = v => canvas.top + api.where(.5,v)[1];
        return [api.state.cam.z, mark(.067) - Math.max(rect.top, document.querySelector('#sc-bar').getBoundingClientRect().bottom),
          (mark(.24) - mark(.067)) / rect.height, rect.bottom - mark(.36)];
      });
      expect.soft(frame[0], design).toBeGreaterThanOrEqual(.79);
      expect.soft(frame[1], design).toBeGreaterThan(8);
      expect.soft(frame[2], design).toBeGreaterThan(.25);
      expect.soft(frame[2], design).toBeLessThan(.58);
      expect.soft(frame[3], design).toBeGreaterThan(8);
      await section.locator('.collection-zoom').evaluate(b => b.click());
    }
    await at.end();
  });
}

test('the brim crosses behind the laptop glass while the heading stays clear', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: atRest }), { section } = at;
  await expect.poll(async () => (await seen(at)).length, { timeout: 10000 }).toBe(5);
  const pixels = await section.evaluate(e => {
    const canvas = e.querySelector('canvas'), bounds = canvas.getBoundingClientRect(), q = canvas.width / bounds.width;
    const glass = getComputedStyle(e.querySelector('.collection-inner'), '::before');
    const row = e.querySelector('.collection-choices').getBoundingClientRect(), head = e.querySelector('.collection-heading').getBoundingClientRect();
    const copy = document.createElement('canvas'); copy.width = 56; copy.height = 114;
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    const black = (x, y) => {
      ctx.drawImage(canvas, (x - bounds.left) * q, (y - bounds.top) * q, 56*q, 114*q, 0, 0, 56, 114);
      const data = ctx.getImageData(0, 0, 56, 114).data, counts = Array(56).fill(0);
      for (let i = 0; i < data.length; i += 4) if (Math.max(data[i],data[i+1],data[i+2]) < 64) counts[i/4%56]++;
      return counts;
    };
    e.wardrobe.paint();
    const right = row.right - parseFloat(glass.marginRight);
    return [glass.backdropFilter, Math.min(...black(right - 16, row.top)), Math.max(...black(head.right - 56, head.bottom - 114))];
  });
  expect(pixels[0]).toContain('blur(16px)');
  expect(pixels[1], 'brim behind and beyond the glass edge').toBeGreaterThan(5);
  expect(pixels[2], 'nothing through the words').toBeLessThan(3);
  await at.end();
});

test('a laptop with double type stacks both stands between the heading and choices', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing');
  await at.page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  for (const id of ['clothing', 'kids']) {
    const section = at.page.locator('#'+id);
    await section.evaluate(e => e.querySelector('.collection-stage').scrollIntoView({block: 'center', behavior:'instant'}));
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    expect(await section.evaluate(e => {
      const box = name => e.querySelector('.collection-' + name).getBoundingClientRect();
      return box('heading').bottom <= box('stage').top && box('stage').bottom <= box('choices').top && document.documentElement.scrollWidth <= innerWidth;
    })).toBe(true);
  }
  await at.end();
});

// Check the interval between changing a design and receiving either photograph.
for (const input of ['click','keyboard','tap']) for (const late of ['front','back']) {
  test(`zoom during a delayed ${late} never magnifies the last design by ${input}`, async ({}, info) => {
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    const at = await open(info, PHONE, 'high-neck-tee', { routes: {
      ['**/high-neck-iron-' + late + '.webp']: async r => { await hold; await r.continue(); }
    } });
    try {
      await wears(at, 'high-neck/charbel');
      const { section, page } = at, zoom = section.locator('.collection-zoom');
      await section.locator('.collection-stage').evaluate(e => e.scrollIntoView({block:'center', behavior:'instant'}));
      await section.evaluate(e => {
        const choice = e.querySelector('select');
        choice.value = 'iron';
        choice.dispatchEvent(new Event('change'));
        window.zoomFrames = [];
        requestAnimationFrame(function read() {
          const stage = e.querySelector('.collection-stage');
          if (stage.classList.contains('is-enlarged')) {
            const img = stage.querySelector('img'), live = e.classList.contains('is-live');
            window.zoomFrames.push([live ? e.wardrobe.front.key : img.dataset.pattern, img.dataset.view, img.alt === e.querySelector('[role=status]').textContent]);
          }
          requestAnimationFrame(read);
        });
      });
      if (input === 'keyboard') await zoom.press('Enter');
      else await zoom[input]({ timeout: 1800 });
      await expect(zoom).toHaveAttribute('aria-pressed','true');
      if (late === 'back') await expect(section.locator('.collection-loading')).toBeVisible();
      else await expect.poll(async () => (await at.front()).sides, { timeout: 3500 }).toEqual([true,false]);
      await page.waitForTimeout(260);
      const frames = await page.evaluate(() => window.zoomFrames);
      expect(frames.length).toBeGreaterThan(1);
      expect(frames.filter(([key, side, named]) => !['high-neck/iron','iron'].includes(key) || side !== 'back' || !named)).toEqual([]);
      if (late === 'front') await expect(section).toHaveClass(/is-live/);
      else await expect(section).not.toHaveClass(/is-live/);
      release();
      await expect.poll(async () => (await at.front()).sides).toEqual([true,true]);
      await expect(section).toHaveClass(/is-live/);
      await expect(zoom).toHaveAttribute('aria-pressed','true');
    } finally { release(); await at.end(); }
  });
}

test('one cap at a time and only photographed faces throughout a design change and a turn', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: steadyClock });
  try {
    await expect.poll(async () => (await seen(at)).length).toBe(5);
    const trace = await at.section.evaluate(async e => {
      const frame = () => new Promise(requestAnimationFrame), select = e.querySelector('select');
      const choose = id => e.querySelector('button[data-piece="' + id + '"]').click();
      const design = id => { select.value = id; select.dispatchEvent(new Event('change')); };
      const cloth = e.querySelector('canvas'), copy = document.createElement('canvas');
      copy.width = 40; copy.height = 9;
      const ctx = copy.getContext('2d', { willReadFrequently: true });
      const caps = [], jackets = [], faces = [];
      async function run(n, read) {
        while (n--) {
          await frame();
          const { items, turnAt } = e.wardrobe.state;
          for (const i of [0,1,4]) {
            const item = items[i], yaw = item[8] ?? (i - turnAt) * 2 * Math.PI / 5 + item[2];
            if (item[7]) faces.push(Math.cos(yaw));
          }
          read?.(items);
        }
      }
      await run(85);
      design('still');
      await run(80, items => jackets.push([items[0][1], items[0][8] ?? items[0][2]]));
      choose('pants'); await run(80);
      choose('caps'); await run(85);
      design('crown');
      // Sample the two panels of the actual crown as it changes from dark to white.
      await run(75, items => {
        const stage = e.querySelector('.collection-stage').getBoundingClientRect();
        const r = cloth.getBoundingClientRect(), q = cloth.width / r.width;
        e.wardrobe.paint();
        ctx.drawImage(cloth, (stage.left - r.left + stage.width * .5 + r.width * .028 - stage.height * .074) * q,
          (stage.top - r.top + stage.height * .421) * q, stage.height * .148 * q, stage.height * .058 * q, 0, 0, 40, 9);
        const data = ctx.getImageData(0, 0, 40, 9).data;
        const panel = x => {
          const pixels = [];
          for (let row = 0; row < 9; row++) for (let col = x; col < x + 10; col++) pixels.push(data[(row * 40 + col) * 4 + 1]);
          return pixels.sort((a,b) => a-b)[45];
        };
        caps.push([panel(0), panel(30), items[4][1], items[4][8]]);
      });
      return { caps, jackets, min: Math.min(...faces) };
    });
    const { caps, jackets } = trace;
    expect(caps[0][0]).toBeLessThan(100);
    expect(caps.at(-1)[0]).toBeGreaterThan(165);
    expect.soft(caps.filter(([left,right]) => Math.abs(left-right) > 105), 'two designs on the same crown').toEqual([]);
    expect.soft(trace.min, 'no unseen side, including neighbours').toBeGreaterThan(.2);
    for (const [piece, frames] of [['denim', jackets], ['caps', caps.map(([, , key, yaw]) => [key, yaw])]]) {
      const peak = Math.max(...frames.map(([, yaw]) => Math.abs(yaw)));
      const changes = frames.filter(([key], i) => i && key !== frames[i-1][0]);
      expect(changes, piece).toHaveLength(1);
      expect(peak, piece).toBeGreaterThan(.35);
      expect(peak, piece).toBeLessThan(.9);
      expect(Math.abs(changes[0][1]), piece).toBeGreaterThan(peak - .08);
      expect(Math.abs(frames.at(-1)[1]), piece).toBeLessThan(.1);
    }
  } finally { await at.end(); }
});

for (const [device, size] of [['phone', PHONE], ['laptop', WIDE]]) for (const catalog of [false, true]) {
  test(`first view and a short scroll keep both live stands asleep on ${device}, catalog ${catalog}`, async ({}, info) => {
    const requests = new Set();
    const at = await open(info, size, '', { setup: async page => {
      page.on('request', req => {
        const path = new URL(req.url()).pathname;
        if (/^\/(store-(wardrobe\.js|live\.css)|media\/store\/(collection|room|garden)\/)/.test(path)) requests.add(path.split('/').pop());
      });
      if (catalog) await require('./helpers/shop').shop(page);
    } });
    try {
      const { page, section } = at;
      await page.evaluate(() => document.fonts.ready);
      for (const y of [0, device === 'phone' ? 450 : 120]) {
        await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(y ? 650 : 1300);
        const gap = await section.evaluate(e => (e.getBoundingClientRect().top - innerHeight) / innerHeight);
        expect(gap).toBeGreaterThan(.34);
        console.log({y, gap, requests: [...requests]});
        expect([...requests].filter(path => !['denim-charbel-back.webp','baby-always-front.webp'].includes(path))).toEqual([]);
      }
      await section.evaluate(e => scrollBy({ top: e.getBoundingClientRect().top - innerHeight * 1.25, behavior: 'instant' }));
      await expect.poll(() => requests.has('crew-charbel-front.webp')).toBe(true);
      expect(requests.has('store-wardrobe.js')).toBe(true);
      expect([...requests].filter(f => /^(toddler-|garden-|flowers)/.test(f))).toEqual([]);
      await page.locator('#kids').evaluate(e => scrollBy({ top: e.getBoundingClientRect().top - innerHeight * 1.25, behavior: 'instant' }));
      await expect.poll(() => requests.has('baby-still-back.webp')).toBe(true);
      // A lazy page photo needs its layout box, even when the canvas is ready first.
      for (const id of ['clothing','kids']) {
        const stage = page.locator('#' + id + ' .collection-stage');
        await stage.evaluate(e => e.scrollIntoView({behavior:'instant',block:'center'}));
        await expect(stage.locator('.collection-loading')).toBeHidden();
        await expect(stage.locator('img')).toHaveAttribute('data-lit', '');
      }
    } finally { await at.end(); }
  });
}

// The visitor sees the whole composition. Include small letters at the lower
// edge of the tee and both sides of the trousers, not just their larger motifs.
const zoomStudies = {
  clothing: [
    ['denim','charbel','back', [.386,.34,.614,.56]],
    ['pants','charbel','model', [.327,.181,.681,.472],1],
    ['crew','charbel','front', [.395,.28,.605,.56]],
    ['caps','charbel','front', [.26,.31,.74,.51]],
    ['high-neck','crown','back', [.388,.259,.612,.538]],
    ['high-neck','crown','front', [.395,.298,.61,.37],1],
    ['pants','iron','front', [.306,.23,.391,.535]],
    ['pants','iron','back', [.39,.225,.61,.39],2]
  ],
  kids: [
    ['baby','michael','front', [.39,.22,.61,.47]],
    ['baby','always','back', [.437,.22,.563,.35],1],
    ['toddler','found','back', [.397,.454,.603,.545]],
    ['toddler','still','back', [.38,.466,.62,.547]],
    ['toddler','love','front', [.39,.505,.61,.595]],
    ['toddler','charbel','front', [.38,.29,.62,.37],1],
    ['toddler','charbel','back', [.38,.246,.62,.524]]
  ]
};
for (const width of [320,390,1366]) for (const hash of width === 1366 ? ['clothing'] : ['clothing','kids']) {
  test(`composited close-ups match the visible photographs in ${hash} at ${width}`, async ({}, info) => {
    test.setTimeout(90000);
    const size = width === 1366 ? WIDE : width === 390 ? PHONE : { ...PHONE, viewport: { width, height: 480 } };
    const at = await open(info, size, hash, { before: atRest });
    try {
      const { section } = at;
      await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
      // The synthetic button clicks below have no pointerdown to release the initial anchor.
      await at.page.keyboard.press('Shift');
      const entries = zoomStudies[hash];
      for (const [piece, design, view, crop, flips = 0] of width === 1366 ? entries.slice(0,2) : entries) {
        const name = [width,piece,design,view].join(' ');
        await section.evaluate((e, [piece, design, flips]) => {
          e.querySelector('button[data-piece="' + piece + '"]').click();
          const select = e.querySelector('select');
          select.value = design;
          select.dispatchEvent(new Event('change'));
          for (let i = 0; i < flips; i++) e.querySelector('.collection-flip').click();
          e.querySelector('.collection-stage').scrollIntoView({ behavior:'instant', block:'center' });
        }, [piece, design, flips]);
        const img = section.locator('.collection-stage img');
        await expect(img).toHaveAttribute('data-view', view);
        await expect(img).toHaveAttribute('data-lit', '');
        if (view !== 'model') await wears(at, piece + '/' + design, flips ? 1 : 0);
        await expect(section).toHaveClass(/is-live/);
        const check = async zoom => {
          const result = await measurePrint(at, piece, design, view, crop, 0, true);
          console.log(name, zoom, result);
          expect.soft(result.error, name).toBeLessThan(22);
          if (piece !== 'pants' || view !== 'back') expect.soft(result.correlation, name).toBeGreaterThan(.70);
          if (view === 'model') expect.soft(result.error + 3, name).toBeLessThan(result.flipped);
        };
        if (view === 'model') await check(false);
        await section.locator('.collection-zoom').evaluate(b => b.click());
        await expect(section).toHaveClass(/is-live/);
        await expect(section.locator('canvas')).toHaveCSS('opacity', '1');
        const bounds = await section.evaluate(async (e, [top, piece, view]) => {
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const canvas = e.querySelector('canvas').getBoundingClientRect(), stage = e.querySelector('.collection-stage').getBoundingClientRect();
          const button = e.querySelector('.collection-flip');
          const collar = piece === 'caps' || view === 'model' ? 100 : canvas.top + e.wardrobe.where(.5,top)[1] - stage.top;
          return [button.hidden ? 100 : button.getBoundingClientRect().top - stage.bottom, collar, innerWidth];
        }, [studies[piece][1],piece,view]);
        expect(bounds[2]).toBe(width);
        if (width < 600) {
          expect.soft(bounds[0], name + ' button below').toBeGreaterThanOrEqual(-.5);
          expect.soft(bounds[1], name + ' neck or waistband below the fade').toBeGreaterThan(8);
        }
        await check(true);
      }
      expect(at.errors).toEqual([]);
    } finally { await at.end(); }
  });
}

for (const width of [1366,1920]) test('the introduction stays clear when a verse disappears at ' + width, async ({}, info) => {
  const at = await open(info, { viewport:{width, height:width === 1366 ? 768 : 1080} }, 'kids', { before: () => {
    const proto = WebGL2RenderingContext.prototype, get = proto.getUniformLocation, write = proto.uniform1f;
    const titles = new WeakSet();
    proto.getUniformLocation = function(program, name) {
      const loc = get.apply(this, arguments);
      if (name === 'uTitle' && loc) titles.add(loc);
      return loc;
    };
    proto.uniform1f = function(loc, value) {
      if (titles.has(loc)) this.canvas.titleY = value;
      return write.apply(this, arguments);
    };
  } });
  try {
    const { section } = at;
    await wears(at, 'baby/always');
    await section.locator('button[data-piece=toddler]').click();
    await wears(at, 'toddler/always');
    await section.locator('select').selectOption('charbel');
    await wears(at, 'toddler/charbel');
    for (const side of [0,1]) {
      if (side) await section.locator('.collection-flip').click();
      await section.locator('.collection-zoom').click();
      await expect.poll(() => section.evaluate(e => {
        const canvas = e.querySelector('canvas'), r = canvas.getBoundingClientRect();
        const protectedEdge = r.bottom - canvas.titleY * r.height / canvas.height;
        return Math.abs(e.querySelector('.collection-heading').getBoundingClientRect().bottom - 8 - protectedEdge);
      })).toBeLessThan(1);
    }
  } finally { await at.end(); }
});

test('the background reaches the end of both cards at 320 with double type', async ({}, info) => {
  const at = await open(info, { ...PHONE, viewport:{width:320,height:480} }, 'clothing');
  try {
    await at.page.keyboard.press('Shift');
    await at.page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    for (const id of ['clothing','kids']) {
      const section = at.page.locator('#' + id);
      await section.evaluate(e => e.querySelector('.collection-stage').scrollIntoView({behavior:'instant'}));
      await expect(section).toHaveClass(/is-live/, { timeout:10000 });
      await expect.poll(() => section.evaluate(e => {
        const canvas = e.querySelector('canvas'), bounds = canvas.getBoundingClientRect();
        return [Math.ceil(Math.max(0,e.getBoundingClientRect().bottom - bounds.bottom - 1)), canvas.height > 0 && canvas.height <= 4096];
      })).toEqual([0,true]);
    }
  } finally { await at.end(); }
});

for (const engine of [firefox, chromium]) test('returning phone strip hides real lettering behind the bar and gap in ' + engine.name(), async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(90000);
  await withBrowser(engine, async by => {
    const sizes = [[568,320],[844,390]];
    if (engine === firefox) sizes.push([320,480],[390,844]);
    for (const [width,height] of sizes) {
      const at = await open(info, {viewport:{width,height}, deviceScaleFactor:2, hasTouch:true, isMobile:engine === chromium}, 'kids', { by, before: atRest });
      try {
        const { page, section } = at;
        await page.keyboard.press('Shift');
        await expect(section).toHaveClass(/is-live/, {timeout:15000});
        const text = section.locator('.collection-heading p:last-child');
        await text.evaluate(e => scrollBy({top:e.getBoundingClientRect().top + 118, behavior:'instant'}));
        await page.waitForTimeout(380);
        for (let i=0; i<6; i++) {
          await page.evaluate(() => scrollBy({top:-30, behavior:'instant'}));
          await page.waitForTimeout(110);
        }
        await page.waitForTimeout(650);
        const strip = page.locator('.strip');
        await expect(strip).toBeVisible();
        const rect = await strip.boundingBox();
        expect(rect.y).toBeGreaterThan(55);
        const bar = await page.locator('#sc-bar .nav').boundingBox();
        const y = Math.ceil(bar.y + bar.height);
        const clip = { x:Math.ceil(rect.x)+20, y, width:Math.floor(rect.width)-40, height:Math.round(rect.y+rect.height)-4-y };
        expect(await page.evaluate(() => [innerWidth,innerHeight])).toEqual([width,height]);
        const image = async hidden => {
          await text.evaluate((el, hide) => { el.style.visibility = hide ? 'hidden' : 'visible'; }, hidden);
          return (await page.screenshot({clip})).toString('base64');
        };
        for (const mode of ['day','night','uncovered']) {
          if (mode === 'uncovered') await strip.evaluate(e => { e.style.opacity = '0'; });
          else await page.evaluate(mode => { document.documentElement.dataset.act = mode; }, mode);
          await page.waitForTimeout(600);
          const photos = [await image(false),await image(true)];
          const difference = await page.evaluate(async photos => {
            const read = async data => {
              const img = new Image();
              img.src = 'data:image/png;base64,' + data;
              await img.decode();
              const c = document.createElement('canvas');
              c.width = img.width; c.height = img.height;
              const ctx = c.getContext('2d');
              ctx.drawImage(img,0,0);
              return ctx.getImageData(0,0,c.width,c.height).data;
            };
            const [a,b] = await Promise.all(photos.map(read));
            const diff = [];
            for (let i=1; i<a.length; i+=4) diff.push(Math.abs(a[i]-b[i]));
            return diff.sort((x,y) => y-x)[40];
          }, photos);
          console.log(width, mode, difference);
          if (mode === 'uncovered') expect(difference).toBeGreaterThan(120);
          else expect.soft(difference, width + ' ' + mode).toBeLessThan(6);
        }
        // Adults in the strip also leads to the original Vespers rack.
        // Its returning bar must stay exactly as it was before the new stands.
        await strip.evaluate(e => e.style.removeProperty('opacity'));
        await page.locator('#vespers').evaluate(e => e.scrollIntoView({behavior:'instant',block:'start'}));
        await expect(strip).toBeVisible();
        await expect.poll(() => strip.evaluate(e => getComputedStyle(e,'::after').content)).toBe('none');
      } finally { await at.end(); }
    }
  });
});

test('each hook turns independently and the hanger shades only the shoulder', async ({}, info) => {
  const at = await open(info, WIDE, 'kids', { before: atRest });
  try {
    await expect.poll(async () => (await seen(at)).length, { timeout:12000 }).toBe(7);
    const pixels = await at.section.evaluate(e => {
      const api = e.wardrobe, canvas = e.querySelector('canvas'), gl = canvas.getContext('webgl2');
      const copy = document.createElement('canvas'), ctx = copy.getContext('2d', { willReadFrequently:true });
      copy.width = canvas.width; copy.height = canvas.height;
      const two = gl.uniform2fv, three = gl.uniform3fv, four = gl.uniform4fv, hooks = new Map(), sizes = new Set();
      const shapes = new Set(), bind = gl.bindVertexArray;
      let nextHook = false;
      gl.bindVertexArray = function (vao) {
        if (nextHook && vao) shapes.add(vao);
        nextHook = false;
        return bind.apply(this, arguments);
      };
      gl.uniform4fv = function(loc,v) {
        if (v[1] === 0 && Math.abs(Math.hypot(v[0],v[2]+.8)-.8) < .001) {
          const key = v.slice(0,3).join(',');
          if (!hooks.has(key)) hooks.set(key, new Set());
          hooks.get(key).add(v[3]);
        }
        return four.apply(this, arguments);
      };
      gl.uniform3fv = function(loc,v) {
        if (v[0] === 0 && v[2] === .012) sizes.add(v[1]);
        nextHook = v[0] === 0 && v[2] === 0 && v[1] !== 1 && Math.abs(v[1]-1) < .04;
        return three.apply(this, arguments);
      };
      function sample() {
        api.paint();
        ctx.drawImage(canvas,0,0);
        const read = (u,v) => {
          const q = canvas.width / canvas.getBoundingClientRect().width;
          const [x,y] = api.where(u,v);
          const area = ctx.getImageData(q*x-5,q*y-5,10,10).data;
          return area.reduce((sum,v,i) => i%4 === 1 ? sum+v : sum, 0)/100;
        };
        return [read(.63,.101),read(.5,.32)];
      }
      const regular = sample();
      gl.uniform2fv = function(loc,v) { return two.call(this,loc,v[0] === .067 ? [2,0] : v); };
      const unshaded = sample();
      return [Array.from(hooks.values()).filter(a => a.size === 2).length, sizes.size, unshaded[0]-regular[0], unshaded[1]-regular[1], shapes.size];
    });
    expect(pixels.slice(0,2)).toEqual([7,7]);
    expect(pixels[2]).toBeGreaterThan(8);
    expect(pixels[2]).toBeLessThan(44);
    expect(pixels[3]).toBe(0);
    expect(pixels[4]).toBe(3);
  } finally { await at.end(); }
});

// In WebKit a decoded bitmap can produce an empty first readback. The other
// garments and hooks still turn, so check the chosen panel itself in motion.
for (const engine of [chromium, webkit]) test('a blank outline cannot leave the baby garment behind its hook in ' + engine.name(), async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(50000);
  await withBrowser(engine, async by => {
    const at = await open(info, { ...PHONE, viewport: { width:320, height:568 } }, 'kids', { by, before: () => {
      // Both stands can start together. Blank each bitmap, leaving the
      // original photo available, and require a retry for this exact garment.
      const proto = CanvasRenderingContext2D.prototype, draw = proto.drawImage, read = proto.getImageData;
      const thumbnails = new WeakSet();
      window.recovered = [];
      proto.drawImage = function (image) {
        if (this.canvas.width === 128 && this.canvas.height === 128) {
          if (image instanceof HTMLImageElement) window.recovered.push(image.src);
          else thumbnails.add(this);
        }
        return draw.apply(this, arguments);
      };
      proto.getImageData = function () {
        const frame = read.apply(this, arguments);
        if (thumbnails.has(this)) frame.data.fill(0);
        return frame;
      };
    } });
    try {
      const { section } = at;
      await wears(at,'baby/always');
      for (const design of ['always','found']) {
        if (design === 'found') {
          await section.locator('select').selectOption('found');
          await wears(at,'baby/found');
          await section.locator('.collection-flip').click();
          await wears(at,'baby/found',1);
        }
        await expect.poll(async () => (await at.front())?.aligned, { timeout:9000 }).toBe(true);
        const positions = await section.evaluate(async e => {
          const stage = e.querySelector('.collection-stage').getBoundingClientRect();
          const centre = stage.left + stage.width / 2 - e.querySelector('canvas').getBoundingClientRect().left;
          const xs = [];
          for (let i=0; i<32; i++) {
            await new Promise(requestAnimationFrame);
            xs.push(e.wardrobe.where(.5,.37)[0] - centre);
          }
          return xs;
        });
        expect(Math.max(...positions.map(Math.abs)), design).toBeLessThan(28);
        expect(Math.max(...positions) - Math.min(...positions), design).toBeGreaterThan(.1);
      }
      expect(await at.page.evaluate(() => window.recovered.some(src => src.includes('/baby-')))).toBe(true);
    } finally { await at.end(); }
  });
});

test('two empty outline readbacks leave the page photograph usable', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { before: () => {
    const proto = CanvasRenderingContext2D.prototype, read = proto.getImageData;
    window.failures = 0;
    proto.getImageData = function (x,y,w,h) {
      const pixels = read.apply(this, arguments);
      if (w === 128 && h === 128) { window.failures++; pixels.data.fill(0); }
      return pixels;
    };
  } });
  try {
    await expect.poll(() => at.page.evaluate(() => window.failures)).toBeGreaterThanOrEqual(2);
    await expect(at.section.locator('canvas')).toHaveCount(0);
    const photo = at.section.locator('.collection-stage img');
    await expect(photo).toHaveAttribute('data-lit', '');
    await expect(photo).toHaveCSS('opacity','1');
    await at.section.locator('.collection-zoom').click();
    await expect(at.section.locator('.collection-stage')).toHaveClass(/is-enlarged/);
  } finally { await at.end(); }
});

// On WebKit an image can be complete at the load event while its pixels
// cannot yet be uploaded. A correct name and a ready side can still paint black.
for (const late of ['front','back']) test('WebKit renders the enlarged Iron print with a delayed ' + late, async ({}, info) => {
  test.skip(!fs.existsSync(webkit.executablePath()), 'browser unavailable');
  await withBrowser(webkit, async by => {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const at = await open(info, PHONE, 'high-neck-tee', { by, routes: {
      ['**/high-neck-iron-' + late + '.webp']: async route => { await held; await route.continue(); }
    } });
    try {
      const { page, section } = at;
      await wears(at, 'high-neck/charbel');
      await page.keyboard.press('Shift');
      await section.evaluate(e => {
        e.querySelector('.collection-stage').scrollIntoView({ block:'center', behavior:'instant' });
        const choice = e.querySelector('select');
        choice.value = 'iron';
        choice.dispatchEvent(new Event('change'));
        e.querySelector('.collection-zoom').click();
      });
      if (late === 'back') {
        await expect(section.locator('.collection-loading')).toBeVisible();
        release();
      }
      await wears(at,'high-neck/iron');
      await expect(section).toHaveClass(/is-live/);
      await expect(section.locator('canvas')).toHaveCSS('opacity','1');
      await expect.poll(async () => Math.abs((await at.state()).cam.vz)).toBeLessThan(.01);
      if (late === 'front') expect((await at.front()).sides).toEqual([true,false]);
      const result = await measurePrint(at, 'high-neck', 'iron', 'back', [.394,.259,.606,.538], 0, true);
      console.log(late, result);
      expect.soft(result.error).toBeLessThan(22);
      expect.soft(result.correlation).toBeGreaterThan(.7);
      expect(await section.evaluate(e => e.querySelector('canvas').getContext('webgl2').getError())).toBe(0);
    } finally { release(); await at.end(); }
  });
});

// Looking only at the final frame misses an empty interval shorter than a tap.
for (const engine of [chromium, firefox, webkit]) test('a ready photo stays visible until the stand takes over in ' + engine.name(), async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(85000);
  await withBrowser(engine, async by => {
    for (const size of [{...PHONE, isMobile:engine !== firefox}, WIDE]) {
      const at = await open(info, size, 'high-neck-tee', { by, before: () => {
        // Delay only the stand's copy on the ordinary design change.
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = async function () {
          if (!this.isConnected && this.src.includes('high-neck-iron-')) await new Promise(go => setTimeout(go, 950));
          return decode.call(this);
        };
      } });
      try {
        const { section, page } = at;
        await page.keyboard.press('Shift');
        await wears(at,'high-neck/charbel',1);
        await expect.poll(async () => (await at.front()).aligned).toBe(true);
        const canvas = section.locator('canvas');
        await expect(canvas).toHaveCSS('opacity','1');
        const flip = section.locator('.collection-flip'), zoom = section.locator('.collection-zoom');
        const press = control => control[size.hasTouch ? 'tap' : 'click']();
        for (const path of ['flip','design','model']) {
          if (path === 'model') {
            await section.locator('button[data-piece=pants]').click();
            await wears(at,'pants/iron');
            await press(flip);
            await expect(section.locator('img[data-view=model][data-lit]')).toBeVisible();
            await page.waitForTimeout(600);
          }
          await press(flip);
          await page.waitForTimeout(200);
          if (path === 'design') await section.locator('select').selectOption('iron');
          else await press(zoom);
          const report = await section.evaluate(async e => {
            const cv = e.querySelector('canvas'), img = e.querySelector('.collection-stage img');
            const start = performance.now();
            const sample = { frames:0, photo:0, live:0, low:0, min:1 };
            do {
              await new Promise(requestAnimationFrame);
              if (!img.hasAttribute('data-lit') || img.hidden) continue;
              const a = +getComputedStyle(cv).opacity, b = +getComputedStyle(img).opacity;
              sample.frames++;
              if (b > .3) sample.photo++;
              if (a > .99 && e.wardrobe.front.aligned) sample.live++;
              sample.min = Math.min(sample.min, Math.max(a,b));
              if (a < .3 && b < .3) sample.low++;
            } while (performance.now() - start < 2300);
            return sample;
          });
          const label = size.viewport.width + ' ' + path;
          console.log(label, report);
          expect.soft(report.frames, label).toBeGreaterThan(8);
          expect.soft(report.photo, label).toBeGreaterThan(0);
          expect.soft(report.live, label).toBeGreaterThan(0);
          expect.soft(report.low, label + ' both layers below 30%').toBe(0);
          await expect(section).toHaveClass(/is-live/);
          if (path === 'flip') await press(zoom);
        }
      } finally { await at.end(); }
    }
  });
});

// Simulate WebKit returning transparent data for every draw in one task.
// Record the bad thumbnail too. Reusing it for a texture gives a valid mesh
// carrying no print, even when the next read of the original is good.
function emptyForOneFrame() {
  const ctx = CanvasRenderingContext2D.prototype, draw = ctx.drawImage, read = ctx.getImageData;
  const gl = WebGL2RenderingContext.prototype, upload = gl.texImage2D;
  const inputs = new WeakMap(), empty = new WeakSet(), uploaded = new WeakSet();
  window.arm = size => { window.probe = { size, missing:0, next:false, recovered:0, bad:0 }; };
  ctx.drawImage = function (img) { inputs.set(this,img); return draw.apply(this, arguments); };
  ctx.getImageData = function (x,y,w,h) {
    const pixels = read.apply(this, arguments), p = window.probe;
    if (p && w === p.size && h === w) {
      const img = inputs.get(this);
      if (!p.next) {
        if (!p.missing++) requestAnimationFrame(() => { p.next = true; });
        if (img instanceof ImageBitmap) {
          if (uploaded.has(img)) p.bad++;
          empty.add(img);
        }
        pixels.data.fill(0);
      } else if (w !== 128 || img instanceof HTMLImageElement) {
        let n = 0;
        for (let i=3; i<pixels.data.length; i+=4) if (pixels.data[i] > 120) n++;
        p.recovered = Math.max(p.recovered,n);
      }
    }
    return pixels;
  };
  gl.texImage2D = function (...args) {
    const image = args.at(-1);
    if (image instanceof ImageBitmap) uploaded.add(image);
    if (empty.has(image)) window.probe.bad++;
    return upload.apply(this,args);
  };
}

test('an empty frame after Adults recovers the baby and a later toddler in WebKit', async ({}, info) => {
  test.skip(!fs.existsSync(webkit.executablePath()), 'browser unavailable');
  test.setTimeout(60000);
  await withBrowser(webkit, async by => {
    const at = await open(info, { ...PHONE, viewport:{width:320,height:480} }, 'joggers', { by, before:emptyForOneFrame });
    try {
      const { section, page } = at;
      const kids = page.locator('#kids');
      await page.keyboard.press('Shift');
      await wears(at,'pants/charbel');
      await section.locator('.collection-zoom').tap();
      await section.locator('select').selectOption('iron');
      await wears(at,'pants/iron');
      await section.locator('.collection-zoom').tap();
      await page.evaluate(() => scrollBy({ top:155,behavior:'instant' }));
      await page.waitForTimeout(400);
      for (let i=0; i<5; i++) {
        await page.evaluate(() => scrollBy({ top:-30,behavior:'instant' }));
        await page.waitForTimeout(110);
      }
      await expect(kids.locator('canvas')).toHaveCount(0);
      for (const piece of ['baby','toddler']) {
        await page.evaluate(() => window.arm(128));
        if (piece === 'baby') await page.locator('.strip a[href="#kids"]').tap();
        else await kids.locator('button[data-piece=toddler]').tap();
        await expect.poll(() => page.evaluate(() => window.probe.missing)).toBeGreaterThan(0);
        await expect(kids).toHaveClass(/is-live/, { timeout:10000 });
        await expect.poll(() => kids.evaluate(e => e.wardrobe?.front.key)).toBe(piece + '/always');
        await expect.poll(() => kids.evaluate(e => e.wardrobe?.front.aligned)).toBe(true);
        const result = await page.evaluate(() => window.probe);
        console.log(piece, result);
        expect(result.recovered).toBeGreaterThan(3000);
        expect(result.bad).toBe(0);
      }
      await kids.locator('select').selectOption('found');
      await expect.poll(() => kids.evaluate(e => e.wardrobe?.front.key)).toBe('toddler/found');
      await expect(kids).toHaveClass(/is-live/);
    } finally { await at.end(); }
  });
});

test('a fresh design retries a blank texture even when its cut is cached', async ({}, info) => {
  const at = await open(info, PHONE, 'denim-jacket', { before:emptyForOneFrame });
  try {
    await expect.poll(async () => (await seen(at)).length).toBe(5);
    await at.page.evaluate(() => window.arm(32));
    await at.section.locator('select').selectOption('iron');
    await wears(at,'denim/iron');
    const result = await at.page.evaluate(() => window.probe);
    console.log('denim',result);
    expect(result.missing).toBeGreaterThan(0);
    expect(result.bad).toBe(0);
    expect(result.recovered).toBeGreaterThan(100);
  } finally { await at.end(); }
});

// Track the cloth points sent to the GPU, including the unselected shirts.
// The centre line from neck to hem must keep its drop throughout a long turn.
test('a cotton tee stays below its hook on the way from Found to Always', async ({}, info) => {
  const at = await open(info, PHONE, 'toddler-tee', { before: () => {
    const frame = requestAnimationFrame;
    let last = -1, time = 0;
    window.requestAnimationFrame = fn => frame(t => {
      if (last !== t) { last = t; time += 1000 / 60; }
      fn(time);
    });
  } });
  try {
    await expect.poll(async () => (await seen(at)).length, { timeout:12000 }).toBe(7);
    await at.section.locator('select').selectOption('found');
    await wears(at,'toddler/found');
    await expect.poll(async () => (await at.front()).aligned).toBe(true);
    const motion = await at.section.evaluate(async e => {
      const gl = e.querySelector('canvas').getContext('webgl2');
      const send = gl.texSubImage2D;
      let max = 0, low = 1, samples = 0;
      gl.texSubImage2D = function (...args) {
        const w = args[4], h = args[5], p = args.at(-1);
        if (p instanceof Float32Array && h > 15) {
          const x = Math.floor(w/2), a = 4 * (4*w+x), b = 4 * ((h-4)*w+x);
          const drop = p[a+1] - p[b+1], reach = Math.hypot(p[a] - p[b], p[a+2] - p[b+2]);
          max = Math.max(max, Math.atan2(reach,drop) * 180 / Math.PI);
          low = Math.min(low, drop);
          samples++;
        }
        return send.apply(this,args);
      };
      const select = e.querySelector('select');
      select.value = 'always';
      select.dispatchEvent(new Event('change',{ bubbles:true }));
      for (let i=0; i<150; i++) await new Promise(requestAnimationFrame);
      return { max, low, samples, key:e.wardrobe.front.key, aligned:e.wardrobe.front.aligned };
    });
    console.log('hem',motion);
    expect(motion.key).toBe('toddler/always');
    expect(motion.aligned).toBe(true);
    expect(motion.samples).toBeGreaterThan(800);
    expect(motion.max).toBeGreaterThan(2);
    expect(motion.max).toBeLessThan(25);
    expect(motion.low).toBeGreaterThan(.40);
  } finally { await at.end(); }
});

// Advance the real renderer with a phone clock. For the load-sensitive case
// only a reduction to about half the pixels unlocks the next display beat.
for (const [mode, seconds] of [['capped',9], ['slow',18], ['loading',14], ['fast',4]]) {
  test('the cloth resolution follows a ' + mode + ' phone clock', async ({}, info) => {
    test.setTimeout(60000);
    const at = await open(info, PHONE, 'kids', { before: () => {
      const frame = requestAnimationFrame;
      let last = -1, clock = 0;
      window.requestAnimationFrame = fn => frame(t => {
        if (last !== t) {
          last = t;
          const m = window.phoneClock;
          let gap = 1000 / 60;
          if (m) {
            if (m.mode === 'capped') gap = 1000 / 30;
            if (m.mode === 'loading' && m.time < 3000) gap = 60;
            if (m.mode === 'slow') gap = (m.canvas.width / m.width) ** 2 < .56 ? 30 : 60;
            m.time += gap;
          }
          clock += gap;
        }
        fn(clock);
      });
    } });
    try {
      await expect.poll(async () => (await seen(at)).length, { timeout:10000 }).toBe(7);
      const changes = await at.section.evaluate(async (e, [mode,seconds]) => {
        const canvas = e.querySelector('canvas');
        const m = window.phoneClock = { mode, canvas, time:0, width:canvas.width };
        const changes = [];
        do {
          const {fine, busy} = e.wardrobe.state;
          if (changes.at(-1)?.fine !== fine || changes.at(-1)?.busy !== busy)
            changes.push({ ms:Math.round(m.time), fine, busy, pixels:+((canvas.width / m.width) ** 2).toFixed(2) });
          await new Promise(requestAnimationFrame);
        } while (m.time < seconds * 1000);
        return changes;
      },[mode,seconds]);
      console.log('clock',mode,JSON.stringify(changes));
      const full = { fine:1, busy:false, pixels:1 };
      expect(changes[0]).toMatchObject(full);
      if (mode === 'fast') return expect(changes).toHaveLength(1);
      expect(changes[1].pixels).toBeGreaterThan(.45);
      expect(changes[1].pixels).toBeLessThan(.56);
      expect(changes[1].busy).toBe(true);
      if (mode === 'slow') {
        expect(changes.at(-1).busy).toBe(true);
        expect(changes.at(-1).pixels).toBeLessThan(.56);
        expect(changes.at(-1).ms).toBeLessThan(6500);
      } else {
        expect(changes.at(-1)).toMatchObject(full);
        if (mode === 'capped') expect(changes).toHaveLength(3);
      }
    } finally { await at.end(); }
  });
}

test('the shared stop keeps each chosen photograph and cancels drawing until play', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: () => {
    const calm = new EventTarget();
    calm.matches = true;
    window.scMotion = () => calm;
    window.motion = value => { calm.matches = value; calm.dispatchEvent(new Event('change')); };
    window.paints = 0;
    const proto = WebGL2RenderingContext.prototype, draw = proto.drawElements;
    proto.drawElements = function (...args) {
      if (this.canvas.classList.contains('collection-live')) window.paints++;
      return draw.apply(this, args);
    };
  } });
  const { page } = at;
  try {
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => window.scWardrobe);
    await expect(page.locator('canvas.collection-live')).toHaveCount(0);
    await page.evaluate(() => motion(false));
    await wears(at,'denim/charbel');
    for (const id of ['clothing','kids']) {
      const section = page.locator('#' + id);
      await section.evaluate(e => e.scrollIntoView({ block:'center', behavior:'instant' }));
      await expect(section).toHaveClass(/is-live/, {timeout:10000});
      await section.locator('select').selectOption('iron');
      const before = await page.evaluate(() => { motion(true); return window.paints; });
      await expect(section).not.toHaveClass(/is-live/);
      await expect(section.locator('.collection-stage img')).toHaveAttribute('data-pattern','iron');
      await expect(section.locator('.collection-stage img')).toHaveCSS('opacity','1');
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => window.paints)).toBe(before);
      await page.evaluate(() => motion(false));
      await expect(section).toHaveClass(/is-live/, {timeout:10000});
      await expect.poll(() => page.evaluate(() => window.paints)).toBeGreaterThan(before);
    }
  } finally { await at.end(); }
});
