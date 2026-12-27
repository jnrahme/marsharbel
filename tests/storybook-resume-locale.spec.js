const { test, expect } = require('@playwright/test');

const fillResume = (template, page) => template.split('{page}').join(String(page));

async function openReader(page, url) {
  await page.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'storybook-resume-locale' };
  });
  await page.route(/google-analytics\.com/, r => r.fulfill({ status: 204 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await expect(page.locator('#story-next')).toBeEnabled();
}

async function turnToPage(page, n) {
  for (let i = 1; i < n; i++) await page.locator('#story-next').click();
}

test('Arabic Veronica resume prompt stays Arabic after reopen', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.setTimeout(60000);
  const catalog = await (await page.request.get('/locales/ar/storybook.json')).json();
  expect(catalog.resumePrompt, 'Arabic catalog resumePrompt').toContain('{page}');
  await openReader(page, '/ar/veronica-giuliani-story');
  expect(await page.evaluate(() => innerWidth)).toBeGreaterThan(300);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await turnToPage(page, 3);
  await expect(page.locator('#story-step')).toHaveText('الصفحة 3 من 10');
  await page.reload();
  const banner = page.locator('#story-resume-banner');
  await expect(banner).toBeVisible();
  await expect(page.locator('#story-resume-text')).toHaveText(fillResume(catalog.resumePrompt, 3));
  await expect(page.locator('#story-resume-text')).not.toContainText('Continue from');
  await expect(page.locator('#story-resume-banner')).toHaveCSS('direction', 'rtl');
  await page.locator('#story-resume-btn').click();
  await expect(page.locator('#story-step')).toHaveText('الصفحة 3 من 10');
  await page.locator('#story-next').click();
  await expect(page.locator('#story-step')).toHaveText('الصفحة 4 من 10');
  await page.locator('.story-shelf-link').click();
  await expect(page).toHaveURL(/\/ar\/stories\/?$/);
});

test('Arabic mystery-book resume prompt stays Arabic after reopen', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.setTimeout(60000);
  const catalog = await (await page.request.get('/locales/ar/storybook.json')).json();
  expect(catalog.resumePrompt, 'Arabic catalog resumePrompt').toContain('{page}');
  await openReader(page, '/ar/joyful-nativity');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await turnToPage(page, 3);
  await page.reload();
  await expect(page.locator('#story-resume-banner')).toBeVisible();
  await expect(page.locator('#story-resume-text')).toHaveText(fillResume(catalog.resumePrompt, 3));
  await expect(page.locator('#story-resume-text')).not.toContainText('Continue from');
  await page.locator('#story-resume-btn').click();
  await expect(page.locator('#story-step')).toContainText('3');
  await page.locator('#story-next').click();
  await page.locator('.story-shelf-link').click();
  await expect(page).toHaveURL(/\/ar\/stories\/?$/);
});

test('English Veronica resume prompt uses the catalog page placeholder', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name));
  test.setTimeout(60000);
  const catalog = await (await page.request.get('/locales/en/storybook.json')).json();
  expect(catalog.resumePrompt).toBe('Continue from Page {page}?');
  await openReader(page, '/veronica-giuliani-story');
  await turnToPage(page, 3);
  await page.reload();
  await expect(page.locator('#story-resume-text')).toHaveText('Continue from Page 3?');
  await page.locator('#story-resume-btn').click();
  await expect(page.locator('#story-step')).toHaveText('Page 3 of 10');
});

test.use({ serviceWorkers: 'block' });

for (const slug of ['veronica-giuliani-story', 'joyful-nativity']) {
  test(`${slug} keeps the saved page in the authored Arabic prompt when the catalog fails`, async ({ page }) => {
    const url = `/ar/${slug}`;
    await openReader(page, url);
    await turnToPage(page, 3);
    await expect(page.locator('#story-step')).toContainText('3');
    let blocked = false;
    await page.route(url => url.pathname === '/locales/ar/storybook.json', route => {
      blocked = true;
      return route.abort();
    });
    await page.reload();
    await expect(page.locator('#story-resume-banner')).toBeVisible();
    expect(blocked).toBe(true);
    const banner = page.locator('#story-resume-banner');
    const foreground = await banner.evaluate(el => getComputedStyle(el).color);
    await expect(banner.locator('#story-resume-dismiss')).toHaveCSS('color', foreground);
    await expect(page.locator('#story-resume-text')).toHaveText('أتُكمل من الصفحة 3؟');
    await page.locator('#story-resume-btn').click();
    await expect(page.locator('#story-step')).toContainText('3');
  });
}
