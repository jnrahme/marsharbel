// WCAG 1.4.4 / 1.4.10: at 200% text size the home intro, news, letter and monthly-prayer blocks
// must stay inside their own box and the page must not scroll sideways.
const { test, expect } = require('@playwright/test');

for (const path of ['/', '/de/', '/ar/']) {
  for (const width of [390, 768, 1100, 1280]) {
    test(`home blocks at 200% text ${path} ${width}px`, async ({ page }, info) => {
      test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
      await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path, { waitUntil: 'load' });
      await page.addStyleTag({ content: 'html{font-size:200% !important}' });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const out = [];
        for (const c of document.querySelectorAll('.monthly-prayer,.home-intro-band,.home-news,.home-letter')) {
          const cb = c.getBoundingClientRect();
          for (const e of c.querySelectorAll('*')) {
            const b = e.getBoundingClientRect();
            if (b.width && getComputedStyle(e).position !== 'absolute' && (b.right > cb.right + 1 || b.left < cb.left - 1)) {
              out.push(`${c.className.split(' ')[0]} > ${e.className || e.tagName}`);
            }
          }
        }
        return { out, iw: innerWidth, sw: document.documentElement.scrollWidth };
      });
      expect(m.out, 'items past their block edge').toEqual([]);
      expect(m.sw, 'page scrolls sideways').toBeLessThanOrEqual(m.iw + 1);
      if (path === '/') {
        const collisions = await page.evaluate(() => {
          const strip = document.querySelector('[data-charbel-files-latest-episode]');
          // The strip is an EN-only feature; other homepages do not exercise it.
          if (!strip) return [];
          const title = strip.querySelector('#latest-episode-title');
          const label = strip.querySelector('.sc-latest-episode-label');
          const watch = strip.querySelector('.sc-latest-episode-action');
          const card = strip.querySelector('.sc-latest-episode-card');
          const media = strip.querySelector('.sc-latest-episode-media');
          const credit = strip.querySelector('.sc-latest-episode-credit');
          const intro = strip.nextElementSibling;
          const fits = (outer, inner) => inner.left >= outer.left - 1 && inner.right <= outer.right + 1 &&
            inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
          const intersects = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 &&
            a.top < b.bottom - 1 && a.bottom > b.top + 1;
          const original = title.textContent;
          const failures = [];
          for (const zoom of [100, 200]) {
            document.documentElement.style.setProperty('font-size', `${zoom}%`, 'important');
            for (const [lang, dir, text] of [
              ['en', 'ltr', original],
              ['de', 'ltr', 'Papst Paul VI. sprach den heiligen Scharbel heilig und nannte sein außergewöhnlich beeindruckendes Leben rätselhaft'],
              ['ar', 'rtl', 'أعلن البابا قداسة مار شربل ثم وصف حياته بالمحيّرة'],
              ['en', 'ltr', 'UnbreakableDocumentaryNameRepeatedUnbreakableDocumentaryNameRepeated'],
            ]) {
              strip.setAttribute('lang', lang);
              strip.setAttribute('dir', dir);
              title.textContent = text;
              const box = card.getBoundingClientRect(), tb = title.getBoundingClientRect(),
                lb = label.getBoundingClientRect(), mb = media.getBoundingClientRect(), wb = watch.getBoundingClientRect();
              if (![tb, lb, mb].every(rect => fits(box, rect)) ||
                  (wb.width && (!fits(box, wb) || intersects(tb, wb) || intersects(lb, wb))) ||
                  intersects(tb, mb) || intersects(lb, mb) || title.scrollWidth > title.clientWidth + 1 ||
                  credit.getBoundingClientRect().bottom > intro.getBoundingClientRect().top + 1) {
                failures.push(`${zoom}% ${lang} ${dir}`);
              }
            }
          }
          return failures;
        });
        expect(collisions, 'watch strip fits without overlaps at normal size and text zoom').toEqual([]);
      }
    });
  }
}

// Two columns that stay beside each other leave no room for words. Then a caption becomes a column of letters, or a name is cut by its card.
for (const path of ['/', '/de/', '/ar/']) {
  test(`large letters make no column of letters and cut no name ${path}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    test.setTimeout(90000);
    await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const wrong = [];
    for (const width of [360, 390, 820]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path, { waitUntil: 'load' });
      for (const size of ['150%', '200%']) {
        await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), size);
        await page.waitForTimeout(300);
        wrong.push(...(await page.evaluate(() => {
          const found = [];
          for (const el of document.querySelectorAll('main :is(figcaption, h2, h3, p, span, a, small)')) {
            const words = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' ').trim();
            if (words.length < 12 || !el.checkVisibility({ visibilityProperty: true })) continue;
            const range = document.createRange();
            range.selectNodeContents(el);
            const box = range.getBoundingClientRect(), letter = parseFloat(getComputedStyle(el).fontSize);
            /* Seven letters in a line are little, two are a column. */
            if (box.width < letter * 1.9 && box.height > letter * 8) found.push(`column of letters: ${words.slice(0, 30)}`);
            const card = el.closest('.doors-window');
            if (card && (box.top < card.getBoundingClientRect().top - 2 || box.bottom > card.getBoundingClientRect().bottom + 2)) found.push(`cut: ${words}`);
          }
          return found;
        })).map(fault => `${width}px ${size} ${fault}`));
      }
    }
    expect(wrong).toEqual([]);
  });
}

// Every part of the homepage counts its columns in letters. Pixels put the date over the prayer, cut the words of two cards, and pushed the buttons of the opening out of the window:
// most of all just above 820 px, where the wide layout begins, and in the languages with long words.
for (const path of ['/', '/de/', '/ar/', '/pt/', '/ru/']) {
  test(`with large letters every word stays in the window and in its card, and over no other word ${path}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    test.setTimeout(90000);
    await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'load' });
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }); // Else some words keep their old size for a moment.
    await page.evaluate(() => { document.querySelector('.monthly-prayer-guide').open = true; return document.fonts.ready; });
    const wrong = [];
    for (const width of [700, 821, 1025, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const size of ['100%', '150%', '200%']) {
        const found = await page.evaluate(async size => {
          document.documentElement.style.setProperty('font-size', size, 'important');
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); // The page notices the new size with its next picture.
          const found = [], wide = document.documentElement.clientWidth;
          for (const part of document.querySelectorAll('main > *, .footer')) {
            const texts = [];
            for (const el of part.querySelectorAll('*')) {
              const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim());
              if (!nodes.length || el.closest('.sr-only, .visually-hidden, svg, [aria-hidden="true"], select') || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
              if (getComputedStyle(el).clipPath === 'inset(50%)') continue; // Words for listeners only: "(Englisch)" behind a link that shows "EN".
              const letter = parseFloat(getComputedStyle(el).fontSize), words = nodes.map(n => n.data.trim()).join(' ').slice(0, 34);
              // The letters stand in the middle of their line, and only they count.
              const lines = nodes.flatMap(n => { const range = document.createRange(); range.selectNodeContents(n); return [...range.getClientRects()]; }).filter(r => r.width > 2 && r.height > 2)
                .map(r => { const middle = (r.top + r.bottom) / 2, half = Math.min(r.height, letter * 0.8) / 2; return { left: r.left, right: r.right, top: middle - half, bottom: middle + half }; });
              if (!lines.length) continue;
              const left = Math.min(...lines.map(r => r.left)), right = Math.max(...lines.map(r => r.right)), top = Math.min(...lines.map(r => r.top)), bottom = Math.max(...lines.map(r => r.bottom));
              if (left < -2 || right > wide + 2) found.push(`outside the window: ${words}`);
              if (new Set(lines.map(r => Math.round(r.top / 4))).size > 5 && right - left < letter * 4) found.push(`a column of letters: ${words}`);
              let card = el, short = false;
              for (; card && card !== document.body; card = card.parentElement) { const style = getComputedStyle(card); if (style.webkitLineClamp !== 'none' || style.textOverflow === 'ellipsis') short = true; if (short || /hidden|clip/.test(style.overflowX + style.overflowY)) break; }
              if (short) continue; // Shortened on purpose.
              const box = card && card !== document.body && card.getBoundingClientRect();
              if (box && (left < box.left - 2 || right > box.right + 2 || top < box.top - 2 || bottom > box.bottom + 2)) found.push(`cut by its card: ${words}`);
              texts.push({ words, lines });
            }
            texts.forEach((a, i) => texts.slice(i + 1).forEach(b => {
              if (a.lines.some(x => b.lines.some(y => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2))) found.push(`over each other: ${a.words} and ${b.words}`);
            }));
          }
          return found;
        }, size);
        wrong.push(...found.map(fault => `${width}px ${size} ${fault}`));
      }
    }
    expect(wrong).toEqual([]);
  });
}

// The empty room beside the words grew with the letters: on the smallest phone two headings stood in columns of two letters, and one button had nine lines. On a computer an arrow stood alone below its link.
for (const path of ['/', '/de/', '/ru/', '/th/']) {
  test(`with letters of 200% the first button and the two picture cards leave room for their words, and no arrow stands alone ${path}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path, { waitUntil: 'load' });
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; } html { font-size: 200% !important; }' });
    await expect(page.locator('html')).toHaveAttribute('data-vg-big', ''); // The look has noticed it.
    const seen = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.home-meet .btn'));
      return {
        button: new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round((r.top + r.bottom) / 12))).size,
        room: [...document.querySelectorAll(':is(#today, #watch-and-listen) .promo-body h3')].map(el => el.clientWidth / parseFloat(getComputedStyle(el).fontSize))
      };
    });
    expect(seen.button, 'lines of the button').toBeLessThanOrEqual(6);
    expect(seen.room).toHaveLength(2);
    for (const letters of seen.room) expect(letters, 'the room of a heading, in letters').toBeGreaterThan(3.2);
    const alone = [];
    for (const width of [390, 768, 821, 1024, 1280]) {
      await page.setViewportSize({ width, height: 768 });
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      alone.push(...(await page.evaluate(() => [...document.querySelectorAll('main .promo-link > span[aria-hidden]')].filter(arrow => {
        const at = arrow.getBoundingClientRect(), range = document.createRange(), walk = document.createTreeWalker(arrow.parentElement, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (arrow.contains(n) || !n.data.trim()) continue; range.selectNodeContents(n); for (const r of range.getClientRects()) if (r.width > 1 && Math.min(r.bottom, at.bottom) - Math.max(r.top, at.top) > 4) return false; }
        return true;
      }).map(arrow => arrow.parentElement.textContent.trim()))).map(words => `${width}px: ${words}`));
    }
    expect(alone, 'arrows alone on a line').toEqual([]);
  });
}

// A browser cuts the Thai word for saint, and many names, in two. <thai-word> keeps them whole; with enlarged letters the card of the saint lets a long name wrap again.
test('Thai headings end between words, and no kept word leaves its card with large letters', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
  await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/th/', { waitUntil: 'load' });
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  await page.evaluate(() => { document.querySelectorAll('details').forEach(fold => { fold.open = true; }); return document.fonts.ready; });
  const wrong = [];
  for (const width of [320, 360, 390, 430, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const size of ['100%', '200%']) {
      const [seen, found] = await page.evaluate(async size => {
        document.documentElement.style.setProperty('font-size', size, 'important');
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const found = [], words = [...document.querySelectorAll('main :is(thai-word, thai-word-wide)')].filter(word => word.checkVisibility());
        for (const word of words) {
          const lines = [...word.getClientRects()].filter(line => line.width > 1), right = Math.max(...lines.map(line => line.right));
          if (size === '100%' && new Set(lines.map(line => Math.round(line.top))).size > 1) found.push(`cut in two: ${word.textContent}`);
          const card = word.closest('.home-saint-info');
          if (right > document.documentElement.clientWidth + 1 || card && right > card.getBoundingClientRect().right + 1) found.push(`outside: ${word.textContent}`);
        }
        return [words.length, found];
      }, size);
      expect(seen, 'kept words on the page').toBeGreaterThan(12);
      wrong.push(...found.map(fault => `${width}px ${size} ${fault}`));
    }
  }
  expect(wrong).toEqual([]);
});
