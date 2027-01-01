// The photograph and all links must work independently of the enhanced WebGL scene.
const { test: base, expect, chromium, firefox, webkit, devices } = require('@playwright/test');
const { readFileSync, statSync, existsSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const { join } = require('node:path');
const file = name => join(__dirname, '..', name);
const route = '/prayer-library';
const { prefixes, paths, languages } = require('./helpers/prayer-valley');
const sizes = [[320, 568], [360, 512], [375, 548], [360, 740], [390, 664], [390, 844], [430, 932], [480, 860], [481, 860], [680, 960],
  [681, 960], [600, 960], [768, 1024], [820, 1180], [834, 1194], [912, 1368], [1024, 1366],
  [844, 390], [768, 600], [900, 600], [1024, 768], [1100, 620], [1366, 768], [1920, 1080]];
async function local(context) {
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  await context.route(url => url.hostname !== '127.0.0.1', r => r.abort());
}
// Do not launch a second browser for suites that drive their own engine.
const test = base.extend({
  context: async ({ context }, use) => { await local(context); await use(context); }
});
test.use({ serviceWorkers: 'block' });
// Every test sets its own windows. Finger and mouse are the two kinds that differ.
test.beforeEach(({}, info) => test.skip(!['phone', 'laptop'].includes(info.project.name), 'sets its own windows'));

test('the initial picture, script and stylesheet stay within budget', () => {
  expect(statSync(file('media/prayer/valley-wide.webp')).size).toBeLessThan(195000);
  expect(statSync(file('media/prayer/valley-tall.webp')).size).toBeLessThan(146370);
  const config = readFileSync(file('.htaccess'), 'utf8');
  const rules = [...config.matchAll(/SetEnvIf Request_URI "([^"]+)" (!?)prayer_mountain/g)];
  const links = [...config.matchAll(/Header add Link (".*") env=prayer_mountain/g)].map(m => JSON.parse(m[1]));
  expect(links).toHaveLength(2);
  for (const shape of ['wide', 'tall']) {
    const path = 'media/prayer/valley-first-' + shape + '.avif';
    expect(statSync(file(path)).size).toBeLessThanOrEqual(shape === 'wide' ? 28000 : 16000);
    expect(links.some(s => s.startsWith('</' + path + '>; rel=preload; as=image; type=image/avif;'))).toBe(true);
  }
  for (const path of [route, '/ar' + route, '/ar' + route + '.html', route + '.html', '/prayers', '/novena', '/ar/novena']) {
    const applies = rules.reduce((on, [, pattern, off]) => new RegExp(pattern).test(path) ? !off : on, false);
    expect(applies, path).toBe(paths.includes(path.replace(/\.html$/, '')));
  }
  for (const path of paths) {
    const html = readFileSync(file(path.slice(1) + '.html'), 'utf8');
    const preload = html.match(/<link [^>]*valley-first-tall\.avif[^>]*>/)?.[0];
    expect(preload).toContain('rel="preload"');
    const css = html.indexOf('href="/prayer-valley.css?');
    expect(css).toBeGreaterThan(html.indexOf('href="./styles.css?'));
    expect(css).toBeLessThan(html.indexOf(preload));
    expect(html).not.toMatch(/<link rel="preload" [^>]*as="font"/);
    expect(html.match(/<img [^>]*loading="lazy"[^>]*valley-wide(?:-rim)?\.webp/g)).toHaveLength(2);
    expect(preload).toContain('media="(max-width: 480px), (max-width: 1087px) and (orientation: portrait)"');
  }
  expect(readFileSync(file('styles.css'), 'utf8')).not.toContain('/* valley:start */');
  const valley = readFileSync(file('prayer-valley.css'), 'utf8');
  const initial = ['prayer-scene.js', 'prayer-well.js', 'prayer-walk.js'];
  const bytes = initial.reduce((sum, path) => sum + gzipSync(readFileSync(file(path))).length, gzipSync(valley).length);
  expect(bytes).toBeLessThan(27000);
  expect(gzipSync(readFileSync(file('prayer-scene.js'))).length).toBeLessThan(13000);
  expect(gzipSync(valley).length).toBeLessThan(4096);
});

// A first-frame check misses the next walkers. Project each approach into the
// same uncropped photograph as the label, including paths that start much later.
function coveredTrails({ ar, caves }) {
  if (getComputedStyle(document.querySelector('.pv-head')).position !== 'absolute') return [];
  const art = document.querySelector('.pv-art').getBoundingClientRect();
  const h = Math.max(art.width / ar, art.height);
  const dir = document.dir === 'rtl' ? -1 : 1;
  const top = art.top + (art.height - h) * (ar < 1 ? .86 : 1);
  const names = [...document.querySelectorAll('.pv-cave span')].filter(e => e.offsetWidth)
    .map(e => [e.textContent, e.getBoundingClientRect()]);
  const hits = new Set();
  for (const c of caves) {
    const adult = .87 * c.h * h * 1.045;
    for (let i = 1; i < c.path.length; i++) {
      const a = c.path[i - 1], b = c.path[i];
      for (let j = 0; j <= 8; j++) {
        const t = Math.min(1, 2.5 * (i - 1 + j / 8) / (c.path.length - 1));
        const height = adult * (1 - (1 - (c.start || 1)) * (1 - t));
        const x = art.width / 2 + dir * (a[0] + (b[0] - a[0]) * j / 8 - .5) * 1.045 * h * ar;
        const y = top + h * (.5 + (a[1] + (b[1] - a[1]) * j / 8 - .5) * 1.045);
        for (const [name, r] of names) {
          if (x + .19 * height > r.left && x - .19 * height < r.right &&
              y > r.top + r.height * .1 && y - .92 * height < r.bottom - r.height * .1) {
            hits.add(c.id + ' behind ' + name);
          }
        }
      }
    }
  }
  return [...hits];
}

// Begin a new visit or return from Amen without changing any scene classes.
function prayerCompleted(done) {
  if (done) sessionStorage.setItem('scPrayerWell', JSON.stringify({
    date: new Date().toDateString(), page: '/saint-charbel-prayer-for-anxiety', seen: done === 'seen'
  }));
  else sessionStorage.removeItem('scPrayerWell');
  document.dispatchEvent(new Event('visibilitychange'));
}

function measure(open) {
  const $ = s => document.querySelector(s);
  const box = e => e.getBoundingClientRect();
  const art = box($('.pv-art')), stage = box($('.pv-stage')), photo = $('.pv-plate');
  const details = $('.pv-blessing');

  const problems = [];
  const heading = $('.pv-head'), links = [...document.querySelectorAll('.pv-cave')].filter(e => e.offsetWidth);
  const overlay = getComputedStyle(heading).position === 'absolute';
  const phone = innerWidth <= 480;
  const tall = phone || (innerWidth <= 1087 && innerHeight >= innerWidth);
  const scale = parseFloat(getComputedStyle($('.prayer-valley')).fontSize);
  const enough = innerHeight >= 560 || innerHeight >= 440 && innerHeight >= innerWidth;
  const intended = enough && (tall || innerWidth >= 896) && innerWidth / scale >= (tall ? 18.5 : 31);
  if (overlay !== intended) problems.push('wrong layout');
  if (!enough && box(heading).bottom > art.top) problems.push('title must come first');
  if (links.length !== 12 || new Set(links.map(a => a.pathname)).size !== 12) problems.push('missing caves');
  const typography = new Set([...document.querySelectorAll('.pv-head h1,.kicker,.pv-head button,.pv-cave,summary,.pv-verse,.pv-verse cite,.pv-caption')]
    .filter(e => e.closest('.prayer-valley') && e.offsetWidth).map(e => parseFloat(getComputedStyle(e).fontSize)));
  if (typography.size > 4 || Math.min(...typography) < 13) problems.push(['type scale', ...typography]);
  if (tall && overlay) {
    const healing = box($('[data-tall="T03"]'));
    const inset = document.dir === 'rtl' ? art.right - healing.right : healing.left - art.left;
    if (inset < art.width * .05 || inset > art.width * .09) problems.push('Healing detached from its arch');
  }
  if (!photo.naturalWidth || !photo.currentSrc.endsWith(tall ? 'tall.webp' : 'wide.webp')) problems.push('plate');
  if (art.height < 220 || art.width < innerWidth - 1 || stage.height < art.height || box($('.pv-caption')).top < box($('.pv-stage')).bottom - 1) problems.push('collapsed stage');
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page overflow');
  if ($('.pv-verse').checkVisibility() !== open) problems.push('verse');
  const items = [$('.topbar'), $('.pv-head .kicker'), $('.pv-head h1'), ...links, $(open ? '.pv-verse' : '.pv-invitation')];
  const share = $('.pv-head .share-trigger');
  if (share) items.push(share);
  if ($('.pv-bless-btn').offsetWidth) items.push($('.pv-bless-btn'));
  const saint = box($(open ? '.pv-still-saint' : '.pv-pool'));
  if (!saint.width || (open ? !$('.pv-still-saint').naturalWidth : !!$('.pv-still-saint')) || !$('.pv-still-rim img').naturalWidth) problems.push('missing saint or stones');
  if (!photo.checkVisibility({ visibilityProperty: true, opacityProperty: true })) problems.push('hidden landscape');
  // The bottom of the transparent cutout is intentionally buried behind the rim.
  const body = { left: saint.left, right: saint.right, top: saint.top, bottom: Math.min(art.bottom, saint.top + saint.height * .56) };
  const boxes = open ? [['saint', body]] : [];
  if (body.top < art.top || body.left < 0 || body.right > innerWidth || body.bottom <= body.top) problems.push('cropped saint');
  for (const e of items) {
    const b = box(e), name = e.dataset.wide || e.className || e.tagName;
    if (!b.width || !b.height || b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > box($('.pv-stage')).bottom + 1) problems.push([name, 'outside', b.toJSON()]);
    for (const [other, r] of boxes) {
      if (b.left < r.right - .5 && b.right > r.left + .5 && b.top < r.bottom - .5 && b.bottom > r.top + .5) problems.push([name, 'overlaps', other]);
    }
    boxes.push([name, b]);
    if (!e.matches('a,button,summary')) continue;
    if (b.width < 44 || b.height < 44) problems.push([name, 'small']);
    if (e.matches('.pv-cave') && getComputedStyle(e).position === 'absolute' && (b.bottom > art.bottom || e.querySelector('span').getClientRects().length > 1 || box(e.querySelector('span')).height > 1.8 * parseFloat(getComputedStyle(e).fontSize))) problems.push([e.textContent, 'wrapped or clipped']);
    for (const k of [.25, .5, .75]) {
      const y = Math.round(b.y + b.height / 2);
      if (y < innerHeight && !e.contains(document.elementFromPoint(b.x + b.width * k, y))) problems.push([name, 'covered']);
    }
  }
  if (overlay && !tall) {
    const label = box($('[data-wide="W01"] span'));
    const x = (label.x + label.width / 2) / art.width;
    if (Math.abs((document.dir === 'rtl' ? 1 - x : x) - .83553) > .03) problems.push('For the sick detached');
  }
  if (innerWidth === 390 && scale === 16) {
    if ((!open || innerHeight >= 844) && box(details).bottom > innerHeight) problems.push('blessing below fold');
    if (body.bottom > innerHeight || box(heading).bottom > innerHeight ||
        !links.some(a => box(a).bottom < innerHeight && box(a.querySelector('i')).bottom < innerHeight)) problems.push('incomplete first view');
  }
  if (phone) {
    const first = $('.prayer-finder-card h3 a');
    if (scale === 16 && box(first).bottom > 2 * innerHeight) problems.push(['finder too far', box(first).bottom]);
    // At enlarged sizes the full caption can take a screen of its own. The first
    // prayer must still be directly reachable by its matching cave above it.
    const shortcut = links.find(a => a.href === first.href);
    if (!shortcut || box(shortcut).bottom > 2 * innerHeight) problems.push('first prayer unreachable');
  }
  // Test actual hit targets below the fold too, independent of the scroll position.
  for (const e of items.filter(n => n.matches('a,button,summary'))) {
    if (box(e).bottom > innerHeight || box(e).top < 0) e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const b = box(e);
    if (!e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) problems.push([e.textContent, 'unreachable']);
  }
  scrollTo({ top: 0, behavior: 'instant' });
  return { width: innerWidth, scale, problems };
}

for (const lang of languages) for (const percent of [100, 200]) {
  test('mountain layout ' + lang + ' at ' + percent + '% with verse open and closed', async ({ page }, info) => {
    test.setTimeout(90000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto((lang === 'en' ? '' : '/ar') + route);
    await page.addStyleTag({ content: 'html{font-size:' + percent + '%!important}*{transition:none!important}' });
    await page.evaluate(() => document.fonts.ready);
    if (lang === 'ar') await expect(page.locator('.pv-verse cite')).toContainText('\u20666:24-26\u2069');
    await expect(page.locator('.pv-head .share-trigger')).toBeVisible();
    await expect(page.locator('.pv-bless-btn')).toBeHidden();
    await expect(page.locator('.pv-invitation')).toBeVisible();
    // A full-width section background can still have the old inset for
    // one frame. Waiting for the photograph to decode misses that overflow.
    await page.evaluate(() => {
      window.resizeOverflows = [];
      addEventListener('resize', () => {
        const width = document.documentElement.scrollWidth;
        if (width > innerWidth + 1) window.resizeOverflows.push([innerWidth, width]);
      });
    });
    for (const [width, height] of sizes) {
      if (info.project.name === 'phone' && width > 480) continue;
      await page.setViewportSize({ width, height });
      await page.waitForFunction(({ width, mode }) => {
        const stage = document.querySelector('.pv-stage');
        return innerWidth === width && !stage.matches('.is-waiting') && stage.dataset.frame === mode;
      }, { width, mode: projection(width, height).mode }, { timeout: 5000 });
      await page.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('.pv-art img')].map(i => i.decode()));
        await document.fonts.ready;
      });
      {
        const { ar, caves } = require('../media/prayer/valley-data.json')[width <= 480 || (width <= 1087 && height >= width) ? 'tall' : 'wide'];
        expect.soft(await page.evaluate(coveredTrails, { ar, caves }), lang + ' ' + width).toEqual([]);
      }
      for (const open of [false, true]) {
        await page.evaluate(prayerCompleted, open && 'seen');
        if (open) await page.locator('.pv-still-saint').evaluate(i => i.decode());
        const result = await page.evaluate(measure, open);
        expect.soft(result, [lang, width, percent, open].join(' / ')).toEqual({ width, scale: percent * .16, problems: [] });
        expect.soft(await page.evaluate(archFaults), [lang, width, percent, open].join(' / ')).toEqual([]);
      }
    }
    expect(await page.evaluate(() => window.resizeOverflows), 'viewport and page widths at resize').toEqual([]);
  });
}

test('without JavaScript the empty well and the ordinary verse are both available', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block', baseURL, viewport: { width: 390, height: 844 } });
  try {
    await local(ctx);
    const page = await ctx.newPage();
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('.pv-still-saint,.pv-canvas')).toHaveCount(0);
      await expect(page.locator('.pv-pool')).toBeVisible();
      await expect(page.locator('.pv-invitation')).toBeVisible();
      await expect(page.locator('.pv-verse')).toBeVisible();
      await expect(page.locator('.pv-bless-btn')).toBeHidden();
    }
  } finally { await ctx.close(); }
});

// A recording context lets the lifecycle and navigation run even on software-only CI.
// Leave decoding, media queries, observers, pointer dispatch and navigation to the browser.
function instrument({ parallel = false, save = false, held = false, replay = false } = {}) {
  const glState = window.card = { frames: 0, draws: 0, links: 0, queries: [], sources: [], textures: [], alive: {}, lost: 0, ready: !held, parallel, events: [] };
  const line = new EventTarget();
  line.saveData = save;
  Object.defineProperty(navigator, 'connection', { value: line });
  const bitmap = window.createImageBitmap.bind(window);
  window.createImageBitmap = (source, options) => {
    // WebKit can lose the origin of an implicit blob URL when rotation
    // finishes during a navigation. Textures must decode at their own URL.
    if (source instanceof Blob) glState.events.push('document-bound bitmap');
    glState.textures.push(options?.premultiplyAlpha);
    return bitmap(source, options);
  };
  let busy = false;
  const gl = new Proxy({}, {
    get(obj, name) {
      if (/^[A-Z_0-9]+$/.test(name)) return name;
      return (...args) => {
        if (name.startsWith('create')) {
          const key = name.slice(6);
          glState.alive[key] = (glState.alive[key] || 0) + 1;
          return {};
        }
        if (name.startsWith('delete') && name !== 'deleteSync') glState.alive[name.slice(6)]--;
        if (name === 'getExtension') {
          if (args[0] === 'WEBGL_lose_context') return { loseContext() { glState.lost++; } };
          if (parallel && args[0] === 'KHR_parallel_shader_compile') return { COMPLETION_STATUS_KHR: 'complete' };
          return null;
        }
        if (name === 'getParameter') return 'Recording GPU';
        if (name === 'isContextLost') return false;
        if (name === 'getSyncParameter') return glState.ready ? 'SIGNALED' : 'UNSIGNALED';
        if (name === 'fenceSync') { glState.fence = glState.links; return {}; }
        if (name === 'shaderSource') glState.sources.push(args[1]);
        if (name === 'linkProgram') glState.links++;
        if (name === 'getShaderParameter') glState.events.push('blocking shader query');
        if (name === 'getProgramParameter') {
          if (args[1] === 'complete') return glState.ready;
          if (args[1] === 'ACTIVE_UNIFORMS') return replay ? 4 : 1;
          glState.queries.push(glState.links);
          if (busy || !glState.ready) glState.events.push('blocking link query');
          busy = true; setTimeout(() => { busy = false; }, 0);
          return true;
        }
        if (name === 'getActiveUniform') return { name: ['uCam', 'uLamps', 'uFocus', 'uSteps'][args[1]] };
        if (replay) {
          if (name === 'getUniformLocation') return args[1];
          if (name === 'uniform4fv' && args[0]) glState[args[0]] = args[1];
          if (name === 'uniform2fv' && args[0] === 'uSteps') glState.stream = [...args[1]];
          if (name === 'bufferSubData') glState.pending = args[2];
          if (name === 'drawElementsInstanced') glState.people = glState.pending.slice(0, args[4] * 12);
        }
        if (name === 'getUniformLocation' && !busy) glState.events.push('late uniform');
        if (name === 'drawArrays') glState.draws++;
        if (name === 'frontFace') glState.front = args[0];
        if (name === 'texImage2D') {
          glState.photo = args.at(-1).currentSrc || glState.photo;
          if (args.at(-1).complete === false) glState.events.push('empty photograph');
        }
      };
    }
  });
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind === 'webgl2' && this.classList.contains('pv-canvas')) {
      glState.antialias = args[0]?.antialias;
      return gl;
    }
    return context.call(this, kind, ...args);
  };
  const raf = requestAnimationFrame;
  if (replay) {
    window.requestAnimationFrame = fn => fn.name === 'loop' ? (glState.step = fn, 999999) : raf(fn);
    return;
  }
  window.requestAnimationFrame = fn => raf(t => {
    if (fn.name === 'loop') glState.frames++;
    fn(t);
  });
}
async function running(page, path = route) {
  await page.addInitScript(instrument);
  await page.goto(path);
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/);
}
const draws = page => page.evaluate(() => card.draws);
async function still(page) {
  await page.waitForTimeout(120);
  const counts = () => page.evaluate(() => [card.frames, card.draws]);
  const n = await counts();
  await page.waitForTimeout(180);
  expect(await counts()).toEqual(n);
}
async function moving(page) {
  const n = await draws(page);
  await expect.poll(() => draws(page)).toBeGreaterThan(n);
}

// Hold only the passage's navigation deadline. Animation, layout, native
// navigation and cancellation still run in the browser.
function holdVisit() {
  const schedule = window.setTimeout, cancel = window.clearTimeout;
  const waiting = new Map();
  window.setTimeout = (fn, ms, ...args) => {
    if (fn.name !== 'travel' || ms !== 220) return schedule(fn, ms, ...args);
    const id = schedule(() => {}, 60000);
    waiting.set(id, fn);
    return id;
  };
  window.clearTimeout = id => { waiting.delete(id); cancel(id); };
  window.releaseVisit = () => {
    for (const [id, go] of waiting) { clearTimeout(id); go(); }
  };
}
for (const interruption of ['lost card', 'less motion', 'scrolled away', 'initial pageshow', 'Save-Data', 'menu']) {
  test('a cave still opens after ' + interruption, async ({ page }) => {
    await page.addInitScript(holdVisit);
    await running(page);
    const a = page.locator('.pv-cave').first();
    const destination = await a.evaluate(e => e.href);
    await a.click();
    expect(await page.evaluate(() => window.__VALLEY_STATE__.entering)).toBe(true);
    if (interruption === 'less motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    else await page.evaluate(which => {
      if (which === 'lost card') document.querySelector('.pv-canvas').dispatchEvent(new Event('webglcontextlost'));
      if (which === 'scrolled away') scrollTo({ top: 2400, behavior: 'instant' });
      if (which === 'initial pageshow') dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
      if (which === 'menu') document.documentElement.classList.add('sc-menu-open');
      if (which === 'Save-Data') { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); }
    }, interruption);
    if (['scrolled away', 'initial pageshow', 'menu'].includes(interruption))
      await page.evaluate(() => window.releaseVisit());
    await page.waitForURL(destination, { timeout: 3500, waitUntil: 'commit' });
  });
}

test('leaving the page cancels the passage, and a restored page starts clean', async ({ page }) => {
  await page.addInitScript(holdVisit);
  await running(page);
  await page.locator('.pv-cave').first().click();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await still(page);
  await page.evaluate(() => window.releaseVisit());
  await expect(page).toHaveURL(/\/prayer-library$/);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  expect(await page.evaluate(() => window.__VALLEY_STATE__.entering)).toBe(false);
  await moving(page);
});

test('only a visible mountain draws and a first visit has no blessing control', async ({ page }) => {
  await running(page);
  await expect(page.locator('.pv-bless-btn')).toBeHidden();
  await expect(page.locator('.pv-verse')).toBeHidden();
  await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
  await still(page);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
  await moving(page);
  await page.emulateMedia({ media: 'print' });
  await still(page);
  await page.emulateMedia({ media: 'screen' });
  await moving(page);
  for (const hide of [true, false]) {
    await page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hide);
    await (hide ? still : moving)(page);
  }
  await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }));
  await still(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await moving(page);
});

for (const reason of ['lost', 'forced', 'reduced', 'save']) {
  test('releases the entire scene on ' + reason, async ({ page }) => {
    await running(page);
    if (reason === 'forced') await page.emulateMedia({ forcedColors: 'active' });
    if (reason === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
    if (reason === 'save') await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event('change')); });
    if (reason === 'lost') await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
    await expect(page.locator('.pv-canvas')).toHaveCount(0);
    await page.setViewportSize({ width: 481, height: 800 });
    await still(page);
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    expect(await page.evaluate(() => [window.__VALLEY_STATE__.live, card.lost, ...Object.values(card.alive).filter(Boolean)])).toEqual([false, 1]);
    await page.evaluate(prayerCompleted, true);
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeVisible();
  });
}

for (const reason of ['forced', 'reduced', 'save']) {
  test('starts with the still picture on ' + reason, async ({ page }) => {
    await page.addInitScript(instrument, { save: reason === 'save' });
    if (reason === 'forced') await page.emulateMedia({ forcedColors: 'active' });
    if (reason === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    await expect(page.locator('.pv-pool')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeHidden();
    await expect(page.locator('.pv-plate')).not.toHaveCSS('transition-property', 'opacity');
    await page.evaluate(prayerCompleted, true);
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    if (reason === 'reduced') await visibleSaint(page);
    await still(page);
    expect(await page.evaluate(() => card.links)).toBe(0);
    await expect(page.locator('.pv-canvas')).toHaveCount(0);
  });
}

test('changing shape replaces everything together, including after an obsolete failure', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 844 });
  await running(page);
  let fail;
  const delay = new Promise(resolve => { fail = resolve; });
  await page.route('**/valley-wide-mask.webp', async r => { await delay; await r.abort(); }, { times: 1 });
  const request = page.waitForRequest('**/valley-wide-mask.webp');
  await page.setViewportSize({ width: 960, height: 844 });
  await request;
  await expect(page.locator('.pv-stage')).not.toHaveClass(/is-live/);
  await still(page);
  await page.setViewportSize({ width: 480, height: 844 });
  await moving(page);
  fail();
  const data = require('../media/prayer/valley-data.json');
  for (const [width, name] of [[480, 'tall'], [481, 'tall'], [960, 'wide'], [1088, 'wide'], [680, 'tall'], [390, 'tall']]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => {
      const s = window.__VALLEY_STATE__;
      return [s.live, s.mode, s.foliageCount, card.photo === document.querySelector('.pv-plate').currentSrc];
    })).toEqual([true, name, data[name].foliage.length, true]);
    await moving(page);
  }
});

for (const asset of ['mask', 'depth']) {
  test('a failed current ' + asset + ' on resize cannot leave the wrong picture', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(prayerCompleted, 'seen');
    await running(page);
    const src = '**/valley-wide-' + asset + '.webp';
    await page.route(src, r => r.abort());
    await page.setViewportSize({ width: 960, height: 720 });
    await expect(page.locator('.pv-canvas')).toHaveCount(0);
    await expect(page.locator('.pv-stage')).not.toHaveClass(/is-live/);
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
    await visibleSaint(page);
    await still(page);
  });
}

for (const parallel of [false, true]) {
  test('shader work waits for ' + (parallel ? 'parallel compilation' : 'a GPU fence') + ' and checks one program per task', async ({ page }) => {
    await page.addInitScript(instrument, { held: true, parallel });
    // Keep the winding check in RTL even while the reviewed Arabic library uses the room.
    await page.route(url => url.pathname === route, async request => {
      const response = await request.fetch();
      const html = (await response.text()).replace(/<html[^>]*>/, '<html lang="en" dir="rtl">');
      await request.fulfill({ response, body: html });
    });
    await page.goto(route);
    await expect.poll(() => page.evaluate(() => card.links)).toBe(5);
    await still(page);
    expect(await page.evaluate(() => [card.queries.length, card.draws, card.fence || 0])).toEqual([0, 0, parallel ? 0 : 5]);
    await page.evaluate(() => { card.ready = true; });
    await moving(page);
    const result = await page.evaluate(() => ({ queries: card.queries, events: card.events, front: card.front, images: card.textures, src: card.sources }));
    expect(result.queries).toEqual([5, 5, 5, 5, 5]);
    expect(result.events).toEqual([]);
    expect(result.front).toBe('CW');
    expect(result.images.filter(x => x === 'premultiply')).toHaveLength(1);
    await page.evaluate(prayerCompleted, true);
    await expect.poll(() => page.evaluate(() => card.queries.length)).toBe(9);
    expect(await page.evaluate(() => [card.events, card.textures.filter(x => x === 'premultiply').length])).toEqual([[], 3]);
    for (const shader of result.src) {
      expect(shader).not.toMatch(/pow\(\(q\.y-|discard;[\s\S]*?\btexture\(|\btexture\(uDepth/);
    }
  });
}

test('frames longer than a second count towards a lower resolution', async ({ page }) => {
  await page.addInitScript(instrument, { replay: true });
  await page.goto(route);
  await page.waitForFunction(() => !!card.step);
  // The smaller canvas is temporary when it cannot help. Observe each draw
  // so a polling interval cannot skip the entire trial.
  const changes = await page.evaluate(() => {
    const history = [];
    for (let frame = 1; frame <= 30; frame++) {
      card.step(1200 * frame);
      const { resScale } = window.__VALLEY_STATE__;
      if (history.at(-1) !== resScale) history.push(resScale);
    }
    return history;
  });
  expect(changes).toEqual([1, .7, 1]);
});

for (const pace of ['power saving', 'half the pixels helps', 'slow startup', 'smooth', 'two useful steps', 'failed recovery']) {
  test('resolution follows measured improvement during ' + pace, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.addInitScript(instrument, { replay: true });
    await page.goto(route);
    await page.waitForFunction(() => !!card.step);
    const history = await page.evaluate(pace => {
      const canvas = document.querySelector('.pv-canvas'), trace = [];
      let ms = 0;
      while (ms < (pace === 'power saving' ? 115000 : 23000)) {
        const scale = window.__VALLEY_STATE__.resScale;
        ms += pace === 'power saving' ? 1000 / 30
          : pace === 'half the pixels helps' ? (scale === 1 ? 60 : 30)
          : pace === 'failed recovery' && scale === 1 ? 60
          : pace === 'slow startup' && ms < 3000 ? 40
          : pace === 'two useful steps' && ms < 6000 ? (scale === 1 ? 90 : scale > .6 ? 50 : 25)
          : 1000 / 60;
        const draws = card.draws;
        card.step(ms);
        if (card.draws === draws) throw Error('blank frame');
        if (trace.at(-1)?.width !== canvas.width) {
          trace.push({ ms, width: canvas.width, height: canvas.height, scale: window.__VALLEY_STATE__.resScale });
        }
      }
      return trace;
    }, pace);
    if (process.env.MOUNTAIN_REVIEW) console.log(pace, history);
    const full = history[0], changes = history.map(t => t.scale);
    for (const t of history) {
      expect(Math.abs(t.width - full.width * t.scale)).toBeLessThan(2);
      expect(Math.abs(t.height - full.height * t.scale)).toBeLessThan(2);
    }
    if (pace === 'smooth') return expect(changes).toEqual([1]);
    if (pace === 'half the pixels helps') {
      expect(changes).toHaveLength(2);
      expect(changes[1] ** 2).toBeCloseTo(.5, 1);
      return;
    }
    if (pace === 'failed recovery') return expect(changes).toEqual([1, .7, 1, .7]);
    expect(changes.at(-1)).toBe(1);
    if (pace === 'power saving') {
      expect(changes).toEqual([1, .7, 1, .7, 1, .7, 1]);
      expect(history[2].ms).toBeLessThan(2200);
      const wait = history[3].ms - history[2].ms;
      expect(wait).toBeGreaterThanOrEqual(30000);
      expect(history[5].ms - history[4].ms).toBeGreaterThanOrEqual(wait * 1.95);
    } else if (pace === 'two useful steps') {
      expect(changes).toEqual([1, .7, .5, .7, 1]);
      expect(history[4].ms - history[3].ms).toBeGreaterThan(4500);
    } else expect(changes).toEqual([1, .7, 1]);
  });
}

test('print preview during a picture change resumes with the current mountain', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await running(page);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/valley-wide-mask.webp', async r => { await held; await r.continue(); }, { times: 1 });
  const request = page.waitForRequest('**/valley-wide-mask.webp');
  await page.setViewportSize({ width: 900, height: 820 });
  await request;
  await page.emulateMedia({ media: 'print' });
  const response = page.waitForResponse('**/valley-wide-mask.webp');
  release();
  await response;
  await still(page);
  await page.emulateMedia({ media: 'screen' });
  await moving(page);
  expect(await page.evaluate(() => window.__VALLEY_STATE__.mode)).toBe('wide');
});

test('a decoded photograph still waits for the page load', async ({ page }) => {
  await page.addInitScript(instrument);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  // The two sharp layers start lazily and do not block window.load. Hold
  // an independent eager resource so the page really is still interactive.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const img = new Image();
    img.hidden = true;
    img.src = '/media/prayer/valley-wide-rim.webp?hold-load';
    document.body.append(img);
  }));
  await page.route('**/valley-wide-rim.webp?hold-load', async r => { await held; await r.continue(); });
  try {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', /tall|wide/);
    await page.locator('.pv-plate').evaluate(i => i.decode());
    await still(page);
    expect(await page.evaluate(() => [document.readyState, card.links])).toEqual(['interactive', 0]);
  } finally { release(); }
  await moving(page);
});

test('an undecoded plate and an offscreen opening delay scene requests', async ({ page }) => {
  await page.addInitScript(instrument);
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    const ready = new Promise(resolve => { window.releasePlate = resolve; });
    HTMLImageElement.prototype.decode = function () {
      return this.matches('.pv-plate') ? ready.then(() => decode.call(this)) : decode.call(this);
    };
  });
  const requests = [];
  page.on('request', r => { if (/monk.bin|valley-data|valley-plants|charbel-(arms|torso|resting)|prayer-blessing/.test(r.url())) requests.push(r.url()); });
  await page.goto(route);
  await page.waitForTimeout(150);
  expect(requests).toEqual([]);
  await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }));
  await page.waitForTimeout(150);
  await page.evaluate(() => releasePlate());
  await page.waitForTimeout(150);
  expect(requests).toEqual([]);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await moving(page);
  await page.locator('.pv-cave').first().focus();
  expect(requests.filter(url => /charbel-(arms|torso|resting)|prayer-blessing/.test(url))).toEqual([]);
  expect(await page.locator('.pv-plate').getAttribute('alt')).not.toMatch(/Charbel/i);
  await expect(page.locator('.pv-announcement')).toBeEmpty();
  await page.evaluate(prayerCompleted, true);
  await expect.poll(() => requests.filter(url => /charbel-(arms|torso)|prayer-blessing/.test(url))).toHaveLength(3);
  const plate = await page.locator('.pv-plate').evaluate(i => [i.fetchPriority, performance.getEntriesByName(i.currentSrc).length]);
  expect(plate).toEqual(['low', 1]);
});

test('hidden startup never draws and entry uses only the selected photograph', async ({ page }) => {
  await page.addInitScript(instrument, { held: true });
  await page.goto(route);
  await expect.poll(() => page.evaluate(() => card.links)).toBe(5);
  await page.evaluate(() => { document.documentElement.classList.add('sc-menu-open'); card.ready = true; });
  await still(page);
  expect(await draws(page)).toBe(0);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
  await moving(page);
  await page.locator('.pv-cave').first().focus();
  expect(await page.evaluate(() => card.alive.Texture)).toBe(4); // plate, depth, mask and plants
});

// Hardware-only checks. A missing GPU may skip a test, a broken shader may not.
const gpuOptions = { channel: 'chromium', args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [] };
async function withCard(type, baseURL, run, options = {}) {
  // Linux WebKit can report a generic renderer for software GL.
  if (type !== chromium && process.platform === 'linux' || !existsSync(type.executablePath())) return false;
  const browser = await type.launch(type === chromium ? gpuOptions : {});
  try {
    const ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', deviceScaleFactor: 1, ...options });
    try {
      await local(ctx);
      const page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const gpu = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
        if (!gl) return '';
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return renderer;
      });
      if (!gpu || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return false;
      await page.addInitScript(() => {
        // Time each complete synchronous link-status + uniform lookup task.
        const proto = WebGL2RenderingContext.prototype, starts = new Map();
        window.times = [];
        for (const name of ['getProgramParameter', 'getUniformLocation']) {
          const original = proto[name];
          proto[name] = function (p, k) {
            if (k === this.LINK_STATUS) starts.set(p, performance.now());
            const value = original.call(this, p, k);
            if (starts.has(p)) times[[...starts.keys()].indexOf(p)] = performance.now() - starts.get(p);
            return value;
          };
        }
      });
      await run(page, gpu);
      expect(errors).toEqual([]);
      return true;
    } finally { await ctx.close(); }
  } finally { await browser.close(); }
}

async function live(page, width, height, path = route) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
  const timing = await page.evaluate(() => window.times);
  expect(timing).toHaveLength(5);
  expect(Math.max(...timing), 'synchronous program setup in ms').toBeLessThan(50);
  return timing;
}

// Use every background pixel in every line box, including the spaces between glyphs.
// Hide only the ink. Removing the heading itself would also remove its shade.
async function contrast(page, well = false) {
  const block = well ? '.pv-blessing' : '.pv-head';
  const selector = well ? '.pv-invitation,.pv-verse-text,cite,.pv-bless-btn' : 'h1,.kicker';
  const head = page.locator(block);
  await head.scrollIntoViewIfNeeded();
  const lines = await head.evaluate((h, selector) => {
    const origin = h.getBoundingClientRect();
    return [...h.querySelectorAll(selector)].filter(e => e.offsetWidth).flatMap(e => {
      const s = getComputedStyle(e), range = document.createRange();
      range.selectNodeContents(e);
      const large = parseFloat(s.fontSize) >= (parseFloat(s.fontWeight) >= 700 ? 18.67 : 24);
      return [...range.getClientRects()].map(b => ({
        tag: e.tagName, ink: s.color.match(/[\d.]+/g).map(Number), min: large ? 3 : 4.5,
        x: Math.round(b.x - origin.x), y: Math.round(b.y - origin.y), w: Math.floor(b.width), h: Math.floor(b.height)
      }));
    });
  }, selector);
  expect(lines.length).toBeGreaterThan(0);
  const style = await page.addStyleTag({ content: block + ' :is(' + selector + '){color:transparent!important;text-shadow:none!important}' });
  try {
    const results = [];
    for (let i = 0; i < (well ? 1 : 3); i++) {
      const png = (await head.screenshot({ scale: 'css' })).toString('base64');
      const samples = await page.evaluate(async ({ png, lines }) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + png;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width; canvas.height = image.height;
        const g = canvas.getContext('2d', { willReadFrequently: true });
        g.drawImage(image, 0, 0);
        const linear = n => (n /= 255) <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
        const light = (r, g, b) => .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
        return lines.map(line => {
          const ink = light(...line.ink), pixels = g.getImageData(line.x, line.y, line.w, line.h).data;
          let ratio = 21;
          for (let k = 0; k < pixels.length; k += 4) {
            const ground = light(pixels[k], pixels[k + 1], pixels[k + 2]);
            ratio = Math.min(ratio, (Math.max(ink, ground) + .05) / (Math.min(ink, ground) + .05));
          }
          return { tag: line.tag, min: line.min, ratio };
        });
      }, { png, lines });
      for (const sample of samples) expect(sample.ratio, sample.tag).toBeGreaterThanOrEqual(sample.min);
      results.push(...samples);
      if (!well) await page.waitForTimeout(300);
    }
    if (!well) expect(new Set(results.map(r => r.tag))).toEqual(new Set(['H1', 'SPAN']));
    return Math.min(...results.map(r => r.ratio));
  } finally { await style.evaluate(s => s.remove()); }
}

test('title contrast over the moving mountain in every published language', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'one run includes both device sizes');
  test.setTimeout(120000);
  const ran = await withCard(chromium, baseURL, async page => {
    for (const path of paths) for (const [width, height] of [[320, 568], [1366, 768]]) {
      await live(page, width, height, path);
      for (const scale of [100, 200]) {
        await page.evaluate(n => { document.documentElement.style.fontSize = n + '%'; }, scale);
        await page.evaluate(() => document.fonts.ready);
        const ratio = await contrast(page);
        if (process.env.MOUNTAIN_REVIEW) console.log('contrast', path, width, scale, ratio.toFixed(2));
        info.annotations.push({ type: 'minimum contrast', description: [path, width, scale, ratio.toFixed(2)].join(' ') });
      }
    }
  });
  test.skip(!ran, 'hardware WebGL2 unavailable');
});

async function sample(page, bytes) {
  return page.evaluate(async blob => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + blob; await img.decode();
    const c = document.createElement('canvas'); c.width = 72; c.height = 54;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    return [...g.getImageData(0, 0, c.width, c.height).data].filter((_, i) => i % 4 !== 3);
  }, bytes.toString('base64'));
}
const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

// Read the composited page. A decoded photo or a successful GPU read alone can
// still be hidden by the wrapper, a later layer or a portrait-only CSS rule.
async function slope(page) {
  const r = await page.locator('.pv-art').boundingBox();
  const clip = { x: Math.round(r.width * .3), y: Math.round(r.y + r.height * .48),
    width: Math.round(r.width * .4), height: Math.round(r.height * .35) };
  return sample(page, await page.screenshot({ clip, scale: 'css' }));
}

for (const resource of ['plate', 'rim', 'script']) {
  test('warm opening with a late ' + resource + ' keeps the links usable and still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (resource === 'script') await page.route('**/prayer-scene.js*', r => r.abort());
    else await page.addInitScript(selector => {
      const decode = HTMLImageElement.prototype.decode;
      const ready = new Promise(resolve => { window.releaseLayer = resolve; });
      HTMLImageElement.prototype.decode = function () {
        return this.matches(selector) ? ready.then(() => decode.call(this)) : decode.call(this);
      };
    }, resource === 'rim' ? '.pv-still-rim img' : '.pv-plate');
    for (const [width, height, path] of [[390, 844, route], [1366, 768, paths.at(-1)]]) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const geometry = () => page.locator('.pv-head, .pv-cave:visible, .pv-blessing, .pv-caption')
        .evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()));
      const before = await geometry();
      await expect(page.locator('.pv-head h1')).toBeInViewport();
      await expect(page.locator('.pv-art')).toBeVisible();
      await expect(page.locator('.pv-plate')).toHaveCSS('opacity', '0');
      const first = await page.locator('.pv-picture').evaluate(p => getComputedStyle(p).backgroundImage);
      expect(first).toContain('valley-first-' + (width === 390 ? 'tall' : 'wide') + '.avif');
      const ground = await slope(page);
      const red = ground.filter((_, i) => i % 3 === 0).sort((a, b) => a - b);
      expect(red[Math.floor(red.length * .95)] - red[Math.floor(red.length * .05)], 'visible mountain detail').toBeGreaterThan(40);
      const healing = page.locator('[data-tall="T03"]');
      await healing.click({ trial: true });
      if (resource === 'script') {
        const url = await healing.evaluate(el => el.href);
        await healing.click();
        await expect(page).toHaveURL(url);
      } else {
        await page.evaluate(() => releaseLayer());
        await expect(page.locator('.pv-plate')).toHaveCSS('opacity', '1');
        expect(await geometry()).toEqual(before);
        expect(difference(ground, await slope(page)), 'same crop and tones as the sharp picture').toBeLessThan(13);
      }
    }
  });
}

for (const motion of ['reduce', 'no-preference']) {
  test('only a completed prayer announces the localized verse ' + motion, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(instrument, { replay: true });
    for (const path of paths) {
      await page.goto(path);
      await page.evaluate(prayerCompleted, false);
      const status = page.locator('.pv-announcement').and(page.getByRole('status'));
      await expect(status).toHaveAttribute('aria-live', 'polite');
      await expect(status).toBeEmpty();
      await status.evaluate(el => {
        window.spoken = [];
        new MutationObserver(() => { if (el.textContent) spoken.push(el.textContent); })
          .observe(el, { childList: true, subtree: true, characterData: true });
      });
      await page.evaluate(prayerCompleted, true);
      const verse = await page.locator('.pv-verse').textContent();
      if (motion !== 'reduce') {
        await page.waitForFunction(() => card.step && card.queries.length === 9);
        await page.evaluate(() => { card.step(500); card.step(8000); });
        expect(await page.evaluate(() => window.__VALLEY_STATE__.blessing)).toBe(1);
        await expect(status).toBeEmpty();
        await page.evaluate(() => card.step(11000));
        const again = page.locator('.pv-bless-btn');
        await expect(again).toHaveAccessibleName(path === route ? 'Receive the blessing again' : 'نَلِ البركة من جديد');
        await again.focus();
        await page.keyboard.press('Space');
        await expect(again).toBeFocused();
        await expect(status).toBeEmpty();
        await page.evaluate(() => { card.step(12000); card.step(22001); });
        await expect(again).toBeFocused();
      }
      await expect(status).toHaveText(verse);
      expect(await page.evaluate(() => spoken)).toEqual(motion === 'reduce' ? [verse] : [verse, verse]);
    }
  });
}

test('the moving scene in Firefox and WebKit agrees with Chromium on a phone and a laptop', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'one run includes both device sizes');
  test.setTimeout(150000);
  const reference = {}, review = process.env.MOUNTAIN_REVIEW;
  for (const type of [chromium, firefox, webkit]) {
    const ran = await withCard(type, baseURL, async (page, gpu) => {
      for (const [width, height] of [[390, 844], [1366, 768]]) {
        const timing = await live(page, width, height);
        const prefix = type.name() + '-' + width;
        const first = Date.now();
        const frames = [];
        for (let i = 0; i < 6; i++) {
          if (i === 1) await expect(page.locator('.pv-bless-btn')).toBeHidden();
          await page.waitForTimeout(Math.max(0, first + 810 * i - Date.now()));
          const bytes = await page.screenshot({ path: review ? join(review, prefix + '-frame-' + i + '.png') : undefined });
          frames.push(await sample(page, bytes));
        }
        const state = await page.evaluate(() => window.__VALLEY_STATE__);
        expect(state.live && state.litCaves > 0 && state.monkCount > 0).toBe(true);
        expect(difference(frames[2], frames[5]), prefix + ' motion').toBeGreaterThan(.15);
        if (width === 390) {
          const visible = await slope(page);
          const hide = await page.addStyleTag({ content: '.pv-art { visibility:hidden!important }' });
          const blank = await slope(page);
          await hide.evaluate(el => el.remove());
          expect(difference(visible, blank), prefix + ' composited landscape').toBeGreaterThan(20);
        }
        if (type === chromium) reference[width] = frames[0];
        const differenceFromChrome = difference(frames[0], reference[width]);
        expect(differenceFromChrome, prefix + ' mean RGB difference').toBeLessThan(18);
        const evidence = { prefix, gpu, timing, differenceFromChrome };
        info.annotations.push({ type: 'render', description: JSON.stringify(evidence) });
        if (review) console.log(evidence);
      }
      await live(page, 320, 568, paths.at(-1));
      await page.addStyleTag({ content: 'html{font-size:200%!important}*{transition:none!important}' });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(measure, false), type.name()).toEqual({ width: 320, scale: 32, problems: [] });
    });
    if (!ran) info.annotations.push({ type: 'unavailable', description: type.name() });
    test.skip(!ran && type === chromium, 'hardware Chromium unavailable');
  }
});

for (const path of paths) {
  test('visible second choice wins during rotation and Back clears the trip ' + path, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // A rotation and the second tap both happen before the navigation
    // deadline. Keep that interval independent of the automation host's load:
    // the deadline comes right after the second tap, unless the page has cleared it.
    await page.addInitScript(() => {
      const schedule = window.setTimeout, clear = window.clearTimeout, held = new Map();
      let taps = 0;
      window.setTimeout = (fn, ms, ...args) => {
        if (fn.name !== 'travel') return schedule(fn, ms, ...args);
        const id = schedule(() => {});
        held.set(id, fn);
        return id;
      };
      window.clearTimeout = id => { held.delete(id); clear(id); };
      window.addEventListener('click', () => { if (++taps > 1) schedule(() => held.forEach(fn => fn())); });
    });
    await running(page, path);
    const [first, second] = await page.locator('.pv-cave').evaluateAll(as => as.slice(0, 2).map(a => a.href));
    const visits = [];
    page.on('request', r => { if (r.isNavigationRequest()) visits.push(r.url()); });
    let resume, deliver;
    const slowMask = new Promise(r => { resume = r; }), slowPage = new Promise(r => { deliver = r; });
    await page.route('**/valley-wide-mask.webp', async r => { await slowMask; await r.continue(); }, { times: 1 });
    await page.route(second, async r => { await slowPage; await r.continue(); });
    try {
      const mask = page.waitForRequest('**/valley-wide-mask.webp');
      await page.locator('.pv-cave').first().click({ noWaitAfter: true });
      await page.setViewportSize({ width: 844, height: 390 });
      await mask;
      const choice = page.locator('.pv-cave').nth(1);
      await expect(choice).toBeVisible();
      await choice.scrollIntoViewIfNeeded();
      const box = await choice.boundingBox();
      if (path.includes('/ar')) await choice.evaluate(a => a.addEventListener('click', () => {
        setTimeout(() => document.querySelector('.pv-canvas')?.dispatchEvent(new Event('webglcontextlost')), 30);
      }));
      const method = await page.evaluate(() => navigator.maxTouchPoints) ? page.touchscreen : page.mouse;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (method === page.mouse) await method.click(x, y);
      else await method.tap(x, y);
      await expect.poll(() => visits).toEqual([second]);
      await page.waitForTimeout(300);
      expect(visits).not.toContain(first);
      deliver();
      await page.waitForURL(second);
    } finally { resume(); deliver(); }
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(path + '$'));
    await expect(page.locator('.pv-cave').nth(1)).toBeVisible();
    await expect(page.locator('.pv-stage')).not.toHaveClass(/is-entering/);
    expect(visits).not.toContain(first);
  });
  test('hidden links cannot steal a visit and keyboard activation survives Back ' + path, async ({ page }) => {
    await page.addInitScript(holdVisit);
    await running(page, path);
    const links = page.locator('.pv-cave'), a = links.first(), b = links.nth(1);
    const x = await b.boundingBox(), first = await a.evaluate(a => a.href);
    await a.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.pv-stage')).toHaveClass(/is-entering/);
    await page.locator('.pv-passage').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)).then(() => true));
    expect(await page.evaluate(r => document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.className, x)).toBe('pv-passage');
    await page.mouse.click(x.x + x.width / 2, x.y + x.height / 2);
    await page.evaluate(() => window.releaseVisit());
    await page.waitForURL(first, { timeout: 3000 });
    await page.goBack();
    await expect(b).toBeVisible();
    const second = await b.evaluate(a => a.href);
    await b.press('Enter');
    await page.evaluate(() => window.releaseVisit?.());
    await page.waitForURL(second, { timeout: 3000 });
  });
}

for (const asset of ['plate', 'rim']) {
  test('hold the frame only until the replacement ' + asset + ' fails, then keep the last complete pair', async ({ page }) => {
    await page.addInitScript(instrument);
    for (const [from, to, old, next] of [[390, 844, 'tall', 'wide'], [844, 390, 'wide', 'tall']]) {
      await page.setViewportSize({ width: from, height: to });
      await page.goto(route);
      await expect(page.locator('.pv-stage')).toHaveClass(/is-live/);
      const source = '**/valley-' + next + (asset === 'rim' ? '-rim' : '') + '.webp';
      let resume;
      const held = new Promise(r => { resume = r; });
      const ready = page.waitForRequest(source);
      await page.route(source, async r => { await held; await r.abort(); }, { times: 1 });
      const read = () => page.evaluate(() => [...document.querySelectorAll('.pv-picture img,.pv-still-rim img')].map(i =>
        i.naturalWidth && i.offsetWidth && i.currentSrc.split('/').at(-1)));
      const pair = ['valley-' + old + '.webp', 'valley-' + old + '-rim.webp'];
      try {
        await page.setViewportSize({ width: to, height: from });
        await ready;
        await still(page);
        expect(await read()).toEqual(pair);
        await expect(page.locator('.pv-stage')).toHaveClass(/is-held/);
        await expect(page.locator('.pv-canvas')).toHaveCSS('opacity', '1');
        const failed = page.waitForEvent('requestfailed', r => r.url().endsWith(source.slice(3)));
        resume(); await failed;
        await still(page);
        expect(await read()).toEqual(pair);
        await expect(page.locator('.pv-stage')).not.toHaveClass(/is-held|is-live/);
        await expect(page.locator('.pv-canvas')).toHaveCount(0);
        expect(await page.evaluate(() => [card.lost, ...Object.values(card.alive).filter(Boolean)])).toEqual([1]);
        await expect(page.locator('.pv-caves')).toHaveCSS('position', 'static');
        const doors = await page.evaluate(doorways, projection(from, to));
        const missed = await page.evaluate(({ doors, old }) => {
          const top = document.querySelector('.topbar').getBoundingClientRect().bottom;
          return doors.filter(d => d.href).filter(d => {
            const el = document.querySelector('[data-' + old + '="' + d.id + '"] i');
            const b = el.getBoundingClientRect();
            return b.top < top - .25 || d.points.some(([x, y]) => x < b.left || x > b.right || y < b.top || y > b.bottom);
          }).map(d => d.id);
        }, { doors, old });
        expect(missed).toEqual([]);
        await page.setViewportSize({ width: from, height: to });
        await expect(page.locator('.pv-stage')).not.toHaveClass(/is-waiting/);
        expect(await read()).toEqual(pair);
        await page.setViewportSize({ width: to, height: from });
        await expect.poll(read).toEqual(['valley-' + next + '.webp', 'valley-' + next + '-rim.webp']);
        await still(page);
      } finally { resume(); }
    }
  });
}

// Compare the actual photographed area with and without the painted figure.
// A transparent img can have a correct box, natural size and accessible name.
async function visibleSaint(page) {
  const saint = page.locator('.pv-still-saint');
  await saint.evaluate(img => img.decode());
  const clip = await saint.boundingBox();
  clip.height *= .56; // The lower robe lies behind the ring.
  const visible = await sample(page, await page.screenshot({ clip }));
  const hidden = await sample(page, await page.screenshot({ clip, style: '.pv-still-saint{opacity:0!important}' }));
  expect(difference(visible, hidden), 'painted head and shoulders').toBeGreaterThan(5);
}

// Sample the actual pixels of the first walker, his doorway and the blessing.
// Step only the scene clock. The browser still decodes, links and draws normally.
function watchPainting() {
  const frame = window.requestAnimationFrame;
  const phone = innerWidth === 390;
  const area = phone ? [310, 374, 80, 105] : [950, 524, 260, 158];
  let tick, time = 100, layers;
  window.requestAnimationFrame = fn => fn.name === 'loop' ? (tick = fn, 999999) : frame(fn);
  const read = (gl, x, y, w, h) => {
    const data = new Uint8Array(w * h * 4);
    // The plate is bottom-aligned on the computer and 86% on the phone.
    // Keep the same source-pixel crops as the artwork gains headroom.
    y += Math.round((gl.drawingBufferHeight - (phone ? 590 : 707)) * (phone ? .86 : 1));
    gl.readPixels(x, gl.drawingBufferHeight - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data;
  };
  const proto = WebGL2RenderingContext.prototype;
  for (const [method, name] of [['drawArrays', 'path'], ['drawArraysInstanced', 'shadow'], ['drawElementsInstanced', 'monk']]) {
    const original = proto[method];
    proto[method] = function (...args) {
      original.apply(this, args);
      if (!layers || layers[name] || layers.monk) return;
      layers[name] = read(this, ...area);
    };
  }
  function change(a, b, threshold) {
    let n = 0;
    if (a && b) for (let i = 0; i < a.length; i += 4) {
      if (a[i] + a[i + 1] + a[i + 2] - b[i] - b[i + 1] - b[i + 2] > threshold) n++;
    }
    return n;
  }
  let unlit;
  function step(ms, inspect = false) {
    const end = time + ms;
    do {
      time = Math.min(time + 25, end);
      layers = inspect && time === end ? {} : null;
      tick(time);
    } while (time < end);
    const gl = document.querySelector('.pv-canvas').getContext('webgl2');
    const data = {};
    if (layers) {
      const { path, shadow = path, monk } = layers;
      data.shadow = change(path, shadow, 36);
      let count = 0, x = 0, low = area[3];
      if (monk) for (let i = 0; i < monk.length; i += 4) {
        if (Math.abs(shadow[i] - monk[i]) < 6) continue;
        x += i / 4 % area[2];
        low = Math.min(low, Math.floor(i / (4 * area[2])));
        count++;
      }
      Object.assign(data, { robe: count, x: x / count, low });
      if (phone) return { ...data, samples: gl.getParameter(gl.SAMPLES) };
      const cave = read(gl, 1134, 558, 66, 80);
      unlit ??= cave;
      data.lamp = change(cave, unlit, 145);
    }
    const hand = read(gl, 503, 546, 52, 112);
    let n = 0, y = 0;
    for (let i = 0; i < hand.length; i += 4) {
      if (hand[i] > 124 && hand[i + 1] > 64 && hand[i] - hand[i + 2] > 65) {
        n++;
        y += Math.floor(i / (4 * 52));
      }
    }
    const dots = [];
    for (let i = 0; i < hand.length; i += 4) {
      const [r, g, b] = hand.subarray(i, i + 3);
      if (Math.max(g, b) - r > 70) dots.push([i / 4 % 52, Math.floor(i / 208), g, b]);
    }
    const mean = axis => dots.reduce((sum, p) => sum + p[axis], 0) / dots.length;
    const wrist = { x: mean(0), y: mean(1), green: mean(2), blue: mean(3), size: dots.length };
    wrist.radius = Math.max(...dots.map(([x, y]) => Math.hypot(x - wrist.x, y - wrist.y)));
    return { ...data, hand: y / n, wrist };
  }
  Object.defineProperty(window, 'advancePainting', { get: () => tick && step });
}

test('the GPU paints a walking monk, contact shadow, rising hand and lamplight', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'sample both projections once');
  test.setTimeout(90000);
  const ran = await withCard(chromium, baseURL, async page => {
    await page.addInitScript(watchPainting);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(route);
    await page.waitForFunction(() => !!window.advancePainting, null, { timeout: 12000 });
    const inspect = ms => page.evaluate(delta => window.advancePainting(delta, true), ms);
    const start = await inspect(0);
    await page.evaluate(() => window.advancePainting(2800));
    const approach = await inspect(100), bow = await inspect(2200), hood = await inspect(1375);
    const inside = await inspect(900);
    await page.evaluate(() => window.advancePainting(1600));
    const lit = await inspect(1625);
    if (process.env.MOUNTAIN_REVIEW) console.log({ start, approach, bow, hood, inside, lit });
    expect.soft(start.shadow, 'pixels darkened by the contact shadow').toBeGreaterThan(200);
    expect.soft(start.robe, 'pixels of solid robe against the path').toBeGreaterThan(900);
    expect.soft(approach.x - start.x, 'walks toward his cave').toBeGreaterThan(60);
    expect.soft(bow.robe, 'still solid when he stops at the door').toBeGreaterThan(850);
    expect.soft(hood.x - bow.x, 'the monk steps sideways into the passage').toBeGreaterThan(14);
    expect.soft(hood.low - bow.low, 'the upper robe approaches the lintel').toBeLessThan(18);
    expect.soft(hood.robe, 'hood still visible').toBeGreaterThan(100);
    expect.soft(inside.robe, 'the monk has entered').toBeLessThan(50);
    expect.soft(lit.lamp, 'first doorway warms after the monk enters').toBeGreaterThan(32);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route);
    await page.waitForFunction(() => !!window.advancePainting, null, { timeout: 12000 });
    const phone = await inspect(0), later = await inspect(900);
    if (process.env.MOUNTAIN_REVIEW) console.log({ phone, later });
    expect(phone.robe, 'solid robe on the phone path').toBeGreaterThan(65);
    expect(phone.x - later.x, 'phone walker moves left towards the door').toBeGreaterThan(5);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(route);
    await page.evaluate(prayerCompleted, 'seen');
    await page.waitForFunction(() => !!window.advancePainting && !document.querySelector('.pv-bless-btn').hidden);
    await inspect(0);
    await page.locator('.pv-bless-btn').click();
    await inspect(0);
    const hand = [(await inspect(7000)).hand];
    for (let i = 0; i < 14; i++) {
      hand.push(...await page.evaluate(() => Array.from({ length: 4 }, () => window.advancePainting(50).hand)));
    }
    if (process.env.MOUNTAIN_REVIEW) console.log({ hand: hand.map(Math.round) });
    expect.soft(hand[22] - hand[0], 'raised hand in pixels').toBeGreaterThan(42);
    expect.soft(Math.abs(hand.at(-1) - hand[0]), 'hand returns to lap').toBeLessThan(8);
    const jumps = hand.slice(1).map((y, i) => Math.abs(y - hand[i]));
    expect.soft(Math.max(...jumps), 'largest step in 50 ms').toBeLessThan(12);
  });
  test.skip(!ran, 'hardware Chromium unavailable');
});

test('each extra lamp names its doorway on focus, hover and press', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto(route);
    const group = page.locator(width === 390 ? '.pv-wide-only' : '.pv-flow-only');
    await expect(group).toHaveCount(width === 390 ? 6 : 5);
    // The dark plate behind a name belongs to the picture, not to the list below it.
    expect(await group.locator('span').evaluateAll(names => names.filter(e => {
      const plate = getComputedStyle(e, '::before');
      return plate.content !== 'none' && plate.backgroundColor !== 'rgba(0, 0, 0, 0)';
    }).map(e => e.textContent))).toEqual([]);
    // A name that stands in the picture is not written a second time.
    for (const a of await page.locator(width === 390 ? '.pv-cave:not(.pv-wide-only)' : '.pv-cave:not(.pv-flow-only)').all()) {
      await a.focus();
      const [words, size] = await a.locator('i').evaluate(e => { const plate = getComputedStyle(e, '::after'); return [plate.content, parseFloat(plate.height) + parseFloat(plate.paddingTop) || 0]; });
      expect(['none', '""'], await a.textContent()).toContain(words);
      expect(size, await a.textContent()).toBe(0);
    }
    for (const a of await group.all()) {
      const name = (await a.locator('span').textContent()).trim(), door = a.locator('i');
      const label = () => door.evaluate(e => getComputedStyle(e, '::after').content);
      await a.focus();
      expect(await label(), 'focus ' + name).toBe(JSON.stringify(name));
      await a.evaluate(e => e.blur());
      await door.hover();
      expect(await label(), 'hover ' + name).toBe(JSON.stringify(name));
      await page.mouse.down();
      expect(await label(), 'press ' + name).toBe(JSON.stringify(name));
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await a.evaluate(e => e.blur());
      await expect(page).toHaveURL(route);
    }
  }
});

// The shared frame is made for ivory paper: dark brown. On the dark band of the mountain it could not be seen (2.6 to 1).
test('the golden thread above the next title stays clear of the words under the mountain', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const [thread, words] = await page.evaluate(() => {
      const title = document.querySelector('#find-a-prayer > h2'), bead = getComputedStyle(title, '::after'), range = document.createRange();
      range.selectNodeContents(document.querySelector('.pv-caption'));
      const top = title.getBoundingClientRect().top + parseFloat(bead.top);
      return [bead.backgroundImage === 'none' && bead.boxShadow === 'none' ? null : top, Math.max(...[...range.getClientRects()].map(r => r.bottom))];
    });
    if (thread !== null) expect(thread - words, width + 'x' + height).toBeGreaterThan(8);
  }
});

test('the frame of the keyboard focus is bright on the dark mountain', async ({ page }) => {
  for (const [width, height] of [[390, 844], [640, 360], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto(route);
    await page.locator('.pv-bless-btn').evaluate(button => { button.hidden = false; });
    await page.keyboard.press('Tab'); // From here on the browser shows where the keyboard stands.
    for (const name of ['.pv-head .share-trigger', '.pv-cave', '.pv-bless-btn']) {
      const thing = page.locator(name).first();
      await thing.focus();
      const contrast = await thing.evaluate(e => {
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(e);
        const light = colour => colour.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
        if (!e.matches(':focus-visible') || outlineStyle === 'none' || parseFloat(outlineWidth) < 2) return 0;
        return (light(outlineColor.match(/[\d.]+/g).slice(0, 3).map(Number)) + .05) / (light([23, 22, 28]) + .05);
      });
      expect(contrast, `${name} at ${width}`).toBeGreaterThan(4.5);
    }
  }
});

test('each cave points to its own prayer in the selected language', async ({ page }) => {
  const intentions = [
    ['For the sick', 'المرضى', 'the-sick'], ['Healing', 'الشفاء', 'healing'], ['Anxiety', 'القلق', 'anxiety'],
    ['Depression', 'الاكتئاب', 'depression'], ['Family', 'العائلة', 'family'], ['A miracle', 'عجيبة', 'a-miracle'],
    ['Students', 'الطلاب', 'students'], ['Pregnancy', 'الحمل', 'pregnancy'], ['Addiction', 'الإدمان', 'addiction']
  ];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const prefix of prefixes) for (const [width, height] of archSizes) {
    await page.setViewportSize({ width, height });
    await page.goto(prefix + route);
    const names = [...intentions.map(([en, ar, slug]) => [en, ar, 'saint-charbel-prayer-for-' + slug]),
      ['Novena', 'النوفينا', prefix ? 'novena' : 'saint-charbel-novena'],
      ['Chaplet', 'المسبحة', 'saint-charbel-chaplet'], ['Litany', 'الليتانية', 'litany-of-saint-charbel']];
    const actual = await page.locator('.pv-cave').evaluateAll(as => as.map(a => [a.textContent.trim(), new URL(a.href).pathname]));
    expect(actual).toEqual(names.map(([en, ar, slug]) => [prefix ? ar : en, prefix + '/' + slug]));
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(page.locator('.share-trigger')).toBeFocused();
    for (const [en, ar, slug] of names) {
      await page.keyboard.press('Tab');
      const link = page.locator('.pv-caves').getByRole('link', { name: prefix ? ar : en, exact: true });
      await expect(link).toBeFocused();
      expect(new URL(await link.evaluate(a => a.href)).pathname).toBe(prefix + '/' + slug);
    }
    await page.keyboard.press('Tab');
    await expect(page.locator('.pv-bless-btn')).toBeHidden();
    await expect(page.locator('.pv-caves')).not.toContainText('Amen');
  }
});

test('modified clicks leave the browser in charge', async ({ page }) => {
  await running(page);
  const prevented = await page.locator('.pv-cave').first().evaluate(link =>
    ['metaKey', 'ctrlKey', 'altKey', 'shiftKey'].map(modifier => {
      let intercepted;
      window.addEventListener('click', e => {
        intercepted = e.defaultPrevented;
        e.preventDefault(); // Suppress the actual new tab only after the scene saw the click.
      }, { once: true });
      link.dispatchEvent(new MouseEvent('click', { [modifier]: true, bubbles: true, cancelable: true }));
      return intercepted;
    }));
  expect(prevented).toEqual([false, false, false, false]);
  await expect(page.locator('.pv-stage')).not.toHaveClass(/is-entering/);
});

for (const outcome of ['stop', '204', 'aborted', 'slow']) {
  test('after handover the controls recover without cancelling a ' + outcome + ' visit', async ({ page }) => {
    await running(page);
    const first = page.locator('.pv-cave').first();
    const dest = await first.evaluate(a => a.href);
    let release;
    const wait = new Promise(r => { release = r; });
    await page.route(dest, async r => {
      if (outcome === '204') return r.fulfill({ status: 204, body: '' });
      if (outcome === 'aborted') return r.abort('aborted');
      await wait;
      await r.continue().catch(() => {});
    });
    try {
      // Browser automation waits for a pending document. Observe the original page from inside it.
      let recovered = false;
      await page.exposeFunction('reportReturn', () => { recovered = true; });
      await first.evaluate((el, outcome) => el.addEventListener('click', () => {
        if (outcome === 'stop') setTimeout(() => window.stop(), 850);
        const stage = el.closest('.pv-stage');
        const observer = new MutationObserver(() => {
          if (window.__VALLEY_STATE__.entering) return;
          if (['.pv-head h1', '.pv-head .share-trigger', '.pv-invitation', '.pv-caves'].every(name =>
            stage.querySelector(name).checkVisibility({ opacityProperty: true, visibilityProperty: true }))) {
            observer.disconnect();
            window.reportReturn();
          }
        });
        observer.observe(stage, { attributes: true });
      }, { once: true }), outcome);
      const request = page.waitForRequest(dest);
      await first.click();
      expect(await page.evaluate(() => window.__VALLEY_STATE__.entering)).toBe(true);
      await request;
      await expect.poll(() => recovered, { timeout: 3800, intervals: [200] }).toBe(true);
      if (outcome === 'slow') {
        release();
        await page.waitForURL(dest, { waitUntil: 'commit' });
      } else {
        await page.locator('.pv-cave').nth(1).click();
        await page.waitForURL(/for-healing$/, { waitUntil: 'commit' });
      }
    } finally { release(); }
  });
}

for (const type of [chromium, firefox, webkit]) {
  test(type.name() + ' keeps the last choice across the first live frame and Back', async ({ baseURL }, info) => {
    test.skip(info.project.name !== 'laptop', 'one run covers all sizes');
    test.setTimeout(90000);
    const ran = await withCard(type, baseURL, async page => {
      // Hold the already decoded mask so a browser that cancels outstanding
      // resource loads on navigation can also exercise the same race.
      let taps;
      await page.exposeFunction('recordChoice', (...args) => taps.push(args));
      await page.addInitScript(() => {
        const bitmap = window.createImageBitmap;
        window.createImageBitmap = async (...args) => {
          const image = await bitmap(...args);
          if (args[0].currentSrc.endsWith('-mask.webp')) await new Promise(resolve => { window.releaseMask = resolve; });
          return image;
        };
        document.addEventListener('click', e => {
          const link = e.target.closest('.pv-cave');
          if (!link) return;
          window.recordChoice(link.dataset.wide, e.isTrusted, window.__VALLEY_STATE__.live);
          setTimeout(window.releaseMask, 35);
        }, true);
      });
      for (const path of paths) for (const [width, height] of [[390, 844], [768, 1024], [1366, 768]]) {
        await test.step(path + ' at ' + width, async () => {
          await page.goto('about:blank');
          taps = [];
          let releaseDocument;
          const slow = new Promise(r => { releaseDocument = r; });
          try {
            await page.setViewportSize({ width, height });
            await page.goto(path);
            await page.waitForFunction(() => !!window.releaseMask);
            const [first, second] = await page.locator('.pv-cave').evaluateAll(async links => {
              await document.fonts.ready;
              links[0].scrollIntoView({ behavior: 'instant', block: 'center' });
              return links.slice(0, 2).map(a => {
                const b = a.getBoundingClientRect();
                return { x: b.x + b.width / 2, y: b.y + b.height / 2, url: a.href };
              });
            });
            await page.route(first.url, async r => { await slow; await r.continue().catch(() => {}); }, { times: 1 });
            const visit = page.waitForRequest(first.url);
            const tap = page.touchscreen.tap(first.x, first.y);
            await visit;
            await page.waitForTimeout(420);
            const next = page.touchscreen.tap(second.x, second.y);
            await page.waitForTimeout(300); // First response arrives after the second choice.
            releaseDocument();
            await Promise.all([tap, next]);
            await page.waitForURL(second.url, { timeout: 3500 });
            expect(taps).toEqual([['W01', true, false], ['W02', true, true]]);
            await page.goBack();
            await expect(page).toHaveURL(baseURL + path);
            await expect(page.locator('.pv-cave').first()).toBeVisible();
            await expect(page.locator('.pv-stage')).not.toHaveClass(/is-entering/);
          } finally { releaseDocument(); }
        });
      }
    }, { hasTouch: true });
    test.skip(!ran, 'hardware WebGL unavailable');
  });
}

test.describe('a held touch keeps its prayer', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const lang of languages) for (const change of ['valley-tall', 'charbel-resting', 'valley-tall-rim', 'rotation', 'text', 'arrival', 'context loss', 'late script with missing saint']) {
    test(lang + ' through ' + change, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Split native touch input uses CDP');
      const target = change === 'charbel-resting' || change === 'rotation' ? 'T11' : 'T09';
      const script = change === 'late script with missing saint';
      const late = change.includes('-') || change === 'arrival';
      const arabic = lang === 'ar';
      const name = target === 'T09' ? (arabic ? 'العائلة' : 'Family') : (arabic ? 'عجيبة' : 'A miracle');
      const href = (arabic ? '/ar' : '') + '/saint-charbel-prayer-for-' + (target === 'T09' ? 'family' : 'a-miracle');
      const heading = readFileSync(file(href.slice(1) + '.html'), 'utf8').match(/<h1[^>]*>([^<]+)/)[1];
      const cdp = await page.context().newCDPSession(page);
      const photo = '**/' + (change === 'arrival' ? 'valley-tall' : change) + '.webp';
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      if (script) {
        await page.route('**/charbel-resting.webp', r => r.abort());
        await page.route('**/prayer-scene.js*', async r => { await gate; await r.continue(); });
      }
      if (late) await page.route(photo, async r => {
        await gate;
        await (change === 'arrival' ? r.continue() : r.abort());
      });
      if (change === 'context loss') await page.addInitScript(instrument);
      else if (change === 'charbel-resting') { await page.addInitScript(prayerCompleted, 'seen'); await page.emulateMedia({ reducedMotion: 'reduce' }); }
      try {
        await page.goto((arabic ? '/ar' : '') + route, { waitUntil: script ? 'commit' : 'domcontentloaded' });
        if (script) await page.waitForFunction(() => performance.getEntriesByType('paint').length && document.querySelector('.pv-cave'));
        await page.evaluate(() => document.fonts.ready);
        const stage = page.locator('.pv-stage');
        if (change === 'context loss') await expect(stage).toHaveClass(/is-live/);
        else if (!late && !script) await expect(stage).toHaveAttribute('data-frame', 'tall');
        const link = page.locator('[data-tall="' + target + '"]');
        await expect(link).toHaveText(name);
        expect(new URL(await link.evaluate(a => a.href)).pathname).toBe(href);
        // The deferred Share script follows the scene and may still be waiting.
        const boxes = () => page.locator('.pv-cave:visible,.pv-invitation' + (script ? '' : ',.pv-head .share-trigger')).evaluateAll(list =>
          list.map(e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }));
        const before = await boxes(), r = await link.boundingBox();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        if (script) {
          release();
          await page.waitForLoadState('load');
          await page.waitForFunction(() => window.__VALLEY_STATE__);
        } else if (late) {
          const settled = page.waitForEvent(change === 'arrival' ? 'requestfinished' : 'requestfailed', req => req.url().endsWith(photo.slice(3)));
          release();
          await settled;
          if (change === 'arrival') await expect(stage).toHaveAttribute('data-frame', 'tall');
        } else if (change === 'rotation') await page.setViewportSize({ width: 844, height: 390 });
        else if (change === 'text') await page.evaluate(() => document.documentElement.style.fontSize = '200%');
        else await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect.soft(await boxes()).toEqual(before);
        expect.soft(await link.evaluate((a, p) => a.contains(document.elementFromPoint(...p)), [x, y])).toBe(true);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForURL(url => url.pathname !== route && url.pathname !== '/ar' + route, { timeout: 3500 });
        expect(new URL(page.url()).pathname).toBe(href);
        await expect(page.locator('main h1').first()).toHaveText(heading);
      } finally { release(); await cdp.detach(); }
    });
  }
});

test('late Share leaves every fallback link in place under a held press at both text sizes', async ({ page }, info) => {
  const touch = info.project.name === 'phone';
  const cdp = await page.context().newCDPSession(page);
  await page.route('**/prayer-valley.css*', r => r.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    for (const size of [16, 32]) {
      // Set the reader's preference before first paint. A later change would
      // resize the site header in the middle of this Share-only measurement.
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await page.route('**/share.js*', async r => { await gate; await r.continue(); }, { times: 1 });
      try {
        await page.goto(route, { waitUntil: 'commit' });
        const name = page.locator(touch ? '[data-wide=W03]' : '[data-wide=W05]');
        await name.waitFor();
        await expect(page.locator('html')).toHaveCSS('font-size', size + 'px');
        await page.evaluate(() => document.fonts.ready);
        const href = await name.evaluate(a => {
          a.scrollIntoView({ block: 'center', behavior: 'instant' });
          return a.href;
        });
        const rows = () => page.locator('.pv-cave').evaluateAll(links => links.map(a => {
          const r = a.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height];
        }));
        const before = await rows();
        expect(before).toHaveLength(12);
        await expect(page.locator('.pv-head .share-bar')).toHaveCount(0);
        const b = await name.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        else { await page.mouse.move(x, y); await page.mouse.down(); }
        release();
        await page.locator('.pv-head .share-trigger').waitFor();
        const during = await rows();
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.href, [x, y]);
        if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await page.mouse.up();
        expect.soft(during, size + 'px').toEqual(before);
        expect.soft(hit, size + 'px').toBe(href);
        await expect.soft(page).toHaveURL(href);
      } finally { release(); }
    }
  } finally { await cdp.detach(); }
});

test('a missing valley stylesheet keeps the names first, the still blessing in its ring and paper clear', async ({ page }) => {
  await page.addInitScript(instrument);
  await page.route('**/prayer-valley.css*', r => r.abort());
  for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const title = page.locator('.pv-head h1'), names = page.locator('.pv-caves');
    const art = page.locator('.pv-art');
    await expect(title).toBeInViewport({ ratio: 1 });
    await expect(names.locator('a:visible')).toHaveCount(12);
    await expect(page.locator('.pv-still-saint,.pv-canvas')).toHaveCount(0);
    expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth, card.links])).toEqual([width, width, 0]);
    const row = await names.boundingBox();
    expect(row.y + row.height).toBeLessThanOrEqual((await art.boundingBox()).y + 1);
    await page.evaluate(prayerCompleted, true);
    await expect(page.locator('.pv-verse')).toBeVisible();
    await page.locator('.pv-still-saint').evaluate(e => e.decode());
    await art.scrollIntoViewIfNeeded();
    await visibleSaint(page);
    await page.emulateMedia({ media: 'print' });
    await expect(art).toBeHidden();
    await expect(names).toBeHidden();
    await expect(title).toBeVisible();
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(prayerCompleted, false);
    await names.locator('a').last().click();
    await expect(page).toHaveURL(/litany-of-saint-charbel$/);
  }
});

for (const failure of ['missing', 'wrong shape', 'wrong rim', 'missing rim']) {
  test('initial ' + failure + ' keeps the smaller landscape and the finished blessing without a mixed pair', async ({ page }) => {
    await page.addInitScript(instrument);
    for (const [path, width, height, mode, wrong] of [
      [route, 390, 844, 'tall', 'wide'], [paths.at(-1), 1366, 768, 'wide', 'tall']
    ]) {
      await page.goto('about:blank');
      await page.setViewportSize({ width, height });
      const ext = failure.endsWith('rim') ? '-rim.webp' : '.webp';
      const asset = 'valley-' + mode + ext;
      await page.route('**/' + asset, r => failure.startsWith('missing') ? r.abort()
        : r.fulfill({ path: file('media/prayer/valley-' + wrong + ext), contentType: 'image/webp' }));
      await page.goto(path);
      const stage = page.locator('.pv-stage');
      await expect(page.locator('.pv-art')).toBeVisible();
      await expect(page.locator('.pv-picture')).toHaveCSS('background-image', new RegExp('valley-first-' + mode + '.avif'));
      await expect(page.locator('.pv-still-saint,.pv-canvas')).toHaveCount(0);
      await expect(page.locator('.pv-caves')).toHaveCSS('position', 'static');
      await expect(page.locator('.pv-head h1')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.pv-head .share-trigger')).toBeInViewport();
      expect((await page.locator('.pv-head').boundingBox()).y).toBeLessThan(165);
      await expect(page.locator('.pv-cave:visible')).toHaveCount(12);
      await expect(page.locator('.pv-invitation')).toBeVisible();
      await expect(page.locator('.pv-bless-btn')).toBeHidden();
      expect(await page.evaluate(() => [card.links, card.photo || '', card.draws])).toEqual([0, '', 0]);
      await page.evaluate(prayerCompleted, true);
      await expect(page.locator('.pv-verse')).toBeVisible();
      await page.locator('.pv-still-saint').evaluate(e => e.decode());
      await visibleSaint(page);
      await page.evaluate(prayerCompleted, false);
      const link = page.locator('.pv-cave').first();
      const url = await link.evaluate(a => a.href);
      await link.click();
      await expect(page).toHaveURL(url);
    }
  });
}

// Safari loads a photograph once more when it is put into the page, and until then it is empty. With the offline worker running
// this lasted long enough for the card to take nothing: after turning an iPhone the mountain was black.
for (const early of [false, true]) test('the card gets whole photographs when a phone is turned ' + (early ? 'before the scene is ready' : 'and turned back'), async ({ page }) => {
  await page.addInitScript(() => {
    const put = Element.prototype.replaceChildren;
    HTMLPictureElement.prototype.replaceChildren = function (...images) {
      put.apply(this, images);
      for (const img of images) {
        const decode = img.decode.bind(img), whole = new Promise(go => setTimeout(go, 250));
        Object.defineProperty(img, 'complete', { configurable: true, value: false });
        whole.then(() => { delete img.complete; });
        img.decode = () => whole.then(decode);
        // A scene that was waiting for its programs goes on while the photographs are empty.
        window.card.ready = true;
      }
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  const stage = page.locator('.pv-stage'), views = [[844, 390, 'wide'], [390, 844, 'tall'], [844, 390, 'wide']];
  if (early) {
    await page.addInitScript(instrument, { held: true });
    await page.goto(route);
    await expect.poll(() => page.evaluate(() => card.links)).toBe(5);
  } else await running(page);
  for (const [width, height, frame] of views) {
    await page.setViewportSize({ width, height });
    await expect(stage).toHaveAttribute('data-frame', frame);
    await page.locator('.pv-art').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(stage).toHaveClass(/is-live/);
    await moving(page);
    expect(await page.evaluate(() => [card.photo.split('/').pop(), card.events])).toEqual(['valley-' + frame + '.webp', []]);
  }
});
test('the mountain stays in the picture when an iPhone is turned, with the offline worker running', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'starts its own engine');
  test.setTimeout(90000);
  const { defaultBrowserType, ...phone } = devices['iPhone 13'];
  const ran = await withCard(webkit, baseURL, async page => {
    const stage = page.locator('.pv-stage');
    for (const done of [false, true]) {
      const when = done ? 'after a prayer' : 'on arrival', seen = { tall: [], wide: [] };
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto(route);
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await expect(stage).toHaveClass(/is-live/, { timeout: 15000 });
      if (done) {
        // The saint stays after the blessing. The stones in front of him are a photograph of their own.
        await page.evaluate(prayerCompleted, true);
        await expect.poll(() => page.evaluate(() => window.__VALLEY_STATE__.well), { timeout: 25000 }).toBeGreaterThanOrEqual(10);
      }
      for (const frame of ['tall', 'wide', 'tall', 'wide', 'tall']) {
        await page.setViewportSize(frame === 'tall' ? { width: 390, height: 664 } : { width: 750, height: 342 });
        await expect(stage).toHaveAttribute('data-frame', frame);
        const art = page.locator('.pv-art');
        await expect.poll(async () => {
          await art.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
          await page.waitForTimeout(200);
          return art.evaluate(el => el.getBoundingClientRect().bottom - innerHeight);
        }, 'the well is in the window').toBeLessThan(2);
        await expect(stage).toHaveClass(/is-live/, { timeout: 15000 });
        await page.waitForTimeout(700);
        const { x, y, width, height } = await art.boundingBox(), light = {};
        for (const [name, left, top, right, bottom] of [['rock', .3, .45, .9, .75], ['stones', .3, .86, .6, .98]]) {
          const clip = { x: x + width * left, y: y + height * top, width: width * (right - left), height: height * (bottom - top) };
          const pixels = await sample(page, await page.screenshot({ clip }));
          light[name] = Math.round(pixels.reduce((sum, n) => sum + n, 0) / pixels.length);
        }
        seen[frame].push(light);
      }
      info.annotations.push({ type: 'light', description: when + ' ' + JSON.stringify(seen) });
      if (process.env.MOUNTAIN_REVIEW) console.log(when, JSON.stringify(seen));
      // The camera, the lamps and the water move a little. Without its photograph the rock had a fifth of its light.
      for (const [frame, views] of Object.entries(seen)) for (const name of ['rock', 'stones']) {
        const light = views.map(v => v[name]);
        expect(Math.min(...light) / Math.max(...light), when + ', ' + frame + ', light of the ' + name + ': ' + light).toBeGreaterThan(.7);
        expect(Math.min(...light), when + ', ' + frame + ', the ' + name + ' never black: ' + light).toBeGreaterThan(30);
      }
    }
  }, { ...phone, serviceWorkers: 'allow' });
  test.skip(!ran, 'Safari\u2019s engine has no card here');
});

test('a turn goes on when the browser calls a picture ready while it still holds the old photograph', async ({ page }) => {
  // One browser did so for everyone who came back. The new photograph never arrived, and the scene stood still until the next visit.
  await page.addInitScript(() => {
    const picture = HTMLImageElement.prototype, { src } = Object.getOwnPropertyDescriptors(picture), decode = picture.decode, early = new WeakSet();
    Object.defineProperty(picture, 'src', { ...src, set(next) { if (this.hasAttribute('src')) early.add(this); src.set.call(this, next); } });
    picture.decode = function () { return early.has(this) ? Promise.resolve() : decode.call(this); };
  });
  const frames = { tall: { width: 390, height: 844 }, wide: { width: 844, height: 390 } };
  await page.setViewportSize(frames.wide);
  await running(page);
  for (const frame of ['tall', 'wide', 'tall', 'wide']) {
    await page.setViewportSize(frames[frame]);
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', frame);
    await expect.poll(() => page.evaluate(() => card.photo)).toMatch(new RegExp('valley-' + frame + '\\.webp$'));
    await moving(page);
  }
});

for (const kind of ['plate', 'rim', 'depth', 'mask']) {
  test('rotation refuses a wrong-shaped ' + kind, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await running(page);
    const suffix = (kind === 'plate' ? '' : '-' + kind) + '.webp';
    const target = '**/valley-wide' + suffix;
    await page.route(target, r => r.fulfill({ path: file('media/prayer/valley-tall' + suffix), contentType: 'image/webp' }));
    const swap = page.waitForResponse(target);
    await page.setViewportSize({ width: 844, height: 390 });
    await swap;
    await still(page);
    expect(await page.evaluate(() => card.photo)).toMatch(/valley-tall\.webp$/);
    const stillUsable = ['depth', 'mask'].includes(kind);
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', stillUsable ? 'wide' : 'tall');
    await expect(page.locator('.pv-plate')).toBeVisible();
    await expect(page.locator('.pv-cave').first()).toBeVisible();
  });
}

// Run the real simulation and inspect the instanced draws and lamp uniforms,
// including the last frame before each entrance and the first after it.
function checkCycle(caves) {
  const period = caves.length * 3.6;
  const count = Math.round(period * 60);
  const bounds = caves.map(c => {
    const y = c.path.map(p => p[1]);
    return [Math.min(...y) - .23 * c.h, Math.max(...y) + .0001];
  });
  const faults = new Set(), previous = new Map(), rises = [], starts = new Set(), ends = new Set();
  let lastFuel = [], max = 0, camMoved = false, still;
  const bows = new Set(), entering = new Map(), stepped = new Set();
  function hidden(actor, c) {
    if (c.edge) return actor[0] - .25 * actor[3] / actor[7] > 1 && !actor[6];
    if (actor[6] !== caves.indexOf(c) + 1) return false;
    const right = actor[0] > c.x;
    const edge = Math.max(...c.arch.filter((_, i) => i % 2 === +right).map(Math.abs)) / 100;
    return Math.abs(actor[0] - c.x) > c.w * edge + .20 * actor[3] / actor[7];
  }
  // The first bell belongs to a bow that began before time zero. Follow its
  // next arrival through the last step, past the clock wrapping.
  for (let frame = 1; frame <= count + 60; frame++) {
    const time = frame / 60;
    card.people = [];
    card.step(100 + time * 1000);
    const [x, y, zoom] = card.uCam;
    if (x || y || zoom !== 1) {
      if (time < .49) faults.add('camera moved during dissolve');
      camMoved = true;
    }
    if (time > 5.2) {
      const sky = [x, y, zoom, card.uFocus[3]].join();
      if (still && still !== sky) faults.add('drift after five seconds');
      still = sky;
    }
    const actors = [], current = new Set(), onPath = new Map();
    for (let i = 0; i < card.people.length; i += 12) actors.push(card.people.subarray(i, i + 12));
    max = Math.max(max, actors.length);
    for (const [i, cave] of caves.entries()) {
      const lamp = card.uLamps[i * 4 + 3];
      if (frame <= count && lamp > .04 && lastFuel[i] <= .04) rises.push([cave.id, time]);
      lastFuel[i] = lamp;
      // Depth distinguishes all paths except two pairs on separate terraces.
      const actor = actors.find(a => Math.abs(a[2] - cave.d) < .00001 &&
        a[1] >= bounds[i][0] && a[1] <= bounds[i][1]);
      const last = previous.get(cave.id);
      if (!actor) {
        if (last) {
          ends.add(cave.id);
          if (!hidden(last, cave)) faults.add('vanished ' + cave.id);
          previous.delete(cave.id);
        }
        continue;
      }
      current.add(actor);
      const gate = caves[actor[6] - 1];
      if (!gate || !hidden(actor, gate)) onPath.set(cave.id, actor);
      if (!last && frame > 1) {
        const origin = caves.find(c => c.id === cave.from);
        starts.add(cave.id);
        if (origin === cave || !hidden(actor, origin) || (!origin.edge && actor[3] > origin.h))
          faults.add('appeared ' + cave.id);
      }
      if (last && Math.hypot((last[0] - actor[0]) * actor[7], last[1] - actor[1]) > .014 * actor[3])
        faults.add('jump ' + cave.id);
      if (actor[9] > .75) {
        bows.add(cave.id);
        if (actor[10] || last && (actor[0] !== last[0] || actor[1] !== last[1] || actor[5] !== last[5]))
          faults.add('bow slid ' + cave.id);
      }
      if (gate === cave) {
        if (!entering.has(cave.id)) entering.set(cave.id, actor[5]);
        const steps = (actor[5] - entering.get(cave.id)) * 2;
        if (steps > 3.8 && steps < 4.1) stepped.add(cave.id);
        if (steps < 0 || steps > 4.1) faults.add('invalid stride ' + cave.id);
      } else {
        entering.delete(cave.id);
      }
      previous.set(cave.id, actor);
    }
    if (current.size !== actors.length) faults.add('unmatched actor');
    // Project every visible pair, including walkers on different terraces and
    // arrivals sharing a threshold with an outgoing monk from a different route.
    for (const [first, a] of onPath) for (const [second, b] of onPath) {
      if (first >= second) continue;
      const dx = Math.abs((a[0] - b[0]) * a[7] + x * (a[2] - b[2]));
      const dy = a[1] - b[1] + y * (a[2] - b[2]);
      if (dx < .22 * (a[3] + b[3]) && Math.abs(dy) < (dy > 0 ? a[3] : b[3])) {
        faults.add('crossed robes ' + first + ' ' + second);
      }
    }
  }
  for (const [i, [id, time]] of rises.entries()) {
    if (Math.abs(time - (.9 + i * 3.6)) > .5 || (i && time - rises[i - 1][1] < 3)) faults.add('lamp timing ' + id);
  }
  for (const c of caves) if (!c.edge && (!bows.has(c.id) || !stepped.has(c.id))) faults.add('missed bow or steps ' + c.id);
  return { starts: starts.size, ends: ends.size, lamps: new Set(rises.map(r => r[0])).size,
    rises: rises.length, faults: [...faults], camMoved, antialias: card.antialias, max, count };
}

for (const [mode, width, height] of [['tall', 390, 844], ['wide', 1366, 768]]) {
  test(mode + ' draws a continuous full cycle between caves with distinct lamps and a still opening', async ({ page }) => {
    await page.addInitScript(instrument, { replay: true });
    await page.setViewportSize({ width, height });
    await page.goto(route);
    await page.waitForFunction(() => !!window.card.step);
    const { caves } = require('../media/prayer/valley-data.json')[mode];
    const cycle = await page.evaluate(checkCycle, caves);
    if (process.env.MOUNTAIN_REVIEW) console.log(mode, cycle);
    expect(cycle).toMatchObject({ starts: caves.length, ends: caves.length, lamps: caves.length, rises: caves.length,
      faults: [], camMoved: true, antialias: true });
    expect(cycle.max).toBeGreaterThan(0);
  });
}
for (const prefix of prefixes) for (const failure of ['script', 'photograph']) {
  test(('a sideways phone has a heading and a prayer before a missing ' + failure + ' ' + prefix).trim(), async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    let resume;
    const held = new Promise(resolve => { resume = resolve; });
    if (failure === 'script') await page.route('**/prayer-scene.js*', r => r.abort());
    else await page.route('**/valley-wide.webp', async r => { await held; await r.continue(); });
    try {
      await page.goto(prefix + route, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      const heading = page.locator('.pv-head h1'), link = page.locator('.pv-cave').first();
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(link).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.pv-cave').last()).toBeInViewport({ ratio: 1 });
      const b = await link.boundingBox();
      const picture = await page.locator('.pv-art').boundingBox();
      expect(picture.y).toBeGreaterThan(b.y + b.height);
      if (failure === 'photograph') {
        resume();
        await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
        expect(await link.boundingBox()).toEqual(b);
      }
      await link.click();
      await page.waitForURL(/for-the-sick$/);
    } finally { resume(); }
  });
}

test('the invitation and verse have their own dark ground even without image masks', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  await page.addStyleTag({ content: '.pv-art{background:white!important;mask-image:none!important;-webkit-mask-image:none!important}.pv-art>*{visibility:hidden!important}' });
  for (const [width, height] of [[390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    for (const done of [false, 'seen']) {
      await page.evaluate(prayerCompleted, done);
      await page.evaluate(() => document.fonts.ready);
      expect(await contrast(page, true)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('the invitation and the finished verse are legible over the brightest possible photograph', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const prefix of prefixes) {
    await page.goto(prefix + route);
    await page.addStyleTag({ content: '*{transition:none!important}.pv-art{background:white!important}.pv-art > *{visibility:hidden!important}' });
    for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [900, 600], [1024, 768], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', width > height ? 'wide' : 'tall');
      for (const finished of [false, 'seen']) {
        await page.evaluate(prayerCompleted, finished);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        expect(await page.evaluate(archFaults), prefix + width).toEqual([]);
        const ratio = await contrast(page, true);
        if (process.env.MOUNTAIN_REVIEW) console.log('well ink', prefix || 'en', width, finished, ratio);
        expect(ratio, prefix + width).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});

// Use the decoded outlines, including the blessing hand. An enclosing walker
// silhouette also allows for the swinging hem, stride, breathing and parallax.
test('the robe meets the stones and all trails clear the painted silhouette by a hood width', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  const result = await page.evaluate(async () => {
    const read = async name => {
      const i = new Image();
      i.src = '/media/prayer/' + name + '.webp';
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.width; c.height = i.height;
      const g = c.getContext('2d');
      g.drawImage(i, 0, 0);
      const a = g.getImageData(0, 0, i.width, i.height).data;
      return (x, y, channel = 3) => a[(y * i.width + x) * 4 + channel];
    };
    const data = await (await fetch('/media/prayer/valley-data.json')).json();
    const [rest, torso, arm] = await Promise.all(['charbel-resting', 'charbel-torso', 'charbel-arms'].map(read));
    let speck = 0, width = 0;
    for (let x = 507; x < 516; x++) for (let y = 7; y < 22; y++) speck = Math.max(speck, arm(x, y));
    const rows = [];
    for (let y = 0; y <= 395; y++) {
      const xs = [];
      for (let x = 0; x < 512; x++) if (rest(x, y) > 24 || torso(x, y) > 24) xs.push(x);
      if (y >= 70 && y <= 120) width = Math.max(width, xs.at(-1) - xs[0]);
      const v = Math.round(160 + (y - 768 * data.pivot[1]) / 1.5);
      for (let u = 0; v >= 0 && u < 320; u++) if (arm(u + 320, v) > 24) xs.push((u - 160) * 1.5 + 512 * data.pivot[0]);
      if (xs.length) rows.push([y, Math.min(...xs), Math.max(...xs)]);
    }
    const gaps = {}, stones = [], shrubs = new Set();
    for (const mode of ['wide', 'tall']) {
      const [rim, mask] = await Promise.all(['rim', 'mask'].map(k => read('valley-' + mode + '-' + k)));
      const [x0, y0, w, h, mw, mh, lip] = mode === 'wide'
        ? [414, 826, 1672, 941, 768, 432, [37, 34, 40, 35, 37, 40, 34]]
        : [183, 1429, 941, 1672, 432, 768, [44, 40, 42, 44, 40, 46, 38]];
      // Independent landmarks traced on the top faces of the front stones.
      for (const [i, top] of lip.entries()) {
        const x = 168 + i * 20;
        const u = Math.floor((x + x0) * mw / w);
        let y = 0, v = Math.floor(y0 * mh / h);
        while (y < 100 && rim(x, y) <= 128) y++;
        while (v < mh && mask(u, v, 0) <= 128) v++;
        const cut = (v + .5) * h / mh - y0;
        if (Math.abs(y - top) > 3 || cut < top - 1 || cut > top + 7) stones.push({ mode, x, top, y, cut });
      }
      const { ar, ring, caves, foliage } = data[mode], scale = 768 / ring.charbelH;
      for (const cave of caves) {
        let closest = Infinity;
        for (let i = 1; i < cave.path.length; i++) {
          const a = cave.path[i - 1], b = cave.path[i];
          for (let j = 0; j <= 16; j++) {
            const t = (i - 1 + j / 16) / (cave.path.length - 1);
            const height = cave.h * .87 * (1 - (1 - cave.start) * (1 - Math.min(t * 2.5, 1)));
            const x = a[0] + (b[0] - a[0]) * j / 16, y = a[1] + (b[1] - a[1]) * j / 16;
            for (const [u, v, depth, , size] of foliage) {
              if (cave.id === 'W01' && depth > cave.d && Math.abs(x - u) * ar < .22 * size &&
                  v > y - .9 * height && v - .83 * size < y - .73 * height) shrubs.add(cave.id);
            }
            const dy = (y - ring.frontY) * scale + 768 * ring.waistV;
            const depth = Math.abs(cave.d - ring.d);
            const padX = scale * (.027 * ar * depth + .26 * height) + 2;
            const padY = scale * (.012 * depth + .08 * height) + 7;
            if (dy + padY < -width) continue;
            for (const side of [-1, 1]) {
              const dx = (x - ring.cx) * side * ar * scale + 512 * ring.centerU;
              for (const [row, left, right] of rows) {
                closest = Math.min(closest, Math.hypot(Math.max(0, left - dx - padX, dx - right - padX),
                  Math.max(0, row - dy - padY, dy - row - height * scale - padY)));
              }
            }
          }
        }
        if (closest < 2 * width) gaps[cave.id] = Math.floor(closest);
      }
    }
    return { speck, width, stones, gaps, shrubs: [...shrubs] };
  });
  if (process.env.MOUNTAIN_REVIEW) console.log(result);
  expect.soft(result.speck).toBeLessThan(32);
  expect.soft(result.stones).toEqual([]);
  expect.soft(result.shrubs).toEqual([]);
  expect(result.width).toBeGreaterThan(120);
  for (const [id, distance] of Object.entries(result.gaps)) expect.soft(distance, id).toBeGreaterThanOrEqual(result.width);
});

test('sunset changes sides on the unmirrored robe and the elbow uses one painted arm at a time', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'sample the same projected shoulder at 1366px');
  test.setTimeout(120000);
  const ran = await withCard(chromium, baseURL, async page => {
    await page.addInitScript(watchPainting);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.addInitScript(prayerCompleted, 'seen');
    for (const reducedMotion of ['reduce', 'no-preference']) for (const prefix of prefixes) {
      await page.emulateMedia({ reducedMotion });
      await page.goto(prefix + route);
      await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
      if (reducedMotion === 'no-preference') {
        await page.waitForFunction(() => !!window.advancePainting);
        await page.evaluate(() => window.advancePainting(0));
        await expect(page.locator('.pv-canvas')).toHaveCSS('opacity', '1');
      }
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.pv-still-saint')).toBeVisible();
      await page.waitForTimeout(600);
      const png = await page.screenshot({ scale: 'css' });
      const [left, right] = await page.evaluate(async bytes => {
        const saint = document.querySelector('.pv-still-saint'), rect = saint.getBoundingClientRect();
        const frame = new Image();
        frame.src = 'data:image/png;base64,' + bytes;
        await frame.decode();
        const pixels = image => {
          const c = document.createElement('canvas');
          c.width = image.naturalWidth; c.height = image.naturalHeight;
          const g = c.getContext('2d');
          g.drawImage(image, 0, 0);
          return g.getImageData(0, 0, c.width, c.height).data;
        };
        const outline = pixels(saint), rgb = pixels(frame);
        // Follow the actual edges of the hood and shoulders. Measure the
        // warmest pixel within four screen pixels on each side of the habit.
        const rows = [47, 65, 80, 94, 110, 119, 130, 152, 168, 184, 198, 204, 219, 233, 244, 255, 266];
        return [1, -1].map(side => rows.reduce((sum, y) => {
          const xs = [];
          for (let x = 0; x < 512; x++) if (outline[(y * 512 + x) * 4 + 3] > 127) xs.push(x);
          let peak = 0;
          for (let d = 1; d <= 10; d++) {
            const x = side > 0 ? xs[0] + d : xs.at(-1) - d;
            const i = (Math.floor(rect.y + rect.height * y / 768) * frame.naturalWidth + Math.floor(rect.x + rect.width * x / 512)) * 4;
            peak = Math.max(peak, rgb[i] - rgb[i + 2]);
          }
          return sum + peak;
        }, 0) / rows.length);
      }, png.toString('base64'));
      if (process.env.MOUNTAIN_REVIEW) console.log({ prefix, reducedMotion, left, right });
      expect(prefix ? right - left : left - right).toBeGreaterThan(4);
      expect(Math.max(left, right)).toBeGreaterThan(48);
    }
    // Place a different ink dot on the wrist in each painted study. A
    // dissolve between separate arms makes two dots. A cut jumps between
    // them. The aligned wrist must trace one small, continuous arc.
    const atlas = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 640; c.height = 320;
      const g = c.getContext('2d');
      for (const [x, y, ink] of [[215, 178, '#0f0'], [503, 91, '#00f']]) {
        g.fillStyle = ink; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill();
      }
      return c.toDataURL().split(',')[1];
    });
    await page.route('**/charbel-arms.webp', r => r.fulfill({ contentType: 'image/png', body: Buffer.from(atlas, 'base64') }));
    await page.goto(route);
    await page.waitForFunction(() => !!window.advancePainting);
    await page.evaluate(() => window.advancePainting(0));
    await page.locator('.pv-bless-btn').click();
    await expect(page.locator('.pv-announcement')).toBeEmpty();
    await page.evaluate(() => { window.advancePainting(0); window.advancePainting(7000); });
    const wrist = await page.evaluate(() => {
      return Array.from({ length: 110 }, () => window.advancePainting(10).wrist);
    });
    if (process.env.MOUNTAIN_REVIEW) console.log(wrist.filter((_, i) => i % 10 === 0));
    expect(wrist[0].green).toBeGreaterThan(180);
    expect(wrist.at(-1).blue).toBeGreaterThan(180);
    for (const [i, dot] of wrist.entries()) {
      expect(dot.size, 'missing wrist at ' + i).toBeGreaterThan(16);
      expect(dot.radius, 'two wrists at ' + i).toBeLessThan(10);
      if (i) expect(Math.hypot(dot.x - wrist[i - 1].x, dot.y - wrist[i - 1].y), 'jump at ' + i).toBeLessThan(2);
    }
  });
  test.skip(!ran, 'hardware Chromium unavailable');
});

// Project the edges from the photographed apertures, independently of the link
// boxes. The data's y is the bottom of the doorway, not the middle.
const archSizes = [[320, 568], [390, 664], [390, 844], [768, 1024], [844, 390], [1024, 768], [1366, 768], [1920, 1080]];
function doorways({ mode, ar, caves }) {
  const art = document.querySelector('.pv-art').getBoundingClientRect();
  const w = Math.max(art.width, art.height * ar), h = w / ar;
  const top = art.y + (art.height - h) * (mode === 'tall' ? .86 : 1);
  const [panX, panY, zoom] = window.card?.uCam || [0, 0, 1];
  const mirror = document.dir === 'rtl' ? -1 : 1;
  const links = [...document.querySelectorAll('.pv-cave')].filter(a => a.offsetWidth);
  return caves.map(c => {
    const a = links.find(e => e.dataset[mode] === c.id);
    const project = (x, y) => [
      art.x + art.width / 2 + mirror * w * zoom * (c.x + c.w * x - .5 + panX * (c.d - .36)),
      top + h * (.5 + zoom * (c.y + c.h * y - .5 + panY * (c.d - .36)))
    ];
    const side = c.id === 'W01' ? 1.45 : 1.12;
    const centre = project(0, -.8), middle = project(0, -.5);
    const stones = [project(-side, -.35), project(side, -.35), project(0, -1.58)];
    return { id: c.id, href: a?.pathname, centre, middle, stones, points: [centre, middle, ...stones, project(0, .04)] };
  });
}
function projection(width, height) {
  const mode = width <= 480 || width <= 1087 && width <= height ? 'tall' : 'wide';
  const { ar, caves } = require('../media/prayer/valley-data.json')[mode];
  return { mode, ar, caves };
}

function archFaults() {
  const targets = [...document.querySelectorAll('.pv-head,.pv-cave,.pv-cave i,.pv-blessing,.topbar')].filter(e => e.offsetWidth);
  const name = e => e.closest('a')?.textContent || e.className;
  const faults = [];
  for (const door of targets.filter(e => e.matches('i'))) {
    const a = door.getBoundingClientRect();
    const w = Math.min(innerWidth, a.right) - Math.max(0, a.left);
    if (w < 43.99 || a.height < 43.99) faults.push([name(door), w, a.height]);
    if (door.tabIndex !== -1 || door.getAttribute('aria-hidden') !== 'true') faults.push('extra control');
    for (const target of targets) {
      if (target === door || target === door.parentElement) continue;
      const b = target.getBoundingClientRect();
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > .25 && y > .25) faults.push([name(door), name(target), x, y]);
    }
  }
  return faults;
}

for (const [width, height] of [[768, 1024], [1366, 768], [320, 568], [390, 844], [844, 390], [1920, 1080]]) {
  test('pressing each name holds the row in place through release and opens that prayer ' + width, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'use both touch and mouse in one browser');
    test.setTimeout(90000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const cdp = await page.context().newCDPSession(page);
    try {
      await page.setViewportSize({ width, height });
      for (let n = 0; n < 12; n++) {
        await page.goto(route);
        await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', projection(width, height).mode);
        await page.evaluate(() => document.fonts.ready);
        const label = page.locator('.pv-cave span').nth((n + 6) % 12);
        const href = await label.evaluate(s => {
          s.scrollIntoView({ block: 'center', behavior: 'instant' });
          return s.closest('a').href;
        });
        const boxes = () => page.locator('.pv-caves,.pv-cave span').evaluateAll(nodes => nodes.map(node => {
          const b = node.getBoundingClientRect();
          return [b.x, b.y, b.width, b.height].map(Math.round);
        }));
        const { x, y } = await label.evaluate(s => {
          const r = document.createRange();
          r.selectNodeContents(s);
          const b = r.getClientRects()[0];
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        });
        const before = await boxes();
        if (width <= 844) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        else { await page.mouse.move(x, y); await page.mouse.down(); }
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const during = await boxes();
        const over = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.href, [x, y]);
        if (width <= 844) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await page.mouse.up();
        expect.soft(during, width + ' ' + href).toEqual(before);
        expect.soft(over, width + ' ' + href).toBe(href);
        await expect(page).toHaveURL(href);
      }
    } finally { await cdp.detach(); }
  });
}

test('Firefox doubling text after load moves every name into the list before a tap', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'both portrait windows are covered here');
  test.skip(process.platform === 'linux', 'Firefox does not start as root in the container of the build server');
  test.setTimeout(90000);
  const browser = await firefox.launch();
  try {
    for (const [width, height] of [[390, 844], [320, 568]]) {
      const ctx = await browser.newContext({ baseURL, viewport: { width, height },
        serviceWorkers: 'block', reducedMotion: 'reduce', hasTouch: true });
      await local(ctx);
      const page = await ctx.newPage();
      await page.goto(route);
      await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'tall');
      await page.evaluate(() => document.fonts.ready);
      const heading = page.locator('.pv-head');
      await expect(heading).toHaveCSS('position', 'absolute');
      const zoom = await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await expect(heading).toHaveCSS('position', 'relative');
      await page.waitForTimeout(2600);
      expect((await page.evaluate(measure, false)).problems).toEqual([]);
      await zoom.evaluate(e => e.remove());
      await expect(heading).toHaveCSS('position', 'absolute');
      await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      await expect(heading).toHaveCSS('position', 'relative');
      const anxiety = page.locator('[data-wide=W03] span');
      await anxiety.tap();
      await expect(page).toHaveURL(/for-anxiety$/);
      await ctx.close();
    }
  } finally { await browser.close(); }
});

test('WebKit can resize the type repeatedly without a ResizeObserver loop or a missed tap', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'checks both phone widths in WebKit');
  test.setTimeout(90000);
  const browser = await webkit.launch();
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      const ctx = await browser.newContext({ baseURL, viewport: { width, height }, hasTouch: true,
        serviceWorkers: 'block', reducedMotion: 'reduce' });
      await local(ctx);
      const page = await ctx.newPage();
      await page.goto(route);
      await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'tall');
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.resizeErrors = [];
        addEventListener('error', e => { if (/ResizeObserver/.test(e.message)) resizeErrors.push(e.message); });
      });
      for (const size of [200, 100, 200, 100, 200]) {
        const position = await page.evaluate(size => new Promise(done => {
          document.documentElement.style.fontSize = size + '%';
          // A tap can land before the next ResizeObserver turn.
          const first = getComputedStyle(document.querySelector('.pv-head')).position;
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(first))));
        }), size);
        expect.soft(position, width + 'px at ' + size + '%').toBe(size === 200 ? 'relative' : 'absolute');
        await expect(page.locator('.pv-head')).toHaveCSS('position', size === 200 ? 'relative' : 'absolute');
      }
      expect.soft(await page.evaluate(() => resizeErrors), width + 'px').toEqual([]);
      await page.evaluate(() => { resizeErrors.length = 0; scrollTo({ top: 900, behavior: 'instant' }); });
      await page.waitForFunction(() => scrollY > 800);
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.evaluate(() => scrollTo({ top: 680, behavior: 'instant' }));
      await expect(page.locator('.sc-menu-begin')).toBeInViewport();
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      expect.soft(await page.evaluate(() => resizeErrors), 'floating header at ' + width).toEqual([]);
      await page.locator('[data-wide=W03] span').tap();
      await expect(page).toHaveURL(/for-anxiety$/);
      await ctx.close();
    }
  } finally { await browser.close(); }
});

test('Firefox settles Share and the invitation before the first tap with enlarged letters', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'one window at each wide breakpoint');
  test.skip(process.platform === 'linux', 'Firefox does not start as root in the container of the build server');
  test.setTimeout(90000);
  const browser = await firefox.launch();
  try {
    for (const [width, height] of [[844, 390], [1366, 768]]) {
      const ctx = await browser.newContext({ baseURL, viewport: { width, height },
        serviceWorkers: 'block', reducedMotion: 'reduce' });
      await local(ctx);
      const page = await ctx.newPage();
      await page.goto(route);
      await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const rows = () => page.locator('.pv-cave,.pv-blessing,.pv-head .share-trigger').evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect();
        return [Math.round(r.x), Math.round(r.y + scrollY)];
      }));
      const before = await rows(), link = page.locator('.pv-cave span').first();
      // Stay in this document to check the other eleven names after release.
      await link.evaluate(el => el.addEventListener('click', e => e.preventDefault(), { once: true }));
      await link.click();
      expect.soft(await rows(), 'unchanged positions at ' + width).toEqual(before);
      await ctx.close();
    }
  } finally { await browser.close(); }
});

test('portrait doors follow the photograph when the browser ignores nested CSS rules', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'tall');
  await page.evaluate(() => {
    function flatten(group) {
      for (const rule of group.cssRules) {
        if (rule instanceof CSSStyleRule) {
          while (rule.cssRules?.length) rule.deleteRule(0);
        } else if (rule.cssRules) flatten(rule);
      }
    }
    flatten([...document.styleSheets].find(s => s.href?.includes('prayer-valley.css')));
  });
  const doors = (await page.evaluate(doorways, projection(390, 844))).filter(d => d.href);
  expect(doors).toHaveLength(12);
  for (const { centre, href } of doors)
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.pathname, centre), href).toBe(href);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await expect(page.locator('.prayer-grid > .prayer-card').first()).toHaveCSS('min-inline-size', '0px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('the painted entrances stay aligned without CSS anchors after rotation', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'rotate a single window through all three sizes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args) => !args.join(' ').includes('anchor(') && supports(...args);
  });
  await page.route('**/prayer-valley.css*', async request => {
    const response = await request.fetch();
    await request.fulfill({ response, body: (await response.text()).replace(/anchor\([^)]+\)/g, 'auto') });
  });
  await page.goto(route);
  for (const [width, height] of [[390, 844], [844, 390], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    const photo = projection(width, height);
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', photo.mode);
    await expect.poll(async () => {
      const doors = (await page.evaluate(doorways, photo)).filter(d => d.href);
      return page.evaluate(({ mode, doors }) => doors.filter(({ id, centre: [x, y] }) => {
        const rect = document.querySelector('.pv-cave[data-' + mode + '="' + id + '"] i').getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      }).length, { mode: photo.mode, doors });
    }, { message: 'Opening centres at ' + width }).toBe(12);
  }
});

for (const engine of [chromium, firefox, webkit]) for (const js of [true, false]) {
  test(engine.name() + ' touches the centre and stones of each named arch ' + (js ? 'still' : 'without script'), async ({ baseURL }, info) => {
    test.skip(info.project.name !== 'laptop', 'each run exercises both overlays and the flowing layout');
    test.skip(engine === firefox && process.platform === 'linux', 'Firefox does not start as root in the container of the build server');
    test.setTimeout(240000);
    const browser = await engine.launch();
    try {
      const ctx = await browser.newContext({ baseURL, javaScriptEnabled: js, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
      await local(ctx);
      const page = await ctx.newPage();
      // Observe native navigation requests. A 204 keeps this exact document in
      // place so every edge can be tapped without reloading the whole library.
      await page.route(url => url.hostname === '127.0.0.1' && !url.pathname.endsWith(route),
        r => r.request().isNavigationRequest() ? r.fulfill({ status: 204 }) : r.fallback());
      let lost = 0;
      for (const prefix of prefixes) for (const [width, height] of [[844, 390], ...archSizes.filter(([w]) => w !== 844), [768, 600]]) {
        await page.setViewportSize({ width, height });
        await page.goto(prefix + route);
        // Firefox cannot settle a page promise with scripting disabled.
        // Poll the synchronous font status from the test host instead.
        await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
        if (js) await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', projection(width, height).mode);
        await page.waitForTimeout(180);
        expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        const names = (await page.evaluate(doorways, projection(width, height))).filter(d => d.href);
        expect(names).toHaveLength(12);
        expect(await page.evaluate(archFaults), prefix + ' ' + width).toEqual([]);
        if (js) await page.evaluate(prayerCompleted, 'seen');
        expect(await page.evaluate(archFaults), prefix + ' ' + width + ' open').toEqual([]);
        if (js) await page.evaluate(prayerCompleted, false);
        // Visit all the arches before moving on to the next point. Chromium
        // can drop a repeated navigation to the same URL a frame after a 204.
        for (const i of names[0].points.keys()) {
          for (const { id, points, href } of names) {
            const [x, y] = points[i];
            const scrolled = await page.evaluate(y => {
              const header = Math.max(0, document.querySelector('.topbar').getBoundingClientRect().bottom);
              if (y - scrollY >= innerHeight - 4 || y - scrollY < header + 4) {
                scrollTo({ top: y - (innerHeight + header) / 2, behavior: 'instant' });
                return true;
              }
              return false;
            }, y);
            // Let the browser update its touch targets. WebKit's temporary
            // scrollbar can intercept a tap 15px from either edge even when
            // elementFromPoint sees the stone under it. Keep the exact tap.
            if (engine === webkit && Math.min(x, width - x) < 17) await page.waitForTimeout(1850);
            else if (scrolled) await page.waitForTimeout(180);
            const screenY = y - await page.evaluate(() => scrollY);
            const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.pathname, [x, screenY]);
            expect(hit, [prefix, width, id, i, x, screenY].join(' ')).toBe(href);
            const press = () => Promise.all([
              page.waitForRequest(r => r.isNavigationRequest(), { timeout: 2200 }).catch(() => null),
              page.touchscreen.tap(x, screenY)
            ]);
            // The simulated finger itself loses about one tap in a thousand,
            // also on a bare page with twelve links. Then a second tap must
            // work, and it may happen twice in the whole tour.
            let [request] = await press();
            if (!request && ++lost < 3) [request] = await press();
            expect(request && new URL(request.url()).pathname, [prefix, width, id, i, x, screenY].join(' ')).toBe(href);
          }
        }
      }
      // A focus ring can just graze the bottom of a short screen while the
      // text is still out of sight. Follow actual Tab stops at double size.
      if (js) for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
        await page.setViewportSize({ width, height });
        await page.goto(route);
        await page.addStyleTag({ content: 'html{font-size:200%!important}' });
        await page.evaluate(() => document.fonts.ready);
        await page.locator('.pv-head .share-trigger').focus();
        const links = page.locator('.pv-cave');
        await expect(links).toHaveCount(12);
        for (const a of await links.all()) {
          await page.keyboard.press(engine === webkit ? 'Alt+Tab' : 'Tab');
          await expect(a).toBeFocused();
          await expect.poll(() => a.evaluate(el => {
            const label = el.querySelector('span').getBoundingClientRect();
            const hit = document.elementFromPoint(label.x + label.width / 2, label.y + label.height / 2);
            return el.matches(':focus-visible') && el.contains(hit);
          }), { message: engine.name() + ' ' + width + ' ' + await a.textContent() }).toBe(true);
        }
      }
    } finally { await browser.close(); }
  });
}

for (const prefix of prefixes) {
  test(('each target follows its own moving arch, including drift ' + prefix).trim(), async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'all viewport sizes are exercised together');
    await page.addInitScript(instrument, { replay: true });
    await page.goto(prefix + route);
    let t = 100;
    for (const [width, height] of archSizes) {
      const m = projection(width, height);
      await page.setViewportSize({ width, height });
      await page.waitForFunction(mode => window.card?.step && window.__VALLEY_STATE__.mode === mode, m.mode);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.pv-art').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      for (let sample = 0; sample < 5; sample++) {
        t = await page.evaluate(t => {
          for (let i = 0; i < 80; i++) card.step(t += 50);
          return t;
        }, t);
        const doors = await page.evaluate(doorways, m);
        const faults = await page.evaluate(({ mode, doors }) => {
          const issues = [];
          for (const { id, href, centre, points } of doors) {
            const a = document.querySelector('[data-' + mode + '="' + id + '"]');
            if (href) {
              const b = a.querySelector('i').getBoundingClientRect();
              const offset = Math.hypot(b.x + b.width / 2 - centre[0], b.y + b.height / 2 - centre[1]);
              if (offset > .25) issues.push([id, 'missed drift', offset]);
            }
            for (const [x, y] of href ? points : points.slice(0, 1)) {
              if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
              const hit = document.elementFromPoint(x, y)?.closest('.pv-cave');
              if (href ? hit !== a : hit) issues.push([id, x, y, hit?.textContent]);
            }
          }
          return issues;
        }, { mode: m.mode, doors });
        expect.soft(faults, [width, height, sample].join(' / ')).toEqual([]);
        expect.soft(await page.evaluate(archFaults), width + ' ' + sample).toEqual([]);
      }
    }
  });
}

for (const js of [true, false]) {
  test('scrolling from the arch cancels the press ' + (js ? 'in motion' : 'without script'), async ({ browser, baseURL }, info) => {
    test.skip(info.project.name !== 'laptop', 'real touch at phone size');
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 664 }, hasTouch: true, javaScriptEnabled: js, serviceWorkers: 'block' });
    try {
      await local(ctx);
      const page = await ctx.newPage();
      if (js) {
        await page.addInitScript(instrument, { replay: true });
        await page.addInitScript(holdVisit);
      }
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      if (js) {
        await page.waitForFunction(() => !!card.step);
        await page.evaluate(() => { for (let i = 1; i < 100; i++) card.step(i * 50); });
      }
      const { points, href } = (await page.evaluate(doorways, projection(390, 664))).find(d => d.id === 'T06');
      const [x, y] = points[0];
      const cdp = await ctx.newCDPSession(page);
      const send = (type, dy = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - dy }] });
      const feedback = () => page.locator('.pv-cave:visible').evaluateAll(list => list.map(a =>
        [getComputedStyle(a).textShadow, getComputedStyle(a.querySelector('i')).outlineStyle]));
      const rest = await feedback();
      const visits = [];
      page.on('request', r => { if (r.isNavigationRequest()) visits.push(r.url()); });
      await send('touchStart');
      if (js) {
        const down = await feedback();
        for (let i = 0; i < down.length; i++) {
          expect(down[i][0] !== rest[i][0]).toBe(i === 2);
          expect(down[i][1] !== rest[i][1]).toBe(i === 2);
        }
      }
      for (const dy of [15, 40, 65, 90, 110]) await send('touchMove', dy);
      await send('touchEnd');
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20);
      await page.waitForTimeout(700);
      expect(visits).toEqual([]);
      if (js) {
        expect(await feedback()).toEqual(rest);
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await page.touchscreen.tap(x, y);
        expect(await page.evaluate(() => { card.step(5050); return card.uFocus.slice(0, 3); }))
          .toEqual([.5, .5, 0]);
        await expect(page.locator('.pv-passage')).toHaveCount(1);
        await page.evaluate(() => window.releaseVisit());
        await page.waitForURL(url => url.pathname === href);
      }
    } finally { await ctx.close(); }
  });
}

// Stop only the scene clock. Program linking, image decoding, the actual GPU,
// the photograph and the page compositing remain in the browser.
function stageClock() {
  const frame = requestAnimationFrame;
  window.requestAnimationFrame = fn => fn.name === 'loop' ? (window.paintWell = fn, 999999) : frame(fn);
}
const chapter = (page, t) => page.evaluate(t => { paintWell(1000 + t); return window.__VALLEY_STATE__; }, t);

// Measure the photographed path above the water, away from the bright rim.
// At its peak the shaft should still transmit the mountain's contours.
async function crest(page, path) {
  const pool = await page.locator('.pv-pool').boundingBox();
  const x = Math.round(pool.x + pool.width / 2);
  const read = async clip => sample(page, await page.screenshot({ clip, scale: 'css' }));
  const rgb = await read({ x: x - 25, y: Math.round(pool.y + pool.height - 205), width: 50, height: 120 });
  const red = rgb.filter((_, i) => i % 3 === 0);
  const clipped = red.filter((r, i) => r > 248 && rgb[i * 3 + 1] > 243).length / red.length;
  expect.soft(clipped, path + ' clipped path').toBeLessThan(.25);
  expect.soft(Math.max(...red) - Math.min(...red), path + ' relief').toBeGreaterThan(28);
}

async function reflection(page, path, early) {
  const pool = await page.locator('.pv-pool').boundingBox();
  const art = await page.locator('.pv-art').boundingBox();
  const clip = { x: Math.round(pool.x + pool.width / 2) - 30, y: Math.round(art.y + art.height) + (early ? 32 : 6), width: 60, height: 10 };
  const band = await sample(page, await page.screenshot({ clip, scale: 'css' }));
  const warmth = band.reduce((sum, v, i) => sum + (i % 3 === 0 ? v - band[i + 2] : 0), 0) * 3 / band.length;
  expect.soft(warmth, path + (early ? ' light reaches into the verse space' : ' reflection below the rim')).toBeGreaterThan(early ? 0 : 5);
  expect.soft(warmth, path + ' faint reflection').toBeLessThan(32);
}

for (const type of [chromium, firefox, webkit]) {
  test(type.name() + ' paints the journey from one lamp to the blessing on both pictures', async ({ baseURL }, info) => {
    test.skip(info.project.name !== 'laptop', 'both sizes and directions are covered here');
    test.setTimeout(160000);
    const ran = await withCard(type, baseURL, async (page, gpu) => {
      const files = [];
      page.on('request', r => {
        const name = new URL(r.url()).pathname.split('/').pop();
        if (/^(charbel-(arms|torso|resting)\.webp|prayer-blessing\.js)$/.test(name)) files.push(name);
      });
      await page.addInitScript(stageClock);
      for (const prefix of prefixes) for (const [width, height] of [[390, 844], [1366, 768]]) {
        files.length = 0;
        await page.setViewportSize({ width, height });
        await page.goto(prefix + route);
        await page.waitForFunction(() => !!window.paintWell);
        await page.evaluate(() => { paintWell(30); return document.fonts.ready; });
        await expect(page.locator('.pv-stage')).toHaveClass(/is-live/);
        await page.waitForTimeout(550);
        expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height]);
        expect(files).toEqual([]);
        await expect(page.locator('.pv-invitation')).toBeVisible();
        await expect(page.locator('.pv-still-saint')).toHaveCount(0);
        await expect(page.locator('.pv-bless-btn')).toBeHidden();
        const review = process.env.MOUNTAIN_REVIEW;
        const path = [type.name(), prefix ? 'ar' : 'en', width].join('-');
        async function photograph(mark) {
          const bytes = await page.screenshot({ scale: 'css',
            path: review ? join(review, 'images', path + '-well-' + mark + '.png') : undefined });
          return sample(page, bytes);
        }
        const dusk = await photograph('empty');
        await page.evaluate(prayerCompleted, true);
        await page.waitForFunction(() => {
          if (window.times.length !== 9) return false;
          paintWell(1000); paintWell(1001);
          return window.__VALLEY_STATE__.well > 0;
        });
        expect(files.sort()).toEqual(['charbel-arms.webp', 'charbel-torso.webp', 'prayer-blessing.js']);
        const timing = await page.evaluate(() => window.times);
        expect(Math.max(...timing), path + ' synchronous program setup in ms ' + timing.join(', ')).toBeLessThan(50);
        let previous = dusk;
        const changes = [];
        for (const t of [440, 1400, 2420, 3650, 4950, 5930, 7210, 7960, 8760, 10400]) {
          const state = await chapter(page, t);
          if (t === 440) expect(state.litCaves).toBe(1);
          if (t === 3650) {
            expect(state.turn).toBe(1);
            expect(state.litCaves).toBeGreaterThan(1);
            expect(state.litCaves).toBeLessThan(14);
          }
          if ([3650, 4950, 5930, 7960, 8760].includes(t)) {
            const link = page.locator(innerCave(width)), label = link.locator('span');
            const opacity = await label.evaluate(el => +getComputedStyle(el).opacity);
            const expected = t === 3650 ? .5 : t === 7960 ? .6 : t === 8760 ? 1 : 0;
            expect(opacity).toBeCloseTo(expected, 2);
            await expect(link).toHaveAccessibleName((await label.textContent()).trim());
            await label.click({ trial: true });
            await page.mouse.move(0, 0);
          }
          if (t === 4950) await crest(page, path);
          if (width === 390 && (t === 1400 || t === 4950)) await reflection(page, path, t === 1400);
          if (t === 5930) expect(state.litCaves).toBe(width === 390 ? 14 : 18);
          if (t === 7960) expect(state.blessing).toBe(1);
          if (t < 8150) await expect(page.locator('.pv-verse')).toBeHidden();
          if (t === 8760) {
            await expect(page.locator('.pv-verse')).toBeVisible();
            await expect(page.locator('.pv-bless-btn')).toBeHidden();
          }
          if (t === 10400) {
            expect(state.well).toBe(11);
            await expect(page.locator('.pv-bless-btn')).toBeVisible();
            await expect(page.locator('.pv-verse')).toBeVisible();
            await page.waitForTimeout(1200);
          }
          const frame = await photograph(t);
          changes.push(difference(previous, frame));
          previous = frame;
        }
        expect(Math.min(...changes), path + ' visible change at every stage').toBeGreaterThan(.1);
        expect(difference(dusk, previous), 'night replaces the empty well').toBeGreaterThan(10);
        expect(await page.evaluate(() => JSON.parse(sessionStorage.scPrayerWell).seen)).toBe(true);
        if (review) console.log('well frames', gpu, path, 'link ms', Math.max(...timing).toFixed(2), 'changes', changes.map(n => n.toFixed(1)).join('/'));
        await page.evaluate(prayerCompleted, false);
      }
    });
    test.skip(!ran, 'hardware WebGL2 unavailable');
  });
}

async function waitingWell(page, path = route) {
  await page.addInitScript(instrument, { replay: true });
  await page.goto(path);
  await page.waitForFunction(() => !!window.card.step);
  await page.evaluate(() => card.step(1));
  await page.evaluate(prayerCompleted, true);
  await page.waitForFunction(() => {
    if (card.queries.length !== 9) return false;
    card.step(100); card.step(101);
    return window.__VALLEY_STATE__.well > 0;
  });
}

test('a turn during the blessing with a missing image reveals the painted figure and verse', async ({ page }, info) => {
  const phone = info.project.name === 'phone';
  const [width, height] = phone ? [390, 844] : [768, 1024];
  await page.setViewportSize({ width, height });
  await waitingWell(page);
  await page.evaluate(() => card.step(1250));
  await expect(page.locator('.pv-stage')).toHaveAttribute('data-well', 'waiting');
  const file = phone ? 'valley-wide-rim.webp' : 'valley-wide.webp';
  await page.route('**/' + file, r => r.abort());
  const failure = page.waitForEvent('requestfailed', r => r.url().endsWith(file));
  await page.setViewportSize({ width: height, height: width });
  await failure;
  await expect(page.locator('.pv-canvas')).toHaveCount(0);
  await expect(page.locator('.pv-verse')).toBeVisible();
  await page.locator('.pv-still-saint').evaluate(img => img.decode());
  await page.locator('.pv-pool').scrollIntoViewIfNeeded();
  await visibleSaint(page);
});

test('a turn during the blessing whose file never answers ends in the finished blessing after eight seconds in view', async ({ page }, info) => {
  await page.clock.install();
  const phone = info.project.name === 'phone', [width, height] = phone ? [390, 844] : [768, 1024];
  await page.setViewportSize({ width, height });
  await waitingWell(page);
  await page.evaluate(() => card.step(1250));
  const stage = page.locator('.pv-stage'), ring = page.locator('.pv-pool');
  const file = '**/' + (phone ? 'valley-wide-rim.webp' : 'valley-wide-depth.webp');
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route(file, async r => { await gate; await r.continue(); });
  const asked = page.waitForRequest(file);
  try {
    await page.setViewportSize({ width: height, height: width });
    await asked;
    await expect(stage).toHaveClass(/is-held/);
    await ring.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(ring).toBeInViewport({ ratio: .5 });
    await page.waitForTimeout(80);
    await page.clock.fastForward(6900);
    await expect(stage).toHaveAttribute('data-well', 'waiting');
    await page.clock.fastForward(1400);
    await expect(stage).toHaveAttribute('data-well', 'peace', { timeout: 1500 });
    await expect(stage).not.toHaveClass(/is-live|is-held/);
    await expect(page.locator('.pv-verse')).toBeVisible();
    await visibleSaint(page);
  } finally { release(); }
  // The late file may bring the mountain back to life, with the blessing kept.
  await page.waitForFunction(() => window.__VALLEY_STATE__.mode === 'wide');
  await page.evaluate(() => { card.step(30000); card.step(30040); });
  await expect(stage).toHaveClass(/is-live/);
  expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBeGreaterThanOrEqual(10);
});

test('who leaves the water while a turn waits for its file comes back to the finished blessing, not to a held frame', async ({ page }, info) => {
  const phone = info.project.name === 'phone', [width, height] = phone ? [390, 844] : [768, 1024];
  await page.setViewportSize({ width, height });
  await waitingWell(page);
  await page.evaluate(() => card.step(1250));
  const stage = page.locator('.pv-stage'), ring = page.locator('.pv-pool');
  const file = '**/' + (phone ? 'valley-wide-rim.webp' : 'valley-wide-depth.webp');
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route(file, async r => { await gate; await r.continue(); });
  const asked = page.waitForRequest(file);
  try {
    await page.setViewportSize({ width: height, height: width });
    await asked;
    await expect(stage).toHaveClass(/is-held/);
    await ring.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(ring).toBeInViewport({ ratio: .5 });
    await page.evaluate(() => scrollTo({ top: 2150, behavior: 'instant' }));
    await expect(ring).not.toBeInViewport();
    await page.waitForTimeout(150);
    await ring.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(stage).toHaveAttribute('data-well', 'peace');
    await expect(stage).not.toHaveClass(/is-live|is-held/);
    await expect(page.locator('.pv-verse')).toBeVisible();
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await visibleSaint(page);
  } finally { release(); }
});

test('midnight clears the painted frame even before the next draw or the next photograph', async ({ context }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own portrait and landscape windows');
  test.setTimeout(90000);
  const cases = ['live', 'hidden', 'back-forward cache', 'lost card', 'less motion', 'Save-Data',
    'missing rim', 'slow plate', 'slow depth', 'delayed timer', 'delayed timer, next picture', 'delayed timer, replay'];
  await context.clock.install();
  for (const [day, reason] of cases.entries()) await test.step(reason, async () => {
    const page = await context.newPage();
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    try {
      await context.clock.setSystemTime(await page.evaluate(day => new Date(2026, 9, day + 1, 23, 58).getTime(), day));
      await page.setViewportSize({ width: 390, height: 844 });
      await waitingWell(page);
      const during = /less motion|next picture/.test(reason);
      await page.evaluate(during => card.step(during ? 7300 : 10600), during);
      const stage = page.locator('.pv-stage');
      await expect(stage).toHaveClass(/is-live/);
      expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBeGreaterThan(7);
      if (reason === 'lost card') await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
      if (reason === 'less motion') await page.emulateMedia({ reducedMotion: 'reduce' });
      if (reason === 'Save-Data') await page.evaluate(() => {
        navigator.connection.saveData = true;
        navigator.connection.dispatchEvent(new Event('change'));
      });
      if (reason === 'hidden') await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      if (reason === 'back-forward cache')
        await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
      if (reason.startsWith('slow') || reason === 'missing rim') {
        const suffix = reason === 'slow plate' ? '' : reason === 'slow depth' ? '-depth' : '-rim';
        const url = '**/valley-wide' + suffix + '.webp';
        await page.route(url, async r => {
          if (reason === 'missing rim') return r.abort();
          await gate;
          await r.continue();
        });
        const request = page.waitForRequest(url);
        await page.setViewportSize({ width: 844, height: 390 });
        await request;
        if (reason.startsWith('slow')) await expect(stage).toHaveClass(/is-held/);
      }
      if (!reason.endsWith('next picture')) await expect(page.locator('.pv-still-saint')).toBeAttached();
      if (reason.startsWith('delayed timer')) {
        // Let the wall clock pass midnight without delivering the timer.
        // A renderer stopping now must not restore yesterday's portrait.
        // Neither the next picture of the scene nor the replay may go on with it.
        await context.clock.setSystemTime(await page.evaluate(() => Date.now() + 125000));
        if (reason.endsWith('next picture')) await page.evaluate(() => card.step(40));
        else if (reason.endsWith('replay')) await page.locator('.pv-bless-btn').dispatchEvent('click');
        else await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
      } else await context.clock.fastForward(125000);
      if (reason === 'back-forward cache')
        await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      // The drawing callback is still parked. The previous pixels must be
      // invisible on this very task, before any new frame or decode.
      const seen = await stage.evaluate(el => {
        const canvas = el.querySelector('canvas');
        return [sessionStorage.getItem('scPrayerWell'), el.dataset.well || null, !!el.querySelector('.pv-still-saint'),
          el.querySelector('.pv-invitation').hidden, el.querySelector('.pv-verse').hidden,
          el.querySelector('.pv-announcement').textContent, canvas ? +getComputedStyle(canvas).opacity : 0];
      });
      // Here the frame after midnight was drawn. It shows the empty well and may already fade in.
      if (reason.endsWith('next picture')) {
        expect.soft(await page.evaluate(() => window.__VALLEY_STATE__.well), reason).toBe(-1);
        seen[6] = 0;
      }
      expect.soft(seen, reason).toEqual([null, null, false, false, true, '', 0]);
      if (reason === 'hidden') await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      if (reason.startsWith('slow')) {
        release();
        await expect(stage).toHaveAttribute('data-frame', 'wide');
        expect(await page.evaluate(() => { card.step(14000); return window.__VALLEY_STATE__.well; })).toBe(-1);
        await expect(page.locator('.pv-still-saint')).toHaveCount(0);
      }
    } finally { release(); await page.close(); }
  });
});

// The files of the figure are held through the night. The verse of last evening may stand, he may not come for it.
for (const cleaned of [false, true]) test('a figure that arrives in the morning does not appear for the prayer of yesterday' + (cleaned ? ', and nothing more is loaded for him' : ''), async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'one run covers all sizes');
  const asked = [];
  page.on('request', r => { if (/charbel-(torso|arms)/.test(r.url())) asked.push(r.url()); });
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/prayer-blessing.js*', async r => { await gate; await r.continue(); });
  await page.route('**/charbel-resting.webp*', async r => { await gate; await r.abort(); });
  try {
    await page.clock.install({ time: new Date(2026, 9, 1, 23, 50) });
    await page.addInitScript(instrument, { replay: true });
    await page.goto(route);
    await page.waitForFunction(() => !!window.card.step);
    await page.evaluate(() => card.step(1));
    const script = page.waitForRequest('**/prayer-blessing.js*');
    await page.evaluate(prayerCompleted, true);
    await page.evaluate(() => card.step(34));
    await script;
    await page.clock.fastForward(8100);
    await expect(page.locator('.pv-verse')).toBeVisible();
    await page.clock.setSystemTime(new Date(2026, 9, 2, 7));
    if (cleaned) await page.clock.fastForward(30000);
    release();
    await page.waitForTimeout(400);
    await page.evaluate(() => { for (let i = 0; i < 4; i++) card.step(34); });
    await expect(page.locator('.pv-invitation')).toBeVisible();
    await expect(page.locator('.pv-bless-btn')).toBeHidden();
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBe(-1);
    expect(asked).toEqual([]);
    // A prayer of the new day still finds him.
    await page.evaluate(prayerCompleted, true);
    await expect.poll(async () => {
      await page.evaluate(() => { if (card.step) card.step(34); });
      return asked.length;
    }).toBe(2);
  } finally { release(); }
});

test('the remembered prayer lights its own entrance and follows the path to the ring', async ({ page }) => {
  const data = require('../media/prayer/valley-data.json');
  await waitingWell(page);
  const rows = await page.evaluate(() => {
    const rows = [], mode = document.querySelector('.pv-stage').dataset.frame;
    let now = 500;
    for (const a of document.querySelectorAll('.pv-cave')) {
      const day = a.pathname.endsWith('novena') ? '#day-4' : '';
      sessionStorage.setItem('scPrayerWell', JSON.stringify({ date: new Date().toDateString(), page: a.pathname + day }));
      document.dispatchEvent(new Event('visibilitychange'));
      card.step(now); card.step(now + 440);
      const lit = [...card.uLamps].filter((v, i) => i % 4 === 3);
      rows.push({ id: a.dataset[mode], mode, path: a.pathname, lit, start: card.stream.slice(0, 2), end: card.stream.slice(-2),
        finite: card.stream.every(Number.isFinite) });
      now += 900;
    }
    return rows;
  });
  expect(rows).toHaveLength(12);
  for (const r of rows) {
    const { caves, ring } = data[r.mode];
    const index = caves.findIndex(c => c.id === r.id);
    expect(index, r.path).toBeGreaterThanOrEqual(0);
    expect(r.lit.filter(x => x > 0)).toHaveLength(1);
    expect(r.lit[index], r.path).toBeGreaterThan(1);
    expect(r.finite, r.path).toBe(true);
    expect(r.start[0]).toBeCloseTo(caves[index].x, 5);
    expect(r.start[1]).toBeCloseTo(caves[index].y, 5);
    expect(r.end[0]).toBeCloseTo(ring.cx, 5);
    expect(r.end[1]).toBeCloseTo(ring.cy - ring.h * .82, 5);
  }
});

test('the shared motion switch releases the blessing and Play returns to peace', async ({ page }) => {
  const control = page.locator('.sc-motion');
  await waitingWell(page);
  await page.evaluate(() => card.step(4900));
  await expect(page.locator('.pv-verse')).toBeHidden();
  await expect(page.locator('.pv-plate')).toHaveCSS('transition-property', 'opacity');
  await control.click({ timeout: 5000 });
  await expect(control).toHaveAccessibleName(require('../locales/en/common.json')['motion.play']);
  await expect(page.locator('.pv-plate')).not.toHaveCSS('transition-property', 'opacity');
  await expect(page.locator('.pv-canvas')).toHaveCount(0);
  await expect(page.locator('.pv-still-saint')).toBeVisible();
  await expect(page.locator('.pv-verse')).toBeVisible();
  await expect(page.locator('.pv-bless-btn')).toBeHidden();
  expect(await page.evaluate(() => [card.lost, ...Object.values(card.alive).filter(Boolean)])).toEqual([1]);
  await page.evaluate(() => { card.step = null; });
  await control.click();
  await page.waitForFunction(() => !!card.step && card.queries.length === 18);
  expect(await page.evaluate(() => { card.step(5300); return window.__VALLEY_STATE__.well; })).toBe(11);
  await expect(page.locator('.pv-bless-btn')).toBeVisible();
  await control.click();
  expect(await page.evaluate(() => [card.lost, ...Object.values(card.alive).filter(Boolean)])).toEqual([2]);
  await page.reload();
  await expect(page.locator('.pv-still-saint')).toBeVisible();
  await expect(page.locator('.pv-canvas')).toHaveCount(0);
  await control.click();
  await page.waitForFunction(() => !!card.step);
  await page.evaluate(() => card.step(100));
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/);
  await expect(page.locator('.pv-verse')).toBeVisible();
});

test('reading the preference alone never adds a motion control to a refused scene or Amen', async ({ page }) => {
  // Isolate the two consumers from any running prayer room, including an older cached page.
  await page.route('**/prayer-room.js*', r => r.abort());
  await page.route('**/translate.js*', r => r.fulfill({ path: file('translate.js') }));
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      if (name === 'webgl2') { window.refused = true; return null; }
      return get.call(this, name, ...args);
    };
  });
  await page.goto(route);
  await page.waitForFunction(() => window.refused);
  await expect(page.locator('.sc-menu-btn')).toBeVisible();
  await expect(page.locator('.sc-motion')).toHaveCount(0);
  await page.goto('/saint-charbel-prayer-for-healing');
  await page.locator('.prayer-amen button').first().click();
  await expect(page.locator('.sc-motion')).toHaveCount(0);
});

test('scrolling away completes the moment without displacing the prayer being read', async ({ page }) => {
  await waitingWell(page);
  await page.evaluate(() => {
    // The recording card holds a single frame in place of a real rAF.
    const cancel = window.cancelAnimationFrame;
    window.cancelAnimationFrame = id => {
      if (id === 999999) card.step = null;
      else cancel(id);
    };
    card.step(4250);
  });
  const before = await page.evaluate(readingPosition);
  await page.evaluate(() => document.querySelector('.prayer-finder-card h3')
    .scrollIntoView({ behavior: 'instant', block: 'center' }));
  const reading = await page.evaluate(readingPosition);
  await expect(page.locator('.pv-verse')).toBeVisible();
  expect(await page.evaluate(readingPosition)).toEqual(reading);
  expect(reading[1]).toBe(before[1]);
  // At 1920×1080 the water has gone but the last strip of rock is still
  // in view. Check that the renderer actually pauses before testing resume.
  await page.evaluate(() => {
    const bottom = document.querySelector('.pv-art').getBoundingClientRect().bottom;
    if (bottom >= 0) scrollBy({ top: bottom + 2, behavior: 'instant' });
  });
  await page.waitForFunction(() => card.step === null);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => !!card.step);
  expect(await page.evaluate(() => { card.step(4800); return window.__VALLEY_STATE__.well; })).toBe(11);
  await expect(page.locator('.pv-bless-btn')).toBeVisible();
});

test('a cave chosen during the light still opens when the card is lost', async ({ page }) => {
  await page.addInitScript(holdVisit);
  await waitingWell(page, paths.at(-1));
  await page.evaluate(() => card.step(5050));
  const link = page.locator(innerCave(page.viewportSize().width));
  const href = await link.evaluate(a => a.href);
  await link.click({ noWaitAfter: true });
  await expect(page.locator('.pv-stage')).toHaveClass(/is-entering/);
  await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
  await expect(page).toHaveURL(href);
});

function innerCave(width) {
  return width <= 480 ? '[data-tall=T11]' : '[data-wide=W05]';
}

for (const failed of ['valley-', 'prayer-blessing.js', 'charbel-arms.webp']) {
  test('the verse remains available after a failed ' + failed, async ({ page }) => {
    await page.addInitScript(instrument);
    await page.addInitScript(prayerCompleted, true);
    await page.route(url => url.pathname.includes(failed), r => r.abort());
    await page.goto(route);
    await expect(page.locator('.pv-verse')).toBeVisible();
    await expect(page.locator('.pv-bless-btn')).toBeHidden();
    await expect(page.locator('.pv-canvas')).toHaveCount(0);
    await expect(page.locator('.pv-cave').first()).toBeVisible();
    await expect(page.locator('.pv-still-saint')).toBeVisible();
  });
}

test('well startup waits for layout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.earlyReads = [];
    // Synchronous header measurement here laid out the entire library.
    for (const [owner, key] of [[HTMLElement.prototype, 'offsetHeight'], [window, 'scrollY']]) {
      const descriptor = Object.getOwnPropertyDescriptor(owner, key);
      Object.defineProperty(owner, key, { ...descriptor, get() {
        if (document.readyState !== 'complete' && new Error().stack.includes('/prayer-well.js'))
          earlyReads.push(key);
        return descriptor.get.call(this);
      } });
    }
  });
  await page.goto(route);
  await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', /wide|tall/);
  expect(await page.evaluate(() => earlyReads)).toEqual([]);
});

test('the selected arch grows to cover the window without moving the camera', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'both viewports in one pass');
  await page.addInitScript(instrument, { replay: true });
  for (const prefix of prefixes) for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await page.goto(prefix + route);
    await page.waitForFunction(() => !!card.step);
    await page.evaluate(() => { for (let i = 0; i < 110; i++) card.step(100 + i * 50); });
    const door = (await page.evaluate(doorways, projection(width, height))).find(d => d.href?.endsWith('anxiety'));
    const sizes = await page.evaluate(({ centre, middle: opening, stones }) => {
      // Hold only the navigation deadline. Seek the browser's own clip animation.
      const schedule = window.setTimeout;
      let deadline;
      window.setTimeout = (fn, ms, ...args) => {
        if (fn.name === 'travel') { deadline = ms; return 0; }
        return schedule(fn, ms, ...args);
      };
      const camera = card.uCam;
      document.querySelector('.pv-cave[href$="anxiety"]').click();
      window.setTimeout = schedule;
      const surface = document.querySelector('.pv-passage');
      const [transition] = surface.getAnimations();
      transition.pause();
      const inside = ([x, y]) => document.elementFromPoint(x, y) === surface;
      function sample(t) {
        transition.currentTime = t;
        const corners = [[1, 1], [innerWidth - 2, 1], [1, innerHeight - 2], [innerWidth - 2, innerHeight - 2]];
        return { centre: inside(centre) && inside(opening), sides: stones.filter(inside).length,
          corners: corners.filter(inside).length };
      }
      const start = sample(0), middle = sample(110), end = sample(220);
      card.step(5600);
      return { start, middle, end, deadline, duration: transition.effect.getTiming().duration,
        ink: getComputedStyle(surface).backgroundColor, still: camera.join() === card.uCam.join() };
    }, door);
    expect(sizes).toMatchObject({ start: { centre: true, sides: 0, corners: 0 },
      middle: { centre: true, sides: 3 }, end: { centre: true, corners: 4 },
      deadline: 220, duration: 220, still: true, ink: 'rgb(16, 12, 9)' });
    expect(sizes.middle.corners).toBeLessThan(4);
  }
});

function readingPosition() {
  const top = sel => document.querySelector(sel).getBoundingClientRect().top;
  return [scrollY, top('.pv-caption') + scrollY, top('.prayer-finder-card h3')];
}

test('a phone sets aside the words once and never moves a line under the reader', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'full phone geometry in one pass');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(instrument, { replay: true });
  for (const prefix of prefixes) {
    await page.goto(prefix + route);
    await page.evaluate(prayerCompleted, false);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => !!card.step);
    const atTop = await page.evaluate(readingPosition);
    await page.evaluate(() => document.querySelector('.prayer-finder-card h3')
      .scrollIntoView({ block: 'center', behavior: 'instant' }));
    const reading = await page.evaluate(readingPosition);
    expect(reading[0]).toBeGreaterThan(400);
    await page.evaluate(() => {
      const tab = new BroadcastChannel('scPrayerWell');
      tab.postMessage({ date: new Date().toDateString(), page: '/saint-charbel-prayer-for-family' });
      tab.close();
    });
    await page.waitForFunction(() => sessionStorage.scPrayerWell?.includes('for-family'));
    await expect(page.locator('.pv-invitation')).toBeVisible();
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    expect(await page.evaluate(readingPosition)).toEqual(reading);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-well', 'waiting');
    await page.waitForFunction(() => card.queries.length === 9);
    await page.evaluate(() => { card.step(100); card.step(4600); });
    const reserved = await page.evaluate(readingPosition);
    expect(reserved[1]).toBeGreaterThan(atTop[1]);
    await expect(page.locator('.pv-verse')).toBeHidden();
    await page.evaluate(() => card.step(8600));
    await expect(page.locator('.pv-verse')).toBeVisible();
    expect(await page.evaluate(readingPosition)).toEqual(reserved);
    await page.evaluate(() => card.step(10700));
    await expect(page.locator('.pv-bless-btn')).toBeVisible();
    expect(await page.evaluate(readingPosition)).toEqual(reserved);
    if (process.env.MOUNTAIN_REVIEW) console.log('phone reserve', prefix || 'en', { atTop, reading, reserved });
    await page.evaluate(prayerCompleted, false);
  }
});

// Compare the actual draws on the same frame. Even a shadow must stop at the
// photographed jamb. A second render a moment later would also count the lamp.
function crossing(c) {
  const proto = WebGL2RenderingContext.prototype;
  const shots = document.createElement('canvas'), ctx = shots.getContext('2d');
  const times = [.46, 1.09, 1.58, 1.88, 2.03, 2.16, 2.28, 2.4, 2.52, 2.7, 3, 3.45];
  shots.width = 4 * 210; shots.height = 3 * 204;
  let frame, index, data, box;
  for (const [method, name] of [['drawArrays', 'ground'], ['drawArraysInstanced', 'shadow'], ['drawElementsInstanced', 'robe']]) {
    const native = proto[method];
    proto[method] = function (...args) {
      native.apply(this, args);
      if (!frame || data[name] || data.robe) return;
      const W = this.drawingBufferWidth, H = this.drawingBufferHeight;
      if (name === 'ground') {
        const program = this.getParameter(this.CURRENT_PROGRAM);
        const uniform = key => this.getUniform(program, this.getUniformLocation(program, key));
        const [dx, dy, z, flip] = uniform('uCam'), [sx, sy, ox, oy] = uniform('uCover');
        const u = (c.x - .5 + dx * (c.d - .36)) * z + .5;
        const cx = ((flip ? 1 - u : u) - ox) * W / sx;
        const bottom = ((c.y - .5 + dy * (c.d - .36)) * z + .5 - oy) * H / sy;
        const w = c.w * W * z / sx, h = c.h * H * z / sy;
        const side = Math.round(h * 1.37);
        box = { flip, cx, bottom, w, h, left: Math.round(cx - side / 2), top: Math.round(bottom - h * 1.18), side };
      }
      const { left, top, side } = box;
      const bytes = data[name] = new Uint8Array(side * side * 4);
      this.readPixels(left, H - top - side, side, side, this.RGBA, this.UNSIGNED_BYTE, bytes);
      if (name === 'robe') ctx.drawImage(this.canvas, left, top, side, side, index % 4 * 210, Math.floor(index / 4) * 204, 200, 200);
    };
  }
  let now = 100;
  const sill = 100 + Math.round((.9 + 3.6 * c.slot - 3.7) * 1000);
  paintWell(now);
  const rows = times.map((t, n) => {
    const target = sill + Math.round(t * 1000);
    while (now + 40 < target) paintWell(now += 40);
    index = n; data = {}; frame = true;
    paintWell(now = target); frame = false;
    const { ground, shadow, robe } = data;
    const { cx, bottom, w, h, flip, left, top, side } = box;
    let cloth = 0, shade = 0, spill = 0;
    for (let k = 0; k < side * side; k++) {
      const i = 4 * k, body = Math.abs(robe[i] - shadow[i]) > 6, dark = ground[i] - shadow[i] > 6;
      if (!body && !dark) continue;
      if (body) cloth++;
      if (dark) shade++;
      if (t < 1.08) continue;
      const x = (left + k % side + .5 - cx) * (flip ? -1 : 1);
      const y = bottom - (top + side - Math.floor(k / side) - .5);
      const f = Math.max(0, Math.min(12, y / h * 12)), j = Math.min(11, Math.floor(f));
      const edge = a => w / 100 * (c.arch[j * 2 + a] * (1 - f + j) + c.arch[j * 2 + a + 2] * (f - j));
      if (y > h + 1 || x < edge(0) - 1 || x > edge(1) + 1) spill++;
    }
    return { t, cloth, shade, spill };
  });
  return { rows, image: shots.toDataURL() };
}

test('the photographed stone covers both the robe and its shadow on either side of the screen', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'both directions and viewports on hardware');
  const ran = await withCard(chromium, baseURL, async page => {
    await page.addInitScript(stageClock);
    for (const prefix of prefixes) for (const [w, h] of [[390, 844], [1366, 768]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(prefix + route);
      await page.waitForFunction(() => !!window.paintWell);
      const { rows, image } = await page.evaluate(crossing, projection(w, h).caves[0]);
      if (process.env.MOUNTAIN_REVIEW) {
        const name = 'walk-' + (prefix ? 'ar' : 'en') + '-' + w;
        require('node:fs').writeFileSync(join(process.env.MOUNTAIN_REVIEW, 'images', name + '.png'),
          Buffer.from(image.split(',')[1], 'base64'));
        console.log(name, rows);
      }
      expect.soft(rows.filter(r => r.spill)).toEqual([]);
      expect.soft(rows[0].cloth).toBeGreaterThan(50);
      expect.soft(rows[0].shade).toBeGreaterThan(10);
      expect.soft(rows.filter(r => r.cloth > 0 && r.cloth < .75 * rows[1].cloth).length).toBeGreaterThan(1);
      expect.soft(rows.at(-1)).toMatchObject({ cloth: 0, shade: 0 });
    }
  });
  test.skip(!ran, 'hardware WebGL unavailable');
});

test('the server hint and both layers select one crop at every boundary', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'both shapes in a single session');
  const links = [...readFileSync(file('.htaccess'), 'utf8').matchAll(/Header add Link (".*") env=prayer_mountain/g)]
    .map(m => JSON.parse(m[1])).map(line => [line.match(/<([^>]+)>/)[1], line.match(/media="([^"]+)"/)[1]]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  for (const [width, height] of [[320, 568], [480, 320], [481, 320], [481, 481], [820, 1180], [1087, 1200], [1088, 1200], [1366, 768]]) {
    const mode = projection(width, height).mode;
    await page.setViewportSize({ width, height });
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', mode);
    const first = '/media/prayer/valley-first-' + mode + '.avif';
    await expect.poll(() => page.evaluate(links => {
      const picture = document.querySelector('.pv-picture');
      return { width: innerWidth, height: innerHeight,
        hints: links.filter(([, m]) => matchMedia(m).matches).map(([url]) => url),
        paint: getComputedStyle(picture).backgroundImage,
        sharp: new URL(picture.querySelector('img').currentSrc).pathname };
    }, links)).toEqual({ width, height, hints: [first], paint: expect.stringContaining(first),
      sharp: '/media/prayer/valley-' + mode + '.webp' });
  }
  await page.route('**/valley-first-*', r => r.abort());
  await page.reload();
  await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
  await expect(page.locator('.pv-plate')).toHaveCSS('opacity', '1');
  expect(await page.locator('.pv-plate').evaluate(img => img.naturalWidth)).toBe(1536);
});

// Sample the image before and after both parts of the figure are drawn. Use
// the alpha of the original, independent photograph of the foreground stones.
function foreground(rimBox) {
  const mask = document.querySelector('.pv-still-rim img');
  const canvas = document.createElement('canvas');
  const mw = canvas.width = mask.naturalWidth, mh = canvas.height = mask.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(mask, 0, 0);
  const stone = ctx.getImageData(0, 0, mw, mh).data;
  const proto = WebGL2RenderingContext.prototype, draw = proto.drawArrays;
  let before, after, cut, left, top, width, height;
  proto.drawArrays = function (...args) {
    const program = this.getParameter(this.CURRENT_PROGRAM);
    const at = key => this.getUniformLocation(program, key);
    if (!at('uRect')) return draw.apply(this, args);
    const W = this.drawingBufferWidth, H = this.drawingBufferHeight;
    if (!before) {
      const [x0, y0, w, h] = rimBox;
      const [dx, dy, z, mirror] = this.getUniform(program, at('uCam'));
      const [sx, sy, ox, oy] = this.getUniform(program, at('uCover'));
      const d = this.getUniform(program, at('uSun'))?.[3] || .36;
      const x = ((x0 - .5 + dx * (d - .36)) * z + .5 - ox) * W / sx;
      const y = ((y0 - .5 + dy * (d - .36)) * z + .5 - oy) * H / sy;
      const rw = w * z * W / sx, rh = h * z * H / sy;
      left = Math.floor(mirror ? W - x - rw : x);
      top = Math.floor(y - 1.8 * rh);
      width = Math.floor(rw);
      height = Math.min(H - top, Math.floor(2.65 * rh));
      cut = (px, py) => {
        const u = ((mirror ? W - px : px) - x) * mw / rw;
        const v = (py - y) * mh / rh;
        // A bilinear sample is on solid stone only if all four contributing
        // texels are opaque. A single nearest texel includes the antialiased edge.
        const i = Math.floor(u - .5), j = Math.floor(v - .5);
        const opaque = k => stone[4 * k + 3] > 251, k = j * mw + i;
        return i >= 0 && j >= 0 && i + 1 < mw && j + 1 < mh &&
          opaque(k) && opaque(k + 1) && opaque(k + mw) && opaque(k + mw + 1);
      };
    }
    const sample = () => {
      const bytes = new Uint8Array(width * height * 4);
      this.readPixels(left, H - top - height, width, height, this.RGBA, this.UNSIGNED_BYTE, bytes);
      return bytes;
    };
    before ??= sample();
    draw.apply(this, args);
    after = sample();
  };
  try { paintWell(6930); } finally { proto.drawArrays = draw; }
  let stones = 0, spill = 0, dark = 0, gold = 0, bright = 0;
  for (let p = 0; p < width * height; p++) {
    const i = p * 4, r = after[i], g = after[i + 1], b = after[i + 2];
    if (cut(left + p % width + .5, top + height - Math.floor(p / width) - .5)) {
      stones++;
      if (Math.abs(r - before[i]) > 6) spill++;
      if (r > 245 && g > 230 && b > 185) bright++;
    } else if (before[i] > 182 && before[i] - r > 55) {
      if (r >= 18 && r < 45 && r > g && g > b) dark++;
      if (r > 66 && r > g + 12 && g > b + 10) gold++;
    }
  }
  return { stones, spill, bright, dark, gold };
}

test('the beam preserves stone detail and curls around an opaque umber figure behind the rim', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'compare hardware pixels at phone and laptop sizes');
  const ran = await withCard(chromium, baseURL, async page => {
    await page.addInitScript(stageClock);
    await page.addInitScript(prayerCompleted, true);
    for (const [w, h] of [[390, 844], [1366, 768]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(route);
      await page.waitForFunction(() => {
        if (!window.paintWell || window.times.length !== 9) return false;
        paintWell(1000); paintWell(1001);
        return window.__VALLEY_STATE__.well > 0;
      });
      const pixels = await page.evaluate(foreground, require('../media/prayer/valley-data.json')[projection(w, h).mode].rimBox);
      if (process.env.MOUNTAIN_REVIEW) console.log('front stones', w, pixels);
      expect.soft(pixels.stones).toBeGreaterThan(1000);
      expect.soft(pixels.spill).toBe(0);
      expect.soft(pixels.bright / pixels.stones).toBeLessThan(.02);
      expect.soft(pixels.dark).toBeGreaterThan(200);
      expect.soft(pixels.gold).toBeGreaterThan(40);
    }
  });
  test.skip(!ran, 'hardware WebGL unavailable');
});

// Capture the actual composited drawing buffer in the same frame as the draw.
// The camera is at rest after 5 s. Only the stream and its reflection should
// keep moving in the middle of an unoccupied basin.
function wellFrames({ empty }) {
  const art = document.querySelector('.pv-canvas'), box = art.getBoundingClientRect();
  const pool = document.querySelector('.pv-pool').getBoundingClientRect();
  const phone = innerWidth === 390;
  const w = empty ? Math.floor(pool.width * .62) : phone ? 103 : 167;
  const h = empty ? Math.floor(pool.height * .36) : phone ? 113 : 183;
  const x = Math.round(pool.x + (pool.width - w) / 2 - box.x);
  const y = Math.round(pool.y + pool.height * (empty ? .43 : 1.4) - h - box.y);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  function capture(t) {
    paintWell(t);
    ctx.drawImage(art, -x, -y, box.width, box.height);
    return ctx.getImageData(0, 0, w, h).data;
  }
  function difference(a, b) {
    let total = 0, hard = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = .299 * Math.abs(a[i] - b[i]) + .587 * Math.abs(a[i + 1] - b[i + 1]) + .114 * Math.abs(a[i + 2] - b[i + 2]);
      total += d;
      if (d >= 64) hard++;
    }
    return { mean: total / w / h, hard };
  }
  if (empty) {
    for (let i = 1; i < 430; i++) paintWell(i * 17);
    const a = capture(7310);
    for (let i = 431; i < 820; i++) paintWell(i * 17);
    return difference(a, capture(13940));
  }
  const motion = [];
  for (const start of [5300, 7350, 9100]) {
    let a = capture(16000 + start);
    for (let t = start; t < start + (start === 5300 ? 605 : 330); t += 17) {
      const b = capture(16000 + t + 17);
      motion.push({ t, ...difference(a, b) });
      a = b;
    }
  }
  return motion;
}

test('the well stays alive, lit names remain readable and the painted gesture has no cuts', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'both projections use a real drawing buffer');
  test.setTimeout(120000);
  const ran = await withCard(chromium, baseURL, async page => {
    await page.addInitScript(stageClock);
    for (const [width, height] of [[390, 844], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.waitForFunction(() => !!window.paintWell);
      await page.evaluate(() => { paintWell(10); return document.fonts.ready; });
      const ripples = await page.evaluate(wellFrames, { empty: true });
      expect.soft(ripples.mean, 'water after seven seconds').toBeGreaterThan(2);
      const label = page.locator(innerCave(width));
      expect.soft(await label.locator('i').evaluate(e => getComputedStyle(e).backgroundImage), 'lamp on the monk').toBe('none');
      await page.evaluate(prayerCompleted, true);
      await page.waitForFunction(() => {
        if (window.times.length !== 9) return false;
        paintWell(16000); paintWell(16001);
        return window.__VALLEY_STATE__.well > 0;
      });
      await page.evaluate(() => paintWell(20600));
      const text = label.locator('span');
      await expect(text).toHaveCSS('opacity', '0');
      await label.focus();
      const opacity = () => text.evaluate(e => +getComputedStyle(e).opacity);
      expect.soft(await opacity(), 'focused').toBe(1);
      await label.evaluate(a => a.blur());
      await text.hover();
      expect.soft(await opacity(), 'pointed at').toBe(1);
      await page.mouse.down();
      expect.soft(await opacity(), 'pressed').toBe(1);
      await page.mouse.move(0, 0);
      await page.mouse.up();
      const motion = await page.evaluate(wellFrames, { empty: false });
      const hood = motion.filter(f => f.t < 7000);
      expect.soft(hood.filter(f => f.mean > 1).length, 'a gradual outline').toBeGreaterThan(15);
      expect.soft(Math.max(...hood.map(f => f.mean)), 'no flash').toBeLessThan(10);
      expect.soft(Math.max(...hood.map(f => f.hard)), 'no sudden silhouette').toBeLessThan(50);
      for (const start of [7350, 9100]) {
        const arm = motion.filter(f => f.t >= start && f.t < start + 330);
        const average = arm.reduce((sum, f) => sum + f.mean, 0) / arm.length;
        expect.soft(average, 'hand is moving').toBeGreaterThan(.15);
        expect.soft(Math.max(...arm.map(f => f.mean)) / average, 'single gesture at ' + start).toBeLessThan(1.85);
      }
    }
  });
  test.skip(!ran, 'hardware Chromium unavailable');
});

test('a late mountain style still starts the sharp picture and the blessing', async ({ page }) => {
  await page.addInitScript(instrument);
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/prayer-valley.css*', async r => { await gate; await r.continue(); });
  await page.route('**/prayer-library', async r => {
    const response = await r.fetch();
    const html = (await response.text()).replace(/<link [^>]*href="\/prayer-valley\.css[^>]*>/,
      tag => `<script>const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = ` +
        JSON.stringify(tag.match(/href="([^"]+)"/)[1]) + ';document.head.append(style)</script>');
    await r.fulfill({ response, body: html });
  });
  try {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(await page.locator('.pv-stage').evaluate(el => getComputedStyle(el).getPropertyValue('--art-height'))).toBe('');
    await page.evaluate(prayerCompleted, true);
  } finally { release(); }
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/);
  await expect(page.locator('.pv-plate')).toHaveCSS('opacity', '1');
  await expect.poll(() => page.evaluate(() => window.__VALLEY_STATE__.well)).toBeGreaterThan(0);
});

test('lamps keep burning until the blessing can start', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 590 });
  await page.addInitScript(instrument, { replay: true });
  await page.goto(route);
  await expect(page.locator('.pv-pool')).not.toBeInViewport();
  await page.waitForFunction(() => !!card.step);
  const lit = () => page.evaluate(() => window.__VALLEY_STATE__.litCaves);
  await page.evaluate(() => { for (let t = 1; t <= 120; ++t) card.step(t * 40); });
  expect(await lit()).toBeGreaterThan(0);
  await page.evaluate(prayerCompleted, true);
  await page.waitForFunction(() => card.queries.length === 9);
  await page.evaluate(() => card.step(4840));
  expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBe(0);
  expect(await lit()).toBeGreaterThan(0);
});

for (const delay of ['window load', 'a second tab', 'the ring entering view', 'the depth map']) {
  test('eight seconds in view bound the wait for ' + delay, async ({ page }) => {
    await page.clock.install();
    const outside = delay.startsWith('the ring'), loading = delay === 'window load';
    await page.setViewportSize({ width: 1366, height: outside ? 590 : 850 });
    await page.addInitScript(instrument);
    if (loading) await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => { new Image().src = '/wait-for-load.png'; });
    });
    if (delay !== 'a second tab') await page.addInitScript(prayerCompleted, true);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const url = loading ? '**/wait-for-load.png' :
      delay === 'the depth map' ? '**/valley-wide-depth.webp' : '**/prayer-blessing.js*';
    await page.route(url, async r => { await gate; await (loading ? r.abort() : r.continue()); });
    const request = page.waitForRequest(url);
    const stage = page.locator('.pv-stage'), ring = page.locator('.pv-pool');
    try {
      await page.goto(route, { waitUntil: loading ? 'domcontentloaded' : 'load' });
      if (delay === 'a second tab') {
        await expect(stage).toHaveClass(/is-live/);
        await page.evaluate(() => {
          const channel = new BroadcastChannel('scPrayerWell');
          channel.postMessage({ date: new Date().toDateString(), page: '/saint-charbel-prayer-for-anxiety' });
          channel.close();
        });
      }
      await request;
      await expect(stage).toHaveAttribute('data-well', 'waiting');
      if (outside) {
        await expect(ring).not.toBeInViewport();
        await page.clock.fastForward(10000);
        await expect(stage).toHaveAttribute('data-well', 'waiting');
        await page.evaluate(() => scrollTo(0, 220));
      }
      await expect(ring).toBeInViewport({ ratio: .5 });
      await page.waitForTimeout(80);
      await page.clock.fastForward(6900);
      await expect(stage).toHaveAttribute('data-well', 'waiting');
      await page.clock.fastForward(1200);
      await expect(stage).toHaveAttribute('data-well', 'peace', { timeout: 500 });
      await expect(stage).not.toHaveClass(/is-live|is-held/);
      await expect(page.locator('.pv-verse')).toBeVisible();
      await page.locator('.pv-still-saint').evaluate(img => img.decode());
    } finally { release(); }
    await expect(page.locator('.pv-bless-btn')).toBeVisible();
    await expect(stage).toHaveClass(/is-live/);
    expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBeGreaterThanOrEqual(10);
  });
}

test('low split windows keep the names above the picture up to the portrait boundary', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(route);
  for (const [width, height] of [[360, 400], [360, 439], [734, 343], [360, 440], [375, 548]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const head = document.querySelector('.pv-head'), art = document.querySelector('.pv-art');
      const caves = document.querySelector('.pv-caves');
      return getComputedStyle(head).position === 'absolute' ? 'overlay' :
        caves.getBoundingClientRect().bottom <= art.getBoundingClientRect().top ? 'first' : 'after';
    })).toBe(height < 440 ? 'first' : 'overlay');
  }
});

for (const t of [4200, 10500]) {
  test('an upright blessing draws the new landscape immediately at ' + t, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await waitingWell(page);
    await page.evaluate(t => card.step(t), t);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.pv-pool')).not.toBeInViewport();
    await page.waitForFunction(() => window.__VALLEY_STATE__.mode === 'wide');
    const before = await draws(page);
    await page.evaluate(t => card.step(t + 350), t);
    expect(await draws(page)).toBeGreaterThan(before);
    await expect(page.locator('.pv-stage')).not.toHaveClass(/is-held/);
    const state = await page.evaluate(() => [window.__VALLEY_STATE__.well, card.photo, document.querySelector('.pv-canvas').width]);
    expect(state[0]).toBeCloseTo(t > 10000 ? 11 : (t + 350 - 100) / 1000, 1);
    await page.evaluate(() => card.step(12050));
    await expect(page.locator('.pv-verse')).toBeVisible();
  });
}
test('a finger held over the mountain cannot undo the verse or replay', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await waitingWell(page);
  await page.mouse.move(205, 325);
  for (const t of [8200, 10000]) {
    await page.evaluate(t => card.step(t), t);
    await page.mouse.down();
    await page.evaluate(t => card.step(t + 350), t);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('.pv-stage').style.width);
    expect.soft(await page.locator('.pv-verse').evaluate(e => e.style.visibility)).toBe('');
    expect.soft(await page.locator('.pv-blessing').evaluate(e => e.style.getPropertyValue('--echo'))).toBe('');
  }
  await expect(page.locator('.pv-bless-btn')).toBeVisible({ timeout: 500 });
});

test('a hidden turn back retries a discarded first photograph', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(instrument);
  await page.addInitScript(() => {
    const close = ImageBitmap.prototype.close;
    window.released = 0;
    ImageBitmap.prototype.close = function () { released++; close.call(this); };
  });
  let release;
  const gate = new Promise(done => { release = done; });
  let calls = 0;
  await page.route('**/valley-tall-depth.webp', async r => {
    if (++calls === 1) await gate;
    await r.continue();
  });
  await page.goto(route);
  await expect.poll(() => calls).toBe(1);
  const stage = page.locator('.pv-stage');
  try {
    await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(stage).toHaveClass(/is-waiting/);
  } finally { release(); }
  await page.waitForFunction(() => released >= 3); // plants, discarded depth and mask
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(stage).not.toHaveClass(/is-waiting/);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
  await expect(stage).toHaveClass(/is-live/, { timeout: 2000 });
  expect(await page.evaluate(() => card.textures.length)).toBe(5);
});

test('an interrupted boot can restart from the page cache', async ({ page }) => {
  await page.addInitScript(instrument);
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/valley-plants.webp', async r => { await gate; await r.abort(); }, { times: 1 });
  const began = page.waitForRequest('**/valley-plants.webp');
  await page.goto(route);
  await began;
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  release();
  await expect(page.locator('.pv-canvas')).toHaveCount(0);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/, { timeout: 2000 });
});

async function oldLayout(page, noContainers = true) {
  // In a custom property even unsupported units survive parsing. Substitution
  // must still produce a usable position when a browser rejects those units.
  const legacy = text => text.replace(/(\d)(svh|cqw|cqh)\b/g, '$1unsupported')
    .replace(/@container\b/g, noContainers ? '@unsupported' : '@container')
    .replace(/container-type: inline-size/g, noContainers ? 'container-type: unknown' : 'container-type: inline-size');
  for (const path of ['**/prayer-library', '**/prayer-valley.css*']) {
    await page.route(path, async r => {
      const response = await r.fetch();
      await r.fulfill({ response, body: legacy(await response.text()) });
    });
  }
}

test('the well and portrait stay seated without container units or queries', async ({ page }) => {
  await oldLayout(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(prayerCompleted, true);
  await page.goto(route);
  for (const [width, height] of [[390, 844], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', width < 480 ? 'tall' : 'wide');
    await page.locator('.pv-still-saint').evaluate(img => img.decode());
    const boxes = await page.evaluate(() => {
      const box = s => document.querySelector('.pv-' + s).getBoundingClientRect();
      const art = box('art'), saint = box('still-saint'), pool = box('pool'), rim = box('still-rim');
      return [box('caves').bottom <= art.top, pool.height > 20, rim.width > 110,
        Math.abs(pool.x + pool.width / 2 - saint.x - saint.width * .475) < 1,
        Math.abs(pool.y + pool.height * .96 - saint.y - saint.height * .555) < 1,
        saint.y > art.y && saint.height < art.height / 2];
    });
    expect.soft(boxes, width + 'px').toEqual(Array(6).fill(true));
  }
});

test('a held turn keeps its height in engines with containers but no small viewport units', async ({ page }) => {
  await oldLayout(page, false);
  await page.setViewportSize({ width: 390, height: 844 });
  await running(page);
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/valley-wide.webp', async r => { await gate; await r.continue(); });
  try {
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.pv-stage')).toHaveClass(/is-held/);
    expect((await page.locator('.pv-art').boundingBox()).height).toBeGreaterThan(300);
  } finally { release(); }
});

for (const size of [16, 32]) test('the styled names stay put when Share arrives at ' + size + 'px', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets the real browser default and four window sizes');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: size } });
  // Let the browser apply the user's type settings at DOMContentLoaded
  // before measuring the effect of the late Share script in isolation.
  await page.route('**/prayer-library', async r => {
    const response = await r.fetch();
    await r.fulfill({ response, body: (await response.text()).replace('<script defer src="share.js', '<script async src="share.js') });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    for (const [width, height] of [[750, 340], [734, 343], [667, 331], [375, 548]]) {
      await page.setViewportSize({ width, height });
      let release;
      const gate = new Promise(done => { release = done; });
      await page.route('**/share.js*', async r => { await gate; await r.continue(); }, { times: 1 });
      const rows = () => page.locator('.pv-cave').evaluateAll(links => links.map(a => {
        const r = a.getBoundingClientRect();
        return [r.x, r.y + scrollY, r.width, r.height];
      }));
      let before;
      try {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.pv-stage[data-frame]');
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveCSS('font-size', size + 'px');
        before = await rows();
        expect(before).toHaveLength(12);
        await expect(page.locator('.pv-head .share-bar')).toHaveCount(0);
      } finally { release(); }
      await page.locator('.pv-head .share-trigger').waitFor();
      expect.soft(await rows(), width + 'px').toEqual(before);
      expect.soft(await page.evaluate(archFaults), width + 'px').toEqual([]);
    }
  } finally { await cdp.detach(); }
});

test('a plain menu and unanchored names remain usable before the scene script', async ({ page }) => {
  await page.addInitScript(() => {
    const media = matchMedia, supports = CSS.supports.bind(CSS);
    window.matchMedia = q => media(q.replace(/scripting/g, 'unknown'));
    CSS.supports = (...args) => !args.join('').includes('anchor(') && supports(...args);
  });
  for (const path of ['**/prayer-library', /\.css(\?|$)/]) await page.route(path, async r => {
    const response = await r.fetch();
    const body = (await response.text()).replace(/scripting:/g, 'unknown:').replace(/anchor\(/g, 'unknown(');
    await r.fulfill({ response, body });
  });
  for (const [width, height] of [[750, 340], [375, 548], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    let release;
    const gate = new Promise(done => { release = done; });
    await page.route('**/prayer-scene.js*', async r => { await gate; await r.continue(); }, { times: 1 });
    // The language selector can change the height of the plain header.
    // Compare each name to its lower edge to isolate the scene's own inset.
    const position = () => page.locator('.pv-cave').evaluateAll(links => links.map(el =>
      el.getBoundingClientRect().y - document.querySelector('.topbar').getBoundingClientRect().bottom));
    let before;
    try {
      await page.goto(route, { waitUntil: 'commit' });
      await page.locator('.pv-head').waitFor();
      await page.evaluate(() => document.fonts.ready);
      before = await position();
      const problems = await page.evaluate(() => {
        const bad = [], bar = document.querySelector('.topbar');
        const top = bar.getBoundingClientRect();
        if (!bar.contains(document.elementFromPoint(top.width / 2, top.bottom - 8))) bad.push('covered menu');
        if (document.querySelector('.pv-verse').offsetWidth) bad.push('early verse');
        for (const a of document.querySelectorAll('.pv-cave')) {
          const { x, y, width, height } = a.getBoundingClientRect();
          if (y < top.bottom || y + height > innerHeight) continue;
          for (const k of [.25, .5, .75])
            if (!a.contains(document.elementFromPoint(x + width * k, y + height / 2))) bad.push(a.textContent);
        }
        return bad;
      });
      expect.soft(problems, width + 'px').toEqual([]);
    } finally { release(); }
    await page.waitForLoadState('load');
    await page.waitForSelector('.pv-stage[data-frame]');
    expect.soft(await position(), width + 'px').toEqual(before);
    expect.soft(await page.locator('.topbar').evaluate(el => {
      const b = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(b.width / 2, b.bottom - 8));
    }), 'the last menu row must be above the mountain').toBe(true);
  }
});

test('the full width picture keeps the page clipped without relational selectors', async ({ page }) => {
  for (const path of ['**/prayer-library', /\.css(\?|$)/]) await page.route(path, async r => {
    const response = await r.fetch();
    await r.fulfill({ response, body: (await response.text()).replace(/:has\(/g, ':unsupported(') });
  });
  await page.goto(route);
  expect(await page.locator('body').evaluate(el => getComputedStyle(el).overflowX)).toBe('clip');
});

for (const calm of [false, true]) {
  test('the saved German choice reaches the novena with motion ' + !calm, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sc_last_explicit_language', 'de'));
    if (calm) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
    } else await running(page);
    await page.locator('.pv-cave[href$="novena"]').click();
    await expect(page).toHaveURL(/\/de\/novene$/);
  });
}

test('a second press handled by the language selector cancels the first departure', async ({ page }) => {
  await page.addInitScript(holdVisit);
  await running(page);
  const visits = [];
  page.on('request', r => { if (r.isNavigationRequest()) visits.push(new URL(r.url()).pathname); });
  await page.evaluate(() => {
    document.querySelector('.pv-cave').click();
    localStorage.setItem('sc_last_explicit_language', 'de');
    document.querySelector('.pv-cave[href$="novena"]').click();
    window.releaseVisit();
  });
  await expect(page).toHaveURL(/\/de\/novene$/);
  expect(visits).toEqual(['/de/novene']);
});

test('one unusually slow frame leaves a smooth blessing at full resolution', async ({ page }) => {
  await waitingWell(page);
  const history = await page.evaluate(() => {
    const scales = new Set();
    let t = 105;
    for (let i = 0; i < 120; i++) {
      card.step(t += i === 6 ? 310 : 16.7);
      scales.add(window.__VALLEY_STATE__.resScale);
    }
    return [...scales];
  });
  expect(history).toEqual([1]);
});

test('the opening settles without shifting the first screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) shifts.push(entry.value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await running(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(650);
  expect(await page.evaluate(() => shifts.reduce((a, b) => a + b, 0))).toBeLessThan(.1);
});

test('Safari applies the valley style a moment after load', async ({ page }) => {
  await page.addInitScript(instrument);
  await page.route('**/prayer-library', async r => {
    const response = await r.fetch();
    const html = (await response.text()).replace(/<link [^>]*href="\/prayer-valley\.css[^>]*>/,
      tag => tag.replace('<link ', '<link media="print" '));
    await r.fulfill({ response, body: html });
  });
  await page.goto(route);
  await page.waitForTimeout(80);
  await page.locator('link[href*="prayer-valley.css"]').evaluate(link => { link.media = 'all'; });
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/, { timeout: 2500 });
});

test('passing the ring shows the words while the top of the picture can still be seen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await waitingWell(page);
  await page.evaluate(() => { card.step(4300); scrollTo(0, 530); });
  await expect(page.locator('.pv-art')).toBeInViewport();
  await expect(page.locator('.pv-verse')).toBeVisible({ timeout: 1000 });
});

test('a release keeps the announcement off the page without losing its words', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await waitingWell(page);
  await page.evaluate(() => card.step(8200));
  await page.mouse.move(200, 320);
  await page.mouse.down();
  await page.evaluate(() => card.step(8500));
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('.pv-stage').style.width);
  const status = page.locator('.pv-announcement');
  await expect(status).not.toBeEmpty();
  await expect(status).toHaveCSS('position', 'absolute', { timeout: 500 });
  expect(await status.boundingBox()).toMatchObject({ width: 1, height: 1 });
  expect(await page.locator('.pv-verse').evaluate(el => el.style.visibility)).toBe('');
});

test('the first frame of light fades the ordinary lamps instead of extinguishing them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(instrument, { replay: true });
  await page.goto(route);
  await page.waitForFunction(() => !!card.step);
  const lit = () => page.evaluate(() => [...card.uLamps].reduce((s, n, i) => s + (i % 4 === 3 ? n : 0), 0));
  await page.evaluate(() => { for (let t = 1; t <= 120; ++t) card.step(t * 40); });
  const before = await lit();
  expect(before).toBeGreaterThan(2);
  await page.evaluate(prayerCompleted, true);
  await page.waitForFunction(() => card.queries.length === 9);
  await page.evaluate(() => { card.step(4820); card.step(4840); });
  expect(await lit()).toBeGreaterThan(.9 * before);
  await page.evaluate(() => card.step(5390));
  expect(await page.evaluate(() => window.__VALLEY_STATE__.litCaves)).toBe(1);
});

test('progress on a slow line keeps the full blessing', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(instrument);
  await page.addInitScript(prayerCompleted, true);
  const files = ['**/valley-plants.webp', '**/charbel-arms.webp'];
  const open = [];
  for (const path of files) {
    const gate = new Promise(done => open.push(done));
    await page.route(path, async r => { await gate; await r.continue(); });
  }
  const requests = files.map(path => page.waitForRequest(path));
  try {
    await page.goto(route);
    for (const [i, request] of requests.entries()) {
      await request;
      await page.clock.fastForward(4900);
      expect(await page.locator('.pv-stage').getAttribute('data-well')).toBe('waiting');
      open[i]();
    }
    await page.waitForFunction(() => window.__VALLEY_STATE__.well > 0);
    expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBeLessThan(5);
  } finally { open.forEach(resolve => resolve()); }
});

test('leaving an unseen well does not consume the blessing', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 590 });
  await running(page);
  await page.evaluate(prayerCompleted, true);
  await page.waitForFunction(() => card.queries.length === 9);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
  expect(await page.evaluate(() => JSON.parse(sessionStorage.scPrayerWell).seen)).toBeFalsy();
});

test('a cancelled renderer accepts a new prayer before the cached page is shown', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await running(page);
  await page.locator('.pv-canvas').dispatchEvent('webglcontextlost');
  await expect(page.locator('.pv-canvas')).toHaveCount(0);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await page.evaluate(prayerCompleted, true);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/, { timeout: 2500 });
  await page.waitForFunction(() => window.__VALLEY_STATE__.well > 0);
  expect(await page.evaluate(() => window.__VALLEY_STATE__.well)).toBeLessThan(5);
});

test('a hidden return to the loaded shape releases the held canvas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await running(page);
  let release;
  const gate = new Promise(done => { release = done; });
  const url = '**/valley-wide-depth.webp';
  await page.route(url, async r => { await gate; await r.continue(); });
  const request = page.waitForRequest(url);
  try {
    await page.setViewportSize({ width: 844, height: 390 });
    await request;
    await expect(page.locator('.pv-stage')).toHaveClass(/is-held/);
    await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.pv-stage')).not.toHaveClass(/is-waiting/);
  } finally { release(); }
  await page.waitForFunction(() => card.textures.length >= 5);
  await page.waitForTimeout(100);
  await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
  await expect(page.locator('.pv-stage')).toHaveClass(/is-live/, { timeout: 1500 });
  await expect(page.locator('.pv-stage')).not.toHaveClass(/is-held/);
  await moving(page);
});

test('a slow change of photograph keeps the moment when the water stays in view', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1260 });
  await waitingWell(page);
  const pool = page.locator('.pv-pool');
  await expect(pool).toBeInViewport({ ratio: .3 });
  await page.evaluate(() => card.step(3100));
  let release;
  const held = new Promise(done => { release = done; });
  await page.route('**/valley-wide.webp', async r => { await held; await r.continue(); });
  try {
    await page.setViewportSize({ width: 1120, height: 790 });
    await expect(page.locator('.pv-stage')).toHaveClass(/is-held/);
  } finally { release(); }
  await page.waitForFunction(() => window.__VALLEY_STATE__.mode === 'wide');
  await expect(pool).toBeInViewport({ ratio: .3 });
  // Four seconds of network time pass between the two recorded draws.
  const time = t => page.evaluate(t => { card.step(t); return window.__VALLEY_STATE__.well; }, t);
  expect(await time(7100)).toBeCloseTo(3, 1);
  expect(await time(7600)).toBeCloseTo(3.5, 1);
  await time(13100);
  await expect(page.locator('.pv-verse')).toBeVisible();
});
