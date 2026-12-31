// A stand-in for Shopify and the small helpers of the store's tests. Nothing here reaches the live shop, and nothing is ever bought.
const { expect, test } = require('@playwright/test');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const WORDS = require('../../locales/en/store-copy.json').copy;
const say = (key, values = {}) => WORDS[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
const SHOP = 'https://aca2dx-ts.myshopify.com';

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

// The clothes go on sale in groups. Each group is tested as it will be sold, before its turn comes:
// the six retired joggers alone stay off the floor. With { held: true } the page keeps its own list.
function openLater() {
  new MutationObserver((_, eye) => {
    const grid = document.getElementById('store-grid');
    if (!grid) return;
    eye.disconnect();
    grid.dataset.previews = grid.dataset.previews.split(' ').filter(h => h.endsWith('-embroidered-joggers')).join(' ');
  }).observe(document, { childList: true, subtree: true });
}

async function shop(page, { rows = CATALOG, currency = 'USD', closed = [], few = {}, page: pageSize = 100, name = 'Size', colorFirst = false, variantIds = {}, held = !!process.env.STORE_HELD } = {}) {
  if (!held) await page.addInitScript(openLater);
  const s = { down: false, slow: 0, asked: [], carts: new Map(), made: 0, rows, few, checkouts: 0 };
  const key = (handle, size) => variantIds[handle + '/' + size] || id(handle, size);
  // Replay public records without rebuilding their options, image assignments or identifiers.
  const variants = () => s.public ? new Map(s.public.products.flatMap(p =>
    p.variants.nodes.map(v => [v.id, { ...v, product: { handle: p.handle, title: p.title } }]))) : new Map(s.rows.flatMap(([handle, title, sizes, pictures, , off]) => Object.entries(sizes).map(([size, price]) => [key(handle, size), {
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
  const fresh = () => { const cart = { id: `gid://shopify/Cart/${++s.made}`, lines: [] }; s.carts.set(cart.id, cart); return cart; };
  const plain = list => Object.fromEntries(list.map(l => [l.id.split('/').slice(4).join('/'), l.quantity])), first = () => (page.pages ? page.pages()[0] : page);
  s.cart = async () => (await first().evaluate(() => { try { return Object.keys(localStorage).filter(k => k.startsWith('storePiece:')).sort().map(k => JSON.parse(localStorage.getItem(k)).id); } catch { return []; } })).reduce((all, id) => { const key = id.split('/').slice(4).join('/'); all[key] = (all[key] || 0) + 1; return all; }, {}); // What the visitor's tote holds, piece by piece.
  s.bought = () => plain(s.carts.get(`gid://shopify/Cart/${s.last}`)?.lines || []); // What the checkout was opened with.
  function put(cart, lines) {
    const bad = lines.find(l => !variants().has(l.merchandiseId));
    if (bad) return { cart: null, userErrors: [{ message: `The merchandise with id ${bad.merchandiseId} does not exist.` }] };
    lines.forEach(l => {
      const old = cart.lines.find(x => x.id === l.merchandiseId), most = s.few[l.merchandiseId] ?? 50, sum = Math.min(most, (old?.quantity || 0) + l.quantity);
      if (old) old.quantity = sum; else if (sum) cart.lines.push({ id: l.merchandiseId, quantity: sum });
    });
    return { cart: show(cart), userErrors: [] };
  }
  function follow(query, v) { // The version before kept one cart and changed it. Only a test that opens it may ask for that.
    if (/query StoreCart\(\$id/.test(query)) return { cart: show(s.carts.get(v.id.split('?')[0])) || null };
    const cart = s.carts.get(v.cartId.split('?')[0]);
    if (!cart) return { change: { cart: null, userErrors: [{ message: 'The specified cart does not exist.' }] } };
    if (query.includes('cartLinesRemove')) cart.lines = cart.lines.filter(l => !v.lineIds.includes('line-' + l.id));
    if (query.includes('cartLinesUpdate')) v.lines.forEach(l => { cart.lines.find(x => 'line-' + x.id === l.id).quantity = l.quantity; });
    return { change: query.includes('cartLinesAdd') ? put(cart, v.lines) : { cart: show(cart), userErrors: [] } };
  }
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname) && !/^blob:/.test(url), r => r.abort()); // WebKit fetches a blob like an address when a worker unpacks a photograph.
  const drawing = r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#fff"/><circle cx="400" cy="400" r="240" fill="#57463a"/></svg>' });
  await page.route('https://cdn.shopify.com/**', drawing);
  await page.route('**/media/store/shots/*', drawing);
  await page.route(`${SHOP}/cart/c/**`, r => { s.checkouts++; s.last = /\/c\/(\d+)/.exec(r.request().url())?.[1]; return r.fulfill({ contentType: 'text/html', body: '<title>Checkout</title><h1>Checkout</h1>' }); });
  await page.route(`${SHOP}/api/**`, async r => {
    const { query, variables } = r.request().postDataJSON();
    if (!/\bid sku availableForSale\b/.test(query) && !query.includes('StoreCart(')) s.missingSKU = true;
    s.asked.push(/query StoreCatalog/.test(query) ? 'catalog' : /query StoreCart/.test(query) ? 'cart' : query.match(/change: (\w+)/)[1]);
    if (s.hold && query.includes('cartCreate')) await s.hold;
    if (s.slow) await new Promise(done => setTimeout(done, s.slow));
    if (s.loading && query.includes('StoreCatalog')) await s.loading;
    if (s.down || s.offlineCatalog && query.includes('StoreCatalog')) return r.fulfill({ status: 503, contentType: 'application/json', body: '{"errors":[{"message":"down"}]}' });
    if ([...variables.input?.lines || [], ...variables.lines || []].some(l => l.merchandiseId?.startsWith('!'))) return r.fulfill({ contentType: 'application/json', body: '{"errors":[{"message":"Variable was provided invalid value for merchandiseId (Invalid global id)"}]}' }); // As the real shop does.
    let data;
    if (/query StoreCatalog/.test(query)) {
      const from = Number(variables.after || 0), rows = s.public?.products || s.rows, nodes = rows.slice(from, from + pageSize);
      data = {
        collections: { nodes: s.public?.groups || (s.collections || COLLECTIONS).map(([handle, title]) => ({ handle, title, products: { nodes: s.rows.filter(x => x[4].includes(handle)).map(x => ({ handle: x[0] })) } })) },
        products: { pageInfo: { hasNextPage: from + pageSize < rows.length, endCursor: String(from + pageSize) }, nodes: s.public ? nodes : nodes.map(product) }
      };
      s.catalog?.(data.products.nodes);
    } else if (s.before && /query StoreCart\(\$id|cartLines/.test(query)) data = follow(query, variables);
    else if (/query StoreCart/.test(query)) data = (s.settled || (all => all))(Object.fromEntries(Object.entries(variables).map(([name, id]) => [name, s.carts.has(id.split('?')[0]) ? { id } : null]))); // A paid cart is forgotten.
    else if (/cartCreate/.test(query)) { data = { change: put(fresh(), variables.input.lines) }; if (s.review && data.change.cart) data.change.cart = s.review(data.change.cart); }
    else throw new Error('the store asks for something it should not: ' + query.slice(0, 80));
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
// Choosing a size may scroll the words over the picture, which stays where it is. A shopper goes back up to it.
const toPicture = page => sheet(page).locator('.sheet-scroll').evaluate(el => el.scrollTo({ top: 0, behavior: 'instant' }));
const bag = page => page.locator('#store-bag');
/* What the shop has changed is confirmed first; then the checkout is pressed. */
const goOn = async page => {
  const seen = bag(page).locator('.is-review button');
  if (await seen.count()) { await page.waitForTimeout(550); await seen.click(); await expect(bag(page).locator('.is-review')).toHaveCount(0); } // Nobody reads faster than half a second.
  await page.locator('#store-checkout').click();
};

/* A piece in sizes and colors. */
const TEE = ['colour-tee', 'Colour Tee', { 'S / Black': 48, 'M / Black': 48, 'XL / Black': 52, 'XL / White': 52 }, ['unisex-tee-black-front-1.jpg', 'unisex-tee-tone_black-front-2.jpg', 'unisex-tee-tone_white-front-3.jpg'], ['saint-charbel']];

module.exports = { TEE, ROOT, WORDS, say, SHOP, mug, CATALOG, COLLECTIONS, picture, id, shop, visit, ready, wideScreen, only, line, card, tote, openTote, sheet, toPicture, bag, goOn };
