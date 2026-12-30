// The control lives in the same header on very different pages. Everything stays local.
const { test, expect } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
const labels = require('../locales/en/common.json');
const urls = ['/', '/ar/', '/saint-charbel-novena-day-9', '/ar/novena', '/history', '/saints', '/news', '/ar/news',
  '/angel-prayers', '/store', '/rosary-minibook', '/testimonies'];
const button = '.sc-motion';
test.use({ serviceWorkers: 'block', launchOptions: async ({ browserName }, use) => {
  if (browserName !== 'chromium') return use({});
  await use({ args: process.platform === 'darwin'
    ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
} });
test.beforeEach(async ({ page, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'The tests also check four widths and two text sizes.');
  test.setTimeout(60000);
  await page.context().route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, route => route.abort());
  await arabicLetters(page);
  await page.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { runner: 'look' };
    window.draws = {};
    // On the build server run the real shaders on its software card too.
    if (window.WebGL2RenderingContext) {
      const read = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (p) {
        const value = read.call(this, p);
        return p === 0x9246 && /swiftshader|llvmpipe/i.test(value) ? 'QA' : value;
      };
    }
    function count(proto, keys) {
      for (const key of keys) {
        const draw = proto?.[key];
        if (draw) proto[key] = function (...args) {
          const el = this.canvas;
          if (el?.isConnected) {
            const name = el.className || el.parentElement.className;
            window.draws[name] = (window.draws[name] || 0) + 1;
          }
          return draw.apply(this, args);
        };
      }
    }
    count(window.WebGL2RenderingContext?.prototype, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']);
    count(window.CanvasRenderingContext2D?.prototype, ['clearRect']);
  });
});
async function open(page, path) {
  await page.goto(path);
  await expect(page.locator(button)).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
}
for (const path of urls) test('one clear, named target on ' + path, async ({ page }) => {
  await open(page, path);
  const lang = await page.evaluate(() => document.documentElement.lang), words = require('../locales/' + lang + '/common.json');
  const control = page.locator(button);
  if (lang === 'ar' || lang === 'de') {
    await expect(control).toBeHidden();
    await expect(page.locator('#sc-bar .sc-menu-btn')).toBeVisible();
    return;
  }
  await expect(control).toHaveAccessibleName(words['motion.stop']);
  for (const px of [16, 32]) {
    await page.evaluate(px => document.documentElement.style.fontSize = px + 'px', px);
    for (const [width, height] of [[320, 568], [390, 664], [820, 1180], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const error = await control.evaluate((el, size) => {
        const box = el.getBoundingClientRect();
        const light = color => color.match(/\d+/g).slice(0, 3).reduce((total, n, i) => {
          const c = n / 255;
          return total + [.2126, .7152, .0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        }, .05);
        const disc = getComputedStyle(el, '::before'), ink = light(disc.color), ground = light(disc.backgroundColor);
        if (Math.max(ink, ground) / Math.min(ink, ground) < 3 || parseFloat(disc.borderRadius) < 50) return 'button contrast or shape';
        if (innerWidth !== size || box.width < 44 || box.height < 44 || box.left < 0 || box.top < 0 || box.right > innerWidth) return box.toJSON();
        for (const x of [box.left + 4, box.right - 4, box.left + 22]) {
          for (const y of [box.top + 12, box.bottom - 12, box.top + 22]) {
            if (!el.contains(document.elementFromPoint(x, y))) return [x, y, document.elementFromPoint(x, y)?.className];
          }
        }
        for (const node of document.querySelectorAll('#sc-bar :is(a, button, select, img)')) {
          if (node === el || node.closest('.sc-menu-sheet')) continue;
          const r = node.getBoundingClientRect();
          if (r.width && r.height && r.right > box.left + .5 && r.left < box.right - .5 && r.top < box.bottom && r.bottom > box.top)
            return [node.className, r.toJSON(), box.toJSON()];
        }
        return null;
      }, width);
      expect(error, path + ' at ' + width + ' and ' + px).toBeNull();
    }
  }
  await control.focus();
  await page.keyboard.press('Space');
  await expect(control).toHaveAccessibleName(words['motion.play']);
  await page.keyboard.press('Enter');
  await expect(control).toHaveAccessibleName(words['motion.stop']);
});
test('a stop survives reload, page and language changes, and the system always wins', async ({ page }) => {
  await open(page, '/news');
  await page.locator(button).click();
  await page.reload();
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.play']);
  await open(page, '/ar/novena');
  await expect(page.locator(button)).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
  await open(page, '/de/');
  await expect(page.locator(button)).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
  await open(page, '/fr/neuvaine');
  const fr = require('../locales/fr/common.json');
  await expect(page.locator(button)).toHaveAccessibleName(fr['motion.play']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator(button)).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator(button)).toHaveAccessibleName(fr['motion.play']);
  await page.locator(button).click();
  await open(page, '/');
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.stop']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator(button)).toBeHidden();
  await page.reload();
  await expect(page.locator('#sc-bar')).toBeVisible();
  await expect(page.locator(button)).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
});
test('the angel lands at once when stopped and skips the journey on a return visit', async ({ page }) => {
  const view = page.locator('.angel-view');
  const state = () => view.locator('canvas').evaluate(el => el.scene.state);
  await open(page, '/angel-prayers');
  await expect(view).toHaveClass(/is-live/, { timeout: 15000 });
  const start = await state();
  expect(start.time).toBeLessThan(start.way);
  await page.locator(button).click();
  await page.waitForTimeout(500);
  const still = await state();
  expect(still.drawing).toBe(false);
  expect(still.time).toBeGreaterThanOrEqual(start.way);
  await page.waitForTimeout(600);
  expect((await state()).time).toBe(still.time);
  await page.reload();
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.play']);
  await expect(view).toHaveClass(/is-whole/);
  await expect.poll(() => view.locator('img').evaluate(img => img.complete && img.naturalWidth && img.currentSrc)).toMatch(/angel-whole-/);
  await page.waitForTimeout(600);
  expect((await state()).ready).toBe(false);
  expect(await page.evaluate(() => Object.keys(window.draws))).toEqual([]);
  await page.locator(button).click();
  await expect(view).toHaveClass(/is-live/, { timeout: 15000 });
  const moving = await state();
  expect(moving.time).toBeGreaterThanOrEqual(moving.way);
  await expect.poll(async () => (await state()).time).toBeGreaterThan(moving.time + .3);
});

test('a late translation script cannot start a sky before the remembered stop', async ({ page }) => {
  // On All Saints the deferred navigation script precedes the translation script.
  await page.addInitScript(() => localStorage.setItem('scStill', '1'));
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/translate.js*', async r => { await gate; await r.continue(); });
  try {
    await page.goto('/all-saints-and-all-souls', { waitUntil: 'commit' });
    await expect(page.locator('html')).toHaveClass(/sc-vigil/);
    await page.waitForTimeout(500);
    await expect(page.locator('.living-sky')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.play']);
  await expect(page.locator('.living-sky')).toHaveClass(/is-lit/, { timeout: 15000 });
  await page.waitForTimeout(500);
  const still = await page.evaluate(() => window.draws);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.draws)).toEqual(still);
});

test('the choice works with storage closed', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('', 'SecurityError'); } }));
  await open(page, '/saints');
  await page.locator(button).click();
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.play']);
  await page.locator(button).click();
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.stop']);
});
for (const path of ['/', '/saint-charbel-novena-day-9', '/news', '/store', '/angel-prayers', '/testimonies']) {
  test('the picture settles and can move again on ' + path, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, path);
    if (path === '/testimonies') await page.locator('[data-letters-globe]').scrollIntoViewIfNeeded();
    const count = () => page.evaluate(() => Object.values(window.draws).reduce((a, b) => a + b, 0));
    await expect.poll(count, { timeout: 10000 }).toBeGreaterThan(8);
    const control = page.locator(button);
    await control.evaluate(el => el.click());
    await page.waitForTimeout(500);
    const still = await page.evaluate(() => window.draws);
    await page.mouse.move(210, 250);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.draws)).toEqual(still);
    const before = await count();
    await control.evaluate(el => el.click());
    await expect.poll(count, { timeout: 8000 }).toBeGreaterThan(before + 3);
  });
}

for (const [path, section] of [['/', '#monthly-prayer'], ['/store', '#candlelight']]) {
  test('a scene first seen after stopping stays still at ' + section, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, path);
    const count = () => page.evaluate(() => Object.values(window.draws).reduce((a, b) => a + b, 0));
    await expect.poll(count, { timeout: 10000 }).toBeGreaterThan(8);
    const control = page.locator(button);
    await control.click();
    await page.locator(section).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    // A new section can paint its finished picture once.
    await page.waitForTimeout(800);
    const still = await count();
    await page.mouse.move(135, 322);
    await page.waitForTimeout(600);
    expect(await count()).toBe(still);
    await control.evaluate(el => el.click());
    await expect.poll(count, { timeout: 10000 }).toBeGreaterThan(still + 3);
  });
}

test('the real rack settles even mid-glide and the same clothes still turn', async ({ page }) => {
  const { shop, CATALOG, COLLECTIONS } = require('./helpers/shop');
  const handles = ['charbel-boxy-tee', 'iron-boxy-tee', 'still-boxy-tee', 'found-boxy-tee', 'grace-oversized-hoodie'];
  const rows = handles.map(h => [h, h, { 'S / Black': 48 }, ['back', 'front'].map(side => 'MS-' + h + '-tone_black-' + side + '.png'), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] });
  store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await page.route('https://cdn.shopify.com/**', r => r.fulfill({ path: 'media/store/vespers/StillT.webp', contentType: 'image/webp' }));
  await open(page, '/store');
  await page.locator('#vespers').scrollIntoViewIfNeeded();
  await expect(page.locator('#vespers')).toHaveClass(/rail-live/, { timeout: 15000 });
  const count = () => page.evaluate(() => window.draws['rail-canvas'] || 0);
  await expect.poll(count).toBeGreaterThan(10);
  await page.locator('.rail-next').click();
  await page.locator(button).evaluate(el => el.click());
  await page.waitForTimeout(500);
  const rest = await count();
  const rail = page.locator('#vespers .rail');
  await rail.hover();
  await expect(rail).toHaveCSS('cursor', 'pointer');
  await page.mouse.move(2, 2);
  await page.waitForTimeout(650);
  expect(await count()).toBe(rest);
  await page.locator('.rail-flip').click();
  await expect.poll(count).toBeGreaterThan(rest);
  await page.locator(button).evaluate(el => el.click());
  const before = await count();
  await page.locator('.rail-prev').click();
  await expect.poll(count).toBeGreaterThan(before + 100);
});

// Record the values the GPU actually receives. A static picture should not have a live clock.
for (const [route, room, flame] of [['/news', false, false], ['/saint-charbel-novena-day-9', true, true], ['/ar/novena', true, false]]) {
  test('drift rests in five seconds and returns briefly on ' + route, async ({ page }) => {
    if (room && !flame) await page.route('**/prayer-room.js*', async r => {
      const response = await r.fetch();
      await r.fulfill({ response, body: (await response.text()).replace('const KEEP_FLAME = true;', 'const KEEP_FLAME = false;') });
    });
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype, draw = proto.drawArrays, location = proto.getUniformLocation;
      const names = new WeakMap(), uniforms = {};
      window.samples = [];
      proto.getUniformLocation = function (program, key) {
        const value = location.call(this, program, key);
        if (value) names.set(value, key);
        return value;
      };
      for (const k of ['uniform1f', 'uniform3f', 'uniform4f']) {
        const send = proto[k];
        proto[k] = function (loc, ...values) {
          uniforms[names.get(loc)] = values;
          return send.call(this, loc, ...values);
        };
      }
      proto.drawArrays = function (...args) {
        if (this.canvas.closest('.prayer-room,.living-sky')) window.samples.push({ t: performance.now(), ...uniforms });
        return draw.apply(this, args);
      };
    });
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, route);
    await page.waitForFunction(() => window.samples.length > 1);
    await page.waitForFunction(() => performance.now() >= window.samples[0].t + 5150);
    const frames = () => page.evaluate(() => window.samples.length);
    const before = await frames();
    await page.mouse.move(50, 165);
    await page.waitForTimeout(1300);
    const result = await page.evaluate(() => window.samples);
    const first = result[0], atRest = result[before - 1], last = result.at(-1);
    const drift = room ? 'uDrift' : 'uTime';
    expect(atRest[drift][0]).toBeGreaterThan(first[drift][0] + 1);
    expect(last[drift]).toEqual(atRest[drift]);
    if (flame) {
      expect(last.uTime[0]).toBeGreaterThan(atRest.uTime[0] + .6);
      expect(last.uEye).toEqual(atRest.uEye);
      expect(last.uDawn).toEqual(atRest.uDawn);
      expect(result.length - before).toBeGreaterThan(4);
      expect(result.length - before).toBeLessThanOrEqual(Math.ceil((last.t - atRest.t) / 50) + 1);
    } else expect(result.length).toBe(before);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(250);
    const away = await frames();
    await page.waitForTimeout(350);
    expect(await frames()).toBe(away);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(frames).toBeGreaterThan(away + 3);
    await page.waitForTimeout(2600);
    const again = await page.evaluate(d => window.samples.at(-1)[d], drift);
    expect(again[0]).toBeGreaterThan(last[drift][0]);
    await page.waitForTimeout(400);
    expect(await page.evaluate(d => window.samples.at(-1)[d], drift)).toEqual(again);
  });
}

test('the floating bar keeps every 44 pixel target separate in all twelve languages', async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 320, height: 568 });
  for (const code of Object.keys(require('../locales/registry.json').locales)) {
    const words = require('../locales/' + code + '/common.json');
    await open(page, code === 'en' ? '/' : '/' + code + '/');
    const control = page.locator(button);
    if (code === 'ar' || code === 'de') {
      await expect(control).toBeHidden();
      await expect(control).not.toHaveAttribute('aria-label', /.+/);
      await expect(page.locator('#sc-bar .sc-menu-btn')).toBeVisible();
      continue;
    }
    await expect(control).toHaveAccessibleName(words['motion.stop']);
    await control.click();
    await expect(control).toHaveAccessibleName(words['motion.play']);
    await page.evaluate(() => scrollTo({ top: 1750, behavior: 'instant' }));
    await page.waitForTimeout(150);
    await page.evaluate(() => scrollBy({ top: -450, behavior: 'instant' }));
    await expect(page.locator('html')).toHaveClass(/sc-menu-afloat/);
    for (const size of [16, 32]) {
      await page.evaluate(px => document.documentElement.style.fontSize = px + 'px', size);
      await page.waitForTimeout(100);
      const collisions = await control.evaluate(el => {
        const box = el.getBoundingClientRect();
        const others = document.querySelectorAll('#sc-bar .sc-menu-btn, #sc-bar .brand, #sc-bar .sc-menu-tools > *');
        return Array.from(others).filter(node => {
          const r = node.getBoundingClientRect();
          return r.width && r.right > box.left + .5 && r.left < box.right - .5;
        }).map(e => e.className);
      });
      expect(collisions, code + ' at ' + size).toEqual([]);
    }
    await control.evaluate(el => el.click());
  }
});

test('the shared vigil script keeps its 100 byte allowance under the 24.5 KiB limit', () => {
  // R108 counts the bytes with Node 20, whose gzip output can differ from the Mac's.
  const code = require('node:fs').readFileSync(require.resolve('../vigil.js'));
  const size = require('node:zlib').gzipSync(code, { level: 9 }).length;
  expect(size + 100).toBeLessThanOrEqual(24.5 * 1024);
});

for (const path of ['/art', '/art/lebanese-saints']) {
  test('stopping in a gallery keeps the room and picture controls on ' + path, async ({ page }) => {
    await open(page, path);
    const gallery = page.locator('[data-gallery]'), canvas = gallery.locator('canvas');
    const next = page.locator('.gallery-go'), room = page.locator('.gallery-words p');
    const draws = () => page.evaluate(() => window.draws['gallery-scene'] || 0);
    await expect(canvas).toBeVisible({ timeout: 20000 });
    await next.click();
    await expect(gallery).toHaveClass(/is-inside/);
    await expect.poll(draws).toBeGreaterThan(20);
    const position = await room.innerText();
    await page.locator(button).evaluate(el => el.click());
    await page.waitForTimeout(500);
    const stopped = await draws();
    await page.mouse.move(183, 216);
    await page.waitForTimeout(650);
    expect(await draws()).toBe(stopped);
    await expect(canvas).toBeInViewport();
    await expect(room).toHaveText(position);
    await next.click();
    await expect(room).not.toHaveText(position);
    await expect.poll(draws).toBeGreaterThan(stopped);
    await page.waitForTimeout(500);
    const second = await draws();
    await page.waitForTimeout(500);
    expect(await draws()).toBe(second);
    await page.locator(button).evaluate(el => el.click());
    await expect.poll(draws).toBeGreaterThan(second + 100);
  });
}
