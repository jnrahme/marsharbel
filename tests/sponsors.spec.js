const { test, expect } = require('@playwright/test');
const { sponsorRoutes, locales, site } = require('../locales/registry.json');

test.beforeEach(async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the sponsor banner and footer have separate destinations', async ({ page, browserName }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const banner = page.locator('.sponsor-banner');
  await banner.scrollIntoViewIfNeeded();
  const destination = banner.locator('.sponsor-destination');
  const { copy } = require('../locales/en/sponsors-copy.json');
  await expect(destination.locator('.sponsor-symbol')).toHaveAttribute('src', '/media/sponsors/aiswarm-ball.webp');
  await expect(destination.locator('.sponsor-summary')).toHaveText(copy['aiswarm.summary']);
  await expect(destination.locator('.sponsor-visit')).toHaveText(copy['aiswarm.visit']);
  await expect(destination).toHaveAttribute('rel', 'sponsored noopener');
  await expect(destination).toHaveAttribute('href', 'https://aiswarm.cloud/');
  expect(await banner.evaluate(node => {
    const box = node.getBoundingClientRect();
    return document.elementFromPoint(box.left + 12, box.top + 12).closest('a')?.href;
  })).toBe('https://aiswarm.cloud/');
  await expect(page.locator('footer .sponsor-line a')).toHaveAttribute('href', sponsorRoutes.en);
  await destination.focus();
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(banner.locator('.sponsor-about')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/sponsors$/);
  await expect(page.locator('.sponsor-note a').first()).toHaveAttribute('rel', 'sponsored noopener');
  await expect(page.locator('#sc-language-select')).toHaveCount(1);
  await page.selectOption('#sc-language-select', 'ar');
  await expect(page).toHaveURL(/\/ar\/sponsors$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.selectOption('#sc-language-select', 'en');
  await expect(page).toHaveURL(url => url.pathname === sponsorRoutes.en);
});

test('sponsor links stay inside the card and wrap at twice the text size', async ({ page }, info) => {
  test.skip(info.project.name !== 'small-phone');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ['en', 'ar']) {
    await page.goto(locales[lang].home, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const banner = page.locator('.sponsor-banner');
    await banner.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    expect(await banner.evaluate(el => {
      const card = el.getBoundingClientRect();
      return [...el.querySelectorAll('.sponsor-visit, .sponsor-about')].every(link => {
        const box = link.getBoundingClientRect();
        return box.width > 0 && box.left >= card.left && box.right <= card.right &&
          link.scrollWidth <= link.clientWidth + 1;
      });
    }), lang).toBe(true);
    await banner.locator('.sponsor-about').click();
    await expect(page).toHaveURL(url => url.pathname === sponsorRoutes[lang]);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const link = page.locator('.sponsor-note a');
    await expect(link).toBeVisible();
    expect(await link.evaluate(a => {
      const style = getComputedStyle(a);
      return parseFloat(style.lineHeight) / parseFloat(style.fontSize);
    }), lang).toBeGreaterThanOrEqual(1.4);
  }
});

test.describe('language links without scripting', () => {
  test.use({ javaScriptEnabled: false });

  test('the sponsor page remains accessible in both directions', async ({ page }) => {
    await page.goto(locales.ar.home, { waitUntil: 'domcontentloaded' });
    await page.locator('.sponsor-about').click();
    await expect(page).toHaveURL(url => url.pathname === sponsorRoutes.ar);
    const links = page.locator('nav.locale-nav a');
    await expect(links).toHaveCount(Object.keys(sponsorRoutes).length);
    await expect(page.locator('.sponsor-note a')).toHaveAttribute('href', 'https://aiswarm.cloud/');
    for (const [lang, route] of Object.entries(sponsorRoutes)) {
      await expect(page.locator(`nav.locale-nav a[hreflang="${lang}"]`)).toHaveAttribute('href', site + route);
    }
    await expect(page.locator('.sponsor-photo')).toBeVisible();
    await page.locator('a.back').click();
    await expect(page).toHaveURL(url => url.pathname === locales.ar.home);
  });
});

test('the shared footer credits the sponsor outside readers and the novena', async ({ page }) => {
  for (const [route, count] of [['/history', 1], ['/charbel-story-v2', 0], ['/saint-charbel-novena', 0]]) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.sponsor-banner')).toHaveCount(0);
    await expect(page.locator('footer .sponsor-line')).toHaveCount(count);
  }
});

test('all sponsor translations fit and offer the same language choices', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.setTimeout(90000);
  for (const [language, route] of Object.entries(sponsorRoutes)) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page.locator('.sponsor-mark .sponsor-symbol')).toHaveAttribute('src', '/media/sponsors/aiswarm-ball.webp');
    await expect(page.locator('.sponsor-photo')).toHaveAttribute('src', '/media/sponsors/ai-os.webp');
    for (const img of await page.locator('.sponsors img').all()) {
      await expect.poll(() => img.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(page.locator('#sc-language-select option:enabled')).toHaveCount(Object.keys(sponsorRoutes).length);
    await expect(page.locator('a.back')).toHaveAttribute('href', locales[language].home);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
  }
});
