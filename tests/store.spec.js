// The store: three rooms, a list of the pieces for each, one grid, a sheet for every piece and the tote in the site's line.
// A stand-in speaks for Shopify, so nothing here reaches the live shop and nothing is ever bought.
const { test, expect } = require('@playwright/test');
const { default: AxeBuilder } = require('@axe-core/playwright');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORDS = require('../locales/en/store-copy.json').copy;
const say = (key, values = {}) => WORDS[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
const SHOP = 'https://aca2dx-ts.myshopify.com';
test.use({ serviceWorkers: 'block' });

/* ---- The stand-in shop. The sizes come in Shopify's own disorder ---- */
const mug = (color, sizes) => sizes.flatMap(size => color === 'white' ? [`white-glossy-mug-white-${size}-oz-front-view-1.jpg`] : ['handle-on-right', 'front', 'handle-on-left'].map(side => `black-glossy-mug-black-${size}-oz-${side}-1.jpg`));
const CATALOG = [
  ['saint-charbel-organic-tote-bag', 'Saint Charbel Organic Tote Bag', { '': 33 }, ['eco-tote-bag-oyster-front-1.jpg'], ['saint-charbel', 'home-gifts']],
  ['saint-charbel-winter-chapel-mug', 'Saint Charbel Winter Chapel Mug', { '15 oz': 22, '20 oz': 26, '11 oz': 22 }, mug('white', [11, 15, 20]), ['saint-charbel', 'home-gifts']],
  ['saint-charbel-prayer-mug', 'Saint Charbel Prayer Mug', { '15 oz': 22, '20 oz': 26, '11 oz': 22 }, mug('white', [11, 15, 20]), ['saint-charbel', 'home-gifts']],
  ['ave-maria-mug', 'Ave Maria Mug', { '15 oz': 22, '11 oz': 22 }, mug('black', [11, 15]), ['jesus-mary', 'home-gifts']],
  ['jesus-saves-mug', 'Jesus Saves Mug', { '15 oz': 22, '11 oz': 22 }, mug('black', [11, 15]), ['jesus-mary', 'home-gifts']],
  ['iron-sharpens-iron-mug-black', 'Iron Sharpens Iron Mug - Black', { '15 oz': 22, '11 oz': 22 }, mug('black', [11, 15]), ['iron-sharpens-iron', 'home-gifts']],
  ['iron-sharpens-iron-poster', 'Iron Sharpens Iron Poster', { '12″×18″': 29, '12″×16″': 29 }, ['enhanced-matte-paper-poster-_in_-12x16-front-1.jpg', 'enhanced-matte-paper-poster-_in_-12x18-front-1.jpg'], ['iron-sharpens-iron', 'home-gifts']],
  ['iron-sharpens-iron-sticker', 'Iron Sharpens Iron Sticker', { '4″×4″': 12, '5.5″×5.5″': 12, '3″×3″': 12 }, ['3x3', '4x4', '5.5x5.5'].map(size => `kiss-cut-stickers-white-${size}-default-1.jpg`), ['iron-sharpens-iron', 'home-gifts']],
  ['iron-sharpens-iron-gift-bag', 'Iron Sharpens Iron Gift Bag', { '6.25″×12.5″': 19, '8″×10.25″': 19, '10″×13″': 19, '5.5″×8.375″': 19 }, ['5.5x8.375', '6.25x12.5', '8x10.25', '10x13'].map(size => `paper-gift-bag-white-${size}-front-1.jpg`), ['iron-sharpens-iron', 'home-gifts']],
  ['pray-for-us-tumbler', 'Pray For Us Tumbler', { '': 44 }, ['front', 'left', 'right', 'back'].map(side => `insulated-tumbler-with-a-straw-black-20-oz-${side}-1.jpg`), ['home-gifts']],
  ['ave-maria-tote-bag', 'Ave Maria Tote Bag', { '': 33 }, ['eco-tote-bag-black-front-1.jpg'], ['jesus-mary', 'home-gifts']],
  ['jesus-saves-tote-bag', 'Jesus Saves Tote Bag', { '': 33 }, ['eco-tote-bag-black-front-2.jpg'], ['jesus-mary', 'home-gifts']],
  ['saint-charbel-classic-t-shirt-coming-soon', 'Saint Charbel Classic T-Shirt – Coming Soon', { '': 20 }, ['unisex-basic-softstyle-t-shirt-white-front-1.jpg'], ['saint-charbel'], 'off'],
  ['iron-sharpens-iron-mug-white', 'Iron Sharpens Iron Mug - White', { '15 oz': 22, '11 oz': 22 }, mug('white', [11, 15]), ['iron-sharpens-iron', 'home-gifts']]
];
const COLLECTIONS = [['frontpage', 'Home page'], ['saint-charbel', 'Saint Charbel'], ['jesus-mary', 'Jesus & Mary'], ['iron-sharpens-iron', 'Iron Sharpens Iron'], ['home-gifts', 'Home & Gifts'], ['hoodies-crewnecks', 'Hoodies & Crewnecks']];
const picture = name => `https://cdn.shopify.com/s/files/1/0811/2481/9083/files/${name}?v=1`;
const id = (handle, size) => `gid://shopify/ProductVariant/${handle}${size && '/' + size}`;

async function shop(page, { rows = CATALOG, currency = 'USD', closed = [], few = {}, page: pageSize = 100, name = 'Size', colorFirst = false, variantIds = {} } = {}) {
  const s = { down: false, slow: 0, asked: [], carts: new Map(), rows, few, checkouts: 0 };
  const key = (handle, size) => variantIds[handle + '/' + size] || id(handle, size);
  const variants = () => new Map(s.rows.flatMap(([handle, title, sizes, pictures, , off]) => Object.entries(sizes).map(([size, price]) => [key(handle, size), {
    id: key(handle, size), sku: s.skus?.[key(handle, size)] ?? 'TEST-' + key(handle, size), availableForSale: off !== 'off' && !closed.includes(key(handle, size)) && !closed.includes(handle), price: { amount: price.toFixed(1), currencyCode: currency },
    selectedOptions: typeof size === 'string' && size ? size.split(' / ').map((value, i) => ({ name: i ? 'Color' : name, value })).sort((a, b) => colorFirst ? Number(b.name === 'Color') - Number(a.name === 'Color') : 0) : [{ name: 'Title', value: 'Default Title' }],
    image: { url: picture(pictures[0]) }, product: { handle, title }
  }])));
  const product = ([handle, title, sizes, pictures, , off]) => ({ handle, title, onlineStoreUrl: s.online?.[handle] === undefined ? SHOP + '/products/' + handle : s.online[handle], availableForSale: off !== 'off' && !closed.includes(handle), images: { nodes: pictures.map(p => ({ url: picture(p) })) }, variants: { nodes: Object.keys(sizes).map(size => variants().get(key(handle, size))) } });
  const show = cart => cart && ({
    id: `${cart.id}?key=secret`, checkoutUrl: `${SHOP}/cart/c/${cart.id.split('/').pop()}?key=pay`,
    cost: { subtotalAmount: { amount: String(cart.lines.reduce((sum, l) => sum + l.quantity * Number(variants().get(l.id)?.price.amount || 0), 0)), currencyCode: currency } },
    lines: { pageInfo: { hasNextPage: !!s.moreLines }, nodes: cart.lines.map(l => ({ id: `line-${l.id}`, quantity: l.quantity, merchandise: variants().get(l.id) })) }
  });
  const fresh = () => { const cart = { id: `gid://shopify/Cart/${s.carts.size + 1}`, lines: [] }; s.carts.set(cart.id, cart); return cart; };
  s.cart = () => { const cart = [...s.carts.values()].pop(); return cart ? Object.fromEntries(cart.lines.map(l => [l.id.split('/').slice(4).join('/'), l.quantity])) : {}; };
  function put(cart, lines) {
    const bad = lines.find(l => !variants().has(l.merchandiseId));
    if (bad) return { cart: null, userErrors: [{ message: `The merchandise with id ${bad.merchandiseId} does not exist.` }] };
    lines.forEach(l => {
      const old = cart.lines.find(x => x.id === l.merchandiseId), most = s.few[l.merchandiseId] ?? 50, sum = Math.min(most, (old?.quantity || 0) + l.quantity);
      if (old) old.quantity = sum; else if (sum) cart.lines.push({ id: l.merchandiseId, quantity: sum });
    });
    return { cart: show(cart), userErrors: [] };
  }
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), r => r.abort());
  const drawing = r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#fff"/><circle cx="400" cy="400" r="240" fill="#57463a"/></svg>' });
  await page.route('https://cdn.shopify.com/**', drawing);
  await page.route('**/media/store/shots/*', drawing);
  await page.route(`${SHOP}/cart/c/**`, r => { s.checkouts++; return r.fulfill({ contentType: 'text/html', body: '<title>Checkout</title><h1>Checkout</h1>' }); });
  await page.route(`${SHOP}/api/**`, async r => {
    const { query, variables } = r.request().postDataJSON();
    if (!/\bid sku availableForSale\b/.test(query)) s.missingSKU = true;
    s.asked.push(/query StoreCatalog/.test(query) ? 'catalog' : /query StoreCart/.test(query) ? 'cart' : query.match(/change: (\w+)/)[1]);
    if (s.hold && query.includes('StoreCart')) await s.hold;
    if (s.slow) await new Promise(done => setTimeout(done, s.slow));
    if (s.loading && query.includes('StoreCatalog')) await s.loading;
    if (s.down || s.offlineCatalog && query.includes('StoreCatalog')) return r.fulfill({ status: 503, contentType: 'application/json', body: '{"errors":[{"message":"down"}]}' });
    const known = s.carts.get(String(variables.id || variables.cartId || '').split('?')[0]), lost = !known && variables.cartId, cart = known || (lost ? fresh() : null);
    let data;
    if (/query StoreCatalog/.test(query)) {
      const from = Number(variables.after || 0), nodes = s.rows.slice(from, from + pageSize);
      data = {
        collections: { nodes: (s.collections || COLLECTIONS).map(([handle, title]) => ({ handle, title, products: { nodes: s.rows.filter(x => x[4].includes(handle)).map(x => ({ handle: x[0] })) } })) },
        products: { pageInfo: { hasNextPage: from + pageSize < s.rows.length, endCursor: String(from + pageSize) }, nodes: nodes.map(product) }
      };
      s.catalog?.(data.products.nodes);
    } else if (/query StoreCart/.test(query)) data = { cart: s.review ? s.review(show(known)) : show(known) || null };
    else if (/cartCreate/.test(query)) data = { change: put(fresh(), variables.input.lines) };
    else {
      const change = /cartLinesAdd/.test(query) ? put(cart, variables.lines) : null;
      if (!change && !lost) {
        if (variables.lines) variables.lines.forEach(l => { const x = cart.lines.find(y => `line-${y.id}` === l.id); if (x) x.quantity = Math.min(s.few[x.id] ?? 50, l.quantity); });
        else cart.lines = cart.lines.filter(x => !variables.lineIds.includes(`line-${x.id}`));
      }
      data = { change: change || { cart: show(cart), userErrors: [] } };
      if (lost) data.change.userErrors = [{ message: 'The specified cart does not exist.' }]; /* As the real shop does: a new cart, and this message. */
    }
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
  });
  return s;
}
async function visit(page, address = '/store') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(address);
  return errors;
}
const ready = page => expect(page.locator('#store-grid .card').first().locator('.card-name')).toBeVisible({ timeout: 10000 });
const wideScreen = page => page.evaluate(() => innerWidth > 820);
const only = (info, ...names) => test.skip(!names.includes(info.project.name), names.join(' and '));
const line = (page, name) => page.locator('.line').filter({ has: page.locator('.line-name', { hasText: new RegExp(`^${name}$`) }) });
const card = (page, name) => page.locator('#store-grid .card').filter({ has: page.locator('.card-name', { hasText: new RegExp(`^${name}$`) }) });
/* The one cart of the site: at the end of its line, which stays in the store. */
const tote = page => page.locator('.sc-menu-tote');
/* A press where it rests. Playwright's own click first scrolls the page. */
async function openTote(page) {
  let r, was;
  do { was = r; await page.waitForTimeout(60); r = await tote(page).boundingBox(); } while (!r || !was || r.x !== was.x || r.y !== was.y);
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
}
const sheet = page => page.locator('#store-piece');
const bag = page => page.locator('#store-bag');
/* What the shop has changed is confirmed first; then the checkout is pressed. */
const goOn = async page => {
  const seen = bag(page).locator('.is-review button');
  if (await seen.count()) { await seen.click(); await expect(bag(page).locator('.is-review')).toHaveCount(0); }
  await page.locator('#store-checkout').click();
};

/* ---- The shop itself ---- */
test('every list and card shows the live names, sizes in their natural order and prices', async ({ page }) => {
  await shop(page);
  const errors = await visit(page);
  await ready(page);
  await expect(page.locator('.line:visible')).toHaveCount(14);
  await expect(line(page, 'Iron Sharpens Iron Mug, Black').locator('.line-price')).toHaveText('$2211 oz');
  await expect(page.locator('#store-grid .card')).toHaveCount(14);
  const sizes = async name => (await card(page, name).locator('.pick label').allTextContents());
  expect(await sizes('Saint Charbel Prayer Mug')).toEqual(['11 oz', '15 oz', '20 oz']);
  expect(await sizes('Iron Sharpens Iron Sticker')).toEqual(['3″×3″', '4″×4″', '5.5″×5.5″']);
  expect(await sizes('Iron Sharpens Iron Gift Bag')).toEqual(['5.5″×8.375″', '6.25″×12.5″', '8″×10.25″', '10″×13″']);
  expect(await sizes('Iron Sharpens Iron Mug, White'), 'no 20 oz: only what is really sold').toEqual(['11 oz', '15 oz']);
  expect(await sizes('Ave Maria Tote Bag')).toEqual([]);
  const add = card(page, 'Saint Charbel Prayer Mug').locator('.card-add');
  await expect(add).toHaveText(/\$22$/);
  await card(page, 'Saint Charbel Prayer Mug').getByLabel('20 oz').check();
  await expect(add).toHaveText(/\$26$/);
  await expect(add).toHaveAccessibleName(/Place in tote.*Saint Charbel Prayer Mug, 20 oz.*\$26/);
  await expect(page.locator('#store-grid .card').last().locator('.card-name'), 'what cannot be bought yet comes last').toHaveText('Saint Charbel Classic T-Shirt');
  expect(errors).toEqual([]);
});

test('three presses lead from the room to the checkout', async ({ page }) => {
  const s = await shop(page);
  await visit(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect(tote(page)).toHaveAccessibleName(say('tote.one'));
  await expect(bag(page), 'no drawer jumps open').toBeHidden();
  await page.locator('#store-note').getByRole('button', { name: WORDS['sheet.open'] }).click();
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$22');
  await expect(bag(page)).toContainText(WORDS['tote.shipping']);
  await bag(page).locator('#store-checkout').click();
  await expect(page).toHaveURL(/\/cart\/c\/1\?key=pay$/);
  expect(s.cart()).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  expect(s.checkouts).toBe(1);
});

test('a small light glides into the tote, and the tote swings once', async ({ page }) => {
  await shop(page);
  await visit(page);
  await ready(page);
  /* Every place of the token is written down while it flies. */
  await page.evaluate(() => {
    window.way = []; window.goal = null; window.swings = 0;
    document.addEventListener('animationstart', e => { if (e.animationName === 'store-swing') window.swings++; });
    new MutationObserver(all => all.forEach(m => m.addedNodes.forEach(el => { if (!el.classList?.contains('token')) return; window.goal = ['--x2', '--y2'].map(name => parseFloat(el.style.getPropertyValue(name))); const see = () => { if (!el.isConnected) return; const r = el.getBoundingClientRect(); window.way.push([r.x + r.width / 2, r.y + r.height / 2]); requestAnimationFrame(see); }; see(); }))).observe(document.body, { childList: true, subtree: true });
  });
  const add = line(page, 'Ave Maria Tote Bag').locator('.line-add');
  await add.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const from = await add.boundingBox(), to = await tote(page).boundingBox();
  await add.click();
  await expect.poll(() => page.evaluate(() => window.swings)).toBe(1);
  const { way, goal } = await page.evaluate(() => ({ way: window.way, goal: window.goal })), near = ([x, y], box, far) => Math.abs(x - box.x - box.width / 2) < far && Math.abs(y - box.y - box.height / 2) < far;
  expect(near(way[0], from, 60), `it starts at the button: ${way[0]}`).toBe(true);
  expect(near(goal, to, 25), `it ends in the tote: ${goal}`).toBe(true); /* Its last picture may be far from there: a slow machine draws two of them. */
  await expect(page.locator('.token')).toHaveCount(0);
});

test('the filters count what is there, and an empty collection does not show', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { variantIds: { 'noah-ark-hoodie/L / Sand': 'gid://shopify/ProductVariant/71234567890123', 'noah-ark-hoodie/S / Sand': 'gid://shopify/ProductVariant/71234567890124' } });
  s.rows = [...CATALOG, ['noah-ark-hoodie', 'Noah Ark Hoodie', { 'L / Sand': 60, 'S / Black': 58, 'M / Black': 58, 'S / Sand': 60, '2XL / Black': 62 }, ['MS-Noah-tone_black-front.png', 'MS-Noah-tone_sand-front.png'], ['jesus-mary', 'winter']]];
  s.collections = [...COLLECTIONS, ['winter', 'Winter']];
  await visit(page);
  await ready(page);
  await expect(page.locator('#store-filters button')).toHaveText([`${WORDS['all.every']}15`, 'Saint Charbel4', 'Jesus & Mary5', 'Iron Sharpens Iron5', 'Winter1']);
  await page.locator('#store-filters button', { hasText: 'Saint Charbel' }).click();
  await expect(page.locator('#store-grid .card')).toHaveCount(4);
  await expect(page.locator('#store-filters button', { hasText: 'Saint Charbel' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#store-found')).toHaveText(say('all.found', { n: 4 }));
  /* A piece nobody made a scene for finds its room, its card and its sheet by itself. */
  await expect(page.locator('#candlelight .line').last()).toContainText('Noah Ark Hoodie');
  await page.locator('#store-filters button', { hasText: 'Winter' }).click();
  const hoodie = card(page, 'Noah Ark Hoodie');
  await expect(hoodie.locator('.frame.is-photo img')).toBeVisible();
  expect(await hoodie.locator('.pick').first().locator('label').allTextContents()).toEqual(['S', 'M', 'L', '2XL']);
  await hoodie.getByLabel('L', { exact: true }).check();
  await expect(hoodie.getByLabel('Black')).toBeChecked();
  await expect(hoodie.locator('.card-add')).toBeDisabled();
  await hoodie.getByLabel('Sand').check();
  await expect(hoodie.locator('.card-add')).toHaveText(/\$60$/);
  await hoodie.locator('.card-look').click();
  await expect(sheet(page).locator('.piece-elsewhere a')).toHaveAttribute('href', `${SHOP}/products/noah-ark-hoodie?variant=71234567890123`);
  await expect(sheet(page).locator('.stage-photos img')).toHaveCount(1);
  await sheet(page).getByLabel('S', { exact: true }).check();
  await expect(sheet(page).locator('.piece-elsewhere a')).toHaveAttribute('href', /variant=71234567890124$/);
});

test('one hundred and forty pieces arrive in order', async ({ page }, info) => {
  only(info, 'laptop');
  const many = Array.from({ length: 126 }, (_, i) => [`card-${i}`, `Prayer Card ${i}`, { '': 3 }, ['card-1.jpg'], ['home-gifts']]);
  const s = await shop(page, { rows: [...CATALOG, ...many] });
  await visit(page);
  await ready(page);
  await expect(page.locator('#store-grid .card')).toHaveCount(140);
  expect(s.asked.filter(x => x === 'catalog')).toHaveLength(2);
});

test('sold out, in preparation, and another currency are said truly', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { currency: 'EUR', closed: ['ave-maria-mug', id('jesus-saves-mug', '11 oz')] });
  await visit(page);
  await ready(page);
  await expect(line(page, 'Ave Maria Mug').locator('.line-price')).toHaveText(WORDS['list.out']);
  await expect(line(page, 'Ave Maria Mug').locator('.line-add')).toBeHidden();
  await expect(card(page, 'Ave Maria Mug').locator('.card-add')).toHaveCount(0);
  await expect(line(page, 'Saint Charbel Classic T-Shirt')).toContainText(WORDS['list.soon']);
  const jesus = card(page, 'Jesus Saves Mug');
  await expect(jesus.getByLabel('11 oz')).toBeDisabled();
  await expect(jesus.getByLabel('15 oz')).toBeChecked();
  await expect(jesus.locator('.card-add')).toHaveText(/€22$/);
  expect(await page.locator('main').innerText(), 'never dollars for another currency').not.toContain('$');
  await line(page, 'Saint Charbel Classic T-Shirt').locator('.line-look').click();
  await expect(sheet(page).locator('.buy-add')).toBeDisabled();
  await expect(sheet(page).locator('.buy-add')).toHaveAccessibleName(WORDS['list.soon']);
  expect(s.carts.size).toBe(0);
});

test('a currency nobody knows is written as it came', async ({ page }, info) => {
  only(info, 'laptop');
  await shop(page, { currency: 'PEARL' });
  await visit(page);
  await ready(page);
  await expect(card(page, 'Ave Maria Tote Bag').locator('.card-add')).toHaveText(/33\.00 PEARL$/);
});

/* ---- One piece in the hand ---- */
test('a piece has its own address: back closes it, a link opens it, the next piece takes its place', async ({ page }) => {
  await shop(page);
  await visit(page);
  await ready(page);
  const look = line(page, 'Ave Maria Mug').locator('.line-look');
  await look.click();
  await expect(page).toHaveURL(/\/store#ave-maria-mug$/);
  await expect(sheet(page).locator('.piece-name')).toBeFocused();
  await expect(sheet(page)).toHaveAccessibleName('Ave Maria Mug');
  await expect(sheet(page)).toContainText(WORDS['sheet.ships']);
  await expect(sheet(page).locator('.piece-measure')).toHaveText(WORDS['measure.mug-black.11-oz']);
  await sheet(page).getByLabel('15 oz').check();
  await expect(sheet(page).locator('.piece-measure')).toHaveText(WORDS['measure.mug-black.15-oz']);
  await sheet(page).locator('[data-step="1"]').click();
  await expect(sheet(page).locator('.piece-price')).toHaveText('$44');
  await expect(sheet(page).locator('.piece-with .card-name').last(), 'and the gift bag').toHaveText('Iron Sharpens Iron Gift Bag');
  await sheet(page).locator('.piece-with .card-look', { hasText: 'Jesus Saves Mug' }).click();
  await expect(page).toHaveURL(/#jesus-saves-mug$/);
  await expect(sheet(page).locator('.piece-name')).toHaveText('Jesus Saves Mug');
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(page).toHaveURL(/\/store$/);
  await expect(look, 'the focus returns to where it was').toBeFocused();
  await page.goForward();
  await expect(sheet(page).locator('.piece-name')).toHaveText('Jesus Saves Mug');
  /* A shared link in a new window. */
  const other = await page.context().newPage();
  await shop(other);
  await visit(other, '/store#iron-sharpens-iron-poster');
  await expect(sheet(other).locator('.piece-measure')).toHaveText('12 × 16 in (30.5 × 40.6 cm)');
  await sheet(other).locator('.sheet-close').click();
  await expect(sheet(other)).toBeHidden();
  await expect(other).toHaveURL(/\/store$/);
  await other.close();
});

test('the chosen size goes with the piece: from the card to the sheet, to the tote and back', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  await visit(page);
  await ready(page);
  await card(page, 'Saint Charbel Prayer Mug').getByLabel('20 oz').check();
  await card(page, 'Saint Charbel Prayer Mug').locator('.card-look').click();
  await expect(sheet(page).getByLabel('20 oz')).toBeChecked();
  await expect(sheet(page).locator('.piece-price')).toHaveText('$26');
  await sheet(page).getByLabel('15 oz').check();
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  await expect(bag(page).locator('.bag-line')).toContainText('15 oz');
  await bag(page).locator('.sheet-close').click();
  await expect(sheet(page).getByLabel('15 oz')).toBeChecked();
  await expect.poll(() => s.cart()).toEqual({ 'saint-charbel-prayer-mug/15 oz': 1 });
});

test('a second view lies over the first and never moves the card', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await visit(page);
  await ready(page);
  const frame = card(page, 'Ave Maria Mug').locator('.frame'), look = card(page, 'Ave Maria Mug').locator('.card-look');
  await look.scrollIntoViewIfNeeded();
  const before = await look.boundingBox();
  await look.dispatchEvent('pointerenter', { pointerType: 'touch' });
  await page.waitForTimeout(300);
  expect(await frame.locator('.other').count(), 'a finger asks for nothing').toBe(0);
  if (info.project.name === 'laptop') {
    await page.reload();
    await ready(page);
    await look.hover();
    await expect(frame.locator('.other')).toHaveCSS('opacity', '1');
    await expect(frame.locator('.other')).toHaveAttribute('src', '/media/store/shots/ave-maria-mug-2.webp');
  } else {
    /* Even if a second view comes to a phone, it stays unseen. */
    await frame.evaluate(el => { const img = document.createElement('img'); img.className = 'other'; img.src = '/media/store/shots/ave-maria-mug-2.webp'; el.append(img); return img.decode(); });
    await expect(frame.locator('.other')).toHaveCSS('opacity', '0');
  }
  const after = await look.boundingBox();
  expect([after.width, after.height]).toEqual([before.width, before.height]);
});

test('the photographs belong to the chosen size and begin with the motif', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await visit(page, '/store#ave-maria-mug');
  const photos = sheet(page).locator('.stage-photos img');
  await expect(photos).toHaveCount(3);
  await expect(photos.first()).toHaveAttribute('src', /11-oz-handle-on-left/);
  await expect(photos.first()).toHaveAttribute('alt', say('sheet.photo', { name: 'Ave Maria Mug', n: 1, all: 3 }));
  await sheet(page).getByLabel('15 oz').check();
  await expect(photos.first()).toHaveAttribute('src', /15-oz-handle-on-left/);
  await sheet(page).locator('.stage-modes button').click();
  await expect(photos.first()).toBeVisible();
  await sheet(page).locator('.stage-arrow.is-next').click();
  await expect(photos.nth(1)).toBeInViewport({ ratio: .5 });
  /* The address of every picture is Shopify's own, and small enough for the screen. */
  for (const src of await photos.evaluateAll(all => all.map(i => i.srcset))) expect(src).toMatch(/^https:\/\/cdn\.shopify\.com\/.*width=500 500w/);
});

test('the care of the tumbler is said before it is bought', async ({ page }, info) => {
  only(info, 'laptop');
  await shop(page);
  await visit(page, '/store#pray-for-us-tumbler');
  await expect(sheet(page).locator('.piece-facts')).toContainText(WORDS['facts.tumbler.2']);
  await expect(sheet(page).locator('.piece-facts')).toContainText(WORDS['facts.tumbler.3']);
  /* What matters most stands above the button, without scrolling. */
  await expect(sheet(page).locator('.buy-fact')).toBeInViewport({ ratio: 1 });
  await expect(sheet(page).locator('.buy-fact')).toHaveText(`${WORDS['fact.tumbler']} ${WORDS['fact.arrives']}`);
});

test('what goes well with a piece is never seen in half, and the ivory ground reaches to the end', async ({ page }, info) => {
  only(info, 'laptop', 'wide-desktop', 'phone');
  await shop(page);
  for (const handle of ['ave-maria-mug', 'saint-charbel-organic-tote-bag', 'iron-sharpens-iron-poster']) {
    await visit(page, `/store#${handle}`);
    await expect(sheet(page).locator('.piece-with li').first()).toBeVisible();
    await page.waitForTimeout(900);
    const seen = await sheet(page).evaluate(el => {
      const box = find => el.querySelector(find).getBoundingClientRect(), edge = box('.buy').top, title = box('.piece-with-title'), row = box('.piece-with'), words = box('.sheet-words');
      return { half: title.top < edge && row.bottom > edge, ground: words.bottom >= row.bottom };
    });
    expect(seen, handle).toEqual({ half: false, ground: true });
    await page.goto('about:blank');
  }
});

test('a link to a friend carries the public address', async ({ page }, info) => {
  only(info, 'laptop');
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } }));
  await shop(page);
  await visit(page, '/store#ave-maria-mug');
  await sheet(page).getByRole('button', { name: WORDS['sheet.share'] }).click();
  await expect(sheet(page).locator('.piece-share span')).toHaveText(WORDS['sheet.shared']);
  expect(await page.evaluate(() => window.copied)).toBe('https://marsharbel.com/store#ave-maria-mug');
});

/* ---- The tote ---- */
test('the tote answers at once: number, sum, remove, put back, and it is still there tomorrow', async ({ page }) => {
  const s = await shop(page);
  await visit(page);
  await ready(page);
  await card(page, 'Saint Charbel Prayer Mug').getByLabel('20 oz').check();
  await card(page, 'Saint Charbel Prayer Mug').locator('.card-add').click();
  await line(page, 'Ave Maria Tote Bag').locator('.line-add').click();
  await expect(tote(page)).toHaveAccessibleName(say('tote.many', { n: 2 }));
  await openTote(page);
  await expect(page).toHaveURL(/#bag$/);
  const rows = bag(page).locator('.bag-line');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('20 oz');
  await rows.first().locator('[data-step="1"]').click();
  await expect(rows.first().locator('.bag-price')).toHaveText('$52');
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$85');
  await rows.first().locator('.quiet').click();
  await expect(bag(page).locator('.bag-out')).toContainText(say('tote.removed', { name: 'Saint Charbel Prayer Mug' }));
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$33');
  await bag(page).getByRole('button', { name: WORDS['tote.undo'] }).click();
  await expect(rows.first(), 'at its old place, with its old number').toContainText('Saint Charbel Prayer Mug');
  await expect(rows.first().locator('output')).toHaveText('2');
  await expect.poll(() => s.cart()).toEqual({ 'saint-charbel-prayer-mug/20 oz': 2, 'ave-maria-tote-bag': 1 });
  await page.reload();
  await expect(rows).toHaveCount(2);
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$85');
  await page.keyboard.press('Escape');
  await expect(bag(page)).toBeHidden();
  await expect(tote(page)).toHaveAccessibleName(say('tote.many', { n: 3 }));
  await expect(tote(page).locator('.sc-menu-held')).toHaveText('3');
});

test('the tote opened from a piece leads back to that piece', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await visit(page);
  await ready(page);
  await line(page, 'Jesus Saves Mug').locator('.line-look').click();
  await sheet(page).locator('.buy-add').click();
  await expect(sheet(page).locator('.buy-add')).toContainText(WORDS['sheet.added']);
  await sheet(page).locator('.buy .note button').click();
  await expect(bag(page).locator('.bag-line')).toHaveCount(1);
  await bag(page).locator('.sheet-close').click();
  await expect(sheet(page).locator('.piece-name')).toHaveText('Jesus Saves Mug');
  await sheet(page).locator('.sheet-close').click();
  await expect(sheet(page)).toBeHidden();
  await expect(page).toHaveURL(/\/store$/);
});

test('fast presses on a slow line end in one right cart', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  await visit(page);
  await ready(page);
  s.slow = 700;
  const add = line(page, 'Ave Maria Mug').locator('.line-add');
  await add.click();
  await expect(tote(page), 'before the shop has answered').toHaveAccessibleName(say('tote.one'), { timeout: 300 });
  await add.click();
  await add.click();
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await openTote(page);
  await bag(page).locator('.bag-line').first().locator('[data-step="1"]').click();
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$132');
  await expect.poll(() => s.cart(), { timeout: 10000 }).toEqual({ 'ave-maria-mug/11 oz': 4, 'pray-for-us-tumbler': 1 });
  expect(s.carts.size, 'one cart, however fast the presses').toBe(1);
});

test('a cart that ran out is filled again; one that was paid is empty', async ({ page }, info) => {
  only(info, 'laptop');
  const s = await shop(page);
  await visit(page);
  await line(page, 'Ave Maria Mug').locator('.line-add').click();
  await expect.poll(() => s.cart()).toEqual({ 'ave-maria-mug/11 oz': 1 });
  /* It runs out while the page is open. */
  s.carts.clear();
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect.poll(() => s.cart()).toEqual({ 'pray-for-us-tumbler': 1, 'ave-maria-mug/11 oz': 1 });
  await expect(tote(page)).toHaveAccessibleName(say('tote.many', { n: 2 }));
  /* It runs out between two visits. */
  s.carts.clear();
  await page.reload();
  await expect.poll(() => s.cart()).toEqual({ 'ave-maria-mug/11 oz': 1, 'pray-for-us-tumbler': 1 });
  /* It is paid: the shop forgets the cart after the checkout. */
  await openTote(page);
  await bag(page).locator('#store-checkout').click();
  await expect(page).toHaveURL(/\/cart\/c\//);
  s.carts.clear();
  await visit(page);
  await expect(tote(page)).toHaveAccessibleName(WORDS['tote.none']);
});

test('the shop has fewer than asked for, and says so', async ({ page }, info) => {
  only(info, 'laptop');
  const s = await shop(page, { few: { [id('ave-maria-tote-bag', '')]: 2 } });
  await visit(page);
  const add = line(page, 'Ave Maria Tote Bag').locator('.line-add');
  for (let i = 0; i < 4; i++) await add.click();
  await expect(page.locator('#store-note')).toContainText(say('trouble.fewer', { name: 'Ave Maria Tote Bag', n: 2 }));
  await expect(tote(page)).toHaveAccessibleName(say('tote.many', { n: 2 }));
  expect(s.cart()).toEqual({ 'ave-maria-tote-bag': 2 });
  /* Later the piece leaves the shop altogether. */
  s.rows = CATALOG.filter(x => x[0] !== 'pray-for-us-tumbler');
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect(page.locator('#store-note')).toContainText(say('trouble.gone', { name: 'Pray For Us Tumbler' }));
  await expect(tote(page)).toHaveAccessibleName(say('tote.many', { n: 2 }));
});

/* ---- When something does not work ---- */
test('the shop does not answer: every piece still has a way, and trying again works', async ({ page }) => {
  const s = await shop(page);
  s.down = true;
  const errors = await visit(page);
  await expect(page.locator('#store-shut')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#store-shut')).toContainText(WORDS['trouble.shop']);
  await expect(page.locator('#store-shut').getByRole('link')).toHaveAttribute('href', `${SHOP}/collections/all`);
  await expect(page.locator('.line')).toHaveCount(14);
  await expect(line(page, 'Ave Maria Mug').locator('.line-look')).toHaveAttribute('href', `${SHOP}/products/ave-maria-mug`);
  s.down = false;
  await page.locator('#store-again').click();
  await ready(page);
  await expect(page.locator('#store-shut')).toBeHidden();
  await expect(line(page, 'Ave Maria Mug').locator('.line-price')).toContainText('$22');
  expect(errors).toEqual([]);
});

test('an empty shop says that it cannot be reached, and every piece keeps its place', async ({ page }, info) => {
  only(info, 'phone');
  await shop(page, { rows: [] });
  await visit(page);
  await expect(page.locator('#store-shut')).toContainText(WORDS['trouble.shop']);
  await expect(page.locator('.line:visible')).toHaveCount(14);
});

test('a shop that never answers does not keep anybody waiting', async ({ page }, info) => {
  only(info, 'laptop');
  /* The test ends the wait itself, after it has seen the waiting places: no clock to race a slow load. */
  await page.addInitScript(() => { window.waits = []; window.waiting = []; AbortSignal.timeout = ms => { window.waits.push(ms); const c = new AbortController(); window.waiting.push(c); return c.signal; }; });
  const s = await shop(page);
  s.slow = 20000;
  await visit(page);
  await expect(page.locator('#store-grid .is-waiting').first(), 'the places of the cards wait').toBeVisible();
  await page.evaluate(() => window.waiting.forEach(c => c.abort(new DOMException('signal timed out', 'TimeoutError'))));
  await expect(page.locator('#store-shut')).toBeVisible({ timeout: 4000 });
  expect(await page.evaluate(() => window.waits), 'one question, fifteen seconds').toEqual([15000]);
  await expect(page.locator('.line:visible')).toHaveCount(14);
});

test('the shop goes away while someone is choosing: nothing is lost', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  await visit(page);
  await ready(page);
  s.down = true;
  await line(page, 'Jesus Saves Tote Bag').locator('.line-add').click();
  await expect(tote(page)).toHaveAccessibleName(say('tote.one'));
  await expect(page.locator('#store-note')).toContainText(WORDS['trouble.tote'], { timeout: 8000 });
  await openTote(page);
  await expect(bag(page).locator('.bag-line')).toHaveCount(1);
  await bag(page).locator('#store-checkout').click();
  await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.tote'], { timeout: 8000 });
  await expect(page, 'nobody is sent to a broken checkout').toHaveURL(/#bag$/);
  await page.reload();
  await expect(bag(page).locator('.bag-line'), 'remembered on this device').toHaveCount(1);
  s.down = false;
  await bag(page).locator('#store-checkout').click();
  await expect(page).toHaveURL(/\/cart\/c\/1/, { timeout: 10000 });
  expect(s.cart()).toEqual({ 'jesus-saves-tote-bag': 1 });
});

test('without JavaScript the page says how to reach the shop, and every piece is a link', async ({ browser, baseURL }, info) => {
  only(info, 'phone', 'laptop');
  const context = await browser.newContext({ baseURL, viewport: info.project.use.viewport, javaScriptEnabled: false });
  await context.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), r => r.abort());
  const page = await context.newPage();
  await page.goto('/store');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(WORDS['opening.title']);
  await expect(page.locator('.strip-rooms a[href="#vespers"]')).toHaveText(WORDS['strip.adults']);
  await expect(page.locator('.strip-rooms a[href="#kids"]')).toHaveText(WORDS['strip.kids']);
  await expect(page.locator('#kids .room-kicker')).toHaveText(WORDS['preview.kids.status']);
  await expect(page.locator('#store-plain')).toContainText(WORDS['all.plain']);
  await expect(page.locator('#store-plain a')).toHaveAttribute('href', `${SHOP}/collections/all`);
  await expect(page.locator('.line-look:visible')).toHaveCount(14);
  expect(await page.locator('.line-look').evaluateAll(all => all.every(a => a.href.startsWith('https://aca2dx-ts.myshopify.com/products/')))).toBe(true);
  await expect(page.locator('.line-add:visible, [data-tote]:visible, dialog:visible')).toHaveCount(0);
  await context.close();
});

/* ---- For every visitor ---- */
test('the whole purchase with the keyboard alone', async ({ page }, info) => {
  only(info, 'laptop');
  const s = await shop(page);
  await visit(page);
  await ready(page);
  await line(page, 'Ave Maria Mug').locator('.line-look').focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page).locator('.piece-name')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sheet(page).getByLabel('11 oz')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(sheet(page).getByLabel('15 oz')).toBeChecked();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog[open]')), 'the focus stays in the sheet').toBe(true);
  }
  await sheet(page).locator('.buy-add').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(sheet(page).locator('.buy-tote')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bag(page).locator('#bag-title')).toBeFocused();
  await bag(page).locator('.bag-line .quiet').focus();
  await page.keyboard.press('Enter');
  await expect(bag(page).getByRole('button', { name: WORDS['tote.undo'] })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bag(page).locator('.bag-line .quiet')).toBeFocused();
  await bag(page).locator('#store-checkout').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.cart()).toEqual({ 'ave-maria-mug/15 oz': 1 });
});

test('no serious fault for assistive technology, on the page and in both sheets', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shop(page);
  await visit(page);
  await ready(page);
  const check = async state => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`), state).toEqual([]);
  };
  await check('the page');
  await card(page, 'Saint Charbel Winter Chapel Mug').locator('.card-look').click();
  await expect(sheet(page).locator('.piece-price')).toHaveText('$22');
  await check('a piece');
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  await expect(bag(page).locator('.bag-line')).toHaveCount(1);
  await check('the tote');
  await bag(page).locator('.bag-line .quiet').click();
  await check('the empty tote');
});

test('nothing leaves the screen, nothing is too small to press, no piece is cut from its picture', async ({ page }) => {
  await shop(page);
  await visit(page);
  await ready(page);
  await expect.poll(() => page.locator('.thing').count()).toBeGreaterThan(8);
  const report = await page.evaluate(() => {
    const seen = el => el.checkVisibility() && el.getBoundingClientRect().width > 0, box = el => el.getBoundingClientRect();
    const small = [...document.querySelectorAll('main :is(button, a[href], .pick label), .strip :is(a, button)')].filter(seen).filter(el => box(el).height < 43.5 || box(el).width < 43.5).map(el => `${el.className} ${el.textContent.trim().slice(0, 30)} ${Math.round(box(el).width)}x${Math.round(box(el).height)}`);
    const cut = [...document.querySelectorAll('.thing')].filter(el => box(el).left < -1 || box(el).right > innerWidth + 1).map(el => el.dataset.handle);
    const lost = [...document.querySelectorAll('.room-words > *, .line-name, .card-name, .promise p, .store-title')].filter(seen).filter(el => box(el).left < 0 || box(el).right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline').map(el => el.textContent);
    return { wide: document.documentElement.scrollWidth - innerWidth, small, cut, lost };
  });
  expect(report).toEqual({ wide: 0, small: [], cut: [], lost: [] });
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-look').click();
  await expect(sheet(page).locator('.buy-add')).toBeInViewport({ ratio: 1 });
  const small = await sheet(page).locator('button, a[href], .pick label').evaluateAll(all => all.filter(el => el.checkVisibility() && el.getBoundingClientRect().width).filter(el => el.getBoundingClientRect().height < 39.5 || el.getBoundingClientRect().width < 43.5).map(el => el.className + el.textContent.trim()));
  expect(small).toEqual([]);
});

/* What a visitor can do to the bar, in any order. The cart is one single sign, and it is in the window after every step. */
test('whatever a visitor does, one cart is in sight and nothing lies on it', async ({ page }, info) => {
  test.skip(!['phone', 'small-phone', 'tablet', 'laptop'].includes(info.project.name), 'two phones, a tablet and a computer');
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // every state at once, without its way
  await shop(page);
  await visit(page);
  await ready(page);
  await expect(page.locator('html')).toHaveClass(/sc-menu/);
  let seed = 1898;
  const random = n => (seed = seed * 16807 % 2147483647) % n, size = page.viewportSize(), done = [], wrong = [];
  const settle = () => page.evaluate(async () => {
    const picture = () => new Promise(done => requestAnimationFrame(done));
    for (let i = 0; i < 4; i++) await picture();
    await Promise.all(['.topbar', '.strip'].flatMap(name => document.querySelector(name).getAnimations({ subtree: true })).filter(way => way.effect.getComputedTiming().endTime < 2000).map(way => way.finished.catch(() => {})));
    await picture();
  });
  const look = () => page.evaluate(() => {
    const seen = el => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }), all = [...document.querySelectorAll('.sc-menu-tote, .strip [data-tote]')].filter(seen).map(el => el.getBoundingClientRect()).filter(r => r.top + r.height / 2 >= 0 && r.top + r.height / 2 < innerHeight);
    const r = all[0], hit = r && document.elementFromPoint(r.x + r.width / 2, Math.max(1, r.y + r.height / 2)), strip = document.querySelector('.strip'), names = strip.querySelector('a').getBoundingClientRect(), bar = document.querySelector('.sc-menu-btn').getBoundingClientRect();
    return { carts: all.length, free: !!hit?.closest('.sc-menu-tote, .skip-link:focus') || (hit ? hit.outerHTML.slice(0, 90) : 'nothing'), inside: !!r && r.left >= 0 && r.right <= innerWidth + 1, named: !seen(strip) || document.documentElement.matches('.sc-menu-open') || names.bottom < 0 || bar.bottom <= names.top + 12 };
  });
  const things = {
    down: async () => { const by = 20 + random(900); await page.evaluate(y => scrollBy({ top: y, behavior: 'instant' }), by); return by; },
    up: async () => { const by = 20 + random(900); await page.evaluate(y => scrollBy({ top: -y, behavior: 'instant' }), by); return by; },
    inch: async () => { const by = random(80) - 30; await page.evaluate(y => scrollBy({ top: y, behavior: 'instant' }), by); return by; },
    top: async () => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })),
    nearTop: async () => { const y = random(120); await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); return y; },
    end: async () => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })),
    letters: async () => { const size = ['100%', '150%', '200%'][random(3)]; await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), size); return size; },
    turn: async () => { const now = page.viewportSize(); await page.setViewportSize(now.width === size.width ? { width: size.height, height: size.width } : size); return page.viewportSize().width; },
    tab: async () => { for (let i = 0; i <= random(3); i++) await page.keyboard.press('Tab'); },
    leave: async () => page.evaluate(() => document.activeElement.blur()),
    menu: async () => { await page.locator('.sc-menu-btn').evaluate(el => el.click()); await settle(); await page.keyboard.press('Escape'); },
    cart: async () => { await page.locator('.sc-menu-tote').evaluate(el => el.click()); await expect(bag(page)).toBeVisible(); await page.keyboard.press('Escape'); await expect(bag(page)).toBeHidden(); }
  };
  const names = Object.keys(things);
  for (let i = 0; i < 90; i++) {
    const name = names[random(names.length)];
    done.push(`${name} ${await things[name]() ?? ''}`.trim());
    await settle();
    const now = await look();
    if (now.carts !== 1 || now.free !== true || !now.inside || !now.named) wrong.push({ ...now, after: done.slice(-6).join(', '), y: await page.evaluate(() => Math.round(scrollY)), names: await page.evaluate(() => document.documentElement.className) });
  }
  expect(wrong.slice(0, 5)).toEqual([]);
});

test('"See everything" leads to the pieces, also past a piece and from another page', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one phone and one computer');
  await shop(page);
  for (const way of ['the bar', 'a piece', 'an address']) {
    await visit(page, way === 'an address' ? '/store#bag' : undefined);
    await ready(page);
    if (way === 'the bar') await openTote(page);
    if (way === 'a piece') { await line(page, 'Saint Charbel Prayer Mug').locator('.line-look').click(); await sheet(page).locator('.buy-tote').click(); }
    await expect(bag(page)).toBeVisible();
    await bag(page).getByRole('button', { name: WORDS['opening.button'] }).click();
    await expect(page.locator('dialog[open]'), way).toHaveCount(0);
    await expect(page, way).toHaveURL(/\/store$/);
    await expect.poll(() => page.locator('#everything').evaluate(el => Math.abs(el.getBoundingClientRect().top) < 120), { message: way }).toBe(true);
  }
});

test('large letters leave room for the pieces in the open tote', async ({ page }, info) => {
  test.skip(!['phone', 'small-phone', 'laptop'].includes(info.project.name), 'two phones and one computer');
  await shop(page);
  await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Winter Chapel Mug').locator('.line-add').click();
  await openTote(page);
  for (const size of ['150%', '200%']) {
    await page.addStyleTag({ content: `html{font-size:${size} !important}` });
    await page.waitForTimeout(300);
    const room = await bag(page).evaluate(el => {
      const panel = el.querySelector('.sheet-panel'), scroll = el.querySelector('.sheet-scroll'), row = el.querySelector('.bag-line'), name = el.querySelector('.bag-name');
      row.scrollIntoView({ block: 'center' });
      const inside = r => Math.min(r.bottom, scroll.getBoundingClientRect().bottom, innerHeight) - Math.max(r.top, scroll.getBoundingClientRect().top, 0);
      return { row: inside(row.getBoundingClientRect()), wide: panel.scrollWidth - panel.clientWidth, broken: /\S{30,}/.test(name.textContent) };
    });
    expect(room.row, size).toBeGreaterThan(120);
    expect(room.wide, size).toBeLessThanOrEqual(1);
    for (const part of ['.quiet', '[data-step="1"]', '.bag-checkout']) { await bag(page).locator(part).scrollIntoViewIfNeeded(); await expect(bag(page).locator(part), `${part} at ${size}`).toBeInViewport({ ratio: .9 }); }
  }
});

test('the tote is always within reach', async ({ page }) => {
  await shop(page);
  await visit(page);
  await ready(page);
  for (const place of ['#morning', '#candlelight', '#bench', '#everything', '.policies']) {
    await page.locator(place).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(450);
    expect(await tote(page).evaluate(el => { const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom < innerHeight && el.contains(hit); }), place).toBe(true);
  }
  /* The names of the rooms come back with the first bit of the way up. */
  const room = async word => {
    await page.evaluate(async () => { for (let i = 0; i < 4; i++) { scrollBy({ top: -12, behavior: 'instant' }); await new Promise(done => requestAnimationFrame(done)); } });
    await page.locator('.strip-rooms a', { hasText: WORDS[word] }).click();
  };
  await room('strip.candle');
  await expect(page.locator('.strip-rooms a[aria-current]')).toHaveText(WORDS['strip.candle']);
  await expect(page.locator('#candle-title')).toBeInViewport();
  /* Down or up: a jump lands with the words free of the bar and the strip. */
  for (const word of ['strip.all', 'strip.candle', 'strip.forge']) {
    await room(word);
    await expect.poll(() => page.evaluate(name => { const strip = document.querySelector('.strip'), foot = Math.max(document.querySelector('.sc-menu-btn').getBoundingClientRect().bottom + 6, strip.checkVisibility({ visibilityProperty: true }) ? strip.getBoundingClientRect().bottom : 0), y = document.querySelector(name === 'all' ? '#everything h2' : `.room-${name} .room-kicker`).getBoundingClientRect().top - foot; return y > 8 && y < innerHeight / 2; }, word.slice(6)), word).toBe(true);
  }
});

test('large letters on a small phone cut no word', async ({ page }, info) => {
  only(info, 'small-phone');
  await shop(page);
  await visit(page);
  await ready(page);
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.waitForTimeout(300);
  /* The switch of the light never lies on the button. Without the living light there is none: then its place is measured. */
  expect(await page.evaluate(() => {
    const room = document.querySelector('.room-morning .room-list'), light = room.querySelector('.light') || room.appendChild(Object.assign(document.createElement('div'), { className: 'light', textContent: 'Morning Vigil', style: 'height:44px' }));
    const a = document.querySelector('.room-morning .room-step .step').getBoundingClientRect(), b = light.getBoundingClientRect();
    return a.bottom <= b.top || b.bottom <= a.top;
  })).toBe(true);
  const cut = () => page.evaluate(() => [...document.querySelectorAll('main :is(h1, h2, h3, p, a, button, .line-name, .line-price), dialog[open] :is(h2, h3, p, button, li)')].filter(el => el.checkVisibility() && el.getBoundingClientRect().width > 1 && !el.closest('.all-filters, .sr')).filter(el => el.getBoundingClientRect().right > innerWidth + 1 || el.getBoundingClientRect().left < -1).map(el => `${el.className} ${el.textContent.trim().slice(0, 40)}`));
  expect(await cut()).toEqual([]);
  await line(page, 'Saint Charbel Winter Chapel Mug').locator('.line-look').click();
  await expect(sheet(page).locator('.piece-price')).toHaveText('$22');
  expect(await cut()).toEqual([]);
});

test('the page stands still while it loads', async ({ page }, info) => {
  only(info, 'phone', 'laptop', 'tablet');
  const s = await shop(page);
  s.slow = 400;
  await page.addInitScript(() => { window.moved = []; new PerformanceObserver(list => list.getEntries().forEach(e => { if (!e.hadRecentInput) window.moved.push([Math.round(e.value * 1e4) / 1e4, e.sources.map(x => x.node?.className || x.node?.nodeName).join(' ')]); })).observe({ type: 'layout-shift', buffered: true }); });
  await visit(page);
  await ready(page);
  await page.waitForTimeout(600);
  expect((await page.evaluate(() => window.moved)).filter(([value, what]) => value > .001 && !/^(brand|nav-parent|sc-|scs-)/.test(what))).toEqual([]);
});

/* ---- The living light. A stand-in engine, because test machines have no graphics card ---- */
const ENGINE = fs.readFileSync(path.join(ROOT, 'store3d.js'), 'utf8') + `\nwindow.log = []; window.engines = [];
  const make = (kind, canvas, o) => { const e = { onLost: null }; for (const f of ['pointer', 'scroll', 'hour', 'light', 'glow', 'size', 'turn', 'zoom', 'side', 'pause', 'play', 'destroy']) e[f] = (...a) => { window.log.push([kind, f, ...a]); }; e.ready = () => new Promise(done => setTimeout(() => done(window.engineFails ? false : true), 60)); e.kind = kind; e.options = { ...o, still: undefined }; window.log.push([kind, 'born', e.options]); window.engines.push(e); return e; };
  window.scStore3D = { gestures: window.scStore3D.gestures, lightRooms: window.scStore3D.lightRooms, can: () => !window.noGraphics, vigil: () => Number(!!window.night), rooms: (c, o) => make('room', c, o), thing: (c, o) => make('thing', c, o) };`;
const engine = page => page.route('**/store3d.js*', r => r.fulfill({ contentType: 'text/javascript', body: ENGINE }));
const log = (page, ...want) => page.evaluate(w => window.log.filter(x => w.every((v, i) => x[i] === v)), want);

test('stills first; then the light lives, rests under a sheet, and falls back without a trace', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await engine(page);
  await shop(page);
  await visit(page);
  await expect(page.locator('#morning')).toHaveClass(/is-alive/, { timeout: 10000 });
  await expect(page.locator('#morning .flame').first(), 'the living flames take over').toHaveCSS('opacity', '0');
  expect((await log(page, 'room', 'born'))[0][2]).toMatchObject({ room: 'morning', view: await wideScreen(page) ? 'l' : 'p' });
  expect((await log(page, 'room', 'hour')).length, 'the hour tints the room').toBeGreaterThan(0);
  expect(await log(page, 'room', 'light'), 'and only the switch decides').toHaveLength(0);
  const lamp = page.locator('#morning .light'), late = lamp.getByRole('button', { name: WORDS['light.vigil'] });
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.wheel(0, 60);
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  expect((await log(page, 'room', 'light')).at(-1)[2]).toBe(1);
  await expect(page.locator('#morning')).toHaveClass(/is-late/);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-look').click();
  await expect(sheet(page).locator('.stage')).toHaveClass(/is-alive/);
  expect((await log(page, 'room', 'pause')).length).toBeGreaterThan(0);
  expect((await log(page, 'thing', 'born'))[0][2]).toMatchObject({ handle: 'saint-charbel-prayer-mug', size: '11 oz', room: 'morning' });
  expect((await log(page, 'thing', 'light')).at(-1)[2], 'a piece stands in the light of its room').toBe(1);
  await sheet(page).getByLabel('20 oz').check();
  expect(await log(page, 'thing', 'size', '20 oz')).toHaveLength(1);
  await sheet(page).getByRole('button', { name: WORDS['sheet.back'] }).click();
  expect(await log(page, 'thing', 'side', 'back')).toHaveLength(1);
  const canvas = sheet(page).locator('.stage-canvas');
  await expect(canvas).toHaveAccessibleName(`Saint Charbel Prayer Mug ${WORDS['sheet.keys']}`);
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 100, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 80, { steps: 4 });
  await page.mouse.up();
  const turns = await log(page, 'thing', 'turn');
  expect(turns.length).toBeGreaterThan(2);
  expect(turns.every(([, , x]) => x > 0 && x < 3), 'in small angles, never in pixels').toBe(true);
  await expect(sheet(page).locator('.stage-hint'), 'the hint has done its work').toHaveCSS('opacity', '0');
  await canvas.dblclick({ position: { x: 90, y: 90 } });
  await canvas.dblclick({ position: { x: 90, y: 90 } });
  expect((await log(page, 'thing', 'zoom')).map(x => x[2]), 'closer, and back').toEqual([1.8, 1]);
  await sheet(page).getByRole('button', { name: WORDS['sheet.photos'] }).click();
  await expect(sheet(page).locator('.stage-photos img').first()).toBeVisible();
  expect((await log(page, 'thing', 'pause')).length).toBeGreaterThan(0);
  await sheet(page).getByRole('button', { name: WORDS['sheet.piece'] }).click();
  await page.evaluate(() => window.engines.find(e => e.kind === 'thing').onLost());
  await expect(sheet(page).locator('.stage')).not.toHaveClass(/is-alive/);
  await expect(sheet(page).locator('.stage-sides, .stage .light')).toHaveCount(1);
  await sheet(page).locator('.sheet-close').click();
  await expect(sheet(page)).toBeHidden();
  expect((await log(page, 'room', 'play')).length).toBeGreaterThan(0);
  await page.evaluate(() => window.engines.filter(e => e.kind === 'room').forEach(e => e.onLost()));
  await expect(page.locator('#morning')).not.toHaveClass(/is-alive/);
  await expect(page.locator('#morning .room-view canvas, #morning .light')).toHaveCount(0);
  await expect(page.locator('#morning .room-view img')).toBeVisible();
});

test('the evening comes slowly over a bright room, every room keeps its own light, and the words can always be read', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  /* The page itself writes down every picture from the first one on, and the moment in which the evening begins. A question from outside comes too late for the short bright time when the machine is busy. */
  await page.addInitScript(() => {
    window.night = true; window.hours = []; window.took = 0;
    const light = color => { const [r, g, b] = color.match(/[\d.]+/g).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const look = () => {
      const el = document.querySelector('link[href*="store.css"]')?.sheet && document.querySelector('#morning .room-title');
      if (!el) return; // Before the styles have come nobody sees anything.
      const box = el.closest('.room'), stage = el.closest('.room-stage'), under = getComputedStyle(stage).display === 'contents' ? box : stage, a = light(getComputedStyle(el).color), b = light(getComputedStyle(under).backgroundColor);
      window.hours.push({ at: performance.now(), evening: box.matches('.is-vigil'), ground: b, contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) });
    };
    new MutationObserver(all => { if (all.some(m => m.target.id === 'morning')) look(); }).observe(document, { attributes: true, attributeFilter: ['class'], subtree: true });
    addEventListener('transitionend', e => { if (e.propertyName === 'background-color' && e.target.matches('.room-morning, .room-morning > .room-stage')) window.took = e.elapsedTime; }, true);
    requestAnimationFrame(function every() { look(); requestAnimationFrame(every); });
  });
  await engine(page);
  await shop(page);
  await visit(page);
  const room = page.locator('#morning');
  await expect.poll(() => page.evaluate(() => { const now = window.hours.at(-1); return now?.evening ? now.ground : 1; }), { message: 'then it is evening', timeout: 20000 }).toBeLessThan(.02);
  await expect(room).toHaveClass(/is-late/);
  await expect.poll(() => page.evaluate(() => window.took), 'slowly').toBeGreaterThan(1);
  const hours = await page.evaluate(() => window.hours), day = hours.filter(x => !x.evening), poor = hours.filter(x => x.contrast < 3);
  expect(hours[0].ground, 'the first thing anybody sees is light').toBeGreaterThan(.8);
  expect(Math.min(...day.map(x => x.ground)), 'it stays so until the evening').toBeGreaterThan(.8); /* On a busy machine the evening begins with the first picture. */
  expect(hours.find(x => x.evening).ground, 'and the evening begins in it').toBeGreaterThan(.8);
  expect(poor.length <= 4 || poor.at(-1).at - poor[0].at < 600, `only while the words turn, at half time, is there less: ${poor.length} pictures`).toBe(true);
  /* A press in one room leaves the others alone. */
  await expect(room.getByRole('button', { name: WORDS['light.vigil'] })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#candlelight').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  const candle = page.locator('#candlelight .light');
  await expect(candle.getByRole('button', { name: WORDS['light.vigil'] })).toHaveAttribute('aria-pressed', 'true');
  await candle.getByRole('button', { name: WORDS['light.day'] }).click();
  await expect(candle.getByRole('button', { name: WORDS['light.day'] })).toHaveAttribute('aria-pressed', 'true');
  expect(await log(page, 'room', 'light')).toEqual([['room', 'light', 0]]);
  await expect(room).toHaveClass(/is-late/);
});

test('the rooms stand on their own ground in the first picture, also when their styles come late', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await page.route('**/store.css*', async r => { await new Promise(done => setTimeout(done, 400)); await r.continue(); });
  /* Now and then a browser works out the page before all its styles have come. Here somebody asks for it. */
  await page.addInitScript(() => setTimeout(function look() {
    if (!document.querySelector('link[href*="store.css"]')?.sheet) { document.querySelectorAll('.room, .room-stage, .room-title').forEach(el => getComputedStyle(el).color); return setTimeout(look, 10); }
    const colors = (all, key) => [...document.querySelectorAll(all)].map(el => getComputedStyle(el)[key]);
    window.first = { rooms: colors('.room', 'backgroundColor'), stages: colors('.room-stage', 'backgroundColor'), words: colors('.room-title', 'color') };
  }, 10));
  await shop(page);
  await visit(page, '/store#candlelight');
  /* Morning is light with dark words, candlelight and the bench are dark with light words. Without a ground this says "clear". */
  const seen = await (await page.waitForFunction(() => window.first)).jsonValue(), tone = color => { const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number); return a < 1 ? 'clear' : r + g + b > 600 ? 'light' : r + g + b < 120 ? 'dark' : color; };
  for (const [part, tones] of Object.entries({ rooms: ['light', 'dark', 'dark'], stages: ['light', 'dark', 'dark'], words: ['dark', 'light', 'light'] })) expect(seen[part].map(tone), part).toEqual(tones);
});

test('with less movement the evening is simply there, words and ground together', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { window.night = true; window.steps = []; new MutationObserver(all => all.forEach(m => { if (m.target.id === 'morning') window.steps.push([performance.now(), m.target.className]); })).observe(document, { attributes: true, attributeFilter: ['class'], subtree: true }); });
  await engine(page);
  await shop(page);
  await visit(page);
  await expect(page.locator('#morning')).toHaveClass(/is-late/, { timeout: 10000 });
  const steps = await page.evaluate(() => window.steps), at = name => steps.find(([, all]) => all.includes(name))[0];
  expect(at('is-late') - at('is-vigil')).toBeLessThan(120);
  const shade = await page.locator('#morning .room-stage').evaluate(el => {
    const style = getComputedStyle(el, '::after');
    return [style.backgroundColor, parseFloat(style.transitionDelay)];
  });
  expect(shade, 'the header darkens with its lettering even on the first frame').toEqual(['rgba(23, 18, 13, 0.7)', 0]);
  await expect(page.locator('#morning .room-title')).toHaveCSS('color', 'rgb(255, 247, 227)');
});

test('the golden points breathe once, name their piece, and let the light answer', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await engine(page);
  await shop(page);
  await visit(page);
  await ready(page);
  await expect(page.locator('#morning .room-view')).toHaveClass(/is-seen/);
  await expect(page.locator('#morning')).toHaveClass(/is-alive/, { timeout: 10000 });
  await expect(page.locator('#bench .room-view')).not.toHaveClass(/is-seen/);
  const point = page.locator('#morning .thing[data-handle="saint-charbel-organic-tote-bag"]');
  await expect(point).toHaveAccessibleName('Saint Charbel Organic Tote Bag, $33');
  await expect(point.locator('span')).toHaveCSS('opacity', '0');
  await point.dispatchEvent('pointerover');
  await expect(point.locator('span')).toHaveCSS('opacity', '1');
  expect((await log(page, 'room', 'glow')).at(-1)[2]).toBe('saint-charbel-organic-tote-bag');
  await point.dispatchEvent('pointerout');
  await expect(point.locator('span')).toHaveCSS('opacity', '0');
  const wide = await page.locator('.thing > span').evaluateAll(all => all.map(el => el.getBoundingClientRect()).filter(r => r.left < 0 || r.right > innerWidth).length);
  expect(wide, 'every name stays on the screen').toBe(0);
  await point.click();
  await expect(sheet(page).locator('.piece-name')).toHaveText('Saint Charbel Organic Tote Bag');
});

test('the first screen on a phone is a shop at once', async ({ page }, info) => {
  only(info, 'phone', 'small-phone');
  if (info.project.name === 'small-phone') await page.setViewportSize({ width: 360, height: 640 });
  await shop(page);
  await visit(page);
  await ready(page);
  const box = async find => page.locator(find).first().boundingBox();
  const title = await box('#opening-title'), cart = await box('.sc-menu-tote'), strip = await box('.strip'), first = await box('#morning .line');
  expect(cart.y + cart.height, 'the cart stands above the rooms').toBeLessThanOrEqual(strip.y + 1);
  expect(cart.x + cart.width, 'at the right end').toBeGreaterThan(strip.x + strip.width - 40);
  for (const handle of ['saint-charbel-organic-tote-bag', 'saint-charbel-prayer-mug']) {
    const thing = await box(`#morning .thing[data-handle="${handle}"]`);
    expect(thing.y, handle).toBeGreaterThan(title.y + title.height);
    expect(thing.y + thing.height, handle).toBeLessThan(first.y);
  }
  await expect(page.locator('#morning .line-price').first()).toHaveText('$2211 oz');
  await expect(page.locator('#morning .line-add').first(), 'price and button stand on the first screen').toBeInViewport({ ratio: 1 });
});

test('one bar on the way down; on the way up the strip stands below the bar of the site', async ({ page }, info) => {
  only(info, 'phone', 'tablet', 'laptop');
  await shop(page);
  await visit(page);
  await ready(page);
  const at = () => page.evaluate(() => { const bar = document.querySelector('.topbar > .nav').getBoundingClientRect(), strip = document.querySelector('.strip').getBoundingClientRect(); return { bar: bar.bottom > 0, below: strip.top >= bar.bottom - 1, strip: strip.top >= 0 && strip.top < 160 && document.querySelector('.strip').checkVisibility({ visibilityProperty: true, opacityProperty: true }) }; });
  expect(await at()).toEqual({ bar: true, below: true, strip: true });
  for (let i = 1; i < 8; i++) await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), i * 160).then(() => page.waitForTimeout(60));
  await expect.poll(async () => (({ bar, strip }) => ({ bar, strip }))(await at()), 'on the way down the bar stays and the rooms leave').toEqual({ bar: true, strip: false });
  await expect(tote(page)).toBeInViewport({ ratio: 1 });
  // Both faces of the floating menu need an opaque base even if WebKit drops backdrop-filter.
  await expect.poll(() => page.locator('#sc-bar').evaluate(el =>
    ['::before', '::after'].every(face => getComputedStyle(el, face).backgroundColor.startsWith('rgb('))
  )).toBe(true);
  for (let i = 7; i > 4; i--) await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), i * 150).then(() => page.waitForTimeout(60));
  await expect.poll(at, 'the rooms return on the way up').toEqual({ bar: true, below: true, strip: true });
  if (info.project.name === 'laptop') return; /* There a room is one screen. */
  /* Room, list, a breath, next room: nowhere a long empty stretch. */
  await page.evaluate(() => document.fonts.ready);
  const gaps = await page.evaluate(() => {
    const y = (el, side) => el.getBoundingClientRect()[side] + scrollY, all = [...document.querySelectorAll('.room')];
    return all.map((room, i) => {
      const first = Math.min(...[...room.querySelectorAll('.thing')].map(t => y(t, 'top')));
      const words = first - y([...room.querySelectorAll('.room-words > *')].pop(), 'bottom');
      if (!all[i + 1]) return { words, next: 0 };
      const end = y(room.querySelector('.lines'), 'bottom');
      const start = y(all[i + 1].querySelector('.room-kicker'), 'top');
      const between = room.nextElementSibling;
      let next = start - end - (between.matches('#vespers, #candles') ? between.offsetHeight : 0);
      if (between.matches('#vespers')) {
        // Measure the edges of each preview. A large blank gap cannot hide inside a whole section.
        const pieces = [...document.querySelectorAll('.store > .collection')];
        const gaps = [y(between.querySelector('.room-kicker'), 'top') - end];
        let last = y(between, 'bottom');
        for (const section of pieces) {
          gaps.push(y(section.querySelector('.room-kicker'), 'top') - last);
          last = y(section.querySelector('.collection-info'), 'bottom');
          next -= section.offsetHeight;
        }
        gaps.push(start - last);
        next = Math.max(next, ...gaps);
      }
      if (!between.matches('#candles')) return { words, next };
      // Check the visible space on each side of the candle display too.
      const before = y(between.querySelector('.room-kicker'), 'top') - end;
      const after = start - y(between.querySelector('.candle-note'), 'bottom');
      return { words, next: Math.max(next, before, after) };
    });
  });
  gaps.forEach((gap, i) => { expect(gap.words, `room ${i + 1}: words, then pieces`).toBeLessThan(info.project.name === 'phone' ? 60 : 110); expect(gap.next, `after room ${i + 1}`).toBeLessThan(info.project.name === 'phone' ? 110 : 180); });
});

test('the keyboard never lands under the bar or the names of the rooms', async ({ page }, info) => {
  only(info, 'phone', 'tablet', 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shop(page);
  await visit(page);
  await ready(page);
  for (const at of [35, 90, 5]) {
    await page.evaluate(at => { const all = document.querySelectorAll('.all-filters button'); all[1].focus({ preventScroll: true }); scrollBy({ top: all[0].getBoundingClientRect().top - at, behavior: 'instant' }); }, at);
    await page.waitForTimeout(200);
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => { const el = document.activeElement, r = el.getBoundingClientRect(); return el.matches('.all-filters button') && [.2, .5, .8].every(part => el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height * part))); }), `the first filter, ${at}px from the top`).toBe(true);
  }
});

test('the heading of a sheet shows a frame to the keyboard only', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await visit(page, '/store#ave-maria-mug');
  const name = sheet(page).locator('.piece-name');
  await expect(name).toBeFocused();
  await expect(name, 'a link opened it').toHaveCSS('outline-style', 'none');
  await sheet(page).locator('.sheet-close').click();
  await expect(sheet(page)).toBeHidden();
  await line(page, 'Ave Maria Mug').locator('.line-look').click();
  await expect(name).toBeFocused();
  await expect(name, 'a hand opened it').toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(name).toBeFocused();
  await expect(name, 'the keyboard opened it').toHaveCSS('outline-style', 'solid');
});

test('less movement: nothing moves by itself, but a hand may still turn a piece', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await engine(page);
  await shop(page);
  await visit(page);
  await ready(page);
  /* The light itself keeps still (store-light.spec.js); here the page does. */
  await expect(page.locator('#morning')).toHaveClass(/is-alive/, { timeout: 10000 });
  await expect(page.locator('#morning .room-view')).toHaveClass(/is-seen/);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.effect.getComputedTiming().duration > 1).length), 'nothing flies').toBe(0);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-look').click();
  await expect(sheet(page).locator('.stage')).toHaveClass(/is-alive/);
  await sheet(page).locator('.stage-canvas').focus();
  await page.keyboard.press('ArrowLeft');
  expect(await log(page, 'thing', 'turn')).toHaveLength(1);
});

for (const [name, prepare] of Object.entries({
  'a device that saves data': () => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }),
  'a device without a graphics card': () => { window.noGraphics = true; },
  'an engine that cannot start': () => { window.engineFails = true; }
})) {
  test(`${name} gets the finished stills and a complete shop`, async ({ page }, info) => {
    only(info, 'laptop');
    await page.addInitScript(prepare);
    let loaded = 0;
    await engine(page);
    page.on('request', r => { if (/store3d\.js/.test(r.url())) loaded++; });
    await shop(page);
    const errors = await visit(page, '/store#saint-charbel-prayer-mug');
    await expect(sheet(page).locator('.piece-price')).toHaveText('$22');
    await page.waitForTimeout(500);
    await expect(sheet(page).locator('.stage')).not.toHaveClass(/is-alive/);
    await expect(sheet(page).locator('.stage-sides, .stage .light')).toBeHidden();
    await sheet(page).locator('.sheet-close').click();
    await expect(page.locator('.room .light')).toHaveCount(0);
    await expect(page.locator('#morning .room-view img')).toBeVisible();
    await expect(page.locator('#candlelight .flame').first(), 'the candles of the still burn too').toHaveCSS('opacity', '1');
    const pieces = await page.locator('#candlelight .flame').evaluateAll(all => { const cup = document.querySelector('#candlelight .thing[data-kind="tumbler"]').getBoundingClientRect(); return all.map(el => el.getBoundingClientRect()).filter(f => f.width < 2 || f.height < 4 || f.left > cup.left && f.right < cup.right && f.bottom > cup.top + cup.height * .3 && f.bottom < cup.top + cup.height * .8).length; });
    expect(pieces, 'none is cut, and none burns through the tumbler').toBe(0);
    if (/saves/.test(name)) expect(loaded).toBe(0);
    expect(errors).toEqual([]);
  });
}

/* ---- Counting, at the public address with local files, as in growth-events.spec.js ---- */
async function live(page) {
  await page.route('https://marsharbel.com/**', async route => {
    const url = new URL(route.request().url()), name = decodeURIComponent(url.pathname).replace(/^\/+/, ''), file = path.resolve(ROOT, path.extname(name) ? name : `${name}.html`);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' }[path.extname(file)] || 'application/octet-stream';
    return route.fulfill({ contentType: type, body: fs.readFileSync(file) });
  });
}
const counted = page => page.evaluate(() => Array.from(window.dataLayer || []).filter(row => row[0] === 'event').map(row => [row[1], row[2]]));

test('the standard shop events carry names and prices only', async ({ page }, info) => {
  only(info, 'laptop');
  await shop(page);
  await live(page);
  await visit(page, 'https://marsharbel.com/store');
  await ready(page);
  await line(page, 'Ave Maria Mug').locator('.line-look').click();
  await sheet(page).locator('[data-step="1"]').click();
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  await bag(page).locator('.bag-line .quiet').click();
  await bag(page).getByRole('button', { name: WORDS['tote.undo'] }).click();
  await page.evaluate(() => { window.location.assign = () => {}; });
  const piece = { item_name: 'Ave Maria Mug', price: 22, quantity: 2 }, two = { currency: 'USD', value: 44, items: [piece] };
  await expect.poll(async () => (await counted(page)).filter(([name]) => name !== 'view_item_list')).toEqual([
    ['view_item', { currency: 'USD', value: 22, items: [{ ...piece, quantity: 1 }] }], ['add_to_cart', two], ['view_cart', two], ['remove_from_cart', two]
  ]);
  await bag(page).locator('.sheet-close').click();
  await sheet(page).locator('.sheet-close').click();
  await page.locator('#store-grid').scrollIntoViewIfNeeded();
  await expect.poll(async () => (await counted(page)).filter(([name]) => name === 'view_item_list').length, 'once, when it is seen').toBe(1);
  const list = (await counted(page)).find(([name]) => name === 'view_item_list')[1];
  expect(list.items).toHaveLength(14);
  expect(Object.keys(list.items[0])).toEqual(['item_name', 'price', 'quantity']);
  /* The last event leaves with the visitor, so it is caught on the way out. */
  await page.evaluate(() => { const push = window.dataLayer.push; window.dataLayer.push = function (row) { if (row[1] === 'begin_checkout') sessionStorage.setItem('last', JSON.stringify(row[2])); return push.apply(this, arguments); }; });
  await openTote(page);
  const last = page.waitForURL(url => url.origin === SHOP && url.pathname.startsWith('/cart/c/'), { waitUntil: 'load' });
  const kept = page.evaluate(() => new Promise(done => addEventListener('pagehide', () => done(), { once: true }))).catch(() => {});
  await bag(page).locator('#store-checkout').click();
  await last;
  await kept;
  await visit(page, 'https://marsharbel.com/store');
  expect(JSON.parse(await page.evaluate(() => sessionStorage.getItem('last')))).toEqual(two);
});

test('tests and other addresses are never counted', async ({ page }, info) => {
  only(info, 'laptop');
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = true; });
  await shop(page);
  await live(page);
  await visit(page, 'https://marsharbel.com/store');
  await ready(page);
  await line(page, 'Ave Maria Mug').locator('.line-add').click();
  await openTote(page);
  await expect(bag(page).locator('.bag-line')).toHaveCount(1);
  expect(await counted(page)).toEqual([]);
  await visit(page);
  await ready(page);
  expect(await page.evaluate(() => typeof window.gtag)).toBe('undefined');
});

test('prayer candles show each printed design without selling or linking its prayer', async ({ page }) => {
  await shop(page);
  await visit(page);
  await page.locator('.candle-jump').click();
  const shelf = page.locator('#candles');
  await expect(shelf.getByRole('heading')).toBeInViewport();
  await expect(shelf.locator('.room-kicker')).toHaveText(WORDS['candles.status']);
  await expect(shelf.locator('a,button,[data-handle],[data-preview]')).toHaveCount(0);
  const live = require('../content/candles/candles.json').candles.filter(c => c.status === 'live');
  const copy = require('../locales/en/candles.json');
  await expect(shelf.getByRole('radio')).toHaveCount(live.length);
  for (const {id, address} of live) {
    await shelf.locator(`label[for="design-${id}"]`).click();
    await expect(shelf.getByRole('radio', { name: copy[id].name })).toBeChecked();
    const shown = shelf.locator('figure:visible');
    await expect(shown).toHaveCount(1);
    await expect(shown).toContainText(copy[id].line);
    await expect(shown.locator('img')).toHaveAttribute('src', `./media/store/candles/${id}-preview.webp`);
    await expect.poll(() => shown.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await shelf.innerHTML()).not.toContain(address);
  }
  await page.keyboard.press('ArrowRight');
  await expect(shelf.getByRole('radio').first()).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the candle shelf still identifies all five designs if its images fail', async ({ page }, info) => {
  only(info, 'small-phone', 'phone', 'tablet', 'laptop');
  await shop(page);
  await page.route('**/media/store/candles/**', r => r.abort());
  await visit(page);
  await page.locator('.candle-jump').click();
  await expect(page.locator('#candles label img[hidden]').first()).toBeAttached();
  await expect(page.locator('#candles .candle-niche:visible')).toHaveCount(0);
  const labels = page.locator('#candles label');
  await page.evaluate(() => document.fonts.ready);
  await expect(labels).toHaveCount(5);
  for (const label of await labels.all()) {
    const name = label.locator('span');
    await expect(name).toHaveCSS('position', 'static');
    expect(await name.evaluate(el => el.scrollWidth <= el.parentElement.clientWidth
      && el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))), 'full name fits on one line').toBe(true);
    await label.click();
    await expect(page.locator('#candles figure:visible')).toContainText(await label.innerText());
  }
});

test('on a small screen the printed preview address clears the no-script header', async ({ browser }, info) => {
  only(info, 'phone');
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: {width:320, height:568} });
  try {
    await page.route('https://**', r => r.abort());
    await page.goto(new URL('/store#candles', info.project.use.baseURL).href);
    await expect(page.locator('#candles .room-kicker')).toBeInViewport();
    await expect.poll(() => page.evaluate(() =>
      document.querySelector('#candles .room-kicker').getBoundingClientRect().top >=
      document.querySelector('.topbar').getBoundingClientRect().bottom)).toBe(true);
    await expect(page.locator('#candles-title')).toBeInViewport();
  } finally { await page.close(); }
});

/* The lookbook is an illustrated preview, separate from garments for sale. */
test('deep links stay on their heading after late styles and leave the visitor free to move', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shop(page);
  await page.route('**/store-collection.css*', async route => {
    await new Promise(done => setTimeout(done, 220));
    return route.fallback();
  });
  for (const [id, section] of [['crewneck', 'clothing'], ['toddler-tee', 'kids'], ['candles', 'candles']]) {
    await visit(page, '/store?arrival=' + id + '#' + id);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const heading = page.locator('#' + section + ' .room-kicker').first();
    await expect.poll(() => heading.evaluate(el => {
      const b = el.getBoundingClientRect(), strip = document.querySelector('.strip').getBoundingClientRect();
      return b.top >= strip.bottom - 1 && b.bottom <= innerHeight;
    }), id).toBe(true);
    if (section !== 'candles') {
      const previous = page.locator(section === 'clothing' ? '#vespers' : '#clothing');
      await expect.poll(() => previous.evaluate(el =>
        [...el.querySelectorAll(':scope > a, :scope > header, .rail-ui, .collection-inner')]
          .every(piece => piece.getBoundingClientRect().bottom <= 1)
      ), 'previous captions clear the floating header').toBe(true);
    }
  }
  let deliver;
  const pending = new Promise(resolve => { deliver = resolve; });
  await page.route(SHOP + '/api/**', async route => {
    await pending;
    return route.fallback();
  });
  await visit(page, '/store?late=shop#toddler-tee');
  await expect(page.locator('#kids .room-kicker')).toBeInViewport();
  await page.keyboard.press('Home');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(4);
  deliver();
  await ready(page);
  await expect(page.locator('#morning')).toBeInViewport();
});

test('the new clothing shares six designs without changing the tote', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const shopState = await shop(page);
  const errors = await visit(page, '/store#crewneck');
  await ready(page);
  const adult = page.locator('#clothing'), image = adult.locator('.collection-stage img');
  await expect(adult.locator('button[data-piece="crew"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(image).toHaveAttribute('src', './media/store/collection/crew-charbel-front.webp');
  await expect(adult.locator('.collection-flip')).toBeHidden();
  await expect(adult.locator('select option')).toHaveCount(6);
  const views = [];
  page.on('request', request => { if (request.url().includes('/media/store/collection/')) views.push(request.url()); });
  for (const [piece, side] of [['crew', 'front'], ['denim', 'back'], ['high-neck', 'back'], ['pants', 'front'], ['caps', 'front']]) {
    await adult.locator('button[data-piece="' + piece + '"]').click();
    await adult.locator('select').selectOption('still');
    await expect(image).toHaveAttribute('src', './media/store/collection/' + piece + '-still-' + side + '.webp');
    await expect(adult.locator('button[aria-pressed="true"][data-piece]')).toHaveCount(1);
    await expect(adult.locator('.collection-zoom')).toBeVisible();
    await expect(adult.getByRole('status')).toHaveText(await image.getAttribute('alt'));
    if (piece === 'high-neck') {
      await adult.getByRole('button', { name: WORDS['preview.front'] }).click();
      await expect(image).toHaveAttribute('data-view', 'front');
    }
  }
  expect(views.length, 'changing pieces does not preload the whole collection').toBeLessThan(12);
  await expect(adult.locator('a, form, [data-handle], [data-preview]')).toHaveCount(0);
  expect(shopState.carts.size).toBe(0);
  expect(shopState.checkouts).toBe(0);
  expect(errors).toEqual([]);
});

test('the six joggers cycle through the correct front, model and back without leaking a different design', async ({ page }, info) => {
  only(info, 'small-phone', 'phone', 'laptop');
  const state = await shop(page);
  const errors = await visit(page, '/store#joggers');
  await ready(page);
  const section = page.locator('#clothing'), photo = section.locator('.collection-stage img');
  const flip = section.locator('.collection-flip'), zoom = section.locator('.collection-zoom');
  for (const design of ['charbel', 'iron', 'michael', 'found', 'still', 'crown']) {
    await section.locator('select').selectOption(design);
    for (const [side, next] of [['front', 'model'], ['model', 'back'], ['back', 'front']]) {
      await expect(photo).toHaveAttribute('src', './media/store/collection/pants-' + design + '-' + side + '.webp');
      await expect(flip).toHaveAccessibleName(WORDS['preview.' + next]);
      await expect(zoom).toBeVisible();
      await expect(zoom).toHaveAttribute('aria-pressed', 'false');
      await expect.poll(() => photo.evaluate(img => [img.naturalWidth, img.naturalHeight])).toEqual([800, 800]);
      if (side === 'front') {
        await expect(photo).toHaveAttribute('alt', /right thigh.*left pocket/);
        await zoom.click();
        await expect(zoom).toHaveAttribute('aria-pressed', 'true');
      }
      await flip.press('Enter');
      await expect(flip).toBeFocused();
    }
    await expect(photo).toHaveAttribute('data-view', 'front');
  }
  await flip.click();
  await section.locator('button[data-piece="high-neck"]').click();
  await expect(photo).toHaveAttribute('data-view', 'back');
  await expect(flip).toHaveAccessibleName(WORDS['preview.front']);
  await section.locator('button[data-piece="pants"]').click();
  await expect(photo).toHaveAttribute('data-view', 'front');
  expect(state.carts.size).toBe(0);
  expect(errors).toEqual([]);
});

test('a failed jogger view can advance without showing the previous image', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await page.route('**/media/store/collection/pants-charbel-model.webp', route => route.abort());
  await visit(page, '/store#joggers');
  const area = page.locator('#clothing');
  await area.getByRole('button', { name: WORDS['preview.model'] }).click();
  await expect(area.locator('.collection-error')).toBeVisible();
  await expect(area.locator('.collection-stage img')).toBeHidden();
  await expect(area.locator('.collection-zoom')).toBeHidden();
  await area.getByRole('button', { name: WORDS['preview.back'] }).click();
  await expect(area.locator('.collection-zoom')).toBeVisible();
  await expect(area.locator('.collection-error')).toBeHidden();
  await expect(area.locator('img')).toHaveAttribute('src', './media/store/collection/pants-charbel-back.webp');
});

test('children have five family designs and both printed medals, with readable verses when enlarged', async ({ page }, info) => {
  only(info, 'small-phone', 'phone', 'laptop');
  const shopState = await shop(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await visit(page, '/store#everything');
  await ready(page);
  const kids = page.locator('#kids'), image = kids.locator('.collection-stage img');
  await page.locator('.collection-links a[href="#kids"]').click();
  await expect(kids.locator('.room-kicker')).toBeInViewport();
  await expect.poll(() => kids.locator('.room-kicker').evaluate(el => {
    const box = el.getBoundingClientRect();
    return document.elementFromPoint(box.left + 4, box.top + 2) === el;
  })).toBe(true);
  expect(await kids.locator('select option').evaluateAll(els => els.map(e => e.value))).toEqual(['always', 'love', 'charbel', 'michael', 'found', 'iron', 'still']);
  await expect(kids.locator('a, form, [data-handle], [data-preview]')).toHaveCount(0);
  for (const piece of ['baby', 'toddler']) {
    await kids.locator('button[data-piece="' + piece + '"]').click();
    for (const design of ['always', 'love']) {
      await kids.locator('select').selectOption(design);
      await expect(image).toHaveAttribute('src', './media/store/collection/' + piece + '-' + design + '-front.webp');
      const zoom = kids.locator('.collection-zoom');
      await zoom.click();
      await expect(zoom).toHaveAttribute('aria-pressed', 'true');
      if (piece === 'toddler') {
        // In both masters the verse through its citation spans 29.6% to 59.9% of the image height.
        const visible = await image.evaluate(el => {
          const frame = el.parentElement.getBoundingClientRect(), box = el.getBoundingClientRect();
          return box.top + .29 * box.height >= frame.top && box.top + .60 * box.height <= frame.bottom;
        });
        expect(visible, design).toBe(true);
      }
      await kids.getByRole('button', { name: WORDS['preview.back'] }).click();
      await expect(zoom).toHaveAttribute('aria-pressed', 'false');
      await expect(image).toHaveAttribute('src', './media/store/collection/' + piece + '-' + design + '-back.webp');
      await expect(image).toHaveAttribute('alt', /medal/i);
      await expect(zoom).toBeVisible();
    }
    for (const design of ['charbel', 'michael', 'found', 'iron', 'still']) {
      const sides = piece === 'baby' ? ['front', 'back'] : ['back', 'front'];
      await kids.locator('select').selectOption(design);
      for (const side of sides) {
        await expect(image).toHaveAttribute('src', './media/store/collection/' + piece + '-' + design + '-' + side + '.webp');
        await expect(kids.locator('.collection-zoom')).toBeVisible();
        if (piece === 'baby' && side === 'back') await expect(image).toHaveAttribute('alt', /wordmark/);
        const other = side === 'back' ? 'front' : 'back';
        await kids.getByRole('button', { name: WORDS['preview.' + other] }).click();
      }
      await expect(image).toHaveAttribute('data-view', sides[0]);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(shopState.carts.size).toBe(0);
  expect(errors).toEqual([]);
});

test('a missing garment picture keeps its name and can recover on the next choice', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page);
  await page.route('**/media/store/collection/denim-charbel-back.webp', route => route.abort());
  await visit(page, '/store#clothing');
  const adult = page.locator('#clothing');
  await expect(adult.locator('.collection-error')).toBeVisible();
  await expect(adult.locator('.collection-zoom')).toBeHidden();
  await expect(adult.locator('.collection-select span')).toHaveText(WORDS['vespers.saint']);
  await adult.locator('select').selectOption('found');
  await expect(adult.locator('.collection-zoom')).toBeVisible();
  await expect(adult.locator('.collection-error')).toBeHidden();
  await expect(adult.locator('img')).toHaveAttribute('src', './media/store/collection/denim-found-back.webp');
});

test('choosing an unavailable size or color never substitutes another item', async ({ page }, info) => {
  only(info, 'laptop', 'phone', 'small-phone');
  const handle = 'found-boxy-tee', name = 'Found Boxy Tee', dark = 'Vintage Black', white = 'Vintage White';
  const row = [handle, name, {
    'S / Vintage Black': 48, 'M / Vintage Black': 48, 'L / Vintage Black': 48, 'XL / Vintage Black': 48,
    'S / Vintage White': 48, 'M / Vintage White': 48, 'L / Vintage White': 48
  }, ['vintage_black', 'vintage_white'].flatMap(tone => ['back', 'front'].map(side => 'MS-Found-' + tone + '-' + side + '.png')), ['vespers']];
  const store = await shop(page, {
    rows: [...CATALOG, row], closed: ['M', 'L'].map(size => id(handle, size + ' / ' + white)),
    colorFirst: info.project.name !== 'laptop'
  });
  const errors = await visit(page);
  await ready(page);
  const tile = card(page, name), sheet = page.locator('#store-piece');
  const check = async (host, action) => {
    const choose = async value => host.locator('label').filter({ has: page.getByText(value, { exact: true }) }).click();
    const current = () => host.locator('.pick input:checked').evaluateAll(nodes => Object.fromEntries(nodes.map(i => [i.dataset.option, i.value])));
    const refused = async (Size, key) => {
      await expect.poll(current).toEqual({ Color: white, Size });
      await expect(action).toBeDisabled();
      await expect(action.locator('.ask')).toBeHidden();
      await expect(action.locator('.cost')).toHaveText(WORDS[key]);
      await expect(action.locator('.cost')).toHaveAttribute('aria-live', 'polite');
      await expect(host.locator('.pick input[data-option="Size"]:checked')).toHaveAccessibleDescription(WORDS['list.missing']);
      if (host === sheet) {
        await expect(sheet.locator(':is(.piece-many, .piece-ships, .buy-fact, .piece-elsewhere):visible')).toHaveCount(0);
        await expect(sheet.locator('.stage-photos img[src*="vintage_white"]')).toHaveCount(2);
      }
      expect(store.cart()).toEqual({});
    };
    await choose('S');
    await choose(white);
    await expect(action).toBeEnabled();
    await choose('M');
    await refused('M', 'list.out');
    await choose(dark);
    await expect.poll(current).toEqual({ Color: dark, Size: 'M' });
    await expect(action).toBeEnabled();
    await choose('L');
    await choose(white);
    await refused('L', 'list.out');
    await choose('XL');
    await refused('XL', 'list.missing');
  };
  await check(tile, tile.locator('.card-add'));
  await tile.locator('.card-look').click();
  await expect(sheet.locator('.buy-add')).toBeDisabled();
  await check(sheet, sheet.locator('.buy-add'));
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(tile.locator('.card-add')).toBeDisabled();
  await expect(tile.locator('.pick input[value="XL"]')).toBeChecked();
  await tile.locator('.card-look').click();
  await sheet.locator('label').filter({ has: page.getByText(dark, { exact: true }) }).click();
  await expect(sheet.locator('.buy-add')).toBeEnabled();
  await expect(sheet.locator(':is(.piece-many, .piece-ships, .buy-fact):visible')).toHaveCount(3);
  await expect(tile.locator('.card-add')).toBeEnabled();
  await expect(tile.locator('.pick input[value="Vintage Black"]')).toBeChecked();
  await sheet.locator('.buy-add').click();
  await expect.poll(store.cart).toEqual({ [handle + '/XL / ' + dark]: 1 });
  expect(errors).toEqual([]);
});

test('Adults and Kids are distinct, visible destinations and the current category follows the visitor', async ({ page }, info) => {
  only(info, 'laptop', 'phone', 'small-phone', 'tablet');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  const strip = page.locator('.strip-rooms');
  const adults = strip.locator('a[href="#vespers"]'), children = strip.locator('a[href="#kids"]');
  for (const [link, label] of [[adults, WORDS['strip.adults']], [children, WORDS['strip.kids']]]) {
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAccessibleName(label);
    await expect(link).toBeInViewport({ ratio: 1 });
  }
  await expect(strip.locator('a[href="/art"]')).toBeInViewport({ ratio: 1 });
  expect(await strip.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  if (page.viewportSize().width < 370) {
    const kidsTop = await page.locator('#kids').evaluate(el =>
      el.getBoundingClientRect().top - document.getElementById('morning').getBoundingClientRect().top);
    const zoomed = await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    const gap = await strip.locator('a').evaluateAll(links => {
      const bounds = links.map(link => {
        const text = document.createRange();
        text.selectNodeContents(link);
        return text.getBoundingClientRect();
      });
      return Math.min(...bounds.slice(1).map((box, i) => box.left - bounds[i].right));
    });
    expect(gap, 'section names stay separate with enlarged text').toBeGreaterThanOrEqual(8);
    const restoredTop = await zoomed.evaluate(node => {
      node.remove();
      return document.getElementById('kids').getBoundingClientRect().top -
        document.getElementById('morning').getBoundingClientRect().top;
    });
    expect(Math.abs(restoredTop - kidsTop), 'Kids is ready to navigate to as soon as text size is reset').toBeLessThanOrEqual(1);
  }
  await children.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#kids$/);
  await expect(strip.locator('[aria-current]')).toHaveText(WORDS['strip.kids']);
  await expect(page.locator('#kids .room-kicker')).toHaveText(WORDS['preview.kids.status']);
  await expect(page.locator('#kids .collection-heading')).toBeInViewport();
  await expect(page.locator('#kids [data-handle], #kids .buy-add, #kids [data-tote]')).toHaveCount(0);
  await page.locator('#clothing').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect(strip.locator('[aria-current]')).toHaveText(WORDS['strip.adults']);
  await expect(adults).toBeVisible();
  await adults.click();
  await expect(page).toHaveURL(/#vespers$/);
  await expect(page.locator('#vespers .room-kicker')).toHaveText(WORDS['vespers.label']);
  await expect(page.locator('#vespers-title')).toBeInViewport();
  await expect(strip.locator('[aria-current]')).toHaveText(WORDS['strip.adults']);
  await page.goBack();
  await expect(page).toHaveURL(/#kids$/);
  // The links at the end of the store move upward, so the floating strip returns.
  await page.locator('#everything').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await page.locator('.collection-links a[href="#clothing"]').click();
  await expect(page).toHaveURL(/#clothing$/);
  await expect(strip.locator('[aria-current]')).toHaveText(WORDS['strip.adults']);
  await expect.poll(() => page.locator('#clothing .room-kicker').evaluate(el => {
    const box = el.getBoundingClientRect();
    const strip = document.querySelector('.strip').getBoundingClientRect();
    return box.top >= strip.bottom - 1 && box.bottom <= innerHeight &&
      document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === el;
  })).toBe(true);
  expect(s.checkouts).toBe(0);
  expect(s.carts.size).toBe(0);
  expect(errors).toEqual([]);
});

test('Adults in the room strip leads to the live clothing rail', async ({ page }, info) => {
  only(info, 'laptop', 'phone', 'small-phone');
  // Use the shared engine fixture so the switch exists on machines without WebGL.
  await engine(page);
  await shop(page);
  await visit(page);
  await ready(page);
  await expect(page.locator('#morning')).toHaveClass(/is-alive/, { timeout: 10000 });
  await expect(page.locator('#morning .light button').last()).toBeVisible();
  const link = page.locator('.strip-rooms a[href="#vespers"]');
  await expect(link).toHaveAccessibleName(WORDS['strip.adults']);
  await link.click();
  await expect(page).toHaveURL(/#vespers$/);
  const title = page.locator('#vespers-title');
  await expect(title).toBeInViewport();
  const light = page.locator('#morning .light button').last();
  await expect.poll(() => light.evaluate(button => button.getBoundingClientRect().bottom),
    'the Vigil switch clears the rack on arrival').toBeLessThanOrEqual(1);
  await expect(page.locator('.strip-rooms a[href="/art"]')).toHaveCount(1);
  // Coming back from other rooms, the room strip also needs to clear the start of Apparel.
  await page.evaluate(async () => {
    document.getElementById('everything').scrollIntoView({ behavior: 'instant' });
    // Let the shared header observe the downward move before reversing direction.
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await expect(link).toBeHidden();
  await page.evaluate(() => scrollBy({ top: -180, behavior: 'instant' }));
  await expect(link).toBeVisible();
  await expect(link).toBeInViewport();
  await link.click();
  await expect(title).toBeInViewport();
  await expect(page.locator('html')).toHaveClass(/is-up/);
  await expect.poll(() => page.evaluate(() => {
    const first = document.querySelector('#vespers .room-kicker');
    return first.getBoundingClientRect().top - document.querySelector('.strip').getBoundingClientRect().bottom;
  })).toBeGreaterThanOrEqual(0);
});

test('the room, detail sheet and tote keep the chosen mug size', async ({ page }, info) => {
  only(info, 'laptop', 'phone', 'small-phone');
  const store = await shop(page);
  const errors = await visit(page);
  await ready(page);
  const name = 'Saint Charbel Prayer Mug', room = line(page, name), detail = page.locator('#store-piece');
  await room.locator('.line-look').click();
  await detail.getByLabel('20 oz', { exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden();
  await expect(card(page, name).getByLabel('20 oz', { exact: true })).toBeChecked();
  await expect(room.locator('.line-price')).toHaveText('$2620 oz');
  await expect(room.locator('.line-add')).toHaveAccessibleName(/20 oz/);
  await room.locator('.line-add').click();
  await expect.poll(store.cart).toEqual({ 'saint-charbel-prayer-mug/20 oz': 1 });
  await card(page, name).getByLabel('15 oz').check();
  await expect(room.locator('.line-price')).toHaveText('$2215 oz');
  await room.locator('.line-add').click();
  await expect.poll(store.cart).toEqual({ 'saint-charbel-prayer-mug/20 oz': 1, 'saint-charbel-prayer-mug/15 oz': 1 });
  expect(errors).toEqual([]);
});

test('color photos stay exact without the optional rack and missing photos never show another color', async ({ page }, info) => {
  only(info, 'laptop', 'phone', 'small-phone');
  const name = 'Found Boxy Tee';
  const item = ['found-boxy-tee', name, { 'S / Black': 48, 'S / White': 48, 'S / Vintage White': 48 },
    ['tone_black', 'tone_white'].flatMap(tone => ['back', 'front'].map(side => 'MS-Found-' + tone + '-' + side + '.png')), ['vespers']];
  await shop(page, { rows: [...CATALOG, item] });
  await page.route('**/store-rail.js*', r => r.abort());
  const errors = await visit(page);
  await ready(page);
  const tile = card(page, name);
  await tile.getByLabel('White', { exact: true }).check();
  await expect(tile.locator('img')).toHaveAttribute('src', /-tone_white-/);
  await tile.locator('.card-look').click();
  const detail = page.locator('#store-piece'), photos = detail.locator('.stage-photos');
  await expect(photos.locator('img[src*="-tone_white-"]')).toHaveCount(2);
  await detail.getByLabel('Vintage White', { exact: true }).check();
  await expect(photos.locator('img')).toHaveCount(0);
  await expect(photos).toHaveText(WORDS['list.noPhoto']);
  await expect(detail.locator('.stage-arrow:visible')).toHaveCount(0);
  await expect(tile.locator('img')).toHaveCount(0);
  await detail.getByLabel('Black', { exact: true }).check();
  await expect(photos.locator('img[src*="-tone_black-"]')).toHaveCount(2);
  await expect(photos).toHaveText('');
  await expect(detail.locator('.stage-arrow:visible')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('garment details stay here and only verified Shopify pages get a size link', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const tee = 'iron-boxy-tee', hoodie = 'be-still-oversized-hoodie', found = 'found-boxy-tee';
  const handles = [found, tee, hoodie, 'mixed', 'other', 'wrong-shop', 'wrong-page', 'bad-id', 'truncated'];
  const sizes = ['M / Black', 'L / Black'];
  const variantIds = {}, skus = {};
  const rows = handles.map((handle, i) => {
    for (const [n, size] of sizes.entries()) {
      const key = variantIds[handle + '/' + size] = 'gid://shopify/' + (handle === 'bad-id' ? 'Product' : 'ProductVariant') + '/71234567890' + i + n;
      const model = handle === hoodie || (handle === 'mixed' && n) ? '892' : handle === 'other' ? '020' : '917';
      skus[key] = handle === 'truncated' ? 'MS-TEE-' + size[0] + '-917-' : 'MS-' + handle.toUpperCase() + '-' + model + '-BK-' + size[0];
    }
    return [handle, 'Shirt ' + i, { 'M / Black': 48, 'L / Black': 51 }, ['MS-sample-tone_black-front.png'], []];
  });
  const s = await shop(page, { rows, colorFirst: true, variantIds });
  s.skus = skus;
  s.online = { [tee]: null, [hoodie]: null, mixed: null, other: null, truncated: null,
    'wrong-shop': 'https://shop.example/products/wrong-shop', 'wrong-page': SHOP + '/products/' + found };
  const errors = await visit(page, '/store#' + found);
  const dialog = sheet(page), link = dialog.locator('.piece-elsewhere a');
  for (const handle of handles) {
    await page.evaluate(h => { location.hash = h; }, handle);
    await expect(dialog).toHaveAttribute('data-handle', handle);
    await expect(dialog).toBeVisible();
    const facts = dialog.locator('.piece-facts li');
    if (['mixed', 'other', 'truncated'].includes(handle)) {
      await expect(facts).toHaveCount(0);
      await expect(dialog.locator('.piece-made')).toBeHidden();
    } else {
      const model = handle === hoodie ? '892' : '917';
      await expect(facts).toHaveText(['cloth', 'fit'].map(key => WORDS['facts.apparel.' + model + '.' + key]));
      await expect(dialog.locator('.piece-made')).toBeVisible();
    }
    for (const size of sizes) {
      await dialog.getByLabel(size[0], { exact: true }).check();
      await expect(dialog.locator('.piece-price')).toContainText(size[0] === 'M' ? '$48' : '$51');
      await expect(dialog.locator('.buy-fact')).toHaveText('1 × Black · ' + size[0]);
      await expect(dialog.locator('.buy-fact')).toBeInViewport({ ratio: 1 });
      if (handle === found) {
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', SHOP + '/products/' + found + '?variant=' + variantIds[found + '/' + size].split('/').pop());
      } else {
        await expect(link).toBeHidden();
        expect(await link.getAttribute('href')).toBeNull();
      }
    }
  }
  await dialog.locator('[data-step="1"]').click();
  await expect(dialog.locator('.buy-fact')).toHaveText('2 × Black · L');
  await expect(dialog.locator('.buy-add .cost')).toHaveText('$102');
  expect(await dialog.locator('.buy-fact').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(15);
  await expect(dialog.locator('.piece-ships')).toHaveText(WORDS['sheet.ships']);
  expect(s.carts.size).toBe(0);
  expect(errors).toEqual([]);
});

test('preview handles stay off the sales floor even in a mixed Shopify result', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const source = fs.readFileSync(path.join(ROOT, 'store.html'), 'utf8');
  const blocked = source.match(/data-previews="([^"]+)"/)[1].split(' ');
  expect(new Set(blocked).size).toBe(50);
  const retired = blocked.filter(h => h.endsWith('-embroidered-joggers'));
  expect(retired).toHaveLength(6);
  for (const h of retired) expect(blocked).toContain(h.replace('-embroidered-joggers', '-mens-printed-joggers'));
  expect(blocked).toContain('i-am-with-you-always-baby-one-piece');
  const extra = [...blocked, 'ms-art-ic-01-christ', 'ms-candle-mary'].map(handle => [handle, handle, { 'S / White': 49 }, ['MS-design-tone_white-front.png', 'MS-design-tone_white-back.png'], ['vespers']]);
  const store = await shop(page, { rows: [...extra, ...CATALOG], page: 13 });
  store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  const errors = await visit(page, '/store#' + blocked[0]);
  await ready(page);
  await expect(page.locator('#store-grid .card')).toHaveCount(CATALOG.length);
  await expect(page.locator('.collection')).toHaveCount(2);
  await expect(page.locator('#store-piece')).toBeHidden();
  await expect(page.locator('.line.is-new, #vespers .hanger')).toHaveCount(0);
  expect(store.cart()).toEqual({});
  expect(errors).toEqual([]);
});

test('stock, price and quantity are checked again at checkout', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const store = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(store.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  await page.locator('#store-note button').click();
  const bag = page.locator('#store-bag'), checkout = bag.locator('#store-checkout');
  const refusal = async (change, message = 'tote.review') => {
    const before = store.asked.filter(k => k === 'cart').length;
    store.review = result => { change(result.lines.nodes[0], result); return result; };
    await goOn(page);
    await expect.poll(() => store.asked.filter(k => k === 'cart').length).toBeGreaterThan(before);
    await expect(checkout).not.toHaveClass(/is-done/);
    await expect(bag.locator('.bag-trouble')).toContainText(WORDS[message]);
    await expect(page).toHaveURL(/#bag$/);
    expect(store.checkouts).toBe(0);
  };
  await refusal((row, result) => { result.checkoutUrl = null; });
  await refusal((row, result) => { result.checkoutUrl = 'https://example.invalid/cart/c/payment'; });
  await refusal((row, result) => { result.checkoutUrl = SHOP + '/products/other'; });
  for (const sku of [null, '', '  ', 'DIFFERENT', 'DIFFERENT']) {
    await refusal(row => { row.merchandise.sku = sku; }, 'tote.code');
  }
  await refusal(row => { delete row.merchandise.sku; }, 'tote.code');
  expect(store.missingSKU).toBeFalsy();
  await refusal(row => { row.merchandise.availableForSale = false; });
  await refusal(row => { delete row.merchandise.availableForSale; });
  await refusal((row, result) => { result.lines.pageInfo.hasNextPage = true; });
  await refusal(row => { row.merchandise.selectedOptions[0].value = '20 oz'; });
  await expect(bag.locator('.bag-name small')).toHaveText('20 oz');
  await refusal(() => {});
  await expect(bag.locator('.bag-name small')).toHaveText('11 oz');
  await refusal((row, result) => { result.cost.subtotalAmount.amount = '88'; });
  await expect(bag.locator('.bag-sum strong')).toHaveText('$88');
  await refusal(() => {});
  await refusal(row => { row.quantity = 2; });
  await expect(bag.locator('.bag-line output')).toHaveText('2');
  await refusal(row => { row.merchandise.price.amount = '25'; });
  await expect(bag.locator('.bag-price')).toHaveText('$25');
  await refusal(row => { row.merchandise.price.currencyCode = 'CAD'; });
  for (const handle of ['i-am-with-you-always-baby-one-piece', 'ms-candle-mary', 'ms-art-ic-01-christ', 'saint-charbel-classic-t-shirt-coming-soon']) {
    // Even the second read, after the bag has adopted that handle, must not proceed.
    await refusal(row => { row.merchandise.product.handle = handle; });
    await refusal(row => { row.merchandise.product.handle = handle; });
  }
  await refusal(() => {});
  store.review = null;
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(store.checkouts).toBe(1);
  expect(errors).toEqual([]);
});

test('a saved tote needs fresh agreement between the catalog and cart, including after a failed read', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const handle = 'saint-charbel-prayer-mug';
  const s = await shop(page, { page: 8 });
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ [handle + '/11 oz']: 1 });
  await page.locator('#store-note button').click();
  const checkout = page.locator('#store-checkout');
  await expect(checkout).toBeVisible();
  const reject = async change => {
    s.catalog = products => {
      const p = products.find(x => x.handle === handle);
      if (p) change(p);
    };
    const count = () => s.asked.filter(k => k === 'cart').length;
    const before = count();
    await goOn(page);
    await expect.poll(count).toBeGreaterThan(before);
    await expect(checkout).not.toHaveClass(/is-done/);
    await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['tote.review']);
    await expect(page).toHaveURL(/#bag$/);
    expect(s.checkouts).toBe(0);
    expect(s.cart()).toEqual({ [handle + '/11 oz']: 1 });
  };
  await reject(p => { p.availableForSale = false; });
  await page.reload();
  await ready(page);
  await expect(checkout).toBeVisible();
  await reject(p => { p.variants.nodes.find(v => v.id === id(handle, '11 oz')).availableForSale = false; });
  await reject(p => { p.title += ' Coming Soon'; });
  const size = p => p.variants.nodes.find(v => v.id === id(handle, '11 oz'));
  await reject(p => { size(p).price.amount = '1.00'; });
  await reject(p => { size(p).price.currencyCode = 'CAD'; });
  await reject(p => { size(p).selectedOptions[0].value = '22 oz'; });
  await reject(p => { p.handle = 'another-mug'; });
  s.offlineCatalog = true;
  await reject(() => {});
  s.offlineCatalog = false;
  s.catalog = null;
  const before = s.asked.length;
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.asked.slice(before)).toEqual(['catalog', 'catalog', 'cart']);
  expect(s.checkouts).toBe(1);
  expect(errors).toEqual([]);
});

test('a saved tote cannot use a catalog request started before the checkout click', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'pray-for-us-tumbler': 1 });
  await page.locator('#store-note button').click();
  await expect(bag(page)).toBeVisible();
  let release, replies = 0;
  s.loading = new Promise(resolve => { release = resolve; });
  s.catalog = products => {
    if (++replies === 2) products.find(p => p.handle === 'pray-for-us-tumbler').availableForSale = false;
  };
  s.asked.length = 0;
  const checkout = page.locator('#store-checkout');
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(checkout).toBeEnabled();
    await expect.poll(() => s.asked.slice().sort()).toEqual(['cart', 'catalog']);
    await goOn(page);
    await expect(checkout).toHaveClass(/is-done/);
    expect(replies).toBe(0);
  } finally { release(); }
  await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['tote.review']);
  expect(replies).toBe(2);
  expect(s.asked.slice(-2)).toEqual(['catalog', 'cart']);
  expect(s.checkouts).toBe(0);
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(replies).toBe(3);
  expect(s.checkouts).toBe(1);
  expect(errors).toEqual([]);
});

test('a saved tote waits for the catalog after the network returns', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'pray-for-us-tumbler': 1 });
  await page.locator('#store-note button').click();
  await expect(page.locator('#store-bag')).toBeVisible();
  s.offlineCatalog = true;
  await page.reload();
  await expect(page.locator('#store-shut')).toBeVisible();
  const attempts = () => s.asked.filter(k => k === 'catalog').length;
  const before = attempts();
  s.offlineCatalog = false;
  let release;
  s.loading = new Promise(done => { release = done; });
  try {
    await goOn(page);
    await expect.poll(attempts).toBe(before + 1);
    await expect(page.locator('#store-checkout')).toHaveClass(/is-done/);
    expect(s.checkouts).toBe(0);
    expect(s.cart()).toEqual({ 'pray-for-us-tumbler': 1 });
  } finally { release(); }
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.checkouts).toBe(1);
  expect(s.missingSKU).toBeFalsy();
  expect(errors).toEqual([]);
});

async function reconnectTote(page) {
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'pray-for-us-tumbler': 1 });
  await page.locator('#store-note button').click();
  await expect(bag(page)).toBeVisible();
  // The previous store did not keep a SKU. Its saved item is still waiting for Shopify.
  await page.evaluate(() => {
    const lines = JSON.parse(localStorage.getItem('storeTote')).filter(i => i.id);
    delete lines[0].sku;
    localStorage.setItem('storeTote', JSON.stringify(lines));
    localStorage.setItem('storeToteWaits', '1');
  });
  s.down = true;
  await page.reload();
  await expect(page.locator('#store-shut')).toBeVisible();
  await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']);
  s.down = false;
  s.asked.length = 0;
  return { s, errors, code: () => page.evaluate(() => JSON.parse(localStorage.getItem('storeTote'))[0].sku) };
}

test('reconnecting during checkout requires a fresh stock read after the background update', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const { s, errors, code } = await reconnectTote(page);
  s.carts.values().next().value.lines.length = 0;
  let catalog, cart, reads = 0;
  s.loading = new Promise(done => { catalog = done; });
  s.hold = new Promise(done => { cart = done; });
  s.review = value => {
    if (++reads === 2) value.lines.nodes[0].merchandise.availableForSale = false;
    return value;
  };
  try {
    await goOn(page);
    await expect.poll(() => s.asked.slice()).toEqual(['catalog']);
    await page.evaluate(() => dispatchEvent(new Event('online')));
    await expect.poll(() => s.asked.slice()).toEqual(['catalog', 'cart']);
    catalog();
    await ready(page);
    expect(s.checkouts).toBe(0);
  } finally { catalog(); cart(); }
  await expect.poll(() => s.asked.slice()).toEqual(['catalog', 'cart', 'cartLinesAdd', 'cart']);
  await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['tote.review']);
  expect(s.checkouts).toBe(0);
  expect(await code()).toBe('TEST-' + id('pray-for-us-tumbler', ''));
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.checkouts).toBe(1);
  expect(reads).toBe(3);
  expect(errors).toEqual([]);
});

test('a saved pending line keeps the confirmed SKU when the cart is already correct', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const { s, errors, code } = await reconnectTote(page);
  s.review = value => { value.cost.subtotalAmount.amount = '40'; return value; };
  await goOn(page);
  await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['tote.review']);
  expect(s.asked).toEqual(['catalog', 'cart']);
  expect(await code()).toBe('TEST-' + id('pray-for-us-tumbler', ''));
  expect(s.checkouts).toBe(0);
  expect(errors).toEqual([]);
});

test('a changed SKU cannot silently replace the saved item on reload or retry', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page), key = id('saint-charbel-prayer-mug', '11 oz');
  s.skus = { [key]: 'MUG-ORIGINAL' };
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  const code = () => page.evaluate(() => JSON.parse(localStorage.getItem('storeTote') || '[]')[0]?.sku);
  await expect.poll(code).toBe('MUG-ORIGINAL');
  await page.locator('#store-note button').click();
  const checkout = page.locator('#store-checkout');
  s.skus[key] = 'MUG-CHANGED';
  await page.reload();
  await ready(page);
  for (let i = 0; i < 2; i++) {
    const n = s.asked.filter(k => k === 'cart').length;
    await goOn(page);
    await expect.poll(() => s.asked.filter(k => k === 'cart').length).toBeGreaterThan(n);
    await expect(checkout).not.toHaveClass(/is-done/);
    await expect(page.locator('.bag-trouble')).toHaveText(WORDS['tote.code']);
    expect(await code()).toBe('MUG-ORIGINAL');
    expect(s.checkouts).toBe(0);
  }
  // Picking a new item is the explicit way to accept the replacement.
  await page.locator('.bag-line .quiet').click();
  await expect.poll(s.cart).toEqual({});
  await page.locator('#store-bag .sheet-close').click();
  await expect(page.locator('#store-bag')).toBeHidden();
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(code).toBe('MUG-CHANGED');
  await page.locator('#store-note button').click();
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.missingSKU).toBeFalsy();
  expect(errors).toEqual([]);
});

test('a tote from before SKU checks uses the catalog and rejects a switched line', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  await visit(page);
  await ready(page);
  await line(page, 'Pray For Us Tumbler').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'pray-for-us-tumbler': 1 });
  await page.locator('#store-note button').click();
  await expect(page.locator('#store-bag')).toBeVisible();
  await page.evaluate(() => {
    const rows = JSON.parse(localStorage.getItem('storeTote'));
    rows.forEach(r => delete r.sku);
    localStorage.setItem('storeTote', JSON.stringify(rows.filter(r => r.id)));
  });
  s.review = cart => { cart.lines.nodes[0].merchandise.sku = 'UNRELATED'; return cart; };
  await page.reload();
  await ready(page);
  await goOn(page);
  await expect(page.locator('.bag-trouble')).toHaveText(WORDS['tote.code']);
  expect(s.checkouts).toBe(0);
  // Recover a malformed stored blank only after the catalog confirms the cart SKU.
  await page.evaluate(() => {
    const rows = JSON.parse(localStorage.getItem('storeTote'));
    rows[0].sku = '';
    localStorage.setItem('storeTote', JSON.stringify(rows.filter(r => r.id)));
  });
  s.review = null;
  await Promise.all([
    page.waitForResponse(r => (r.request().postData() || '').includes('query StoreCart')),
    page.reload()
  ]);
  await ready(page);
  s.review = cart => { cart.cost.subtotalAmount.amount = '40'; return cart; };
  await goOn(page);
  await expect(page.locator('.bag-trouble')).toContainText(WORDS['tote.review']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote'))[0].sku)).toBe('TEST-' + id('pray-for-us-tumbler', ''));
  s.review = null;
  await goOn(page);
  await expect(page.locator('.bag-sum strong')).toHaveText('$44');
  await expect(page.locator('#store-checkout')).not.toHaveClass(/is-done/);
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.missingSKU).toBeFalsy();
});

test('duplicate and blank SKUs stay unavailable across catalog pages', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { page: 4 });
  s.skus = {
    [id('saint-charbel-organic-tote-bag', '')]: 'DUPLICATE',
    [id('ave-maria-tote-bag', '')]: 'DUPLICATE',
    [id('pray-for-us-tumbler', '')]: '   '
  };
  const errors = await visit(page);
  await ready(page);
  for (const title of ['Saint Charbel Organic Tote Bag', 'Ave Maria Tote Bag', 'Pray For Us Tumbler']) {
    await expect(line(page, title).locator('.line-add')).toBeDisabled();
  }
  await expect(line(page, 'Saint Charbel Prayer Mug').locator('.line-add')).toBeEnabled();
  expect(s.carts.size).toBe(0);
  expect(errors).toEqual([]);
});

test('a second tab can empty a bag while the first tab checks availability', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  await page.locator('#store-note button').click();
  const bag = page.locator('#store-bag'), pay = bag.locator('#store-checkout');
  await expect(bag.locator('.bag-line')).toHaveCount(1);
  const before = s.asked.filter(x => x === 'cart').length;
  let release;
  s.hold = new Promise(resolve => { release = resolve; });
  try {
    await goOn(page);
    await expect.poll(() => s.asked.filter(x => x === 'cart').length).toBeGreaterThan(before);
    // A same-origin document fires a real storage event in the shopping tab. The shop has heard of it too.
    s.carts.values().next().value.lines.length = 0;
    await page.evaluate(() => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      document.body.append(frame);
      frame.contentWindow.localStorage.removeItem('storeTote');
      frame.remove();
    });
    await expect(bag.locator('.bag-empty')).toBeVisible();
  } finally { release(); }
  await expect(pay).not.toHaveClass(/is-done/);
  expect(await page.evaluate(() => localStorage.getItem('storeTote'))).toBeNull();
  await expect(bag.locator('.bag-line')).toHaveCount(0);
  await expect(page).toHaveURL(/#bag$/);
  expect(s.checkouts).toBe(0);
  expect(errors).toEqual([]);
});

test('a recreated bag is read again before checkout and a changed cart ID cannot redirect', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  await page.locator('#store-note button').click();
  const pay = page.locator('#store-checkout');
  s.review = c => ({ ...c, id: c.id + '-other' });
  await goOn(page);
  await expect(page.locator('#store-bag .bag-trouble')).toContainText(WORDS['trouble.tote']);
  await expect(pay).not.toHaveClass(/is-done/);
  expect(s.checkouts).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('cartId'))).not.toMatch(/other/);
  s.review = c => ({ ...c, cost: { subtotalAmount: { currencyCode: 'USD', amount: '110' } } });
  await goOn(page);
  await expect(page.locator('#store-bag .bag-trouble')).toContainText(WORDS['tote.review']);
  await expect(page.locator('#store-bag .bag-sum strong')).toHaveText('$110');
  expect(s.checkouts).toBe(0);
  s.review = null;
  await goOn(page);
  await expect(page.locator('#store-bag .bag-sum strong')).toHaveText('$22');
  expect(s.checkouts).toBe(0);
  s.carts.clear();
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.asked.filter(x => x !== 'catalog').slice(-3)).toEqual(['cart', 'cartCreate', 'cart']);
  expect(s.checkouts).toBe(1);
  expect(errors).toEqual([]);
});

/* Verified by Astra on 2026-12-29: a saved tote went to the checkout with another size and a higher price than the visitor had picked. */
const TEE = ['colour-tee', 'Colour Tee', { 'S / Black': 48, 'M / Black': 48, 'XL / Black': 52, 'XL / White': 52 }, ['unisex-tee-black-front-1.jpg', 'unisex-tee-tone_black-front-2.jpg', 'unisex-tee-tone_white-front-3.jpg'], ['saint-charbel']];
for (const legacy of [false, true]) test(`a tote that the shop has changed since is looked at and confirmed before the checkout${legacy ? ', also one from an older version' : ''}`, async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { rows: [TEE, ...CATALOG] });
  await visit(page, '/store#colour-tee'); await ready(page);
  const sheet = page.locator('#store-piece'), pay = page.locator('#store-checkout'), told = page.locator('#store-bag .is-review');
  await sheet.locator('.pick label', { hasText: /^M$/ }).click();
  await sheet.locator('.buy-add').click();
  await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 1 });
  await calmTote(page);
  [...s.carts.values()].pop().lines[0].id = id('colour-tee', 'XL / Black'); // Whatever did this, it was not the visitor.
  if (legacy) await page.evaluate(() => localStorage.setItem('storeTote', JSON.stringify(JSON.parse(localStorage.getItem('storeTote')).filter(i => i.id).map(({ sku, picks, ...i }) => i))));
  await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page);
  await expect(told).toContainText(WORDS['tote.review']);
  await expect(page.locator('#store-bag .bag-name small')).toHaveText('XL, Black');
  await expect(pay).toHaveAttribute('aria-disabled', 'true');
  await page.waitForTimeout(800); // The tote has slid in.
  { const r = await pay.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(400); } // A finger presses it all the same.
  expect(s.checkouts).toBe(0);
  await expect(told.locator('button')).toBeFocused();
  await expect(told.locator('button')).toHaveText(WORDS['tote.reviewed']);
  await told.locator('button').click();
  await expect(told).toHaveCount(0);
  await expect(pay).toHaveAttribute('aria-disabled', 'false');
  expect(s.checkouts).toBe(0);
  await pay.click();
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.checkouts).toBe(1);
});

const pressed = async (page, target) => { const r = await target.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); expect(await target.evaluate((e, [x, y]) => e.contains(document.elementFromPoint(x, y)), [r.x + r.width / 2, r.y + r.height / 2]), 'the finger is on it').toBe(true); };
const calmTote = page => page.waitForFunction(() => !JSON.parse(localStorage.getItem('storeTote') || '[]').some(i => i.waits));
async function withTee(page, info, size = 'M', color = 'Black') {
  const s = await shop(page.context(), { rows: [TEE, ...CATALOG] }); // One shop for every window.
  await visit(page, '/store#colour-tee'); await ready(page);
  for (const what of [size, color]) await page.locator('#store-piece .pick label', { hasText: new RegExp(`^${what}$`) }).click();
  await page.locator('#store-piece .buy-add').click();
  await expect.poll(s.cart).toEqual({ [`colour-tee/${size} / ${color}`]: 1 }); await calmTote(page);
  s.becomes = (...sizes) => { [...s.carts.values()].pop().lines = sizes.map(x => ({ id: id('colour-tee', x), quantity: 1 })); };
  s.again = async () => { await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(700); };
  return s;
}
const locked = async page => { await expect(bag(page).locator('.is-review')).toContainText(WORDS['tote.review']); await expect(bag(page).locator('.is-review button')).toBeVisible(); await expect(page.locator('#store-checkout')).toHaveAttribute('aria-disabled', 'true'); };

test('the lock outlives a reload, and removing a piece and putting it back does not open it', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.becomes('XL / Black');
  await s.again(); await locked(page);
  await s.again(); await locked(page);
  await bag(page).locator('.bag-line .quiet').click(); await bag(page).locator('.bag-out button').click(); await page.waitForTimeout(300); await locked(page);
  await s.again(); await locked(page);
  await expect(bag(page).locator('.bag-name small')).toHaveText('XL, Black'); await expect(bag(page).locator('.bag-price')).toHaveText('$52');
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.checkouts).toBe(1);
});

test('a second window cannot change what the first one buys or confirms', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again();
  const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other);
  const add = async size => { await other.locator('#store-piece .pick label', { hasText: new RegExp(`^${size}$`) }).click(); await other.locator('#store-piece .buy-add').click(); await calmTote(other); };
  await pressed(page, page.locator('#store-checkout')); await add('XL'); await expect(bag(page).locator('.bag-line')).toHaveCount(2); await page.mouse.up(); await page.waitForTimeout(500);
  expect(s.checkouts).toBe(0); await locked(page);
  await pressed(page, bag(page).locator('.is-review button')); await add('S'); await expect(bag(page).locator('.bag-line')).toHaveCount(3); await page.mouse.up(); await page.waitForTimeout(300);
  await locked(page); expect(s.checkouts).toBe(0);
  await expect(bag(page).locator('.bag-sum strong')).toHaveText('$148'); await page.waitForTimeout(800);
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.cart()).toEqual({ 'colour-tee/M / Black': 1, 'colour-tee/XL / Black': 1, 'colour-tee/S / Black': 1 });
});

test('a sum that does not fit the lines never reaches the checkout', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again();
  for (const [amount, currencyCode] of [['59', 'USD'], ['48', 'CAD']]) {
    s.review = c => ({ ...c, cost: { subtotalAmount: { amount, currencyCode } } });
    for (let i = 0; i < 3; i++) { await goOn(page); await expect(page.locator('#store-checkout')).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['tote.review']); }
    expect(s.checkouts, amount + currencyCode).toBe(0);
  }
  s.review = null; await goOn(page); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48'); if (!s.checkouts) await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a sale that ended since the last visit is told', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.review = c => ({ ...c, cost: { subtotalAmount: { amount: '40', currencyCode: 'USD' } } });
  await s.again(); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$40'); await expect(bag(page).locator('.is-review')).toHaveCount(0);
  s.review = null; await s.again(); await locked(page); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48');
});

test('a change in the last look at the shop is not bought, also after closing and opening the tote', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again();
  let go; s.hold = new Promise(done => { go = done; }); const looks = s.asked.length;
  await page.locator('#store-checkout').click(); await expect.poll(() => s.asked.slice(looks).includes('cart')).toBe(true); s.becomes('XL / White');
  await page.keyboard.press('Escape'); await expect(bag(page)).not.toHaveAttribute('open', ''); await openTote(page); await expect(bag(page)).toHaveAttribute('open', '');
  go(); s.hold = null; await expect(bag(page).locator('.bag-name small')).toHaveText('XL, White'); await locked(page); expect(s.checkouts).toBe(0);
  await bag(page).locator('.is-review button').click(); s.becomes('XL / Black'); await page.locator('#store-checkout').click(); await locked(page); await expect(bag(page).locator('.bag-name small')).toHaveText('XL, Black'); expect(s.checkouts, 'each change asks again').toBe(0);
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('whoever leaves the page has not asked for the checkout any more', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again();
  let go; s.loading = new Promise(done => { go = done; }); await page.locator('#store-checkout').click(); await expect(page.locator('#store-checkout')).toHaveClass(/is-done/);
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  go(); s.loading = null; await page.waitForTimeout(900); expect(s.checkouts).toBe(0); await expect(page.locator('#store-checkout')).not.toHaveClass(/is-done/);
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('size and color may be told in any order', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); const turn = c => { c?.lines.nodes.forEach(l => l.merchandise && (l.merchandise = { ...l.merchandise, selectedOptions: [...l.merchandise.selectedOptions].reverse() })); return c; };
  s.review = turn; await s.again(); await expect(bag(page).locator('.is-review')).toHaveCount(0); await expect(bag(page).locator('.bag-name small')).toHaveText('M, Black');
  await page.locator('#store-checkout').click(); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.checkouts).toBe(1);
});

test('when the shop takes the last piece away the empty tote says so, and nobody is told about the shelf', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.becomes(); await s.again();
  await expect(bag(page).locator('.bag-trouble')).toBeVisible(); await expect(bag(page).locator('.bag-trouble')).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); await expect(bag(page).locator('.is-review button')).toHaveCount(0);
  const heard = await page.evaluate(async () => { const el = document.querySelector('#store-bag .sr[role="status"]'), all = []; new MutationObserver(() => all.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); document.querySelector('#store-again')?.click(); await new Promise(go => setTimeout(go, 900)); return all.join('|'); });
  expect(heard).not.toMatch(/pieces/);
});

test('the photograph comes with the catalog, and the confirmation fits a small phone with large letters', async ({ page }, info) => {
  only(info, 'phone');
  const s = await withTee(page, info); s.becomes('XL / White');
  let go; s.loading = new Promise(done => { go = done; }); await page.goto('about:blank'); await page.goto('/store#bag'); await expect(bag(page).locator('.bag-name small')).toHaveText('XL, White');
  go(); s.loading = null; await ready(page); await expect(bag(page).locator('.bag-line .frame img')).toHaveAttribute('src', /tone_white/); await expect(bag(page).locator('.bag-line .frame small')).toHaveCount(0);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); const button = bag(page).locator('.is-review button'); await button.scrollIntoViewIfNeeded();
  const r = await button.boundingBox(); expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(390);
});

test('a price that rose since the last visit is told, and a tote that did not change is left alone', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { rows: [TEE, ...CATALOG] });
  await visit(page); await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  await calmTote(page);
  await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(300);
  await expect(page.locator('#store-bag .is-review')).toHaveCount(0);
  await expect(page.locator('#store-checkout')).toHaveAttribute('aria-disabled', 'false');
  s.review = c => { c.lines.nodes[0].merchandise.price.amount = '25'; return c; };
  await page.goto('about:blank'); await page.goto('/store'); await ready(page);
  await expect(page.locator('#store-note')).toContainText(WORDS['tote.review']);
  await page.locator('#store-note button').click();
  await expect(page.locator('#store-bag .is-review')).toBeVisible();
  await expect(page.locator('#store-bag .bag-price')).toHaveText('$25');
});

test('a change that arrives between pressing and letting go cannot buy', async ({ page }, info) => {
  only(info, 'laptop');
  const s = await shop(page, { rows: [TEE, ...CATALOG] });
  await visit(page, '/store#colour-tee'); await ready(page);
  await page.locator('#store-piece .buy-add').click();
  await expect.poll(s.cart).toEqual({ 'colour-tee/S / Black': 1 });
  await calmTote(page);
  let let_go; s.hold = new Promise(go => { let_go = go; });
  [...s.carts.values()].pop().lines[0].id = id('colour-tee', 'XL / White');
  await page.goto('about:blank'); await page.goto('/store#bag');
  await expect(page.locator('#store-bag .bag-name small')).toHaveText('S, Black');
  const r = await page.locator('#store-checkout').boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
  let_go(); await expect(page.locator('#store-bag .bag-name small')).toHaveText('XL, White');
  await page.mouse.up(); await page.waitForTimeout(500);
  expect(s.checkouts).toBe(0);
  await expect(page.locator('#store-bag .is-review')).toBeVisible();
});

test('closing the tote ends a checkout that is still being checked', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page);
  await visit(page); await ready(page);
  await line(page, 'Saint Charbel Prayer Mug').locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  await page.locator('#store-note button').click();
  const bag = page.locator('#store-bag'), pay = page.locator('#store-checkout');
  let let_go; s.loading = new Promise(go => { let_go = go; });
  await pay.click(); await expect(pay).toHaveClass(/is-done/);
  await page.keyboard.press('Escape'); await expect(bag).not.toHaveAttribute('open', '');
  await openTote(page); await expect(bag).toHaveAttribute('open', '');
  await expect(pay).not.toHaveClass(/is-done/);
  let_go(); s.loading = null; await page.waitForTimeout(900);
  expect(s.checkouts, 'nobody asked for it again').toBe(0);
  await pay.click();
  await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a choice that sells out stays chosen and cannot be bought', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const closed = [], s = await shop(page, { rows: [TEE, ...CATALOG], closed });
  await visit(page, '/store#colour-tee'); await ready(page);
  const sheet = page.locator('#store-piece');
  await sheet.locator('.pick label', { hasText: /^XL$/ }).click(); await sheet.locator('.pick label', { hasText: /^White$/ }).click();
  await sheet.locator('.buy-add').click();
  await expect.poll(s.cart).toEqual({ 'colour-tee/XL / White': 1 });
  await sheet.locator('.note button').click();
  closed.push(id('colour-tee', 'XL / White'));
  await page.locator('#store-checkout').click();
  await expect(page.locator('#store-bag .bag-trouble')).not.toBeEmpty();
  expect(s.checkouts).toBe(0);
  await page.goBack(); await expect(sheet).toHaveAttribute('open', '');
  await expect(sheet.locator('.pick input:checked')).toHaveCount(2);
  expect(await sheet.locator('.pick input:checked').evaluateAll(l => l.map(i => i.value).sort())).toEqual(['White', 'XL']);
  await expect(sheet.locator('.buy-add')).toBeDisabled();
  await page.keyboard.press('Escape'); await expect(sheet).not.toHaveAttribute('open', '');
  const tee = card(page, 'Colour Tee');
  expect(await tee.locator('.pick input:checked').evaluateAll(l => l.map(i => i.value).sort())).toEqual(['White', 'XL']);
  await expect(tee.locator('.card-add')).toBeDisabled();
});

test('a photo that fails gives way to the next of its color, and none at all is said', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const pictures = ['tee-tone_black-back-1.jpg', 'tee-tone_black-front-2.jpg', 'tee-tone_white-front-3.jpg'];
  await shop(page, { rows: [['colour-tee', 'Colour Tee', { 'S / Black': 48, 'S / White': 48 }, pictures, ['saint-charbel']], ...CATALOG] });
  await page.route(/tone_black-back-1|tone_white-front-3/, r => r.fulfill({ status: 404, body: '' }));
  await visit(page); await ready(page);
  const tee = card(page, 'Colour Tee'); await tee.scrollIntoViewIfNeeded();
  await expect(tee.locator('.frame img')).toHaveAttribute('src', /tone_black-front-2/);
  await expect.poll(() => tee.locator('.frame img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  await tee.locator('.pick label', { hasText: /^White$/ }).click();
  await expect(tee.locator('.frame small')).toBeVisible(); await expect(tee.locator('.frame small')).toHaveText(WORDS['photo.none']);
});

test('two sizes of one piece have buttons with their own names, and a long color fits with large letters', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { rows: [['colour-tee', 'Colour Tee', { 'M / Vintage Heather Grey': 48, 'XL / Vintage Heather Grey': 52, 'M / Extraordinarily': 48 }, ['tee-tone_black-front-1.jpg'], ['saint-charbel']], ...CATALOG] });
  await visit(page, '/store#colour-tee'); await ready(page);
  const sheet = page.locator('#store-piece'), add = sheet.locator('.buy-add');
  for (const size of ['M', 'XL']) { await sheet.locator('.pick label', { hasText: new RegExp(`^${size}$`) }).click(); await sheet.locator('.pick label', { hasText: 'Vintage Heather Grey' }).click(); await add.click(); }
  await expect.poll(s.cart).toEqual({ 'colour-tee/M / Vintage Heather Grey': 1, 'colour-tee/XL / Vintage Heather Grey': 1 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('#store-piece .pick span, #store-grid .card .pick span')].map(e => Math.round(e.getBoundingClientRect().right - innerWidth))))).toBeLessThanOrEqual(0);
  await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page);
  for (const size of ['M', 'XL']) for (const what of ['sheet.less', 'sheet.more', 'tote.remove']) await expect(bag(page).getByRole('button', { name: new RegExp(`${WORDS[what]}.*Colour Tee, ${size}, Vintage Heather Grey$`) })).toHaveCount(1);
});

test('every preview tells its sizes, without a price', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await shop(page); await visit(page); await ready(page);
  for (const [section, pieces] of [['#clothing', ['denim', 'crew', 'high-neck', 'pants', 'caps']], ['#kids', ['baby', 'toddler']]]) for (const piece of pieces) {
    await page.locator(`${section} button[data-piece="${piece}"]`).click();
    const told = page.locator(`${section} .collection-info [data-piece="${piece}"] .collection-sizes`); await expect(told).toBeVisible(); await expect(told).toHaveText(WORDS[`preview.${piece}.sizes`]);
    await expect(page.locator(`${section} .collection-info`)).not.toContainText('$');
  }
});

/* Found by Astra in the third look, 2026-12-29. Each of these once led past what the visitor had agreed to, or told him something untrue. */
const anyway = page => page.locator('#store-checkout').click({ force: true }); // A finger does not ask whether the button is locked.
const kept = page => page.evaluate(() => { const all = JSON.parse(localStorage.getItem('storeTote') || '[]'); return { rows: all.filter(i => i.id).map(i => i.size), agreed: all.find(i => i.agreed)?.agreed.map(i => i.size) }; });
async function twoTees(page, info) { // M and XL, both Black, in the open tote.
  const s = await withTee(page, info); await page.locator('#store-piece .pick label', { hasText: /^XL$/ }).click(); await page.locator('#store-piece .buy-add').click();
  await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 1, 'colour-tee/XL / Black': 1 }); await calmTote(page); await s.again(); await expect(bag(page).locator('.bag-line')).toHaveCount(2); return s;
}

test('putting a piece back does not agree to what changed meanwhile', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await twoTees(page, info);
  await bag(page).locator('.bag-line .quiet').first().click(); await expect.poll(s.cart).toEqual({ 'colour-tee/XL / Black': 1 }); await calmTote(page);
  s.becomes('XL / White'); await anyway(page); await locked(page);
  await bag(page).locator('.bag-out button').click(); await expect(bag(page).locator('.bag-line')).toHaveCount(2); await expect.poll(s.cart).toEqual({ 'colour-tee/XL / White': 1, 'colour-tee/M / Black': 1 }); await calmTote(page);
  await locked(page); expect((await kept(page)).agreed).not.toContain('XL, White');
  await anyway(page); await page.waitForTimeout(400); expect(s.checkouts).toBe(0);
  await s.again(); await locked(page); await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.checkouts).toBe(1);
});

test('putting a piece back while another window fills the tote asks first, and never doubles a line', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again(); const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other);
  const add = async size => { await other.locator('#store-piece .pick label', { hasText: new RegExp(`^${size}$`) }).click(); await other.locator('#store-piece .buy-add').click(); await calmTote(other); };
  await bag(page).locator('.bag-line .quiet').click(); await expect.poll(s.cart).toEqual({}); await calmTote(page); await add('XL'); await expect(bag(page).locator('.bag-line')).toHaveCount(1);
  await bag(page).locator('.bag-out button').click(); await expect(bag(page).locator('.bag-line')).toHaveCount(2); await locked(page); await anyway(page); await page.waitForTimeout(400); expect(s.checkouts).toBe(0);
  await bag(page).locator('.is-review button').click(); await expect(bag(page).locator('.is-review')).toHaveCount(0); await calmTote(page);
  await bag(page).locator('.bag-line', { hasText: 'M, Black' }).locator('.quiet').click(); await calmTote(page); await add('M'); await expect(bag(page).locator('.bag-line')).toHaveCount(2);
  await bag(page).locator('.bag-out button').click(); await expect(bag(page).locator('.bag-out')).toHaveCount(0); await expect(bag(page).locator('.bag-line')).toHaveCount(2); for (const p of await bag(page).locator('.bag-price').allTextContents()) expect(p).toMatch(/^\$\d+$/);
});

test('a full memory keeps the old tote whole: the lock is there again after a reload', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.becomes('S / Black');
  await page.evaluate(() => { // A tote of an older version, and not one letter of room left.
    localStorage.setItem('storeTote', JSON.stringify(JSON.parse(localStorage.getItem('storeTote')).filter(i => i.id).map(({ picks, ...i }) => i)));
    let n = 0; for (let k = 2 ** 22; k >= 1; k /= 2) for (let i = 0; i < 3; i++) try { localStorage.setItem('full' + n, 'x'.repeat(k)); n++; } catch {}
  });
  for (let i = 0; i < 3; i++) { await s.again(); await locked(page); await expect(bag(page).locator('.bag-name small')).toHaveText('S, Black'); await anyway(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(0); }
  expect((await kept(page)).rows).toEqual(['M, Black']);
});

test('the product code of the choice is remembered while something else lies in its place', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info), M = id('colour-tee', 'M / Black'); s.becomes('XL / Black'); await s.again(); await locked(page);
  s.skus = { [M]: 'ANOTHER' }; s.becomes('M / Black'); await s.again(); await goOn(page);
  await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0);
});

test('the same values under other names are another piece', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info), all = f => { s.review = c => { c?.lines.nodes.forEach(l => { l.merchandise = { ...l.merchandise, selectedOptions: f(l.merchandise.selectedOptions) }; }); return c; }; s.catalog = nodes => nodes.filter(p => p.handle === 'colour-tee').forEach(p => p.variants.nodes.forEach(v => { v.selectedOptions = f(v.selectedOptions); })); };
  for (const f of [o => o.map((x, i) => ({ ...x, value: o[1 - i].value })), o => o.map(x => ({ ...x, name: x.name === 'Size' ? 'Style' : x.name }))]) {
    all(f); await s.again(); await locked(page); await anyway(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(0); s.review = s.catalog = null; await s.again(); await expect(bag(page).locator('.is-review')).toHaveCount(0);
  }
  await page.locator('#store-checkout').click(); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a sum that is no amount of money is not shown and not bought', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again();
  for (const amount of [null, '', '48.001', '-1', 'NaN', undefined]) { s.review = c => ({ ...c, cost: { subtotalAmount: { amount, currencyCode: 'USD' } } }); await goOn(page); await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']); await expect(page.locator('#store-checkout')).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48'); expect(s.checkouts, String(amount)).toBe(0); }
  s.review = c => { c.lines.nodes[0].merchandise.price.amount = null; return c; }; await goOn(page); await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']); expect(s.checkouts).toBe(0);
  s.review = c => ({ ...c, cost: { subtotalAmount: { amount: '0.0', currencyCode: 'USD' } } }); await s.again(); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$0'); await page.locator('#store-checkout').click(); await expect(page).toHaveURL(/\/cart\/c\//); // A gift is a true zero.
});

test('whoever changes the number while the checkout is asked for presses again', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again(); let go; s.loading = new Promise(done => { go = done; }); const pay = page.locator('#store-checkout');
  await pay.click(); await expect(pay).toHaveClass(/is-done/); await bag(page).locator('[data-step="1"]').click(); await expect(pay).not.toHaveClass(/is-done/); await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 2 });
  await bag(page).locator('[data-step="-1"]').click(); await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 1 }); go(); s.loading = null; await page.waitForTimeout(900); expect(s.checkouts).toBe(0);
  await expect(bag(page).locator('.is-review')).toHaveCount(0); await pay.click(); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a spoiled memory opens the store and asks before the checkout', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info), good = await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote'))), row = good.find(i => i.id);
  for (const bad of [[row, { agreed: {} }], [row, { agreed: [null] }], [row, { agreed: null }], [row, { agreed: [{ id: row.id }], total: 'x' }], [null, 7, row, { agreed: 'no' }]]) {
    await page.evaluate(t => localStorage.setItem('storeTote', t), JSON.stringify(bad)); await s.again(); await expect(page.locator('#store-grid .card').first()).toBeAttached(); await locked(page); await anyway(page); await page.waitForTimeout(250); expect(s.checkouts, JSON.stringify(bad)).toBe(0);
  }
  for (const bad of ['{}', '7', '"x"', '[[', 'null']) { await page.evaluate(t => localStorage.setItem('storeTote', t), bad); await s.again(); await locked(page); }
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('only the shop is said to have taken something away', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await twoTees(page, info), told = bag(page).locator('.bag-trouble'), gone = /not available any more|so we changed the number/;
  s.becomes('M / Black', 'XL / White'); await s.again(); await locked(page); await expect(told, 'another color lies there: nothing is gone').not.toContainText(gone);
  await bag(page).locator('.bag-line', { hasText: 'M, Black' }).locator('.quiet').click(); await calmTote(page); await locked(page); await expect(told, 'he took it out himself').not.toContainText(gone);
  await bag(page).locator('.bag-line', { hasText: 'XL, White' }).locator('.quiet').click(); await calmTote(page); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(told, 'the shop did take this one').toHaveText(say('trouble.gone', { name: 'Colour Tee, XL, Black' }));
});

test('a change in another window is said once, and the button keeps the focus', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again(); const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other);
  await page.evaluate(() => { window.said = []; window.told = 0; const box = document.querySelector('#store-bag .bag-trouble'), n = document.querySelector('#store-bag .bag-line output'); new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => window.said.push(n.textContent.trim())))).observe(box, { childList: true }); new MutationObserver(l => { window.told += l.length; }).observe(n, { childList: true, characterData: true, subtree: true }); });
  const add = async size => { await other.locator('#store-piece .pick label', { hasText: new RegExp(`^${size}$`) }).click(); await other.locator('#store-piece .buy-add').click(); await calmTote(other); };
  await add('XL'); await locked(page); await page.waitForTimeout(700); const said = await page.evaluate(() => window.said); expect(said).toHaveLength(1); expect(said[0]).toContain(WORDS['tote.review']); expect(said[0]).not.toMatch(/not available/); expect(await page.evaluate(() => window.told), 'the number that stays is not read out again').toBe(0);
  await bag(page).locator('.is-review button').focus(); await add('S'); await expect(bag(page).locator('.bag-line')).toHaveCount(3); await expect(bag(page).locator('.is-review button')).toBeFocused(); expect(s.checkouts).toBe(0);
});

test('a sale that another window has seen is shown here too', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again(); const sum = bag(page).locator('.bag-sum strong'); await expect(sum).toHaveText('$48');
  s.review = c => ({ ...c, cost: { subtotalAmount: { amount: '40', currencyCode: 'USD' } } }); const other = await page.context().newPage(); await other.goto('/store#bag'); await ready(other); await expect(bag(other).locator('.bag-sum strong')).toHaveText('$40');
  await expect(sum).toHaveText('$40'); await expect(bag(page).locator('.is-review')).toHaveCount(0); await page.locator('#store-checkout').click(); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a sale that has ended is not agreed to by changing the number or by putting a piece back', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.review = c => ({ ...c, cost: { subtotalAmount: { amount: '40', currencyCode: 'USD' } } }); await s.again(); await expect(bag(page).locator('.is-review')).toHaveCount(0); s.review = null; await s.again(); await locked(page);
  await bag(page).locator('[data-step="1"]').click(); await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 2 }); await calmTote(page); await locked(page); await anyway(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(0);
  await bag(page).locator('.bag-line .quiet').click(); await expect.poll(s.cart).toEqual({}); await calmTote(page); await bag(page).locator('.bag-out button').click(); await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 2 }); await calmTote(page); await locked(page); await anyway(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(0);
  await goOn(page); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a sum that falls under the finger is not bought with the same press', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); let go; s.hold = new Promise(done => { go = done; }); s.review = c => ({ ...c, cost: { subtotalAmount: { amount: '40', currencyCode: 'USD' } } });
  await page.goto('about:blank'); await page.goto('/store#bag'); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48'); await page.waitForTimeout(700);
  await pressed(page, page.locator('#store-checkout')); go(); s.hold = null; await expect(bag(page).locator('.bag-sum strong')).toHaveText('$40'); await page.mouse.up(); await page.waitForTimeout(500); expect(s.checkouts).toBe(0);
});

test('a last look that comes back after the tote was closed and opened buys nothing', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); await s.again(); let go; s.hold = new Promise(done => { go = done; }); const looks = s.asked.length, pay = page.locator('#store-checkout');
  await pay.click(); await expect.poll(() => s.asked.slice(looks).includes('cart')).toBe(true); await page.keyboard.press('Escape'); await expect(bag(page)).not.toHaveAttribute('open', ''); await openTote(page); await expect(bag(page)).toHaveAttribute('open', '');
  go(); s.hold = null; await page.waitForTimeout(700); expect(s.checkouts, 'nothing had changed, and still nobody asked again').toBe(0); await pay.click(); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('a tote that an older version left waiting still reaches the shop', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await withTee(page, info); s.becomes(); await page.evaluate(() => { localStorage.setItem('storeTote', JSON.stringify(JSON.parse(localStorage.getItem('storeTote')).filter(i => i.id).map(({ picks, ...i }) => i))); localStorage.setItem('storeToteWaits', '1'); });
  await s.again(); await expect.poll(s.cart).toEqual({ 'colour-tee/M / Black': 1 }); await expect(bag(page).locator('.is-review')).toHaveCount(0); await page.locator('#store-checkout').click(); await expect(page).toHaveURL(/\/cart\/c\//);
});

test('what is left can be looked at however much is gone, and the most is 99', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const s = await shop(page, { few: { [id('pray-for-us-tumbler', '')]: 200 } }); await visit(page); await ready(page); const names = ['Saint Charbel Prayer Mug', 'Ave Maria Mug', 'Jesus Saves Mug', 'Iron Sharpens Iron Mug, Black', 'Iron Sharpens Iron Mug, White', 'Iron Sharpens Iron Poster', 'Iron Sharpens Iron Sticker', 'Ave Maria Tote Bag', 'Pray For Us Tumbler'];
  for (const name of names) await line(page, name).locator('.line-add').click(); await expect.poll(() => Object.keys(s.cart()).length).toBe(9); await calmTote(page);
  const cart = [...s.carts.values()].pop(); cart.lines = cart.lines.filter(l => l.id.includes('tumbler')); await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(700);
  await expect(bag(page).locator('.is-review')).toContainText(say('trouble.gone', { name: 'Ave Maria Tote Bag' }));
  for (const what of ['.bag-line .bag-name', '.bag-line .quiet', '.is-review button', '#store-checkout']) { const el = bag(page).locator(what); await el.scrollIntoViewIfNeeded(); expect(await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.height > 10 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), what).toBe(true); }
  await bag(page).locator('.is-review button').click(); const more = bag(page).locator('[data-step="1"]'); for (let i = 1; i < 99; i++) await more.evaluate(b => b.click()); await expect(bag(page).locator('.bag-line output')).toHaveText('99'); await expect(more).toBeDisabled(); await expect(bag(page).locator('[data-step="-1"]')).toBeEnabled();
});

test('with letters twice as large the tote stays inside a small window', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  const narrow = info.project.name === 'phone'; if (narrow) await page.setViewportSize({ width: 320, height: 568 }); await page.route('https://cdn.shopify.com/**', r => r.abort());
  const s = await shop(page, { rows: [TEE, ...CATALOG] }); await page.route('https://cdn.shopify.com/**', r => r.abort()); await visit(page, '/store#bag'); await ready(page); await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); await page.waitForTimeout(700);
  const out = () => bag(page).evaluate(b => { const edge = b.querySelector('.sheet-panel').getBoundingClientRect(); return [...b.querySelectorAll('.bag-title, .bag-empty *, .bag-line *, .bag-sum *, .is-review *, .bag-foot *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.sr') && (r.right > edge.right + 1 || r.left < edge.left - 1); }).map(e => e.className || e.tagName); });
  await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await out()).toEqual([]); await page.keyboard.press('Escape');
  await page.goto('/store#colour-tee'); await ready(page); await page.locator('#store-piece .buy-add').click(); await expect.poll(s.cart).toEqual({ 'colour-tee/S / Black': 1 }); await calmTote(page); [...s.carts.values()].pop().lines[0].quantity = 99; await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); await locked(page); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$4,752'); await expect(bag(page).locator('.bag-line .frame small')).toBeVisible();
  expect(await out()).toEqual([]);
  expect(await bag(page).evaluate(b => { const box = e => e.getBoundingClientRect(), small = b.querySelector('.bag-line .frame small'), f = box(small.parentNode), text = document.createRange(); text.selectNodeContents(small); const t = text.getBoundingClientRect(), [word, sum] = b.querySelector('.bag-sum').children, w = document.createRange(); w.selectNodeContents(word); const r = w.getBoundingClientRect(), q = box(sum); return { photo: t.left >= f.left - 1 && t.right <= f.right + 1, sum: q.left >= r.right || q.top >= r.bottom - 1 }; })).toEqual({ photo: true, sum: true });
});

test('zero-quantity sold-out lines cannot hold a valid item at checkout', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const s = await shop(page);
  const errors = await visit(page);
  await ready(page);
  for (const name of ['Saint Charbel Prayer Mug', 'Ave Maria Mug']) await line(page, name).locator('.line-add').click();
  await expect.poll(s.cart).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1, 'ave-maria-mug/11 oz': 1 });
  await page.locator('#store-note button').click();
  const bag = page.locator('#store-bag'), pay = bag.locator('#store-checkout');
  await expect(bag.locator('.bag-line')).toHaveCount(2);
  // A live US cart keeps an out-of-stock variant with quantity 0 and excludes it from the total.
  const unavailable = [...s.carts.values()].at(-1).lines.find(l => l.id.includes('ave-maria-mug'));
  unavailable.quantity = 0;
  s.review = c => {
    for (const l of c.lines.nodes) if (!l.quantity) l.merchandise.availableForSale = false;
    return c;
  };
  await goOn(page);
  await expect(bag.locator('.bag-trouble')).toContainText(WORDS['tote.review']);
  expect(s.checkouts).toBe(0);
  await expect(bag.locator('.bag-line')).toHaveCount(1);
  await expect(bag.locator('.bag-name')).toContainText('Saint Charbel Prayer Mug');
  await expect(bag.locator('.bag-sum strong')).toHaveText('$22');
  expect(s.cart()).toEqual({ 'saint-charbel-prayer-mug/11 oz': 1 });
  expect(s.asked.filter(x => x !== 'catalog').slice(-3)).toEqual(['cart', 'cartLinesRemove', 'cart']);
  await goOn(page);
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.checkouts).toBe(1);
  expect(errors).toEqual([]);
});

/* ---- Words and truth, read from the files ---- */
test('every word comes from the catalog, and nothing private or untrue is printed', async ({}, info) => {
  only(info, 'laptop');
  const html = fs.readFileSync(path.join(ROOT, 'store.html'), 'utf8'), source = fs.readFileSync(path.join(ROOT, 'src/pages/store.html'), 'utf8')
    .replace('{{> store-dialogs}}', fs.readFileSync(path.join(ROOT, 'src/components/store-dialogs.html'), 'utf8')), script = fs.readFileSync(path.join(ROOT, 'store.js'), 'utf8');
  const plain = source.replace(/\{\{copy [^}]*\}\}/g, '').replace(/\{\{>[^}]*\}\}/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ').replace(/&\w+;/g, ' ');
  expect(plain.match(/[A-Za-z]{2,}/g), 'no word stands in the page source itself').toBeNull();
  expect(html + script + JSON.stringify(WORDS)).not.toMatch(/[\w.]+@[\w.]+\.\w+|gmail/i);
  expect(html + script).not.toMatch(/descriptionHtml|\.body\b(?!Used)[^.]*innerHTML|insertAdjacentHTML|innerHTML/);
  expect(JSON.stringify(WORDS)).not.toMatch(/drinkware|\bjava\b|goodies|hurry|only \d+ left|buy now/i);
  for (const key of ['all.ships', 'sheet.ships', 'tote.shipping']) expect(WORDS[key]).toContain('Ships within the United States');
  for (const key of Object.keys(WORDS)) expect(source.includes(`{{copy store ${key}}}`), `${key} is used`).toBe(true);
  expect(WORDS.title.length).toBeLessThanOrEqual(60);
  expect(WORDS.description.length).toBeLessThanOrEqual(155);
});

test('every picture the page names is there', async ({}, info) => {
  only(info, 'laptop');
  const html = fs.readFileSync(path.join(ROOT, 'store.html'), 'utf8'), size = name => fs.statSync(path.join(ROOT, name)).size;
  for (const [, name] of html.matchAll(/(?:src|srcset)="\.?\/?(media\/store\/[^"\s]+)/g)) expect(size(name), name).toBeLessThan(200 * 1024);
  for (const [, handle] of html.matchAll(/class="line"[^>]*data-handle="([^"]+)"/g)) expect(size(`media/store/shots/${handle}.webp`), handle).toBeLessThan(140 * 1024);
  const social = fs.readFileSync(path.join(ROOT, html.match(/property="og:image" content="https:\/\/marsharbel\.com\/([^"]+)"/)[1]));
  expect(social.length).toBeLessThan(200 * 1024);
  const at = social.indexOf(Buffer.from([0xff, 0xc0]));
  expect([social.readUInt16BE(at + 7), social.readUInt16BE(at + 5)], 'the size social pages ask for').toEqual([1200, 630]);
});

test('what a visitor downloads stays small', async ({}, info) => {
  only(info, 'laptop');
  const { gzipSync } = require('node:zlib'), size = name => gzipSync(fs.readFileSync(path.join(ROOT, name))).length;
  expect(size('store.js'), '14 until 2026-12-29; two more for a checkout that takes only what the visitor has seen and agreed to').toBeLessThanOrEqual(16 * 1024);
  expect(size('store.css')).toBeLessThanOrEqual(12 * 1024);
  expect(size('store-candles.css')).toBeLessThanOrEqual(3 * 1024);
  expect(size('store-collection.css')).toBeLessThanOrEqual(3.4 * 1024);
  expect(size('store-collection.js')).toBeLessThanOrEqual(3.2 * 1024);
  expect(size('store-live.css'), 'fetched with the live clothes').toBeLessThanOrEqual(2 * 1024);
  expect(size('store-wardrobe.js'), 'two whole scenes, fetched only when the clothes come near').toBeLessThanOrEqual(26.5 * 1024);
  for (const [name, most] of [['garden/garden-wide', 120], ['garden/garden-tall', 120], ['garden/flowers', 90], ['room/wall', 80], ['room/floor', 30]]) expect(fs.statSync(path.join(ROOT, 'media/store/' + name + '.webp')).size, name).toBeLessThan(most * 1024);
  expect(size('store-rail.css')).toBeLessThanOrEqual(4 * 1024);
  expect(size('store-rail.js')).toBeLessThanOrEqual(6 * 1024);
  expect(size('store-rack.js'), 'fetched only when the clothes come near').toBeLessThanOrEqual(13 * 1024);
});

/* ---- The clothes rack ---- */
const GARMENTS = ['charbel-boxy-tee', 'iron-boxy-tee', 'found-boxy-tee', 'still-boxy-tee', 'crown-boxy-tee', 'grace-oversized-hoodie', 'found-oversized-hoodie'];
const RACK = `window.scRack=(canvas,o)=>{const r=window.rack={p:-1,turns:[],hit:-1,o};setTimeout(o.onReady);return{size(box,unit,y){r.box=box;r.unit=unit;r.y=y},at(p){r.p=p},turn(i,f){r.turns.push([i,f])},over:()=>-1,pick:()=>r.hit,enter(){r.met=true},look(){},redraw(){},destroy(){}}}`;
async function wardrobe(page, { drawn = true, calm = false } = {}) {
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  if (drawn) await page.route('**/store-rack.js*', r => r.fulfill({ contentType: 'text/javascript', body: RACK }));
  const rows = GARMENTS.map(handle => [handle, handle, { 'S / Black': 48 }, ['back', 'front'].map(side => `MS-${handle}-tone_black-${side}.png`), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] });
  store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await visit(page);
  await page.locator('#vespers').scrollIntoViewIfNeeded();
  await expect(page.locator('#vespers')).toHaveClass(drawn ? /rail-drawn/ : /rail-ready/);
  await page.locator('#vespers .rail').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  return { front: () => page.locator('.rail-pick').inputValue().then(Number), name: page.locator('.rail-link') };
}

test('the clothes rack: a mouse pulls it, quick steps add up and every garment is one touch away', async ({ page }, info) => {
  only(info, 'laptop');
  const { front, name } = await wardrobe(page), last = GARMENTS.length - 1;
  await expect.poll(() => page.evaluate(() => window.rack.met), 'it greets once it is in view').toBe(true);
  expect(await front(), 'the first choice hangs in the middle').toBe(last / 2);
  const box = await page.locator('#vespers .rail').boundingBox(), y = box.y + box.height / 2;
  const hem = page.locator('.rail-next');
  await hem.click(); await hem.click(); await hem.click();
  await expect.poll(front, 'three quick steps are three garments').toBe(last);
  await expect(hem).toBeDisabled();
  await page.mouse.move(400, y); await page.mouse.down(); await page.mouse.move(520, y, { steps: 6 }); await page.mouse.move(900, y, { steps: 10 }); await page.waitForTimeout(160); await page.mouse.up();
  await expect.poll(front, 'the hand moved it').toBeLessThan(last - 1);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => window.rack.p % 1), 'it rests with one garment in front').toBeCloseTo(0, 1);
  expect(await page.evaluate(() => window.rack.turns.filter(t => t[1]).length), 'a pull is not a tap').toBe(0);
  const pick = page.locator('.rail-pick');
  for (const at of [last, 0, 4]) {
    await pick.fill(String(at));
    await expect.poll(() => page.evaluate(() => Math.round(window.rack.p * 100) / 100)).toBe(at);
    await expect(pick).toHaveAttribute('aria-valuetext', await name.textContent());
  }
  const rail = page.locator('#vespers .rail');
  await rail.press('Home'); await expect.poll(front).toBe(0);
  await rail.press('End'); await expect.poll(front).toBe(last);
  await expect.poll(() => page.evaluate(() => window.rack.p)).toBe(last);
  await page.evaluate(() => { window.rack.hit = 2; }); await page.mouse.click(300, y);
  await expect.poll(front, 'a garment at the side comes forward').toBe(2);
  await page.waitForTimeout(900);
  await page.mouse.click(300, y);
  expect(await page.evaluate(() => window.rack.turns.at(-1)), 'the one in front turns round').toEqual([2, true]);
  await rail.press('ArrowRight'); await expect.poll(front).toBe(3);
  await expect.poll(() => page.evaluate(() => window.rack.turns.at(-1)), 'and shows its art again when it leaves').toEqual([2, false]);
});

test('the clothes rack never holds the page, and less movement still reaches every garment', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const { front } = await wardrobe(page, { calm: true }), last = GARMENTS.length - 1;
  await page.locator('.rail-pick').fill(String(last));
  expect(await front()).toBe(last);
  await page.evaluate(() => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))));
  expect(await page.evaluate(() => window.rack.p), 'at once, without a glide').toBe(last);
  const off = () => page.evaluate(() => { const s = document.querySelector('#vespers').getBoundingClientRect(), l = document.querySelector('.rail').getBoundingClientRect(), k = window.rack; return [k.box.height - s.height, k.y - k.unit * .055 - (l.top - s.top)].map(Math.abs); }).then(gaps => Math.max(...gaps));
  await expect.poll(off, 'the drawing knows where the rail is').toBeLessThan(1);
  const rail = page.locator('#vespers .rail'), height = () => page.evaluate(() => scrollY), mid = async el => { const b = await el.boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
  expect(await rail.evaluate(el => [new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }), new Event('touchstart', { bubbles: true, cancelable: true }), new Event('touchmove', { bubbles: true, cancelable: true })].map(e => { el.dispatchEvent(e); return e.defaultPrevented; })), 'it stops no wheel and no finger').toEqual([false, false, false]);
  expect(await rail.evaluate(el => getComputedStyle(el).touchAction)).toMatch(/pan-y|manipulation|auto/);
  const push = async el => {
    const [x, y] = await mid(el), top = await height();
    if (info.project.name === 'laptop') { await page.mouse.move(x, y); await page.mouse.wheel(0, 200); }
    else await (await page.context().newCDPSession(page)).send('Input.synthesizeScrollGesture', { x, y, yDistance: -200, gestureSourceType: 'touch' });
    await expect.poll(async () => await height() - top, { timeout: 3000 }).toBeGreaterThan(80).catch(() => {});
    return await height() - top;
  };
  // Some browsers on build servers cannot play a finger; the heading tells whether this one can.
  await rail.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  if (await push(page.locator('#vespers-title')) > 80) { await rail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); expect(await push(rail), 'the page moves on').toBeGreaterThan(80); }
  else expect(info.project.name, 'a wheel always works').toBe('phone');
  expect(await front(), 'the rack stays').toBe(last);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the clothes rack lets go with the hand, and another width keeps the garment', async ({ page }, info) => {
  only(info, 'laptop');
  const { front, name } = await wardrobe(page), rail = page.locator('#vespers .rail');
  const box = await rail.boundingBox();
  await page.mouse.move(600, box.y + 3); await page.mouse.down(); await page.mouse.move(600, box.y - 40, { steps: 4 }); await page.mouse.up();
  await page.mouse.move(500, box.y + 80); await page.mouse.move(900, box.y + 80, { steps: 8 });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.rack.p), 'nobody holds it').toBe(3);
  await expect(rail).not.toHaveClass(/is-held/);
  await page.locator('.rail-pick').fill('2');
  await expect.poll(() => page.evaluate(() => window.rack.p)).toBe(2);
  await page.waitForTimeout(300);
  const chosen = await name.textContent();
  for (const width of [1024, 640, 1440, 390, 1366]) {
    await page.setViewportSize({ width, height: 700 });
    await page.waitForTimeout(250);
    expect([width, await front(), await page.evaluate(() => Math.round(window.rack.p * 100) / 100), await name.textContent()]).toEqual([width, 2, 2, chosen]);
  }
  await rail.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const now = await rail.boundingBox(), y = now.y + 80;
  await page.mouse.move(700, y); await page.mouse.down(); await page.mouse.move(690, y, { steps: 3 });
  await page.setViewportSize({ width: 1000, height: 700 }); await page.waitForTimeout(250);
  const again = await rail.boundingBox();
  await page.mouse.move(689, again.y + 80); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(700);
  expect([await front(), await name.textContent()], 'also while the hand holds it').toEqual([2, chosen]);
});

test('the clothes rack keeps its controls in the page with letters twice as large, and shows the keyboard where it is', async ({ page }, info) => {
  only(info, 'small-phone', 'laptop');
  await wardrobe(page, { calm: true });
  await page.locator('.rail-pick').focus(); await page.keyboard.press('ArrowRight');
  for (const s of ['.rail-pick', '.rail-next', '.rail']) { await page.locator(`#vespers ${s}`).focus(); await expect(page.locator(`#vespers ${s}`)).toHaveCSS('outline-color', 'rgb(255, 207, 148)'); }
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const out = await page.evaluate(() => [...document.querySelectorAll('#vespers :is(button, input, .rail-link, #rail-help)')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1; }).map(e => e.className));
  expect(out).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'nor does anything else on the page').toBeLessThanOrEqual(0);
  if (info.project.name !== 'laptop') return;
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await page.setViewportSize({ width: 640, height: 450 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), 'two narrow lists stay in the page').toBe(640);
});

test('without the drawing, or when it is lost, the photographs hang on the rail at the same garment', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const { front } = await wardrobe(page);
  await page.locator('.rail-pick').fill('5');
  await expect.poll(front).toBe(5);
  expect(await page.locator('#vespers .hanger img[src]').count(), 'no photograph is fetched twice').toBe(0);
  await page.waitForTimeout(900);
  await page.evaluate(() => window.rack.o.onLost());
  await expect(page.locator('#vespers')).not.toHaveClass(/rail-drawn/);
  await expect(page.locator('#vespers canvas')).toHaveCount(0);
  await expect(page.locator('#vespers .hanger img[src]')).toHaveCount(GARMENTS.length * 2);
  await expect(page.locator('#vespers .hanger').nth(5)).toHaveClass(/chosen/);
  expect(await front()).toBe(5);
});

test('quick keys on the slider add up, a caught rack is not a tap, and one name is read out', async ({ page }, info) => {
  only(info, 'laptop');
  const { name } = await wardrobe(page), pick = page.locator('.rail-pick'), rail = page.locator('#vespers .rail'), place = () => page.evaluate(() => window.rack.p);
  await page.evaluate(() => { window.told = []; new MutationObserver(() => window.told.push(document.querySelector('.rail-told').textContent)).observe(document.querySelector('.rail-told'), { childList: true }); });
  await pick.fill('0'); await expect.poll(place).toBe(0);
  await pick.focus();
  for (let i = 0; i < 5; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(90); }
  await expect(pick).toHaveValue('5');
  await expect.poll(place, 'five presses are five garments').toBe(5);
  await expect(pick).toHaveAttribute('aria-valuetext', await name.textContent());
  await page.waitForTimeout(700); // The quiet moment after the last key.
  expect(await page.evaluate(() => window.told), 'the slider says its own name').toEqual([]);
  await rail.focus(); await rail.press('Home');
  await expect.poll(place).toBe(0);
  await expect.poll(() => page.evaluate(() => window.told)).toEqual([await name.textContent()]);
  await rail.press('Alt+ArrowRight'); await rail.press('Meta+ArrowRight'); await page.waitForTimeout(200);
  expect(await place(), 'keys of the browser stay with the browser').toBe(0);
  const box = await rail.boundingBox(), y = box.y + box.height / 2, turns = () => page.evaluate(() => window.rack.turns.filter(t => t[1]).length);
  await page.evaluate(() => { window.rack.hit = 0; });
  await page.mouse.move(700, y); await page.mouse.down(); await page.mouse.move(702, y + 90, { steps: 5 }); await page.mouse.up();
  await page.locator('.rail-next').click(); await page.locator('.rail-next').click(); await page.locator('.rail-next').click(); await page.locator('.rail-next').click();
  await page.evaluate(() => { window.rack.hit = 2; });
  await page.mouse.move(700, y); await page.mouse.down();
  const caught = await place(); await page.waitForTimeout(400);
  expect(Math.abs(await place() - caught), 'the hand holds the moving rack').toBeLessThan(.35);
  await page.mouse.up(); await page.waitForTimeout(900);
  expect(await place() % 1, 'and lets it settle').toBeCloseTo(0, 1);
  expect(await turns(), 'neither turned a garment').toBe(0);
});

test('what was asked for before the drawing came is what it shows', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  let give; await page.route('**/store-rack.js*', async r => { await new Promise(go => { give = go; }); await r.fulfill({ contentType: 'text/javascript', body: RACK }); });
  const rows = GARMENTS.map(handle => [handle, handle, { 'S / Black': 48 }, ['back', 'front'].map(side => `MS-${handle}-tone_black-${side}.png`), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] }); store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await page.goto('/store', { waitUntil: 'commit' });
  await expect(page.locator('#vespers')).toHaveClass(/rail-ready/); await page.locator('#vespers').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(() => !!give).toBe(true);
  await page.locator('.rail-flip').click(); await expect(page.locator('.rail-flip')).toHaveText(say('vespers.back'));
  give(); await expect(page.locator('#vespers')).toHaveClass(/rail-drawn/);
  expect(await page.evaluate(() => window.rack.turns), 'the turned garment is turned').toContainEqual([3, true]);
  await expect(page.locator('.rail-flip')).toHaveText(say('vespers.back'));
  await page.locator('.rail-next').click(); await expect.poll(() => page.evaluate(() => window.rack.p)).toBe(4);
  await page.locator('.rail-prev').click(); await expect.poll(() => page.evaluate(() => window.rack.p), 'and the rack still goes one by one').toBe(3);
});

test('a link to the clothes stays on them, no line shows above them, and a journey given up leaves nothing turned', async ({ page }, info) => {
  only(info, 'laptop', 'tablet');
  await page.route('**/store-rack.js*', r => r.fulfill({ contentType: 'text/javascript', body: RACK }));
  const rows = GARMENTS.map(handle => [handle, handle, { 'S / Black': 48 }, ['back', 'front'].map(side => `MS-${handle}-tone_black-${side}.png`), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] }); store.collections = [...COLLECTIONS, ['vespers', 'Vespers']]; store.slow = 700;
  await visit(page, '/store#vespers');
  await expect(page.locator('#vespers')).toHaveClass(/rail-drawn/);
  const top = () => page.locator('#vespers').evaluate(el => el.getBoundingClientRect().top);
  await page.waitForTimeout(500);
  expect(await top()).toBeGreaterThan(20); expect(await top()).toBeLessThan(140);
  expect(await page.locator('#vespers').evaluate(el => parseFloat(getComputedStyle(el, '::before').top)), 'the fade covers the seam').toBeLessThan(0);
  const rail = page.locator('#vespers .rail'), place = () => page.evaluate(() => window.rack.p), last = GARMENTS.length - 1;
  await rail.press('Home'); await expect.poll(place).toBe(0);
  await rail.press('End'); await rail.press('Enter');
  await expect(page.locator('.rail-flip')).toHaveText(say('vespers.back'));
  await rail.press('Home');
  await expect(page.locator('.rail-flip'), 'the button speaks of the one that comes').toHaveText(say('vespers.front'));
  expect(await page.evaluate(() => window.rack.turns.at(-1)), 'the one given up shows its art').toEqual([last, false]);
  await expect.poll(place).toBe(0);
  await expect(page.locator('#vespers .hanger.front')).toHaveCount(0);
});

test('a slow drawing leaves no blank shirts, the plain rail counts quick steps, and the search keeps its sentence', async ({ page }, info) => {
  only(info, 'laptop', 'small-phone');
  let give; await page.route('**/store-rack.js*', async r => { await new Promise(go => { give = go; }); await r.abort().catch(() => {}); });
  const rows = GARMENTS.map(handle => [handle, handle, { 'S / Black': 48 }, ['back', 'front'].map(side => `MS-${handle}-tone_black-${side}.png`), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] }); store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await page.goto('/store', { waitUntil: 'commit' }); // The page never ends loading while the script is on its way.
  await expect(page.locator('#vespers')).toHaveClass(/rail-ready/); await page.locator('#vespers').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect.poll(() => !!give).toBe(true);
  await expect(page.locator('#vespers .hanger img:visible')).toHaveCount(0);
  const mid = await page.locator('#vespers .hanger').nth(3).evaluate(el => { const r = el.getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - innerWidth / 2); });
  expect(mid, 'the named garment hangs in the middle').toBeLessThan(3);
  give(); await expect(page.locator('#vespers .hanger img[src]')).toHaveCount(GARMENTS.length * 2);
  const rail = page.locator('#vespers .rail');
  await rail.focus(); for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(70); }
  await expect(page.locator('#vespers .hanger').nth(6)).toHaveClass(/chosen/);
  expect(fs.readFileSync(path.join(ROOT, 'search-index/en.json'), 'utf8')).not.toContain(say('vespers.sorry'));
  if (info.project.name === 'laptop') return;
  await page.setViewportSize({ width: 320, height: 700 });
  const ends = await page.locator('.line:not(.is-open) .line-price small').evaluateAll(all => [...new Set(all.filter(e => e.offsetWidth).map(e => { const r = document.createRange(); r.selectNodeContents(e); return Math.round(r.getBoundingClientRect().right); }))]);
  expect(Math.max(...ends) - Math.min(...ends), 'the words of the lists end on one line').toBeLessThan(3);
});

test('a piece shows how many colours it has before it is opened, and all their photographs are asked for', async ({ page }, info) => {
  only(info, 'laptop', 'small-phone');
  await page.route('**/store-rack.js*', r => r.fulfill({ contentType: 'text/javascript', body: RACK }));
  const cloths = ['Vintage Black', 'Black', 'Navy', 'Forest', 'Maroon', 'True Royal', 'Asphalt', 'Vintage Brown', 'Vintage Heather Grey', 'Athletic Heather', 'Dust', 'White'], tag = c => (c.includes(' ') ? '' : 'tone_') + c.toLowerCase().replaceAll(' ', '_');
  cloths[10] = 'Sand'; // A cloth the page does not know yet is counted, and stands as an empty ring.
  const rows = [['many-oversized-hoodie', cloths, 'Saint Charbel and the Angels Oversized Hoodie'], ['one-boxy-tee', ['Vintage Black'], 'One Boxy Tee']].map(([handle, all, name]) => [handle, name, Object.fromEntries(all.map(c => [`S / ${c}`, 78])), all.flatMap(c => ['back', 'front'].map(side => `MS-${handle}-${tag(c)}-${side}.png`)), ['vespers'], 'off']);
  const store = await shop(page, { rows: [...CATALOG, ...rows] }); store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await visit(page, '/store#vespers');
  await expect(page.locator('#vespers')).toHaveClass(/rail-drawn/);
  await expect(page.locator('.rail-tones i')).toHaveCount(12);
  await expect(page.locator('.rail-tones')).toHaveText(say('vespers.tones', { n: 12 }));
  const wide = await page.evaluate(() => [...document.querySelectorAll('.rail-tones i')].every(i => { const r = i.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width >= 12; }));
  expect(wide).toBe(true);
  const inks = await page.locator('.rail-tones i').evaluateAll(all => all.map(i => getComputedStyle(i).backgroundColor));
  expect(new Set(inks).size, 'every cloth has its own dot').toBe(12); expect([inks[0], inks[10]]).toEqual(['rgb(54, 53, 51)', 'rgba(0, 0, 0, 0)']);
  const drop = () => page.locator('.rail-pick').evaluate(el => el.getBoundingClientRect().top - document.querySelector('#vespers').getBoundingClientRect().top), y = await drop();
  await page.locator('.rail-next').click(); await expect(page.locator('.rail-tones i')).toHaveCount(0);
  expect(Math.abs(await drop() - y), 'the slider never hops').toBeLessThan(info.project.name === 'laptop' ? 8 : 2);
  await page.locator('.rail-prev').click(); await expect(page.locator('.rail-tones i')).toHaveCount(12);
  await page.locator('.rail-link').click();
  await page.locator('dialog[open] label').filter({ hasText: 'Vintage Heather Grey' }).click();
  await expect(page.locator('dialog[open] img[src*="vintage_heather_grey"]')).toHaveCount(2);
  expect(fs.readFileSync(path.join(ROOT, 'store.js'), 'utf8')).toContain('images(first: 40)');
});

test('a page from before the colours still opens the shop with the new script', async ({ page }, info) => {
  only(info, 'laptop');
  await page.route('**/store', async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace(/ data-tones="[^"]*"/, '').replace('<p class="rail-tones"></p>', '') }); });
  const { name } = await wardrobe(page);
  await expect(page.locator('.rail-tones')).toHaveCount(0); await expect(name).not.toBeEmpty();
  await expect(page.locator('#vespers')).toHaveClass(/rail-live/);
});

test('a photograph that never comes is said, and bare cloth never stands for a print', async ({ page }, info) => {
  only(info, 'laptop', 'phone');
  const { front } = await wardrobe(page);
  expect(await page.evaluate(() => ['Black', 'Vintage Black', 'Vintage Heather Grey'].map(c => window.storeColors({ pictures: ['a-tone_black-back', 'a-vintage_black-back', 'a-vintage_heather_grey-back'] }, c))), 'each colour finds its own pictures').toEqual([['a-tone_black-back'], ['a-vintage_black-back'], ['a-vintage_heather_grey-back']]);
  const at = await front(), flip = page.locator('.rail-flip'), sorry = page.locator('.rail-sorry');
  await expect(sorry).toBeHidden();
  await page.evaluate(i => window.rack.o.onBad(i, 0), at);
  await expect(flip, 'there is one side only').toBeDisabled();
  expect(await page.evaluate(() => window.rack.turns.at(-1)), 'the side that came looks out').toEqual([at, true]);
  await page.locator('#vespers .rail').press('Enter');
  expect(await page.evaluate(() => window.rack.turns.length)).toBe(1);
  await expect(sorry).toBeHidden();
  await page.evaluate(i => window.rack.o.onBad(i, 1), at);
  await expect(sorry).toHaveText(say('vespers.sorry'));
  await page.locator('.rail-next').click();
  await expect.poll(front).toBe(at + 1);
  await expect(sorry).toBeHidden(); await expect(flip).toBeEnabled();
  // The plain rail says it too, and shows no broken picture.
  await page.unroute('**/*.png*').catch(() => {});
  await page.route(/cdn\.shopify\.com/, r => r.abort());
  await page.evaluate(() => window.rack.o.onLost());
  await expect(sorry).toBeVisible();
  await expect(page.locator('#vespers .hanger.chosen img:visible')).toHaveCount(0);
});

test('Vespers browses both faces and sold-out colors without enabling checkout', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const rows = ['iron-boxy-tee', 'found-boxy-tee'].map(handle => [
    handle, handle, { 'S / Black': 48, 'S / Navy Blazer': 48 },
    ['tone_black', 'navy_blazer'].flatMap(tone => ['back', 'front'].map(side => 'MS-Iron-' + tone + '-' + side + '.png')),
    ['vespers'], 'off'
  ]);
  const store = await shop(page, { rows: [...CATALOG, ...rows] });
  store.collections = [...COLLECTIONS, ['vespers', 'Vespers']];
  await visit(page);
  const rail = page.locator('#vespers .rail');
  await expect(rail.locator('.hanger')).toHaveCount(2);
  await rail.press('ArrowRight');
  await expect(page.locator('.rail-link')).toHaveAttribute('href', '#found-boxy-tee');
  await rail.press('Enter');
  await expect(rail.locator('.chosen')).toHaveClass(/front/);
  await page.locator('.rail-link').click();
  await page.locator('dialog[open] label').filter({ hasText: 'Navy Blazer' }).click();
  await expect(page.locator('dialog[open] img[src*="navy_blazer"]')).toHaveCount(2);
  await expect(page.locator('dialog[open] .buy-add')).toBeDisabled();
});

/* ---- The live clothes (store-wardrobe.js). A stand-in keeps the book of what the drawing is told; the drawing itself needs a graphics card. */
const liveBook = page => page.addInitScript(() => {
  window.told = {};
  const stand = (canvas, { garden, count, onReady, onLost, onPaint }) => {
    const name = garden ? 'kids' : 'clothing', book = window.told[name] = { count, wear: {}, faces: {}, lose: onLost, calls: 0 };
    setTimeout(onReady, 30); setInterval(onPaint, 50);
    return {
      get front() { const w = book.wear[book.chosen] || [, '', []]; return { key: w[1], sides: w[2], stands: true }; }, fill(i, img) { if (img && book.wear[i]) book.wear[i][2][1] = true; },
      size(box, frame, words) { Object.assign(book, { box, frame, words }); }, wear(i, kind, photos, { key, twirl }) { book.calls++; book.wear[i] = [kind, key, photos.map(p => !!p), twirl]; },
      choose(i) { book.chosen = i; }, face(i, back) { book.faces[i] = back; }, near(z) { book.near = z; }, enter() { book.entered = true; }, look(on) { book.seen = on; }, push() { book.pushed = true; }, touch() {}, redraw() {}, destroy() {}
    };
  };
  Object.defineProperty(window, 'scWardrobe', { get: () => stand, set() {} });
});
const book = (page, name) => page.evaluate(n => { const b = window.told[n]; return b && JSON.parse(JSON.stringify(b)); }, name);

test('the live clothes wear what the page has chosen, side for side', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await liveBook(page);
  await shop(page);
  const errors = await visit(page, '/store#clothing');
  const adult = page.locator('#clothing'), pieces = ['denim', 'crew', 'high-neck', 'pants', 'caps'];
  await expect(adult).toHaveClass(/is-live/);
  await expect.poll(async () => Object.keys((await book(page, 'clothing'))?.wear || {}).length).toBe(5);
  for (const [i, kind] of pieces.entries()) expect((await book(page, 'clothing')).wear[i].slice(0, 2)).toEqual([kind, kind + '/charbel']);
  // Only a garment that has two printed views can show the other side; the rest never gets an invented one.
  expect((await book(page, 'clothing')).wear[0][2]).toEqual([true, false]);
  await expect.poll(async () => (await book(page, 'clothing')).wear[2][2], 'its other side follows when there is time').toEqual([true, true]);
  await adult.locator('button[data-piece="high-neck"]').click();
  await expect.poll(async () => (await book(page, 'clothing')).chosen).toBe(2);
  await adult.getByRole('button', { name: WORDS['preview.front'] }).click();
  await expect.poll(async () => (await book(page, 'clothing')).faces[2]).toBe(true);
  await adult.locator('select').selectOption('iron');
  await expect.poll(async () => Object.values((await book(page, 'clothing')).wear).map(w => w[1])).toEqual(pieces.map(kind => kind + '/iron'));
  await adult.locator('.collection-zoom').click();
  await expect.poll(async () => !!(await book(page, 'clothing')).near).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await book(page, 'clothing')).near).toBe(0);
  // The picture on a model is a photograph and is shown as one.
  await adult.locator('button[data-piece="pants"]').click();
  await adult.getByRole('button', { name: WORDS['preview.model'] }).click();
  await expect(adult).toHaveClass(/is-photo/);
  await expect(adult.locator('.collection-stage img')).toHaveCSS('opacity', '1');
  await adult.getByRole('button', { name: WORDS['preview.back'] }).click();
  await expect(adult).not.toHaveClass(/is-photo/);
  await expect(adult.locator('.collection-stage img')).toHaveAttribute('alt', /./);
  await page.locator('#kids').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  const kids = page.locator('#kids'), designs = await kids.locator('select option').evaluateAll(all => all.map(o => o.value));
  await expect.poll(async () => Object.values((await book(page, 'kids'))?.wear || {}).map(w => w[1])).toEqual(designs.map(d => 'baby/' + d));
  await kids.locator('button[data-piece="toddler"]').click();
  await expect.poll(async () => Object.values((await book(page, 'kids')).wear).map(w => w[1])).toEqual(designs.map(d => 'toddler/' + d));
  await kids.locator('select').selectOption('found');
  await expect.poll(async () => (await book(page, 'kids')).chosen).toBe(designs.indexOf('found'));
  expect(errors).toEqual([]);
});

test('a hand on the live clothes: a swipe brings the next piece, a tap turns it, and the page still scrolls', async ({ page }, info) => {
  only(info, 'phone', 'laptop');
  await liveBook(page);
  await shop(page);
  await visit(page, '/store#clothing');
  const adult = page.locator('#clothing'), stage = adult.locator('.collection-stage');
  await expect(adult).toHaveClass(/is-live/);
  await expect(stage).toHaveCSS('touch-action', 'pan-y');
  await stage.scrollIntoViewIfNeeded();
  const swipe = (dx, dy = 0) => stage.evaluate((el, [dx, dy]) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3, at = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 5, pointerType: 'touch', button: 0, buttons: 1, bubbles: true, clientX: x, clientY: y }));
    at('pointerdown', x, y); for (let i = 1; i < 6; i++) at('pointermove', x + dx * i / 5, y + dy * i / 5); at('pointerup', x + dx, y + dy);
  }, [dx, dy]);
  await swipe(-120);
  await expect(adult.locator('button[data-piece="crew"]')).toHaveAttribute('aria-pressed', 'true');
  await swipe(120); await swipe(120);
  await expect(adult.locator('button[data-piece="caps"]')).toHaveAttribute('aria-pressed', 'true');
  await swipe(20, 160); // That finger scrolls the page.
  await expect(adult.locator('button[data-piece="caps"]')).toHaveAttribute('aria-pressed', 'true');
  await adult.locator('button[data-piece="high-neck"]').click();
  await expect(adult.locator('.collection-stage img')).toHaveAttribute('data-view', 'back');
  await swipe(2, 1);
  await expect(adult.locator('.collection-stage img')).toHaveAttribute('data-view', 'front');
});

test('the live clothes never lie over the words, and the stage keeps its size when they come', async ({ page }, info) => {
  await liveBook(page);
  await shop(page);
  await visit(page);
  await ready(page);
  const place = () => page.evaluate(() => ['clothing', 'kids'].map(id => { const r = document.querySelector('#' + id + ' .collection-stage').getBoundingClientRect(); return [r.width, r.height].map(Math.round); }));
  const before = await place();
  for (const id of ['clothing', 'kids']) {
    await page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(page.locator('#' + id)).toHaveClass(/is-live/);
    const { words, box, frame } = await book(page, id), told = await page.evaluate(id => {
      const r = document.querySelector('#' + id).getBoundingClientRect(), of = s => { const b = document.querySelector('#' + id + ' ' + s).getBoundingClientRect(); return { left: b.left - r.left, right: b.right - r.left, bottom: b.bottom - r.top }; };
      return { head: of('.collection-heading'), pick: of('.collection-choices'), side: innerWidth > 860 };
    }, id);
    expect(frame.w).toBeGreaterThan(200);
    expect(box.width).toBe(await page.evaluate(() => document.documentElement.clientWidth));
    if (!told.side) expect(words.top).toBeGreaterThanOrEqual(told.head.bottom - 17);
    else if (id === 'kids') expect(words.right).toBeLessThanOrEqual(told.pick.left + 15);
    else expect(words.left).toBeGreaterThanOrEqual(Math.max(told.pick.right, told.head.right) - 15);
  }
  expect(await place()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('when the drawing is lost, saved or impossible, the photographs are simply there', async ({ page, browser, baseURL }, info) => {
  only(info, 'phone', 'laptop');
  await liveBook(page);
  await shop(page);
  await visit(page, '/store#clothing');
  const adult = page.locator('#clothing'), photo = adult.locator('.collection-stage img');
  await expect(adult).toHaveClass(/is-live/);
  await page.evaluate(() => window.told.clothing.lose());
  await expect(adult).not.toHaveClass(/is-live/);
  await expect(adult.locator('canvas')).toHaveCount(0);
  await expect(photo).toHaveCSS('opacity', '1');
  await adult.locator('button[data-piece="crew"]').click();
  await expect(photo).toHaveAttribute('src', './media/store/collection/crew-charbel-front.webp');
  // Somebody who saves data never downloads the drawing.
  const context = await browser.newContext({ baseURL, serviceWorkers: 'block' }), other = await context.newPage(), asked = [];
  await other.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {} } }));
  other.on('request', r => { if (/store-(wardrobe|live)|garden/.test(r.url())) asked.push(r.url()); });
  await shop(other);
  await visit(other, '/store#kids');
  await expect(other.locator('#kids .collection-stage img')).toBeVisible();
  await other.waitForTimeout(500);
  expect(asked).toEqual([]);
  await expect(other.locator('canvas.collection-live')).toHaveCount(0);
  await context.close();
});
