const { test, expect } = require('@playwright/test');

// The last pages that still wore the dark look: they open in the light of the site, and the menu bar has dark ink on it.
const ink = 'rgb(35, 29, 22)', ivory = 'rgb(243, 237, 227)';

for (const route of ['/annaya-tour', '/de/annaya-tour', '/ru/annaya-tour', '/zh-Hans/annaya-tour']) {
  test(`${route} opens in the light, its photographs stay large`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('html')).toHaveClass(/sc-menu-day/);
    await expect(page.locator('body')).toHaveCSS('background-color', ivory);
    await expect(page.locator('h1')).toHaveCSS('color', ink);
    await expect(page.locator('.tour-stop')).toHaveCount(5);
    const stop = await page.locator('.tour-stop').first().evaluate(e => ({ wide: Math.round(e.getBoundingClientRect().width), window: document.documentElement.clientWidth, words: getComputedStyle(e.querySelector('h2')).color }));
    expect(stop.wide).toBe(stop.window);
    expect(stop.words).toBe('rgb(255, 255, 255)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(stop.window);
  });
}

for (const route of ['/annaya-tour', '/ru/annaya-tour']) {
  test(`${route}: the way in leads to a photograph, and on a phone no words lie over one`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(route);
    await page.locator('a.btn[href="#stop1"]').click();
    await expect.poll(async () => Math.round((await page.locator('.tour-stop > img').first().boundingBox()).y)).toBeLessThan(160);
    await page.waitForTimeout(300);
    const { width, height } = page.viewportSize();
    const stops = await page.locator('.tour-stop').evaluateAll(all => all.map(e => { const box = s => { const r = e.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height, width: r.width }; }; return { photo: box('img'), words: box('.tour-copy') }; }));
    expect(stops[0].photo.top, 'the photograph begins in the window').toBeGreaterThan(-20);
    expect(stops[0].words.top, 'and its words follow in the same window').toBeLessThan(height);
    if (width <= 820) for (const { photo, words } of stops) {
      expect(words.top).toBeGreaterThanOrEqual(photo.bottom - 1);
      expect(photo.width / photo.height, 'the shape of the photograph').toBeGreaterThan(1.4);
    }
  });
}

test('without their own style file the guides and film pages stay light and readable', async ({ page }) => {
  await page.route('**/guides.css*', r => r.abort());
  for (const route of ['/en/rosary', '/de/charbel-film-premiere']) {
    await page.goto(route);
    await expect(page.locator('html')).toHaveClass(/sc-menu-day/);
    await expect(page.locator('body')).toHaveCSS('background-color', ivory);
    await expect(page.locator('main p').first()).not.toHaveCSS('color', ivory);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('the small links of the guides are dark enough for the light page', async ({ page }) => {
  for (const route of ['/en/novena', '/ar/rosary-guide', '/th/charbel-film-premiere']) {
    await page.goto(route);
    await expect(page.locator('main .back'), route).toHaveCSS('color', 'rgb(71, 51, 37)');
    await expect(page.locator('a[href="#install-app"]'), route).toHaveCSS('color', 'rgb(112, 84, 39)');
  }
  await page.goto('/en/novena');
  await expect(page.locator('.guide-picture figcaption'), 'the page says that it is not the novena of the monastery').not.toContainText('this page follows');
});

test('an address that leads nowhere gets a page in the light, with ways to go on', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.locator('h1')).toHaveCSS('color', ink);
  await expect(page.locator('main img')).toHaveJSProperty('complete', true);
  expect(await page.locator('main img').evaluate(e => e.naturalWidth)).toBeGreaterThan(0);
  for (const link of await page.locator('a').all()) expect((await link.boundingBox()).height, await link.textContent()).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.locator('.ways a').first().click();
  await expect(page).toHaveURL(/\/prayer-library$/);
});

for (const route of ['/en/rosary', '/ar/rosary-guide', '/es/fiesta', '/en/biography', '/en/annaya']) {
  test(`${route} opens in the light with its picture, and the title in the first window`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('html')).toHaveClass(/sc-menu-day/);
    await expect(page.locator('body')).toHaveCSS('background-color', ivory);
    await expect(page.locator('h1')).toHaveCSS('color', ink);
    const { picture, title, words, contents, window } = await page.evaluate(() => {
      const box = e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
      const text = document.createRange(); text.selectNodeContents(document.querySelector('h1')); const intro = document.createRange(); intro.selectNodeContents(document.querySelector('.intro'));
      return { picture: box(document.querySelector('.guide-picture')), title: box(text), words: box(intro), contents: box(document.querySelector('.contents')), window: { width: document.documentElement.clientWidth, height: innerHeight } };
    });
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    for (const [name, box] of Object.entries({ title, words, contents })) expect(apart(picture, box), `the picture lies on the ${name}`).toBe(true);
    if (window.height > 600) expect(title.top).toBeLessThan(window.height - 60);
    // On a phone the picture is a band: the title must not start far down the first window.
    if (window.width <= 430 && window.height > 600) expect(title.top).toBeLessThan(window.height * 0.7);
    expect(await page.locator('.guide-picture img').evaluate(e => e.naturalWidth)).toBeGreaterThan(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(window.width);
  });
}

for (const route of ['/charbel-film-premiere', '/ar/charbel-film-premiere', '/de/charbel-film-premiere', '/th/charbel-film-premiere']) {
  test(`${route} has the menu of the site and stands in the light`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('html')).toHaveClass(/sc-menu-day/);
    await expect(page.locator('body')).toHaveCSS('background-color', ivory);
    await expect(page.locator('h1')).toHaveCSS('color', ink);
    await expect(page.locator('header.topbar')).toHaveCount(1);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
    await expect(page.locator('nav.film-locale-switcher')).toBeHidden();
    await page.locator('.sc-menu-btn').first().click();
    await expect(page.locator('.sc-menu-place').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

// The border alone changed by a shade: nobody could tell where the keyboard stood.
for (const [route, field] of [['/rosary-prayer-coach', '#coach-time'], ['/rosary-visual-guide', 'a.mystery-link'], ['/prayer-library', '#prayer-finder-q'], ['/submit-testimony', '.testimony-form textarea']]) {
  test(`the keyboard's place is seen on ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.keyboard.press('Tab');
    await page.locator(field).first().focus();
    await expect(page.locator(field).first()).toHaveCSS('outline-style', 'solid');
  });
}

for (const [route, width, letters] of [['/saint-charbel-quotes', 320, 100], ['/visit-annaya', 390, 200], ['/submit-testimony', 390, 200]]) {
  test(`${route} keeps to a window of ${width} with letters of ${letters} %`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()); // The check for robots has a width of its own.
    await page.goto(route);
    await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

// The domain now appears in the notice introductions. Check those lines as well as the headings.
for (const [route, word, selector = 'main h1'] of [
  ['/fr/toussaint', 'Commémoration'],
  ['/pl/saint-charbel-medal', 'błogosławieństwo'],
  ['/de/biografie', 'Charbel'],
  ['/terms-of-service', 'website'],
  ['/terms-of-service', 'marsharbel.com', 'main .hero > p'],
  ['/privacy-policy', 'Privacy'],
  ['/privacy-policy', 'marsharbel.com', 'main .hero > p'],
  ['/accessibility', 'Accessibility'],
]) {
  test(`the ${selector === 'main h1' ? 'headline' : 'introduction'} of ${route} keeps "${word}" in one piece and off the picture`, async ({ page }) => {
    await page.goto(route);
    const copy = page.locator(selector);
    await expect(copy).toContainText(word);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [360, 390, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => copy.evaluate((h, word) => {
        const text = [...h.childNodes].find(n => n.data?.includes(word)), range = document.createRange();
        if (!text) return { missing: word };
        range.setStart(text, text.data.indexOf(word)); range.setEnd(text, text.data.indexOf(word) + word.length);
        const boxes = [...range.getClientRects()].filter(r => r.width > 1), lines = new Set(boxes.map(r => Math.round(r.top / 20))).size;
        range.selectNodeContents(h); const all = range.getBoundingClientRect(), picture = document.querySelector('.hero > .hero-figure img')?.getBoundingClientRect();
        const apart = !picture || all.right <= picture.left || all.bottom <= picture.top;
        return { lines, apart, inside: all.right <= document.documentElement.clientWidth };
      }, word), `at ${width} px`).toEqual({ lines: 1, apart: true, inside: true });
    }
  });
}

test('a photograph that comes late moves nothing below it', async ({ page, browserName }, info) => {
  test.skip(info.project.name !== 'phone' || browserName !== 'chromium', 'one phone; only Chromium counts what moves');
  await page.addInitScript(() => { window.moved = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.moved += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/*', async r => { if (new URL(r.request().url()).hostname !== '127.0.0.1' && new URL(r.request().url()).hostname !== 'localhost') return r.abort(); if (r.request().resourceType() === 'image') await new Promise(go => setTimeout(go, 500)); return r.continue(); });
  // Padre Pio's page moved by 0.30, the Saint of the Day by 0.22: the photograph had no place before it came.
  for (const route of ['/saint-of-the-day', '/it/saint-of-the-day', '/st-rafqa', '/st-padre-pio', '/st-spyridon']) {
    await page.goto(route); await expect.poll(() => page.locator('.hero-figure img').first().evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true); await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.moved), route).toBeLessThan(.02);
  }
});

test('a prayer on paper is black on white, begins on the first sheet and has no menu', async ({ page }) => {
  for (const route of ['/saint-charbel-prayer-for-healing', '/saint-charbel-novena-day-9', '/saints', '/ar/novena']) {
    await page.goto(route); await expect(page.locator('html')).toHaveClass(/sc-menu/); await page.emulateMedia({ media: 'print' });
    const seen = await page.evaluate(() => { const hero = document.querySelector('main > .hero'), look = e => getComputedStyle(e); return { h1: look(hero.querySelector('h1')).color, words: look(hero.querySelector('p')).color, paper: [document.documentElement, document.body, hero].map(e => look(e).backgroundImage + look(e).backgroundColor), scene: ['::before', '::after'].map(k => getComputedStyle(hero, k).display), menu: [...document.querySelectorAll('.topbar a, .topbar button, .topbar select')].filter(e => e.checkVisibility() && !e.closest('.brand')).length, whole: look(hero).overflow + ' ' + look(hero).display }; });
    expect(seen, route).toEqual({ h1: 'rgb(0, 0, 0)', words: 'rgb(0, 0, 0)', paper: Array(3).fill('nonergba(0, 0, 0, 0)'), scene: ['none', 'none'], menu: 0, whole: 'visible block' });
    await page.emulateMedia({ media: null });
  }
});

test('the first story of the news keeps every word on a small phone with letters twice as large', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'sets its own window'); await page.setViewportSize({ width: 320, height: 568 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/news'); await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  expect(await page.locator('.news-lead').evaluate(card => { const edge = card.getBoundingClientRect(); return [...card.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > edge.right + 1).length; })).toBe(0);
});
