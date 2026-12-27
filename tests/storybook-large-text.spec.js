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
