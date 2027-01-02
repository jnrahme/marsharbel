// The tote and the way to the checkout. One rule: only what the visitor has seen and agreed to is bought.
// Five checks by Astra on 2026-12-29 found ways around it: first because the store read the shop's cart back and trusted it, then because one number for each line was written by several windows.
// Now every single piece lies in the visitor's browser by itself, as he saw it (store-tote.js), and every press asks for a new cart of just these lines.
// Each test here failed once when its safeguard was taken out.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { TEE, ROOT, WORDS, say, SHOP, CATALOG, id, shop, visit, ready, only, line, card, openTote, sheet, bag, goOn } = require('./helpers/shop');
test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => only(info, 'phone', 'laptop'));

const pay = page => page.locator('#store-checkout'), told = page => bag(page).locator('.is-review'), lines = page => bag(page).locator('.bag-line');
const locked = async page => { await expect(told(page)).toContainText(WORDS['tote.review']); await expect(told(page).locator('button')).toBeVisible(); await expect(pay(page)).toHaveAttribute('aria-disabled', 'true'); };
const unlocked = page => free(page), free = async page => { await expect(told(page)).toHaveCount(0); await expect(pay(page)).toHaveAttribute('aria-disabled', 'false'); };
const finger = page => pay(page).click({ force: true }); // A finger does not ask whether the button is locked.
const nothing = async (page, s) => { await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await page.waitForTimeout(250); expect(s.checkouts).toBe(0); };
const bought = async (page, s, what) => { await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual(what); expect(s.checkouts).toBe(1); };
const M = 'colour-tee/M / Black', XL = 'colour-tee/XL / Black';
const confirm = async page => { await page.waitForTimeout(550); await told(page).locator('button').click(); };
const looksAgain = async (page, s) => { await s.again(); await locked(page); await confirm(page); await free(page); }; // What the shop once said otherwise asks until he has looked, also when it is as before again.
/* What lies in the browser: every piece by itself. `f` changes one, or takes it out. */
const pieces = page => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('storePiece:')).sort().map(k => ({ at: k, ...JSON.parse(localStorage.getItem(k)) })));
const spoil = (page, f) => page.evaluate(`(() => { const f = ${f}; for (const k of Object.keys(localStorage).filter(k => k.startsWith('storePiece:'))) { const p = f(JSON.parse(localStorage.getItem(k))); p === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, typeof p === 'string' ? p : JSON.stringify(p)); } })()`);
/* As the live store of December 2026 kept the same tote. */
const older = (page, more = {}) => page.evaluate(more => {
  const rows = new Map(); for (const k of Object.keys(localStorage).filter(k => k.startsWith('storePiece:')).sort()) { const { picks, sku, ...i } = JSON.parse(localStorage.getItem(k)); rows.set(i.id, { ...i, quantity: (rows.get(i.id)?.quantity || 0) + 1 }); }
  localStorage.clear(); localStorage.setItem('storeTote', JSON.stringify([...rows.values()])); localStorage.setItem('cartId', 'gid://shopify/Cart/7?key=old'); Object.entries(more).forEach(([k, v]) => localStorage.setItem(k, v));
}, more);
/* Not one letter is left. `copy`: the tote for the menu, or the one of the version before, still lies there; else it is empty and gives no room. */
const fill = (page, copy, free = 0) => page.evaluate(([copy, free]) => { if (!copy) localStorage.setItem('storeTote', '[]'); let s = ''; for (let k = 2 ** 22; k >= 1; k /= 2) try { localStorage.setItem('full', s + 'x'.repeat(k)); s += 'x'.repeat(k); } catch {} if (free) localStorage.setItem('full', s.slice(free)); }, [!!copy, free]);
const window2 = async (page, address = '/store#colour-tee') => { const other = await page.context().newPage(); await other.goto(address); await ready(other); return other; };
/* A window in which the store was open before the change: its real script, beside ours. */
async function windowBefore(page, s, address = '/store#colour-tee') {
  s.before = true;
  const old = await page.context().newPage();
  await old.route('**/store.js*', r => r.fulfill({ contentType: 'text/javascript', path: path.join(ROOT, 'tests/fixtures/store-before-2026-12-29.js') }));
  await old.route('**/store-tote.js*', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await old.goto(address); await ready(old);
  return old;
}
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
  const s = await withTee(page); await older(page, waits ? { storeToteWaits: '1' } : {}); await s.again(); await free(page); await expect(lines(page).locator('small')).toHaveText('M, Black'); await pay(page).click(); await bought(page, s, { [M]: 1 });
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
    await expect(pay(page)).toBeDisabled();
    await expect(lines(page).locator('.bag-price')).toBeEmpty();
    await expect(bag(page).locator('.bag-sum')).toBeHidden();
    if (offline) {
      await expect(page.locator('#store-shut')).toBeVisible({ timeout: 10000 });
      await nothing(page, s);
      s.down = false;
      await bag(page).getByRole('button', { name: WORDS['trouble.again'] }).click();
    } else { go(); s.loading = null; }
    await ready(page);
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
    s.facts(v => ({ ...v, selectedOptions: f(v.selectedOptions) })); await s.again(); await locked(page); await nothing(page, s); s.catalog = s.review = null; await looksAgain(page, s);
    const only = s.facts; only(v => ({ ...v, selectedOptions: f(v.selectedOptions) })); s.catalog = null; await finger(page); await locked(page); expect(s.checkouts, 'also when only the cart says so').toBe(0); s.review = null; await looksAgain(page, s);
  }
  await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('a product code that changed is never bought; choosing anew accepts the new one', async ({ page }) => {
  const s = await withTee(page), key = id('colour-tee', 'M / Black'); s.skus = { [key]: 'ANOTHER' }; await s.again();
  for (let i = 0; i < 2; i++) { await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0); }
  await lines(page).locator('.quiet').click(); await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'M'); await openToteFromSheet(page); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('an old tote without a product code takes the first one it hears, and no later one', async ({ page }) => {
  const s = await withTee(page), key = id('colour-tee', 'M / Black'); await spoil(page, '({ sku, picks, ...p }) => p');
  await s.again(); await free(page); await expect.poll(async () => (await pieces(page))[0].sku).toBe('TEST-' + key);
  s.skus = { [key]: 'ANOTHER' }; await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0); await s.again(); await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toHaveText(WORDS['tote.code']); expect(s.checkouts).toBe(0);
});

test('a sum or a price that cannot be right never reaches the checkout', async ({ page }) => {
  const s = await withTee(page); await s.again(); const refused = async why => { await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty(); expect(s.checkouts, String(why)).toBe(0); };
  for (const [amount, currencyCode] of [[null, 'USD'], ['', 'USD'], ['48.001', 'USD'], ['-1', 'USD'], ['NaN', 'USD'], [undefined, 'USD'], ['59', 'USD'], ['48', 'CAD']]) { s.review = c => ({ ...c, cost: { subtotalAmount: { amount, currencyCode } } }); for (let i = 0; i < 2; i++) await refused(amount + currencyCode); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$48'); }
  for (const amount of [null, 'oops', '48.001', '-48', '']) { s.review = c => { c.lines.nodes[0].merchandise.price = { amount, currencyCode: 'USD' }; return c; }; await refused('line ' + amount); s.review = null; await s.again(); await locked(page); await confirm(page); await free(page); }
  s.catalog = nodes => nodes.filter(p => p.handle === 'colour-tee').forEach(p => p.variants.nodes.forEach(v => { v.price = { amount: 'oops', currencyCode: 'USD' }; })); await page.goto('about:blank'); await page.goto('/store'); await ready(page);
  await expect(card(page, 'Colour Tee').locator('.card-add')).toHaveCount(0); await expect(card(page, 'Colour Tee')).not.toContainText('NaN');
});

for (const [what, answers] of Object.entries({ 'its address': {
    'no address': c => { c.checkoutUrl = null; }, 'another house': c => { c.checkoutUrl = 'https://example.invalid/cart/c/1'; }, 'another page': c => { c.checkoutUrl = SHOP + '/products/other'; }, 'another cart': c => { c.checkoutUrl = SHOP + '/cart/c/99?key=pay'; }, 'no cart': c => { c.checkoutUrl = SHOP + '/cart/c/'; }, 'a longer one': c => { c.checkoutUrl = c.checkoutUrl.replace('?', '7?'); }, 'more lines than told': c => { c.lines.pageInfo.hasNextPage = true; }
  }, 'its lines': {
    'a second line': c => { c.lines.nodes.push({ quantity: 1, merchandise: { ...c.lines.nodes[0].merchandise, id: id('colour-tee', 'S / Black') } }); }, 'the same line twice': c => { c.lines.nodes.push({ ...c.lines.nodes[0] }); }, 'more pieces': c => { c.lines.nodes[0].quantity = 2; }, 'another product': c => { c.lines.nodes[0].merchandise.product = { handle: 'ms-candle-mary' }; }
  }, 'its pieces': {
    'sold out': c => { c.lines.nodes[0].merchandise.availableForSale = false; }, 'not said whether it is there': c => { delete c.lines.nodes[0].merchandise.availableForSale; }, 'no piece at all': c => { c.lines.nodes[0].quantity = 0; }, 'an empty cart': c => { c.lines.nodes = []; }, 'no lines told': c => { delete c.lines.nodes; }, 'no code': c => { c.lines.nodes[0].merchandise.sku = ''; }
} })) test(`only an answer that fits line by line leads to the checkout of this shop: ${what}`, async ({ page }) => {
  const s = await withTee(page); await s.again();
  for (const [why, f] of Object.entries(answers)) { s.review = c => { c.lines.nodes.forEach(l => { l.merchandise = { ...l.merchandise }; }); f(c); return c; }; await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty(); expect(s.checkouts, why).toBe(0); s.review = null; await s.again(); if (what === 'its pieces' && !['no code', 'no lines told'].includes(why)) { await locked(page); await confirm(page); } await free(page); } // What he was told is gone asks when it is there again.
  await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('what only the catalog says at the press counts as well', async ({ page }) => {
  const s = await withTee(page); const says = f => { s.catalog = nodes => nodes.filter(p => p.handle === 'colour-tee').forEach(p => { p.variants.nodes = p.variants.nodes.map(f); }); };
  await s.again(); says(v => ({ ...v, price: { ...v.price, amount: '60.0' } })); await pay(page).click(); await locked(page); await expect(lines(page).locator('.bag-price')).toHaveText('$60'); expect(s.checkouts).toBe(0); s.catalog = null; await looksAgain(page, s);
  says(v => ({ ...v, availableForSale: v.id !== id('colour-tee', 'M / Black') })); await pay(page).click(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); expect(s.checkouts).toBe(0);
});

test('a piece that the shop refused at the press can be chosen again', async ({ page }) => {
  const few = {}, s = await withTee(page, { few }); await add(page, 'XL'); await openToteFromSheet(page); few[id('colour-tee', 'M / Black')] = 0; await pay(page).click(); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); await expect(lines(page)).toHaveCount(1);
  few[id('colour-tee', 'M / Black')] = 50; await page.evaluate(() => { location.hash = '#colour-tee'; }); await expect(sheet(page)).toHaveAttribute('open', ''); await add(page, 'M'); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(2); await expect(lines(page).locator('output')).toHaveText(['1', '1']); await goOn(page); await bought(page, s, { [M]: 1, [XL]: 1 }); // One, and not the one that was refused as well.
});

test('what the shop refused is asked about, also after a reload and when it is there again', async ({ page }) => {
  const few = {}, s = await withTee(page, { few }); await add(page, 'XL'); await openToteFromSheet(page); few[id('colour-tee', 'M / Black')] = 0; await pay(page).click(); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); await expect(lines(page)).toHaveCount(1);
  few[id('colour-tee', 'M / Black')] = 50; await s.again(); await locked(page); await expect(lines(page)).toHaveCount(2); await nothing(page, s); await page.evaluate(() => { location.hash = '#colour-tee'; }); await expect(sheet(page)).toHaveAttribute('open', ''); await add(page, 'M'); await openToteFromSheet(page); await locked(page); await expect(lines(page).locator('output')).toHaveText(['2', '1']); await nothing(page, s);
  await lines(page).first().locator('[data-step="-1"]').click(); await expect(lines(page).locator('output')).toHaveText(['1', '1']); await locked(page); await goOn(page); await bought(page, s, { [M]: 1, [XL]: 1 });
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

test('a tote that another window empties at this very moment leads to no empty checkout', async ({ page }) => {
  const s = await withTee(page); await s.again(); await pay(page).focus(); const asked = s.asked.length; // The other window has written, its message is still on the way.
  await page.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('storePiece:')).forEach(k => localStorage.removeItem(k)); document.querySelector('#store-checkout').click(); });
  await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(bag(page).locator('.bag-browse')).toBeFocused(); await page.waitForTimeout(400); expect(s.checkouts).toBe(0); expect(s.asked.slice(asked)).not.toContain('cartCreate');
});

test('a confirmation that is held while the sizes change places confirms nothing', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 50); await s.again(); await locked(page); await down(page, told(page).locator('button'));
  s.facts(v => ({ ...v, selectedOptions: v.selectedOptions.map((o, i, all) => ({ ...o, value: all[1 - i].value })).reverse() })); const before = s.asked.length; await page.evaluate(() => document.querySelector('#store-again').click()); await expect.poll(() => s.asked.length).toBeGreaterThan(before); await page.waitForTimeout(500);
  await expect(lines(page).locator('.bag-name small'), 'the same words in other places: now he can see it').toHaveText('Color: M, Size: Black'); await page.mouse.up(); await page.waitForTimeout(300); await locked(page); await nothing(page, s);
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

test('what an older version of the store writes in another window comes in, takes nothing out and confirms nothing', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 52); await s.again(); await locked(page); const other = await page.context().newPage(), both = ['M, Black', 'XL, White']; await other.goto('/robots.txt');
  await other.evaluate(white => { localStorage.setItem('storeTote', JSON.stringify([{ id: white, handle: 'colour-tee', name: 'Colour Tee', size: 'XL, White', price: 52, currency: 'USD', quantity: 1 }])); localStorage.setItem('cartId', 'gid://shopify/Cart/5'); localStorage.removeItem('storeToteWaits'); }, id('colour-tee', 'XL / White'));
  await expect(lines(page)).toHaveCount(2); await locked(page); expect((await lines(page).locator('small').allTextContents()).sort()).toEqual(both); await nothing(page, s); await s.again(); await locked(page); expect((await lines(page).locator('small').allTextContents()).sort()).toEqual(both); await goOn(page); await bought(page, s, { [M]: 1, 'colour-tee/XL / White': 1 });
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

for (const [when, hours, left] of [['an hour before a week is over', 7 * 24 - 1, 0], ['an hour after', 7 * 24 + 1, 1]]) test(`an order that is paid takes out its pieces for seven days: ${when}`, async ({ page }) => {
  const s = await withTee(page), [{ at }] = await pieces(page); await page.evaluate(([at, hours]) => localStorage.setItem('storeOrder:gid://shopify/Cart/50', JSON.stringify({ at: Date.now() - hours * 36e5, pieces: [at] })), [at, hours]); await s.again(); await expect(lines(page)).toHaveCount(left); expect((await pieces(page)).length).toBe(left);
});

test('a cart that only grew old empties nothing, and an order of the version before does', async ({ page }) => {
  const s = await withTee(page), [{ at }] = await pieces(page); await page.evaluate(at => localStorage.setItem('storeOrder:gid://shopify/Cart/50', JSON.stringify({ at: Date.now() - 9 * 864e5, pieces: [at] })), at); await s.again(); await expect(lines(page)).toHaveCount(1); await locked(page); await confirm(page); await free(page); // It may have been paid, nobody knows any more.
  expect(await page.evaluate(() => localStorage.getItem('storeOrder:gid://shopify/Cart/50')), 'forgotten after a week').toBeNull(); await older(page, { storeCheckout: 'gid://shopify/Cart/51?key=old' }); await s.again(); await free(page); await expect(lines(page)).toHaveCount(1); // It had given that checkout up and gone on with another cart.
  await older(page, { cartId: 'gid://shopify/Cart/51?key=old', storeCheckout: 'gid://shopify/Cart/51?key=old' }); await s.again(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await pieces(page)).toEqual([]);
});

/* ---- Every piece by itself ---- */
const sum = page => bag(page).locator('.bag-sum strong');
test('who paid and comes back after eight days is asked before the same piece is sold again', async ({ page }) => {
  const s = await withTee(page); await openToteFromSheet(page); await pay(page).click(); await bought(page, s, { [M]: 1 }); s.carts.clear(); await page.addInitScript(() => { const now = Date.now; Date.now = () => now() + 8 * 864e5; });
  await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(2); await locked(page); await finger(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(1); await page.reload(); await ready(page); await locked(page);
  await lines(page).first().locator('.quiet').click(); await expect(lines(page)).toHaveCount(1); await expect.poll(async () => (await told(page).count()) === 0 || (await confirm(page), false)).toBe(true); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/2/); expect(s.bought()).toEqual({ [XL]: 1 });
});

test('a second piece chosen at another price keeps its own price in mind', async ({ page }) => {
  const s = await withTee(page); s.price('M / Black', 40); const other = await window2(page); await add(other, 'M'); await openToteFromSheet(other); await locked(other); await expect(sum(other)).toHaveText('$80'); await nothing(other, s);
  s.price('M / Black', 48); await s.again(); await locked(page); await expect(sum(page)).toHaveText('$96'); await nothing(page, s); // The first price is back, but the second piece was chosen at another one.
  await confirm(other); await expect(sum(other), 'after his look the shop is asked at once').toHaveText('$96'); await locked(other); await nothing(other, s); expect(s.checkouts).toBe(0); await s.again(); await goOn(page); await bought(page, s, { [M]: 2 });
});

test('a choice made on an old sheet is not counted as the one that has taken its place', async ({ page }) => {
  const s = await withTee(page), key = id('colour-tee', 'M / Black'); s.facts(v => (v.id === key ? { ...v, selectedOptions: [{ name: 'Size', value: 'M' }, { name: 'Color', value: 'White' }] } : v)); const old = await window2(page); s.catalog = s.review = null; // The same address in the shop, first white, then black.
  await add(old, 'M', 'White'); await s.again(); await locked(page); await expect(lines(page).locator('small')).toHaveText('M, Black'); await expect(lines(page).locator('output')).toHaveText('2'); await nothing(page, s);
  await openToteFromSheet(old); await locked(old); await expect(lines(old).locator('small')).toHaveText('M, White'); await confirm(old); await expect(lines(old).locator('small'), 'after his look the shop is asked at once').toHaveText('M, Black'); await locked(old); expect(s.checkouts).toBe(0); await goOn(old); await expect.poll(() => s.checkouts).toBe(1);
});

for (const where of ['loading', 'hold']) test(`an order that is paid while the ${where === 'loading' ? 'catalog' : 'cart'} is asked for is not bought again`, async ({ page }) => {
  const s = await withTee(page), other = await window2(page, '/store#bag'); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); await s.again(); await free(page); await pay(page).focus(); let go; [s[where], go] = wait(); const before = s.asked.length;
  await page.keyboard.press('Enter'); await expect.poll(() => s.asked.slice(before).includes(where === 'loading' ? 'catalog' : 'cartCreate')).toBe(true); s.carts.delete('gid://shopify/Cart/1'); go(); s[where] = null;
  await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(bag(page).locator('.bag-browse')).toBeFocused(); await expect(bag(page).locator('.bag-trouble')).toBeEmpty(); await page.waitForTimeout(300); expect(s.checkouts).toBe(1);
  await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await openToteFromSheet(page); await pay(page).click(); await expect.poll(() => s.checkouts).toBe(2); expect(s.bought()).toEqual({ [XL]: 1 });
});

test('of two checkouts that are open at once each takes out its own pieces and no others', async ({ page }) => {
  const s = await withTee(page), one = await window2(page, '/store#bag'), two = await window2(page); await pay(one).click(); await expect(one).toHaveURL(/\/cart\/c\/1/);
  await add(two, 'XL'); await openToteFromSheet(two); await pay(two).click(); await expect(two).toHaveURL(/\/cart\/c\/2/); expect(s.bought()).toEqual({ [M]: 1, [XL]: 1 }); await add(page, 'S'); await add(page, 'M');
  s.carts.delete('gid://shopify/Cart/1'); await s.again(); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1, 'colour-tee/S / Black': 1 }); // The first M is paid, the second was chosen since.
  s.carts.delete('gid://shopify/Cart/2'); await s.again(); await expect.poll(s.cart).toEqual({ [M]: 1, 'colour-tee/S / Black': 1 }); await free(page); await pay(page).click(); await expect.poll(() => s.checkouts).toBe(3); expect(s.bought()).toEqual({ [M]: 1, 'colour-tee/S / Black': 1 });
});

test('an order of the version before takes out what was in the tote then, and nothing chosen since', async ({ page }) => {
  const s = await withTee(page); s.carts.set('gid://shopify/Cart/51', { id: 'gid://shopify/Cart/51', lines: [] }); await older(page, { cartId: 'gid://shopify/Cart/51?key=old', storeCheckout: 'gid://shopify/Cart/51?key=old' }); await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1 });
  s.carts.clear(); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(1); await expect(lines(page).locator('small')).toHaveText('XL, Black'); await pay(page).click(); await bought(page, s, { [XL]: 1 });
});

test('a piece that was paid does not come back with Undo', async ({ page }) => {
  const s = await withTee(page), other = await window2(page, '/store#bag'); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); await add(page, 'XL'); await openToteFromSheet(page); await lines(page).first().locator('.quiet').click(); await expect(lines(page)).toHaveCount(1);
  s.carts.clear(); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await expect.poll(() => page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.startsWith('storeOrder:'))[1]).paid)).toBe(1);
  await bag(page).locator('.bag-out button').click(); await expect(bag(page).locator('.bag-out')).toHaveCount(0); await expect(lines(page)).toHaveCount(1); await expect(lines(page).locator('small')).toHaveText('XL, Black'); await expect(pay(page)).toBeFocused(); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/2/); expect(s.bought()).toEqual({ [XL]: 1 });
});

for (const [minutes, asks] of [[5, false], [20, true]]) test(`an Undo over the end of the week, ${minutes} minutes later, does not bring back what was paid`, async ({ page }) => {
  const s = await withTee(page), other = await window2(page, '/store#bag'), later = ms => page.evaluate(ms => { const now = Date.now; Date.now = () => now() + ms; }, ms); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); await add(page, 'XL'); await openToteFromSheet(page);
  await later(7 * 864e5 - 6e5); s.down = true; await lines(page).first().locator('.quiet').click(); await expect(lines(page)).toHaveCount(1); s.down = false; s.carts.clear(); await later(minutes * 6e4); await bag(page).locator('.bag-out button').click(); await expect(lines(page)).toHaveCount(2);
  if (asks) { await locked(page); await finger(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(1); return; }
  await free(page); await pay(page).click(); await expect(lines(page)).toHaveCount(1); await expect(lines(page).locator('small')).toHaveText('XL, Black'); expect(s.checkouts).toBe(1);
});

test('an Undo does not ask because of a checkout in which the piece never lay', async ({ page }) => {
  const s = await withTee(page), other = await window2(page, '/store#bag'), later = ms => page.evaluate(ms => { const now = Date.now; Date.now = () => now() + ms; }, ms); await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); await add(page, 'XL'); await openToteFromSheet(page); await lines(page).first().locator('.quiet').click(); await expect(lines(page)).toHaveCount(1);
  await later(7 * 864e5 - 6e5); s.down = true; await lines(page).locator('.quiet').click(); await expect(lines(page)).toHaveCount(0); s.down = false; await later(20 * 6e4); await bag(page).locator('.bag-out button').click(); await expect(lines(page).locator('small')).toHaveText('XL, Black'); await free(page); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/2/); expect(s.bought()).toEqual({ [XL]: 1 });
});

test('an Undo that is pressed days later asks: what was paid is forgotten by then', async ({ page }) => {
  const s = await withTee(page), other = await window2(page, '/store#bag'), orders = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('storeOrder:')).map(([, v]) => JSON.parse(v).paid)), back = () => page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await pay(other).click(); await expect(other).toHaveURL(/\/cart\/c\/1/); await add(page, 'XL'); await openToteFromSheet(page); await lines(page).first().locator('.quiet').click(); await expect(lines(page)).toHaveCount(1); s.carts.clear(); await back(); await expect.poll(orders).toEqual([1]);
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 8 * 864e5; }); await back(); await expect.poll(orders).toEqual([]); await bag(page).locator('.bag-out button').click(); await locked(page); await expect(lines(page)).toHaveCount(2); await finger(page); await page.waitForTimeout(250); expect(s.checkouts).toBe(1);
});

test('presses at the same moment in three windows are all kept', async ({ page }) => {
  const s = await withTee(page), all = [page, await window2(page), await window2(page)], sizes = [['XL', 'Black'], ['S', 'Black'], ['XL', 'Black']];
  for (const [i, p] of all.entries()) for (const what of sizes[i]) await sheet(p).locator('.pick label', { hasText: new RegExp(`^${what}$`) }).click();
  for (let round = 0; round < 6; round++) { const at = Date.now() + 250; await Promise.all(all.map(p => p.evaluate(at => new Promise(done => { setTimeout(() => { document.querySelector('#store-piece .buy-add').click(); done(); }, at - Date.now()); }), at))); }
  await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 12, 'colour-tee/S / Black': 6 }); await openToteFromSheet(page); await expect.poll(async () => (await bag(page).locator('output').allTextContents()).sort()).toEqual(['1', '12', '6']);
});

/* ---- By chance ---- */
test('six hundred stories by chance: only what he saw is ordered, nothing he paid is ordered again, nothing he chose gets lost', async ({}, info) => {
  only(info, 'laptop'); const { story } = require('./helpers/tote-world'), worlds = { 'three windows': {}, 'windows that hear late': { late: true }, 'a tote of the version before': { old: true }, 'an old one, heard late': { old: true, late: true }, 'little room': { room: 3400 }, 'less room': { room: 2200 }, 'an old one with little room': { room: 1700, old: true }, 'hardly any room': { room: 800 } };
  for (const [name, options] of Object.entries(worlds)) for (let seed = 1; seed <= 75; seed++) expect(story(seed, options).faults, `${name}, story ${seed}`).toEqual([]);
});

test('two hundred stories with one more window that still has the version before', async ({}, info) => {
  only(info, 'laptop'); const { story } = require('./helpers/tote-world'), worlds = { 'he waits for the shop': {}, 'everything at once': { wild: true }, 'heard late': { wild: true, late: true }, 'little room': { wild: true, room: 4200 } };
  let short = 0; // A known limit: he chooses anew in the old window what he had paid while no new window was open. Then one piece may be missing, and is chosen again. Never one too many, and never one sold twice.
  for (const [name, options] of Object.entries(worlds)) for (let seed = 1; seed <= 50; seed++) expect(story(seed, { before: true, ...options }).faults.filter(f => { const [, n, , low] = f.match(/^(\d+) of (\d) in the tote, he wants (\d+)/) || [], less = Number(n) < Number(low); short += less; return !less; }), `${name}, story ${seed}`).toEqual([]);
  expect(short).toBeLessThanOrEqual(2);
});

test('two windows that take over the old tote together do not double it', async ({ page }) => {
  const s = await withTee(page), other = await page.context().newPage(); await add(page, 'M'); await other.goto('/robots.txt'); await older(page); await Promise.all([page.goto('/store'), other.goto('/store')]); await ready(page); await ready(other); await expect.poll(s.cart).toEqual({ [M]: 2 });
});

/* ---- The memory ---- */
test('what the version before writes after the tote was emptied here comes in, and asks', async ({ page }) => {
  const s = await withTee(page); await s.again(); const [{ at, ...p }] = await pieces(page); await lines(page).locator('.quiet').click(); await expect.poll(s.cart).toEqual({}); await s.again(); await expect(bag(page).locator('.bag-empty')).toBeVisible();
  await page.evaluate(p => localStorage.setItem('storeTote', JSON.stringify([{ ...p, quantity: 1 }])), p); await s.again(); await expect(lines(page)).toHaveCount(1); await locked(page); await nothing(page, s); await s.again(); await expect(lines(page)).toHaveCount(1); await goOn(page); await bought(page, s, { [M]: 1 });
});

test('a page that comes back from the memory of the browser looks again', async ({ page }) => {
  const s = await withTee(page); await s.again(); await free(page); const back = f => page.evaluate(`(${f})(Object.keys(localStorage).find(k => k.startsWith('storePiece:'))); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))`); // No event tells a window of what is written in it.
  await back("k => localStorage.setItem('storePiece:z', localStorage.getItem(k))"); await expect(lines(page).locator('output')).toHaveText('2'); await locked(page); await confirm(page); await free(page);
  s.carts.set('gid://shopify/Cart/70', { id: 'gid://shopify/Cart/70', lines: [] }); await back("k => localStorage.setItem('storeOrder:gid://shopify/Cart/70', JSON.stringify({ at: Date.now(), pieces: ['storePiece:z'] }))"); await page.waitForTimeout(200); await expect(lines(page).locator('output')).toHaveText('2'); s.carts.clear(); await back('() => 0'); await expect(lines(page).locator('output')).toHaveText('1');
});

/* One good piece beside something spoiled. */
async function beside(page, all) {
  const s = await withTee(page), [{ at, ...p }] = await pieces(page), good = { ...p, id: p.id.replace('M /', 'XL /'), size: 'XL, Black', picks: { Size: 'XL', Color: 'Black' }, price: 52, sku: p.sku.replace('M /', 'XL /') };
  for (const [why, what, n = 1] of all(p, good)) {
    await page.evaluate(all => { localStorage.clear(); Object.entries(all).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))); }, what);
    await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await expect(bag(page).locator(n ? '.bag-line .frame img' : '.bag-empty'), why).toBeVisible(); await expect(lines(page), why).toHaveCount(n); if (n) { await expect(lines(page).locator('small')).toHaveText('XL, Black'); await free(page); }
  }
  return s;
}
const NEWER = { storeTote2: '1', storeTote: '[]' };
test('a spoiled piece in the memory takes no other piece with it', async ({ page }) => {
  const s = await beside(page, (p, good) => [{ ...p, size: 20, picks: undefined }, { ...p, price: '48' }, { ...p, price: null }, { ...p, name: undefined }, { ...p, handle: 7 }, { ...p, sku: 5 }, { ...p, picks: { Size: 5 } }, null, 7, '"x"', [], {}, '[[', ''].map(bad => [JSON.stringify(bad), { ...NEWER, 'storePiece:a': bad, 'storePiece:b': good }]));
  await pay(page).click(); await bought(page, s, { [XL]: 1 });
});
test('a spoiled tote of the version before opens the store', async ({ page }) => {
  await beside(page, (p, good) => [...[1.5, 0, -1, '2', null].map(quantity => [`${quantity} pieces`, { storeTote: [{ ...p, quantity }, { ...good, quantity: 1 }] }]), ...['{}', '7', '"x"', '[[', 'null', '{"id":5}'].map(bad => [bad, { storeTote: bad, storeCheckout: bad }, 0])]);
});
test('a spoiled order in the memory keeps nobody from buying', async ({ page }) => {
  const s = await beside(page, (p, good) => ['null', '7', '{}', '[[', '{"at":1e99,"pieces":7}', '{"at":1900000000000,"pieces":["storeTote2"]}', '{"at":1900000000000,"pieces":[null],"paid":1}'].map(bad => [bad, { ...NEWER, 'storePiece:b': good, 'storeOrder:gid://shopify/Cart/9': bad, 'storeOrder:x': bad }]));
  expect(await page.evaluate(() => localStorage.getItem('storeTote2'))).toBe('1'); await pay(page).click(); await bought(page, s, { [XL]: 1 });
});

test('a full memory loses nothing in this window and never mixes two totes', async ({ page }) => {
  const s = await withTee(page); await fill(page);
  for (const size of ['XL', 'S']) await add(page, size); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(3); await free(page); expect(await s.cart()).toEqual({ [M]: 1 });
  s.price('M / Black', 148); await s.again(); await expect(lines(page)).toHaveCount(1); await locked(page); await nothing(page, s); await confirm(page); await free(page); // One letter longer: no room for the confirmation.
  await s.again(); await locked(page); await goOn(page); await bought(page, s, { [M]: 1 });
});

for (const free of [0, 500, 1300]) test(`an old tote stays where it is until the new one has room, ${free} letters are free`, async ({ page }) => {
  const s = await withTee(page); await add(page, 'XL'); await add(page, 'S'); await older(page); await fill(page, true, free);
  let go; [s.loading, go] = wait(); await page.goto('about:blank'); await page.goto('/store#bag'); await expect(lines(page)).toHaveCount(3); await page.goto('about:blank'); go(); s.loading = null; // He leaves before the shop has said a word.
  for (let i = 1; i < 3; i++) { await s.again(); await expect(lines(page).locator('output')).toHaveText([free > 800 ? String(i) : '1', '1', '1']); await unlocked(page); await bag(page).locator('[data-step="1"]').first().click(); await expect(lines(page).locator('output').first()).toHaveText(free > 800 ? String(i + 1) : '2'); } // Where the three pieces fit, the new tote keeps what he does; else only this window does.
  await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/1/); expect(s.bought()).toEqual({ [M]: free > 800 ? 3 : 2, [XL]: 1, 'colour-tee/S / Black': 1 });
  s.carts.clear(); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(400); if (await lines(page).count()) { await locked(page); await finger(page); await page.waitForTimeout(250); } expect(s.checkouts, 'nothing of it twice').toBe(1);
});

test('in a full memory the pieces count more than the number in the menu', async ({ page }) => {
  const s = await withTee(page); await add(page, 'XL'); await fill(page, true); await add(page, 'S'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1, 'colour-tee/S / Black': 1 });
});

for (const copy of [true, false]) test(`a full memory cannot sell the same piece twice${copy ? '' : ', even when nothing in it can make room'}`, async ({ page }) => {
  const s = await withTee(page); await s.again(); await fill(page, copy); await pay(page).click(); await bought(page, s, { [M]: 1 });
  if (!copy) { await page.goto('/store#bag'); await ready(page); await locked(page); await expect(lines(page)).toHaveCount(1); await goOn(page); await expect(page).toHaveURL(/\/cart\/c\/2/); } // Not paid: it is still there, and he is asked.
  s.carts.clear(); await page.goto('/store#bag'); await ready(page); await page.waitForTimeout(400); if (copy) await expect(bag(page).locator('.bag-empty')).toBeVisible(); else if (await lines(page).count()) { await locked(page); await finger(page); await page.waitForTimeout(300); expect(s.checkouts).toBe(2); }
});

test('a browser that keeps nothing still buys what lies there', async ({ page }) => {
  await page.addInitScript(() => { for (const n of ['getItem', 'setItem', 'removeItem']) Storage.prototype[n] = () => { throw new DOMException('denied', 'SecurityError'); }; });
  const s = await shop(page, { rows: [TEE, ...CATALOG] }); await visit(page, '/store#colour-tee'); await ready(page); for (const size of ['M', 'XL']) await add(page, size); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(2); await bag(page).locator('[data-step="1"]').first().click(); await free(page); await pay(page).click(); await bought(page, s, { [M]: 2, [XL]: 1 });
});

/* ---- What is said, and where the focus goes ---- */
test('a confirmation counts once, a press without finger or key counts too, and a warning is said once', async ({ page }) => {
  const s = await withTee(page); await s.again(); await page.evaluate(() => { window.said = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => window.said.push(n.textContent.trim())))).observe(document.querySelector('#store-bag .bag-trouble'), { childList: true }); });
  s.price('M / Black', 52); const voice = el => el.evaluate(b => b.click()); await voice(pay(page)); await locked(page); expect(await page.evaluate(() => window.said)).toHaveLength(1); await page.waitForTimeout(550);
  await told(page).locator('button').click(); await voice(pay(page)); await bought(page, s, { [M]: 1 }); // As a screen reader presses, right after a finger.
});

for (const how of ['the catalog', 'the cart']) test(`when ${how} says that the last piece is gone, the keyboard stands at the question, and then at the way back`, async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 568 }); const closed = [], s = await withTee(page, { closed }); await s.again(); await pay(page).focus(); if (how === 'the catalog') closed.push(id('colour-tee', 'M / Black')); else s.review = c => { c.lines.nodes = []; return c; };
  await page.keyboard.press('Enter'); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(told(page).locator('button')).toBeFocused(); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); expect(s.checkouts).toBe(0);
  await expect.poll(() => told(page).evaluate(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; })).toBe(true); await page.waitForTimeout(550); await page.keyboard.press('Enter'); await expect(told(page)).toHaveCount(0); await expect(bag(page).locator('.bag-browse')).toBeFocused(); expect(await pieces(page)).toEqual([]);
});

test('two currencies are never added up', async ({ page }) => {
  const s = await withTee(page); await add(page, 'XL'); await s.again(); await expect(sum(page)).toHaveText('$100'); s.review = c => { c.lines.nodes[0].merchandise = { ...c.lines.nodes[0].merchandise, price: { amount: '48.0', currencyCode: 'CAD' } }; return c; }; await finger(page); await locked(page); await expect(sum(page)).toHaveText(''); await expect(lines(page).locator('.bag-price')).toHaveText(['CA$48', '$52']); expect(s.checkouts).toBe(0);
});

test('only the shop is said to have taken something away', async ({ page }) => {
  const closed = [], s = await withTee(page, { closed }); await add(page, 'XL'); await s.again(); const gone = size => say('trouble.gone', { name: `Colour Tee, ${size}, Black` });
  await lines(page).first().locator('.quiet').click(); await expect(bag(page).locator('.bag-trouble')).toBeEmpty(); await bag(page).locator('.bag-out button').click();
  closed.push(id('colour-tee', 'XL / Black')); await finger(page); await expect(told(page)).toContainText(gone('XL')); await expect(told(page)).not.toContainText(gone('M')); await expect(lines(page)).toHaveCount(1); expect(s.checkouts).toBe(0);
  await lines(page).locator('.quiet').click(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await expect(told(page).locator('span')).toHaveText(gone('XL'));
  await page.keyboard.press('Escape'); await expect(bag(page)).not.toHaveAttribute('open', ''); await openTote(page); await expect(told(page).locator('span'), 'closing is no answer').toHaveText(gone('XL')); await confirm(page); await expect(bag(page).locator('.bag-trouble'), 'told until he has said yes').toBeEmpty(); expect(await s.cart()).toEqual({});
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

for (const zoom of [100, 200]) for (const calm of [false, true]) for (const what of ['price', 'last piece']) test(`a lock that comes with the press is seen at once and stays in sight: ${what}, letters of ${zoom} percent${calm ? ', without motion' : ''}`, async ({ page }, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 568 }); if (calm) await page.emulateMedia({ reducedMotion: 'reduce' }); const few = {}, s = await withTee(page, { few }); await s.again(); if (zoom > 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important; }` });
  await pay(page).focus(); if (what === 'price') s.price('M / Black', 52); else few[id('colour-tee', 'M / Black')] = 0; await page.keyboard.press('Enter'); await expect(told(page).locator('button')).toBeFocused();
  for (const wait of [200, 1200]) { await page.waitForTimeout(wait); expect(await told(page).locator('button').evaluate(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), `after ${wait} ms`).toBe(true); } expect(s.checkouts).toBe(0);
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
  await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await out()).toEqual([]); await page.goto('about:blank'); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'S'); await page.evaluate(() => { const at = Object.keys(localStorage).find(k => k.startsWith('storePiece:')), p = { ...JSON.parse(localStorage.getItem(at)), price: 47 }; for (let n = 100; n < 199; n++) localStorage.setItem('storePiece:' + n, JSON.stringify(p)); localStorage.removeItem(at); });
  await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await large(); await locked(page); await expect(bag(page).locator('.bag-sum strong')).toHaveText('$4,752'); await expect(lines(page).locator('.frame small')).toBeVisible(); expect(await out()).toEqual([]);
  expect(await bag(page).evaluate(b => { const box = e => e.getBoundingClientRect(), small = b.querySelector('.bag-line .frame small'), f = box(small.parentNode), text = document.createRange(); text.selectNodeContents(small); const t = text.getBoundingClientRect(), [word, sum] = b.querySelector('.bag-sum').children, w = document.createRange(); w.selectNodeContents(word); const r = w.getBoundingClientRect(), q = box(sum); return { photo: t.left >= f.left - 1 && t.right <= f.right + 1, sum: q.left >= r.right || q.top >= r.bottom - 1 }; })).toEqual({ photo: true, sum: true }); expect(s.checkouts).toBe(0);
});

test('the photograph comes with the catalog, and the number in the menu follows', async ({ page }) => {
  const s = await withTee(page), [held, go] = wait(); s.loading = held; await page.goto('about:blank'); await page.goto('/store#bag'); await expect(lines(page).locator('small').first()).toHaveText('M, Black'); go(); s.loading = null; await ready(page); await expect(lines(page).locator('.frame img')).toHaveAttribute('src', /tone_black/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote')).reduce((n, i) => n + (i.id && i.quantity > 0 ? i.quantity : 0), 0)), 'as nav.js counts on every page').toBe(1);
});

/* ---- A window that still has the version before ---- */
const paidAt = (s, n) => s.carts.delete(`gid://shopify/Cart/${n}`), names = page => lines(page).locator('small');
const rests = async (...pages) => { await pages[0].waitForTimeout(700); await Promise.all(pages.map(p => p.evaluate(() => { window.heard = 0; addEventListener('storage', () => { window.heard++; }); }))); await pages[0].waitForTimeout(900); for (const p of pages) expect(await p.evaluate(() => window.heard), 'the windows answer each other for ever').toBe(0); };
async function both(page, first = 'M') { // He had the store open, chose a tee, and then opens it anew in another window.
  const s = await shop(page.context(), { rows: [TEE, ...CATALOG] }), old = await windowBefore(page, s);
  await add(old, first); await expect(old.locator('[data-tote] .tote-count').first()).toHaveText('1'); await old.waitForTimeout(300);
  await visit(page, '/store#bag'); await ready(page); await expect(names(page)).toHaveText([`${first}, Black`]); await free(page);
  return [s, old];
}

test('a window with the version before sells what it shows, also when the tote was changed here', async ({ page }) => {
  const [s, old] = await both(page);
  await lines(page).locator('.quiet').click(); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [XL]: 1 });
  await old.evaluate(() => { location.hash = 'bag'; }); await expect(names(old)).toHaveText(['XL, Black']); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [XL]: 1 });
});

for (const returns of [false, true]) test(`what was paid here is not sold once more by the version before${returns ? ', when he has come back here' : ', though he has not come back here'}`, async ({ page }) => {
  const [s, old] = await both(page); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 }); paidAt(s, s.last);
  if (returns) { await page.goto('/store#bag'); await ready(page); await expect(lines(page)).toHaveCount(0); }
  await old.evaluate(() => { location.hash = 'bag'; }); await old.waitForTimeout(300); if (!returns) await pay(old).click(); await old.waitForTimeout(700); await expect(lines(old)).toHaveCount(0); expect(s.checkouts).toBe(1);
  if (returns) { await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await expect(names(old)).toHaveText(['XL, Black']); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought(), 'and what he chooses afterwards is there').toEqual({ [XL]: 1 }); }
});

test('the older page can remove the last unpaid item just after it finishes checkout', async ({ page }) => {
  const [s, old] = await both(page);
  await old.evaluate(() => { location.hash = 'bag'; });
  await expect(names(old)).toHaveText(['M, Black']);
  await pay(old).click();
  await expect(old).toHaveURL(/\/cart\/c\//);
  expect(s.bought()).toEqual({ [M]: 1 });

  await page.evaluate(() => { location.hash = 'colour-tee'; });
  await add(page, 'XL');
  paidAt(s, s.last);
  await old.goto('/store#bag');
  await ready(old);
  await expect(names(old)).toHaveText(['XL, Black']);
  await lines(old).locator('.quiet').click();
  await expect(lines(old)).toHaveCount(0);

  await page.evaluate(() => { location.hash = 'bag'; });
  await expect(names(page)).toHaveText(['XL, Black']);
  await locked(page);
  await rests(page, old);
  await expect(lines(old)).toHaveCount(0);
  await locked(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('storeTote') || '[]'))).toEqual([]);
  expect(s.checkouts).toBe(1);
});

const recordedPayments = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith('storeOrder:')).map(([, value]) => !!JSON.parse(value).paid));

async function duringPaymentCheck(page, act) {
  // The shop has already answered the old tab. Delay only the new tab's payment check.
  const [held, release] = wait();
  let checking = false;
  await page.route(`${SHOP}/api/**`, async route => {
    if (route.request().postDataJSON().query.startsWith('query StoreCart(')) {
      checking = true;
      await held;
    }
    await route.fallback();
  });
  try {
    await page.goto('/store#colour-tee');
    await ready(page);
    await expect.poll(() => checking).toBe(true);
    await act();
  } finally {
    release();
  }
  await expect.poll(() => recordedPayments(page)).toEqual([true]);
}

test('an old tab can increase the same size again while an earlier checkout settles', async ({ page }) => {
  const [s, old] = await both(page);
  await old.evaluate(() => { location.hash = 'bag'; });
  await expect(names(old)).toHaveText(['M, Black']);
  await pay(old).click();
  await expect(old).toHaveURL(/\/cart\/c\//);
  expect(s.bought()).toEqual({ [M]: 1 });

  await expect.poll(() => recordedPayments(page)).toEqual([false]);
  await page.goto('about:blank');
  expect(paidAt(s, s.last)).toBe(true);
  await old.goto('/store#bag');
  await ready(old);
  await expect(lines(old)).toHaveCount(0);
  await expect.poll(() => old.evaluate(() => localStorage.getItem('storeCheckout'))).toBeNull();

  await duringPaymentCheck(page, async () => {
    await add(page, 'M');
    await expect(lines(old).locator('output')).toHaveText('1');
    await lines(old).locator('[data-step="1"]').click();
    await expect(lines(old).locator('output')).toHaveText('2');
    await page.evaluate(() => { location.hash = 'bag'; });
    await expect.poll(() => pieces(page), 'two new shirts and one awaiting payment').toHaveLength(3);
    await locked(page);
  });
  await expect(lines(page).locator('output')).toHaveText('2');
  await locked(page);
  await page.reload();
  await ready(page);
  await expect(lines(page).locator('output')).toHaveText('2');
  await locked(page);
  expect(s.checkouts).toBe(1);
  await confirm(page);
  await free(page);
  await pay(page).click();
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.bought()).toEqual({ [M]: 2 });
  expect(s.checkouts).toBe(2);
});

for (const timing of ['before settlement', 'after settlement', 'after a decrement']) test(
  `Undo in an older tab cannot sell a paid size over a new choice without review ${timing}`, async ({ page }) => {
  const s = await shop(page.context(), { rows: [TEE, ...CATALOG] });
  const old = await windowBefore(page, s, '/store#bag');
  await visit(page, '/store#colour-tee');
  await ready(page);
  await add(page, 'S');
  await add(page, 'M');
  await page.evaluate(() => { location.hash = 'bag'; });
  await expect(names(page)).toHaveText(['S, Black', 'M, Black']);
  await lines(page).last().locator('[data-step="1"]').click();
  await expect(lines(old).locator('output')).toHaveText(['1', '2']);
  await pay(page).click();
  await expect(page).toHaveURL(/\/cart\/c\//);
  expect(s.bought()).toEqual({ 'colour-tee/S / Black': 1, [M]: 2 });
  expect(paidAt(s, s.last)).toBe(true);

  // The old tab learns that checkout finished while it removes the second row.
  await lines(old).last().locator('.quiet').click();
  await expect(lines(old)).toHaveCount(0);
  const undo = bag(old).locator('.bag-out button');
  await expect(undo).toBeVisible();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('storeTote') || '[]')
    .map(i => [i.id.startsWith('!'), i.quantity]));
  const restore = async () => {
    await undo.click();
    await page.evaluate(() => { location.hash = 'bag'; });
    await expect.poll(saved).toEqual([[true, 2]]);
  };
  await duringPaymentCheck(page, async () => {
    await add(page, 'M');
    await expect(lines(old).locator('output')).toHaveText('1');
    if (timing === 'after a decrement') {
      await add(page, 'M');
      await expect(lines(old).locator('output')).toHaveText('2');
      await lines(old).locator('[data-step="-1"]').click();
      await expect(lines(old).locator('output')).toHaveText('1');
      // The second piece should already be hidden, ready for Undo to reuse.
      await expect.poll(async () => (await pieces(page)).filter(i => i.ask === 2)).toHaveLength(4);
    }
    if (timing !== 'after settlement') await restore();
  });
  if (timing === 'after settlement') await restore();

  await page.reload();
  await ready(page);
  await expect(lines(page).locator('output')).toHaveText('2');
  await locked(page);
  await expect.poll(saved).toEqual([[true, 2]]);
  await pay(old).click();
  await expect(pay(old)).not.toHaveClass(/is-done/);
  await expect(bag(old).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']);
  expect(s.checkouts).toBe(1);
  await confirm(page);
  await free(page);
  await expect.poll(saved).toEqual([[false, 2]]);
});

test('what was paid in the version before leaves this window too as soon as it is noticed there, without a question', async ({ page }) => {
  const [s, old] = await both(page); await page.goto('/store#colour-tee'); await ready(page); await add(page, 'S'); await expect(old.locator('[data-tote] .tote-count').first()).toHaveText('2'); await page.evaluate(() => { location.hash = 'bag'; }); await expect(names(page)).toHaveText(['M, Black', 'S, Black']);
  await old.evaluate(() => { location.hash = 'bag'; }); await lines(old).last().locator('.quiet').click(); await old.waitForTimeout(400); await confirm(page); await old.goto('/store#bag'); await ready(old); await expect(names(old)).toHaveText(['M, Black', 'S, Black']); // He keeps both.
  await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1, 'colour-tee/S / Black': 1 }); await page.evaluate(() => { location.hash = 'colour-tee'; }); await add(page, 'XL'); paidAt(s, s.last); await old.goto('/store#bag'); await ready(old);
  await expect.poll(s.cart).toEqual({ [XL]: 1 }); await page.evaluate(() => { location.hash = 'bag'; }); await expect(names(page)).toHaveText(['XL, Black']); await free(page); await expect(names(old)).toHaveText(['XL, Black']); await rests(page, old);
});

test('what was bought in the version before while this store was closed is not sold again without a question', async ({ page }) => {
  const [s, old] = await both(page); await page.goto('about:blank'); await old.evaluate(() => { location.hash = 'bag'; }); await expect(pay(old)).toBeInViewport({ ratio: 1 }); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 }); paidAt(s, s.last);
  await old.goto('/store#bag'); await ready(old); await expect(lines(old)).toHaveCount(0); await expect.poll(() => old.evaluate(() => [localStorage.getItem('cartId'), localStorage.getItem('storeCheckout')])).toEqual([null, null]); // It has noticed, and has cleared every trace away.
  await page.goto('/store#bag'); await ready(page); await expect(names(page)).toHaveText(['M, Black']); await locked(page); await expect(pay(page)).toBeInViewport({ ratio: 1 }); await finger(page); await page.waitForTimeout(400); expect(s.checkouts).toBe(1); await expect(lines(old), 'it is not offered there either').toHaveCount(0); await page.reload(); await ready(page); await locked(page);
  await lines(page).locator('.quiet').click(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); await page.evaluate(() => { location.hash = 'colour-tee'; }); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [XL]: 1 }); await page.evaluate(() => { location.hash = 'bag'; }); await free(page); await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [XL]: 1 });
});

const sellsAgain = old => expect.poll(() => old.evaluate(() => localStorage.getItem('storeTote').includes('"!'))).toBe(false); // The shop has said it once more after his look.
test('what asks here is shown and counted in the version before, but not sold there until he has looked', async ({ page }) => {
  const [s, old] = await both(page), third = await window2(page, '/store#bag'), price = n => { s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], r[1], { ...r[2], 'M / Black': n }, ...r.slice(3)] : r)); }, comes = async () => { await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await locked(page); };
  const refuses = async n => { await expect(lines(old).locator('output')).toHaveText(String(n)); await pay(old).click(); await expect(bag(old).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']); expect(s.checkouts).toBe(0); await rests(page, old, third); };
  await old.evaluate(() => { location.hash = 'bag'; }); price(60); await comes(); await expect(lines(page).locator('.bag-price')).toHaveText('$60'); await refuses(1);
  price(48); await comes(); await refuses(1); // A sale that has ended.
  await bag(third).locator('[data-step="1"]').click(); await refuses(2); await third.evaluate(() => { location.hash = 'colour-tee'; }); await add(third, 'M'); await refuses(3); await expect(lines(page).locator('output')).toHaveText('3');
  const menu = await page.context().newPage(); await menu.goto('/history'); await expect(menu.locator('.sc-menu-tote')).toContainText('3'); await menu.close();
  await confirm(page); await free(page); await expect(lines(old).locator('.bag-price')).toHaveText('$144'); await sellsAgain(old); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 3 });
});

test('a look at an old price in one window frees nothing: the shop is asked once more first', async ({ page }) => {
  const [s, old] = await both(page), third = await window2(page, '/store#bag'); s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], r[1], { ...r[2], 'M / Black': 60 }, ...r.slice(3)] : r)); await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await locked(page);
  await old.evaluate(() => { location.hash = 'bag'; }); await locked(third); await expect(lines(third).locator('.bag-price')).toHaveText('$48'); let go; [s.loading, go] = wait(); await confirm(third); await pay(old).click(); await old.waitForTimeout(500); expect(s.checkouts, 'nobody has said it again yet').toBe(0);
  go(); s.loading = null; await locked(third); await expect(lines(third).locator('.bag-price')).toHaveText('$60'); await pay(old).click(); await old.waitForTimeout(500); expect(s.checkouts).toBe(0);
  await confirm(third); await free(third); await expect(lines(old).locator('.bag-price')).toHaveText('$60'); await sellsAgain(old); await rests(page, old, third); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 });
});

test('what is taken out and put back in the version before is there again, and can be bought there', async ({ page }) => {
  const [s, old] = await both(page); await old.evaluate(() => { location.hash = 'bag'; }); await lines(old).locator('.quiet').click(); await expect(lines(old)).toHaveCount(0); await locked(page); await rests(page, old);
  await bag(old).locator('.bag-out button').click(); await expect(lines(old)).toHaveCount(1); await rests(page, old); await expect(lines(old)).toHaveCount(1); await expect(lines(page)).toHaveCount(1); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 });
});

test('a line that waits for his look stays locked when it is taken out and put back in the version before', async ({ page }) => {
  const [s, old] = await both(page); s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], r[1], { ...r[2], 'M / Black': 60 }, ...r.slice(3)] : r)); await page.goto('about:blank'); await page.goto('/store#bag'); await ready(page); await locked(page); await old.evaluate(() => { location.hash = 'bag'; });
  await lines(old).locator('.quiet').click(); await expect(lines(old)).toHaveCount(0); await rests(page, old); await bag(old).locator('.bag-out button').click(); await expect(lines(old)).toHaveCount(1); await rests(page, old); await pay(old).click(); await old.waitForTimeout(500); expect(s.checkouts).toBe(0);
  await confirm(page); await free(page); await sellsAgain(old); await expect(lines(old).locator('.bag-price')).toHaveText('$60'); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 });
});

test('what is added in the version before to a line that asks here is not lost', async ({ page }) => {
  const [s, old] = await both(page); s.rows = s.rows.map(r => (r[0] === 'colour-tee' ? [r[0], r[1], { ...r[2], 'M / Black': 60 }, ...r.slice(3)] : r)); await page.reload(); await ready(page); await locked(page);
  await add(old, 'M'); await expect(lines(page).locator('output')).toHaveText('2'); await rests(page, old); await locked(page); await goOn(page); await bought(page, s, { [M]: 2 });
});

test('a paid piece is not sold by the version before either when its checkout is forgotten after a week', async ({ page }) => {
  const [s, old] = await both(page); await pay(page).click(); await bought(page, s, { [M]: 1 }); s.carts.clear(); await page.addInitScript(() => { const now = Date.now; Date.now = () => now() + 8 * 864e5; }); await page.goto('/store#bag'); await ready(page); await locked(page);
  await old.evaluate(() => { location.hash = 'bag'; }); await pay(old).click(); await old.waitForTimeout(700); expect(s.checkouts).toBe(1); await rests(page, old); await locked(page); await lines(page).locator('.quiet').click(); await expect(lines(old)).toHaveCount(0);
});

test('a checkout that the version before begins later is known here, and takes out just its pieces', async ({ page }) => {
  const [s, old] = await both(page); await old.evaluate(() => { location.hash = 'bag'; }); await pay(old).click(); await expect(old).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [M]: 1 });
  await page.goto('/store#colour-tee'); await ready(page); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1 }); paidAt(s, s.last);
  await page.evaluate(() => { location.hash = 'bag'; }); await expect(names(page)).toHaveText(['XL, Black']); await expect(pay(page)).toBeInViewport({ ratio: 1 }); await page.waitForTimeout(300); await finger(page); await expect.poll(async () => (await told(page).count()) || s.checkouts > 1).toBeTruthy();
  if (await told(page).count()) { await confirm(page); await pay(page).click(); } await expect(page).toHaveURL(/\/cart\/c\//); expect(s.bought()).toEqual({ [XL]: 1 });
});

test('what is added in the version before comes in here, is looked at once, and is bought once', async ({ page }) => {
  const [s, old] = await both(page); await add(old, 'XL'); await add(old, 'M');
  await expect(names(page)).toHaveText(['M, Black', 'XL, Black']); await expect(lines(page).first().locator('output')).toHaveText('2'); await locked(page); await rests(page, old);
  await expect(old.locator('[data-tote] .tote-count').first()).toHaveText('3'); await s.again?.(); await page.reload(); await ready(page); await locked(page); await confirm(page); await free(page); await pay(page).click(); await bought(page, s, { [M]: 2, [XL]: 1 });
});

test('the same addition, found only when the store is opened again', async ({ page }) => {
  const [s, old] = await both(page); await page.goto('about:blank'); await add(old, 'XL'); await old.waitForTimeout(500); await page.goto('/store#bag'); await ready(page);
  await expect(names(page)).toHaveText(['M, Black', 'XL, Black']); await locked(page); await confirm(page); await pay(page).click(); await bought(page, s, { [M]: 1, [XL]: 1 });
});

test('what is taken out in the version before stays away there, and here he is asked', async ({ page }) => {
  const [s, old] = await both(page); await old.evaluate(() => { location.hash = 'bag'; }); await lines(old).locator('.quiet').click(); await expect(lines(old)).toHaveCount(0); await locked(page); await expect(names(page)).toHaveText(['M, Black']); await rests(page, old); await expect(lines(old)).toHaveCount(0);
  await nothing(page, s); await confirm(page); await free(page); await expect(names(old)).toHaveText(['M, Black']); await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('three windows of both versions come to rest with one number', async ({ page }) => {
  const [s, old] = await both(page), third = await window2(page);
  await add(old, 'XL'); await add(third, 'S'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 1, 'colour-tee/S / Black': 1 }); await rests(page, old, third);
  for (const w of [page, old, third]) await expect(w.locator('[data-tote] .tote-count').first()).toHaveText('3');
});

test('what is added in both versions at the same moment is not lost', async ({ page }) => {
  const [s, old] = await both(page), third = await window2(page), at = w => w.evaluate(at => new Promise(done => { setTimeout(() => { document.querySelector('#store-piece .buy-add').click(); done(); }, at - Date.now()); }), when); let when;
  for (const [w, size] of [[old, 'XL'], [third, 'S']]) for (const what of [size, 'Black']) await sheet(w).locator('.pick label', { hasText: new RegExp(`^${what}$`) }).click();
  for (let round = 1; round < 5; round++) { when = Date.now() + 250; await Promise.all([at(old), at(third)]); await expect.poll(s.cart, `round ${round}`).toEqual({ [M]: 1, [XL]: round, 'colour-tee/S / Black': round }); await page.waitForTimeout(500); }
  await rests(page, old, third); await page.reload(); await ready(page); await locked(page); await confirm(page); await free(page); await expect(old.locator('[data-tote] .tote-count').first()).toHaveText('9');
});

/* ---- The shop answers half ---- */
test('a cart without its number is never opened, and the piece is bought once afterwards', async ({ page }) => {
  const s = await withTee(page); await s.again(); for (const spoil of [c => { delete c.id; return c; }, c => ({ ...c, id: '' }), c => ({ ...c, id: 'gid://shopify/Cart/' }), c => ({ ...c, id: 7 })]) { s.review = spoil; await nothing(page, s); await expect(lines(page)).toHaveCount(1); expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('storeOrder:')))).toEqual([]); }
  s.review = null; await pay(page).click(); await bought(page, s, { [M]: 1 });
});

test('the address of another order is never opened: it would sell what lies there', async ({ page }) => {
  const s = await withTee(page), first = await window2(page, '/store#bag'); await pay(first).click(); await expect(first).toHaveURL(/\/cart\/c\/1/); await s.again(); await lines(page).locator('.quiet').click(); await page.evaluate(() => { location.hash = '#colour-tee'; }); await add(page, 'XL'); await openToteFromSheet(page);
  s.review = c => ({ ...c, checkoutUrl: c.checkoutUrl.replace(/\/c\/\d+/, '/c/1') }); await finger(page); await expect(pay(page)).not.toHaveClass(/is-done/); await expect(bag(page).locator('.bag-trouble')).not.toBeEmpty(); expect(s.checkouts).toBe(1); await expect(lines(page).locator('small')).toHaveText('XL, Black');
  s.review = null; await pay(page).click(); await expect(page).toHaveURL(/\/cart\/c\/3/); expect(s.bought()).toEqual({ [XL]: 1 });
});

const HALF = { 'leaves out one of the orders': all => { delete all.c0; return all; }, 'says no without saying nothing': () => ({ c0: false }), 'has no number': () => ({ c0: {} }), 'has the number of another cart': () => ({ c0: { id: 'gid://shopify/Cart/51' } }), 'has a number that is none': () => ({ c0: { id: 50 } }), 'names another thing with the same number': () => ({ c0: { id: 'gid://shopify/Product/50' } }) };
for (const [what, half] of Object.entries(HALF)) for (const paid of [false, true]) test(`an answer about the orders that ${what} says neither that ${paid ? 'a paid one is open' : 'an open one is paid'}`, async ({ page }) => {
  const s = await withTee(page), [{ at }] = await pieces(page); if (!paid) s.carts.set('gid://shopify/Cart/50', { id: 'gid://shopify/Cart/50', lines: [] }); await page.evaluate(at => localStorage.setItem('storeOrder:gid://shopify/Cart/50', JSON.stringify({ at: Date.now(), pieces: [at] })), at);
  s.settled = half; await s.again(); await expect(lines(page)).toHaveCount(1); await nothing(page, s); await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.tote']); await expect(lines(page)).toHaveCount(1); expect((await pieces(page)).length).toBe(1);
  s.settled = null; await pay(page).click(); if (!paid) return bought(page, s, { [M]: 1 }); await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(s.checkouts).toBe(0);
});

test('a catalog that forgets a product loses no piece, however often the tote is closed', async ({ page }) => {
  const s = await withTee(page), all = s.rows; s.rows = CATALOG; await s.again(); await expect(told(page)).toContainText(say('trouble.gone', { name: 'Colour Tee, M, Black' })); await expect(bag(page).locator('.bag-empty')).toBeVisible();
  for (let i = 0; i < 2; i++) { await bag(page).locator('.sheet-close').click(); await expect(bag(page)).not.toHaveAttribute('open', ''); await page.evaluate(() => { location.hash = 'bag'; }); await expect(told(page).locator('button')).toBeVisible(); }
  s.rows = all; await s.again(); await locked(page); await expect(names(page)).toHaveText(['M, Black']); await nothing(page, s); s.rows = CATALOG; await s.again(); await confirm(page); await expect(told(page)).toHaveCount(0); await expect(bag(page).locator('.bag-browse')).toBeFocused(); s.rows = all; await s.again(); await expect(bag(page).locator('.bag-empty')).toBeVisible(); expect(await pieces(page)).toEqual([]); // Only his own word lets it go.
});

/* ---- The number ---- */
test('three chosen on the sheet are three in the row, in the memory and at the checkout', async ({ page }) => {
  const s = await withTee(page); for (let i = 0; i < 2; i++) await sheet(page).locator('[data-step="1"]').click(); await add(page, 'XL'); await expect.poll(s.cart).toEqual({ [M]: 1, [XL]: 3 });
  await openToteFromSheet(page); await expect(lines(page).locator('output')).toHaveText(['1', '3']); await expect(sum(page)).toHaveText('$204'); await pay(page).click(); await bought(page, s, { [M]: 1, [XL]: 3 });
});

test('at ninety-nine the sheet says so and adds no more', async ({ page }) => {
  const s = await withTee(page), more = sheet(page).locator('[data-step="1"]'), note = sheet(page).locator('.note'), full = say('trouble.fewer', { name: 'Colour Tee, M, Black', n: 99 }); await page.evaluate(() => { window.gtag = (...a) => { (window.told ||= []).push(a); }; });
  const has = await page.evaluate(() => { const at = Object.keys(localStorage).find(k => k.startsWith('storePiece:')); for (let n = 100; n < 196; n++) localStorage.setItem('storePiece:' + n, localStorage.getItem(at)); return 97; }); expect((await pieces(page)).length).toBe(has);
  for (let i = 0; i < 4; i++) await more.click(); await add(page, 'M'); await expect(note).toContainText(full); expect((await pieces(page)).length).toBe(99); await add(page, 'M'); await expect(note).toContainText(full); expect((await pieces(page)).length).toBe(99); await expect(note).not.toContainText(say('tote.in', { name: 'Colour Tee, M, Black' }));
  await openToteFromSheet(page); await expect(lines(page).locator('output')).toHaveText('99');
});

test('after presses at the same moment in three windows every page shows the right number', async ({ page }) => {
  const s = await withTee(page), all = [page, await window2(page), await window2(page)], away = await page.context().newPage(); await away.goto('/history'); const badge = p => p.locator('.sc-menu-held');
  for (let round = 1; round < 7; round++) { const at = Date.now() + 200; await Promise.all(all.map(p => p.evaluate(at => new Promise(done => { setTimeout(() => { document.querySelector('#store-piece .buy-add').click(); done(); }, at - Date.now()); }), at))); await expect(badge(away)).toHaveText(String(1 + 3 * round)); }
  await expect.poll(async () => Object.values(await s.cart()).reduce((n, i) => n + i, 0)).toBe(19); for (const p of all) await expect(badge(p)).toHaveText('19'); await away.reload(); await expect(badge(away)).toHaveText('19');
});

/* ---- What the browser cannot keep ---- */
test('pieces that the browser has no room for are not said to be safe, and are kept as soon as there is room', async ({ page }) => {
  const s = await withTee(page), unsafe = bag(page).locator('.bag-unsafe'); await fill(page, true); await add(page, 'XL'); await add(page, 'S'); await openToteFromSheet(page); await expect(lines(page)).toHaveCount(3); await expect(unsafe).toBeVisible(); await expect(unsafe).toHaveText(WORDS['tote.unsafe']);
  s.down = true; await pay(page).click(); await expect(bag(page).locator('.bag-trouble')).toContainText(WORDS['trouble.shop']); await expect(bag(page).locator('.bag-trouble')).not.toContainText('safe'); s.down = false;
  await page.evaluate(() => localStorage.removeItem('full')); await bag(page).locator('[data-step="1"]').first().click(); await expect(unsafe).toBeHidden(); await expect.poll(s.cart).toEqual({ [M]: 2, [XL]: 1, 'colour-tee/S / Black': 1 }); await s.again(); await expect(lines(page)).toHaveCount(3); await expect(unsafe).toBeHidden(); await free(page);
});
