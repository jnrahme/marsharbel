// Praying with the Angels in every language of its registry (Arabic and German wait for a native reader): the words of each catalog, the same place in every language, room for the longest words.
const { test, expect: ask } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { ROUTES, misplaced, torn } = require('./angel-prayers.cjs');
const { soft, wait } = require('./helpers/ways'), expect = soft ? ask.configure({ timeout: 30_000 }) : ask; // More time on GitHub's slow machines.
const { site, locales } = require('../locales/registry.json');
const { bindings } = require('../locales/en/angel-prayers-master-bindings.json');
const catalog = l => require(`../locales/${l}/angel-prayers-master-copy.json`), ENGLISH = catalog('en');
const social = page => page.locator('meta[property="og:locale:alternate"]').evaluateAll(all => all.map(e => e.content).sort()), others = l => Object.keys(ROUTES).filter(k => k !== l).map(k => locales[k].ogLocale).sort();
const plain = s => s.replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
const inMain = bindings.filter(b => b.kind === 'text' && /^#(main-content|prayers)\b/.test(b.selector)); // The first Psalm has an address of its own.
const languages = Object.entries(ROUTES).slice(1);
// docs/angel-prayers-sources.md says who approved each print and where it was read.
const BIBLE = { fr: 'Bible Glaire', es: 'Torres Amat, París 1836', pt: 'Figueiredo, São Paulo, 1950', it: 'Bibbia Martini, 1835', de: 'Allioli-Arndt, 1914', pl: 'Biblia Jakuba Wujka, Warszawa 1886',
  ar: 'الترجمة اليسوعية، بيروت 1897', hi: 'कैथलिक संस्करण (jayesu.com)', th: 'พระคัมภีร์คาทอลิก ฉบับสมบูรณ์ ค.ศ. 2014', 'zh-Hans': '《思高圣经》' };
test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: wait(30_000) });
test.beforeEach(async ({ context }) => {
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'test' }; });
});

for (const [language, route] of languages) {
  test(`${language}: the page opens in its own words, and nothing of it is English`, async ({ page }, info) => {
    test.skip(!['phone', 'laptop'].includes(info.project.name), 'phone and laptop cover it');
    const copy = catalog(language), key = part => Object.keys(copy).find(k => k.includes(part));
    expect((await page.goto(route)).status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', language); await expect(page.locator('html')).toHaveAttribute('dir', locales[language].direction);
    await expect(page).toHaveTitle(copy[key('metadata.title')]); expect(plain(await page.locator('h1').textContent())).toBe(plain(copy[key('header.praying-with')]));
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', copy[key('metadata.description')]);
    const said = plain(await page.locator('main').textContent());
    for (const { key, source } of inMain) { expect(said, key).toContain(plain(copy[key])); if (copy[key] !== source) expect(said, key).not.toContain(plain(source)); }
    await expect(page.locator('.angel-view img')).toHaveAttribute('alt', copy[key('accessibility.one-foot')]);
    await expect(page.locator('.angel-open .share-text')).toHaveText(require(`../locales/${language}/share.json`)['share.label']);
    // Six Psalms name the Catholic Bible of their language that they are taken from. None is our own translation.
    const psalms = inMain.filter(b => /^Psalm \d/.test(b.source)); expect(psalms).toHaveLength(6);
    for (const b of psalms) { expect(copy[b.key]).toContain(BIBLE[language]); expect(copy[b.key]).not.toMatch(/Douay|杜埃/); }
    // Links lead to the page of the same language where there is one. Others say that they are English.
    for (const a of await page.locator('main .cta-row a').all()) { const href = await a.getAttribute('href'); if (!href.startsWith(`/${language}/`)) await expect(a.locator('[class^="enc-"], .launch-english-qualifier').first()).toBeVisible(); }
    // One address for each language, named by all of them, and one control to change it.
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site + route);
    const named = Object.fromEntries(await page.locator('link[rel=alternate][hreflang]').evaluateAll(all => all.map(e => [e.hreflang, e.href])));
    expect(named).toEqual({ ...Object.fromEntries(Object.entries(ROUTES).map(([l, r]) => [l, site + r])), 'x-default': site + ROUTES.en });
    expect(await social(page), 'social networks are told of the languages that exist, and of no other').toEqual(others(language));
    await expect(page.locator('#sc-language-select')).toHaveCount(1); await expect(page.locator('#sc-language-select')).toHaveValue(language);
    expect((await page.locator('#sc-language-select option:enabled').evaluateAll(all => all.map(o => o.value))).sort()).toEqual(Object.keys(ROUTES).sort());
    // No barrier for keyboard or screen reader.
    const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(found.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });

  test(`${language}: with letters of 100 and 200 % nothing is cut, and the words never stand on the angel`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sets its own windows'); test.setTimeout(wait(120_000));
    for (const [width, height] of [[320, 568], [390, 844], [412, 915], [820, 1180], [1024, 768], [1366, 768]]) for (const letters of [100, 200]) {
      const where = `${width}x${height}, ${letters} %`; await page.setViewportSize({ width, height }); await page.goto(route); await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(wait(150));
      expect(await page.evaluate(() => innerWidth)).toBe(width); expect(await misplaced(page), where).toEqual([]);
      if (letters === 100) expect(await torn(page), where).toEqual([]);
      if (letters === 100 && width === 412) expect(new Set(await page.locator('.angel-open :is(.read-aloud-btn, .share-bar button)').evaluateAll(all => all.map(e => Math.round(e.getBoundingClientRect().top)))).size, 'the two buttons stand side by side').toBe(1);
      if (width > height && letters === 100) {
        // His foot stands in the right part of the window, or in the left where people read from right to left.
        const [left, right] = await page.locator('main .angel-glass').evaluateAll(all => [Math.min(...all.map(e => e.getBoundingClientRect().left)) / innerWidth, Math.max(...all.map(e => e.getBoundingClientRect().right)) / innerWidth]);
        if (locales[language].direction === 'rtl') expect(left, where).toBeGreaterThan(.5); else expect(right, where).toBeLessThan(.5);
      }
    }
  });
}

test('search engines and the search of this site know the page in every language', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'runs once'); await page.goto(ROUTES.en); expect(await social(page)).toEqual(others('en'));
  const file = f => readFileSync(join(__dirname, '..', f), 'utf8'), pages = file('sitemap.xml'), pictures = file('sitemap-images.xml');
  for (const [l, route] of Object.entries(ROUTES)) {
    const place = `<loc>${site + route}</loc>`; expect(pages.split(place), `sitemap.xml: ${route}`).toHaveLength(2);
    expect(pictures.split(place), `sitemap-images.xml: ${route}`).toHaveLength(2); expect(pictures.split(place)[1].split('</url>')[0]).toContain('/media/prayer/angel-');
    expect(JSON.parse(file(`search-index/${l}.json`)).filter(e => e[0] === route), `search of ${l}`).toHaveLength(1);
  }
  await page.locator('.scs-trigger').first().click(); await page.locator('.scs-root input').first().fill('Praying with the Angels'); await expect(page.locator('.scs-root a[href$="/angel-prayers"]').first()).toBeVisible();
});

test('the language selector leads through all languages and back', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'laptop', 'runs once'); test.setTimeout(wait(90_000));
  await page.goto(ROUTES.en); for (const href of await page.locator('link[rel=alternate][hreflang]').evaluateAll(all => all.map(e => new URL(e.href).pathname))) expect((await request.get(href)).status(), href).toBe(200);
  await page.goto(ROUTES.en);
  for (const [language, route] of [...languages, ['en', ROUTES.en]]) { await page.selectOption('#sc-language-select', language); await expect(page).toHaveURL(url => url.pathname === route); await expect(page.locator('html')).toHaveAttribute('lang', language); }
});

test('without scripts every language is one step away', async ({ browser }, info) => {
  test.skip(info.project.name !== 'laptop', 'runs once'); const context = await browser.newContext({ javaScriptEnabled: false, baseURL: info.project.use.baseURL }), page = await context.newPage();
  for (const route of [ROUTES.en, ROUTES.ar, ROUTES.th].filter(Boolean)) { await page.goto(route); for (const [l, r] of Object.entries(ROUTES)) await expect(page.locator(`nav.locale-nav a[hreflang="${l}"]`)).toHaveAttribute('href', site + r); }
  await context.close();
});

test('the Arabic prayer library leads to the Arabic page, or until there is one to the English page and says so', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'runs once'); await page.goto('/ar/prayer-library');
  if (!ROUTES.ar) { // One door under the entrance, with published words only (scripts/i18n/ways.py). The card and the link in the text wait for a native reader.
    await expect(page.locator('#p-st-michael')).toBeVisible(); await expect(page.locator('main [src*="angel-card"]')).toHaveCount(0);
    const door = page.locator('main [href*="angel-prayers"]'); await expect(door).toHaveCount(1); await expect(door).toHaveAttribute('hreflang', 'en'); await expect(door.locator('h2')).toHaveAttribute('lang', 'en'); await expect(door).toContainText('بالإنجليزية'); return;
  }
  const links = page.locator(`main a[href="${ROUTES.ar}"]`); await expect(links).toHaveCount(3); for (const a of await links.all()) { await expect(a).toBeVisible(); expect(await a.getAttribute('hreflang')).toBe(null); }
});
