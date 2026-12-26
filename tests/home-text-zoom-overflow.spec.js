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
