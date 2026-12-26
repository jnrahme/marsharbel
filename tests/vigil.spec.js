// The Vigil light must never cost a visitor the page. Contract: docs/specs/vigil-visual-revamp.md
const { test, expect } = require('@playwright/test');
// The site's service worker would answer for a file that a test blocks or replaces.
test.use({ serviceWorkers: 'block' });

const lit = page => page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil'));
// Counts frames asked for by vigil.js alone.
const countFrames = page => page.addInitScript(() => {
  window.vigilFrames = 0;
  const real = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { if ((new Error().stack || '').includes('/vigil.js')) window.vigilFrames++; return real(f); };
});
const framesDuring = async (page, ms) => { const a = await page.evaluate(() => window.vigilFrames); await page.waitForTimeout(ms); return await page.evaluate(() => window.vigilFrames) - a; };
const picture = page => page.evaluate(() => { const c = document.querySelector('.vg-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0, on = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3]) on++; h = (h * 31 + d[i] + d[i + 3]) | 0; } return { h, on }; });

test('title and main action work from the first moment', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toBeVisible();
  await lit(page);
  await page.locator('.home-hero-cta').click();
  await expect(page).toHaveURL(/saint-charbel-novena$/);
});

test('the opening ends, rests without frames, and answers the visitor', async ({ page }, info) => {
  await countFrames(page);
  await page.goto('/');
  await lit(page);
  expect(await framesDuring(page, 600)).toBeGreaterThan(5);
  await page.waitForTimeout(5600);
  expect(await framesDuring(page, 1000)).toBe(0);
  const before = await picture(page);
  expect(before.on).toBeGreaterThan(5000);
  await page.evaluate(() => scrollTo(0, 60));
  expect(await framesDuring(page, 500)).toBeGreaterThan(3);
  await page.waitForTimeout(2400);
  expect(await framesDuring(page, 800)).toBe(0);
  if (!info.project.name.includes('phone')) expect((await picture(page)).h).not.toBe(before.h);
});

test('no frames are used when the opening is off screen', async ({ page }) => {
  await countFrames(page);
  await page.goto('/');
  await lit(page);
  await page.evaluate(() => scrollTo(0, 5000));
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  expect(await framesDuring(page, 800)).toBe(0);
});

test('reduced motion shows one finished picture, also when switched on midway', async ({ page }) => {
  await countFrames(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await lit(page);
  await expect.poll(async () => (await picture(page)).on, { timeout: 5000 }).toBeGreaterThan(5000); // Drawn once the page has loaded.
  await page.evaluate(() => scrollTo(0, 40));
  await page.waitForTimeout(200);
  expect(await framesDuring(page, 700)).toBeLessThan(2);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await lit(page);
  await page.waitForTimeout(700);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(150);
  expect(await framesDuring(page, 700)).toBe(0);
});

test('Save-Data gets no canvas', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }));
  await page.goto('/');
  await lit(page);
  await expect(page.locator('.vg-canvas')).toHaveCount(0);
});

for (const [name, setup] of Object.entries({
  'script blocked': page => page.route('**/vigil.js*', r => r.abort()),
  'stylesheet blocked': page => page.route('**/vigil.css*', r => r.abort()),
  'script broken': page => page.route('**/vigil.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("broken on purpose")' })),
})) {
  test(`baseline page remains when: ${name}`, async ({ page }) => {
    await setup(page);
    await page.goto('/ar/');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.classList.contains('sc-vigil'))).toBe(false);
    await expect(page.locator('[data-sc-vigil]')).toHaveCount(0);
    await expect(page.locator('#sc-language-select')).toHaveValue('ar');
    await page.locator('.home-hero-cta').click();
    await expect(page).toHaveURL(/\/ar\/novena$/);
  });
}

test('a missing canvas or a late stylesheet leaves a working page', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.route('**/vigil.css*', async r => { await new Promise(done => setTimeout(done, 1500)); await r.continue(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toBeVisible();
  await lit(page);
  await expect(page.locator('.vg-canvas')).toHaveCount(0);
  await page.locator('.home-hero-cta').click();
  await expect(page).toHaveURL(/saint-charbel-novena$/);
});

test('story readers, store and forms are left alone', async ({ page }) => {
  for (const route of ['/charbel-story-v2', '/store', '/submit-testimony']) {
    await page.goto(route);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.classList.contains('sc-vigil')), route).toBe(false);
  }
});

test('Arabic mirrors the light and keeps its direction and mixed English runs', async ({ page }) => {
  await page.goto('/ar/');
  await lit(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.home-hero-sub')).toHaveCSS('direction', 'ltr');
  if (page.viewportSize().width > 1200) expect(await page.locator('.vg-cord').evaluate(e => e.getBoundingClientRect().x > innerWidth / 2)).toBe(true);
});

// Largest amount of added light, 0 to 255, found behind any word or control of the opening.
const lightBehindWords = page => page.evaluate(() => {
  const c = document.querySelector('.vg-canvas');
  if (!c || c.style.display === 'none') return 0;
  const box = c.getBoundingClientRect(), k = c.width / box.width, g = c.getContext('2d');
  const walk = document.createTreeWalker(document.querySelector('.home-hero-v2 .cinematic-content'), NodeFilter.SHOW_TEXT), range = document.createRange();
  let most = 0;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.data.trim()) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      const x = Math.max(0, (r.left - box.left) * k), y = Math.max(0, (r.top - box.top) * k), w = Math.min(c.width - x, r.width * k), h = Math.min(c.height - y, r.height * k);
      if (w < 2 || h < 2) continue;
      const d = g.getImageData(x, y, w, h).data;
      for (let i = 0; i < d.length; i += 4) most = Math.max(most, d[i] * d[i + 3] / 255);
    }
  }
  return Math.round(most);
});

for (const locale of ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans']) {
  test(`light never sits behind words: ${locale || 'en'}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    test.setTimeout(90_000);
    for (const width of [320, 390, 768, 900, 1024, 1280, 1920]) {
      for (const text of ['100%', '200%']) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${locale ? locale + '/' : ''}`);
        await page.addStyleTag({ content: `html{font-size:${text} !important}` });
        await lit(page);
        for (const wait of [900, 1300]) {
          await page.waitForTimeout(wait);
          expect(await lightBehindWords(page), `${width}px at ${text}`).toBeLessThanOrEqual(26);
        }
      }
    }
  });
}

test('the glory behind a title never touches words or pictures', async ({ page }) => {
  for (const route of ['/history', '/ar/biography', '/news', '/miracles/', '/saint-charbel-novena', '/ar/novena', '/saints', '/de/heiligsprechung', '/st-rafqa']) {
    for (const text of ['100%', '200%']) {
      const response = await page.goto(route);
      if (response.status() === 404) continue;
      await page.addStyleTag({ content: `html{font-size:${text} !important}` });
      await lit(page);
      await page.waitForTimeout(500);
      const touching = await page.evaluate(() => {
        const root = document.documentElement, head = document.querySelector('main .hero');
        if (!root.hasAttribute('data-vg-glory')) return [];
        const [left, top, size] = ['--vg-gx', '--vg-gy', '--vg-gs'].map(v => parseFloat(root.style.getPropertyValue(v))), r = size / 2, host = head.getBoundingClientRect(), x = host.left + left + r, y = host.top + top + r;
        const out = [], walk = document.createTreeWalker(head, NodeFilter.SHOW_TEXT), range = document.createRange();
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; range.selectNodeContents(n); for (const q of range.getClientRects()) if (Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)) < r - 1) out.push(n.data.trim().slice(0, 30)); }
        return out;
      });
      expect(touching, `${route} at ${text}`).toEqual([]);
    }
  }
});

test('the opening ends on time even when frames arrive slowly', async ({ page }) => {
  await page.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => { window.lastFrame = performance.now(); window.firstFrame ??= window.lastFrame; f(performance.now()); }, 80); });
  await page.goto('/');
  await lit(page);
  await page.waitForTimeout(6500);
  expect(await page.evaluate(() => window.lastFrame - window.firstFrame)).toBeLessThan(5000);
});

for (const failing of [2, 3, 4, 5]) {
  test(`drawing surface ${failing} failing leaves the original layout`, async ({ page }) => {
    await page.addInitScript(n => { const real = HTMLCanvasElement.prototype.getContext; let i = 0; HTMLCanvasElement.prototype.getContext = function (...a) { return ++i === n ? null : real.apply(this, a); }; }, failing);
    await page.goto('/');
    await page.waitForTimeout(1200);
    const after = await page.locator('.home-hero-cta').boundingBox();
    expect(await page.locator('.vg-canvas').count()).toBe(0);
    await page.route('**/vigil.js*', r => r.abort());
    await page.goto('/');
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.documentElement.className)).not.toContain('sc-vigil');
    expect(after).toEqual(await page.locator('.home-hero-cta').boundingBox());
  });
}

test('forced colors get no decoration and no frames', async ({ page }) => {
  await countFrames(page);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  await page.waitForTimeout(900);
  await expect(page.locator('[data-sc-vigil]')).toHaveCount(0);
  expect(await page.evaluate(() => window.vigilFrames)).toBe(0);
});

test('reduced motion ignores the pointer', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'needs a mouse');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await lit(page);
  await page.locator('.home-letter').scrollIntoViewIfNeeded();
  await page.locator('.home-letter').hover();
  await page.waitForTimeout(200);
  expect(await page.locator('.home-letter').evaluate(e => e.style.getPropertyValue('--vx'))).toBe('');
});

test('on content pages the design adds and changes nothing inside the main part', async ({ page }) => {
  for (const route of ['/history', '/ar/novena', '/saints', '/de/gedenktag', '/visit-annaya']) {
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => /data-sc-vigil|vg-/.test(document.querySelector('main').outerHTML)), route).toBe(false);
  }
});

test('content and prayer pages stay still', async ({ page }) => {
  test.setTimeout(90_000);
  await countFrames(page);
  const asked = [], moving = new Map();
  page.on('request', r => { if (r.url().includes('vigil3d')) asked.push(r.url()); });
  for (const route of ['/history', '/saint-charbel-novena', '/ar/novena', '/fr/neuvaine', '/saint-charbel-oil', '/saint-charbel-movie', '/prayer-library', '/en/prayers', '/saint-charbel-prayer-for-healing', '/news', '/saints', '/travel']) {
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.vigilFrames = 0; scrollTo(0, 500); });
    await page.waitForTimeout(400);
    // The bar of the menu comes and goes while someone scrolls, for at most 250 ms. floating-menu.spec.js watches over that.
    const running = () => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !a.effect.target.closest('.topbar')).map(a => (a.animationName || a.transitionProperty || 'script') + ' ' + (a.effect.target.className || a.effect.target.tagName)).sort());
    moving.set(route, await running());
    expect(await page.evaluate(() => window.vigilFrames), route).toBe(0);
    await expect(page.locator('.vg-canvas, .vg-lit, .vg-lean')).toHaveCount(0);
  }
  expect(asked).toEqual([]);
  await page.route('**/vigil.js*', r => r.abort());
  for (const [route, now] of moving) {
    if (!now.length) continue;
    await page.goto(route);
    await page.waitForTimeout(500);
    await page.evaluate(() => scrollTo(0, 500));
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !a.effect.target.closest('.topbar')).map(a => (a.animationName || a.transitionProperty || 'script') + ' ' + (a.effect.target.className || a.effect.target.tagName)).sort());
    // The site's own fade-in of .reveal blocks was there before and may end a moment earlier or later.
    expect(now.filter(x => !before.includes(x) && !/ reveal\b/.test(x)), route).toEqual([]);
  }
});

const phone = page => page.setViewportSize({ width: 390, height: 844 });

test('novena days are evenly laid out and land under the header', async ({ page }) => {
  for (const route of ['/saint-charbel-novena', '/es/novena', '/fr/neuvaine', '/de/novene', '/ar/novena']) {
    for (const [width, rows] of [[390, [3, 3, 3]], [1280, [9]]]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);
      await lit(page);
      expect(await page.locator('#nine-days nav.cta-row a').evaluateAll(all => Object.values(all.reduce((o, a) => { const t = Math.round(a.getBoundingClientRect().top); o[t] = (o[t] || 0) + 1; return o; }, {})))).toEqual(rows);
      await page.locator('#nine-days nav.cta-row a').nth(4).click();
      /* The bar has left on the way down. It needs 76 px when it returns, and the day stands below that. */
      const top = () => page.evaluate(() => Math.round(document.querySelector('#day-5').getBoundingClientRect().top));
      await expect.poll(top, { message: `${route} ${width}` }).toBeLessThanOrEqual(130);
      expect(await top()).toBeGreaterThanOrEqual(88);
    }
  }
});

test('the first thing to do is right for each page', async ({ page }) => {
  await page.goto('/saint-charbel-movie');
  await lit(page);
  const trailer = page.locator('.movie-glance a[href*="youtube"]');
  await expect(trailer).toHaveAttribute('href', 'https://www.youtube.com/watch?v=WYOPngWLTh0');
  expect((await trailer.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(trailer).toHaveCSS('color', 'rgb(255, 247, 227)');
  await page.goto('/saint-charbel-prayer-for-healing');
  await lit(page);
  await expect(page.locator('.read-aloud-btn')).toHaveCSS('color', /^rgb\((44, 37, 30|35, 29, 22|255, 247, 227)\)$/);
  await page.goto('/saint-charbel-oil');
  await lit(page);
  await expect(page.locator('.hero .cta-row a[href*="healing"]')).toHaveCSS('color', /^rgb\((44, 37, 30|35, 29, 22|255, 247, 227)\)$/);
});

test('visitors reach the letter, the search and the prayer quickly on a phone', async ({ page }) => {
  await phone(page);
  const top = selector => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, selector);
  for (const home of ['/', '/ar/', '/de/', '/ru/']) {
    await page.goto(home);
    await lit(page);
    await page.waitForTimeout(300);
    const start = await top('#home-letter-draft') - await top('.home-letter') + await page.evaluate(() => document.querySelector('.topbar').offsetHeight);
    expect(start, home).toBeLessThan(844);
  }
  for (const [route, selector, screens] of [['/prayer-library', '#prayer-finder-q', 2], ['/saint-charbel-prayer-for-healing', '.prayer-card p', 2], ['/saint-charbel-prayer-for-pregnancy', '.card.story em', 2.1]]) {
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(300);
    expect(await top(selector) / 844, route).toBeLessThan(screens);
  }
});

test('hover, focus and press add no motion on content pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'needs a mouse');
  await page.addInitScript(() => { window.moved = []; document.addEventListener('transitionrun', e => window.moved.push(e.propertyName + ' ' + e.target.className), true); });
  for (const route of ['/testimonies', '/ar/testimonies', '/saint-charbel-novena', '/travel']) {
    const run = async () => {
      await page.goto(route);
      await page.waitForTimeout(600);
      await page.evaluate(() => { window.moved.length = 0; });
      for (const b of (await page.locator('main .btn, main .card').all()).slice(0, 5)) { await b.hover({ force: true }).catch(() => {}); await b.focus().catch(() => {}); await page.waitForTimeout(60); }
      return (await page.evaluate(() => [...new Set(window.moved)])).sort();
    };
    const now = await run();
    await page.route('**/vigil.js*', r => r.abort());
    const before = await run();
    expect(await page.evaluate(() => document.documentElement.className), 'compared with the page without the look').not.toContain('sc-vigil');
    await page.unroute('**/vigil.js*');
    expect(now.filter(x => !before.includes(x)), route).toEqual([]);
  }
});

test('the phone search button has a finger-sized target that covers no menu link', async ({ page }) => {
  await phone(page);
  for (const route of ['/', '/fr/', '/ar/', '/history']) {
    await page.goto(route);
    await lit(page);
    await page.locator('.sc-menu-btn').click(); // The search stands first in the opened menu.
    await page.waitForTimeout(500);
    const hits = await page.evaluate(() => {
      const b = document.querySelector('.scs-trigger'), r = b.getBoundingClientRect(), own = (x, y) => b.contains(document.elementFromPoint(x, y));
      const links = [...document.querySelectorAll('.topbar .links > a, .topbar .nav-parent, .topbar select, #sc-install-app-btn')].every(e => { const q = e.getBoundingClientRect(); return !q.width || !own(q.x + q.width / 2, q.y + q.height / 2); });
      /* The button itself is as large as a finger. */
      return { up: own(r.x + r.width / 2, r.y + 1), down: own(r.x + r.width / 2, r.y + 43), side: own(r.x + 1, r.y + 22) && own(r.x + 43, r.y + 22), links };
    });
    expect(hits, route).toEqual({ up: true, down: true, side: true, links: true });
  }
});

test('enlarged text gets the one-column page, and switching forced colors on stops everything', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/history');
  await lit(page);
  await expect(page.locator('html')).toHaveAttribute('data-vg-wide', '');
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await expect(page.locator('html')).not.toHaveAttribute('data-vg-wide', '');
  await countFrames(page);
  await page.goto('/');
  await lit(page);
  await page.waitForTimeout(500);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.waitForTimeout(200);
  expect(await framesDuring(page, 600)).toBe(0);
  await expect(page.locator('[data-sc-vigil]')).toHaveCount(0);
});

test('very slow frames cannot stretch the opening past five seconds', async ({ page }) => {
  await page.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 870); window.drawn = []; const clear = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { if (this.canvas.className.includes('vg-canvas')) window.drawn.push(performance.now()); return clear.apply(this, a); }; });
  await page.goto('/');
  await lit(page);
  await page.waitForTimeout(8000);
  expect(await page.evaluate(() => { const d = window.drawn.filter((t, i, a) => i > 1); return d[d.length - 1] - d[0]; })).toBeLessThan(5000);
});

test('every family opens in the new look without scripts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  for (const route of ['/history', '/ar/novena', '/saints', '/gallery', '/privacy-policy', '/submit-testimony']) {
    await page.goto(new URL(route, test.info().project.use.baseURL).href);
    await expect(page.locator('body'), route).toHaveCSS('background-color', 'rgb(243, 237, 227)');
  }
  await context.close();
});

test('without a graphics card the painted sky stays and nothing keeps running', async ({ page }) => {
  await countFrames(page);
  await page.goto('/');
  await lit(page);
  await page.waitForTimeout(6500);
  await expect(page.locator('.vg-sky')).toHaveCount(0); // This test browser draws in software.
  await page.evaluate(() => scrollTo(0, 4000));
  await page.waitForTimeout(600);
  expect(await framesDuring(page, 600)).toBe(0);
});

// A stand-in for vigil3d.js, so that the sky's behavior can be checked in a browser without a graphics card.
const standIn = page => page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
  window.skyDraws = 0; window.skyReady = false; window.skyGone = 0;
  window.scVigil3D = { create: () => null, sky: () => ({ ready: () => window.skyReady, resize() {}, draw() { window.skyDraws++; }, destroy() { window.skyGone++; } }) };` }));

test.describe('the living sky with a stand-in engine', () => {

test('settings changed while the sky is still loading keep it away for good', async ({ page }) => {
  for (const change of [{ forcedColors: 'active' }, { reducedMotion: 'reduce' }]) {
    await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await standIn(page);
    await page.goto('/');
    await lit(page);
    await page.waitForFunction(() => window.scVigil3D);
    await page.evaluate(() => document.fonts.ready);
    // Its place in the layout: the site's own entrance and pulse move the painted button by a few pixels.
    const place = () => page.locator('.home-hero-cta').evaluate(e => { let y = 0; for (let p = e; p; p = p.offsetParent) y += p.offsetTop; return y; });
    const before = await place();
    await page.emulateMedia(change);
    await page.evaluate(() => { window.skyReady = true; });
    await page.waitForTimeout(2600);
    await expect(page.locator('.vg-sky')).toHaveCount(0);
    expect(await page.evaluate(() => window.skyDraws)).toBe(0);
    expect(await place()).toBe(before);
  }
});

test('the clouds drift from the first moment, rest when nobody is there, and stop at once in a hidden tab', async ({ page }) => {
  // The page's clock runs 20 times faster for the 45 seconds of drifting.
  await page.addInitScript(() => { window.fast = 1; const real = performance.now.bind(performance); let from = 0, seen = 0; performance.now = () => { const t = real(); seen += (t - from) * window.fast; from = t; return seen; }; });
  await standIn(page);
  await page.goto('/');
  await lit(page);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.skyReady = true; });
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  const draws = async (ms = 600) => { const from = await page.evaluate(() => window.skyDraws); await page.waitForTimeout(ms); return await page.evaluate(() => window.skyDraws) - from; };
  expect(await draws()).toBeGreaterThan(5);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.away }); window.away = true; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  expect(await draws()).toBe(0);
  await page.evaluate(() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')); });
  expect(await draws()).toBeGreaterThan(5);
});

});

test('a card that takes the keyboard focus stops leaning', async ({ page }, info) => {
  await page.goto('/');
  test.skip(!await page.evaluate(() => matchMedia('(hover:hover)').matches), 'Needs a mouse.');
  await lit(page);
  const card = page.locator('.home-travel-card');
  await card.scrollIntoViewIfNeeded();
  // Its own entrance must be over, however slow the machine is.
  await expect(card).toHaveClass(/vg-lit/);
  await card.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 4 });
  await expect(card).toHaveClass(/vg-lean/);
  await card.evaluate(e => (e.matches('a') ? e : e.querySelector('a')).focus());
  await expect(card).not.toHaveClass(/vg-lean/);
  expect(await card.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  await page.mouse.move(box.x + 90, box.y + box.height / 2, { steps: 4 });
  await page.waitForTimeout(200);
  expect(await card.evaluate(e => getComputedStyle(e).transform)).toBe('none');
});

test('Hindi and Thai keep the title and the first button on the first screen', async ({ page }, info) => {
  test.skip(info.project.name === 'small-phone', 'At 320x568 the live site has this button below the first screen too.');
  if (info.project.name === 'phone') await phone(page);
  for (const route of ['/hi/', '/th/']) {
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(300);
    const box = await page.locator('.home-hero-cta').boundingBox();
    expect(box.y + box.height, route).toBeLessThanOrEqual(page.viewportSize().height);
  }
});

test('a picture card keeps its edge under the mouse', async ({ page }) => {
  await page.goto('/');
  await lit(page);
  test.skip(!await page.evaluate(() => matchMedia('(hover:hover)').matches), 'Needs a mouse.');
  for (const name of ['.home-travel-card', '.home-medal-card']) {
    await page.locator(name).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(1300);
    const box = await page.locator(name).boundingBox();
    for (const x of [box.x + 6, box.x + box.width - 6]) {
      await page.mouse.move(x < box.x + 20 ? box.x - 30 : box.x + box.width + 30, box.y + box.height / 2);
      await page.waitForTimeout(400);
      await page.mouse.move(x, box.y + box.height / 2, { steps: 3 });
      await page.waitForTimeout(400);
      expect(await page.evaluate(([x, y, n]) => Boolean(document.elementFromPoint(x, y).closest(n)), [x, box.y + box.height / 2, name]), `${name} ${Math.round(x)}`).toBe(true);
    }
  }
});

test('the page behind an open gallery picture stays where it was', async ({ page }, info) => {
  for (const route of ['/gallery', '/ar/gallery']) {
    await page.goto(route);
    await lit(page);
    await page.locator('.gallery-item').nth(5).scrollIntoViewIfNeeded();
    await page.locator('.gallery-item').nth(5).click();
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => scrollY);
    if (info.project.use.isMobile) await page.evaluate(() => scrollBy(0, 0)); else { await page.mouse.move(200, 300); await page.mouse.wheel(0, 600); }
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY), route).toBe(before);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY), route).toBe('visible'); // Or the lock on body stops working.
  }
});

test('paper keeps the plain page', async ({ page }) => {
  const read = () => page.evaluate(() => [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main .card, main .prayer-card, main nav.cta-row')].map(e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor, c.fontSize, c.fontFamily, c.padding, c.outlineStyle, c.gridTemplateColumns, c.display].join(' '); }));
  for (const route of ['/saint-charbel-novena', '/prayer-library', '/history', '/']) {
    await page.goto(route);
    await lit(page);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('[data-sc-vigil]:visible')).toHaveCount(0);
    const now = await read();
    await page.evaluate(() => { for (const r of [...document.querySelectorAll('link[href*="vigil.css"]')]) r.remove(); document.documentElement.classList.remove('sc-vigil'); });
    expect(now, route).toEqual(await read());
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('main p')).color), route).not.toBe('rgb(35, 29, 22)');
    await page.emulateMedia({ media: null });
  }
});

test('someone already reading keeps their line when the look arrives', async ({ page }) => {
  let arrive;
  const later = new Promise(r => { arrive = r; });
  await page.route('**/vigil.css*', async r => { await later; await r.continue(); });
  for (const route of ['/news', '/saint-charbel-novena', '/saints']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    await page.evaluate(() => { scrollTo({ top: document.body.scrollHeight * 0.5, behavior: 'instant' }); });
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.mark = document.elementFromPoint(innerWidth / 2, innerHeight / 2); window.was = window.mark.getBoundingClientRect().top; });
    arrive();
    await lit(page);
    await page.waitForTimeout(100);
    expect(Math.abs(await page.evaluate(() => window.mark.getBoundingClientRect().top - window.was)), route).toBeLessThan(24); // Less than one line of text. Without this care it was 350 to 930 px.
  }
});

test('a lost graphics engine leaves the painted sky and the same layout', async ({ page }) => {
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.skyDraws = 0;
    window.scVigil3D = { create: () => null, sky: () => (window.made = { ready: () => true, resize() {}, draw() { window.skyDraws++; }, destroy() {} }) };` }));
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  const before = await height();
  await page.evaluate(() => window.made.onLost());
  await expect(page.locator('.vg-sky')).toHaveCount(0);
  expect(await height()).toBe(before);
  const draws = await page.evaluate(() => window.skyDraws);
  await page.mouse.wheel(0, 900).catch(() => page.evaluate(() => scrollTo(0, 900)));
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.skyDraws)).toBe(draws);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage + getComputedStyle(document.body).backgroundColor)).not.toBe('nonergba(0, 0, 0, 0)');
});

test('the sky is painted again at once after a resize, and less motion is obeyed while scrolling', async ({ page }) => {
  await standIn(page);
  await page.goto('/');
  await lit(page);
  await page.evaluate(() => { window.skyReady = true; });
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await page.waitForTimeout(2300);
  const size = page.viewportSize(), before = await page.evaluate(() => window.skyDraws);
  await page.setViewportSize({ width: size.width + 60, height: size.height });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.skyDraws)).toBeGreaterThan(before);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; let y = 1500; window.going = setInterval(() => scrollTo(0, y += 9), 16); });
  await page.waitForTimeout(300);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  await expect(page.locator('.vg-sky')).toHaveCount(0);
});

// A stand-in for the rosary's engine. It remembers what it was asked to draw.
const roseStandIn = page => page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
  window.roseDraws = 0;
  window.scVigil3D = { sky: () => null, create: () => (window.rose = { ready: () => true, resize(l) { window.roseLayout = l; }, draw(s) { window.roseDraws++; window.roseState = { ...s }; }, destroy() {} }) };` }));
const drawn = async (page, ms) => { const from = await page.evaluate(() => window.roseDraws); await page.waitForTimeout(ms); return await page.evaluate(() => window.roseDraws) - from; };

test.describe('the living rosary with a stand-in engine', () => {

test('it keeps moving after its birth, and stops in a hidden tab and off screen', async ({ page }) => {
  await roseStandIn(page);
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.waitForTimeout(5400);
  const yaw = () => page.evaluate(() => window.roseState.yaw);
  const before = await yaw();
  expect(await drawn(page, 900)).toBeGreaterThan(8);
  expect(await yaw()).not.toBe(before);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.away }); window.away = true; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  expect(await drawn(page, 500)).toBe(0);
  await page.evaluate(() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')); });
  expect(await drawn(page, 600)).toBeGreaterThan(5);
  await page.evaluate(() => scrollTo({ top: 5000, behavior: 'instant' }));
  await page.waitForTimeout(400);
  expect(await drawn(page, 500)).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(400);
  expect(await drawn(page, 600)).toBeGreaterThan(5);
});

test('it rests 45 seconds after the last visit of a hand', async ({ page }) => {
  await page.clock.install();
  await roseStandIn(page);
  await page.goto('/');
  for (let i = 0; i < 10; i++) { await page.clock.runFor(200); await page.waitForTimeout(50); }
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  const count = () => page.evaluate(() => window.roseDraws);
  await page.clock.runFor(20000);
  let from = await count();
  await page.clock.runFor(1000);
  const drifting = await count() - from;
  expect(drifting).toBeGreaterThan(15);
  expect(drifting, 'drifting alone needs half the frames').toBeLessThan(45);
  await page.clock.runFor(30000);
  from = await count();
  await page.clock.runFor(2000);
  expect(await count()).toBe(from);
  await page.evaluate(() => dispatchEvent(new Event('touchstart')));
  await page.clock.runFor(1000);
  expect(await count()).toBeGreaterThan(from + 15);
});

test('a hand turns it, it comes back to rest, and the page still scrolls', async ({ page }, info) => {
  await roseStandIn(page);
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-hold').waitFor({ state: 'attached' });
  await page.waitForTimeout(5200);
  const yaw = () => page.evaluate(() => window.roseState.yaw), rest = await yaw();
  const box = await page.locator('.vg-hold').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * 0.45;
  if (info.project.name.includes('phone')) {
    const hand = await page.context().newCDPSession(page);
    const touch = (type, at, high = y) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at, y: high }] : [] });
    await touch('touchStart', x + 60);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', x + 60 - i * 10); await page.waitForTimeout(16); }
    expect(await yaw()).toBeGreaterThan(rest + 0.3);
    await touch('touchEnd');
    // The same finger again, upwards from the middle of the rosary. The browser has to take it over and scroll.
    await page.evaluate(() => { window.taken = 0; addEventListener('pointercancel', () => window.taken++); });
    await touch('touchStart', x);
    for (let i = 1; i <= 12; i++) { await touch('touchMove', x, y - i * 14); await page.waitForTimeout(16); }
    await touch('touchEnd');
    expect(await page.evaluate(() => window.taken), 'the finger belongs to the page, not to the rosary').toBe(1);
  } else {
    await page.mouse.move(x + 60, y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(x + 60 - i * 10, y); await page.waitForTimeout(16); }
    expect(await yaw()).toBeGreaterThan(rest + 0.2);
    await page.mouse.up();
    expect(await page.evaluate(() => String(getSelection()))).toBe('');
    await page.mouse.wheel(0, 200);
  }
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await page.waitForTimeout(6000);
  expect(Math.abs(Math.sin((await yaw() - 0.4) / 2))).toBeLessThan(0.45); // Whole turns do not count.
});

test('the part a hand can hold never lies over words, links or buttons', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  test.setTimeout(90_000);
  await roseStandIn(page);
  for (const route of ['/', '/ar/', '/hi/', '/de/']) {
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
      for (const text of ['100%', '200%']) {
        await page.setViewportSize({ width, height });
        await page.goto(route);
        await page.addStyleTag({ content: `html{font-size:${text} !important}` });
        await lit(page);
        await page.waitForTimeout(450);
        const under = await page.evaluate(() => {
          const out = [], hold = document.querySelector('.vg-hold');
          if (!hold) return ['no handle'];
          const hero = document.querySelector('.home-hero-v2'), walk = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT), range = document.createRange();
          const test = (r, name) => { for (const fx of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const fy of [0.1, 0.5, 0.9]) if (r.width > 1 && document.elementsFromPoint(r.left + r.width * fx, r.top + r.height * fy)[0] === hold) out.push(name); };
          scrollTo({ top: 0, behavior: 'instant' });
          for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) { range.selectNodeContents(n); for (const r of range.getClientRects()) test(r, n.data.trim().slice(0, 20)); }
          hero.querySelectorAll('a,button').forEach(e => test(e.getBoundingClientRect(), e.className));
          return [...new Set(out)];
        });
        expect(under, `${route} ${width}px at ${text}`).toEqual([]);
      }
    }
  }
});

test('less motion keeps it still, and a lost engine leaves the drawing', async ({ page }) => {
  await roseStandIn(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.roseState.still)).toBe(true);
  expect(await drawn(page, 500)).toBe(0);
  await expect(page.locator('.vg-hold')).toHaveCSS('pointer-events', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.waitForTimeout(800);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(150);
  expect(await drawn(page, 500)).toBe(0);
  const place = () => page.locator('.home-hero-cta').evaluate(e => { let y = 0; for (let p = e; p; p = p.offsetParent) y += p.offsetTop; return y; });
  const before = await place();
  await page.evaluate(() => window.rose.onLost());
  await expect(page.locator('.vg-hold')).toHaveCount(0);
  await expect(page.locator('.vg-deep')).toHaveCount(0);
  await expect(page.locator('.vg-canvas')).toHaveCount(1);
  expect(await place()).toBe(before);
});

});

test.describe('the doves', () => {
// The real flight without a graphics card: the page finds the free sky, the test flies the flock through it.
const flight = page => page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: require('fs').readFileSync(require('path').join(__dirname, '../vigil3d.js'), 'utf8') + `
  window.scVigil3D = { flock: window.scVigil3D.flock, create: () => null, sky: () => ({ ready: () => true, resize() {}, draw(s) { window.skyState = s; }, destroy() {} }) };` }));
const arrive = async (page, route) => {
  await flight(page);
  await page.goto(route);
  await lit(page);
  await page.waitForFunction(() => window.skyState);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
};

test('a wing never touches a word, and the flock stays in sight', async ({ page }) => {
  test.setTimeout(90_000);
  for (const route of ['/', '/ar/', '/hi/', '/de/']) {
    for (const [width, height] of [[390, 844], [820, 1180], [1280, 720], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await arrive(page, route);
      const found = await page.evaluate(() => {
        const text = document.querySelector('.home-hero-v2 .cinematic-content'), walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange(), boxes = [];
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; range.selectNodeContents(n); boxes.push(...range.getClientRects()); }
        boxes.push(...[...text.querySelectorAll('a.btn, .home-hero-quick > a')].map(e => e.getBoundingClientRect()));
        const now = window.skyState, count = 8, focal = 0.98 * innerHeight, start = now.top, from = scrollY;
        const free = now.room, room = { l: (free.x - free.w / 2) * focal + innerWidth / 2, r: (free.x + free.w / 2) * focal + innerWidth / 2, t: free.y * focal + start * focal - free.h * focal / 2, b: free.y * focal + start * focal + free.h * focal / 2 };
        const overWords = boxes.filter(q => q.width > 1 && q.r > room.l && q.left < room.r && q.bottom > room.t && q.top < room.b).length;
        let seed = 7, touched = 0, seen = 0, frames = 0;
        const fly = window.scVigil3D.flock(count, () => (seed = seed * 16807 % 2147483647) / 2147483647);
        for (let i = 0; i < 30 * 90; i++) {
          // The visitor also scrolls a little, and moves a hand across the sky.
          const shift = i > 1500 ? 160 * (1 - Math.cos(i / 60)) : 0;
          const state = { ...now, clock: i / 30, energy: 1, scroll: 0.47 + shift / 18000, top: start - shift / focal, hand: { x: Math.sin(i / 40) * 0.7, y: 0.3, fear: i > 900 && i < 1200 ? 1 : 0 } };
          const birds = fly(state, { w: innerWidth, h: innerHeight }), rise = x => (x = Math.min(1, x / 0.72), x * x * (3 - 2 * x)), level = (0.705 - 0.34 * rise(state.scroll) + 0.016 * state.py) * innerHeight;
          let here = 0;
          for (let k = 0; k < count * 12; k += 12) {
            const [x, y, z, shown] = birds.subarray(k, k + 4);
            if (!Number.isFinite(x + y + z + shown)) return { broken: i };
            if (shown < 0.004) continue;
            const px = innerWidth / 2 + focal * x / z, py = level - focal * y / z;
            if (px > 0 && px < innerWidth && py > 0 && py < innerHeight) here++;
            // Everything a wing of its length can reach, from any side.
            for (let a = 0; a < 8; a++) for (let b = 0; b < 5; b++) {
              const u = a * Math.PI / 4, v = b * Math.PI / 4, reach = 0.22;
              const qz = z + reach * Math.cos(v), qx = innerWidth / 2 + focal * (x + reach * Math.sin(v) * Math.cos(u)) / qz, qy = level - focal * (y + reach * Math.sin(v) * Math.sin(u)) / qz;
              if (boxes.some(q => qx > q.left && qx < q.right && qy > q.top - shift && qy < q.bottom - shift)) touched++;
            }
          }
          if (i > 300 && i <= 1500) { frames++; seen += here > 0 ? 1 : 0; }
        }
        return { overWords, touched, seen: seen / frames, from };
      });
      expect(found, `${route} ${width}`).toMatchObject({ overWords: 0, touched: 0 });
      expect(found.seen, `${route} ${width}: how often one can be seen`).toBeGreaterThan(0.9);
    }
  }
});

test('they make way for a hand, gather again, and rest with open wings', async ({ page }) => {
  await arrive(page, '/');
  const seen = await page.evaluate(() => {
    const size = { w: innerWidth, h: innerHeight }, make = () => { let seed = 7; return window.scVigil3D.flock(8, () => (seed = seed * 16807 % 2147483647) / 2147483647); };
    const alone = make(), met = make(), quiet = { x: 0, y: 0, fear: 0 };
    let a, b, hand, i = 0;
    const step = fear => { i++; const s = { ...window.skyState, clock: i / 30, energy: 1, scroll: 0.47, words: [] }; a = alone({ ...s, hand: quiet }, size).slice(); b = met({ ...s, hand: fear ? { ...hand, fear } : quiet }, size).slice(); };
    while (i < 300) step(0);
    // A hand beside the first bird, in the units of the engine.
    const t = Math.min(1, 0.47 / 0.72), level = (0.705 - 0.34 * t * t * (3 - 2 * t) + 0.016 * window.skyState.py) / 0.98;
    hand = { x: a[0] / a[2] + 0.05, y: level - a[1] / a[2] };
    for (let n = 0; n < 24; n++) step(1);
    const away = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let n = 0; n < 360; n++) step(0);
    const again = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const s = { ...window.skyState, clock: i / 30, energy: 0, scroll: 0.47, words: [], hand: quiet };
    const rest = alone(s, size).slice(), still = alone(s, size).slice();
    return { away, again, same: rest.every((n, k) => n === still[k]), open: Math.min(...[...rest].filter((_, k) => k % 12 === 8)) };
  });
  expect(seen.away).toBeGreaterThan(0.15);
  expect(seen.again).toBeLessThan(seen.away);
  expect(seen.same).toBe(true);
  expect(seen.open).toBeGreaterThan(0.4); // The angle of the shoulder: wings raised, not in the middle of a beat.
});

test('between the pages they are given free sky, never a place behind a page', async ({ page }) => {
  await arrive(page, '/');
  const free = await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    const [upper, lower] = document.querySelectorAll('main > .section');
    scrollTo(0, scrollY + (upper.getBoundingClientRect().bottom + lower.getBoundingClientRect().top) / 2 - innerHeight / 2);
    await new Promise(done => setTimeout(done, 900));
    // The gap itself, or on a wide screen the larger sky beside the pages.
    const { room, top } = window.skyState, focal = 0.98 * innerHeight, x = innerWidth / 2 + room.x * focal, y = (top + room.y) * focal;
    const place = { left: x - room.w * focal / 2, right: x + room.w * focal / 2, top: y - room.h * focal / 2, bottom: y + room.h * focal / 2 };
    const over = [upper, lower].filter(e => { const q = e.getBoundingClientRect(); return place.right > q.left && place.left < q.right && place.bottom > q.top && place.top < q.bottom; }).length;
    return { over, wide: place.right - place.left, high: place.bottom - place.top };
  });
  expect(free.over).toBe(0);
  expect(free.high).toBeGreaterThan(70);
  expect(free.wide).toBeGreaterThan(70);
});

});
