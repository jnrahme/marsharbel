const { test, expect } = require('@playwright/test');

test('at twice the text size the sections under a storybook stay inside a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/de/joyful-annunciation');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const wide = await page.locator('main.storybook-page > .section, main.storybook-page > .section :is(h2, h3, p, ul, li, .card)')
    .evaluateAll(parts => parts.filter(e => e.getBoundingClientRect().right > 391 || e.scrollWidth - e.clientWidth > 1 && e.clientWidth > 40)
      .map(e => e.tagName));
  expect(wide).toEqual([]);
});

test('at twice the text size the book title and age line stay inside a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/joyful-annunciation', '/de/joyful-annunciation', '/es/joyful-annunciation', '/fr/joyful-annunciation']) {
    await page.goto(route);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    for (const part of await page.locator('.story-hero :is(h1, .kicker)').all()) {
      const box = await part.boundingBox();
      expect(box.x + box.width, route).toBeLessThanOrEqual(391);
      expect(await part.evaluate(e => e.scrollWidth - e.clientWidth), route).toBeLessThanOrEqual(1);
    }
  }
  await page.goto('/de/joyful-annunciation');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
