// Follow the prayer itself rather than forcing a result into the DOM.
const { test, expect, chromium, webkit, firefox } = require('@playwright/test');
const key = 'scPrayerWell';
const { prefixes: languages } = require('./helpers/prayer-valley');
const prayers = ['the-sick', 'healing', 'anxiety', 'depression', 'family', 'a-miracle', 'students', 'pregnancy', 'addiction']
  .map(s => '/saint-charbel-prayer-for-' + s).concat(['/saint-charbel-novena', '/saint-charbel-chaplet', '/litany-of-saint-charbel']);
test.use({ serviceWorkers: 'block' });
async function local(ctx) {
  await ctx.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  await ctx.route(url => url.hostname !== '127.0.0.1', r => r.abort());
}
test.beforeEach(async ({ context }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'finger and mouse are the two kinds that differ');
  await local(context);
});
function terms(prefix) {
  return require('../locales/' + (prefix ? 'ar' : 'en') + '/prayer-well.json');
}
const entry = prefix => prefix + '/prayer-library#blessing';
const record = page => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
const labels = page => page.locator('.prayer-amen button');
async function amen(page, prefix = '', index = 0) {
  const words = terms(prefix);
  const button = labels(page).nth(index);
  await expect(button).toHaveAccessibleName(words['well.amen']);
  await button.focus();
  await page.keyboard.press(index % 2 ? 'Space' : 'Enter');
  await expect(button).toBeFocused();
  const status = page.locator('.prayer-amen [role="status"]').nth(index);
  await expect(status).toHaveText(words['well.return']);
  const link = status.getByRole('link', { name: words['well.return'] });
  await expect(link).toHaveAttribute('href', entry(prefix));
  await page.keyboard.press(page.context().browser().browserType() === webkit ? 'Alt+Tab' : 'Tab');
  await expect(link).toBeFocused();
  return link;
}
// The frame of the keyboard focus stands out from the ground beside it, on ivory paper as on the dark band of the novena.
async function framed(page, thing, where) {
  await thing.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const { x, y, height } = await thing.boundingBox();
  const shot = await page.screenshot({ clip: { x: x - 9, y: y + height / 2, width: 9, height: 1 } });
  const contrast = await page.evaluate(async src => {
    const image = new Image(); image.src = src; await image.decode();
    const c = new OffscreenCanvas(image.width, 1), g = c.getContext('2d'); g.drawImage(image, 0, 0);
    const light = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    const row = Array.from({ length: image.width }, (_, i) => light(g.getImageData(i, 0, 1, 1).data) + .05);
    return Math.max(...row.map(v => Math.max(v / row[0], row[0] / v))); // The first point is bare ground.
  }, 'data:image/png;base64,' + shot.toString('base64'));
  expect(contrast, where + ': the frame of the focus').toBeGreaterThan(3);
}
test('all twelve endings work in engines without relational selectors', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'one full tour of the twelve pages');
  test.setTimeout(90000);
  await page.addInitScript(() => {
    for (const owner of [Document.prototype, Element.prototype]) for (const key of ['querySelector', 'querySelectorAll']) {
      const query = owner[key];
      owner[key] = function (selector) {
        if (selector.includes(':has(')) throw new DOMException(selector, 'SyntaxError');
        return query.call(this, selector);
      };
    }
  });
  let total = 0;
  for (const path of prayers) total += await checkEndings(page, '', path);
  expect(total).toBe(31);
});

async function checkEndings(page, prefix, slug) {
  const path = prefix + (prefix && slug === '/saint-charbel-novena' ? '/novena' : slug);
  await page.goto(path);
  const count = path.endsWith('novena') ? 9 : /for-(the-sick|healing)$/.test(path) ? 3 :
    path.includes('-prayer-for-') ? 2 : 1;
  await expect(labels(page)).toHaveCount(count);
  const ends = await labels(page).evaluateAll(els => els.map(button => {
    const wrap = button.parentNode, p = wrap.previousElementSibling;
    const rect = button.getBoundingClientRect();
    return {
      last: p?.textContent.trim().slice(-12), element: p?.tagName,
      day: wrap.closest('[id^=day-]')?.id || '',
      button: rect.toJSON(), preceding: p.getBoundingClientRect().toJSON(),
      fits: rect.width >= 44 && rect.height >= 44 && rect.x >= 0 && rect.right <= innerWidth && p.getBoundingClientRect().bottom <= rect.top + 1
    };
  }));
  expect(await record(page)).toBeNull();
  expect(await labels(page).evaluateAll(nodes => new Set(nodes.map(el => el.closest('.card'))).size)).toBe(count);
  for (let i = 0; i < count; i++) {
    const end = ends[i];
    expect(end.element).toBe('P');
    expect(end.last).toMatch(prefix ? /آمين[."]*$/ : /Amen[."]*$/);
    expect(end.day).toBe(count === 9 ? 'day-' + (i + 1) : '');
    expect(end.fits, path + ' ' + JSON.stringify(end)).toBe(true);
    if (!i) await page.keyboard.press('Tab'); // From here on the browser shows where the keyboard stands.
    if (!i) await labels(page).first().focus();
    if (!i) await framed(page, labels(page).first(), path + ' Amen');
    const link = await amen(page, prefix, i);
    if (!i) await framed(page, link, path + ' link');
    expect((await record(page)).page).toBe(path + (end.day ? '#' + end.day : ''));
  }
  await page.evaluate(k => sessionStorage.removeItem(k), key);
  return ends.length;
}
for (const prefix of languages) for (const slug of prayers) {
  test('each full prayer ends at a keyboard-accessible Amen ' + prefix + slug, async ({ page }) => {
    await checkEndings(page, prefix, slug);
  });
}

for (const prefix of languages) {
  test('a finished prayer lasts through a visit, expires next day and never crosses a fresh tab ' + (prefix || 'en'), async ({ context, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(prefix + prayers[1]);
    await amen(page, prefix);
    const receipt = await record(page);
    expect(receipt.seen).toBeFalsy();
    await page.keyboard.press('Enter');
    await page.waitForURL('**' + entry(prefix));
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeVisible();
    await expect(page.locator('.pv-bless-btn')).toBeHidden();
    expect((await record(page)).seen).toBe(true);
    await page.reload();
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeVisible();
    const fresh = await context.newPage();
    try {
      await fresh.emulateMedia({ reducedMotion: 'reduce' });
      await fresh.goto(entry(prefix));
      await expect(fresh.locator('.pv-invitation')).toBeVisible();
      await expect(fresh.locator('.pv-still-saint')).toHaveCount(0);
    } finally { await fresh.close(); }
    await page.clock.setFixedTime(new Date(Date.now() + 86400000));
    await page.reload();
    await expect(page.locator('.pv-invitation')).toBeVisible();
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    await expect(page.locator('.pv-verse')).toBeHidden();
    expect(await record(page)).toBeNull();
  });
}

test('the already-open mountain hears Amen locally, including from a novena day', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/prayer-library');
  const tab = await context.newPage();
  try {
    await tab.goto('/saint-charbel-novena');
    await amen(tab, '', 5);
    await page.bringToFront();
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeVisible();
    expect((await record(page)).page).toBe('/saint-charbel-novena#day-6');
  } finally { await tab.close(); }
});

// The style sheet gives a card with one prayer the look of a page from a prayer book. Amen comes into the same card later and must not take it away.
for (const slug of ['pregnancy', 'the-sick']) test('a prayer keeps its ivory page when Amen comes into it: ' + slug, async ({ page }) => {
  await page.goto('/saint-charbel-prayer-for-' + slug);
  await expect(labels(page).first()).toBeVisible();
  const look = () => page.locator('.card.story').evaluateAll(cards => cards.filter(card => card.querySelectorAll(':scope > p').length === 1 && card.querySelector(':scope > p > em:only-child')).map(card => {
    const paper = getComputedStyle(card), words = getComputedStyle(card.querySelector('p'));
    return { paper: paper.backgroundColor, corner: paper.borderTopLeftRadius, frame: paper.outlineWidth, letters: words.fontFamily, size: words.fontSize };
  }));
  const finished = await look();
  expect(finished).toHaveLength(2);
  for (const card of finished) expect(card).toMatchObject({ corner: '18px', frame: '1px', letters: expect.stringContaining('Cormorant') });
  await page.locator('.prayer-amen').evaluateAll(all => all.forEach(ending => ending.remove()));
  expect(await look()).toEqual(finished);
});

test('blocked storage or a bare fragment cannot make a figure appear', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw Error('private'); } });
  });
  await page.goto(entry(''));
  await expect(page.locator('.pv-invitation')).toBeVisible();
  await expect(page.locator('.pv-still-saint')).toHaveCount(0);
  await expect(page.locator('.pv-bless-btn')).toBeHidden();
  await expect(page.locator('.pv-verse')).toBeHidden();
  await page.locator('.pv-cave').first().click();
  await expect(labels(page).first()).toBeVisible();
  await labels(page).first().click();
  const back = page.locator('.prayer-amen a');
  await expect(back).toHaveText(terms('')['well.back']);
  const requests = [];
  page.on('request', r => { if (/charbel-(arms|torso|resting)|prayer-blessing/.test(r.url())) requests.push(r.url()); });
  await back.click();
  await expect(page).toHaveURL(entry(''));
  await expect(page.locator('.pv-invitation')).toBeVisible();
  await expect(page.locator('.pv-still-saint')).toHaveCount(0);
  expect(requests).toEqual([]);
});

for (const type of [chromium, firefox, webkit]) {
  test(type.name() + ' follows the ending, return and still blessing', async ({ baseURL }, info) => {
    test.skip(info.project.name !== 'laptop', 'each engine varies the screen itself');
    test.skip(type === firefox && process.platform === 'linux', 'Firefox does not start as root in the container of the build server');
    test.setTimeout(160000);
    const browser = await type.launch();
    try {
      const ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', reducedMotion: 'reduce' });
      await local(ctx);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      for (const prefix of languages) {
        await page.setViewportSize(prefix ? { width: 390, height: 664 } : { width: 1366, height: 768 });
        await page.goto(entry(prefix));
        await expect(page.locator('.pv-invitation')).toBeVisible();
        const paths = await page.locator('.pv-cave').evaluateAll(els => els.map(a => a.pathname));
        expect(paths).toEqual(prayers.map(slug => prefix + (prefix && slug.endsWith('novena') ? '/novena' : slug)));
        for (const slug of prayers) await checkEndings(page, prefix, slug);
        await page.goto(prefix + prayers[2]);
        const link = await amen(page, prefix);
        await link.click();
        await page.waitForURL('**' + entry(prefix));
        await expect(page.locator('.pv-still-saint')).toBeVisible();
        await expect(page.locator('.pv-verse')).toBeVisible();
        await expect(page.locator('.pv-canvas')).toHaveCount(0);
        await page.evaluate(k => sessionStorage.removeItem(k), key);
        // WebKit can process the fragment after the first layout. Test a real
        // arrival there too, where a missed scroll leaves the entire well below.
        for (const [width, height] of [[750, 340], [375, 548], [1366, 641]]) {
          await page.setViewportSize({ width, height });
          await page.goto(prefix + prayers[1]);
          await (await amen(page, prefix)).click();
          await page.waitForURL('**' + entry(prefix));
          await expect(page.locator('.pv-still-saint')).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(300);
          // A further WebKit layout can reinstate the fragment's original
          // position. Check the view after the browser has painted it.
          await page.screenshot({ scale: 'css' });
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
          expect.soft(await page.evaluate(() => {
            const { top, bottom } = document.querySelector('.pv-still-rim').getBoundingClientRect();
            return top > document.querySelector('.topbar').offsetHeight && bottom <= innerHeight - 14 &&
              document.querySelector('.pv-art').scrollTop === 0;
          }), type.name() + ' ' + width).toBe(true);
          await page.evaluate(k => sessionStorage.removeItem(k), key);
        }
      }
      expect(errors).toEqual([]);
    } finally { await browser.close(); }
  });
}

for (const prefix of languages) {
  test('the last spoken line leaves the reader focused and Amen voluntary ' + (prefix || 'en'), async ({ page }) => {
    await page.addInitScript(() => {
      window.spoken = [];
      Object.defineProperty(window, 'speechSynthesis', { value: {
        cancel() {}, getVoices: () => [],
        speak(utterance) { window.spoken.push(utterance); }
      } });
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    });
    await page.goto(prefix + prayers[1]);
    const reader = page.locator('.read-aloud-btn');
    await expect(labels(page).first()).toBeVisible();
    await reader.press('Enter');
    await expect(reader).toHaveAttribute('aria-pressed', 'true');
    const parts = await page.evaluate(() => {
      for (let i = 0; i < spoken.length && i < 500; i++) spoken[i].onend();
      return spoken.map(u => u.text);
    });
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.length).toBeLessThan(500);
    expect(parts.join(' ')).not.toContain(terms(prefix)['well.return']);
    await expect(reader).toHaveAttribute('aria-pressed', 'false');
    await expect(reader).toBeFocused();
    expect(await record(page)).toBeNull();
    await amen(page, prefix);
  });
}

test('local midnight empties an open well without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 9, 1, 23, 58) });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(prayers[0]);
  await amen(page);
  await page.keyboard.press('Enter');
  await page.waitForURL('**' + entry(''));
  await expect(page.locator('.pv-still-saint')).toBeVisible();
  await page.clock.fastForward(125000);
  await expect(page.locator('.pv-still-saint')).toHaveCount(0);
  await expect(page.locator('.pv-invitation')).toBeVisible();
  await expect(page.locator('.pv-verse')).toBeHidden();
  expect(await record(page)).toBeNull();
});

// The clock of the device passes midnight while its timers are late, as after a sleep.
for (const what of ['asked for again', 'delivered', 'still there in the morning']) test('after midnight no portrait of yesterday is ' + what, async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 9, 1, 23, 50) });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const asked = [], morning = what.endsWith('morning');
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/charbel-resting.webp*', async r => {
    asked.push(new URL(r.request().url()).search);
    if (!morning) await gate;
    await r.continue();
  });
  try {
    await page.goto(prayers[0]);
    await amen(page);
    await page.keyboard.press('Enter');
    // A held picture also holds the load event.
    await page.waitForURL('**' + entry(''), { waitUntil: 'commit' });
    await expect(page.locator('.pv-verse')).toBeVisible();
    await expect.poll(() => asked.length).toBe(1);
    if (morning) await expect(page.locator('.pv-still-saint')).toBeVisible();
    await page.clock.setSystemTime(morning ? new Date(2026, 9, 2, 7) : new Date(2026, 9, 2, 0, 0, 0, 5));
    if (what === 'delivered') release();
    else await page.clock.fastForward(morning ? 30000 : 8000);
    await expect(page.locator('.pv-invitation')).toBeVisible();
    await expect(page.locator('.pv-verse')).toBeHidden();
    await page.waitForTimeout(150);
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
    expect(asked).toEqual(['']);
    expect(await record(page)).toBeNull();
  } finally { release(); }
});

test('without WebGL the painted figure loads only after a real Amen', async ({ page }) => {
  const files = [];
  page.on('request', r => {
    const path = new URL(r.url()).pathname;
    if (/\/charbel-(arms|torso|resting)\.webp|\/prayer-blessing\.js/.test(path)) files.push(path);
  });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args);
    };
  });
  await page.goto(entry(''));
  await expect(page.locator('.pv-pool')).toBeVisible();
  await expect(page.locator('.pv-still-saint')).toHaveCount(0);
  expect(files).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.pv-art')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.locator('.pv-cave').first().click();
  const link = await amen(page);
  await link.click();
  await page.waitForURL('**' + entry(''));
  await expect(page.locator('.pv-verse')).toBeVisible();
  await expect(page.locator('.pv-still-saint')).toBeVisible();
  await page.locator('.pv-still-saint').evaluate(el => el.decode());
  await expect(page.locator('.pv-bless-btn')).toBeHidden();
  expect(files).toEqual(['/media/prayer/charbel-resting.webp']);
});

test('the reviewed Arabic library and the German and Arabic prayers do not offer an absent well', async ({ page }) => {
  test.setTimeout(90000);
  const touched = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/(prayer-(amen|well|scene)\.|valley-)/.test(path)) touched.push(path);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const routes = ['/ar/prayer-library', '/ar/prayers', '/de/gebete', '/de/novene', '/de/der-22-des-monats',
    ...prayers.map(slug => slug.endsWith('novena') ? '/ar/novena' : '/ar' + slug)];
  for (const route of routes) {
    await page.goto(route);
    await expect(page.locator('html')).toHaveAttribute('lang', route.split('/')[1]);
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page.locator('.prayer-valley, .prayer-amen, a[href*="prayer-library#blessing"]'), route).toHaveCount(0);
  }
  expect(touched).toEqual([]);
});

test('the language selector switches between the old library and the English mountain', async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ar/prayer-library');
  for (const [lang, path] of [['en', '/prayer-library'], ['ar', '/ar/prayer-library']]) {
    const selector = page.locator('#sc-language-select');
    await expect(selector).toHaveCount(1);
    await expect(selector.locator('option[value=' + lang + ']')).toBeEnabled();
    await selector.selectOption(lang);
    await expect(page).toHaveURL(baseURL + path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('.prayer-valley')).toHaveCount(lang === 'en' ? 1 : 0);
    await expect(page.locator('main h1')).toHaveCount(1);
  }
});

test('an earlier loader cannot activate a new prayer ending in Arabic or German', async ({ page }) => {
  const requests = [];
  page.on('request', r => { if (/prayer-(well\.json|amen\.css)/.test(r.url())) requests.push(r.url()); });
  for (const route of ['/ar/novena', '/de/novene']) {
    await page.goto(route);
    await page.addScriptTag({ url: '/prayer-amen.js' });
    await expect(page.locator('.prayer-amen, link[href*="prayer-amen.css"]')).toHaveCount(0);
  }
  expect(requests).toEqual([]);
});

// Playwright normally disables the page cache. Exercise a real restored document,
// including a renderer history traversal (the same entry as a back gesture).
const cached = test.extend({
  channel: 'chromium', launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] }
});
cached.describe('returning to a scrolled well', () => {
  cached.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  for (const way of ['Back', 'history', 'another tab']) {
    cached(way + ' honours a finished prayer wherever the water is in view', async ({ page, context }, info) => {
      test.skip(info.project.name !== 'laptop', 'one phone window for each route back');
      test.setTimeout(90000);
      expect(page.viewportSize()).toEqual({ width: 390, height: 844 });
      await context.addInitScript(() => addEventListener('pageshow', e => { window.restored = e.persisted; }));
      const second = way === 'another tab' ? await context.newPage() : page;
      const positions = [0, 2, 60, 160, 400];
      const missing = [];
      for (const y of [null, ...positions]) {
        if (y !== null) await page.evaluate(k => sessionStorage.removeItem(k), key);
        await page.goto('/prayer-library');
        await page.waitForFunction(() => window.restored === false);
        const offset = y ?? 60;
        await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), offset);
        await page.waitForFunction(top => scrollY === top, offset);
        if (second === page) await page.locator('.pv-cave[data-wide=W02]').click();
        else await second.goto(prayers[1]);
        await expect(labels(second).first()).toBeVisible();
        if (y !== null) await labels(second).first().click();
        if (way === 'Back') await page.goBack({ waitUntil: 'commit' });
        else if (way === 'history') await page.evaluate(() => history.go(-1));
        else await page.bringToFront();
        await page.waitForFunction(() => location.pathname === '/prayer-library' && window.restored != null);
        if (second === page) expect(await page.evaluate(() => restored), way + ' at ' + offset).toBe(true);
        if (y !== null) await expect.poll(async () => (await record(page))?.page).toBe(prayers[1]);
        await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
        const state = await page.evaluate(() => [scrollY, !!document.querySelector('.pv-still-saint'),
          !document.querySelector('.pv-verse').hidden, !document.querySelector('.pv-invitation').hidden]);
        if (state[0] !== offset || state[1] !== (y !== null) || state[2] !== state[1] || state[3] === state[1])
          missing.push({ y, state });
      }
      expect(missing).toEqual([]);
    });
  }
});

test('the Amen link brings the whole ring into the window once, even with Arabic saved', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'one tour including the phone');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('sc_last_explicit_language', 'ar');
    localStorage.setItem('sc_lang_pref', 'ar');
  });
  for (const [width, height] of [[750, 340], [375, 548], [1366, 641], [810, 1010], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto(prayers[2]);
    const link = await amen(page);
    await link.click();
    await page.waitForURL('**' + entry(''));
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300); // includes the old delayed share scroll
    const spot = await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const box = q('.pv-still-rim').getBoundingClientRect(), bar = q('.topbar').getBoundingClientRect();
      return {
        seen: box.bottom <= innerHeight - 14 && box.top > q('.topbar').offsetHeight,
        y: scrollY, inside: q('.pv-art').scrollTop,
        // As far as the ring needs, or exactly until the header has left. Never half a header.
        overshoot: scrollY > 4 && box.bottom < innerHeight - 20 && Math.abs(bar.bottom) > 1,
        half: bar.top < -1 && bar.bottom > 1,
        arabic: !q('#sc-language-select option[value=ar]').disabled, notice: q('#sc-language-status').textContent
      };
    });
    expect.soft(spot, width + 'px').toMatchObject({ seen: true, inside: 0, overshoot: false, half: false, arabic: true, notice: '' });
    if (width === 750) {
      await page.evaluate(() => scrollTo(0, 61));
      await page.reload();
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => scrollY)).toBe(61);
    }
  }
});

test('the blessing link opened in a new tab asks the prayer that sent it', async ({ context, page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(prayers[2]);
  const link = await amen(page);
  const blank = await context.newPage();
  try {
    await blank.goto(entry(''));
    await expect(blank.locator('.pv-invitation')).toBeVisible();
    await expect(blank.locator('.pv-still-saint')).toHaveCount(0);
    expect(await record(blank)).toBeNull();
  } finally { await blank.close(); }
  // On Linux the test tool sometimes loses a tab that a middle click opened: its page is asked for and answered, but the tab never shows up here. Then the visitor's click is made again.
  let target;
  await expect(async () => {
    await target?.close();
    const next = context.waitForEvent('page', { timeout: 4000 });
    await link.click({ button: 'middle' });
    target = await next;
    await target.waitForURL('**' + entry(''), { timeout: 4000 });
  }).toPass({ timeout: 75000 });
  try {
    await target.bringToFront();
    await target.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(async () => (await record(target))?.page).toBe(prayers[2]);
    await expect(target.locator('.pv-verse')).toBeVisible();
  } finally { await target.close(); }
});

test('a browser changing the language of an English prayer cannot remove its ending', async ({ page }) => {
  await page.route('**/prayer-amen.js*', async r => {
    await page.evaluate(() => { document.documentElement.lang = 'es'; });
    await r.continue();
  });
  await page.goto(prayers[0]);
  await expect(labels(page).first()).toBeVisible();
});


test('the finished verse and still portrait also pass the accessibility gate', async ({ page }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'one run at each gate size');
  const AxeBuilder = require('@axe-core/playwright').default;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(prayers[0]);
  const link = await amen(page);
  await link.click();
  await expect(page.locator('.pv-verse')).toBeVisible();
  await page.locator('.pv-still-saint').evaluate(img => img.decode());
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .exclude('iframe[src*="youtube"]').analyze();
  expect(results.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
});

for (const asset of ['prayer-amen.css', 'prayer-well.json']) {
  test('a stalled first request cannot swallow Amen ' + asset, async ({ page }) => {
    await page.clock.install();
    const matches = url => url.pathname.endsWith('/' + asset);
    let resume;
    const gate = new Promise(done => { resume = done; });
    await page.route(matches, async route => { await gate; await route.abort(); }, { times: 1 });
    const pending = page.waitForRequest(request => matches(new URL(request.url())));
    try {
      await page.goto('/saint-charbel-prayer-for-healing', { waitUntil: 'domcontentloaded' });
      await pending;
      await page.clock.fastForward(8200);
      await expect(page.locator('.prayer-amen button')).toHaveCount(3, { timeout: 2000 });
      const first = page.locator('.prayer-amen button').first();
      await expect(first).toHaveAccessibleName(terms('')['well.amen']);
      await first.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('.prayer-amen a')).toHaveAttribute('href', entry(''));
    } finally { resume(); }
  });
}

for (const [kind, answer] of [
  ['a broken line', r => r.abort()], ['a server error', r => r.fulfill({ status: 503, body: '' })],
  ['half a file', r => r.fulfill({ contentType: 'application/json', body: '{"well.amen": "A' })]
]) test('Amen comes also when its words fail once with ' + kind, async ({ page }) => {
  await page.route('**/locales/en/prayer-well.json*', answer, { times: 1 });
  await page.goto('/saint-charbel-prayer-for-healing');
  await expect(labels(page)).toHaveCount(3);
  await amen(page);
});

for (const [name, lost] of [['once', 1], ['every time', 99]]) test('a portrait that is lost ' + name + ' never leaves a broken picture at the well', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.broken = 0;
    new MutationObserver(() => {
      const saint = document.querySelector('.pv-still-saint');
      if (saint && !saint.naturalWidth) window.broken++;
    }).observe(document, { childList: true, subtree: true });
  });
  let asked = 0;
  await page.route('**/charbel-resting.webp*', r => (++asked <= lost ? r.abort() : r.continue()));
  await page.goto('/saint-charbel-prayer-for-healing');
  await (await amen(page)).click();
  await expect(page.locator('.pv-verse')).toBeVisible();
  if (lost === 1) {
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    expect(await page.locator('.pv-still-saint').evaluate(img => img.naturalWidth)).toBe(512);
    expect(asked).toBe(2);
  } else {
    await expect.poll(() => asked, { timeout: 20000 }).toBe(4);
    await expect(page.locator('.pv-still-saint')).toHaveCount(0);
  }
  expect(await page.evaluate(() => window.broken)).toBe(0);
});

for (const [width, height] of [[820, 1180], [820, 1170], [768, 1130]]) test('the way to the well never stops with half a header: ' + width + ' x ' + height, async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own window');
  await page.setViewportSize({ width, height });
  for (const from of ['students', 'healing']) {
    await page.goto('/saint-charbel-prayer-for-' + from);
    await (await amen(page)).click();
    await expect(page.locator('.pv-verse')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.pv-still-saint')).toBeVisible();
    const at = await page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      const bar = box('.topbar'), rim = box('.pv-still-rim'), saint = box('.pv-still-saint');
      return { bar: [bar.top, bar.bottom], rim: rim.bottom, saint: saint.top, high: innerHeight };
    });
    expect(at.bar[0] >= 0 || at.bar[1] <= 0, from + ' ' + JSON.stringify(at)).toBe(true);
    expect(at.saint, from + ' head').toBeGreaterThanOrEqual(0);
    expect(at.rim, from + ' stones').toBeLessThanOrEqual(at.high);
  }
});

// The first request hangs, the second is refused. Each keeps its own time, so a third one is asked.
for (const what of ['the words of Amen', 'the portrait']) test('a request without an answer and a refused one do not lose ' + what, async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const words = what.includes('Amen'), file = words ? '**/locales/en/prayer-well.json*' : '**/charbel-resting.webp*', asked = [];
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route(file, async r => {
    const query = new URL(r.request().url()).search;
    asked.push(query);
    if (!query) { await gate; return r.abort(); }
    return query === '?retry=1' ? r.fulfill({ status: 503, body: '' }) : r.continue();
  });
  try {
    await page.goto('/saint-charbel-prayer-for-healing', { waitUntil: 'domcontentloaded' });
    if (!words) await (await amen(page)).click();
    await expect.poll(() => asked.length).toBe(1);
    await page.waitForTimeout(80);
    await page.clock.fastForward(8100);
    await expect.poll(() => asked.length).toBe(2);
    await page.waitForTimeout(80);
    await page.clock.fastForward(3100);
    await expect.poll(() => asked.join()).toBe(',?retry=1,?retry=2');
    if (words) await expect(labels(page)).toHaveCount(3);
    else {
      await expect(page.locator('.pv-still-saint')).toBeVisible();
      expect(await page.locator('.pv-still-saint').evaluate(img => img.naturalWidth)).toBe(512);
    }
    // Nobody is asked again once the answer is there.
    await page.clock.fastForward(30000);
    await page.waitForTimeout(100);
    expect(asked).toHaveLength(3);
  } finally { release(); }
});

for (const [width, height] of [[750, 340], [820, 1180], [390, 844]]) test('a late font of the title does not move the well after the arrival: ' + width + ' x ' + height, async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop', 'sets its own window');
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release;
  const gate = new Promise(done => { release = done; });
  await page.route('**/*.woff2*', async r => {
    if (!page.url().includes('/prayer-library')) return r.abort();
    await gate;
    return r.continue();
  });
  await page.goto('/saint-charbel-prayer-for-healing');
  // The held font also holds the load event, and with it every wait for a finished page.
  const link = await amen(page);
  await link.evaluate(el => { setTimeout(() => el.click(), 0); });
  await page.waitForURL('**/prayer-library#blessing', { waitUntil: 'commit' });
  await expect(page.locator('.pv-still-saint')).toBeVisible();
  await page.waitForTimeout(250);
  const at = () => page.evaluate(() => ({ rim: document.querySelector('.pv-still-rim').getBoundingClientRect().top, title: document.querySelector('.pv-head h1').offsetHeight }));
  const before = await at();
  release();
  await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
  if (width !== 390) await expect.poll(async () => (await at()).title, { message: 'the title changes with its font' }).not.toBe(before.title);
  await page.waitForTimeout(200);
  expect(Math.abs((await at()).rim - before.rim)).toBeLessThan(2);
});
