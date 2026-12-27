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
