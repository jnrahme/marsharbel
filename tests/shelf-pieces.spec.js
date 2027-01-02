// The living pieces on top of the children's shelves: a cedar with an oil lamp, a fishing boat, an inkwell, a rose in a glass.
// Without a graphics card (the build server, or SOFT_CARD=1 on a Mac) they are drawn in software: the same steps, more patience.
const { test, expect: ask, chromium } = require('@playwright/test');
const { gzipSync } = require('node:zlib');
const { readFileSync, existsSync, statSync } = require('node:fs');
const path = require('node:path');
const soft = process.platform !== 'darwin' || !!process.env.SOFT_CARD, wait = ms => soft ? ms * 6 : ms, expect = soft ? ask.configure({ timeout: 60000 }) : ask;
const ROOT = path.join(__dirname, '..'), NAMES = ['lebanon', 'boat', 'ink', 'rose'];

const args = soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

test.use({ serviceWorkers: 'block', launchOptions: { args } });
const prepare = async (context, baseURL) => {
  await context.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { runner: 'pieces' };
    // The pieces refuse a card that is only software. Here it may draw them, slowly and under another name.
    const get = HTMLCanvasElement.prototype.getContext, { prototype } = WebGL2RenderingContext, ask = prototype.getParameter;
    prototype.getParameter = function (k) { const v = ask.call(this, k); return typeof v === 'string' ? v.replace(/swiftshader/gi, 'card') : v; };
    HTMLCanvasElement.prototype.getContext = function (kind, how) {
      const c = get.call(this, kind, how && { ...how, failIfMajorPerformanceCaveat: false });
      if (kind === 'webgl2' && how?.powerPreference === 'low-power') window.card = c;
      return c;
    };
  });
  await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, r => r.abort());
};
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'One narrow and one wide window; every width is tried in the test of the places.');
  test.setTimeout(soft ? 240000 : 60000);
  await prepare(context, baseURL);
});

const at = name => `.shelf-piece[data-piece=${name}]`;
// Where a piece stands in the window: 0 with its middle in the middle, 1 at the lower edge.
const put = (page, name, place = 0) => page.locator(at(name)).evaluate((e, place) => { const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - document.documentElement.clientHeight / 2 * (1 + place), behavior: 'instant' }); }, place);
const live = (page, name) => expect(page.locator(at(name))).toHaveClass(/is-live/, { timeout: wait(20000) });
const frames = page => page.evaluate(() => new Promise(done => { let n = 4; const next = () => n-- ? requestAnimationFrame(next) : done(); next(); }));
const fire = page => page.locator(at('lebanon')).evaluate(e => { const view = {}; e.piece.life.pose(view, 0); return [view.fire, view.smoke]; });
const turn = (page, name) => page.locator(at(name)).evaluate(e => e.piece.turn);
// The picture of a piece as it is seen now, before the cream of the page and on the wood: the mean colour of 48 by 30 fields.
// Of a canvas that is higher than its place only the part that stands in it.
const fields = locator => locator.evaluate(e => {
  const { width: w, height: h } = e, part = e.naturalWidth ? [] : [0, h - w * 5 / 8, w, w * 5 / 8];
  const c = document.createElement('canvas'), pen = c.getContext('2d', { willReadFrequently: true }), mean = new Array(48 * 30 * 3).fill(0); c.width = 720; c.height = 450;
  pen.fillStyle = '#fcf0d8'; pen.fillRect(0, 0, 720, 450); pen.fillStyle = '#a87848'; pen.fillRect(0, 398, 720, 52); pen.drawImage(e, ...part, 0, 0, 720, 450);
  const { data } = pen.getImageData(0, 0, 720, 450);
  for (let y = 0; y < 450; y++) for (let x = 0; x < 720; x++) for (let k = 0; k < 3; k++) mean[((y / 15 | 0) * 48 + (x / 15 | 0)) * 3 + k] += data[(y * 720 + x) * 4 + k] / 225;
  return mean;
});
const picture = (page, name, of = 'canvas') => fields(page.locator(at(name) + '>' + of));
const apart = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
// The same thing at the same place: no difference on the whole, and in no field one that an eye would catch. Only a flame is never twice the same.
const same = (a, b, name) => { expect(apart(a, b), name).toBeLessThan(1); expect(Math.max(...a.map((v, i) => Math.abs(v - b[i]))), name + ', the field that differs most').toBeLessThan(/lebanon/.test(name) ? 45 : 10); };
const asked = page => page.evaluate(() => new Promise(done => {
  const ask = window.requestAnimationFrame; let n = 0;
  window.requestAnimationFrame = f => { n++; return ask(f); };
  ask(() => ask(() => setTimeout(() => { window.requestAnimationFrame = ask; done(n); }, 200)));
}));
const rested = page => expect.poll(() => asked(page), { timeout: wait(15000) }).toBe(0);
async function open(page, route = '/stories') {
  await page.goto(route);
  await expect(page.locator('.shelf-flight')).toHaveAttribute('aria-hidden', 'true', { timeout: wait(9000) });
  await page.evaluate(() => document.fonts.ready);
}
async function tap(page, name, [x, y], info) {
  const box = await page.locator(at(name)).boundingBox(), cm = box.width / 30, to = [box.x + box.width / 2 + x * cm, box.y + box.height - box.width * 13 / 360 - y * cm];
  if (info.project.name === 'phone') await page.touchscreen.tap(...to); else await page.mouse.click(...to);
}

test('every case but the first bears one thing, small to load, that stands on its wood at every width', async ({ page }) => {
  for (const name of NAMES) {
    const files = ['.bin', '.webp', '-n.webp', '-720.webp', '-1080.webp'].map(end => path.join(ROOT, 'media/shelf/pieces', name + end)), sizes = files.map(f => existsSync(f) ? statSync(f).size : 0);
    expect(Math.min(...sizes), name).toBeGreaterThan(2000);
    expect(sizes[0] + sizes[1] + sizes[2], name + ' alive').toBeLessThan(300 * 1024);
    expect(sizes[3], name + ' still').toBeLessThan(48 * 1024);
    expect(sizes[4], name + ' still and large').toBeLessThan(80 * 1024);
    // Each model says how far it may be turned: what nobody sees up to there was left out of it.
    const bytes = readFileSync(files[0]), head = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)));
    expect(head.most, name + ' may be turned').toBeGreaterThan(.44);
    expect(head.most, name + ' may be turned').toBeLessThan(.7);
    // The painted face of the water hides the stem behind it. What the eye would see of it there is a part of its own.
    if (name === 'rose') expect(head.parts.map(p => p.name)).toContain('mirror');
  }
  expect(gzipSync(readFileSync(path.join(ROOT, 'shelf-pieces.js'))).length).toBeLessThan(14336);
  expect(gzipSync(readFileSync(path.join(ROOT, 'shelf-pieces.css'))).length).toBeLessThan(1024);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const stand = () => page.locator('.shelf-section').evaluateAll(all => all.map(s => {
    // With less motion every change of a size still takes a hundredth of a millisecond, that is until the next frame.
    s.getAnimations({ subtree: true }).forEach(a => a.finish());
    const piece = s.querySelector('.shelf-piece'), head = s.querySelector('.shelf-head').getBoundingClientRect(), r = piece?.getBoundingClientRect();
    return { id: s.id.replace('shelf-', ''), piece: piece?.dataset.piece || '', hidden: piece?.getAttribute('aria-hidden'), stops: piece?.querySelectorAll('a,button,[tabindex]').length, words: piece?.textContent.trim(), alt: piece?.querySelector('img').getAttribute('alt'),
      foot: r && Math.abs(r.bottom - head.top), left: r?.left, right: r?.right, wide: r?.width, shape: r && r.width / r.height, window: document.documentElement.clientWidth, deep: parseFloat(getComputedStyle(piece ? s.querySelector('.shelf-head') : s, '::before').height) };
  }));
  for (const [route, ids, pieces] of [['/stories', 'mysteries lebanon jesus centuries modern', ',lebanon,boat,ink,rose'], ['/fr/stories', 'joyful luminous sorrowful glorious saints', ',boat,lebanon,rose,ink'], ['/ar/stories', 'joyful luminous sorrowful glorious saints', ',boat,lebanon,rose,ink'], ['/th/stories', 'saints', '']]) {
    await page.goto(route);
    for (const width of [320, 390, 768, 1000, 1001, 1366, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForFunction(width => innerWidth === width && Math.abs(document.documentElement.clientWidth - width) < 20, width);
      const all = await stand();
      expect(all.map(s => s.id).join(' '), route).toBe(ids);
      expect(all.map(s => s.piece).join(), route).toBe(pieces);
      // The wooden top of the first case, where the cranes land, is as deep as that of the others.
      expect(new Set(all.map(s => Math.round(s.deep))).size, `${route} ${width}`).toBe(1);
      expect(all[0].deep).toBeGreaterThan(22);
      for (const s of all.slice(1)) {
        expect(s, s.id).toMatchObject({ hidden: 'true', stops: 0, words: '', alt: '' });
        expect(s.deep).toBeCloseTo(s.wide * 26 / 360, 0);
        expect(s.foot, `${route} ${s.id} ${width}`).toBeLessThan(1);
        expect(s.left).toBeGreaterThanOrEqual(0);
        expect(s.right).toBeLessThanOrEqual(s.window);
        expect(s.shape).toBeCloseTo(1.6, 2);
        expect(s.wide).toBeCloseTo(width > 1000 ? 440 : Math.min(360, width), 0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  }
});

test('a piece takes the place of its still picture without a jump, and turns with the scroll the same way down and up', async ({ page }) => {
  await open(page);
  for (const name of NAMES) {
    await put(page, name, 3);
    await live(page, name);
    // Drawn as its picture was: the same thing, seen from the front, at the same place.
    const image = page.locator(at(name) + '>img');
    await image.evaluate(e => { e.loading = 'eager'; return e.decode(); });
    await page.locator(at(name)).evaluate(e => { e.piece.life.rest?.(); e.piece.met = true; });
    await put(page, name, 0);
    await expect.poll(async () => Math.abs(await turn(page, name)), { timeout: wait(8000) }).toBeLessThan(.02);
    same(await picture(page, name), await picture(page, name, 'img'), name);
    // Lower in the window it is turned to one side, higher to the other.
    const places = [.8, .4, -.4, -.8], down = [], up = [];
    for (const p of places) { await put(page, name, p); await frames(page); down.push(await turn(page, name)); }
    for (const p of [...places].reverse()) { await put(page, name, p); await frames(page); up.unshift(await turn(page, name)); }
    expect(down[0]).toBeGreaterThan(.2); expect(down[3]).toBeLessThan(-.2);
    down.forEach((v, i) => expect(Math.abs(v - up[i]), `${name} ${places[i]}`).toBeLessThan(.03));
  }
});

test('a model that comes when its shelf is in sight already begins as the picture stood there, and turns softly from there', async ({ page }) => {
  const doors = {};
  for (const name of NAMES) { let open; const held = new Promise(done => open = done); doors[name] = open; await page.route(`**/pieces/${name}.bin`, async r => { await held; await r.continue(); }); }
  await open(page);
  for (const name of NAMES) {
    await put(page, name, .5);
    const box = page.locator(at(name)), image = page.locator(at(name) + '>img');
    await image.evaluate(e => e.decode());
    await expect(image).toBeVisible();
    // The first picture that is drawn, kept before the next frame.
    await box.evaluate(e => new MutationObserver((_, eye) => {
      if (!e.matches('.is-live')) return;
      eye.disconnect();
      const drawn = e.querySelector('canvas'), copy = Object.assign(document.createElement('canvas'), { id: 'first-' + e.dataset.piece, width: drawn.width, height: drawn.height, hidden: true });
      copy.getContext('2d').drawImage(drawn, 0, 0);
      copy.dataset.turn = e.piece.turn;
      document.body.append(copy);
    }).observe(e, { attributeFilter: ['class'] }));
    doors[name]();
    await live(page, name);
    const first = page.locator('#first-' + name);
    expect(Math.abs(await first.getAttribute('data-turn'))).toBe(0);
    same(await fields(first), await picture(page, name, 'img'), name);
    await expect.poll(() => turn(page, name), { timeout: wait(8000) }).toBeGreaterThan(.12);
  }
  // The line stands on its sheet already, as on the picture. In the middle the quill writes it once more by itself.
  const line = () => page.locator(at('ink')).evaluate(e => { const view = {}; e.piece.life.pose(view, 0); return view.ink; });
  expect(await line()).toBe(1);
  await put(page, 'ink', 0);
  await expect.poll(line, { timeout: wait(8000) }).toBeLessThan(.9);
  await expect.poll(line, { timeout: wait(20000) }).toBe(1);
});

test('the covers in the window come first: while one of them is missing no model is asked for', async ({ page }) => {
  const models = [], late = readFileSync(path.join(ROOT, 'stories.html'), 'utf8').match(/id="shelf-lebanon"[\s\S]*?class="promo-card[\s\S]*?<img src="\.\/([^"]+)"/)[1];
  page.on('request', r => { if (/\.bin/.test(r.url())) models.push(r.url()); });
  let bring; const held = new Promise(done => bring = done);
  await page.route('**/' + late, async r => { await held; await r.continue(); });
  const script = page.waitForResponse(/shelf-pieces\.js/, { timeout: wait(20000) });
  await open(page);
  await page.locator('#shelf-lebanon .promo-card').first().evaluate(e => { const r = e.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' }); });
  await script;
  await page.waitForTimeout(wait(1200));
  expect(models).toEqual([]);
  // Who goes on to the end of the page meanwhile leaves that piece behind: its model is not asked for there.
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(wait(1200));
  expect(models.filter(url => /lebanon/.test(url))).toEqual([]);
  // Nor for who searches and sees neither the book nor the piece any more, even when the timer that waits wakes before anything else has noticed.
  await put(page, 'lebanon', 0);
  await page.waitForTimeout(wait(400));
  await page.locator('#shelf-q').evaluate(e => { e.value = 'padre pio'; e.dispatchEvent(new Event('input', { bubbles: true })); for (const end = performance.now() + 400; performance.now() < end;); });
  await expect(page.locator(at('lebanon'))).toBeHidden();
  await page.waitForTimeout(wait(1200));
  expect(models.filter(url => /lebanon/.test(url))).toEqual([]);
  await page.locator('#shelf-q').fill('');
  await put(page, 'lebanon', 0);
  bring();
  await live(page, 'lebanon');
  expect(models.length).toBeGreaterThan(0);
});

test('the lamp is lit once by itself, goes out under a finger with a wisp of smoke, and is lit again', async ({ page }, info) => {
  await open(page);
  await put(page, 'lebanon', 1.8);
  await live(page, 'lebanon');
  expect(await fire(page)).toEqual([0, 0]);
  await put(page, 'lebanon', 0);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBeGreaterThan(.8);
  const lit = await picture(page, 'lebanon');
  await tap(page, 'lebanon', [2, 2], info);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBe(0);
  const dark = await picture(page, 'lebanon');
  expect(apart(lit, dark)).toBeGreaterThan(.4);
  // After the smoke nothing asks for another frame.
  await rested(page);
  expect(await fire(page)).toEqual([0, 0]);
  // The tree sways a little by itself; the lamp stays as it is.
  await tap(page, 'lebanon', [-6, 9], info);
  expect(await page.locator(at('lebanon')).evaluate(e => { const view = {}; e.piece.life.step(.1); e.piece.life.pose(view, 0); return Math.abs(view.sway.at[0]); })).toBeGreaterThan(1e-4);
  await rested(page);
  // An eye must see it: its top goes at least half a centimetre away from the finger, and stays a tree however often it is touched.
  const sways = (...fingers) => page.locator(at('lebanon')).evaluate((e, fingers) => {
    const { life, model } = e.piece, view = {}, ways = [];
    for (const x of fingers) {
      life.touch(x);
      for (let k = 0; k < 16; k++) { life.step(.01); life.pose(view, 0); ways.push(view.sway.at[0] * (model.box[1][1] - view.sway.at[2]) ** 2); }
    }
    for (let k = 0; k < 3000 && life.step(.01) === 1; k++);
    return ways.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a);
  }, fingers);
  expect(await sways(-10)).toBeGreaterThan(.5);
  expect(await sways(-4)).toBeLessThan(-.5);
  expect(Math.abs(await sways(-10, -10, -10, -10, -10, -10))).toBeLessThan(2.2);
  await tap(page, 'lebanon', [2, 2], info);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBeGreaterThan(.8);
  // The flame itself can be touched, too, where the scroll has turned it to: here in the upper half of the window.
  await put(page, 'lebanon', -.6);
  await expect.poll(() => turn(page, 'lebanon'), { timeout: wait(6000) }).toBeLessThan(-.15);
  await frames(page);
  const flame = await page.locator(at('lebanon')).evaluate(e => { const { model, turn } = e.piece, [x, y, z] = model.flame; return [x * Math.cos(turn) + z * Math.sin(turn), y + 1]; });
  await tap(page, 'lebanon', flame, info);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBe(0);
  await tap(page, 'lebanon', flame, info);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBeGreaterThan(.8);
  // A flame that burns out of sight costs nothing.
  await put(page, 'rose', 0);
  await live(page, 'rose');
  await rested(page);
  await expect(page).toHaveURL(/\/stories$/);
});

test('the boat rocks, the quill writes and returns to its well, the rose loses three petals and no more', async ({ page }, info) => {
  // Nine movements, each of them until it rests.
  test.setTimeout(soft ? 480000 : 150000);
  await open(page);
  const pose = name => page.locator(at(name)).evaluate(e => { const view = {}; e.piece.life.pose(view, 0); return JSON.stringify([view.move && Object.fromEntries(Object.entries(view.move).map(([k, m]) => [k, [...m].map(v => +v.toFixed(2))])), +(view.ink || 0).toFixed(2)]); });
  for (const [name, finger] of [['boat', [4, 5]], ['ink', [6, 6]], ['rose', [0, 10]]]) {
    await put(page, name, 2);
    await live(page, name);
    const before = await pose(name);
    // Once by itself, as soon as it stands in the middle.
    await put(page, name, 0);
    await expect.poll(() => pose(name), { timeout: wait(6000) }).not.toBe(before);
    await rested(page);
    const after = await pose(name);
    if (name === 'boat') expect(after).toBe(before);
    if (name === 'ink') { expect(JSON.parse(after)[0]).toEqual(JSON.parse(before)[0]); expect(JSON.parse(before)[1]).toBe(0); expect(JSON.parse(after)[1]).toBe(1); }
    if (name === 'rose') expect(after).not.toBe(before);
    // And again under every finger, for as long as there is something to give.
    const seen = [];
    for (let k = 0; k < (name === 'rose' ? 4 : 1); k++) {
      await tap(page, name, finger, info);
      await expect.poll(() => pose(name), { timeout: wait(6000) }).not.toBe(seen.at(-1) || after);
      await rested(page);
      seen.push(await pose(name));
    }
    if (name === 'rose') { expect(new Set([after, seen[0], seen[1]]).size).toBe(3); expect(seen[2]).toBe(seen[1]); expect(seen[3]).toBe(seen[1]); }
    else expect(seen[0]).toBe(after);
  }
  await expect(page).toHaveURL(/\/stories$/);
});

test('a finger that goes sideways turns a piece, one that goes up scrolls the page, and no movement of either is a tap', async ({ page }, info) => {
  await open(page);
  await put(page, 'boat', 0);
  await live(page, 'boat');
  await rested(page);
  const life = () => page.locator(at('boat')).evaluate(e => { const view = {}; e.piece.life.pose(view, 0); return [...view.move.boat].map(v => +v.toFixed(3)).join(); });
  const quiet = await life(), stood = await page.evaluate(() => scrollY), box = await page.locator(at('boat')).boundingBox(), [x, y] = [box.x + box.width / 2, box.y + box.height * .6];
  const phone = info.project.name === 'phone', cdp = phone && await page.context().newCDPSession(page);
  const finger = (type, ...p) => phone ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x: p[0], y: p[1] }] }) : type === 'move' ? page.mouse.move(...p) : page.mouse[type]();
  if (!phone) await page.mouse.move(x, y);
  await rested(page);
  await finger('down', x, y);
  // A browser waits a little before it says that a finger moves. The piece does not jump after it: it goes on from where it stands.
  await finger('move', x + 20, y);
  await frames(page);
  expect(Math.abs(await turn(page, 'boat'))).toBeLessThan(.03);
  for (let k = 1; k <= 8; k++) await finger('move', x + 20 + k * 11, y);
  await expect.poll(() => turn(page, 'boat'), { timeout: wait(5000) }).toBeGreaterThan(.35);
  expect(await page.evaluate(() => scrollY)).toBe(stood);
  // Pulled as far as it goes and further, it still answers at once when the finger comes back.
  for (let k = 1; k <= 6; k++) await finger('move', x + 108 + k * 11, y);
  await expect.poll(() => turn(page, 'boat'), { timeout: wait(5000) }).toBeGreaterThan(.55);
  await frames(page);
  const widest = await turn(page, 'boat');
  expect(widest).toBeLessThan(await page.locator(at('boat')).evaluate(e => e.piece.model.most));
  for (let k = 1; k <= 2; k++) await finger('move', x + 174 - k * 12, y);
  await expect.poll(() => turn(page, 'boat'), { timeout: wait(5000) }).toBeLessThan(widest - .1);
  // A finger that holds it still asks for no more pictures.
  await rested(page);
  await finger('up');
  if (!phone) await page.mouse.move(5, y);
  // Let go, it comes back, and nothing else has happened to it.
  await expect.poll(async () => Math.abs(await turn(page, 'boat')), { timeout: wait(8000) }).toBeLessThan(.03);
  await rested(page);
  expect(await life()).toBe(quiet);
  if (phone) {
    const from = await page.evaluate(() => scrollY);
    await finger('down', x, y);
    for (let k = 1; k <= 10; k++) { await finger('move', x, y - k * 14); await page.waitForTimeout(16); }
    await finger('up');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(from + 60);
    await rested(page);
    expect(await life()).toBe(quiet);
    // A second finger is there to enlarge the page: the piece lets go of the first one and swings back under both.
    await put(page, 'boat', 0);
    await rested(page);
    const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    await touch('touchStart', [x, y]);
    for (let k = 1; k <= 6; k++) await touch('touchMove', [x + k * 11, y]);
    await expect.poll(() => turn(page, 'boat'), { timeout: wait(5000) }).toBeGreaterThan(.25);
    await touch('touchStart', [x + 66, y], [x - 70, y]);
    for (let k = 1; k <= 3; k++) { await touch('touchMove', [x + 66 + k * 4, y], [x - 70, y]); await frames(page); }
    await expect.poll(async () => Math.abs(await turn(page, 'boat')), { timeout: wait(8000) }).toBeLessThan(.03);
    await touch('touchEnd');
    await rested(page);
    expect(await life()).toBe(quiet);
  }
});

test('who stops the movement, asks for less of it, or searches, sees still pictures or none, and nothing is loaded for nothing', async ({ page, browser, baseURL }) => {
  const heavy = [];
  page.on('request', r => { if (/shelf-pieces\.js|\.bin/.test(r.url())) heavy.push(r.url()); });
  await open(page);
  await put(page, 'rose', 0);
  await live(page, 'rose');
  expect(heavy.filter(u => /rose\.bin/.test(u))).toHaveLength(1);
  const shown = () => page.locator(at('rose')).evaluate(e => [e.querySelectorAll('canvas').length, getComputedStyle(e.querySelector('img')).visibility]);
  expect(await shown()).toEqual([1, 'hidden']);
  await page.locator('.sc-motion').evaluate(e => e.click());
  expect(await shown()).toEqual([0, 'visible']);
  expect(await asked(page)).toBe(0);
  await page.locator('.sc-motion').evaluate(e => e.click());
  await expect.poll(shown).toEqual([1, 'hidden']);
  // Printed on paper there is only the shelf.
  await page.emulateMedia({ media: 'print' });
  expect(await page.locator(at('rose')).isVisible()).toBe(false);
  expect(await page.locator('.shelf-head, .shelf-section').evaluateAll(all => all.filter(e => getComputedStyle(e, '::before').display !== 'none').length)).toBe(0);
  expect(await page.evaluate(() => card.isContextLost())).toBe(false);
  await page.emulateMedia({ media: 'screen' });
  await page.locator('#shelf-q').fill('padre pio');
  await expect(page.locator('.shelf-section:visible')).toHaveCount(1);
  expect(await page.locator('.shelf-piece:visible').count()).toBe(0);
  await page.locator('#shelf-q').fill('');
  await expect(page.locator('.shelf-piece:visible')).toHaveCount(4);
  // A shelf that bears no such thing asks for no script that would draw one.
  await page.goto('/th/stories', { waitUntil: 'commit' });
  heavy.length = 0;
  await open(page, '/th/stories');
  await page.evaluate(() => scrollTo({ top: 1200, behavior: 'instant' }));
  await page.waitForTimeout(wait(800));
  expect(heavy).toEqual([]);
  // With less motion, and with Save-Data, only the still pictures come.
  for (const calm of [{ reducedMotion: 'reduce' }, { saves: true }]) {
    const context = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 390, height: 800 }, reducedMotion: calm.reducedMotion || 'no-preference' });
    await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, r => r.abort());
    await context.addInitScript(saves => { window.__MARSHARBEL_QA__ = { runner: 'pieces' }; if (saves) Object.defineProperty(navigator, 'connection', { get: () => Object.assign(new EventTarget(), { saveData: true }) }); }, !!calm.saves);
    const quiet = await context.newPage(), asks = [];
    quiet.on('request', r => { if (/shelf-pieces\.js|\.bin/.test(r.url())) asks.push(r.url()); });
    // The birds are the last script that is asked for in every case. What did not come a while after them does not come.
    await Promise.all([quiet.waitForResponse(/shelf-birds\.js/, { timeout: wait(9000) }), quiet.goto('/stories')]);
    await put(quiet, 'boat', 0);
    await expect.poll(() => quiet.locator(at('boat') + '>img').evaluate(e => e.complete && e.naturalWidth)).toBeGreaterThan(300);
    await quiet.waitForTimeout(wait(1500));
    expect(asks, JSON.stringify(calm)).toEqual([]);
    expect(await quiet.locator('.shelf-piece canvas').count()).toBe(0);
    await context.close();
  }
});

test('stopped, the pieces give the graphics card back; started again, each begins as its still picture shows it', async ({ page }, info) => {
  await open(page);
  await put(page, 'lebanon', 0);
  await live(page, 'lebanon');
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBeGreaterThan(.8);
  await tap(page, 'lebanon', [2, 2], info);
  await expect.poll(async () => (await fire(page))[0], { timeout: wait(6000) }).toBe(0);
  const press = times => page.locator('.sc-motion').evaluate((e, times) => { while (times--) e.click(); }, times), given = () => page.evaluate(() => card.isContextLost());
  await press(1);
  await expect.poll(given).toBe(true);
  await expect(page.locator(at('lebanon'))).not.toHaveClass(/is-live/);
  // Its picture shows a lamp that burns. So it burns, although somebody had put it out before.
  for (const times of [1, 4]) {
    await press(times);
    await expect.poll(given, { timeout: wait(6000) }).toBe(false);
    await live(page, 'lebanon');
    expect((await fire(page))[0]).toBeGreaterThan(.8);
    await expect.poll(async () => Math.abs(await turn(page, 'lebanon')), { timeout: wait(8000) }).toBeLessThan(.02);
    same(await picture(page, 'lebanon'), await picture(page, 'lebanon', 'img'), `lebanon after ${times} presses`);
  }
});

test('when the browser loses its graphics process, a piece is seen all the same', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'phone', 'A browser of its own, once.');
  const own = await chromium.launch({ args });
  try {
    const context = await own.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await prepare(context, baseURL);
    const page = await context.newPage();
    await open(page);
    await put(page, 'boat', 0);
    await live(page, 'boat');
    // From the moment the browser tells of it, every single frame: alive and drawn, or as its still picture. Never an empty place on the shelf.
    await page.evaluate(box => {
      const e = document.querySelector(box), small = document.createElement('canvas'), pen = small.getContext('2d', { willReadFrequently: true }); small.width = 24; small.height = 15; window.looks = [];
      window.lost = new Promise(done => card.canvas.addEventListener('webglcontextlost', () => done(), { once: true }));
      lost.then(function look() {
        const alive = e.classList.contains('is-live');
        pen.clearRect(0, 0, 24, 15); if (alive) pen.drawImage(e.querySelector('canvas'), 0, 0, 24, 15);
        const drawn = pen.getImageData(0, 0, 24, 15).data.filter((v, i) => i % 4 === 3 && v > 200).length > 30;
        looks.push(alive ? drawn ? 'alive' : 'empty' : getComputedStyle(e.querySelector('img')).visibility === 'visible' ? 'still' : 'hidden');
        requestAnimationFrame(look);
      });
    }, at('boat'));
    await (await own.newBrowserCDPSession()).send('Browser.crashGpuProcess').catch(() => {});
    await page.evaluate(() => lost);
    await page.waitForTimeout(wait(3000));
    const looks = await page.evaluate(() => looks);
    expect(looks.length).toBeGreaterThan(10);
    expect(looks.filter(look => look === 'empty' || look === 'hidden')).toEqual([]);
    if (looks.at(-1) === 'alive') expect(apart(await picture(page, 'boat'), await picture(page, 'boat', 'img'))).toBeLessThan(16);
  } finally { await own.close(); }
});

test('a card that is only software is not asked to draw: the still pictures stay, and no model is loaded', async ({ page }) => {
  // Asked for a card that does the work itself, some browsers give this one without a word. Its name tells.
  const models = [];
  page.on('request', r => { if (/\.bin/.test(r.url())) models.push(r.url()); });
  await page.addInitScript(() => { const { prototype } = WebGL2RenderingContext, ask = prototype.getParameter; prototype.getParameter = function (k) { const v = ask.call(this, k); return typeof v === 'string' ? 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)' : v; }; });
  const script = page.waitForResponse(/shelf-pieces\.js/, { timeout: wait(20000) });
  await open(page);
  await put(page, 'boat', 0);
  await script;
  await page.waitForTimeout(wait(1500));
  expect(models).toEqual([]);
  expect(await page.locator(at('boat')).evaluate(e => [e.className, e.querySelectorAll('canvas').length, getComputedStyle(e.querySelector('img')).visibility])).toEqual(['shelf-piece', 0, 'visible']);
});

test('a card that compares no depths would leave everything in the dark: there the still pictures stay', async ({ page }) => {
  // So does the iPhone of the simulator: whatever is asked, the answer is no light.
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { const set = WebGL2RenderingContext.prototype.texParameteri; WebGL2RenderingContext.prototype.texParameteri = function (t, k, v) { return set.call(this, t, k, k === this.TEXTURE_COMPARE_FUNC ? this.NEVER : v); }; });
  await open(page);
  const model = page.waitForResponse(/boat\.bin$/, { timeout: wait(20000) });
  await put(page, 'boat', 0);
  await model;
  await page.waitForTimeout(soft ? 6000 : 1500);
  expect(await page.locator(at('boat')).evaluate(e => [e.className, e.querySelectorAll('canvas').length, getComputedStyle(e.querySelector('img')).visibility])).toEqual(['shelf-piece', 0, 'visible']);
  expect(await asked(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('without its stylesheet no piece is drawn, and the page keeps its length', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/shelf-pieces.css', r => r.abort());
  const script = page.waitForResponse(/shelf-pieces\.js/, { timeout: wait(20000) });
  await open(page);
  await script;
  await put(page, 'boat', 0);
  await frames(page);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.waitForTimeout(wait(1500));
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(tall);
  expect(await page.locator('.shelf-piece canvas').count()).toBe(0);
  expect(errors).toEqual([]);
});

test('in a low window a link to a shelf leads to its name and its books, in a high one also to what stands above them', async ({ page }) => {
  await open(page);
  const stands = () => page.locator('#shelf-jesus').evaluate(e => { const [piece, name, book] = ['.shelf-piece', '.shelf-head', 'picture'].map(q => e.querySelector(q).getBoundingClientRect()); return [piece.top > 0, name.top > 0 && name.bottom < innerHeight, book.top < innerHeight - 60]; });
  for (const [width, height, piece] of [[568, 320, false], [844, 390, false], [390, 664, true]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('.shelf-jump a[href="#shelf-jesus"]').evaluate(e => e.click());
    await expect.poll(stands, { timeout: wait(6000) }).toEqual([piece, true, true]);
  }
  // Who searches sees nothing above the names: there the link leads to the name all the same.
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator('#shelf-q').fill('joseph');
  await expect(page.locator(at('boat'))).toBeHidden();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('.shelf-jump a[href="#shelf-jesus"]').evaluate(e => e.click());
  await expect.poll(stands, { timeout: wait(6000) }).toEqual([false, true, true]);
});

test('when the window changes its width a piece grows with it, and not one picture of it is empty', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page);
  await put(page, 'boat', 0);
  await live(page, 'boat');
  // This asks after the script of the pieces, and before the browser paints.
  await page.evaluate(box => {
    const canvas = document.querySelector(box + '>canvas'), { width } = canvas; let last = width; window.sizes = [];
    new ResizeObserver(() => { if (canvas.width !== last) window.sizes.push([last = canvas.width, canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(v => v)]); }).observe(document.documentElement);
  }, at('boat'));
  for (const width of [340, 320]) {
    await page.setViewportSize({ width, height: 664 });
    await expect.poll(() => page.locator(at('boat')).evaluate(e => Math.abs(e.piece.canvas.width / e.piece.dense - e.clientWidth)), { timeout: wait(5000) }).toBeLessThan(1);
  }
  const sizes = await page.evaluate(() => window.sizes);
  expect(sizes.length).toBeGreaterThan(1);
  expect(sizes.every(([, drawn]) => drawn), JSON.stringify(sizes)).toBe(true);
});

test('a card that is lost gives the still pictures back, and a model that does not come leaves its picture in place', async ({ page }) => {
  const errors = [], refused = page.waitForResponse(r => r.status() === 404 && /ink\.bin$/.test(r.url()), { timeout: wait(40000) });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/media/shelf/pieces/ink.bin', r => r.fulfill({ status: 404, body: '' }));
  await open(page);
  await put(page, 'boat', 0);
  await live(page, 'boat');
  await page.evaluate(() => { window.loss = card.getExtension('WEBGL_lose_context'); loss.loseContext(); });
  await expect(page.locator(at('boat'))).not.toHaveClass(/is-live/);
  expect(await page.locator(at('boat') + '>img').evaluate(e => [getComputedStyle(e).visibility, e.complete && e.naturalWidth > 300])).toEqual(['visible', true]);
  await page.evaluate(() => loss.restoreContext());
  await live(page, 'boat');
  const drawn = await picture(page, 'boat');
  expect(apart(drawn, await picture(page, 'boat', 'img'))).toBeLessThan(16);
  await put(page, 'ink', 0);
  await refused;
  await expect.poll(() => page.locator(at('ink')).evaluate(({ piece }) => [!!piece.coming, !!piece.model]), { timeout: wait(20000) }).toEqual([false, false]);
  await expect(page.locator(at('ink'))).not.toHaveClass(/is-live/);
  await expect(page.locator(at('ink') + '>img')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a model that was asked for before the card was lost, and fails late, does not take away the one that came after it', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let first, fail;
  const wanted = new Promise(done => { first = done; }), late = new Promise(done => { fail = done; });
  await page.route('**/media/shelf/pieces/boat.bin', async r => {
    if (!first) return r.continue();
    first(); first = null;
    await late;
    await r.fulfill({ status: 404, body: '' });
  });
  await open(page);
  await put(page, 'boat', 0);
  await wanted;
  await page.evaluate(() => { window.loss = card.getExtension('WEBGL_lose_context'); loss.loseContext(); });
  await frames(page);
  await page.evaluate(() => loss.restoreContext());
  await live(page, 'boat');
  const answer = page.waitForResponse(r => r.status() === 404 && /boat\.bin$/.test(r.url()));
  fail();
  await answer;
  await page.waitForTimeout(300);
  await put(page, 'boat', .5);
  await expect.poll(() => turn(page, 'boat'), { timeout: wait(6000) }).toBeGreaterThan(.1);
  expect(await page.locator(at('boat')).evaluate(e => [!!e.piece.model, e.classList.contains('is-live')])).toEqual([true, true]);
  expect(errors).toEqual([]);
});
