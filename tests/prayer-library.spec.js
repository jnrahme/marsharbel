const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  await context.route(url => url.hostname !== '127.0.0.1', r => r.fulfill({ status: 204, body: '' }));
});

test('/prayer-library.html loads cleanly, is responsive, and accessible', async ({ page }) => {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const response = await page.goto('/prayer-library.html', { waitUntil: 'networkidle' });
  expect(response?.ok()).toBeTruthy();
  const layout = await page.evaluate(() => ({viewport: document.documentElement.clientWidth, width: document.documentElement.scrollWidth, broken: [...document.images].filter(i => i.complete && !i.naturalWidth).length}));
  expect(layout.width).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.broken).toBe(0);
  const serious = (await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations.filter(v => ['serious','critical'].includes(v.impact));
  expect(serious).toEqual([]);
  expect(errors).toEqual([]);
});

test('every prayer card carries the five required fact fields', async ({ page }) => {
  await page.goto('/prayer-library.html');
  const cards = page.locator('.prayer-card');
  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(25);
  const required = ['Purpose', 'How to pray', 'When & how long', 'Source & tradition', 'Spiritual fruit'];
  for (let i = 0; i < count; i++) {
    const facts = cards.nth(i).locator('.prayer-facts');
    await expect(facts).toHaveCount(1);
    const labels = await facts.locator('dt').allTextContents();
    for (const field of required) {
      expect(labels.map(l => l.trim()), `card ${i} missing "${field}"`).toContain(field);
    }
  }
});

test('every "Prayers for Certain Things" finder link resolves to a prayer card', async ({ page }) => {
  await page.goto('/prayer-library.html');
  const hrefs = await page.locator('.cta-row.finder a[href^="#"]').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThanOrEqual(10);
  for (const href of hrefs) {
    const target = page.locator(`.prayer-card${href}`);
    await expect(target, `finder link ${href} has no matching card`).toHaveCount(1);
  }

  // A shortcut moves keyboard focus to the actual prayer, not just its URL.
  const shortcut = page.locator('.cta-row.finder a[href="#p-healing"]');
  await shortcut.press('Enter');
  await expect(page.locator('#p-healing')).toBeFocused();

  for (const [path, term, clearName, none] of [
    ['/prayer-library', 'healing', 'Clear prayer search', 'No prayer pages match.'],
    ['/ar/prayer-library', 'الشفاء', 'مسح البحث عن صلاة', 'لا توجد صفحات صلاة مطابقة.']
  ]) {
    await page.goto(path);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const search = page.locator('#find-a-prayer').getByRole('search');
    const input = search.getByRole('searchbox');
    const reset = search.getByRole('button', { name: clearName });
    const links = page.locator('#prayer-finder-grid h3 a:visible');
    const total = await links.count();
    expect(total).toBeGreaterThan(1);
    await input.fill(term);
    await expect(reset).toBeVisible();
    await input.press('Enter');
    await expect(links.first()).toBeFocused();
    await expect(links.first()).toHaveAccessibleDescription(/.+/);
    await input.press('Escape');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    await expect(links).toHaveCount(total);
    await input.fill('zzzzqqq');
    await expect(search.getByRole('status')).toHaveText(none);
    await expect(links).toHaveCount(0);
    await reset.click();
    await expect(reset).toBeHidden();
    await expect(input).toBeFocused();
    await expect(links).toHaveCount(total);
  }
});

test('promises carry Church-status labels and no guaranteed-outcome language', async ({ page }) => {
  await page.goto('/prayer-library.html');
  const main = page.locator('main');
  await expect(main).toContainText(/Enchiridion Indulgentiarum/);
  await expect(main).toContainText(/CCC 1508/);
  await expect(main).toContainText(/mechanically guarantees/);
  const promiseLabels = await page.locator('.prayer-card .prayer-facts dt', { hasText: 'Promises & status' }).count();
  expect(promiseLabels).toBeGreaterThanOrEqual(8);
});

test('prayer library links into the rest of the site', async ({ page }) => {
  await page.goto('/prayer-library.html');
  for (const slug of ['en/prayers', 'rosary-visual-guide', 'mystery-meditation', 'become-like-charbel']) {
    await expect(page.locator(`main a[href*="${slug}"]`).first()).toBeVisible();
  }
});

test('scripture quotes name their public-domain translation', async ({ page }) => {
  await page.goto('/prayer-library.html');
  await expect(page.locator('main')).toContainText(/Douay-Rheims/);
});

const { prefixes, paths } = require('./helpers/prayer-valley');
for (const prefix of prefixes) {
  const lang = prefix.slice(1) || 'en';
  test('every suggested search leads to a relevant prayer and Share opens in ' + lang, async ({ page }) => {
    await page.goto(prefix + '/prayer-library');
    const share = page.locator('.pv-head .share-trigger');
    await expect(share).toHaveCount(1);
    await expect(share).toHaveAccessibleName(lang === 'ar' ? /^مشاركة / : /^Share /);
    await share.click();
    await expect(share).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(share).toBeFocused();

    const field = page.locator('#prayer-finder-q');
    const examples = lang === 'ar' ? {
      'مريض': 'the-sick', 'امتحانات': 'students', 'طلاب': 'students', 'قلق': 'anxiety',
      'عائلة': 'family', 'مغفرة': '/ar/prayers', 'أعجوبة': 'a-miracle', 'عجيبة': 'a-miracle',
      'مسبحة': 'rosary', 'شفاء': 'healing'
    } : {
      sick: 'the-sick', exams: 'students', students: 'students', anxiety: 'anxiety',
      family: 'family', forgiveness: '/en/prayers', miracle: 'a-miracle', rosary: 'rosary', healing: 'healing'
    };
    for (const [term, destination] of Object.entries(examples)) {
      await field.fill(term);
      const matches = page.locator('#prayer-finder-grid h3 a:visible');
      await expect.poll(() => matches.evaluateAll(links => links.map(a => a.pathname)), { message: term })
        .toContainEqual(expect.stringContaining(destination));
    }
  });
}

for (const prefix of prefixes) {
  test(`the mountain is disclosed as a personal dream in the visible caption ${prefix}`.trim(), async ({ page }) => {
    await page.goto(prefix + '/prayer-library');
    const caption = page.locator('#prayer-valley figcaption');
    await expect(caption).toBeVisible();
    await expect(caption).toContainText(prefix
      ? 'هذا مشهد فنّي لحلمٍ شخصي، وليس سجلًّا تاريخيًا.'
      : 'This is an artistic scene of a personal dream, not a historical record.');
  });

  test(('the St Michael source identifies the 1886 addition ' + prefix).trim(), async ({ page }) => {
    await page.goto(prefix + '/prayer-library');
    const source = page.locator('#p-st-michael dd').nth(3);
    await expect(source).toHaveText(prefix
      ? /أضاف البابا لاوون الثالث عشر هذه الصلاة سنة 1886 .*القداس غير المرتّل/
      : /In 1886 Pope Leo XIII added this prayer .* after Low Mass\./);
    await expect(source).not.toContainText('1884');
    const books = source.locator('a');
    await expect(books.first()).toHaveAttribute('href', 'https://archivum.pecsiegyhazmegye.hu/images/PEL.I.1.f.1_1886.pdf#page=56');
    // The English words have a Catholic source of their own, named beside the first one.
    if (!prefix) await expect(books.nth(1)).toHaveAttribute('href', 'https://catholictimescolumbus.org/news/is-the-st-michael-prayer-part-of-mass/');
  });

  test(('suggested words still work with the finder catalog offline ' + prefix).trim(), async ({ page }) => {
    await page.route('**/prayer-finder.json', r => r.abort());
    await page.goto(prefix + '/prayer-library');
    const examples = prefix
      ? [['مغفرة', 'intercession'], ['أعجوبة', 'miracle'], ['امتحانات', 'students'], ['مريض', 'sick'], ['مسبحة', 'rosary']]
      : [['forgiveness', 'intercession'], ['exams', 'students'], ['sick', 'sick'], ['rosary', 'rosary']];
    for (const [word, card] of examples) {
      await page.locator('#prayer-finder-q').fill(word);
      await expect(page.locator('[data-search="' + card + '"] h3 a'), word).toBeVisible();
    }
  });
}

for (const prefix of prefixes) {
  test(('copy shares the current language without obscuring the mountain ' + prefix).trim(), async ({ page }, info) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.copied = url; } } });
    });
    await page.goto(prefix + '/prayer-library');
    const trigger = page.locator('.pv-head .share-trigger');
    for (const [width, height] of [[320, 568], [390, 844], [480, 860], [768, 1024], [1100, 620], [1366, 768]]) {
      if (info.project.name === 'phone' && width > 480) continue;
      for (const scale of [100, 200]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async scale => {
          document.documentElement.style.setProperty('font-size', scale + '%', 'important');
          await document.fonts.ready;
          scrollTo({ top: 0, behavior: 'instant' });
        }, scale);
        await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', width > 1087 ? 'wide' : 'tall');
        if (scale === 200) await trigger.evaluate(el => {
          scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight + 1, behavior: 'instant' });
        });
        await trigger.click();
        await page.locator('.share-menu:visible').evaluate(async el => Promise.all(el.getAnimations().map(a => a.finished)));
        expect(await page.locator('.share-menu:visible :is(a,button)').evaluateAll(els => els.filter(el => {
          const r = el.getBoundingClientRect();
          return r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight;
        }).map(el => el.className)), [width, scale].join('/')).toEqual([]);
        const title = page.locator('.pv-head h1');
        const box = await title.boundingBox();
        const before = await page.evaluate(() => scrollY);
        await page.locator('.share-copy:visible').click();
        const status = page.locator('.pv-stage .share-status').and(page.getByRole('status'));
        await expect(status).toHaveAttribute('aria-live', 'polite');
        await expect(status).toContainText(prefix ? 'تم نسخ الرابط' : 'Link copied');
        await expect(status).toBeInViewport({ ratio: .999 });
        const bounds = await status.boundingBox();
        const after = await page.evaluate(() => scrollY);
        if (bounds.y + after - before >= 0 && bounds.y + bounds.height + after - before <= height) {
          expect(after, 'a fully visible notice must not move the page').toBe(before);
        }
        const url = new URL(await page.evaluate(() => window.copied));
        expect(url.pathname).toBe(prefix + '/prayer-library');
        expect(url.searchParams.get('utm_source')).toBe('copy');
        await expect(trigger).toBeFocused();
        expect((await title.boundingBox()).width).toBeCloseTo(box.width);
        expect((await title.boundingBox()).height).toBeCloseTo(box.height);
        const result = await status.evaluate(el => {
          const r = el.getBoundingClientRect(), style = getComputedStyle(el);
          const lum = css => css.match(/[\d.]+/g).reduce((sum, c, i) => {
            const v = Number(c) / 255;
            return sum + [0.2126, 0.7152, 0.0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
          }, 0);
          const adjacent = document.querySelectorAll('.pv-stage :is(a,button,h1,.kicker,summary,.pv-verse)');
          const hit = [...adjacent].filter(x => {
            const b = x.getBoundingClientRect();
            return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
          });
          return { hit: hit.map(e => e.textContent), inside: r.left >= 0 && r.right <= innerWidth,
            ratio: (lum(style.color) + .05) / (lum(style.backgroundColor) + .05) };
        });
        expect(result.hit).toEqual([]);
        expect(result.inside).toBe(true);
        expect(result.ratio).toBeGreaterThanOrEqual(4.5);
        if (width === 390 && scale === 100) {
          await page.emulateMedia({ media: 'print' });
          await expect(page.locator('.pv-stage .share-status')).toBeHidden();
          await expect(title).toBeVisible();
          await page.emulateMedia({ media: 'screen' });
        }
      }
    }
  });
}

test.describe('landscape sharing', () => {
  test.use({ hasTouch: true, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  test('a news Copy confirmation wraps below its headline at double text', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.copied = url; } } });
    });
    await page.goto('/news');
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    const row = page.locator('.news-row:has(.news-row-title)').first();
    for (const [width, height] of [[390, 844], [667, 375], [680, 240], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await row.locator('.share-trigger').tap();
      await page.locator('.share-copy:visible').tap();
      const status = row.getByRole('status');
      await expect(status).toContainText('Link copied');
      expect(new URL(await page.evaluate(() => window.copied)).hash).toBe('#' + await row.getAttribute('id'));
      const r = await row.boundingBox(), s = await status.boundingBox(), h = await row.locator('.news-row-title').boundingBox();
      expect(s.x).toBeGreaterThanOrEqual(Math.max(0, r.x) - 1);
      expect(s.x + s.width).toBeLessThanOrEqual(Math.min(width, r.x + r.width) + 1);
      expect(s.y).toBeGreaterThanOrEqual(h.y + h.height);
      expect(s.y + s.height).toBeLessThanOrEqual(r.y + r.height + 1);
      expect(await status.evaluate(e => e.scrollWidth <= e.clientWidth)).toBeTruthy();
    }
  });
  for (const path of [...paths, '/saint-charbel-novena', '/ar/novena']) {
    test('printing an open Share sheet leaves the page visible ' + path, async ({ page }) => {
      await page.goto(path);
      await page.locator('.share-trigger:visible').first().tap();
      const panel = page.locator('.share-menu:not([hidden])');
      await expect(panel).toBeVisible();
      await page.emulateMedia({ media: 'print' });
      await expect(panel).toBeHidden();
      await expect(page.locator('.share-backdrop:visible')).toHaveCount(0);
      await expect(page.locator('main h1').first()).toBeVisible();
      await page.emulateMedia({ media: 'screen' });
      await expect(panel).toBeVisible();
    });
  }
  for (const path of [...paths, '/saint-charbel-novena']) {
    test('all destinations remain reachable after a turn at double text ' + path, async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { value: async () => {} });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.copied = url; } } });
      });
      await page.goto(path);
      await page.evaluate(async () => {
        document.documentElement.style.setProperty('font-size', '200%', 'important');
        await document.fonts.ready;
      });
      const trigger = page.locator('.share-trigger').first();
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
      for (const [width, height] of [[844, 390], [844, 200], [680, 240]]) {
        await page.setViewportSize({ width, height });
        if (path.includes('library')) await expect(page.locator('.pv-stage')).toHaveAttribute('data-frame', 'wide');
        const top = height === 390 ? 208 : 90;
        await trigger.evaluate(async (el, y) => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          scrollBy({ top: el.getBoundingClientRect().top - y, behavior: 'instant' });
        }, top);
        const rect = await trigger.boundingBox();
        // The short-screen heading comes first, so the available scroll can be less.
        expect(rect.y).toBeLessThanOrEqual(top + 1);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        if (rect.y < top - 1) expect(await page.evaluate(() => scrollY)).toBe(0);
        await trigger.tap();
        const dialog = page.getByRole('dialog').filter({ has: page.locator('.share-copy') });
        await expect(dialog).toBeInViewport({ ratio: .999 });
        await expect(dialog.locator('.share-native-row')).toBeFocused();
        // scrollIntoView can move even an overflow:hidden panel. A finger cannot.
        if (height === 200 && page.context().browser().browserType().name() === 'chromium') {
          const cdp = await page.context().newCDPSession(page);
          const r = await dialog.boundingBox(), before = await page.evaluate(() => scrollY);
          expect(await dialog.evaluate(e => e.scrollTop)).toBe(0);
          for (let i = 0; i <= 10; i++) {
            await cdp.send('Input.dispatchTouchEvent', {
              type: !i ? 'touchStart' : i === 10 ? 'touchEnd' : 'touchMove',
              touchPoints: i === 10 ? [] : [{ x: r.x + r.width / 2, y: r.y + r.height - 22 - (r.height - 44) * i / 9 }]
            });
            await page.waitForTimeout(22);
          }
          await cdp.detach();
          await expect.poll(() => dialog.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
          await expect(dialog.locator('.share-copy')).toBeInViewport({ ratio: .95 });
          expect(await page.evaluate(() => scrollY)).toBe(before);
        }
        const result = await dialog.evaluate(el => {
          const start = scrollY;
          const actions = [...el.querySelectorAll('a,button')];
          const misses = actions.filter(a => {
            if (innerHeight < 390) a.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            const r = a.getBoundingClientRect();
            return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ||
              !a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          });
          return [actions.length, misses.map(a => a.className), el.scrollTop > 0, scrollY - start];
        });
        expect(result).toEqual([11, [], height < 390, 0]);
        await dialog.locator('.share-copy').tap();
        await expect(trigger).toBeFocused();
        expect(new URL(await page.evaluate(() => window.copied)).pathname).toBe(path);
        await page.evaluate(() => { window.copied = null; });
      }
    });
  }
});

test('Arabic suggestions and spelling variants match offline', async ({ page }) => {
  await page.route('**/prayer-finder.json', route => route.abort());
  await page.goto('/ar/prayer-library');
  for (const [term, target] of Object.entries({
    مريض: 'the-sick', المريض: 'the-sick', امتحانات: 'students', الإمتحان: 'students',
    طلاب: 'students', قلق: 'anxiety', عائلة: 'family', مغفرة: '/ar/prayers',
    المغفره: '/ar/prayers', أعجوبة: 'a-miracle', مسبحة: 'rosary', شفاء: 'healing'
  })) {
    await page.locator('#prayer-finder-q').fill(term);
    const links = page.locator('#prayer-finder-grid h3 a:visible');
    await expect.poll(() => links.evaluateAll(nodes => nodes.map(a => a.pathname)), { message: term })
      .toContainEqual(expect.stringContaining(target));
  }
});
