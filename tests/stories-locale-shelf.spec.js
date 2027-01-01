const {test, expect} = require('@playwright/test');

test.use({serviceWorkers: 'block'});

// Seven languages have the twenty Rosary books and Saint Veronica, four have Saint Veronica alone.
const SHELVES = {de: 5, ar: 5, ru: 1, 'zh-Hans': 1};

for (const [lang, rows] of Object.entries(SHELVES)) {
  test(`/${lang}/stories keeps its books in short rows and leads on to the English shelf`, async ({page}) => {
    await page.goto(`/${lang}/stories`);
    await expect(page.locator('.shelf-section')).toHaveCount(rows);
    const view = await page.evaluate(() => {
      const grid = document.querySelector('.promo-grid'), cards = [...grid.children].map(card => card.getBoundingClientRect());
      return {
        fits: document.documentElement.scrollWidth <= innerWidth + 1,
        bar: document.querySelector('.topbar').offsetHeight,
        title: (() => { const h1 = document.querySelector('h1'), one = document.createRange(); one.selectNodeContents(h1); return [...one.getClientRects()].length <= h1.textContent.trim().split(/\s+/).length; })(),
        height: document.documentElement.scrollHeight, width: innerWidth,
        oneRow: new Set(cards.map(card => Math.round(card.top))).size === 1,
        swipes: grid.scrollWidth > grid.clientWidth + 1,
        widest: Math.max(...cards.map(card => card.width)),
      };
    });
    expect(view.fits, 'the page is as wide as the window').toBe(true);
    expect(view.widest).toBeLessThanOrEqual(view.width);
    expect(view.bar, 'the old bar covered more than half of a small phone').toBeLessThan(110);
    expect(view.title, 'no word of the title is cut in two').toBe(true);
    if (view.width <= 700) {
      expect(view.oneRow, 'on a phone the books of a row stand side by side').toBe(true);
      expect(view.swipes).toBe(rows === 5);
      expect(view.height, 'the wall of large cards was 13,300 pixels high').toBeLessThan(rows === 5 ? 6500 : 2200);
    }
    // The whole card opens the book, not only its last line.
    const card = page.locator('.promo-card').first();
    await card.scrollIntoViewIfNeeded();
    const book = await card.locator('.promo-link').getAttribute('href');
    expect(book.startsWith(`/${lang}/`)).toBe(true);
    const picture = await card.locator('img').boundingBox();
    await page.mouse.click(picture.x + picture.width / 2, picture.y + picture.height / 2);
    await expect(page).toHaveURL(new RegExp(`${book}$`));
    await expect(page.locator('#story-next')).toBeVisible();
    // Back on the shelf, the last button opens the English books and changes no language setting.
    await page.locator('.story-shelf-link').click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/stories$`));
    await page.locator('.shelf-more a').click();
    await expect(page).toHaveURL(/\/stories$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goBack();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  });
}

test('the cards show the face of Christ on the cross, scourged and risen', async ({page}, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'Check a swipe row and a grid');
  // Where the head stands in each painting, as a part of its height.
  const heads = {'/media/mysteries/s5.webp': 0.2, '/media/mysteries/g1.webp': 0.19, '/media/mysteries/s2.webp': 0.33, '/media/mysteries/l4.webp': 0.1};
  for (const route of ['/stories', '/de/stories']) {
    await page.goto(route);
    for (const [picture, head] of Object.entries(heads)) {
      const seen = await page.locator(`.promo-card img[src$="${picture.split('/').pop()}"]`).evaluate(async (img, at) => {
        img.loading = 'eager';
        await img.decode();
        // The frame is padding on the cover. Measure the painting inside it,
        // including the letterbox space when the full canvas is contained.
        const style = getComputedStyle(img);
        const top = parseFloat(style.paddingTop);
        const width = img.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const height = img.clientHeight - top - parseFloat(style.paddingBottom);
        const fit = style.objectFit === 'contain' ? Math.min : Math.max;
        const painted = img.naturalHeight * fit(width/img.naturalWidth, height/img.naturalHeight);
        const offset = parseFloat(style.objectPosition.split(' ')[1])/100 * (height-painted);
        return (top + offset + at*painted)/img.clientHeight;
      }, head);
      expect(seen, `${route} ${picture}`).toBeGreaterThan(0.06);
      expect(seen, `${route} ${picture}`).toBeLessThan(0.8);
    }
  }
});

test('letters of 200 % do not push a shelf wider than a small phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Chooses its own window');
  await page.setViewportSize({ width: 360, height: 740 });
  for (const route of ['/de/stories', '/ru/stories', '/ar/stories', '/pl/stories', '/stories']) {
    await page.goto(route);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), route).toBeLessThanOrEqual(1);
  }
});
