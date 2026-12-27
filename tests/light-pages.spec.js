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
