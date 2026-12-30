// Feed-only projection. Keep the reviewed book and its pairing record unchanged.
import { createHash } from 'node:crypto';

export const ANNUNCIATION = 'joyful-annunciation';
export const VOICE_ID = 'achird-en';
export const BASE = 'media/storybook-joyful-annunciation/en';
const BOOK_ID = 'bk-joyful-annunciation';
const RECEIPT = 'studio-receipt-7ff858aa';
const PAGES = [
  ['bk-joyful-annunciation-p01', 'page-01.mp3', 27520],
  ['bk-joyful-annunciation-p02', 'page-02.mp3', 51040],
  ['bk-joyful-annunciation-p03', 'page-03.mp3', 82240],
  ['bk-joyful-annunciation-p04', 'page-04.mp3', 40280],
];
function need(condition, reason) {
  if (!condition) throw new Error(`Annunciation EN feed audio: ${reason}`);
}

export function projectAnnunciationAudio(book, locale, manifest, durations, readBytes) {
  need(book.slug === ANNUNCIATION && book.dir === ANNUNCIATION && book.id === BOOK_ID &&
    book.legacyStoryId === ANNUNCIATION && locale === 'en' && book.locales.includes(locale) &&
    book.status === 'published' && book.access === 'public', 'wrong book or locale');
  need(Array.isArray(book.voices.en) && !book.voices.en.length &&
    book.pages.length === PAGES.length && !book.assets.some(a => a.kind === 'audio'), 'conflicting book audio or page count');
  const recorded = manifest.books?.[ANNUNCIATION];
  need(recorded?.family === 'rosary', 'missing Rosary manifest entry');
  const languages = recorded.languages ?? {};
  for (const [lang, data] of Object.entries(languages)) {
    for (const [id, channel] of Object.entries(data.channels ?? {})) {
      if (channel.type === 'clips') need(lang === locale && id === VOICE_ID, 'extra clip channel or locale');
    }
  }
  const clips = languages.en?.channels?.[VOICE_ID];
  need(clips?.type === 'clips' && clips.base === BASE &&
    Object.keys(clips.pages ?? {}).sort().join(',') === '1,2,3,4', 'missing or extra clip, wrong channel ID or base');
  const assets = [];
  const audioByPage = new Map();
  const hashes = new Set();
  for (const [i, [pageId, filename, decodedMs]] of PAGES.entries()) {
    const page = book.pages[i];
    const clip = clips.pages[i + 1];
    const path = `${BASE}/${filename}`;
    need(page.id === pageId && page.index === i + 1 && page.access === 'public' &&
      !Object.keys(page.audio ?? {}).length, `wrong page binding or existing audio at ${pageId}`);
    need(clip?.src === path && clip.decodedMs === decodedMs && clip.durationSource === RECEIPT &&
      typeof clip.sha256 === 'string' && /^[0-9a-f]{64}$/.test(clip.sha256) && !hashes.has(clip.sha256) &&
      durations[clip.sha256]?.decodedMs === decodedMs && durations[clip.sha256]?.source === RECEIPT,
    `wrong clip path, hash or receipt at ${pageId}`);
    const bytes = readBytes(path);
    need(bytes.byteLength === clip.bytes && createHash('sha256').update(bytes).digest('hex') === clip.sha256,
      `media bytes differ at ${pageId}`);
    hashes.add(clip.sha256);
    const id = `${BOOK_ID}-aud-en-${filename.slice(5, 7)}`;
    assets.push({ id, kind: 'audio', path, mime: 'audio/mpeg', bytes: clip.bytes, sha256: clip.sha256,
      access: 'public', durationMs: decodedMs });
    audioByPage.set(pageId, id);
  }
  const voices = [{ id: VOICE_ID, label: 'Story Voice (Recommended)', recommended: true, base: BASE }];
  return { assets, audioByPage, voices };
}
