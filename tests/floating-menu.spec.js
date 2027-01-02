// The menu: a quiet line at the top of a page, a slim glass bar once it is scrolled, and one page with every place.
// It rearranges the header that is in the page, so every link of that header must stay within reach.
const { test, expect } = require('./helpers/signup-turnstile');
const arabicLetters = require('./helpers/arabic-letters');
const { default: AxeBuilder } = require('@axe-core/playwright');
const fs = require('node:fs');

test.beforeEach(({ context }) => arabicLetters(context));

const REGISTRY = require('../locales/registry.json').locales;
const LANGUAGES = Object.keys(REGISTRY);
const OWN_LOOK = /testimony-admin-page|souvenirs-page/;
const ORDER = ['prayer', 'miracles', 'encyclopedia', 'saints', 'travel', 'news', 'music', 'store'];
const home = code => code === 'en' ? '/' : `/${code}/`;
const here = url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
const isWide = page => page.evaluate(() => document.documentElement.classList.contains('sc-menu-wide'));
const box = page => page.locator('.topbar > .nav');
const button = page => page.locator('.sc-menu-btn');
/* The word "Prayer" leads to the library of the language (/fr/prieres), so its place is known by the search for a prayer in its list. */
const place = (page, name) => page.locator(name === 'prayer' ? '.nav-group:has(a[href$="#find-a-prayer"]) > .sc-menu-place' : `.sc-menu-place[href*="${name}"]`);
const listOf = (page, name) => page.locator(`.links > :has(> .sc-menu-place[href*="${name}"]) > .nav-sub`);
const frame = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));

async function open(page, route) {
  await page.route(url => !here(url), r => r.abort());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(route);
  await expect(page.locator('html')).toHaveClass(/sc-menu/);
  await expect(page.locator('#sc-language-select')).toHaveCount(route === '/account' ? 0 : 1);
  if (route !== '/account') await expect(page.locator('.scs-trigger')).toBeAttached();
  return errors;
}
/* A real press at the place of the button. Playwright's own click first scrolls the page away from under the bar. */
async function press(page, selector) {
  const place = () => page.locator(selector).boundingBox();
  let r = await place(), was;
  /* The button glides to its place when the menu opens. A hand presses where it rests; on a slow machine a quick test pressed where it had just been. */
  do { was = r; await frame(page); r = await place(); } while (r.x !== was.x || r.y !== was.y);
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
}
async function openMenu(page) {
  await button(page).evaluate(e => e.getBoundingClientRect().bottom > 0) ? await press(page, '.sc-menu-btn') : await button(page).press('Enter');
  await expect(box(page)).toHaveAttribute('role', 'dialog');
  await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(button(page)).toBeFocused();
}
async function closeMenu(page) {
  await page.keyboard.press('Escape');
  await expect(box(page)).not.toHaveAttribute('role', 'dialog');
}
/* Makes one place the open one, as a visitor does: a press on phones, a hand or the keyboard on computers. */
async function choose(page, word) {
  if (await word.getAttribute('aria-expanded') !== 'true') await (await isWide(page) ? word.focus() : word.click());
  await expect(word).toHaveAttribute('aria-expanded', 'true');
}
async function scroll(page, by) {
  await page.evaluate(y => scrollBy({ top: y, behavior: 'instant' }), by);
  // The scroll handler schedules its own frame. Wait for its header transitions before hit testing.
  await frame(page);
  await page.locator('.topbar').evaluate(bar => Promise.allSettled(bar.getAnimations({ subtree: true })
    .filter(a => ['transform', 'opacity'].includes(a.transitionProperty))
    .map(a => a.finished)));
}
async function toBar(page, top = 1500) { // Down the page and a little up again: the bar is there.
  // After a resize the home scene can restore the old reading position.
  // Make sure we actually went down before testing the upward gesture.
  await expect.poll(async () => {
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), top);
    await frame(page);
    return page.evaluate(() => scrollY);
  }).toBeGreaterThan(120);
  await scroll(page, -120);
  await expect(page.locator('html')).toHaveClass(/sc-menu-afloat/);
}
const one = (info, name) => test.skip(info.project.name !== name, 'the sizes are set here');
const oneEach = info => test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');

/* What stands in the line or the bar: too small, outside, cut, or one on another. Words count with their letters. */
const lineFaults = page => page.evaluate(() => {
  const seen = e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const range = document.createRange(), wrong = [];
  const all = [...document.querySelectorAll('.sc-menu-btn,.sc-motion,.topbar .brand,.sc-menu-tools > *')].filter(seen).map(e => {
    const words = e.matches('.brand') ? (range.selectNodeContents(e), [...range.getClientRects()].filter(r => r.width > 1)) : [e.getBoundingClientRect()];
    const r = { left: Math.min(...words.map(w => w.left)), right: Math.max(...words.map(w => w.right)), top: Math.min(...words.map(w => w.top)), bottom: Math.max(...words.map(w => w.bottom)) };
    const target = e.getBoundingClientRect(), name = e.className.split(' ').find(c => c.startsWith('sc')) || e.className;
    if (target.width < 43.5 || target.height < 43.5) wrong.push(`${name} is ${target.width} x ${target.height}`);
    if (r.left < 0 || r.right > innerWidth || r.top < 0) wrong.push(`${name} leaves the window`);
    return { name, r };
  });
  all.forEach((a, i) => all.slice(i + 1).forEach(b => { if (a.r.left < b.r.right - .5 && b.r.left < a.r.right - .5) wrong.push(`${a.name} on ${b.name}`); }));
  /* In the seal and beside the lines a word is whole or not there. */
  document.querySelectorAll('.sc-menu-begin > .sc-menu-name, .sc-menu-btn > .sc-menu-name, .sc-menu-short').forEach(e => {
    const r = e.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect();
    if (seen(e) && r.width > 1 && r.top < p.bottom - 8 && (r.left < p.left || r.right > p.right)) wrong.push(`${e.textContent} is cut`);
  });
  if (document.documentElement.scrollWidth > innerWidth + 1) wrong.push('the page is wider than the window');
  if (![...document.querySelectorAll('.sc-menu-btn,.topbar .brand')].every(seen)) wrong.push('the button or the name is missing');
  return wrong;
});

for (const code of LANGUAGES) {
  test(`${code}: every link of the header is within reach, in the words of the language`, async ({ page }) => {
    const file = code === 'en' ? 'index.html' : `${code}/index.html`;
    const before = [...fs.readFileSync(file, 'utf8').match(/<nav[^>]*class="links"[\s\S]*?<\/nav>/)[0].matchAll(/<a[^>]*href="([^"]+)"/g)].map(m => m[1]);
    const words = require(`../locales/${code}/common.json`);
    const errors = await open(page, home(code));
    await expect(button(page)).toHaveAccessibleName(words['navigation.menu']);
    await openMenu(page);
    const wide = await isWide(page);
    await expect(box(page)).toHaveAttribute('aria-label', words['navigation.menu']);
    await expect(button(page)).toHaveAccessibleName(words['navigation.closeMenu']);

    /* Big enough, not covered, not cut, inside the window. */
    const found = [], seen = async locator => found.push(...await locator.evaluateAll(all => all.map(a => {
      a.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = a.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { href: a.getAttribute('href'), own: a.matches('.sc-menu-own'), ok: r.width >= 44 && r.height >= 43.5 && r.left >= -1 && r.right <= innerWidth + 1 && (hit === a || a.contains(hit)) && a.scrollWidth <= a.clientWidth + 1 };
    })));
    const items = await page.locator('.links > *').all(), order = [];
    for (const item of items) {
      const word = item.locator('.sc-menu-place').or(item.and(page.locator('a'))).first();
      await seen(word);
      order.push(await word.evaluate(e => e.parentElement.querySelector('a[href$="#find-a-prayer"]') && e.matches('.nav-parent') ? '/prayer' : e.pathname));
      const list = item.locator('.nav-sub');
      if (!await list.count()) continue;
      await expect(word).toHaveRole(wide ? 'link' : 'button');
      await choose(page, word);
      await expect(list).toBeVisible();
      await expect(page.locator('.nav-sub:visible'), 'one list at a time').toHaveCount(1);
      await expect(page.locator('.links [aria-expanded="true"]')).toHaveCount(1);
      await seen(list.locator('a'));
      expect(await list.locator('a').evaluateAll(all => all.map(a => a.pathname)), 'the page of the word itself is in its list').toContain(await word.evaluate(a => a.pathname));
    }
    expect(found.filter(x => !x.ok), 'too small, covered, cut or outside').toEqual([]);
    expect(found.filter(x => !x.own).map(x => x.href).sort(), 'the same links as in the page').toEqual([...before].sort());
    expect(order.shift(), 'first the way home').toBe(home(code));
    expect(order.map(path => ORDER.find(key => path.includes(key)))).toEqual(ORDER.slice(0, code === 'en' ? 8 : 7));

    /* The novena, the search, the languages and Install App. */
    await expect(page.locator(wide ? '.sc-menu-tools .scs-trigger' : '.sc-menu-sheet > .scs-trigger')).toBeVisible();
    if (!wide) {
      await expect(page.locator('.sc-menu-tile')).toHaveCount(2);
      await expect(page.locator('.sc-menu-tile').first()).toContainText(words['navigation.beginNovena']);
      await expect(page.locator('.sc-menu-tile').last()).toHaveAttribute('href', before.find(h => h.endsWith('#find-a-prayer')));
    }
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
    expect(await page.locator('#sc-language-select option').count()).toBe(LANGUAGES.length);
    await expect(page.locator('.sc-menu-short')).toHaveText(words['navigation.languageShort']);
    await expect(page.locator('.sc-menu-tongue')).toHaveText(REGISTRY[code].nativeName);
    for (const end of ['.sc-menu-tongue', '#sc-install-app-btn']) {
      await page.locator(end).scrollIntoViewIfNeeded();
      expect((await page.locator(end).boundingBox()).height).toBeGreaterThanOrEqual(43.5);
    }
    expect(errors).toEqual([]);
  });

  test(`${code}: name, seal and tools never touch, from 320 to 1920 px`, async ({ page }, info) => {
    oneEach(info);
    const sizes = info.project.name === 'phone' ? [[320, 568], [360, 740], [390, 664], [430, 932], [600, 960], [768, 1024], [820, 1180], [844, 390]] : [[821, 700], [960, 640], [1024, 768], [1100, 800], [1280, 800], [1440, 900], [1920, 1080]];
    await open(page, home(code));
    const wrong = [], look = async (what, size) => wrong.push(...(await lineFaults(page)).map(why => `${size[0]} ${what}: ${why}`));
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(350);
      await look('line', [width]);
      await toBar(page, 5000);
      await expect(page.locator('.sc-menu-begin')).toBeVisible();
      await look('bar', [width]);
      const word = await page.locator('.sc-menu-begin').evaluate(e => [...e.querySelectorAll('.sc-menu-name')].filter(n => n.getClientRects().length).map(n => n.textContent));
      if (!word.length) wrong.push(`${width}: the seal has no word`);
      await openMenu(page);
      await page.waitForTimeout(300);
      await look('open', [width]);
      await closeMenu(page);
    }
    expect(wrong).toEqual([]);
  });

  test(`${code}: the header stands still while the page loads`, async ({ page }, info) => {
    oneEach(info);
    await page.addInitScript(() => {
      window.jumps = []; /* Parts of the header that stood in one place and then in another, picture by picture. Their boxes count: when a web font arrives, its letters may stand a little higher or lower inside the same box. One or two pixels are words for screen readers only. */
      const last = new Map(), seen = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const look = () => {
        for (const el of document.querySelectorAll('.topbar, .topbar *')) {
          const r = el.getBoundingClientRect(), now = r.width > 2 && r.height > 2 && seen(el) ? [r.x + r.width / 2, r.y + r.height / 2] : null, was = last.get(el);
          if (now && was && Math.hypot(now[0] - was[0], now[1] - was[1]) > 8) window.jumps.push(`${el.tagName} ${el.getAttribute('class')} ${was.map(Math.round)} to ${now.map(Math.round)}`);
          last.set(el, now);
        }
        window.looks = (window.looks || 0) + 1;
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await open(page, home(code));
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.jumps)).toEqual([]);
    expect(await page.evaluate(() => window.looks)).toBeGreaterThan(2);
  });
}

test('pages with their own look keep their own header', async ({ page }, info) => {
  oneEach(info);
  await page.route(url => !here(url), r => r.abort());
  for (const route of ['/souvenirs', '/feedback-review']) {
    await page.goto(route, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => /sc-menu/.test(document.documentElement.className) || !!document.querySelector('.sc-menu-btn')), route).toBe(false);
  }
});

/* The Russian shelf is hardly higher than the window: whatever makes the page wider or shorter for a moment moves it for good. */
for (const route of ['/history', '/ar/novena', '/mysteries/glorious-1', '/ru/stories', '/ru/veronica-giuliani-story']) {
  test(`${route}: focus goes into the menu and comes back, the page behind rests`, async ({ page }) => {
    await open(page, route);
    await toBar(page, 700);
    const spot = await page.evaluate(() => [scrollY, document.documentElement.scrollHeight]);
    await openMenu(page);
    await page.waitForTimeout(300);
    const state = await page.evaluate(() => {
      const r = document.querySelector('.sc-menu-sheet').getBoundingClientRect();
      const others = [...document.body.children].filter(e => !e.matches('.topbar,script,style,link,.scs-root,#sc-install-hint'));
      return { full: [r.x, r.y, r.width >= innerWidth - 20, r.height === innerHeight], inert: others.every(e => e.inert), still: getComputedStyle(document.documentElement).overflowY };
    });
    expect(state, route).toEqual({ full: [0, 0, true, true], inert: true, still: 'hidden' });
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 5000);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight]), 'the page behind stands still').toEqual(spot);
    /* Tab goes round inside. */
    const stops = [];
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => { const a = document.activeElement; a.dataset.stop ||= Math.random(); return { id: a.dataset.stop, inside: !!a.closest('.topbar > .nav') }; });
      expect(stop.inside, 'the keyboard stays inside').toBe(true);
      if (stops.includes(stop.id)) break;
      stops.push(stop.id);
    }
    expect(stops.length, 'and comes round').toBeLessThan(70);
    await button(page).focus();
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement.closest('.sc-menu-sheet')), 'backwards too').toBe(true);
    await page.keyboard.press('Escape');
    await expect(box(page)).not.toHaveAttribute('role', 'dialog');
    await expect(button(page)).toBeFocused();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => [scrollY, document.querySelector('main').inert]), route).toEqual([spot[0], false]);
    await expect(page.locator('.sc-menu-sheet')).toBeHidden();
    await openMenu(page);
    await press(page, '.sc-menu-btn');
    await expect(box(page)).not.toHaveAttribute('role', 'dialog');
  });
}

test('a name that grows when the menu opens stays clear of the stop button on every frame', async ({ page }, info) => {
  oneEach(info);
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 664 });
    await open(page, '/ru/');
    await expect(page.locator('.sc-motion')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // Wait for the bar to receive the first move. WebKit can combine opposite scrolls in one frame.
    const down = await page.evaluate(() => new Promise(resolve => {
      addEventListener('scroll', () => requestAnimationFrame(() => requestAnimationFrame(() => resolve(scrollY))), { once: true });
      scrollTo({ top: 1750, behavior: 'instant' });
    }));
    expect(down).toBeGreaterThan(1300);
    await scroll(page, -450);
    await expect(page.locator('html')).toHaveClass(/sc-menu-afloat/);
    const gap = await page.evaluate(async () => {
      const control = document.querySelector('.sc-motion'), name = document.createRange();
      name.selectNodeContents(document.querySelector('.topbar .brand'));
      const distance = () => name.getBoundingClientRect().left - control.getBoundingClientRect().right;
      document.querySelector('.sc-menu-btn').click();
      let least = distance();
      const until = performance.now() + 350;
      do {
        await new Promise(requestAnimationFrame);
        least = Math.min(least, distance());
      } while (performance.now() < until);
      return least;
    });
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    expect(gap, String(width)).toBeGreaterThanOrEqual(-.5);
    await closeMenu(page);
    await scroll(page, -5000);
  }
});

test('nothing leaves the window while the menu opens and closes', async ({ page }) => {
  await open(page, '/history');
  await toBar(page, 700);
  const watch = () => page.evaluate(() => { window.widest = { name: 0, window: innerWidth }; const until = performance.now() + 500; (function look() { const r = document.querySelector('.topbar .brand').getBoundingClientRect(); widest.name = Math.max(widest.name, r.right, innerWidth - r.left); widest.window = Math.max(widest.window, innerWidth); if (performance.now() < until) requestAnimationFrame(look); })(); });
  for (const act of [() => press(page, '.sc-menu-btn'), () => page.keyboard.press('Escape')]) {
    const width = await page.evaluate(() => innerWidth);
    await watch();
    await act();
    await page.waitForTimeout(600);
    const widest = await page.evaluate(() => window.widest);
    expect(widest.name, 'the name of the site stays inside').toBeLessThanOrEqual(width + 1);
    expect(widest.window, 'a phone does not make the page smaller for a moment').toBe(width);
  }
});

test('Prayer is open at first, or the place the visitor is in', async ({ page }) => {
  for (const [route, key] of [['/', null], ['/visit-annaya', 'travel'], ['/ar/miracles', 'miracles'], ['/news', 'news']]) {
    await open(page, route);
    await openMenu(page);
    await expect(page.locator('.sc-menu-here'), route).toHaveCount(key ? 1 : 0);
    if (key) await expect(page.locator('.sc-menu-here')).toHaveAttribute('href', new RegExp(key));
    const on = page.locator('.sc-menu-on');
    if (await isWide(page)) await expect(on).toHaveAttribute('href', new RegExp(key || 'prayer'));
    else await expect(on, 'on a phone all lists are closed at first').toHaveCount(0);
  }
  await open(page, '/visit-annaya');
  await openMenu(page);
  await expect(page.locator('.nav-sub a[href$="visit-annaya"]')).toHaveAttribute('aria-current', 'page');
  await open(page, '/ar/miracles/'); // Its own header calls the gallery the current page.
  expect(await page.evaluate(() => [...document.querySelectorAll('.links [aria-current]')].map(a => a.pathname).filter(p => !/miracles/.test(p)))).toEqual([]);
});

test('the pages of the open place stand right from the first moment to the last', async ({ page }, info) => {
  one(info, 'laptop');
  await open(page, '/');
  await page.waitForFunction(() => [...document.styleSheets].some(s => /vigil\.css/.test(s.href || '')));
  const seen = await page.evaluate(async () => {
    const list = document.querySelector('.sc-menu-place[href*="prayer"] + .nav-sub'), button = document.querySelector('.sc-menu-btn');
    const width = () => list.getBoundingClientRect().width;
    button.click();
    const first = width(); // Every movement is at its first picture here.
    await new Promise(done => setTimeout(done, 500));
    const rest = width();
    button.click();
    const fading = width();
    await new Promise(done => setTimeout(done, 400));
    return { first, rest, fading, after: document.querySelectorAll('.sc-menu-on').length };
  });
  expect(seen.rest).toBeGreaterThan(300);
  /* Where scroll bars take room, the page's own bar comes back while the menu fades: 15 pixels. Columns of single letters would be hundreds. */
  for (const moment of ['first', 'fading']) expect(Math.abs(seen[moment] - seen.rest), moment).toBeLessThan(20);
  expect(seen.after).toBe(0);
});

test('search, Install App and a link work from the menu', async ({ page }) => {
  await open(page, '/history');
  await openMenu(page);
  await page.locator('.scs-trigger').click();
  await expect(page.locator('.scs-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.scs-trigger')).toBeFocused();
  await expect(box(page), 'Escape closed the search only').toHaveAttribute('role', 'dialog');
  await page.locator('#sc-install-app-btn').click();
  await expect(page.locator('#sc-install-hint')).toBeVisible();
  if (await page.locator('.sc-menu-way').isVisible()) {
    await choose(page, place(page, 'prayer')); // One action on the photograph: the novena.
    await expect(page.locator('.sc-menu-way')).toHaveAttribute('href', /saint-charbel-novena$/);
    await page.locator('.sc-menu-way').click();
  } else if (await isWide(page)) await listOf(page, 'prayer').locator('a[href$="saint-charbel-novena"]').click();
  else await page.locator('.sc-menu-tile').first().click();
  await expect(page).toHaveURL(/saint-charbel-novena$/);
});

test('a page that comes back with the back button is closed and free', async ({ page }) => {
  await open(page, '/history');
  await openMenu(page);
  await choose(page, place(page, 'miracles'));
  await listOf(page, 'miracles').locator('a').first().click();
  await expect(page).toHaveURL(/miracles\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(/history$/);
  await expect(page.locator('html')).toHaveClass(/sc-menu/);
  const free = () => page.evaluate(() => [document.querySelector('.topbar > .nav').hasAttribute('role'), document.querySelector('main').inert, document.documentElement.classList.contains('sc-menu-open')]);
  expect(await free()).toEqual([false, false, false]);
  /* The browser may also freeze the page with its open menu. It leaves the page closed. */
  await openMenu(page);
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  expect(await free()).toEqual([false, false, false]);
  await openMenu(page);
});

test('a jump lands below the bar, also from the menu itself', async ({ page }) => {
  await open(page, '/prayer-library');
  await openMenu(page);
  await choose(page, place(page, 'prayer-library'));
  await page.locator('.nav-sub a[href$="#find-a-prayer"]').click();
  await expect(box(page)).not.toHaveAttribute('role', 'dialog');
  const top = () => page.evaluate(() => Math.round(document.querySelector('#find-a-prayer').getBoundingClientRect().top));
  await expect.poll(top).toBeLessThan(160);
  await page.waitForTimeout(400);
  const floor = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.sc-menu-btn,.topbar .brand')].map(e => e.getBoundingClientRect().bottom)));
  expect(await top()).toBeGreaterThan(Math.max(floor, 86));
});

test('the bar leaves on the way down, returns on the way up, and none stands at the bottom', async ({ page }) => {
  await open(page, '/history');
  const state = () => page.evaluate(() => {
    const r = document.querySelector('.sc-menu-btn').getBoundingClientRect(), low = [];
    for (const x of [.1, .5, .9]) for (const y of [2, 30, 60, 90]) low.push(...document.elementsFromPoint(innerWidth * x, innerHeight - y));
    return { seen: r.bottom > 0 && r.top >= 0, glass: ['::before', '::after'].some(p => getComputedStyle(document.querySelector('.topbar'), p).opacity !== '0'), low: low.some(e => e.closest('.topbar')) };
  });
  expect(await state(), 'at the top a line without a box').toEqual({ seen: true, glass: false, low: false });
  await scroll(page, 900);
  // A slow frame can outlast the transition. Wait for the entire button to leave the viewport.
  const bottom = () => button(page).evaluate(el => el.getBoundingClientRect().bottom);
  await expect.poll(bottom, { message: 'the menu scrolls out of view' }).toBeLessThanOrEqual(0);
  await scroll(page, -30);
  await expect.poll(state, { message: 'the menu returns on upward scroll' }).toEqual({ seen: true, glass: true, low: false });
  const r = await page.evaluate(() => { const bar = document.querySelector('.topbar'), s = getComputedStyle(bar, '::before'); return { top: parseFloat(s.top), left: parseFloat(s.left), right: parseFloat(s.right), tall: parseFloat(s.height) }; });
  expect(r.top, 'it floats: air above and beside it').toBeGreaterThan(5);
  expect(Math.min(r.left, r.right)).toBeGreaterThan(5);
  expect(r.tall, 'and it is slim').toBeLessThan(76);
  await scroll(page, 200);
  await expect.poll(bottom, { message: 'the menu hides again on downward scroll' }).toBeLessThanOrEqual(0);
  await button(page).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  await expect.poll(async () => (await state()).seen, { message: 'keyboard focus brings the menu back' }).toBe(true);
  await page.evaluate(() => scrollTo({ top: 1e7, behavior: 'instant' }));
  await page.waitForTimeout(400);
  expect((await state()).low, 'nothing at the end of the page').toBe(false);
  await page.evaluate(() => { document.activeElement.blur(); scrollTo({ top: 0, behavior: 'instant' }); });
  await page.waitForTimeout(400);
  await expect.poll(state, { message: 'the header returns to its initial appearance at the top' }).toEqual({ seen: true, glass: false, low: false });
  for (const route of ['/', '/ar/novena', '/account', '/saint-charbel-prayers']) {
    await open(page, route);
    await expect(page.locator('.sc-tabs')).toHaveCount(0);
    expect((await state()).low, route).toBe(false);
  }
});

test("the seal waits for the page's own novena button", async ({ page }) => {
  const seal = page.locator('.sc-menu-begin'), tongue = page.locator('.lang-switcher');
  await open(page, '/history');
  await expect(seal, 'the line at the top has no seal').toBeHidden();
  await toBar(page);
  await expect(seal, 'a page without such a button').toBeVisible();
  for (const route of ['/', '/ar/', '/saint-charbel-novena', '/ar/novena']) {
    await open(page, route);
    const own = page.locator('main .btn[href*="novena"]').first();
    if (!await own.count()) { await toBar(page); await expect(seal, route).toBeVisible(); continue; }
    const y = await own.evaluate(e => e.getBoundingClientRect().top + scrollY);
    await page.evaluate(to => scrollTo({ top: to, behavior: 'instant' }), Math.max(130, y - 200));
    await frame(page);
    await scroll(page, -30);
    if (await page.evaluate(() => document.documentElement.classList.contains('sc-menu-afloat'))) {
      await expect(own).toBeInViewport();
      await expect(seal, `${route}: the button is there`).toBeHidden();
      await expect(tongue).toBeVisible();
    }
    await toBar(page, y + 1200);
    await expect(own).not.toBeInViewport();
    await expect(seal, `${route}: the button has gone`).toBeVisible();
    await expect(seal).toHaveAttribute('href', /novena/);
  }
});

/* ---- The tote of the store ---- */
const PIECES = JSON.stringify([{ id: 'a', quantity: 2 }, { id: 'b', quantity: 1 }]);
const toteAt = page => page.evaluate(() => {
  const el = document.querySelector('.sc-menu-tote'), r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  const others = [...document.querySelectorAll('.topbar .brand, .sc-menu-btn, .sc-menu-tools > :not(.sc-menu-tote)')].filter(x => x.checkVisibility({ visibilityProperty: true })).map(x => x.getBoundingClientRect()).filter(q => q.width);
  return { free: el.contains(hit), size: Math.min(r.width, r.height), last: others.every(q => document.dir === 'rtl' ? q.left >= r.right - 1 : q.right <= r.left + 1), end: document.dir === 'rtl' ? r.left : innerWidth - r.right, sideways: document.documentElement.scrollWidth - innerWidth };
});
test('the tote of the store stands at the end of the line on every page, and the bar brings it along', async ({ page }) => {
  for (const route of ['/', '/saint-charbel-novena', '/history', '/saint-charbel-prayers', '/qadisha-valley', '/en/prayers']) { // the last three have an older header without the store
    await open(page, route);
    await expect(page.locator('.sc-menu-tote')).toHaveAttribute('href', '/store');
    await expect(page.locator('.sc-menu-tote')).toHaveAccessibleName(require('../locales/en/common.json')['navigation.toteEmpty']);
    await expect(page.locator('.sc-menu-held')).toBeEmpty();
    for (const where of ['line', 'bar']) {
      if (where === 'bar') await toBar(page);
      const at = await toteAt(page);
      expect(at, `${route} ${where}`).toMatchObject({ free: true, last: true });
      expect(at.size, `${route} ${where}`).toBeGreaterThanOrEqual(44);
      if (where === 'line') expect(at.end, `${route}: near the edge`).toBeLessThan(60);
      expect(at.sideways).toBeLessThanOrEqual(0);
    }
  }
});

test('the tote tells what it holds, in every language, and follows other windows', async ({ page }) => {
  test.setTimeout(120_000); /* Fifteen homepages with their scenes, on a computer without a graphics card. */
  await open(page, '/');
  await page.evaluate(text => localStorage.setItem('storeTote', text), PIECES);
  for (const code of LANGUAGES) {
    await open(page, home(code));
    const words = require(`../locales/${code}/common.json`), tote = page.locator('.sc-menu-tote');
    await expect(tote, code).toBeVisible();
    await expect(tote.locator('.sc-menu-held'), code).toHaveText('3');
    await expect(tote, code).toHaveAttribute('href', '/store#bag');
    expect(await tote.getAttribute('aria-label'), code).toContain(words['navigation.toteCount'].replace('{count}', 3));
    expect(await toteAt(page), code).toMatchObject({ free: true, last: true });
  }
  /* Another window empties it. The store speaks English: elsewhere an empty tote is not shown. */
  const change = text => page.evaluate(text => { localStorage.setItem('storeTote', text); window.dispatchEvent(new StorageEvent('storage', { key: 'storeTote' })); }, text);
  await open(page, '/ar/');
  await change('[]');
  await expect(page.locator('.sc-menu-tote')).toBeHidden();
  await change('not a list');
  await expect(page.locator('.sc-menu-tote')).toBeHidden();
  await open(page, '/');
  await expect(page.locator('.sc-menu-tote')).toBeVisible();
  await expect(page.locator('.sc-menu-held')).toBeEmpty();
  /* On a phone the globe beside the cart has no letters. The whole name of the language stands in the open menu. */
  await openMenu(page);
  await expect(page.locator('.sc-menu-tongue')).toHaveText('English');
  await expect(page.locator('.sc-menu-tongue')).toBeVisible();
  await closeMenu(page);
  await change('[{"quantity":9}]'); // no piece has no name
  await expect(page.locator('.sc-menu-held')).toBeEmpty();
  await change('[{"id":"a","quantity":60},{"id":"b","quantity":45}]');
  await expect(page.locator('.sc-menu-held')).toHaveText('99+');
  await expect(page.locator('.sc-menu-tote')).toHaveAccessibleName(/105/);
  expect(await toteAt(page)).toMatchObject({ free: true, last: true });
  /* The number never leaves the sign, also with large letters: beside it stand other buttons. */
  for (const letters of ['100%', '200%']) {
    await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), letters);
    await toBar(page);
    expect(await page.evaluate(() => { const a = document.querySelector('.sc-menu-tote').getBoundingClientRect(), b = document.querySelector('.sc-menu-held').getBoundingClientRect(); return [b.left >= a.left - 1, b.right <= a.right + 1, b.top >= a.top - 1]; }), letters).toEqual([true, true, true]);
  }
});

test('at night the bar is dark glass, together with the color of the browser', async ({ page }) => {
  await open(page, '/');
  await page.waitForLoadState('load');
  await toBar(page, 2500);
  const look = () => page.evaluate(() => {
    const bar = document.querySelector('.topbar'), light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return (r + g + b) / 3 > 128; };
    return { day: getComputedStyle(bar, '::before').opacity, night: getComputedStyle(bar, '::after').opacity, name: light(getComputedStyle(bar.querySelector('.brand')).color), browser: document.querySelector('meta[name="theme-color"]').content };
  });
  /* The glass takes its time to change, and a slow computer takes more. */
  const becomes = async (want, message) => { await expect.poll(look, { message, timeout: 15000 }).toMatchObject(want); return look(); };
  const day = await becomes({ day: '1', night: '0', name: false }, 'day');
  const night = value => page.evaluate(v => { if (v) document.documentElement.dataset.act = v; else delete document.documentElement.dataset.act; }, value);
  await night('night');
  const dark = await becomes({ day: '0', night: '1', name: true }, 'night');
  expect(dark.browser).toMatch(/^#[0-3][0-9a-f][0-3][0-9a-f][0-3][0-9a-f]$/);
  await openMenu(page);
  await becomes({ name: false }, 'the opened page is always the bright one');
  await closeMenu(page);
  await becomes(dark, 'night again after the menu');
  await night('');
  await becomes(day, 'day again');
  /* A dark page is dark without being told. The pages of the Rosary were the example here until they began in the light, then the tour of Annaya;
     how their bar turns with the page is in tests/rosary-meditation.spec.js. */
  await open(page, '/story');
  await page.waitForLoadState('load');
  await toBar(page, 600);
  await becomes({ day: '0', night: '1', name: true }, 'a dark page');
});

test('the open menu does not move the page behind it, and the visitor stands where he stood', async ({ page }) => {
  await open(page, '/');
  await page.waitForLoadState('load');
  await toBar(page, 5000);
  const at = () => page.evaluate(() => { const e = document.querySelector('#latest-news'); return { wide: document.documentElement.clientWidth, body: document.body.clientWidth, high: document.documentElement.scrollHeight, news: e.offsetTop, there: scrollY }; });
  const before = await at();
  await openMenu(page);
  expect(await at(), 'under the menu').toEqual(before); /* A place kept for a scroll bar that is not there made it 15 pixels narrower. */
  await closeMenu(page);
  await expect.poll(at, { message: 'after the menu', timeout: 10000 }).toEqual(before);
});

test('the words of the bar stay readable over everything that passes behind the glass', async ({ page }) => {
  /* Worst case: every pane of the glass over pure black and pure white, without counting on the blur. */
  const worst = pseudo => page.evaluate(which => {
    const lum = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const bar = document.querySelector('.topbar'), read = c => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return { rgb: [r, g, b], a }; };
    const layers = getComputedStyle(bar, which).backgroundImage.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g), base = layers.at(-1).match(/rgba?\([^)]*\)/g).map(read);
    const out = [];
    for (const word of bar.querySelectorAll('.sc-menu-btn,.brand,.scs-trigger,.lang-switcher')) {
      if (!word.checkVisibility({ visibilityProperty: true })) continue;
      const ink = lum(read(getComputedStyle(word).color).rgb);
      for (const pane of base) for (const behind of [0, 255]) {
        const ground = lum(pane.rgb.map(v => v * pane.a + behind * (1 - pane.a)));
        out.push({ word: word.className, ratio: (Math.max(ink, ground) + .05) / (Math.min(ink, ground) + .05) });
      }
    }
    return out.length ? out.filter(x => x.ratio < 4.5) : ['nothing measured'];
  }, pseudo);
  await open(page, '/history');
  await toBar(page);
  expect(await worst('::before')).toEqual([]);
  await page.evaluate(() => { document.documentElement.dataset.act = 'night'; });
  await page.waitForTimeout(500);
  expect(await worst('::after')).toEqual([]);
  const seal = await page.locator('.sc-menu-begin').evaluate(e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
  expect(seal).toEqual(['rgb(18, 14, 11)', 'rgb(255, 247, 227)']);
});

test('the page is never wider than the window while the menu is on its way', async ({ page }, info) => {
  oneEach(info);
  await page.route(url => !here(url), r => r.abort());
  await page.route('**/menu-words.js*', () => {}); // The words never arrive.
  for (const [width, height] of info.project.name === 'phone' ? [[320, 568], [390, 664]] : [[1100, 800], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    for (const route of ['/saint-charbel-pilgrimage', '/', '/ru/', '/ar/']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.scs-trigger')).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${route} ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('the photographs are asked for when the menu is first opened', async ({ page }) => {
  const asked = [];
  page.on('request', r => { if (r.url().includes('/media/menu/')) asked.push(new URL(r.url()).pathname); });
  await open(page, '/');
  await page.waitForLoadState('load');
  await toBar(page, 2500);
  await page.waitForTimeout(500);
  expect(asked, 'not before').toEqual([]);
  await openMenu(page);
  await page.waitForTimeout(1200);
  const wide = await isWide(page), first = [...asked], doors = first.filter(path => /\/(library|angels)\.webp$/.test(path)); /* The library and the angel: tests/ways.spec.js. */
  expect(doors.length, 'the two doors').toBe(await page.locator('.sc-menu-door').evaluateAll(all => all.filter(a => a.getClientRects().length).length));
  expect(first.length - doors.length).toBe(ORDER.length);
  expect(first.every(path => doors.includes(path) || path.endsWith('-round.webp') !== wide), 'only the copies of this size').toBe(true);
  for (const path of first) expect(fs.statSync(`.${path}`).size, path).toBeLessThan(90_000);
  const shown = page.locator(wide ? '.sc-menu-tall' : '.sc-menu-face');
  expect(await shown.evaluateAll(all => all.length > 0 && all.every(i => i.complete && i.naturalWidth > 0 && i.alt === ''))).toBe(true);
  await closeMenu(page);
  await openMenu(page);
  await page.waitForTimeout(600);
  expect(asked.length, 'once').toBe(first.length);
});

test('on a computer the word that is pointed at is dark and shows its pages and its photograph', async ({ page }, info) => {
  test.skip(!['laptop', 'wide-desktop'].includes(info.project.name), 'needs a mouse');
  test.slow(); /* Two homepages with many looks each. */
  for (const route of ['/', '/ar/']) {
    await open(page, route);
    await openMenu(page);
    for (const key of ['travel', 'saints', 'news']) {
      const word = place(page, key);
      await word.hover();
      await expect(word).toHaveClass(/sc-menu-on/);
      await expect(page.locator('.sc-menu-on')).toHaveCount(1);
      await expect(page.locator('.sc-menu-view > img').last()).toHaveAttribute('src', new RegExp(key));
      await expect(page.locator('.sc-menu-way')).toHaveCount(1);
      const target = await page.locator('.sc-menu-way').getAttribute('href'), mine = await listOf(page, key).locator('a').or(word).evaluateAll(all => all.map(a => a.getAttribute('href')));
      expect(mine, 'the photograph leads to a page of its place').toContain(target);
    }
    /* The quiet words keep at least 3:1, the dark one 4.5:1. */
    await place(page, 'prayer').hover();
    await page.waitForTimeout(500);
    const ratio = await page.evaluate(() => {
      const lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
      const ground = [244, 233, 216]; // The darkest place of the page.
      return [...document.querySelectorAll('.links .sc-menu-place')].map(e => { const [r, g, b, a = 1] = getComputedStyle(e).color.match(/[\d.]+/g).map(Number), mix = [r, g, b].map((v, i) => v * a + ground[i] * (1 - a)); return { on: e.matches('.sc-menu-on'), ratio: (lum(ground) + .05) / (lum(mix) + .05) }; });
    });
    expect(ratio.filter(r => r.ratio < (r.on ? 4.5 : 3))).toEqual([]);
    /* A hand on its way to a page crosses other words. The list stays. */
    const from = await place(page, 'prayer').boundingBox(), link = page.locator('.nav-sub:visible a').nth(5), to = await link.boundingBox();
    const at = [from.x + from.width / 2, from.y + from.height / 2], goal = [to.x + to.width / 2, to.y + to.height / 2];
    await page.mouse.move(at[0], at[1] + 40, { steps: 5 });
    await page.mouse.move(...at, { steps: 8 });
    await expect(place(page, 'prayer')).toHaveClass(/sc-menu-on/);
    await page.waitForTimeout(300);
    /* This hand is played inside the page, in the page's own time. A busy machine delivers real moves up to half a second late, and a hand that rests on a word for so long means that word. */
    await page.evaluate(async ([at, goal]) => {
      const step = [0, 1].map(n => (goal[n] - at[n]) / 14);
      for (let i = 1; i <= 14; i++) {
        const clientX = at[0] + step[0] * i, clientY = at[1] + step[1] * i;
        document.elementFromPoint(clientX, clientY).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX, clientY, movementX: step[0], movementY: step[1] }));
        await new Promise(done => setTimeout(done, 12));
      }
    }, [at, goal]);
    await page.waitForTimeout(400);
    await expect(place(page, 'prayer'), route).toHaveClass(/sc-menu-on/);
    expect(await link.evaluate((e, [x, y]) => e.contains(document.elementFromPoint(x, y)), goal)).toBe(true);
    await place(page, 'travel').click();
    await expect(page, 'a word is a link to its page').toHaveURL(/travel$/);
  }
});

test('the keyboard walks through the places', async ({ page }) => {
  await open(page, '/history');
  await openMenu(page);
  const wide = await isWide(page);
  await place(page, 'prayer').focus();
  await page.keyboard.press('ArrowDown');
  await expect(place(page, 'miracles')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(place(page, 'store'), 'from the first to the last').toBeFocused();
  await place(page, 'saints').focus();
  if (!wide) {
    await page.keyboard.press('Space');
    await expect(place(page, 'saints')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Enter');
    await expect(place(page, 'saints')).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
  }
  await expect(place(page, 'saints')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('.nav-sub')), 'the pages come right after their word').toBe(true);
  await expect(page.locator('.sc-menu-sheet a:focus')).toBeInViewport();
});

test('a word that only opens its list never hides its own page', async ({ page }, info) => {
  oneEach(info);
  for (const route of ['/saint-charbel-prayers', '/ar/prayers', '/de/gebete']) { // Their lists lack the travel page.
    await open(page, route);
    await openMenu(page);
    const word = place(page, 'travel');
    await choose(page, word);
    const own = listOf(page, 'travel').locator('a').first();
    await expect(own).toHaveAttribute('href', await word.getAttribute('href'));
    await expect(own).toHaveText(await word.locator('.sc-menu-name').textContent());
    await own.click();
    await expect(page).toHaveURL(/\/travel$/);
  }
});

test('opening another list keeps the pressed word in sight', async ({ page }) => {
  await open(page, '/');
  test.skip(await isWide(page), 'on computers a list stands beside its word');
  await openMenu(page);
  await place(page, 'prayer').click(); // Eighteen prayers.
  for (const key of ['travel', 'music', 'encyclopedia', 'prayer']) {
    const word = place(page, key);
    await word.evaluate(e => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await press(page, `.links .sc-menu-place[href*="${key}"]`);
    await page.waitForTimeout(700);
    const [name, list, line, height] = [await word.boundingBox(), await page.locator('.nav-sub:visible').boundingBox(), await button(page).boundingBox(), page.viewportSize().height];
    expect(name.y, `${key} stays below the line`).toBeGreaterThan(line.y + line.height - 1);
    expect(name.y).toBeLessThan(height - 60);
    expect(list.height).toBeGreaterThan(40);
    expect(list.y + list.height <= height + 1 || name.y < line.y + line.height + 60, `as much of ${key} as fits is seen`).toBe(true);
  }
});

test('a turned phone keeps the open menu', async ({ page }, info) => {
  one(info, 'phone');
  await open(page, '/history');
  await toBar(page, 900);
  await openMenu(page);
  await place(page, 'miracles').click();
  const y = await page.evaluate(() => scrollY);
  for (const [width, height] of [[844, 390], [1180, 820], [390, 664]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    await expect(box(page)).toHaveAttribute('role', 'dialog');
    expect(await isWide(page), `${width} x ${height}`).toBe(width === 1180);
    await expect(place(page, 'miracles')).toHaveRole(width === 1180 ? 'link' : 'button');
    await expect(page.locator('.scs-trigger')).toBeVisible();
    await expect(button(page)).toBeInViewport();
    expect(await lineFaults(page)).toEqual([]);
    const focus = await page.evaluate(() => { const a = document.activeElement; return !!a.closest('.topbar > .nav') && a.getClientRects().length > 0; });
    expect(focus, 'the focus stays in the menu').toBe(true);
  }
  await closeMenu(page);
  await expect(button(page)).toBeFocused();
  expect(Math.abs(await page.evaluate(() => scrollY) - y), 'the same place of the page').toBeLessThan(400);
  expect(await page.evaluate(() => document.querySelector('main').inert)).toBe(false);
});

test('the back gesture of a phone closes the menu', async ({ page }, info) => {
  oneEach(info);
  await page.addInitScript(() => {
    if (!window.CloseWatcher) return;
    const Real = window.CloseWatcher;
    window.CloseWatcher = class extends Real { constructor(...all) { super(...all); window.lastWatcher = this; } };
  });
  await open(page, '/ar/novena');
  await openMenu(page);
  test.skip(!await page.evaluate(() => !!window.lastWatcher), 'this browser cannot tell');
  await page.evaluate(() => window.lastWatcher.requestClose());
  await expect(box(page)).not.toHaveAttribute('role', 'dialog');
  await openMenu(page);
});

test('nothing of the page lies under the sky or under the line', async ({ page }) => {
  const pressable = selector => page.locator(selector).first().evaluate(async e => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    await new Promise(done => setTimeout(done, 300));
    const r = e.getBoundingClientRect(), hits = [.1, .5, .9].map(y => document.elementFromPoint(r.x + r.width / 2, r.y + r.height * y));
    return hits.every(hit => hit === e || e.contains(hit));
  });
  await open(page, '/daily-prayer'); // A link stands between the line and the sky.
  expect(await pressable('nav.cta-row a')).toBe(true);
  await open(page, '/bekaa-tour');
  expect(await pressable('.travel-breadcrumb a[href="/travel"]')).toBe(true);
  await open(page, '/saint-of-the-day'); // A link stands after the footer.
  expect(await pressable('.footer ~ nav a')).toBe(true);
});

test('notes about the language never run into the words', async ({ page }, info) => {
  test.skip(['small-phone', 'tablet'].includes(info.project.name), 'one phone, two computers');
  for (const route of ['/hi/travel', '/de/', '/de/miracles/eucharistic/', '/fr/monastere-qozhaya', '/pl/']) {
    await open(page, route);
    await openMenu(page);
    const clashes = () => page.evaluate(() => {
      const sheet = document.querySelector('.sc-menu-sheet'), line = sheet.clientTop; // What scrolls ends below the line.
      const walk = document.createTreeWalker(document.querySelector('.topbar'), NodeFilter.SHOW_TEXT), range = document.createRange(), all = [];
      while (walk.nextNode()) {
        const e = walk.currentNode.parentElement;
        if (!walk.currentNode.data.trim() || e.closest('select,.sc-language-feedback,[inert]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        let hidden = false;
        for (let p = e; p && !p.matches('.topbar'); p = p.parentElement) if (getComputedStyle(p).clipPath !== 'none') hidden = true;
        if (hidden) continue;
        range.selectNodeContents(walk.currentNode);
        for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1 && (!sheet.contains(e) || r.top > line)) all.push({ text: walk.currentNode.data.trim(), node: walk.currentNode, left: r.left, right: r.right, top: r.top + r.height * .24, bottom: r.bottom - r.height * .24 });
      }
      return all.flatMap((a, i) => all.slice(i + 1).filter(b => a.node !== b.node && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(b => `${a.text} on ${b.text}`));
    });
    for (const key of ['prayer', 'miracles', 'encyclopedia', 'travel']) {
      await choose(page, place(page, key));
      await page.waitForTimeout(300);
      expect(await clashes(), `${route} ${key}`).toEqual([]);
    }
  }
});

test('the search is as bright as its page', async ({ page }, info) => {
  oneEach(info);
  const panel = async route => {
    await open(page, route);
    await page.waitForFunction(() => [...document.styleSheets].some(s => /vigil\.css/.test(s.href || '')));
    await openMenu(page);
    await page.locator('.scs-trigger').click();
    return page.locator('.scs-title, .scs-input').first().evaluate(e => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).reduce((s, v) => s + Number(v), 0) / 3);
  };
  expect(await panel('/history'), 'dark letters').toBeLessThan(80);
});

test('the helper of the language control can be read, also in the menu', async ({ page }, info) => {
  oneEach(info);
  await page.addInitScript(() => localStorage.setItem('sc_lang_pref', 'th'));
  await open(page, '/annaya-tour');
  const words = page.locator('#sc-language-status');
  const readable = async () => {
    await page.locator('#sc-language-select').focus();
    await expect(page.locator('.sc-language-feedback')).toHaveClass(/is-open/);
    await expect(words).not.toBeEmpty();
    const r = await words.boundingBox(), size = page.viewportSize();
    expect(r.width).toBeGreaterThan(150);
    expect(r.height).toBeGreaterThan(14);
    expect(r.y).toBeGreaterThan(0);
    expect(r.y + r.height).toBeLessThan(size.height);
    expect(r.x + r.width).toBeLessThanOrEqual(size.width);
    await page.locator('#sc-language-select').evaluate(e => e.blur());
  };
  await readable();
  await openMenu(page);
  await readable();
});

test('the one language control is pressed through its globe and changes the language', async ({ page }, info) => {
  oneEach(info);
  await open(page, '/history');
  const select = page.locator('#sc-language-select');
  expect(await page.evaluate(() => {
    const r = document.querySelector('.lang-switcher').getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return hit.id;
  }), 'the globe is the control itself').toBe('sc-language-select');
  await expect(select).toHaveAccessibleName(/.+/);
  await openMenu(page);
  await page.locator('.sc-menu-tongue').click();
  await expect(select, 'the name of the language leads to the same control').toBeFocused();
  await page.keyboard.press('Escape');
  await select.selectOption('ar');
  await expect(page).toHaveURL(/\/ar\//);
});

test('enlarged text on a small phone cuts nothing', async ({ page }, info) => {
  one(info, 'small-phone');
  test.setTimeout(60_000);
  for (const route of [...LANGUAGES.map(home), '/history']) {
    await open(page, route);
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    await page.waitForTimeout(400);
    const cut = () => page.evaluate(() => [...document.querySelectorAll('.brand,.sc-menu-short,.sc-menu-tile,.sc-menu-sheet > .scs-trigger,.links > a,.nav-parent,.nav-sub a,.sc-menu-tongue,.sc-install-app-btn')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map(e => e.textContent.trim()));
    expect([...await cut(), ...await lineFaults(page)], route).toEqual([]);
    await toBar(page, 6000);
    expect([...await cut(), ...await lineFaults(page)], `${route} bar`).toEqual([]);
    await openMenu(page);
    await place(page, 'prayer').click();
    expect(await cut(), `${route} menu`).toEqual([]);
  }
});

test('enlarged text on a computer gets the simple form', async ({ page }, info) => {
  one(info, 'laptop');
  await open(page, '/ru/');
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await expect.poll(() => isWide(page)).toBe(false);
  await openMenu(page);
  await expect(page.locator('.sc-menu-tile').first()).toBeVisible();
  expect(await lineFaults(page)).toEqual([]);
});

test('less movement is respected', async ({ page }, info) => {
  oneEach(info);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  await page.waitForLoadState('load');
  const moving = () => page.evaluate(() => document.getAnimations().filter(a => a.effect.target.closest('.topbar') && a.effect.getComputedTiming().duration > 1).map(a => `${a.animationName || a.transitionProperty} ${a.effect.target.className}`));
  await openMenu(page);
  expect(await moving()).toEqual([]);
  await choose(page, place(page, 'travel'));
  expect(await moving()).toEqual([]);
  await page.keyboard.press('Escape');
  expect(await moving()).toEqual([]);
  await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
  await frame(page);
  await page.evaluate(() => scrollBy({ top: -100, behavior: 'instant' }));
  await frame(page);
  expect(await moving()).toEqual([]);
});

test('forced colors: every part is seen on a ground of its own', async ({ page }, info) => {
  oneEach(info);
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page, '/history');
  await toBar(page);
  /* How much the page behind shines through the bar and the opened menu. */
  const through = area => page.evaluate(async clip => {
    const bar = document.querySelector('.topbar');
    const solid = (e, pseudo) => { const s = getComputedStyle(e, pseudo), alpha = s.backgroundColor.match(/[\d.]+/g).map(Number)[3] ?? 1; return s.opacity !== '0' && alpha > .75; };
    return clip === 'bar' ? ['::before', '::after'].some(p => solid(bar, p)) || solid(bar) || solid(bar.querySelector('.nav')) : solid(document.querySelector('.sc-menu-sheet'));
  }, area);
  expect(await through('bar'), 'the bar has a ground').toBe(true);
  expect(await page.locator('.sc-menu-begin').evaluate(e => getComputedStyle(e).borderTopWidth)).toBe('1px');
  await openMenu(page);
  await page.waitForTimeout(300);
  expect(await through('menu'), 'the menu has a ground').toBe(true);
  await place(page, 'travel').focus();
  expect(await place(page, 'travel').evaluate(e => getComputedStyle(e).outlineStyle), 'the focus is seen').not.toBe('none');
});

test('without the words of the menu, and without scripting, the header is complete', async ({ browser, baseURL }, info) => {
  oneEach(info);
  const size = info.project.use.viewport;
  /* Without the menu's words the plain links come back after four seconds. */
  const late = await browser.newContext({ baseURL, viewport: size, serviceWorkers: 'block' });
  await late.route(url => !here(url) || /menu-words/.test(url), r => r.abort());
  const plain = await late.newPage();
  for (const route of ['/history', '/mysteries/glorious-1']) {
    await plain.goto(route);
    await expect(plain.locator('.sc-menu-btn')).toHaveCount(0);
    for (const link of await plain.locator('.brand, .links > a, .nav-parent').all()) await expect(link).toBeVisible({ timeout: 6000 });
  }
  await late.close();
  /* Without scripting the header of today stays complete. */
  const none = await browser.newContext({ baseURL, viewport: size, javaScriptEnabled: false });
  await none.route(url => !here(url), r => r.abort());
  const old = await none.newPage();
  for (const route of ['/history', '/ar/', '/']) {
    await old.goto(route);
    for (const link of await old.locator('.brand, .links > a, .nav-parent').all()) await expect(link).toBeVisible();
    await expect(old.locator('.sc-menu-btn')).toHaveCount(0);
  }
  await none.close();
});

// With letters of 200 % the plain header is higher than a small phone. While it was sticky, no line of a prayer could be read.
test('without scripting the header goes with the page, and long names stay in the window with large letters', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own windows');
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, javaScriptEnabled: false }), page = await context.newPage();
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await context.route(url => /^\/([a-zA-Z-]+(\/[a-z-]*)?)?$/.test(url.pathname), async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace('</head>', '<style>html { font-size: 200% !important; }</style></head>') }); });
  for (const route of ['/', '/news', '/saint-charbel-prayer-for-healing', '/fr/prieres', '/pl/modlitwy', '/de/gebete', '/ar/prayers', '/store']) {
    await page.goto(route, { waitUntil: 'load' });
    const [outside, bottom] = await page.evaluate(() => {
      const bar = document.querySelector('.topbar'), over = [...bar.querySelectorAll('.links a, .links span')].filter(e => e.checkVisibility() && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(e => e.textContent.trim());
      document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.documentElement.scrollHeight / 2);
      return [over, bar.getBoundingClientRect().bottom];
    });
    expect(outside, route).toEqual([]);
    expect(bottom, route + ': the header covers what is read').toBeLessThanOrEqual(0);
  }
  await context.close();
});

test('the signs of Share stay in the window with large letters, five in a row where there is room', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the sheet of a phone');
  for (const [width, letters, columns] of [[320, 100, 5], [360, 100, 5], [390, 100, 5], [430, 100, 5], [320, 200, 4], [390, 200, 5]]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/saint-charbel-prayer-for-healing');
    await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` });
    await page.locator('.share-trigger').first().click();
    const signs = await page.locator('.share-menu:not([hidden]) .share-grid .share-btn').evaluateAll(all => all.map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [Math.round(r.left), Math.round(r.right), Math.round(r.top)]));
    expect(signs.length).toBeGreaterThan(5);
    expect(new Set(signs.map(s => s[0])).size, `${width} px, ${letters} %`).toBe(columns);
    expect(Math.max(...signs.map(s => s[1])), `${width} px, ${letters} %`).toBeLessThanOrEqual(width);
  }
});

// iOS 16 (the last system of iPhone 8 and X) and Chrome before 120 know nested styles, but not the media feature `scripting`, on which all styles of the menu depend.
// One page style that sets --sc-ink without asking for it, and nav.js builds a menu there that nothing dresses: 2000 px of open menu over a prayer.
test('a browser that cannot tell whether scripting is on keeps the plain header on every kind of page', async ({ browser, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'phone and laptop cover it');
  test.setTimeout(120_000);
  const old = await browser.newContext({ baseURL, viewport: info.project.use.viewport, serviceWorkers: 'block' });
  await old.route(url => !here(url), r => r.abort());
  await old.route(/\.css(\?|$)/, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace(/\(\s*scripting\s*(:[^)]*)?\)/g, '(not-known)') }); });
  await old.addInitScript(() => { const real = window.matchMedia; window.matchMedia = q => real.call(window, String(q).replace(/\(\s*scripting\s*(:[^)]*)?\)/g, '(not-known)')); });
  const page = await old.newPage();
  for (const route of ['/', '/ar/', '/saint-charbel-prayer-for-healing', '/saint-charbel-novena-day-9', '/litany-of-saint-charbel', '/ar/rosary', '/prayer-library', '/saints', '/history', '/news', '/travel', '/store', '/art', '/stories', '/gallery', '/angel-prayers', '/th/angel-prayers']) {
    await page.goto(route, { waitUntil: 'load' });
    await page.waitForTimeout(250);
    await expect(page.locator('.sc-menu-btn'), route).toHaveCount(0);
    if (route === '/prayer-library') {
      await expect(page.locator('.pv-cave:visible')).toHaveCount(12);
      await expect(page.locator('.pv-invitation')).toBeVisible();
      await expect(page.locator('.pv-verse')).toBeHidden();
    }
    const { high, links } = await page.locator('.topbar').evaluate(e => ({ high: e.getBoundingClientRect().height, links: [...e.querySelectorAll('.links > a, .nav-parent')].filter(a => a.checkVisibility()).length }));
    expect(high, route + ': the header').toBeLessThan(230);
    expect(links, route + ': its links').toBeGreaterThan(4);
  }
  await old.close();
});

test('on paper the header is only the name of the site, and the words of the menu keep their order for the screen', async ({ page }) => {
  await open(page, '/saint-charbel-prayers');
  const file = fs.readFileSync('saint-charbel-prayers.html', 'utf8').match(/<nav[^>]*class="links"[\s\S]*?<\/nav>/)[0];
  const words = [...file.matchAll(/<a[^>]*\bnav-parent\b[^>]*>/g)].map(m => m[0].match(/href="([^"]+)"/)[1]);
  expect(words.length).toBeGreaterThan(4);
  const paper = async why => {
    await page.emulateMedia({ media: 'print' });
    for (const part of ['.sc-menu-btn', '.sc-menu-begin', '.sc-menu-tiles', '.sc-menu-view', '.sc-menu-tongue', '.sc-menu-short']) await expect(page.locator(part), why).toBeHidden();
    for (const face of await page.locator('.sc-menu-face').all()) await expect(face).toBeHidden();
    expect(await page.locator('.topbar').evaluate(e => e.getBoundingClientRect().height), why).toBeLessThan(260);
    expect(await page.locator('.nav-parent').evaluateAll(all => all.map(a => a.getAttribute('href'))), why).toEqual(words);
    /* Nobody can press a word on paper, and on a phone the menu filled the first sheet. */
    await expect(page.locator('.topbar .brand'), why).toBeVisible();
    for (const word of await page.locator('.nav-parent').all()) await expect(word).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
  };
  await paper('fresh');
  await openMenu(page);
  await closeMenu(page);
  await page.waitForTimeout(400);
  await paper('after the menu was open');
});

test('movement of the menu is short and stays in the menu', async ({ page }) => {
  await open(page, '/history');
  await page.waitForFunction(() => [...document.styleSheets].some(s => /vigil\.css/.test(s.href || '')));
  await page.waitForTimeout(300);
  const outside = () => page.evaluate(() => document.getAnimations().filter(a => !a.effect.target.closest('.topbar')).length);
  /* The photograph alone rises a little slower, soft as it is meant to be. */
  const moves = () => page.evaluate(() => document.getAnimations().filter(a => a.effect.target.closest('.topbar') && a.effect.getComputedTiming().endTime > (a.effect.target.matches('.sc-menu-tall,.sc-menu-way') ? 400 : 260) && Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => `${a.effect.target.className} ${a.transitionProperty || a.animationName} ${a.effect.getComputedTiming().endTime}`));
  const rest = await outside();
  await press(page, '.sc-menu-btn');
  expect(await moves(), 'opening').toEqual([]);
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  expect(await moves(), 'closing').toEqual([]);
  expect(await outside(), 'nothing of the page moves').toBeLessThanOrEqual(rest);
});

test('the line, the bar and the menu pass the accessibility rules', async ({ page }, info) => {
  oneEach(info);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/history', '/ar/travel', '/mysteries/glorious-1', '/miracles/eucharistic/lanciano']) {
    await open(page, route);
    const rules = async where => expect((await new AxeBuilder({ page }).include('.topbar').analyze()).violations.map(v => `${v.id}: ${v.nodes[0].target}`), `${route} ${where}`).toEqual([]);
    await rules('line');
    await toBar(page);
    await rules('bar');
    await openMenu(page);
    await choose(page, place(page, 'miracles'));
    await rules('menu');
  }
});

test('the list of pages with their own header is complete', () => {
  // The same words decide in styles.css. A new page family with its own look is added in both places.
  const css = fs.readFileSync('styles.css', 'utf8');
  for (const name of OWN_LOOK.source.split('|')) expect(css.split('/* menu:start */')[1]).toContain('.' + name);
});

for (const address of ['/', '/ar/', '/saint-charbel-prayers', '/travel', '/store']) test(`${address}: menu and scenes wait for styles that arrive after the scripts, as they do in Safari`, async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');
  await page.addInitScript(() => {
    window.first = {}; /* What the page looked like when the menu and the scenes began. */
    new MutationObserver(() => {
      const styled = Boolean(getComputedStyle(document.querySelector('.topbar')).getPropertyValue('--sc-ink')), names = document.documentElement.classList;
      if (names.contains('sc-menu')) window.first.menu ??= styled;
      if (names.contains('sc-vigil')) window.first.scenes ??= styled;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  /* Chrome holds the scripts back until the styles of the page have come, but not for a style sheet that a script has put in. */
  await page.route('**/*', async r => {
    if (r.request().resourceType() !== 'document' || r.request().frame() !== page.mainFrame()) return r.fallback();
    const answer = await r.fetch();
    await r.fulfill({ response: answer, body: (await answer.text()).replace(/<link[^>]*rel="stylesheet"[^>]*>/g, tag => `<script>document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(tag)})</script>`) });
  });
  await page.route(/\/(styles|home)\.css/, async r => { await new Promise(done => setTimeout(done, 900)); await r.fallback(); });
  await page.goto(address);
  const late = await page.evaluate(() => { const end = name => performance.getEntriesByType('resource').find(e => name.test(e.name)).responseEnd; return end(/\/(styles|home)\.css/) - end(/\/nav\.js/); });
  expect(late, 'the styles must come after the script, or this proves nothing').toBeGreaterThan(0);
  await expect(page.locator('.sc-menu-btn')).toBeVisible();
  if (address !== '/store') await expect(page.locator('html')).toHaveClass(/sc-vigil/);
  expect(await page.evaluate(() => window.first)).toEqual(address === '/store' ? { menu: true } : { menu: true, scenes: true });
  await page.locator('.sc-menu-btn').click();
  await expect(page.locator('.sc-menu-btn')).toHaveAttribute('aria-expanded', 'true');
});

for (const [file, scenes] of [['search.css', true], ['vigil.css', false]]) test(`a ${file} that never answers does not keep the menu away`, async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');
  await page.route(`**/${file}*`, () => {}); /* Asked for, and no answer. */
  for (const address of ['/', '/saint-charbel-prayers']) {
    await page.goto(address, { waitUntil: 'commit' });
    await expect(page.locator('.sc-menu-btn'), address).toBeVisible();
    if (scenes) await expect(page.locator('html'), address).toHaveClass(/sc-vigil/);
    else await expect(page.locator('html'), address).not.toHaveClass(/sc-vigil/);
    if (!scenes) await expect(page.locator('.scs-trigger'), `${address}: the search waits for the scenes, but not for ever`).toBeAttached({ timeout: 20000 });
  }
});

test('the search asks for its styles only when the scenes have theirs in use', async ({ page }) => {
  /* Safari uses no style sheet that has just come while another one is on the way. So the search held the scenes back, and after a reload the reader saw another place for longer. */
  await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = (f, ...rest) => f.name === 'ask' ? 0 : real(f, ...rest); /* Not the way out for scenes that never come. */
    new MutationObserver(() => { if (document.querySelector('link[href^="/search.css"]')) window.scenes ??= Boolean(getComputedStyle(document.documentElement).getPropertyValue('--vg-look')); }).observe(document, { childList: true, subtree: true });
  });
  await page.route('**/vigil.css*', async r => { await new Promise(done => setTimeout(done, 900)); await r.fallback(); });
  await page.goto('/');
  await expect(page.locator('.scs-trigger')).toBeAttached({ timeout: 20000 });
  expect(await page.evaluate(() => window.scenes)).toBe(true);
});

test('the scenes begin only when their styles are in use, also when the page has long been loaded', async ({ page }) => {
  /* Safari says that vigil.css has come, but does not use it while another style sheet is on the way. Here the mark is missing until later. */
  await page.route('**/vigil.css*', async r => { const answer = await r.fetch(); await r.fulfill({ response: answer, body: (await answer.text()).replace('--vg-look', '--vg-not-yet') }); });
  await page.goto('/');
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => [document.readyState, document.documentElement.classList.contains('sc-vigil'), document.querySelectorAll('canvas').length])).toEqual(['complete', false, 0]);
  await page.evaluate(() => document.documentElement.style.setProperty('--vg-look', '1'));
  await expect(page.locator('html')).toHaveClass(/sc-vigil/);
});

test('on paper the header stays at the top of the first sheet, wherever the reader stopped', async ({ page }) => {
  /* It floats back when a reader scrolls up, and on paper it then lay on the first words of a prayer. */
  await open(page, '/saint-charbel-prayer-for-healing');
  const start = async () => { await page.emulateMedia({ media: 'print' }); const top = await page.locator('.topbar').evaluate(bar => [getComputedStyle(bar).position, Math.round(bar.getBoundingClientRect().top + scrollY)]); await page.emulateMedia({ media: null }); return top; };
  const fresh = await start(); expect(fresh[0]).toBe('static');
  await page.evaluate(() => scrollTo(0, 1500)); await frame(page); await page.evaluate(() => scrollTo(0, 1100)); await frame(page);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(900); expect(await start()).toEqual(fresh);
});

test('translation before the menu words arrive keeps the page controls', async ({ page }) => {
  await page.route('**/menu-words.js*', async route => {
    await page.evaluate(() => { document.documentElement.lang = 'ja'; });
    await route.continue();
  });
  await page.goto('/art');
  await expect(button(page)).toBeVisible();
  await expect(page.locator('.sc-motion')).toBeVisible();
  await expect(page.locator('#sc-language-select')).toHaveCount(1);
});
