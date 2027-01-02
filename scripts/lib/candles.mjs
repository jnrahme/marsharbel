import { readFile, writeFile, mkdir, mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const json = async file => JSON.parse(await readFile(file, 'utf8'));
const common = ['language','silence','minute','three','five','stop','done','source','amen','novena','instruction'];
const original = ['name','line','prayer','reflection','alt'];
const calendar = 'https://static1.squarespace.com/static/5d47453b7563de000171d864/t/6aa1cc5111b35d250cf8c53f/1788988497056/Eparchial%2BDesk%2BCalendar%2B2027.pdf';
const martyrs = 'https://www.catholic-resources.info/Lectionary/2002USL-Masses-Commons.htm';
const pick = (copy, keys) => Object.fromEntries(keys.map(key => [key, copy?.[key]]));

function messagesFor({ id, legacy, reading, commonMartyrs }, copy) {
  if (legacy) return { ...pick(copy, common), ...pick(copy[id], original) };
  const passage = copy.readings?.[reading];
  return {
    ...pick(copy, common.filter(key => !['source','amen'].includes(key))),
    ...pick(copy[id], ['name','alt','invocation']),
    line: passage?.reference, prayer: passage?.verse, edition: copy.edition,
    source: commonMartyrs ? copy.commonMartyrs : copy.feast, litany: copy.litany, litanyUrl: copy.litanyUrl
  };
}

export function validate(records, catalogs) {
  const ids = new Set(), routes = new Set();
  for (const record of records) {
    const { id, address, picture, status, languages, legacy, calendarPage } = record;
    if (!/^[a-z]+$/.test(id ?? '') || ids.has(id) || routes.has(address)
      || !/^\/light\/[a-z-]{1,14}$/.test(address) || !['draft','live'].includes(status)
      || !/^(?:[\w-]+\/)*[\w-]+\.(?:png|webp)$/.test(picture ?? '')
      || !Array.isArray(languages) || languages[0] !== 'en' || new Set(languages).size !== languages.length) {
      throw Error('Invalid or duplicate candle: ' + id);
    }
    if (!legacy && (!Number.isInteger(calendarPage) || calendarPage < 1)) throw Error(id + ': missing calendar page');
    ids.add(id);
    routes.add(address);
    for (const lang of languages) {
      if (!Object.hasOwn(catalogs, lang)) throw Error(id + ': missing locale ' + lang);
      if (!legacy && !/^https:\/\/[^/\s]+\/\S+$/.test(catalogs[lang].litanyUrl))
        throw Error(lang + ': invalid litany address');
      for (const [key, value] of Object.entries(messagesFor(record, catalogs[lang]))) {
        if (typeof value !== 'string' || !value.trim()) throw Error([lang,id,key].join('.'));
      }
    }
  }
}

function originalPages(candles, locales) {
  return candles.map(record => ({ ...record, legacy: true, languages: Object.keys(locales) }));
}

// The English store shows only the labels. Prayer URLs and text stay off public listings.
export async function candleDesigns(escape) {
  const { candles } = await json('content/candles/candles.json');
  const en = await json('locales/en/candles.json');
  validate(originalPages(candles, {en}), {en});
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
  const { candles, pages } = await json('content/candles/candles.json');
  const { locales, pageMirrors } = await json('locales/registry.json');
  const catalogs = {};
  for (const lang of Object.keys(locales)) catalogs[lang] = await json('locales/' + lang + '/candles.json');
  const records = [...originalPages(candles, locales), ...pages];
  validate(records, catalogs);
  const root = preview ? await mkdtemp(path.join(tmpdir(), 'prayer-candles-')) : '.';
  const template = await readFile('src/pages/candle.tpl', 'utf8');
  const outputs = new Map();
  for (const record of records) {
    const { id, address, status, languages, legacy, commonMartyrs, calendarPage } = record;
    const art = await readFile('content/candles/' + id + '.webp');
    if (!preview && status !== 'live') continue;
    const messages = {};
    const options = languages.map(lang => {
      const locale = locales[lang];
      const novena = pageMirrors['saint-charbel-novena-master'];
      const href = novena.discoveryRoutes[lang] ?? (legacy ? novena.english : '');
      messages[lang] = { ...messagesFor(record, catalogs[lang]), dir: locale.direction, href };
      return '<option value="' + escape(lang) + '">' + escape(locale.nativeName) + '</option>';
    }).join('');
    // Preserve the original five pages byte for byte.
    const sections = legacy ? ['original', 'oldTimer'] : ['sourced', 'timer'];
    const page = template.replace(/<!--(sourced|original|oldTimer|timer)-->([\s\S]*?)<!--\/\1-->/g,
      (_, section, body) => sections.includes(section) ? body : '');
    const html = page.replace(/{{(\w+)}}/g, (_, key) => {
      if (key === 'messages') return JSON.stringify(messages).replaceAll('<', '\\u003c');
      if (key === 'options') return options;
      if (key === 'lectionary') return escape(commonMartyrs ? martyrs : calendar + '#page=' + calendarPage);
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
