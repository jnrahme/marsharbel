import { readFile, writeFile, mkdir, mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
const fields = ['name','prayer','reflection','alt','line'];
const common = ['language','silence','minute','three','five','stop','done','source','amen','novena','instruction'];

export function validate(records, catalogs) {
  const ids = new Set(), routes = new Set();
  for (const { id, address, picture, status } of records) {
    if (!/^[a-z]+$/.test(id ?? '') || ids.has(id) || routes.has(address)
      || !/^\/light\/[a-z-]{1,14}$/.test(address) || !['draft','live'].includes(status)
      || !/^[\w/-]+\.png$/.test(picture ?? '') || picture.startsWith('/')) {
      throw Error('Invalid or duplicate candle: ' + id);
    }
    ids.add(id);
    routes.add(address);
    for (const [lang, copy] of Object.entries(catalogs)) {
      for (const key of [...fields, ...common]) {
        const value = fields.includes(key) ? copy[id]?.[key] : copy[key];
        if (typeof value !== 'string' || !value.trim()) throw Error([lang,id,key].join('.'));
      }
    }
  }
}

// The English store shows only the labels. Prayer URLs and text stay off public listings.
export async function candleDesigns(escape) {
  const { candles } = await json('content/candles/candles.json');
  const en = await json('locales/en/candles.json');
  validate(candles, {en});
  const live = candles.filter(item => item.status === 'live');
  if (!live.length) throw Error('The candle shelf needs at least one released design');
  return live.map(({id}, index) => {
    const name = escape(en[id].name);
    const base = './media/store/candles/' + id;
    return `<input class="sr" type="radio" name="candle-design" id="design-${id}" value="${id}"${index ? '' : ' checked'} />
        <label for="design-${id}" title="${name}">
          <img loading="lazy" src="${base}-portrait.webp" width="160" height="200" alt="" />
          <span class="sr">${name}</span>
        </label>
        <figure>
          <div class="candle-niche">
            <img class="candle-jar" src="${base}-preview.webp" width="576" height="720" loading="lazy" alt="${escape(en[id].alt)}" />
          </div>
          <figcaption>${name}<em>${escape(en[id].line)}</em></figcaption>
        </figure>`;
  }).join('\n        ');
}

export async function buildCandles({ preview, check, escape }) {
  const { candles } = await json('content/candles/candles.json');
  const { locales, pageMirrors } = await json('locales/registry.json');
  const catalogs = {};
  for (const lang of Object.keys(locales)) catalogs[lang] = await json('locales/' + lang + '/candles.json');
  validate(candles, catalogs);
  const root = preview ? await mkdtemp(path.join(tmpdir(), 'prayer-candles-')) : '.';
  const template = await readFile('src/pages/candle.tpl', 'utf8');
  const outputs = new Map();
  for (const { id, address, status } of candles) {
    const art = await readFile('content/candles/' + id + '.webp');
    if (!preview && status !== 'live') continue;
    const messages = {};
    const options = Object.entries(locales).map(([lang, locale]) => {
      const copy = catalogs[lang];
      messages[lang] = {
        ...Object.fromEntries(common.map(key => [key, copy[key]])), ...copy[id],
        dir: locale.direction,
        href: pageMirrors['saint-charbel-novena-master'].routes[lang] ?? '/saint-charbel-novena'
      };
      return '<option value="' + escape(lang) + '">' + escape(locale.nativeName) + '</option>';
    }).join('');
    const html = template.replace(/{{(\w+)}}/g, (_, key) => {
      if (key === 'messages') return JSON.stringify(messages).replaceAll('<', '\\u003c');
      if (key === 'options') return options;
      if (key === 'art') return address + '.webp';
      if (!(key in messages.en)) throw Error(key);
      return escape(messages.en[key]);
    });
    outputs.set(address.slice(1) + '.html', Buffer.from(html));
    outputs.set(address.slice(1) + '.webp', art);
  }
  for (const file of await readdir(path.join(root,'light')).catch(e => {
    if (e.code !== 'ENOENT') throw e;
    return [];
  })) {
    if (!outputs.has('light/' + file)) throw Error('Unexpected candle output: ' + file);
  }
  if (outputs.size) await mkdir(path.join(root,'light'), {recursive:true});
  for (const [file, data] of outputs) {
    const dest = path.join(root,file);
    if (check) {
      if (!(await readFile(dest)).equals(data)) throw Error('Stale ' + file);
    } else await writeFile(dest,data);
  }
  if (preview) console.log(root);
}
