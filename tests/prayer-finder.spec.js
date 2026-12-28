const { test, expect } = require('@playwright/test');

// These tests intercept the index, including offline and delayed responses.
test.use({ serviceWorkers: 'block' });

// A sentence found nothing, because every word had to stand on a card: "my son is sick", "my mother", "cancer".
const first = page => page.locator('.prayer-finder-card:visible a').first().getAttribute('href');
for (const [route, questions] of [
  ['/prayer-library', { 'my son is sick': 'the-sick', 'my mother is sick': 'the-sick', 'hospital operation': 'the-sick', cancer: 'healing', alcohol: 'addiction', exam: 'students', depresion: 'depression', baby: 'pregnancy' }],
  ['/ar/prayer-library', { 'ابني مريض': 'the-sick', 'سرطان': 'healing', 'قلق': 'anxiety', 'امتحان': 'students' }],
]) {
  test(`the prayer finder understands a sentence on ${route}`, async ({ page }) => {
    await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
    await page.goto(route);
    const cards = await page.locator('.prayer-finder-card').count(), field = page.locator('#prayer-finder-q');
    for (const [question, answer] of Object.entries(questions)) {
      await field.fill(question);
      await expect.poll(() => first(page), question).toContain(answer);
    }
    await field.fill('zzzzqqq');
    await expect(page.locator('#prayer-finder-empty')).toBeVisible();
    await field.fill('');
    await expect(page.locator('.prayer-finder-card:visible')).toHaveCount(cards);
    expect(await first(page), 'the old order comes back').toContain('the-sick');
  });
}

test('without the engine the finder still shows cards with one of the words', async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) || /search-(core|index)/.test(url.pathname), r => r.abort());
  await page.goto('/prayer-library');
  await page.locator('#prayer-finder-q').fill('my son is sick');
  await expect.poll(() => first(page)).toContain('the-sick');
});

for (const route of ['/prayer-library', '/ar/prayer-library']) test(`the first letter, and words the engine has not answered yet, leave the cards on ${route}`, async ({ page }) => {
  let go; const held = new Promise(done => { go = done; });
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.route(/\/search-index\//, async r => { await held; await r.fallback(); });
  await page.goto(route);
  const cards = page.locator('.prayer-finder-card:visible'), field = page.locator('#prayer-finder-q'), none = page.locator('#prayer-finder-empty'), all = await cards.count();
  for (const typed of ['s', 'my', 'anxeity']) {
    await field.fill(typed);
    await expect(cards, `${typed}, before the answer`).not.toHaveCount(0);
    await expect(none).toBeHidden();
  }
  go();
  if (route === '/prayer-library') await expect.poll(() => first(page), 'anxeity').toContain('anxiety');
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    await field.fill(letter);
    expect(await cards.count(), letter).toBeGreaterThan(0);
    await expect(none).toBeHidden();
  }
  await field.fill('zzzzqqq');
  await expect(none).toBeVisible();
  await field.fill('');
  await expect(cards).toHaveCount(all);
});

test('Enter waits for the ranked result and a late response respects a change of focus', async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  for (const moveAway of [false, true]) {
    let release;
    const held = new Promise(resolve => { release = resolve; });
    let intercepted = false;
    await page.route('**/search-index/en.json', async route => {
      intercepted = true;
      await held;
      await route.continue();
    }, { times: 1 });
    await page.goto('/prayer-library');
    const field = page.locator('#prayer-finder-q');
    const gotIndex = page.waitForResponse('**/search-index/en.json');
    await field.fill('cancer');
    await expect.poll(() => intercepted).toBe(true);
    await field.press('Enter');
    await expect(field).toBeFocused();
    const clear = page.locator('.prayer-finder-clear');
    if (moveAway) await clear.focus();
    release();
    await gotIndex;
    await expect.poll(() => first(page)).toContain('healing');
    await expect(moveAway ? clear : page.locator('.prayer-finder-card:visible a').first()).toBeFocused();
  }
});

test('a delayed result keeps the focused card stable and refreshes on return to the field', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.route('**/search-index/en.json', async route => { await held; await route.continue(); });
  await page.goto('/prayer-library');
  const field = page.locator('#prayer-finder-q');
  const clear = page.locator('.prayer-finder-clear');
  const firstCard = page.locator('.prayer-finder-card:visible a').first();
  await expect(clear).toBeAttached();
  const response = page.waitForResponse('**/search-index/en.json');
  await field.fill('cancer');
  await field.press('Tab');
  await expect(clear).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(firstCard).toBeFocused();
  expect(await first(page)).toContain('the-sick');
  release();
  await (await response).finished();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(firstCard).toBeFocused();
  expect(await first(page)).toContain('the-sick');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await field.press('Enter');
  await expect(firstCard).toBeFocused();
  expect(await first(page)).toContain('healing');
});

for (const route of ['/prayer-library', '/ar/prayer-library']) test('short numeric keywords remain searchable on ' + route, async ({ page }) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.goto(route);
  const field = page.locator('#prayer-finder-q');
  for (const keyword of ['9', '٩', '۹']) {
    await field.fill(keyword);
    await expect(page.locator('.prayer-finder-card:visible')).toHaveCount(1);
    expect(await first(page)).toContain('novena');
    await field.press('Enter');
    await expect(page.locator('.prayer-finder-card:visible a').first()).toBeFocused();
  }
});
