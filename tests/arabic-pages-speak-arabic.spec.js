// Words that scripts write into translated pages.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The words do not depend on the window');
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring' }; });
});

test('the letters page keeps its Arabic sentence, also when the letters cannot be loaded', async ({ page }) => {
  for (const answer of [{ status: 200, contentType: 'application/json', body: '[]' }, { status: 500, body: '' }]) {
    await page.route(/supabase\.co/, route => route.fulfill(answer));
    await page.goto('/ar/testimonies');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#testimony-empty')).toContainText('رسائل القراء');
    await expect(page.locator('#testimony-empty')).not.toContainText(/[A-Za-z]{4}/);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
});

test('the search among the saints counts in Arabic', async ({ page }) => {
  await page.goto('/ar/saints');
  const count = page.locator('#shelf-count'), field = page.locator('#shelf-q');
  await expect(field).toBeVisible();
  await expect(field).not.toHaveAttribute('placeholder', /./);
  const whole = await count.textContent();
  expect(whole).toContain('39');
  await field.fill('شربل');
  await expect(count).toHaveText(/^النتائج: \d+$/);
  await field.fill('qqq');
  await expect(count).toHaveText('لا نتائج لـ «qqq»');
  await field.fill('');
  await expect(count).toHaveText(whole);
});

test('the English page of the saints counts as before', async ({ page }) => {
  await page.goto('/saints');
  await page.locator('#shelf-q').fill('charbel');
  await expect(page.locator('#shelf-count')).toHaveText(/^\d+ saints? (and|or) blesseds? match$/);
});
