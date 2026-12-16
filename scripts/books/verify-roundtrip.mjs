#!/usr/bin/env node
// Proves the feed is lossless against the legacy sources (storybook.js + *-story-data.js):
// every page title/body/prayer/heart, illustration path and audio clip path must match.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ANNUNCIATION, BASE, VOICE_ID, projectAnnunciationAudio } from './annunciation-audio-feed.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
function block(src, name) {
  const m = new RegExp(`const ${name} = `).exec(src); let i = m.index + m[0].length;
  const open = src[i], close = open === '{' ? '}' : ']'; let d = 0, q = null, e = false, j = i;
  for (; j < src.length; j++) { const c = src[j]; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === q) q = null; continue; } if ('"\'`'.includes(c)) { q = c; continue; } if (c === open) d++; else if (c === close && --d === 0) { j++; break; } }
  return vm.runInNewContext('(' + src.slice(i, j) + ')', { window: {} });
}
const sb = read('storybook.js');
const VOICE = block(sb, 'VOICE_PACKS');
const legacy = { charbel: block(sb, 'STORIES').en, pio: block(sb, 'PIO_STORY_EN'), jpii: block(sb, 'JPII_STORY_EN') };
// Only the Rosary runtime owns this recorded pack. Keep the classical source for all other checks.
const VOICE_ROSARY = block(read('storybook-rosary.js'), 'VOICE_PACKS');
function clipsForAnnunciationEn(classicPacks, rosaryPacks, feed) {
  const clips = packs => (packs[ANNUNCIATION]?.en ?? []).filter(pack => pack.type === 'clips');
  assert.equal(clips(classicPacks).length, 0, 'Annunciation EN clips belong to the Rosary player, not the classic player');
  const rosary = clips(rosaryPacks);
  assert.equal(rosary.length, 1, 'Annunciation EN requires exactly one Rosary clips pack');
  const pack = rosary[0];
  const base = (pack.base || '').replace(/^\.\//, '');
  assert.equal(pack.id, VOICE_ID, 'Annunciation player voice ID differs');
  assert.equal(base, BASE, 'Annunciation player audio base differs');
  assert.equal(feed.slug, ANNUNCIATION, 'Annunciation feed is the wrong book');
  assert.equal(feed.locale, 'en', 'Annunciation feed is the wrong locale');
  assert.equal(feed.voices.length, 1, 'Annunciation feed requires exactly one voice');
  assert.equal(feed.voices[0].id, pack.id, 'Annunciation feed and Rosary player voice IDs differ');
  assert.equal(feed.voices[0].base, base, 'Annunciation feed and Rosary player audio bases differ');
  return pack;
}
const files = { francis: 'francis-story-data.js', joseph: 'joseph-story-data.js', anthony: 'anthony-story-data.js', therese: 'therese-story-data.js', massabki: 'massabki-story-data.js', teresa: 'mother-teresa-story-data.js', rafqa: 'rafqa-story-data.js', 'charbel-v2': 'charbel-v2-story-data.js', magdalene: 'magdalene-story-data.js', sergius: 'sergius-bacchus-story-data.js', maroun: 'maroun-story-data.js', jude: 'jude-story-data.js', marina: 'marina-story-data.js', peter: 'peter-story-data.js', hardini: 'hardini-story-data.js', augustine: 'augustine-story-data.js', veronica: 'veronica-giuliani-story-data.js', 'joyful-annunciation': 'joyful-annunciation-story-data.js', 'joyful-visitation': 'joyful-visitation-story-data.js', 'joyful-nativity': 'joyful-nativity-story-data.js', 'joyful-presentation': 'joyful-presentation-story-data.js', 'joyful-finding-temple': 'joyful-finding-temple-story-data.js', 'luminous-baptism': 'luminous-baptism-story-data.js', 'luminous-cana': 'luminous-cana-story-data.js', 'luminous-proclamation': 'luminous-proclamation-story-data.js', 'luminous-transfiguration': 'luminous-transfiguration-story-data.js', 'luminous-eucharist': 'luminous-eucharist-story-data.js', 'sorrowful-agony-garden': 'sorrowful-agony-garden-story-data.js', 'sorrowful-scourging': 'sorrowful-scourging-story-data.js', 'sorrowful-crowning-thorns': 'sorrowful-crowning-thorns-story-data.js', 'sorrowful-carrying-cross': 'sorrowful-carrying-cross-story-data.js', 'sorrowful-crucifixion': 'sorrowful-crucifixion-story-data.js', 'glorious-resurrection': 'glorious-resurrection-story-data.js', 'glorious-ascension': 'glorious-ascension-story-data.js', 'glorious-pentecost': 'glorious-pentecost-story-data.js', 'glorious-assumption': 'glorious-assumption-story-data.js', 'glorious-coronation': 'glorious-coronation-story-data.js' };
for (const [id, f] of Object.entries(files)) { const w = {}; vm.runInNewContext(read(f), { window: w }); legacy[id] = Object.values(w)[0]; }
// Veronica localized editions: per-locale globals from the pinned EN/AR file and the
// generated i18n file, keyed as veronica:<locale> for per-locale feed comparison.
{
  const w = {};
  vm.runInNewContext(read('veronica-giuliani-story-data.js'), { window: w });
  vm.runInNewContext(read('veronica-giuliani-story-i18n-data.js'), { window: w });
  for (const [k, v] of Object.entries(w)) {
    const loc = k === 'VERONICA_STORY_ZH_HANS' ? 'zh-Hans' : k.replace('VERONICA_STORY_', '').toLowerCase();
    legacy[`veronica:${loc}`] = v;
  }
}
// Rosary mysteries localized editions: per-locale globals from each generated
// <slug>-story-i18n-data.js, keyed as <slug>:<locale> for per-locale feed comparison.
{
  const rosary = Object.keys(files).filter(s => /^(joyful|luminous|sorrowful|glorious)-/.test(s));
  for (const slug of rosary) {
    const w = {};
    vm.runInNewContext(read(`${slug}-story-i18n-data.js`), { window: w });
    const prefix = slug.replace(/-/g, '_').toUpperCase() + '_STORY_';
    for (const [k, v] of Object.entries(w)) {
      const loc = k === `${prefix}ZH_HANS` ? 'zh-Hans' : k.slice(prefix.length).toLowerCase();
      legacy[`${slug}:${loc}`] = v;
    }
  }
}
// Audio comparison factored out so the self-test can prove it is not vacuous.
function audioExpected(base, srcPage) {
  return base === null && !srcPage.audio ? '' : `${base}/${srcPage.audio}`;
}
function audioActual(book, feedPage) {
  return feedPage.audio ? book.assets[feedPage.audio].path : '';
}
// Negative fixtures: the audio check must catch a MISSING clip (source page has audio,
// feed page has none) and WRONG audio (paths differ), and stay quiet for a match and
// for books with no clip pack at all. Runs on every invocation; a vacuous check fails the run.
function selfTest() {
  const book = { assets: { a1: { path: 'media/storybook-x/audio/en/p01.mp3' } } };
  const cases = [
    ['missing clip caught', audioExpected('media/storybook-x/audio/en', { audio: 'p01.mp3' }) !== audioActual({ assets: {} }, {}), true],
    ['wrong audio caught', audioExpected('media/storybook-x/audio/en', { audio: 'p02.mp3' }) !== audioActual(book, { audio: 'a1' }), true],
    ['matching audio passes', audioExpected('media/storybook-x/audio/en', { audio: 'p01.mp3' }) === audioActual(book, { audio: 'a1' }), true],
    ['no clip pack stays quiet', audioExpected(null, {}) === audioActual(book, {}), true],
  ];
  const failed = cases.filter(([, ok, want]) => ok !== want).map(([name]) => name);
  if (failed.length) { console.error(`roundtrip self-test failed: ${failed.join(', ')}`); process.exit(1); }
  const feed = JSON.parse(read(`api/v1/books/${ANNUNCIATION}/en.json`));
  const source = { dir: ANNUNCIATION, ...JSON.parse(read(`content/books/${ANNUNCIATION}/book.json`)) };
  const manifest = JSON.parse(read('storybook-audio-manifest.json'));
  const durations = JSON.parse(read('scripts/data/audio-decoded-durations.json'));
  const readBytes = file => fs.readFileSync(path.join(ROOT, file));
  const clipPack = () => structuredClone(VOICE_ROSARY[ANNUNCIATION]);
  const badVoice = clipPack();
  badVoice.en.find(pack => pack.type === 'clips').id = 'wrong-voice';
  assert.throws(() => clipsForAnnunciationEn(VOICE, { [ANNUNCIATION]: badVoice }, feed), /voice ID differs/);
  assert.throws(() => clipsForAnnunciationEn({ [ANNUNCIATION]: clipPack() }, {}, feed), /not the classic player/);
  const duplicated = clipPack();
  duplicated.en.push(duplicated.en.find(pack => pack.type === 'clips'));
  assert.throws(() => clipsForAnnunciationEn(VOICE, { [ANNUNCIATION]: duplicated }, feed), /exactly one Rosary clips pack/);
  const project = (book, loc, data, media = readBytes) => projectAnnunciationAudio(book, loc, data, durations, media);
  assert.equal(project(source, 'en', manifest).assets.length, 4);
  assert.throws(() => project({ ...source, slug: 'joyful-visitation' }, 'en', manifest), /wrong book/);
  assert.throws(() => project(source, 'ar', manifest), /wrong book or locale/);
  const wrongPage = structuredClone(source);
  wrongPage.pages[0].id = source.pages[1].id;
  assert.throws(() => project(wrongPage, 'en', manifest), /wrong page binding/);
  const withMutation = (mutate, error) => {
    const changed = structuredClone(manifest);
    const languages = changed.books[ANNUNCIATION].languages;
    mutate(languages, languages.en.channels[VOICE_ID]);
    assert.throws(() => project(source, 'en', changed), error);
  };
  withMutation((_, clips) => { delete clips.pages['1']; }, /missing or extra clip/);
  withMutation((_, clips) => { clips.pages['5'] = clips.pages['4']; }, /missing or extra clip/);
  withMutation((_, clips) => { clips.pages['1'] = clips.pages['2']; }, /wrong clip path/);
  withMutation((langs, clips) => { langs.ar.channels[VOICE_ID] = clips; }, /extra clip channel or locale/);
  withMutation((langs, clips) => { langs.en.channels.unapproved = clips; }, /extra clip channel or locale/);
  assert.throws(() => project(source, 'en', manifest, () => Buffer.from('not the approved recording')), /media bytes differ/);
  console.log(`roundtrip self-test: ${cases.length} audio comparisons plus Annunciation projection and scope controls green`);
}
selfTest();
const manifest = JSON.parse(read('api/v1/manifest.json'));
let pages = 0, bad = 0;
for (const mb of manifest.books) {
  for (const feedLocale of (mb.locales || ['en'])) {
  const book = JSON.parse(read(`api/v1/books/${mb.slug}/${feedLocale}.json`));
  const sid = JSON.parse(read(`content/books/${mb.slug}/book.json`)).legacyStoryId;
  const src = legacy[feedLocale === 'en' ? sid : `${sid}:${feedLocale}`] || legacy[sid];
  if (src.length !== book.pages.length) { console.error(`${mb.slug}: page count ${src.length} vs ${book.pages.length}`); bad++; continue; }
  const clips = (sid === 'joyful-annunciation' && feedLocale === 'en')
    ? clipsForAnnunciationEn(VOICE, VOICE_ROSARY, book)
    : (VOICE[sid] ? VOICE[sid].en.find(v => v.type === 'clips') : null);
  const base = clips ? clips.base.replace(/^\.\//, '') : null;
  src.forEach((p, i) => {
    const g = book.pages[i]; pages++;
    const chk = (a, b, w) => { if ((a || '') !== (b || '')) { console.error(`${mb.slug} p${i + 1} ${w} differs`); bad++; } };
    chk(p.title, g.title, 'title'); chk(p.body, g.body, 'body'); chk(p.prayer, g.prayer, 'prayer'); chk(p.heart, g.heart, 'heart');
    chk(p.illustration.replace(/^\.\//, ''), book.assets[g.image].path, 'image');
    chk(audioExpected(base, p), audioActual(book, g), 'audio');
  });
  }
}
console.log(`roundtrip: ${manifest.books.length} books, ${pages} pages, ${bad} differences`);
process.exit(bad ? 1 : 0);
