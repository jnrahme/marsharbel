// Praying with the Angels on a real graphics card, in every browser that is installed here. GitHub's machines have no card: there these tests are skipped,
// and angel-prayers.spec.js uses a stand-in.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { ROUTES, MUTE, unreadable } = require('./angel-prayers.cjs');
const path = require('node:path');
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }, WIDE = { viewport: { width: 1366, height: 768 } };
const START = { chromium: () => chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] }), firefox: () => firefox.launch(), webkit: () => webkit.launch() };
test.describe.configure({ mode: 'serial' });

for (const kind of Object.keys(START)) test.describe(kind, () => {
  let browser, real = false;
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== 'laptop') return; browser = await START[kind]().catch(() => null); if (!browser) return;
    // WebKit on Linux calls every card "Apple GPU", a software one too, so there Chromium is asked whether this computer has a card.
    const asked = kind === 'webkit' && process.platform === 'linux' ? await START.chromium().catch(() => null) : browser; if (!asked) return;
    const page = await asked.newPage(); real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }); await page.close(); if (asked !== browser) await asked.close();
  });
  test.afterAll(() => browser?.close());
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!browser, `${kind} is not installed`); test.skip(!real, 'needs a real graphics card'); });

  // fresh: the programs are changed by a hair, so that no browser takes them from its memory, as on a first visit.
  async function open(info, size, { fresh = false, route = ROUTES.en } = {}) {
    const context = await browser.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), errors = [];
    await context.addInitScript(() => {
      window.__MARSHARBEL_QA__ = { runner: 'test' }; window.seen = { asked: 0, shift: 0, paint: 0, silent: 0 };
      const look = (type, does) => { if (PerformanceObserver.supportedEntryTypes.includes(type)) new PerformanceObserver(l => l.getEntries().forEach(does)).observe({ type, buffered: true }); };
      look('layout-shift', e => { seen.shift += e.value; }); look('largest-contentful-paint', e => { seen.paint = e.startTime; });
      const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { if (a[0] === 'webgl2') seen.asked ||= performance.now(); return real.apply(this, a); };
      let last = performance.now(); setInterval(() => { const now = performance.now(); if (seen.asked) seen.silent = Math.max(seen.silent, now - Math.max(last, seen.asked)); last = now; }, 4);
    });
    await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (fresh) { const n = String(Math.floor(Math.random() * 9e5) + 1e5), code = readFileSync(path.join(__dirname, '..', 'angel-scene.js'), 'utf8').replaceAll('o=vec4(', `o=1.00${n}*vec4(`); await context.route('**/angel-scene.js*', r => r.fulfill({ body: code, contentType: 'text/javascript' })); }
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (/^angel /.test(m.text())) errors.push(m.text()); });
    await page.goto(route, { waitUntil: 'load' }); await expect(page.locator('.angel-view')).toHaveClass(/is-live/, { timeout: 25_000 });
    return { page, errors, end: () => context.close() };
  }
  // The live picture at a place of the way (0 to 1) and a time in seconds, made small: rows of [red, green, blue].
  const picture = (page, place, time, w = 78, h = 168) => page.evaluate(async ([place, time, w, h]) => {
    const canvas = document.querySelector('.angel-view canvas'); canvas.scene.hold(place, time); const img = new Image(); img.src = canvas.toDataURL('image/png'); await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out;
  }, [place, time, w, h]);
  const share = (all, is) => all.filter(is).length / all.length, green = ([r, g, b]) => g > r * 1.5 && g > b * 1.2 && g > 24, bright = ([r, g, b]) => r > 225 && g > 222 && b > 205, brown = ([r, g, b]) => r > 70 && r > g * 1.15 && g > b * 1.05 && r < 200;

  test('blue Earth, grey Moon, a soft light, then green silk, brown leather and white skin', async ({}, info) => {
    const { page, errors, end } = await open(info, PHONE), blue = ([r, g, b]) => b > r * 1.25 && b > 40, grey = ([r, g, b]) => r > 50 && Math.abs(r - b) < 16;
    const earth = await picture(page, 0, 0), moon = await picture(page, 0, 3.4), light = await picture(page, 0, 4.2), there = await picture(page, 0, 12), later = await picture(page, 1, 60);
    expect(share(earth, blue)).toBeGreaterThan(.08); expect(share(earth, green)).toBeLessThan(.05); expect(share(moon, grey)).toBeGreaterThan(.6);
    expect(light.reduce((n, c) => n + (c[0] + c[1] + c[2]) / 765, 0) / light.length, 'the light is soft enough for eyes at night').toBeLessThan(.86);
    for (const [where, all] of [['landed', there], ['at the last prayer', later]]) { expect(share(all, green), where).toBeGreaterThan(.14); expect(all.filter(brown).length, where).toBeGreaterThan(200); expect(share(all, bright), where).toBeGreaterThan(.02); expect(share(all, bright), where).toBeLessThan(.4); }
    expect(errors).toEqual([]); await end();
  });

  test('a turned phone and a turned tablet get the picture for their new shape', async ({}, info) => {
    for (const [size, other] of [[PHONE, [844, 390]], [WIDE, [768, 1024]]]) {
      const { page, errors, end } = await open(info, size), first = [size.viewport.width, size.viewport.height];
      for (const [width, height] of [other, first]) {
        await page.setViewportSize({ width, height }); await expect.poll(() => page.evaluate(() => document.querySelector('.angel-view canvas').scene.state.side), { timeout: 8000 }).toBe(width / height >= 1.25 ? 'wide' : 'tall');
        await expect.poll(() => page.evaluate(() => { const { foot, W, H } = document.querySelector('.angel-view canvas').scene.state; return !!foot && foot.left > -2 && foot.right < innerWidth + 2 && foot.sole > 0 && foot.sole < innerHeight && Math.abs(W / H - innerWidth / innerHeight) < .02; }), { timeout: 8000, message: `${width}x${height}: his foot is whole` }).toBe(true);
      }
      expect(errors).toEqual([]); await end();
    }
  });

  test('the skin shines and keeps its form', async ({}, info) => {
    const { page, end } = await open(info, PHONE);
    const flat = await page.evaluate(async () => {
      const canvas = document.querySelector('.angel-view canvas'); canvas.scene.hold(0, 12); const f = canvas.scene.state.foot, k = canvas.width / canvas.clientWidth, img = new Image(); img.src = canvas.toDataURL('image/png'); await img.decode();
      const c = document.createElement('canvas'), x = f.left + (f.right - f.left) * .2, w = (f.right - f.left) * .5, y = f.top + (f.sole - f.top) * .2, h = (f.sole - f.top) * .5; c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, x * k, y * k, w * k, h * k, 0, 0, w, h);
      const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, light = 0; for (let i = 0; i < d.length; i += 4) { light += d[i]; if (d[i] > 252 && d[i + 1] > 252 && d[i + 2] > 252) n++; } return { white: n / (d.length / 4), light: light / (d.length / 4) };
    });
    expect(flat.light).toBeGreaterThan(165); expect(flat.white, 'burnt out').toBeLessThan(.06); await end();
  });

  test('the silk never stands still', async ({}, info) => {
    const { page, end } = await open(info, PHONE);
    for (const time of [12, 20, 60]) { const a = await picture(page, .09, time), b = await picture(page, .09, time + 1), moved = a.map((p, i) => Math.max(...p.map((v, k) => Math.abs(v - b[i][k])))); expect(share(moved, v => v > 12), `${time} s`).toBeGreaterThan(.08); }
    await end();
  });

  test('the live picture begins where the still picture ends, in windows of every shape', async ({}, info) => {
    test.setTimeout(120_000);
    for (const [width, height] of [[390, 844], [320, 568], [360, 640], [768, 1024], [820, 1180], [1366, 768], [1920, 950], [1024, 900]]) {
      const { page, end } = await open(info, { viewport: { width, height } });
      await page.addStyleTag({ content: '.angel-view ~ *, .angel-memory > figcaption, main > :not(.angel-memory), .topbar, .skip-link, .angel::after { visibility: hidden !important; } .angel-view canvas { transition: none !important; }' });
      const shot = async live => { await page.evaluate(live => { const c = document.querySelector('.angel-view canvas'); c.scene.hold(0, 0); c.style.opacity = live ? 1 : 0; }, live); await page.waitForTimeout(120); return (await page.screenshot({ scale: 'css' })).toString('base64'); };
      const far = await page.evaluate(async both => { const [a, b] = await Promise.all(both.map(async s => { const img = new Image(); img.src = 'data:image/png;base64,' + s; await img.decode(); const c = document.createElement('canvas'); c.width = innerWidth >> 2; c.height = innerHeight >> 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; })); let n = 0; for (let i = 0; i < a.length; i++) n += Math.abs(a[i] - b[i]); return n / a.length; }, [await shot(false), await shot(true)]);
      expect(far, `${width}x${height}`).toBeLessThan(5); await end();
    }
  });

  test('a first visit never waits for the scene, nothing jumps, and the largest paint comes before it', async ({}, info) => {
    test.setTimeout(120_000); const silent = []; // other work on this computer may disturb a visit; a scene that blocks would disturb every one
    for (let i = 0; i < 6 && !silent.some(ms => ms < 52); i++) { const { page, errors, end } = await open(info, PHONE, { fresh: true }); await page.waitForTimeout(500); const s = await page.evaluate(() => seen); silent.push(s.silent); expect(s.shift).toBe(0); if (s.paint) expect(s.paint).toBeLessThan(s.asked); expect(errors).toEqual([]); await end(); }
    expect(Math.min(...silent), `the longest silence of each visit, in ms: ${silent.map(Math.round)}`).toBeLessThan(52);
  });

  test('long Thai words stay in their panel when the letters grow after loading', async ({}, info) => {
    const { page, end } = await open(info, { viewport: { width: 1024, height: 768 } }, { route: ROUTES.th }), bad = []; await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[1024, 768], [844, 390], [390, 844]]) for (const letters of ['100%', '200%', '100%', '150%', '200%']) {
      await page.setViewportSize({ width, height }); await page.evaluate(letters => document.documentElement.style.setProperty('font-size', letters, 'important'), letters); await page.waitForTimeout(150);
      bad.push(...await page.evaluate(where => [...document.querySelectorAll('.angel-verse')].flatMap(e => { const own = e.getBoundingClientRect(); return [...e.querySelectorAll('thai-word, thai-word-wide')].filter(w => w.getBoundingClientRect().right > own.right + 1).map(w => `${where}: ${w.textContent}`); }), `${width}x${height}, ${letters}`));
    }
    await end(); expect(bad).toEqual([]);
  });
  test('every word is easy to read on the living picture', async ({}, info) => {
    test.skip(kind !== 'chromium', 'the picture is the same in every browser'); test.setTimeout(150_000);
    for (const size of [PHONE, WIDE]) {
      const { page, end } = await open(info, size); await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'); scene.hold(0, 12); scene.free(); }); await page.waitForTimeout(400); await page.addStyleTag({ content: MUTE });
      const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = Math.round(size.viewport.height * .3);
      for (let y = 0; y < far + step; y += step) { await page.evaluate(y => scrollTo(0, y), Math.min(y, far)); await page.waitForTimeout(350); expect(await unreadable(page), `${size.viewport.width} px, ${y} px down`).toEqual([]); }
      await end();
    }
    // The header over the silk, where the window is as narrow as a wide one can be.
    for (const [width, height] of [[900, 800], [1024, 768], [1200, 750]]) { const { page, end } = await open(info, { viewport: { width, height } }); await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'); scene.hold(0, 12); scene.free(); }); await page.waitForTimeout(400); await page.addStyleTag({ content: MUTE }); expect(await unreadable(page), `${width}x${height}`).toEqual([]); await end(); }
  });

  for (const [language, route] of Object.entries(ROUTES).slice(1)) test(`${language}: every text is easy to read on the living picture, and his foot stands beside the words`, async ({}, info) => {
    test.skip(kind !== 'chromium', 'the picture is the same in every browser'); test.setTimeout(150_000);
    for (const size of [PHONE, WIDE]) {
      const { page, errors, end } = await open(info, size, { route }), rtl = await page.evaluate(() => document.dir === 'rtl'); await page.evaluate(() => { const { scene } = document.querySelector('.angel-view canvas'); scene.hold(0, 12); scene.free(); }); await page.waitForTimeout(400); await page.addStyleTag({ content: MUTE });
      for (let i = 0; i < await page.locator('[data-eye]').count(); i++) {
        await page.locator('[data-eye]').nth(i).evaluate(e => { const r = e.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }); await page.waitForTimeout(450);
        expect(await unreadable(page), `${size.viewport.width} px, text ${i + 1}`).toEqual([]);
      }
      if (size === WIDE) {
        const row = 120, silk = (await picture(page, 0, 12, row, 68)).map((c, i) => [c, (i % row + .5) / row]).filter(([c]) => green(c)).map(([, x]) => x), middle = silk.reduce((a, b) => a + b, 0) / silk.length;
        expect(middle, 'the middle of the robe').toBeGreaterThan(rtl ? .2 : .6); expect(middle, 'the middle of the robe').toBeLessThan(rtl ? .4 : .8);
      }
      expect(errors).toEqual([]); await end();
    }
  });
});
