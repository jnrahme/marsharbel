// Praying with the Angels on a real graphics card, in every browser that is installed here. GitHub's machines have no card: there these tests are skipped,
// and angel-prayers.spec.js uses a stand-in. Only WebKit does not say that it draws with the processor: there they run on GitHub too, very slowly, a picture a second and more.
// So these get more time there. What needs hundreds of pictures, or says how long something takes, is asked with a card only.
const { test, expect, chromium, firefox, webkit } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { ROUTES, MUTE, unreadable } = require('./angel-prayers.cjs');
const path = require('node:path');
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }, WIDE = { viewport: { width: 1366, height: 768 } };
const START = { chromium: () => chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] }), firefox: () => firefox.launch(), webkit: () => webkit.launch() };
test.describe.configure({ mode: 'serial', timeout: process.platform === 'linux' ? 300_000 : 30_000 }); // A browser can take long to open there.

for (const kind of Object.keys(START)) test.describe(kind, () => {
  let browser, real = false; const slow = kind === 'webkit' && process.platform === 'linux', wait = ms => slow ? Math.max(300_000, ms) : ms, soon = ms => slow ? 60_000 : ms;
  test.beforeAll(async ({}, info) => {
    if (info.project.name !== 'laptop') return; browser = await START[kind]().catch(() => null); if (!browser) return;
    const page = await browser.newPage(); real = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), d = gl?.getExtension('WEBGL_debug_renderer_info'); return !!gl && !/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }); await page.close();
  });
  test.afterAll(() => browser?.close());
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'opens its own windows'); test.skip(!browser, `${kind} is not installed`); test.skip(!real, 'needs a real graphics card'); test.setTimeout(wait(30_000)); });

  // fresh: the programs are changed by a hair, so that no browser takes them from its memory, as on a first visit.
  async function open(info, size, { fresh = false, route = ROUTES.en, code = '' } = {}) {
    const context = await browser.newContext({ ...size, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' }), errors = [];
    await context.addInitScript(() => {
      window.__MARSHARBEL_QA__ = { runner: 'test' }; window.seen = { asked: 0, shift: 0, paint: 0, silent: 0 };
      const look = (type, does) => { if (PerformanceObserver.supportedEntryTypes.includes(type)) new PerformanceObserver(l => l.getEntries().forEach(does)).observe({ type, buffered: true }); };
      look('layout-shift', e => { seen.shift += e.value; }); look('largest-contentful-paint', e => { seen.paint = e.startTime; });
      const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { if (a[0] === 'webgl2') seen.asked ||= performance.now(); return real.apply(this, a); };
      let last = performance.now(); setInterval(() => { const now = performance.now(); if (seen.asked) seen.silent = Math.max(seen.silent, now - Math.max(last, seen.asked)); last = now; }, 4);
    });
    await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    if (code) await context.route('**/angel-scene.js*', r => r.fulfill({ body: code, contentType: 'text/javascript' }));
    if (fresh) { const n = String(Math.floor(Math.random() * 9e5) + 1e5), code = readFileSync(path.join(__dirname, '..', 'angel-scene.js'), 'utf8').replaceAll('o=vec4(', `o=1.00${n}*vec4(`); await context.route('**/angel-scene.js*', r => r.fulfill({ body: code, contentType: 'text/javascript' })); }
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (/^angel /.test(m.text())) errors.push(m.text()); });
    await page.goto(route, { waitUntil: 'load' }); await expect(page.locator('.angel-view')).toHaveClass(/is-live/, { timeout: soon(25_000) }); await page.waitForFunction(() => { const s = document.querySelector('.angel-view canvas').scene.state; return s.side; }, null, { timeout: soon(25_000) });
    return { page, errors, end: () => context.close() };
  }
  const jump = (page, windows) => page.evaluate(windows => { const far = parseFloat(getComputedStyle(document.querySelector('.angel-open')).marginBlockEnd); scrollTo({ top: windows === 'landed' ? far : windows * innerHeight, behavior: 'instant' }); }, windows);
  // The live picture for a reader at one of the prayers (0 to 1), after some seconds, at a place of the way (0: the Earth, 1: his foot), made small: rows of [red, green, blue].
  const picture = (page, eye, time, w = 78, h = 168, place = 1) => page.evaluate(async ([eye, time, w, h, place]) => {
    const canvas = document.querySelector('.angel-view canvas'); canvas.scene.hold(eye, time, place); const img = new Image(); img.src = canvas.toDataURL('image/png'); await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out;
  }, [eye, time, w, h, place]);
  const share = (all, is) => all.filter(is).length / all.length, green = ([r, g, b]) => g > r * 1.5 && g > b * 1.2 && g > 24, bright = ([r, g, b]) => r > 225 && g > 222 && b > 205, brown = ([r, g, b]) => r > 70 && r > g * 1.15 && g > b * 1.05 && r < 200;

  const at = (page, place, time = 9) => picture(page, 0, time, 78, 168, place), changed = (a, b) => a.map((p, i) => Math.max(...p.map((v, k) => Math.abs(v - b[i][k]))));
  test('blue Earth, green light, grey Moon and grey plain, then green silk, brown leather and white skin; and it is never too bright for eyes at night', async ({}, info) => {
    test.setTimeout(wait(90_000)); const { page, errors, end } = await open(info, PHONE), blue = ([r, g, b]) => b > r * 1.25 && b > 40, grey = ([r, g, b]) => r > 50 && Math.abs(r - b) < 26 && Math.abs(r - g) < 26, dark = ([r, g, b]) => r + g + b < 60;
    const earth = await at(page, 0), light = await at(page, .27), moon = await at(page, .4), ground = await at(page, .54), far = await at(page, .73), there = await at(page, 1, 12), later = await picture(page, 1, 60);
    expect(share(earth, blue)).toBeGreaterThan(.08); expect(share(earth, green)).toBeLessThan(.05); expect(share(light, ([r, g, b]) => g > r && g > b * 1.15 && g > 24), 'the light that carries us').toBeGreaterThan(.2); expect(share(light, dark), 'and the night around it').toBeGreaterThan(.2);
    expect(share(moon, grey)).toBeGreaterThan(.3); expect(share(ground, grey), 'craters fill the window').toBeGreaterThan(.8); expect(share(far, green), 'his robe, far off').toBeGreaterThan(.06); expect(share(far, green)).toBeLessThan(.4); expect(share(far, grey), 'on a wide plain').toBeGreaterThan(.3); expect(far.filter(brown).length).toBeGreaterThan(20);
    for (let p = 0; p < 1.001; p += .04) { const all = await at(page, Math.min(1, p)); expect(all.reduce((n, c) => n + (c[0] + c[1] + c[2]) / 765, 0) / all.length, `at ${p.toFixed(2)} the light is soft enough for eyes at night`).toBeLessThan(.8); expect(share(all, ([r, g, b]) => r > 252 && g > 252 && b > 248), `at ${p.toFixed(2)}, burnt out`).toBeLessThan(.08); expect(share(all, c => !dark(c)), `at ${p.toFixed(2)} there is something to see`).toBeGreaterThan(.1); }
    for (const [where, all] of [['landed', there], ['at the last prayer', later]]) { expect(share(all, green), where).toBeGreaterThan(.14); expect(all.filter(brown).length, where).toBeGreaterThan(200); expect(share(all, bright), where).toBeGreaterThan(.02); expect(share(all, bright), where).toBeLessThan(.4); }
    expect(errors).toEqual([]); await end();
  });

  // Chromium settles what a reload knows before the page hears of it, WebKit asks the page first. So both are asked.
  test('left in the middle of a scroll, the page opens again where it was, and so does the way back; no older place counts', async ({}, info) => {
    test.skip(kind === 'firefox', 'asked in Chromium and WebKit'); test.setTimeout(wait(60_000)); const { page, end } = await open(info, PHONE), far = 5.5 * PHONE.viewport.height, place = () => page.evaluate(() => scrollY);
    const moves = async y => { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), .05 * far); await page.waitForTimeout(600); await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); };
    for (const p of [.4, 1.2]) for (const how of ['opened again', 'come back to']) {
      await moves(p * far); if (how === 'opened again') await page.reload(); else { await page.evaluate(() => { location.href = '/404.html'; }); await page.waitForURL('**/404.html'); await page.goBack(); }
      for (const ms of [0, 700]) { await page.waitForTimeout(ms); await expect.poll(async () => Math.abs(await place() - p * far), { message: `${how} at ${p}, after ${ms} ms`, timeout: soon(10_000) }).toBeLessThan(3); }
    }
    await end();
  });

  test('the way has no jump: no small step changes the picture much more than the steps beside it', async ({}, info) => {
    test.skip(slow, '500 pictures'); test.setTimeout(90_000); for (const size of [PHONE, WIDE]) {
      const { page, end } = await open(info, size), steps = await page.evaluate(async () => {
        const canvas = document.querySelector('.angel-view canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), out = []; c.width = 98; c.height = Math.round(98 * canvas.height / canvas.width); g.imageSmoothingQuality = 'high'; let last;
        for (let i = 0; i <= 250; i++) { canvas.scene.hold(0, 9, i / 250); g.drawImage(canvas, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data; if (last) { let n = 0; for (let k = 0; k < d.length; k++) n += Math.abs(d[k] - last[k]); out.push(n / d.length); } last = d; if (i % 25 === 0) await new Promise(go => setTimeout(go)); } return out;
      });
      for (let i = 2; i < steps.length - 2; i++) { const near = [steps[i - 2], steps[i - 1], steps[i + 1], steps[i + 2]].sort((a, b) => a - b); expect(steps[i] / Math.max(.5, (near[1] + near[2]) / 2), `${size.viewport.width} px wide, at ${(i / 250).toFixed(3)}`).toBeLessThan(1.6); }
      await end();
    }
  });

  test('a card that draws fewer points shows the same craters', async ({}, info) => {
    const code = readFileSync(path.join(__dirname, '..', 'angel-scene.js'), 'utf8'), opened = code.replace('let fine = 1,', 'let fine = 1; window.fewer = v => { fine = v; }; let '); expect(opened).not.toBe(code);
    const { page, errors, end } = await open(info, PHONE, { code: opened });
    for (const p of [.54, .60, .66]) { await page.evaluate(() => fewer(1)); const all = await at(page, p); await page.evaluate(() => fewer(.5)); const half = await at(page, p), grey = c => (c[0] + c[1] + c[2]) / 3; expect(all.reduce((n, c, i) => n + Math.abs(grey(c) - grey(half[i])), 0) / all.length, `at ${p}`).toBeLessThan(6); }
    expect(errors).toEqual([]); await end();
  });

  test('a turned phone and a turned tablet get the picture for their new shape', async ({}, info) => {
    for (const [size, other] of [[PHONE, [844, 390]], [WIDE, [768, 1024]]]) {
      const { page, errors, end } = await open(info, size), first = [size.viewport.width, size.viewport.height]; await jump(page, 'landed');
      for (const [width, height] of [first, other, first]) { // first of all he has landed: a phone that is turned in the same moment as the jump keeps the words that stand there then
        await page.setViewportSize({ width, height }); await expect.poll(() => page.evaluate(() => document.querySelector('.angel-view canvas').scene.state.side), { timeout: soon(8000) }).toBe(width / height >= 1.25 ? 'wide' : 'tall');
        await expect.poll(() => page.evaluate(() => { const { foot, W, H } = document.querySelector('.angel-view canvas').scene.state; return !!foot && foot.left > -2 && foot.right < innerWidth + 2 && foot.sole > 0 && foot.sole < innerHeight && Math.abs(W / H - innerWidth / innerHeight) < .02; }), { timeout: soon(8000), message: `${width}x${height}: his foot is whole` }).toBe(true);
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
    for (const time of [12, 20, 60]) expect(share(changed(await picture(page, .09, time), await picture(page, .09, time + 1)), v => v > 12), `${time} s`).toBeGreaterThan(.08);
    await end();
  });

  test('wherever the finger rests on the way, everything there goes on living', async ({}, info) => {
    const { page, end } = await open(info, PHONE);
    for (const [place, what, least] of [[0, 'the Earth turns', .10], [.17, 'the Earth, the stars and the light', .03], [.29, 'light streams in the beam', .08], [.4, 'light falls on the Moon', .02], [.75, 'his robe moves far off', .02], [.91, 'and near', .08]]) for (const time of [6, 45]) expect(share(changed(await at(page, place, time), await at(page, place, time + 2)), v => v > 9), `${what}, ${time} s`).toBeGreaterThan(least);
    await end();
  });

  test('from afar his robe is the same silk and no pole: it grows wider towards us, no fold is straight, and it moves', async ({}, info) => {
    const { page, errors, end } = await open(info, PHONE), look = (place, time) => page.evaluate(([place, time]) => { // the cloth in four rows between the edge of the window and his foot, forty points in each
      const canvas = document.querySelector('.angel-view canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); canvas.scene.hold(0, time, place); const { W, H, foot } = canvas.scene.state; c.width = W; c.height = H; g.drawImage(canvas, 0, 0);
      return [.2, .36, .52, .68].map(part => {
        const d = g.getImageData(0, Math.round(foot.top * W / canvas.clientWidth * part), W, 1).data, silk = [[]]; // the largest green piece: a green spark beside him does not count
        for (let x = 0; x < W; x++) if (d[x * 4 + 1] > 20 && d[x * 4 + 1] > d[x * 4] * 1.45 && d[x * 4 + 1] > d[x * 4 + 2] * 1.35) { if (x - silk.at(-1).at(-1) > 8) silk.push([]); silk.at(-1).push(x); }
        const [piece] = silk.sort((p, q) => q.length - p.length), a = piece[0], b = piece.at(-1);
        return { wide: b - a, light: Array.from({ length: 40 }, (_, i) => { const k = 4 * Math.round(a + (b - a) * (i + .5) / 40); return d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; }) };
      });
    }, [place, time]);
    const mean = v => v.reduce((a, b) => a + b) / v.length, alike = (a, b) => { const A = mean(a), B = mean(b), sum = f => a.reduce((n, _, i) => n + f(a[i] - A, b[i] - B), 0); return sum((x, y) => x * y) / Math.sqrt(sum(x => x * x) * sum((_, y) => y * y)); };
    let near = 0; for (const time of [9, 12, 20, 40]) near += mean((await look(.8, time)).flatMap(row => row.light)) / 4; // four moments: how bright his folds are at a single one is chance (37 to 45 of 255) and different on every card
    for (const place of [.64, .66]) for (const time of [9, 40]) {
      const where = `at ${place}, ${time} s`, now = await look(place, time), later = await look(place, time + 2), all = now.flatMap(row => row.light), then = later.flatMap(row => row.light);
      expect(now[0].wide / now[3].wide, `${where}: it comes down from above us`).toBeGreaterThan(1.05); expect(alike(now[0].light, now[3].light), `${where}: its folds go their own way`).toBeLessThan(.95);
      expect(all.filter((v, i) => Math.abs(v - then[i]) > 5).length / all.length, `${where}: it moves`).toBeGreaterThan(.1); expect(mean(all) / near, `${where}: the same dark silk as near him`).toBeLessThan(1.6); // 1.2 to 1.35 on a Mac and in Linux, 2.1 to 2.2 while it still was a bright pole
    }
    expect(errors).toEqual([]); await end();
  });

  test('the night beside him stays dark: no speck at the edge of his picture is drawn out into a line', async ({}, info) => {
    test.setTimeout(wait(60_000)); const { page, errors, end } = await open(info, { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 }), lines = await page.evaluate(async () => {
      const canvas = document.querySelector('.angel-view canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), out = [], w = c.width = canvas.width, h = c.height = canvas.height;
      for (let i = 76; i <= 90; i++) { // a level line in the dark that begins at the side of the window: lighter than six rows above it and below it
        canvas.scene.hold(0, 9, i / 100); g.drawImage(canvas, 0, 0); const d = g.getImageData(0, 0, w, h).data, v = (x, y) => { const k = (y * w + x) * 4; return (d[k] + d[k + 1] + d[k + 2]) / 3; };
        for (const x of [k => k, k => w - 1 - k]) for (let y = 6; y < h - 6; y++) { let k = 0; for (; k < w; k++) { const by = Math.max(v(x(k), y - 6), v(x(k), y + 6)); if (by > 16 || v(x(k), y) - by < 1.5) break; } if (k > w * .04) out.push(`at .${i}, ${y} of ${h} down, ${k} points long`); }
        await new Promise(go => setTimeout(go));
      } return out;
    });
    expect(lines).toEqual([]); expect(errors).toEqual([]); await end();
  });

  test('the live picture begins where the still picture ends, in windows of every shape', async ({}, info) => {
    test.setTimeout(wait(120_000));
    for (const [width, height] of [[390, 844], [320, 568], [360, 640], [768, 1024], [820, 1180], [1366, 768], [1920, 950], [1024, 900]]) {
      const { page, end } = await open(info, { viewport: { width, height } });
      await page.addStyleTag({ content: '.angel-view ~ *, .angel-memory > figcaption, main > :not(.angel-memory), .topbar, .skip-link, .angel::after { visibility: hidden !important; } .angel-view canvas { transition: none !important; }' });
      const shot = async live => { await page.evaluate(live => { const c = document.querySelector('.angel-view canvas'); c.scene.hold(0, 0, 0); c.style.opacity = live ? 1 : 0; }, live); await page.waitForTimeout(120); return (await page.screenshot({ scale: 'css' })).toString('base64'); };
      const far = await page.evaluate(async both => { const [a, b] = await Promise.all(both.map(async s => { const img = new Image(); img.src = 'data:image/png;base64,' + s; await img.decode(); const c = document.createElement('canvas'); c.width = innerWidth >> 2; c.height = innerHeight >> 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; })); let n = 0; for (let i = 0; i < a.length; i++) n += Math.abs(a[i] - b[i]); return n / a.length; }, [await shot(false), await shot(true)]);
      expect(far, `${width}x${height}`).toBeLessThan(5); await end();
    }
  });

  test('a first visit never waits for the scene, nothing jumps, and the largest paint comes before it', async ({}, info) => {
    test.setTimeout(wait(120_000)); const silent = []; // Without a card the order counts, not the time: how long a processor draws says nothing about a phone.
    // Other work on this computer may disturb a visit; a scene that blocks would disturb every one.
    for (let i = 0; i < (slow ? 1 : 6) && !silent.some(ms => ms < 52); i++) { const { page, errors, end } = await open(info, PHONE, { fresh: true }); await page.waitForTimeout(500); const s = await page.evaluate(() => seen); silent.push(s.silent); expect(s.shift).toBe(0); if (s.paint) expect(s.paint).toBeLessThan(s.asked); expect(errors).toEqual([]); await end(); }
    if (!slow) expect(Math.min(...silent), `the longest silence of each visit, in ms: ${silent.map(Math.round)}`).toBeLessThan(52);
  });

  test('an ordinary phone follows the finger with little work: the processor slowed four times', async ({}, info) => {
    test.skip(kind !== 'chromium', 'only this browser can be slowed'); test.setTimeout(120_000); let best = null;
    for (let i = 0; i < 4 && !best; i++) { // other work on this computer may disturb a visit
      const context = await browser.newContext({ ...PHONE, deviceScaleFactor: 3, isMobile: true, baseURL: info.project.use.baseURL || process.env.BASE_URL, serviceWorkers: 'block' });
      await context.addInitScript(() => {
        window.__MARSHARBEL_QA__ = { runner: 'test' }; window.spent = []; window.tasks = []; let now = 0; const raf = window.requestAnimationFrame.bind(window), add = EventTarget.prototype.addEventListener, clock = f => function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { now += performance.now() - t; } };
        window.requestAnimationFrame = f => raf(clock(f)); EventTarget.prototype.addEventListener = function (type, f, o) { return add.call(this, type, type === 'scroll' && typeof f === 'function' ? clock(f) : f, o); };
        (function next() { raf(() => { spent.push([scrollY, now]); now = 0; next(); }); })(); new PerformanceObserver(l => l.getEntries().forEach(e => tasks.push([e.startTime, e.duration]))).observe({ type: 'longtask' });
      });
      await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); const page = await context.newPage(), cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await page.goto(ROUTES.en, { waitUntil: 'load' }); await expect(page.locator('.angel-view')).toHaveClass(/is-live/, { timeout: 25_000 }); await page.waitForTimeout(1500);
      const from = await page.evaluate(() => { spent.length = 0; return performance.now(); }), swipe = async way => { for (let k = 0; k < 14; k++) { await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: way > 0 ? 640 : 220, yDistance: -way * 420, speed: 1500, gestureSourceType: 'touch', preventFling: true }); await page.waitForTimeout(60); } }; await swipe(1); await swipe(-1);
      const r = await page.evaluate(from => { const moving = spent.filter((s, i) => i && s[0] !== spent[i - 1][0]).map(s => s[1]).sort((a, b) => a - b), at = q => moving[Math.floor(moving.length * q)]; return { frames: moving.length, median: at(.5), most: at(.95), tasks: tasks.filter(t => t[0] > from && t[1] > 50).map(t => Math.round(t[1])), end: Math.max(...spent.map(s => s[0])) }; }, from); await context.close();
      expect(r.frames).toBeGreaterThan(100); expect(r.end, 'the whole way').toBeGreaterThan(4600); if (r.median < 8 && r.most < 14 && !r.tasks.length) best = r; else console.log('a disturbed visit', JSON.stringify(r));
    }
    expect(best, 'at most 8 ms of script in the median and 14 at 95 %, no task over 50 ms').not.toBeNull();
  });

  test('long Thai words stay in their panel when the letters grow after loading', async ({}, info) => {
    const { page, end } = await open(info, { viewport: { width: 1024, height: 768 } }, { route: ROUTES.th }), bad = []; await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[1024, 768], [844, 390], [390, 844]]) for (const letters of ['100%', '200%', '100%', '150%', '200%']) {
      await page.setViewportSize({ width, height }); await page.evaluate(letters => document.documentElement.style.setProperty('font-size', letters, 'important'), letters); await page.waitForTimeout(150);
      bad.push(...await page.evaluate(where => [...document.querySelectorAll('.angel-verse, .angel-verse ~ .source-meta, blockquote + .source-meta')].flatMap(e => { const own = e.getBoundingClientRect(); return [...e.querySelectorAll('thai-word, thai-word-wide')].filter(w => w.getBoundingClientRect().right > own.right + 1).map(w => `${where}: ${w.textContent}`); }), `${width}x${height}, ${letters}`));
    }
    await end(); expect(bad).toEqual([]);
  });
  test('every word is easy to read on the living picture', async ({}, info) => {
    test.skip(kind !== 'chromium', 'the picture is the same in every browser'); test.setTimeout(300_000);
    for (const size of [PHONE, WIDE]) {
      const { page, end } = await open(info, size); await page.addStyleTag({ content: MUTE });
      const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), step = Math.round(size.viewport.height * .3);
      for (let y = 0; y < far + step; y += step) { await page.evaluate(y => scrollTo(0, y), Math.min(y, far)); await page.waitForTimeout(350); expect(await unreadable(page), `${size.viewport.width} px, ${y} px down`).toEqual([]); }
      await end();
    }
    // The bar of the menu over the silk, for whoever scrolls up a little.
    for (const [width, height] of [[390, 844], [900, 800], [1024, 768], [1200, 750]]) { const { page, end } = await open(info, { viewport: { width, height } }); await page.addStyleTag({ content: MUTE }); await jump(page, 'landed'); await page.waitForTimeout(400); await page.mouse.move(200, 300); await page.mouse.wheel(0, 200); await page.waitForTimeout(300); await page.mouse.wheel(0, -120); await page.waitForTimeout(900); expect(await unreadable(page), `${width}x${height}`).toEqual([]); await end(); }
  });

  for (const [language, route] of Object.entries(ROUTES).slice(1)) test(`${language}: every text is easy to read on the living picture, and his foot stands beside the words`, async ({}, info) => {
    test.skip(kind !== 'chromium', 'the picture is the same in every browser'); test.setTimeout(300_000);
    for (const size of [PHONE, WIDE]) {
      const { page, errors, end } = await open(info, size, { route }), rtl = await page.evaluate(() => document.dir === 'rtl'); await page.addStyleTag({ content: MUTE }); await jump(page, 'landed'); await page.waitForTimeout(600); expect(await unreadable(page), `${size.viewport.width} px, the title under his foot`).toEqual([]); await jump(page, 0); await page.waitForTimeout(300);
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
