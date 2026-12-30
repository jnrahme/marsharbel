const { test, expect } = require('@playwright/test');

test.beforeEach(({ page }) => page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort()));

test('the way back closes the picture and leaves the visitor in the gallery', async ({ page }) => {
  await page.goto('/travel');
  await page.goto('/gallery');
  const picture = page.locator('#gallery-lightbox');
  await page.locator('.gallery-item').nth(2).click();
  await expect(picture).toBeVisible();
  await page.goBack();
  await expect(picture).toBeHidden();
  await expect(page).toHaveURL(/\/gallery$/);
  await page.locator('.gallery-item').nth(2).click();
  await page.locator('#lightbox-close').click();
  await expect(picture).toBeHidden();
  await page.locator('.gallery-item').nth(1).click();
  await page.keyboard.press('Escape');
  await expect(picture).toBeHidden();
  /* Forward shows the picture again, so no step is empty. */
  await page.goForward();
  await expect(picture).toBeVisible();
  await page.goBack();
  await expect(picture).toBeHidden();
  await page.goBack();
  await expect(page, 'no step is left over').toHaveURL(/\/travel$/);
});

test('Forward finds the picture that was open last, also after a reload', async ({ page }) => {
  await page.goto('/gallery');
  const shown = () => page.locator('#lightbox-image').getAttribute('src'), picture = page.locator('#gallery-lightbox');
  await page.locator('.gallery-item').nth(3).click();
  await page.locator('#lightbox-next').click();
  const fifth = await shown();
  expect(fifth).toBe(await page.locator('.gallery-item').nth(4).getAttribute('href'));
  await page.goBack();
  await expect(picture).toBeHidden();
  await page.goForward();
  await expect(picture).toBeVisible();
  expect(await shown()).toBe(fifth);
  await page.reload();
  await expect(picture).toBeHidden();
  await expect.poll(() => page.evaluate(() => Boolean(history.state && history.state.galleryPicture))).toBe(false);
  await page.goForward();
  await expect(picture).toBeVisible();
  expect(await shown()).toBe(fifth);
  await page.keyboard.press('Escape');
  await expect(page.locator('.gallery-item').nth(4)).toBeFocused();
});

test('the words stand below the picture, never on it', async ({ page }) => {
  await page.goto('/gallery');
  const count = await page.locator('.gallery-item').count();
  await page.locator('.gallery-item').first().click();
  for (let n = 0; n < count; n++) {
    await expect.poll(() => page.evaluate(() => {
      const picture = document.querySelector('#lightbox-image'), box = picture.getBoundingClientRect(), words = document.querySelector('#lightbox-caption').getBoundingClientRect(), close = document.querySelector('#lightbox-close').getBoundingClientRect();
      return picture.complete && picture.naturalWidth > 0 && box.top >= close.bottom - 1 && box.bottom <= words.top + 1 && box.height > 60 && words.bottom <= innerHeight + 1;
    }), `picture ${n + 1}`).toBe(true);
    await page.locator('#lightbox-next').click();
  }
});

for (const route of ['/gallery', '/ar/gallery']) {
  test('Back from another document returns to the open photo on ' + route, async ({ page }) => {
    const address = route + '#gallery-image-3';
    await page.goto('/travel');
    await page.goto(address);
    const card = page.locator('.gallery-item').nth(2);
    const picture = page.locator('#gallery-lightbox');
    const src = await card.getAttribute('href');
    await card.click();
    await expect(picture).toBeVisible();
    if (route === '/gallery') {
      await page.keyboard.press('/');
      await page.locator('.scs-open .scs-input').fill('prayer');
      await page.locator('.scs-open a[href="/prayer-library"]').first().click();
    } else {
      await page.goto('/prayer-library');
    }
    await expect(page).toHaveURL(/\/prayer-library$/);
    await page.goBack();
    await expect(page).toHaveURL(address);
    await expect(picture).toBeVisible();
    await expect(page.locator('#lightbox-close')).toBeFocused();
    await expect(page.locator('#lightbox-image')).toHaveAttribute('src', src);
    await page.goForward();
    await expect(page).toHaveURL(/\/prayer-library$/);
    await page.goBack();
    await expect(picture).toBeVisible();
    await expect(page.locator('#lightbox-close')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => history.state?.galleryPicture ?? null)).toBeNull();
    await expect(card).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/\/travel$/);
  });

  test('a long caption leaves the photo and controls usable at double text size on ' + route, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await page.goto(route + '#gallery-image-3');
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await page.locator('.gallery-item').nth(4).click();
    const caption = page.locator('#lightbox-caption');
    const image = page.locator('#lightbox-image');
    await expect(caption).toHaveCSS('font-size', '28px');
    await image.evaluate(async img => { await document.fonts.ready; await img.decode(); });
    expect(await page.evaluate(() => [innerWidth, innerHeight, getComputedStyle(document.documentElement).fontSize]))
      .toEqual([320, 480, '32px']);
    const box = await image.boundingBox();
    expect(box.height).toBeGreaterThan(100);
    expect(box.width).toBeGreaterThan(80);
    for (const id of ['image', 'caption', 'close', 'prev', 'next']) {
      await expect(page.locator('#lightbox-' + id)).toBeInViewport({ ratio: 0.99 });
    }
    const text = await caption.boundingBox();
    expect(text.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
    expect(text.y + text.height).toBeLessThanOrEqual((await page.locator('#lightbox-next').boundingBox()).y + 1);
    await expect(page.locator('#lightbox-close')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(caption).toBeFocused();
    await page.keyboard.press('End');
    await expect.poll(() => caption.evaluate(p => p.scrollTop > 0 && p.scrollTop + p.clientHeight >= p.scrollHeight - 1)).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.locator('#lightbox-close')).toBeFocused();
    await page.locator('#lightbox-next').click();
    await expect(image).toHaveAttribute('src', await page.locator('.gallery-item').nth(5).getAttribute('href'));
    expect(await caption.evaluate(p => p.scrollTop)).toBe(0);
    await page.locator('#lightbox-prev').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.gallery-item').nth(4)).toBeFocused();
    await expect(page.locator('.gallery-item').nth(4)).toBeInViewport();
  });

  test('search owns the keyboard over an open photo on ' + route, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('.scs-trigger').first()).toBeAttached();
    await page.locator('.gallery-item').nth(4).click();
    const picture = page.locator('#gallery-lightbox');
    await expect(picture).toBeVisible();
    const number = () => page.evaluate(() => history.state.galleryPicture);
    const shown = () => page.locator('#lightbox-image').getAttribute('src');
    const fifth = await shown();
    await page.keyboard.press('/');
    const input = page.locator('.scs-open .scs-input');
    await expect(input).toBeFocused();
    await input.fill('abc');
    await page.keyboard.press('ArrowLeft');
    expect(await number()).toBe(5);
    expect(await shown()).toBe(fifth);
    await page.keyboard.press('Tab');
    await expect(page.locator('.scs-open :focus')).toHaveCount(1);
    await page.keyboard.press('Shift+Tab');
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(input).toHaveCount(0);
    await expect(picture).toBeVisible();
    await expect(page.locator('#lightbox-close')).toBeFocused();
    expect(await number()).toBe(5);
    await page.keyboard.press('ArrowLeft');
    expect(await number()).toBe(4);
    await page.keyboard.press('Escape');
    await expect(picture).toBeHidden();
    await expect(page.locator('.gallery-item').nth(4)).toBeFocused();
  });
}

for (const route of ['/gallery', '/ar/gallery']) test('history changes dismiss search before moving focus to or from a photo on ' + route, async ({ page }) => {
  await page.goto(route);
  await expect(page.locator('.scs-trigger').first()).toBeAttached();
  const fifth = page.locator('.gallery-item').nth(4);
  const panel = page.locator('#gallery-lightbox');
  const input = page.locator('.scs-open .scs-input');
  await fifth.click();
  await page.keyboard.press('/');
  await expect(input).toBeFocused();
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(input).toHaveCount(0);
  await expect(fifth).toBeFocused();
  await page.keyboard.press('/');
  await expect(input).toBeFocused();
  await page.goForward();
  await expect(panel).toBeVisible();
  await expect(input).toHaveCount(0);
  await expect(page.locator('#lightbox-close')).toBeFocused();
  expect(await page.evaluate(() => history.state.galleryPicture)).toBe(5);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(fifth).toBeFocused();
});
