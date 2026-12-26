// The order of the homepage of December 25, 2026: two buttons first, then him, and a library that is folded.
const { test, expect } = require('@playwright/test');

const LANGS = ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans'];
const home = lang => (lang ? `/${lang}/` : '/');

test.beforeEach(async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
});

test('title and both buttons stand on the first screen in every language', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  test.setTimeout(120_000);
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    for (const lang of LANGS) {
      await page.goto(home(lang), { waitUntil: 'load' });
      await page.waitForTimeout(150);
      const links = page.locator('.home-hero-v2 .cinematic-content a');
      await expect(links).toHaveCount(2);
      for (const box of [await page.locator('h1').boundingBox(), await links.nth(0).boundingBox(), await links.nth(1).boundingBox()]) {
        expect(box.y + box.height, `${lang || 'en'} ${width}`).toBeLessThanOrEqual(height);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${lang || 'en'} ${width}`).toBeLessThanOrEqual(width);
    }
  }
});

test('the gold button opens the prayer of the first day, the quiet one a prayer for someone in need', async ({ page }) => {
  for (const [lang, day, need] of [['', '#day-1', '#find-a-prayer'], ['de', '#day-1', '#prayer-in-need'], ['ru', '#day-1', '#prayer-in-need']]) {
    for (const [index, anchor] of [day, need].entries()) {
      await page.goto(home(lang));
      await page.locator('.home-hero-v2 .cinematic-content a').nth(index).click();
      await page.waitForURL(url => url.hash === anchor);
      await expect(page.locator(anchor)).toBeInViewport();
    }
  }
});

test('a link to something inside a fold opens the fold', async ({ page }) => {
  await page.goto('/#questions');
  await expect(page.locator('#questions')).toHaveJSProperty('open', true);
  await expect(page.locator('#key-facts')).toHaveJSProperty('open', false);
  await page.goto('/ar/#monthly-prayer-heading');
  await expect(page.locator('.monthly-prayer-guide')).toHaveJSProperty('open', true);
  await expect(page.locator('#monthly-prayer-heading')).toBeInViewport();
  await page.evaluate(() => { location.hash = '#life-in-brief'; });
  await expect(page.locator('#life-in-brief')).toHaveJSProperty('open', true);
});

test('a Letter goes on in the form of its own language', async ({ page }) => {
  for (const [lang, form] of [['', '/submit-testimony'], ['ar', '/ar/submit-testimony'], ['de', '/submit-testimony']]) {
    await page.goto(home(lang));
    // Where the next page is English, the button says so before anyone presses it.
    await expect(page.locator('#home-letter-form button .enc-language')).toHaveCount(lang && form === '/submit-testimony' ? 1 : 0);
    await page.locator('#home-letter-draft').fill('A short letter');
    await page.locator('#home-letter-form button').click();
    await page.waitForURL(url => url.pathname === form);
    await expect(page.locator('textarea[name="story"]')).toHaveValue('A short letter');
  }
});

test('the library opens the page of the reader\'s own language', async ({ page }) => {
  for (const [lang, route] of [['fr', '/fr/22-du-mois'], ['de', '/de/bekaa-kafra'], ['ar', '/ar/saint-charbel-prayer-for-healing']]) {
    await page.goto(home(lang));
    const card = page.locator('#library .doors-card').filter({ has: page.locator(`a[href="${route}"]`) });
    await card.locator('summary').click();
    await card.locator(`a[href="${route}"]`).click();
    await page.waitForURL(url => url.pathname === route);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  }
});

test('the next gathering has its date as the language writes it', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00'));
  for (const [lang, date] of [['', 'January 21 & 22.'], ['fr', 'les 21 et 22 janvier.'], ['es', '21 y 22 de enero.'], ['pl', '21 i 22 stycznia.'], ['ru', '21 и 22 января.'], ['zh-Hans', '1月21日和22日。']]) {
    await page.goto(home(lang));
    await expect(page.locator('[data-prayer-timing]')).toContainText(date);
  }
});

test('the two great pictures reach both edges', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  for (const lang of ['', 'ar']) {
    for (const width of [390, 1024, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(home(lang));
      for (const part of ['.home-hero-v2', '.home-travel']) {
        const box = await page.locator(part).boundingBox();
        expect([Math.round(box.x), Math.round(box.width)], `${lang || 'en'} ${width} ${part}`).toEqual([0, width]);
      }
    }
  }
});

test('folded words are in the page without a script, and a tap opens them', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL);
  for (const [fold, inside] of [['#key-facts', 'li'], ['#library .doors-card', '.doors-links a'], ['.home-news-older', '.home-news-row']]) {
    const first = page.locator(fold).first();
    await expect(first.locator(inside).first()).toBeHidden();
    await first.locator('summary').first().click();
    await expect(first.locator(inside).first()).toBeVisible();
  }
  await expect(page.locator('.home-independent')).toBeVisible();
  await context.close();
});

test('the saint of the day stands in the part of today, beside the rosary', async ({ page }) => {
  const date = Object.keys(require('../locales/saint-of-day.json').entries).sort()[0];
  await page.clock.setFixedTime(new Date(`${date}T12:00:00-04:00`));
  await page.goto('/');
  await expect(page.locator('#today > #saint-of-the-day')).toBeVisible();
  await expect(page.locator('#today > .promo-card')).toBeVisible();
  // Texts of a day that stay English on the Arabic page run from left to right. The heading and the label under them are Arabic.
  await page.goto('/ar/');
  await expect(page.locator('#today > #saint-of-the-day')).toBeVisible();
  const parts = await page.locator('#today > #saint-of-the-day').locator('h2, [lang="en"], [data-saint-review]').evaluateAll(all => all.map(e => [e.lang === 'en', getComputedStyle(e).direction, e.dataset.saintReview, e.textContent]));
  for (const [english, way, label, words] of parts) {
    expect(way, words).toBe(english ? 'ltr' : 'rtl');
    if (label) expect(words).toBe(require('../locales/ar/saint-review-labels.json')[label]);
  }
});
