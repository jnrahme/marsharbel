const { markQa } = require('./qa_marker.cjs');
// Guard for R05, R10, R21 and R52 (docs/specs/vigil-visual-revamp.md). Reads real pixels.
// Each stretch of the page is photographed twice, with and without its words. Every line of words is then judged on two
// counts: is it painted at all (nothing lies over it), and does it stand out enough from what is truly behind it.
// Covers the header, the main part and the footer. The header is judged at rest and over scrolled content.
// Fails on a line below the WCAG limit unless the baseline has the same line just as weak, and on a line that the
// baseline paints and the candidate does not. Lines that could not be measured are counted and named in the report.
// Not covered: typed text and hints in fields, words inside pictures, video and canvas, and menus that are closed.
// Usage: --base URL --candidate URL [--viewport WxH] [--zoom 200] [--only regex] [--shard 1/3] [--jobs 3] [--report file.json]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const [width, height] = (args.viewport || '1280x800').split('x').map(Number);
const [part, parts] = (args.shard || '1/1').split('/').map(Number);
const tiers = JSON.parse(fs.readFileSync(path.join(__dirname, 'vigil-tiers.json'), 'utf8')).tiers;
// Everything except the verification file and the story readers, which this design does not touch.
const html = r => fs.readFileSync(path.join(__dirname, '../..', r.endsWith('/') ? r + 'index.html' : r + '.html'), 'utf8');
const routes = Object.keys(tiers).filter(r => !r.startsWith('/google') && !/is-story-page/.test(html(r)) && (!args.only || new RegExp(args.only).test(r))).filter((_, i) => i % parts === part - 1);

// Every run of words gets a name that is the same on both sites: its words and which occurrence of them it is.
const prepare = () => {
  // Boxes with their own scrollbar are opened out, so every line in them is on show.
  for (const e of document.querySelectorAll('main *')) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && !e.matches('textarea,select')) e.style.setProperty('max-height', 'none', 'important');
  // Two Arabic forms park a field 10,000 px outside the page, and the browser then photographs a blank sheet.
  for (const e of document.querySelectorAll('main *')) { const q = e.getBoundingClientRect(); if (q.left < -5000 || q.right > innerWidth + 5000) e.style.setProperty('display', 'none', 'important'); }
  const seen = new Map(), runs = window.__runs = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement, words = n.data.replace(/\s+/g, ' ').trim();
    if (!words || e.closest('[aria-hidden=true],[data-sc-vigil],option,script,style,noscript,template')) continue;
    const times = (seen.get(words) || 0) + 1;
    seen.set(words, times);
    runs.push({ n, e, key: `${words.slice(0, 60)} #${times}`, header: Boolean(e.closest('header.topbar')) });
  }
  return document.documentElement.scrollHeight;
};
const shown = r => {
  if (!r.e.isConnected || !r.e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  for (let p = r.e; p && p !== document.body; p = p.parentElement) { // Words meant only for screen readers.
    const s = getComputedStyle(p);
    if (/inset\((50|100)%/.test(s.clipPath) || (s.clip !== 'auto' && /rect\((0|1)px/.test(s.clip)) || (s.overflow !== 'visible' && (p.offsetWidth <= 2 || p.offsetHeight <= 2) && s.display !== 'inline')) return false;
  }
  return true;
};
const strength = e => { let n = 1; for (let p = e; p; p = p.parentElement) n *= Number(getComputedStyle(p).opacity); return n; };
const lines = withHeader => {
  const range = document.createRange(), bar = document.querySelector('header.topbar')?.getBoundingClientRect();
  // Panels that stay put while the page scrolls pass over words for a moment. Such words are read at another position.
  const pinned = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return p; return null; };
  const under = (e, q) => { const top = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); if (!top || top.contains(e) || e.contains(top)) return false; const p = pinned(top); return Boolean(p && !p.contains(e)); };
  const head = bar && bar.bottom > 0 && bar.top < 10 ? bar.bottom + 1 : 0, out = [];
  window.__runs.forEach((r, k) => {
    if ((r.header && !withHeader) || !window.__shown(r)) return;
    const s = getComputedStyle(r.e), size = parseFloat(s.fontSize), big = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700);
    range.selectNodeContents(r.n);
    // A two-line summary hides its further lines. A line of which less than half shows is not read by anyone; G2 watches for words cut by mistake.
    let from = -Infinity, to = Infinity;
    for (let p = r.e; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (o.position === 'fixed') break; if (/hidden|clip/.test(o.overflowY)) { const b = p.getBoundingClientRect(); from = Math.max(from, b.top); to = Math.min(to, b.bottom); } }
    // The hyphen at a break is a box of its own, five pixels wide. It belongs to the line it ends.
    const rects = [];
    for (const { x, y, width, height } of range.getClientRects()) {
      const last = rects.at(-1);
      if (last && last.y === y && last.height === height && Math.abs(last.right - x) < 0.5) { last.width += width; last.right += width; } else rects.push({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height });
    }
    for (const q of rects) if (Math.min(q.bottom, to) - Math.max(q.top, from) >= q.height / 2 && q.width > 4 && q.height > 4 && q.top >= (r.header ? 0 : head) && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth && !under(r.e, q)) out.push({ k, key: r.key, x: q.x, y: q.y, w: q.width, h: q.height, c: s.color.match(/[\d.]+/g).map(Number), strength: window.__strength(r.e), limit: big ? 3 : 4.5 });
  });
  return out;
};
const judge = async ([plain, full, items]) => {
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const load = async png => {
    const image = new Image(); image.src = 'data:image/png;base64,' + png; await image.decode();
    const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0);
    return g;
  };
  const [a, b] = [await load(plain), await load(full)];
  return items.map(t => {
    const box = [Math.floor(t.x), Math.floor(t.y), Math.ceil(t.w), Math.max(1, Math.ceil(t.h))], d = a.getImageData(...box).data, f = b.getImageData(...box).data, ground = [];
    let ink = 0;
    const inked = k => Math.abs(d[k] - f[k]) + Math.abs(d[k + 1] - f[k + 1]) + Math.abs(d[k + 2] - f[k + 2]) > 18, near = new Uint8Array(d.length / 4), wide = box[2];
    for (let k = 0; k < d.length; k += 4) if (inked(k)) { ink++; const n = k / 4, x = n % wide, y = (n - x) / wide; for (let v = Math.max(0, y - 2); v <= Math.min(box[3] - 1, y + 2); v++) near.fill(1, v * wide + Math.max(0, x - 2), v * wide + Math.min(wide - 1, x + 2) + 1); }
    // What counts is the ground within two pixels of the letters, not a border at the edge of their box.
    for (let n = 0; n < near.length; n++) if (near[n] || ink <= 3) ground.push([d[n * 4], d[n * 4 + 1], d[n * 4 + 2]]);
    ground.sort((x, y) => lum(x) - lum(y));
    // How strongly the letters are really painted: faded parents count, and so does a veil lying over the words.
    let alpha = (t.c[3] ?? 1) * t.strength, peak = 0;
    const middle = ground[Math.floor(ground.length / 2)] || [0, 0, 0], full3 = t.c.slice(0, 3).reduce((n, v, i) => n + Math.abs(v - middle[i]), 0) * alpha;
    for (let k = 0; k < d.length; k += 4) peak = Math.max(peak, Math.abs(d[k] - f[k]) + Math.abs(d[k + 1] - f[k + 1]) + Math.abs(d[k + 2] - f[k + 2]));
    // A line break has a box too, with a few stray pixels of its neighbour in it. The least ink that counts grows with the size of the
    // letters: 12 pixels for small text, about 50 at double size. That is less than one letter.
    if (ink > Math.max(12, box[3] * box[3] * 0.05) && full3 > 60 && peak < full3 * 0.5) alpha *= peak / full3;
    const ratio = Math.min(...[ground[Math.floor(ground.length * 0.02)], ground[Math.floor(ground.length * 0.98)]].map(g => {
      const x = lum(t.c.slice(0, 3).map((v, i) => v * alpha + g[i] * (1 - alpha))), y = lum(g);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    }));
    return { k: t.k, key: t.key, score: ratio / t.limit, ratio, painted: ink > 3 };
  });
};

(async () => {
  if (!routes.length) throw new Error('No pages selected.');
  const browser = markQa(await chromium.launch());
  const read = async (base, route) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
    try {
      await context.route('**/*', r => /^data:/.test(r.request().url()) || (r.request().url().startsWith(base) && r.request().method() === 'GET') ? r.continue() : r.abort());
      const page = await context.newPage();
      await page.goto(base + route, { waitUntil: 'load', timeout: 45000 });
      await page.waitForTimeout(300); // Lets a page that forwards to another one finish doing so.
      await page.waitForLoadState('load');
      if (args.zoom) await page.addStyleTag({ content: `html{font-size:${args.zoom}% !important}` });
      // The entrance of the page slides words and buttons up by 18 px. That must not happen between the two photographs.
      await page.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{caret-color:transparent!important} .reveal{transition:none!important}' });
      await page.waitForTimeout(600);
      const total = await page.evaluate(prepare);
      await page.evaluate(`window.__shown = ${shown}; window.__strength = ${strength}`);
      const found = new Map(), runs = new Set(); let count = 0;
      const look = async withHeader => {
        const items = await page.evaluate(lines, withHeader);
        if (!items.length) return;
        const full = (await page.screenshot()).toString('base64');
        const hide = await page.addStyleTag({ content: 'body *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;transition:none!important}' });
        const plain = (await page.screenshot()).toString('base64');
        await hide.evaluate(e => e.remove());
        count += items.length;
        for (const t of await page.evaluate(judge, [plain, full, items])) {
          const old = found.get(t.key);
          runs.add(t.k);
          // Only painted lines are scored. A line cut off by design (a two-line summary, say) lies unseen under what follows.
          if (!old || (t.painted && !old.painted)) found.set(t.key, { score: t.score, ratio: t.ratio, painted: t.painted });
          else if (t.painted || !old.painted) found.set(t.key, { score: Math.min(old.score, t.score), ratio: Math.min(old.ratio, t.ratio), painted: old.painted });
        }
      };
      const head = await page.evaluate(() => { const b = document.querySelector('header.topbar')?.getBoundingClientRect(); return b && b.top < 10 ? b.bottom : 0; });
      await page.addStyleTag({ content: '.topbar, .topbar * { transition: none !important; }' }); // The bar may not still be on its way when the picture is taken.
      const step = Math.max(120, height - head - 60), at = [];
      for (let y = 0; y < total; y += step) at.push(y);
      for (const [n, y] of at.entries()) {
        await page.evaluate(v => scrollTo(0, v), y);
        await page.waitForTimeout(90);
        await look(n < 2 || n === at.length >> 1);
      }
      // Lines that fell between two photographs get one of their own.
      const missed = () => page.evaluate(done => { const d = new Set(done), range = document.createRange(); return window.__runs.map((r, k) => k).filter(k => { const r = window.__runs[k]; if (d.has(k) || !window.__shown(r)) return false; range.selectNodeContents(r.n); const q = range.getBoundingClientRect(); return q.width > 4 && q.height > 4 && q.bottom + scrollY > 0 && q.right > 0 && q.left < innerWidth; }); }, [...runs]); // Skip links wait above the page.
      // First right below the header. Where a page pins its own controls there, as the prayer pages do, once more in the lower half.
      for (const place of [0, 0.62]) for (const k of (await missed()).slice(0, 80)) {
        if (runs.has(k)) continue;
        await page.evaluate(([k, place]) => { const r = window.__runs[k], q = document.createRange(); q.selectNodeContents(r.n); const bar = document.querySelector('header.topbar')?.getBoundingClientRect(), head = bar && bar.top < 10 ? Math.max(0, bar.bottom) : 0; scrollTo(0, scrollY + q.getClientRects()[0].top - (place ? innerHeight * place : head + Math.min(40, (innerHeight - head) * 0.2))); }, [k, place]);
        await page.waitForTimeout(90);
        await look(false);
        if (runs.has(k)) continue;
        // A heading that sticks under the header while its section passes is read further up, where it is still loose.
        await page.evaluate(k => {
          const q = document.createRange(), top = () => q.getClientRects()[0].top, half = innerHeight / 2;
          q.selectNodeContents(window.__runs[k].n);
          for (let n = 0; n < 40 && scrollY > 0 && top() < half - 4; n++) scrollBy(0, Math.min(-8, top() - half));
        }, k);
        await page.waitForTimeout(250);
        await look(false);
      }
      const left = await missed();
      return { found, count, left: await page.evaluate(ks => ks.map(k => window.__runs[k].key), left) };
    } finally { await context.close(); }
  };
  let next = 0, lineCount = 0, better = 0, unmeasured = 0; const failures = [], open = {}, passing = [];
  await Promise.all(Array.from({ length: Number(args.jobs || 3) }, async () => {
    while (next < routes.length) {
      const route = routes[next++];
      try {
        let now = await read(args.candidate, route);
        lineCount += now.count;
        const doubtful = v => v.score < 1 || !v.painted;
        if (now.count && ![...now.found.values()].some(doubtful) && !now.left.length) continue;
        const before = await read(args.base, route);
        if (!now.count) { if (before.count) failures.push([route, 'no words measured']); continue; } // Pages that hold no text.
        better += [...before.found].filter(([k, v]) => v.score < 1 && (now.found.get(k)?.score ?? 0) >= 1).length;
        const worse = page => new Map([...page.found].filter(([, v]) => doubtful(v)).flatMap(([key, v]) => {
          const old = before.found.get(key);
          if (!v.painted) return old?.painted !== false ? [[key, 'covered or not painted']] : [];
          return v.score < 1 && !(old && old.score < 1 && v.ratio >= old.ratio * 0.97) ? [[key, `${v.ratio.toFixed(2)}:1, baseline ${old ? old.ratio.toFixed(2) + ':1' : 'not measured'}`]] : [];
        }));
        let found = worse(now);
        if (found.size) { // A picture that arrives between the two photographs moves the words. A real fault shows twice.
          now = await read(args.candidate, route);
          const again = worse(now);
          if ([...found.keys()].some(k => !again.has(k))) passing.push(route);
          found = new Map([...again].filter(([k]) => found.has(k)));
        }
        for (const [key, why] of found) failures.push([route, key, why]);
        // Not measured here but measured on the baseline is a failure; unmeasurable on both is listed.
        const lost = now.left.filter(k => before.found.has(k)); unmeasured += now.left.length;
        if (now.left.length) open[route] = now.left;
        for (const key of lost) failures.push([route, key, 'measured on the baseline but not here']);
      } catch (e) { failures.push([route, 'did not load: ' + e.message.slice(0, 80)]); }
    }
  }));
  await browser.close();
  if (args.report) fs.writeFileSync(args.report, JSON.stringify({ failures, seenOnlyOnce: passing, unmeasured: open }, null, 1));
  failures.slice(0, 30).forEach(f => console.log('WEAK', f.join(' | ')));
  console.log(`${failures.length ? 'FAIL' : 'PASS'} contrast ${width}x${height}${args.zoom ? ' text ' + args.zoom + '%' : ''}: ${routes.length} pages, ${lineCount} lines, ${failures.length} worse than the baseline, ${better} better, ${unmeasured} not measurable (see report)`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
