// What the tests of the angel prayers have in common. Each function looks at the page as it stands and returns a list of faults.
const { english, routes } = require('../locales/registry.json').pageMirrors['angel-prayers-master'];
const ROUTES = { en: english, ...routes };

// Letters disappear, everything behind them stays.
const MUTE = 'html { scroll-behavior: auto !important; } *, *::before, *::after { transition: none !important; } body.mute *, body.mute *::before, body.mute *::after { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; } body.mute svg, body.mute .topbar img { opacity: 0 !important; }';

// Words that do not stand out enough from the picture behind them: 4.5 to 1, large letters and the tools of the header 3 to 1. The page needs the styles of MUTE.
async function unreadable(page) {
  const words = await page.evaluate(() => {
    const out = [];
    document.body.classList.remove('mute');
    for (const e of document.querySelectorAll('main :is(h1, h2, p, figcaption, .btn, .share-bar button), .topbar :is(.brand, .sc-menu-btn), .footer a')) {
      const range = document.createRange(), s = getComputedStyle(e); range.selectNodeContents(e);
      if (!e.textContent.trim() || s.visibility === 'hidden' || +s.opacity === 0 || +getComputedStyle(e.closest('.angel-open') || e).opacity < .9) continue; // A title that is leaving is not read any more, a button that waits is not there yet.
      for (const r of range.getClientRects()) {
        if (r.width <= 4 || r.height <= 6 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth) continue;
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (top && !e.contains(top) && !top.contains(e)) continue;
        out.push([e.textContent.trim().slice(0, 20), s.color, parseFloat(s.fontSize) >= 24, r.left, r.top, r.width, r.height]);
      }
    }
    for (const e of document.querySelectorAll('.topbar .sc-menu-tools svg')) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(e).visibility !== 'hidden') out.push(['tool in the header', getComputedStyle(e).color, true, r.left, r.top, r.width, r.height]); }
    document.body.classList.add('mute');
    return out;
  });
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(async ([picture, words]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + picture; await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = img.width; c.height = img.height; g.drawImage(img, 0, 0);
    const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, light = (r, g, b) => .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
    return words.map(([name, colour, large, x, y, w, h]) => {
      const d = g.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data, q = []; for (let i = 0; i < d.length; i += 4) q.push(light(d[i], d[i + 1], d[i + 2])); q.sort((a, b) => a - b);
      const ink = light(...colour.match(/[\d.]+/g).map(Number)), against = [q[Math.floor(q.length * .01)], q[Math.floor(q.length * .99)]].map(v => (Math.max(v, ink) + .05) / (Math.min(v, ink) + .05));
      return [name, large, Math.min(...against)];
    }).filter(([, large, ratio]) => ratio < (large ? 3 : 4.5));
  }, [picture, words]);
}

// Texts that are missing, cut, outside the window, on top of each other or too small for a finger.
const misplaced = page => page.evaluate(() => {
  const bad = [], main = document.querySelector('main'), wide = document.documentElement.clientWidth, name = e => e.textContent.trim().slice(0, 24);
  const all = [...main.querySelectorAll('h1, h2, p, figcaption, a.btn, button')].filter(e => e.offsetParent !== null).map(e => [e, e.getBoundingClientRect()]);
  if (document.documentElement.scrollWidth > innerWidth) bad.push('the page is wider than the window');
  if (all.length < 28) bad.push(`only ${all.length} texts are shown`);
  for (const [e, r] of all) {
    if (r.width < 4 || r.height < 8) bad.push('no room: ' + name(e));
    if (r.left < -.5 || r.right > wide + .5) bad.push('outside: ' + name(e));
    if (e.scrollWidth > e.clientWidth + 1) bad.push('cut: ' + name(e));
    if (e.matches('a, button') && (r.width < 44 || r.height < 44)) bad.push('small: ' + name(e));
  }
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const [a, p] = all[i], [b, q] = all[k];
    if (!a.contains(b) && !b.contains(a) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) bad.push(`${name(a)} and ${name(b)} lie on each other`);
  }
  if (main.querySelector('h1').getBoundingClientRect().top < document.querySelector('.topbar').getBoundingClientRect().bottom) bad.push('the title is under the header');
  return bad;
});

// Words that begin on one line and end on the next. A line may end behind a hyphen. Thai and Chinese have no spaces: there the marked words and the title count.
const torn = page => page.evaluate(() => {
  const bad = [], range = document.createRange(), language = document.documentElement.lang, main = document.querySelector('main');
  const lines = () => new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top))).size;
  const whole = e => { range.selectNodeContents(e); if (lines() > 1) bad.push(e.textContent.trim()); };
  main.querySelectorAll('.cta-row :is(.enc-note, .launch-english-qualifier)').forEach(whole);
  if (language === 'th') main.querySelectorAll('thai-word, thai-word-wide').forEach(whole);
  if (/^zh/.test(language)) whole(main.querySelector('h1'));
  if (language === 'th' || /^zh/.test(language)) return bad;
  const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) for (const word of texts.currentNode.data.matchAll(/[^\s\-–—/]+/g)) { range.setStart(texts.currentNode, word.index); range.setEnd(texts.currentNode, word.index + word[0].length); if (lines() > 1) bad.push(word[0]); }
  return bad;
});

// This browser draws in software, which the scene refuses. A card made of paper says yes to everything and writes down what is asked of it.
const paper = page => page.addInitScript(() => {
  window.card = { asked: 0, pictures: 0, made: 0, deleted: 0, lost: 0 };
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    if (kind !== 'webgl2' || !this.closest('.angel-view')) return kind === 'webgl2' ? null : real.call(this, kind, ...rest);
    card.asked++;
    return card.gl ??= new Proxy({}, { get: (_, k) => /^[A-Z0-9_]+$/.test(k) ? k : (...a) => {
      if (k === 'blitFramebuffer') card.pictures++;
      if (k === 'createTexture') card.made++;
      if (k === 'deleteTexture') card.deleted++;
      if (k === 'getExtension') return /debug/.test(a[0]) ? { UNMASKED_RENDERER_WEBGL: 'name' } : /lose/.test(a[0]) ? { loseContext: () => { card.lost++; } } : null;
      return k === 'getParameter' ? 'Paper card' : k === 'getProgramParameter' ? true : k === 'getSyncParameter' ? 'SIGNALED' : k === 'getUniformLocation' ? { name: a[1] } : k === 'isContextLost' ? card.lost > 0 : /^create/.test(k) ? {} : k === 'getAttachedShaders' ? [] : '';
    } });
  };
});

// Where his foot stands in the window once we have landed, in pixels: its edges, the highest point of the hem over it, its sole.
const foot = async (page, time = 40) => { await page.waitForFunction(() => document.querySelector('.angel-view canvas').scene?.state.side); return page.evaluate(time => { const { scene } = document.querySelector('.angel-view canvas'); scene.hold(scene.where(), time); return scene.state.foot; }, time); };

// What a strip of the window shows: rows of [red, green, blue], one for each point.
const colours = async (page, x, y, width, height) => {
  const shot = (await page.screenshot({ scale: 'css', clip: { x, y, width, height } })).toString('base64');
  return page.evaluate(async shot => { const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return Array.from({ length: c.height }, (_, y) => { const d = g.getImageData(0, y, c.width, 1).data; return Array.from({ length: c.width }, (_, x) => [d[x * 4], d[x * 4 + 1], d[x * 4 + 2]]); }); }, shot);
};

// How much of the opening's glass lies on him once we have landed, in per cent: [on skin and leather, on silk]. The pictures of the scene know where he is.
const onHim = page => page.evaluate(async () => {
  const { scene } = document.querySelector('.angel-view canvas'), box = s => document.querySelector(s).getBoundingClientRect(); scene.hold(0, 14);
  const { side, fit: [x, y, w, h] } = scene.state, glass = box('.angel-open .angel-glass'), view = box('.angel-view'), flip = document.documentElement.dir === 'rtl' && side === 'wide', cloth = side === 'tall' ? .5658 : .6121;
  const read = async name => { window.maps ??= {}; return maps[side + name] ??= await (async () => { const get = async cache => createImageBitmap(await (await fetch(`/media/prayer/angel-${side}-${name}.webp`, { cache })).blob()), img = await get('default').catch(() => get('reload')) /* a computer with too much to do may fail once */, c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height); })(); };
  const kinds = await read('kinds'), robe = await read('robe'), at = (m, u, v) => { const i = (Math.min(m.height - 1, Math.floor(v * m.height)) * m.width + Math.min(m.width - 1, Math.floor(u * m.width))) * 4; return m.data.subarray(i, i + 4); };
  let n = 0, foot = 0, silk = 0;
  for (let i = 0; i < 48; i++) for (let j = 0; j < 48; j++) {
    const left = glass.left + (i + .5) / 48 * glass.width, top = glass.top + (j + .5) / 48 * glass.height; if (top > innerHeight) continue; n++;
    const u = x + (flip ? 1 - (left - view.left) / view.width : (left - view.left) / view.width) * w, v = y + (top - view.top) / view.height * h; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    const k = at(kinds, u, v); if (k[0] + k[1] > 90) foot++; if (v < cloth && at(robe, u, v / cloth)[3] > 128) silk++;
  }
  return [foot, silk].map(k => Math.round(k / n * 1000) / 10);
});

module.exports = { ROUTES, MUTE, unreadable, misplaced, torn, paper, foot, colours, onHim };
