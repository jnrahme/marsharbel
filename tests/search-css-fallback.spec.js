const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });

async function searchCssApplied(page) {
  return page.evaluate(() => {
    const link = document.querySelector('link[data-scs-css]');
    if (!link || !link.sheet) return false;
    try {
      return [...link.sheet.cssRules].some(rule => String(rule.selectorText || '').includes('.scs-root'));
    } catch (e) {
      return false;
    }
  });
}

async function overlayBox(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.scs-root');
    const input = document.querySelector('.scs-input');
    const row = document.querySelector('.scs-row');
    const box = el => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      roots: document.querySelectorAll('.scs-root').length,
      triggers: document.querySelectorAll('.scs-trigger').length,
      dialogs: document.querySelectorAll('.scs-panel[role="dialog"]').length,
      comboboxes: document.querySelectorAll('.scs-input[role="combobox"]').length,
      position: root ? getComputedStyle(root).position : null,
      input: box(input),
      row: box(row),
      rows: document.querySelectorAll('.scs-row').length
    };
  });
}

function expectInViewport(state) {
  expect(state.roots).toBe(1);
  expect(state.dialogs).toBe(1);
  expect(state.comboboxes).toBe(1);
  expect(state.position).toBe('fixed');
  expect(state.rows).toBeGreaterThan(0);
  expect(state.input).not.toBeNull();
  expect(state.row).not.toBeNull();
  expect(state.input.top).toBeGreaterThanOrEqual(0);
  expect(state.input.bottom).toBeLessThanOrEqual(state.innerHeight);
  expect(state.row.top).toBeGreaterThanOrEqual(0);
  expect(state.row.top).toBeLessThan(state.innerHeight);
  expect(state.input.left).toBeGreaterThanOrEqual(0);
  expect(state.input.right).toBeLessThanOrEqual(state.innerWidth);
}

async function openBySlashAndQuery(page) {
  await page.waitForFunction(() => window.SCSearch);
  await page.keyboard.press('/');
  await expect(page.locator('.scs-input')).toBeVisible();
  await page.locator('.scs-input').fill('charbel');
  await expect(page.locator('.scs-row').first()).toBeVisible();
}

for (const size of [
  { name: 'desktop', project: 'laptop', viewport: { width: 1280, height: 800 } },
  { name: 'phone', project: 'phone', viewport: { width: 390, height: 844 } }
]) {
  test(`slash search stays in the viewport when search.css is held on ${size.name}`, async ({ page }, info) => {
    test.skip(info.project.name !== size.project, 'desktop on laptop, phone on phone');
    await page.setViewportSize(size.viewport);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/search.css*', async route => { await held; await route.continue(); });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.SCSearch);
    expect(await searchCssApplied(page)).toBe(false);
    expect(await page.evaluate(() => window.innerWidth)).toBe(size.viewport.width);
    await openBySlashAndQuery(page);
    expect(await searchCssApplied(page)).toBe(false);
    expectInViewport(await overlayBox(page));
    release();
    await expect.poll(() => searchCssApplied(page)).toBe(true);
    await expect(page.locator('style[data-scs-fallback]')).toHaveCount(0);
    expectInViewport(await overlayBox(page));
    await expect(page.locator('.scs-root')).toHaveCount(1);
  });

  test(`slash search stays in the viewport when search.css returns 404 on ${size.name}`, async ({ page }, info) => {
    test.skip(info.project.name !== size.project, 'desktop on laptop, phone on phone');
    await page.setViewportSize(size.viewport);
    await page.route('**/search.css*', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' }));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.SCSearch);
    expect(await searchCssApplied(page)).toBe(false);
    expect(await page.evaluate(() => window.innerWidth)).toBe(size.viewport.width);
    await openBySlashAndQuery(page);
    expect(await searchCssApplied(page)).toBe(false);
    const state = await overlayBox(page);
    expectInViewport(state);
    expect(state.triggers).toBeLessThanOrEqual(1);
    await expect(page.locator('.scs-root')).toHaveCount(1);
    await expect(page.locator('.scs-input')).toHaveAttribute('aria-label', /.+/);
  });
}

for (const cancel of [false, true]) {
  test('shortcut before labels arrive ' + (cancel ? 'respects Escape' : 'opens one dialog'), async ({ page }) => {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/search-index/labels.json', async route => { await held; await route.continue(); });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.SCSearch);
    await page.keyboard.press('/');
    if (cancel) await page.keyboard.press('Escape');
    release();
    await page.waitForSelector('.scs-trigger', { state: 'attached' });
    if (cancel) await expect(page.locator('.scs-input')).toBeHidden();
    else await expect(page.locator('.scs-input')).toBeFocused();
  });
}
