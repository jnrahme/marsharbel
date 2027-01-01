#!/usr/bin/env node
// Seeds content/news-feed/<locale>.json from the generated /news pages (locales that have one).
// One-time bridge: after cutover the news lane edits content/news-feed/*.json (or publishes to
// the service) and the pages follow. --check fails when a page no longer matches the seed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGE = { en: 'news.html', ar: 'ar/news.html' };

const ent = s => s
  .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&middot;/g, '\u00b7').replace(/&rarr;/g, '\u2192');
const text = html => ent(html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
const abs = v => (v && v.startsWith('./') ? v.slice(1) : v);

export function parseFeed(html) {
  const items = [];
  const re = /<article class="news-row[^"]*" id="([^"]+)">([\s\S]*?)<\/article>/g;
  let m;
  while ((m = re.exec(html))) {
    const [, id, body] = m;
    const img = body.match(/<img([^>]*)\/>/);
    const at = (attrs, name) => { const x = attrs.match(new RegExp(`\\s${name}="([^"]*)"`)); return x ? ent(x[1]) : null; };
    const t = body.match(/<h3 class="news-row-title"><a class="card-cover news-row-link" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/);
    const sum = body.match(/<p class="news-row-summary"[^>]*>([\s\S]*?)<\/p>/);
    const meta = body.match(/<p class="news-row-meta"><span class="chip chip-[^"]*">([\s\S]*?)<\/span> <time datetime="([^"]*)">([\s\S]*?)<\/time><\/p>/);
    const href = t ? ent(t[1]) : null;
    items.push({
      id,
      date: meta ? meta[2] : null,
      dateLabel: meta ? text(meta[3]) : null,
      category: meta ? text(meta[1]) : null,
      title: t ? text(t[2]) : null,
      summary: sum ? text(sum[1]) : null,
      href,
      external: !!(href && /^https?:\/\//.test(href)),
      image: img ? { src: abs(at(img[1], 'src')), alt: at(img[1], 'alt') || '', width: +at(img[1], 'width') || null, height: +at(img[1], 'height') || null } : null,
    });
  }
  return items;
}

export function build() {
  const out = {};
  for (const [loc, file] of Object.entries(PAGE)) {
    const path = join(ROOT, file);
    if (!existsSync(path)) continue;
    out[loc] = { schema: 1, locale: loc, section: 'news-feed', source: file === 'news.html' ? '/news' : `/${loc}/news`, items: parseFeed(readFileSync(path, 'utf8')) };
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  for (const [loc, data] of Object.entries(build())) {
    const path = join(ROOT, 'content', 'news-feed', `${loc}.json`);
    const body = JSON.stringify(data, null, 2) + '\n';
    if (check) { if (!existsSync(path) || readFileSync(path, 'utf8') !== body) { console.error(`stale: ${path}`); process.exitCode = 1; } }
    else writeFileSync(path, body);
  }
  console.log(check ? 'news feed seed checked' : 'news feed seed written');
}
