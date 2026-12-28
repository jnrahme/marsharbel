const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
// A page route does not intercept a service worker's own network requests.
// Keep the production hostname entirely local, including on first install.
test.use({ serviceWorkers: 'block' });
// Isolated local bytes at the production hostname, never a production form or
// GA request. This checks browser wiring, not GA4 receipt/DebugView.
// These browsers stand for people. analytics-init.js does not count one that a program steers, so the sign of it is taken off.
const asPerson = () => Object.defineProperty(Navigator.prototype, 'webdriver', { configurable: true, get: () => false });
test.beforeEach(async ({ context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'marsharbel.com') return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    if (route.request().method() !== 'GET') throw new Error('Unexpected external effect in local growth test');
    let name = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    if (!path.extname(name)) name += '.html';
    const file = path.resolve(ROOT, name);
    if (!file.startsWith(ROOT + path.sep)) return route.abort();
    try {
      const body = await fs.readFile(file);
      const ext = path.extname(file);
      const type = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' }[ext] || 'application/octet-stream';
      await route.fulfill({ body, contentType: type });
    } catch { await route.fulfill({ status: 404, body: '' }); }
  });
});
const events = page => page.evaluate(() => Array.from(window.dataLayer || []).filter(row => row[0] === 'event').map(row => [row[1], row[2]]));
test.describe('private subscription links', () => {
  test.use({ serviceWorkers: 'block' });
  test('the tag skips a personal link nested in a feedback source or referrer', async ({ page }) => {
    const origin = 'https://marsharbel.com';
    const source = encodeURIComponent(origin + '/daily-prayer-result?token=synthetic');
    let tags = 0;
    await page.route('https://www.googletagmanager.com/**', route => {
      tags++;
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    });
    for (const path of ['/feedback', '/ar/feedback']) {
      const address = origin + path + '?page=' + source;
      await page.goto(address);
      expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
      await expect(page.locator('script[src*="analytics-init.js"]')).toHaveAttribute('src', '/analytics-init.js?v=20261228-1');
      const request = page.waitForRequest(origin + '/history?check=feedback-source');
      await page.evaluate(async () => { await fetch('/history?check=feedback-source'); });
      expect((await request).headers().referer).toBe(origin + '/');
      await page.goto(origin + '/history', { referer: address });
      expect(await page.evaluate(() => document.referrer)).toBe(address);
      expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
      expect(tags).toBe(0);
    }
    await page.goto(origin + '/history', { referer: origin + '/feedback' });
    expect(tags).toBe(1);
  });

  test('a personal link never loads analytics and only the confirmation button unsubscribes', async ({ page }) => {
    const origin = 'https://marsharbel.com';
    const token = '0'.repeat(36) + '.' + 'a'.repeat(64);
    const link = origin + '/daily-prayer-result?r=confirm-unsub&token=' + token;
    let tags = 0, confirmations = 0;
    await page.route('https://www.googletagmanager.com/**', route => {
      tags++;
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    });
    await page.route('**/testimony-config.js*', route => route.fulfill({
      contentType: 'application/javascript', body: 'window.TESTIMONY_CONFIG={supabaseUrl:location.origin}'
    }));
    await page.route('**/functions/v1/unsubscribe-prayer?*', route => {
      expect(route.request().method()).toBe('POST');
      expect(new URL(route.request().url()).searchParams.get('token')).toBe(token);
      confirmations++;
      return route.fulfill({ json: { ok: true } });
    });
    await page.goto(link);
    await expect(page.locator('script[src*="analytics-init.js"]')).toHaveAttribute('src', '/analytics-init.js?v=20261228-1');
    const request = page.waitForRequest(origin + '/history?check=subscription-result');
    await page.evaluate(async () => { await fetch('/history?check=subscription-result'); });
    expect((await request).headers().referer).toBeUndefined();
    const button = page.locator('#result-actions button');
    await expect(button).toBeEnabled();
    const photo = page.locator('main figure img');
    await expect(photo).toBeVisible();
    if (page.viewportSize().width <= 390) {
      const keep = page.locator('#result-actions a');
      const option = await keep.boundingBox();
      expect(option.y + option.height).toBeLessThan((await photo.boundingBox()).y);
      expect(option.y + option.height).toBeLessThan(page.viewportSize().height);
    }
    expect({ tags, confirmations }).toEqual({ tags: 0, confirmations: 0 });
    expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
    await button.click();
    await expect(page.locator('#result-title')).toHaveText('You are unsubscribed');
    expect(confirmations).toBe(1);
    await page.goto(origin + '/daily-prayer-result?%74oken=synthetic');
    expect(tags).toBe(0);
    await page.goto(origin + '/history?check=nav#access_token=synthetic');
    expect(tags).toBe(0);
    await page.goto(origin + '/history', { referer: link });
    expect(tags).toBe(0);
    await page.goto(origin + '/history?source=reader');
    expect(tags).toBe(1);
  });
});
test('local browser sends one sanitized native/copy event only after success', async ({ page }, info) => {
  await page.addInitScript(asPerson);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: async () => { if (window.shareFails) throw new DOMException('Cancelled', 'AbortError'); } });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
  });
  await page.goto('https://marsharbel.com/saint-charbel-prayers', { waitUntil: 'domcontentloaded' });
  await page.locator('.share-trigger').first().click();
  await page.locator('.share-native-row').first().click();
  await expect.poll(() => events(page)).toEqual([['share', { method: 'native' }]]);
  await page.evaluate(() => { window.shareFails = true; });
  await page.locator('.share-trigger').first().click();
  await page.locator('.share-native-row').first().click();
  await expect.poll(() => events(page)).toEqual([['share', { method: 'native' }]]);
  await page.locator('.share-trigger').first().click();
  await page.locator('.share-copy').first().click();
  await expect.poll(() => events(page)).toEqual([['share', { method: 'native' }], ['share', { method: 'copy' }]]);
  await page.screenshot({ path: 'output/playwright/g02-local-' + info.project.name + '.png' });
});
test('QA browser suppresses growth clicks without changing visible sharing', async ({ page }) => {
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = true; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }); });
  await page.goto('https://marsharbel.com/saint-charbel-prayers', { waitUntil: 'domcontentloaded' });
  await page.locator('.share-trigger').first().click(); await page.locator('.share-copy').first().click();
  await expect(page.locator('.share-status').first()).toContainText('copied');
  expect(await events(page)).toEqual([]);
});
test('a browser that a program steers is no visitor, also without the marker of our own checks', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }); });
  await page.goto('https://marsharbel.com/saint-charbel-prayers', { waitUntil: 'domcontentloaded' });
  await page.locator('.share-trigger').first().click(); await page.locator('.share-copy').first().click();
  await expect(page.locator('.share-status').first()).toContainText('copied');
  expect(await events(page)).toEqual([]);
  expect(await page.evaluate(() => Array.from(window.dataLayer).some(row => row[0] === 'set' && row[1].traffic_type === 'internal'))).toBe(true);
});
for (const formType of ['daily-prayer', 'submit-testimony']) {
  test(`local ${formType} counts accepted once, rejects failure and duplicate in-flight submissions`, async ({ page }) => {
    await page.addInitScript(asPerson);
    await page.route('**/testimony-client.js*', route => route.fulfill({ contentType: 'application/javascript', body: `window.Testimony={configured:true,config:{supabaseUrl:'https://local-test.invalid',supabaseAnonKey:'mock',submissionsEnabled:true},status:(el,text)=>{el.textContent=text},captcha:async()=>({token:()=> 'local-token',reset:()=>{}})};` }));
    let calls = 0; let accepted = false;
    await page.route('https://local-test.invalid/**', async route => {
      calls++;
      await new Promise(resolve => setTimeout(resolve, 100));
      await route.fulfill({ status: accepted ? 202 : 503, contentType: 'application/json', body: JSON.stringify(accepted ? { accepted: true, reference: 'local-only' } : { message: 'Unavailable' }) });
    });
    await page.goto('https://marsharbel.com/' + formType, { waitUntil: 'domcontentloaded' });
    const daily = formType === 'daily-prayer';
    if (daily) await page.locator('[name=email]').fill('local-test@example.invalid');
    else {
      await page.locator('[name=display_name]').fill('Local test');
      await page.locator('[name=story]').fill('This is local synthetic test copy for a mocked response, never a real testimony.');
      for (const name of ['age_confirmed', 'consent_publish', 'ai_consent']) await page.locator(`[name=${name}]`).check();
    }
    const button = page.locator(daily ? '#subscribe-btn' : '#submit-testimony-btn');
    await expect(button).toBeEnabled();
    await page.locator('form').evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
    await expect(page.locator('#submit-status')).toContainText('temporarily unavailable');
    expect(calls).toBe(1); expect(await events(page)).toEqual([]);
    accepted = true;
    await page.locator('form').evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
    await expect(page.locator('#submit-status')).toContainText(daily ? 'Almost there' : 'pending review');
    expect(calls).toBe(2);
    expect(await events(page)).toEqual([[daily ? 'daily_prayer_signup' : 'testimony_submit', {}]]);
  });
}
