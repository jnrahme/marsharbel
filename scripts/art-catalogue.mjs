import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const widths = [400, 800, 1600];
const pathFor = c => c.id === 'sacred-art' ? '/art' : '/art/' + c.id;
const originalSource = href => typeof href === 'string' && (
  (/^\/[a-z0-9-]+$/.test(href) && existsSync(href.slice(1) + '.html')) ||
  /^https:\/\/olm\.org\.lb\/en\/(?:saints|liturgical-calendar\/2026-\d{2}-\d{2}\/synaxarion)$/.test(href) ||
  /^https:\/\/commons\.wikimedia\.org\/\?curid=[1-9]\d*$/.test(href)
);
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function artCatalogues(index = json('content/art/index.json'), load = id => json(`content/art/${id}.json`),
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
        if (p.keywords) word(p.keywords);
        if (p.archive || p.study) {
          check(!('image' in p || 'handle' in p) && !(p.archive && p.study), p.id + ': display-only pictures cannot be products');
          const { width, height } = p.archive || p.study;
          check([width, height].every(n => Number.isInteger(n) && n > 0), p.id + ': invalid image dimensions');
          word(p.description);
        }
        if (p.archive) {
          const { src, href, link } = p.archive;
          check(id === 'lebanese-saints', p.id + ': archive picture outside the archive');
          check(/^\/(?:media\/(?:annaya|saints)|gallery)\/[a-z0-9-]+\.(?:webp|jpg)$/.test(src) && existsSync(src.slice(1)), p.id + ': missing archive image');
          check(originalSource(href), p.id + ': missing archive source');
          word(link);
          if ([c, room, p].every(x => x.status === 'live')) works.push(p);
          continue;
        }
        check(id !== 'lebanese-saints', p.id + ': the archive accepts only documented sources');
        if (p.study) {
          check(slug(p.study.related) && p.study.width >= 800, p.id + ': invalid study');
          if ([c, room, p].some(x => x.status === 'draft')) continue;
          for (const w of [400, 800, 'full'])
            check(existsSync(`media/art/sacred-${p.id}-${w}.webp`), p.id + ': missing web artwork ' + w);
          works.push(p);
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

  const archive = visible.find(c => c.id === 'lebanese-saints');
  const records = new Set(archive?.styles.flatMap(room => room.pictures.map(p => p.id)));
  const fullImage = p => p.archive?.src ?? (p.study ? `/media/art/sacred-${p.id}-full.webp` : `/media/art/${p.image}-1600.webp`);
  function image(p) {
    if (p.archive) {
      const { src, width, height } = p.archive;
      return `<picture class="art-mat"><img width="${width}" height="${height}" alt="${word(p.alt)}" loading="lazy" decoding="async" src="${src}"></picture>`;
    }
    const sizes = '(max-width: 640px) 90vw, (max-width: 980px) 45vw, 380px';
    if (p.study) {
      const { width, height } = p.study, base = '/media/art/sacred-' + p.id;
      return `<picture><img width="${width}" height="${height}" alt="${word(p.alt)}" loading="lazy" decoding="async" src="${base}-400.webp" srcset="${base}-400.webp 400w, ${base}-800.webp 800w, ${fullImage(p)} ${width}w" sizes="${sizes}"></picture>`;
    }
    const base = '/media/art/' + p.image;
    const set = ext => widths.map(w => `${base}-${w}.${ext} ${w}w`).join(', ');
    return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img width="1600" height="${p.orientation === 'portrait' ? 2000 : 1280}" alt="${word(p.alt)}" loading="lazy" decoding="async" sizes="${sizes}" srcset="${set('webp')}" src="${base}-800.webp"></picture>`;
  }
  function card(p) {
    if (p.archive || p.study) {
      if (p.study) check(records.has(p.study.related), p.id + ': missing archive record');
      const href = p.archive ? p.archive.href : pathFor(archive) + '#picture-' + p.study.related;
      const link = p.archive ? p.archive.link : p.subjects.includes('massabki') ? 'artwork.saints' : 'artwork.archive';
      const label = `<small>${word(p.archive ? 'archive.label' : 'artwork.label')}</small>`;
      const title = `<strong>${word(p.title)}</strong>`;
      return `<div class="art-record">
        <a ${p.archive ? 'data-archive' : 'data-study'} href="${fullImage(p)}" data-picture="${p.id}" data-subjects="${p.subjects.join(' ')}"${p.keywords ? ` data-terms="${word(p.keywords)}"` : ''}>
          ${image(p)}${p.archive ? label + title : title + label}<span>${word(p.description)}</span></a>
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
      ${r.pictures.some(p => p.id === 'annaya-1950') ? `<details class="art-question"><summary>${word('originals.question')}</summary><p>${word('originals.answer')}</p><a href="/gallery">${word('originals.answerLink')}</a></details>` : ''}
      <div class="art-grid">${r.pictures.map(card).join('\n')}</div>
      <a class="art-back" href="#everything">${word('back')}</a></section>`;
  }
  // Carry a search across only if the destination actually contains a match.
  // The index contains plain words and subject IDs, never hidden images or draft records.
  function searchIndex(c) {
    const terms = new Map(index.subjects.map(s => [s.id, [copy[s.title], copy[s.keywords]].join(' ')]));
    return c.styles.flatMap(r => r.pictures.map(p => ({
      subjects: p.subjects,
      title: copy[p.title],
      thumb: p.archive?.src ?? `/media/art/${p.study ? 'sacred-' + p.id : p.image}-400.webp`,
      terms: [p.alt === 'portrait.alt' ? portrait[p.alt] : copy[p.alt], copy[p.keywords] ?? copy[p.description],
        copy[r.title], ...p.subjects.map(id => terms.get(id))].join(' ')
    })));
  }
  function detail(c) {
    const original = c === archive;
    const related = original ? visible.find(v => v.id === 'sacred-art') : archive;
    const charbel = archive?.styles.flatMap(r => r.pictures).find(p => p.id === 'saint-charbel')?.archive;
    const controls = ['sign', 'name', 'place', 'placeOne', 'total', 'totalRoom', 'totalOne', 'scroll', 'enter', 'next', 'nextName', 'again', 'open', 'back', 'browse', 'position', 'direction', 'left', 'ahead', 'right', 'wallPosition'];
    const wording = controls.map(k => `data-${k.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())}="${word((original && ['sign', 'enter'].includes(k) ? 'originals.' : 'gallery.') + k)}"`).join(' ');
    const options = index.subjects.filter(s => c.styles.some(r => r.pictures.some(p => p.subjects.includes(s.id)))).map(s =>
      `<option value="${s.id}"${s.keywords ? ` data-terms="${word(s.keywords)}"` : ''}>${word(s.title)}</option>`).join('');
    const glass = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.3 15.3 21 21"/></svg>';
    return `<div data-catalogue="${c.id}"${original ? '' : ` data-print="${config}"`} data-previous="${word('gallery.previous')}" data-missing="${word('archive.missing')}" data-forward="${word('gallery.forward')}" style="--accent:${c.accent}">
      <div id="walk" data-gallery hidden ${wording}>
        <div class="gallery-viewport">
          <div class="gallery-tools">
            ${related && charbel ? `<a href="${pathFor(related)}" class="gallery-saints"><img src="${original ? '/media/art/sacred-ic-01-christ-400.webp' : charbel.src}" width="34" height="34" alt="">${word(original ? 'sacred-art' : 'originals.short')}</a>` : ''}
            <a href="#everything" class="gallery-find">${glass}${word('gallery.find')}</a>
          </div>
          <div class="gallery-scene"></div>
        </div>
      </div>
      <h1>${word(c.title)}</h1><p>${word(c.description)}</p>
      <div id="everything">
        <div role="search" aria-label="${word('gallery.find')}" class="art-search" hidden>
          <label class="art-query">${glass}<input type="search" data-art-search maxlength="100" autocomplete="off" enterkeyhint="search" aria-label="${word('gallery.find')}" placeholder="${word(original ? 'originals.search' : 'search.placeholder')}" data-skip="${word('search.skip')}"></label>
          <label class="art-filter">${word(original ? 'originals.filter' : 'filter')} <select data-art-filter><option value="">${word(original ? 'originals.all' : 'all')}</option>${options}</select></label>
          <button type="button" data-art-clear hidden>${word('search.clear')}</button>
        </div>
        <nav aria-label="${word(original ? 'originals.room' : 'styles')}">${c.styles.map(r => `<a href="#room-${r.id}">${word(r.title)}</a>`).join('')}</nav>
        <div class="art-result" hidden>
          <span role="status" data-art-count data-one="${word('search.one')}" data-many="${word('search.count')}" data-empty="${word('empty')}"></span>
          <a href="#walk" hidden>${word('search.tour')}</a>
        </div>
        ${related ? `<a class="art-related" href="${pathFor(related)}" data-results="${word(original ? 'artwork.result' : 'originals.result')}" data-single="${word(original ? 'artwork.single' : 'originals.single')}" data-related="${esc(JSON.stringify(searchIndex(related)))}">${word(original ? 'originals.return' : 'originals.link')}</a>` : ''}
        ${visible.filter(v => v !== c && v !== related).map(v => `<a class="art-related" href="${pathFor(v)}">${word(v.title)}</a>`).join('')}
      </div>
      ${c.styles.map(room).join('\n')}
      ${original ? `<details class="art-question" data-art-readings><summary>${word('originals.calendar')}</summary>
        <p>${word('originals.note')}</p>
        <a href="https://olm.org.lb/en/liturgical-calendar/2026-03-29/synaxarion">${word('originals.cyril')}</a>
        <a href="https://olm.org.lb/en/liturgical-calendar/2026-08-19/synaxarion">${word('originals.luke')}</a>
      </details>` : ''}
      <p data-art-credit>${word(original ? 'originals.credit' : 'credit')}</p></div>`;
  }
  function collection(c) {
    const url = 'https://marsharbel.com' + pathFor(c);
    const pictures = c.styles.flatMap(room => room.pictures);
    const data = {
      '@context': 'https://schema.org', '@type': 'ItemList', name: copy[c.title],
      mainEntityOfPage: url, numberOfItems: pictures.length,
      itemListElement: pictures.map((p, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'ImageObject', name: copy[p.title], url: url + '#picture-' + p.id,
          contentUrl: 'https://marsharbel.com' + fullImage(p),
          caption: p.alt === 'portrait.alt' ? portrait[p.alt] : copy[p.alt] }
      }))
    };
    return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
  }
  check(visible.some(c => c.id === 'sacred-art'), 'the main gallery must remain at /art');
  return new Map(visible.map(c => [pathFor(c).slice(1) + '.html', {
    title: word(c.title), body: detail(c).replace(/^ +\n/gm, ''), collection: collection(c)
  }]));
}

// The ordinary builder applies src/pages/art.html to every entry it receives.
// Only the main gallery uses that template. Each archive has its own head and
// consumes the corresponding catalogue through named, generated fragments.
export function artPages() {
  return new Map([['art.html', artCatalogues().get('art.html')]]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log([...artCatalogues().keys()]);
