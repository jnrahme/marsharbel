// One page for every piece that stands in a room of the store, at /store/<Shopify handle>.
// The wording comes from locales/en, the pictures from media/store/shots. Prices, sizes and
// stock never stand in the page: store-product.js asks the shop for them.
import { readFile, readdir } from 'node:fs/promises';

const SITE = 'https://marsharbel.com';
const NOT_SOLD_YET = 'saint-charbel-classic-t-shirt-coming-soon';
const readings = {
  charbel: '/saint-charbel-prayers',
  mary: '/prayer-library#p-hail-mary',
  thorns: '/sorrowful-crowning-thorns',
  gratitude: '/prayer-library#p-gratitude'
};

function reading(handle) {
  if (handle.startsWith('ave-maria-')) return 'mary';
  if (handle.startsWith('jesus-saves-')) return 'thorns';
  if (handle.startsWith('iron-sharpens-iron-')) return 'gratitude';
  return 'charbel';
}

// The rail and the live catalogue also hold pieces without reviewed facts and
// pictures of ours. They get no page.
export function roomPieces(source) {
  return [...source.matchAll(/<li class="line" data-handle="([a-z0-9-]+)" data-kind="([a-z-]+)"([^>]*)>\s*<a class="line-look" href="([^"]+)"/g)]
    .filter(([, handle]) => handle !== NOT_SOLD_YET)
    .map(([, handle, kind, more, href]) => ({ handle, kind, href, shows: /data-shows="([^"]*)"/.exec(more)?.[1] ?? '', topic: reading(handle) }));
}

export async function storeProducts(shop, copy, escape) {
  const source = await readFile('src/pages/store.html', 'utf8');
  const template = await readFile('src/pages/store-product.tpl', 'utf8');
  const promises = /    <section class="promises"[^]*?<\/section>\s*<section class="policies"[^]*?<\/section>/.exec(source)?.[0].replace(/ id="store-policy-[a-z]+"/g, '');
  const items = roomPieces(source), shots = new Set(await readdir('media/store/shots')), pages = new Map();
  if (!promises || !items.length) throw Error('src/pages/store.html: no promises or no pieces for the product pages');
  for (const { handle, kind, href, shows, topic } of items) {
    const file = `store/${handle}.html`;
    const name = shop[`piece.${handle}.name`], about = shop[`piece.${handle}.about`];
    const description = copy[handle + '.description'], detail = copy[handle + '.detail'];
    const facts = Object.keys(shop).filter(key => key.startsWith(`facts.${kind}.`));
    if (href !== '/store/' + handle || pages.has(file) || !name || !about || !description || !detail || !facts.length ||
        !shots.has(handle + '.webp') || !shots.has(handle + '-2.webp')) throw Error(file + ': check link, copy and pictures');
    // One size: its measure is a fact. More sizes: the measures arrive with the sizes that are really sold.
    if (shop['measure.' + kind]) facts.push('measure.' + kind);
    const sizes = Object.keys(shop).filter(key => key.startsWith(`measure.${kind}.`));
    const words = ['list.soon', 'list.out', 'trouble.shop', ...(sizes.length ? sizes : shop['measure.' + kind] ? [] : ['measure.any'])];
    const score = other => (other.topic === topic ? 2 : 0) + (other.kind === kind ? 1 : 0);
    const related = items.filter(p => p.handle !== handle).sort((a, b) => score(b) - score(a)).slice(0, 4);
    const fields = {
      handle, shows, promises, url: SITE + href, image: `${SITE}/media/store/shots/${handle}.webp`,
      name: escape(name), about: escape(about), title: escape(copy.title.replace('{name}', name)),
      description: escape(description), detail: escape(detail),
      devotion: readings[topic], reading: escape(copy[topic]),
      facts: facts.map(key => `          <li>{{copy store ${key}}}</li>`).join('\n'),
      words: words.map(key => `    <p data-word="${key}">{{copy store ${key}}}</p>`).join('\n'),
      related: related.map(p => `        <li><a href="${p.href}"><img src="/media/store/shots/${p.handle}.webp" width="960" height="1200" alt="" loading="lazy" decoding="async" /><span>{{copy store piece.${p.handle}.name}}</span></a></li>`).join('\n')
    };
    pages.set(file, template.replace(/\{\{([a-z]+)\}\}/g, (_, key) => {
      if (!Object.hasOwn(fields, key)) throw Error(file + ': unknown template field ' + key);
      return fields[key];
    }));
  }
  for (const file of await readdir('store')) {
    if (file.endsWith('.html') && !pages.has('store/' + file)) throw Error('Unexpected store page: store/' + file);
  }
  return pages;
}
