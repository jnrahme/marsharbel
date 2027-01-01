const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const book = JSON.parse(fs.readFileSync(path.join(__dirname, '../content/books/lucy-story/en.json'), 'utf8'));

test('Lucy has exact ten-page English reader, distinct art and accessible descriptions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/lucy-story');
  await expect(page.locator('#story-prev')).toBeDisabled();
  for (const [index, entry] of book.pages.entries()) {
    await expect(page.locator('#story-title')).toHaveText(entry.title);
    await expect(page.locator('#story-body')).toHaveText(entry.body);
    await expect(page.locator('#story-illustration img')).toHaveAttribute('alt', entry.alt);
    await expect(page.locator('#story-illustration img')).toHaveAttribute('src', new RegExp(`storybook-lucy/images/page-${String(index + 1).padStart(2, '0')}\\.webp`));
    await page.locator('#story-illustration img').evaluate(image => image.decode());
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const overlap = await page.evaluate(() => {
      const a = document.querySelector('#story-body').getBoundingClientRect();
      const b = document.querySelector('.storybook-controls').getBoundingClientRect();
      return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
    });
    expect(overlap).toBe(false);
    if (index < 9) await page.locator('#story-next').click();
  }
  await expect(page.locator('#story-next')).toBeDisabled();
});

test('Lucy is direct-link only, with an English noindex reader and reload resume', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/stories');
  await expect(page.locator('a[href$="/lucy-story"]')).toHaveCount(0);
  await page.goto('/lucy-story');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^noindex,/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/\/lucy-story$/);
  await expect(page.locator('#story-title')).toHaveText(book.pages[0].title);
  await expect(page.locator('link[hreflang]:not([hreflang="en"]):not([hreflang="x-default"])')).toHaveCount(0);
  await expect(page.locator('main')).toContainText('Prayer does not replace medical care');
  await page.locator('#story-next').click();
  await page.locator('#story-next').click();
  await page.reload();
  await expect(page.locator('#story-resume-banner')).toBeVisible();
  await page.locator('#story-resume-btn').click();
  await expect(page.locator('#story-title')).toHaveText(book.pages[2].title);
  await page.locator('#story-prev').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#story-title')).toHaveText(book.pages[1].title);
});

test('page eight Read Aloud plays the corrected v3 recording', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      window.lucyTestTrack = this;
      return play.apply(this, args);
    };
  });
  await page.goto('/lucy-story');
  for (let i = 0; i < 7; i++) await page.locator('#story-next').click();
  await expect(page.locator('#story-title')).toHaveText(book.pages[7].title);
  const clip = page.waitForResponse(response => /storybook-lucy\/en\/page-08\.mp3(\?|$)/.test(response.url()) && response.request().method() === 'HEAD');
  await page.locator('#story-read').click();
  expect((await clip).ok()).toBe(true);
  await expect.poll(() => page.evaluate(() => window.lucyTestTrack?.currentTime || 0)).toBeGreaterThan(0.35);
  const track = await page.evaluate(() => ({src: window.lucyTestTrack.currentSrc, duration: window.lucyTestTrack.duration}));
  expect(track.src).toMatch(/storybook-lucy\/en\/page-08\.mp3(\?|$)/);
  expect(track.duration).toBeGreaterThan(28.3);
  expect(track.duration).toBeLessThan(28.7);
});
