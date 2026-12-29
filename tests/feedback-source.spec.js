const { test, expect } = require('@playwright/test');

// All simulated requests, including return visits, must reach the local fixture.
test.use({ serviceWorkers: 'block' });

for (const path of ['/feedback', '/ar/feedback']) {
  test(`${path} keeps only the source page in feedback`, async ({ page }) => {
    const sent = [];
    const site = 'https://marsharbel.com';
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (!['127.0.0.1', 'localhost'].includes(url.hostname)) return route.abort();
      if (url.pathname === '/functions/v1/submit-feedback' && request.method() === 'POST') {
        sent.push(request.postDataJSON());
        return route.fulfill({ json: { accepted: true, reference: 'LOCAL-RECEIPT' } });
      }
      if (request.method() !== 'GET') return route.abort();
      if (url.pathname === '/testimony-client.js') {
        return route.fulfill({
          contentType: 'application/javascript',
          body: `window.Testimony = {
            configured: true, config: { submissionsEnabled: true, supabaseUrl: location.origin },
            status: (element, text) => { element.textContent = text; },
            captcha: async () => ({ token: () => 'fixture', reset() {} })
          };`
        });
      }
      return route.continue();
    });

    const cases = [
      [site + '/prayers?search=private-example', '', site + '/prayers'],
      ['', site + '/prayers?search=private-example', site + '/prayers'],
      [site + '/gallery', site + '/ar/?token=private-example#note', site + '/ar/'],
      ['', 'https://www.marsharbel.com/about#private-example', 'https://www.marsharbel.com/about'],
      ['', 'https://example.org/elsewhere', ''],
      ['', 'invalid address', ''],
      ['', site + '/' + 'a'.repeat(300), ''],
      ['', '', '']
    ];
    for (const [referer, source, pagePath] of cases) {
      await page.goto(path + (source ? '?page=' + encodeURIComponent(source) : ''), { referer: referer || undefined });
      // WebKit can trim the cross-origin referrer to the origin before the
      // local page sees it. A supplied page always takes precedence.
      let expected = pagePath;
      if (referer && !source) {
        const received = await page.evaluate(() => document.referrer);
        expect([referer, site + '/']).toContain(received);
        if (received === site + '/') expected = received;
      }
      const form = page.locator('#feedback-form');
      if (sent.length === 0) {
        const select = form.locator('select');
        const values = await select.locator('option').evaluateAll(items => items.map(item => item.value));
        expect(values).toEqual(['suggestion', 'bug', 'question', 'praise', 'other']);
        // Firefox can crop a one-line selection even when the select's scroll metrics match.
        if (path === '/feedback') {
          const tooWide = await select.evaluate(async el => {
            await document.fonts.ready;
            const style = getComputedStyle(el);
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ');
            const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 24;
            return Array.from(el.options).filter(o => ctx.measureText(o.label).width > room).map(o => o.value);
          });
          expect(tooWide).toEqual([]);
        }
        for (const value of [...values, values[0]]) {
          await select.selectOption(value);
          await expect(select).toHaveValue(value);
          const fits = await select.evaluate(el => el.scrollHeight <= el.clientHeight + 2 &&
            document.documentElement.scrollWidth <= window.innerWidth + 1);
          expect(fits).toBe(true);
        }
      }
      await expect(page.locator('script[src*="feedback.js?"]')).toHaveAttribute('src', /feedback\.js\?v=20261228-1$/);
      await expect(form.locator('input[name=page_url]')).toHaveValue(expected);
      await form.locator('input[name=page_url]').evaluate(field => { field.value = 'https://marsharbel.com/?token=private-example'; });
      await form.locator('textarea').fill('A local feedback check.');
      const before = sent.length;
      await form.locator('button[type=submit]').click();
      await expect(page.locator('#submit-status')).toContainText('LOCAL-RECEIPT');
      expect(sent).toHaveLength(before + 1);
      expect(sent.at(-1)).toMatchObject({ page_url: expected, message: 'A local feedback check.' });
      expect(JSON.stringify(sent.at(-1))).not.toContain('private-example');
    }
  });
}
