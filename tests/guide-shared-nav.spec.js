const {test, expect} = require('@playwright/test');

const routes = [
  '/ar/rosary-guide',
  '/de/rosenkranz',
  '/en/rosary',
  '/en/novena',
  '/en/annaya',
  '/es/rosario',
  '/fr/chapelet',
  '/pt/festa',
];

for (const route of routes) {
  test(`${route} shows the shared header and one language selector`, async ({page}) => {
    await page.goto(route);
    await expect(page.locator('header.topbar')).toHaveCount(1);
    await expect(page.locator('header.topbar nav.links')).toHaveCount(1);
    await expect(page.locator('#sc-language-select')).toHaveCount(1);
    await expect(page.locator('#sc-language-select')).toBeVisible();
    await expect(page.locator('nav.locale-nav')).toHaveCount(1);
    await expect(page.locator('nav.locale-nav')).toBeHidden();
    await expect(page.locator('.sc-menu-btn')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test('Arabic rosary guide menu and language switch stay in Arabic chrome', async ({page}) => {
  await page.goto('/ar/rosary-guide');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('header.topbar nav.links')).toHaveAttribute('aria-label', 'القائمة الرئيسية');
  await page.locator('.sc-menu-btn').click();
  await expect(page.locator('.sc-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.selectOption('#sc-language-select', 'de');
  await expect(page).toHaveURL(/\/de\/rosenkranz$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('header.topbar')).toHaveCount(1);
  await expect(page.locator('#sc-language-select')).toHaveCount(1);
});

test('standalone guide language links remain usable without JavaScript', async ({browser, baseURL}, testInfo) => {
  const context = await browser.newContext({...testInfo.project.use, javaScriptEnabled: false, baseURL});
  try {
    const page = await context.newPage();
    await page.goto('/ar/rosary-guide');
    const fallback = page.locator('header nav.locale-nav');
    await expect(fallback).toBeVisible();
    await expect(fallback.locator('a[hreflang="de"]')).toHaveAttribute('href', /\/de\/rosenkranz$/);
    await expect(page.locator('header.topbar nav.links a').first()).toBeVisible();
  } finally {
    await context.close();
  }
});
