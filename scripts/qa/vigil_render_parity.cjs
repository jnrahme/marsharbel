const { markQa } = require('./qa_marker.cjs');
// Guard G2 (docs/specs/vigil-visual-revamp.md). Opens every served page from a baseline server and a candidate
// server and compares what a visitor gets. Decorative nodes marked data-sc-vigil are the only allowed addition.
//   node scripts/qa/vigil_render_parity.cjs --base http://127.0.0.1:4310 --candidate http://127.0.0.1:4311 \
//     --viewport 1280x800 [--zoom 200] [--only regex] [--shard 1/4] [--jobs 8] [--report file.json] [--journeys 0] [--js off] [--cache folder]
// --cache keeps what the baseline showed, for quick repeats while working. A difference is always confirmed on a fresh
// copy of both pages. A run with it is labelled PARTIAL, so a release is always compared in full.
// Fails closed: a page that does not load, a missing field or an empty page list is a failure.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const [width, height] = (args.viewport || '1280x800').split('x').map(Number);
const [part, parts] = (args.shard || '1/1').split('/').map(Number);
const tiers = JSON.parse(fs.readFileSync(path.join(__dirname, 'vigil-tiers.json'), 'utf8')).tiers;
const routes = Object.keys(tiers).filter(r => !r.startsWith('/google') && (!args.only || new RegExp(args.only).test(r))).filter((_, i) => i % parts === part - 1);
// These four older guides place the search button and the language select in a varying order on the baseline too.
// They load neither nav.js nor any Vigil file.
const UNORDERED = new Set(['/en/annaya', '/en/biography', '/en/novena', '/en/rosary']);

// The menu rearranges the header where scripts run. There the header's words, links and controls are compared as a
// list, on both sides alike. That each of them can be seen and pressed is proved by tests/floating-menu.spec.js.
function collect(scripts) {
  const floating = scripts && document.querySelector('body:not(.testimony-admin-page, .souvenirs-page) > .topbar');
  const made = '.sc-menu-btn, .sc-menu-begin, .sc-menu-own, .sc-menu-tiles, .sc-menu-view, .sc-menu-go, .sc-menu-tongue, .sc-menu-short, .lang-switcher > svg';
  const ours = n => n.closest && (n.closest('[data-sc-vigil]') || floating && n.closest(made));
  const inBar = e => floating && floating.contains(e), header = [];
  const every = s => [...document.querySelectorAll(s)].filter(e => !ours(e));
  const all = s => every(s).filter(e => !inBar(e));
  const box = e => { const r = e.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height].map(Math.round).join(','); };
  const text = [], words = [], sizes = [], strength = [], lines = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement, s = n.data.replace(/\s+/g, ' ').trim();
    if (!s || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || ours(e)) continue;
    if (inBar(e)) { header.push('word ' + s); continue; }
    text.push(s);
    const c = getComputedStyle(e), seen = e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    // Layout may move. What must hold for each run of words: seen, inside the page, not cut by a box, type not altered.
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    let cut = false;
    if (seen && r.width > 1) for (let p = e; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.position === 'fixed') break;
      if (/hidden|clip/.test(o.overflowX + o.overflowY)) { const q = p.getBoundingClientRect(); if (r.left < q.left - 2 || r.right > q.right + 2 || r.top < q.top - 4 || r.bottom > q.bottom + 4) cut = true; }
    }
    // Part of a word past either edge counts, unless its own box scrolls sideways by design. So does a text squeezed to nothing.
    let scrolls = false;
    for (let p = e; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) scrolls = true;
    const off = seen && !scrolls && (r.width > 1 ? r.left < -2 || r.right > innerWidth + 2 : s.length > 1);
    words.push([s.slice(0, 40), seen, cut, off, c.direction, c.letterSpacing === 'normal' ? 0 : 1, c.textTransform, c.clipPath, c.webkitMaskImage].join('|'));
    sizes.push(Math.round(parseFloat(c.fontSize) * 10) / 10);
    // How strongly the words are painted, all parents included.
    let paint = 1, floats = false;
    for (let p = e; p; p = p.parentElement) { const o = getComputedStyle(p); paint *= Number(o.opacity); if (/fixed|sticky/.test(o.position)) floats = true; }
    strength.push(Math.round(paint * 100) / 100);
    // The middle half of every line. Two of these on one another mean words printed over words.
    if (seen && !cut && !floats && !scrolls) for (const q of range.getClientRects()) if (q.width > 3 && q.height > 5) lines.push([q.left, q.top + q.height / 4, q.right, q.bottom - q.height / 4, s.slice(0, 24)]);
  }
  lines.sort((a, b) => a[1] - b[1]);
  const piled = new Set();
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length && lines[j][1] < lines[i][3] - 2; j++) if (Math.min(lines[i][2], lines[j][2]) - Math.max(lines[i][0], lines[j][0]) > 3) piled.add([lines[i][4], lines[j][4]].sort().join(' on '));
  const clicks = all('a[href],button,select,input,textarea,summary').map(e => (e.id || e.getAttribute('href') || e.textContent.trim().slice(0, 30)) + ':' + getComputedStyle(e).pointerEvents);
  // Paint that lets clicks through still hides what is under it, so for these two checks everything takes part in hit testing.
  const solid = document.head.appendChild(document.createElement('style'));
  solid.textContent = 'body *{pointer-events:auto!important}';
  const reach = all('a[href],button,select,input,textarea,summary').filter(e => {
    const r = e.getBoundingClientRect();
    return e.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
  }).map(e => { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); const inside = hit && e.contains(hit) && hit !== e; return (e.id || e.textContent.trim().slice(0, 30)) + ':' + Boolean(hit && (e.contains(hit) || hit.contains(e)) && !(inside && getComputedStyle(hit).position === 'absolute' && !hit.textContent.trim() && !hit.matches('img,svg,svg *,input'))); });
  solid.remove();
  const api = window.SC_SAME_PAGE_RESOLVER || window.SCSamePageResolver || window.SC_SAME_PAGE, manifest = window.SC_SAME_PAGE_MANIFEST;
  const lang = document.documentElement.lang;
  const outcomes = api && api.resolve && manifest ? manifest.languages.map(l => { const r = api.resolve(manifest, 'https://marsharbel.com' + location.pathname, l, lang); return [l, r.available, r.reason, r.href].join(' '); }) : ['no resolver on page'];
  if (floating) {
    for (const e of every('.topbar a[href]')) header.push('link ' + e.getAttribute('href'));
    for (const e of every('.topbar :is(button,input,select)')) header.push('control ' + [e.tagName, e.id, e.disabled, e.getAttribute('aria-label') || '', e.title].join('#'));
    for (const e of every('.topbar [aria-label]')) header.push('label ' + e.getAttribute('aria-label'));
  }
  const meta = n => document.querySelector(`meta[name="${n}"]`)?.content ?? null;
  const select = document.querySelector('#sc-language-select');
  return {
    url: location.pathname, lang, dir: document.documentElement.dir, direction: getComputedStyle(document.body).direction,
    title: document.title, description: meta('description'), robots: meta('robots'),
    canonical: document.querySelector('link[rel=canonical]')?.href ?? null, hreflang: all('link[hreflang]').map(l => l.hreflang + ' ' + l.href),
    // How much of each picture can be seen: 1 means the whole picture, less means cropped by its box.
    pictures: all('main img').filter(i => i.checkVisibility({ visibilityProperty: true }) && i.naturalWidth && i.clientWidth > 1).map(i => {
      const r = i.getBoundingClientRect(), fit = getComputedStyle(i).objectFit, a = i.naturalWidth / i.naturalHeight, b = i.clientWidth / i.clientHeight;
      let shown = fit === 'cover' ? Math.min(a / b, b / a) : 1;
      for (let p = i.parentElement; p && p !== document.body; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); shown *= Math.max(0, Math.min(1, (Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)) / r.height)) * Math.max(0, Math.min(1, (Math.min(r.right, q.right) - Math.max(r.left, q.left)) / r.width)); break; }
      return [i.getAttribute('src'), Math.round(shown * 100)];
    }),
    photographs: all('main img').map(i => { let paint = 1; for (let p = i; p; p = p.parentElement) paint *= Number(getComputedStyle(p).opacity); return [i.getAttribute('src'), i.checkVisibility({ visibilityProperty: true }) && i.naturalWidth > 0 && i.clientWidth > 1 && paint > 0.05]; }),
    text, header: header.sort(), words, sizes, strength, piled: [...piled], clicks, focus: all('a[href],button,input,select,textarea,summary,[tabindex]').filter(e => e.tabIndex >= 0 && !e.disabled && e.checkVisibility({ visibilityProperty: true })).map(e => e.tagName + (e.getAttribute('href') || e.id || '')), links: all('a[href]').map(a => a.getAttribute('href')), images: all('img').map(i => i.getAttribute('src') + '|' + i.getAttribute('alt')),
    controls: all('button,input,select,textarea,summary,form,audio,video,iframe').map(e => [e.tagName, e.id, e.name || '', e.disabled || false, e.getAttribute('aria-label') || ''].join('#')),
    labels: all('[aria-label],[title],[placeholder]').map(e => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('placeholder')].join('|')),
    languages: select ? [...select.options].map(o => [o.value, o.text, o.disabled, o.selected].join('=')) : [], selectors: document.querySelectorAll('#sc-language-select').length,
    outcomes, reach, jsonld: all('script[type="application/ld+json"]').map(s => s.textContent), overflow: document.documentElement.scrollWidth - innerWidth,
    storage: Object.keys(localStorage).concat(Object.keys(sessionStorage)).sort(),
  };
}

// Real use, on both servers: choosing every language from every homepage, the main actions, keyboard, scroll and no JavaScript.
async function journeys(browser, failures) {
  const homes = ['', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans'];
  const steps = homes.flatMap(from => ['en', ...homes.slice(1)].map(to => ({ name: `language ${from || 'en'} to ${to}`, from, want: to === 'en' ? '/' : `/${to}/`, act: async p => { await p.waitForFunction(() => window.SC_LANGUAGE_SWITCH); await p.waitForTimeout(250); await p.locator('#sc-language-select').selectOption(to, { timeout: 5000 }); } })))
    .concat(homes.flatMap(from => ['.home-hero-cta', '.home-hero-cta2', '.home-hero-link >> nth=0', '.home-hero-quick a >> nth=1'].map(target => ({ name: `${from || 'en'} ${target}`, from, moves: true, act: p => p.locator(target).click({ timeout: 5000 }) }))))
    .concat(homes.map(from => ({ name: `${from || 'en'} without JavaScript`, from, moves: true, noJs: true, act: p => p.locator('.home-hero-cta').click({ timeout: 5000 }) })))
    .concat(homes.map(from => ({ name: `${from || 'en'} keyboard and scroll`, from, act: async p => { await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.mouse.wheel(0, 1200); await p.waitForTimeout(400); } })));
  const run = async (base, step) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', javaScriptEnabled: !step.noJs });
    try {
      await context.route('**/*', r => r.request().url().startsWith(base) && r.request().method() === 'GET' ? r.continue() : r.abort());
      const page = await context.newPage();
      await page.goto(`${base}/${step.from ? step.from + '/' : ''}`, { waitUntil: 'load' });
      const start = page.url();
      await step.act(page);
      if (step.moves) await page.waitForURL(u => u.href !== start, { timeout: 6000 });
      if (step.want) await page.waitForURL(u => u.pathname === step.want, { timeout: 6000 });
      await page.waitForTimeout(500);
      await page.waitForLoadState('load');
      if (step.noJs) return JSON.stringify([page.url().replace(base, ''), await page.title()]);
      return await page.evaluate(() => JSON.stringify([location.pathname + location.search + location.hash, document.documentElement.lang, document.documentElement.dir, localStorage.getItem('sc_last_explicit_language'), localStorage.getItem('sc_lang_pref'), document.querySelector('#sc-language-select')?.value, document.querySelector('h1')?.textContent, Math.round(scrollY), document.activeElement?.className]));
    } catch (e) { return 'did not complete: ' + e.message.split('\n')[0].slice(0, 100); } finally { await context.close(); }
  };
  let i = 0, good = 0;
  await Promise.all(Array.from({ length: Number(args.jobs || 8) }, async () => {
    while (i < steps.length) {
      const step = steps[i++];
      const [before, after] = await Promise.all([run(args.base, step), run(args.candidate, step)]);
      if (before === after && !after.startsWith('did not') && (!step.want || JSON.parse(after)[0] === step.want)) good++;
      else failures.push({ route: step.name, field: 'journey', before, after });
    }
  }));
  console.log(`${good === steps.length ? 'PASS' : 'FAIL'} journeys ${width}x${height}: ${good}/${steps.length}`);
}

(async () => {
  if (!routes.length) throw new Error('No pages selected.');
  const browser = markQa(await chromium.launch({ executablePath: process.env.CHROME || undefined }));
  const open = async (base, route) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'America/New_York', javaScriptEnabled: args.js !== 'off' });
    try {
      await context.route('**/*', r => /^data:|^blob:/.test(r.request().url()) || (r.request().url().startsWith(base) && r.request().method() === 'GET') ? r.continue() : r.abort());
      // Without JavaScript the larger text has to arrive inside the page itself.
      if (args.zoom && args.js === 'off') await context.route(u => u.origin === new URL(base).origin && !/\.\w+$/.test(u.pathname), async r => { const got = await r.fetch(); await r.fulfill({ response: got, body: (await got.text()).replace('</head>', `<style>html{font-size:${args.zoom}% !important}</style></head>`) }); });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message.slice(0, 120)));
      page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().replace(base, '')); });
      if (args.js !== 'off') await page.clock.setFixedTime(new Date('2026-12-25T15:00:00Z'));
      const response = await page.goto(base + route, { waitUntil: 'load', timeout: 45000 });
      // Let a page that redirects itself arrive, then wait for fonts and for images that have started loading.
      await page.waitForTimeout(500);
      await page.waitForLoadState('load');
      if (args.zoom && args.js !== 'off') await page.addStyleTag({ content: `html{font-size:${args.zoom}% !important}` });
      await page.evaluate(() => Promise.race([Promise.all([document.fonts.ready, ...[...document.images].map(i => { i.loading = 'eager'; return i; }).map(i => i.decode().catch(() => 0))]), new Promise(r => setTimeout(r, 6000))]).then(() => 1));
      await page.waitForTimeout(600);
      // The two servers differ only by port, so their own origin is written the same way.
      const result = JSON.parse(JSON.stringify(await page.evaluate(collect, args.js !== 'off')).replaceAll(new URL(base).origin, 'http://site'));
      return { status: response.status(), errors: [...new Set(errors)].sort(), result, tier: await page.evaluate(() => document.documentElement.dataset.vigil || 'off'), added: await page.evaluate(() => [...document.querySelectorAll('[data-sc-vigil]')].filter(e => e.textContent.trim() || (e.getAttribute('aria-hidden') !== 'true') || getComputedStyle(e).pointerEvents !== 'none').length) };
    } finally { await context.close(); }
  };
  const failures = [], done = [], retried = [], seen = { compared: 0, of: 0 };
  const crypto = require('node:crypto'), kept = args.cache && path.join(args.cache, crypto.createHash('sha1').update([fs.readFileSync(__filename), args.base, width, height, args.zoom, args.js].join('|')).digest('hex').slice(0, 16));
  if (kept) fs.mkdirSync(kept, { recursive: true });
  const baseline = async (route, fresh) => {
    const file = kept && path.join(kept, encodeURIComponent(route) + '.json');
    if (file && !fresh && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
    const got = await open(args.base, route);
    if (file) fs.writeFileSync(file, JSON.stringify(got));
    return got;
  };
  const compare = async (route, fresh) => {
    const [a, b] = await Promise.all([baseline(route, fresh), open(args.candidate, route)]);
    const found = [];
    const same = (name, x, y) => {
      if (x === undefined || y === undefined) return found.push({ route, field: name, note: 'missing evidence' });
      if (UNORDERED.has(route) && Array.isArray(x)) { x = [...x].sort(); y = [...y].sort(); }
      if (name === 'words' && x.length === y.length) { // Words the baseline cut off may now be shown whole. Never the other way round.
        y = y.map((v, k) => { const p = x[k].split('|'), q = v.split('|'), at = p.length - 7; for (const k of [at, at + 1]) if (p[k] === 'true' && q[k] === 'false') q[k] = 'true'; return q.join('|'); });
      }
      if (name === 'sizes') { const n = x.findIndex((v, k) => y[k] < v - 0.2); if (n >= 0 && !UNORDERED.has(route)) found.push({ route, field: 'smaller text', before: `${x[n]}px ${a.result.text[n].slice(0, 40)}`, after: `${y[n]}px` }); return; }
      if (name === 'strength') { const n = x.findIndex((v, k) => y[k] < v - 0.04); if (n >= 0) found.push({ route, field: 'faded words', before: `${x[n]} ${a.result.text[n].slice(0, 40)}`, after: y[n] }); return; }
      if (name === 'piled') { const extra = y.filter(v => !x.includes(v)); if (extra.length) found.push({ route, field: 'words on words', count: extra.length, after: extra[0] }); return; }
      if (name === 'photographs') { seen.of += x.length; seen.compared += x.filter(v => v[1]).length; const n = x.findIndex((v, k) => v[1] && !(y[k] && y[k][1])); if (n >= 0) found.push({ route, field: 'picture not shown', src: x[n][0] }); return; }
      if (name === 'pictures') { // Compared by file, because lazy pictures may not all have arrived on both sides.
        for (const [src, now] of y) { const before = x.filter(v => v[0] === src).map(v => v[1]); if (before.length && now < Math.min(...before) - 3) { found.push({ route, field: 'picture cropped', src, before: Math.min(...before) + '%', after: now + '%' }); } }
        return;
      }
      if (name === 'reach') { // Different things may be on the first screen now; whatever is there must be reachable.
        const blocked = y.filter(v => v.endsWith(':false') && !x.includes(v)); if (blocked.length) found.push({ route, field: 'covered', after: blocked[0] }); return;
      }
      if (name === 'overflow') { if (y > x) found.push({ route, field: 'overflow', before: x, after: y }); return; }
      const p = JSON.stringify(x), q = JSON.stringify(y);
      if (p === q) return;
      const i = Array.isArray(x) ? x.findIndex((v, n) => v !== y[n]) : 0;
      found.push({ route, field: name, before: Array.isArray(x) ? x[i] ?? `(${x.length} items)` : x, after: Array.isArray(y) ? y[i] ?? `(${y.length} items)` : y });
    };
    if (!a.result.text.length && route !== '/404') found.push({ route, field: 'text', note: 'baseline page is empty' });
    same('status', a.status, b.status); same('errors', a.errors, b.errors);
    for (const k of Object.keys(a.result)) same(k, a.result[k], b.result[k]);
    const expected = tiers[b.result.url.replace(/\/index\.html$/, '/').replace(/\.html$/, '')]; // A page that redirects has its target's tier.
    if (b.tier !== expected && !(b.tier === 'off' && args.js === 'off')) found.push({ route, field: 'tier', before: expected, after: b.tier });
    if (b.added) found.push({ route, field: 'added nodes', note: 'a decorative node has text, takes clicks or is exposed to assistive tools' });
    return found;
  };
  if (args.js === 'off') console.log('without JavaScript');
  if (args.zoom) console.log(`text size ${args.zoom}%`);
  if (kept) console.log('PARTIAL: the baseline was read from an earlier run. It cannot be used for a release.');
  if (args.journeys !== '0') await journeys(browser, failures); else console.log('PARTIAL: real actions were switched off for this run. It cannot be used for a release.');
  let next = 0;
  await Promise.all(Array.from({ length: Number(args.jobs || 8) }, async () => {
    while (next < routes.length) {
      const route = routes[next++];
      try {
        let found = await compare(route);
        if (found.length) { retried.push({ route, first: found }); found = await compare(route, true); } // A real difference shows twice. The first run is kept as evidence.
        failures.push(...found); done.push(route);
      } catch (e) { failures.push({ route, field: 'load', note: e.message.slice(0, 200) }); }
    }
  }));
  await browser.close();
  if (done.length !== routes.length) failures.push({ field: 'coverage', note: `${done.length} of ${routes.length} pages compared` });
  const by = {}; for (const r of done) { const l = r.match(/^\/(ar|fr|es|pt|it|de|pl|ru|hi|th|zh-Hans)\//)?.[1] || 'en'; by[l] = (by[l] || 0) + 1; }
  if (args.report) fs.writeFileSync(args.report, JSON.stringify({ viewport: `${width}x${height}`, pages: done.length, by, failures, retried }, null, 1));
  for (const f of failures.slice(0, 25)) console.log('DIFF', JSON.stringify(f).slice(0, 330));
  console.log(`${failures.length ? 'FAIL' : 'PASS'} ${width}x${height}: ${done.length}/${routes.length} pages, ${failures.length} differences, ${retried.length} needed a second look, ${seen.compared} of ${seen.of} photographs shown on the baseline and compared`, JSON.stringify(by));
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
