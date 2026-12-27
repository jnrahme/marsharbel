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
