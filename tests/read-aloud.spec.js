const { test, expect } = require('./helpers/signup-turnstile');

test('prayer reading respects the page language, cancellation, and a late voice event', async ({page}) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  await page.addInitScript(() => {
    window.spoken = [];
    Object.defineProperty(window, 'speechSynthesis', {value: {
      cancel() {},
      getVoices: () => [],
      speak(utterance) { window.spoken.push(utterance); }
    }});
    window.SpeechSynthesisUtterance = function(text) { this.text = text; };
  });

  for (const [route, language] of [
    ['/saint-charbel-prayer-for-healing', 'en'],
    ['/st-john-paul-ii-prayer', 'en'],
    ['/ar/saint-charbel-prayer-for-healing', 'ar'],
    ['/fr/mary-who-goes-ahead-prayer', 'fr']
  ]) {
    await page.goto(route);
    const reader = page.locator('.read-aloud-btn');
    const label = (await reader.innerText()).trim();
    await reader.press('Enter');
    await expect(reader).toHaveAttribute('aria-pressed', 'true');
    if (language !== 'en') await expect(reader).toContainText(label);
    await reader.press('Space');
    await expect(reader).toHaveText(label);
    await reader.click();
    const result = await page.evaluate(() => {
      window.spoken[0].onend();
      window.spoken[0].onerror();
      return window.spoken.map(u => u.lang);
    });
    expect(result).toEqual([language, language]);
    await expect(reader).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => window.spoken[1].onerror());
    await expect(reader).toHaveAttribute('aria-pressed', 'false');
    await expect(reader).toHaveText(label);

    await reader.click();
    const reading = await page.evaluate(() => {
      for (let i = 2; i < window.spoken.length && i < 500; i++) window.spoken[i].onend();
      return window.spoken.slice(2).map(u => u.text);
    });
    expect(reading.length).toBeGreaterThan(2);
    expect(reading.length).toBeLessThan(500);
    const spoken = reading.join(' ').replace(/\s+/g, ' ');
    expect(spoken).not.toContain(label);
    const paragraphs = await page.locator('.prayer-card p').allInnerTexts();
    for (const prayer of paragraphs) expect(spoken.replace(/\s/g, '')).toContain(prayer.replace(/\s/g, ''));
    if (language === 'en') expect(spoken).not.toMatch(/Documented Healings|More Prayers|Sources/);
    await expect(reader).toHaveAttribute('aria-pressed', 'false');
    await expect(reader).toHaveText(label);
  }
});

test('missing or interrupted speech leaves the prayer usable', async ({page}) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const failure = location.hash.slice(1);
    const unavailable = () => { throw Error('voice unavailable'); };
    const voice = {getVoices: () => [], speak: unavailable, cancel: () => {}};
    if (failure === 'cancel') voice.cancel = unavailable;
    if (failure === 'missing-method') delete voice.speak;
    Object.defineProperty(window, 'speechSynthesis', {value: failure === 'absent' ? undefined : voice});
    if (failure === 'no-constructor') window.SpeechSynthesisUtterance = undefined;
  });
  for (const failure of ['absent','no-constructor','missing-method','cancel','speak']) {
    await page.goto('/saint-charbel-prayer-for-healing?case=' + failure + '#' + failure);
    const button = page.locator('.read-aloud-btn');
    if (failure === 'speak' || failure === 'cancel') {
      const label = await button.innerText();
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'false');
      await expect(button).toHaveText(label);
    } else {
      await expect(button).toBeHidden();
    }
    await expect(page.locator('.prayer-card').first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
