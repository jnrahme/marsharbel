const { test, expect } = require('@playwright/test');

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
