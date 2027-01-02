// Public US Storefront response on 30 December, plus the 50 exclusions from 67122e701.
// The product photos independently tell us which stand, piece and design each handle belongs to.
const { test, expect } = require('@playwright/test');
const { default: AxeBuilder } = require('@axe-core/playwright');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, WORDS, SHOP, say, shop, ready, sheet, bag, only } = require('./helpers/shop');
const snapshot = require('./fixtures/store-public-2026-12-30.json');

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
test.beforeEach(async ({ page }, info) => {
  only(info, 'small-phone', 'phone', 'laptop');
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
});

const photo = /\/ms-(.+)-([a-z]+)-(front|model|back)-[a-f0-9]{10}\.webp$/;
const children = piece => ['baby', 'toddler'].includes(piece);
const pairs = snapshot.products.filter(p => snapshot.previews.includes(p.handle)).map(product => {
  const [, piece, design] = new URL(product.images.nodes[0].url).pathname.match(photo);
  return { piece, design, product, section: children(piece) ? '#kids' : '#clothing' };
});
// Shown now and sold in one of the next releases. This list and data-previews in src/pages/store.html get shorter together.
const LATER = ['baby', 'toddler'];
const sample = (style, pattern) => pairs.find(({ piece, design }) => piece === style && design === pattern);
const options = variant => Object.fromEntries(variant.selectedOptions.map(o => [o.name, o.value]));
const prices = p => p.variants.nodes.filter(v => v.availableForSale).map(v => Number(v.price.amount));
const amount = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const cost = p => (new Set(prices(p)).size > 1 ? 'from ' : '') + amount(Math.min(...prices(p)));
const schema = page => page.locator('script[type="application/ld+json"]').evaluate(el => JSON.parse(el.textContent).mainEntity?.itemListElement || []);

async function replay(page, entries, pageSize = 100, held = undefined) {
  const s = await shop(page, { page: pageSize, held });
  s.public = structuredClone(entries ? { products: entries.map(e => e.product), groups: [] } : snapshot);
  s.errors = [];
  page.on('pageerror', e => s.errors.push(e.message));
  page.on('request', req => {
    if (!req.url().startsWith(SHOP + '/api/')) return;
    const { query } = req.postDataJSON();
    if (query.includes('StoreCatalog') && !/variants\([^)]+\).*image\s*\{\s*url\s*\}/s.test(query)) s.errors.push('Missing variant photo query');
  });
  await page.route('https://cdn.shopify.com/**/ms-*.webp*', route => {
    const m = new URL(route.request().url()).pathname.match(photo);
    return m ? route.fulfill({ path: path.join(ROOT, 'media/store/collection', m.slice(1).join('-') + '.webp') }) : route.fallback();
  });
  // End at the handoff. No checkout document is loaded, even on the stand-in shop.
  s.handoffs = [];
  await page.route(SHOP + '/cart/c/**', r => {
    s.handoffs.push(r.request().url());
    return r.fulfill({ status: 204 });
  });
  return s;
}

async function choose(page, pair) {
  const section = page.locator(pair.section);
  await section.locator('button[data-piece="' + pair.piece + '"]').click();
  await section.locator('select').selectOption(pair.design);
  const image = section.locator('.collection-stage img');
  await expect(image).toHaveAttribute('data-piece', pair.piece);
  await expect(image).toHaveAttribute('data-pattern', pair.design);
  return section;
}

async function panel(section, pair, p = pair.product) {
  const variants = p.variants.nodes.filter(v => v.availableForSale);
  const values = variants.map(v => options(v).Size);
  await expect(section.locator('h3:visible')).toHaveText(p.title);
  await expect(section.locator('.collection-sizes:visible')).toHaveText(pair.piece === 'caps' ? values[0] : say('clothing.sizes', { sizes: values.join(' · ') }));
  await expect(section.locator('.collection-offer strong')).toHaveText(cost(p));
  const action = section.locator('.collection-offer button');
  await expect(action).toBeVisible();
  await expect(action).toHaveAccessibleName(pair.piece === 'caps' ? 'Look closer' : 'Choose a size');
  await expect(action).toHaveAttribute('aria-haspopup', 'dialog');
  return action;
}

test('off the floor are exactly the six unpublished joggers and the pieces of a later release', async () => {
  const { products, previews } = snapshot;
  const available = products.filter(p => p.availableForSale && p.variants.nodes.some(v => v.availableForSale));
  expect(previews).toHaveLength(50);
  expect(new Set(pairs.map(e => e.piece + '/' + e.design)).size).toBe(44);
  expect(pairs.flatMap(e => e.product.variants.nodes)).toHaveLength(192);
  const sold = previews.filter(h => available.some(p => p.handle === h) && !LATER.includes(pairs.find(e => e.product.handle === h).piece));
  const remaining = previews.filter(h => !sold.includes(h));
  expect(sold).toHaveLength(44 - pairs.filter(e => LATER.includes(e.piece)).length);
  for (const file of ['src/pages/store.html', 'store.html']) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    expect(html.match(/data-previews="([^"]+)"/)[1].split(' '), file).toEqual(remaining);
  }
});

test('the grid, both clothing filters, original rail and sale list use the whole paginated catalog', async ({ page }) => {
  const s = await replay(page, null, 17);
  await page.goto('/store#everything');
  await ready(page);
  const grid = page.locator('#store-grid .card-look');
  await expect(grid).toHaveCount(69);
  await expect(page.locator('#store-grid .card-add')).toHaveCount(68);
  const rail = snapshot.groups.find(g => g.handle === 'vespers').products.nodes.map(p => p.handle);
  await expect(page.locator('#vespers .hanger')).toHaveCount(11);
  await expect(page.locator('#clothing .room-kicker')).toHaveText('Adults');
  await expect(page.locator('#kids .room-kicker')).toHaveText('Kids · Baby and toddler');
  for (const [filter, n, handles] of [['Adults', 41, rail], ['Kids', 14, []], ['Vespers', 11, rail]]) {
    await page.locator('#store-filters button').filter({ hasText: filter + n }).click();
    const expected = pairs.filter(e => filter !== 'Vespers' && children(e.piece) === (filter === 'Kids')).map(e => e.product.handle);
    expect((await grid.evaluateAll(cards => cards.map(a => a.hash.slice(1)))).sort()).toEqual([...expected, ...handles].sort());
  }
  const entries = await schema(page);
  expect(entries).toHaveLength(68);
  expect(JSON.stringify(entries)).not.toMatch(/rating|review|coming-soon|ms-art-|ms-candle-/i);
  for (const { product: p } of pairs) {
    const item = entries.find(e => e.item.url === 'https://marsharbel.com/store#' + p.handle)?.item;
    expect(item?.name.replaceAll('\u00a0', ' ')).toBe(p.title);
    expect(item.offers).toMatchObject({ priceCurrency: 'USD', lowPrice: Math.min(...prices(p)), highPrice: Math.max(...prices(p)), offerCount: prices(p).length });
  }
  expect(s.errors).toEqual([]);
});

test('a piece of a later release is shown and announced, and there is no way to buy it', async ({ page }) => {
  test.skip(!LATER.length, 'everything is on sale');
  const s = await replay(page, null, 17, true), later = pairs.filter(e => LATER.includes(e.piece)), sold = pairs.filter(e => !LATER.includes(e.piece));
  await page.goto('/store#' + later[0].product.handle);
  await ready(page);
  await expect(sheet(page), 'its address opens nothing').toBeHidden();
  const grid = page.locator('#store-grid .card-look'), known = async () => (await grid.evaluateAll(cards => cards.map(a => a.hash.slice(1)))).sort();
  await expect(grid).toHaveCount(69 - later.length);
  const all = await known(), rail = snapshot.groups.find(g => g.handle === 'vespers').products.nodes.map(p => p.handle);
  for (const { product: p } of later) expect(all).not.toContain(p.handle);
  await expect(page.locator('#store-filters button').filter({ hasText: 'Kids' })).toHaveCount(0);
  const adults = sold.filter(e => !children(e.piece)).map(e => e.product.handle);
  await page.locator('#store-filters button').filter({ hasText: 'Adults' + (adults.length + rail.length) }).click();
  expect(await known()).toEqual([...adults, ...rail].sort());
  await expect(page.locator('#clothing .room-kicker')).toHaveText('Adults');
  await expect(page.locator('#kids .room-kicker')).toHaveText('Kids · Baby and toddler · Coming soon');
  for (const piece of LATER) for (const design of ['charbel', later.filter(e => e.piece === piece).at(-1).design]) await test.step(piece + ' ' + design, async () => {
    const section = await choose(page, sample(piece, design)), info = section.locator('.collection-info');
    await expect(info.locator('h3:visible')).toHaveText(WORDS['preview.' + piece + '.name']);
    await expect(info.locator('.collection-sizes:visible')).toHaveText(WORDS['preview.' + piece + '.sizes']);
    await expect(info.locator('.collection-offer strong')).toHaveText('Coming soon');
    await expect(info.locator('.collection-offer strong')).toBeVisible();
    await expect(info.getByRole('button')).toHaveCount(0);
    await expect(section).not.toContainText('$');
    await expect(section.getByRole('status')).toHaveText(await section.locator('.collection-stage img').getAttribute('alt') + ' Coming soon');
  });
  for (const pair of [sample('crew', 'iron'), sample('denim', 'charbel'), sample('caps', 'crown')]) await panel(await choose(page, pair), pair);
  const listed = JSON.stringify(await schema(page));
  for (const { product: p } of later) expect(listed).not.toContain(p.handle);
  for (const { product: p } of sold) expect(listed).toContain('#' + p.handle);
  expect(s.made).toBe(0);
  expect(s.errors).toEqual([]);
});

test('when the shop does not answer, a piece of a later release still says so and the others are not announced', async ({ page }) => {
  test.skip(!LATER.length, 'everything is on sale');
  const s = await replay(page, null, 100, true);
  s.down = true;
  await page.goto('/store#clothing');
  await expect(page.locator('#store-shut')).toBeVisible({ timeout: 20000 });
  const held = await choose(page, sample(LATER.at(-1), 'charbel'));
  await expect(held.locator('.collection-offer strong')).toHaveText('Coming soon');
  await expect(held.locator('.collection-offer button')).toBeHidden();
  const other = await choose(page, sample('crew', 'still'));
  await expect(other.locator('.collection-offer')).toBeHidden();
  await expect(page.locator('#clothing .room-kicker')).toHaveText('Adults');
});

const models = { denim: '1783', crew: '145', 'high-neck': '823', pants: '400', caps: '252', baby: '308', toddler: '306' };
for (const [piece, model] of Object.entries(models)) test('all designs and sizes, assigned photos and one exact cart each · ' + piece, async ({ page }) => {
  test.setTimeout(90000);
  const entries = pairs.filter(e => e.piece === piece);
  expect(entries).toHaveLength(children(piece) ? 7 : 6);
  const s = await replay(page, entries);
  let cart;
  s.review = value => (cart = value);
  for (const [index, pair] of entries.entries()) await test.step(pair.product.handle, async () => {
    if (index) await page.evaluate(() => localStorage.clear());
    await page.goto('/store' + pair.section);
    await ready(page);
    const p = pair.product, detail = sheet(page), section = await choose(page, pair);
    const action = await panel(section, pair);
    await action.click();
    await expect(detail).toHaveAttribute('data-handle', p.handle);
    await expect(detail).toHaveAccessibleName(p.title);
    expect(new URL(page.url()).hash).toBe('#' + p.handle);
    await expect(detail.locator('.piece-elsewhere a')).not.toHaveAttribute('href');
    const variants = p.variants.nodes, color = options(variants[0]).Color;
    const cloth = !children(piece) ? model : color === 'Athletic Heather' ? 'athletic' : /Heather/.test(color) ? 'heather' : model;
    await expect(detail.locator('.piece-facts li')).toHaveText([WORDS['facts.apparel.' + cloth + '.cloth'], WORDS['facts.apparel.' + model + '.fit']]);
    // Printful 145 names a rib knit collar only. 308 lists cotton without specifying jersey.
    if (model === '145') await expect(detail.locator('.piece-facts li').last()).toHaveText('A unisex crewneck with a classic fit.');
    if (cloth === '308') await expect(detail.locator('.piece-facts li').first()).toHaveText('Cotton.');
    await expect(detail.locator('[data-option="Size"] + span')).toHaveText(variants.map(v => options(v).Size));
    for (const variant of variants) {
      const { Size, Color } = options(variant);
      await detail.getByLabel(Size, { exact: true }).check();
      await expect(detail.getByLabel(Color, { exact: true })).toBeChecked();
      await expect(detail.locator('.buy-add .cost')).toHaveText(amount(+variant.price.amount));
      const urls = await detail.locator('.stage-photos img').evaluateAll(imgs => imgs.map(img => img.src.replace(/&width=\d+$/, '')));
      expect(urls).toEqual([...new Set([variant.image.url, ...p.images.nodes.map(i => i.url)])]);
    }
    const v = variants.at(-1), quantity = 2, total = amount(quantity * Number(v.price.amount));
    await detail.locator('[data-step="1"]').click();
    await expect(detail.locator('.buy-add .cost')).toHaveText(total);
    await detail.locator('.buy-add').click();
    await detail.locator('.buy-tote').click();
    await expect(bag(page).locator('.bag-line')).toHaveCount(1);
    await expect(bag(page).locator('.bag-name small')).toHaveText(Object.values(options(v)).join(', '));
    await expect(bag(page).locator('.bag-sum strong')).toHaveText(total);
    const saved = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('storePiece:')).map(([, p]) => JSON.parse(p)));
    expect(saved).toHaveLength(quantity);
    for (const line of saved) expect(line).toMatchObject({ handle: p.handle, id: v.id, sku: v.sku, price: Number(v.price.amount), currency: v.price.currencyCode, picks: options(v), picture: v.image.url });
    const start = s.asked.length;
    await page.locator('#store-checkout').click();
    await expect.poll(() => s.handoffs.length).toBe(index + 1);
    expect(s.asked.slice(start)).toEqual(['catalog', 'cartCreate']);
    expect(s.handoffs.at(-1)).toBe(cart.checkoutUrl + (cart.checkoutUrl.includes('?') ? '&' : '?') + 'utm_source=marsharbel&utm_medium=referral&utm_campaign=store&utm_content=checkout'); // every byte the shop sent, then the campaign
    expect(cart.lines.nodes).toHaveLength(1);
    expect(cart.lines.nodes[0]).toMatchObject({ quantity, merchandise: { id: v.id, sku: v.sku, selectedOptions: v.selectedOptions, price: v.price, product: { handle: p.handle } } });
    expect(s.errors).toEqual([]);
  });
});

test('missing, sold out, and just one available size change the action and the price together', async ({ page }) => {
  const adult = sample('crew', 'found'), kids = sample('baby', 'love'), cap = sample('caps', 'crown');
  const s = await replay(page, [adult, kids, cap]);
  const [crew, baby, hat] = s.public.products;
  crew.variants.nodes.slice(0, -1).forEach(v => { v.availableForSale = false; });
  baby.availableForSale = false;
  hat.variants.nodes[0].availableForSale = false;
  await page.goto('/store#clothing');
  await ready(page);
  await panel(await choose(page, adult), adult, crew);
  await expect(page.locator('#clothing .room-kicker')).toHaveText('Adults');
  for (const pair of [cap, kids]) {
    const section = await choose(page, pair);
    await expect(section.locator('.collection-offer strong')).toHaveText('Sold out');
    await expect(section.locator('.collection-offer button:visible, .collection-sizes:visible')).toHaveCount(0);
    await expect(section.getByRole('status')).toContainText('Sold out');
  }
  await expect(page.locator('#kids .room-kicker'), 'sold out is not coming soon').toHaveText('Kids · Baby and toddler');
  const missing = await choose(page, sample('crew', 'charbel'));
  await expect(missing.locator('.collection-offer')).toBeHidden();
  await expect(missing.locator('.collection-info')).not.toContainText('$');
  await expect(missing.locator('.collection-sizes:visible')).toHaveText(WORDS['preview.crew.sizes']);
  const list = await schema(page);
  expect(list).toHaveLength(1);
  expect(list[0].item.offers.lowPrice).toBe(+crew.variants.nodes.at(-1).price.amount);
  expect(s.made).toBe(0);
});

test('a changed price on the fresh read stops checkout and updates the stand and sale list', async ({ page }) => {
  const pair = sample('pants', 'iron'), s = await replay(page, [pair]);
  await page.goto('/store#clothing');
  await ready(page);
  const section = await choose(page, pair);
  await (await panel(section, pair)).click();
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  const changed = s.public.products[0], newPrice = changed.variants.nodes.at(-1).price;
  for (const v of changed.variants.nodes) v.price = newPrice;
  expect(cost(changed)).not.toBe(cost(pair.product));
  await page.locator('#store-checkout').click();
  await expect(bag(page).locator('.is-review')).toBeVisible();
  await expect(page.locator('#store-checkout')).toHaveAttribute('aria-disabled', 'true');
  expect(s.made).toBe(0);
  expect(s.handoffs).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).locator('.buy-add .cost')).toHaveText(cost(changed));
  await page.keyboard.press('Escape');
  await panel(section, pair, changed);
  expect((await schema(page))[0].item.offers.lowPrice).toBe(+newPrice.amount);
});

test('a shop failure clears both offers, including after a good read, and retry uses the current choices', async ({ page }) => {
  const adult = sample('high-neck', 'still'), kid = sample('toddler', 'michael');
  const s = await replay(page, [adult, kid]);
  s.down = true;
  await page.goto('/store#kids');
  const offline = async () => {
    await expect(page.locator('#store-shut')).toBeVisible();
    for (const [stand, words] of [['#clothing', 'Adults'], ['#kids', 'Kids · Baby and toddler']]) await expect(page.locator(stand + ' .room-kicker'), 'clothes that are on sale are not announced').toHaveText(words);
    await expect(page.locator('.collection-offer:visible')).toHaveCount(0);
    await expect(page.locator('.collection-info').filter({ hasText: '$' })).toHaveCount(0);
    expect(await schema(page)).toEqual([]);
  };
  await offline();
  const a = await choose(page, adult), k = await choose(page, kid);
  s.down = false;
  const retry = page.locator('#store-again');
  await retry.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await retry.click();
  await ready(page);
  await panel(a, adult);
  await (await panel(k, kid)).click();
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  s.down = true;
  await page.locator('#store-checkout').click();
  await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(bag(page)).toBeHidden();
  await expect(sheet(page)).toBeHidden();
  await offline();
  await test.step('a saved tote waits for this visit’s catalog, even after both reads fail', async () => {
    let release;
    s.loading = new Promise(done => { release = done; });
    await page.goto('about:blank');
    await page.goto('/store#bag');
    const tote = bag(page), row = tote.locator('.bag-line'), pay = tote.locator('#store-checkout');
    const v = kid.product.variants.nodes[0];
    const waiting = async text => {
      await expect(tote.getByRole('status').filter({ hasText: text })).toBeVisible();
      await expect(row.locator('.bag-name')).toContainText(kid.product.title);
      await expect(row.locator('small')).toHaveText(Object.values(options(v)).join(', '));
      await expect(row.locator('output')).toHaveText('1');
      await expect(row.locator('img')).toHaveAttribute('src', new RegExp(new URL(v.image.url).pathname));
      await expect(row.locator('.bag-price')).toBeEmpty();
      await expect(tote.locator('.bag-sum')).toBeHidden();
      await expect(tote).not.toContainText('$');
      await expect(pay).toBeDisabled();
      await pay.click({ force: true });
      await expect(pay).not.toHaveClass(/is-done/);
    };
    try { await waiting(WORDS['tote.checking']); } finally { release(); s.loading = null; }
    await waiting(WORDS['tote.unpriced']);
    const warning = tote.getByRole('status').filter({ hasText: WORDS['tote.unpriced'] });
    expect(await warning.evaluate(el => {
      const text = el.querySelector('span'), button = el.querySelector('button');
      const a = text.getBoundingClientRect(), b = button.getBoundingClientRect();
      return a.height <= Math.ceil(parseFloat(getComputedStyle(text).lineHeight)) && Math.abs(a.top + a.bottom - b.top - b.bottom) < 2;
    })).toBe(true);
    const fresh = adult.product.variants.nodes[0].price;
    expect(fresh.amount).not.toBe(v.price.amount);
    s.public.products[1].variants.nodes[0].price = fresh;
    s.down = false;
    await tote.getByRole('button', { name: WORDS['trouble.again'] }).click();
    await ready(page);
    await expect(row.locator('.bag-price')).toHaveText(amount(+fresh.amount));
    await expect(tote.locator('.bag-sum strong')).toHaveText(amount(+fresh.amount));
    await expect(tote.locator('.is-review')).toContainText(WORDS['tote.review']);
    await expect(pay).toBeDisabled();
    expect(s.asked).not.toContain('cartCreate');
    expect(s.handoffs).toEqual([]);
  });
  expect(s.made).toBe(0);
  expect(s.errors).toEqual([]);
});

test('the next view replaces a failed assigned photo, and a missing assignment never borrows a size', async ({ page }) => {
  const pair = sample('high-neck', 'charbel'), s = await replay(page, [pair]);
  const p = s.public.products[0], variants = p.variants.nodes, first = variants[0].image.url;
  const next = p.images.nodes.find(i => i.url !== first).url;
  await page.route(first + '*', r => r.abort());
  await page.goto('/store#clothing');
  await ready(page);
  await (await panel(await choose(page, pair), pair)).click();
  const photos = sheet(page).locator('.stage-photos img');
  await expect(photos).toHaveCount(1);
  await expect(photos).toHaveAttribute('src', next + '&width=900');
  await expect.poll(() => photos.evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  variants[0].image = null;
  await page.reload();
  await ready(page);
  await expect(sheet(page).locator('.stage-photos')).toHaveText(WORDS['list.noPhoto']);
  await expect(photos).toHaveCount(0);
  expect(s.errors).toEqual([]);
});

test('the page follows the keyboard to a control below the screen, and stays where it is for one in view', async ({ page }) => {
  const kid = sample('toddler', 'michael');
  await replay(page, [kid]);
  await page.goto('/store#kids');
  await ready(page);
  const action = await panel(await choose(page, kid), kid), select = page.locator('#kids select'), top = () => page.evaluate(() => scrollY);
  const outside = () => action.evaluate(el => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight - 40, behavior: 'instant' }));
  // On an enlarged page Safari moves the focus and leaves the page where it was.
  const focus = el => el.evaluate(e => { e.focus({ preventScroll: true }); return new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); });
  await page.keyboard.press('Tab');
  await outside();
  await expect(action).not.toBeInViewport();
  await focus(action);
  await expect(action).toBeInViewport({ ratio: 1 });
  await select.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await top();
  await focus(select);
  expect(await top()).toBe(before);
});

test('a sheet that came by its address gives the page back where it was, not at the button of an earlier sheet', async ({ page }) => {
  const adult = sample('high-neck', 'still'), kid = sample('toddler', 'michael');
  await replay(page, [adult, kid]);
  await page.goto('/store#clothing');
  await ready(page);
  const action = await panel(await choose(page, adult), adult), top = () => page.evaluate(() => scrollY);
  await action.focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(action).toBeFocused();
  // The same page, now by the address of another piece. The way back takes two more pictures; on a busy computer they come late.
  const settled = () => page.evaluate(() => new Promise(go => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(go, 60)))));
  await settled();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.evaluate(handle => { location.hash = '#' + handle; }, kid.product.handle);
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await settled();
  expect(await top()).toBe(0);
  await expect(action).not.toBeFocused();
  // An address that comes while a sheet is open leads there, not back to the button.
  await action.focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.evaluate(() => { location.hash = '#candles'; });
  await expect(sheet(page)).toBeHidden();
  await settled();
  await expect(action).not.toBeFocused();
  expect(await page.locator('#candles').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(160);
});

test('a card of the grid gets the page and the focus back, also when the page was opened at another address', async ({ page }) => {
  await replay(page, null);
  for (const address of ['/store#vespers', '/store']) {
    await page.goto('about:blank');
    await page.goto(address);
    await ready(page);
    const card = page.locator('#store-grid .card-look[href="#found-boxy-tee"]').first();
    // A wheel, not a script: Chrome remembers the place of an address only when a person has scrolled.
    await page.mouse.move(180, 300);
    for (let i = 0; i < 40; i++) {
      const by = await card.evaluate(el => el.getBoundingClientRect().top - innerHeight * .4);
      if (Math.abs(by) < 40) break;
      await page.mouse.wheel(0, by);
      await page.evaluate(() => new Promise(go => setTimeout(go, 60)));
    }
    await card.focus();
    await page.evaluate(() => new Promise(go => setTimeout(go, 150)));
    const y = await page.evaluate(() => scrollY);
    expect(y).toBeGreaterThan(3000);
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await page.evaluate(() => new Promise(go => setTimeout(go, 200)));
    expect(Math.abs(await page.evaluate(() => scrollY) - y), address).toBeLessThan(3);
    await expect(card).toBeFocused();
  }
});

test('Forward opens the sheet again and closing it still finds the card, also after a change of mind while it closes', async ({ page }) => {
  await replay(page, null);
  for (const [motion, pause] of [['no-preference', 700], ['no-preference', 90], ['reduce', 300]]) {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto('about:blank');
    await page.goto('/store');
    await ready(page);
    const card = page.locator('#store-grid .card-look[href="#found-boxy-tee"]').first(), name = `${motion}, ${pause} ms`;
    await card.evaluate(el => { document.documentElement.style.scrollBehavior = 'auto'; el.scrollIntoView({ block: 'center', behavior: 'instant' }); el.focus({ preventScroll: true }); });
    // Where the card stands in the window: the page above it still finds its height, and the browser makes up for that.
    const place = () => card.evaluate(el => el.getBoundingClientRect().top), before = await place();
    await page.keyboard.press('Enter');
    await expect(sheet(page), name).toBeVisible();
    await page.evaluate(pause => new Promise(go => { history.back(); setTimeout(() => { history.forward(); setTimeout(go, 700); }, pause); }), pause);
    await expect(sheet(page), name).toBeVisible();
    await expect(sheet(page), name).toHaveAttribute('data-handle', 'found-boxy-tee');
    await page.keyboard.press('Escape');
    await expect(sheet(page), name).toBeHidden();
    await expect(card, name).toBeFocused();
    expect(Math.abs(await place() - before), name).toBeLessThan(3);
    await page.keyboard.press('Enter');
    await expect(sheet(page), name).toHaveAttribute('data-handle', 'found-boxy-tee');
    await expect(sheet(page), name).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page), name).toBeHidden();
  }
});

test('whoever has moved on after closing a sheet keeps the focus, however late the browser reports the address', async ({ page }) => {
  const pair = sample('high-neck', 'still');
  await replay(page, [pair]);
  // A busy computer: the page hears of its new address half a second after the way back.
  await page.addInitScript(() => {
    const listen = window.addEventListener;
    window.addEventListener = function (type, then, ...rest) {
      return listen.call(this, type, type === 'hashchange' && typeof then === 'function' ? e => setTimeout(() => then.call(this, e), 500) : then, ...rest);
    };
  });
  await page.goto('/store#clothing');
  await ready(page);
  const action = await panel(await choose(page, pair), pair);
  await action.focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await page.locator('.sc-menu-tote').focus();
  await page.evaluate(() => new Promise(go => setTimeout(go, 800)));
  await expect(page.locator('.sc-menu-tote')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bag(page)).toBeVisible();
});

test('at the address of one piece the sheet of another one opens again after it was closed', async ({ page }) => {
  const jacket = sample('denim', 'michael');
  await replay(page, [sample('crew', 'charbel'), sample('crew', 'michael'), jacket]);
  await page.goto('/store#crewneck');
  await ready(page);
  const section = await choose(page, jacket), action = await panel(section, jacket);
  for (let i = 0; i < 3; i++) {
    await action.focus();
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toHaveAttribute('data-handle', jacket.product.handle);
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await page.evaluate(() => new Promise(go => setTimeout(go, 80)));
    await panel(section, jacket);
    await expect(action).toBeFocused();
  }
});

test('"See everything" in the tote leads the keyboard into the grid', async ({ page }) => {
  await replay(page, null);
  await page.goto('/store');
  await ready(page);
  await page.keyboard.press('Tab');
  await page.locator('.sc-menu-tote').focus();
  await page.keyboard.press('Enter');
  await expect(bag(page)).toBeVisible();
  await bag(page).locator('.bag-browse').focus();
  await page.keyboard.press('Enter');
  await expect(bag(page)).toBeHidden();
  await expect(page.locator('#all-title')).toBeFocused();
  await expect(page.locator('#all-title')).toBeInViewport();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('#everything'))).toBe(true);
});

test('the page behind a closing sheet stands still from the first picture on, also at the address of a piece', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const pair = sample('crew', 'charbel');
  await replay(page, [pair]);
  await page.goto('/store#crewneck');
  await ready(page);
  const action = await panel(page.locator('#clothing'), pair);
  await action.evaluate(el => { document.documentElement.style.scrollBehavior = 'auto'; scrollBy({ top: el.getBoundingClientRect().top - innerHeight * .55, behavior: 'instant' }); });
  await page.evaluate(() => new Promise(go => setTimeout(go, 300)));
  const start = await page.evaluate(() => Math.round(scrollY));
  await action.click();
  await expect(sheet(page)).toBeVisible();
  await page.evaluate(() => {
    const from = performance.now(); window.places = [];
    // What a picture shows is settled only after all callbacks of its frame.
    (function look() { setTimeout(() => places.push(Math.round(scrollY)), 0); if (performance.now() - from < 700) requestAnimationFrame(look); })();
  });
  await sheet(page).locator('.sheet-close').click();
  await expect(sheet(page)).toBeHidden();
  await page.evaluate(() => new Promise(go => setTimeout(go, 800)));
  const places = await page.evaluate(() => window.places);
  expect(places.length).toBeGreaterThan(10);
  expect(places.filter(y => Math.abs(y - start) > 2)).toEqual([]);
});

test('a keyboard opens one named sheet and returns to the trigger, with an announced price and size list', async ({ page, browserName }) => {
  const adult = sample('denim', 'charbel'), child = sample('baby', 'always');
  const s = await replay(page, [adult, child]);
  await page.goto('/store#clothing');
  await ready(page);
  for (const pair of [adult, child]) {
    const section = page.locator(pair.section), action = section.locator('.collection-offer button');
    await section.locator('button[data-piece="' + pair.piece + '"]').focus();
    await page.keyboard.press('Space');
    await section.getByRole('combobox', { name: WORDS['preview.design'] }).focus();
    // On macOS, WebKit uses Option-Tab for buttons as well as fields.
    await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
    await expect(action).toBeFocused();
    const live = section.getByRole('status');
    await expect(live).toContainText(pair.product.title);
    await expect(live).toContainText(cost(pair.product));
    for (const v of pair.product.variants.nodes) await expect(live).toContainText(options(v).Size);
    await expect(action).toHaveAccessibleDescription(new RegExp('\\$' + prices(pair.product)[0] + '$'));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(sheet(page).locator('.piece-name')).toBeFocused();
    await expect(sheet(page)).toHaveAccessibleName(pair.product.title);
    await sheet(page).locator('input[data-option="Size"]:checked').focus();
    await page.keyboard.press('ArrowRight');
    await expect(sheet(page).getByLabel(options(pair.product.variants.nodes[1]).Size, { exact: true })).toBeChecked();
    await sheet(page).locator('.buy-add').focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    await expect(action).toBeFocused();
  }
  await page.locator('.sc-menu-tote').focus();
  await page.keyboard.press('Enter');
  await expect(bag(page).locator('.bag-line')).toHaveCount(2);
  await expect(bag(page).locator('.bag-sum strong')).toHaveText(amount(prices(adult.product)[1] + prices(child.product)[1]));
  expect(s.made).toBe(0);
  expect(s.errors).toEqual([]);
});

// Start at the dialog heading. A locator click or focus() would scroll the target for us.
async function sheetKeys(page, browserName, handles, scale) {
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  const press = async (key, selector) => {
    await page.keyboard.press(key);
    await expect(sheet(page).locator(selector)).toBeFocused();
    await expect.poll(() => page.evaluate(() => {
      const el = document.activeElement, r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return (el.closest('label') || el).contains(hit);
    }), { message: key + ' leaves ' + selector + ' reachable at its center' }).toBe(true);
  };
  const viewport = page.viewportSize();
  for (const size of viewport.width === 390 ? [viewport, { width: 360, height: 740 }] : [viewport]) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([size.width, size.height]);
    for (const handle of handles) await test.step(handle + ' at ' + size.width + 'px, ' + scale + '%', async () => {
      await page.evaluate(h => { location.hash = h; }, handle);
      const detail = sheet(page);
      await expect(detail.locator('.piece-name')).toBeFocused();
      await expect.poll(() => detail.evaluate(el => {
        const area = el.querySelector('.sheet-scroll'), bar = el.querySelector('.buy');
        const padding = parseFloat(getComputedStyle(area).scrollPaddingBlockEnd);
        return bar.offsetHeight * 3 > innerHeight
          ? getComputedStyle(bar).position !== 'absolute' && bar === area.lastElementChild && !padding
          : padding >= bar.offsetHeight;
      })).toBe(true);
      await press(tab, '[data-option="Color"]:checked');
      await press(tab, '[data-option="Size"]:checked');
      const first = await detail.locator('[data-option="Size"]:checked').inputValue();
      await press('ArrowRight', '[data-option="Size"]:checked');
      expect(await detail.locator('[data-option="Size"]:checked').inputValue()).not.toBe(first);
      await press(tab, '[data-step="1"]');
      await page.keyboard.press('Space');
      await press('Shift+' + tab, '[data-step="-1"]');
      await page.keyboard.press('Escape');
      await expect(detail).toBeHidden();
    });
  }
  await page.setViewportSize(viewport);
}

test('the longest clothing controls fit at actual width and at 200 percent text', async ({ page, browserName }, info) => {
  const entries = [sample('crew', 'iron'), sample('denim', 'charbel'), sample('baby', 'iron'), sample('toddler', 'love')];
  test.setTimeout(120000);
  const older = ['found-boxy-tee', 'iron-sharpens-iron-oversized-hoodie']
    .map(handle => ({ product: snapshot.products.find(p => p.handle === handle) }));
  const extra = [sample('crew', 'michael'), ...older];
  const keys = [...entries.slice(1), ...extra].map(e => e.product.handle);
  const s = await replay(page, [...entries, ...extra]);
  for (const scale of [100, 200]) {
    // Start with the reader’s font setting, including on the first layout of the menu.
    if (scale === 200) await page.route('**/store-collection.css*', async r => {
      const response = await r.fetch();
      await r.fulfill({ response, body: await response.text() + 'html{font-size:200%!important}' });
    });
    await page.goto('/store?text=' + scale + '#clothing');
    await ready(page);
    expect(await page.evaluate(() => innerWidth)).toBe(info.project.use.viewport.width);
    expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBe(16 * scale / 100);
    // At double text, the shared header on 67122e701 can resize its seal twice during WebKit startup.
    // Account for those startup notifications only. No errors are allowed while using either panel.
    if (browserName === 'webkit' && scale === 200 && info.project.use.viewport.width === 320) {
      await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
      const initial = s.errors.splice(0);
      expect(initial.length).toBeLessThanOrEqual(2);
      for (const text of initial) expect(text).toBe('ResizeObserver loop completed with undelivered notifications.');
      if (initial.length) info.annotations.push({ type: 'shared header', description: initial.join(' ') });
    }
    for (const pair of entries) {
      const section = await choose(page, pair), button = await panel(section, pair);
      const fits = loc => loc.evaluateAll(all => all.filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && (r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1);
      }).map(e => e.className || e.localName));
      expect(await fits(section.locator('.collection-info, h3, .collection-select, .collection-sizes, button, strong'))).toEqual([]);
      await button.click();
      await expect(sheet(page)).toBeVisible();
      expect(await fits(sheet(page).locator('.piece-name, .piece-picks, .piece-facts, .buy-add, .buy-fact'))).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(sheet(page)).toBeHidden();
    }
    if (page.viewportSize().width <= 390) await sheetKeys(page, browserName, keys, scale);
  }
  expect(s.errors).toEqual([]);
});

test('the two live panels pass the screen reader and contrast checks', async ({ page }) => {
  await replay(page, [sample('denim', 'charbel'), sample('baby', 'always')]);
  await page.goto('/store#kids');
  await ready(page);
  const result = await new AxeBuilder({ page }).setLegacyMode(true).include('#clothing').include('#kids')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(result.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
});

test('returning to a garment link preserves the later piece, design, side and scroll position', async ({ page }, info) => {
  const pair = sample('pants', 'michael');
  await replay(page, [pair, sample('crew', 'charbel')]);
  await page.goto('/store#crewneck');
  await ready(page);
  const section = await choose(page, pair), action = await panel(section, pair);
  await section.locator('.collection-flip').click();
  const image = section.locator('.collection-stage img');
  await expect(image).toHaveAttribute('data-view', 'model');
  await action.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const y = await page.evaluate(() => scrollY);
  if (info.project.use.hasTouch) await action.tap(); else await action.click();
  await expect(sheet(page)).toHaveAttribute('data-handle', pair.product.handle);
  await page.goBack();
  await expect(sheet(page)).toBeHidden();
  await expect(action).toBeFocused();
  await expect(image).toHaveAttribute('data-piece', pair.piece);
  await expect(image).toHaveAttribute('data-pattern', pair.design);
  await expect(image).toHaveAttribute('data-view', 'model');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y, 0);
});

// Chrome 109 (Windows 7 and 8.1) and iOS 15 to 16.1 do not know color-mix(), iOS 15 no containers, Android 6 (Chrome 106) no svh. Real ones were looked at on 2026-12-30.
test('browsers of 2022 keep words that can be read, one column on a phone, a whole sheet and a whole tote', async ({ page }, info) => {
  only(info, 'phone', 'small-phone');
  const older = css => css.replaceAll('color-mix(', 'not-known(').replaceAll('@container', '@not-known').replaceAll('(container-type:', '(not-known:').replace(/(\d)[sdl]vh\b/g, '$1none');
  await page.route(/\.css(\?|$)/, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: older(await a.text()) }); });
  await replay(page, [sample('denim', 'charbel'), sample('caps', 'crown')]);
  await page.goto('/store#clothing');
  await ready(page);
  const look = await page.evaluate(async () => {
    // The living stand brings this file and this class with it. Not every computer that tests has a graphics card.
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/store-live.css' });
    await new Promise(go => { link.onload = go; document.head.append(link); });
    const section = document.getElementById('clothing'), at = q => section.querySelector(q);
    section.classList.add('is-live');
    return {
      glass: getComputedStyle(at('.collection-inner'), '::before').backgroundColor,
      note: getComputedStyle(at('figcaption > span')).backgroundColor,
      columns: getComputedStyle(at('.collection-inner')).gridTemplateColumns.split(' ').length,
      picture: at('.collection-stage').clientHeight,
    };
  });
  expect(look.glass, 'a solid ground behind name, sizes and price').toMatch(/^rgb\(/);
  expect(look.note).toMatch(/^rgb\(/);
  expect(look.columns).toBe(1);
  expect(look.picture).toBeGreaterThan(150);
  await page.locator('#clothing .collection-offer button').click();
  await expect(sheet(page)).toBeVisible();
  await page.waitForTimeout(700);
  const { height } = page.viewportSize(), box = async e => { const b = await e.boundingBox(); return [b.y, b.y + b.height]; };
  const add = await box(sheet(page).locator('.buy-add')), stage = await box(sheet(page).locator('.stage'));
  expect(add[1], 'the button stands in the window').toBeLessThanOrEqual(height + 1);
  expect(stage[1] - stage[0]).toBeGreaterThan(100);
  await sheet(page).getByRole('radio', { name: 'M', exact: true }).check({ force: true }).catch(() => {});
  await sheet(page).locator('.buy-add').click();
  await sheet(page).locator('.buy-tote').click();
  await expect(bag(page)).toBeVisible();
  await page.waitForTimeout(700);
  const tote = await box(bag(page).locator('.sheet-panel')), pay = await box(bag(page).locator('.bag-checkout'));
  expect(tote[1] - tote[0], 'the tote is not empty').toBeGreaterThan(height * .6);
  expect(pay[1], 'the way to the checkout is in the window').toBeLessThanOrEqual(height + 1);
});

test('no named colour travels where the browser may break on its way', () => {
  // Chrome 115 to 120 lost the whole tab when a named colour of the strip was in transition while a living stand began. The strip animates its real colour.
  // The rooms change their names only when somebody switches the light, and only where `scripting` is known (Chrome 120 and later, cleared memory, 0 of 4).
  for (const file of fs.readdirSync(ROOT).filter(f => f.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const [, list] of body.matchAll(/transition(?:-property)?\s*:([^;]*)/g)) {
        const names = list.match(/(?:^|,)\s*--[\w-]+[^,]*/g) || [];
        if (names.length) expect(selector.trim(), file).toBe('.room');
        for (const item of names) expect(item, file).toMatch(/var\(--turn\)/);
      }
    }
    // The children's shelf gives the same name to the direction of a light (90deg). Only a time can set a colour in motion.
    expect(css.replace(/@media \(scripting: enabled\) \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ''), file).not.toMatch(/--turn:(?!\s*(?:0s|-?\d+deg)\b)/);
  }
});
