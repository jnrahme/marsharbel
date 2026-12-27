const { test, expect } = require('@playwright/test');

// The site's older, light letters came out pale grey on paper, with the whole menu above them.
for (const route of ['/saint-charbel-prayer-for-healing', '/saint-charbel-novena', '/saint-charbel-novena-day-1', '/litany-of-saint-charbel', '/visit-annaya', '/ar/saint-charbel-prayer-for-healing', '/annaya-tour']) {
  test(`${route} on paper: dark words, no menu, no buttons`, async ({ page }) => {
    await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    await page.goto(route);
    await page.waitForLoadState('load');
    await page.emulateMedia({ media: 'print' });
    const found = await page.evaluate(() => {
      const seen = e => e.checkVisibility() && e.getClientRects().length > 0, pale = [];
      for (const e of document.querySelectorAll('main :is(h1, h2, h3, p, li, dt, dd, a, strong, em, span)')) {
        if (!seen(e) || !e.textContent.trim() || e.closest('.footer')) continue;
        const [r, g, b] = getComputedStyle(e).color.match(/[\d.]+/g).map(Number);
        if (Math.max(r, g, b) > 100) pale.push(`${e.tagName} ${e.textContent.trim().slice(0, 30)}`);
      }
      return { pale: pale.slice(0, 5), pressed: [...document.querySelectorAll('button, select, .btn, .topbar .links a, .share-bar')].filter(seen).map(e => e.className || e.textContent.trim()).slice(0, 5), brand: seen(document.querySelector('.topbar .brand')) };
    });
    expect(found).toEqual({ pale: [], pressed: [], brand: true });
  });
}

test('on paper numbers have room before the line, the header has no ground, and nothing to press is left', async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.goto('/rosary-prayer-coach');
  await page.locator('#coach-build').click();
  const plan = page.locator('main ol').filter({ has: page.locator('li:nth-child(10)') }).first();
  await expect(plan).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  expect(await plan.evaluate(e => parseFloat(getComputedStyle(e).paddingInlineStart)), 'room for two digits and the point').toBeGreaterThan(34);
  for (const route of ['/', '/saint-charbel-novena-day-7', '/rafqa-story']) {
    await page.emulateMedia({ media: 'screen' });
    await page.goto(route);
    await page.waitForLoadState('load');
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('.topbar').evaluate(e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).backgroundImage]), route).toEqual(['rgba(0, 0, 0, 0)', 'none']);
    await expect(page.locator('.home-hero-quick, .sc-latest-episode, #sc-install-hint, a[href="#install-app"]').filter({ visible: true }), route).toHaveCount(0);
  }
  expect(await page.locator('.storybook-panel').first().evaluate(e => ['::before', '::after'].map(p => getComputedStyle(e, p).content)), 'the spine of the book lies on no word').toEqual(['none', 'none']);
});
