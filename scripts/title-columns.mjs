import { markQa } from './qa/qa_marker.cjs';
// node scripts/title-columns.mjs <port> : the widths of a title column (in its own letters) in which no title of the prayer pages takes another number of lines while its letters are on their way.
// For styles.css, `--fit` and `max-inline-size` of the prayer rooms, when a new title fails in tests/prayer-room.spec.js. Prints the safe ranges; take the middle of a wide one.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const port = Number(process.argv[2]); if (!port) throw Error('Which port does the site stand on? npm run dev prints it.');
const pages = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8').matchAll(/<loc>https:\/\/marsharbel\.com(\/[^<]*)<\/loc>/g), browser = markQa(await chromium.launch()), page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route(url => url.hostname !== '127.0.0.1' || /\.(js|mp[34]|webp|avif|jpg|png)$/.test(url.pathname), route => route.abort());
const all = { title: [], label: [] };
for (const [, path] of pages) {
  if (/^\/(ar|hi|th|zh-Hans)\//.test(path) || !(await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'load' })).ok()) continue;
  const found = await page.evaluate(async () => {
    const h = document.querySelector('main > .hero > h1'), k = document.querySelector('main > .hero > .kicker'); if (!h || !getComputedStyle(h).getPropertyValue('--fit')) return null;
    const g = document.createElement('canvas').getContext('2d'), runs = async (e, face, scale, space) => { // The width of every run of words, in em.
      const style = getComputedStyle(e), text = e.textContent.replace(/\s+/g, ' ').trim(), words = (style.textTransform === 'uppercase' ? text.toUpperCase() : text).split(' '); await document.fonts.load(`700 100px ${face}`, text); g.font = `${style.fontWeight} 100px ${face}`;
      return words.map((_, i) => words.map((_, j) => { const run = words.slice(i, j + 1).join(' '); return j < i ? 0 : g.measureText(run).width / 100 * scale + run.length * space; }));
    };
    return { title: [await runs(h, "'Cormorant Garamond'", 1, 0), await runs(h, "'Room Title'", 1, 0)], label: k && [await runs(k, 'Manrope', 1, .045), await runs(k, "'Room Label'", 1, .045)] };
  });
  if (found) for (const kind of ['title', 'label']) if (found[kind]) all[kind].push(found[kind]);
}
await browser.close();
const lines = (runs, column) => { let n = 0; for (let i = 0; i < runs.length; n++) { let j = i; if (runs[i][i] > column) return Infinity; while (j + 1 < runs.length && runs[i][j + 1] <= column) j++; i = j + 1; } return n; };
for (const [kind, from, to] of [['title', 5, 15], ['label', 7.8, 26]]) {
  const safe = []; for (let c = from; c < to; c += .005) if (all[kind].every(([real, late]) => lines(real, c) === lines(late, c))) { const last = safe.at(-1); if (last && c - last[1] < .0075) last[1] = c; else safe.push([c, c]); }
  console.log(`${kind}, ${all[kind].length} pages:`, safe.filter(([a, b]) => b - a > .03).map(([a, b]) => `${a.toFixed(3)} to ${b.toFixed(3)}`).join(', '));
}
