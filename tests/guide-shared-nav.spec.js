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

test('without JavaScript the header of a guide does not stay over the text', async ({browser, baseURL}, testInfo) => {
  const context = await browser.newContext({...testInfo.project.use, javaScriptEnabled: false, baseURL});
  try {
    const page = await context.newPage();
    for (const route of ['/ar/rosary-guide', '/de/rosenkranz', '/es/fiesta']) {
      await page.goto(route);
      await page.locator('footer').scrollIntoViewIfNeeded();
      const box = await page.locator('header.topbar').boundingBox();
      expect(box.y + box.height, route).toBeLessThanOrEqual(0);
    }
  } finally {
    await context.close();
  }
});

for (const [route, language] of [['/ar/rosary-guide', 'en'], ['/de/rosenkranz', 'fr'], ['/es/fiesta', 'en'], ['/en/rosary', 'pt']]) {
  test(`${route}: when a language file is lost, a finger reaches every language of the list`, async ({page}) => {
    test.setTimeout(45000);
    await page.route('**/same-page-manifest.js', file => file.abort());
    await page.goto(route);
    await page.evaluate(() => { for (const key of ['sc_lang_pref', 'sc_last_explicit_language']) localStorage.setItem(key, 'de'); });
    const list = page.locator('.guide-languages nav.locale-nav');
    await expect(list).toBeVisible({timeout: 10000}); // It comes back after four seconds.
    const covered = await list.locator('a[href]').evaluateAll(links => links.filter(a => {
      const box = a.getBoundingClientRect(), at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return !at || at.closest('a') !== a;
    }).map(a => a.textContent));
    expect(covered, 'languages that lie under something else').toEqual([]);
    // The links name the real site. Stay here and see where the click would go and what it leaves behind.
    await page.evaluate(() => addEventListener('click', event => { window.went = event.target.closest('a').href; event.preventDefault(); }));
    const link = list.locator(`a[href][hreflang="${language}"]`);
    await link.click();
    expect(await page.evaluate(() => window.went)).toBe(await link.getAttribute('href'));
    expect(await page.evaluate(() => localStorage.getItem('sc_lang_pref')), 'the choice is remembered').toBe(language);
  });
}

test('the links of a guide are underlined, its list of contents is not', async ({page}, info) => {
  test.skip(info.project.name !== 'phone', 'The lines do not depend on the window');
  for (const route of ['/de/rosenkranz', '/en/annaya', '/pt/rosario']) {
    await page.goto(route);
    const lines = selector => page.locator(selector).evaluateAll(links => [...new Set(links.map(a => getComputedStyle(a).textDecorationLine))]);
    expect(await lines('.related > a:not(.btn), .related li a, footer a, main p a:not(.btn, .back)'), route).toEqual(['underline']);
    expect(await lines('main .contents li a'), route).toEqual(['none']);
  }
});
