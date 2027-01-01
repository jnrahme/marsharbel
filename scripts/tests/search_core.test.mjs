import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const core = createRequire(import.meta.url)('../../search-core.js');

const rows = [
  ['/saint-charbel-prayer-for-healing', 'Prayer for Healing - Saint Charbel', 'A prayer asking Saint Charbel to intercede for healing.', 'Prayer for Healing · How to pray', 'Pray with trust. Saint Charbel healed many sick people at Annaya.', 0.8],
  ['/saint-charbel-novena', 'Saint Charbel Novena', 'Nine days of prayer.', 'Day one · Day two', 'Begin the novena on the 15th. Healing and peace.', 0.9],
  ['/annaya-tour', 'Annaya Tour', 'Visit the hermitage and tomb.', 'Hermitage', 'Walk to the hermitage above the monastery.', 0.7],
];
const idx = core.prepare(rows);

test('title match outranks body match', () => {
  const r = core.search(idx, 'healing');
  assert.equal(r[0].doc.url, '/saint-charbel-prayer-for-healing');
  assert.equal(r.length, 2);
});
test('a page with every word comes first, and one missing word does not empty the list', () => {
  assert.equal(core.search(idx, 'novena healing')[0].doc.url, '/saint-charbel-novena');
  assert.equal(core.search(idx, 'healing hermitage')[0].doc.url, '/annaya-tour'); // The rarer word decides.
  assert.equal(core.search(idx, 'zebra').length, 0);
});
test('accents, case and sharp s fold', () => {
  assert.equal(core.fold('Ärger Straße ŁÓDŹ Café'), 'arger strasse lodz cafe');
});
test('arabic diacritics, alef forms and ta marbuta fold', () => {
  assert.equal(core.fold('صَلاةٌ'), core.fold('صلاه'));
  assert.equal(core.fold('أنطونيوس'), core.fold('انطونيوس'));
});
test('indic combining signs are kept', () => {
  assert.notEqual(core.fold('प्रार्थना'), core.fold('प्रारथना'));
  assert.ok(core.fold('प्रार्थना').includes('\u094d'));
});
test('one typo is tolerated on longer words', () => {
  assert.equal(core.search(idx, 'hermitge')[0].doc.url, '/annaya-tour');
});
test('short query is ignored, single han char allowed', () => {
  assert.equal(core.search(idx, 'a').length, 0);
  const zh = core.prepare([['/zh', '圣沙贝尔祈祷', '', '', '治愈', 0.5]]);
  assert.equal(core.search(zh, '祈').length, 1);
  assert.equal(core.search(zh, '祈祷').length, 1);
});
test('thai substring matches without spaces', () => {
  const th = core.prepare([['/th', 'คำอธิษฐานนักบุญชาร์เบล', '', '', '', 0.5]]);
  assert.equal(core.search(th, 'อธิษฐาน').length, 1);
});
test('snippet maps highlight ranges to the original text', () => {
  const r = core.search(idx, 'sick')[0];
  const s = core.snippet(r.doc, r.tokens, 80);
  assert.ok(s.ranges.length >= 1);
  assert.equal(s.text.slice(s.ranges[0][0], s.ranges[0][1]).toLowerCase(), 'sick');
});
test('snippet ranges survive folded characters', () => {
  const d = core.prepare([['/x', 'Straße', 'Die Straße zur Einsiedelei führt über Fußwege.', '', '', 0.5]])[0];
  const s = core.snippet(d, ['strasse'], 80);
  assert.equal(s.text.slice(s.ranges[0][0], s.ranges[0][1]), 'Straße');
});
test('priority breaks ties', () => {
  const a = core.prepare([['/a', 'Prayer', '', '', '', 0.5], ['/b', 'Prayer', '', '', '', 0.9]]);
  assert.equal(core.search(a, 'prayer')[0].doc.url, '/b');
});
test('empty and punctuation-only queries return nothing', () => {
  assert.equal(core.search(idx, '').length, 0);
  assert.equal(core.search(idx, '  ?! ').length, 0);
});

test('reserved object-key words remain searchable tokens', () => {
  for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const expected = core.fold(word).match(/[\p{L}\p{N}\p{M}]+/gu);
    assert.deepEqual(core.tokens(word), expected);
    assert.deepEqual(core.tokens(`${word} ${word}`), expected);
    const docs = core.prepare([['/reserved', word, '', '', '', 0.5]]);
    assert.equal(core.search(docs, word)[0].doc.url, '/reserved');
  }
});

// The questions of visitors, asked of the real index: the right page is among the first three.
const real = code => core.prepare(JSON.parse(readFileSync(new URL(`../../search-index/${code}.json`, import.meta.url), 'utf8')));
for (const [code, questions] of Object.entries({
  en: { 'when is his feast': '/saint-charbel-feast-day', 'prayer for my sick son': '/saint-charbel-prayer-for-the-sick', 'how to get to annaya': '/visit-annaya', noveena: '/saint-charbel-novena', 'padre pyo': '/st-padre-pio', alcohol: '/saint-charbel-prayer-for-addiction', tomb: '/saint-charbel-tomb', exam: '/saint-charbel-prayer-for-students', 'nouhad el chami': '/miracles/nohad-el-shami', 'bedtime story': '/stories' },
  es: { 'oración por mi hijo enfermo': '/es/oraciones', 'cuando es su fiesta': '/es/fiesta' }, de: { 'Gebet für meine kranke Mutter': '/de/gebete', 'Rosenkranz beten': '/de/rosenkranz' },
  fr: { 'prière pour un malade': '/fr/prieres' }, ar: { 'صلاة لابني المريض': '/ar/saint-charbel-prayer-for-healing', 'عيد مار شربل': '/ar/feast-day' }, pl: { rozaniec: '/pl/rozaniec' },
})) test(`visitors find their page: ${code}`, () => {
  const pages = real(code);
  for (const [question, page] of Object.entries(questions)) {
    const first = core.search(pages, question, 12).slice(0, 3).map(h => h.doc.url);
    assert.ok(first.includes(page), `${question}: ${first.join(' ')}`);
  }
});
test('every way to write his name finds the page about him', () => {
  const pages = real('en');
  for (const name of ['charbel', 'Saint Charbel', 'st sharbel', 'Šarbel']) assert.ok(core.search(pages, name, 12).slice(0, 3).some(h => h.doc.url === '/saint-charbel'), name);
});
test('who asks only for him finds the page about him first, in every language', () => {
  const first = (code, question) => core.search(real(code), question, 12)[0].doc.url;
  for (const question of ['charbel', 'saint charbel', 'who is saint charbel', 'who is charbel', 'st sharbel']) assert.equal(first('en', question), '/saint-charbel', question);
  for (const [code, questions] of Object.entries({ fr: ['saint charbel', 'st charbel', 'qui est saint charbel'], de: ['charbel', 'Wer war der heilige Charbel'], es: ['san charbel'], it: ['san charbel'], pt: ['são charbel'], pl: ['święty szarbel', 'św. charbel'], ru: ['святой шарбель'], ar: ['شربل', 'مار شربل'], hi: ['शरबेल'], th: ['ชาร์เบล'], 'zh-Hans': ['圣夏尔贝勒'] })) {
    for (const question of questions) assert.equal(first(code, question), `/${code}/`, `${code}: ${question}`);
  }
});
test('a word that no page knows does not decide', () => {
  assert.match(core.search(real('en'), 'prayer for a zeppelin', 12)[0].doc.url, /prayer/);
  assert.equal(core.search(real('en'), 'zeppelin', 12).length, 0);
});
test('a short word is not marked inside another one', () => {
  const [doc] = core.prepare([['/x', 'Milestones of St Rafqa', 'Milestones of St Rafqa', '', '', 0.5]]);
  assert.deepEqual(core.snippet(doc, ['st'], 80).ranges, [[14, 16]]);
  assert.deepEqual(core.titleRanges(doc, ['st']), [[14, 16]]);
});
test('the main page comes before the short guide', () => {
  assert.equal(core.search(real('en'), 'novena', 12)[0].doc.url, '/saint-charbel-novena');
});
test('a short word inside another one is no hit', () => {
  const pages = core.prepare([['/this', 'This Thistle', '', '', '', 0.5], ['/is', 'Is', '', '', '', 0.5]]);
  assert.deepEqual(core.search(pages, 'is').map(h => h.doc.url), ['/is']);
});

for (const [lang, question, place] of [
  ['en', 'Wadi Qadisha', '/qadisha-valley'],
  ['en', 'Wadi Kadisha', '/qadisha-valley'],
  ['en', 'Wadi Qannoubine', '/qannoubine-monastery'],
  ['de', 'Wadi Qannoubine', '/de/qannoubine-monastery'],
]) test('find the place by name in ' + lang + ' for ' + question, () => {
  const results = core.search(real(lang), question, 12).slice(0, 3).map(hit => hit.doc.url);
  assert.ok(results.includes(place), results.join(' '));
});

test('library excerpts omit the verse and hidden finder keywords', () => {
  const rows = JSON.parse(readFileSync(new URL('../../search-index/en.json', import.meta.url), 'utf8'));
  const body = rows.find(row => row[0] === '/prayer-library')[4];
  assert.ok(!body.includes('give thee peace') && !body.includes('Prayer page sick illness'));
});
test('the library contributes its landscape without the decorative rim', () => {
  const images = readFileSync(new URL('../../sitemap-images.xml', import.meta.url), 'utf8');
  assert.ok(images.includes('/valley-wide.webp'));
  assert.ok(!images.includes('/valley-wide-rim.webp'));
});
