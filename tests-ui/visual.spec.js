const { test, expect } = require('@playwright/test');

// Distinct layouts from tests-ui/pages.json. Tablet (v768) covers four of them.
const PAGES = [
  { path: '/', name: 'home', layout: 'home', tablet: true },
  { path: '/saint-charbel', name: 'saint-charbel', layout: 'doors-hub', tablet: true },
  { path: '/saint-charbel-prayers', name: 'prayers', layout: 'prayers', tablet: true },
  { path: '/peter-story', name: 'peter-story', layout: 'storybook', tablet: false },
  { path: '/qadisha-valley', name: 'qadisha-valley', layout: 'travel-destination', tablet: false },
  { path: '/gallery', name: 'gallery', layout: 'gallery', tablet: false },
  { path: '/de/', name: 'de', layout: 'locale-home', tablet: false },
  { path: '/ar/', name: 'ar', layout: 'locale-home-rtl', tablet: true },
];

// Noon in America/New_York on a date the home saint templates include.
const FIXED_TIME = new Date('2026-12-15T17:00:00.000Z');

// Full-page captures above this get slow and occasionally disagree by a few
// pixels at the bottom tile. Taller pages are clipped to this viewport.
const MAX_FULL_PAGE_HEIGHT = 6400;

const DATE_DRIVEN = [
  '.home-saint-day',
  '#saint-of-the-day',
  '[data-saint-id="saint-of-the-day"]',
  '.lent-countdown-card',
  '.lent-rail',
  '#story-elapsed',
  '.story-elapsed',
  '.story-reading-indicator',
].join(', ');

const SAINT_PAGES = new Set(['/', '/de/', '/ar/']);

function isRemote(url) {
  try {
    const host = new URL(url).hostname;
    return host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]';
  } catch {
    return false;
  }
}

async function settle(page) {
  await page.evaluate(async (maxHeight) => {
    document.querySelectorAll('.reveal').forEach((el) => {
      el.style.transition = 'none';
      el.classList.remove('reveal-pending');
      el.classList.add('on');
    });
    document.querySelectorAll('[data-count]').forEach((el) => {
      const target = Number(el.dataset.count || 0);
      const text = Number.isFinite(target) ? target.toLocaleString('en-US') : el.textContent;
      el.textContent = el.dataset.suffix ? `${text}${el.dataset.suffix}` : text;
      el.dataset.animated = 'true';
    });
    const images = [...document.images];
    for (const img of images) {
      if (img.loading === 'lazy') img.loading = 'eager';
    }
    const full = Math.max(
      document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0,
    );
    const limit = Math.min(full, maxHeight);
    const step = Math.max(window.innerHeight * 0.85, 400);
    for (let y = 0; y <= limit; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    }
    window.scrollTo(0, 0);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const selection = window.getSelection();
    if (selection) selection.removeAllRanges();
    await document.fonts.ready;
    // Date is fixed, but timers still run, so this bounds a hung image.
    await Promise.race([
      Promise.all(images.map((img) => {
        if (img.complete) return img.decode ? img.decode().catch(() => {}) : null;
        return new Promise((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        });
      })),
      new Promise((resolve) => setTimeout(resolve, 12_000)),
    ]);
    await document.fonts.ready;
  }, MAX_FULL_PAGE_HEIGHT);
}

for (const entry of PAGES) {
  test(`visual ${entry.path}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'v768' && !entry.tablet, 'tablet covers four layouts');
    testInfo.annotations.push({ type: 'layout', description: entry.layout });

    await page.clock.install({ time: FIXED_TIME });
    await page.clock.setFixedTime(FIXED_TIME);
    await page.route(isRemote, (route) => route.abort());

    const response = await page.goto(entry.path, { waitUntil: 'load' });
    expect(response, entry.path).toBeTruthy();
    expect(response.status(), entry.path).toBe(200);
    if (SAINT_PAGES.has(entry.path)) {
      await page.locator('.home-saint-day, #saint-of-the-day').first()
        .waitFor({ state: 'attached', timeout: 5_000 })
        .catch(() => {});
    }
    await settle(page);

    const height = await page.evaluate(() => Math.max(
      document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0,
    ));
    const viewport = page.viewportSize();
    const capped = height > MAX_FULL_PAGE_HEIGHT;
    if (capped) {
      await page.setViewportSize({ width: viewport.width, height: MAX_FULL_PAGE_HEIGHT });
    }
    console.log(`visual ${entry.path} ${testInfo.project.name} layout=${entry.layout} height=${height} capped=${capped}`);

    await expect(page).toHaveScreenshot(`${entry.name}.png`, {
      fullPage: !capped,
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.002,
      mask: [page.locator(DATE_DRIVEN)],
    });
  });
}
