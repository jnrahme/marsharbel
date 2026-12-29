// The live clothes on a real graphics card. GitHub's machines have none: there every test is skipped, and store.spec.js uses a stand-in.
// Each test repeats a fault that Astra found on 2026-12-29.
const { test, expect, chromium } = require('@playwright/test');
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

async function open(info, size, hash, { routes = {}, before } = {}) {
  const context = await browser.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }); await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; });
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); for (const [glob, answer] of Object.entries(routes)) await context.route(glob, answer);
  if (before) await context.addInitScript(before);
  const page = await context.newPage(), errors = []; page.on('pageerror', e => { if (!/network|fetch/i.test(e.message)) errors.push(e.message); }); page.on('console', m => { if (/wardrobe/.test(m.text())) errors.push(m.text()); });
  await page.goto('/store#' + hash); const section = page.locator(/kids|baby|toddler/.test(hash) ? '#kids' : '#clothing');
  await section.evaluate(e => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, e.getBoundingClientRect().top + scrollY); });
  return { page, section, errors, end: () => context.close(), front: () => section.evaluate(e => e.wardrobe?.front), state: () => section.evaluate(e => e.wardrobe?.state) };
}
const wears = (at, key, side = 0) => expect.poll(async () => { const f = await at.front(); return f && [f.key, f.stands, f.sides[side]]; }, { timeout: 8000 }).toEqual([key, true, true]);

test('without its styles there is no scene, and the page keeps its height', async ({}, info) => {
  const at = await open(info, WIDE, 'clothing', { routes: { '**/store-live.css*': r => r.abort() } }); await at.page.waitForTimeout(1500);
  const high = () => at.section.evaluate(e => e.offsetHeight), first = await high(); await at.page.waitForTimeout(1200);
  expect(await high()).toBe(first); await expect(at.section.locator('canvas')).toHaveCount(0); await expect(at.section.locator('.collection-stage img')).toBeVisible(); await at.end();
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
  await expect(section.locator('canvas')).toHaveCount(0); await expect(section).not.toHaveClass(/is-live|is-photo/); page.on('request', q => { if (q.resourceType() === 'image' || q.resourceType() === 'fetch') asked.push(q.url().split('/').pop()); });
  await section.locator('select').selectOption('iron'); await page.waitForTimeout(700); expect(new Set(asked).size, asked.join()).toBeLessThanOrEqual(1); await expect(section.locator('.collection-stage img')).toBeVisible();
  expect(await section.evaluate(e => 'wardrobe' in e)).toBe(false); await at.end();
});
