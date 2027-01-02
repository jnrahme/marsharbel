// A reader keeps the language he has chosen: at the end of a book, in the menu of a guide, and without scripts.
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const here = url => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
const quiet = async page => {
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'language-of-books' }; });
  await page.route(url => !here(url), route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
};
const lastPage = async page => {
  await expect(page.locator('#story-step')).toContainText('1');
  const count = Number((await page.locator('#story-step').textContent()).match(/\d+/g).pop());
  for (let n = 2; n <= count; n++) await page.locator('#story-next').click();
};

test('the end of a translated book offers the next book of its own language', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The address of a card does not depend on the window');
  test.setTimeout(90_000);
  await quiet(page);
  const ways = [
    ['ar', 'joyful-annunciation', 'joyful-visitation'], ['de', 'joyful-annunciation', 'joyful-visitation'], ['es', 'glorious-coronation', 'veronica-giuliani-story'],
    ['fr', 'joyful-finding-temple', 'luminous-baptism'], ['it', 'joyful-annunciation', 'joyful-visitation'], ['pl', 'veronica-giuliani-story', 'joyful-annunciation'], ['pt', 'joyful-annunciation', 'joyful-visitation'],
  ];
  for (const [lang, book, next] of ways) {
    await page.goto(`/${lang}/${book}`);
    await lastPage(page);
    const card = page.locator('.st-next');
    await expect(card, lang).toBeVisible();
    await expect(card, lang).toHaveAttribute('href', new RegExp(`/${lang}/${next}$`));
    const title = await (await page.request.get(`/${lang}/${next}`)).text();
    await expect(card.locator('.st-next-title'), lang).toHaveText(title.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').trim());
    await expect(card.locator('.st-next-go'), `${lang}: the arrow points forward`).toHaveText(lang === 'ar' ? '←' : '→');
  }
  // Only Saint Veronica is translated into Russian. An English book would come without a word, so there is no card.
  await page.goto('/ru/veronica-giuliani-story');
  await lastPage(page);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.st-next')).toHaveCount(0);
});

test('a marked English page in the menu of a guide is no choice of English', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');
  await quiet(page);
  for (const [lang, guide] of [['de', '/de/rosenkranz'], ['pt', '/pt/rosario']]) {
    await page.goto(guide);
    await page.evaluate(code => { localStorage.setItem('sc_lang_pref', code); localStorage.setItem('sc_last_explicit_language', code); }, lang);
    await expect(page.locator('html')).toHaveClass(/sc-menu/);
    await page.locator('header a[hreflang="en"][href^="/prayer-library"]').first().evaluate(link => { link.addEventListener('click', event => event.preventDefault()); link.click(); });
    expect(await page.evaluate(() => [localStorage.getItem('sc_lang_pref'), localStorage.getItem('sc_last_explicit_language')]), guide).toEqual([lang, lang]);
  }
});

test('an English book leads back to the shelf where it stands, whatever was chosen before', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The address of a link does not depend on the window');
  await quiet(page);
  await page.goto('/pio-story');
  await page.evaluate(() => { localStorage.setItem('sc_lang_pref', 'de'); localStorage.setItem('sc_last_explicit_language', 'de'); });
  await page.locator('.story-shelf-link').click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/stories$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // From the German shelf the marked link opens the English one as well, and German stays the chosen language.
  await page.goto('/de/stories');
  await page.locator('.shelf-more a').click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/stories$/);
  expect(await page.evaluate(() => localStorage.getItem('sc_last_explicit_language'))).toBe('de');
});

test('the header of a guide stands firm while a file of the language control is late or lost', async ({ page }, info) => {
  test.setTimeout(90_000);
  await quiet(page);
  const inside = () => page.evaluate(() => ['.topbar .brand', '.sc-menu-btn'].map(name => { const r = document.querySelector(name).getBoundingClientRect(); return r.width > 20 && r.left >= 0 && r.right <= innerWidth + 1; }));
  for (const file of ['same-page-manifest', 'same-page-copy', 'same-page-resolver', 'same-page-switcher']) {
    await page.route(`**/${file}.js*`, route => route.abort());
    await page.goto('/de/rosenkranz');
    await expect(page.locator('.sc-menu-btn'), file).toBeVisible();
    expect(await inside(), `${file}: name and menu button lie in the window`).toEqual([true, true]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), file).toBe(true);
    await page.unroute(`**/${file}.js*`);
  }
});

test('a guide keeps what belongs to it under the shared styles', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');
  await quiet(page);
  await page.goto('/de/rosenkranz');
  await expect(page.locator('html')).toHaveClass(/sc-menu/);
  const lines = await page.evaluate(() => [...document.querySelectorAll('main :is(.section, .related) li a, footer p a')].map(a => getComputedStyle(a).textDecorationLine));
  expect(lines.length).toBeGreaterThan(4);
  expect(new Set(lines), 'links in the text can be seen without their colour').toEqual(new Set(['underline']));
  // The number of an entry stands beside its first line, also when the entry has two.
  const firsts = await page.evaluate(() => [...document.querySelectorAll('.contents li')].map(li => { const words = document.createRange(); words.selectNodeContents(li.querySelector('a')); return Math.abs(words.getClientRects()[0].top - li.getBoundingClientRect().top); }));
  expect(Math.max(...firsts)).toBeLessThan(14);
  // The skip link of a keyboard user lies over the header.
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  await expect.poll(() => skip.evaluate(link => { const r = link.getBoundingClientRect(); return [.2, .5, .8].every(x => link.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2))); })).toBe(true); // It slides in.
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('a guide shows its name, its menu and its languages, and nothing on another', async ({ page }) => {
    for (const guide of ['/de/rosenkranz', '/ar/rosary-guide', '/en/novena', '/en/annaya', '/pt/festa']) {
      await page.goto(guide);
      const box = async selector => page.locator(selector).first().boundingBox();
      const [brand, menu, list] = [await box('header.topbar .brand'), await box('header.topbar nav.links'), await box('nav.locale-nav')];
      expect(brand.width, `${guide}: the name has room`).toBeGreaterThan(60);
      for (const [a, b, what] of [[brand, list, 'name and languages'], [menu, list, 'menu and languages'], [brand, menu, 'name and menu']])
        expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1, `${guide}: ${what}`).toBe(true);
      expect(await page.locator('nav.locale-nav a').count(), guide).toBeGreaterThan(3);
    }
  });
  test('every shelf leads to the other languages', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'The addresses do not depend on the window');
    for (const shelf of ['/stories', '/de/stories', '/ar/stories', '/zh-Hans/stories']) {
      await page.goto(shelf);
      const links = page.locator('footer nav.locale-nav a');
      await expect(links, shelf).toHaveCount(12);
      const targets = await links.evaluateAll(all => all.map(a => new URL(a.href).pathname));
      expect(targets.sort(), shelf).toEqual(['/stories', ...['ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans'].map(code => `/${code}/stories`)].sort());
      await expect(page.locator('footer nav.locale-nav a[aria-current="page"]'), shelf).toHaveCount(1);
    }
  });
});
