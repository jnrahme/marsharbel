import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE_URL || 'http://127.0.0.1:8943';
const story = 'apecl-bkerke-solidarity-2026-11-09';
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    for (const path of ['/', '/ar/']) {
      const screenshot = where => page.screenshot({
        path: join(process.env.OUTPUT_DIR || tmpdir(), `news-recovery-${path === '/' ? 'en' : 'ar'}-${where}-${width}.png`)
      });
      await page.goto(base + path);
      const card = page.locator(`#latest-news a.home-news-row--text[href$="#${story}"]`);
      await card.scrollIntoViewIfNeeded();
      // The closed older-news fold has lazy images which may never start loading.
      await page.locator('#latest-news img:visible').evaluateAll(images =>
        Promise.all(images.map(img => img.decode().catch(() => {}))));
      await screenshot('home');
      await card.click();
      await page.waitForURL(url => url.pathname === path + 'news' && url.hash === '#' + story);
      await page.locator('#' + story).scrollIntoViewIfNeeded();
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) {
        throw Error('horizontal overflow');
      }
      await screenshot('archive');
      console.log(path, width, page.url(), errors);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
