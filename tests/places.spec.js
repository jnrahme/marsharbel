const { test, expect } = require('@playwright/test');
const { spawnSync } = require('node:child_process');
const { readFileSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const arabicLetters = require('./helpers/arabic-letters');
const letters = require('./helpers/letters');
const at = name => path.join(__dirname, '..', name);

// The build server has no graphics card. Its software renderer passes for one where the picture itself is looked at.
test.use({ serviceWorkers: 'block', launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone','laptop'].includes(info.project.name), 'Also resizes to the boundaries and to landscape.');
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'places' }; });
  await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, r => r.abort());
  await arabicLetters(context);
});

const scene = '.way-view', EVENING = '2026-03-21T16:20:00Z';
async function open(page, route='/travel') {
  await page.goto(route);
  await expect(page.locator('.way-path')).toHaveAttribute('aria-hidden', 'true', { timeout: 9000 });
  await expect(page.locator(scene)).toHaveAttribute('aria-hidden','true');
  await page.evaluate(() => document.fonts.ready);
}
async function reach(page, selector, at=70) {
  await page.locator(selector).first().evaluate((el, y) => scrollTo({top: scrollY+el.getBoundingClientRect().top-y, behavior:'instant'}), at);
}
// The whole arrival stands in the window.
const arrive = page => page.locator(scene).evaluate(el => { const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - Math.max(0, (innerHeight - r.height) / 2), behavior:'instant' }); });
// What is asked for at the end of the page.
function asks(page) {
  const list = [];
  page.on('request', r => { const m = /^\/(?:media\/travel\/(.+)|(way-still))\.\w+$/.exec(new URL(r.url()).pathname); if (m) list.push(m[1] || m[2]); });
  return list;
}
// A card made of paper says yes to everything and writes down what is asked of it: every picture with its moment, the place
// of the lamp and how far the lanterns are lit. What it draws nobody sees.
async function paper(page) {
  await page.addInitScript(() => {
    window.shown = []; window.alive = new Set();
    const real = HTMLCanvasElement.prototype.getContext, say = {};
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      if (kind !== 'webgl2' || !this.matches('.way-view')) return real.call(this, kind, ...rest);
      const canvas = this;
      return canvas.card ??= new Proxy({}, { get: (_, k) => (...a) => {
        if (k === 'uniform4fv') { // One list for everything, in the order of build-way.mjs.
          const n = Array.from(a[1]);
          Object.assign(say, { uFit: n.slice(0, 4), uLens: n.slice(4, 8), uLamp: n.slice(8, 12), uGlow: n.slice(12, 15), uGo: n[15], uT: n[16], uMix: n[17], uFar: n[18], uOpen: n[20], uBox: n.slice(22, 24) });
        }
        if (k === 'useProgram') canvas.now = a[0];
        if (k === 'drawArrays' && canvas.now === canvas.first) window.shown.push({ t: performance.now(), age: canvas.hasAttribute('data-arrived'), points: canvas.width * canvas.height, ...structuredClone(say) });
        if (/^delete/.test(k)) { if (a[0] !== null && typeof a[0] !== 'object') throw new TypeError(k + ' takes no ' + typeof a[0]); window.alive.delete(a[0]); }
        if (/^create/.test(k)) { const thing = { k }; if (k === 'createTexture') window.alive.add(thing); if (k === 'createProgram') canvas.first ??= thing; return thing; }
        return { getExtension: null, getSyncParameter: 37145, getParameter: 'Paper card', getProgramParameter: true, getUniformLocation: { name: a[1] }, isContextLost: false }[k];
      } });
    };
  });
}
const shown = page => page.evaluate(() => window.shown.length);
const latest = page => page.evaluate(() => window.shown.at(-1));
async function still(page, ms=450) {
  const before = await shown(page);
  await page.waitForTimeout(ms);
  return await shown(page) === before;
}

test('the way waits for the picture and the saved choice, without moving a word', async ({page}) => {
  let release;
  const gate = new Promise(resolve => { release=resolve; });
  await page.addInitScript(() => localStorage.setItem('scStill','1'));
  await page.route('**/way.js', async r => { await gate; await r.continue(); });
  const asked=page.waitForRequest('**/way.js',{timeout:9000});
  await page.goto('/travel');
  await asked;
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('main h1,main img,.travel-directory h2,.footer')].map(e=>{
    const {x,y,width,height}=e.getBoundingClientRect();
    return [x,y,width,height];
  }));
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('.travel-hero-image img').evaluate(i=>i.complete && i.naturalWidth>0)).toBe(true);
  const before=await boxes();
  release();
  await expect(page.locator('.way-lamp > g[opacity="1"]')).toHaveCount(17);
  expect(await boxes()).toEqual(before);
  await expect(page.locator('.sc-motion')).toHaveCount(1);
  await expect(page.locator('.way-walker')).toHaveAttribute('opacity','0');
  expect(await page.evaluate(()=> {
    const times=performance.getEntriesByType('resource');
    return times.find(e=>e.name.endsWith('/way.js')).startTime >= times.find(e=>e.name.includes('winter-panorama')).responseEnd;
  })).toBe(true);
  for(const file of ['way.js','travel.css']) {
    expect(gzipSync(readFileSync(at(file))).length).toBeLessThan(file.endsWith('.js') ? 8192 : 4096);
  }
  expect(statSync(at('way-still.webp')).size).toBeLessThan(92_000);
});

for(const [route, width, height] of [
  ['/travel',320,568], ['/ar/travel',844,390], ['/qadisha-valley',390,844],
  ['/visit-annaya',820,1180], ['/saint-charbel-places-lebanon',1920,1080]
]) {
  test('the light has its own room even with double letters on '+route, async ({page},info) => {
    test.skip(info.project.name!=='laptop','Explicit windows');
    await page.setViewportSize({width,height});
    await open(page,route);
    for (const size of [16,32]) {
      await page.evaluate(async px=>{
        document.documentElement.style.fontSize=px+'px';
        await document.fonts.ready;
      },size);
      await expect.poll(() => page.evaluate(() => {
        const box = e=>e.getBoundingClientRect(), list=q=>Array.from(document.querySelectorAll(q));
        const rail=document.querySelector('.way-path'), area=box(rail);
        const path=rail.querySelector(':scope > path'), issues=[];
        const rtl=document.dir==='rtl';
        if (Math.abs(area.bottom-box(document.querySelector('.way-view')).top)>1) issues.push('gap');
        if (document.documentElement.scrollWidth>innerWidth+1) issues.push('overflow');
        if (getComputedStyle(rail).pointerEvents!=='none') issues.push('pointer');
        if ((getComputedStyle(rail).transform!=='none')!==rtl) issues.push('direction');
        // The valley is a real place. It looks the same to every reader.
        if (getComputedStyle(document.querySelector('.way-view')).transform!=='none') issues.push('mirrored');
        const cards=list('.travel-place');
        const links=list('main a,main img,main h1,main h2,main h3,main p,main summary').map(box).filter(r=>r.width && r.bottom>area.top+1);
        const limit=path.getBBox().x+path.getBBox().width;
        if (links.some(r=>(rtl ? area.right-r.right : r.left-area.left)<limit+3)) issues.push('margin');
        const lamps=list('.way-lamp');
        if (lamps.length<cards.length+list('.travel-directory h2,main > .section > h2').length) issues.push('lamps');
        for(const r of lamps.map(box)) {
          if(links.some(b=>r.right>b.left+.5 && r.left<b.right-.5 && r.bottom>b.top+.5 && r.top<b.bottom-.5)) issues.push('overlap');
        }
        for(const photo of list('main img')) {
          const s=getComputedStyle(photo);
          if(s.transform!=='none'||s.filter!=='none') issues.push('photo');
        }
        return issues;
      })).toEqual([]);
    }
    expect(await page.evaluate(()=>innerWidth)).toBe(width);
  });
}

test('each stop keeps its light and the original photo card still takes a tap', async ({page},info)=>{
  await open(page);
  const count=()=>page.locator('.way-lamp > g[opacity="1"]').count();
  const before=await count();
  const card=page.locator('.travel-place[href="/qadisha-valley"]');
  await reach(page,'.travel-destination-list');
  await expect.poll(count).toBeGreaterThan(before+3);
  const lit=await count();
  await reach(page,'.travel-chapters');
  await expect.poll(()=>page.locator('.way-walker').getAttribute('opacity')).toBe('1');
  expect(await count()).toBeGreaterThanOrEqual(lit);
  await card.focus();
  await expect(card).toBeFocused();
  await expect(card).not.toHaveCSS('transform','none');
  await expect(card).not.toHaveCSS('box-shadow','none');
  if(info.project.name==='phone') await card.tap();
  else await card.click();
  await expect(page).toHaveURL(/\/qadisha-valley$/);
  await page.goBack();
  await expect(page.locator('.way-live')).toBeAttached();
});

test('way.js is made from its source and from the path of the pictures', () => {
  const run = spawnSync(process.execPath, [at('scripts/build-way.mjs'), '--check'], { encoding: 'utf8' });
  expect(run.stderr + run.stdout).toContain('The way matches its source');
  // Browsers that do not know the newest unit still know a height.
  expect(readFileSync(at('travel.css'), 'utf8').replace(/@supports\(height:1svh\)\{[^}]*\}\}/g, '')).not.toMatch(/\d(svh|dvh|lvh)/);
});

test('the browser counts no jump of the page, from the first frame to the valley', async ({ page }) => {
  await page.addInitScript(() => { window.jumps = []; new PerformanceObserver(list => list.getEntries().forEach(e => window.jumps.push([e.value, e.sources?.map(s => s.node?.getAttribute?.('class') || s.node?.nodeName).join()]))).observe({ type: 'layout-shift', buffered: true }); });
  for (const route of ['/travel', '/saint-charbel-trail', '/visit-annaya']) {
    await page.goto(route);
    await expect(page.locator('.way-path')).toBeAttached({ timeout: 9000 });
    await page.waitForTimeout(400);
    await arrive(page);
    await page.waitForTimeout(400);
    // The page's own letters and photographs are not looked at here.
    expect((await page.evaluate(() => window.jumps)).filter(([, who]) => /way-/.test(who)), route).toEqual([]);
  }
});

test('nothing of the valley is asked for before the reader comes near, then one picture and one file of fields', async ({ page }, info) => {
  await paper(page);
  await page.clock.setFixedTime(new Date(EVENING));
  const list = asks(page), shape = info.project.name === 'phone' ? 'tall' : 'wide', far = windows => page.locator(scene).evaluate((el, n) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * n, behavior:'instant' }), windows);
  await open(page);
  await far(2.8);
  await page.waitForTimeout(500);
  expect(list).toEqual([]);
  expect(await shown(page)).toBe(0);
  await far(2.3);
  await expect.poll(() => [...list].sort()).toEqual([`qadisha-${shape}-data`, `qadisha-${shape}-evening`]);
  await expect(page.locator(scene)).toHaveAttribute('data-drawn', '');
  // One first picture is ready before anybody sees it, and nothing moves there.
  expect(await still(page)).toBe(true);
  await arrive(page);
  await expect.poll(() => shown(page)).toBeGreaterThan(8);
  expect(list).toHaveLength(2);
  await expect(page.locator('main')).toHaveClass(/way-drawn/);
});

test('the lamp leaves the line, comes down, climbs to the door, and everything rests', async ({ page }) => {
  await paper(page);
  await page.clock.setFixedTime(new Date('2026-06-02T20:00:00Z'));
  await open(page);
  await arrive(page);
  const view = page.locator(scene);
  await expect(view).toHaveAttribute('data-hour', 'night');
  await expect(view).toHaveAttribute('data-arrived', '', { timeout: 20_000 });
  const { all, box, rail } = await page.evaluate(() => { const r = document.querySelector('.way-view').getBoundingClientRect(), p = document.querySelector('.way-path > path').getBBox(); return { all: window.shown, box: [r.width, r.height], rail: p.x + p.width }; });
  const walk = all.filter(f => f.uGlow[0] > 0), [w, h] = box;
  // It starts at the end of the line, in the margin.
  expect(walk[0].uLamp[0]).toBeLessThan(rail + 12);
  expect(walk[0].uLamp[1]).toBeLessThan(h * .12);
  // It moves at once, comes down to the low mist, never leaves the picture and never jumps.
  const low = walk.reduce((a, b) => b.uLamp[1] > a.uLamp[1] ? b : a);
  expect(low.uLamp[1]).toBeGreaterThan(h * .85);
  for (const f of walk) { expect(f.uLamp[0]).toBeGreaterThan(0); expect(f.uLamp[0]).toBeLessThan(w); expect(f.uLamp[1]).toBeLessThan(h); }
  for (let i = 1; i < walk.length; i++) expect(Math.hypot(walk[i].uLamp[0] - walk[i-1].uLamp[0], walk[i].uLamp[1] - walk[i-1].uLamp[1])).toBeLessThan(h * .16);
  // The lanterns light up one after the other, the chapel last, at the end of the path that the scene has given.
  for (let i = 1; i < all.length; i++) expect(all[i].uGo).toBeGreaterThanOrEqual(all[i-1].uGo - 1e-6);
  expect(all[0].uGo).toBeLessThan(0);
  expect(all.at(-1).uGo).toBeGreaterThan(1.05);
  const shape = await view.getAttribute('data-shape'), door = JSON.parse(readFileSync(at('media/travel/way-points.json'), 'utf8'))[shape].path.at(-1), end = walk.at(-1), [x, y, a, b] = end.uFit;
  expect(Math.abs(end.uLamp[0] - (door[0] / 1000 - x) / a * w)).toBeLessThan(2);
  expect(Math.abs(end.uLamp[1] - (door[1] / 1000 - y) / b * h)).toBeLessThan(2);
  // At most thirty pictures a second.
  const gaps = all.slice(1).map((f, i) => f.t - all[i].t);
  expect(Math.min(...gaps)).toBeGreaterThan(24);
  // About five seconds later the mist stands still as well, and nothing is drawn.
  const came = all.find(f => f.age)?.t ?? all.at(-1).t;
  await expect.poll(() => still(page, 500), { timeout: 15_000 }).toBe(true);
  const last = await latest(page);
  expect(last.t - came).toBeGreaterThan(3000);
  expect(last.uT).toBeGreaterThan(end.uT + 1.5);
  // The hill and the mountains still follow the page a little, then rest again. The way is not walked twice.
  await page.mouse.wheel(0, 0);
  await page.evaluate(() => scrollBy({ top: -160, behavior: 'instant' }));
  await expect.poll(async () => (await latest(page)).uFar).not.toBe(last.uFar);
  await expect.poll(() => still(page, 500), { timeout: 15_000 }).toBe(true);
  expect((await latest(page)).uGo).toBe(last.uGo);
});

test('the lamp waits at the edge of the window until the reader comes along', async ({ page }) => {
  await paper(page);
  await open(page);
  const show = part => page.locator(scene).evaluate((el, n) => { const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height * n - innerHeight, behavior:'instant' }); }, part);
  await show(.5);
  await expect.poll(() => shown(page)).toBeGreaterThan(20);
  await expect.poll(() => still(page, 500), { timeout: 15_000 }).toBe(true);
  const waiting = await latest(page), limit = await page.locator(scene).evaluate(el => el.getBoundingClientRect().height * .5);
  expect(waiting.uGlow[0]).toBe(1);
  expect(waiting.uLamp[1]).toBeGreaterThan(10);
  expect(waiting.uLamp[1]).toBeLessThan(limit);
  await expect(page.locator(scene)).not.toHaveAttribute('data-arrived', '');
  await arrive(page);
  await expect(page.locator(scene)).toHaveAttribute('data-arrived', '', { timeout: 20_000 });
});

for (const [name, delay, kept] of [
  // Milliseconds for one frame, by the share of the points that are drawn.
  ['a slow card gets fewer points until everything rests', part => Math.max(17, 70 * part), true],
  ['a phone that saves its battery keeps all its points', () => 60, false]
]) {
  test(name, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'One made-up phone');
    await paper(page);
    await page.addInitScript(source => {
      const cost = eval(source), first = {};
      window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), cost(((v) => { const n = v ? v.width * v.height : 0; if (n > 1e5) first.n = Math.max(first.n || 0, n); return first.n ? n / first.n : 1; })(document.querySelector('.way-view'))));
      window.cancelAnimationFrame = clearTimeout;
    }, `(${delay})`);
    await open(page);
    await arrive(page);
    await expect(page.locator(scene)).toHaveAttribute('data-arrived', '', { timeout: 25_000 });
    const points = await page.evaluate(() => window.shown.map(f => f.points)), full = Math.max(...points);
    expect(Math.min(...points)).toBeLessThan(full * .55); // It tries fewer points once in any case.
    // The slow card tries all of them again now and then. The other one has them back for good.
    if (kept) expect(points.filter(n => n < full * .55).length / points.length).toBeGreaterThan(.5);
    else expect(new Set(points.slice(-40))).toEqual(new Set([full]));
    await expect.poll(() => still(page, 700), { timeout: 15_000 }).toBe(true);
    expect((await latest(page)).points).toBe(full);
  });
}

test('the stop button and the wish for less motion end the climb at once, with every lamp lit', async ({ page }) => {
  await paper(page);
  await open(page);
  await arrive(page);
  const view = page.locator(scene), climbs = () => expect.poll(async () => (await latest(page))?.uGo ?? 0, { timeout: 15_000 }).toBeGreaterThan(.2);
  for (const [stop, go] of [
    [() => page.locator('.sc-motion').evaluate(e => e.click()), () => page.locator('.sc-motion').evaluate(e => e.click())],
    [() => page.emulateMedia({ reducedMotion:'reduce' }), () => page.emulateMedia({ reducedMotion:'no-preference' })]
  ]) {
    await climbs();
    await expect(view).not.toHaveAttribute('data-arrived', '');
    await stop();
    await expect(view).toHaveAttribute('data-arrived', '');
    await page.waitForTimeout(120);
    expect(await still(page, 300)).toBe(true);
    const end = await latest(page);
    expect(end.uGo).toBeGreaterThan(1.05);
    expect(end.uGlow[0]).toBeCloseTo(0);
    await go();
    await expect(view).not.toHaveAttribute('data-arrived', '');
    await page.evaluate(() => { window.shown = []; });
  }
});

test('the hour in Lebanon chooses the picture, whatever the clock of the visitor says, and a new hour fades in', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'One controlled clock');
  await paper(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const list = asks(page), view = page.locator(scene);
  for (const [time, phase] of [['02:01','dawn'],['04:59','dawn'],['05:01','day'],['13:59','day'],['14:01','evening'],['16:59','evening'],['17:01','night'],['01:59','night']]) {
    await page.clock.setFixedTime(new Date(`2026-07-02T${time}:00Z`));
    list.length = 0;
    await open(page);
    await arrive(page);
    await expect(view).toHaveAttribute('data-hour', phase);
    await expect(view).toHaveAttribute('data-arrived', '');
    expect([...list].sort()).toEqual(['qadisha-wide-data', 'qadisha-wide-' + phase].sort());
  }
});

test('while the page is open the evening becomes night without a flash', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'One controlled clock');
  await paper(page);
  await page.clock.install({ time: new Date('2026-07-02T16:58:30Z') });
  const list = asks(page), view = page.locator(scene), pass = async ms => { for (let t = 0; t < ms; t += 500) { await page.clock.runFor(500); await page.waitForTimeout(5); } };
  await page.goto('/travel');
  await expect.poll(async () => { await pass(500); return page.locator('.way-path').count(); }).toBe(1);
  await arrive(page);
  await expect.poll(async () => { await pass(500); return view.getAttribute('data-arrived'); }, { timeout: 15_000 }).toBe('');
  await pass(9000);
  const before = await shown(page);
  await pass(90_000);
  await expect.poll(async () => { await pass(500); return view.getAttribute('data-hour'); }).toBe('night');
  await pass(4000);
  expect(list.filter(n => n === 'qadisha-wide-data')).toHaveLength(1);
  expect(list.filter(n => n !== 'qadisha-wide-data')).toEqual(['qadisha-wide-evening', 'qadisha-wide-night']);
  const fade = (await page.evaluate(() => window.shown)).slice(before).map(f => f.uMix), rising = fade.slice(0, fade.lastIndexOf(Math.max(...fade)) + 1);
  expect(Math.max(...fade)).toBeGreaterThan(.9);
  expect(rising.length).toBeGreaterThan(20);
  for (let i = 1; i < rising.length; i++) { expect(rising[i]).toBeGreaterThanOrEqual(rising[i-1]); expect(rising[i] - rising[i-1]).toBeLessThan(.12); }
  expect((await latest(page)).uGo).toBeGreaterThan(1.05);
  expect(await page.evaluate(() => window.alive.size)).toBe(3); // The picture, the fields and the grain. The evening is gone.
});

test('a turned window gets its own picture, and the chapel, the path and the ridge stay inside', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'Explicit windows');
  await paper(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const known = JSON.parse(readFileSync(at('media/travel/way-points.json'), 'utf8')), view = page.locator(scene);
  for (const [width, height, shape] of [[320,568,'tall'],[390,664,'tall'],[768,1024,'tall'],[820,1180,'tall'],[1024,768,'wide'],[844,390,'wide'],[1366,650,'wide'],[1440,900,'wide'],[1920,1080,'wide']]) {
    await page.setViewportSize({ width, height });
    await arrive(page);
    await expect(view).toHaveAttribute('data-shape', shape);
    await expect.poll(async () => { const f = await latest(page); return f && [Math.round(f.uBox[0]), f.uLens[0]]; }).toEqual([width, shape === 'wide' ? 1920 : 1000]);
    const f = await latest(page), [x, y, a, b] = f.uFit, spot = ([px, py]) => [(px / 1000 - x) / a, (py / 1000 - y) / b];
    // Never higher than the window, and large enough to be a moment.
    expect(f.uBox[1]).toBeLessThanOrEqual(height + 1);
    expect(f.uBox[1]).toBeGreaterThan(Math.min(height * .55, shape === 'tall' ? width * 1.1 : width * .42) - 1);
    const door = spot(known[shape].path.at(-1));
    expect(door[0]).toBeGreaterThan(.12); expect(door[0]).toBeLessThan(.88);
    expect(door[1]).toBeGreaterThan(.3); expect(door[1]).toBeLessThan(.8);
    // The upper half of the way.
    for (const point of known[shape].path.slice(28)) { const [u, v] = spot(point); expect(u).toBeGreaterThan(.03); expect(u).toBeLessThan(.97); expect(v).toBeLessThan(.93); }
    // The saddle of the ridge lies under the bank of cloud.
    expect(spot([500, shape === 'wide' ? 230 : 290])[1]).toBeGreaterThan(.17);
  }
});

test('the scene sleeps outside the view, under the menu and in print', async ({ page }) => {
  await paper(page);
  await open(page);
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && /attribute height/i.test(m.text())) errors.push(m.text()); });
  await arrive(page);
  await expect.poll(() => shown(page)).toBeGreaterThan(5);
  for (const action of ['menu','away','print']) {
    if (action === 'menu') await page.locator('.sc-menu-btn').evaluate(e => e.click());
    if (action === 'away') await reach(page, 'h1');
    if (action === 'print') {
      await page.emulateMedia({ media:'print' });
      await expect(page.locator(scene)).toBeHidden();
      await expect(page.locator('.travel-hero-image figcaption')).toHaveCSS('position','static');
      await expect(page.locator('.travel-hero-image')).toHaveCSS('position','static');
      expect(await page.locator('main').evaluate(e => getComputedStyle(e, '::after').backgroundImage)).toContain('way-still.webp');
    }
    await page.waitForTimeout(240);
    expect(await still(page, 240), action).toBe(true);
    if (action === 'menu') { await page.keyboard.press('Escape'); await expect.poll(() => still(page, 240)).toBe(false); }
  }
  expect(errors).toEqual([]);
  expect(Number(await page.locator('.way-path').getAttribute('height'))).toBeGreaterThan(0);
  const printed = await shown(page);
  await page.emulateMedia({ media:'screen' });
  await arrive(page);
  await expect.poll(() => shown(page)).toBeGreaterThan(printed);
});

for (const mode of ['forced','saveData','no WebGL2','software','refused program','lost script','no scripts']) {
  test.describe(mode, () => {
    test.use({ javaScriptEnabled: mode !== 'no scripts' });
    test('the finished still picture keeps the page complete', async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'Phone with constrained preferences');
      const list = asks(page), look = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector('main'), '::after'); return [parseFloat(s.height), s.backgroundImage]; });
      if (mode === 'no WebGL2') await page.addInitScript(() => { window.WebGL2RenderingContext = undefined; const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : real.call(this, kind, ...rest); }; });
      if (mode === 'software') await page.addInitScript(() => { WebGL2RenderingContext.prototype.getParameter = () => 'Google SwiftShader'; });
      if (mode === 'refused program') await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === 'webgl2' && o ? { ...o, failIfMajorPerformanceCaveat:false } : o); }; WebGL2RenderingContext.prototype.getParameter = () => 'card'; WebGL2RenderingContext.prototype.getProgramParameter = (_, k) => k !== 0x8B82; });
      if (mode === 'saveData') await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value:{ saveData:true } }));
      if (mode === 'forced') await page.emulateMedia({ forcedColors:'active' });
      if (mode === 'lost script') await page.route('**/way.js', r => r.abort());
      if (mode === 'no scripts') {
        await page.goto('/travel');
        expect(await page.evaluate(() => getComputedStyle(document.querySelector('.travel-directory'), '::before').backgroundImage)).toContain('radial-gradient');
      } else if (mode === 'lost script') {
        await page.goto('/travel');
        await expect(page.locator('main')).toHaveClass(/way-still/, { timeout: 9000 });
      } else {
        await open(page);
        expect((await look())[1]).toBe('none'); // Not asked for while the page starts.
        await arrive(page);
        await expect(page.locator('main')).toHaveClass(/way-still/);
        await expect(page.locator(scene)).not.toHaveAttribute('data-drawn', '');
        // The line in the margin goes on without the valley.
        await expect(page.locator('.way-walker')).toHaveAttribute('opacity', '0');
        await expect(page.locator('.way-lamp > g[opacity="1"]')).toHaveCount(await page.locator('.way-lamp').count());
      }
      const [height, picture] = await look();
      expect(height).toBeGreaterThan(400);
      expect(picture).toContain('way-still.webp');
      // A program is refused only after the pictures were asked for.
      await expect.poll(() => [...new Set(list)].filter(name => mode !== 'refused program' || name === 'way-still')).toEqual(['way-still']);
    });
  });
}

test('a lost drawing surface leaves the still picture, and the valley returns with it', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'One drawing surface');
  await paper(page);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await open(page);
  await arrive(page);
  const view = page.locator(scene), picture = () => page.locator('main').evaluate(e => getComputedStyle(e, '::after').backgroundImage);
  await expect(view).toHaveAttribute('data-arrived', '');
  expect(await picture()).toBe('none');
  await view.dispatchEvent('webglcontextlost');
  expect(await picture()).toContain('way-still.webp');
  await expect(view).toBeHidden();
  await expect(page.locator('.way-path')).toBeVisible();
  await view.dispatchEvent('webglcontextrestored');
  await expect(view).toBeVisible();
  await expect(view).toHaveAttribute('data-drawn', '');
  expect(await picture()).toBe('none');
});

test('the margin leaves the ink of the directory legible', async ({page})=>{
  await open(page);
  await reach(page,'.travel-directory');
  const ink=await letters(page,'.travel-directory h2,.travel-place h3');
  expect(ink.length).toBeGreaterThan(0);
  expect(letters.bad(ink)).toEqual([]);
});

// Here the picture itself is looked at, as the visitor sees it.
test.describe('the picture', () => {
  test.use({ deviceScaleFactor: 1 });
  const card = page => page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext, ask = WebGL2RenderingContext.prototype.getParameter;
    HTMLCanvasElement.prototype.getContext = function (kind, o) { return get.call(this, kind, kind === 'webgl2' && o ? { ...o, failIfMajorPerformanceCaveat:false } : o); };
    WebGL2RenderingContext.prototype.getParameter = function (k) { const v = ask.call(this, k); return typeof v === 'string' ? v.replace(/swiftshader|llvmpipe|software/gi, 'card') : v; };
  });
  // The arrival with a strip of the page above and below, as numbers: [red, green, blue] at a point, counted from the corner of the view.
  async function photograph(page, route, time) {
    await page.clock.setFixedTime(new Date(time));
    await open(page, route);
    await arrive(page);
    await expect(page.locator(scene)).toHaveAttribute('data-arrived', '', { timeout: 20_000 });
    await page.waitForTimeout(250);
    const box = await page.locator(scene).evaluate(e => { const r = e.getBoundingClientRect(); return { x: 0, y: Math.round(r.top), width: innerWidth, height: Math.round(r.height), inner: innerHeight }; });
    const shot = await page.screenshot({ type: 'png' });
    const shape = await page.locator(scene).getAttribute('data-shape'), hour = await page.locator(scene).getAttribute('data-hour');
    const [seen, dark] = await page.evaluate(async ([data, file, box]) => {
      const draw = async (src, cover) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = box.width; c.height = cover ? box.height : box.inner; const g = c.getContext('2d', { willReadFrequently:true });
        if (cover) { const s = Math.max(c.width / i.width, c.height / i.height), a = c.width / s / i.width, b = c.height / s / i.height; g.drawImage(i, Math.max(0, Math.min(1 - a, (i.width > i.height ? .64 : .5) - a / 2)) * i.width, (1 - b) * .4 * i.height, a * i.width, b * i.height, 0, 0, c.width, c.height); } else g.drawImage(i, 0, 0);
        return Array.from(g.getImageData(0, 0, c.width, c.height).data); };
      return [await draw('data:image/png;base64,' + data), await draw(file, true)];
    }, [shot.toString('base64'), `/media/travel/qadisha-${shape}-${hour}.webp`, box]);
    const pick = (list, high) => (x, y) => { const n = (Math.max(0, Math.min(high - 1, Math.round(y))) * box.width + Math.max(0, Math.min(box.width - 1, Math.round(x)))) * 4; return list.slice(n, n + 3); };
    const screen = pick(seen, box.inner);
    return { box, shape, hour, seen: (x, y) => screen(x, y + box.y), dark: pick(dark, box.height) };
  }
  const PAPER = [245, 238, 227], off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  for (const [hour, time] of [['dawn','2026-03-21T04:10:00Z'],['day','2026-03-21T12:30:00Z'],['evening',EVENING],['night','2026-03-21T20:00:00Z']]) {
    test(hour + ': it melts into the page above and below, and every lantern shines', async ({ page }, info) => {
      test.skip(info.project.name === 'laptop' && !['evening','night'].includes(hour), 'Two hours on the wide picture');
      await card(page);
      await page.emulateMedia({ reducedMotion:'reduce' });
      if (info.project.name === 'laptop') await page.setViewportSize({ width: 1024, height: 700 });
      const { box, shape, hour: now, seen, dark } = await photograph(page, '/travel', time);
      expect(now).toBe(hour);
      // No edge: from the page into the cloud and out of the mist no two neighbours differ by more than a breath.
      const edge = [];
      for (let x = 30; x < box.width; x += 5) {
        for (const y of [-3, 0, 2]) edge.push(off(seen(x, y), PAPER));
        for (const y of [box.height - 3, box.height - 1, box.height + 2]) edge.push(off(seen(x, y), PAPER));
      }
      expect(Math.max(...edge)).toBeLessThanOrEqual(2);
      let step = 0;
      for (let x = 30; x < box.width; x += 7) for (let y = 0; y < box.height * .1; y++) step = Math.max(step, off(seen(x, y), seen(x, y + 1)));
      expect(step).toBeLessThan(26);
      // It is no straight gradient: the cloud reaches down farther in one place than in another.
      const depth = []; for (let x = 0; x < box.width; x += 6) { let y = 0; while (y < box.height / 2 && off(seen(x, y), PAPER) < 24) y++; depth.push(y); }
      expect(Math.max(...depth) - Math.min(...depth)).toBeGreaterThan(box.height * .03);
      // In the middle stands the picture of this hour, and at the lanterns there is more warm light than in the dark picture.
      const { lamps } = JSON.parse(readFileSync(at('media/travel/way-points.json'), 'utf8'))[shape];
      const s = Math.max(box.width / (shape === 'wide' ? 1920 : 1000), box.height / (shape === 'wide' ? 860 : 1180)), a = box.width / s / (shape === 'wide' ? 1920 : 1000), b = box.height / s / (shape === 'wide' ? 860 : 1180);
      const x0 = Math.max(0, Math.min(1 - a, (shape === 'wide' ? .64 : .5) - a / 2)), y0 = (1 - b) * .4;
      const warm = lamps.map(l => [(l.x / 1000 - x0) / a, (l.y / 1000 - y0) / b, l.seen]).filter(([u, v, sight]) => sight && u > .02 && u < .98 && v > .3 && v < .82).map(([u, v]) => {
        const mean = pick => { const sum = [0, 0, 0]; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) pick(u * box.width + i, v * box.height + j).forEach((c, k) => { sum[k] += c / 25; }); return sum; };
        const [r, , q] = mean(seen), [R, , Q] = mean(dark); return [r - R, r - q - (R - Q)];
      });
      expect(warm.length).toBeGreaterThan(8);
      // By day the sun is stronger than any lantern, only its glass shines.
      const least = hour === 'day' ? 5 : 12, brighter = warm.filter(([r]) => r > least).length, warmer = warm.filter(([, w]) => w > least).length;
      expect(brighter / warm.length).toBeGreaterThan(.85);
      expect(warmer / warm.length).toBeGreaterThan(.85);
    });
  }

  test('readers of Arabic see the same valley, not its mirror image', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'One window');
    await card(page);
    await page.emulateMedia({ reducedMotion:'reduce' });
    const one = await photograph(page, '/travel', EVENING), two = await photograph(page, '/ar/travel', EVENING), { width, height } = one.box;
    let same = 0, mirrored = 0, n = 0;
    for (let y = height * .25; y < height * .85; y += 9) for (let x = 4; x < width; x += 9) { same += off(one.seen(x, y), two.seen(x, y)); mirrored += off(one.seen(x, y), two.seen(width - 1 - x, y)); n++; }
    expect(same / n).toBeLessThan(6);
    expect(mirrored / n).toBeGreaterThan(12);
  });
});
