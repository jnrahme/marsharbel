import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const widths = [400, 800, 1600];
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function artPages(index = json('content/art/index.json'), load = id => json(`content/art/${id}.json`),
                         copy = json('locales/en/art-copy.json').copy, print = json('content/art/printful.json')) {
  const check = (ok, why) => { if (!ok) throw Error('Art catalogue: ' + why); };
  const portrait = json('locales/en/portrait-copy.json').copy;
  function word(key) {
    if (key === 'portrait.alt') return esc(portrait[key]);
    check(typeof copy[key] === 'string' && copy[key].trim(), 'missing English message ' + key);
    return esc(copy[key]);
  }
  function unique(ids, id) {
    check(slug(id) && !ids.has(id), 'invalid or duplicate id ' + id);
    ids.add(id);
  }
  function validate(item, ids) {
    unique(ids, item.id);
    check(['draft', 'live'].includes(item.status), item.id + ': expected draft or live');
    word(item.title);
    if (item.description !== undefined) word(item.description);
    if (item.accent !== undefined) color(item.accent, item.id);
  }
  function color(value, id) {
    check(typeof value === 'string' && /^#[\da-f]{6}$/i.test(value), id + ': invalid color ' + value);
  }
  // Independent snapshot of Printful /products/{1,2,3}, checked 2026-12-27.
  const allowed = {
    '8x10': { print: 4463, black: 4651, oak: 15021, white: 10754, canvas: 19293 },
    '11x14': { print: 14125, black: 14292, oak: 15023, white: 14293, canvas: 19298 },
    '16x20': { print: 3877, black: 4399, oak: 15029, white: 10753, canvas: 6 }
  };
  const frames = new Set();
  for (const frame of print.frames) {
    unique(frames, frame);
    check(['black', 'oak', 'white'].includes(frame), 'invalid frame ' + frame);
  }
  check(frames.size === 3 && Object.keys(print.sizes).length === 3, 'incomplete Printful choices');
  for (const [size, row] of Object.entries(print.sizes)) {
    check(Object.hasOwn(allowed, size), 'invalid size ' + size);
    check(Object.keys(row).length === 5 && ['print', ...frames, 'canvas'].every(k => row[k] === allowed[size][k]), 'invalid variant for ' + size);
  }
  check(print.preview === '/media/art/printful/{image}/{variant}.webp', 'invalid preview path');
  check(print.room === '/media/art/printful/{image}/{variant}-room.webp', 'invalid room path');
  const labels = {};
  for (const k of ["format", "size", "frame", "print", "framed", "canvas", "black", "oak", "white", "measure", "paperInfo", "frameInfo", "canvasInfo", "finish", "scale", "proof", "pending", "proofAlt", "framedAlt", "crop", "room"]) {
    word('print.' + k);
    labels[k] = copy['print.' + k];
  }
  const config = esc(JSON.stringify({ ...print, labels }));
  const subjects = new Set(), catalogues = new Set(), visible = [];
  for (const subject of index.subjects) {
    unique(subjects, subject.id);
    word(subject.title);
    if (subject.keywords) word(subject.keywords);
  }
  for (const id of index.catalogues) {
    check(slug(id), 'invalid catalogue path ' + id);
    const c = load(id);
    check(c.id === id, 'file name must match ' + id);
    validate(c, catalogues);
    word(c.description);
    color(c.accent, id);
    check(Array.isArray(c.styles), id + ': expected an array of styles');
    const styles = new Set(), pictures = new Set(), rooms = [];
    for (const room of c.styles) {
      validate(room, styles);
      word(room.description);
      for (const key of ['accent','wall','light']) color(room[key], room.id);
      check(frames.has(room.frame), room.id + ': invalid frame');
      check(Array.isArray(room.pictures), room.id + ': expected an array of pictures');
      const works = [];
      for (const p of room.pictures) {
        validate(p, pictures);
        word(p.alt);
        check(Array.isArray(p.subjects) && p.subjects.length && p.subjects.every(s => subjects.has(s)), p.id + ': unknown or missing subject');
        if (p.archive) {
          const { src, href, width, height, link } = p.archive;
          check(!('image' in p || 'handle' in p), p.id + ': an archive picture cannot be a product');
          check(/^\/(?:media\/(?:annaya|saints)|gallery)\/[a-z0-9-]+\.(?:webp|jpg)$/.test(src) && existsSync(src.slice(1)), p.id + ': missing archive image');
          check(typeof href === 'string' && href.startsWith('/') && slug(href.slice(1)) && existsSync(href.slice(1) + '.html'), p.id + ': missing archive source');
          check([width, height].every(n => Number.isInteger(n) && n > 0), p.id + ': invalid archive dimensions');
          word(link);
          word(p.description);
          if (p.keywords) word(p.keywords);
          if ([c, room, p].every(x => x.status === 'live')) works.push(p);
          continue;
        }
        check(['portrait','landscape'].includes(p.orientation), p.id + ': invalid orientation');
        check(slug(p.image) && (p.handle === '' || slug(p.handle)), p.id + ': invalid image or product handle');
        check(p.size === undefined || Number.isFinite(p.size) && p.size > 0, p.id + ': invalid wall size');
        if ([c, room, p].some(x => x.status === 'draft')) continue;
        for (const w of widths) for (const ext of ['webp','avif']) {
          const file = `media/art/${p.image}-${w}.${ext}`;
          check(existsSync(file), p.id + ': missing ' + file);
        }
        works.push(p);
      }
      if (works.length) rooms.push({ ...room, pictures: works });
    }
    if (rooms.length) visible.push({ ...c, styles: rooms });
  }

  function image(p) {
    if (p.archive) {
      const { src, width, height } = p.archive;
      return `<picture class="art-mat"><img width="${width}" height="${height}" alt="${word(p.alt)}" loading="lazy" decoding="async" src="${src}"></picture>`;
    }
    const base = '/media/art/' + p.image;
    const set = ext => widths.map(w => `${base}-${w}.${ext} ${w}w`).join(', ');
    const sizes = '(max-width: 640px) 90vw, (max-width: 980px) 45vw, 380px';
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img width="1600" height="${p.orientation === 'portrait' ? 2000 : 1280}" alt="${word(p.alt)}" loading="lazy" decoding="async" sizes="${sizes}" srcset="${set('webp')}" src="${base}-800.webp"></picture>`;
  }
  function card(p) {
    if (p.archive) {
      const { src, href, link } = p.archive;
      return `<div class="art-record">
        <a data-archive href="${src}" data-picture="${p.id}" data-subjects="${p.subjects.join(' ')}"${p.keywords ? ` data-terms="${word(p.keywords)}"` : ''}>
          ${image(p)}<small>${word('archive.label')}</small><strong>${word(p.title)}</strong><span>${word(p.description)}</span></a>
        <a class="art-source" href="${href}">${word(link)}</a></div>`;
    }
    const variants = Object.values(print.sizes).flatMap(row => Object.values(row));
    const media = pattern => variants.filter(id =>
      existsSync(pattern.slice(1).replace('{image}', p.image).replace('{variant}', id))).join(' ');
    return `<a data-image="${p.image}" data-proofs="${media(print.preview)}" data-scenes="${media(print.room)}" href="/media/art/${p.image}-1600.webp" data-picture="${p.id}" data-handle="${p.handle}" data-subjects="${p.subjects.join(' ')}" data-size="${p.size ?? 1}" style="--accent:${p.accent ?? 'inherit'}">
      ${image(p)}<strong>${word(p.title)}</strong>${p.description ? `<span>${word(p.description)}</span>` : ''}
      <small data-options="${word('options')}">${word('soon')}</small></a>`;
  }
  function room(r) {
    return `<section id="room-${r.id}" data-art-room="${r.id}" data-wall="${r.wall}" data-light="${r.light}" data-frame="${r.frame}" style="--accent:${r.accent}">
      <h2>${word(r.title)}</h2><p>${word(r.description)}</p>
      <div class="art-grid">${r.pictures.map(card).join('\n')}</div>
      <a class="art-back" href="#everything">${word('back')}</a></section>`;
  }
  function detail(c) {
    const hero = c.styles.find(r => r.id === 'lebanese-saints');
    const charbel = hero?.pictures.find(p => p.id === 'saint-charbel')?.archive;
    const controls = ['sign', 'name', 'place', 'placeOne', 'total', 'totalRoom', 'totalOne', 'scroll', 'enter', 'next', 'again', 'open', 'back', 'browse', 'position'];
    const wording = controls.map(k => `data-${k.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())}="${word('gallery.' + k)}"`).join(' ');
    const options = index.subjects.filter(s => c.styles.some(r => r.pictures.some(p => p.subjects.includes(s.id)))).map(s =>
      `<option value="${s.id}"${s.keywords ? ` data-terms="${word(s.keywords)}"` : ''}>${word(s.title)}</option>`).join('');
    const glass = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.3 15.3 21 21"/></svg>';
    return `<div data-catalogue="${c.id}" data-print="${config}" data-previous="${word('gallery.previous')}" data-missing="${word('archive.missing')}" data-forward="${word('gallery.forward')}" style="--accent:${c.accent}">
      <div id="walk" data-gallery hidden ${wording}>
        <div class="gallery-viewport">
          <div class="gallery-tools">
            ${charbel ? `<a href="#room-${hero.id}" class="gallery-saints"><img src="${charbel.src}" width="34" height="34" alt="">${word(hero.title)}</a>` : ''}
            <a href="#everything" class="gallery-find">${glass}${word('gallery.find')}</a>
          </div>
          <div class="gallery-scene"></div>
        </div>
      </div>${visible.length > 1 ? `<a href="/art">${word('title')}</a>` : ''}
      <h1>${word(c.title)}</h1><p>${word(c.description)}</p>
      <div id="everything">
        <div role="search" aria-label="${word('gallery.find')}" class="art-search" hidden>
          <label class="art-query">${glass}<input type="search" data-art-search maxlength="100" autocomplete="off" enterkeyhint="search" aria-label="${word('gallery.find')}" placeholder="${word('search.placeholder')}" data-skip="${word('search.skip')}"></label>
          <label class="art-filter">${word('filter')} <select data-art-filter><option value="">${word('all')}</option>${options}</select></label>
          <button type="button" data-art-clear hidden>${word('search.clear')}</button>
        </div>
        <nav aria-label="${word('styles')}">${c.styles.map(r => `<a href="#room-${r.id}">${word(r.title)}</a>`).join('')}</nav>
        <div class="art-result" hidden>
          <span role="status" data-art-count data-one="${word('search.one')}" data-many="${word('search.count')}" data-empty="${word('empty')}"></span>
          <a href="#walk" hidden>${word('search.tour')}</a>
        </div>
      </div>
      ${c.styles.map(room).join('\n')}</div>`;
  }
  const pages = new Map(visible.map(c => [`art/${c.id}.html`, { title: word(c.title), body: detail(c) }]));
  if (pages.size === 1) return new Map([['art.html', pages.values().next().value]]);
  const overview = `<h1>${word('title')}</h1><p>${word('description')}</p><div id="everything" class="art-grid">${visible.map(c =>
    `<a href="/art/${c.id}" style="--accent:${c.accent}">${image(c.styles[0].pictures[0])}<strong>${word(c.title)}</strong><span>${word(c.description)}</span></a>`).join('')}</div>`;
  pages.set('art.html', { title: word('title'), body: overview });
  return pages;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log([...artPages().keys()]);
