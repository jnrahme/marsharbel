// The page of one piece at /store/<handle>. A stand-in speaks for Shopify, so nothing here reaches the live shop.
const { test, expect } = require('@playwright/test');
const { default: AxeBuilder } = require('@axe-core/playwright');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORDS = require('../locales/en/store-copy.json').copy;
const OWN = require('../locales/en/store-products-copy.json').copy;
const SHOP = 'https://aca2dx-ts.myshopify.com';
const HANDLES = fs.readdirSync(path.join(ROOT, 'store')).filter(name => name.endsWith('.html')).map(name => name.slice(0, -5));
test.use({ serviceWorkers: 'block' });

const only = (info, ...names) => test.skip(!names.includes(info.project.name), names.join(' and '));
const variant = (id, size, price, open = true) => ({
  id: `gid://shopify/ProductVariant/${id}`, sku: `SKU-${id}`, availableForSale: open, price: { amount: price.toFixed(1), currencyCode: 'USD' },
  selectedOptions: [size ? { name: 'Size', value: size } : { name: 'Title', value: 'Default Title' }]
});
const MUG = { title: 'Saint Charbel Prayer Mug', availableForSale: true, variants: { nodes: [variant(15, '15 oz', 22), variant(20, '20 oz', 26, false), variant(11, '11 oz', 21.5)] } };
async function shop(page, product) {
  const s = { asked: [], product, down: false };
  await page.context().route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), r => r.abort());
  await page.context().route(`${SHOP}/api/**`, r => {
    s.asked.push(r.request().postDataJSON());
    if (s.down) return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: { product: s.product } }) });
  });
  return s;
}
const data = page => page.locator('script[type="application/ld+json"]').evaluateAll(all => all.map(s => JSON.parse(s.textContent)).filter(d => /^Product/.test(d['@type'])));

test('the page shows live prices, true measures and the same facts to search engines', async ({ page }) => {
  const errors = [], s = await shop(page, MUG);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/store/saint-charbel-prayer-mug');
  await expect(page.locator('h1')).toHaveText('Saint Charbel Prayer Mug');
  await expect(page.locator('.product-price')).toHaveText('$21.50 11 oz');
  const rows = page.locator('.product-sizes li');
  await expect(rows).toHaveText([/^11 oz .*9\.6 × 8\.2 cm.* \$21\.50$/, /^15 oz .* \$22$/, new RegExp(`^20 oz .* ${WORDS['list.out']}$`)]);
  await expect(page.locator('.product-elsewhere')).toBeHidden();
  expect(s.asked.map(q => q.variables)).toEqual([{ handle: 'saint-charbel-prayer-mug' }]);
  const [group, ...more] = await data(page), address = 'https://marsharbel.com/store/saint-charbel-prayer-mug';
  expect(more).toEqual([]);
  expect(group).toMatchObject({ '@type': 'ProductGroup', name: 'Saint Charbel Prayer Mug', url: address, productGroupID: 'saint-charbel-prayer-mug', variesBy: ['https://schema.org/size'] });
  expect(group.hasVariant.map(v => [v.name, v.size, v.sku, v.offers.price, v.offers.priceCurrency, v.offers.availability, v.offers.url])).toEqual([
    ['Saint Charbel Prayer Mug, 11 oz', '11 oz', 'SKU-11', '21.50', 'USD', 'https://schema.org/InStock', `${address}?variant=11`],
    ['Saint Charbel Prayer Mug, 15 oz', '15 oz', 'SKU-15', '22.00', 'USD', 'https://schema.org/InStock', `${address}?variant=15`],
    ['Saint Charbel Prayer Mug, 20 oz', '20 oz', 'SKU-20', '26.00', 'USD', 'https://schema.org/OutOfStock', `${address}?variant=20`]
  ]);
  for (const image of group.image) expect(fs.existsSync(path.join(ROOT, new URL(image).pathname)), image).toBe(true);
  expect(JSON.stringify(group)).not.toMatch(/rating|review/i);
  expect(errors).toEqual([]);
});

test('an address with a size shows that size first', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page, MUG);
  await page.goto('/store/saint-charbel-prayer-mug?variant=15');
  await expect(page.locator('.product-price')).toHaveText('$22 15 oz');
  await expect(page.locator('.product-sizes [aria-current]')).toContainText('15 oz');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://marsharbel.com/store/saint-charbel-prayer-mug');
  await page.goto('/store/saint-charbel-prayer-mug?variant=20');
  await expect(page.locator('.product-price')).toHaveText(`${WORDS['list.out']} 20 oz`);
  await page.goto('/store/saint-charbel-prayer-mug?variant=unknown');
  await expect(page.locator('.product-price')).toHaveText('$21.50 11 oz');
});

test('one size, a size in inches, and the size the store shows first', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { title: 'Ave Maria Tote Bag', availableForSale: true, variants: { nodes: [variant(1, '', 33)] } });
  await page.goto('/store/ave-maria-tote-bag');
  await expect(page.locator('.product-price')).toHaveText('$33');
  await expect(page.locator('.product-sizes')).toBeHidden();
  await expect(page.locator('.product-made')).toContainText(WORDS['measure.tote']);
  expect(await data(page)).toMatchObject([{ '@type': 'Product', name: 'Ave Maria Tote Bag', offers: { price: '33.00', url: 'https://marsharbel.com/store/ave-maria-tote-bag' } }]);
  s.product = { title: 'Iron Sharpens Iron Sticker', availableForSale: true, variants: { nodes: [variant(1, '5.5″×5.5″', 13), variant(2, '3″×3″', 11), variant(3, '4″×4″', 12)] } };
  await page.goto('/store/iron-sharpens-iron-sticker');
  await expect(page.locator('.product-price')).toHaveText('$12 4″×4″');
  await expect(page.locator('.product-sizes li')).toHaveText([/^3″×3″ 3 × 3 in \(7\.6 × 7\.6 cm\) \$11$/, /^4″×4″/, /^5\.5″×5\.5″/]);
});

test('sold out and taken down are said, and never offered', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { ...MUG, availableForSale: false });
  await page.goto('/store/saint-charbel-prayer-mug');
  await expect(page.locator('.product-price')).toHaveText(WORDS['list.out']);
  await expect(page.locator('.product-buy')).toBeHidden();
  expect((await data(page))[0].hasVariant.every(v => v.offers.availability.endsWith('/OutOfStock'))).toBe(true);
  s.product = null;
  await page.reload();
  await expect(page.locator('.product-price')).toHaveText(WORDS['list.out']);
  expect(await data(page)).toEqual([]);
});

test('without the shop the page stays whole and offers nothing it cannot know', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  (await shop(page, MUG)).down = true;
  await page.goto('/store/saint-charbel-prayer-mug');
  await expect(page.locator('.product-price')).toHaveText(WORDS['trouble.shop']);
  await expect(page.locator('.product-buy a')).toBeVisible();
  await expect(page.locator('.product-elsewhere a')).toHaveAttribute('href', `${SHOP}/products/saint-charbel-prayer-mug?utm_source=marsharbel&utm_medium=referral&utm_campaign=store&utm_content=saint-charbel-prayer-mug`);
  expect(await data(page)).toEqual([]);
});

test('without JavaScript every page is complete', async ({ browser, baseURL }, info) => {
  only(info, 'phone', 'laptop');
  expect(HANDLES).toHaveLength(13);
  const context = await browser.newContext({ baseURL, viewport: info.project.use.viewport, javaScriptEnabled: false });
  await context.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), r => r.abort());
  const page = await context.newPage();
  for (const handle of HANDLES) {
    expect((await page.goto(`/store/${handle}`)).status(), handle).toBe(200);
    await expect(page.locator('h1')).toHaveText(WORDS[`piece.${handle}.name`]);
    await expect(page.locator('.product-about')).toHaveText(WORDS[`piece.${handle}.about`]);
    await expect(page.locator('.product-path li')).toHaveCount(3);
    await expect(page.locator('.product-shot').first()).toHaveAttribute('alt', OWN[`${handle}.description`]);
    await expect(page.locator('.product-shot').last()).toHaveAttribute('alt', OWN[`${handle}.detail`]);
    expect(await page.locator('.product-made li').count(), handle).toBeGreaterThan(1);
    await expect(page.locator('.promise')).toHaveCount(3);
    await expect(page.locator('.product-with li')).toHaveCount(4);
    await expect(page.locator('.product-buy a')).toHaveAttribute('href', `/store#${handle}`);
    await expect(page.locator('.product-elsewhere a')).toBeVisible();
    for (const href of await page.locator('.product-with a, .product-reading a').evaluateAll(all => all.map(a => a.getAttribute('href')))) {
      const [file, id] = href.slice(1).split('#'), text = fs.readFileSync(path.join(ROOT, `${file}.html`), 'utf8');
      if (id) expect(text, href).toContain(`id="${id}"`);
    }
  }
  expect((await page.goto('/store/found-boxy-tee')).status(), 'a piece without a page').toBe(404);
  await context.close();
});

test('the button opens the same piece in the store', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page, MUG);
  await page.goto('/store/saint-charbel-prayer-mug');
  await page.locator('.product-buy a').click();
  await expect(page).toHaveURL(/\/store#saint-charbel-prayer-mug$/);
  await expect(page.locator('#store-piece .piece-name')).toHaveText('Saint Charbel Prayer Mug');
});

test('in the store a plain press opens the piece in place, a press with a key opens its page', async ({ page }, info) => {
  only(info, 'laptop');
  await shop(page, MUG);
  await page.goto('/store');
  const look = page.locator('.line[data-handle="ave-maria-mug"] .line-look');
  await expect(look).toHaveAttribute('href', '/store/ave-maria-mug');
  /* The browser itself must be left to open the page; the store only answers a plain press. */
  const kept = await look.evaluate(a => {
    let mine = true;
    addEventListener('click', e => { mine = e.defaultPrevented; e.preventDefault(); }, { once: true });
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true, metaKey: true }));
    return !mine;
  });
  expect(kept).toBe(true);
  await expect(page.locator('#store-piece')).toBeHidden();
  await look.click();
  await expect(page).toHaveURL(/\/store#ave-maria-mug$/);
  await expect(page.locator('#store-piece .piece-name')).toHaveText('Ave Maria Mug');
});

test('nothing leaves the screen, everything can be pressed and read, also with letters twice as large', async ({ page }) => {
  await shop(page, MUG);
  for (const zoom of ['', '200%']) {
    await page.goto('/store/saint-charbel-prayer-mug');
    await expect(page.locator('.product-sizes li')).toHaveCount(3);
    if (zoom) await page.addStyleTag({ content: `html { font-size: ${zoom} !important; }` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `sideways ${zoom}`).toBeLessThanOrEqual(0);
    const small = await page.locator('.product a:visible').evaluateAll(all => all.map(a => [a.textContent.trim(), a.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43).map(([text, r]) => `${text} ${r.width}x${r.height}`));
    expect(small, zoom).toEqual([]);
  }
  await page.goto('/store/saint-charbel-prayer-mug');
  await expect(page.locator('.product-sizes li')).toHaveCount(3);
  const { violations } = await new AxeBuilder({ page }).include('main').analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join()}`)).toEqual([]);
});

test("the site's line and the footer can be read on this ground", async ({ page }) => {
  await shop(page, MUG);
  await page.goto('/store/saint-charbel-prayer-mug');
  await expect(page.locator('html')).toHaveClass(/sc-menu/);
  const light = color => color.match(/[\d.]+/g).slice(0, 3).map(Number).map(n => (n /= 255) <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4).reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
  const words = await page.locator('.topbar :is(a, button):visible, .topbar .brand span:visible').evaluateAll(all => all.map(el => [el.textContent.trim() || el.getAttribute('aria-label'), getComputedStyle(el).color]));
  expect(words.length).toBeGreaterThan(1);
  for (const [name, color] of words) expect((light('rgb(243, 237, 227)') + .05) / (light(color) + .05), `${name} ${color}`).toBeGreaterThan(4.5);
  const { violations } = await new AxeBuilder({ page }).include('.footer').withRules(['color-contrast']).analyze();
  expect(violations).toEqual([]);
});

test('every word comes from the catalog, and the page stays light', async ({}, info) => {
  only(info, 'laptop');
  const { gzipSync } = require('node:zlib'), read = name => fs.readFileSync(path.join(ROOT, name)), source = read('src/pages/store-product.tpl').toString().split('</head>')[1];
  expect(source.replace(/\{\{[^}]*\}\}/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').match(/[A-Za-z]{2,}/g)).toBeNull();
  expect(gzipSync(read('store-product.js')).length).toBeLessThanOrEqual(3 * 1024);
  expect(gzipSync(read('store-product.css')).length).toBeLessThanOrEqual(3 * 1024);
});
