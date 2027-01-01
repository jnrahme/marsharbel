#!/usr/bin/env node
// Builds storybook-audio-manifest.json: the shared track manifest keyed by
// book -> language -> channel (voice pack) -> page, plus device-speech entries.
// --check regenerates and diffs against the committed manifest and verifies that
// every mapped clip file exists and decodes to a stable duration (fail closed:
// a registered duration that no longer matches is an error, never silently passed).
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const CHECK = process.argv.includes('--check');

// Extract a balanced-brace literal starting at `from` (index of '{')
function literalAt(src, from) {
  let depth = 0, i = from, inStr = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (esc) { esc = false; continue; }
    if (c === '\\') { esc = true; continue; }
    if (inStr) { if (c === inStr) inStr = null; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '{') depth++;
    if (c === '}') { depth--; if (!depth) return src.slice(from, i + 1); }
  }
  throw new Error('unbalanced literal');
}

function loadVoicePacks(playerPath) {
  const src = readFileSync(playerPath, 'utf8');
  const at = src.indexOf('const VOICE_PACKS = {');
  if (at < 0) throw new Error(`VOICE_PACKS not found in ${playerPath}`);
  const literal = literalAt(src, src.indexOf('{', at));
  // QA tooling only: the block is a plain literal with no external references.
  return Function(`"use strict"; return (${literal});`)();
}

function loadStoryGlobal(file) {
  const src = readFileSync(file, 'utf8');
  const win = {};
  Function('window', `"use strict"; ${src}`)(win);
  return win;
}

// Approved browser-decoded durations, keyed by content SHA-256. Sources: production receipts.
const DECODED_REGISTRY_PATH = join(ROOT, 'scripts', 'data', 'audio-decoded-durations.json');
const decodedRegistry = existsSync(DECODED_REGISTRY_PATH)
  ? JSON.parse(readFileSync(DECODED_REGISTRY_PATH, 'utf8'))
  : {};
const DURATION_TOLERANCE_MS = 250;

// MP3 duration by walking the actual frame sequence (VBR-safe; no container trust).
function mp3DurationMs(path) {
  const buf = readFileSync(path);
  const BITRATES = {
    3: [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0], // MPEG1 L3
    2: [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0],     // MPEG2/2.5 L3
    0: [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0]
  };
  const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  const header = i => {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) return null;
    const ver = (buf[i + 1] >> 3) & 3;
    const layer = (buf[i + 1] >> 1) & 3;
    if (layer !== 1 || ver === 1) return null; // Layer III, known version
    const br = BITRATES[ver][(buf[i + 2] >> 4) & 15];
    const sr = RATES[ver][(buf[i + 2] >> 2) & 3];
    if (!br || !sr) return null;
    const pad = (buf[i + 2] >> 1) & 1;
    const frameLen = ver === 3 ? Math.floor((144000 * br) / sr) + pad : Math.floor((72000 * br) / sr) + pad;
    const samples = ver === 3 ? 1152 : 576;
    return { ver, br, sr, frameLen, samples };
  };
  let i = 0;
  // skip ID3v2 if present
  if (buf.length > 10 && buf.slice(0, 3).toString('latin1') === 'ID3') {
    i = 10 + ((buf[6] & 0x7f) << 21) + ((buf[7] & 0x7f) << 14) + ((buf[8] & 0x7f) << 7) + (buf[9] & 0x7f);
  }
  let first = null;
  for (; i < Math.min(buf.length - 4, 65536); i++) { first = header(i); if (first) break; }
  if (!first) return null;
  let frames = 0, samples = 0, pos = i;
  while (pos < buf.length - 4) {
    const h = header(pos);
    if (!h) { pos++; continue; }
    frames++; samples += h.samples; pos += h.frameLen;
  }
  if (!frames) return null;
  return Math.round((samples / first.sr) * 1000);
}


// Players resolve pages from window.<BOOK>_STORY_<LANG> globals (per-slug data files)
// or inline const literals inside storybook.js. Mirror both exactly.
const pageRefCache = {};
function storyGlobalRef(playerPath, bookId, lang) {
  if (!pageRefCache[playerPath]) {
    const src = readFileSync(playerPath, 'utf8');
    const map = {};
    const re = /'([a-z0-9-]+)': \{ en: (?:window\.)?([A-Z0-9_]+)/g;
    let m;
    while ((m = re.exec(src))) map[m[1]] = m[2];
    const re2 = /(\w+): \{ en: (?:window\.)?([A-Z0-9_]+)/g;
    while ((m = re2.exec(src))) map[m[1]] = map[m[1]] || m[2];
    // inline const literals (classic player embeds some books)
    const cre = /const ([A-Z0-9_]+_STORY_[A-Z_]+) = \[/g;
    const consts = [];
    while ((m = cre.exec(src))) consts.push({ name: m[1], at: m.index });
    pageRefCache[playerPath] = { map, src, consts };
  }
  return pageRefCache[playerPath];
}
function resolveStoryPages(bookId, lang) {
  const suffix = `STORY_${lang.toUpperCase().replace(/-/g, '_')}`;
  // 1) per-slug data file globals
  for (const f of [`${bookId}-story-data.js`, `${bookId}-story-i18n-data.js`]) {
    const p = join(ROOT, f);
    if (!existsSync(p)) continue;
    const win = loadStoryGlobal(p);
    const key = Object.keys(win).find(k => k.endsWith(suffix));
    if (key && Array.isArray(win[key]) && win[key].length) return win[key];
  }
  // 2) inline const literals in either player
  for (const player of [join(ROOT, 'storybook.js'), join(ROOT, 'storybook-rosary.js')]) {
    const cache = storyGlobalRef(player, bookId, lang);
    const globalName = cache.map[bookId];
    if (!globalName || !globalName.endsWith(suffix)) continue;
    const at = cache.src.indexOf(`const ${globalName} = [`);
    if (at < 0) continue;
    const literal = literalAt(cache.src, cache.src.indexOf('[', at)).replace(/\[/, '{').replace(/\]$/, '}');
    // array literal: reuse bracket balancing by slicing with a small stack
    const src2 = cache.src;
    let depth = 0, i = src2.indexOf('[', at), inStr = null, esc = false, end = -1;
    for (; i < src2.length; i++) {
      const c = src2[i];
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (inStr) { if (c === inStr) inStr = null; continue; }
      if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
      if (c === '[') depth++;
      if (c === ']') { depth--; if (!depth) { end = i; break; } }
    }
    if (end > 0) {
      try { return Function('"use strict"; return (' + src2.slice(src2.indexOf('[', at), end + 1) + ');')(); } catch (_) { return []; }
    }
  }
  return [];
}


// Per-book locale -> speech language, from the players' own i18n voice tables.
function i18nVoiceTable() {
  const table = {};
  for (const player of [join(ROOT, 'storybook-rosary.js'), join(ROOT, 'storybook.js')]) {
    if (!existsSync(player)) continue;
    const src = readFileSync(player, 'utf8');
    const re = /ROSARY_I18N\[['"]([a-z0-9-]+)['"]\]\s*=\s*(\{[^;]+\});/g;
    let m;
    while ((m = re.exec(src))) {
      try {
        const langs = Function('"use strict"; return (' + m[2] + ');')();
        table[m[1]] = Object.fromEntries(Object.entries(langs).map(([l, cfg]) => [l, cfg.voice]));
      } catch (_) { /* skip unparsable */ }
    }
  }
  return table;
}
const voiceTable = i18nVoiceTable();
function supportedLocalesFor(bookId) {
  return Object.keys(voiceTable[bookId] || { en: 'en-US' });
}
function speechLangFor(bookId, lang) {
  return (voiceTable[bookId] || {})[lang] || (lang === 'ar' ? 'ar-LB' : lang === 'fr' ? 'fr-FR' : 'en-US');
}

const players = [
  { player: join(ROOT, 'storybook-rosary.js'), family: 'rosary' },
  { player: join(ROOT, 'storybook.js'), family: 'classic' }
];

const manifest = { generated: 'deterministic', books: {} };
const errors = [];

for (const { player, family } of players) {
  const packs = loadVoicePacks(player);
  for (const [bookId, langs] of Object.entries(packs)) {
    const book = (manifest.books[bookId] ||= { family, languages: {} });
    for (const [lang, channels] of Object.entries(langs)) {
      const entry = (book.languages[lang] ||= { channels: {} });
      for (const pack of channels) {
        if (pack.type === 'browser') {
          entry.channels[pack.id] = { type: 'device-speech', speechLang: speechLangFor(bookId, lang) };
          continue;
        }
        // Recorded channel: map every page with an audio field to its exact file.
        const base = pack.base.replace(/^\.\//, '');
        const dir = join(ROOT, base);
        const pages = {};
        let records = resolveStoryPages(bookId, lang);
        records.forEach((page, i) => {
          if (!page.audio) return;
          const file = join(dir, page.audio);
          if (!existsSync(file)) { errors.push(`${bookId}/${lang}/${pack.id} page ${i + 1}: missing ${base}/${page.audio}`); return; }
          if (!statSync(file).size) { errors.push(`${bookId}/${lang}/${pack.id} page ${i + 1}: empty ${base}/${page.audio}`); return; }
          const frameSpanMs = mp3DurationMs(file);
          if (frameSpanMs == null) { errors.push(`${bookId}/${lang}/${pack.id} page ${i + 1}: undecodable ${base}/${page.audio}`); return; }
          const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex');
          const entry = { src: `${base}/${page.audio}`, bytes: statSync(file).size, frameSpanMs, sha256 };
          const approved = decodedRegistry[sha256];
          if (approved && typeof approved.decodedMs === 'number') {
            if (Math.abs(approved.decodedMs - frameSpanMs) > DURATION_TOLERANCE_MS) {
              errors.push(`${bookId}/${lang}/${pack.id} page ${i + 1}: approved decoded ${approved.decodedMs}ms vs frame span ${frameSpanMs}ms beyond ${DURATION_TOLERANCE_MS}ms tolerance`);
              return;
            }
            entry.decodedMs = approved.decodedMs;
            entry.durationSource = approved.source || 'receipt';
          }
          pages[String(i + 1)] = entry;
        });
        if (existsSync(dir)) {
          // Unexpected files on disk that no page maps are flagged, not silently ignored.
          for (const f of readdirSync(dir).filter(f => f.endsWith('.mp3'))) {
            if (!Object.values(pages).some(p => p.src.endsWith('/' + f))) {
              entry.channels[pack.id] = entry.channels[pack.id] || {};
              (entry.channels[pack.id].unmapped ||= []).push(`${base}/${f}`);
            }
          }
        }
        entry.channels[pack.id] = { ...(entry.channels[pack.id] || {}), type: 'clips', base, pages };
      }
    }
    // Locale readers beyond the pack list: explicit per-locale device-speech records,
    // each with its own speech language - never a borrowed English record.
    for (const locale of supportedLocalesFor(bookId)) {
      if (!book.languages[locale]) {
        book.languages[locale] = { channels: { browser: { type: 'device-speech', speechLang: speechLangFor(bookId, locale) } } };
      } else if (!Object.values(book.languages[locale].channels).some(c => c.type === 'device-speech')) {
        book.languages[locale].channels.browser = { type: 'device-speech', speechLang: speechLangFor(bookId, locale) };
      }
    }
  }
}

// storybook.js asks for each recording with this number behind its name. It changes with the recordings, so that no browser and no
// delivery network plays old and new pages in one book. The reader of the Rosary books takes the fingerprint of the page from the list.
const clipsOf = book => Object.values(book.languages).flatMap(language => Object.values(language.channels)).filter(c => c.type === 'clips');
const files = [...new Set(Object.values(manifest.books).flatMap(clipsOf).flatMap(c => [...Object.values(c.pages).map(p => p.src), ...(c.unmapped || [])]))].sort();
const number = createHash('sha256').update(files.map(f => createHash('sha256').update(readFileSync(join(ROOT, f))).digest('hex')).join()).digest('hex').slice(0, 8);
const reader = join(ROOT, 'storybook.js'), code = readFileSync(reader, 'utf8'), numbered = code.replace(/(const RECORDINGS = ')\w*(';)/, `$1${number}$2`);
if (!numbered.includes(`const RECORDINGS = '${number}';`)) errors.push('storybook.js: the line with RECORDINGS is missing');

const out = JSON.stringify(manifest, null, 2) + '\n';
const target = join(ROOT, 'storybook-audio-manifest.json');
if (CHECK) {
  const prior = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (prior !== out) errors.push('storybook-audio-manifest.json is stale: run scripts/build-storybook-audio-manifest.mjs');
  if (numbered !== code) errors.push('storybook.js: RECORDINGS is stale: run scripts/build-storybook-audio-manifest.mjs');
}
if (errors.length) {
  console.error(errors.map(e => `ERROR ${e}`).join('\n'));
  process.exit(1);
}
if (!CHECK) writeFileSync(target, out);
if (!CHECK && numbered !== code) writeFileSync(reader, numbered);
const clips = Object.values(manifest.books).reduce((n, b) => n + Object.values(b.languages).reduce((m, l) => m + Object.values(l.channels).filter(c => c.type === 'clips').length, 0), 0);
const tts = Object.values(manifest.books).reduce((n, b) => n + Object.values(b.languages).reduce((m, l) => m + Object.values(l.channels).filter(c => c.type === 'device-speech').length, 0), 0);
console.log(`${CHECK ? 'checked' : 'wrote'} storybook-audio-manifest.json: ${Object.keys(manifest.books).length} books, ${clips} recorded channels, ${tts} device-speech channels`);
