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
            const card = el.closest('.doors-photo');
            if (card && (box.top < card.getBoundingClientRect().top - 2 || box.bottom > card.getBoundingClientRect().bottom + 2)) found.push(`cut: ${words}`);
          }
          return found;
        })).map(fault => `${width}px ${size} ${fault}`));
      }
    }
    expect(wrong).toEqual([]);
  });
}

// The prayer card, the first card, the gallery and the letter count their columns in letters. Pixels put the date over the prayer, and left the first card a column of two letters on a small computer.
for (const path of ['/', '/de/', '/ar/']) {
  test(`large letters on a computer never lie over each other ${path}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'sizes are set inside the test');
    test.setTimeout(90000);
    await page.route(url => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname), route => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const wrong = [];
    for (const width of [700, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path, { waitUntil: 'load' });
      for (const size of ['100%', '150%', '200%']) {
        await page.evaluate(size => document.documentElement.style.setProperty('font-size', size, 'important'), size);
        await page.waitForTimeout(300);
        wrong.push(...(await page.evaluate(() => {
          const found = [];
          for (const card of document.querySelectorAll('#start-here, #monthly-prayer, .home-letter, .home-gallery-card, .sc-latest-episode')) {
            const texts = [];
            for (const el of card.querySelectorAll('*')) {
              const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim());
              if (!nodes.length || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
              const letter = parseFloat(getComputedStyle(el).fontSize), words = nodes.map(n => n.data.trim()).join(' ');
              /* The letters stand in the middle of their line, and only they count. */
              const lines = nodes.flatMap(n => { const range = document.createRange(); range.selectNodeContents(n); return [...range.getClientRects()]; }).filter(r => r.width > 2 && r.height > 2)
                .map(r => { const middle = (r.top + r.bottom) / 2, half = Math.min(r.height, letter * .8) / 2; return { left: r.left, right: r.right, top: middle - half, bottom: middle + half }; });
              if (!lines.length) continue;
              const wide = Math.max(...lines.map(r => r.right)) - Math.min(...lines.map(r => r.left));
              if (lines.length > 5 && wide < letter * 5) found.push(`only ${(wide / letter).toFixed(1)} letters wide: ${words.slice(0, 30)}`);
              texts.push({ words, lines });
            }
            texts.forEach((a, i) => texts.slice(i + 1).forEach(b => {
              if (a.lines.some(x => b.lines.some(y => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2))) found.push(`over each other: ${a.words.slice(0, 24)} and ${b.words.slice(0, 24)}`);
            }));
          }
          return found;
        })).map(fault => `${width}px ${size} ${fault}`));
      }
    }
    expect(wrong).toEqual([]);
  });
}
