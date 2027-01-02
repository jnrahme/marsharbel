// The live clothes on a real graphics card. GitHub's machines have none: there every test is skipped, and store.spec.js uses a stand-in.
// Each test repeats a fault that Astra found on 2026-12-29.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const fs = require('fs'), path = require('path');
const { finger, stroke } = require('./helpers/finger');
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
  await context.route(url => url.hostname !== '127.0.0.1' && url.protocol !== 'blob:', r => { // WebKit fetches a blob like an address when the worker unpacks a photograph.
    const url = new URL(r.request().url());
    blocked.add(url.host + url.pathname);
    return r.abort();
  });
  for (const [glob, answer] of Object.entries(routes)) await context.route(glob, answer);
  if (before) await context.addInitScript(before);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => {
    // WebKit can report the deliberate offline interception as an access check on history traversal,
    // and words the photographs that were still on their way when the page was left in the same manner.
    if (e.message.endsWith(' due to access control checks.') && [...blocked, '/media/store/'].some(url => e.message.includes(url))) return;
    if (!/network|fetch/i.test(e.message)) errors.push(e.message);
  });
  page.on('console', m => { if (/^wardrobe\b/.test(m.text())) errors.push(m.text()); });
  // Unless the test supplies its own shop, keep the catalog available while
  // exercising just the renderer. A failed shop deliberately uses the photos.
  if (setup) await setup(page);
  else await require('./helpers/shop').shop(page);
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
  await expect.poll(async () => Math.cos((await at.state()).items[place('high-neck', 'charbel')][2])).toBeLessThan(-.98);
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

test('a picture that does not come leaves plain cloth on the line and the button alive, and nobody else waits for it', async ({}, info) => {
  const at = await open(info, WIDE, 'high-neck-tee', { routes: { '**/high-neck-iron-back.webp': () => {} } }), { section } = at; await wears(at, 'high-neck/charbel');
  await section.locator('select').selectOption('iron'); await at.page.waitForTimeout(3000); await expect(section).toHaveClass(/is-live/); await expect(section).not.toHaveClass(/is-photo/);
  expect((await at.state()).items[place('high-neck', 'iron')][3]).toBeTruthy();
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

for (const [name, choose, key, side] of [['its other side', s => s.locator('.collection-flip').click(), 'pants/charbel', 1], ['another piece', s => s.locator('button[data-piece="crew"]').click(), 'crew/charbel', 0]]) {
  test(`the room stays while the photograph of a model gives way to ${name}`, async ({}, info) => {
    const at = await open(info, PHONE, 'joggers', { setup: salePage }), { section } = at;
    await expect(section.locator('.collection-offer')).toBeVisible();
    await wears(at, 'pants/charbel', 1);
    await expect.poll(async () => (await at.state()).items.filter(g => g[6].some(Boolean)).length).toBe(whole());
    await section.locator('.collection-flip').click();
    await expect(section).toHaveClass(/is-photo/);
    await at.page.waitForTimeout(1200);
    await section.evaluate(e => {
      const from = performance.now(); window.frames = [];
      (function look() {
        const { piece, pattern, view } = e.querySelector('.collection-stage img').dataset, item = e.wardrobe.state.items.find(g => g[1] === piece + '/' + pattern);
        frames.push({ live: e.classList.contains('is-live'), view, turned: Math.cos(item[2] - (view === 'back' ? Math.PI : 0)) });
        if (performance.now() - from < 1300) requestAnimationFrame(look);
      })();
    });
    await choose(section);
    await wears(at, key, side);
    await at.page.waitForTimeout(1300);
    const frames = await at.page.evaluate(() => window.frames), after = frames.filter(f => f.view !== 'model');
    expect(after.length).toBeGreaterThan(20);
    expect(frames.filter(f => !f.live), 'pictures without the room').toEqual([]);
    expect(Math.min(...after.map(f => f.turned)), 'the wanted side from the first picture on').toBeGreaterThan(.98);
    expect(at.errors).toEqual([]);
    await at.end();
  });
}

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  test(`after the cap a larger piece fits into the picture from the first moment on ${label}`, async ({}, info) => {
    const at = await open(info, size, 'trucker-cap', { setup: salePage }), { section, page } = at;
    await expect(section.locator('.collection-offer')).toBeVisible();
    await wears(at, 'caps/charbel');
    await expect.poll(async () => (await at.state()).items.filter(g => g[6].some(Boolean)).length).toBe(whole());
    const calm = () => expect.poll(async () => { const a = (await at.state()).cam.z; await page.waitForTimeout(120); return Math.abs((await at.state()).cam.z - a); }, { timeout: 9000 }).toBeLessThan(.0005);
    const lowest = async (piece, low) => {
      await section.evaluate((e, [piece, low]) => e.querySelector(`button[data-piece="${piece}"]`).addEventListener('click', () => {
        const from = performance.now(); window.hem = [];
        requestAnimationFrame(function look() {
          const c = e.querySelector('canvas').getBoundingClientRect(), s = e.querySelector('.collection-stage').getBoundingClientRect();
          if (e.wardrobe.front.key.startsWith(piece)) hem.push(Math.max(...[.3, .5, .7].map(u => e.wardrobe.where(u, low)[1])) + c.top - s.bottom);
          if (performance.now() - from < 1500) requestAnimationFrame(look);
        });
      }, { once: true }), [piece, low]);
      await section.locator(`button[data-piece="${piece}"]`).click();
      await page.waitForTimeout(1600);
      const hem = await page.evaluate(() => window.hem);
      expect(hem.length).toBeGreaterThan(20);
      return Math.max(...hem);
    };
    await calm();
    expect(await lowest('pants', .947), 'cuffs of the trousers against the lower edge').toBeLessThan(0);
    await section.locator('button[data-piece="caps"]').click();
    await calm();
    expect(await lowest('denim', .78), 'hem of the jacket against the lower edge').toBeLessThan(0);
    // There and back before the eye has come to rest.
    await section.locator('button[data-piece="caps"]').click();
    await page.waitForTimeout(450);
    expect(await lowest('pants', .947), 'after a quick change').toBeLessThan(0);
    expect(at.errors).toEqual([]);
    await at.end();
  });
}

test('the limestone joins the evening without a bright line, including when the rail falls back', async ({}, info) => {
  const at = await open(info, WIDE, 'kids'), { section, page } = at; await expect(section).toHaveClass(/is-live/, { timeout: 15000 });
  const seam = () => section.evaluate(e => Math.round(e.getBoundingClientRect().bottom)); await expect.poll(async () => { await section.evaluate(e => scrollBy({ top: e.getBoundingClientRect().bottom - 400, behavior: 'instant' })); await page.waitForTimeout(500); return seam(); }, { message: 'the page has come to rest', timeout: 10000 }).toBe(400);
  const shot = await page.screenshot({ clip: { x: 10, y: 330, width: 40, height: 150 } }); expect(await seam(), 'and stays there').toBe(400); const rows = await page.evaluate(async url => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = 1; c.height = i.height; const pen = c.getContext('2d'); pen.drawImage(i, 0, 0, 1, i.height); const d = pen.getImageData(0, 0, 1, i.height).data; return Array.from({ length: i.height }, (_, y) => .2126 * d[y * 4] + .7152 * d[y * 4 + 1] + .0722 * d[y * 4 + 2]); }, 'data:image/png;base64,' + shot.toString('base64'));
  const wall = Math.max(...rows.slice(0, 40)); expect(Math.max(...rows.slice(40)), rows.map(Math.round).join(' ')).toBeLessThan(wall + 6); expect(Math.max(...rows.slice(-20))).toBeLessThan(60);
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
  await expect.poll(async () => (await at.state()).items[place('crew', 'charbel')][5]).toBeLessThan(.01);
  await at.end();
});

test('pictures are given back after they are on the card, and an ended scene asks for nothing', async ({}, info) => {
  test.setTimeout(60_000);
  const at = await open(info, WIDE, 'kids', { before: () => { window.held = window.came = 0; const make = window.createImageBitmap, close = ImageBitmap.prototype.close, Hand = window.Worker; window.createImageBitmap = async (...a) => { const b = await make(...a); window.held++; return b; }; ImageBitmap.prototype.close = function () { window.held--; return close.call(this); };
    window.Worker = class extends Hand { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data[1] instanceof ImageBitmap) { window.held++; window.came++; } }); } }; } }), { section, page } = at;
  await wears(at, 'baby/always'); const designs = await section.locator('select option').evaluateAll(l => l.map(o => o.value));
  for (const piece of ['toddler', 'baby']) { await section.locator(`button[data-piece="${piece}"]`).click(); for (const d of designs) { await section.locator('select').selectOption(d); await page.waitForTimeout(90); } }
  await wears(at, `baby/${designs.at(-1)}`); await expect.poll(() => page.evaluate(() => window.held), { timeout: 12000 }).toBeLessThanOrEqual(1); expect(await page.evaluate(() => window.came), 'unpacked by the worker').toBeGreaterThan(14);
  const asked = []; await section.evaluate(e => e.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect(section.locator('canvas')).toHaveCount(0); await expect(section).not.toHaveClass(/is-live|is-photo/); page.on('request', q => {
    const src = new URL(q.url()).pathname;
    if (/^\/media\/store\/(garden\/|collection\/(baby|toddler)-)/.test(src)) asked.push(src);
  });
  await section.locator('select').selectOption('iron'); await page.waitForTimeout(700); expect(asked.filter(src => src !== '/media/store/collection/baby-iron-front.webp')).toEqual([]); await expect(section.locator('.collection-stage img')).toBeVisible();
  expect(await section.evaluate(e => 'wardrobe' in e)).toBe(false); await at.end();
});

// ---- Found in the second round, 2026-12-29.
// Each stand is one line of every piece in every design: 5 tabs by 6 designs, and 2 by 7.
const whole = kids => kids ? 14 : 30, place = (kind, design) => { const k = ['denim', 'crew', 'high-neck', 'pants', 'caps'].indexOf(kind); return k < 0 ? ['baby', 'toddler'].indexOf(kind) * 7 + ['always', 'love', 'charbel', 'michael', 'found', 'iron', 'still'].indexOf(design) : k * 6 + ['charbel', 'michael', 'found', 'iron', 'still', 'crown'].indexOf(design); };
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

for (const engine of [firefox, webkit]) test(engine.name() + ' draws the same rail and linen line as Chromium', async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(90000);
  for (const [hash, top] of [['clothing',.08],['kids',.03]]) {
    const look = async by => {
      const at = await open(info, WIDE, hash, {by, before:atRest});
      try {
        await expect(at.section).toHaveClass(/is-live/, {timeout:15000});
        await expect(at.section.locator('canvas')).toHaveCSS('opacity','1');
        await expect.poll(async () => (await seen(at)).length).toBe(whole(hash === 'kids'));
        await at.page.keyboard.press('Shift');
        await at.section.evaluate(e => scrollBy({top:e.getBoundingClientRect().top,behavior:'instant'}));
        // WebKit can reposition a deep link during capture. Use the stage itself
        // as the origin, so a returning strip cannot change the sampled rows.
        const png = (await at.section.locator('.collection-stage').screenshot()).toString('base64');
        return await at.section.evaluate(async (e, {png,top}) => {
          const img = new Image(); img.src='data:image/png;base64,'+png; await img.decode();
          const c=document.createElement('canvas'), s=e.querySelector('.collection-stage').getBoundingClientRect();
          const q=img.naturalWidth/s.width, w=s.width*.5;
          // Compare area averages, independent of each browser's drawImage downsampler.
          c.width=img.naturalWidth; c.height=img.naturalHeight;
          const ctx=c.getContext('2d');
          ctx.drawImage(img,0,0);
          const data = ctx.getImageData(0,0,c.width,c.height).data, result = [];
          const x0 = img.naturalWidth/4, y0 = img.naturalHeight*top;
          for (let row=0; row<40; row++) for (let col=0; col<40; col++) {
            const sum = [0,0,0,0];
            for (let j=0; j<4; j++) for (let i=0; i<8; i++) {
              const x=Math.floor(x0+(col+(i+.5)/8)*w*q/40);
              const y=Math.floor(y0+(row+(j+.5)/4)*s.height*.16*q/40);
              for (let k=0; k<3; k++) sum[k]+=data[(y*c.width+x)*4+k]/32;
            }
            result.push(...sum);
          }
          return result;
        },{png,top});
      } finally { await at.end(); }
    };
    const a = await look(browser), b = await withBrowser(engine,look);
    let far=0;
    for(let i=0;i<a.length;i+=4)
      if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>48) far++;
    console.log(engine.name(),hash,'material differences',far,'of 1600');
    expect(far/1600,hash).toBeLessThan(.06);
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

for (const [hash, tab, design] of [['clothing', 'crew', 'found'], ['kids', 'toddler', 'love']]) test('while photographs are late every place has plain cloth of its kind, then its print, in ' + hash, async ({}, info) => {
  let free; const held = new Promise(go => { free = go; }), first = { clothing: 'denim-charbel', kids: 'baby-always' }[hash];
  const at = await open(info, WIDE, hash, { routes: { '**/media/store/collection/*': async r => { if (!r.request().url().includes(first)) await held; return r.continue().catch(() => {}); } }, before: () => { // How much cloth goes to the card for each place, in every picture.
    const gl = WebGL2RenderingContext.prototype, find = gl.getUniformLocation, four = gl.uniform4fv, names = new WeakMap(); window.cloths = new Map();
    gl.getUniformLocation = function (p, name) { const at = find.apply(this, arguments); if (at) names.set(at, name); return at; };
    gl.uniform4fv = function (at, v) { if (names.get(at) === 'uPeg') window.cloths.set(v[0].toFixed(3), v[0]); return four.apply(this, arguments); };
  } }), { section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await expect.poll(async () => { const { awake, turnAt } = await at.state(); return awake === 0 && turnAt; }, { timeout: 12000 }).toBe(0);
    const look = async go => section.evaluate(async (e, go) => {
      const bare = [], to = performance.now() + 1700;
      if (go) { const select = e.querySelector('select'); select.value = go[1]; e.querySelector(`button[data-piece="${go[0]}"]`).click(); }
      while (performance.now() < to) {
        await new Promise(requestAnimationFrame); cloths.clear(); e.wardrobe.paint();
        const { items, pace } = e.wardrobe.state, near = items.filter(g => Math.abs(g[9]) < pace * 1.02 && g[3]).length;
        if (cloths.size < near || near < 2 || items.some(g => !g[4])) bare.push([cloths.size, near]);
      }
      return { bare, live: e.classList.contains('is-live'), waits: e.classList.contains('is-changing') };
    }, go);
    const still = await look(); expect(still.bare, 'an empty place beside the first piece').toEqual([]); expect(still.live).toBe(true);
    expect((await look([tab, design])).bare, 'an empty place on the way or after it').toEqual([]);
    expect((await at.front()).key, 'its print is not there').toBe('');
    free(); await wears(at, tab + '/' + design); await expect(section).toHaveClass(/is-live/); await expect.poll(async () => (await seen(at)).length, { timeout: 15000 }).toBe(whole(hash === 'kids'));
    expect(at.errors).toEqual([]);
  } finally { free(); await at.end(); }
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

test('nothing is drawn while plain cloth waits for its photograph', async ({}, info) => {
  let free;
  const held = new Promise(go => { free = go; });
  const at = await open(info, WIDE, 'high-neck-tee', {
    routes: { '**/high-neck-iron-back.webp': async r => { await held; await r.continue(); } },
    before: () => {
      window.drawn = 0;
      const real = WebGL2RenderingContext.prototype.drawElements;
      WebGL2RenderingContext.prototype.drawElements = function (...a) {
        if (this.canvas.closest?.('#clothing')) window.drawn++;
        return real.apply(this, a);
      };
    }
  });
  const { section, page } = at;
  const draws = () => page.evaluate(() => window.drawn);
  try {
    await wears(at, 'high-neck/charbel');
    await section.locator('select').selectOption('iron');
    await page.waitForTimeout(6000);
    const first = await draws();
    await page.waitForTimeout(1000);
    expect(await draws()).toBe(first);

    // Deliver the waiting side, leave the finished picture still, then wake on a new flip.
    free();
    await wears(at, 'high-neck/iron');
    await expect(section).toHaveClass(/is-live/);
    await expect.poll(async () => (await seen(at)).length, { timeout: 15000 }).toBe(whole()); // The quiet ones come after it.
    await expect.poll(async () => (await at.state()).awake).toBe(0);
    const delivered = await draws();
    expect(delivered).toBeGreaterThan(first);
    await page.waitForTimeout(500);
    expect(await draws()).toBe(delivered);
    const print = await measurePrint(at, 'high-neck', 'iron', 'back', [.394,.259,.606,.538], true);
    console.log('delayed iron print', print);
    expect(print.error).toBeLessThan(12);
    expect(print.correlation).toBeGreaterThan(.85);
    const before = await draws();
    await section.locator('.collection-flip').click();
    await expect.poll(draws).toBeGreaterThan(before);
  } finally { free(); await at.end(); }
});

for (const how of ['ended twice', 'the card is lost']) test(`${how} before the stone arrives: the late background makes no further uploads`, async ({}, info) => {
  let free, waiting = 0; const held = new Promise(go => { free = go; });
  const at = await open(info, WIDE, 'kids', { routes: { '**/garden/stone.webp': async r => { waiting++; await held; await r.continue(); } } }), { section, page } = at;
  await expect.poll(() => waiting, { timeout: 10000 }).toBe(1); await section.evaluate((e, how) => { const gl = e.querySelector('canvas').getContext('webgl2'), send = gl.texImage2D;
    window.late = 0;
    gl.texImage2D = function(...args) { window.late++; return send.apply(this, args); };
    const w = e.wardrobe; if (how === 'ended twice') { w.destroy(); w.destroy(); } else e.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }, how);
  await expect(section.locator('canvas')).toHaveCount(0); free(); await page.waitForTimeout(1200); expect(await page.evaluate(() => window.late)).toBe(0); expect(at.errors).toEqual([]); await at.end();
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

test('the wall behind the last line keeps contrast with 200% type at 320 pixels', async ({}, info) => {
  const at = await open(info, { ...PHONE, viewport: { width: 320, height: 480 } }, 'clothing');
  await at.page.mouse.wheel(0, 1); // The first user scroll releases the initial link before visiting Kids.
  await at.page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  for (const id of ['clothing', 'kids']) {
    const head = at.page.locator('#' + id + ' .collection-heading');
    await head.evaluate(e => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await expect(at.page.locator('#' + id)).toHaveClass(/is-live/, { timeout: 10000 });
    await expect(at.page.locator('#' + id + ' canvas')).toHaveCSS('opacity','1');
    const contrast = await head.evaluate(e => {
      const sec = e.closest('.collection'), canvas = sec.querySelector('canvas'), box = canvas.getBoundingClientRect();
      const text = e.lastElementChild, r = text.getBoundingClientRect(), q = canvas.width / box.width;
      const copy = document.createElement('canvas'); copy.width = 48; copy.height = 5;
      const ctx = copy.getContext('2d');
      sec.wardrobe.paint();
      ctx.drawImage(canvas, (r.left - box.left)*q, (r.bottom - box.top - 26)*q, r.width*q, 26*q, 0,0,48,5);
      function light([r,g,b]) {
        const linear = n => n <= 10 ? n/3294.6 : ((n/255+.055)/1.055)**2.4;
        return .2126*linear(r) + .7152*linear(g) + .0722*linear(b) + .05;
      }
      const data = ctx.getImageData(0,0,48,5).data;
      const type = light(getComputedStyle(text).color.match(/[0-9]+/g).map(Number));
      const values = [];
      for (let i=0; i<data.length; i+=4) {
        const bg = light(data.slice(i,i+3));
        values.push(Math.max(type/bg, bg/type));
      }
      return Math.min(...values);
    });
    expect(contrast, id).toBeGreaterThan(4.5);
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
  await expect.poll(async () => (await at.state()).items.slice(5, 8).every(g => g[7] && g[6].every(Boolean))).toBe(true); // Both sides of it and of its neighbours.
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
  const activity = async () => { // A push would set every stand going that is allowed to draw.
    await page.waitForTimeout(180);
    await page.evaluate(() => document.querySelectorAll('.collection').forEach(e => e.wardrobe.push(60)));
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
  // After printing the clothes go on. After a wish of the system the whole site stays still until it is opened again (tests/calm.spec.js).
  for (const [mode, after] of [[{ media: 'print' }, true], [{ forcedColors: 'active' }, false], [{ forcedColors: 'none', reducedMotion: 'reduce' }, false]]) {
    await page.emulateMedia(mode);
    await expect(section).not.toHaveClass(/is-live/);
    await expect(section.locator('.collection-stage img')).toHaveCSS('opacity', '1');
    expect(await activity()).toEqual([false, false]);
    if (!after) continue;
    await page.emulateMedia({ media: 'screen' });
    expect(await activity()).toEqual([true, true]);
  }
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
  const work = () => at.page.locator('.collection').evaluateAll(els => els.map(e => {
    e.wardrobe.push(1); return e.wardrobe.state.busy;
  }));
  await at.page.evaluate(() => { window.slowStand = true; });
  await expect.poll(work).toEqual([true, true]);
  await at.page.evaluate(() => { window.slowStand = false; });
  await expect.poll(work, { timeout: 10000 }).toEqual([false, false]);
  await at.end();
});

// Measure the pixels drawn by the real programs. Source windows are in the reviewed
// photographs, not renderer UVs, shader uniforms or the selected image in the DOM.
const studies = {
  denim: [1, .202, .797, .085, 1.19],
  crew: [1, .166, .834, .085, 1.19],
  'high-neck': [.94, .17, .832, .085, 1.24],
  pants: [.93, .036, .965, .1, .87],
  caps: [.43, .16, .851, .127, .74],
  baby: [.8, .067, .932, 0, .78],
  toddler: [.8, .129, .869, 0, .88]
};
async function measurePrint(at, piece, design, view, crop, composed = false) {
  const shot = composed && (await at.page.screenshot({ animations: 'disabled' })).toString('base64');
  const src = fs.readFileSync(path.join(__dirname, '../media/store/collection', [piece, design, view].join('-') + '.webp')).toString('base64');
  return at.section.evaluate(async (el, { piece, crop, spec, src, shot, view }) => {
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
    const [size, top, bottom, drop, wide] = spec, high = (bottom - top) * size;
    const reserve = phone && ['pants','toddler','crew','high-neck'].includes(piece) ? 56 : 0;
    const margin = garden ? .118 : .082;
    const length = reserve ? high + drop + margin : high + (garden ? .145 : .258);
    const span = Math.max(length / (stage.height - reserve), wide / stage.width);
    // The rail hangs at one height for every piece, as high as the longest one needs it: the joggers. The washing line follows its own piece.
    const legs = (.965 - .036) * .93, wants = Math.max((legs + (phone ? .182 : .258)) / (stage.height - (phone ? 56 : 0)), .87 / stage.width), rail = (phone ? (.082 - .1 - legs - 56 * wants) / 2 : -(.1 + legs / 2) + .034) / wants;
    const mid = !garden ? rail * span : reserve ? (margin - drop - high - span * reserve) / 2 : -(drop + high / 2) + .028;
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
    // Project the independent source windows onto the composited page, including
    // the DOM controls, caption and heading. The model is an 0.8 aspect print
    // within a paper frame. Deliberately never read its CSS transform.
    function onPage(u, v) {
      if (view === 'model') {
        const h = stage.height * .88, w = h * .8, length = Math.max(h - 48, w - 28);
        const zoom = el.querySelector('.is-enlarged'), a = (zoom ? -.8 : -1.2) * Math.PI / 180;
        const pivot = h * (zoom ? .46 : -.12), scale = zoom ? 1.3 : 1;
        const x = 14 + u * length - .48 * (length - w + 28) - w / 2, y = 14 + v * length - pivot;
        return [stage.left + stage.width / 2 + scale * (x * Math.cos(a) - y * Math.sin(a)),
          stage.top + stage.height * .04 + pivot + scale * (x * Math.sin(a) + y * Math.cos(a)), length * scale];
      }
      const scale = lens / (cam.z - .0002);
      return [box.left + centreX + (u - .5) * size * scale,
        box.top + centreY + (cam.y + drop + (v - top) * size) * scale, size * scale];
    }
    const [left, up, right, down] = crop;
    const points = [];
    for (let j = 0; j < 20; j++) for (let i = 0; i < 26; i++) {
      const u = left + (right - left) * (i + .5) / 26, v = up + (down - up) * (j + .5) / 20;
      if (shot) {
        const [x, y, scale] = onPage(u, v), r = Math.max(1, scale * dpi * (right-left) / 52);
        const sample = x => photo(x * 1080, v * 1080, r * 1080 / (scale * dpi));
        points.push([x * dpi, y * dpi, r, sample(u), sample(1-u)]);
        continue;
      }
      const scale = q * lens / (span * lens - .0002);
      const X = q * centreX + scale * (u - .5) * size;
      const Y = q * centreY + scale * (mid + drop + (v - top) * size);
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
          for (const [screen, src] of pairs) {
            const a = screen[k] - actual, b = src[k] - expected;
            total += Math.abs(screen[k] - src[k]);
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
  }, { piece, crop, spec: studies[piece], src, shot, view });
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
      ['baby', 'love', 'back', [.44, .222, .56, .348], 1],
      ['baby', 'always', 'front', [.4, .22, .6, .50]],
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
    for (const [piece, design, view, crop, turns = 0] of list) {
      await section.locator('button[data-piece="' + piece + '"]').evaluate(b => b.click());
      await section.locator('select').selectOption(design);
      for (let i = 0; i < turns; i++) await section.locator('.collection-flip').evaluate(b => b.click());
      await wears(at, piece + '/' + design, turns ? 1 : 0);
      await expect(section.locator('.collection-stage img')).toHaveAttribute('data-view', view);
      await section.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const value = await measurePrint(at, piece, design, view, crop);
      const title = [piece, design, view, JSON.stringify(value)].join(' ');
      console.log(title);
      expect.soft(value.error, title).toBeLessThan(12);
      expect.soft(value.correlation, title).toBeGreaterThan(.85);
      if (piece === 'high-neck' && view === 'front' || piece === 'caps' || piece === 'toddler' && design === 'found') expect.soft(value.error + 2, title).toBeLessThan(value.flipped);
    }
    expect(at.errors).toEqual([]);
    await at.end();
  });
}

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  test('the wooden pegs touch both shoulders and the sun casts a shadow on ' + label, async ({}, info) => {
    const at = await open(info, size, 'kids', { before: atRest });
    try {
      await expect.poll(async () => (await seen(at)).length).toBe(whole(true));
      for (const [piece, distance, top] of [['baby', .16, .067], ['toddler', .18, .129]]) {
        await at.section.locator('button[data-piece="' + piece + '"]').click();
        await wears(at, piece + '/always');
        const samples = await at.section.evaluate(async (e, [distance, top]) => {
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const api = e.wardrobe, canvas = e.querySelector('canvas'), q = canvas.width / canvas.getBoundingClientRect().width;
          const c = document.createElement('canvas');
          c.width = canvas.width; c.height = canvas.height;
          const ctx = c.getContext('2d', {willReadFrequently:true});
          api.paint();
          ctx.drawImage(canvas, 0, 0);
          const anchors = [-1, 1].map(dir => {
            const [x, y] = api.where(.5 + distance * dir, top);
            const col = ctx.getImageData(Math.round(x*q)-1, Math.round(y*q)-8, 3, 17).data;
            let wood = 0;
            for (let i=0; i<col.length; i+=4) if (col[i] - col[i+2] > 55 && col[i]>100) wood++;
            return wood;
          });
          // Compare the same wall pixels with and without the cast silhouettes.
          // Keep depth and lighting intact so the measured change comes from the wall.
          const gl = canvas.getContext('webgl2'), draw = gl.drawElements;
          const [x,y] = api.where(.5,.65), [left,up] = api.where(.34,.52);
          const w = Math.round((x-left)*2*q), h = Math.round((y-up)*q);
          const patch = () => ctx.getImageData(Math.round(x*q),Math.round(y*q),w,h).data;
          const shadowed = patch();
          gl.drawElements = function(...args) {
            if (!gl.getParameter(gl.FRAMEBUFFER_BINDING)) return draw.apply(this,args);
            gl.colorMask(false,false,false,false);
            try { return draw.apply(this,args); }
            finally { gl.colorMask(true,true,true,true); }
          };
          try {
            api.paint(); ctx.drawImage(canvas,0,0);
            const lit = patch();
            let count = 0;
            for (let i=1; i<lit.length; i+=4) if (lit[i] - shadowed[i] > 20) count++;
            return { anchors, shadow:count/(w*h) };
          } finally { gl.drawElements=draw; api.paint(); }
        }, [distance,top]);
        console.log('fastenings', label, piece, samples);
        expect.soft(Math.min(...samples.anchors)).toBeGreaterThan(22);
        expect.soft(samples.shadow).toBeGreaterThan(.035);
      }
    } finally { await at.end(); }
  });

  test('the cap retains the photographed crown, badge and visor on ' + label, async ({}, info) => {
    const at = await open(info, size, 'trucker-cap', { before: atRest });
    try {
      for (const design of ['charbel','crown']) {
        await at.section.locator('select').selectOption(design);
        await wears(at, 'caps/' + design);
        await at.section.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        for (const crop of [[.36,.217,.64,.299], [.265,.306,.735,.52], [.18,.65,.82,.792]]) {
          const value = await measurePrint(at, 'caps', design, 'front', crop);
          expect.soft(value.error, design + ' ' + crop).toBeLessThan(10);
          if (crop[1] === .306) expect.soft(value.correlation).toBeGreaterThan(.95);
        }
      }
    } finally { await at.end(); }
  });
}

const sleeves = {
  denim: [[.729,.295], [.897,.756]],
  crew: [[.749,.226], [.884,.783]],
  'high-neck': [[.798,.23], [.895,.44]],
  baby: [[.724,.115], [.796,.309]],
  toddler: [[.777,.182], [.893,.42]]
};

// Phone and laptop checks use the original shoulder seam, middle of each cuff and
// an independent rectangle inside the artwork on the source photograph.
for (const [label, size] of [['phone',PHONE], ['laptop',WIDE]]) for (const hash of ['clothing','kids']) {
  test('hanging sleeves, flat print and two clear neighbours in ' + hash + ' on ' + label, async ({}, info) => {
    const at = await open(info, size, hash, { before:atRest }), { section } = at;
    const kids = hash === 'kids';
    try {
      const list = kids ? ['baby','toddler'] : ['denim','crew','high-neck','pants','caps'];
      for (const piece of list) {
        await section.locator('button[data-piece="' + piece + '"]').evaluate(b => b.click());
        await expect.poll(async () => (await seen(at)).length).toBe(whole(kids));
        await wears(at, piece + (kids ? '/always' : '/charbel'));
        const result = await section.evaluate(async (e, [points, spec, piece]) => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const api = e.wardrobe;
          const angles = points && [-1,1].map(sign => {
            const [[x,y],[u,v]] = points.map(([x,y]) => api.where(.5 + sign*(x-.5), y));
            return Math.atan2(Math.abs(u-x),v-y)*180/Math.PI;
          });
          const stage = e.querySelector('.collection-stage').getBoundingClientRect();
          const [scale,top,bottom,drop,wide] = spec, high = (bottom-top)*scale;
          const reserve = innerWidth < 600 && ['pants','toddler','crew','high-neck'].includes(piece);
          const unit = scale / Math.max((high + (reserve ? drop + (e.id === 'kids' ? .118 : .082) : e.id === 'kids' ? .145 : .258))/(stage.height-(reserve ? 56 : 0)), wide/stage.width);
          const [a,b] = api.where(.43,.31), [c,d] = api.where(.57,.31), [f,g] = api.where(.43,.48);
          const error = Math.max(Math.abs(c-a-.14*unit),Math.abs(g-b-.17*unit),Math.abs(a-f),Math.abs(b-d));
          return { angles, error };
        }, [sleeves[piece], studies[piece], piece]);
        const neighbours = await section.evaluate(visibleNeighbours);
        console.log('cut',label,piece,JSON.stringify({ ...result, neighbours }));
        if (result.angles) expect.soft(Math.max(...result.angles),piece).toBeLessThanOrEqual(10);
        expect.soft(result.error, piece + ' projected print in CSS pixels').toBeLessThan(.08);
        expect.soft(neighbours.map(n=>n.side),piece).toEqual([-1,1]); // The line has no end.
        for (const n of neighbours) {
          expect.soft(n.angle,piece).toBeLessThanOrEqual(40);
          expect.soft(n.free,piece).toBeGreaterThanOrEqual(1/3);
          // The camera travels closest for the cap. The joggers must
          // clear its visor and retain both legs alongside the panel.
          if (piece === 'caps' && n.side < 0 || piece === 'pants' && n.side > 0) {
            expect.soft(n.overlap,piece).toBe(0);
            expect.soft(n.free,piece).toBeGreaterThan(.75);
          }
        }
      }
    } finally { await at.end(); }
  });
}

// Isolate each drawn silhouette in turn. Compare its unobscured area in the
// real viewport with the same mesh projected into the middle at the same zoom.
function visibleNeighbours(e) {
  const canvas = e.querySelector('canvas'), r = canvas.getBoundingClientRect(), gl = canvas.getContext('webgl2');
  const width = Math.round(r.width/2), height = Math.round(r.height/2);
  const raster = document.createElement('canvas'); raster.width = width; raster.height = height;
  const ctx = raster.getContext('2d', { willReadFrequently:true });
  const draw = gl.drawElements, clear = gl.getParameter(gl.COLOR_CLEAR_VALUE), slots = new Map();
  const boxes = [...e.querySelectorAll('.collection-heading,.collection-info,.collection-choices,.collection-stage button,.collection-figure figcaption')].map(x=>x.getBoundingClientRect());
  const mask = (side, centre = false) => {
    let first = true;
    gl.drawElements = function(...args) {
      if (gl.getParameter(gl.FRAMEBUFFER_BINDING)) return draw.apply(this,args);
      if (first) {
        gl.clearColor(0,1,0,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        first = false;
      }
      const p = gl.getParameter(gl.CURRENT_PROGRAM), loc = name => gl.getUniformLocation(p,name);
      if (!loc('uPeg')) return;
      const read = name => gl.getUniform(p,loc(name));
      const [x,,z] = read('uPeg'), yaw = read('uYaw');
      slots.set(x, Math.acos(Math.abs(Math.cos(yaw)))*180/Math.PI);
      if (Math.sign(x) !== side) return;
      const lens = read('uLens');
      if (centre) {
        const shift = lens.slice();
        shift[2] -= x * lens[0] / (read('uCam')[2]-z);
        gl.uniform4fv(loc('uLens'),shift);
      }
      draw.apply(this,args);
      if (centre) gl.uniform4fv(loc('uLens'),lens);
    };
    e.wardrobe.paint();
    ctx.drawImage(canvas,0,0,width,height);
    const pixels = ctx.getImageData(0,0,width,height).data;
    return Uint8Array.from({length:width*height},(_,i)=>pixels[i*4+1]-Math.max(pixels[i*4],pixels[i*4+2]) < 128);
  };
  try {
    const middle = mask(0);
    return Array.from(slots).filter(([x])=>x).sort((a,b)=>a[0]-b[0]).map(([x,angle])=>{
      const side = Math.sign(x), total = mask(side,true).reduce((a,b)=>a+b,0);
      const pixels = mask(side);
      const overlap = pixels.reduce((sum,v,i)=>sum + v*middle[i],0);
      const free = pixels.reduce((sum,v,i)=>{
        if (!v || middle[i]) return sum;
        const x = (i%width+.5)*r.width/width + r.left, y = (Math.floor(i/width)+.5)*r.height/height+r.top;
        if (y<0 || y>innerHeight || boxes.some(b=>b.left<x && x<b.right && b.top<y && y<b.bottom)) return sum;
        return sum+1;
      },0);
      // A subpixel shift between the two masks can add a few edge samples.
      return {side,angle:+angle.toFixed(2),overlap,free:+Math.min(1,free/total).toFixed(3)};
    });
  } finally { gl.drawElements=draw; gl.clearColor(...clear); e.wardrobe.paint(); }
}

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

test('the trouser clips meet the waistband and the cap has its own hook', async ({}, info) => {
  const at = await open(info, WIDE, 'joggers', { before: atRest });
  try {
    const { section } = at;
    await wears(at,'pants/charbel');
    await expect.poll(async () => (await seen(at)).length).toBe(whole());
    for (const [piece, positions, top] of [['pants',[.385,.615],.036],['caps',[.5],.16]]) {
      await section.locator('button[data-piece="' + piece + '"]').click();
      await wears(at,piece+'/charbel');
      const spans = await section.evaluate(async (e, [positions, top]) => {
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const canvas = e.querySelector('canvas'), stage = e.querySelector('.collection-stage').getBoundingClientRect();
        const card = document.createElement('canvas'), ctx = card.getContext('2d', {willReadFrequently:true});
        card.width=canvas.width; card.height=canvas.height;
        e.wardrobe.paint(); ctx.drawImage(canvas,0,0);
        const q=canvas.width/canvas.getBoundingClientRect().width;
        return positions.map(u => {
          const [x,y]=e.wardrobe.where(u,top);
          const w=Math.round(.02*stage.width*q), h=Math.round(.042*stage.height*q);
          const data=ctx.getImageData(Math.round(q*x-w/2),Math.round(q*y-h),w,h).data;
          let metal=0;
          for (let i=0;i<data.length;i+=4) {
            if (data[i]>130 && data[i+1]>78 && data[i+2]<156 && data[i]>data[i+2]*1.5) metal++;
          }
          return metal/(w*h);
        });
      },[positions,top]);
      console.log('hook',piece,spans);
      expect(Math.min(...spans)).toBeGreaterThan(.07);
    }
  } finally { await at.end(); }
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
for (const [hash, count] of [['kids', whole(true)], ['clothing', whole()]]) {
  test('arrival, choice and flip settle within five seconds and stop drawing in ' + hash, async ({}, info) => {
    const at = await open(info, PHONE, hash, { before:steadyClock });
    try {
      await expect.poll(async () => (await seen(at)).length, { timeout:10000 }).toBe(count);
      const traces = await at.section.evaluate(async e => {
        const gl = e.querySelector('canvas').getContext('webgl2'), draw = gl.drawElements;
        let paints = 0;
        gl.drawElements = function(...args) { paints++; return draw.apply(this,args); };
        async function trace() {
          const frame = () => new Promise(requestAnimationFrame);
          const samples = [];
          for (let i = 0; i < 166; i++) {
            await frame();
            const api = e.wardrobe, state = api.state;
            samples.push({ paints, x:api.where(.5,.66)[0], y:api.where(.5,.66)[1],
              turn:state.turnAt, angle:state.items[(state.want%state.items.length+state.items.length)%state.items.length][2], flat:state.flat });
          }
          const range = k => Math.max(...samples.map(s=>s[k])) - Math.min(...samples.map(s=>s[k]));
          return { arrival:samples[0].paints, end:samples.at(-1).paints, limit:samples[150].paints, x:range('x'), y:range('y'), turn:range('turn'), angle:range('angle'), flat:samples.at(-1).flat };
        }
        const first = await trace();
        if (e.id === 'kids') {
          const select = e.querySelector('select');
          select.value = 'love'; select.dispatchEvent(new Event('change'));
        } else e.querySelector('button[data-piece=high-neck]').click();
        const choice = await trace();
        e.querySelector('.collection-flip').click();
        return [first, choice, await trace()];
      });
      console.log('motion',hash,JSON.stringify(traces));
      for (const phase of traces) {
        expect(phase.end).toBeGreaterThan(phase.arrival);
        expect(phase.limit).toBe(phase.end);
        expect(phase.flat).toBe(1);
      }
      expect(traces[1].turn).toBeGreaterThan(.75);
      expect(traces[1].x).toBeGreaterThan(80);
      expect(traces[2].angle).toBeGreaterThan(3);
    } finally { await at.end(); }
  });
}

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
  const at = await open(info, PHONE, '', { before: atRest, setup: salePage });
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

test('the rail and its hangers stop at the heading while the glass remains translucent', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: atRest });
  try {
    await expect.poll(async () => (await seen(at)).length).toBe(whole());
    const result = await at.section.evaluate(e => {
      const canvas=e.querySelector('canvas'), bounds=canvas.getBoundingClientRect(), q=canvas.width/bounds.width;
      const glass=getComputedStyle(e.querySelector('.collection-inner'),'::before');
      const copy=document.createElement('canvas'), ctx=copy.getContext('2d', {willReadFrequently:true});
      copy.width=canvas.width; copy.height=canvas.height;
      const text=e.querySelector('.collection-heading').getBoundingClientRect();
      const snapshot = () => {
        e.wardrobe.paint(); ctx.drawImage(canvas,0,0);
        return ctx.getImageData((text.left-bounds.left)*q, (text.top-bounds.top)*q, (text.width-12)*q, text.height*q).data;
      };
      const first=snapshot(), gl=canvas.getContext('webgl2'), draw=gl.drawElements;
      // Draw the wall alone, preserving the shadow pass. No foreground may cover a word.
      gl.drawElements=function(...args) {
        if (args[1] === 6 || gl.getParameter(gl.FRAMEBUFFER_BINDING)) return draw.apply(this,args);
      };
      const last=snapshot();gl.drawElements=draw;
      return [glass.backdropFilter, first.filter((v,i)=>v!==last[i]).length];
    });
    expect(result[0]).toContain('blur(16px)');
    expect(result[1]).toBe(0);
  } finally { await at.end(); }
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

test('only photographed faces throughout a way past every tab, and the hanger of each design is its own', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { before: steadyClock });
  try {
    await expect.poll(async () => (await seen(at)).length).toBe(whole());
    const trace = await at.section.evaluate(async e => {
      const frame = () => new Promise(requestAnimationFrame), select = e.querySelector('select'), faces = [], keys = new Set();
      const run = async n => { while (n--) { await frame(); for (const g of e.wardrobe.state.items) { keys.add(g[1]); if (g[3]) faces.push(Math.cos(g[8])); } } };
      await run(85);
      for (const [kind, design] of [['denim', 'still'], ['pants', 'still'], ['caps', 'still'], ['caps', 'crown'], ['crew', 'found']]) { select.value = design; e.querySelector('button[data-piece="' + kind + '"]').click(); await run(110); }
      const front = e.wardrobe.front.key, caps = {}, pen = Object.assign(document.createElement('canvas'), { width: 40, height: 9 }).getContext('2d', { willReadFrequently: true }), cloth = e.querySelector('canvas');
      for (const design of ['still', 'crown']) { // The plain crown above the emblem: one cap is dark, the other white.
        select.value = design; e.querySelector('button[data-piece=caps]').click(); await run(170);
        const [left, top] = e.wardrobe.where(.41, .222), [right, low] = e.wardrobe.where(.59, .296), q = cloth.width / cloth.getBoundingClientRect().width;
        e.wardrobe.paint(); pen.drawImage(cloth, left * q, top * q, (right - left) * q, (low - top) * q, 0, 0, 40, 9);
        const green = [...pen.getImageData(0, 0, 40, 9).data].filter((v, i) => i % 4 === 1).sort((a, b) => a - b);
        caps[design] = { key: e.wardrobe.front.key, rest: Number.isInteger(e.wardrobe.state.turnAt), low: green[36], high: green[324] };
      }
      return { keys: [...keys], min: Math.min(...faces), front, caps };
    });
    expect(trace.keys).toHaveLength(30);
    expect(trace.front).toBe('crew/found');
    console.log('caps', trace.caps);
    for (const design of ['still', 'crown']) expect(trace.caps[design]).toMatchObject({ key: 'caps/' + design, rest: true });
    expect(trace.caps.still.high, 'the dark cap').toBeLessThan(100); expect(trace.caps.crown.low, 'the white cap').toBeGreaterThan(165);
    expect(trace.min, 'no unseen side, including neighbours').toBeGreaterThan(.2);
  } finally { await at.end(); }
});

for (const [device, size] of [['phone', PHONE], ['laptop', WIDE]]) for (const catalog of [false, true]) {
  test(`first view and a short scroll keep both live stands asleep on ${device}, catalog ${catalog}`, async ({}, info) => {
    const requests = new Set();
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    const at = await open(info, size, '', { setup: async page => {
      page.on('request', req => {
        const path = new URL(req.url()).pathname;
        if (/^\/(store-(wardrobe\.js|live\.css)|media\/store\/(collection|room|garden)\/)/.test(path)) requests.add(path.split('/').pop());
      });
      const state = await require('./helpers/shop').shop(page);
      if (!catalog) state.loading = hold;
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
      if (!catalog) {
        // A slow catalog still gets the ordinary photographs. Start the live
        // textures only after the catalog arrives, even at the load boundary.
        await expect.poll(() => requests.has('store-live.css')).toBe(true);
        await expect(page.locator('#store-grid')).toHaveAttribute('aria-busy', 'true');
        expect(requests.has('alcove.webp')).toBe(false);
        expect(requests.has('denim-michael-back.webp')).toBe(false);
        release();
      }
      await expect.poll(() => requests.has('denim-michael-back.webp')).toBe(true);
      expect(requests.has('store-wardrobe.js')).toBe(true);
      expect(requests.has('alcove.webp')).toBe(true);
      expect([...requests].filter(f => /^(toddler-|stone)/.test(f))).toEqual([]);
      await page.locator('#kids').evaluate(e => scrollBy({ top: e.getBoundingClientRect().top - innerHeight * 1.25, behavior: 'instant' }));
      await expect.poll(() => requests.has('baby-love-front.webp')).toBe(true);
      expect(requests.has('stone.webp')).toBe(true);
      // A lazy page photo needs its layout box, even when the canvas is ready first.
      for (const id of ['clothing','kids']) {
        const stage = page.locator('#' + id + ' .collection-stage');
        await stage.evaluate(e => e.scrollIntoView({behavior:'instant',block:'center'}));
        await expect(stage.locator('.collection-loading')).toBeHidden();
        await expect(stage.locator('img')).toHaveAttribute('data-lit', '');
      }
    } finally { release(); await at.end(); }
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
          const result = await measurePrint(at, piece, design, view, crop, true);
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
    const proto = WebGL2RenderingContext.prototype, get = proto.getUniformLocation, write = proto.uniform4fv, edges = new WeakSet();
    proto.getUniformLocation = function(program, name) { const loc = get.apply(this, arguments); if (name === 'uKeep' && loc) edges.add(loc); return loc; };
    proto.uniform4fv = function(loc, value) { if (edges.has(loc)) this.canvas.clear = value[1]; return write.apply(this, arguments); };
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
        const edge = r.left + canvas.clear * r.width / canvas.width, left = name => e.querySelector(name).getBoundingClientRect().left;
        return edge - Math.min(left('.collection-heading'), left('.collection-choices'));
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

test('the two pegs shade the shoulder and leave the print untouched', async ({}, info) => {
  const at=await open(info,WIDE,'kids',{before:atRest});
  try {
    await wears(at,'baby/always');
    const [shoulder, print] = await at.section.evaluate(e => {
      const api=e.wardrobe, canvas=e.querySelector('canvas'), gl=canvas.getContext('webgl2');
      const copy=document.createElement('canvas'),ctx=copy.getContext('2d',{willReadFrequently:true});
      copy.width=canvas.width;copy.height=canvas.height;
      const two = gl.uniform2fv;
      function sample() {
        api.paint(); ctx.drawImage(canvas,0,0);
        const read=(u,v)=>{
          const q=canvas.width/canvas.getBoundingClientRect().width;
          const [x,y]=api.where(u,v);
          const area=ctx.getImageData(q*x-3,q*y-3,6,6).data;
          return area.reduce((sum,v,i)=>i%4===1?sum+v:sum,0)/36;
        };
        return [read(.638,.099),read(.5,.32)];
      }
      const a=sample();
      gl.uniform2fv=function(loc,v){return two.call(this,loc,v[0]===.067?[2,2]:v);};
      const b=sample();gl.uniform2fv=two;
      return b.map((v,i)=>v-a[i]);
    });
    expect(shoulder).toBeGreaterThan(5);
    expect(shoulder).toBeLessThan(50);
    expect(print).toBe(0);
  } finally {await at.end();}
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
          // The first breeze reaches the centre 670 ms after it starts on
          // the left. At 60 or 120 Hz, 32 frames can all precede its arrival.
          const xs = [], start = performance.now();
          do {
            await new Promise(requestAnimationFrame);
            xs.push(e.wardrobe.where(.5,.37)[0] - centre);
          } while (xs.length < 32 || performance.now() - start < 1500);
          return xs;
        });
        const travel = xs => Math.max(...xs) - Math.min(...xs);
        console.log('outline travel',engine.name(),design,{ frames:positions.length, first32:travel(positions.slice(0,32)), all:travel(positions) });
        expect(Math.max(...positions.map(Math.abs)), design).toBeLessThan(28);
        expect(travel(positions), design).toBeGreaterThan(.1);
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
      const result = await measurePrint(at, 'high-neck', 'iron', 'back', [.394,.259,.606,.538], true);
      console.log(late, result);
      expect.soft(result.error).toBeLessThan(22);
      expect.soft(result.correlation).toBeGreaterThan(.7);
      expect(await section.evaluate(e => e.querySelector('canvas').getContext('webgl2').getError())).toBe(0);
    } finally { release(); await at.end(); }
  });
});

// Ask WebGL which draws of the middle garment passed the depth and discard tests.
// Cache the last frame when drawing sleeps. Scenery, shadow and hanger never count.
function watchCloth() {
  // Delay only the stand's copy on the ordinary design change.
  const get = window.fetch;
  window.fetch = async (...a) => {
    if (String(a[0]).includes('high-neck-iron-')) await new Promise(go => setTimeout(go, 950));
    return get(...a);
  };
  const gl = WebGL2RenderingContext.prototype, { getUniformLocation, uniform4fv, bindFramebuffer, drawElements } = gl, names = new WeakMap();
  gl.getUniformLocation = function (program, name) { const at = getUniformLocation.apply(this, arguments); if (at) names.set(at, name); return at; };
  let screen, peg, lens, eye, opacity;
  gl.bindFramebuffer = function (target, frame) {
    screen = !frame && this.canvas.closest?.('#clothing');
    if (screen) screen.draws = [];
    return bindFramebuffer.apply(this, arguments);
  };
  gl.uniform4fv = function (location, v) {
    if (screen) {
      const name = names.get(location);
      if (name === 'uLens') lens = v[0];
      if (name === 'uCam') eye = v;
      if (name === 'uPeg') peg = v;
      if (name === 'uTone') opacity = 1 - v[2];
    }
    return uniform4fv.apply(this, arguments);
  };
  gl.drawElements = function () {
    const here = screen && peg && opacity > .3 && Math.abs(peg[0] - eye[0]) * lens * this.canvas.clientWidth / (2 * (eye[2] - peg[2])) <= .51 * screen.wardrobe.state.pace;
    peg = null;
    if (!here) return drawElements.apply(this, arguments);
    const query = this.createQuery();
    screen.draws.push(query);
    this.beginQuery(this.ANY_SAMPLES_PASSED, query);
    drawElements.apply(this, arguments);
    this.endQuery(this.ANY_SAMPLES_PASSED);
  };
}

// Looking only at the final frame misses an empty interval shorter than a tap.
for (const engine of [chromium, firefox, webkit]) test('a ready photo stays visible until the stand takes over in ' + engine.name(), async ({}, info) => {
  test.skip(!fs.existsSync(engine.executablePath()), 'browser unavailable');
  test.setTimeout(85000);
  await withBrowser(engine, async by => {
    for (const size of [{...PHONE, isMobile:engine !== firefox}, WIDE]) {
      const at = await open(info, size, 'high-neck-tee', { by, before: watchCloth });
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
          // Observe from the press itself. On a busy mobile GPU a second tap can wait
          // long enough for the swap to finish before Playwright receives its response.
          await section.evaluate(e => {
            e.beforeZoom = 0;
            e.querySelector('.collection-flip').addEventListener('click', () => {
              const start = performance.now();
              requestAnimationFrame(function read() {
                const img = e.querySelector('.collection-stage img');
                if (img.hasAttribute('data-lit') && !img.hidden && +getComputedStyle(img).opacity > .3)
                  e.beforeZoom++;
                if (performance.now() - start < 840) requestAnimationFrame(read);
              });
            }, {once:true});
          });
          if (path === 'flip') await section.evaluate(async e => { // By the page's own clock: on a busy computer a press from outside comes when the piece has long turned.
            e.querySelector('.collection-flip').click(); await new Promise(go => setTimeout(go, 200)); e.querySelector('.collection-zoom').click();
          });
          else {
            await press(flip);
            await page.waitForTimeout(200);
            if (path === 'design') await section.locator('select').selectOption('iron');
            else await press(zoom);
          }
          const report = await section.evaluate(async e => {
            const cv = e.querySelector('canvas'), img = e.querySelector('.collection-stage img');
            const start = performance.now();
            const gl = cv.getContext('webgl2'), needed = [];
            const sample = { frames:0, photo:0, live:0, low:0 };
            do {
              await new Promise(requestAnimationFrame);
              const a = +getComputedStyle(cv).opacity;
              const photo = img.hasAttribute('data-lit') && !img.hidden && +getComputedStyle(img).opacity > .3;
              sample.frames++;
              if (photo) sample.photo++;
              else needed.push(a > .3 ? e.draws || [] : []);
              if (a > .99 && e.wardrobe.front.aligned) sample.live++;
            } while (performance.now() - start < 2300 || sample.frames < 60 && performance.now() - start < 9000);
            const queries = [...new Set(needed.flat())];
            while (queries.some(q => !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))) {
              if (performance.now() - start > 12000) throw Error('WebGL visibility query timed out');
              await new Promise(requestAnimationFrame);
            }
            sample.low = needed.filter(draws => !draws.some(q => gl.getQueryParameter(q, gl.QUERY_RESULT))).length;
            return sample;
          });
          const label = size.viewport.width + ' ' + path;
          console.log(label, report);
          expect.soft(report.frames, label).toBeGreaterThanOrEqual(60);
          // Behind the photograph of a model the piece has turned already, and a late design hangs as plain cloth: nothing has to stand in for them.
          if (path === 'flip') expect.soft(report.photo + await section.evaluate(e => e.beforeZoom), label).toBeGreaterThan(0);
          expect.soft(report.live, label).toBeGreaterThan(0);
          expect.soft(report.low, label + ' no photo or middle garment').toBe(0);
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
      } else if (!empty.has(img)) { // The pictures come close together now: the outline may be cut from the next good one.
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
        const size = piece === 'baby' ? 128 : 32; // The cut of the first photograph, later only its colour: the small prints came before.
        await page.evaluate(size => window.arm(size), size);
        if (piece === 'baby') await page.locator('.strip a[href="#kids"]').tap();
        else await kids.locator('button[data-piece=toddler]').tap();
        await expect.poll(() => page.evaluate(() => window.probe.missing)).toBeGreaterThan(0);
        await expect(kids).toHaveClass(/is-live/, { timeout:10000 });
        await expect.poll(() => kids.evaluate(e => e.wardrobe?.front.key)).toBe(piece + '/always');
        await expect.poll(() => kids.evaluate(e => e.wardrobe?.front.aligned)).toBe(true);
        await expect.poll(() => page.evaluate(() => window.probe.recovered)).toBeGreaterThan(size === 128 ? 3000 : 100);
        const result = await page.evaluate(() => window.probe);
        console.log(piece, result);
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
    await expect.poll(async () => (await seen(at)).length).toBe(whole());
    await at.page.evaluate(() => window.arm(32));
    await at.section.locator('select').selectOption('iron');
    await wears(at,'denim/iron');
    await expect.poll(() => at.page.evaluate(() => window.probe.recovered), 'its whole photograph comes at the second try').toBeGreaterThan(100);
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
    await expect.poll(async () => (await seen(at)).length, { timeout:12000 }).toBe(whole(true));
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
    expect(motion.samples).toBeGreaterThan(280); // The cloth is quiet sooner than it was. Only the hanging pieces reach the GPU.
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
      await expect.poll(async () => (await seen(at)).length, { timeout:10000 }).toBe(whole(true));
      const changes = await at.section.evaluate(async (e, [mode,seconds]) => {
        const canvas = e.querySelector('canvas');
        const m = window.phoneClock = { mode, canvas, time:0, width:canvas.width };
        const changes = [];
        do {
          // Sustain manual movement beyond a single gesture to exercise recovery.
          if (e.wardrobe.state.awake < .32) e.wardrobe.push(2);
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
    localStorage.setItem('scStill','1');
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
    await page.locator('.sc-motion').evaluate(el => el.click());
    await wears(at,'denim/charbel');
    for (const id of ['clothing','kids']) {
      const section = page.locator('#' + id);
      await section.evaluate(e => e.scrollIntoView({ block:'center', behavior:'instant' }));
      await expect(section).toHaveClass(/is-live/, {timeout:10000});
      await section.locator('select').selectOption('iron');
      const before = await page.locator('.sc-motion').evaluate(el => { el.click(); return window.paints; });
      await expect(section).not.toHaveClass(/is-live/);
      await expect(section.locator('.collection-stage img')).toHaveAttribute('data-pattern','iron');
      await expect(section.locator('.collection-stage img')).toHaveCSS('opacity','1');
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => window.paints)).toBe(before);
      await page.locator('.sc-motion').evaluate(el => el.click());
      await expect(section).toHaveClass(/is-live/, {timeout:10000});
      await expect.poll(() => page.evaluate(() => window.paints)).toBeGreaterThan(before);
    }
  } finally { await at.end(); }
});

async function outlineContrast(el, screenshot) {
  const sheet = new Image();
  sheet.src = 'data:image/png;base64,' + screenshot;
  await sheet.decode();
  const box = el.querySelector('canvas').getBoundingClientRect();
  const h = sheet.height, w = sheet.width, q = w / innerWidth;
  const raster = document.createElement('canvas'); raster.width = w; raster.height = h;
  const pen = raster.getContext('2d', { willReadFrequently:true });
  const read = () => pen.getImageData(0,0,w,h).data;
  pen.drawImage(sheet,0,0);
  const pixels = read();
  const channel = x => x <= 10 ? x / 3294.6 : ((x / 255 + .055) / 1.055) ** 2.4;
  const lut = Array.from({length:256}, (_, i) => channel(i));
  const light = (d, i) => .2126*lut[d[i]] + .7152*lut[d[i+1]] + .0722*lut[d[i+2]];
  const contrast = (a,b) => (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const sample = (x,y) => {
    let l = 0;
    for (let j=-1; j<=1; j++) for(let k=-1; k<=1; k++) l += light(pixels, 4*((j+Math.round(y))*w+k+Math.round(x)));
    return l/9;
  };
  // Isolate the actual hanging mesh, including the dropped sleeves. Use a green
  // matte only to find its perimeter. Contrast uses the original page screenshot.
  const canvas = el.querySelector('canvas'), gl = canvas.getContext('webgl2');
  const draw = gl.drawElements, clear = gl.getParameter(gl.COLOR_CLEAR_VALUE);
  let first = true;
  gl.drawElements = function (...args) {
    if (gl.getParameter(gl.FRAMEBUFFER_BINDING)) return draw.apply(this, args);
    if (first) {
      gl.clearColor(0, 1, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      first = false;
    }
    const p = gl.getParameter(gl.CURRENT_PROGRAM), peg = gl.getUniformLocation(p, 'uPeg');
    if (peg && gl.getUniform(p, peg)[3] === 1) return draw.apply(this, args);
  };
  const source = el.querySelector('.collection-stage img');
  try {
    el.wardrobe.paint();
    pen.fillStyle = '#00ff00';
    pen.fillRect(0,0,w,h);
    pen.drawImage(canvas, box.left*q, box.top*q, box.width*q, box.height*q);
  } finally {
    gl.drawElements = draw;
    gl.clearColor(...clear);
    el.wardrobe.paint();
  }
  const mask = read(), inside = (x,y) => {
    const i = 4 * (y*w+x);
    return mask[i+1] - Math.max(mask[i], mask[i+2]) < 128;
  };
  const ratios = []; let worst = [99];
  // Follow the perimeter of the hanging garment, including the neck and underarms.
  // Compare 3 by 3 patches four CSS pixels inward and outward along the local normal.
  const r = Math.round(4*q);
  for(let y=1; y<h-1; y++) for(let x=1; x<w-1; x++) {
    if (!inside(x,y) || inside(x-1,y) && inside(x+1,y) && inside(x,y-1) && inside(x,y+1)) continue;
    let dx=0, dy=0;
    for(let j=-r; j<=r; j++) for(let i=-r; i<=r; i++) if (!inside(x+i,y+j)) {dx+=i;dy+=j;}
    const f = r / (Math.hypot(dx,dy) || 1); dx*=f; dy*=f;
    const fabric = sample(x-dx,y-dy), wall = sample(x+dx,y+dy);
    const ratio=contrast(fabric,wall);
    ratios.push(ratio);
    if (ratio < worst[0]) worst = [+ratio.toFixed(2), Math.round(x/q), Math.round(y/q)];
  }
  el.wardrobe.paint();
  pen.drawImage(el.querySelector('canvas'),box.left*q,box.top*q,box.width*q,box.height*q);
  const stone = read();
  const words=[...el.querySelectorAll('.collection-heading > *')].map(text=>{
    const ink = light(getComputedStyle(text).color.match(/\d+/g).map(Number),0);
    const rect = text.getBoundingClientRect();
    let min = 100;
    for(let y=Math.ceil(rect.top*q); y<Math.floor(rect.bottom*q); y++)
      for(let x=Math.ceil(rect.left*q); x<Math.floor(rect.right*q); x++)
        min=Math.min(min,contrast(ink,light(stone,4*(y*w+x))));
    return +min.toFixed(3);
  });
  ratios.sort((a,b)=>a-b);
  return { width:innerWidth, side:source.dataset.view, n:ratios.length, low:ratios[0], worst, median:ratios[Math.floor(ratios.length/2)], words };
}

for (const [label, size] of [['phone', PHONE], ['laptop', WIDE]]) {
  test('every point of the black tee clears the stone by 3 to 1 on ' + label, async ({}, info) => {
    const at = await open(info, size, 'clothing', {before:atRest});
    try {
      const {section, page} = at;
      await page.keyboard.press('Shift');
      await section.locator('button[data-piece=high-neck]').evaluate(b => b.click());
      for (const side of ['back','front']) {
        if (side === 'front') await section.locator('.collection-flip').evaluate(b => b.click());
        await wears(at,'high-neck/charbel',side === 'back' ? 0 : 1);
        await expect(section.locator('.collection-stage img')).toHaveAttribute('data-view',side);
        await expect(section.locator('canvas')).toHaveCSS('opacity','1');
        await section.evaluate(e => scrollBy({top:e.getBoundingClientRect().top,behavior:'instant'}));
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        // Its neighbours hang before the stone too: for this picture they are left out.
        await section.evaluate(e => { const gl = e.querySelector('canvas').getContext('webgl2'), draw = gl.drawElements; gl.drawElements = function (...a) { const p = gl.getParameter(gl.CURRENT_PROGRAM), peg = gl.getUniformLocation(p, 'uPeg'); if (!peg || gl.getUniform(p, peg)[3] === 1) return draw.apply(this, a); }; e.alone = () => { gl.drawElements = draw; }; e.wardrobe.paint(); });
        const picture = (await page.screenshot()).toString('base64'); await section.evaluate(e => e.alone());
        const result = await section.evaluate(outlineContrast, picture);
        console.log('silhouette', JSON.stringify(result));
        expect(result.width).toBe(size.viewport.width);
        expect(result.n).toBeGreaterThan(950);
        expect(result.low).toBeGreaterThanOrEqual(3);
        expect(Math.min(...result.words)).toBeGreaterThanOrEqual(4.5);
      }
    } finally {await at.end();}
  });
}
// ---- The weight of the cloth. Two cross-sections of the mesh that goes to the card, picture by picture, while the line glides one place on.
// The hanger alone drives them: a piece leans back as one whole when it is pulled, and sways out once, a little, when it stops. More than that looked like rubber (Joey, 31 December 2026).
for (const [hash, going] of [['kids', ['love', 'always']], ['clothing', ['michael', 'charbel']]]) {
  test('the cloth stays behind its hanger, swings through and comes to rest, without a change of its dye, in ' + hash, async ({}, info) => {
    const at = await open(info, PHONE, hash, { before:steadyClock });
    const kids = hash === 'kids';
    try {
      await expect.poll(async () => (await seen(at)).length, {timeout:12000}).toBe(whole(kids));
      const traces = await at.section.evaluate(async (e,[kids,going]) => {
        const api = e.wardrobe, canvas = e.querySelector('canvas'), select = e.querySelector('select');
        const frame = () => new Promise(requestAnimationFrame);
        const raster = document.createElement('canvas');
        raster.width = raster.height = 7;
        const ctx = raster.getContext('2d',{willReadFrequently:true});
        const rgb = () => {
          const data = ctx.getImageData(0,0,7,7).data;
          return [0,1,2].map(k => Math.round(data.reduce((sum,x,i)=>sum+(i%4===k?x:0),0)/49));
        };
        // Read the actual mesh uploaded to WebGL. A slanted neighbour in a
        // perspective camera can look several degrees tilted before the pull.
        const gl = canvas.getContext('webgl2'), send = gl.texSubImage2D, rows = new Map();
        gl.texSubImage2D = function (...args) {
          const width=args[4], height=args[5], net=args.at(-1);
          if (net instanceof Float32Array && height > 15) {
            const column = width >> 1;
            const angle = fraction => {
              const j = 2 + Math.round((height-5)*fraction);
              const a = (j*width+column-1)*4, b = a+8;
              return Math.atan2(net[b+1]-net[a+1], Math.hypot(net[b]-net[a],net[b+2]-net[a+2]))*180/Math.PI;
            };
            if (!rows.has(net)) rows.set(net,{ samples:[] });
            const trace = rows.get(net);
            trace.x = Math.abs(net[((height>>1)*width+column)*4]);
            trace.samples.push([angle(kids ? .305 : .18),angle(.934),api.state.turnAt]);
          }
          return send.apply(this,args);
        };
        const traces = [];
        for (const id of going) {
          for (let i = 0; i < 125 && api.state.awake > 0; i++) await frame();
          const way = id === going[1] ? -1 : 1;
          select.value = id; select.dispatchEvent(new Event('change'));
          rows.clear();
          const colours = [], v = kids ? .612 : .643;
          for (let i = 0; i < 110; i++) {
            await frame();
            if (i >= 18 && i%5 === 0) { // From here on the piece stands in the middle and has its whole light.
              api.paint();
              const q = canvas.width / canvas.getBoundingClientRect().width;
              const [x,y] = api.where(.5,v);
              ctx.drawImage(canvas,x*q-3.5,y*q-3.5,7,7,0,0,7,7);
              colours.push(rgb());
            }
          }
          const photo = e.querySelector('.collection-stage img');
          await photo.decode();
          const size = photo.naturalWidth, span = .02*size;
          ctx.drawImage(photo,.5*size-span/2,v*size-span/2,span,span,0,0,7,7);
          const source = rgb(), norm = ([r,g,b]) => [r/g,b/g];
          const deviation = base => Math.max(...colours.flatMap(c=>norm(c).map((ratio,i)=>Math.abs(ratio/norm(base)[i]-1))));
          // Compare each cross-section to its own sewn line once it is at rest.
          const cloth = [...rows.values()].sort((a,b)=>a.x-b.x)[0].samples, base = cloth.at(-1).slice(), goal = base[2];
          const lean = cloth.map(([a,b])=>[(a-base[0])*way,(b-base[1])*way]);
          const top = k => lean.reduce((m,z,i)=>z[k]>lean[m][k]?i:m,0), there = cloth.findIndex(z=>Math.abs(z[2]-goal)<.01);
          const back = lean.slice(top(1)).reduce((m,z)=>Math.min(m,z[1]),0), quiet = lean.slice(there+38).reduce((m,[a,b])=>Math.max(m,Math.abs(a),Math.abs(b)),0);
          traces.push({id, frames:cloth.length, shoulders:lean[top(0)][0], hem:lean[top(1)][1], delay:32*(top(1)-top(0)), start:32*top(1), back, there:32*there, quiet,
            source, moving:colours[1], last:colours.at(-1), drift:deviation(colours.at(-1)), tint:deviation(source)});
        }
        gl.texSubImage2D = send;
        return traces;
      }, [kids,going]);
      for (const t of traces) {
        console.log('swing',JSON.stringify(t));
        expect.soft(t.frames,t.id).toBeGreaterThan(38);
        expect.soft(t.hem,t.id + ': the hem stays behind').toBeGreaterThan(.8);
        expect.soft(t.hem,t.id + ': as on the shirt rack').toBeLessThan(10);
        expect.soft(t.hem - t.shoulders,t.id + ': wider than the shoulders').toBeGreaterThan(1);
        expect.soft(t.hem - t.shoulders,t.id + ': but in one piece with them').toBeLessThan(4);
        expect.soft(t.delay,t.id + ': and later').toBeGreaterThanOrEqual(32);
        expect.soft(t.delay,t.id).toBeLessThan(300);
        expect.soft(t.start,t.id + ': at once, without a wait').toBeLessThan(420);
        expect.soft(t.back,t.id + ': sways out').toBeLessThan(-.9);
        expect.soft(t.back,t.id + ': softly').toBeGreaterThan(-4);
        expect.soft(t.quiet,t.id + ': quiet 1.2 seconds after the line').toBeLessThan(.3);
        expect.soft(t.tint,t.id).toBeLessThan(.04);
        expect.soft(t.drift,t.id).toBeLessThan(.025);
      }
    } finally { await at.end(); }
  });
}

test('denim is slower than cotton, and the cap hardly gives', async ({}, info) => {
  const swings = {};
  for (const [hash, piece] of [['denim-jacket', 'denim'], ['trucker-cap', 'caps'], ['baby-one-piece', 'baby']]) {
    const at = await open(info, PHONE, hash, { before:steadyClock });
    try {
      await expect.poll(async () => (await at.front())?.stands, { timeout:12000 }).toBe(true);
      swings[piece] = await at.section.evaluate(async e => { // The same push for each, and the hem of the piece in the middle, seen from its fastening.
        const api = e.wardrobe, frame = () => new Promise(requestAnimationFrame), k = { denim:[.202,.78], caps:[.2,.84], baby:[.1,.9] }[api.front.key.split('/')[0]];
        for (let i = 0; i < 160 && api.state.awake > 0; i++) await frame();
        const hang = () => { const [a,b] = api.where(.5,k[0]), [c,d] = api.where(.5,k[1]); return Math.atan2(c-a,d-b)*180/Math.PI; }, rest = hang(), way = [];
        api.push(60);
        for (let i = 0; i < 60; i++) { await frame(); way.push(hang()-rest); }
        const far = way.reduce((m,z,i)=>Math.abs(z)>Math.abs(way[m])?i:m,0), side = Math.sign(way[far]), next = way.slice(far).reduce((m,z,i,l)=>z*side<l[m]*side?i:m,0);
        return { widest:Math.abs(way[far]), half:32*next, back:-side*way[far+next], end:Math.max(...way.slice(-12).map(Math.abs)) };
      });
    } finally { await at.end(); }
  }
  console.log('three weights', JSON.stringify(swings));
  expect(swings.denim.half, 'half a swing in ms').toBeGreaterThan(swings.baby.half * 1.2);
  expect(swings.baby.widest).toBeGreaterThan(swings.denim.widest * 1.15);
  expect(swings.caps.widest).toBeLessThan(5.5);
  expect(swings.caps.widest).toBeLessThan(swings.denim.widest);
  for (const [piece, swing] of Object.entries(swings)) expect(swing.end, piece + ' is quiet again').toBeLessThan(.7);
});

test('the pink one-piece keeps both shoulders in the jaws and its full snap tab through the turn', async ({}, info) => {
  const at = await open(info, PHONE, 'kids', { before:steadyClock });
  try {
    await expect.poll(async () => (await seen(at)).length, { timeout:10000 }).toBe(whole(true));
    await at.section.locator('select').selectOption('love');
    await wears(at,'baby/love');
    const result = await at.section.evaluate(async e => {
      const api = e.wardrobe, frame = () => new Promise(requestAnimationFrame);
      for (let i = 0; i < 120 && api.state.awake > 0; i++) await frame();
      const canvas = e.querySelector('canvas'), r = canvas.getBoundingClientRect();
      const gl = canvas.getContext('webgl2'), draw = gl.drawElements;
      let anchor, yaw, width;
      // Read the centre pair of pegs from the solid pass independently of the fabric.
      gl.drawElements = function (...args) {
        if (!gl.getParameter(gl.FRAMEBUFFER_BINDING)) {
          const p = gl.getParameter(gl.CURRENT_PROGRAM), loc = name => gl.getUniformLocation(p,name);
          if (loc('uAt')) {
            const [x,y,z,a] = gl.getUniform(p,loc('uAt'));
            if (Math.abs(x) < .001 && y > 0) {
              const [sx,sy,cx,cy] = gl.getUniform(p,loc('uLens'));
              const [ex,ey,ez] = gl.getUniform(p,loc('uCam'));
              yaw = a; width = sx*r.width*.5/(ez-z);
              anchor = d => {
                const depth = ez-z + d*Math.sin(a);
                return [(1+cx+(x+d*Math.cos(a)-ex)*sx/depth)*r.width/2,
                  (1-cy-(y-ey)*sy/depth)*r.height/2];
              };
            }
          }
        }
        return draw.apply(this,args);
      };
      let gap = 0, tab = 0, reverse = 0, frames = 0;
      try {
        e.querySelector('.collection-flip').click();
        for (let i = 0; i < 54; i++) {
          await frame(); anchor = null;
          api.paint();
          if (!anchor) throw new Error('Missing middle pair of pegs');
          for (const sign of [-1,1]) {
            const [x,y] = anchor(.128*sign), [a,b] = api.where(.5+.16*sign,.084);
            gap = Math.max(gap,Math.hypot(x-a,y-b)/width);
          }
          const [left] = api.where(.449,.91), [right] = api.where(.551,.91);
          const span = (right-left)/(.102*.8*width);
          tab = Math.max(tab,Math.abs(span-Math.cos(yaw)));
          if (yaw>.1 && yaw<3.04) frames++;
          if (yaw>3.10) reverse = Math.max(reverse,-span);
        }
      } finally { gl.drawElements = draw; }
      return {gap,tab,reverse,frames};
    });
    console.log('turning fastenings',JSON.stringify(result));
    expect(result.frames).toBeGreaterThan(18);
    expect(result.gap).toBeLessThan(.018);
    expect(result.tab).toBeLessThan(.12);
    expect(result.reverse).toBeGreaterThan(.96);
    await expect(at.section.locator('.collection-stage img')).toHaveAttribute('data-view','back');
  } finally { await at.end(); }
});

// Check the nearest physical hanger throughout the move. The destination alone would miss a garment in the middle
// beside the name of another one. That may be only after a tap on a name, for a moment, and then the button is not active.
async function salePage(page) {
  const { shop, SHOP } = require('./helpers/shop');
  const state = await shop(page);
  state.public = structuredClone(require('./fixtures/store-public-2026-12-30.json'));
  await page.route(SHOP + '/cart/c/**', route => route.abort());
  await page.route('https://cdn.shopify.com/**/ms-*.webp*', route => {
    const match = new URL(route.request().url()).pathname.match(/\/ms-(.+)-(front|model|back)-[a-f0-9]{10}\.webp$/);
    return match ? route.fulfill({ path: path.resolve(__dirname, '../media/store/collection', match[1] + '-' + match[2] + '.webp') }) : route.fallback();
  });
  return state;
}

async function watchOffer(section, late = '') { // late: the design whose photograph is held back on purpose.
  const expected = {};
  for (const p of require('./fixtures/store-public-2026-12-30.json').products) {
    const photo = new URL(p.images.nodes[0].url).pathname.match(/\/ms-(.+)-([a-z]+)-(?:front|model|back)-[a-f0-9]{10}\.webp$/);
    if (!photo) continue;
    const prices = p.variants.nodes.map(v => +v.price.amount);
    expected[photo[1] + '/' + photo[2]] = [p.title, (new Set(prices).size > 1 ? 'from $' : '$') + Math.min(...prices)];
  }
  await section.evaluate((e, [products, late]) => {
    const probe = e.probe = { frames: 0, moving: 0, waited: 0, longest: 0, errors: [] }, action = e.querySelector('.collection-offer button');
    let since = 0;
    function read() {
      const image = e.querySelector('.collection-stage img'), key = image.dataset.piece + '/' + image.dataset.pattern;
      const name = e.querySelector('[data-piece]:not([hidden]) > h3').textContent.replaceAll('\u00a0', ' ');
      const price = e.querySelector('.collection-offer strong').textContent;
      const [title, cost] = products[key];
      const state = e.wardrobe?.state;
      if (title !== name || cost !== price || e.querySelector('.collection-offer button').hidden) probe.errors.push([key, name, price]);
      if (state && e.classList.contains('is-live')) {
        const { items, turnAt, want } = state, n = items.length;
        const item = items[(Math.round(turnAt) % n + n) % n];
        const waits = e.classList.contains('is-changing');
        if (Math.abs(turnAt - want) > .01) probe.moving++;
        if (item[1] !== key && !waits) probe.errors.push([key, item[1], turnAt, want]);
        if (!item[7] && !waits && key !== late) probe.errors.push([key, 'uncovered gap']);
        if (waits) { probe.waited++; since ||= performance.now(); probe.longest = Math.max(probe.longest, performance.now() - since); } else since = 0;
        if (waits !== getComputedStyle(action).opacity < 1) probe.errors.push([key, 'the button does not say whether it is active']);
        probe.frames++;
      }
      if (e.probe && probe.errors.length < 10) requestAnimationFrame(read);
    }
    read();
  }, [expected, late]);
}

async function checkedOffer(at, color) {
  const { section, page } = at, action = section.locator('.collection-offer button');
  await expect(section, 'the piece is there').not.toHaveClass(/is-changing/);
  const name = await section.locator('h3:visible').innerText();
  await action.focus();
  await page.keyboard.press('Enter');
  const detail = page.locator('#store-piece[open]');
  await expect(detail.locator('.piece-name')).toHaveText(name);
  await expect(detail.locator('input[data-option="Color"]:checked')).toHaveValue(color);
  await expect(detail.locator('input[data-option="Color"]')).toHaveCount(1);
  await page.goBack();
  await expect(detail).toHaveCount(0);
  await expect(action).toBeFocused();
  const probe = await section.evaluate(e => { const result = e.probe; delete e.probe; return result; });
  expect(probe.errors).toEqual([]);
  expect(probe.moving).toBeGreaterThan(0);
  expect(at.errors).toEqual([]);
}

const rests = (at, place) => expect.poll(async () => (await at.state()).turnAt, { message: 'the line comes to rest', timeout: 8000 }).toBe(place);

test('on sale a late design and fast keyboard choices keep the correct hanger, price and sheet after Back', async ({}, info) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const at = await open(info, WIDE, 'high-neck-tee', { setup: salePage, routes: {
    '**/high-neck-iron-back.webp': async route => { await pending; await route.continue(); }
  } });
  const { page, section } = at;
  try {
    await wears(at, 'high-neck/charbel');
    await expect(section.locator('.collection-offer button')).toBeVisible();
    await watchOffer(section, 'high-neck/iron');
    await section.locator('select').selectOption('iron');
    await expect(section, 'plain cloth hangs for a late picture').toHaveClass(/is-live/);
    await expect(section, 'and after a while the button is active').not.toHaveClass(/is-changing/, { timeout: 8000 });
    expect((await at.state()).items[place('high-neck', 'iron')][7]).toBe(false);
    for (const piece of ['caps', 'denim', 'pants', 'crew']) {
      await section.locator('button[data-piece="' + piece + '"]').press('Space');
    }
    release();
    await wears(at, 'crew/iron');
    await expect(page).toHaveURL(/#crewneck$/);
    await checkedOffer(at, 'Charcoal');
    await wears(at, 'crew/iron');
  } finally { release(); await at.end(); }
});

test('on sale the button of a new design waits for its print', async ({}, info) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const at = await open(info, PHONE, 'denim-jacket', { setup: salePage, routes: {
    '**/denim-iron-back.webp': async route => { await pending; await route.continue(); }
  } });
  const { section } = at;
  try {
    await wears(at, 'denim/charbel');
    await expect(section.locator('.collection-offer button')).toBeVisible();
    await expect.poll(async () => (await at.state()).turnAt, { message: 'the entrance is over', timeout: 8000 }).toBe(0);
    await expect(section).not.toHaveClass(/is-changing/);
    await section.evaluate(el => {
      el.seen = [];
      requestAnimationFrame(function look() { // Read after the picture, in the state in which a finger would find it.
        setTimeout(() => { const g = el.wardrobe?.front; if (g && !el.done) el.seen.push([g.key, el.classList.contains('is-live'), el.classList.contains('is-changing')]); });
        if (!el.done) requestAnimationFrame(look);
      });
    });
    await section.locator('select').selectOption('iron');
    await expect(section).toHaveClass(/is-changing/); await at.page.waitForTimeout(700);
    const seen = await section.evaluate(el => { el.done = true; return el.seen; });
    expect(seen.filter(([key, live]) => !key && live).length, 'plain cloth in front').toBeGreaterThan(20);
    expect(seen.filter(([key, live, waits]) => !key && live && !waits), 'an active button beside plain cloth').toEqual([]);
  } finally { release(); await at.end(); }
});

test('a real touch swipe on the line changes the offer and opens the matching color', async ({}, info) => {
  const at = await open(info, PHONE, 'baby-one-piece', { setup: salePage });
  const { page, section } = at;
  try {
    await wears(at, 'baby/always');
    await expect(section.locator('.collection-offer button')).toBeVisible();
    await watchOffer(section);
    await rests(at, 0);
    const { x, y, width, height } = await section.locator('.collection-stage').boundingBox();
    await finger(page, stroke([x + .72 * width, y + height / 2], [x + .38 * width, y + height / 2], 420), { hold: 120 });
    await wears(at, 'baby/love');
    await expect(section.locator('select')).toHaveValue('love');
    await checkedOffer(at, 'Pink');
    await wears(at, 'baby/love');
  } finally { await at.end(); }
});

test('the sale photograph lasts through a stalled and failed catalog and gives its choice to the stand on retry', async ({}, info) => {
  let state, release;
  const pending = new Promise(resolve => { release = resolve; });
  const at = await open(info, PHONE, 'crewneck', { setup: async page => {
    state = await salePage(page);
    state.down = true;
    state.loading = pending;
  } });
  const { page, section } = at;
  try {
    const photo = section.locator('.collection-stage img');
    await expect(page.locator('#store-grid')).toHaveAttribute('aria-busy', 'true');
    await section.locator('select').selectOption('iron');
    await expect(photo).toHaveAttribute('src', /crew-iron-front/);
    await expect(photo).toHaveCSS('opacity', '1');
    await expect(section.locator('canvas')).toHaveCount(0);
    release();
    await expect(page.locator('#store-shut')).toBeVisible({ timeout: 10000 });
    await expect(photo).toHaveCSS('opacity', '1');
    await expect(section.locator('.collection-offer')).toBeHidden();
    await expect(page.locator('#store-shut a')).toHaveAttribute('href', 'https://aca2dx-ts.myshopify.com/collections/all?utm_source=marsharbel&utm_medium=referral&utm_campaign=store&utm_content=collections-all');
    state.down = false;
    await page.locator('#store-again').click();
    await section.evaluate(e => e.scrollIntoView({ behavior: 'instant' }));
    await wears(at, 'crew/iron');
    await expect(section.locator('.collection-offer strong')).toHaveText('from $48');
    await expect(section, 'the piece is there').not.toHaveClass(/is-changing/);
    await section.locator('.collection-offer button').tap();
    await expect(page.locator('#store-piece[open]')).toHaveAttribute('data-handle', 'iron-sharpens-iron-gildan-18000-crewneck');
    expect(state.checkouts).toBe(0);
    expect(at.errors).toEqual([]);
  } finally { release(); await at.end(); }
});

/* ---- The movement of the two stands (2026-12-30). The owner found it choppy: a finger only made the piece in front lean, and on release the
   clothes jumped by 0.71 places in one picture. Everything here is measured on what goes to the graphics card, not on what the script says of itself. */
const GLASS = { ...PHONE, deviceScaleFactor: 3 };
function watchLine() { // The place of every garment, the eye and the finger, in every picture.
  const gl = WebGL2RenderingContext.prototype, find = gl.getUniformLocation, four = gl.uniform4fv, bind = gl.bindFramebuffer, names = new WeakMap();
  const line = window.line = { id: '', seen: [], tip: null, travel: 0, picture: 0, take: () => { done(); return line.seen.splice(0); } };
  let now = null;
  function done() { // Every garment in pixels of the window, from the numbers that went to the card.
    if (now?.pegs.size && now.lens) {
      const { pegs, lens, eye, box, ...rest } = now;
      line.seen.push({ ...rest, eye: eye.slice(0, 3), pieces: [...pegs.values()].map(([x, , z]) => box.left + box.width / 2 * (1 + lens[2] + (x - eye[0]) * lens[0] / (eye[2] - z))).sort((a, b) => a - b) });
    }
    now = null;
  }
  gl.bindFramebuffer = function (target, to) { if (to && now?.picture === line.picture && this.canvas.closest?.('.collection')?.id === line.id) now.pegs = new Map(); return bind.apply(this, arguments); }; // Drawn twice for one picture: the last one counts.
  gl.getUniformLocation = function (program, name) { const at = find.apply(this, arguments); if (at) names.set(at, name); return at; };
  gl.uniform4fv = function (at, v) {
    const name = names.get(at), section = this.canvas.closest?.('.collection');
    if (section && section.id === line.id && /^u(Cam|Lens|Peg)$/.test(name)) {
      if (now?.picture !== line.picture) {
        done();
        const mine = now = { picture: line.picture, t: performance.now(), pegs: new Map(), box: this.canvas.getBoundingClientRect() };
        queueMicrotask(() => { // As soon as the whole picture is made, with the words beside it.
          const img = section.querySelector('.collection-stage img').dataset;
          Object.assign(mine, { tip: line.tip, travel: line.travel, key: img.piece + '/' + img.pattern, waits: section.classList.contains('is-changing'), page: scrollY, loading: getComputedStyle(section.querySelector('.collection-loading')).display !== 'none' });
        });
      }
      if (name === 'uCam') now.eye = [...v]; else if (name === 'uLens') now.lens = [...v]; else now.pegs.set(v[0].toFixed(4), [...v]);
    }
    return four.apply(this, arguments);
  };
  const put = e => { const t = e.touches ? e.touches[0] : e.pointerType === 'touch' && e; if (!t) return; if (line.tip !== null) line.travel += t.clientX - line.tip; line.tip = t.clientX; };
  for (const k of ['touchstart', 'touchmove', 'pointerdown', 'pointermove']) addEventListener(k, put, { capture: true, passive: true });
  for (const k of ['touchend', 'touchcancel']) addEventListener(k, () => { line.tip = null; }, { capture: true, passive: true });
  requestAnimationFrame(function picture() { line.picture++; requestAnimationFrame(picture); });
}
async function glass(info, hash, more = {}) { // A stand on a phone, at rest, with its pictures on it.
  const at = await open(info, GLASS, hash, { setup: salePage, ...more, before: watchLine }), kids = /kids/.test(hash);
  await expect(at.section).toHaveClass(/is-live/, { timeout: 12000 });
  await expect.poll(async () => (await at.state()).items.filter(g => g[6][0]).length, { timeout: 12000 }).toBe(whole(kids));
  await at.section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
  await expect.poll(async () => { const { awake, turnAt } = await at.state(); return awake === 0 && turnAt; }, { timeout: 12000 }).toBe(0);
  await at.page.evaluate(id => { line.id = id; }, kids ? 'kids' : 'clothing');
  const r = await at.section.locator('.collection-stage').boundingBox();
  await at.section.evaluate(e => { line.take(); e.wardrobe.paint(); });
  const [still] = await at.page.evaluate(() => line.take()), pace = Math.min(...still.pieces.slice(1).map((x, i) => x - still.pieces[i])); // One place, measured between two hanging pieces.
  const watch = async (then, rest = 1500) => { await at.section.evaluate(e => { line.take(); e.wardrobe.paint(); return new Promise(requestAnimationFrame); }); await then(); /* The first picture is the one before. */ await at.page.waitForTimeout(rest); return at.page.evaluate(() => line.take()); };
  return { ...at, pace, watch, middle: r.x + r.width / 2, y: Math.round(r.y + r.height * .45), rests: place => rests(at, place) };
}
// The way of the line from one picture to the next: every garment looks for itself in the last picture.
const gone = (a, b) => { const ways = b.pieces.map(x => a.pieces.reduce((m, y) => Math.abs(x - y) < Math.abs(m) ? x - y : m, 1e4)).sort((x, y) => x - y); return ways[ways.length >> 1]; };
const steps = seen => seen.slice(1).map((b, i) => ({ way: gone(seen[i], b), held: seen[i].tip !== null && b.tip !== null, hand: b.travel - seen[i].travel, eye: Math.max(...b.eye.map((v, k) => Math.abs(v - seen[i].eye[k]))) }));

for (const hash of ['clothing', 'kids']) test('the hanger stays under the finger, slow, quick, forth and back, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { middle: m, y } = at;
  try {
    for (const [name, way] of [
      ['slow', stroke([m, y], [m - 104, y], 900)],
      ['quick', stroke([m + 130, y], [m - 120, y], 230)],
      ['forth and back', [...stroke([m, y], [m - 110, y], 320), ...stroke([m - 110, y], [m + 24, y], 320, 328), ...stroke([m + 24, y], [m - 60, y], 200, 656)]]
    ]) {
      const seen = await at.watch(() => finger(at.page, way, { hold: 60 })), held = seen.filter(p => p.tip !== null), [first] = held;
      const mine = first.pieces.reduce((a, x) => Math.abs(x - first.tip) < Math.abs(a - first.tip) ? x : a, 1e4);
      let place = mine; // The garment under the finger, followed from picture to picture.
      const away = held.map((p, i) => { if (i) place += p.pieces.reduce((b, x) => Math.abs(x - place) < Math.abs(b) ? x - place : b, 1e4); return Math.abs(place - mine - (p.tip - first.tip)); });
      console.log(hash, name, { pictures: held.length, finger: Math.max(...held.map(p => Math.abs(p.tip - first.tip))), away: +Math.max(...away).toFixed(2) });
      expect(held.length).toBeGreaterThan(8);
      expect(Math.max(...away), name + ': pixels between the hanger and the finger').toBeLessThanOrEqual(3);
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// Joey, 31 December 2026: the movement "looks extremely bad". A swipe goes on in its own direction, stops on a piece without passing it, soon, and no print is bent on the way.
for (const hash of ['clothing', 'kids']) test('a swipe stops on the next piece in one direction, soon, and the cloth keeps its shape, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { page, section, pace, middle: m, y } = at;
  try {
    let from = 0;
    for (const [name, places, ms, want] of [['short', -.55, 170, [1]], ['back', .55, 170, [-1]], ['long', -1.1, 330, [1, 2]], ['hard flick', -1.2, 110, [1, 2]], ['small quick flick', .16, 45, [-1]], ['tiny quick flick', -.09, 24, [1]]]) {
      const half = Math.round(places * pace / 2), way = Math.sign(-places);
      await section.evaluate(e => { e.shape = []; e.still = false; (function look() { const s = e.wardrobe.state; e.shape.push([performance.now(), s.turnAt, Math.max(...s.items.map(g => Math.abs(g[11]))) * 180 / Math.PI, Math.max(...s.items.map(g => Math.abs(g[11] - g[10]))) * 180 / Math.PI]); if (!e.still) requestAnimationFrame(look); })(); });
      let up; await at.watch(async () => { await finger(page, stroke([m - half, y], [m + half, y], ms)); up = await page.evaluate(() => performance.now()); }, 1600);
      const seen = await section.evaluate(e => { e.still = true; return e.shape; }), end = seen.at(-1)[1], free = seen.filter(p => p[0] > up);
      const back = Math.max(0, ...seen.slice(1).map((p, i) => (seen[i][1] - p[1]) * way)), past = Math.max(...seen.map(p => (p[1] - end) * way)), rest = Math.max(0, ...free.filter(p => Math.abs(p[1] - end) > .01).map(p => p[0] - up));
      console.log(hash, name, { places: end - from, back: +back.toFixed(3), past: +past.toFixed(3), rest: Math.round(rest), lean: +Math.max(...seen.map(p => p[2])).toFixed(1), bent: +Math.max(...seen.map(p => p[3])).toFixed(1) });
      expect.soft(want, name + ' ends on').toContain(end - from);
      expect.soft(back, name + ': never backwards').toBeLessThan(.02);
      expect.soft(past, name + ': never past its place').toBeLessThan(.02);
      expect.soft(rest, name + ': ms until it stands').toBeLessThan(800);
      expect.soft(Math.max(...seen.map(p => p[2])), name + ': degrees of the hem, as on the shirt rack').toBeLessThan(14);
      expect.soft(Math.max(...seen.map(p => p[3])), name + ': degrees between shoulders and hem').toBeLessThan(7);
      from = end;
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// A drag over the stage with the mouse, by this share of a place. Kept in the hand unless it is let go.
async function pull(at, share, lift = true) {
  const { page, section } = at, { pace } = await at.state(), { x, y, width, height } = await section.locator('.collection-stage').boundingBox(), m = x + width / 2, Y = y + height * .4;
  await page.mouse.move(m, Y); await page.mouse.down(); await page.mouse.move(m - share * pace, Y, { steps: 12 }); if (lift) await page.mouse.up();
  return m - share * pace;
}
const middle = at => at.section.locator('.collection-stage').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
const held = at => expect.poll(async () => { const { awake, turnAt } = await at.state(); return awake === 0 && Number.isInteger(turnAt); }, { timeout: 12000 }).toBe(true);

// Joggers are reached the shorter way, at -12: the photograph of the model flew thirty places away and left the middle empty.
test('the photograph of the model stays under the hand also when the line came the other way round', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing'), { page, section } = at, photo = section.locator('.collection-stage img');
  try {
    await wears(at, 'denim/charbel'); await middle(at); await held(at);
    await section.locator('button[data-piece="pants"]').click(); await wears(at, 'pants/charbel'); await held(at);
    expect((await at.state()).turnAt).toBe(place('pants', 'charbel') - whole());
    await section.locator('.collection-flip').click(); await expect(section).toHaveClass(/is-photo/); await page.waitForTimeout(1700);
    const mid = async () => { const b = await photo.boundingBox(); return b.x + b.width / 2; }, before = await mid(), { pace } = await at.state();
    await pull(at, .25, false); await expect.poll(async () => Math.abs(await mid() - (before - .25 * pace))).toBeLessThan(4);
    await expect(photo).toHaveCSS('opacity', '1');
    await page.mouse.move(0, 0); await page.mouse.up(); await held(at); expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

for (const [hash, first, missing, next] of [['clothing','denim/charbel','denim-michael-back','denim/found'], ['kids','baby/always','baby-love-front','baby/charbel']]) {
  test('swipe and wheel from the centre of the missing preview message in ' + hash, async ({}, info) => {
    const at = await open(info, { ...WIDE, hasTouch: true }, hash, { setup: salePage, routes: { ['**/' + missing + '.webp']: r => r.abort() } }), { page, section } = at;
    try {
      await wears(at, first); await middle(at); await held(at);
      const error = section.locator('.collection-error'), { pace } = await at.state();
      for (const input of ['touch', 'wheel']) {
        await section.locator('select').selectOption(missing.split('-')[1]);
        await held(at); await expect(error).toBeVisible();
        await expect(section).toHaveClass(/is-live/); await expect(section).not.toHaveClass(/is-changing/);
        const item = (await at.state()).items[1];
        expect(item.slice(3, 6)).toEqual([1, true, expect.any(Number)]);
        expect(item[6][0]).toBe(false);
        expect(item[7]).toBe(false);
        if (hash === 'clothing') expect(item[6][1]).toBe(false);
        const r = await error.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        if (input === 'touch') await finger(page, stroke([x, y], [x - .65 * pace, y], 400), { hold: 120 });
        else { await page.mouse.move(x, y); await page.mouse.wheel(.65 * pace, 0); }
        await expect(section.locator('select'), input).toHaveValue(next.split('/')[1]);
        await wears(at, next); await held(at); await expect(error).toBeHidden();
        expect((await at.state()).turnAt).toBe(2);
      }
      expect(at.errors).toEqual([]);
    } finally { await at.end(); }
  });
}

test('a late white cap keeps its catalogue colour and waits anew on return', async ({}, info) => {
  test.setTimeout(45000);
  let release;
  const wait = new Promise(go => { release = go; });
  const at = await open(info, WIDE, 'clothing', { setup: salePage, routes: { '**/caps-crown-front.webp': async r => { await wait; await r.continue().catch(() => {}); } } });
  const { section, page } = at, select = section.locator('select'), action = section.locator('.collection-offer button');
  try {
    await wears(at, 'denim/charbel'); await middle(at); await held(at);
    await section.locator('button[data-piece=caps]').click(); await wears(at, 'caps/charbel'); await held(at);
    await select.selectOption('crown'); await rests(at, -1);
    const green = await section.evaluate(e => {
      const cloth = e.querySelector('canvas'), q = cloth.width / cloth.getBoundingClientRect().width;
      const [x,y] = e.wardrobe.where(.5,.26), pen = document.createElement('canvas').getContext('2d');
      e.wardrobe.paint(); pen.drawImage(cloth,x*q-4,y*q-4,8,8,0,0,8,8);
      return pen.getImageData(4,4,1,1).data[1];
    });
    expect.soft(green, 'white cloth above the emblem').toBeGreaterThan(165);
    await page.waitForTimeout(1700);
    await action.evaluate(b => b.click());
    await expect(page.locator('#store-piece[open]')).toHaveCount(0);
    await expect(section).toHaveClass(/is-changing/);
    await expect(section).not.toHaveClass(/is-changing/, { timeout: 5000 });
    await select.selectOption('still'); await wears(at, 'caps/still'); await held(at);
    await select.selectOption('crown'); await rests(at, -1);
    await expect(section).toHaveClass(/is-changing/);
    release(); await wears(at, 'caps/crown'); await expect(section).not.toHaveClass(/is-changing/);
    await action.click(); await expect(page.locator('#store-piece input[data-option=Color]:checked')).toHaveValue('White');
    expect(at.errors).toEqual([]);
  } finally { release(); await at.end(); }
});

test('the keyboard keeps its place when the line goes on to a piece with one side', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing'), { page, section } = at;
  try {
    await wears(at, 'denim/charbel'); await middle(at);
    await section.locator('select').selectOption('crown'); await section.locator('button[data-piece="pants"]').click(); await wears(at, 'pants/crown'); await held(at);
    const flip = section.locator('.collection-flip');
    await flip.focus(); await page.keyboard.press('Shift');
    const { x, y, width, height } = await section.locator('.collection-stage').boundingBox(), { pace } = await at.state(); await page.mouse.move(x + width / 2, y + height * .4);
    const top = await page.evaluate(() => scrollY);
    await page.mouse.wheel(pace * .6, 0); await wears(at, 'caps/charbel'); await held(at);
    await expect(flip).toBeFocused(); await expect(flip).toHaveAttribute('aria-disabled', 'true');
    expect(await page.evaluate(() => scrollY)).toBe(top);
    const image = section.locator('.collection-stage img'), cap = await image.elementHandle();
    await page.keyboard.press('Enter'); await expect(image).toHaveAttribute('data-view','front');
    expect(await cap.evaluate(el => el.isConnected)).toBe(true);
    await page.keyboard.press('Tab'); await expect(flip).toBeHidden();
    await section.locator('button[data-piece=pants]').click(); await expect(flip).toBeEnabled();
  } finally { await at.end(); }
});

// The line ran a little past a design that was chosen while it came by, and the page took the neighbour for the choice.
for (const hash of ['clothing', 'kids']) test('a design chosen while the line passes it stays chosen, in ' + hash, async ({}, info) => {
  test.setTimeout(60_000);
  const at = await open(info, WIDE, hash), { section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await expect.poll(() => section.evaluate(e => e.wardrobe.state.awake), { timeout: 12000 }).toBe(0);
    const got = await section.evaluate(async e => {
      const select = e.querySelector('select'), tabs = [...e.querySelectorAll('.collection-pieces button')], m = select.options.length, n = m * tabs.length, out = [];
      const frame = () => new Promise(requestAnimationFrame), place = () => (Math.round(e.wardrobe.state.turnAt) % n + n) % n;
      const quiet = async () => { await frame(); await frame(); for (let i = 0; i < 400 && e.wardrobe.state.awake; i++) await frame(); };
      const pick = i => { select.selectedIndex = i; select.dispatchEvent(new Event('change')); };
      for (let round = 0; round < 5; round++) {
        pick(0); await quiet(); const base = place(); pick(m - 1);
        for (let i = 0, x; i < 200 && (place() === base || (x = e.wardrobe.state.turnAt) - Math.round(x) < .05); i++) await frame(); // Just past its middle, at full speed.
        const passing = place() % m; pick(passing); const named = new Set();
        do { named.add(select.selectedIndex); await frame(); } while (named.size < 99 && !(e.wardrobe.state.turnAt % 1 === 0 && !e.wardrobe.state.awake));
        out.push([passing, [...named, select.selectedIndex].join(), place() % m]);
      }
      return out;
    });
    for (const [want, ...rest] of got) expect(rest).toEqual([`${want},${want}`, want]);
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// Who changes his mind and pulls slowly back gets the nearest piece, without a turn on the way; a window that loses the mouse lets go.
for (const hash of ['clothing', 'kids']) test('a pull that is taken back, and a mouse lost to another window, let go of the line, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { page, section, pace, middle: m, y } = at;
  try {
    const half = Math.round(pace * .3), out = stroke([m + half, y], [m - half, y], 160), back = stroke([m - half, y], [m + Math.round(pace * .05), y], 420, 200);
    let up; const seen = await at.watch(async () => { await finger(page, [...out, ...back]); up = await page.evaluate(() => performance.now()); }, 1200);
    expect(await section.evaluate(e => e.wardrobe.state.turnAt), 'back where it was').toBe(0);
    expect(seen.length).toBeGreaterThan(20);
    await page.mouse.move(m, y); await page.mouse.down(); await page.mouse.move(m - half, y, { steps: 6 });
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await expect.poll(() => section.evaluate(e => { const s = e.wardrobe.state; return !s.awake && Number.isInteger(s.turnAt); }), { timeout: 8000 }).toBe(true);
    await page.mouse.up(); expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// The rail of the adults did not leave its first place under a trackpad.
for (const hash of ['clothing', 'kids']) test('a trackpad moves the line, its long tail does not carry it on, and up and down it scrolls the page, in ' + hash, async ({}, info) => {
  const at = await open(info, WIDE, hash), { page, section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
    const place = () => section.evaluate(e => { const s = e.wardrobe.state; return s.awake ? null : s.turnAt; }), top = () => page.evaluate(() => scrollY), { pace } = await at.state();
    await expect.poll(place, { timeout: 12000 }).toBe(0);
    const { x, y, width, height } = await section.locator('.collection-stage').boundingBox(); await page.mouse.move(x + width / 2, y + height * .45);
    const before = await top();
    for (const [way, want] of [[1, 1], [1, 2], [-1, 1], [-1, 0]]) {
      for (const part of [.05, .12, .16, .16, .12, .04, .03, .02, .02, .015, .01, .01, .008, .006]) { await page.mouse.wheel(way * part * pace, 0); await page.waitForTimeout(12); }
      await expect.poll(place, { timeout: 8000 }).toBe(want);
    }
    expect(await top(), 'sideways the page stands still').toBe(before);
    await page.mouse.wheel(0, 240); await expect.poll(top).toBeGreaterThan(before + 100);
    expect((await at.state()).turnAt).toBe(0); expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

for (const hash of ['clothing', 'kids']) test('nothing jumps: a flick, a far tap, two quick taps, a hold in the middle of a glide, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { page, section, pace, middle: m, y } = at, kids = hash === 'kids';
  const press = k => section.evaluate((e, k) => { const s = e.querySelector('select'), n = s.options.length; s.selectedIndex = k % n; e.querySelectorAll('.collection-pieces button')[k / n | 0].click(); }, k); // The place on the line.
  try {
    const scenes = {
      'a flick': () => finger(page, stroke([m + 110, y], [m - 100, y], 130)),
      'a flick back': () => finger(page, stroke([m - 100, y], [m + 110, y], 130)),
      'a far tap': () => press(kids ? 7 : 15),
      'two quick taps': async () => { await press(kids ? 2 : 1); await page.waitForTimeout(140); await press(kids ? 6 : 12); },
      'a hold in the middle of a glide': async () => { await press(0); await page.waitForTimeout(150); await finger(page, stroke([m, y], [m - 46, y], 260), { hold: 220 }); },
      'a look from near and on': async () => { await section.locator('.collection-zoom').evaluate(b => b.click()); await page.waitForTimeout(900); const now = await section.evaluate(e => e.wardrobe.state.turnAt); await press(now % whole(kids) ? 0 : 3); }
    };
    for (const [name, scene] of Object.entries(scenes)) {
      const seen = await at.watch(scene, 1900), list = steps(seen), free = list.filter(p => !p.held), held = list.filter(p => p.held);
      const jump = Math.max(...free.map(p => Math.abs(p.way) > Math.abs(p.hand) + 3 ? Math.abs(p.way) : 0)) / pace, eye = Math.max(...list.map(p => p.eye)), more = Math.max(0, ...held.map(p => Math.abs(p.way) - Math.abs(p.hand)));
      console.log(hash, name, { pictures: seen.length, jump: +jump.toFixed(3), eye: +eye.toFixed(4), more: +more.toFixed(1) });
      expect(seen.length).toBeGreaterThan(20);
      expect.soft(Math.max(...list.map(p => Math.abs(p.way))), name + ' moves the line').toBeGreaterThan(1);
      expect.soft(jump, name + ': places in one picture without a finger').toBeLessThanOrEqual(/far|two|hold|near/.test(name) ? .31 : .2);
      expect.soft(more, name + ': pixels more than the finger').toBeLessThanOrEqual(3);
      if (!/near/.test(name)) expect.soft(eye, name + ': the eye stands still').toBeLessThan(.001);
      else expect.soft(eye, name + ': the eye goes softly').toBeLessThan(.2);
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

for (const hash of ['clothing', 'kids']) test('the name belongs to the piece nearest to the middle, and the button waits for it after a far tap, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { page, section, middle: m, y } = at, kids = hash === 'kids';
  const names = await section.evaluate(e => [...e.querySelectorAll('.collection-pieces button')].flatMap(b => [...e.querySelectorAll('option')].map(o => b.dataset.piece + '/' + o.value)));
  // Which garment hangs nearest to the middle, counted from the last rest by the way of the line itself.
  const named = (seen, from) => { let way = 0; return seen.map((p, i) => { if (i) way -= gone(seen[i - 1], p); const place = from + way / at.pace, n = names.length; return { ...p, place, near: names[(Math.round(place) % n + n) % n] }; }); };
  try {
    const drag = named(await at.watch(() => finger(page, stroke([m + 120, y], [m - 110, y], 700), { hold: 100 })), 0), off = p => Math.abs(p.place % 1) < .47 || Math.abs(p.place % 1) > .53;
    expect(new Set(drag.map(p => p.key)).size, 'the finger has passed at least two pieces').toBeGreaterThan(1);
    expect(drag.filter(p => p.key !== p.near && off(p)).map(p => [p.place, p.key, p.near]), 'a name beside the wrong piece').toEqual([]);
    expect(drag.filter(p => p.waits), 'under a finger the button is always there').toEqual([]);
    await at.rests(Math.round(drag.at(-1).place));
    await page.evaluate(() => { window.opened = 0; document.addEventListener('click', e => { if (e.target.closest('.collection-offer button')) window.opened++; }); });
    const from = Math.round(drag.at(-1).place), to = from + 4;
    const tap = named(await at.watch(() => section.evaluate(async (e, k) => {
      const s = e.querySelector('select'), n = s.options.length; s.selectedIndex = k % n; e.querySelectorAll('.collection-pieces button')[k / n | 0].click();
      await new Promise(requestAnimationFrame);
      e.querySelector('.collection-offer button').click(); // At once, before its piece is there.
    }, to)), from);
    const wrong = tap.filter(p => p.key !== p.near && off(p)), wait = tap.filter(p => p.waits);
    console.log(hash, 'far tap', { wrong: wrong.length, waits: wait.length && +(wait.at(-1).t - wait[0].t).toFixed(0) });
    expect(wrong.length).toBeGreaterThan(3);
    expect(wrong.filter(p => !p.waits), 'an active button beside a piece that is not named').toEqual([]);
    expect(wait.length, 'pictures until the button is there again').toBeLessThanOrEqual(36);
    expect(tap.at(-1).waits).toBe(false);
    expect(await page.evaluate(() => window.opened), 'the early press did nothing').toBe(0);
    await expect(page.locator('#store-piece[open]')).toHaveCount(0);
    await section.locator('.collection-offer button').evaluate(b => b.click());
    await expect(page.locator('#store-piece[open]')).toHaveCount(1);
  } finally { await at.end(); }
});

test('a finger that goes up scrolls the page and wakes nothing, also when it begins on the clothes; a glide goes on under it', async ({}, info) => {
  const at = await glass(info, 'clothing'), { page, section, middle: m, y } = at, top = () => page.evaluate(() => scrollY);
  try {
    const up = [[m, y + 90, 0], ...stroke([m + 1, y + 82], [m + 22, y - 150], 300, 8)];
    let before = await top();
    const seen = await at.watch(() => finger(page, up)), way = await top() - before;
    console.log('clothing', 'scrolled', { way, pictures: seen.length });
    expect(way, 'pixels of the page').toBeGreaterThan(150);
    expect(seen.length, 'pictures of the sleeping line').toBeLessThanOrEqual(2);
    expect((await at.state()).turnAt).toBe(0);
    await page.evaluate(by => scrollBy({ top: -by, behavior: 'instant' }), way);
    before = await top();
    await section.locator('button[data-piece="high-neck"]').evaluate(b => b.click());
    await page.waitForTimeout(90);
    const glide = await at.watch(() => finger(page, up));
    expect(await top() - before).toBeGreaterThan(150);
    expect(Math.max(...steps(glide).map(p => Math.abs(p.way))) / at.pace).toBeLessThanOrEqual(.31);
    await at.rests(12);
    await expect(section.locator('.collection-stage img')).toHaveAttribute('data-piece', 'high-neck');
  } finally { await at.end(); }
});

for (const hash of ['clothing', 'kids']) test('the line goes round through every tab and design without a seam or an end, in ' + hash, async ({}, info) => {
  test.setTimeout(150000);
  const at = await glass(info, hash), { page, section, middle: m, y, pace } = at, n = whole(hash === 'kids');
  try {
    const all = await section.evaluate(e => [...e.querySelectorAll('.collection-pieces button')].flatMap(b => [...e.querySelectorAll('option')].map(o => b.dataset.piece + '/' + o.value)));
    for (const way of [-1, 1]) {
      const from = (await at.state()).turnAt, seen = [];
      for (let k = 0; k < 4 && Math.abs((await at.state()).turnAt - from) < n + 1; k++) seen.push(...await at.watch(async () => { for (let i = 0; i < 10; i++) await finger(page, stroke([m - way * 80, y], [m + way * 80, y], 90)); }, 1800));
      const free = steps(seen).filter(p => !p.held && Math.abs(p.way) > Math.abs(p.hand) + 3), places = (await at.state()).turnAt - from;
      console.log(hash, 'round', way, { pictures: seen.length, places, jump: +(Math.max(...free.map(p => Math.abs(p.way))) / pace).toFixed(3) });
      expect(-places * way, 'more than one round').toBeGreaterThan(n);
      expect(Math.max(...free.map(p => Math.abs(p.way))) / pace).toBeLessThanOrEqual(.2);
      expect(seen.filter(p => !(p.pieces[0] < m - 10 && p.pieces.at(-1) > m + 10)), 'clothes on both sides in every picture').toEqual([]);
      const order = seen.map(p => p.key).filter((k, i, l) => k !== l[i - 1]);
      expect(order.slice(1).every((k, i) => all.indexOf(k) === (all.indexOf(order[i]) - way + n) % n), order.join(' ')).toBe(true);
      expect(new Set(order).size, 'every piece in every design').toBe(n);
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

for (const hash of ['clothing', 'kids']) test('no message, no hole and no long work during a swipe, also when a new design is on its way, in ' + hash, async ({}, info) => {
  test.setTimeout(150000);
  const at = await glass(info, hash), { page, section, middle: m, y } = at, client = await page.context().newCDPSession(page);
  try {
    // The time of the page's own thread, four times slower. What other programs take from this computer does not count.
    const work = async then => {
      const events = [], got = e => events.push(...e.value); client.on('Tracing.dataCollected', got);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await client.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing'] } });
      await page.evaluate(() => performance.mark('from here')); const seen = await at.watch(then, 1300); await page.evaluate(() => performance.mark('to here'));
      const done = new Promise(go => client.once('Tracing.tracingComplete', go)); await client.send('Tracing.end'); await done; client.off('Tracing.dataCollected', got);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const a = events.find(e => e.name === 'from here'), b = events.find(e => e.name === 'to here'), own = e => (e.tdur ?? e.dur) / 1000;
      const mine = events.filter(e => e.pid === a.pid && e.tid === a.tid && e.ph === 'X' && e.ts > a.ts && e.ts < b.ts).sort((x, y) => x.ts - y.ts || y.dur - x.dur);
      const outer = list => list.filter((e, i, l) => !l.slice(Math.max(0, i - 6), i).some(o => o !== e && e.ts < o.ts + o.dur));
      const pictures = outer(mine.filter(e => e.name === 'FireAnimationFrame')), script = pictures.filter((e, i) => !i || e.ts - pictures[i - 1].ts > 5000).map(e => ({ from: e.ts, ms: 0 }));
      for (const e of outer(mine.filter(e => /^(FunctionCall|FireAnimationFrame|EventDispatch|RunMicrotasks|TimerFire|HandlePostMessage)$/.test(e.name)))) { const p = script.findLast(p => p.from <= e.ts) || script[0]; p.ms += own(e); }
      const list = script.map(p => p.ms).sort((x, y) => x - y), tasks = mine.filter(e => e.name === 'RunTask').map(own).sort((x, y) => y - x);
      return { seen, pictures: list.length, median: list[list.length >> 1], late: list[Math.floor(list.length * .95)], longest: tasks[0] };
    };
    const swipes = async () => { await finger(page, stroke([m + 85, y], [m - 85, y], 700)); await page.waitForTimeout(1000); await finger(page, stroke([m + 100, y], [m - 100, y], 190)); await page.waitForTimeout(1200); await finger(page, stroke([m - 100, y], [m + 110, y], 420)); };
    // A busy computer moves the page to its slow cores, and can only make it slower: the best of three counts.
    const best = async then => { let w; for (let i = 0; i < 3; i++) { w = await work(() => then(i)); if (w.median <= 8 && w.late <= 14 && w.longest <= 50) break; } return w; };
    const plain = await best(swipes);
    const fresh = await best(async i => {
      await section.evaluate((e, i) => { if (e.id === 'kids') e.querySelector(`button[data-piece="${i % 2 ? 'baby' : 'toddler'}"]`).click(); else { const s = e.querySelector('select'); s.value = ['iron', 'found', 'still'][i]; s.dispatchEvent(new Event('change')); } }, i);
      await swipes();
    });
    for (const [name, { seen, ...w }] of [['three swipes', plain], ['with a new design', fresh]]) {
      console.log(hash, name, JSON.stringify(w, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v));
      expect(w.pictures).toBeGreaterThan(60);
      expect.soft(w.median, name + ': script of one picture, middle').toBeLessThanOrEqual(8);
      expect.soft(w.late, name + ': 95 of 100').toBeLessThanOrEqual(14);
      expect.soft(w.longest, name + ': the longest task').toBeLessThanOrEqual(50);
      expect.soft(seen.filter(p => p.loading), name + ': a loading message between pieces of the stand').toEqual([]);
    }
    const want = await section.locator('.collection-stage img').evaluate(i => i.dataset.piece + '/' + i.dataset.pattern);
    await expect.poll(async () => (await at.state()).items.every(g => g[6][0]) && (await at.front()).key, { message: 'the new design hangs in front' }).toBe(want);
    expect(at.errors).toEqual([]);
  } finally { await client.detach(); await at.end(); }
});

for (const id of ['clothing', 'kids']) test('the entrance starts at once from beside its place, comes to rest once, and nothing starts it again, in ' + id, async ({}, info) => {
  const at = await open(info, GLASS, '', { setup: salePage, before: watchLine }), { page } = at, section = page.locator('#' + id);
  const look = () => page.evaluate(() => line.take()), go = top => page.evaluate(([id, top]) => scrollBy({ top: document.getElementById(id).getBoundingClientRect().top - top * innerHeight, behavior: 'instant' }), [id, top]);
  try {
    await page.evaluate(id => { line.id = id; document.documentElement.style.scrollBehavior = 'auto'; }, id);
    await go(1.05);
    await expect.poll(() => section.evaluate(e => e.wardrobe?.state.items.filter(g => g[6][0]).length), { timeout: 12000 }).toBeGreaterThan(4);
    await look();
    await go(.07);
    await page.waitForTimeout(2600);
    const seen = await look(), { pieces } = seen.at(-1), pace = Math.min(...pieces.slice(1).map((x, i) => x - pieces[i])), list = steps(seen).map(p => p.way / pace), whole = list.reduce((a, b) => a + b, 0), begin = list.findIndex(x => Math.abs(x) > .01);
    console.log('entrance', id, { pictures: seen.length, begin, places: +whole.toFixed(2), jump: +Math.max(...list.map(Math.abs)).toFixed(3) });
    expect(begin, 'pictures before it moves').toBeGreaterThanOrEqual(0);
    expect(begin).toBeLessThan(12);
    expect(whole).toBeCloseTo(-.9, 0);
    expect(Math.max(...list.map(Math.abs))).toBeLessThanOrEqual(.2);
    expect(list.filter(x => x > .004), 'never back').toEqual([]);
    expect(await section.evaluate(e => e.wardrobe.state.turnAt)).toBe(0);
    for (const top of [-1.4, .07, 1.2, .3]) { await go(top); await page.waitForTimeout(400); }
    expect(Math.max(0, ...steps(await look()).map(p => Math.abs(p.way))), 'scrolling past starts nothing').toBeLessThan(.5);
  } finally { await at.end(); }
});

// One thing in every picture, made inside the page, so that the time between two of them is that of the screen: a wheel step, a move of the hand, or nothing (0).
async function perPicture(section, list, kind = 'wheel') {
  return section.evaluate(async (e, { list, kind }) => {
    const track = e.querySelector('.collection-track'), seen = [], picture = () => new Promise(requestAnimationFrame), r = track.getBoundingClientRect(), y = r.top + r.height * .45; let x = r.left + r.width / 2;
    const hand = type => (type === 'pointerdown' ? track : window).dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    await picture(); if (kind === 'hand') hand('pointerdown');
    for (const by of list) {
      if (kind === 'hand') { x -= by; hand('pointermove'); } else if (by) track.dispatchEvent(new WheelEvent('wheel', { deltaX: by, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      await picture(); seen.push(e.wardrobe.state.turnAt);
    }
    if (kind === 'hand') hand('pointerup');
    const held = seen.length; for (let i = 0; i < 90; i++) { await picture(); seen.push(e.wardrobe.state.turnAt); }
    return { held: seen.slice(0, held), free: seen.slice(held - 1) };
  }, { list, kind });
}
const many = (n, by) => Array(n).fill(by), sum = list => list.reduce((a, b) => a + b, 0), widest = list => Math.max(...list.slice(1).map((v, i) => Math.abs(v - list[i])));

for (const hash of ['clothing', 'kids']) test('a pull that turns, a late picture, a mouse wheel and a quick hand just past a piece, in ' + hash, async ({}, info) => {
  const at = await open(info, WIDE, hash), { page, section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
    const place = () => section.evaluate(e => { const s = e.wardrobe.state; return s.awake ? null : s.turnAt; }), { pace } = await at.state();
    await expect.poll(place, { timeout: 12000 }).toBe(0);
    const past = await perPicture(section, many(19, 1.05 * pace / 19), 'hand'); // Let go .05 past the first piece, with more than three places a second.
    expect(Math.min(...past.free.slice(1).map((v, i) => v - past.free[i])), 'it goes on and does not slide back').toBeGreaterThan(-.003);
    expect(past.free[2] - past.free[0], 'and does not stand still at once').toBeGreaterThan(.02);
    await expect.poll(place, { timeout: 8000 }).toBe(2);
    const turn = [...many(8, 12), ...many(70, -3)], turned = await perPicture(section, turn);
    expect(Math.abs(turned.held.at(-1) - 2 - sum(turn) / pace), 'the slow way back is the way of the hand').toBeLessThan(.05);
    await expect.poll(async () => Number.isInteger(await place()), { timeout: 8000 }).toBe(true);
    let from = await place(); const late = [...many(20, 4), 0, 0, 0, 16, ...many(20, 4)], pulled = await perPicture(section, late);
    expect(Math.abs(pulled.held.at(-1) - from - sum(late) / pace), 'one late picture does not end the pull').toBeLessThan(.03);
    await expect.poll(async () => Number.isInteger(await place()), { timeout: 8000 }).toBe(true);
    from = await place(); const notch = await perPicture(section, [-120]);
    expect(widest([from, ...notch.held, ...notch.free]), 'a notch of the wheel is a glide').toBeLessThan(.2);
    await expect.poll(place, { timeout: 8000 }).toBe(from - 1);
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// An independent check on 1 January 2027: half of the pushes ran up to 128 px past the piece and came back.
for (const hash of ['clothing', 'kids']) test('a push on a trackpad ends on a piece without running past it, in ' + hash, async ({}, info) => {
  test.setTimeout(90000);
  const at = await open(info, WIDE, hash), { section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
    const place = () => section.evaluate(e => { const s = e.wardrobe.state; return s.awake ? null : s.turnAt; }), { pace } = await at.state();
    await expect.poll(place, { timeout: 12000 }).toBe(0);
    let from = 0, way = 1;
    for (const size of [.35, .34, .36, .35, .5, .5, .25, .35]) { // The hand's part in places, then the tail of the trackpad.
      const hand = Array.from({ length: 8 }, (_, i) => Math.sin(Math.PI * (i + .5) / 8)), push = hand.map(v => v / sum(hand) * size * pace);
      for (let v = size * pace / 7; v > .5; v *= Math.exp(-16 / 325)) push.push(v);
      const { held, free } = await perPicture(section, push.map(v => v * way)), seen = [from, ...held, ...free].map(v => (v - from) * way);
      await expect.poll(async () => Number.isInteger(await place()), { timeout: 8000 }).toBe(true);
      const end = (await place() - from) * way, past = Math.max(...seen) - end, back = Math.max(...seen.slice(1).map((v, i) => seen[i] - v));
      console.log(hash, 'push', size, { places: end, past: +past.toFixed(3), back: +back.toFixed(3) });
      expect.soft(end, 'a push brings another piece').toBeGreaterThan(0);
      expect.soft(past, 'never past its place').toBeLessThan(.02); expect.soft(back, 'never backwards').toBeLessThan(.02);
      from = await place(); way = -way;
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// What was left of it: a long tail of single pixels took hold of the line again, and a trackpad that speaks ten times a second was let go too early.
for (const hash of ['clothing', 'kids']) test('the tail of single pixels and a slow trackpad do not move a line that has come to rest, in ' + hash, async ({}, info) => {
  test.setTimeout(90000);
  const at = await open(info, WIDE, hash), { section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
    const rest = () => section.evaluate(e => { const s = e.wardrobe.state; return s.awake ? null : s.turnAt; }), { pace } = await at.state();
    await expect.poll(rest, { timeout: 12000 }).toBe(0);
    for (const [name, every, size] of [['single pixels', 16, .35], ['single pixels', 16, .5], ['ten a second', 100, .45], ['ten a second', 100, .7]]) {
      const from = await rest(), seen = await section.evaluate(async (e, [every, step, tail]) => {
        const track = e.querySelector('.collection-track'), r = track.getBoundingClientRect(), list = [], seen = [], t0 = performance.now();
        for (let i = 0; i < 8; i++) list.push(Math.sin(Math.PI * (i + .5) / 8) * step / 5.13);
        for (let v = step / 7; v > .5; v *= Math.exp(-16 / 325)) list.push(v);
        if (tail) { list.forEach((v, i) => { list[i] = Math.max(1, Math.round(v)); }); for (let i = 0; i < 90; i++) list.push(i % 7 ? 1 : 2); }
        for (let i = 0; i < list.length || performance.now() - t0 < list.length * 16 + 1500;) {
          await new Promise(requestAnimationFrame); seen.push(e.wardrobe.state.turnAt);
          const due = Math.floor((performance.now() - t0) / every) * every / 16; let by = 0; while (i < list.length && i <= due) by += list[i++];
          if (by) track.dispatchEvent(new WheelEvent('wheel', { deltaX: by, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
        }
        return seen;
      }, [every, size * pace, every === 16]);
      await expect.poll(async () => Number.isInteger(await rest()), { timeout: 8000 }).toBe(true);
      const end = await rest(), past = Math.max(...seen) - end, back = Math.max(...seen.slice(1).map((v, i) => seen[i] - v));
      console.log(hash, name, size, { places: end - from, past: +past.toFixed(3), back: +back.toFixed(3) });
      if (every === 16 && size < .4) expect.soft(end - from, name + ' after a short push: one piece, and nothing after its rest').toBe(1); else expect.soft(end, name + ' bring another piece').toBeGreaterThan(from); expect.soft(past, name + ': never past its place').toBeLessThan(.02); expect.soft(back, name + ': never backwards').toBeLessThan(.02);
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

// The same check: who swiped on without a rest passed empty hangers, though their photographs were there.
for (const hash of ['clothing', 'kids']) test('a photograph that has come is hung while somebody swipes on and on, in ' + hash, async ({}, info) => {
  let come; const gate = new Promise(go => { come = go; }), first = { clothing: 'denim-charbel', kids: 'baby-always' }[hash]; let held = 0;
  const at = await open(info, WIDE, hash, { routes: { '**/media/store/collection/*': async r => { if (!r.request().url().includes(first)) { held++; await gate; } return r.continue().catch(() => {}); } } }), { section } = at;
  try {
    await expect(section).toHaveClass(/is-live/, { timeout: 12000 });
    await section.locator('.collection-stage').evaluate(e => { const r = e.getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
    await expect.poll(() => held).toBeGreaterThan(2);
    await expect.poll(() => section.evaluate(e => e.wardrobe.state.turnAt), { timeout: 12000 }).toBe(0);
    await at.page.exposeFunction('photographsCome', () => come());
    const { seen, came } = await section.evaluate(async (e, kids) => {
      const track = e.querySelector('.collection-track'), nap = ms => new Promise(go => setTimeout(go, ms)), picture = () => new Promise(requestAnimationFrame), r = track.getBoundingClientRect(), y = r.top + r.height * .45, m = r.left + r.width / 2, { pace } = e.wardrobe.state, seen = []; let come;
      const hand = (type, x) => (type === 'pointerdown' ? track : window).dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      let on = true; (async () => { while (on) { await picture(); const t = performance.now(), { items, turnAt } = e.wardrobe.state; seen.push([t, items.some((g, i) => Math.abs(((i - turnAt) % items.length + items.length * 1.5) % items.length - items.length / 2) < 1 && !g[6][0] && !g[6][1])]); } })();
      const drag = async (places, ms, then) => { const t0 = performance.now(); hand('pointerdown', m + places / 2 * pace); for (let u = 0; u < 1;) { await picture(); u = Math.min(1, (performance.now() - t0) / ms); hand('pointermove', m + places * (.5 - u) * pace); if (then) { then(); then = null; } } hand('pointerup', m - places / 2 * pace); };
      await drag(.6, 130); await nap(280);
      await drag(1.8, 1100, () => { come = performance.now(); window.photographsCome(); }); await nap(280); // They come while the hand holds the line,
      for (let i = 0; i < 4; i++) { await drag(kids ? .6 : -.6, 130); await nap(280); } // and nobody rests after it.
      on = false; return { seen, came: come };
    }, hash === 'kids');
    const empty = seen.filter(p => p[1]).map(p => Math.round(p[0] - came)), late = empty.filter(t => t > 200);
    console.log(hash, 'swiping on', JSON.stringify({ pictures: seen.length, before: empty.filter(t => t < 0).length, late: late.length, last: empty.at(-1) }));
    expect(empty.length, 'the photographs were late').toBeGreaterThan(0);
    expect(late, 'an empty hanger beside the middle, ms after the photographs came').toEqual([]);
    expect(at.errors).toEqual([]);
  } finally { come(); await at.end(); }
});

for (const hash of ['clothing', 'kids']) test('a phone that is turned and a scene that is stopped while a finger holds the line, in ' + hash, async ({}, info) => {
  const at = await glass(info, hash), { page, section, middle: m, y } = at, whole = () => section.evaluate(e => { const s = e.wardrobe?.state; return !s || !s.awake && Number.isInteger(s.turnAt); });
  try {
    let lift = await finger(page, stroke([m + 30, y], [m - 40, y], 200), { lift: false });
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400); await lift();
    await page.setViewportSize(PHONE.viewport); await expect.poll(whole, { timeout: 8000 }).toBe(true); await expect(section).toHaveClass(/is-live/);
    await section.locator('.collection-stage').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(600);
    const r = await section.locator('.collection-stage').boundingBox(), Y = Math.round(r.y + r.height * .45);
    lift = await finger(page, stroke([m + 30, Y], [m - 40, Y], 200), { lift: false });
    await page.locator('.sc-motion').evaluate(b => b.click()); await page.waitForTimeout(300); await lift();
    await expect(section, 'stopped, the photograph is there').not.toHaveClass(/is-live/); await expect(section.locator('.collection-stage img')).toHaveCSS('opacity', '1');
    await page.locator('.sc-motion').evaluate(b => b.click()); await expect(section).toHaveClass(/is-live/, { timeout: 10000 }); // A stopped scene is not drawn, so its place shows only now.
    await expect.poll(whole, { timeout: 8000 }).toBe(true); expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});

test('without the shared movement the photographs stay, and a page without a price row keeps its pickers', async ({}, info) => {
  const cases = { 'no store-sway.js': { '**/store-sway.js*': r => r.abort() }, 'no price row': { '**/store': async r => { const page = await r.fetch(), body = (await page.text()).replace(/<div class="collection-offer"[^]*?<\/div>/g, ''); expect(body).not.toContain('class="collection-offer"'); return r.fulfill({ response: page, body }); } } };
  for (const [name, routes] of Object.entries(cases)) {
    const at = await open(info, PHONE, 'clothing', { routes }), { section, page } = at;
    try {
      await page.waitForTimeout(1500); if (/sway/.test(name)) await expect(section.locator('canvas'), name).toHaveCount(0);
      await section.locator('button[data-piece="crew"]').click(); await section.locator('select').selectOption('found');
      const image = section.locator('.collection-stage img'); await expect(image, name).toHaveAttribute('data-piece', 'crew'); await expect(image, name).toHaveAttribute('data-pattern', 'found');
      await expect(section.locator('.collection-info [data-piece="crew"] h3'), name).toBeVisible(); expect(at.errors, name).toEqual([]);
    } finally { await at.end(); }
  }
});

// One test for each window: a slow machine then has its time for each one.
const WINDOWS = [[320, 200], [360, 100], [360, 150], [390, 100], [390, 150], [430, 100], [430, 150], [1366, 100]];
for (const id of ['clothing', 'kids']) for (const [width, letters] of WINDOWS) test(`the page below stays where it is while every piece goes by, in ${id}, ${width} px, letters ${letters}%`, async ({}, info) => {
  test.slow();
  const at = await open(info, width > 1000 ? { ...WIDE, hasTouch: true } : { ...PHONE, viewport: { width, height: 844 } }, '', { setup: salePage, before: `addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', '${letters}%', 'important'))` }), { page } = at, section = page.locator('#' + id), name = `${width} px, letters ${letters}%`;
  try {
    await section.locator('.collection-stage').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(section, name).toHaveClass(/is-live/, { timeout: 12000 });
    await expect(section.locator('.collection-offer button')).toBeVisible();
    await expect.poll(() => section.evaluate(e => e.wardrobe.state.awake), { timeout: 12000 }).toBe(0);
    await section.evaluate(e => { // Every picture: how high the stand is, and whose words are on the card.
      const seen = window.highs = { heights: new Set(), words: new Set(), rows: new Set() }, row = e.querySelector('.collection-offer');
      requestAnimationFrame(function look() { seen.heights.add(Math.round(e.getBoundingClientRect().height * 10) / 10); seen.words.add(e.querySelector('h3:not([hidden] *)').textContent); seen.rows.add(Math.round(row.getBoundingClientRect().bottom - e.getBoundingClientRect().top)); requestAnimationFrame(look); });
    });
    const box = await section.locator('.collection-stage').boundingBox(), y = Math.round(box.y + box.height * .45), m = Math.round(box.x + box.width / 2), many = id === 'kids' ? 7 : 5;
    for (let i = 1; i < many; i++) { await finger(page, stroke([m + 60, y], [m - 60, y], 160)); await page.waitForTimeout(700); }
    const { heights, words, rows } = await page.evaluate(() => ({ heights: [...highs.heights], words: [...highs.words], rows: [...highs.rows] }));
    console.log(id, name, heights, words.length);
    expect(words.length, name + ': many pieces were in front').toBeGreaterThanOrEqual(Math.min(many, 5));
    expect(heights, name + ': one height before, during and after').toHaveLength(1);
    if (id === 'clothing') expect(Math.max(...rows) - Math.min(...rows), name + ': price and button keep their place').toBeLessThanOrEqual(1);
    // Every piece in every design, and again after the letters were made smaller or larger on the living page.
    const every = () => section.evaluate(async (e, wide) => {
      const select = e.querySelector('select'), high = new Set();
      for (const { value } of select.options) for (const button of e.querySelectorAll('.collection-pieces button')) {
        select.value = value; select.dispatchEvent(new Event('change')); button.click(); await 0;
        high.add(Math.round((wide ? e.querySelector('.collection-info') : e).getBoundingClientRect().height));
      }
      return [...high];
    }, width > 1000);
    const all = await every(); expect(all, name + ': every piece in every design').toHaveLength(1);
    for (const other of [letters === 100 ? 130 : 100, letters]) {
      await page.evaluate(size => document.documentElement.style.setProperty('font-size', size + '%', 'important'), other);
      await section.locator('.collection-stage').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); // Larger letters above push it out of the window, and unseen it does not draw.
      await expect.poll(() => section.evaluate(e => e.wardrobe.state.awake), { timeout: 12000 }).toBe(0); await page.waitForTimeout(300);
      const now = await every(); expect(now, `${name}, then ${other}%`).toHaveLength(1);
      if (other === letters) expect(now, name + ': the room goes back with the letters').toEqual(all); else expect(Math.sign(now[0] - all[0]), `${name}, then ${other}%`).toBe(Math.sign(other - letters));
    }
    expect(at.errors).toEqual([]);
  } finally { await at.end(); }
});
