const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
// The end-of-book card follows the library shelf order in stories.html: next card in the shelf, wrapping at the end.
test('last page suggests the next shelf book, and is hidden before that', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  test.setTimeout(60000);
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'storybook-next-book' }; });
  await page.route(/google-analytics\.com/, r => r.fulfill({ status: 204 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/maroun-story');
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
  await expect(page.locator('.st-next')).toHaveCount(0);
  const count = Number((await page.locator('#story-step').textContent()).match(/of (\d+)/)[1]);
  for (let n = 2; n <= count; n++) await page.locator('#story-next').click();
  const card = page.locator('.st-next');
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('href', /massabki-story$/);
  await expect(card.locator('.st-next-title')).not.toBeEmpty();
  await expect(card.locator('img')).toHaveJSProperty('complete', true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  const axe = await new AxeBuilder({ page }).include('.st-next').analyze();
  expect(axe.violations).toEqual([]);
  await page.locator('#story-prev').click();
  await expect(card).toBeHidden();
});

// The page is written in its own language. The reader changes the numbers in "Page 1 of 4" and never writes English over it.
test('the reader of the mystery books keeps the language of its page', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.setTimeout(90000);
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
  for (const lang of ['ar', 'de', 'es', 'fr', 'it', 'pl', 'pt']) {
    const url = `/${lang}/joyful-nativity`;
    const html = await (await page.request.get(url)).text();
    const written = id => html.match(new RegExp(`id="${id}"[^>]*>([^<]+)<`))[1].trim();
    const said = id => page.locator(`#${id}`);
    const messages = await (await page.request.get(`/locales/${lang}/storybook.json`)).json();
    await page.goto(url);
    await expect(said('story-read'), lang).toHaveText(messages.listen);
    for (const id of ['story-step', 'story-prev', 'story-next', 'story-evidence-title', 'story-reader-toggle']) await expect(said(id), `${lang} ${id}`).toHaveText(written(id));
    await expect(page.locator('#story-voice-pack option').first(), lang).toHaveText(messages.deviceVoice);
    await expect(page.locator('.story-shelf-link'), lang).toHaveText(new RegExp(`^${messages.allStories} [(（].+[)）]$`));
    await said('story-next').click();
    await said('story-next').click();
    await expect(said('story-step'), lang).toHaveText(written('story-step').replace(/\d/, '3'));
    await expect(page.locator('.story-evidence-type').first(), lang).toHaveText(messages.evidenceTypes.documented);
    await page.reload();
    await expect(said('story-resume-text'), lang).toHaveText(written('story-resume-text').replace(/\d/, '3'));
  }
});
