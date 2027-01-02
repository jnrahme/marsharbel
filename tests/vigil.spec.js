// The Vigil light must never cost a visitor the page. Contract: docs/specs/vigil-visual-revamp.md
const { test, expect } = require('./helpers/signup-turnstile');
const arabicLetters = require('./helpers/arabic-letters');
// The site's service worker would answer for a file that a test blocks or replaces.
test.use({ serviceWorkers: 'block' });
// The scenes swallow their errors, so that a visitor keeps the page. Here every catch of vigil*.js says what it caught, and a test fails on an error that it did not cause on purpose.
// The net hangs on the context, where unrouteAll does not take it away. A route that lets a file of the scenes through ends with fallback(): continue() leads past the net.
const loud = name => require('fs').readFileSync(require('path').join(__dirname, '..', name), 'utf8')
  .replace(/catch ?(?:\((\w+)\))? ?\{/g, (all, e = 'caught') => `catch (${e}) { console.error('SWALLOWED', (${e} && ${e}.stack) || ${e});`);
let heard, meant;
const onPurpose = (...errors) => meant.push(...errors);
test.beforeEach(async ({ context }) => {
  await arabicLetters(context);
  heard = []; meant = [];
  context.on('console', m => { if (m.text().startsWith('SWALLOWED')) heard.push(m.text()); });
  context.on('weberror', e => heard.push(`UNCAUGHT ${e.error().stack || e.error()}`));
  // When a test takes its own routes away, the browser asks here a second time, and the first answer is one too many.
  await context.route(url => /^\/vigil[\w-]*\.js$/.test(url.pathname), r => r.fulfill({ contentType: 'text/javascript', body: loud(new URL(r.request().url()).pathname.slice(1)) }).catch(() => {}));
});
test.afterEach(() => { expect(heard.filter(error => !meant.some(known => known.test(error))), 'errors that the scenes swallowed').toEqual([]); });
// The candles have their own tests below. Elsewhere a stand-in for the sky would make this browser draw them in software.
test.beforeEach(({ page }) => page.route('**/vigil-candles.js*', r => r.abort()));
// Many tests wait for rests, lights and arrivals. On GitHub's machines that takes up to five times as long; no test measures its own length.
test.beforeEach(() => test.setTimeout(90_000));

// The clock of the test tool also takes away the browser's record of how the page was opened. The look can live without it.
const clock = page => { onPurpose(/undefined \(reading 'type'\)/); return page.clock.install(); };
const lit = page => page.waitForFunction(() => document.documentElement.classList.contains('sc-vigil'));
// Counts frames asked for by vigil.js alone.
const countFrames = page => page.addInitScript(() => {
  window.vigilFrames = 0;
  const real = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => { if ((new Error().stack || '').includes('/vigil.js')) window.vigilFrames++; return real(f); };
});
const framesDuring = async (page, ms) => { const a = await page.evaluate(() => window.vigilFrames); await page.waitForTimeout(ms); return await page.evaluate(() => window.vigilFrames) - a; };
// The finished rosary can be either the 2D fallback or a WebGL canvas.
// Read its pixels without asking the existing canvas to switch context types.
const picture = page => page.evaluate(() => {
  const source = document.querySelector('.vg-canvas'), canvas = document.createElement('canvas');
  canvas.width = source.width; canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let h = 0, on = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3]) on++; h = (h * 31 + d[i] + d[i + 3]) | 0; }
  return { h, on };
});

test('an error that a scene swallows is heard, and one that nobody caught too', async ({ page }) => {
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.scVigil3D = { create: () => null, sky: () => ({ ready: () => true, resize() {}, draw() { throw new Error('sky of the test'); }, destroy() {} }) };
    setTimeout(() => { throw new Error('caught by nobody'); });` }));
  await page.goto('/');
  await expect.poll(() => heard.join(), { timeout: 20000 }).toMatch(/SWALLOWED Error: sky of the test/);
  expect(heard.join()).toMatch(/UNCAUGHT Error: caught by nobody/);
  onPurpose(/sky of the test/, /caught by nobody/);
});

test('title and main action work from the first moment', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toBeVisible();
  await lit(page);
  await page.locator('.home-hero-cta').click();
  await expect(page).toHaveURL(/saint-charbel-novena#day-1$/);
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
  expect(await framesDuring(page, 500)).toBeGreaterThan(0);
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
  await page.waitForTimeout(3400); // The dust that the light at the page edge shook loose has settled.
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
    onPurpose(/broken on purpose/);
    await setup(page);
    await page.goto('/ar/');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.classList.contains('sc-vigil'))).toBe(false);
    await expect(page.locator('[data-sc-vigil]')).toHaveCount(0);
    await expect(page.locator('#sc-language-select')).toHaveValue('ar');
    await page.locator('.home-hero-cta').click();
    await expect(page).toHaveURL(/\/ar\/novena#day-1$/);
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
  await expect(page).toHaveURL(/saint-charbel-novena#day-1$/);
});

test('story readers, store and forms are left alone', async ({ page }) => {
  for (const route of ['/charbel-story-v2', '/store', '/submit-testimony']) {
    await page.goto(route);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.classList.contains('sc-vigil')), route).toBe(false);
  }
});

test('Arabic mirrors the light and keeps its direction', async ({ page }) => {
  await page.goto('/ar/');
  await lit(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.home-hero-sub')).toHaveCSS('direction', 'rtl');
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

for (const locale of ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans']) for (const text of ['100%', '200%']) {
  test(`light never sits behind words: ${locale || 'en'} at ${text}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    test.setTimeout(90_000);
    for (const width of [320, 390, 768, 900, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${locale ? locale + '/' : ''}`);
      await page.addStyleTag({ content: `html{font-size:${text} !important}` });
      await lit(page);
      for (const wait of [900, 1300]) {
        await page.waitForTimeout(wait);
        expect(await lightBehindWords(page), `${width}px at ${text}`).toBeLessThanOrEqual(26);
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
    onPurpose(/properties of null \(reading '(createRadialGradient|translate)'\)/);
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
  for (const route of ['/history', '/ar/biography', '/saints', '/de/gedenktag', '/visit-annaya']) { // A prayer page has its room: prayer-room.spec.js.
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => /data-sc-vigil|vg-/.test(document.querySelector('main').outerHTML)), route).toBe(false);
  }
});

test('content pages stay still, and so do prayer pages where the card is too weak for their room', async ({ page }) => {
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
      const days = page.locator('#nine-days nav.cta-row a');
      const selected = days.nth(4);
      await page.keyboard.press('Tab');
      await selected.focus();
      await expect(selected).toHaveCSS('outline-color', 'rgb(255, 247, 227)');
      expect((await selected.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await selected.click();
      await expect(selected).toHaveCSS('text-decoration-line', 'underline');
      await expect(days.nth(3)).not.toHaveCSS('text-decoration-line', 'underline');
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
  const glass = page.viewportSize().width >= 980;
  const ink = glass ? 'rgb(23, 18, 13)' : 'rgb(255, 247, 227)';
  const gradient = glass ? 'linear-gradient(rgb(236, 210, 154), rgb(203, 167, 95))' : 'linear-gradient(rgb(125, 92, 47), rgb(92, 65, 29))';
  // Keep the native button and keyboard path, without playing speech during QA.
  await page.evaluate(() => {
    window.speechSynthesis.speak = () => {};
    window.speechSynthesis.cancel = () => {};
  });
  const reader = page.locator('.read-aloud-btn');
  await expect(reader).toHaveCSS('color', ink);
  await expect(reader).toHaveCSS('background-image', gradient);
  expect((await reader.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await reader.press('Enter');
  await expect(reader).toHaveAttribute('aria-pressed', 'true');
  await expect(reader).toHaveCSS('background-image', 'none');
  await expect(reader).toHaveCSS('background-color', 'rgb(71, 51, 37)');
  await expect(reader).toHaveCSS('color', 'rgb(255, 247, 227)');
  await expect(reader).toHaveCSS('outline-style', 'solid');
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await expect.poll(() => page.locator('.hero > .cta-row .btn').evaluateAll(items =>
    items.every(button => button.scrollWidth <= button.clientWidth)
  )).toBe(true);
  await reader.press('Space');
  await expect(reader).toHaveAttribute('aria-pressed', 'false');
  await page.setViewportSize(viewport);
  await expect(reader).toHaveCSS('background-image', gradient);
  await expect(reader).toHaveCSS('color', ink);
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
    const target = page.locator(selector).first();
    await expect(target, route).toBeVisible();
    await expect.poll(() => target.evaluate(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))).toBe(true);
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
  await page.waitForTimeout(3800); // The dust at the page edge has settled.
  expect(await framesDuring(page, 600)).toBe(0);
});

// A stand-in for vigil3d.js, so that the sky's behavior can be checked in a browser without a graphics card.
const standIn = page => page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
  window.skyDraws = 0; window.skyReady = false; window.skyGone = 0;
  window.scVigil3D = { create: () => null, sky: () => ({ get slow() { return window.skySlow; }, ready: () => window.skyReady, resize() {}, draw(state) { window.skyDraws++; window.skyState = state; }, destroy() { window.skyGone++; } }) };` }));
const flying = async page => {
  await standIn(page);
  await page.goto('/');
  await lit(page);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.skyReady = true; });
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
};

// The real engine on a graphics card that draws nothing, but writes down what the engine asks of it.
const deadCard = page => page.addInitScript(() => {
  window.deadCard = (more = {}) => {
    const known = {
      getExtension: () => ({ COMPLETION_STATUS_KHR: 1, loseContext() {} }), getParameter: () => 'card', getError: () => 'NO_ERROR', isContextLost: () => false,
      getShaderParameter: () => true, getProgramParameter: () => true, getUniformLocation: (program, name) => name === 'veil' ? null : name, ...more,
    };
    return new Proxy({}, { get: (t, k) => known[k] || (/^[A-Z_0-9]+$/.test(k) ? k : () => ({})) });
  };
  // An engine on such a card. The rosary copies the sky, so its canvas has to be in the page.
  window.deadEngine = (kind, more) => {
    const canvas = document.createElement('canvas'), card = window.deadCard(more), real = canvas.getContext;
    (document.body || document.documentElement).append(canvas);
    canvas.getContext = name => name === 'webgl2' ? card : real.call(canvas, name);
    const made = window.scVigil3D[kind](canvas);
    for (let i = 0; i < 99 && made && !made.ready(); i++);
    return made;
  };
  window.wideSky = { now: 0, aim: [0, 0], x: 0.78, y: 0.4, top: 112, base: 112, head: 112, foot: 900, rosary: { cx: 0, cy: 0, r: 0, sun: 0, yaw: 0, spread: 1, flare: 0, dir: 1 }, words: [], pages: [], rooms: [{ x: 1070, y: 300, w: 800, h: 600 }], beside: false };
});
const engineAlone = async page => {
  await deadCard(page);
  await page.goto('/robots.txt');
  await page.addScriptTag({ content: loud('vigil3d.js') });
};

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

test('scrolling flies past one or more towers for each gap between two sections', async ({ page }) => {
  await flying(page);
  const at = async y => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(250); return page.evaluate(() => window.skyState.to); };
  const top = await at(0);
  expect(top[0]).toBeCloseTo(0, 1);
  expect(top[1]).toBe(0);
  expect(top[2]).toBe(1);
  // The gap below the third part of the page and the next one, each in the middle of the window.
  const gaps = await page.evaluate(() => [...document.querySelector('main').children].filter(e => e.offsetHeight >= 40).slice(2, 4).map(e => e.offsetTop + e.offsetHeight));
  const seen = [];
  for (const y of gaps) {
    const next = await page.evaluate(y => { const e = [...document.querySelector('main').children].find(e => e.offsetHeight >= 40 && e.offsetTop >= y); return (y + e.offsetTop - innerHeight) / 2; }, y);
    const [way, read, opening] = await at(next);
    expect(Math.abs(way + 0.35 - Math.round(way + 0.35))).toBeLessThan(0.02);
    expect(opening).toBe(0);
    seen.push([way, read]);
  }
  expect(seen[1][0]).toBeGreaterThan(seen[0][0] + 0.9);
  expect(seen[1][1]).toBeGreaterThan(seen[0][1]);
  const end = await at(1e6);
  expect(end[1]).toBeCloseTo(1, 2);
  const parts = await page.evaluate(() => [...document.querySelector('main').children].filter(e => e.offsetHeight >= 40).length);
  expect(parts).toBeGreaterThan(12);
  expect(end[0], 'a tower for each gap').toBeGreaterThan(parts - 2);
});

test('a touch lights the open sky but never answers for words and buttons', async ({ page }, info) => {
  await flying(page);
  const touch = async (x, y) => { if (info.project.use.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(200); return page.evaluate(() => window.skyState.tap && [Math.round(window.skyState.tap.x), Math.round(window.skyState.tap.y)]); };
  const title = await page.locator('h1').boundingBox();
  expect(await touch(title.x + 30, title.y + 20)).toBeFalsy();
  // The free place beside the first section.
  await page.evaluate(() => scrollTo(0, document.querySelector('.home-intro-band').offsetTop - 200));
  await page.waitForTimeout(300);
  const box = await page.locator('.home-intro-band').boundingBox();
  expect(await touch(box.x + 14, box.y + 14)).toBeFalsy();
  const free = [Math.round(box.x + box.width / 2), Math.round(box.y - 20)];
  expect(await touch(...free)).toEqual(free);
  await expect(page.locator('.vg-sky')).toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.home-hero-cta').click();
  await expect(page).toHaveURL(/saint-charbel-novena#day-1$/);
});

test('the golden motes know where the words of the opening are', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'needs a mouse');
  await flying(page);
  await page.mouse.move(900, 300);
  await page.mouse.move(1000, 400, { steps: 5 });
  await page.waitForTimeout(150);
  const seen = await page.evaluate(() => { const s = window.skyState, range = document.createRange(); range.selectNodeContents(document.querySelector('h1')); return { x: s.hand.x, y: s.hand.y, on: s.hand.on, held: [...range.getClientRects()].every(r => s.pages.some(b => b.l <= r.left + 1 && b.r >= r.right - 1 && b.t + s.top <= r.top + 1 && b.b + s.top >= r.bottom - 1)) }; });
  expect(seen).toEqual({ x: 1000, y: 400, on: 1, held: true });
  await expect.poll(() => page.evaluate(() => window.skyState.hand && window.skyState.hand.on), { timeout: 4000 }).toBe(0);
});

test('a device that stays too slow keeps a still picture of everything', async ({ page }) => {
  await countFrames(page);
  await page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
    window.draws = { sky: 0, rose: 0 };
    const plain = name => () => ({ get slow() { return name === 'sky' && window.skySlow; }, ready: () => true, resize() {}, draw(s) { window.draws[name]++; if (name === 'rose') window.roseAge = s.age; }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };` }));
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.waitForTimeout(400);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.skySlow = true; });
  await page.waitForTimeout(300);
  const sky = await page.evaluate(() => window.draws.sky);
  expect(await page.evaluate(() => window.roseAge)).toBeGreaterThanOrEqual(4.6); // The rosary is complete.
  await page.evaluate(() => { dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 300, clientY: 300 })); dispatchEvent(new Event('touchstart')); scrollTo(0, 300); });
  await page.waitForTimeout(1200); // The cord and the words have looked once where they are.
  const draws = await page.evaluate(() => ({ ...window.draws }));
  expect(draws.sky).toBe(sky);
  expect(await framesDuring(page, 600)).toBe(0);
  expect(await page.evaluate(() => ({ ...window.draws }))).toEqual(draws);
  await expect(page.locator('.vg-sky')).toHaveCount(1);
});

test('sections come out of a mist that never lies over their words', async ({ page }) => {
  await flying(page);
  test.skip(!await page.evaluate(() => CSS.supports('animation-timeline: auto')), 'This browser shows the sections in place.');
  const look = part => page.evaluate(async part => {
    document.documentElement.style.scrollBehavior = 'auto';
    const box = document.querySelectorAll('main > .section')[1], h = box.querySelector('h2');
    scrollTo(0, box.offsetTop - innerHeight + part);
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const r = h.getBoundingClientRect(), mist = getComputedStyle(box, '::after');
    return { moved: getComputedStyle(box).transform !== 'none', shown: r.bottom < innerHeight && h.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2)), ink: getComputedStyle(h).opacity + getComputedStyle(box).opacity, mist: mist.content === 'none' ? 0 : Number(mist.opacity), layer: mist.zIndex, wide: document.documentElement.scrollWidth <= innerWidth };
  }, part);
  expect(await look(300)).toMatchObject({ moved: true, shown: true, ink: '11', layer: '-1', wide: true });
  expect((await look(300)).mist).toBeGreaterThan(0.2);
  expect(await look(await page.evaluate(() => Math.min(544, innerHeight * 0.66) + 6))).toMatchObject({ moved: false, shown: true, ink: '11', mist: 0 });
  // Without the living sky the sections stand in their places.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.vg-sky')).toHaveCount(0);
  expect(await look(300)).toMatchObject({ moved: false, shown: true, mist: 0 });
});

test('the film of the opening fades out before its lower edge', async ({ page }) => {
  await page.goto('/');
  await lit(page);
  const film = await page.locator('.home-hero-media').first().evaluate(e => { const s = getComputedStyle(e); return { mask: s.maskImage, foot: s.paddingBottom, words: getComputedStyle(document.querySelector('.cinematic-content')).maskImage }; });
  expect(film.mask).toMatch(/^linear-gradient\((0deg|to top), rgba\(0, 0, 0, 0\)/);
  expect(film.foot).toBe('3px'); // The last row of the picture never misses the mask.
  expect(film.words).toBe('none');
});

test('the flight mixes old frames in when it is calm, and starts fresh after a turn or a jump', async ({ page }) => {
  await engineAlone(page);
  const seen = await page.evaluate(() => {
    let gaze = null, eye = null, clock = 0;
    const sky = window.deadEngine('sky', { uniform4fv: (name, value) => { if (!value) return; if (name === 'gaze') gaze = [...value]; if (name === 'eye') eye = [...value]; } });
    const fly = way => { clock += 0.0167; sky.draw({ ...window.wideSky, clock, energy: 1, dt: 0.0167, gap: 16.7, to: [way, 0.3, 0] }); return gaze[3]; };
    sky.resize({ w: 1440, h: 900, scale: 1.5 });
    const first = fly(2);
    for (let i = 0; i < 400; i++) fly(2);
    const calm = fly(2), z = eye[2];
    for (let i = 0; i < 400; i++) fly(3);
    const passed = eye[2] - z, jump = fly(14);
    for (let i = 0; i < 400; i++) fly(14);
    sky.resize({ w: 900, h: 1440, scale: 1.5 });
    return { first, calm, passed, jump, turned: fly(14) };
  });
  expect(seen.first).toBe(1);
  expect(seen.calm).toBeLessThan(0.13);
  expect(Math.abs(seen.passed - 5)).toBeLessThan(1.4); // One tower further, and some drift.
  expect(seen.jump).toBe(1);
  expect(seen.turned).toBe(1);
});

test('fewer points of cloud on a slow card, all of them where the browser alone is slow, and rest where nothing helps', async ({ page }) => {
  await engineAlone(page);
  const seen = await page.evaluate(() => {
    // The card needs some time for each frame and some for each point of cloud. The browser shows a picture every 16.7 ms, or less often.
    const run = (each, every, browser = 16.7) => {
      let points = 0, full = 0, clock = 0;
      const sky = window.deadEngine('sky', { texImage2D: (...a) => { if (a.length === 9 && a[3] > 1) points = a[3] * a[4]; } });
      sky.resize({ w: 1440, h: 900, scale: 1.5 });
      for (let i = 0; i < 500 && !sky.slow; i++) {
        const gap = Math.max(browser, Math.ceil((each + every * (full ? points / full : 1)) / 16.7) * 16.7);
        clock += gap / 1000;
        sky.draw({ ...window.wideSky, clock, energy: 1, dt: Math.min(0.04, gap / 1000), gap, to: [2, 0.3, 0] });
        if (!full) full = points;
      }
      return { part: points / full, still: !!sky.slow };
    };
    return { quick: run(2, 6), slow: run(7, 38), held: run(2, 6, 33.4), hopeless: run(60, 200) };
  });
  expect(seen.quick).toEqual({ part: 1, still: false });
  expect(seen.slow.part).toBeLessThan(0.7);
  expect(seen.slow.still).toBe(false);
  expect(seen.held).toEqual({ part: 1, still: false }); // A phone that saves its battery: 30 pictures a second, whatever is drawn.
  expect(seen.hopeless.still).toBe(true);
});

test('the engine also starts where the browser cannot say when its shaders are ready, and no phone counts in 16 bits', async ({ page }) => {
  await engineAlone(page);
  const seen = await page.evaluate(async () => {
    // Firefox. A fence stands behind the last program; before it is passed nobody asks for one, because the whole page would wait for the answer.
    const start = async (wait, knows) => {
      let passed = false, asked = 0;
      delete window.scVigil3D.quick;
      const sources = [], card = { getExtension: () => knows ? { COMPLETION_STATUS_KHR: 1, loseContext() {} } : null, shaderSource: (shader, text) => sources.push(text), getSyncParameter: () => passed ? 'SIGNALED' : 'UNSIGNALED', getProgramParameter: () => { asked++; return !knows || passed; }, getShaderParameter: () => ++asked };
      const canvas = document.createElement('canvas'); canvas.getContext = () => window.deadCard(card);
      const made = window.scVigil3D.sky(canvas);
      const early = [made.ready(), made.ready(), asked];
      await new Promise(done => setTimeout(done, wait));
      passed = true;
      for (let i = 0; i < 99 && !made.ready(); i++);
      return { early, late: made.ready(), quick: window.scVigil3D.quick, sources };
    };
    const { sources, ...swift } = await start(0), { sources: same, ...slow } = await start(600), others = [(await start(0, true)).quick, (await start(600, true)).quick];
    return { swift, slow, others, whole: sources.filter(s => /\buvec|\bint\b/.test(s)).every(s => s.includes('precision highp int;')), read: sources.length };
  });
  expect(seen).toMatchObject({ swift: { early: [false, false, 0], late: true, quick: true }, slow: { early: [false, false, 0], late: true, quick: false }, others: [true, false], whole: true });
  expect(seen.read).toBeGreaterThan(5);
});

test('the rosary hangs quietly after a rest, however short the last step before it was', async ({ page }) => {
  await engineAlone(page);
  const most = await page.evaluate(() => {
    const out = {};
    for (const [name, narrow] of [['wide', false], ['narrow', true]]) {
      let cards = null, clock = 5;
      const rose = window.deadEngine('create', { bufferData: (target, data) => { if (data && data.length && data.length % 16 === 0) cards = data; } });
      rose.resize({ w: 800, h: 800, x: 0, scale: 1, cx: 400, cy: 300, chainCy: 300, R: 100, narrow, head: 0.01 });
      // The cross, and how far the beads reach to every side, in parts of the loop.
      const look = () => { const at = { cross: [], x: [], y: [] }; for (let i = 0; i < cards.length; i += 16) { const [x, y] = cards.subarray(i, i + 2), kind = cards[i + 7]; if (kind === 3) at.cross = [x, y]; if (kind < 2) { at.x.push(x); at.y.push(y); } } return [...at.cross, Math.min(...at.x), Math.max(...at.x), Math.min(...at.y), Math.max(...at.y)].map(v => v / 100); };
      const hang = (step, energy) => { clock += step; rose.draw({ age: 4.6, clock, step, energy, yaw: 0.3 + 0.2 * Math.sin(clock), scroll: 0, px: 0, py: 0 }); return look(); };
      let worst = 0;
      for (const last of [1e-3, 1e-5, 1e-6, 1e-7]) {
        for (let i = 0; i < 60; i++) hang(0.0167, 1);
        for (let e = 1; e > 0.05; e -= 0.05) hang(0.0167 * e, e);
        let before = hang(last, last / 0.0167);
        for (let i = 0; i < 40; i++) { const now = hang(0.0167, 1); worst = Math.max(worst, ...now.map((v, k) => Math.abs(v - before[k]))); before = now; }
      }
      out[name] = worst;
    }
    return out;
  });
  expect(most.wide).toBeLessThan(0.02); // Without the limit it was up to a whole loop, with the cross on top.
  expect(most.narrow).toBeLessThan(0.02);
});

test('it comes down in one calm swing: the cross neither whips nor breaks out of its line', async ({ page }) => {
  await engineAlone(page);
  const most = await page.evaluate(() => {
    const out = {};
    for (const [name, narrow] of [['wide', false], ['narrow', true]]) for (const rate of [30, 60]) {
      let cards = null, yaw = -0.82, spin = 0, lean = 0, bend = 0;
      const rose = window.deadEngine('create', { bufferData: (target, data) => { if (data && data.length && data.length % 16 === 0) cards = data; } });
      rose.resize({ w: 800, h: 800, x: 0, scale: 1, cx: 400, cy: 300, chainCy: 300, R: 100, narrow, head: 0.01 });
      for (let i = 0; i < 9 * rate; i++) {
        const clock = i / rate, step = 1 / rate, pull = i > 6 * rate && i < 6.3 * rate; // The arrival, and then a hand that turns it quickly.
        spin += pull ? (3.8 - spin) * Math.min(1, step * 12) : (2.15 * Math.sin(-yaw) - 1.05 * spin) * step;
        yaw += spin * step;
        rose.draw({ age: Math.min(4.6, clock), clock, step, energy: 1, yaw, scroll: 0, px: 0, py: 0, dir: 1 });
        const at = {};
        for (let k = 0; k < cards.length; k += 16) { const kind = cards[k + 7]; if (kind === 3) at.cross = [...cards.subarray(k + 4, k + 7)]; if (kind === 2) at.medal = [...cards.subarray(k, k + 2)]; if (kind === 3) at.middle = [...cards.subarray(k, k + 2)]; }
        const own = Math.atan2(at.cross[0], at.cross[1]), line = Math.atan2(at.middle[0] - at.medal[0], at.middle[1] - at.medal[1]);
        lean = Math.max(lean, Math.abs(own)); bend = Math.max(bend, Math.abs(own - line));
      }
      out[name + rate] = [lean, bend].map(v => v * 180 / Math.PI);
    }
    return out;
  });
  for (const [name, [lean, bend]] of Object.entries(most)) {
    expect(lean, `${name}: how far the cross leans, in degrees`).toBeLessThan(25); // It was up to 50.
    expect(lean, `${name}: it does swing`).toBeGreaterThan(4);
    expect(bend, `${name}: how far it leaves the line of its beads`).toBeLessThan(15);
  }
});

test('the pilgrims film is not loaded, and the photograph gives way only while the sky lives', async ({ page }) => {
  const asked = [];
  page.on('request', r => { if (r.url().includes('home-hero-full')) asked.push(r.url()); });
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.scVigil3D = { create: () => null, sky: () => (window.made = { ready: () => true, resize() {}, draw() {}, destroy() {} }) };` }));
  await page.goto('/');
  await lit(page);
  const photo = page.locator('.cinematic-backdrop');
  await expect(photo).toHaveCSS('background-image', 'none');
  await page.waitForTimeout(3500); // The page itself starts the film two and a half seconds after loading.
  await page.evaluate(() => window.made.onLost());
  await expect(photo).toHaveCSS('background-image', /url/);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/ar/');
  await page.waitForTimeout(3500);
  expect(asked).toEqual([]);
  expect(await page.locator('.home-hero-media').evaluate(v => v.currentTime)).toBe(0);
});

});

test('a card that takes the keyboard focus stops leaning', async ({ page }, info) => {
  await page.goto('/');
  test.skip(!await page.evaluate(() => matchMedia('(hover:hover)').matches), 'Needs a mouse.');
  await lit(page);
  // The snow fills the whole width and lies still. The medal is a card that leans.
  const card = page.locator('.home-medal-card');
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
  if (info.project.name === 'phone') await phone(page);
  for (const route of ['/hi/', '/th/']) {
    await page.goto(route);
    await lit(page);
    await page.waitForTimeout(300);
    const box = await page.locator('.home-hero-cta').boundingBox();
    expect(box.y + box.height, route).toBeLessThanOrEqual(page.viewportSize().height);
  }
});

test('the lower edge cuts nothing of the opening in half, in any language', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  test.setTimeout(90_000);
  for (const locale of ['', 'ar/', 'fr/', 'es/', 'pt/', 'it/', 'de/', 'pl/', 'ru/', 'hi/', 'th/', 'zh-Hans/']) {
    await page.goto('/' + locale);
    await lit(page);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height, buttons] of [[390, 844, 2], [390, 664, 2], [360, 800, 2], [360, 640, 2], [320, 568, 1]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      const found = await page.evaluate(() => {
        const cut = [], range = document.createRange(), hero = document.querySelector('.home-hero-v2');
        const look = (q, name) => {
          if (q.width >= 2 && q.top < innerHeight - 2 && q.bottom > innerHeight + 1) cut.push(name.trim().slice(0, 24));
        };
        const walk = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) { range.selectNodeContents(n); for (const q of range.getClientRects()) look(q, n.data); }
        hero.querySelectorAll('.btn').forEach(e => look(e.getBoundingClientRect(), e.textContent));
        return { cut, clear: [...hero.querySelectorAll('.btn')].filter(e => e.getBoundingClientRect().bottom < innerHeight - 10).length };
      });
      expect(found.cut, `/${locale} ${width}x${height}`).toEqual([]);
      expect(found.clear, `/${locale} ${width}x${height}: buttons above the edge`).toBeGreaterThanOrEqual(buttons);
    }
  }
});

test('without scripts both main buttons stand on the first screen of a phone, in any language', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 360, height: 740 } }), page = await context.newPage();
  for (const locale of ['', 'ar/', 'fr/', 'es/', 'pt/', 'it/', 'de/', 'pl/', 'ru/', 'hi/', 'th/', 'zh-Hans/']) {
    await page.goto('/' + locale);
    for (const height of [740, 844]) {
      await page.setViewportSize({ width: height > 800 ? 390 : 360, height });
      for (const button of ['.home-hero-cta', '.home-hero-need']) { const box = await page.locator(button).boundingBox(); expect(box.y + box.height, `/${locale} ${button}, ${height} high`).toBeLessThanOrEqual(height); }
    }
  }
  await context.close();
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
  /* Behind the living sky the painted one is switched off: Safari needed up to four seconds to paint its rays again for every new piece of the page. */
  const painted = () => page.evaluate(() => getComputedStyle(document.body).backgroundImage);
  await expect.poll(painted).toBe('none');
  const before = await height();
  await page.evaluate(() => window.made.onLost());
  await expect(page.locator('.vg-sky')).toHaveCount(0);
  expect(await painted()).toContain('conic-gradient');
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
  await clock(page);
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

test('without any visit it rests 45 seconds after it came', async ({ page }) => {
  await clock(page);
  await roseStandIn(page);
  await page.goto('/');
  for (let i = 0; i < 10; i++) { await page.clock.runFor(200); await page.waitForTimeout(50); }
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  const count = () => page.evaluate(() => window.roseDraws);
  await page.clock.runFor(30000);
  let from = await count();
  await page.clock.runFor(1000);
  expect(await count()).toBeGreaterThan(from + 15);
  await page.clock.runFor(13500); // The end of the arrival does not start the 45 seconds again.
  from = await count();
  await page.clock.runFor(5000);
  expect(await count()).toBe(from);
});

test('nothing is drawn under the open menu of a phone, and no bead passes behind its signs', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the menu covers the window only there');
  await roseStandIn(page);
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.locator('.sc-menu-btn').first().waitFor();
  const { from, signs } = await page.evaluate(() => ({ from: parseFloat(getComputedStyle(document.querySelector('.vg-deep')).maskImage.match(/([\d.]+)px/)[1]), signs: Math.max(...[...document.querySelectorAll('.topbar .sc-menu-icon,.topbar .sc-menu-short,.topbar .brand span')].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => e.getBoundingClientRect().bottom)) }));
  expect(signs).toBeGreaterThan(20);
  expect(from).toBeGreaterThan(signs - 1);
  await page.waitForTimeout(5000);
  expect(await drawn(page, 500)).toBeGreaterThan(5);
  await page.locator('.sc-menu-btn').first().click();
  await page.waitForTimeout(400);
  expect(await drawn(page, 500)).toBe(0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect(await drawn(page, 500)).toBeGreaterThan(5);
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

test('on a page enlarged with two fingers the rosary lets the finger through', async ({ page }) => {
  await roseStandIn(page);
  await page.goto('/');
  await lit(page);
  const hold = page.locator('.vg-hold');
  await hold.waitFor({ state: 'attached' });
  const zoom = scale => page.evaluate(scale => { Object.defineProperty(visualViewport, 'scale', { configurable: true, get: () => scale }); visualViewport.dispatchEvent(new Event('resize')); }, scale);
  await expect(hold).toHaveCSS('pointer-events', 'auto');
  await zoom(2);
  await expect(hold).toHaveCSS('pointer-events', 'none');
  await zoom(1);
  await expect(hold).toHaveCSS('pointer-events', 'auto');
});

test('the rosary hangs in the middle on phones and upright tablets, and beside the title on wider screens', async ({ page }) => {
  await roseStandIn(page);
  for (const [width, height] of [[390, 844], [768, 1024], [820, 1180], [821, 1180], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', '/ar/']) {
      await page.goto(route);
      await lit(page);
      await page.waitForFunction(() => window.roseLayout);
      const { narrow, side } = await page.evaluate(() => { const box = document.querySelector('.vg-deep').getBoundingClientRect(); return { narrow: window.roseLayout.narrow, side: (box.left + window.roseLayout.cx) / innerWidth }; });
      expect(narrow, `${route} ${width}`).toBe(width < 821);
      if (narrow) expect(side).toBeCloseTo(0.5, 1); else expect(route === '/' ? side : 1 - side).toBeGreaterThan(0.6);
    }
  }
});

// One test per language: the four together are 56 page loads, too many for one test's time on a slow runner.
for (const route of ['/', '/ar/', '/hi/', '/de/']) test(`the part a hand can hold never lies over words, links or buttons on ${route}`, async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  test.setTimeout(90_000);
  await roseStandIn(page);
  for (const [width, height] of [[320, 640], [390, 844], [568, 320], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    for (const text of ['100%', '200%']) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.addStyleTag({ content: `html{font-size:${text} !important}` });
      await lit(page);
      await page.waitForTimeout(height < 400 ? 1100 : 450); // On a low screen the words slide in first.
      const under = await page.evaluate(() => {
        const out = [], hold = document.querySelector('.vg-hold'), rosary = document.querySelector('.vg-canvas');
        // A handle may be missing in one case only: the words leave no room, so no rosary is drawn. Where one is drawn there
        // must be a handle. Which screens must have a rosary is the subject of the test after this one.
        if (!hold) return rosary.style.display === 'none' && !window.roseLayout ? [] : ['a rosary without a handle'];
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
});

test('the rosary hangs in the opening of every phone, in every language alike', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  test.setTimeout(90_000);
  await roseStandIn(page);
  // The smallest radius of the loop that still reads as a rosary, in pixels.
  for (const [route, sizes] of [['/', [[390, 844], [390, 664], [360, 800], [360, 640], [320, 568]]], ['/ru/', [[390, 844], [360, 640]]], ['/hi/', [[390, 844], [390, 664], [360, 800], [360, 640], [320, 568]]], ['/th/', [[390, 844], [390, 664], [360, 800], [360, 640], [320, 568]]]]) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await lit(page);
      await page.waitForFunction(() => window.roseLayout, null, { timeout: 4000 }).catch(() => {});
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(150);
      const seen = await page.evaluate(() => {
        const l = window.roseLayout, words = document.querySelector('.home-hero-v2 h1').getBoundingClientRect();
        if (!l) return null;
        const box = document.querySelector('.vg-deep').getBoundingClientRect(), above = document.querySelector('.topbar').getBoundingClientRect().bottom;
        return { radius: l.R, foot: words.top - (box.top + l.chainCy + 2.26 * l.R), medal: box.top + l.chainCy + 1.09 * l.R - above, handle: Boolean(document.querySelector('.vg-hold')) };
      });
      expect(seen, `${route} ${width}x${height}: a rosary`).not.toBeNull();
      expect(seen.radius, `${route} ${width}x${height}`).toBeGreaterThan(28);
      expect(seen.foot, `${route} ${width}x${height}: air between the cross and the words`).toBeGreaterThan(8);
      expect(seen.medal, `${route} ${width}x${height}: the lower bow of the loop shows`).toBeGreaterThan(20);
      expect(seen.handle).toBe(true);
    }
  }
});

test('the sky and the rosary share one sun, and the cross stays above the fold', async ({ page }) => {
  await page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
    const plain = name => () => ({ ready: () => true, resize(l) { window[name + 'Layout'] = l; }, draw(s) { window[name + 'State'] = { ...s }; }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };` }));
  for (const route of ['/', '/ar/']) {
    await page.goto(route);
    await lit(page);
    await page.waitForFunction(() => window.skyState && window.roseLayout && document.querySelector('.vg-deep'));
    await page.waitForTimeout(700);
    const at = await page.evaluate(() => {
      const box = document.querySelector('.vg-deep').getBoundingClientRect(), l = window.roseLayout, s = window.skyState;
      return { x: box.left + l.cx - s.x * innerWidth, y: box.top + scrollY + l.cy - s.y * innerHeight, foot: box.top + l.cy + l.R * (l.tilt < 1 ? 1.35 : 2.35), room: innerHeight, inside: l.cy + l.R * (l.tilt < 1 ? 1.35 : 2.35) - box.height };
    });
    expect(Math.abs(at.x), route).toBeLessThan(1);
    expect(Math.abs(at.y), route).toBeLessThan(1);
    expect(at.foot, route).toBeLessThan(at.room);
    expect(at.inside, route).toBeLessThan(1);
  }
});

test('the sun that the stylesheet paints stands where the living one appears', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  test.setTimeout(60_000);
  await page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
    const plain = name => () => ({ ready: () => true, resize() {}, draw(s) { window[name + 'State'] = { ...s }; }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };` }));
  for (const [width, height] of [[390, 844], [390, 664], [360, 640], [820, 1180], [1280, 800], [1440, 900], [1920, 1080]]) {
    for (const route of ['/', '/ar/', '/hi/', '/ru/']) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.waitForFunction(() => window.skyState);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      const off = await page.evaluate(() => {
        const mark = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:absolute;left:var(--sun-x);top:var(--sun-y)' })), q = getComputedStyle(mark), s = window.skyState;
        return Math.hypot(parseFloat(q.left) - s.x * innerWidth, parseFloat(q.top) - s.y * document.querySelector('.vg-sky').clientHeight);
      });
      expect(off, `${route} ${width}x${height}`).toBeLessThan(4);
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

// The real flight without a graphics card: the page finds the free sky, the test flies the flock through it.
const realFlight = () => loud('vigil3d.js') + `
  window.scVigil3D = { flock: window.scVigil3D.flock, journey: window.scVigil3D.journey, create: () => null, sky: () => ({ ready: () => true, resize() {}, draw(s) { window.skyState = s; }, destroy() {} }) };
  // Where a point of the sky stands on the screen, worked out like in the shaders of the clouds and the doves.
  window.onScreen = (x, y, z, { eye, gaze }) => { const u = x / z - gaze[0], v = y / z - gaze[1] + 0.5, c = Math.cos(gaze[2]), s = Math.sin(gaze[2]), k = innerHeight / eye[3]; return [innerWidth / 2 + (c * u + s * v) * k, innerHeight / 2 - (c * v - s * u) * k]; };`;
test.describe('the doves', () => {
const flight = page => page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: realFlight() }));
const arrive = async (page, route) => {
  await flight(page);
  await page.goto(route);
  await lit(page);
  await page.waitForFunction(() => window.skyState);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
};

test('the flight is the same however far the rosary sways at that instant', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await arrive(page, '/hi/');
  const [still, swayed] = await page.evaluate(() => [0, -0.345].map(yaw => {
    const now = { ...window.skyState, rosary: { ...window.skyState.rosary, yaw } }, size = { w: innerWidth, h: innerHeight };
    let seed = 1898;
    const fly = window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647), camera = window.scVigil3D.journey(), path = [];
    for (let i = 0; i < 30 * 50; i++) {
      const state = { ...now, clock: i / 30, dt: 1 / 30, energy: 1 };
      Object.assign(state, camera(state, size));
      const birds = fly(state, size);
      if (i % 30 === 0) path.push(...birds);
    }
    return path;
  }));
  expect(swayed).toEqual(still);
});

test('a wing never touches a word or a bead, and the doves stay in sight', async ({ page }) => {
  test.setTimeout(90_000);
  for (const route of ['/', '/ar/', '/hi/', '/de/']) {
    for (const [width, height] of [[390, 844], [820, 1180], [1280, 720], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await arrive(page, route);
      const found = await page.evaluate(() => {
        const text = document.querySelector('.home-hero-v2 .cinematic-content'), walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange(), boxes = [];
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; range.selectNodeContents(n); boxes.push(...range.getClientRects()); }
        boxes.push(...[...text.querySelectorAll('a.btn')].map(e => e.getBoundingClientRect()));
        const now = window.skyState, count = 9, size = { w: innerWidth, h: innerHeight }, start = now.top, from = scrollY, ring = now.rosary;
        const free = now.rooms[0], room = { l: free.x - free.w / 2, r: free.x + free.w / 2, t: free.y + start - free.h / 2, b: free.y + start + free.h / 2 };
        const overWords = boxes.filter(q => q.width > 1 && q.right > room.l && q.left < room.r && q.bottom > room.t && q.top < room.b).length;
        // The beads as they really hang: the loop leans back and turns, and what is nearer looks larger. In units of the loop.
        const beads = [-0.2, 0, 0.2].flatMap(more => {
          const yaw = (ring.spread < 1 ? 0 : 0.24) + more, c = Math.cos(yaw), s = Math.sin(yaw), out = [];
          const hang = (x, y, half) => { const on = Math.min(y, 1.04), z = 0.24 * on, near = 1 / (1 - 0.3 * (s * x + c * z)); const wide = 1 + ring.flare * Math.min(1, 1 - Math.min(1, y)); out.push([ring.cx + (c * x * wide - s * z) * near * ring.r, ring.cy + start + (y - 0.03 * on) * near * ring.r, half * ring.r]); };
          for (let i = 0; i < 72; i++) hang(-Math.sin(i / 36 * Math.PI) * ring.spread, Math.cos(i / 36 * Math.PI), 0.0375);
          for (let y = 1.04; y < 2.1; y += 0.05) hang(0, y, y > 1.7 && y < 1.86 ? 0.16 : 0.04);
          return out;
        });
        // The same dice as in the engine, where 42 golden motes are made first: this is the flight that every visitor sees.
        let seed = 1898, touched = 0, crossed = 0, seen = 0, frames = 0, early = new Set(), largest = 0, tangled = 0, middles; const sight = [], great = [];
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, flying = [];
        for (let i = 0; i < 3 * 42; i++) random();
        const fly = window.scVigil3D.flock(count, random), camera = window.scVigil3D.journey();
        for (let i = 0; i < 30 * 90; i++) {
          // The visitor also scrolls a little, and moves a hand across the sky.
          const shift = i > 1500 ? 160 * (1 - Math.cos(i / 60)) : 0;
          const state = { ...now, clock: i / 30, dt: 1 / 30, energy: 1, to: [now.to[0] + shift / 900, now.to[1], now.to[2] - shift / 700], top: start - shift, hand: { x: innerWidth / 2 + Math.sin(i / 40) * 0.7 * innerHeight, y: 0.3 * innerHeight, fear: i > 900 && i < 1200 ? 1 : 0 } };
          Object.assign(state, camera(state, size));
          const birds = fly(state, size);
          let here = 0;
          middles = [];
          for (let k = 0; k < count * 12; k += 12) {
            const [x, y, z, shown] = birds.subarray(k, k + 4);
            if (!Number.isFinite(x + y + z + shown)) return { broken: i };
            if (shown < 0.004) { flying[k] = 0; continue; }
            const [px, py] = window.onScreen(x, y, z, state), span = 0.42 * innerHeight / state.eye[3] / z, big = k === 12 * (count - 1);
            flying[k] ||= i + 1;
            if (px > 0 && px < innerWidth && py > 0 && py < innerHeight) {
              here++;
              middles.push([px, py, span / 2]);
              if (big) great.push([i / 30, span, Math.hypot(px - ring.cx, py - ring.sun - start) / ring.r, Math.hypot(px - ring.cx, py - Math.min(ring.cy + start + 2.2 * ring.r, Math.max(ring.cy + start + 1.04 * ring.r, py)))]);
              if (!big && i < 120 && span > 25) { early.add(k + flying[k] / 1e4); largest = Math.max(largest, span); }
            }
            if (!big && i < 900 && shown > 0.02 && beads.some(([bx, by, half]) => Math.hypot(px - bx, py - by) < half + 0.48 * span)) crossed++; // Only the great dove passes before the beads.
            // Everything a wing of its length can reach, from any side. A letter counts when it can be seen.
            for (let a = 0; a < 8; a++) for (let b = 0; b < 5; b++) {
              const u = a * Math.PI / 4, v = b * Math.PI / 4, reach = 0.22;
              const [qx, qy] = window.onScreen(x + reach * Math.sin(v) * Math.cos(u), y + reach * Math.sin(v) * Math.sin(u), z + reach * Math.cos(v), state);
              if (qy < innerHeight && boxes.some(q => qx > q.left && qx < q.right && qy > q.top - shift && qy < q.bottom - shift)) touched++;
            }
          }
          if (i > 300 && i <= 1500) { frames++; seen += here > 0 ? 1 : 0; if (!(i > 900 && i < 1200)) sight.push(here); }
          // One on top of the other: their middles are nearer than half a span.
          if (i > 60 && middles.some((a, m) => middles.some((b, n) => n > m && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(a[2], b[2])))) tangled++;
        }
        // The first flight of the great dove: when, how wide, how near to the light, and when it comes again.
        const again = great.find(([time]) => time > great[0][0] + 15), first = great.filter(([time]) => !again || time < again[0]);
        return { overWords, touched, crossed, seen: seen / frames, few: sight.filter(n => n < (innerWidth < 700 ? 1 : 2)).length / sight.length, many: Math.max(...sight), tangled: tangled / 2700, early: early.size, largest, from,
          great: first.length && { time: first[0][0], wide: Math.max(...first.map(g => g[1])), near: Math.min(...first.map(g => g[2])), medal: Math.min(...first.map(g => g[3])), again: again && again[0] - first[0][0] } };
      });
      expect(found, `${route} ${width}`).toMatchObject({ overWords: 0, touched: 0, crossed: 0 });
      expect(found.seen, `${route} ${width}: how often one can be seen`).toBeGreaterThan(0.9);
      expect(found.few, `${route} ${width}: how often fewer than wanted are in sight`).toBeLessThan(width < 700 ? 0.02 : 0.05);
      expect(found.many, `${route} ${width}: how many at once`).toBeLessThanOrEqual(width < 700 ? 4 : 5);
      expect(found.early, `${route} ${width}: doves in the first four seconds`).toBeGreaterThanOrEqual(2);
      expect(found.largest, `${route} ${width}: how large the nearest looks, from wing to wing`).toBeGreaterThan(width < 700 ? 60 : 100);
      expect(found.tangled, `${route} ${width}: how often one is before the other, also while a hand chases them`).toBeLessThan(0.05);
      expect(found.great.medal, `${route} ${width}: how far it stays from medal and cross`).toBeGreaterThan(60);
      // The Hindi page leaves little sky on a phone: there the great dove is smaller.
      expect(found.great.time, `${route} ${width}: the great dove`).toBeLessThan(5);
      expect(found.great.wide, `${route} ${width}: how wide it is`).toBeGreaterThan(route === '/hi/' && width < 700 ? 90 : 110);
      expect(found.great.near, `${route} ${width}: how near it comes to the sun, in loops`).toBeLessThan(0.8);
      expect(found.great.again, `${route} ${width}: and again`).toBeGreaterThan(24);
    }
  }
});

test('the great dove also comes on small phones, large and early', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  test.setTimeout(90_000);
  for (const [width, height] of [[390, 664], [360, 640], [320, 568]]) for (const route of ['/', '/ar/', '/ru/', '/de/', '/hi/', '/th/']) {
    if (width === 320 && route === '/th/') continue; // 76 px of free sky: there it is only as large as the others.
    await page.setViewportSize({ width, height });
    await arrive(page, route);
    const great = await page.evaluate(() => {
      let seed = 1898, first = 0, wide = 0, cross = 1e9;
      const size = { w: innerWidth, h: innerHeight }, now = window.skyState, ring = now.rosary, random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 3 * 42; i++) random();
      const fly = window.scVigil3D.flock(9, random), camera = window.scVigil3D.journey();
      for (let i = 0; i < 60 * 16; i++) {
        const state = { ...now, clock: i / 60, dt: 1 / 60, energy: 1, hand: false };
        Object.assign(state, camera(state, size));
        const [x, y, z, shown] = fly(state, size).subarray(96, 100);
        if (shown < 0.15) continue;
        const [px, py] = window.onScreen(x, y, z, state), span = 0.42 * innerHeight / state.eye[3] / z, foot = ring.cy + now.top;
        if (px > 0 && px < innerWidth) { first ||= i / 60; wide = Math.max(wide, span); }
        cross = Math.min(cross, (Math.hypot(px - ring.cx, py - Math.min(foot + 2.2 * ring.r, Math.max(foot + 1.04 * ring.r, py))) - 0.3 * span) / ring.r);
      }
      return { first, wide, cross };
    });
    expect(great.first, `${route} ${width}: when it comes`).toBeGreaterThan(3);
    expect(great.first, `${route} ${width}: when it comes`).toBeLessThan(9);
    expect(great.wide, `${route} ${width}: how wide it is`).toBeGreaterThan(76); // The letters of Linux are a little wider and leave less sky: 79.5 px on the Hindi page at 320.
    expect(great.cross, `${route} ${width}: medal and cross stay clear`).toBeGreaterThan(0.1);
  }
});

test('they make way for a hand, come back to their way, and rest with open wings', async ({ page }) => {
  await arrive(page, '/');
  const seen = await page.evaluate(() => {
    const size = { w: innerWidth, h: innerHeight }, make = () => { let seed = 7; return window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647); };
    const alone = make(), met = make(), quiet = { x: 0, y: 0, fear: 0 }, view = window.scVigil3D.journey()({ ...window.skyState, dt: 0 }, size);
    let a, b, hand, i = 0, k = -1;
    const step = fear => { i++; const s = { ...window.skyState, ...view, clock: i / 30, energy: 1 }; a = alone({ ...s, hand: quiet }, size).slice(); b = met({ ...s, hand: fear ? { ...hand, fear } : quiet }, size).slice(); };
    // Wait for a dove that is large and well in the picture.
    const place = n => window.onScreen(a[n], a[n + 1], a[n + 2], view);
    while (k < 0 && i < 900) { step(0); if (i > 60) k = [0, 12, 24, 36, 48, 60, 72, 84].find(n => a[n + 3] > 0.9 && a[n + 2] < 4.5 && place(n)[0] > 40 && place(n)[0] < innerWidth - 40 && place(n)[1] > 80) ?? -1; }
    const [x, y] = place(k), apart = () => Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]);
    hand = { x: x + 0.05 * innerHeight, y };
    for (let n = 0; n < 24; n++) step(1);
    const away = apart();
    for (let n = 0; n < 75; n++) step(0);
    const again = apart();
    const s = { ...window.skyState, ...view, clock: i / 30, energy: 0, hand: quiet };
    const rest = alone(s, size).slice(), still = alone(s, size).slice();
    return { k, away, again, same: rest.every((n, j) => n === still[j]), open: Math.min(...[...rest].filter((_, j) => j % 12 === 8 && rest[j - 5])) };
  });
  expect(seen.k).toBeGreaterThanOrEqual(0);
  expect(seen.away).toBeGreaterThan(0.15);
  expect(seen.again).toBeLessThan(seen.away / 3);
  expect(seen.same).toBe(true);
  expect(seen.open).toBeGreaterThan(0.4); // The angle of the shoulder: wings raised, not in the middle of a beat.
});

test('words that stand on the open sky below the opening are left alone too', async ({ page }) => {
  for (const [route, place] of [['/hi/', '.follow-us > h2'], ['/', '.follow-us > h2'], ['/ar/', '.follow-us > h2']]) {
    await arrive(page, route);
    const found = await page.evaluate(async place => {
      const text = document.querySelector(place), range = document.createRange(), walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), boxes = [];
      document.documentElement.style.scrollBehavior = 'auto';
      scrollTo(0, scrollY + text.getBoundingClientRect().top - innerHeight / 2);
      await new Promise(done => setTimeout(done, 900));
      for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; range.selectNodeContents(n); boxes.push(...range.getClientRects()); }
      const size = { w: innerWidth, h: innerHeight }, now = { ...window.skyState, ...window.scVigil3D.journey()({ ...window.skyState, dt: 0 }, size) }, focal = innerHeight / now.eye[3];
      let seed = 7, touched = 0, near = 0;
      const fly = window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647);
      // They look for their ways as if nothing stood there, right across the words.
      const q = boxes[0], rooms = [{ x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2 - now.top, w: 0.6 * innerHeight, h: 0.3 * innerHeight }];
      for (let i = 0; i < 1800; i++) {
        const birds = fly({ ...now, clock: i / 30, energy: 1, rooms, pages: [], rosary: { ...now.rosary, r: 0 }, beside: false, hand: false }, size);
        for (let k = 0; k < 108; k += 12) {
          const [x, y, z, shown] = birds.subarray(k, k + 4), [px, py] = window.onScreen(x, y, z, now), reach = 0.2 * focal / z;
          if (z < 0.4 || !boxes.some(b => px > b.left - reach && px < b.right + reach && py > b.top - reach && py < b.bottom + reach)) continue;
          near++;
          if (shown > 0.004 && boxes.some(b => Math.hypot(px - Math.max(b.left, Math.min(b.right, px)), py - Math.max(b.top, Math.min(b.bottom, py))) < reach)) touched++;
        }
      }
      return { near, touched, boxes: boxes.length };
    }, place);
    expect(found.boxes, route).toBeGreaterThan(0);
    expect(found.near, `${route}: the test must bring them to the words`).toBeGreaterThan(50);
    expect(found.touched, route).toBe(0);
  }
});

test('they fly without a jerk, also when a hand comes near', async ({ page }) => {
  await arrive(page, '/');
  const most = await page.evaluate(() => {
    const size = { w: innerWidth, h: innerHeight }, view = window.scVigil3D.journey()({ ...window.skyState, dt: 0 }, size), focal = innerHeight / view.eye[3], most = { turn: 0, bank: 0, wing: 0, step: 0 };
    let seed = 7, old = null;
    const fly = window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 30 * 120; i++) {
      const now = fly({ ...window.skyState, ...view, clock: i / 30, energy: 1, hand: { x: innerWidth / 2 + Math.sin(i / 50) * 0.7 * innerHeight, y: 0.35 * innerHeight, fear: i > 1800 && i < 2400 ? 1 : 0 } }, size).slice();
      for (let k = 0; old && k < now.length; k += 12) {
        if (now[k + 3] < 0.1 || old[k + 3] < 0.1) continue;
        const a = [now[k + 4], now[k + 5], now[k + 6]], b = [old[k + 4], old[k + 5], old[k + 6]], [x, y, z] = now.subarray(k, k + 3), [u, v, w] = old.subarray(k, k + 3);
        most.turn = Math.max(most.turn, Math.acos(Math.min(1, a.reduce((s, n, j) => s + n * b[j], 0) / Math.hypot(...a) / Math.hypot(...b))));
        most.bank = Math.max(most.bank, Math.abs(now[k + 7] - old[k + 7]));
        most.wing = Math.max(most.wing, Math.abs(now[k + 8] - old[k + 8]));
        if (Math.abs(x / z) < size.w / 2 / focal) most.step = Math.max(most.step, focal * Math.hypot(x / z - u / w, y / z - v / w) / size.h);
      }
      old = now;
    }
    return most;
  });
  // Between two frames at the slow rate of the drift.
  expect(most.turn).toBeLessThan(0.3);
  expect(most.bank).toBeLessThan(0.2);
  expect(most.wing).toBeLessThan(0.45);
  expect(most.step).toBeLessThan(0.06);
});

test('a visitor who jumps up and down the page never puts an end to the doves', async ({ page }) => {
  for (const route of ['/', '/ar/']) {
    await arrive(page, route);
    /* A dove that waited behind the next page is free again when he turns back. Once it was asked for its way all the same: the sky broke off for the rest of the visit. */
    const flown = await page.evaluate(() => {
      const size = { w: innerWidth, h: innerHeight }, view = window.scVigil3D.journey()({ ...window.skyState, dt: 0 }, size), { rooms } = window.skyState, start = window.skyState.top;
      const out = { broken: [], seen: 0, jumps: 0 };
      for (const pause of [0.5, 1.2, 2.5, 5]) for (let first = 1; first < 4; first++) {
        let seed = first * 7, top = start;
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, fly = window.scVigil3D.flock(9, random);
        for (let i = 0; i < 30 * 45; i++) {
          if (i % (30 * pause) === 0) { const r = rooms[Math.floor(random() * rooms.length)]; top = start - Math.max(0, r.y - (0.2 + 0.9 * random()) * size.h); out.jumps++; }
          try {
            const birds = fly({ ...window.skyState, ...view, clock: i / 30, energy: 1, top, hand: false }, size);
            for (let k = 0; k < birds.length; k += 12) { if (!birds.subarray(k, k + 12).every(Number.isFinite)) throw new Error('a place that is no number'); if (birds[k + 3] > 0.1) out.seen++; }
          } catch (e) { out.broken.push(`${pause} s, ${first}, picture ${i}: ${e.message}`); break; }
        }
      }
      return out;
    });
    expect(flown.broken, route).toEqual([]);
    expect(flown.jumps, route).toBeGreaterThan(300);
    expect(flown.seen, `${route}: doves were on their way`).toBeGreaterThan(500);
  }
});

test('every free place lies in open sky: one in the opening and one in each gap between two pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  for (const [width, height] of [[390, 844], [820, 1180], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', '/ar/', '/hi/']) {
      await arrive(page, route);
      const found = await page.evaluate(() => {
        const { rooms, beside, top } = window.skyState, hero = document.querySelector('.home-hero-v2'), from = scrollY;
        const parts = [...document.querySelector('main').children, document.querySelector('.footer')].filter(e => e.offsetHeight >= 40), out = { over: [], empty: 0, gaps: 0, low: 0, beside: Boolean(beside) };
        const box = r => ({ l: r.x - r.w / 2, r: r.x + r.w / 2, t: r.y + top - r.h / 2, b: r.y + top + r.h / 2 });
        for (const r of rooms) for (const e of parts) { const q = e.getBoundingClientRect(), a = box(r); if (e !== hero && a.r > q.left && a.l < q.right && a.b > q.top + 40 && a.t < q.bottom - 40) out.over.push(e.className); }
        parts.forEach((e, n) => { const next = parts[n + 1]; if (!next) return; const a = e.offsetTop + e.offsetHeight - from, b = next.offsetTop - from; if (b - a < 130) return; out.gaps++; if (!rooms.some(r => r.y + top > a && r.y + top < b)) out.empty++; });
        out.low = Math.max(...rooms.map(r => box(r).b)) - document.querySelector('.footer').getBoundingClientRect().top;
        return out;
      });
      expect(found, `${route} ${width}`).toMatchObject({ over: [], empty: 0, beside: width === 1920 });
      expect(found.gaps, `${route} ${width}`).toBeGreaterThan(5);
      expect(found.low, `${route} ${width}: above the footer`).toBeLessThanOrEqual(0);
    }
  }
});

test('doves are in sight in the open sky while the page scrolls, and none appears out of nothing', async ({ page }) => {
  await arrive(page, '/');
  const seen = await page.evaluate(async () => {
    const size = { w: innerWidth, h: innerHeight }, now = window.skyState, pages = now.pages.filter(q => q.r - q.l > innerWidth * 0.5), end = document.documentElement.scrollHeight - innerHeight, out = {};
    for (const speed of [500, 1000, 2000]) {
      // One flight is a throw of dice, so four of them are counted together.
      let seed, open = 0, there = 0, sudden = 0, far;
      for (const dice of [7, 8, 9, 10]) {
      seed = dice; far = [];
      const fly = window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647), camera = window.scVigil3D.journey();
      for (let i = 0; i < 60 * 24; i++) {
        const y = Math.min(end, Math.max(0, i - 120) * speed / 60), state = { ...now, clock: i / 60, dt: 1 / 60, energy: 1, to: [y / 950, y / end, Math.max(0, 1 - y / size.h / 0.8)], top: now.top - y, hand: false };
        if (y >= end) break;
        Object.assign(state, camera(state, size));
        const birds = fly(state, size), free = (x, z) => !pages.some(q => x > q.l && x < q.r && z > q.t + state.top && z < q.b + state.top);
        let here = 0, room = 0;
        for (let k = 0; k < birds.length; k += 12) {
          const [x, u, z, shown] = birds.subarray(k, k + 4);
          if (!z) continue;
          const [px, py] = window.onScreen(x, u, z, state), wing = 0.2 * size.h / state.eye[3] / z;
          const inside = shown > 0.35 && px > 8 && px < size.w - 8 && py > now.head + 8 && py < size.h - 8 && free(px, py);
          if (inside) here++;
          if (inside && far[k]) sudden++;
          far[k] = px < -2 * wing || px > size.w + 2 * wing || py < -2 * wing || py > size.h + 2 * wing;
        }
        if (y < size.h) continue;
        for (let z = now.head + 20; z < size.h - 20; z += 20) if (free(size.w / 2, z)) room += 20;
        if (room >= 120) { open++; if (here) there++; }
      }
      }
      out[speed] = { part: there / open, sudden };
    }
    return out;
  });
  for (const [speed, { part, sudden }] of Object.entries(seen)) {
    expect(part, `${speed} pixels a second`).toBeGreaterThan(0.7); // It was 0.03 on a phone at 1000.
    expect(sudden).toBe(0);
  }
});

});

test.describe('one heaven', () => {

test('while they drift, the sky and the rosary always show the same moment', async ({ page }) => {
  await page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
    window.moments = { sky: [], rose: [] };
    const plain = name => () => ({ ready: () => true, resize() {}, draw() { window.moments[name].push(document.timeline.currentTime); }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };` }));
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-deep').waitFor({ state: 'attached' });
  await page.waitForTimeout(200);
  const watch = ms => page.evaluate(async ms => {
    window.moments = { sky: [], rose: [] };
    await new Promise(done => setTimeout(done, ms));
    const { sky, rose } = window.moments;
    return { sky: sky.length, rose: rose.length, alone: rose.slice(1, -1).filter(t => !sky.includes(t)).length };
  }, ms);
  expect((await watch(7400)).alone).toBeLessThanOrEqual(3); // Also in the arrival and right after it. One picture finishes the birth.
  await page.evaluate(() => dispatchEvent(new Event('touchstart')));
  expect((await watch(2600)).alone).toBeLessThanOrEqual(1);
  const seen = await watch(1500);
  expect(seen.sky).toBeGreaterThan(10);
  expect(seen.sky).toBeLessThan(65); // Half the frames.
  expect(seen.rose).toBeGreaterThan(10);
  expect(seen.alone).toBeLessThanOrEqual(1);
});

test('the clouds move plainly while nobody touches the page', async ({ page }) => {
  await page.goto('/robots.txt');
  await page.addScriptTag({ content: loud('vigil3d.js') });
  const speed = await page.evaluate(({ width, height }) => {
    const camera = window.scVigil3D.journey(), size = { w: width, h: height };
    let clock = 0, view;
    const fly = (seconds, dt) => { for (let i = 0; i < seconds * 30; i++) { clock += dt; view = camera({ to: [0, 0, 1], aim: [0, 0], clock, dt, x: 0.7, y: 0.4 }, size); } return view; };
    fly(10, 1 / 30);
    const from = fly(1, 1 / 30), to = fly(2, 1 / 30), focal = height / to.eye[3];
    const pace = depth => Math.abs(to.air[0] - from.air[0]) / 2 / depth * focal, rest = fly(1, 0).air[0] - to.air[0];
    return { near: pace(3), far: pace(12), rest };
  }, page.viewportSize());
  expect(speed.near).toBeGreaterThan(page.viewportSize().width < 700 ? 15 : 30); // In pixels per second.
  expect(speed.near).toBeLessThan(90);
  expect(speed.far).toBeLessThan(speed.near / 3);
  expect(speed.rest).toBe(0);
});

test('the light of the rosary lets the doves through, and no dove is left when the sky is gone', async ({ page }) => {
  await page.goto('/robots.txt');
  await page.addScriptTag({ content: loud('vigil3d.js') });
  const seen = await page.evaluate(() => {
    let cuts = 0;
    const card = () => new Proxy({}, { get: (t, k) => ({
      getExtension: () => ({ COMPLETION_STATUS_KHR: 1, loseContext() {} }), getParameter: () => 'card', getError: () => 'NO_ERROR', isContextLost: () => false,
      getShaderParameter: () => true, getProgramParameter: () => true, getUniformLocation: (program, name) => name === 'veil' ? null : name,
      uniform4fv: (name, value) => { if (name === 'port' && value) cuts++; }, // Only the pass of the doves gives it a value.
    })[k] || (/^[A-Z_0-9]+$/.test(k) ? k : () => ({})) });
    const engine = make => { const canvas = document.createElement('canvas'); document.body.append(canvas); const gl = card(), real = canvas.getContext; canvas.getContext = kind => kind === 'webgl2' ? gl : real.call(canvas, kind); const e = window.scVigil3D[make](canvas); for (let i = 0; i < 99 && !e.ready(); i++); return e; };
    const sky = engine('sky'), rose = engine('create'), veil = document.createElement('canvas'), w = 1440, h = 900;
    sky.resize({ w, h, scale: 1 });
    rose.resize({ w: 800, h: 800, x: 640, scale: 1, cx: 480, cy: 285, chainCy: 300, R: 200, narrow: false, tilt: 1, veil, head: 0.55 });
    const frames = [], rooms = [{ x: 1070, y: 300, w: 800, h: 600 }], rosary = { cx: 1120, cy: 300, r: 200, sun: 285, yaw: 0.24, spread: 1, flare: 0, dir: 1 };
    for (let i = 1; i < 900; i++) {
      const state = { clock: i / 30, dt: 1 / 30, gap: 0, energy: 1, now: 0, step: 1 / 30, age: Math.min(4.6, i / 30), yaw: 0.24, scroll: 0, px: 0, py: 0, pulse: 0, pulsePower: 0, to: [0, 0, 1], aim: [0, 0], x: 0.78, y: 0.41, rosary, top: 86, base: 86, head: 86, foot: 900, words: [], pages: [], rooms, beside: false };
      sky.draw(state);
      cuts = 0;
      rose.draw(state);
      frames.push(cuts);
    }
    sky.destroy();
    cuts = 0;
    rose.draw({ clock: 31, step: 0.03, energy: 1, age: 4.6, yaw: 0.24, scroll: 0, px: 0, py: 0, pulse: 0, pulsePower: 0 });
    return { early: frames.slice(0, 20).reduce((a, b) => a + b, 0), first: frames.indexOf(2) / 30, beads: frames.filter(n => n === 2).length, through: frames.filter(Boolean).length, most: Math.max(...frames), after: cuts };
  });
  expect(seen.early).toBe(0); // Inside the first cloud nothing is cut out.
  expect(seen.through).toBeGreaterThan(300);
  // The great dove is cut out a second time, from the beads. It does not keep the visitor waiting.
  expect(seen.most).toBe(2);
  expect(seen.first).toBeGreaterThan(3.5);
  expect(seen.first).toBeLessThan(5);
  expect(seen.beads).toBeGreaterThan(60);
  expect(seen.beads).toBeLessThan(400);
  expect(seen.after).toBe(0);
});

test('the golden light at the page edge keeps off the words, runs along the cord, and rests', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  test.setTimeout(90_000);
  await countFrames(page);
  await page.route('**/vigil3d.js*', route => route.fulfill({ contentType: 'text/javascript', body: 'window.scVigil3D = { sky: () => null, create: () => null };' }));
  /* The words of the footer count too. */
  for (const [width, height] of [[390, 844], [844, 390], [821, 1180], [1200, 800], [1240, 800], [1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/', '/ar/', '/hi/']) {
      await page.goto(route);
      await lit(page);
      const seen = await page.evaluate(() => {
        const c = document.querySelector('.vg-trail').getBoundingClientRect(), cord = document.querySelector('.vg-cord').getBoundingClientRect(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange(), over = [];
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim() || n.parentElement.closest('header,script,style,noscript,option,.skip-link') || !n.parentElement.checkVisibility()) continue; range.selectNodeContents(n); for (const q of range.getClientRects()) if (q.width > 1 && q.height > 1 && q.left >= 0 && q.right <= innerWidth && q.right > c.left + 1 && q.left < c.right - 1) over.push(n.data.trim().slice(0, 30)); }
        return { over, cord: cord.width > 0, along: cord.left >= c.left && cord.right <= c.right, clicks: getComputedStyle(document.querySelector('.vg-trail')).pointerEvents };
      });
      expect(seen.over, `${route} ${width}`).toEqual([]);
      expect(seen.cord).toBe(width >= 1280 && height >= 600);
      if (seen.cord) expect(seen.along, `${route} ${width}`).toBe(true);
      expect(seen.clicks).toBe('none');
    }
  }
  await page.evaluate(() => scrollTo({ top: 2500, behavior: 'instant' }));
  await expect.poll(() => framesDuring(page, 400), { timeout: 9000 }).toBe(0);
  // Enlarged words need the margin.
  await page.addStyleTag({ content: 'html{font-size:150% !important}' });
  await expect(page.locator('.vg-trail')).toBeHidden();
  await expect(page.locator('.vg-cord')).toBeHidden();
  await page.waitForTimeout(200);
  await page.evaluate(() => scrollTo({ top: 3500, behavior: 'instant' }));
  expect(await framesDuring(page, 400)).toBeLessThanOrEqual(1); // The cord looks once which beads are lit.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  await expect(page.locator('.vg-trail')).toHaveCount(0);
});

});

// A stand-in for vigil-cave.js behind the stand-in sky. The drawn cave needs a real graphics card and is looked at by hand.
const caveStandIn = async page => {
  await standIn(page);
  await page.addInitScript(() => { Object.defineProperty(window, 'skyReady', { configurable: true, get: () => true, set() {} }); window.caveAsked = 0; });
  await page.route('**/vigil-cave.js*', route => route.fulfill({ contentType: 'text/javascript', body: `
    window.caveAsked++; window.caveDraws = window.caveGone = window.caveRests = 0;
    window.scVigilCave = { create: canvas => (window.caveCanvas = canvas, { ready: () => window.caveReady, resize(l) { window.caveSize = l; }, draw(s) { window.caveDraws++; window.caveState = { ...s }; window.caveMost = Math.max(window.caveMost || 0, s.flare); return window.caveSays ?? true; }, rest() { window.caveRests++; }, destroy() { window.caveGone++; } }) };` }));
};
const caveDrawn = async (page, ms = 500) => { const from = await page.evaluate(() => window.caveDraws); await page.waitForTimeout(ms); return await page.evaluate(() => window.caveDraws) - from; };
const goTo = (page, top) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), top);
// The cave's room is open before Why people pray.
const roomy = page => page.waitForFunction(() => document.querySelector('#why-people-pray').style.getPropertyValue('--vg-room') === '185vh');
// Where the cave's free space begins and ends on the page (between Meet him and Why people pray).
const gap = page => page.evaluate(() => { const a = document.querySelector('#start-here'); return [a.offsetTop + a.offsetHeight, document.querySelector('#why-people-pray').offsetTop, innerHeight]; }); // Pages lean a little while they come in, so not where they are seen.
const openCave = async (page, route = '/') => {
  await caveStandIn(page);
  await page.goto(route);
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await page.evaluate(() => { window.caveReady = true; });
  await goTo(page, 1);
  await goTo(page, Math.max(2, (await gap(page))[0] - 2 * (await gap(page))[2]));
  await roomy(page);
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-vg-cave'));
};

for (const route of ['/', '/ar/', '/ru/', '/th/']) test(`the small label under the portrait is dark enough for the shadow it stands in ${route}`, async ({ page, context }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  const reader = await context.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  await lit(page);
  const label = page.locator('.home-gallery .home-gallery-eyebrow');
  const ink = await label.evaluate(e => { const ink = getComputedStyle(e).color; e.style.setProperty('color', 'transparent', 'important'); document.documentElement.style.scrollBehavior = 'auto'; return ink; });
  for (const [width, height] of [[390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await label.evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight / 2));
    await page.waitForTimeout(1300); // The card has arrived.
    const clip = await label.evaluate(e => { const range = document.createRange(); range.selectNodeContents(e); const { x, y, width, height } = range.getBoundingClientRect(); return { x, y, width, height }; });
    const worst = await reader.evaluate(async ([src, ink]) => {
      const image = new Image(); image.src = src; await image.decode();
      const board = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d'); board.drawImage(image, 0, 0);
      const light = (r, g, b) => [r, g, b].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0), dark = light(...ink.match(/\d+/g).map(Number)), { data } = board.getImageData(0, 0, image.width, image.height);
      let worst = 99; for (let i = 0; i < data.length; i += 4) worst = Math.min(worst, (light(...data.subarray(i, i + 3)) + 0.05) / (dark + 0.05));
      return worst;
    }, [`data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`, ink]);
    expect(worst, `at ${width}px`).toBeGreaterThanOrEqual(4.5);
  }
});

test('the three years stand in one row', async ({ page }) => {
  for (const route of ['/', '/ar/', '/de/', '/ru/']) {
    await page.goto(route);
    await lit(page);
    expect(await page.evaluate(() => { const tops = [...document.querySelectorAll('.cinematic-facts > div')].map(e => Math.round(e.getBoundingClientRect().top)); return Math.max(...tops) - Math.min(...tops); }), route).toBeLessThan(2);
  }
});

test.describe('the cave of prayer with a stand-in engine', () => {

test('it is prepared once while the visitor looks at the opening, and the page makes room out of sight', async ({ page }) => {
  await caveStandIn(page);
  await page.addInitScript(() => { window.shift = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { window.shift += e.value; })).observe({ type: 'layout-shift' }); });
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  const text = await page.evaluate(() => { window.shift = 0; return document.querySelector('main').textContent; }), H = page.viewportSize().height;
  // Nobody has scrolled yet.
  await page.waitForFunction(() => window.caveAsked === 1);
  await roomy(page);
  const wide = await gap(page);
  expect((wide[1] - wide[0]) / H).toBeGreaterThan(1.4);
  expect((wide[1] - wide[0]) / H).toBeLessThan(1.9);
  expect(wide[0], 'the room is below the window').toBeGreaterThan(H);
  await expect(page.locator('.vg-cave')).toBeHidden(); // Until it is ready and near, the clouds are there.
  await goTo(page, wide[0] - 0.5 * H);
  await page.waitForTimeout(300);
  await expect(page.locator('.vg-cave')).toBeHidden();
  expect(await page.evaluate(() => window.caveDraws)).toBe(0);
  await page.evaluate(() => { window.caveReady = true; });
  await expect(page.locator('.vg-cave')).toBeVisible();
  await page.waitForFunction(() => window.caveDraws > 3);
  await goTo(page, 0);
  await expect(page.locator('.vg-cave')).toBeHidden();
  await goTo(page, wide[0]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.caveAsked)).toBe(1);
  expect(await page.evaluate(() => document.querySelector('main').textContent)).toBe(text);
  expect(await page.evaluate(() => window.shift)).toBe(0);
});

test('a hard first hand does not miss the cave: its room is open, on dark ground, as soon as the card is known to show it, and nobody sees a word move', async ({ page }) => {
  await page.addInitScript(() => { window.shift = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { window.shift += e.value; })).observe({ type: 'layout-shift' }); });
  const lies = () => page.evaluate(() => ({ room: document.querySelector('#why-people-pray').style.getPropertyValue('--vg-room'), glass: document.documentElement.hasAttribute('data-vg-cave'), ground: document.querySelectorAll('.vg-ground').length, act: document.documentElement.dataset.act }));
  for (const route of ['/', '/ar/']) for (const quick of [true, false]) {
    // The sky is accepted by the card, but not ready yet. The file of the cave is not even asked for.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    let come;
    const later = new Promise(done => { come = done; });
    await page.route('**/vigil3d.js*', async r => { await later; await r.fulfill({ contentType: 'text/javascript', body: `
      window.skyReady = false;
      window.scVigil3D = { quick: ${quick}, create: () => null, sky: () => (window.made = { ready: () => window.skyReady, resize() {}, draw() {}, destroy() {} }) };` }); });
    await page.route('**/vigil-cave.js*', r => r.abort());
    await page.goto(route, { waitUntil: 'commit' });
    await lit(page);
    await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => setTimeout(done, 300)); window.shift = 0; }); // The letters have found their form.
    come();
    await page.waitForFunction(() => window.made);
    if (!quick) { await page.waitForTimeout(400); expect(await lies(), route).toEqual({ room: '', glass: false, ground: 0, act: undefined }); continue; } // A slow device.
    await expect.poll(lies, { message: route }).toEqual({ room: '185vh', glass: true, ground: 1, act: undefined });
    expect(await page.evaluate(() => [scrollY, window.shift])).toEqual([0, 0]);
    const [top, end, H] = await gap(page);
    expect((end - top) / H).toBeGreaterThan(1.4);
    // Whoever is there already stands in the dark, from the edge of the last page to the snow.
    await goTo(page, top + 0.5 * H);
    await expect.poll(async () => (await lies()).act, { message: route }).toBe('night');
    expect(await page.evaluate(() => { const g = document.querySelector('.vg-ground').getBoundingClientRect(), s = document.querySelector('.home-travel').getBoundingClientRect(); return g.top <= 0 && Math.abs(g.bottom - s.top) < 2; })).toBe(true);
    // No false promise: when the cave cannot come, day returns and the room closes.
    await page.evaluate(() => { window.skyReady = true; });
    await expect.poll(lies, { message: `${route}: it cannot come`, timeout: 15000 }).toEqual({ room: '', glass: false, ground: 0, act: undefined });
  }
  // An address with a name still begins in the day.
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.scVigil3D = { quick: true, create: () => null, sky: () => (window.made = { ready: () => false, resize() {}, draw() {}, destroy() {} }) };' }));
  await page.goto('about:blank');
  await page.goto('/#latest-news');
  await lit(page);
  await page.waitForFunction(() => window.made);
  await page.waitForTimeout(400);
  expect(await lies()).toEqual({ room: '', glass: false, ground: 0, act: undefined });
});

test('while the cave builds a program in a browser that waits for every canvas, nobody else paints, and then all go on', async ({ page }) => {
  await caveStandIn(page);
  await page.addInitScript(() => { window.caveReady = 0; }); // It says: the card is at work for me.
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-cave').waitFor({ state: 'attached' });
  const skyDrawn = async () => { const from = await page.evaluate(() => window.skyDraws); await page.waitForTimeout(400); return await page.evaluate(() => window.skyDraws) - from; };
  await expect.poll(skyDrawn).toBe(0);
  expect(await page.evaluate(() => window.skyDraws), 'the sky was there before').toBeGreaterThan(0);
  await page.evaluate(() => { window.caveReady = false; }); // Not ready, but this picture belongs to the others.
  await expect.poll(skyDrawn).toBeGreaterThan(0);
  await page.evaluate(() => { window.caveReady = 0; });
  await expect.poll(skyDrawn).toBe(0);
  // A cave that fails at its work holds nobody up.
  await page.evaluate(() => window.caveCanvas.dispatchEvent(new Event('webglcontextlost')));
  await expect.poll(skyDrawn).toBeGreaterThan(0);
});

test('its room is open at the first scroll in every window, also in tall ones', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  await caveStandIn(page);
  await page.addInitScript(() => { window.caveReady = true; });
  for (const [width, height] of [[320, 568], [540, 1080], [768, 1024], [820, 1180], [1080, 1920], [1280, 720], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/ar/');
    await roomy(page);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    const [top, end] = await gap(page);
    expect((end - top) / height, `${width}x${height}`).toBeGreaterThan(1.4);
    await goTo(page, top - 0.6 * height);
    await expect(page.locator('.vg-cave'), `${width}x${height}`).toBeVisible();
  }
});

test('scrolling is the flight, and it covers no word, link or button', async ({ page }) => {
  await openCave(page);
  const [top, end, H] = await gap(page), seen = [];
  for (const part of [0.1, 0.5, 0.9]) {
    await goTo(page, top - H + part * (H + end - top));
    await page.waitForTimeout(900);
    const state = await page.evaluate(() => window.caveState);
    expect(state.at).toBeCloseTo(part, 1);
    expect(state.top).toBeGreaterThan(state.bottom);
    seen.push(state.clock);
  }
  expect(seen[2]).toBeGreaterThan(seen[0]);
  await goTo(page, top + 0.2 * H);
  const hit = await page.evaluate(() => {
    const cave = document.querySelector('.vg-cave'), box = cave.getBoundingClientRect(), under = document.elementFromPoint(innerWidth / 2, innerHeight * 0.6);
    return { events: getComputedStyle(cave).pointerEvents, hidden: cave.getAttribute('aria-hidden'), under: under.className, wide: box.width - document.documentElement.clientWidth, sideways: document.documentElement.scrollWidth - innerWidth };
  });
  expect(hit).toMatchObject({ events: 'none', hidden: 'true' });
  expect(hit.under).not.toContain('vg-cave');
  expect(hit.sideways).toBeLessThanOrEqual(0);
  // The pages stay in front of it.
  await goTo(page, end - 0.5 * H);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => { const a = document.querySelector('#why-people-pray a').getBoundingClientRect(); return document.elementFromPoint(a.x + a.width / 2, Math.min(innerHeight - 5, a.y + a.height / 2)).closest('#why-people-pray') !== null; })).toBe(true);
  const pixels = await page.evaluate(() => window.caveSize.w * window.caveSize.h * window.caveSize.scale ** 2);
  expect(pixels).toBeLessThanOrEqual(2.01e6);
});

test('someone who is further down keeps their line when the room opens above them, and finds the cave on the way back', async ({ page }) => {
  await page.addInitScript(() => { window.shifts = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.shifts.push(e.value))).observe({ type: 'layout-shift' }); });
  for (const route of ['/', '/ar/']) {
    await caveStandIn(page);
    let come;
    const later = new Promise(done => { come = done; });
    await page.route('**/vigil-cave.js*', async r => { await later; await r.fallback(); });
    await page.goto(route, { waitUntil: 'domcontentloaded' }); // On a busy computer the page asks for the cave before it has loaded, and then it would wait for it.
    await lit(page);
    await page.locator('.vg-sky').waitFor({ state: 'attached' });
    await page.evaluate(() => document.fonts.ready);
    // Its place is in view: nothing opens while someone could see a word move.
    const [, start, H] = await gap(page);
    await goTo(page, start - 0.5 * H);
    await page.waitForTimeout(600); // The menu of the site finds its height, which can change with the first scroll.
    const before = await gap(page);
    come();
    await page.waitForFunction(() => window.caveAsked === 1);
    await page.waitForTimeout(500);
    (await gap(page)).forEach((v, n) => expect(Math.abs(v - before[n]), route).toBeLessThan(1));
    // Further down, a line is read. The room opens above it when the page lies still.
    await page.evaluate(() => {
      window.mark = [...document.querySelectorAll('main > .section')].find((e, n) => n > 1 && e.offsetHeight < 1000 && e.nextElementSibling.offsetHeight < 1000);
      scrollTo({ top: window.mark.offsetTop - innerHeight / 3, behavior: 'instant' });
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => { window.was = window.mark.getBoundingClientRect().top; window.shifts = []; window.caveReady = true; });
    await roomy(page);
    await page.waitForTimeout(300);
    const wide = await gap(page);
    expect(wide[1] - wide[0]).toBeGreaterThan(1.4 * H);
    expect(Math.abs(await page.evaluate(() => window.mark.getBoundingClientRect().top - window.was)), route).toBeLessThan(2);
    expect(await page.evaluate(() => window.shifts.reduce((a, b) => a + b, 0)), route).toBe(0);
    await goTo(page, wide[1] - 0.4 * H);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.caveState.at)).toBeGreaterThan(0.6);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('it lives while it is in view and sleeps out of sight and in a hidden tab', async ({ page }) => {
  await openCave(page);
  expect(await page.evaluate(() => window.caveDraws)).toBe(0);
  const [top] = await gap(page);
  await goTo(page, top);
  await page.waitForTimeout(1100); // It comes out of the clouds in less than a second.
  expect(await caveDrawn(page)).toBeGreaterThan(5);
  const sky = await page.evaluate(() => window.skyDraws);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.skyDraws), 'the sky rests behind it').toBeLessThan(sky + 2);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.away }); window.away = true; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  expect(await caveDrawn(page)).toBe(0);
  await page.evaluate(() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')); });
  expect(await caveDrawn(page)).toBeGreaterThan(5);
  await goTo(page, 0);
  await page.waitForTimeout(100);
  expect(await caveDrawn(page)).toBe(0);
  expect(await page.evaluate(() => window.caveRests)).toBeGreaterThan(0);
  expect(await page.evaluate(() => { const from = window.skyDraws; return new Promise(r => setTimeout(() => r(window.skyDraws - from), 400)); }), 'the sky is back').toBeGreaterThan(3);
});

test('it rests 45 seconds after the last movement of the visitor', async ({ page }) => {
  await clock(page);
  await caveStandIn(page);
  await page.goto('/');
  const pass = async ms => { for (let i = 0; i < ms; i += 200) { await page.clock.runFor(200); await page.waitForTimeout(50); } };
  await pass(2000);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await page.evaluate(() => { window.caveReady = true; });
  const [top, , H] = await gap(page);
  await goTo(page, Math.max(1, top - 2 * H));
  await pass(1000);
  expect(await page.evaluate(() => document.querySelector('#why-people-pray').style.getPropertyValue('--vg-room'))).toBe('185vh');
  await goTo(page, top);
  await pass(1000);
  const count = () => page.evaluate(() => window.caveDraws);
  let from, alone;
  const second = async () => { from = await count(); await page.clock.runFor(1000); return alone = await count() - from; };
  await expect.poll(second, { message: 'nobody scrolls: half the frames', timeout: 20000 }).toBeLessThan(45); // A busy machine reports the last scroll late.
  expect(alone).toBeGreaterThan(15);
  await page.clock.fastForward(46000);
  await page.clock.runFor(200);
  from = await count();
  await page.clock.runFor(2000);
  expect(await count()).toBe(from);
  await page.evaluate(() => dispatchEvent(new Event('touchstart')));
  await page.clock.runFor(1000);
  expect(await count()).toBeGreaterThan(from + 15);
});

test('less motion or a lost graphics engine leaves no empty room, and the visitor stays beside what they read', async ({ page }) => {
  for (const change of ['calm', 'lost']) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await openCave(page);
    const [top, end, H] = await gap(page);
    await goTo(page, end - 0.3 * H);
    await page.locator('.vg-cave').waitFor({ state: 'visible' });
    if (change === 'calm') await page.emulateMedia({ reducedMotion: 'reduce' }); else await page.evaluate(() => window.caveCanvas.dispatchEvent(new Event('webglcontextlost')));
    await expect(page.locator('.vg-cave')).toHaveCount(0);
    expect(await caveDrawn(page, 300)).toBe(0);
    expect(await page.evaluate(() => window.caveGone)).toBe(1);
    const after = await gap(page);
    expect(Math.abs(after[0] - top), change).toBeLessThan(3);
    expect(after[1] - after[0], change).toBeLessThan(0.45 * H);
    expect(await page.evaluate(() => document.documentElement.hasAttribute('data-vg-cave')), change).toBe(false);
    expect(Math.abs(await page.evaluate(() => document.querySelector('#why-people-pray').getBoundingClientRect().top) - 0.3 * H), change).toBeLessThan(3);
  }
});

test('while the dark cave stands under the menu the page says that it is night, and takes the word back outside, on leaving and on failure', async ({ page }) => {
  const act = () => page.evaluate(() => document.documentElement.dataset.act);
  for (const end of ['up', 'day', 'calm', 'lost', 'broken']) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await openCave(page);
    expect(await act()).toBeUndefined();
    const [top, below, H] = await gap(page);
    await page.evaluate(() => { window.caveSays = 3; window.told = 0; new MutationObserver(() => window.told++).observe(document.documentElement, { attributes: true, attributeFilter: ['data-act'] }); });
    await goTo(page, (top + below - H) / 2);
    await expect.poll(act).toBe('night');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.told), 'said once, not in every frame').toBe(1);
    if (end === 'up') await goTo(page, 0);
    if (end === 'day') await page.evaluate(() => { window.caveSays = 1; dispatchEvent(new Event('touchstart')); });
    if (end === 'calm') await page.emulateMedia({ reducedMotion: 'reduce' });
    if (end === 'lost') await page.evaluate(() => window.caveCanvas.dispatchEvent(new Event('webglcontextlost')));
    if (end === 'broken') onPurpose(/Error: card/);
    if (end === 'broken') await page.evaluate(() => { Object.defineProperty(window, 'caveSays', { get() { throw new Error('card'); } }); dispatchEvent(new Event('touchstart')); });
    await expect.poll(act, end).toBeUndefined();
    // The word of another scene is not touched.
    await page.evaluate(() => { document.documentElement.dataset.act = 'night'; });
    await goTo(page, 10);
    await page.waitForTimeout(200);
    expect(await act(), end).toBe('night');
  }
});

test('on a slow device the cave gets a smaller picture and a still sky, and it stays', async ({ page }) => {
  // Frames every 40 milliseconds, as soon as the test says so.
  await page.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); let from = 0; window.requestAnimationFrame = f => real(function wait(t) { if (window.slowly && t - from < 40 && t !== from) return real(wait); from = t; f(t); }); });
  await openCave(page);
  const [top, , H] = await gap(page);
  await goTo(page, top - 0.5 * H);
  await expect(page.locator('.vg-cave')).toBeVisible();
  const first = await page.evaluate(() => window.caveSize.scale);
  await page.evaluate(() => { window.slowly = true; let n = 0; window.going = setInterval(() => scrollBy(0, n++ % 2 ? 2 : -2), 200); });
  await expect.poll(() => page.evaluate(() => window.caveSize.scale), { timeout: 9000 }).toBeLessThan(first * 0.7);
  await page.waitForTimeout(3000);
  const sky = await page.evaluate(() => window.skyDraws), cave = await page.evaluate(() => window.caveDraws);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.skyDraws)).toBe(sky);
  expect(await page.evaluate(() => window.caveDraws)).toBeGreaterThan(cave + 4);
  await expect(page.locator('.vg-cave')).toBeVisible();
});

test('a browser that saves battery gives half the pictures, and the cave keeps its fine picture', async ({ page }) => {
  await page.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); let from = 0; window.requestAnimationFrame = f => real(function wait(t) { if (t - from < 30 && t !== from) return real(wait); from = t; f(t); }); });
  await openCave(page);
  const [top, , H] = await gap(page);
  await goTo(page, top - 0.5 * H);
  await expect(page.locator('.vg-cave')).toBeVisible();
  const first = await page.evaluate(() => { let n = 0; window.going = setInterval(() => scrollBy(0, n++ % 2 ? 2 : -2), 200); return window.caveSize.scale; });
  await page.waitForTimeout(3500);
  expect(await page.evaluate(() => window.caveSize.scale)).toBeCloseTo(first, 2);
});

test('after a reload the visitor finds the same page at the same height, and the room of the cave open again', async ({ page }) => {
  await openCave(page);
  const at = name => page.evaluate(name => document.querySelector(name).offsetTop - scrollY, name);
  for (const name of ['#today', '#monthly-prayer', '#why-people-pray']) {
    await page.evaluate(name => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.querySelector(name).offsetTop - 120); }, name);
    await page.waitForTimeout(400);
    for (let n = 0; n < 2; n++) {
      await page.reload();
      await lit(page);
      await expect.poll(async () => Math.abs(await at(name) - 120)).toBeLessThan(6);
      await roomy(page);
      await expect.poll(async () => Math.abs(await at(name) - 120)).toBeLessThan(6);
    }
  }
});

test('a reload in the cave is dark from the first moment of the look until the cave is drawn, and the light comes back if it cannot come', async ({ page }) => {
  await openCave(page);
  const at = () => page.evaluate(() => ({ top: document.querySelector('#monthly-prayer').offsetTop - scrollY, act: document.documentElement.dataset.act, glass: document.documentElement.hasAttribute('data-vg-cave'), ground: document.querySelectorAll('.vg-ground').length }));
  const read = async () => {
    await page.evaluate(() => { window.caveReady = true; window.caveSays = 3; document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.querySelector('#monthly-prayer').offsetTop - 120); });
    await expect.poll(at, { timeout: 15000 }).toMatchObject({ act: 'night', glass: true, ground: 0 });
  };
  await read();
  await page.reload();
  await lit(page);
  await expect.poll(at, { timeout: 15000 }).toMatchObject({ act: 'night', glass: true, ground: 1 });
  expect(Math.abs((await at()).top - 120)).toBeLessThan(6);
  // The dark ground reaches from above the window to the snow, and no word loses its place on it.
  const ground = await page.evaluate(() => { const g = document.querySelector('.vg-ground').getBoundingClientRect(), s = document.querySelector('.home-travel').getBoundingClientRect(); return { top: g.top, gap: Math.abs(g.bottom - s.top), sideways: document.documentElement.scrollWidth - innerWidth }; });
  expect(ground.top).toBeLessThan(0);
  expect(ground.gap).toBeLessThan(2);
  expect(ground.sideways).toBeLessThanOrEqual(0);
  // Outside the cave it is day, also before the cave is drawn.
  await goTo(page, 0);
  await expect.poll(async () => (await at()).act).toBeUndefined();
  await read(); // Now the cave is drawn, and the ground has gone.
  await expect(page.locator('.vg-cave')).toBeVisible();
  // It cannot come this time.
  await page.route('**/vigil-cave.js*', route => route.abort());
  await page.reload();
  await lit(page);
  await expect.poll(at, { timeout: 15000 }).toMatchObject({ act: undefined, glass: false, ground: 0 });
  expect(Math.abs((await at()).top - 120)).toBeLessThan(6);
  expect(await page.evaluate(() => document.querySelector('#why-people-pray').style.getPropertyValue('--vg-room'))).toBe('');
});

test('after a reload in the cave, going back to an address with a name finds its place again', async ({ page }) => {
  await openCave(page);
  await page.evaluate(() => { window.caveSays = 3; });
  const top = name => page.evaluate(name => document.querySelector(name).getBoundingClientRect().top, name);
  const follow = async name => { // A real press on a link: the browser remembers other things for it than for a change by a script.
    await page.evaluate(name => document.body.append(Object.assign(document.createElement('a'), { id: 'way-of-the-test', href: name, textContent: 'go', style: 'position:fixed;left:4px;bottom:4px;z-index:2147483647;width:44px;height:44px' })), name);
    await page.locator('#way-of-the-test').click();
    await page.evaluate(() => document.querySelector('#way-of-the-test').remove());
    await expect.poll(async () => Math.abs(await top(name) - 110)).toBeLessThan(60);
  };
  await page.evaluate(() => scrollTo({ top: document.querySelector('#why-people-pray').offsetTop - 60, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.caveDraws)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.act)).toBe('night');
  await page.reload();
  await lit(page);
  await expect.poll(async () => Math.abs(await top('#why-people-pray') - 60)).toBeLessThan(6);
  await follow('#monthly-prayer');
  await follow('#life-in-brief');
  await page.goBack();
  await expect.poll(async () => Math.abs(await top('#monthly-prayer') - 110)).toBeLessThan(60);
  await page.goForward();
  await expect.poll(async () => Math.abs(await top('#life-in-brief') - 110)).toBeLessThan(60);
});

test('between day and night the menu keeps one full pane, so that no words of the page shine through', async ({ page }) => {
  await openCave(page);
  const [, end, H] = await gap(page);
  await goTo(page, end + 2 * H);
  await page.waitForTimeout(600);
  await goTo(page, end + 1.7 * H);
  await expect(page.locator('html')).not.toHaveClass(/sc-menu-away/);
  await page.waitForTimeout(700);
  const least = night => page.evaluate(night => new Promise(done => {
    const root = document.documentElement, bar = document.querySelector('.topbar'), from = performance.now(), seen = [];
    if (night) root.dataset.act = 'night'; else delete root.dataset.act;
    (function look() {
      seen.push(1 - ['::before', '::after'].reduce((n, side) => n * (1 - getComputedStyle(bar, side).opacity), 1));
      if (performance.now() - from < 700) requestAnimationFrame(look); else done(Math.min(...seen));
    })();
  }), night);
  expect(await least(true)).toBeGreaterThan(0.9);
  expect(await least(false)).toBeGreaterThan(0.85);
});

test('a device that is too slow for the clouds gets no cave either, and its room closes where nobody sees it', async ({ page }) => {
  await openCave(page);
  const [top, end, H] = await gap(page);
  await goTo(page, end + 0.2 * H);
  await page.evaluate(() => { window.skySlow = true; });
  await expect(page.locator('.vg-cave')).toHaveCount(0);
  expect((await gap(page))[1]).toBeCloseTo(end, 0); // Not while the page beside it is in view.
  await goTo(page, Math.max(1, top - 2 * H));
  await expect.poll(async () => { const [a, b] = await gap(page); return b - a < 0.45 * H; }).toBe(true);
});

for (const [name, route, media, frugal] of [['less motion', '/', { reducedMotion: 'reduce' }], ['forced colors', '/', { forcedColors: 'active' }], ['Save-Data', '/', {}, true], ['a content page', '/history', {}], ['the novena', '/saint-charbel-novena', {}]]) test(`it is never asked for: ${name}`, async ({ page }) => {
  await caveStandIn(page);
  if (frugal) await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ saveData: true, addEventListener() {} }) }));
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none', ...media });
  await page.goto(route);
  if (!media.forcedColors) await lit(page);
  await page.waitForTimeout(400);
  await goTo(page, 900);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.caveAsked)).toBe(0);
  await expect(page.locator('.vg-cave')).toHaveCount(0);
});

test('in Arabic the cave is mirrored, and only there', async ({ page }) => {
  await caveStandIn(page);
  for (const [route, side] of [['/', 1], ['/ar/', -1]]) {
    await page.goto(route);
    // Its own canvas, looked at in one moment. The page's canvas may already be there, hidden, and a hidden element has no transform.
    const seen = await (await page.waitForFunction(() => {
      document.documentElement.classList.add('sc-vigil');
      const mine = document.querySelector('#cave-of-the-test') || document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'vg-cave', id: 'cave-of-the-test' }));
      const style = getComputedStyle(mine);
      return style.position === 'fixed' && { side: new DOMMatrix(style.transform).a, page: getComputedStyle(document.body).transform, sideways: document.documentElement.scrollWidth - innerWidth };
    })).jsonValue();
    expect(seen, route).toMatchObject({ side, page: 'none' });
    expect(seen.sideways, route).toBeLessThanOrEqual(0);
  }
});

for (const alone of [false, true]) test(`its models are made ${alone ? 'in small pieces where there are no threads' : 'on a thread of their own'} and closed: no monk, wall or altar has a hole`, async ({ page }) => {
  // The real file with a drawing surface that only listens. Every edge of a closed shape belongs to two triangles.
  if (alone) onPurpose(/Worker is not a constructor/);
  await page.goto('/robots.txt');
  const found = await page.evaluate(async alone => {
    if (alone) window.Worker = undefined;
    await new Promise((done, fail) => { const s = document.createElement('script'); s.src = '/vigil-cave.js'; s.onload = done; s.onerror = fail; document.documentElement.append(s); });
    const shapes = [], gl = new Proxy({}, { get: (t, k) => /^(getError|isContextLost)$/.test(k) ? () => 0 : k === 'getParameter' ? () => 'card' : k === 'getSyncParameter' ? () => 'SIGNALED' : k === 'bufferData' ? (target, data) => { if (data instanceof Uint32Array) shapes.push(data); } : /^[A-Z_0-9]+$/.test(k) ? k : () => ({}) });
    const scene = window.scVigilCave.create({ getContext: () => gl }, true);
    let worst = 0;
    // A slow runner can need longer than 20000 turns for the worker's models: keep waiting by the clock too.
    for (let i = 0, end = performance.now() + 20000; (i < 20000 || performance.now() < end) && !scene.ready(true); i++) { const from = performance.now(); if (scene.ready(true)) break; worst = Math.max(worst, performance.now() - from); if (i % 20 === 0) await new Promise(r => setTimeout(r)); }
    return { worst, open: shapes.map(index => { const edges = new Set(); for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = index[i + k], b = index[i + (k + 1) % 3], back = b * 1e6 + a; if (!edges.delete(back)) edges.add(a * 1e6 + b); } return edges.size / index.length; }) };
  }, alone);
  expect(found.open.length).toBe(7);
  // The chapel and the cliff end where nobody looks: at the edge of their block.
  expect(found.open[0]).toBeLessThan(0.01);
  expect(found.open[1]).toBeLessThan(0.01);
  for (const part of found.open.slice(2, 5)) expect(part, 'altar, walking and kneeling monks').toBeLessThan(0.0002);
  expect(found.worst).toBeLessThan(alone ? 50 : 25);
});

});

// The real file with a drawing surface that only listens. more: what this card does otherwise.
const caveAlone = page => page.evaluate(async () => {
  window.Worker = undefined;
  await new Promise((done, fail) => { const s = document.createElement('script'); s.src = '/vigil-cave.js'; s.onload = done; s.onerror = fail; document.documentElement.append(s); });
  window.caveOn = more => window.scVigilCave.create({ width: 900, height: 900, getContext: () => new Proxy({}, { get: (t, k) => more[k] || (/^(getError|isContextLost)$/.test(k) ? () => 0 : k === 'getParameter' ? () => 'card' : k === 'getSyncParameter' ? () => 'SIGNALED' : /^[A-Z_0-9]+$/.test(k) ? k : () => ({})) }) }, true);
});

test('where the browser cannot say when a program is ready, the cave asks nothing before its fence is passed, takes turns with the others, and stays away where the sky was slow', async ({ page }) => {
  onPurpose(/Worker is not a constructor/);
  await page.goto('/robots.txt');
  await caveAlone(page);
  const seen = await page.evaluate(async () => {
    const card = { getExtension: name => name === 'KHR_parallel_shader_compile' ? null : {} }, out = {};
    window.scVigil3D = { quick: false };
    out.slow = window.caveOn(card);
    window.scVigil3D = { quick: true };
    let open = true, asked = 0, drawn = 0;
    const scene = window.caveOn({ ...card, getSyncParameter: () => open ? 'UNSIGNALED' : 'SIGNALED', getProgramParameter: () => ++asked, drawElementsInstanced: () => { drawn++; }, drawArraysInstanced: () => { drawn++; } });
    out.links = [scene.ready(true), scene.ready(true), asked];
    open = false;
    let says = [], last;
    for (let i = 0; i < 20000 && !drawn; i++) { last = scene.ready(true); if (i % 20 === 0) await new Promise(r => setTimeout(r)); }
    out.first = last; // Something is drawn: nobody else may paint now, and not before the card is done.
    open = true; const before = drawn; out.busy = [scene.ready(true), scene.ready(true), drawn - before]; open = false;
    // Then every second picture belongs to the others.
    for (let i = 0; i < 99; i++) { const was = drawn, say = scene.ready(true); says.push([say, drawn > was]); if (say === true) break; }
    out.turns = says.slice(0, 6); out.end = says.at(-1)[0];
    return out;
  });
  expect(seen).toEqual({ slow: null, links: [0, 0, 0], first: 0, busy: [0, 0, 0], turns: [[false, false], [0, true], [false, false], [0, true], [false, false], [0, true]], end: true });
});

test('the part that the cave leaves out behind the card never has a negative height', async ({ page }) => {
  onPurpose(/Worker is not a constructor/);
  await page.goto('/robots.txt');
  await caveAlone(page);
  const boxes = await page.evaluate(async () => {
    const out = [], scene = window.caveOn({ scissor: (...box) => out.push(box) });
    for (let i = 0; i < 20000 && !scene.ready(true); i++) if (i % 20 === 0) await new Promise(r => setTimeout(r));
    scene.resize({ w: 900, h: 900, scale: 1 });
    // A page that hurries: the part keeps so far away from the edges of the card that nothing of it is left.
    for (const card of [[0.1, 0.5, 0.8, 0.4], [0.1, 0.5, 0.8, -0.2], false]) scene.draw({ at: 0.1, card, clock: 1, px: 0, py: 0, top: 0.4, bottom: -2, middle: 0.5 });
    return out;
  });
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) expect(box[3]).toBeGreaterThan(0);
});

test.describe('the way through the cave', () => {
// The real file with a drawing surface that only listens: where the eye is, and where the monks are.
const walk = (page, phone) => page.evaluate(async phone => {
  window.Worker = undefined;
  await new Promise((done, fail) => { const s = document.createElement('script'); s.src = '/vigil-cave.js'; s.onload = done; s.onerror = fail; document.documentElement.append(s); });
  let sent = [];
  const gl = new Proxy({}, { get: (t, k) => /^(getError|isContextLost)$/.test(k) ? () => 0 : k === 'getParameter' ? () => 'card' : k === 'getSyncParameter' ? () => 'SIGNALED' : k === 'bufferData' ? (target, data) => { if (data instanceof Float32Array) sent.push(data); } : /^[A-Z_0-9]+$/.test(k) ? k : () => ({}) });
  const scene = window.scVigilCave.create({ getContext: () => gl, width: 1440, height: 900 }, phone), kneel = [], steps = [];
  for (let i = 0; i < 20000 && !scene.ready(true); i++) if (i % 20 === 0) await new Promise(r => setTimeout(r));
  sent.forEach(d => { if (d.length === 64) for (let i = 0; i < 64; i += 8) if (d[i + 4] === 3) kneel.push([d[i], 0, d[i + 2], 1.1]); });
  scene.resize({ w: 1440, h: 900, scale: 1 });
  let clock = 20;
  const go = (at, more) => {
    sent = [];
    const says = scene.draw({ at, clock: clock += 0.016, px: 0, py: 0, top: 9, bottom: -9, middle: 0.5, ...more }), scene4 = sent.find(d => d.length > 250 && Math.abs(d[67] - clock) < 0.01), eye = [...scene4.slice(64, 67)], monks = [...kneel];
    sent.forEach(d => { if (d.length % 8 === 0 && d.length < 200) for (let i = 0; i < d.length; i += 8) if (d[i + 4] === 2) monks.push([d[i], d[i + 1], d[i + 2], 1.6]); });
    steps.push({ at, says, eye, stir: scene4[scene4.length - 4], near: Math.min(...monks.map(([x, y, z, tall]) => Math.hypot(eye[0] - x, eye[1] - Math.max(y, Math.min(y + tall, eye[1])), eye[2] - z))) });
  };
  for (let i = 0; i <= 200; i++) go(i / 200);
  for (let i = 200; i >= 0; i--) go(i / 200);
  for (let i = 0; i <= 25; i++) go(i / 25);
  for (let i = 0; i < 400; i++) go(0.5);
  const near = [0, 0.5, 1].map(near => { go(1, { near, flare: near }); return steps.pop(); }), lintel = [-0.1, 0.2, 0.8, 0.9].map(bottom => { go(1, { bottom }); return steps.pop().says; });
  return { kneel: kneel.length, steps, near, lintel };
}, phone);

for (const phone of [false, true]) test(`the visitor passes no monk and comes no nearer than 2.5 m to one, ${phone ? 'on a phone' : 'on a computer'}`, async ({ page }) => {
  onPurpose(/Worker is not a constructor/);
  await page.goto('/robots.txt');
  const { kneel, steps, near, lintel } = await walk(page, phone);
  expect(kneel).toBeGreaterThanOrEqual(8);
  expect(Math.min(...steps.map(s => s.near))).toBeGreaterThan(2.5);
  // The one picture: at kneeling height, four metres from the middle of the altar, and he stays on his knees until the lintel has passed.
  for (const s of steps.filter(s => s.at >= 0.47)) {
    expect(Math.abs(s.eye[0])).toBeLessThan(0.07);
    expect(Math.abs(s.eye[1] - 1.15)).toBeLessThan(0.06);
    expect(Math.abs(s.eye[2] + 4)).toBeLessThan(0.05);
    expect(s.says).toBe(3);
  }
  // At the candle he leans a little nearer, never too near to a brother.
  expect(near[2].eye[2]).toBeLessThan(near[0].eye[2] - 0.3);
  expect(Math.min(...near.map(s => s.near))).toBeGreaterThan(2.5);
  // The lintel comes up from below: the sky is behind it, it is night until the stone reaches the menu, and then it is day.
  expect(lintel).toEqual([3, 2, 2, 0]);
  // Outside it is day.
  for (const s of steps.filter(s => s.at < 0.3)) expect(s.says & 2, String(s.at)).toBe(0);
  // The smoke is restless with him, and stands straight when he is still.
  expect(Math.max(...steps.map(s => s.stir))).toBeGreaterThan(0.3);
  expect(steps.at(-1).stir).toBeLessThan(0.05);
});
});

test.describe('the candles with a stand-in engine', () => {
// The real places, times and flames; only the drawing is left out, because it needs a graphics card.
const waxStandIn = async page => {
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.skyDraws = 0;
    window.scVigil3D = { create: () => null, sky: () => ({ ready: () => true, resize() {}, draw(s) { window.skyDraws++; window.skyTap = s.tap; window.skyMoment = document.timeline.currentTime; }, destroy() {} }) };` }));
  await page.route('**/vigil-candles.js*', r => r.fulfill({ contentType: 'text/javascript', body: loud('vigil-candles.js') + `
    window.waxDraws = 0; window.waxGone = 0;
    window.scVigilCandles.engine = canvas => ({ baked: {}, ready: () => true, resize() {}, bake(g) { this.baked[g.key] = { done: 2 }; }, drop(key) { delete this.baked[key]; },
      draw(groups) { window.waxDraws++; window.wax = groups.map(g => ({ ...g, top: g.y + canvas.getBoundingClientRect().top + scrollY })); }, destroy() { window.waxGone++; } });
    { const begin = window.scVigilCandles.start; // In braces: on a busy computer a page can ask for the file once more.
      window.scVigilCandles.start = shared => begin({ ...shared, life: window.life = shared.life }); }` }));
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.scrollBehavior = 'auto'; }));
};
const down = (page, y) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
const height = page => page.evaluate(() => document.querySelector('.footer').getBoundingClientRect().bottom + scrollY);
// Comes down to the grotto before the footer and waits until it is there. The whole arch stands in the window.
const arrive = async (page, route = '/') => {
  await waxStandIn(page);
  await page.goto(route);
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await down(page, 5);
  await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax') && document.querySelector('.footer').style.getPropertyValue('--vg-room'));
  await down(page, await page.evaluate(() => document.querySelector('.footer').getBoundingClientRect().top + scrollY - innerHeight));
  await page.waitForFunction(() => window.wax && window.wax.length);
};
const waxDrawn = async (page, ms) => { const from = await page.evaluate(() => window.waxDraws); await page.waitForTimeout(ms); return await page.evaluate(() => window.waxDraws) - from; };
const unlit = page => page.evaluate(() => window.wax[0].flames.filter(f => !f.on).length);

test('they are asked for once, only on homepages, and wait at the end of the page before anyone comes there', async ({ page }) => {
  const asked = [];
  page.on('request', r => { if (r.url().includes('vigil-candles')) asked.push(new URL(r.url()).pathname); });
  await waxStandIn(page);
  await page.goto('/');
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  // Nobody has scrolled. The room is open and the stone is worked out, but nothing is painted.
  await page.waitForFunction(() => document.querySelector('.footer').style.getPropertyValue('--vg-room'), null, { timeout: 12000 });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => [scrollY, (window.wax || []).length])).toEqual([0, 0]);
  // Someone who jumps to the end finds the first picture there within half a second.
  const wait = await page.evaluate(() => new Promise(done => { const from = performance.now(); scrollTo({ top: 1e7, behavior: 'instant' }); requestAnimationFrame(function look() { if (window.wax && window.wax.length) done(performance.now() - from); else requestAnimationFrame(look); }); }));
  expect(wait).toBeLessThan(500);
  await expect(page.locator('.vg-candles')).toHaveCount(1);
  expect(asked).toEqual(['/vigil-candles.js']);
  await page.goto('/history');
  await lit(page);
  await down(page, 3000);
  await page.waitForTimeout(500);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await lit(page);
  await down(page, 3000);
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(1);
  await expect(page.locator('.vg-candles')).toHaveCount(0);
});

// The candles in a browser that waits for every canvas: they say when the card is at work for them. New for the card are the first stroke and the first drawing.
const slowBrowser = page => page.addInitScript(() => {
  window.strokes = 0; window.firsts = [];
  const real = window.requestAnimationFrame.bind(window);
  let api; Object.defineProperty(window, 'scVigilCandles', { get: () => api, set(v) {
    api = v;
    let engine; Object.defineProperty(v, 'engine', { get: () => canvas => {
      const made = engine(canvas), { bake, draw } = made; let heavy = false;
      // What it was, whether anybody could see it, and whether the sky was painted in the same picture.
      const first = what => { const now = document.timeline.currentTime, seen = canvas.style.visibility !== 'hidden' && what === 'drawing'; heavy = true; real(() => window.firsts.push([what, seen, window.skyMoment === now])); };
      return Object.assign(made, {
        busy: () => window.waxBusy, fence() { window.waxBusy = heavy; heavy = false; },
        bake(g) { if (!window.strokes++) first('stroke'); bake.call(made, g); made.baked[g.key].done = window.strokes > 3 ? 2 : 0; },
        draw(groups) { if (groups.length && !window.drawn) { window.drawn = true; first('drawing'); } draw.call(made, groups); }
      });
    }, set(f) { engine = f; } });
  } });
});
const skyDrawn = async page => { const from = await page.evaluate(() => window.skyDraws); await page.waitForTimeout(400); return await page.evaluate(() => window.skyDraws) - from; };

test('in a browser that waits for every canvas the first stroke of the stone and the first drawing have their picture for themselves, and nobody sees that drawing', async ({ page }) => {
  await waxStandIn(page);
  await slowBrowser(page);
  await page.goto('/');
  await lit(page);
  for (const [n, what] of ['stroke', 'drawing'].entries()) {
    await page.waitForFunction(n => window.firsts.length > n, n, { timeout: 15000 });
    expect(await page.evaluate(() => window.firsts.at(-1)), 'not seen, and no sky in the same picture').toEqual([what, false, false]);
    expect(await skyDrawn(page), 'and the sky waits until the card is done').toBe(0);
    expect(await page.evaluate(() => window.firsts.length)).toBe(n + 1);
    await page.evaluate(() => { window.waxBusy = false; });
  }
  await expect.poll(() => skyDrawn(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => [window.waxBusy, window.strokes > 3])).toEqual([false, true]);
});

test('there the others go on when the candles have given their turn back, also while a room waits until the visitor has gone away', async ({ page }) => {
  await waxStandIn(page);
  await slowBrowser(page);
  // The candles arrive only when he stands at the bottom. Had they come while he was still at the top, their room would
  // rightly be open already: a slow machine once let the test see that.
  let come; const gate = new Promise(r => { come = r; });
  await page.route('**/vigil-candles.js*', async r => { await gate; await r.fallback(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await down(page, 1e7); // The room of the grotto would open before his eyes.
  come();
  await expect(page.locator('html')).toHaveClass(/vg-wax/, { timeout: 15000 });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.querySelector('.footer').style.getPropertyValue('--vg-room'))).toBe('');
  await page.mouse.move(100, 200);
  await expect.poll(() => skyDrawn(page)).toBeGreaterThan(0);
});

test('they are unlit at first, light up one after another, and use no frames out of sight or in a hidden tab', async ({ page }) => {
  await arrive(page);
  expect(await unlit(page)).toBeGreaterThan(20);
  const counts = new Set();
  await expect.poll(async () => { const n = await unlit(page); counts.add(n); return n; }, { intervals: [60], timeout: 9000 }).toBe(0);
  expect(counts.size, 'one after another').toBeGreaterThan(2);
  await page.waitForTimeout(5000); // The last flame has settled, and the arrival of the sky is over.
  const calm = await waxDrawn(page, 1000);
  expect(calm).toBeGreaterThan(8);
  expect(calm, 'a calm flame needs half the pictures').toBeLessThan(45);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.away }); window.away = true; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100);
  expect(await waxDrawn(page, 500)).toBe(0);
  await page.evaluate(() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')); });
  expect(await waxDrawn(page, 500)).toBeGreaterThan(5);
  await down(page, 0);
  await page.waitForTimeout(500);
  expect(await waxDrawn(page, 500)).toBe(0);
});

test('the flames stand still 45 seconds after the last movement, and move again with the visitor', async ({ page }) => {
  // The page's clock runs 20 times faster once the candles burn.
  await page.addInitScript(() => { window.fast = 1; const real = performance.now.bind(performance); let from = 0, seen = 0; performance.now = () => { const t = real(); seen += (t - from) * window.fast; from = t; return seen; };
    const frame = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => frame(() => f(performance.now())); });
  await arrive(page);
  await expect.poll(() => unlit(page), { timeout: 9000 }).toBe(0);
  await page.evaluate(() => { window.fast = 20; });
  await page.waitForTimeout(3200);
  expect(await waxDrawn(page, 500)).toBe(0);
  await page.evaluate(() => { window.fast = 1; scrollBy(0, 3); });
  expect(await waxDrawn(page, 500)).toBeGreaterThan(5);
});

test('flames bend away from a hand and stand up again; a touch puts one out and lights it', async ({ page }, info) => {
  await arrive(page);
  await expect.poll(() => unlit(page), { timeout: 9000 }).toBe(0);
  await page.waitForTimeout(1800);
  // One candle of the middle row, found through the page's own test for a hand: the cursor shows that it can be touched.
  const at = await page.evaluate(() => {
    const g = window.wax[0], me = window.one = Math.floor(g.shape.row * 1.5) + 1;
    for (let y = innerHeight * 0.2; y < innerHeight * 0.95; y += 4) for (let x = 4; x < innerWidth; x += 4) if (window.life.find(x, y + scrollY)?.[1].k === me && window.life.find(x, y + 14 + scrollY)?.[1].k === me) return { x, y: y + 7 };
  });
  const lean = () => page.evaluate(() => Math.abs(window.wax[0].flames[window.one].lean));
  const quiet = await lean();
  if (info.project.name.includes('phone')) {
    const hand = await page.context().newCDPSession(page), touch = (type, x) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: at.y }] : [] });
    await touch('touchStart', at.x - 60);
    let most = 0; // The flame swings from one side to the other while the hand passes, on small stands sooner.
    for (let i = 0; i < 12; i++) { await touch('touchMove', at.x - 60 + i * 8); await page.waitForTimeout(16); most = Math.max(most, await lean()); }
    expect(most).toBeGreaterThan(quiet + 0.25);
    await touch('touchEnd');
  } else {
    let most = 0;
    for (let i = 0; i < 12; i++) { await page.mouse.move(at.x - 60 + i * 8, at.y); await page.waitForTimeout(16); most = Math.max(most, await lean()); }
    expect(most).toBeGreaterThan(quiet + 0.25);
    await page.mouse.move(at.x, at.y);
    await expect(page.locator('html')).toHaveClass(/vg-near/);
  }
  await page.waitForTimeout(2500);
  expect(await lean()).toBeLessThan(0.6);
  const tap = () => info.project.name.includes('phone') ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y);
  await tap();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => { const f = window.wax[0].flames[window.one]; return [!f.on, f.light < 0.2, f.smoke > 0]; })).toEqual([true, true, true]);
  await tap();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.wax[0].flames[window.one].on && window.wax[0].flames[window.one].light > 0.7)).toBe(true);
  expect(await page.evaluate(() => window.skyTap), 'a touch on a candle sends no light through the clouds').toBeFalsy();
});

test('the grotto stands in free sky, takes no clicks, and nobody loses their line when the sky grows wider', async ({ page }) => {
  test.setTimeout(60_000);
  for (const route of ['/', '/ar/', '/hi/']) {
    await waxStandIn(page);
    let come;
    const later = new Promise(done => { come = done; });
    await page.route('**/vigil-candles.js*', async r => { await later; await r.fallback(); });
    await page.goto(route, { waitUntil: 'domcontentloaded' }); // As above: the candles are held back.
    await lit(page);
    const y = await page.evaluate(() => document.body.scrollHeight * 0.5);
    await down(page, y);
    await page.waitForTimeout(700);
    await page.evaluate(() => { window.mark = document.elementFromPoint(innerWidth / 2, innerHeight / 2); window.was = window.mark.getBoundingClientRect().top; window.order = [...document.querySelectorAll('main > *')].map(e => e.className).join(); });
    come();
    await expect(page.locator('.vg-candles')).toHaveCount(1);
    await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax'));
    expect(Math.abs(await page.evaluate(() => window.mark.getBoundingClientRect().top - window.was)), route).toBeLessThan(3);
    const found = await page.evaluate(async () => {
      const out = { over: document.documentElement.scrollWidth - innerWidth, moved: window.order !== [...document.querySelectorAll('main > *')].map(e => e.className).join(), taken: 0, close: 0, groups: 0 };
      const seen = new Set();
      for (let y = innerHeight; y < document.body.scrollHeight; y += innerHeight * 0.8) {
        scrollTo({ top: y, behavior: 'instant' });
        await new Promise(done => setTimeout(done, 90));
        for (let x = 0.04; x < 1; x += 0.23) for (let v = 0.2; v < 1; v += 0.2) if (document.elementFromPoint(innerWidth * x, innerHeight * v)?.classList.contains('vg-candles')) out.taken++;
        for (const g of window.wax || []) {
          if (seen.has(g.key + Math.round(g.top))) continue;
          seen.add(g.key + Math.round(g.top));
          out.groups++;
          // The flames and the wax of a ledge, without the stone behind them, never reach a page.
          const [l, b, w, h] = g.shape.box;
          for (const [x, z, tall] of g.shape.wax) {
            const px = g.x + (g.side < 0 ? w - x + l : x - l) * g.unit, foot = g.shape.row ? Math.max(0, 0.88 - 0.91 * z) : 0, up = g.top + (b + h - foot - tall - 0.4) * g.unit, low = g.top + (b + h - foot) * g.unit;
            for (const e of document.querySelectorAll('main > *, .footer')) { const q = e.getBoundingClientRect(), t = q.top + scrollY; if (px > q.left + 6 && px < q.right - 6 && low > t + 6 && up < t + q.height - 26) out.close++; }
          }
        }
      }
      return out;
    });
    expect(found, route).toMatchObject({ over: 0, moved: false, taken: 0, close: 0 });
    expect(found.groups, 'no rock hangs in the clouds: only the grotto is left ' + route).toBe(1);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('on the stand before the footer one candle burns alone, then a wave goes out from it', async ({ page }) => {
  await arrive(page);
  await down(page, 1e6);
  await page.waitForFunction(() => window.wax.some(g => g.shape.row && g.flames.some(f => f.on)));
  const first = await page.evaluate(() => { const g = window.wax.find(g => g.shape.row); return { all: g.flames.length, from: Math.max(...g.flames.map((f, i) => f.on ? Math.abs(g.shape.wax[i][0]) : 0)), wide: Math.max(...g.shape.wax.map(c => c[0])) }; });
  expect(first.all).toBeGreaterThan(20);
  expect(first.from).toBeLessThan(first.wide / 2);
  // The tallest candle, in the middle, burns alone for a moment.
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => { const g = window.wax.find(g => g.shape.row), on = g.flames.flatMap((f, i) => f.on ? [i] : []), tall = g.shape.wax.map(c => c[2]); return on.length === 1 && tall[on[0]] === Math.max(...tall); })).toBe(true);
  await expect.poll(() => page.evaluate(() => window.wax.find(g => g.shape.row).flames.every(f => f.on)), { timeout: 9000 }).toBe(true);
});

test('at the end every flame, the water and the words of the footer stand in one window, and nobody arrives in the dark', async ({ page }) => {
  await waxStandIn(page);
  await page.goto('/');
  await lit(page);
  await down(page, 5);
  await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax') && document.querySelector('.footer').style.getPropertyValue('--vg-room'));
  await down(page, await page.evaluate(() => document.documentElement.scrollHeight - 2.8 * innerHeight));
  // Down to the end at the pace of a finger, 0.8 windows a second. In the scene one picture counts for 50 ms at most, so it does for the finger.
  await page.evaluate(() => new Promise(done => { const most = document.documentElement.scrollHeight - innerHeight; let y = scrollY, last = performance.now(); (function go(now) { y = Math.min(most, y + 0.8 * innerHeight * Math.min(50, Math.max(0, now - last)) / 1000); last = now; scrollTo({ top: y, behavior: 'instant' }); if (y < most) requestAnimationFrame(go); else done(); })(last); }));
  const seen = await page.evaluate(() => {
    const g = window.wax.find(g => g.shape.row), unit = g.unit, foot = document.querySelector('.footer').getBoundingClientRect(), walk = document.createTreeWalker(document.querySelector('.footer'), NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode() && !walk.currentNode.data.trim());
    range.selectNodeContents(walk.currentNode);
    return { lit: g.flames.filter(f => f.on).length / g.flames.length, tip: g.top - scrollY + 1.85 * unit, unit, water: g.pool / unit, foot: foot.top, words: range.getBoundingClientRect().top };
  });
  expect(seen.lit).toBeGreaterThan(0.5);
  expect(seen.water).toBeGreaterThan(1.1);
  expect(seen.words).toBeGreaterThan(seen.foot + 10);
  expect(seen.tip).toBeGreaterThan(0);
  // Before a flame has burned it already has numbers for spark and smoke: some cards spread a missing one over the whole mirror.
  expect(await page.evaluate(() => window.wax.every(g => g.flames.every(f => Number.isFinite(f.light) && Number.isFinite(f.smoke))))).toBe(true);
});

// What stands beside the footer at the last scroll position: the whole stand, only water, or candles that the edge of the window cuts.
const besideFooter = page => page.evaluate(() => {
  const g = (window.wax || []).find(g => g.shape.row), foot = document.querySelector('.footer').getBoundingClientRect().top + scrollY, end = document.documentElement.scrollHeight - innerHeight;
  if (!g || Math.abs(g.top + g.high - foot) > 2 || Math.abs(2 * g.x + g.shape.box[2] * g.unit - document.documentElement.clientWidth) > 1) return 'nothing of this window yet';
  // The highest tip with its flame. The feet of the nearest candles stand 5.4 units below the upper edge of the picture.
  const [, b, , h] = g.shape.box, tip = g.top + g.unit * Math.min(...g.shape.wax.map(([, z, tall]) => b + h - Math.max(0, 0.88 - 0.91 * z) - tall - 0.4));
  if (foot - tip > innerHeight || g.pool < 1.1 * g.unit) return 'never seen whole, with its water';
  return tip > end + 3 ? 'whole' : g.top + 5.4 * g.unit < end ? 'water' : `cut: ${Math.round(end - tip)} px`;
});
// How tall the footer is depends on the language, the window and the size of the letters.
for (const locales of [['', 'ar/', 'de/'], ['es/', 'fr/', 'hi/'], ['it/', 'pl/', 'pt/'], ['ru/', 'th/', 'zh-Hans/']]) test(`at the last scroll position no candle is cut: ${locales.map(l => l || 'en/')}`, async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sizes are set inside the test');
  await page.route('**/vigil-cave.js*', r => r.abort()); // The candles do not wait for it then.
  await waxStandIn(page);
  // The room changes only where nobody sees it. So the visitor goes up and comes down again, until the grotto of this window stands on the footer.
  const expectBeside = (what, name) => expect.poll(async () => {
    for (const up of [true, false]) await page.evaluate(up => new Promise(done => { scrollTo({ top: up ? 5 : document.querySelector('.footer').getBoundingClientRect().top + scrollY - innerHeight, behavior: 'instant' }); requestAnimationFrame(() => requestAnimationFrame(done)); }), up);
    return besideFooter(page);
  }, { message: name, timeout: 20000, intervals: [50] }).toBe(what);
  for (const locale of locales) {
    await page.goto('/' + locale);
    await lit(page);
    for (const [width, height] of [[320, 568], [360, 640], [360, 740], [390, 844], [412, 915], [768, 1024], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      // Is there no room for the whole stand, only its water is seen. The date of the last change alone can make the Russian footer a line taller.
      const room = await page.evaluate(() => innerHeight - document.querySelector('.footer').getBoundingClientRect().height);
      await expectBeside(room > 99 ? 'whole' : 'water', `/${locale} ${width}x${height} with ${room} px beside the footer`);
    }
  }
  // A footer that grows when the candles are already there: just enough room for them, a little less, and hardly any.
  await page.setViewportSize({ width: 320, height: 568 });
  for (const room of [108, 94, 40]) {
    await page.evaluate(height => Object.assign(document.querySelector('.footer').style, { boxSizing: 'border-box', height }), `${568 - room}px`);
    await expectBeside(room > 99 ? 'whole' : 'water', `/${locales[2]} with ${room} px beside the footer`);
  }
  await page.evaluate(() => { document.querySelector('.footer').style.height = ''; });
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  for (const [width, height] of [[1440, 900], [768, 1024], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await expectBeside(width === 360 ? 'water' : 'whole', `/${locales[2]} ${width}x${height}, letters of 200%`);
  }
});

test('the page ends dark: no light line stands under the footer, whatever the height of the page', async ({ page, context }) => {
  await arrive(page);
  const reader = await context.newPage();
  // The candles read the footer in whole pixels, so the page can be up to one pixel longer than its footer. Here it is made so.
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('i'), { id: 'longer' })));
  for (const wanted of [.2, .5, .8]) {
    const gap = await page.evaluate(async wanted => {
      const foot = document.querySelector('.footer'), end = () => foot.getBoundingClientRect().bottom + scrollY, wait = ms => new Promise(done => setTimeout(done, ms));
      foot.style.paddingBottom = `${parseFloat(getComputedStyle(foot).paddingBottom) + Math.ceil(end()) - end() + 1 - wanted}px`;
      document.getElementById('longer').style.cssText = `position: absolute; top: ${Math.ceil(end()) - 1}px; width: 1px; height: 1px`;
      await wait(400);
      scrollTo({ top: 1e7, behavior: 'instant' });
      await wait(200);
      return innerHeight - foot.getBoundingClientRect().bottom;
    }, wanted);
    expect(Math.abs(gap - wanted), `${gap} instead of ${wanted}`).toBeLessThan(.05);
    const light = await reader.evaluate(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const board = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
      board.drawImage(image, 0, 0);
      return Math.max(...board.getImageData(0, image.height - 1, image.width, 1).data.filter((_, i) => i % 4 < 3));
    }, `data:image/png;base64,${(await page.screenshot()).toString('base64')}`);
    expect(light, `the last row, ${gap} pixels under the footer`).toBeLessThan(60);
  }
});

test('less motion, or a lost engine, gives the page back as it was', async ({ page }) => {
  // Isolate the candles on hardware too. A real cave adds its own 185vh
  // above the prayer, then removes it when the visitor asks for stillness.
  await page.context().route('**/vigil-cave.js*', r => r.abort());
  await waxStandIn(page);
  await page.route('**/vigil-candles.js*', r => r.abort());
  await page.goto('/');
  await lit(page);
  await down(page, 3000);
  await page.waitForTimeout(700);
  const before = await height(page), spaces = () => page.evaluate(() => [...document.querySelectorAll('main > *, .footer')].map(e => getComputedStyle(e).marginTop).join());
  await page.emulateMedia({ media: 'print' });
  const paper = await spaces();
  await page.emulateMedia({ media: null });
  for (const end of ['motion', 'lost', 'button']) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await arrive(page);
    expect(await height(page)).toBeGreaterThan(before + 300);
    await page.emulateMedia({ media: 'print' });
    expect(await spaces(), 'paper keeps its own spaces').toBe(paper);
    await expect(page.locator('.vg-candles')).toBeHidden();
    await page.emulateMedia({ media: null });
    if (end === 'motion') await page.emulateMedia({ reducedMotion: 'reduce' });
    else if (end === 'button') await page.locator('.sc-motion').evaluate(el => el.click());
    else await page.evaluate(() => document.querySelector('.vg-candles').dispatchEvent(new Event('webglcontextlost')));
    await expect(page.locator('.vg-candles')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/vg-wax/);
    await expect.poll(() => height(page), { message: end }).toBe(before); // The switch from paper to screen takes the page itself a moment.
    expect(await page.evaluate(() => window.waxGone)).toBe(1);
    expect(await waxDrawn(page, 400)).toBe(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
});

test('no rule asks for inline styles inside :has()', async ({}, info) => {
  test.skip(info.project.name !== 'laptop', 'Once is enough.');
  // One such rule, for the dusk above the footer, cost a slow phone with Chrome a third of every picture in which a scene moved anything.
  const fs = require('fs'), home = require('path').join(__dirname, '..'), found = [];
  const files = fs.readdirSync(home).filter(name => name.endsWith('.css'));
  expect(files).toContain('vigil.css');
  for (const name of files) for (const part of fs.readFileSync(home + '/' + name, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split(':has(').slice(1)) {
    let deep = 1, end = 0;
    while (deep && end < part.length) deep += { '(': 1, ')': -1 }[part[end++]] || 0;
    if (part.slice(0, end).includes('[style')) found.push(name + ' :has(' + part.slice(0, end));
  }
  expect(found).toEqual([]);
});

test('the file for the browser is made from its readable source', async ({}, info) => {
  test.skip(info.project.name !== 'laptop', 'Once is enough.');
  const run = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, '../scripts/build-vigil-candles.mjs'), '--check'], { encoding: 'utf8' });
  expect(run.stderr + run.stdout).toContain('match their source');
});

});

// All scenes together, each with a stand-in engine that writes down the moments in which it draws.
test.describe('one journey', () => {
const journey = async (page, route = '/', engine = `
    const plain = name => () => ({ ready: () => true, resize() {}, draw() { note(name); }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };`) => {
  await page.addInitScript(() => { window.moments = { sky: [], rose: [], cave: [], wax: [] }; window.note = name => { window.moments[name].push(document.timeline.currentTime); }; });
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: engine }));
  await page.route('**/vigil-cave.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.scVigilCave = { create: () => ({ ready: () => true, resize() {}, draw(s) { note('cave'); window.caveState = { ...s }; return s.top > 1.55 && s.bottom < -0.04; }, rest() {}, destroy() {} }) };` }));
  await page.route('**/vigil-candles.js*', r => r.fulfill({ contentType: 'text/javascript', body: loud('vigil-candles.js') + `
    window.scVigilCandles.engine = () => ({ baked: {}, ready: () => true, resize() {}, bake(g) { this.baked[g.key] = { done: 2 }; }, drop(key) { delete this.baked[key]; }, draw(groups) { note('wax'); window.wax = groups; }, destroy() {} });` }));
  await page.goto(route);
  await lit(page);
  await page.locator('.vg-sky').waitFor({ state: 'attached' });
  await roomy(page);
  await goTo(page, 5);
  await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax') && document.querySelector('.footer').style.getPropertyValue('--vg-room'));
};
const during = (page, ms) => page.evaluate(async ms => { for (const k in window.moments) window.moments[k] = []; await new Promise(done => setTimeout(done, ms)); return window.moments; }, ms);

// How much of one scene is drawn in frames of its own. One or two at the ends of the measured time are no second heartbeat.
const alone = (one, other) => Math.max(0, one.filter(t => !other.includes(t)).length - 1) / one.length;
test('all scenes share one heartbeat, and nothing is drawn that another scene hides', async ({ page }) => {
  await journey(page);
  const [top, , H] = await gap(page);
  const travel = await page.evaluate(() => document.querySelector('.home-travel').getBoundingClientRect().top + scrollY);
  // Where the photograph of the snow ends in the window, the clouds and the last of the cave stand there together.
  await goTo(page, await page.evaluate(() => document.querySelector('.home-travel-photo').getBoundingClientRect().bottom + scrollY - innerHeight * 0.9));
  await page.waitForTimeout(6500);
  let seen = await during(page, 1200);
  expect(seen.sky.length).toBeGreaterThan(10);
  expect(seen.sky.length, 'nobody moves: half the frames').toBeLessThan(50);
  expect(alone(seen.cave, seen.sky)).toBeLessThanOrEqual(0.2);
  expect(seen.wax, 'no rock hangs in the clouds').toEqual([]);
  expect(seen.rose, 'the rosary is out of sight').toEqual([]);
  // While the photograph fills the lower part, nobody sees clouds.
  await goTo(page, await page.evaluate(() => { const q = document.querySelector('.home-travel-photo').getBoundingClientRect(); return q.bottom + scrollY - innerHeight - Math.min(8, q.height / 4); }));
  await page.waitForTimeout(1800);
  expect((await during(page, 500)).sky).toEqual([]);
  // Inside the cave there are no clouds behind it, and no candles are painted.
  await goTo(page, top + 0.35 * H);
  await page.waitForTimeout(1800);
  seen = await during(page, 500);
  expect(seen.cave.length).toBeGreaterThan(5);
  expect(seen.sky).toEqual([]);
  // Further down, past the snow photograph, the cave is asleep.
  await goTo(page, travel + 1.2 * H);
  await page.waitForTimeout(300);
  seen = await during(page, 500);
  expect(seen.cave).toEqual([]);
  expect(seen.sky.length).toBeGreaterThan(5);
  // In the dusk the clouds and the grotto stand in one window.
  await goTo(page, await page.evaluate(() => document.querySelector('.footer').getBoundingClientRect().top + scrollY - innerHeight * 1.4));
  await page.waitForTimeout(800);
  seen = await during(page, 700);
  expect(seen.wax.length).toBeGreaterThan(8);
  expect(alone(seen.wax, seen.sky)).toBeLessThanOrEqual(0.2);
});

test('under the open menu nothing runs at all, and everything goes on when it closes', async ({ page }) => {
  await countFrames(page);
  await journey(page);
  const [top, , H] = await gap(page), press = () => page.evaluate(() => document.querySelector('.sc-menu-btn').click());
  for (const [y, there] of [[5, ['sky', 'rose']], [top + 0.35 * H, ['cave']]]) {
    const drawn = message => expect.poll(async () => { const seen = await during(page, 300); return Math.min(...there.map(name => seen[name].length)); }, { message, timeout: 20000 }).toBeGreaterThan(2);
    await goTo(page, y);
    await drawn('before');
    await press();
    await expect(page.locator('html')).toHaveClass(/sc-menu-open/);
    await page.waitForTimeout(300);
    expect(await framesDuring(page, 1000), there[0]).toBe(0);
    // A hand on the menu wakes nothing either.
    await page.evaluate(() => { for (const type of ['touchstart', 'touchmove', 'pointermove', 'touchend']) document.querySelector('.sc-menu-sheet').dispatchEvent(new Event(type, { bubbles: true })); });
    expect(await framesDuring(page, 500), there[0]).toBe(0);
    await press();
    await drawn('after');
  }
});

for (const first of ['upright', 'on its side']) test(`a phone that is turned stays in its scene, and turned back it stands where it was: ${first}`, async ({ page }, info) => {
  // Some phones go to their own place once more when they have finished turning.
  await page.addInitScript(() => addEventListener('resize', e => { if (window.hold) return e.stopImmediatePropagation(); const own = scrollY; if (window.late === 1) setTimeout(() => { scrollTo({ top: own, behavior: 'instant' }); window.late = 2; }, 100); }));
  const [short, long] = Object.values(page.viewportSize()).sort((a, b) => a - b), size = turned => page.setViewportSize((first === 'upright') === turned ? { width: long, height: short } : { width: short, height: long });
  await size(false);
  await journey(page);
  const press = () => page.evaluate(() => document.querySelector('.sc-menu-btn').click());
  // At what height the first page after the cave stands, how far the visitor is through the cave, which page he reads, how far he is from the end, and how far the dusk ends from the footer.
  const at = () => page.evaluate(() => { const [top, end] = [document.querySelector('#start-here'), document.querySelector('#why-people-pray')].map((e, n) => e.offsetTop + (n ? 0 : e.offsetHeight)), foot = document.querySelector('.footer'), dusk = document.querySelector('.vg-dusk'); return { start: end - scrollY, cave: (scrollY + innerHeight - top) / (innerHeight + end - top), page: [...document.querySelector('main').children].findLastIndex(e => e.offsetTop < scrollY + innerHeight / 2), left: foot.offsetTop + foot.offsetHeight - scrollY - innerHeight, seam: Math.abs(dusk.offsetTop + dusk.offsetHeight - foot.offsetTop) }; });
  const [top, end, H] = await gap(page), news = await page.evaluate(() => document.querySelector('#latest-news').offsetTop);
  for (const [name, y] of [['chapel', top + 0.5 * H], ['way out', end - 0.7 * H], ['words', news + 200], ['end', 1e6]]) {
    /* A finger brings him there. Without one a phone may just be going to its own place after a turn. */
    await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 9, clientY: 300, pointerType: 'touch' })));
    await goTo(page, y);
    await page.waitForTimeout(300);
    const before = await at(), same = async (key, near, message) => expect.poll(async () => Math.abs((await at())[key] - before[key]), { message: `${name}: ${message}`, timeout: 20000 }).toBeLessThan(near);
    const [key, near] = name === 'end' ? ['left', 3] : name === 'words' ? ['page', 1] : ['cave', 0.03];
    await size(true);
    await same(key, near, 'turned');
    await expect.poll(async () => (await at()).seam, { message: `${name}: the grotto has turned too`, timeout: 20000 }).toBeLessThan(2);
    await size(false);
    await same('start', 3, 'turned back');
    // Under the open menu, which puts its old number back when it closes.
    await press();
    await size(true);
    await page.waitForTimeout(900);
    await press();
    await page.waitForTimeout(200);
    await same(key, near, 'turned under the menu');
    if (info.project.use.isMobile) await page.evaluate(() => { window.late = 1; });
    await size(false);
    if (info.project.use.isMobile) await page.waitForFunction(() => window.late === 2);
    await same('start', 3, 'turned back again');
    if (name !== 'chapel') continue;
    // The page may have another reason to look at itself before it hears of the turn.
    await page.evaluate(() => { window.hold = true; });
    await size(true);
    await page.waitForTimeout(400);
    await page.evaluate(() => { window.hold = false; dispatchEvent(new Event('resize')); });
    await same(key, near, 'the event came late');
    await size(false);
    await same('start', 3, 'turned back the last time');
  }
});

// Where the pages stand in the window, and which rooms are open.
const lies = page => page.evaluate(() => { const [start, foot] = ['#why-people-pray', '.footer'].map(s => document.querySelector(s)); return { start: Math.round(start.offsetTop - scrollY), foot: Math.round(foot.offsetTop + foot.offsetHeight - scrollY), rooms: [start, foot].map(e => e.style.getPropertyValue('--vg-room')).join(), at: (window.caveState || {}).at }; });
const liesLike = (page, was, message) => expect.poll(async () => { const now = await lies(page); return now.rooms === was.rooms ? Math.max(Math.abs(now.start - was.start), Math.abs(now.foot - was.foot)) : `rooms ${now.rooms}`; }, { message, timeout: 20000 }).toBeLessThan(3);
const placesOf = async page => { const [top, end, H] = await gap(page); return { chapel: top + 0.5 * H, 'way out': end - 0.7 * H, words: await page.evaluate(() => document.querySelector('#latest-news').offsetTop + 200), end: 1e6 }; };

// What lies in the room above the footer until the grotto is drawn: 'dark' if it fills the whole room with the colors of the dusk.
const dark = page => page.evaluate(() => { const foot = document.querySelector('.footer'), style = getComputedStyle(foot, '::before'), room = parseFloat(foot.style.getPropertyValue('--vg-room')); return style.backgroundImage === 'none' ? '' : /rgb\(28, 21, 14\)/.test(style.backgroundImage) && Math.abs(parseFloat(style.height) - room) < 2 && Math.abs(parseFloat(style.top) + room) < 2 ? 'dark' : style.backgroundImage; });

for (const name of ['chapel', 'way out', 'words', 'end']) test(`a reload and the way back show the same picture at the same height: ${name}`, async ({ page }) => {
  // Every picture in which a room is open and the part he looks at does not stand where it stood. At the top the browser has not gone back yet, and the rooms lie below the window.
  // Between two pictures late words may push it, and before the next one it is put right. So a place counts as wrong when it is wrong after the last callback of one picture and before the first of the next.
  await page.addInitScript(name => {
    window.wrong = [];
    const part = () => { const e = document.querySelector({ words: '#latest-news', end: '.footer' }[name] || '#why-people-pray'); return e && e.offsetTop + (name === 'end' ? e.offsetHeight : 0) - scrollY; };
    const look = () => { const e = document.querySelector('#why-people-pray'), was = sessionStorage.getItem('was'); return e && was && scrollY && e.style.getPropertyValue('--vg-room') && Math.abs(part() - was) > 6 && [scrollY, part()]; };
    const real = requestAnimationFrame.bind(window);
    let picture = 0, left;
    window.requestAnimationFrame = f => real(t => { if (t !== picture && left && look()) window.wrong.push(left); picture = t; f(t); left = look(); });
    window.mark = () => sessionStorage.setItem('was', part());
    (function again() { requestAnimationFrame(again); })();
  }, name);
  await journey(page);
  await goTo(page, (await placesOf(page))[name]);
  await page.waitForTimeout(700);
  const was = await lies(page);
  await page.evaluate(() => window.mark());
  for (const way of ['reload', 'back']) {
    if (way === 'reload') await page.reload(); else { await page.goto('/robots.txt'); await page.goBack(); }
    await lit(page);
    await liesLike(page, was, way);
    if (name === 'chapel') await expect.poll(async () => Math.abs((await lies(page)).at - was.at), { message: way, timeout: 20000 }).toBeLessThan(0.03);
    if (name === 'end') {
      await expect(page.locator('html'), 'the grotto is there').toHaveAttribute('data-act', 'night', { timeout: 20000 });
      await expect(page.locator('.vg-dusk'), 'and nothing lies over its dusk').toHaveAttribute('style', /top/);
      expect(await dark(page)).toBe('');
      await expect(page.locator('.vg-trail'), 'and the light at the edge has made way').toHaveCSS('opacity', '0', { timeout: 20000 });
    }
    await page.waitForTimeout(600);
    await liesLike(page, was, `${way}, and it stays`);
    expect(await page.evaluate(() => window.wrong), way).toEqual([]);
  }
});

test('after a reload the place of the grotto is dark at once, before a candle is there', async ({ page }) => {
  await journey(page);
  await goTo(page, 1e6);
  await page.waitForTimeout(700);
  let come;
  const later = new Promise(done => { come = done; });
  await page.route('**/vigil-candles.js*', async r => { await later; await r.fallback(); });
  await page.reload({ waitUntil: 'commit' }); // On a busy computer the page asks for the candles before it has loaded, and then it would wait for them.
  await lit(page);
  await expect.poll(() => dark(page), { timeout: 20000 }).toBe('dark');
  await expect(page.locator('.vg-dusk')).toHaveCount(0);
  come();
  await expect.poll(() => dark(page), { timeout: 20000 }).toBe('');
  await expect(page.locator('.vg-dusk')).toHaveCount(1);
});

test('a fold that was open is open again after a reload, and the line in it stands at the same height', async ({ page }) => {
  await journey(page);
  await page.evaluate(() => { document.querySelector('#life-in-brief').open = true; });
  await page.waitForTimeout(200);
  const line = () => page.evaluate(() => { const fold = document.querySelector('#life-in-brief'), words = fold.lastElementChild; return { open: fold.open, others: document.querySelectorAll('details[open]').length, top: Math.round(words.getBoundingClientRect().bottom) }; });
  await goTo(page, await page.evaluate(() => document.querySelector('#life-in-brief').getBoundingClientRect().bottom + scrollY - innerHeight / 2));
  await page.waitForTimeout(700);
  const was = await line();
  await page.reload();
  await lit(page);
  await expect.poll(async () => { const now = await line(); return now.open && now.others === was.others ? Math.abs(now.top - was.top) : 'closed'; }, { timeout: 20000 }).toBeLessThan(4);
  await page.waitForTimeout(500);
  expect(Math.abs((await line()).top - was.top)).toBeLessThan(4);
});

// The browser moves its number by the height of what a script puts in above, or waits at the top while the page is too short. The look puts that right when it comes, and does not wait for the last file.
for (const name of ['saint', 'end']) test(`with a slow look the visitor stands at his place in its first picture, although the page is still loading: ${name}`, async ({ page }) => {
  // A day with a saint. The clock of the test tool would take the page's own record of the reload away.
  await page.addInitScript(day => { const Real = Date; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(day); } static now() { return new Real(day).getTime(); } }; }, `${Object.keys(require('../locales/saint-of-day.json').entries).sort()[0]}T12:00:00-04:00`);
  // Where the first page after the cave stands in the first picture with the look.
  await page.addInitScript(() => (function look() { if (document.documentElement && document.documentElement.classList.contains('sc-vigil')) window.first = document.querySelector('#why-people-pray').offsetTop - scrollY; else requestAnimationFrame(look); })());
  await journey(page);
  await goTo(page, name === 'end' ? 1e6 : await page.evaluate(() => { const q = document.querySelector('[data-saint-id]').getBoundingClientRect(); return q.top + scrollY + q.height / 3; }));
  await page.waitForTimeout(700);
  const was = await lies(page);
  let come, finish;
  const look = new Promise(done => { come = done; }), rest = new Promise(done => { finish = done; });
  await page.route('**/vigil.css*', async r => { await look; await r.continue(); });
  await page.route('**/same-page-switcher.js*', async r => { await rest; await r.continue(); }); // The last file of the page.
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading' && performance.getEntriesByType('paint').length);
  await page.waitForTimeout(700); // Longer than the moments in which nobody has a hand on the page yet.
  come();
  await lit(page);
  expect(Math.abs(await (await page.waitForFunction(() => window.first)).jsonValue() - was.start)).toBeLessThan(60);
  expect(await page.evaluate(() => document.readyState)).not.toBe('complete');
  finish();
  await page.waitForLoadState('load');
  await liesLike(page, was, 'with everything');
  // The look put him some way up. That was not his way, so the bar of the menu does not come.
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => document.documentElement.matches('.sc-menu-afloat:not(.sc-menu-away)'))).toBe(false);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the browser may move the page a last time after everything has loaded, and the visitor still stands where he was; a link that is pressed then leads on', async ({ page }) => {
  await journey(page);
  await goTo(page, (await placesOf(page)).words);
  await page.waitForTimeout(700);
  const was = await lies(page);
  // It puts the words where they were seen, and at that moment their page was still sliding in.
  await page.addInitScript(() => addEventListener('load', () => setTimeout(() => { scrollBy({ top: 44, behavior: 'instant' }); window.nudged = true; })));
  await page.reload();
  await lit(page);
  await page.waitForFunction(() => window.nudged);
  await liesLike(page, was, 'words');
  // A longer way is no work of the browser.
  await page.addInitScript(() => addEventListener('load', () => setTimeout(() => { location.hash = 'sources'; window.pressed = true; })));
  await page.reload();
  await lit(page);
  await page.waitForFunction(() => window.pressed);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => { const top = document.querySelector('#sources').getBoundingClientRect().top; return top > -5 && top < innerHeight; })).toBe(true);
});

// The number of the browser belongs to the half page of the first reload, where no room is open yet.
for (const name of ['chapel', 'words', 'end']) test(`a second reload before the look of the first has come does not lose the place: ${name}`, async ({ page }) => {
  await journey(page);
  await goTo(page, (await placesOf(page))[name]);
  await page.waitForTimeout(700);
  const was = await lies(page);
  let half = true;
  await page.route('**/vigil.js*', r => half ? undefined : r.fallback()); // The first one never gets an answer.
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.querySelector('.footer') && performance.getEntriesByType('paint').length);
  await page.waitForTimeout(200);
  half = false;
  await page.reload();
  await lit(page);
  await liesLike(page, was, 'after the second reload');
  await page.waitForTimeout(600);
  await liesLike(page, was, 'and it stays');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('once the visitor stands at his place again the browser has no say, and later it finds places by itself as before', async ({ page }) => {
  // When all has loaded a browser sets its own number once more, if it may. On a weak network a room had just opened then, and nobody knew the number any more.
  await page.addInitScript(() => addEventListener('load', () => setTimeout(() => { if (history.scrollRestoration === 'auto') scrollBy({ top: -900, behavior: 'instant' }); window.last = true; })));
  await journey(page);
  await goTo(page, (await placesOf(page)).words);
  await page.waitForTimeout(700);
  const was = await lies(page);
  await page.reload();
  await lit(page);
  await page.waitForFunction(() => window.last);
  await liesLike(page, was, 'with everything');
  await page.waitForTimeout(600);
  await liesLike(page, was, 'and it stays');
  await expect.poll(() => page.evaluate(() => history.scrollRestoration), { timeout: 20000 }).toBe('auto');
});

test('a menu that was opened before the look came leads back to the place', async ({ page }) => {
  await journey(page);
  await goTo(page, (await placesOf(page)).words);
  await page.waitForTimeout(700);
  const was = await lies(page), press = () => page.evaluate(() => document.querySelector('.sc-menu-btn').click());
  let come;
  const later = new Promise(done => { come = done; });
  await page.route('**/vigil.js*', async r => { await later; await r.fallback(); });
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.querySelector('.sc-menu-btn') && performance.getEntriesByType('paint').length);
  await press();
  await expect(page.locator('html')).toHaveClass(/sc-menu-open/);
  come();
  await lit(page);
  await page.waitForLoadState('load');
  await page.waitForTimeout(600);
  await press();
  await expect(page.locator('html')).not.toHaveClass(/sc-menu-open/);
  await liesLike(page, was, 'closed');
  await page.waitForTimeout(600);
  await liesLike(page, was, 'and it stays');
});

test('with less motion the place is remembered too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // A browser that finds no place by itself: whatever brings him back is ours.
  await page.addInitScript(() => { if (performance.getEntriesByType('navigation')[0].type === 'reload') history.scrollRestoration = 'manual'; });
  await page.goto('/');
  await lit(page);
  await page.waitForLoadState('load');
  const line = () => page.evaluate(() => Math.round(document.querySelector('#latest-news').getBoundingClientRect().top));
  await goTo(page, await line() + 200);
  await page.waitForTimeout(700);
  const was = await line();
  await page.reload();
  await lit(page);
  await page.waitForLoadState('load');
  await expect.poll(async () => Math.abs(await line() - was), { timeout: 20000 }).toBeLessThan(3);
  await page.waitForTimeout(600);
  expect(Math.abs(await line() - was)).toBeLessThan(3);
});

test('a short way by hand while the look is on its way is his own, and so is a field in which he writes', async ({ page }) => {
  await journey(page);
  const { words } = await placesOf(page);
  await goTo(page, words);
  await page.waitForTimeout(700);
  const field = page.locator('#home-letter-form textarea'), at = () => page.evaluate(() => scrollY);
  for (const [what, act] of [['a short way', async () => { const from = await at(); await page.mouse.move(100, 200); await page.mouse.wheel(0, 40); await expect.poll(async () => await at() - from, { timeout: 20000 }).toBeGreaterThan(30); }], ['a field', () => field.focus()]]) {
    let come;
    const later = new Promise(done => { come = done; });
    await page.route('**/vigil.css*', async r => { await later; await r.fallback(); });
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction(() => document.querySelector('link[rel="stylesheet"][href^="/vigil.css"]')); // vigil.js has begun.
    await act();
    await page.waitForTimeout(300);
    // The line nearest to the middle of the window. Exactly there may be the gap between two cards, and the page above him may grow: that is no way of his line.
    await page.evaluate(() => { const off = e => { const { top, bottom } = e.getBoundingClientRect(); return Math.abs(top + bottom - innerHeight); }; window.line = [...document.querySelectorAll('main *')].filter(e => !e.childElementCount && e.getBoundingClientRect().height).sort((a, b) => off(a) - off(b))[0]; window.was = window.line.getBoundingClientRect().top; });
    come();
    await lit(page);
    await page.waitForLoadState('load');
    await page.waitForTimeout(600);
    expect(Math.abs(await page.evaluate(() => window.line.getBoundingClientRect().top - window.was)), what).toBeLessThan(4);
    if (what === 'a field') await expect(field).toBeInViewport();
    await page.unroute('**/vigil.css*');
  }
});

test('the look is asked for with the page, each of its two files once', async ({ page }) => {
  const asked = [];
  page.on('request', r => { if (/\/vigil\.(js|css)/.test(r.url())) asked.push(r.url().replace(/^.*\//, '')); });
  await page.goto('/ar/');
  await lit(page);
  await page.waitForLoadState('load');
  expect(asked.sort()).toEqual(['vigil.css?v=2', 'vigil.js?v=3']);
});

test('the place is found in a tab that was closed without a word, and by each entry of the history for itself', async ({ page }) => {
  await page.addInitScript(() => addEventListener('pagehide', e => e.stopImmediatePropagation(), true));
  await journey(page);
  const { chapel, words } = await placesOf(page);
  await goTo(page, chapel);
  await page.waitForTimeout(700);
  const first = await lies(page);
  await page.goto('/robots.txt');
  await page.goto('/');
  await lit(page);
  await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax') && document.querySelector('.footer').style.getPropertyValue('--vg-room'));
  await goTo(page, words);
  await page.waitForTimeout(700);
  const second = await lies(page);
  await page.goto('/robots.txt');
  await page.goBack();
  await liesLike(page, second, 'the second visit');
  await page.goBack();
  await page.goBack();
  await liesLike(page, first, 'the first visit');
});

test('back and forward at once after a link has opened a fold: the page is remembered with the open fold', async ({ page }) => {
  await journey(page);
  await page.evaluate(() => scrollTo({ top: document.querySelector('#today').offsetTop, behavior: 'instant' }));
  await page.waitForTimeout(700);
  const top = await page.evaluate(async () => { // All within the page: a question of the test would take longer than the memory needs.
    const picture = () => new Promise(requestAnimationFrame), fold = document.querySelector('#life-in-brief'), top = () => Math.round(fold.getBoundingClientRect().top), moved = () => new Promise(done => addEventListener('popstate', done, { once: true }));
    location.hash = 'life-in-brief';
    let was;
    do { was = top(); await picture(); } while (!fold.open || top() !== was);
    for (const way of ['back', 'forward']) { const there = moved(); history[way](); await there; await picture(); await picture(); await picture(); }
    return was;
  });
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#life-in-brief').getBoundingClientRect().top)), { timeout: 20000 }).toBeLessThan(top + 4);
  await page.waitForTimeout(400);
  expect(Math.abs(await page.evaluate(() => document.querySelector('#life-in-brief').getBoundingClientRect().top) - top)).toBeLessThan(4);
});

test('a visitor who scrolls by himself before the look arrives is not taken back, and an address with an anchor leads there', async ({ page }) => {
  await journey(page);
  const { chapel } = await placesOf(page);
  await goTo(page, chapel);
  await page.waitForTimeout(700);
  let come;
  const later = new Promise(done => { come = done; });
  await page.route('**/vigil.js*', async r => { await later; await r.fallback(); });
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading' && scrollY > 0 && performance.getEntriesByType('paint').length);
  const from = await page.evaluate(() => scrollY);
  await page.mouse.move(100, 200);
  await page.mouse.wheel(0, 400);
  await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - from), { timeout: 20000 }).toBeGreaterThan(300);
  await page.waitForTimeout(500);
  // The line in the middle of the window, or on the open sky the next page.
  await page.evaluate(() => { window.mark = document.elementFromPoint(innerWidth / 2, innerHeight / 2); if (/^(HTML|BODY|MAIN)$/.test(window.mark.tagName)) window.mark = [...document.querySelector('main').children].find(e => e.offsetHeight > 40 && e.getBoundingClientRect().bottom > 0); window.was = window.mark.getBoundingClientRect().top; });
  come();
  await lit(page);
  await page.waitForLoadState('load');
  await page.waitForTimeout(600);
  expect(Math.abs(await page.evaluate(() => window.mark.getBoundingClientRect().top - window.was))).toBeLessThan(4);
  // An address with an anchor, opened and reloaded.
  await page.goto('/#latest-news');
  const top = () => page.evaluate(() => Math.round(document.querySelector('#latest-news').getBoundingClientRect().top));
  await lit(page);
  await expect.poll(top, { timeout: 20000 }).toBeGreaterThan(0);
  await expect.poll(top, { timeout: 20000 }).toBeLessThan(220);
  await page.waitForTimeout(700);
  const was = await top();
  await page.reload();
  await lit(page);
  await expect.poll(async () => Math.abs(await top() - was), { timeout: 20000 }).toBeLessThan(4);
  // An anchor inside the page makes a new entry in the history without a new page. Then the visitor goes on to the end.
  await page.waitForFunction(() => document.documentElement.classList.contains('vg-wax'));
  await page.evaluate(() => { location.hash = 'main-content'; });
  await goTo(page, 300);
  await page.waitForFunction(() => document.querySelector('.footer').style.getPropertyValue('--vg-room'));
  await goTo(page, 1e6);
  // The cave room opens above a still reader (D65). A snapshot taken before that, then a slow reload, sees the room open and fails.
  await roomy(page);
  await page.waitForTimeout(700);
  const end = await lies(page);
  await page.reload();
  await lit(page);
  await liesLike(page, end, 'the end');
});

for (const name of ['no files', 'no sky', 'less motion']) test(`a room that was open before a reload closes again when its scene cannot come: ${name}`, async ({ page }) => {
  // A browser that knows only the number of the place and no words.
  await page.addInitScript(() => { const look = new CSSStyleSheet(); look.replaceSync('html { overflow-anchor: none !important; }'); document.adoptedStyleSheets = [look]; });
  const engine = `
    const plain = name => () => ({ ready: () => { if (name === 'sky') window.asked = (window.asked || 0) + 1; return name !== 'sky' || !sessionStorage.getItem('slow'); }, resize() {}, draw() { note(name); }, destroy() {} });
    window.scVigil3D = { sky: plain('sky'), create: plain('rose') };`;
  for (const spot of ['chapel', 'end']) {
    // With an anchor in the address the browser stands there first, and goes to the end only when everything has loaded, late pictures too. By then the sky has already failed.
    await page.goto('about:blank');
    await journey(page, name === 'no sky' ? '/#latest-news' : '/', engine);
    await goTo(page, (await placesOf(page))[spot]);
    await page.waitForTimeout(700);
    if (name === 'no files') await page.route('**/vigil-c*.js*', r => r.abort());
    if (name === 'less motion') await page.evaluate(() => sessionStorage.setItem('slow', 1));
    if (name === 'no sky') {
      let come;
      const later = new Promise(done => { come = done; });
      await page.route('**/vigil3d.js*', r => r.abort());
      await page.route('**/media/**', async r => { await new Promise(done => setTimeout(done, 700)); await r.fallback(); });
      await page.route('**/vigil.js*', async r => { await later; await r.fallback(); });
      await page.reload({ waitUntil: 'commit' });
      await page.waitForFunction(() => document.querySelector('.footer') && scrollY > 0);
      come();
    } else await page.reload();
    await lit(page);
    if (name === 'less motion') { // While the sky is still on its way.
      await page.waitForFunction(() => window.asked > 30);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForTimeout(500); // A question of this test would make the browser tell the page.
    }
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    await expect.poll(async () => (await lies(page)).rooms, { message: spot, timeout: 20000 }).toBe(',');
    await expect(page.locator('html')).not.toHaveClass(/vg-wax/, { timeout: 20000 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => sessionStorage.removeItem('slow'));
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('behind the grotto at the end no clouds are drawn', async ({ page }) => {
  await journey(page);
  await goTo(page, 1e6);
  await page.waitForFunction(() => window.wax && window.wax.some(g => g.shape.row && g.flames.some(f => f.on)));
  await page.waitForTimeout(700);
  const covered = await page.evaluate(() => { const g = window.wax.find(g => g.shape.row), y = g.y + document.querySelector('.vg-candles').getBoundingClientRect().top; return y < document.querySelector('.topbar').offsetHeight; });
  const seen = await during(page, 500);
  expect(seen.wax.length).toBeGreaterThan(5);
  if (covered) expect(seen.sky).toEqual([]); else expect(seen.sky.length).toBeGreaterThan(5);
});

test('the beads and the light lead down to the cave, and after it down to the grotto', async ({ page }) => {
  for (const route of ['/', '/ar/']) {
    await journey(page, route);
    const [top, , H] = await gap(page), shown = () => page.evaluate(() => ['.vg-cord', '.vg-trail'].map(s => Number(getComputedStyle(document.querySelector(s)).opacity)));
    const travel = await page.evaluate(() => document.querySelector('.home-travel').getBoundingClientRect().top + scrollY);
    const last = await page.evaluate(() => document.querySelector('.footer').getBoundingClientRect().top + scrollY - innerHeight);
    expect(await shown(), route).toEqual([1, 1]);
    for (const [y, there] of [[top - 0.2 * H, 0], [travel + 0.2 * H, 1], [last - 0.6 * H, 1], [last, 0], [0, 1]]) {
      await goTo(page, y);
      await expect.poll(shown, { message: `${route} ${y}`, timeout: 15_000 }).toEqual([there, there]); // They fade, and a slow machine takes its time.
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('above the grotto the sky sinks into dusk behind the pages', async ({ page }) => {
  for (const route of ['/', '/ar/']) {
    await journey(page, route);
    const it = await page.evaluate(() => {
      const box = e => { const q = e.getBoundingClientRect(); return [q.top + scrollY, q.bottom + scrollY]; }, dusk = document.querySelector('.vg-dusk'), foot = document.querySelector('.footer');
      const deep = parseFloat(getComputedStyle(dusk).getPropertyValue('--vg-dusk')), style = getComputedStyle(foot);
      return { dusk: box(dusk), page: box(foot.previousElementSibling.closest('main') ? foot.previousElementSibling : document.querySelector('main').lastElementChild), foot: box(foot)[0], deep, H: innerHeight, z: getComputedStyle(dusk).zIndex, clicks: getComputedStyle(dusk).pointerEvents, line: style.borderTopColor, under: style.boxShadow, over: getComputedStyle(foot, '::before').backgroundImage };
    });
    expect(it.deep / it.H, route).toBeCloseTo(0.45, 1);
    expect(Math.abs(it.dusk[1] - it.foot), 'no seam above the footer').toBeLessThan(2);
    expect(it.dusk[0] + it.deep, 'the rock begins below the last page').toBeGreaterThan(it.page[1]);
    expect(it, route).toMatchObject({ z: '-1', clicks: 'none', line: 'rgba(0, 0, 0, 0)', over: 'none' });
    expect(it.under, 'where the page ends within a pixel no light line is left under it').toBe('rgb(23, 20, 17) 0px 1px 0px 0px');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

// The real flight of the doves over the real page, with stand-ins for everything that needs a graphics card.
test('the doves turn away before the rock comes, none flies in the dusk, and those that waited together stay apart', async ({ page }) => {
  await journey(page, '/', realFlight());
  await page.waitForTimeout(400);
  const seen = await page.evaluate(() => {
    const size = { w: innerWidth, h: innerHeight }, H = size.h, now = window.skyState, page = e => e.getBoundingClientRect().top + scrollY;
    const band = document.querySelector('#start-here'), door = document.querySelector('.home-travel'), dusk = page(document.querySelector('.vg-dusk')), foot = document.documentElement.scrollHeight - H;
    const cave = [page(band) + 0.6 * band.offsetHeight, page(door) - 0.1 * H], out = { cave: 0, dusk: 0, tangled: 0, there: 0, open: 0, frames: 0 };
    let seed = 7;
    const fly = window.scVigil3D.flock(9, () => (seed = seed * 16807 % 2147483647) / 2147483647), camera = window.scVigil3D.journey();
    // Down through the cave and up again, then the last windows of the page.
    const way = []; for (let y = Math.max(0, cave[0] - 2 * H); y < page(door) + 4 * H; y += 12) way.push(y);
    way.push(...[...way].reverse()); for (let y = foot - 5 * H; y < foot; y += 12) way.push(y);
    way.forEach((y, i) => {
      const state = { ...now, clock: 9 + i / 60, dt: 1 / 60, energy: 1, to: [y / 950, y / foot, 0], top: now.base - y, hand: false };
      Object.assign(state, camera(state, size));
      const birds = fly(state, size), here = [];
      for (let k = 0; k < birds.length; k += 12) {
        const [x, u, z, shown] = birds.subarray(k, k + 4);
        if (!z || shown < 0.05) continue;
        const [px, py] = window.onScreen(x, u, z, state);
        if (px < 0 || px > size.w || py < 0 || py > H) continue;
        here.push([px, py, 0.42 * H / state.eye[3] / z]);
        if (py + y > cave[0] && py + y < cave[1]) out.cave++;
        if (py + y > dusk + 0.2 * H) out.dusk++;
      }
      out.frames++;
      // Free sky is a place for them that shows at least 80 pixels. Where the pages stand close together, nobody waits for a dove.
      if ((y < cave[0] || y > cave[1]) && y < dusk && now.rooms.some(r => Math.min(H, r.y + state.top + r.h / 2) - Math.max(70, r.y + state.top - r.h / 2) > 80)) { out.open++; if (here.length) out.there++; }
      if (here.some((a, m) => here.some((b, n) => n < m && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3 * Math.min(a[2], b[2])))) out.tangled++;
    });
    return out;
  });
  expect(seen, JSON.stringify(seen)).toMatchObject({ cave: 0, dusk: 0 });
  expect(seen.there / seen.open, 'there are doves on the open stretches of this way').toBeGreaterThan(0.2);
  expect(seen.tangled / seen.frames, 'one before the other').toBeLessThan(0.05);
});

test('the page says that it is night only while the grotto fills the window, and never takes the word from the cave', async ({ page }) => {
  await journey(page);
  const act = () => page.evaluate(() => document.documentElement.getAttribute('data-act'));
  const [top, , H] = await gap(page), rock = await page.evaluate(() => { const d = document.querySelector('.vg-dusk'); return d.getBoundingClientRect().top + scrollY + parseFloat(d.style.getPropertyValue('--vg-dusk')) - document.querySelector('.topbar').offsetHeight; });
  expect(await act()).toBe(null);
  await goTo(page, 1e6);
  await expect.poll(act).toBe('night');
  await goTo(page, rock - 0.1 * H);
  await expect.poll(act).toBe(null);
  // The cave says the same word for itself.
  await page.evaluate(() => { document.documentElement.dataset.act = 'night'; });
  await goTo(page, top + 0.35 * H);
  await page.waitForTimeout(300);
  expect(await act()).toBe('night');
  await page.evaluate(() => { delete document.documentElement.dataset.act; });
  await goTo(page, 1e6);
  await expect.poll(act).toBe('night');
  await page.evaluate(() => document.querySelector('.vg-candles').dispatchEvent(new Event('webglcontextlost')));
  expect(await act(), 'nothing is left when it fails').toBe(null);
  await expect(page.locator('.vg-dusk')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.className)).not.toMatch(/vg-(late|wax)/);
});

test('room made above a reader is no wind for the flames and no flight for the clouds', async ({ page }) => {
  await page.route('**/vigil3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: `
    window.ways = [];
    window.scVigil3D = { create: () => null, sky: () => ({ ready: () => true, resize() {}, draw(s) { window.ways.push(s.to[0]); }, destroy() {} }) };` }));
  await page.route('**/vigil-cave.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.scVigilCave = { create: () => ({ ready: () => false, resize() {}, draw() {}, rest() {}, destroy() {} }) };' }));
  await page.goto('/');
  await lit(page);
  await page.evaluate(() => {
    const e = [...document.querySelectorAll('main > .section')].find((e, n) => n > 1 && e.offsetHeight < 1000 && e.nextElementSibling.offsetHeight < 1000);
    scrollTo({ top: e.offsetTop - innerHeight / 3, behavior: 'instant' });
  });
  // Pictures from before this scroll do not count: five in a row have to show one and the same place.
  const settled = async () => { await page.evaluate(() => { window.ways = []; }); return (await page.waitForFunction(() => { const w = window.ways.slice(-5); return w.length === 5 && Math.max(...w) - Math.min(...w) < 0.001 && w[4] !== 0 && { way: w[4] }; })).jsonValue(); };
  const before = (await settled()).way;
  await roomy(page);
  await settled();
  expect(Math.abs(await page.evaluate(() => window.ways.at(-1)) - before)).toBeLessThan(0.6);
});

});

test.describe('the passage: cave, candle, snow', () => {

test('the cave opens before #why-people-pray and the sanctuary stands free for about 0.6 window heights', async ({ page }) => {
  await openCave(page);
  const [top, end, H] = await gap(page);
  // Sanctuary is reached at at = 1.16 / 2.6 = 0.446 -> H - a.bottom = 1.227H -> scrollY = top + 0.227H.
  // #why-people-pray enters the bottom of the viewport at scrollY = end - H.
  const arrived = top + 0.227 * H, cardEnters = end - H;
  expect((cardEnters - arrived) / H).toBeGreaterThan(0.55);
  await goTo(page, arrived + 0.25 * H);
  await expect.poll(() => page.evaluate(() => window.caveState?.at)).toBeGreaterThan(0.45);
  const seen = await page.evaluate(() => ({
    aboveBottom: document.getElementById('start-here').getBoundingClientRect().bottom,
    whyTop: document.getElementById('why-people-pray').getBoundingClientRect().top,
    H: innerHeight,
    pan: window.caveState.pan
  }));
  expect(seen.aboveBottom).toBeLessThan(0);
  expect(seen.whyTop).toBeGreaterThan(seen.H);
  expect(seen.pan).toBe(0);
});

test('dark glass exists only while the cave draws, and desktop leaves altar and cross free', async ({ page }, info) => {
  // Without WebGL2 (software renderer in test browser): bright cards, no gap, no dark box.
  await page.goto('/');
  await lit(page);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => ({
    cave: document.documentElement.hasAttribute('data-vg-cave'),
    room: document.getElementById('why-people-pray').style.getPropertyValue('--vg-room'),
    bg: getComputedStyle(document.getElementById('why-people-pray')).backgroundColor,
    ink: getComputedStyle(document.getElementById('why-people-pray')).color
  }))).toMatchObject({ cave: false, room: '', ink: 'rgb(35, 29, 22)' });
  // With the cave: dark umber glass, ivory text, gold links; start-side card on wide screens, mirrored in Arabic.
  for (const route of ['/', '/ar/']) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await openCave(page, route);
    const [, end, H] = await gap(page);
    await goTo(page, end - 0.25 * H);
    await expect(page.locator('.vg-cave')).toBeVisible();
    if (await page.evaluate(() => document.documentElement.hasAttribute('data-vg-wide'))) await expect.poll(() => page.evaluate(() => window.caveState.pan), route).toBeGreaterThan(0.3); // The picture moves aside for the page.
    const look = await page.evaluate(() => {
      const w = document.getElementById('why-people-pray'), m = document.getElementById('monthly-prayer'), wb = w.getBoundingClientRect(), mb = m.getBoundingClientRect();
      return {
        cave: document.documentElement.hasAttribute('data-vg-cave'),
        ink: getComputedStyle(w).color,
        link: getComputedStyle(w.querySelector('a')).color,
        mInk: getComputedStyle(m).color,
        pan: window.caveState.pan,
        wLeft: wb.left / innerWidth, wRight: wb.right / innerWidth,
        mLeft: mb.left / innerWidth, mRight: mb.right / innerWidth,
        wide: document.documentElement.hasAttribute('data-vg-wide')
      };
    });
    expect(look, route).toMatchObject({ cave: true, ink: 'rgb(243, 237, 227)', link: 'rgb(211, 178, 110)', mInk: 'rgb(243, 237, 227)' });
    if (look.wide) {
      if (route === '/') { expect(look.wRight).toBeLessThan(0.55); expect(look.mRight).toBeLessThan(0.55); }
      else { expect(look.wLeft).toBeGreaterThan(0.45); expect(look.mLeft).toBeGreaterThan(0.45); }
    } else {
      expect(look.pan, route).toBe(0);
    }
    // Print keeps the plain page without dark glass, room or cave canvas.
    await page.emulateMedia({ media: 'print' });
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('why-people-pray')).backgroundImage), route + ' print').toBe('none');
    await expect(page.locator('.vg-cave')).toBeHidden();
    await page.emulateMedia({ media: null });
  }
});

test('the monthly prayer fold opens without a jump, answers once with a flame pulse, and holds the cave', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await openCave(page);
  await page.locator('#monthly-prayer details > summary').scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.caveState?.near)).toBeGreaterThan(0.8);
  await page.waitForFunction(() => new Promise(done => { const at = window.caveState.at; setTimeout(() => done(Math.abs(window.caveState.at - at) < 0.001), 200); })); // He has arrived.
  const before = await page.evaluate(() => ({ top: document.getElementById('monthly-prayer').getBoundingClientRect().top, at: window.caveState.at, near: window.caveState.near, h: document.getElementById('monthly-prayer').offsetHeight }));
  expect(await page.evaluate(() => window.caveMost)).toBe(0);
  await page.locator('#monthly-prayer details > summary').click();
  await expect.poll(() => page.evaluate(() => window.caveMost), 'the flames answer').toBeGreaterThan(0.15);
  expect(errors).toEqual([]);
  const during = await page.evaluate(() => ({ top: document.getElementById('monthly-prayer').getBoundingClientRect().top, at: window.caveState.at, h: document.getElementById('monthly-prayer').offsetHeight, open: document.querySelector('#monthly-prayer details').open }));
  expect(during.open).toBe(true);
  expect(during.h).toBeGreaterThan(before.h + 400);
  expect(Math.abs(during.top - before.top)).toBeLessThan(2);
  expect(Math.abs(during.at - before.at)).toBeLessThan(0.01);
  // Then they settle back to complete stillness.
  await expect.poll(() => page.evaluate(() => window.caveState.flare)).toBe(0);
  // Scrolling down through the open prayer keeps the cave alive until the snow photograph.
  await page.evaluate(() => { const p = document.getElementById('monthly-prayer').getBoundingClientRect(); scrollTo({ top: scrollY + p.bottom - innerHeight * 0.6, behavior: 'instant' }); });
  await expect.poll(() => caveDrawn(page, 200)).toBeGreaterThan(0);
  await expect(page.locator('.vg-cave')).toBeVisible();
});

test('the stone lintel crosses over the snow photograph and restores daylight after it', async ({ page }) => {
  await openCave(page);
  await page.evaluate(() => { window.caveSays = 3; });
  const trTop = await page.evaluate(() => document.querySelector('.home-travel').getBoundingClientRect().top + scrollY);
  const H = page.viewportSize().height;
  await goTo(page, trTop - 0.5 * H);
  await expect.poll(() => page.evaluate(() => window.caveState?.bottom)).toBeGreaterThan(0.4);
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.act)).toBe('night');
  const mid = await page.evaluate(() => {
    const c = document.querySelector('.vg-cave'), card = document.querySelector('.home-travel-card'), copy = document.querySelector('.home-travel-copy'), ph = document.querySelector('.home-travel-photo').getBoundingClientRect();
    return {
      caveZ: getComputedStyle(c).zIndex,
      copyZ: getComputedStyle(copy).zIndex,
      bottom: window.caveState.bottom,
      lintel: window.caveState.lintel,
      photoHit: Boolean(document.elementFromPoint(ph.left + ph.width / 2, Math.min(innerHeight - 10, ph.top + 80))?.closest('.home-travel-card'))
    };
  });
  expect(mid.caveZ).toBe('1');
  expect(mid.copyZ).toBe('2');
  expect(mid.bottom).toBeLessThan(0.6);
  expect(mid.lintel).toBeGreaterThanOrEqual(0.11);
  expect(mid.photoHit).toBe(true);
  // Past the stone lintel: cave sleeps and daylight returns.
  await goTo(page, trTop + 0.45 * H);
  await expect(page.locator('.vg-cave')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.act)).toBeUndefined();
  // On the way back up the stone is full from its first picture, however fast the hand: it never glides in over the clouds.
  const veils = page.evaluate(() => new Promise(done => {
    const seen = [], c = document.querySelector('.vg-cave');
    (function look() { if (c.style.display !== 'none') seen.push(+getComputedStyle(c).opacity); if (seen.length < 5) requestAnimationFrame(look); else done(seen); })();
  }));
  await goTo(page, trTop - 0.5 * H);
  expect(await veils).toEqual([1, 1, 1, 1, 1]);
});

test('between the stone and the snow lies a dark ground in the page itself, so that a quick hand uncovers no clouds', async ({ page, context }) => {
  const reader = await context.newPage();
  const brightest = async clip => reader.evaluate(async src => {
    const image = new Image(); image.src = src; await image.decode();
    const board = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d'); board.drawImage(image, 0, 0);
    return board.getImageData(0, 0, image.width, image.height).data.reduce((most, v, i) => i % 4 < 3 ? Math.max(most, v) : most, 0);
  }, `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`);
  for (const route of ['/', '/ar/']) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openCave(page, route);
    // This cave draws nothing, as if its picture came too late. The strip between the prayer and the photograph:
    const strip = () => page.evaluate(() => { const photo = document.querySelector('.home-travel-photo').getBoundingClientRect(), prayer = document.querySelector('#monthly-prayer').getBoundingClientRect(); return { x: 80, y: Math.max(prayer.bottom + 40, photo.top - 150), width: innerWidth - 160, height: photo.top - Math.max(prayer.bottom + 40, photo.top - 150) - 2 }; }); // Without the edges, where beads and light may still be fading.
    await goTo(page, await page.evaluate(() => document.querySelector('.home-travel').offsetTop - 0.6 * innerHeight));
    await expect(page.locator('.vg-cave')).toBeVisible();
    await page.waitForTimeout(300);
    const clip = await strip();
    expect(clip.height).toBeGreaterThan(60);
    expect(await brightest(clip), route).toBeLessThan(40);
    // Without the cave it is day there.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.vg-cave')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.home-travel'), '::before').content), route).toBe('none');
  }
});

test('the cave paints nothing behind Meet him, and keeps away from the edges of that card the more the page hurries', async ({ page }) => {
  await openCave(page);
  await page.evaluate(() => { // Every picture is compared with the card as it lies at that moment.
    const card = document.getElementById('start-here'); window.seen = []; let last = null;
    Object.defineProperty(window, 'caveState', { configurable: true, set(s) {
      const q = card.getBoundingClientRect(), H = innerHeight, W = innerWidth, [l, b, w, h] = s.card || [], step = last === null ? 0 : Math.abs(q.bottom - last);
      last = q.bottom;
      window.seen.push(s.card ? { step, side: Math.min(l * W - q.left, q.right - (l + w) * W), under: q.bottom - (1 - b) * H, over: (1 - b - h) * H - q.top } : { step, free: true, bottom: q.bottom });
    } });
  });
  const [top, , H] = await gap(page);
  await goTo(page, top - 0.9 * H);
  await expect.poll(() => page.evaluate(() => window.seen.length)).toBeGreaterThan(3);
  await goTo(page, top - 0.8 * H); // A quick hand.
  await expect.poll(() => page.evaluate(() => window.seen.some(s => s.step > 30))).toBe(true);
  await goTo(page, top + 0.1 * H);
  await expect.poll(() => page.evaluate(() => window.seen.at(-1).free)).toBe(true);
  const seen = await page.evaluate(() => window.seen), kept = seen.filter(s => !s.free);
  expect(kept.length).toBeGreaterThan(3);
  for (const s of kept) for (const edge of [s.side - 29, s.under - 69 - 2.9 * s.step, s.over - 69 - 2.9 * s.step]) expect(edge, JSON.stringify(s)).toBeGreaterThan(0);
});

test('the haze of the cave never lies over the title and the buttons of the opening', async ({ page }) => {
  await openCave(page);
  const layer = await page.evaluate(() => { const z = s => Number(getComputedStyle(document.querySelector(s)).zIndex); return { cave: z('.vg-cave'), opening: z('.home-cinematic-hero'), first: z('#start-here') }; });
  expect(layer.opening).toBeGreaterThan(layer.cave); // On an upright tablet both can be in the window at the same time.
  expect(layer.first).toBeGreaterThanOrEqual(layer.opening);
});

test('links jumping to #why-people-pray or #monthly-prayer land right, cold and after the room opens', async ({ page }) => {
  for (const hash of ['#why-people-pray', '#monthly-prayer']) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.goto('about:blank');
    await caveStandIn(page);
    await page.addInitScript(() => { window.caveReady = true; });
    await page.goto('/' + hash);
    await lit(page);
    await page.waitForTimeout(900);
    const cold = await page.evaluate(id => {
      const r = document.querySelector(id).getBoundingClientRect();
      return { top: r.top, visible: r.top >= -2 && r.top < innerHeight * 0.6, cave: document.documentElement.hasAttribute('data-vg-cave') };
    }, hash);
    expect(cold.visible, `cold ${hash} top=${cold.top}`).toBe(true);
    expect(cold.cave, `no flash while reading cold ${hash}`).toBe(false);
    // After the room has opened from the top, jumping to the hash lands right on the dark glass card.
    await page.goto('/');
    await lit(page);
    await roomy(page);
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-vg-cave'));
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(300);
    const warm = await page.evaluate(id => {
      const r = document.querySelector(id).getBoundingClientRect();
      return { top: r.top, visible: r.top >= -2 && r.top < innerHeight * 0.6, cave: document.documentElement.hasAttribute('data-vg-cave') };
    }, hash);
    expect(warm, `warm ${hash}`).toMatchObject({ visible: true, cave: true });
  }
});

});
