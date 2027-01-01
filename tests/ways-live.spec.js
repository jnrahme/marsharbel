// The doors live: when their pictures are fetched, how they stop, turn, and stand still where they must. The rest: ways.spec.js. See docs/home-doors.md.
const { test, expect: ask } = require('@playwright/test');
const { soft, card, wait, doors, local, shown } = require('./helpers/ways');
const expect = soft ? ask.configure({ timeout: 30000 }) : ask, scene = /\/(ways-scene\.js|media\/ways\/(caves|monk)|media\/prayer\/angel-tall)/;

test.use({ serviceWorkers: 'block', launchOptions: async ({ browserName }, use) => {
  if (browserName !== 'chromium') return use({});
  await use(soft ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : card);
} });
// Here and not only in the hook: on a busy machine the new window itself can take longer than the usual 30 seconds.
test.describe.configure({ timeout: wait(120000) });
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'other sizes are set inside the tests');
  await local(context, baseURL);
  await context.addInitScript(() => {
    window.drawn = 0;
    const gl = window.WebGL2RenderingContext?.prototype, draw = gl?.drawArrays, read = gl?.getParameter;
    if (!gl) return;
    gl.getParameter = function (p) { const value = read.call(this, p); return p === 0x9246 && /swiftshader|llvmpipe/i.test(value) ? 'QA' : value; }; // On the build server draw the real picture on its software card too.
    gl.drawArrays = function (...args) { if (this.canvas.isConnected && this.canvas.closest?.('.way-door')) window.drawn++; return draw.apply(this, args); };
  });
});
// The phone asks the same as the laptop. Without a card one picture of a wide window takes seconds: there the phone is enough.
const phoneIsEnough = info => test.skip(soft && info.project.name !== 'phone', 'without a graphics card the phone is enough');
const near = page => page.evaluate(() => document.querySelector('.home-ways').scrollIntoView({ block: 'center', behavior: 'instant' }));
// After a stop every door paints its finished picture once. A graphics card has less than half a second for it; without one a picture can take a second and more.
const rested = async (page, read) => {
  if (!soft) await page.waitForTimeout(400);
  let was = await read(), since = Date.now();
  if (soft) await expect.poll(async () => { const now = await read(); if (now !== was) { was = now; since = Date.now(); } return Date.now() - since; }, { timeout: 90000 }).toBeGreaterThan(6000);
  return was;
};
// Without a card one that waited for its file can come many seconds later. Then the doors are asked again, three times at most: doors that go on never pass.
const holds = async (page, read) => {
  for (let left = soft ? 3 : 1; left--;) {
    const held = await rested(page, read);
    await page.waitForTimeout(900);
    const now = await read();
    if (now === held || !left) { expect(now, 'held').toBe(held); return held; }
  }
};

test('nothing of the moving picture is loaded before the page is there, somebody moves and a door is near', async ({ page }, info) => {
  phoneIsEnough(info);
  const asked = [];
  let loaded = false;
  page.on('request', r => { if (scene.test(r.url())) asked.push([new URL(r.url()).pathname, loaded]); });
  await page.goto('/', { waitUntil: 'load' });
  loaded = true;
  expect(asked, 'before the page is loaded').toEqual([]);
  // Whoever only looks at the opening pays nothing for it. Where a door already stands in the first window it may begin by itself.
  const below = await page.locator(doors).first().evaluate(e => e.getBoundingClientRect().top >= innerHeight * .9);
  if (info.project.name === 'phone') expect(below).toBe(true);
  await page.waitForTimeout(3500);
  if (below) expect(asked, 'nobody has moved yet').toEqual([]);
  expect(await page.locator(`${doors} img`).evaluateAll(all => all.map(i => [i.loading, i.getAttribute('fetchpriority')]))).toEqual([['lazy', 'low'], ['lazy', 'low']]);
  await near(page);
  await expect.poll(() => asked.length, { timeout: 30000 }).toBeGreaterThan(0);
  // The same page, opened far below the doors: nobody asks for them.
  await page.goto('about:blank');
  asked.length = 0;
  await page.goto('/#follow-us', { waitUntil: 'load' });
  await page.waitForTimeout(3500);
  expect(asked).toEqual([]);
});

test('the doors live, the stop button holds them, and they go on', async ({ page }, info) => {
  phoneIsEnough(info);
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  const drawn = () => page.evaluate(() => window.drawn);
  await expect.poll(drawn, { timeout: wait(60000) }).toBeGreaterThan(20);
  await expect(page.locator(`${doors} canvas`).first()).toHaveCSS('pointer-events', 'none');
  await page.locator('.sc-motion').evaluate(b => b.click());
  const held = await holds(page, drawn);
  await page.locator('.sc-motion').evaluate(b => b.click());
  await expect.poll(drawn, { timeout: wait(30000) }).toBeGreaterThan(held + 5);
});

test('a phone is turned while the doors live, are stopped or rest behind the menu: no picture is pulled out of shape', async ({ page }, info) => {
  phoneIsEnough(info);
  const { width, height } = info.project.use.viewport;
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  await page.waitForFunction(selector => document.querySelectorAll(`${selector} canvas`).length === 2, doors, { timeout: wait(60000) });
  const worst = () => page.evaluate(selector => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(() => go(Math.max(...[...document.querySelectorAll(`${selector} canvas`)].map(c => Math.abs(c.width / c.height / (c.clientWidth / c.clientHeight) - 1))))))), doors);
  const turned = async how => { for (const [w, h] of [[height, width], [width, height], [width, height - 90], [width, height]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForFunction(w => innerWidth === w, w); expect(await worst(), `${how}, ${w}x${h}`).toBeLessThan(.02); } };
  await turned('alive');
  await page.locator('.sc-motion').evaluate(b => b.click());
  const held = await page.evaluate(() => window.drawn);
  await turned('stopped');
  expect(await page.evaluate(() => window.drawn) - held, 'each new shape is drawn, and nothing more').toBeLessThanOrEqual(24);
  await page.locator('.sc-motion').evaluate(b => b.click());
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
  await turned('behind the menu');
});

// The numbers are the milliseconds between two pictures. The scene stands still here: only the test counts.
test('a page that stands still for a moment keeps the fine picture; a phone that is really slow gets a lighter one, and at last a still one', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on every size');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const story = async (...runs) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.addScriptTag({ url: '/ways-scene.js' });
    return page.evaluate(runs => runs.map(([pictures, ...gaps]) => { for (let i = 0; i < pictures; i++) window.scWays.judge(gaps[i % gaps.length]); const [door] = window.scWays.state; return door.over ? 'still' : door.level; }), runs);
  };
  expect(await story([13, 16.7], [1, 190], [13, 16.7], [1, 900], [140, 16.7]), 'the page was busy twice').toEqual([0, 0, 0, 0, 0]);
  expect(await story([14, 40], [14, 20], [14 * 10, 16.7], [14 * 12, 16.7]), 'busy for longer: lighter, and after some seconds fine again').toEqual([1, 1, 1, 0]);
  expect(await story([14, 33.4], [14, 33.4], [140, 33.4]), 'it only saves its battery: fewer points win no time').toEqual([1, 0, 0]);
  expect(await story([13, 33.4], [1, 190], [14, 33.4], [140, 33.4]), 'the same with a hitch').toEqual([0, 1, 0, 0]);
  expect(await story([14, 16.7, 50], [14, 16.7, 50], [140, 16.7, 50]), 'one picture quick, one slow').toEqual([1, 0, 0]);
  expect(await story([14, 60], [14, 30], [14, 30], [140, 20]), 'lighter pictures help').toEqual([1, 2, 1, 1]);
  expect(await story([14, 250], [14, 250], [14, 250]), 'nothing helps: the finished picture').toEqual([1, 2, 'still']);
  // Whatever made the page busy may end slowly. That looks like a slow phone, but it does not stay so.
  expect(await story([14, 45], [14, 38], [14, 32], [14 * 21, 16.7], [14 * 21, 16.7], [14 * 21, 16.7]), 'busy, and slowly quiet again: the fine picture returns').toEqual([1, 2, 2, 1, 0, 0]);
  expect(await story([14, 45], [14, 35], [14, 28], [14 * 21, 16.7], [14, 35], [14, 28], [14 * 80, 16.7], [14, 16.7]), 'a slow phone that seemed quiet for a while is asked more rarely').toEqual([1, 2, 2, 1, 2, 2, 2, 1]);
});

for (const [name, prepare] of [
  ['after the movement was stopped on another page', async page => page.addInitScript(() => localStorage.setItem('scStill', '1'))],
  ['with less motion', async page => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['when somebody saves data', async page => page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }))],
  ['without WebGL', async page => page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); }; })],
]) test(`${name} the doors are complete as still pictures`, async ({ page }) => {
  await prepare(page);
  const asked = [];
  page.on('request', r => { if (scene.test(r.url())) asked.push(new URL(r.url()).pathname); });
  await page.goto('/', { waitUntil: 'load' });
  await near(page);
  await page.waitForTimeout(3000);
  await expect(page.locator(`${doors} .way-live`)).toHaveCount(0);
  if (name !== 'without WebGL') expect(asked, 'and nothing of the scene is loaded').toEqual([]);
  for (const picture of await page.locator(`${doors} img`).all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => shown(picture)).toBe(true);
  }
});

test('nothing moves in its place while the doors arrive', async ({ page }, info) => {
  test.skip(info.project.use.browserName === 'webkit' || info.project.use.browserName === 'firefox', 'only Chromium tells');
  for (const path of ['/', '/prayer-library', '/fr/prieres', '/saint-charbel-prayer-for-anxiety']) {
    await page.goto(path, { waitUntil: 'load' });
    await page.evaluate(() => { window.shifts = []; new PerformanceObserver(list => list.getEntries().forEach(e => { if (!e.hadRecentInput && e.value > .001) window.shifts.push([+e.value.toFixed(4), e.sources.map(s => s.node?.className || s.node?.nodeName)]); })).observe({ type: 'layout-shift', buffered: true }); });
    await page.waitForTimeout(1500);
    const door = page.locator('.way-door, .way-back').first();
    await door.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.shifts), path).toEqual([]);
  }
});
