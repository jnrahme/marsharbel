const { test, expect } = require('@playwright/test');

const quiet = page => page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
const listen = page => page.addInitScript(() => {
  window.said = [];
  const voice = { cancel() {}, getVoices: () => [], speaking: false, speak(u) { window.said.push([u.text, u.lang]); setTimeout(() => u.onend && u.onend(), window.slow || 1); } };
  Object.defineProperty(window, 'speechSynthesis', { value: voice });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
});

for (const [route, lang, begin, label] of [['/saint-charbel-prayer-for-the-sick', 'en', 'Saint Charbel Prayer for the Sick', 'Read Aloud'], ['/ar/saint-charbel-prayer-for-healing', 'ar', 'صلاة القديس شربل من أجل الشفاء', 'اقرأ بصوت عالٍ']]) {
  test(`Read Aloud says the prayers and nothing else on ${route}`, async ({ page }) => {
    await quiet(page); await listen(page);
    await page.goto(route);
    const button = page.locator('.read-aloud-btn'), questions = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(s => [...s.textContent.matchAll(/"@type":\s*"Question",\s*"name":\s*"([^"]+)"/g)].map(m => m[1])));
    await button.click();
    await expect(button).toHaveText(label, { timeout: 15000 });
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    const said = await page.evaluate(() => window.said), all = said.map(s => s[0]).join('\n');
    expect(said[0][0]).toBe(begin);
    expect(said.length).toBeGreaterThan(10);
    expect(Math.max(...said.map(s => s[0].length)), 'short enough for every voice').toBeLessThan(400);
    expect(new Set(said.map(s => s[1]))).toEqual(new Set([lang]));
    for (const other of [label, 'Wikimedia', 'CC BY', ...questions]) expect(all).not.toContain(other);
  });
}

test('Read Aloud leaves out sources and lists of links, and the titles above them', async ({ page }) => {
  await quiet(page); await listen(page);
  await page.goto('/mary-who-goes-ahead-prayer');
  const button = page.locator('.read-aloud-btn');
  await button.click();
  await expect(button).toHaveText('Read Aloud', { timeout: 15000 });
  const said = await page.evaluate(() => window.said.map(s => s[0]));
  expect(said.join('\n')).toContain('Hail Mary, full of grace');
  for (const other of ['Sources', 'USCCB', 'Instagram reel']) expect(said.join('\n')).not.toContain(other);
});

test('Read Aloud never shows English words on an Arabic button, and a second tap ends it', async ({ page }) => {
  await quiet(page); await listen(page);
  await page.addInitScript(() => { window.slow = 60000; });
  await page.goto('/ar/saint-charbel-prayer-for-healing');
  const button = page.locator('.read-aloud-btn');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toHaveText('\u25A0 اقرأ بصوت عالٍ');
  await button.click();
  await expect(button).toHaveText('اقرأ بصوت عالٍ');
  expect(await page.evaluate(() => window.said.length)).toBe(1);
});

test('while a prayer sounds, the space bar presses the button it stands on and Escape closes the menu only', async ({ page }) => {
  await quiet(page);
  await page.goto('/mysteries/joyful-2');
  await page.waitForLoadState('load');
  await page.locator('#start-prayer').click();
  const player = page.locator('.floating-audio');
  await expect(player).toHaveClass(/\bon\b/);
  const auto = page.locator('#auto-timer-toggle'), before = await auto.textContent();
  await auto.focus();
  await page.keyboard.press('Space');
  await expect(auto, 'the button was pressed').not.toHaveText(before);
  const menu = page.locator('.sc-menu-btn').first();
  await page.evaluate(() => scrollTo(0, 0));
  await menu.click();
  await expect(page.locator('html')).toHaveClass(/sc-menu-open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveClass(/sc-menu-open/);
  await page.waitForTimeout(200);
  await expect(player, 'the prayer goes on').toHaveClass(/\bon\b/);
  await page.locator('main h1').click();
  await page.keyboard.press('Escape');
  await expect(player, 'with nothing open, Escape ends it').not.toHaveClass(/\bon\b/);
});

test('the settings of a book open and close with two taps on the same place', async ({ page }) => {
  await quiet(page);
  await page.goto('/story');
  await page.waitForLoadState('load');
  const summary = page.locator('.story-settings summary'), box = page.locator('details.story-settings');
  await expect(summary).toBeVisible();
  await page.waitForTimeout(400);
  const at = await summary.boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2;
  await page.mouse.click(x, y);
  await expect(box).toHaveAttribute('open', '');
  await page.mouse.click(x, y);
  await expect(box).not.toHaveAttribute('open', '');
});

test('a year does not count up from nothing', async ({ page }) => {
  await quiet(page);
  await page.addInitScript(() => { window.years = new Set(); addEventListener('DOMContentLoaded', () => new MutationObserver(() => document.querySelectorAll('[data-count="1965"], [data-count="1898"]').forEach(e => window.years.add(e.textContent))).observe(document.body, { subtree: true, childList: true, characterData: true })); });
  await page.goto('/miracles/');
  for (const year of ['1965', '1898']) {
    await page.locator(`[data-count="${year}"]`).scrollIntoViewIfNeeded();
    await expect(page.locator(`[data-count="${year}"]`)).toHaveText(year);
  }
  expect([...await page.evaluate(() => [...window.years])].filter(y => !['1965', '1898'].includes(y))).toEqual([]);
});

for (const route of ['/miracles/', '/ar/miracles/', '/de/miracles/']) test('years and printed figures are accurate before scrolling ' + route, async ({ page }) => {
  await quiet(page);
  await page.goto(route);
  const figures = page.locator('[data-count]');
  const read = () => figures.evaluateAll(counters => counters.map(el => el.textContent.replaceAll(',', '')));
  const expected = ['3', '1965', '1977', '29680+', '10%', '1898'];
  expect((await read()).filter((_, i) => [1, 2, 5].includes(i))).toEqual(['1965', '1977', '1898']);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  expect(await read()).toEqual(expected);
  await figures.last().scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await read()).toEqual(expected);
});
