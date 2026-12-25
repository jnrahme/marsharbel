// Guard for R10 and R21: reads real pixels. Text is made transparent, the page is photographed in strips, and each line
// of words is compared with what is truly behind or drawn over it. Fails on any line below the WCAG limit that the
// baseline does not also fail. Usage: --base URL --candidate URL [--viewport WxH] [--zoom 200] [--only regex] [--jobs 3]
const { chromium } = require('playwright');
const fs = require('node:fs');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const [width, height] = (args.viewport || '1280x800').split('x').map(Number);
const tiers = JSON.parse(fs.readFileSync(__dirname + '/vigil-tiers.json', 'utf8')).tiers;
// Everything except the verification file and the story readers, which this design does not touch.
const html = r => fs.readFileSync(require('node:path').join(__dirname, '../..', r.endsWith('/') ? r + 'index.html' : r + '.html'), 'utf8');
const routes = Object.keys(tiers).filter(r => !r.startsWith('/google') && !/is-story-page/.test(html(r)) && (!args.only || new RegExp(args.only).test(r))).filter((r, i) => !args.shard || i % +args.shard.split('/')[1] === +args.shard.split('/')[0] - 1);

// The header is two or three rows high depending on the language, so its real edge decides what is on show.
const edge = () => Math.max(130, Math.ceil(document.querySelector('header.topbar')?.getBoundingClientRect().bottom || 0) + 2);
const lines = head => {
  const out = [], walk = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || e.closest('[aria-hidden=true],[data-sc-vigil],option,script,style') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    // Words laid over photographs and footage are judged in the opening tests, not against a moving picture here.
    const s = getComputedStyle(e), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    range.selectNodeContents(n);
    for (const q of range.getClientRects()) if (q.width > 4 && q.top >= head && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth) out.push({ t: n.data.trim().slice(0, 40), x: q.x, y: q.y, w: q.width, h: q.height, c: s.color.match(/[\d.]+/g).map(Number), big });
  }
  return out;
};
const judge = async ([png, items]) => {
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const image = new Image(); image.src = 'data:image/png;base64,' + png; await image.decode();
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0);
  return items.filter(t => {
    const d = g.getImageData(Math.floor(t.x), Math.floor(t.y), Math.ceil(t.w), Math.max(1, Math.ceil(t.h))).data, a = [];
    for (let k = 0; k < d.length; k += 4) a.push([d[k], d[k + 1], d[k + 2]]);
    a.sort((x, y) => lum(x) - lum(y));
    const alpha = t.c[3] ?? 1;
    return [a[Math.floor(a.length * 0.02)], a[Math.floor(a.length * 0.98)]].some(b => {
      const x = lum(t.c.slice(0, 3).map((v, i) => v * alpha + b[i] * (1 - alpha))), y = lum(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < (t.big ? 3 : 4.5);
    });
  }).map(t => t.t);
};
(async () => {
  if (!routes.length) throw new Error('No pages selected.');
  const browser = await chromium.launch();
  const read = async (base, route) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
    try {
      await context.route('**/*', r => /^data:/.test(r.request().url()) || (r.request().url().startsWith(base) && r.request().method() === 'GET') ? r.continue() : r.abort());
      const page = await context.newPage();
      await page.goto(base + route, { waitUntil: 'load', timeout: 45000 });
      await page.waitForTimeout(300); // Lets a page that forwards to another one finish doing so.
      await page.waitForLoadState('load');
      if (args.zoom) await page.addStyleTag({ content: `html{font-size:${args.zoom}% !important}` });
      await page.waitForTimeout(700);
      // Boxes with their own scrollbar are opened out, so every line in them is on show and is measured.
      await page.evaluate(() => { for (const e of document.querySelectorAll('main *')) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && !e.matches('textarea,select')) e.style.setProperty('max-height', 'none', 'important'); });
      const weak = new Set(); let count = 0;
      const total = await page.evaluate(() => document.documentElement.scrollHeight), head = await page.evaluate(edge);
      for (let y = 0; y < total; y += Math.max(120, height - head - 50)) {
        await page.evaluate(v => scrollTo(0, v), y);
        await page.waitForTimeout(90);
        const items = await page.evaluate(lines, head);
        if (!items.length) continue;
        const hide = await page.addStyleTag({ content: 'main *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;transition:none!important}' });
        const png = (await page.screenshot()).toString('base64');
        await hide.evaluate(e => e.remove());
        count += items.length;
        for (const t of await page.evaluate(judge, [png, items])) weak.add(t);
      }
      return { weak, count };
    } finally { await context.close(); }
  };
  let next = 0, lineCount = 0, better = 0; const failures = [];
  await Promise.all(Array.from({ length: Number(args.jobs || 3) }, async () => {
    while (next < routes.length) {
      const route = routes[next++];
      try {
        const now = await read(args.candidate, route);
        lineCount += now.count;
        if (!now.count && !(await read(args.base, route)).count) continue; // Pages that redirect or hold no text in main.
        if (!now.count) failures.push([route, 'no words measured']);
        if (!now.weak.size) continue;
        const before = await read(args.base, route);
        better += [...before.weak].filter(t => !now.weak.has(t)).length;
        for (const t of now.weak) if (!before.weak.has(t)) failures.push([route, t]);
      } catch (e) { failures.push([route, 'did not load: ' + e.message.slice(0, 80)]); }
    }
  }));
  await browser.close();
  failures.slice(0, 30).forEach(f => console.log('WEAK', f.join(' | ')));
  console.log(`${failures.length ? 'FAIL' : 'PASS'} contrast ${width}x${height}${args.zoom ? ' text ' + args.zoom + '%' : ''}: ${routes.length} pages, ${lineCount} lines, ${failures.length} newly weak`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
