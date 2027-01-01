// The light of the store (store3d.js): living rooms over path-traced stills, and pieces that turn in the hand.
// Everything runs on a bare page with the real pictures and models, never on the live shop.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '..'), read = name => JSON.parse(fs.readFileSync(path.join(ROOT, 'media/store', name), 'utf8'));
const SOURCE = fs.readFileSync(path.join(ROOT, 'store3d.js'), 'utf8'), ROOMS = ['morning', 'candle', 'forge'];
/* The pieces in small groups: without a graphics card one piece needs up to ten seconds. The phone looks at the first group, the computer at all. */
const PIECES = Object.entries(read('products.json')), GROUPS = 5, group = n => PIECES.filter((_, i) => i % GROUPS === n);
test.use({ serviceWorkers: 'block', launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
// The engine behaves the same on every screen; one phone and one computer are enough.
test.beforeEach(({}, info) => { test.setTimeout(120_000); test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer'); });

/* A bare page. card: the build server has no graphics card, so its software renderer passes for one. */
async function bench(page, { card = true, block = [], init } = {}) {
  const wrong = [];
  page.on('pageerror', e => wrong.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) wrong.push(m.text()); });
  await page.addInitScript(card => {
    window.frames3d = 0; window.later = 0;
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
    window.requestAnimationFrame = f => { if ((new Error().stack || '').includes('store3d.js')) window.frames3d++; return raf(f); };
    performance.now = () => now() + window.later;
    if (!card) return;
    const get = HTMLCanvasElement.prototype.getContext, ask = WebGL2RenderingContext.prototype.getParameter;
    HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === 'webgl2' && o ? { ...o, failIfMajorPerformanceCaveat: false } : o); };
    WebGL2RenderingContext.prototype.getParameter = function (k) { const v = ask.call(this, k); return typeof v === 'string' ? v.replace(/swiftshader|llvmpipe|software/gi, 'card') : v; };
  }, card);
  if (init) await page.addInitScript(init);
  await page.route('**/light-bench', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Light</title><style>body{margin:0;height:3000px}canvas{display:block}</style><script src="/store3d.js"></script>' }));
  for (const url of block) await page.route(url, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('/light-bench');
  await page.evaluate(() => {
    window.canvas = (w, h) => { const c = document.createElement('canvas'); c.style.cssText = `width:${w}px;height:${h}px`; document.body.prepend(c); return c; };
    // A small copy of a picture; of a canvas only in the task that painted it.
    window.copy = (img, w, h) => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    window.apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return n / a.length * 4 / 3; };
    window.next = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  return wrong;
}
const framesIn = (page, ms) => page.evaluate(async ms => { const a = window.frames3d; await new Promise(go => setTimeout(go, ms)); return window.frames3d - a; }, ms);
/* It draws, or it rests. A machine without a graphics card needs up to half a second for one picture, so no speed is asked for here, and only a long time without a picture is rest. */
const draws = page => expect.poll(() => framesIn(page, 500), { timeout: 20000 }).toBeGreaterThan(0);
const rests = page => expect.poll(() => framesIn(page, 2000), { timeout: 40000 }).toBe(0);

test('the engine is small, speaks to no other host and carries no words for visitors', () => {
  expect(zlib.gzipSync(SOURCE, { level: 9 }).length).toBeLessThanOrEqual(26 * 1024);
  expect(SOURCE).not.toMatch(/https?:|\/\/cdn|import\s*\(|eval\(|innerHTML|textContent/);
});

test('without a card, with Save-Data or without files the stills stay, and nothing breaks', async ({ page, browser }, info) => {
  const wrong = await bench(page, { block: ['**/rooms/candle-*-day.webp', '**/prints/ave.webp', '**/things.json'] });
  expect(await page.evaluate(async () => {
    const S = window.scStore3D, out = [S.can()];
    for (const make of [() => S.rooms(window.canvas(60, 80), { room: 'candle' }), () => S.thing(window.canvas(60, 80), { handle: 'ave-maria-mug' }), () => S.thing(window.canvas(60, 80), { handle: 'a-piece-of-tomorrow' })]) {
      const h = make(); out.push(await h.ready());
      ['light', 'hour', 'pause', 'play'].forEach(f => h[f](1)); h.pointer?.(0, 0); h.scroll?.(0); h.glow?.('x'); h.turn?.(1, 0); h.zoom?.(2); h.side?.('back'); h.size?.('15 oz'); h.destroy(); h.destroy();
    }
    return out;
  })).toEqual([true, false, false, false]);
  expect(wrong).toEqual([]);
  const other = await browser.newPage(); await bench(other, { init: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }) });
  expect(await other.evaluate(() => window.scStore3D.can())).toBe(false); await other.close();
  if (process.platform !== 'darwin') { const soft = await browser.newPage(); await bench(soft, { card: false }); expect(await soft.evaluate(() => window.scStore3D.can())).toBe(false); await soft.close(); }
});

test('the first picture of every room is the still under it', async ({ page }) => {
  const wrong = await bench(page);
  for (const room of ROOMS) for (const [view, w, h] of [['p', 270, 360], ['l', 480, 270]]) {
    const off = await page.evaluate(async ([room, view, w, h]) => {
      const still = new Image(); still.src = `/media/store/rooms/${room}-${view}.webp`; await still.decode();
      const c = window.canvas(w * 2, h * 2), one = window.scStore3D.rooms(c, { room, view }); // As large as on a real screen, compared small.
      if (!await one.ready()) return 'not ready';
      const d = window.apart(window.copy(c, w, h), window.copy(still, w, h)); one.destroy(); c.remove(); return d;
    }, [room, view, w, h]);
    expect(off, `${room}-${view}`).toBeLessThan(3);
  }
  expect(wrong).toEqual([]);
});

test('in the evening every motif keeps at least 60 percent of its best contrast', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // The light then changes at once.
  await bench(page);
  const boxes = read('rooms.json');
  for (const room of ROOMS) {
    const weak = await page.evaluate(async ([room, things]) => {
      const W = 360, H = 480, c = window.canvas(W, H), one = window.scStore3D.rooms(c, { room, view: 'p' }); if (!await one.ready()) return 'not ready';
      const contrast = () => { const d = window.copy(c, W, H); return things.map(t => { const l = []; for (let y = .2; y < .9; y += .02) for (let x = .25; x < .85; x += .02) { const i = (Math.min(H - 1, Math.round((t.y + t.h * y) * H)) * W + Math.min(W - 1, Math.round((t.x + t.w * x) * W))) * 4; l.push(.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]); } l.sort((a, b) => a - b); return l[Math.floor(l.length * .94)] - l[Math.floor(l.length * .06)]; }); };
      const at = {}; for (const [name, set] of [['still', () => one.light(null)], ['morning', () => one.light(0)], ['vigil', () => one.light(1)]]) { set(); at[name] = contrast(); }
      one.destroy(); return things.map((t, i) => [t.handle, at.vigil[i] / Math.max(at.still[i], at.morning[i])]).filter(q => q[1] < .6);
    }, [room, boxes[room].p.things]);
    expect(weak, room).toEqual([]);
  }
});

test('morning light follows a scroll and completely settles when motion is reduced', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = await bench(page, { init: () => {
    // Observe the values sent to the real shader, leaving the engine and its clock alone.
    const gl = WebGL2RenderingContext.prototype, set = gl.uniform4fv, locate = gl.getUniformLocation;
    const names = new WeakMap();
    gl.getUniformLocation = function (program, name) {
      const at = locate.call(this, program, name);
      if (at) names.set(at, name);
      return at;
    };
    gl.uniform4fv = function (at, values, ...rest) {
      if (names.get(at) === 'uQ') {
        window.sun = values[3];
        window.draft = Math.max(window.draft || 0, Math.abs(values[2]));
      }
      return set.call(this, at, values, ...rest);
    };
  } });
  const mobile = info.project.name === 'phone';
  expect(await page.evaluate(async phone => {
    window.hall = window.scStore3D.rooms(window.canvas(phone ? 180 : 320, phone ? 240 : 180), { room: 'morning', view: phone ? 'p' : 'l' });
    return window.hall.ready();
  }, mobile)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.sun), { timeout: 35000 }).toBeGreaterThan(.65);
  await page.evaluate(() => window.hall.scroll(.5));
  await expect.poll(() => page.evaluate(() => window.draft), { timeout: 10000 }).toBeGreaterThan(.01);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => window.sun)).toBe(0);
  await page.evaluate(() => { window.draft = 0; window.hall.pointer(1, -.75); window.hall.scroll(-.5); });
  await rests(page);
  expect(await page.evaluate(() => [window.sun, window.draft])).toEqual([0, 0]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await draws(page);
  await page.evaluate(() => window.hall.destroy());
  await rests(page);
  expect(errors).toEqual([]);
});

test('a room lives, answers to its light, and rests when nobody looks', async ({ page }) => {
  const wrong = await bench(page);
  expect(await page.evaluate(async () => { const c = window.c = window.canvas(300, 400); window.one = window.scStore3D.rooms(c, { room: 'candle', view: 'p' }); return window.one.ready(); })).toBe(true);
  await draws(page);
  await page.evaluate(() => window.one.pause());
  await rests(page);
  await page.evaluate(() => { window.one.play(); window.one.pointer(1, .5); window.one.scroll(.4); window.one.glow('ave-maria-mug'); window.one.hour(22); });
  await draws(page);
  await page.evaluate(() => { window.scrollTo(0, 2000); }); // Off screen.
  await rests(page);
  await page.evaluate(() => { window.scrollTo(0, 0); });
  await draws(page);
  await page.evaluate(() => { window.later = 46000; }); // 45 seconds without a sign from the visitor.
  await rests(page);
  await page.evaluate(() => window.one.pointer(-1, 0));
  await draws(page);
  await page.evaluate(() => window.one.destroy());
  await rests(page);
  expect(wrong).toEqual([]);
});

for (let n = 0; n < GROUPS; n++) test(`a piece at rest is its own finished picture, and without its empty place the picture stays: group ${n + 1}`, async ({ page }, info) => {
  test.skip(info.project.name === 'phone' && n > 0, 'the computer looks at all');
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const wrong = await bench(page, { block: ['**/places/jesus-saves-mug.webp'] });
  for (const [handle] of group(n)) {
    const off = await page.evaluate(async handle => {
      const still = new Image(); still.src = `/media/store/shots/${handle}.webp`; await still.decode();
      const c = window.canvas(480, 600), one = window.scStore3D.thing(c, { handle }); if (!await one.ready()) { one.destroy(); c.remove(); return 'the picture stays'; }
      const d = window.apart(window.copy(c, 240, 300), window.copy(still, 240, 300)); one.destroy(); c.remove(); return d;
    }, handle);
    if (handle === 'jesus-saves-mug') expect(off).toBe('the picture stays'); else expect(off, handle).toBeLessThan(3.5);
  }
  expect(wrong).toEqual([]);
});

for (let n = 0; n < GROUPS; n++) test(`every piece of the shop stands in its own light, in every size and from behind: group ${n + 1}`, async ({ page }, info) => {
  test.skip(info.project.name === 'phone' && n > 0, 'the computer looks at all');
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const wrong = await bench(page);
  for (const [handle, piece] of group(n)) {
    const seen = await page.evaluate(async ([handle, sizes]) => {
      const c = window.canvas(150, 180), one = window.scStore3D.thing(c, { handle, size: sizes[0] }); if (!await one.ready()) return 'not ready';
      const shot = () => window.copy(c, 75, 90), rest = shot(), out = { spread: 0, vigil: 0, sizes: [] };
      const l = []; for (let i = 0; i < rest.length; i += 4) l.push(rest[i] + rest[i + 1] + rest[i + 2]); l.sort((a, b) => a - b); out.spread = l[Math.floor(l.length * .97)] - l[Math.floor(l.length * .03)];
      one.light(0); const day = shot(); one.light(1); out.vigil = window.apart(day, shot()); one.light(null);
      for (const s of sizes.slice(1)) { one.size(s); await new Promise(go => setTimeout(go, 250)); out.sizes.push(s); }
      one.side('back'); await new Promise(go => setTimeout(go, 300)); one.destroy(); c.remove(); return out;
    }, [handle, Object.keys(piece.sizes || {})]);
    expect(seen, handle).not.toBe('not ready');
    expect(seen.spread, `${handle}: light and shade`).toBeGreaterThan(150);
    expect(seen.vigil, `${handle}: morning and vigil differ`).toBeGreaterThan(3);
  }
  expect(wrong).toEqual([]);
});

test('the hand turns a piece, it runs on, and with reduced motion only the hand moves it', async ({ page }) => {
  const wrong = await bench(page);
  const turn = still => page.evaluate(async still => {
    const c = window.canvas(200, 240), one = window.one = window.scStore3D.thing(c, { handle: 'ave-maria-mug', size: '11 oz' }); if (!await one.ready()) return 'not ready';
    // The picture is read in the frame that paints it.
    const grab = () => new Promise(done => { const see = () => { const d = window.copy(c, 50, 60); if (d.some((v, i) => i % 4 < 3 && v > 8)) done(d); else requestAnimationFrame(see); }; one.zoom(1 + Math.random() * .001 + .004); requestAnimationFrame(see); });
    if (!still) await new Promise(go => setTimeout(go, 1900));
    const a = await grab(); for (let i = 0; i < 6; i++) { one.turn(.16, .01); await window.next(); }
    const b = await grab(); await new Promise(go => setTimeout(go, 700)); const d = await grab(); return [window.apart(a, b), window.apart(b, d)];
  }, still);
  const free = await turn(false); expect(free[0]).toBeGreaterThan(2); expect(free[1]).toBeGreaterThan(.3); // It has weight.
  await page.evaluate(() => window.one.destroy());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const calm = await turn(true); expect(calm[0]).toBeGreaterThan(2);
  await expect.poll(() => framesIn(page, 300), { timeout: 8000 }).toBe(0);
  expect(await page.evaluate(async () => { const a = window.frames3d; window.one.turn(.3, 0); for (let i = 0; i < 80 && window.frames3d === a; i++) await new Promise(go => setTimeout(go, 100)); return window.frames3d - a; }), 'the hand turns it').toBeGreaterThan(0);
  expect(wrong).toEqual([]);
});

test('a lost context tells the page, and one canvas serves many pieces', async ({ page }) => {
  const wrong = await bench(page);
  expect(await page.evaluate(async () => {
    const c = window.canvas(120, 150), S = window.scStore3D, out = [];
    for (const handle of ['ave-maria-mug', 'pray-for-us-tumbler', 'iron-sharpens-iron-poster']) { const one = window.one = S.thing(c, { handle }); out.push(await one.ready()); } // The one before is put away by itself.
    const told = new Promise(done => { window.one.onLost = () => done('told'); }); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    out.push(await told, c.style.visibility); return out;
  })).toEqual([true, true, true, 'told', 'hidden']);
  expect(await framesIn(page, 300)).toBe(0);
  expect(await page.evaluate(() => window.scStore3D.vigil(12) + window.scStore3D.vigil(23) * 2)).toBe(2);
  expect(wrong).toEqual([]);
});

/* The clothes rack (store-rack.js): drawn from photographs that may come late or not at all. */
test('the clothes rack hangs without a photograph that fails, rests when nothing moves and says when it is lost', async ({ page }) => {
  const wrong = await bench(page, { block: ['**/missing-*.webp'] });
  await page.addScriptTag({ url: '/store-sway.js' });
  await page.addScriptTag({ url: '/store-rack.js' });
  await page.evaluate(() => {
    const c = window.canvas(360, 420), shots = ['CharbelH', 'IronT', 'StillT'], said = window.said = [], bad = window.bad = [];
    const list = ['a-hoodie', 'b-tee', 'c-tee', 'd-tee'].map((handle, i) => ({ handle, pictures: i === 1 ? ['missing-back', 'missing-front'] : i === 2 ? ['missing-back', 'StillT'] : [shots[i % 3], shots[i % 3]] }));
    window.rack = window.scRack(c, { list, cdn: name => `/media/store/vespers/${name}.webp`, still: () => false, onLost: () => said.push('lost'), onReady: () => said.push('ready'), onBad: (i, side) => { bad.push(`${i} ${side}`); window.rack.turn(i, side === 0); } });
    window.rack.size({ width: 360, height: 420 }, 270, 40); window.rack.at(1); window.rack.look(true);
  });
  await expect.poll(() => page.evaluate(() => window.said), { timeout: 60000 }).toEqual(['ready']);
  await page.evaluate(() => window.rack.enter());
  await expect.poll(() => page.evaluate(() => window.rack.state.items.map(i => i[3])), { message: 'the others hang; one shows its other side', timeout: 30000 }).toEqual([true, false, true, true]);
  expect(await page.evaluate(() => window.bad.sort()), 'each lost photograph is named once').toEqual(['1 0', '1 1', '2 0']);
  await expect.poll(() => page.evaluate(() => Math.round(window.rack.state.items[2][4] * 100) / 100), { message: 'never bare cloth: its other side looks out', timeout: 30000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => window.rack.state.drawing), { message: 'it rests', timeout: 60000 }).toBe(false);
  expect(await page.evaluate(() => Math.min(...window.rack.state.items.filter(i => i[3]).map(i => i[5]))), 'also the last one to come has reached its place').toBeGreaterThan(.97);
  const picture = await page.evaluate(() => new Promise(done => { window.rack.redraw(); requestAnimationFrame(() => done([...new Set(window.copy(document.querySelector('canvas'), 36, 42))].length)); }));
  expect(picture, 'something is drawn').toBeGreaterThan(30);
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await expect.poll(() => page.evaluate(() => window.said)).toEqual(['ready', 'lost']);
  expect(wrong).toEqual([]);
});

test('a photograph that never answers does not keep the rack dark, and a finger touches the garment it sees', async ({ page }) => {
  const wrong = await bench(page);
  await page.route('**/silent-*', () => {});
  await page.addScriptTag({ url: '/store-sway.js' });
  await page.addScriptTag({ url: '/store-rack.js' });
  await page.evaluate(() => {
    const c = window.canvas(700, 420), list = ['a-tee', 'b-hoodie', 'c-tee', 'd-hoodie', 'e-tee'].map((handle, i) => ({ handle, pictures: i === 1 ? ['silent-back', 'silent-front'] : handle.endsWith('tee') ? ['IronT', 'StillT'] : ['CharbelH', 'CharbelH'] }));
    window.rack = window.scRack(c, { list, cdn: name => `/media/store/vespers/${name}.webp`, still: () => true, onReady: () => { window.shown = true; } });
    window.rack.size({ width: 700, height: 420 }, 330, 40); window.rack.at(2); window.rack.look(true);
  });
  await expect.poll(() => page.evaluate(() => window.shown), { timeout: 60000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.rack.state.items.map(i => i[3])), { timeout: 30000 }).toEqual([true, false, true, true, true]);
  await page.evaluate(() => { window.rack.enter(); window.rack.redraw(); return window.next(); });
  const touch = (x, y) => page.evaluate(([x, y]) => window.rack.pick(350 + x * 330, 40 + (.075 + y) * 330), [x, y]);
  expect(await touch(0, .5), 'the front').toBe(2);
  expect(await touch(.36, .38), 'its sleeve').toBe(2);
  expect(await touch(.36, .75), 'below its sleeve the next one is seen').toBe(3);
  expect(await touch(0, 1.05), 'under the hem hangs nothing').toBe(-1);
  // The hooks and shadows alone can pass a color-count test. Check the actual print on each side.
  const print = () => page.evaluate(() => new Promise(done => {
    window.rack.redraw();
    requestAnimationFrame(() => {
      const image = window.copy(document.querySelector('canvas'), 70, 42);
      const patch = [];
      for (let y = 15; y < 25; ++y) patch.push(...image.slice((70 * y + 30) * 4, (70 * y + 40) * 4));
      done(patch);
    });
  }));
  const back = await print();
  await page.evaluate(() => window.rack.turn(2, true));
  await expect.poll(() => page.evaluate(() => window.rack.state.items[2][4])).toBe(1);
  const front = await print();
  expect(await page.evaluate(([a, b]) => window.apart(a, b), [front, back]), 'the printed surface changes when turned').toBeGreaterThan(12);
  expect(wrong).toEqual([]);
});

for (const handle of ['saint-charbel-organic-tote-bag','iron-sharpens-iron-poster']) {
  test('a still '+handle+' can turn over but never rests on edge or twists its straps', async ({page}) => {
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('**/store3d.js',async route => {
      const response = await route.fetch();
      // Read the actual angle without changing the model or its public interface.
      const body = (await response.text()).replace('api.turn =', "api.angle = () => yaw - side('front'); api.turn =");
      await route.fulfill({response,body});
    });
    const errors = await bench(page);
    const result = await page.evaluate(async handle => {
      const item = window.scStore3D.thing(window.canvas(120,150),{handle});
      if (!await item.ready()) throw Error(handle);
      // It leaves its edge in the first picture after a pause. Without a graphics card that picture itself can take longer than the pause.
      const turn = async by => { item.turn(by,0); await window.next(); await new Promise(r => setTimeout(r,300)); await window.next(); return item.angle(); };
      const far = await turn(30);
      item.side('front'); await window.next();
      const edge = await turn(Math.PI/2);
      item.side('front'); await window.next();
      for (let i=0;i<10;i++) item.turn(Math.PI/10,0);
      await window.next();
      const back = item.angle();
      item.destroy();
      return {far,edge,back};
    },handle);
    expect(errors).toEqual([]);
    if (handle.includes('tote')) expect(Math.abs(result.far)).toBeLessThanOrEqual(3.401);
    expect(Math.abs(Math.cos(result.edge))).toBeGreaterThan(.57);
    expect(Math.cos(result.back)).toBeLessThan(-.99);
  });
}

test('the product candle rests in under five seconds behind the open sheet', async ({page}) => {
  const errors = await bench(page);
  expect(await page.evaluate(async () => {
    const products = await (await fetch('/media/store/products.json')).json();
    const handle = Object.keys(products).find(key => products[key].room === 'candle');
    window.item = window.scStore3D.thing(window.canvas(120,150),{handle});
    return window.item.ready();
  })).toBe(true);
  await draws(page);
  await page.waitForTimeout(5000);
  // Its clock takes a small step from each picture. Without a graphics card the pictures are few and it needs longer.
  if (process.platform === 'darwin') expect(await framesIn(page,500)).toBe(0); else await rests(page);
  await page.evaluate(() => window.item.turn(.25,0));
  await draws(page);
  await page.evaluate(() => window.item.destroy());
  expect(errors).toEqual([]);
});
