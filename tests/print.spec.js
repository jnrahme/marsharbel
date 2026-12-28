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

for (const route of ['/music', '/ar/music']) test(`the songs of ${route} are on the paper`, async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.goto(route);
  await page.emulateMedia({ media: 'print' });
  const songs = page.locator('.track .track-title');
  expect(await songs.count()).toBeGreaterThan(3);
  for (const song of await songs.all()) await expect(song).toBeVisible();
  await expect(page.locator('.track-bars').first()).toBeHidden();
  await expect(page.locator('.playlist-stage')).toBeHidden();
  await expect(page.locator('.track-num').first()).toBeVisible();
  await expect(page.locator('.track-credit').first()).toBeVisible();
  expect(await page.locator('.tracklist').evaluate(list => list.scrollHeight - list.clientHeight)).toBeLessThanOrEqual(1);
  expect(await page.locator('.hero').first().evaluate(e => getComputedStyle(e, '::before').content), 'no halo over the words').toBe('none');
});

for (const route of ['/', '/ar/', '/saint-charbel']) test('printed headings sit below their photos on ' + route, async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.goto(route);
  await page.emulateMedia({ media: 'print' });
  const photos = page.locator('.sc-doors .doors-photo');
  expect(await photos.count()).toBeGreaterThan(1);
  await photos.locator('img').evaluateAll(images => Promise.all(images.map(image => {
    image.loading = 'eager';
    return image.decode();
  })));
  await page.evaluate(() => document.fonts.ready);
  for (const tile of await photos.all()) {
    const result = await tile.evaluate(element => {
      const image = element.querySelector('img').getBoundingClientRect();
      const heading = element.querySelector('h3').getBoundingClientRect();
      return image.height > 0 && heading.height > 0 && heading.top >= image.bottom - 1 &&
        heading.bottom <= element.getBoundingClientRect().bottom + 1;
    });
    expect(result, await tile.locator('h3').innerText()).toBe(true);
  }
});
