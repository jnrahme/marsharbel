// The control lives in the same header on very different pages. Everything stays local.
const { test, expect: ask } = require('@playwright/test');
// The build server has no graphics card. It runs the real shaders in software, many times slower, and shares its processor.
// What a page does stays the same there, only the patience is longer.
// SOFT_CARD=1 does the same on a Mac.
const soft = process.platform !== 'darwin' || !!process.env.SOFT_CARD, wait = ms => soft ? ms * 5 : ms, expect = soft ? ask.configure({ timeout: 30000 }) : ask;
const arabicLetters = require('./helpers/arabic-letters');
const labels = require('../locales/en/common.json');
const urls = ['/', '/ar/', '/saint-charbel-novena-day-9', '/ar/novena', '/history', '/saints', '/news', '/ar/news',
  '/angel-prayers', '/store', '/rosary-minibook', '/testimonies'];
const button = '.sc-motion';
// Here and not only in the hook: on a busy machine the new window itself can take longer than the usual 30 seconds.
test.describe.configure({ timeout: soft ? 300000 : 60000 });
test.use({ serviceWorkers: 'block', launchOptions: async ({ browserName }, use) => {
  if (browserName !== 'chromium') return use({});
  await use({ args: soft
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
} });
test.beforeEach(async ({ context, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'The tests also check four widths and two text sizes.');
  await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, route => route.abort());
  await arabicLetters(context);
  await context.addInitScript(() => {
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
// A picture that arrives late is painted into a still scene once. On a computer without a graphics card seconds can lie between two of them.
const quiet = page => page.waitForLoadState('networkidle', { timeout: wait(8000) }).catch(() => {});
async function rested(read) {
  let was = await read(), since = Date.now();
  await expect.poll(async () => {
    const count = await read();
    if (count !== was) { was = count; since = Date.now(); }
    return Date.now() - since;
  }, { timeout: 90000, intervals: [120] }).toBeGreaterThan(soft ? 6000 : 1200);
  return was;
}
// A stopped scene has painted its finished picture and does not answer the mouse. Without a graphics card pictures come up to a second apart,
// and one that waited for its file can come many seconds later. Then the scene is asked again, three times at most: one that moves or answers never passes.
async function deaf(page, read, move) {
  for (let left = soft ? 3 : 1; left--;) {
    const still = await read();
    await move();
    await page.waitForTimeout(650);
    const now = await read();
    if (now === still || !left) return expect(now, 'pictures of a stopped scene').toBe(still);
    await rested(read);
  }
}
// Without a graphics card one picture of a large window can take a minute on the phone, whose screen is three times as fine.
// There the phone checks the narrow windows and the laptop the wide ones. Everywhere else both check all of them.
const windows = (narrow, all = [[320, 568], [390, 664], [820, 1180], [1366, 768]]) => soft ? all.filter(([width]) => width < 800 === narrow) : all;
for (const path of urls) test('one clear, named target on ' + path, async ({ page }, info) => {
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
    for (const [width, height] of windows(info.project.name === 'phone')) {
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
test('a page that the browser itself translates keeps the button and its words', async ({ page }) => {
  await open(page, '/news');
  const control = page.locator(button), speak = lang => page.evaluate(lang => { document.documentElement.lang = lang; }, lang);
  await expect(control).toHaveAccessibleName(labels['motion.stop']);
  // Chrome writes the language it translates into on the page. The site has no words in Dutch.
  await speak('nl');
  await control.click();
  await expect(control).toBeVisible();
  await expect(control).toHaveAccessibleName(labels['motion.play']);
  await control.click();
  await expect(control).toHaveAccessibleName(labels['motion.stop']);
  // Arabic is a language of the site whose two words still wait for a native reader. No button there with English words.
  await speak('ar');
  await expect(control).toBeHidden();
  await speak('en');
  await expect(control).toBeVisible();
});
test('a page that is translated before its first scene still gets the button', async ({ page }) => {
  // The home page leads here. The mountain is out of sight, so it asks for the button only when the visitor goes up to it.
  await page.goto('/prayer-library#find-a-prayer');
  await expect(page.locator('#sc-bar .sc-menu-btn')).toBeVisible();
  await page.waitForLoadState('load');
  await page.waitForTimeout(600);
  await expect(page.locator(button)).toHaveCount(0);
  await page.evaluate(() => { document.documentElement.lang = 'nl'; scrollTo({ top: 0, behavior: 'instant' }); });
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.stop'], { timeout: wait(15000) });
  await expect(page.locator(button)).toBeVisible();
});
for (const lang of ['nl', 'fr']) for (const moment of ['before the menu is here', 'before any script runs']) test(`a page that is translated ${moment} still gets the menu and the button: ${lang}`, async ({ page }) => {
  // The site has no words in Dutch. It has French ones, but the links of this page stay the links of the English page.
  let words; const hold = new Promise(done => { words = done; });
  await page.route('**/menu-words.js*', async route => { await hold; await route.continue(); });
  // A translating service can send the page with its own language in it. The address of the page stays.
  if (moment === 'before any script runs') await page.addInitScript(lang => new MutationObserver((_, watch) => {
    if (!document.querySelector('script[src*="nav.js"]')) return;
    watch.disconnect();
    document.documentElement.lang = window.translated = lang;
  }).observe(document, { childList: true, subtree: true }), lang);
  await page.goto('/news', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('script[src^="/menu-words.js"]')).toBeAttached(); // nav.js has asked for its words.
  if (moment === 'before the menu is here') await page.evaluate(lang => { document.documentElement.lang = lang; }, lang);
  else expect(await page.evaluate(() => window.translated), 'the language was another one before nav.js ran').toBe(lang);
  await expect(page.locator('#sc-bar')).toHaveCount(0);
  words();
  await expect(page.locator('#sc-bar .sc-menu-btn')).toBeVisible();
  await expect(page.locator('#sc-bar .sc-menu-btn')).toHaveText(labels['navigation.menu']);
  await expect(page.locator('.sc-menu-tote')).toHaveJSProperty('hidden', false);
  await expect(page.locator(button)).toBeVisible();
  if (lang === 'nl') await expect(page.locator(button)).toHaveAccessibleName(labels['motion.stop']);
});
test('the wish of the system arrives also while the scenes keep asking for it', async ({ page }) => {
  await open(page, '/saint-charbel-novena-day-9');
  await expect(page.locator(button)).toBeVisible();
  // Chromium says nothing to a list that somebody has read between the change and its news. Read it all the time.
  await page.evaluate(() => {
    const { port1, port2 } = new MessageChannel();
    window.heard = [];
    window.scMotion().addEventListener('change', () => window.heard.push(window.scMotion().matches));
    port1.onmessage = () => { void window.scMotion().matches; port2.postMessage(0); };
    port2.postMessage(0);
  });
  for (const still of [true, false, true, false]) {
    await page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
    await expect(page.locator(button)).toBeVisible({ visible: !still, timeout: wait(2000) });
    await expect(page.locator('html[data-sc-still]')).toHaveCount(still ? 1 : 0, { timeout: wait(2000) });
  }
  expect(await page.evaluate(() => window.heard)).toEqual([true, false, true, false]);
});
test('the button is gone with the wish of the system itself, not only when the script has heard of it', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('.sc-motion');
  await expect(button).toBeVisible();
  await button.focus();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // As in the one frame before the news reaches the script.
  await button.evaluate(el => { el.hidden = false; });
  await expect(button).toBeHidden();
  expect(await button.evaluate(el => { el.focus(); return document.activeElement === el; })).toBe(false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(button).toBeVisible();
});

test('a saved stop also holds where no scene asks for it', async ({ page }) => {
  await page.goto('/robots.txt');
  await page.evaluate(() => localStorage.setItem('scStill', '1'));
  // As without a network after an update: the scene and the script of the cards are missing, the style sheet is there.
  await page.route(/\/(living-sky|media-motion|prayer-room|letters-globe)\.js/, route => route.abort());
  for (const [path, card] of [['/gallery', '.gallery-page figure'], ['/videos', '.media-hub .grid-2 > .card'], ['/music', '.media-hub .song-links li'], ['/stories', '.promo-card.reveal']]) {
    await page.goto(path);
    await expect(page.locator('html'), path).toHaveAttribute('data-sc-still', '');
    await expect(page.locator(button), 'nothing here can be started').toBeHidden();
    const seen = await page.locator(card).evaluateAll(async all => {
      const el = all.find(e => e.getBoundingClientRect().top > innerHeight + 40) || all.at(-1), steps = [];
      scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight, behavior: 'instant' });
      for (let i = 0; i < 6; i++) { scrollBy({ top: 24, behavior: 'instant' }); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); const style = getComputedStyle(el); steps.push([style.opacity, style.translate, style.scale]); }
      return [...new Set(steps.map(String))];
    });
    expect(seen, path + ': it is simply there').toHaveLength(1);
    expect(seen[0].split(',')[0], path).toBe('1');
  }
});
test('after the colors of the system there is no button until a scene can run again', async ({ page }) => {
  await open(page, '/saint-charbel-novena-day-9');
  await expect(page.locator(button)).toBeVisible();
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(page.locator(button)).toBeHidden();
  await page.emulateMedia({ forcedColors: 'none' });
  await expect(page.locator('html')).toHaveAttribute('data-sc-still', '');
  await expect(page.locator(button)).toBeHidden();
  await page.reload();
  await expect(page.locator(button)).toHaveAccessibleName(labels['motion.stop']);
});
test('a printed candle hears a stop that is pressed in another window', async ({ page, context }) => {
  for (const name of ['charbel', 'heart', 'joseph', 'mary', 'michael']) {
    await page.goto('/light/' + name);
    const flame = page.locator('.flame');
    await expect(flame).not.toHaveCSS('animation-name', 'none');
    const other = await context.newPage();
    await other.goto('/robots.txt');
    await other.evaluate(() => localStorage.setItem('scStill', '1'));
    await expect(flame, name).toHaveCSS('animation-name', 'none', { timeout: wait(2000) });
    await other.evaluate(() => localStorage.removeItem('scStill'));
    await other.close();
    await expect(flame, 'and it does not begin anew').toHaveCSS('animation-name', 'none');
  }
});
test('the angel lands at once when stopped and skips the journey on a return visit', async ({ page }) => {
  const view = page.locator('.angel-view');
  const state = () => view.locator('canvas').evaluate(el => el.scene.state);
  await open(page, '/angel-prayers');
  await expect(view).toHaveClass(/is-live/, { timeout: wait(15000) });
  expect((await state()).place, 'it begins with the Earth').toBe(0);
  const height = () => page.evaluate(() => document.documentElement.scrollHeight), long = await height();
  await page.locator(button).click();
  await page.waitForTimeout(500);
  const still = await state();
  expect(still.drawing).toBe(false);
  expect(still.place, 'his foot is there').toBe(1);
  expect(long - await height(), 'and no empty stretch is left').toBeGreaterThan(page.viewportSize().height * 5);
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
  await expect(view).toHaveClass(/is-live/, { timeout: wait(15000) });
  const moving = await state();
  expect(moving.place, 'he stands where he stood').toBe(1);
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
  await expect(page.locator('.living-sky')).toHaveClass(/is-lit/, { timeout: wait(15000) });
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
    await expect.poll(count, { timeout: wait(10000) }).toBeGreaterThan(8);
    const control = page.locator(button);
    await control.evaluate(el => el.click());
    if (soft) await rested(count); else await page.waitForTimeout(500);
    await deaf(page, count, () => page.mouse.move(210, 250));
    const before = await count();
    await control.evaluate(el => el.click());
    await expect.poll(count, { timeout: wait(8000) }).toBeGreaterThan(before + 3);
  });
}

for (const [path, section] of [['/', '#monthly-prayer'], ['/store', '#candlelight']]) {
  test('a scene first seen after stopping stays still at ' + section, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, path);
    const count = () => page.evaluate(() => Object.values(window.draws).reduce((a, b) => a + b, 0));
    await expect.poll(count, { timeout: wait(10000) }).toBeGreaterThan(8);
    const control = page.locator(button);
    await control.click();
    await page.locator(section).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    // A new section can paint its finished picture once.
    await page.waitForTimeout(800);
    await rested(count);
    await deaf(page, count, () => page.mouse.move(135, 322));
    const still = await count();
    await control.evaluate(el => el.click());
    await expect.poll(count, { timeout: wait(10000) }).toBeGreaterThan(still + 3);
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
  await expect(page.locator('#vespers')).toHaveClass(/rail-live/, { timeout: wait(15000) });
  const count = () => page.evaluate(() => window.draws['rail-canvas'] || 0);
  await expect.poll(count).toBeGreaterThan(10);
  await page.locator('.rail-next').click();
  await page.locator(button).evaluate(el => el.click());
  await page.waitForTimeout(500);
  await rested(count);
  const rail = page.locator('#vespers .rail');
  await deaf(page, count, async () => {
    await rail.hover();
    await expect(rail).toHaveCSS('cursor', 'pointer');
    await page.mouse.move(2, 2);
  });
  const rest = await count();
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
    const drift = room ? 'uDrift' : 'uTime';
    // Slow pictures: wait for the scene's own clock, not for ours.
    const steady = () => soft && (flame ? page.waitForFunction(key => {
      const tail = window.samples.slice(-6);
      return tail.length > 5 && tail.every(one => one[key][0] === tail[0][key][0]);
    }, drift, { timeout: 90000 }) : rested(frames));
    await steady();
    const before = await frames();
    await page.mouse.move(50, 165);
    await page.waitForTimeout(wait(1300));
    const result = await page.evaluate(() => window.samples);
    const first = result[0], atRest = result[before - 1], last = result.at(-1);
    // The clock of a scene takes at most a twentieth of a second from one picture. Slow pictures bring it less far in the same time.
    expect(atRest[drift][0]).toBeGreaterThan(first[drift][0] + (soft ? .3 : 1));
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
    // On a slow machine one last picture may still be under way when the scene leaves the window.
    const away = soft ? await rested(frames) : await frames();
    await page.waitForTimeout(350);
    expect(await frames()).toBe(away);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(frames).toBeGreaterThan(away + 3);
    await page.waitForTimeout(wait(2600));
    await steady();
    const again = await page.evaluate(d => window.samples.at(-1)[d], drift);
    expect(again[0]).toBeGreaterThan(last[drift][0]);
    await page.waitForTimeout(400);
    expect(await page.evaluate(d => window.samples.at(-1)[d], drift)).toEqual(again);
  });
}

test('the floating bar keeps every 44 pixel target separate in all twelve languages', async ({ context }) => {
  test.setTimeout(soft ? 300000 : 150000);
  async function check(page, code) {
    await page.setViewportSize({ width: 320, height: 568 });
    const words = require('../locales/' + code + '/common.json');
    await open(page, code === 'en' ? '/' : '/' + code + '/');
    const control = page.locator(button);
    if (code === 'ar' || code === 'de') {
      await expect(control).toBeHidden();
      await expect(control).not.toHaveAttribute('aria-label', /.+/);
      await expect(page.locator('#sc-bar .sc-menu-btn')).toBeVisible();
      return;
    }
    await expect(control).toHaveAccessibleName(words['motion.stop']);
    await control.click();
    await expect(control).toHaveAccessibleName(words['motion.play']);
    // WebKit can deliver both moves in a single frame under load. The bar
    // must see the downward scroll before the reader changes direction.
    const down = await page.evaluate(() => new Promise(resolve => {
      addEventListener('scroll', () => requestAnimationFrame(() => requestAnimationFrame(() => resolve(scrollY))), {once:true});
      scrollTo({ top: 1750, behavior: 'instant' });
    }));
    expect(down).toBeGreaterThan(1300);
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
    await expect(control).toHaveAccessibleName(words['motion.stop']);
  }
  // Close each homepage before loading the next. Keeping twelve graphics
  // scenes in the tab's history can exhaust WebKit's graphics contexts.
  for (const code of Object.keys(require('../locales/registry.json').locales)) {
    const page = await context.newPage();
    try { await check(page, code); } finally { await page.close(); }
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
    test.setTimeout(180000);
    await open(page, path);
    const gallery = page.locator('[data-gallery]'), canvas = gallery.locator('canvas');
    const next = page.locator('.gallery-go'), room = page.locator('.gallery-words p');
    const draws = () => page.evaluate(() => window.draws['gallery-scene'] || 0);
    await expect(canvas).toBeVisible({ timeout: wait(20000) });
    await next.click();
    await expect(gallery).toHaveClass(/is-inside/);
    await expect.poll(draws).toBeGreaterThan(20);
    const position = await room.innerText();
    await page.locator(button).evaluate(el => el.click());
    await quiet(page);
    await rested(draws);
    await deaf(page, draws, () => page.mouse.move(183, 216));
    const stopped = await draws();
    await expect(canvas).toBeInViewport();
    await expect(room).toHaveText(position);
    await next.click();
    await expect(room).not.toHaveText(position);
    await expect.poll(draws).toBeGreaterThan(stopped);
    await rested(draws);
    await deaf(page, draws, () => page.mouse.move(186, 219));
    const second = await draws();
    await page.locator(button).evaluate(el => el.click());
    await expect.poll(draws).toBeGreaterThan(second + 100);
  });
}

test.describe('reading after a stop', () => {
  // The whole opening of the homepage on a software card.
  test.beforeEach(() => test.setTimeout(soft ? 400000 : 150000));
  const clickMotion = page => page.locator(button).evaluate(el => el.click());
  const at = (page, top) => page.evaluate(top => scrollTo({ top, behavior: 'instant' }), top);
  const y = page => page.evaluate(() => scrollY);
  for (const lost of [false, true]) test('resizing and reading on after a ' + (lost ? 'lost sky' : 'stop') + ' updates the saved place', async ({ page }) => {
    await open(page, '/');
    const sky = page.locator('.vg-sky');
    await expect(sky).toBeAttached({timeout:wait(15000)});
    await at(page, 700);
    if (lost) await sky.evaluate(el => el.dispatchEvent(new Event('webglcontextlost')));
    else await clickMotion(page);
    await expect(sky).toHaveCount(0);
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width, height: height + 80 });
    await page.waitForTimeout(450);
    await at(page, 2500);
    await expect.poll(() => page.evaluate(() => {
      const key = Object.keys(sessionStorage).find(k => k.startsWith('vg-place'));
      const spot = key && JSON.parse(sessionStorage[key]);
      return spot && [spot.high, spot.y];
    })).toEqual([height + 80, 2500]);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/sc-vigil/);
    await page.waitForTimeout(800);
    expect(Math.abs(await y(page) - 2500)).toBeLessThan(60);
  });
  test('play after turning the phone preserves the new reading position', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('.vg-sky')).toBeAttached({ timeout: wait(15000) });
    await clickMotion(page);
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width: height, height: width });
    await page.waitForTimeout(450);
    await at(page, 2500);
    await page.waitForTimeout(650);
    // The distance above the reader can change when the cave opens again.
    expect(await y(page)).toBeGreaterThan(2000);
    const line = await page.evaluateHandle(() => {
      const el = document.elementFromPoint(innerWidth/2, innerHeight/2);
      return el.closest('main > *') || Array.from(document.querySelector('main').children)
        .find(section => section.getBoundingClientRect().bottom > innerHeight/2);
    });
    const reading = () => line.evaluate(el => ({
      top: el.getBoundingClientRect().top, section: el.id || el.className, y: scrollY,
      window: [innerWidth, innerHeight], wide: document.documentElement.hasAttribute('data-vg-wide'),
      sections: [...document.querySelectorAll('main > *')].slice(0, 4).map(s => [s.offsetTop, s.offsetHeight])
    }));
    const before = await reading();
    await clickMotion(page);
    await expect(page.locator('.vg-sky')).toBeAttached({timeout:wait(15000)});
    await page.waitForTimeout(850);
    const after = await reading();
    expect(Math.abs(after.top - before.top), JSON.stringify({ before, after })).toBeLessThan(60);
  });
  test('a previous candle download cannot start a second set after play', async ({page}) => {
    let unlock;
    const gate = new Promise(resolve => { unlock = resolve; });
    let requests = 0;
    await page.route('**/vigil-candles.js*', async r => {
      requests++;
      await gate;
      await r.fulfill({ contentType:'text/javascript', body:'window.scVigilCandles = { start() { window.starts = (window.starts || 0) + 1; } };' });
    });
    try {
      await open(page, '/');
      await expect.poll(() => requests, {timeout:wait(15000)}).toBe(1);
      await clickMotion(page);
      await clickMotion(page);
      await expect(page.locator('.vg-sky')).toBeAttached({timeout:wait(10000)});
      await page.waitForTimeout(3200);
      unlock();
      await expect.poll(() => page.evaluate(() => window.starts || 0)).toBeGreaterThan(0);
      await page.waitForTimeout(400);
      expect(await page.evaluate(() => window.starts)).toBe(1);
    } finally { unlock(); }
  });
  test('play never repeats the rosary entrance', async ({page}) => {
    await open(page, '/');
    const beads = page.locator('.vg-deep').first();
    // A computer without a graphics card may leave the beads out for good.
    if (soft) test.skip(!await beads.waitFor({ timeout: 45000 }).then(() => true, () => false), 'no beads on a slow card');
    await expect(beads).toBeVisible({timeout:15000});
    await expect(beads).toHaveCSS('opacity','1');
    await clickMotion(page);
    await page.waitForTimeout(250);
    await clickMotion(page);
    const low = await beads.evaluate(async el => {
      let low = 1;
      for (let i=0;i<10;i++) {
        await new Promise(requestAnimationFrame);
        low = Math.min(low, +getComputedStyle(el).opacity);
      }
      return low;
    });
    expect(low).toBeGreaterThan(.99);
  });
});

test.describe('header safeguards', () => {
  test('a browser without scripting media queries keeps the plain header even with an ink color', async ({page}) => {
    await page.addInitScript(() => {
      const query = window.matchMedia.bind(window);
      window.matchMedia = key => query(/scripting/.test(key) ? '(unknown-feature)' : key);
    });
    await page.route(/\.css(\?|$)/, async r => {
      const response = await r.fetch();
      const css = (await response.text()).replace(/\(scripting:\s*enabled\)/g,'(unknown-feature)');
      await r.fulfill({response,body:css+'\n.topbar { --sc-ink: white !important; }'});
    });
    await page.goto('/saint-charbel-novena-day-9');
    await expect(page.locator('html')).toHaveClass(/sc-vigil/);
    await quiet(page);
    await expect(page.locator('.sc-menu-btn, .sc-motion')).toHaveCount(0);
    await expect(page.locator('.topbar .links')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-sc-still','');
  });

  for (const missing of ['nav','menu-words']) test('plain links return with a lost ' + missing + ' script while still', async ({page}) => {
    let free;
    const hold = new Promise(resolve => { free = resolve; });
    await page.route('**/'+missing+'.js*', async r => {
      if (missing === 'menu-words') await hold;
      await r.abort();
    });
    if (missing === 'nav') await page.addInitScript(() => localStorage.setItem('scStill','1'));
    else await page.emulateMedia({reducedMotion:'reduce'});
    try {
      await page.goto('/store',{waitUntil:'domcontentloaded'});
      await expect(page.locator('html')).toHaveAttribute('data-sc-still','');
      await expect(page.locator('.topbar .links')).toBeVisible({timeout:wait(7000)});
      await expect(page.locator('.topbar .links a').first()).toBeVisible();
    } finally { free(); }
  });

  test('a lost menu file gives a still scene and the original links', async ({page}) => {
    await page.route('**/menu-words.js*', r => r.abort());
    await page.goto('/history');
    await expect(page.locator('body')).toHaveClass(/sc-plain/);
    await expect(page.locator('.topbar .links')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-sc-still','');
    await expect(page.locator(button)).toHaveCount(0);
  });

  test('a late sky keeps keyboard focus on Menu', async ({page}) => {
    let free;
    const hold = new Promise(resolve => { free = resolve; });
    await page.route('**/living-sky.js*', async r => { await hold; await r.continue(); });
    try {
      await page.goto('/history',{waitUntil:'domcontentloaded'});
      const menu = page.locator('.sc-menu-btn');
      await menu.focus();
      await expect(menu).toBeFocused();
      free();
      await expect(page.locator(button)).toBeVisible();
      await expect(menu).toBeFocused();
    } finally { free(); }
  });

  for (const path of ['/history','/saint-charbel-novena-day-9','/angel-prayers']) {
    test('no motion control for a refused card on ' + path, async ({page}) => {
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind,...args) {
          if (kind === 'webgl2') { window.refused = true; return null; }
          return get.call(this,kind,...args);
        };
      });
      await page.goto(path);
      await page.waitForFunction(() => window.refused,null,{timeout:wait(10000)});
      await expect(page.locator('.sc-menu-btn')).toBeVisible();
      await expect(page.locator(button)).toBeHidden();
    });
  }

  test('very large letters leave the name clear of the seal at 1920', async ({page}) => {
    await page.setViewportSize({width:1920,height:1080});
    await open(page,'/');
    // The bar floats when somebody turns back. First the page has to see the way down: without a graphics card no fixed moment is long enough for that.
    await page.evaluate(() => new Promise(go => { addEventListener('scroll', () => requestAnimationFrame(() => requestAnimationFrame(go)), {once:true}); scrollTo({top:2500,behavior:'instant'}); }));
    await page.evaluate(() => scrollBy({top:-350,behavior:'instant'}));
    await expect(page.locator('html')).toHaveClass(/sc-menu-afloat/);
    for (const px of [28,32]) {
      await page.evaluate(n => document.documentElement.style.fontSize = n+'px',px);
      await page.waitForTimeout(400);
      const gap = await page.locator('#sc-bar .brand').evaluate(el => {
        const range = document.createRange(); range.selectNodeContents(el);
        const name = range.getBoundingClientRect();
        return Math.min(document.querySelector('.sc-menu-tools').getBoundingClientRect().left-name.right,
          name.left-document.querySelector('.sc-menu-start').getBoundingClientRect().right);
      });
      expect(gap).toBeGreaterThanOrEqual(-.5);
    }
  });

  test('Menu and the stop button return to the top together', async ({page}) => {
    await page.setViewportSize({width:1366,height:768});
    await open(page,'/history');
    const gap = await page.evaluate(async () => {
      const tick = () => new Promise(requestAnimationFrame);
      const down = new Promise(resolve => addEventListener('scroll', resolve, {once:true}));
      scrollTo({top:1100,behavior:'instant'});
      await down;
      for(let i=0;i<6;i++) await tick();
      scrollBy({top:-220,behavior:'instant'});
      for(let i=0;i<20;i++) await tick();
      if (!document.documentElement.classList.contains('sc-menu-afloat')) return -1000;
      scrollTo({top:0,behavior:'instant'});
      const menu = document.querySelector('.sc-menu-btn'), stop = document.querySelector('.sc-motion');
      function separation() {
        // WebKit can advance the shared transform between two DOM reads.
        // Bracket the stop measurement with the same Menu edge in every frame.
        for (let attempt = 0; attempt < 8; attempt++) {
          const right = menu.getBoundingClientRect().right;
          const left = stop.getBoundingClientRect().left;
          if (menu.getBoundingClientRect().right === right) return left - right;
        }
        throw new Error('Could not read both controls at the same point in the transition');
      }
      let smallest = Infinity;
      for(let i=0;i<25;i++) {
        await tick();
        smallest = Math.min(smallest, separation());
      }
      return smallest;
    });
    expect(gap).toBeGreaterThanOrEqual(-.5);
  });
});

test('the Earth keeps its place until the resting angel has arrived', async ({page}) => {
  let free;
  const hold = new Promise(resolve => { free = resolve; });
  await page.addInitScript(() => localStorage.setItem('scStill','1'));
  await page.route('**/angel-whole-*', async r => { await hold; await r.continue(); });
  try {
    const asked = page.waitForRequest('**/angel-whole-*');
    await page.goto('/angel-prayers',{waitUntil:'domcontentloaded'});
    await asked;
    const view = page.locator('.angel-view');
    await expect(view).not.toHaveClass(/is-whole/);
    free();
    await expect(view).toHaveClass(/is-whole/);
    await expect.poll(() => view.locator('img').evaluate(el => el.complete && el.naturalWidth && el.currentSrc)).toMatch(/angel-whole-/);
  } finally { free(); }
});

for (const path of ['/videos','/gallery']) test('cards stay level when stopped on '+path, async ({page}) => {
  await page.addInitScript(() => {
    const query = window.matchMedia.bind(window);
    window.matchMedia = key => query(key.includes('hover: hover') ? 'all' : key);
  });
  await page.goto(path);
  const card = page.locator('.media-hub .song-lead, .media-hub .song-list > .card, .media-hub .grid-2 > .card, .gallery-page figure').first();
  const move = () => card.evaluate(el => el.dispatchEvent(new PointerEvent('pointermove',{clientX:12,clientY:17})));
  const tilt = () => card.evaluate(el => ['--rx','--ry','--sx','--sy'].map(k => el.style.getPropertyValue(k)).join(''));
  await move();
  await expect.poll(tilt).not.toBe('');
  await move();
  await page.locator(button).evaluate(el => el.click());
  await move();
  await page.waitForTimeout(150);
  expect(await tilt()).toBe('');
  await page.locator(button).evaluate(el => el.click());
  await move();
  await expect.poll(tilt).not.toBe('');
});

for (const file of ['translate.js','letters-globe.js','service-worker.js']) {
  test(file+' parses without ES2020 syntax', async ({request}) => {
    const script = await request.get('/'+file);
    expect(script.ok()).toBe(true);
    require('acorn').parse(await script.text(), { ecmaVersion: file === 'service-worker.js' ? 2019 : 5 });
  });
}

test('a busy sky still paints a fine last frame and a fine stop', async ({page}) => {
  await page.goto('/menu-words.js');
  const samples = await page.evaluate(async () => {
    const { sceneClock } = await import('/scene-clock.js');
    const calm = Object.assign(new EventTarget(), {matches:false});
    const control = new AbortController();
    let frame, now = 10;
    window.requestAnimationFrame = call => { frame = call; return 1; };
    Object.defineProperty(performance,'now',{value:()=>now});
    window.IntersectionObserver = class { constructor(on) {this.observe = () => on([{isIntersecting:true}]);} };
    const scales = [];
    sceneClock({box:document.body,calm,signal:control.signal,ready:()=>true,draw:(_dt,_speed,_age,fine)=>scales.push(fine)});
    for(let i=0; frame && i<120; i++) {
      const draw = frame;
      frame = null;
      draw(now += 50);
    }
    const last = scales.at(-1);
    calm.matches = true;
    calm.dispatchEvent(new Event('change'));
    frame(now+50);
    return [Math.min(...scales),last,scales.at(-1)];
  });
  expect(samples[0]).toBeLessThan(1);
  expect(samples.slice(1)).toEqual([1,1]);
});

test('a resting sky stays in place on stop and play after scrolling', async ({page}) => {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const lookup = gl.getUniformLocation, send = gl.uniform4f;
    const positions = new Set();
    window.skyY = [];
    gl.getUniformLocation = function(p,k) {
      const loc = lookup.call(this,p,k);
      if (k === 'uRa') positions.add(loc);
      return loc;
    };
    gl.uniform4f = function(loc,...coords) {
      if (positions.has(loc)) window.skyY.push(coords[1]);
      return send.call(this,loc,...coords);
    };
  });
  await open(page,'/history');
  await expect.poll(() => page.evaluate(() => window.skyY.length)).toBeGreaterThan(0);
  await page.waitForTimeout(5400);
  const last = await page.evaluate(() => { scrollTo({top:100,behavior:'instant'}); return window.skyY.at(-1); });
  await page.waitForTimeout(200);
  for (let i=0;i<2;i++) {
    const n = await page.evaluate(() => window.skyY.length);
    await page.locator(button).evaluate(el => el.click());
    await expect.poll(() => page.evaluate(() => window.skyY.length)).toBeGreaterThan(n);
    expect(Math.abs(await page.evaluate(n => window.skyY[n],n) - last)).toBeLessThan(1);
  }
});

test('a scene that saw reduced motion before the change event also learns when to resume', async ({page}) => {
  await page.addInitScript(() => {
    const media = window.matchMedia.bind(window);
    window.systemMotion = Object.assign(new EventTarget(), { matches:false });
    window.matchMedia = query => query === '(prefers-reduced-motion:reduce)' ? window.systemMotion : media(query);
  });
  await open(page,'/history');
  expect(await page.evaluate(() => {
    const signal = window.scMotion(), changes = [];
    signal.addEventListener('change', () => changes.push(signal.matches));
    // A frame sees the new system value even if another listener swallowed the first event.
    window.systemMotion.matches = true;
    const stopped = signal.matches;
    window.systemMotion.matches = false;
    window.systemMotion.dispatchEvent(new Event('change'));
    window.systemMotion.dispatchEvent(new Event('change'));
    return [stopped,...changes];
  })).toEqual([true,false]);
});

test('the minibook promises fit under the header with twice-sized wider letters', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await open(page,'/rosary-minibook');
  await page.addStyleTag({content:'html { font-size: 32px; } * { letter-spacing: .5px !important; }'});
  await page.evaluate(() => document.fonts.ready);
  const list = page.locator('.step-list').first();
  await expect(list).toBeVisible();
  expect(await list.evaluate(el => ({
    viewport:innerWidth, page:document.documentElement.scrollWidth,
    fits:Array.from(el.children).every(li => li.getBoundingClientRect().right <= el.getBoundingClientRect().right + .5)
  }))).toEqual({viewport:320,page:320,fits:true});
});
