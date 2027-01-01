// The library of the homepage is an arcade of five windows: a name below each window, one window open at a time, and its links below its own row.
const { test, expect } = require('./helpers/signup-turnstile');

const home = lang => (lang ? `/${lang}/` : '/');
const card = '#library .doors-card';

test.use({ serviceWorkers: 'block' }); // It would answer for the styles that one test changes on their way.

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const visit = async (page, lang, width = 1366, height = 768) => {
  await page.setViewportSize({ width, height });
  await page.goto(home(lang), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
};

// Where everything stands: the view, the name and the button of each window, and the links of the one that is open.
const look = page => page.evaluate(async () => {
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  const box = ({ left, right, top, bottom }) => ({ left, right, top, bottom, middle: (left + right) / 2 });
  const drawn = el => { // The place of ::before, which no list of boxes knows.
    const style = getComputedStyle(el, '::before'), at = el.getBoundingClientRect(), px = name => parseFloat(style[name]) || 0;
    const left = at.left + el.clientLeft + px('left'), top = at.top + el.clientTop + px('top') + px('marginTop');
    return box({ left, right: left + px('width'), top, bottom: top + px('height') });
  };
  const words = el => { const range = document.createRange(); range.selectNodeContents(el); return box(range.getBoundingClientRect()); };
  const windows = [...document.querySelectorAll('#library .doors-card')].map(card => ({
    open: card.open, view: box(card.querySelector('.doors-view').getBoundingClientRect()), name: words(card.querySelector('h3')), button: drawn(card.querySelector('summary')),
  }));
  const rows = [];
  for (const one of windows) { const row = rows.find(row => Math.abs(row[0].view.top - one.view.top) < 4); if (row) row.push(one); else rows.push([one]); }
  const links = document.querySelector('#library .doors-card[open] .doors-links'), grid = box(document.querySelector('#library .doors-grid').getBoundingClientRect());
  return { windows, grid, rows: rows.map(row => row.length), links: links && { ...box(links.getBoundingClientRect()), pointer: drawn(links) }, wide: document.documentElement.scrollWidth - innerWidth };
});

const touch = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

test('five in a row, three and two, two and two and one, or one by one: each name stands below its own window', async ({ page }) => {
  test.setTimeout(150_000);
  for (const lang of ['', 'de', 'ar', 'ru', 'th']) {
    await visit(page, lang);
    for (const [width, letters, rows] of [[1366, 100, [5]], [860, 100, [5]], [834, 100, [3, 2]], [620, 100, [3, 2]], [430, 100, [2, 2, 1]], [360, 100, [2, 2, 1]], [320, 100, [2, 2, 1]], [1366, 200, [3, 2]], [768, 200, [2, 2, 1]], [390, 200, [1, 1, 1, 1, 1]], [320, 200, [1, 1, 1, 1, 1]]]) {
      const where = `${lang || 'en'} ${width} ${letters}%`;
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), `${letters}%`);
      const seen = await look(page);
      expect(seen.rows, where).toEqual(rows);
      expect(seen.wide, `${where}: the page does not scroll sideways`).toBeLessThanOrEqual(0);
      seen.windows.forEach(({ view, name, button }, index) => {
        const which = `${where} window ${index + 1}`;
        for (const part of [view, name, button]) expect(part.left >= seen.grid.left - 1 && part.right <= seen.grid.right + 1, `${which} stays in its room`).toBe(true);
        for (const other of seen.windows) expect(touch(name, other.view) || touch(name, other.button) || (other.name !== name && touch(name, other.name)), `${which}: nothing touches its name`).toBe(false);
        expect(Math.abs(name.middle - view.middle), `${which}: the name stands below the middle`).toBeLessThan(4);
        expect(Math.abs(button.middle - view.middle), `${which}: the button stands at the middle`).toBeLessThan(2);
        expect(Math.abs((button.top + button.bottom) / 2 - view.bottom), `${which}: the button stands on the sill`).toBeLessThan(3);
      });
    }
  }
});

test('the links open below the row of their window, and the pointer shows which one it is', async ({ page }) => {
  test.setTimeout(90_000);
  for (const lang of ['', 'ar']) {
    for (const width of [1366, 768, 390]) {
      await visit(page, lang, width, 900);
      for (const index of [0, 1, 2, 3, 4]) {
        await page.locator(`${card} > summary`).nth(index).click();
        const { windows, links, grid } = await look(page), where = `${lang || 'en'} ${width} window ${index + 1}`;
        expect(windows.map(one => one.open), where).toEqual([0, 1, 2, 3, 4].map(other => other === index)); // One at a time.
        expect(Math.abs(links.pointer.middle - windows[index].view.middle), `${where}: the pointer`).toBeLessThan(3);
        expect(Math.abs(links.left - grid.left) + Math.abs(links.right - grid.right), `${where}: the links take the whole width`).toBeLessThan(2);
        windows.forEach(({ view, name }) => {
          const above = view.top < windows[index].view.top + 4;
          expect(above ? name.bottom <= links.top : view.top >= links.bottom, `${where}: no window and no name lies under the links`).toBe(true);
        });
      }
      await page.locator(`${card} > summary`).nth(4).click(); // Pressed again, it closes.
      expect((await look(page)).windows.some(one => one.open)).toBe(false);
    }
  }
});

test('a pressed window does not jump when another one closes above it, and then its links come into view', async ({ page }) => {
  await visit(page, '', 390, 844);
  await page.locator(`${card} > summary`).first().click();
  await page.locator(`${card} > summary`).nth(2).evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const jump = await page.locator(`${card} > summary`).nth(2).evaluate(el => { const before = el.getBoundingClientRect().top; el.click(); return el.getBoundingClientRect().top - before; });
  expect(Math.abs(jump)).toBeLessThan(2);
  await expect(page.locator(card).nth(0)).toHaveJSProperty('open', false);
  await expect.poll(async () => { const { windows, links } = await look(page); return windows[2].view.top > 60 && links.top < 844 - 90; }).toBe(true);
});

test('in the row of five the page moves only as far as the new links need, also while the old ones are still leaving', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '', 1440, 900);
  await page.locator('#library .doors-grid').evaluate(el => scrollBy({ top: el.getBoundingClientRect().top - 110, behavior: 'instant' }));
  const rest = () => page.evaluate(async () => { // Where the row stands on the screen once nothing moves any more.
    const top = () => Math.round(document.querySelector('#library .doors-view').getBoundingClientRect().top);
    let last, calm = 0;
    while (calm < 12) { await new Promise(requestAnimationFrame); calm = top() === last ? calm + 1 : 0; last = top(); }
    return last;
  });
  for (const index of [0, 1, 2, 3, 4, 0]) {
    const before = await rest();
    await page.locator(`${card} > summary`).nth(index).evaluate(el => el.click());
    await page.waitForTimeout(700); // The old links need .55 s to leave.
    const after = await rest(), { links } = await look(page);
    expect(links.bottom, `window ${index + 1}: its links`).toBeLessThanOrEqual(900);
    expect(Math.abs(after - before) < 2 || links.bottom > 870, `window ${index + 1}: no step that the links do not need (from ${before} to ${after} px, links end at ${links.bottom})`).toBe(true);
    expect(after, `window ${index + 1}: the arch stays below the menu`).toBeGreaterThanOrEqual(95);
  }
});

test('with very large letters the name and the first links stand on the screen together', async ({ page }) => {
  test.setTimeout(90_000);
  for (const [lang, width, height, letters] of [['', 1366, 768, 200], ['de', 1366, 768, 200], ['ar', 1366, 768, 200], ['', 1366, 768, 150], ['de', 390, 844, 200]]) {
    await visit(page, lang, width, height);
    await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), `${letters}%`);
    for (const index of [0, 1, 2, 3, 4]) {
      await page.locator(`${card} > summary`).nth(index).evaluate(el => { el.scrollIntoView({ block: 'center', behavior: 'instant' }); el.click(); });
      await expect.poll(async () => {
        const { windows } = await look(page), first = await page.locator(`${card}[open] .doors-links a`).first().boundingBox();
        return windows[index].name.top > 80 && first.y + first.height < height;
      }, { message: `${lang || 'en'} ${width}x${height} ${letters}% window ${index + 1}` }).toBe(true);
    }
  }
});

test('with the keyboard: the window that has the focus is marked, opens and leads on to its first link', async ({ page }) => {
  await visit(page, '');
  await page.locator(`${card} > summary`).nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab'); // Now the browser knows that a keyboard is in use.
  await expect(page.locator(`${card} > summary`).nth(1)).toBeFocused();
  expect(await page.locator(`${card} > summary`).nth(1).evaluate(el => [getComputedStyle(el).outlineStyle, parseFloat(getComputedStyle(el).outlineWidth) >= 2])).toEqual(['solid', true]);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator(`${card}[open] .doors-links a`).first()).toBeFocused();
});

test('a browser that cannot place the inside of a fold shows the five as a list', async ({ page }) => {
  const plain = async route => route.fulfill({ response: await route.fetch(), body: (await (await route.fetch()).text()).replaceAll('selector(details::details-content)', 'selector(details::no-such-part)') });
  await page.route('**/home.css*', plain);
  for (const [lang, width] of [['', 1366], ['ar', 390]]) {
    await visit(page, lang, width);
    await page.locator(`${card} > summary`).nth(1).click();
    const { rows, wide, windows, links } = await look(page);
    expect([rows, wide <= 0, windows.map(one => one.open)]).toEqual([[1, 1, 1, 1, 1], true, [false, true, false, false, false]]);
    expect([links.top >= windows[1].view.bottom, links.bottom <= windows[2].view.top]).toEqual([true, true]);
  }
});

test('without scripts every window opens and its links can be read', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
  await page.goto('/', { waitUntil: 'load' });
  for (const index of [0, 4]) {
    await page.locator(`${card} > summary`).nth(index).click();
    await expect(page.locator(card).nth(index).locator('.doors-links a').first()).toBeVisible();
  }
  await page.close();
});

test('the lights in the windows live only while the visitor lets the page move', async ({ page }) => {
  const lights = () => page.evaluate(() => document.getAnimations().filter(one => /^doors-(breathe|flame|sun)$/.test(one.animationName) && one.playState === 'running').length);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, '');
  const stop = page.locator('#sc-bar .sc-motion');
  await expect(stop).toBeVisible();
  await expect.poll(lights).toBe(5);
  await stop.click();
  await expect.poll(lights).toBe(0);
  await page.locator(`${card} > summary`).first().click();
  await expect(page.locator(`${card}[open] .doors-links a`).first()).toBeVisible();
  await stop.click();
  await expect.poll(lights).toBe(5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(lights).toBe(0);
});

test('every window shows its picture, and a wide window gets the wide one', async ({ page }) => {
  const tall = ['life', 'tomb', 'prayer', 'places', 'story'], wide = ['life', 'tomb', 'prayer', 'places-wide', 'story-wide'];
  for (const [width, letters, names] of [[1366, 100, tall], [1366, 200, wide], [768, 100, wide], [390, 100, [...tall.slice(0, 4), 'story-wide']], [390, 200, wide]]) {
    await visit(page, '', width);
    await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), `${letters}%`);
    for (const [index, name] of names.entries()) {
      const picture = page.locator(`${card} .doors-view img`).nth(index);
      await picture.scrollIntoViewIfNeeded();
      await expect.poll(() => picture.evaluate(el => [el.complete && el.naturalWidth > 300, el.currentSrc.split('/').pop()]), { message: `${width} ${letters}% ${name}` }).toEqual([true, `window-${name}.webp`]);
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 }); // The same page on a wider screen, with normal letters: back to the tall ones.
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  for (const [index, name] of tall.entries()) await expect.poll(() => page.locator(`${card} .doors-view img`).nth(index).evaluate(el => el.currentSrc.split('/').pop())).toBe(`window-${name}.webp`);
});
