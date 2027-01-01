#!/usr/bin/env node
// /stories shelf from the canonical tree: counts, jump nav, shelf sections and every book card.
//   node scripts/books/shelf.mjs build | --check
// Template: templates/books/shelf-page.html (static copy and head stay hand-written there).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const R = (...p) => path.join(ROOT, ...p);
const mode = process.argv[2] || '--check';
const jread = f => JSON.parse(fs.readFileSync(R(f), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine', 'thirty', 'thirty-one', 'thirty-two', 'thirty-three', 'thirty-four', 'thirty-five', 'thirty-six', 'thirty-seven', 'thirty-eight', 'thirty-nine', 'forty'];

const registry = jread('locales/registry.json');
function hreflang() {
  const cfg = registry.pageMirrors && registry.pageMirrors['stories-master'];
  const site = 'https://marsharbel.com';
  const rows = [['en', '/stories']];
  if (cfg && cfg.renderLocales && cfg.routes) {
    for (const code of cfg.renderLocales) rows.push([code, cfg.routes[code]]);
  }
  rows.push(['x-default', '/stories']);
  return rows.map(([code, path]) => `  <link rel="alternate" hreflang="${code}" href="${site}${path}" />`).join('\n');
}
const dirs = fs.readdirSync(R('content/books')).filter(d => fs.existsSync(R('content/books', d, 'book.json')));
const byId = {};
for (const d of dirs) { const b = jread(`content/books/${d}/book.json`); byId[b.id] = { b, t: jread(`content/books/${d}/en.json`) }; }
const shelves = jread('content/shelves.json').shelves;
const { covers: bindings, pieces } = jread('content/covers.json');
const total = shelves.reduce((n, s) => n + s.books.length, 0);
if (total >= WORDS.length) throw new Error('extend WORDS');

// The cover bears the name alone; what follows a colon stands under the book.
const coverTitle = title => title.split(/\s*[:\uff1a]/)[0];
// The largest letters, as a part of the cover's width, that hold the longest word and leave the painting its room
// (scripts/i18n/stories_shelf.py reckons the same way for the other languages).
function coverType(title, ratio) {
  const words = title.split(' ').map(w => w.length), free = 1.163 - Math.min(.84, .76 / ratio);
  for (let size = .12; size > .08; size -= .005) {
    const room = (.835 - .8 * size) / (.47 * size);
    let lines = 1, line = -1;
    for (const w of words) { if (line + 1 + w > room) { lines++; line = w; } else line += 1 + w; }
    if (Math.max(...words) * 1.07 <= room && lines * 1.02 * size + .25 * size <= free) return +size.toFixed(3);
  }
  return .08;
}
function card(id) {
  const { b, t } = byId[id];
  const cover = b.assets.find(a => a.id === b.cover);
  const bound = bindings[b.slug];
  if (!t.linkLabel) throw new Error(`${b.slug}: en.json needs linkLabel`);
  if (!bound) throw new Error(`${b.slug}: content/covers.json needs its binding`);
  for (const key of ['cloth', 'gold', 'binding', ...(bound.binding === 'half' ? ['spine'] : [])]) if (!bound[key]) throw new Error(`${b.slug}: content/covers.json needs "${key}"`);
  const name = coverTitle(t.title), ratio = cover.width / cover.height;
  const look = `--r:${+ratio.toFixed(3)};--type:${coverType(name, ratio)};--cloth:${bound.cloth};--gold:${bound.gold}${bound.spine ? `;--spine:${bound.spine}` : ''}${bound.arch ? `;--arch:50% 50% 1px 1px/${bound.arch}% ${bound.arch}% 1px 1px` : ''}`;
  return `<article class="promo-card reveal" data-keywords="${esc(t.keywords.join(' '))}" data-binding="${bound.binding}"${bound.living ? ' data-living' : ''} style="${look}">
          <picture data-title="${esc(name)}"><img src="./${cover.path}" width="${cover.width}" height="${cover.height}" alt="${esc(t.coverAlt)}" loading="lazy" decoding="async" /></picture>
          <div class="promo-body">${t.kicker ? `<span class="promo-kicker">${esc(t.kicker)}</span>` : ''}<h4>${esc(t.title)}</h4>
            <p>${esc(t.summary)}</p>
            <a class="promo-link" href="./${b.slug}">${esc(t.linkLabel)} <span aria-hidden="true">&rarr;</span></a>
          </div>
        </article>`;
}
const jump = `      <nav class="shelf-jump" aria-label="Storybook sections">\n${shelves.map(s => `        <a href="#shelf-${s.id}">${esc(s.title)} <span class="shelf-n">${s.books.length}</span></a>`).join('\n')}\n      </nav>`;
// What stands on top of a case: its still picture. /shelf-pieces.js puts the living one in its place (scripts/i18n/stories_shelf.py does the same).
const piece = shelf => {
  const name = pieces[shelf], picture = `/media/shelf/pieces/${name}`;
  if (!name) throw new Error(`content/covers.json: "pieces" needs what stands on the shelf "${shelf}"`);
  for (const end of ['.bin', '.webp', '-n.webp', '-720.webp', '-1080.webp']) if (!fs.existsSync(R(picture.slice(1) + end))) throw new Error(`${shelf}: ${picture}${end} is missing`);
  return `        <div class="shelf-piece" data-piece="${name}" aria-hidden="true"><img src="${picture}-720.webp" srcset="${picture}-720.webp 720w, ${picture}-1080.webp 1080w" sizes="(max-width: 62.5em) 360px, 440px" width="720" height="450" alt="" loading="lazy" decoding="async" /></div>\n`;
};
// The name stands on the wood above the books, the sentence for grown-ups below them.
const sections = shelves.map((s, i) => `      <section class="shelf-section" id="shelf-${s.id}" aria-labelledby="shelf-${s.id}-h">
${i ? piece(s.id) : ''}        <div class="shelf-head"><h3 id="shelf-${s.id}-h">${esc(s.title)}</h3></div>
        <div class="grid-2 promo-grid">
${s.books.map(card).join('\n')}
        </div>
        <p class="shelf-note">${esc(s.description)}</p>
      </section>`);
const out = fs.readFileSync(R('templates/books/shelf-page.html'), 'utf8')
  .replace(/@@count@@/g, String(total)).replace('@@countWord@@', WORDS[total]).replace('@@hreflang@@', () => hreflang()).replace('@@jump@@', () => jump).replace('@@first@@', () => sections[0]).replace('@@second@@', () => sections[1]).replace('@@sections@@', () => sections.slice(2).join('\n'));
const file = R('src/pages/stories.html');
if (mode === 'build') { fs.writeFileSync(file, out); console.log('stories shelf: written'); }
else if (fs.readFileSync(file, 'utf8') !== out) { console.error('differs: src/pages/stories.html (run npm run books:pages)'); process.exit(1); }
else console.log('stories shelf: up to date');
