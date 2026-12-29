// The tote and the way to the checkout. One rule: only what the visitor has seen and agreed to is bought.
// Four checks by Astra on 2026-12-29 found ways around it, because the store read the shop's cart back and trusted it. Now the tote belongs to the visitor, and every press asks for a new cart of just these lines.
// Each test here failed once when its safeguard was taken out.
const { test, expect } = require('@playwright/test');
const { TEE, WORDS, say, SHOP, CATALOG, id, shop, visit, ready, only, line, card, openTote, sheet, bag, goOn } = require('./helpers/shop');
test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => only(info, 'phone', 'laptop'));

const pay = page => page.locator('#store-checkout'), told = page => bag(page).locator('.is-review'), lines = page => bag(page).locator('.bag-line');
const locked = async page => { await expect(told(page)).toContainText(WORDS['tote.review']); await expect(told(page).locator('button')).toBeVisible(); await expect(pay(page)).toHaveAttribute('aria-disabled', 'true'); };
const free = async page => { await expect(told(page)).toHaveCount(0); await expect(pay(page)).toHaveAttribute('aria-disabled', 'false'); };
const finger = page => pay(page).click({ force: true }); // A finger does not ask whether the button is locked.
const nothing = async (page, s) => { await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await page.waitForTimeout(250); expect(s.checkouts).toBe(0); };
const bought = async (page, s, what) => { await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual(what); expect(s.checkouts).toBe(1); };
const M = 'colour-tee/M / Black', XL = 'colour-tee/XL / Black';
const confirm = async page => { await page.waitForTimeout(550); await told(page).locator('button').click(); };
const wait = () => { let go; const held = new Promise(done => { go = done; }); return [held, go]; };
const down = async (page, target) => { const r = await target.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); };
async function add(page, size, color = 'Black') {
  for (const what of [size, color]) await sheet(page).locator('.pick label', { hasText: new RegExp(`^${what}$`) }).click();
  await sheet(page).locator('.buy-add').click();
}
/* One tee, medium and black, in the tote. */
async function withTee(page, options = {}) {
  const s = await shop(page.context(), { rows: [TEE, ...CATALOG], ...options });
  await visit(page, '/store#colour-tee'); await ready(page); await add(page, 'M'); await expect.poll(s.cart).toEqual({ [M]: 1 });
  s.price = (size, price) => { s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], r[1], { ...r[2], [size]: price }, ...r.slice(3)] : r)); };
  s.facts = f => { const tee = v => v?.product.handle === 'colour-tee' ? f({ ...v }) : v; s.catalog = nodes => nodes.filter(p => p.handle === 'colour-tee').forEach(p => { p.variants.nodes = p.variants.nodes.map(tee); }); s.review = c => { c.lines.nodes.forEach(l => { l.merchandise = tee(l.merchandise); }); return c; }; };
  s.again = async () => { await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(500); };
  return s;
}

/* ---- Ordinary buying never meets the lock ---- */
test('one press buys what lies there: at once, after a reload, and after an order that was begun and left', async ({ page }) => {
  const s = await withTee(page); await s.again(); await free(page); await pay(page).click(); await bought(page, s, { [M]: 1 });
  await page.goto('/store#bag'); await ready(page); await free(page); await expect(lines(page)).toHaveCount(1); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/2/); expect(s.bought()).toEqual({ [M]: 1 });
  expect(s.asked.filter(x => x === 'cartCreate')).toHaveLength(2); expect(s.missingSKU).toBeFalsy();
});

for (const waits of [false, true]) test(`a tote of the version before goes on with one press${waits ? ', also one that was still waiting for the shop' : ''}`, async ({ page }) => {
  const s = await withTee(page);
  await page.evaluate(waits => { // As the live store of December 2026 kept it.
    const old = JSON.parse(localStorage.getItem('storeTote2')).map(({ picks, ...i }) => i); localStorage.clear(); localStorage.setItem('storeTote', JSON.stringify(old)); localStorage.setItem('cartId', 'gid://shopify/Cart/7?key=old'); if (waits) localStorage.setItem('storeToteWaits', '1');
  }, waits);
  await s.again(); await free(page); await expect(lines(page).locator('small')).toHaveText('M, Black'); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('what else lies in a cart of the shop is nobody\'s order', async ({ page }) => {
  const s = await withTee(page); s.carts.set('gid://shopify/Cart/99', { id: 'gid://shopify/Cart/99', lines: [{ id: id('colour-tee', 'XL / White'), quantity: 3 }] });
  await page.evaluate(() => localStorage.setItem('cartId', 'gid://shopify/Cart/99')); await s.again(); await free(page); await expect(lines(page)).toHaveCount(1); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('a discount of the shop, a gift and another order of the choices are no reason to ask', async ({ page }) => {
  const s = await withTee(page); s.review = c => { c.cost.subtotalAmount.amount = '40'; c.lines.nodes.forEach(l => { l.merchandise = { ...l.merchandise, selectedOptions: [...l.merchandise.selectedOptions].reverse() }; }); return c; };
  await s.again(); await pay(page).click(); await bought(page, s, { [M]: 1 });
  await page.goto('/store#bag'); await ready(page); s.review = c => { c.cost.subtotalAmount.amount = '0.0'; return c; }; await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/2/);
});

test('a new title keeps the name under which it was chosen', async ({ page }) => {
  const s = await withTee(page); s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], 'Revised Colour Tee', ...r.slice(2)] : r)); await s.again(); await free(page); await expect(lines(page).locator('.bag-name')).toContainText('Colour Tee'); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

/* ---- What the shop changed is told, and nothing but the visitor's own word agrees to it ---- */
test('a higher price is told and stays to be confirmed through every other thing he does', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await s.again(); await locked(page); await expect(lines(page).locator('.bag-price')).toHaveText('$52'); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$52'); await nothing(page, s);
  await expect(told(page).locator('button')).toBeFocused();
  for (const by of ['1', '-1']) { await bag(page).locator(`[data-step="${by}"]`).click(); await locked(page); await nothing(page, s); }
  await lines(page).locator('.quiet').click(); await expect(lines(page)).toHaveCount(0); await bag(page).locator('.bag-out button').click(); await expect(lines(page)).toHaveCount(1); await locked(page); await nothing(page, s);
  await s.again(); await locked(page); await nothing(page, s);
  await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'M'); await openToteFromSheet(page); await locked(page); await nothing(page, s); await expect(lines(page).locator('output')).toHaveText('2');
  await confirm(page); await free(page); await expect(pay(page)).toBeFocused(); expect(s.checkouts).toBe(0);
  s.price('M / Black', 55); await pay(page).click(); await locked(page); await expect(lines(page).locator('.bag-price')).toHaveText('$110'); expect(s.checkouts, 'each change asks again').toBe(0);
  await goOn(page); await bought(page, s, { [M]: 2 });
});
const openToteFromSheet = async page => { await sheet(page).locator('.buy .note button').click(); await expect(bag(page)).toHaveAttribute('open', ''); await page.waitForTimeout(450); };

test('changing the number before the shop has answered agrees to nothing', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await s.again(); await locked(page);
  for (const offline of [false, true]) {
    let go; if (offline) s.down = true; else [s.loading, go] = wait();
    await page.goto('about:blank'); await page.goto('/store#bag'); await expect(lines(page)).toHaveCount(1); for (const by of ['1', '-1']) await bag(page).locator(`[data-step="${by}"]`).click(); await expect(lines(page).locator('output')).toHaveText('1');
    if (offline) { await expect(page.locator('#store-shut')).toBeVisible({ timeout: 10000 }); s.down = false; } else { go(); s.loading = null; await ready(page); }
    await finger(page); await locked(page); expect(s.checkouts, String(offline)).toBe(0);
  }
  await goOn(page); await bought(page, s, { [M]: 1 });
});

test('putting one piece back does not agree to what changed in another', async ({ page }) => {
  const s = await withTee(page); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1 }); await s.again();
  await lines(page).first().locator('.quiet').click(); s.price('XL / Black', 60); await pay(page).click(); await locked(page);
  await bag(page).locator('.bag-out button').click(); await expect(lines(page)).toHaveCount(2); await expect(lines(page).first()).toContainText('M, Black'); await locked(page); await nothing(page, s); await goOn(page); await bought(page, s, { [M]: 1, [XL]: 1 });
});

test('the same values under other names are another piece', async ({ page }) => {
  const s = await withTee(page);
  for (const f of [o => o.map((x, i) => ({ ...x, value: o[1 - i].value })), o => o.map(x => ({ ...x, name: x.name === 'Size' ? 'Style' : x.name }))]) {
    s.facts(v => ({ ...v, selectedOptions: f(v.selectedOptions) })); await s.again(); await locked(page); await nothing(page, s); s.catalog = s.review = null; await s.again(); await free(page);
    const only = s.facts; only(v => ({ ...v, selectedOptions: f(v.selectedOptions) })); s.catalog = null; await finger(page); await locked(page); expect(s.checkouts, 'also when only the cart says so').toBe(0); s.review = null; await s.again(); await free(page);
  }
  await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('a product code that changed is never bought; choosing anew accepts the new one', async ({ page }) => {
  const s = await withTee(page), key = id('colour-tee', 'M / Black'); s.skus = { [key]: 'ANOTHER' }; await s.again();
  for (let i = 0; i < 2; i++) { await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0); }
  await lines(page).locator('.quiet').click(); await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'M'); await openToteFromSheet(page); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('an old tote without a product code takes the first one it hears, and no later one', async ({ page }) => {
  const s = await withTee(page), key = id('colour-tee', 'M / Black'); await page.evaluate(() => localStorage.setItem('storeTote2', JSON.stringify(JSON.parse(localStorage.getItem('storeTote2')).map(({ sku, picks, ...i }) => i))));
  await s.again(); await free(page); await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('storeTote2'))[0].sku)).toBe('TEST-' + key);
  s.skus = { [key]: 'ANOTHER' }; await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0); await s.again(); await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0);
});

test('a sum or a price that cannot be right never reaches the checkout', async ({ page }) => {
  const s = await withTee(page); await s.again(); const refused = async why => { await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty(); expect(s.checkouts, String(why)).toBe(0); };
  for (const [amount, currencyCode] of [[null, 'USD'], ['', 'USD'], ['48.001', 'USD'], ['-1', 'USD'], ['NaN', 'USD'], [undefined, 'USD'], ['59', 'USD'], ['48', 'CAD']]) { s.review = c => ({ ...c, cost: { subtotalAmount: { amount, currencyCode } } }); for (let i = 0; i < 2; i++) await refused(amount + currencyCode); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48'); }
  for (const amount of [null, 'oops', '48.001', '-48', '']) { s.review = c => { c.lines.nodes[0].merchandise.price = { amount, currencyCode: 'USD' }; return c; }; await refused('line ' + amount); s.review = null; await s.again(); await free(page); }
  s.catalog = nodes => nodes.filter(p => p.handle === 'colour-tee').forEach(p => p.variants.nodes.forEach(v => { v.price = { amount: 'oops', currencyCode: 'USD' }; })); await page.goto('about:blank'); await page.goto('/store'); await ready(page);
  await expect(card(page, 'Colour Tee').locator('.card-add')).toHaveCount(0); await expect(card(page, 'Colour Tee')).not.toContainText('NaN');
});

test('only an answer that fits line by line leads to the checkout of this shop', async ({ page }) => {
  const s = await withTee(page); await s.again(); const real = SHOP + '/cart/c/1';
  for (const [why, f] of Object.entries({
    'no address': c => { c.checkoutUrl = null; }, 'another house': c => { c.checkoutUrl = 'https://example.invalid/cart/c/1'; }, 'another page': c => { c.checkoutUrl = SHOP + '/products/other'; }, 'more lines than told': c => { c.lines.pageInfo.hasNextPage = true; },
    'a second line': c => { c.lines.nodes.push({ quantity: 1, merchandise: { ...c.lines.nodes[0].merchandise, id: id('colour-tee', 'S / Black') } }); }, 'more pieces': c => { c.lines.nodes[0].quantity = 2; }, 'another product': c => { c.lines.nodes[0].merchandise.product = { handle: 'ms-candle-mary' }; },
    'sold out': c => { c.lines.nodes[0].merchandise.availableForSale = false; }, 'not said whether it is there': c => { delete c.lines.nodes[0].merchandise.availableForSale; }, 'no piece at all': c => { c.lines.nodes[0].quantity = 0; }, 'an empty cart': c => { c.lines.nodes = []; }, 'no code': c => { c.lines.nodes[0].merchandise.sku = ''; }
  })) { s.review = c => { c.checkoutUrl = real; c.lines.nodes.forEach(l => { l.merchandise = { ...l.merchandise }; }); f(c); return c; }; await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty(); expect(s.checkouts, why).toBe(0); s.review = null; await s.again(); await free(page); }
  await pay(page).click(); await bought(page, s, { [M]: 1 });
});

/* ---- Between pressing and leaving ---- */
for (const where of ['loading', 'hold']) for (const how of ['another number and back', 'closed and opened again', 'the page is left and comes back']) test(`${how} while the ${where === 'loading' ? 'catalog' : 'cart'} is asked for: nothing is bought without a new press`, async ({ page }) => {
  const s = await withTee(page); await s.again(); let go; [s[where], go] = wait(); const before = s.asked.length; await pay(page).click(); await expect.poll(() => s.asked.slice(before).includes(where === 'loading' ? 'catalog' : 'cartCreate')).toBe(true); await expect(pay(page)).toHaveClass(/is-done/);
  if (how.startsWith('another')) for (const by of ['1', '-1']) await bag(page).locator(`[data-step="${by}"]`).click();
  if (how.startsWith('closed')) { await page.keyboard.press('Escape'); await expect(bag(page)).not.toHaveAttribute('open', ''); await openTote(page); await expect(bag(page)).toHaveAttribute('open', ''); }
  if (how.startsWith('the page')) await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  await expect(pay(page)).not.toHaveClass(/is-done/); go(); s[where] = null; await page.waitForTimeout(800); expect(s.checkouts).toBe(0); await free(page); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('what another window does under the finger is neither bought nor confirmed', async ({ page }) => {
  const s = await withTee(page); await s.again(); const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other); await page.bringToFront();
  await down(page, pay(page)); await add(other, 'XL'); await expect(lines(page)).toHaveCount(2); await page.mouse.up(); await page.waitForTimeout(500); expect(s.checkouts).toBe(0); await locked(page);
  await down(page, told(page).locator('button')); await add(other, 'S'); await expect(lines(page)).toHaveCount(3); await page.mouse.up(); await page.waitForTimeout(300); await locked(page); expect(s.checkouts).toBe(0);
  await goOn(page); await bought(page, s, { [M]: 1, [XL]: 1, 'colour-tee/S / Black': 1 });
});

test('a confirmation that is held while the sizes change places confirms nothing', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 50); await s.again(); await locked(page); await down(page, told(page).locator('button'));
  s.facts(v => ({ ...v, selectedOptions: v.selectedOptions.map((o, i, all) => ({ ...o, value: all[1 - i].value })).reverse() })); const before = s.asked.length; await page.evaluate(() => document.querySelector('#store-again').click()); await expect.poll(() => s.asked.length).toBeGreaterThan(before); await page.waitForTimeout(500);
  await expect(lines(page).locator('small'), 'it looks the same').toHaveText('M, Black'); await page.mouse.up(); await page.waitForTimeout(300); await locked(page); await nothing(page, s);
});

test('a key that is held and a finger that taps twice confirm nothing', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await s.again(); await pay(page).focus(); await page.keyboard.down('Enter'); await expect(told(page).locator('button')).toBeFocused(); await page.waitForTimeout(600); for (let i = 0; i < 12; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(40); } await page.keyboard.up('Enter');
  await locked(page); expect(s.checkouts).toBe(0); await confirm(page); await free(page); s.price('M / Black', 55); await pay(page).click(); await expect(told(page).locator('button')).toBeVisible(); await told(page).locator('button').click(); await page.waitForTimeout(100); await locked(page); expect(s.checkouts).toBe(0);
  await confirm(page); await free(page); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

/* ---- Other windows ---- */
test('two windows keep one tote, and what comes from the other one is looked at first', async ({ page }) => {
  const s = await withTee(page); await s.again(); const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other);
  await page.evaluate(() => { window.said = []; window.told = 0; const box = document.querySelector('#store-bag .bag-trouble'); new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => window.said.push(n.textContent.trim())))).observe(box, { childList: true }); new MutationObserver(l => { window.told += l.length; }).observe(document.querySelector('#store-bag .bag-line output'), { childList: true, characterData: true, subtree: true }); });
  await add(other, 'XL'); await expect(lines(page)).toHaveCount(2); await locked(page); await nothing(page, s); const said = await page.evaluate(() => window.said); expect(said, 'said once').toHaveLength(1); expect(said[0]).not.toMatch(/not available/); expect(await page.evaluate(() => window.told), 'the number that stays is not read out again').toBe(0);
  await told(page).locator('button').focus(); await add(other, 'S'); await expect(lines(page)).toHaveCount(3); await expect(told(page).locator('button'), 'the focus stays').toBeFocused();
  await confirm(page); await free(page); await lines(page).last().locator('.quiet').click(); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1 }); await openToteFromSheet(other); await expect(lines(other)).toHaveCount(2);
  await pay(page).click(); await bought(page, s, { [M]: 1, [XL]: 1 });
});

test('two presses at the same moment in two windows are both kept', async ({ page }) => {
  const s = await withTee(page), other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other);
  for (const [p, size] of [[page, 'XL'], [other, 'S']]) await sheet(p).locator('.pick label', { hasText: new RegExp(`^${size}$`) }).click();
  await Promise.all([page, other].map(p => p.evaluate(() => document.querySelector('#store-piece .buy-add').click()))); await page.waitForTimeout(400); expect(await s.cart()).toEqual({ [M]: 1, [XL]: 1, 'colour-tee/S / Black': 1 });
});

test('an older version of the store in another window can neither change nor confirm this tote', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await s.again(); await locked(page); const other = await page.context().newPage(); await other.goto('/robots.txt');
  await other.evaluate(white => { localStorage.setItem('storeTote', JSON.stringify([{ id: white, handle: 'colour-tee', name: 'Colour Tee', size: 'XL, White', price: 52, currency: 'USD', sku: 'TEST-' + white, quantity: 1 }])); localStorage.setItem('cartId', 'gid://shopify/Cart/5'); localStorage.removeItem('storeToteWaits'); }, id('colour-tee', 'XL / White'));
  await page.waitForTimeout(300); await locked(page); await expect(lines(page).locator('small')).toHaveText('M, Black'); await nothing(page, s); await s.again(); await locked(page); await expect(lines(page).locator('small')).toHaveText('M, Black'); await goOn(page); await bought(page, s, { [M]: 1 });
});

test('a piece that was paid in another window is not bought again', async ({ page }) => {
  const s = await withTee(page), other = await page.context().newPage(); await other.goto('/store#bag'); await ready(other); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); s.carts.clear(); // Paid: the shop forgets the cart.
  await add(page, 'XL'); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(1); await expect(lines(page).locator('small')).toHaveText('XL, Black'); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [XL]: 1 });
  s.carts.clear(); await page.goto('/store#bag'); await ready(page); await expect(bag(page).locator('.bag-empty')).toBeVisible();
});

test('a tote whose order is paid while the checkout is pressed asks once more', async ({ page }) => {
  const s = await withTee(page), other = await page.context().newPage(); await add(page, 'XL'); await s.again(); await other.goto('/store#bag'); await ready(other); await lines(other).last().locator('.quiet').click(); await expect.poll(s.cart).toEqual({ [M]: 1 }); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/);
  await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'S'); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(2); await free(page); s.carts.clear(); await pay(page).click(); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(lines(page)).toHaveCount(1); expect(s.checkouts).toBe(1);
  await goOn(page); await expect.poll(() => s.checkouts).toBe(2); expect(s.bought()).toEqual({ 'colour-tee/S / Black': 1 });
});

test('a cart that only grew old empties nothing, and an order of the version before does', async ({ page }) => {
  const s = await withTee(page); await page.evaluate(m => localStorage.setItem('storeCheckout', JSON.stringify({ id: 'gid://shopify/Cart/50', at: Date.now() - 9 * 864e5, rows: { [m]: 1 } })), id('colour-tee', 'M / Black')); await s.again(); await expect(lines(page)).toHaveCount(1); await free(page);
  await page.evaluate(() => localStorage.setItem('storeCheckout', 'gid://shopify/Cart/51?key=old')); await s.again(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await page.evaluate(() => localStorage.getItem('storeCheckout'))).toBeNull();
});

/* ---- The memory ---- */
test('a spoiled memory opens the store and keeps what can be read', async ({ page }) => {
  const s = await withTee(page), row = await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote2'))[0]);
  for (const bad of [{ ...row, size: 20, picks: undefined }, { ...row, price: '48' }, { ...row, price: null }, { ...row, quantity: 1.5 }, { ...row, quantity: 0 }, { ...row, name: undefined }, { ...row, handle: 7 }, { ...row, picks: { Size: 5 } }, null, 7, 'x', [], {}]) {
    await page.evaluate(t => localStorage.setItem('storeTote2', t), JSON.stringify([bad, { ...row, id: row.id.replace('M /', 'XL /'), size: 'XL, Black', picks: { Size: 'XL', Color: 'Black' }, price: 52, sku: row.sku.replace('M /', 'XL /') }])); await s.again(); await expect(page.locator('#store-grid .card').first()).toBeAttached(); await expect(lines(page), JSON.stringify(bad)).toHaveCount(1); await expect(lines(page).locator('small')).toHaveText('XL, Black'); await free(page);
  }
  for (const bad of ['{}', '7', '"x"', '[[', 'null']) { await page.evaluate(t => localStorage.setItem('storeTote2', t), bad); await s.again(); await expect(bag(page).locator('.bag-empty'), bad).toBeVisible(); }
});

test('a full memory loses nothing in this window and never mixes two totes', async ({ page }) => {
  const s = await withTee(page); await page.evaluate(() => { let s = ''; for (let k = 2 ** 22; k >= 1; k /= 2) try { localStorage.setItem('full', s + 'x'.repeat(k)); s += 'x'.repeat(k); } catch {} }); // Not one letter is left.
  for (const size of ['XL', 'S']) await add(page, size); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(3); await free(page); expect(await s.cart()).toEqual({ [M]: 1 });
  s.price('M / Black', 148); await s.again(); await expect(lines(page)).toHaveCount(1); await locked(page); await nothing(page, s); await confirm(page); await free(page); // One letter longer: no room for the confirmation.
  await s.again(); await locked(page); await goOn(page); await bought(page, s, { [M]: 1 });
});

test('a browser that keeps nothing still buys what lies there', async ({ page }) => {
  await page.addInitScript(() => { for (const n of ['getItem', 'setItem', 'removeItem']) Storage.prototype[n] = () => { throw new DOMException('denied', 'SecurityError'); }; });
  const s = await shop(page, { rows: [TEE, ...CATALOG] }); await visit(page, '/store#colour-tee'); await ready(page); for (const size of ['M', 'XL']) await add(page, size); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(2); await bag(page).locator('[data-step="1"]').first().click(); await free(page); await pay(page).click(); await bought(page, s, { [M]: 2, [XL]: 1 });
});

/* ---- What is said, and where the focus goes ---- */
test('only the shop is said to have taken something away', async ({ page }) => {
  const closed = [], s = await withTee(page, { closed }); await add(page, 'XL'); await s.again(); const gone = size => say('trouble.gone', { name: `Colour Tee, ${size}, Black` });
  await lines(page).first().locator('.quiet').click(); await expect(bag(page).locator('.bag-trouble')).toBeEmpty(); await bag(page).locator('.bag-out button').click();
  closed.push(id('colour-tee', 'XL / Black')); await finger(page); await expect(told(page)).toContainText(gone('XL')); await expect(told(page)).not.toContainText(gone('M')); await expect(lines(page)).toHaveCount(1); expect(s.checkouts).toBe(0);
  await lines(page).locator('.quiet').click(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(told(page)).toHaveText(gone('XL')); await expect(told(page).locator('button')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(bag(page)).not.toHaveAttribute('open', ''); await openTote(page); await expect(bag(page).locator('.bag-trouble'), 'told once').toBeEmpty(); expect(await s.cart()).toEqual({});
});

test('when nobody has the tote open, a change is told at the edge of the page', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await page.goto('about:blank'); await page.goto('/store'); await ready(page); await expect(page.locator('#store-note')).toContainText(WORDS['tote.review']); await page.locator('#store-note button').click(); await locked(page); await expect(lines(page).locator('.bag-price')).toHaveText('$52');
});

test('the keyboard never loses its place in the tote', async ({ page }) => {
  const s = await withTee(page); await s.again(); const focus = () => page.evaluate(() => { const e = document.activeElement; return e === document.body ? 'BODY' : e.dataset.step || e.id || e.className; });
  await bag(page).locator('[data-step="1"]').focus(); await page.keyboard.press('Enter'); await bag(page).locator('[data-step="-1"]').focus(); await page.keyboard.press('Enter'); await expect(lines(page).locator('output')).toHaveText('1'); expect(await focus()).toBe('1');
  await lines(page).locator('.quiet').focus(); await page.keyboard.press('Enter'); await expect(bag(page).locator('.bag-out button')).toBeFocused(); const other = await page.context().newPage(); await other.goto('/store#colour-tee'); await ready(other); await add(other, 'M'); await expect(lines(page)).toHaveCount(1);
  await bag(page).locator('.bag-out button').focus(); await page.keyboard.press('Enter'); await expect(bag(page).locator('.bag-out')).toHaveCount(0); await expect(lines(page), 'not twice').toHaveCount(1); await expect(lines(page).locator('.quiet')).toBeFocused();
  await page.waitForTimeout(550); await told(page).locator('button').focus(); await page.keyboard.press('Enter'); await free(page); await expect(pay(page)).toBeFocused();
});

for (const zoom of [100, 200]) test(`a lock that comes with the press is seen at once, letters of ${zoom} percent`, async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 568 }); const s = await withTee(page); await s.again(); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
  await pay(page).focus(); s.price('M / Black', 52); await page.keyboard.press('Enter'); await expect(told(page).locator('button')).toBeFocused(); await page.waitForTimeout(200);
  expect(await told(page).locator('button').evaluate(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })).toBe(true); expect(s.checkouts).toBe(0);
});

test('without the shop the checkout says so, tries again, and forgets it when the line is back', async ({ page }) => {
  const s = await withTee(page); await s.again(); const trouble = bag(page).locator('.bag-trouble'); s.down = true; await pay(page).click(); await expect(trouble).toContainText(WORDS['trouble.tote'], { timeout: 8000 }); await expect(pay(page)).not.toHaveClass(/is-done/); expect(s.checkouts).toBe(0);
  s.down = false; await page.evaluate(() => dispatchEvent(new Event('online'))); await expect(trouble).toBeEmpty(); s.down = true; await pay(page).click(); await expect(trouble).toContainText(WORDS['trouble.tote'], { timeout: 8000 }); s.down = false; await trouble.locator('button').click(); await bought(page, s, { [M]: 1 });
});

/* ---- Room for everything ---- */
test('what is left can be looked at however much is gone, and the most is 99', async ({ page }) => {
  const s = await shop(page, { few: { [id('pray-for-us-tumbler', '')]: 200 } }); await visit(page); await ready(page); const names = ['Saint Charbel Prayer Mug', 'Ave Maria Mug', 'Jesus Saves Mug', 'Iron Sharpens Iron Mug, Black', 'Iron Sharpens Iron Mug, White', 'Iron Sharpens Iron Poster', 'Iron Sharpens Iron Sticker', 'Ave Maria Tote Bag', 'Pray For Us Tumbler'];
  for (const name of names) await line(page, name).locator('.line-add').click(); expect(Object.keys(await s.cart())).toHaveLength(9);
  s.rows = CATALOG.filter(r => /tumbler|classic|winter/.test(r[0])); await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(600); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Ave Maria Tote Bag' }));
  for (const what of ['.bag-line .bag-name', '.bag-line .quiet', '.is-review button', '#store-checkout']) { const el = bag(page).locator(what); await el.scrollIntoViewIfNeeded(); expect(await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.height > 10 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), what).toBe(true); }
  await confirm(page); const more = bag(page).locator('[data-step="1"]'); for (let i = 1; i < 99; i++) await more.evaluate(b => b.click()); await expect(lines(page).locator('output')).toHaveText('99'); await expect(more).toBeDisabled(); await expect(bag(page).locator('[data-step="-1"]')).toBeEnabled(); await pay(page).click(); await bought(page, s, { 'pray-for-us-tumbler': 99 });
});

test('with letters twice as large the tote stays inside a small window', async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 568 });
  const s = await shop(page, { rows: [TEE, ...CATALOG] }); await page.route('https://cdn.shopify.com/**', r => r.abort()); await visit(page, '/store#bag'); await ready(page); const large = () => page.addStyleTag({ content: 'html { font-size: 200% !important; }' }); await large(); await page.waitForTimeout(600);
  const out = () => bag(page).evaluate(b => { const edge = b.querySelector('.sheet-panel').getBoundingClientRect(); return [...b.querySelectorAll('.bag-title, .bag-empty *, .bag-line *, .bag-sum *, .is-review *, .bag-foot *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.sr') && (r.right > edge.right + 1 || r.left < edge.left - 1); }).map(e => e.className || e.tagName); });
  await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await out()).toEqual([]); await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'S'); await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('storeTote2')); t[0].quantity = 99; t[0].price = 47; localStorage.setItem('storeTote2', JSON.stringify(t)); });
  await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await large(); await locked(page); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$4,752'); await expect(lines(page).locator('.frame small')).toBeVisible(); expect(await out()).toEqual([]);
  expect(await bag(page).evaluate(b => { const box = e => e.getBoundingClientRect(), small = b.querySelector('.bag-line .frame small'), f = box(small.parentNode), text = document.createRange(); text.selectNodeContents(small); const t = text.getBoundingClientRect(), [word, sum] = b.querySelector('.bag-sum').children, w = document.createRange(); w.selectNodeContents(word); const r = w.getBoundingClientRect(), q = box(sum); return { photo: t.left >= f.left - 1 && t.right <= f.right + 1, sum: q.left >= r.right || q.top >= r.bottom - 1 }; })).toEqual({ photo: true, sum: true }); expect(s.checkouts).toBe(0);
});

test('the photograph comes with the catalog, and the number in the menu follows', async ({ page }) => {
  const s = await withTee(page), [held, go] = wait(); s.loading = held; await page.goto('about:blank'); await page.goto('/store#bag'); await expect(lines(page).locator('small').first()).toHaveText('M, Black'); go(); s.loading = null; await ready(page); await expect(lines(page).locator('.frame img')).toHaveAttribute('src', /tone_black/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote')).reduce((n, i) => n + (i.id && i.quantity > 0 ? i.quantity : 0), 0)), 'as nav.js counts on every page').toBe(1);
});
