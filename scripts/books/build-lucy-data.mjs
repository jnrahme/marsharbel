#!/usr/bin/env node
// Lucy English reader data derives only from the canonical book and English catalog.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'content/books/lucy-story', name), 'utf8'));
const book = read('book.json');
const en = read('en.json');
if (book.id !== 'bk-lucy' || book.locales.join(',') !== 'en' || en.pages.length !== book.pages.length) throw new Error('Lucy identity/locale/page mismatch');
const assets = Object.fromEntries(book.assets.map(asset => [asset.id, asset]));
const pages = en.pages.map((page, index) => {
  const structure = book.pages[index];
  if (page.id !== structure.id || !page.alt) throw new Error(`Lucy page ${index + 1} identity/alt missing`);
  const audio = assets[structure.audio.en];
  return {title: page.title, body: page.body, prayer: page.prayer, heart: page.heart,
    scene: structure.scene, reflection: structure.kind === 'reflection',
    illustration: './' + assets[structure.image].path, audio: path.basename(audio.path),
    evidence: structure.evidence, alt: page.alt};
});
const output = path.join(root, 'lucy-story-data.js');
const expected = 'window.LUCY_STORY_EN = ' + JSON.stringify(pages, null, 2) + ';\n';
if (process.argv.includes('--check')) {
  if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== expected) {
    console.error('Lucy reader data differs from canonical book/catalog'); process.exit(1);
  }
  console.log('Lucy reader data: current');
} else {
  fs.writeFileSync(output, expected); console.log('Lucy reader data: generated');
}
