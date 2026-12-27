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

// The page says the same sentence as the catalog, so only another sentence shows which of the two the reader took.
for (const [lang, slug] of [['ar', 'veronica-giuliani-story'], ['ar', 'joyful-nativity'], ['', 'veronica-giuliani-story'], ['', 'joyful-nativity']]) {
  test(`${lang || 'en'} ${slug} asks with the sentence of the catalog`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'The words do not depend on the window');
    await page.route(url => url.pathname === `/locales/${lang || 'en'}/storybook.json`, async route => {
      const response = await route.fetch();
      const words = await response.json();
      await route.fulfill({ response, json: { ...words, resumePrompt: `[${words.resumePrompt}] {page}` } });
    });
    await openReader(page, `${lang && `/${lang}`}/${slug}`);
    await turnToPage(page, 3);
    await expect(page.locator('#story-step')).toContainText('3');
    await page.reload();
    await expect(page.locator('#story-resume-text')).toHaveText(/^\[.*3.*\] 3$/);
  });
}

// One test for each reader script. zh-Hans was the language that landed on the English shelf.
const EDITIONS = {
  'veronica-giuliani-story': ['ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans'],
  'joyful-nativity': ['ar', 'fr', 'es', 'pt', 'it', 'de', 'pl'],
};
for (const [slug, languages] of Object.entries(EDITIONS)) {
  for (const late of [false, true]) {
    test(`${slug} leads back to the shelf of its own language${late ? ' before the route table has come' : ''}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'The address of a link does not depend on the window');
      test.setTimeout(90000);
      for (const lang of languages) {
        let release = () => {};
        if (late) {
          const held = new Promise(done => { release = done; });
          await page.route('**/locale-routes.js', async route => { await held; await route.continue().catch(() => {}); });
        }
        await page.goto(`/${lang}/${slug}`, { waitUntil: 'commit' });
        const link = page.locator('.story-shelf-link');
        await expect(link, lang).toHaveAttribute('href', `/${lang}/stories`);
        expect(await page.evaluate(() => Boolean(window.SC_LOCALE_ROUTES)), `${lang}: the table is held back`).toBe(!late);
        const words = await (await page.request.get(`/locales/${lang}/storybook.json`)).json();
        await expect(link, `${lang}: no remark that the shelf is English`).toHaveText(words.allStories);
        release();
        if (late) await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    });
  }
}
