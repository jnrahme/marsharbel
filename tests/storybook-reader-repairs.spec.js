// The children's books on real devices: reading aloud, the saved page, slow lines, small and low windows, Arabic.
// Each test failed on the readers of 26 December 2026.
const { test, expect } = require('@playwright/test');

const BOOKS = ['/veronica-giuliani-story', '/joyful-nativity']; // One for each reader script.
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const LANGUAGES = { '': 'en', ar: 'ar', fr: 'fr', es: 'es', pt: 'pt', it: 'it', de: 'de', pl: 'pl', ru: 'ru', hi: 'hi', th: 'th', 'zh-Hans': 'zh' };

// A silent speech engine that does what the specification says: whatever ends, also by cancel(), reports it.
const engine = ({ voices, broken }) => {
  const list = voices.map(([name, lang]) => ({ name, lang, localService: true, default: false, voiceURI: name }));
  window.spoken = [];
  let now = null, cut = 0;
  const finish = (what, kind) => setTimeout(() => { if (what[`on${kind}`]) what[`on${kind}`]({ type: kind }); }, 5);
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speaking: false, paused: false, pending: false, onvoiceschanged: null, addEventListener() {}, getVoices: () => list,
    speak(u) {
      now = u; this.speaking = true; window.spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.lang }); if (u.onstart) u.onstart({});
      if (broken || window.impatient && Date.now() - cut < 200) { this.speaking = false; now = null; finish(u, broken || 'end'); }
    },
    cancel() { if (now) { finish(now, 'end'); cut = Date.now(); } now = null; this.speaking = this.paused = false; },
    pause() { this.paused = true; }, resume() { this.paused = false; },
  } });
  window.readToTheEnd = () => { const u = now; now = null; window.speechSynthesis.speaking = false; u.onend({ type: 'end' }); };
};
const VOICES = [['Daniel', 'en-GB'], ['Samantha', 'en-US'], ['Majed', 'ar-SA'], ['Thomas', 'fr-FR'], ['Monica', 'es-ES'], ['Joana', 'pt-PT'], ['Alice', 'it-IT'], ['Anna', 'de-DE'], ['Zosia', 'pl-PL'], ['Milena', 'ru-RU'], ['Lekha', 'hi-IN'], ['Kanya', 'th-TH'], ['Tingting', 'zh-CN']];

async function open(page, url, speech) {
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'reader-repairs' }; });
  if (speech) await page.addInitScript(engine, { voices: VOICES, ...speech });
  await page.route(/google-analytics\.com|googletagmanager\.com/, r => r.fulfill({ status: 204 }));
  await page.route(/\.(mp3|m4a|ogg)(\?|$)/, r => r.fulfill({ status: 404 })); // The device voice has to read.
  await page.goto(url);
  await expect(page.locator('#story-next')).toBeEnabled();
  await page.waitForFunction(() => document.querySelector('.scene-photo')?.naturalWidth);
}
const step = page => page.locator('#story-step').textContent().then(text => Number(text.match(/\d+/)[0]));

test.use({ serviceWorkers: 'block' });
test.beforeEach(({}, info) => { test.skip(info.project.name !== 'laptop', 'Each test chooses its own window'); });

test('turning a page while it is read aloud reads on from there and does not run through the book', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/veronica-giuliani-story', {});
  await page.locator('#story-read').click();
  await page.waitForFunction(() => window.spoken.length === 1);
  await page.locator('#story-next').click();
  await page.waitForFunction(() => window.spoken.length === 2);
  await page.waitForTimeout(1500);
  expect(await step(page)).toBe(2);
  expect(await page.evaluate(() => window.spoken.length)).toBe(2);
  // Read to its end, the page still turns by itself.
  await page.evaluate(() => window.readToTheEnd());
  await expect.poll(() => step(page)).toBe(3);
  await page.waitForFunction(() => window.spoken.length === 3);
});

for (const url of BOOKS) test(`${url}: Safari reads the next page too when the visitor turns while the voice of the device reads`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { window.impatient = true; }); // Like Safari: a text that follows at once on one that was broken off ends at once.
  await open(page, url, {});
  await page.locator('#story-read').click();
  await page.waitForFunction(() => window.spoken.length === 1);
  await page.locator('#story-next').click();
  await page.waitForFunction(() => window.spoken.length === 2);
  await page.waitForTimeout(300);
  expect(await step(page)).toBe(2);
  expect(await page.evaluate(() => window.speechSynthesis.speaking), 'the voice goes on').toBe(true);
  await expect(page.locator('#story-reading-label')).toBeVisible();
});

test('a pause right after a turn holds, and the page is read when the visitor goes on', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/joyful-nativity', {});
  await page.locator('#story-read').click();
  await page.waitForFunction(() => window.spoken.length === 1);
  await page.evaluate(() => { document.querySelector('#story-next').click(); });
  await expect.poll(() => page.evaluate(() => { const b = document.querySelector('#story-read'), was = b.textContent; if (!window.pressed && !window.speechSynthesis.speaking && document.querySelector('#story-reading-indicator').checkVisibility()) { window.pressed = true; b.click(); } return window.pressed === true; }), { intervals: [10] }).toBe(true);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.spoken.length), 'nothing is read while it rests').toBe(1);
  await page.locator('#story-read').click();
  await page.waitForFunction(() => window.spoken.length === 2);
  expect(await step(page)).toBe(2);
});

test('a recording that cannot be played leaves the page to the voice of the device, one that is left behind does not', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.clips = [];
    window.Audio = function (src) {
      const clip = { src, currentTime: 0, play() { return new Promise((_, no) => { clip.refuse = no; }); }, pause() { if (clip.refuse) clip.refuse(new Error('left behind')); } };
      window.clips.push(clip); return clip;
    };
    const ask = window.fetch;
    window.fetch = (address, how) => how && how.method === 'HEAD' ? Promise.resolve({ ok: true }) : ask(address, how);
  });
  await open(page, '/pio-story', {});
  await page.locator('#story-read').click();
  await page.waitForFunction(() => window.clips.length === 1);
  await page.locator('#story-next').click(); // The first recording is still on its way.
  await page.waitForFunction(() => window.clips.length === 2);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.spoken.length), 'the page left behind says nothing').toBe(0);
  await page.evaluate(() => window.clips[1].refuse(new Error('not playable')));
  await page.waitForFunction(() => window.spoken.length === 1);
  expect(await step(page)).toBe(2);
});

for (const [url, broken] of BOOKS.flatMap(book => [[book, 'error'], [book, 'end']])) {
  test(`${url}: a device without a usable voice (${broken}) stays on the page`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, url, { broken });
    await page.locator('#story-read').click();
    await page.waitForFunction(() => window.spoken.length === 1);
    await page.waitForTimeout(1500);
    expect(await step(page)).toBe(1);
    await expect(page.locator('#story-read')).not.toHaveText('Stop Reading');
  });
}

for (const [name, late] of [['the fifth dot while the book is read', 0], ['two quick turns on a slow line', 700]]) {
  test(`${name}: the page that is open is the page that is read`, async ({ page }) => {
    await page.addInitScript(() => {
      window.clips = [];
      window.Audio = function (src) { return { src, currentTime: 0, pause() {}, play() { window.clips.push(`${src.split('/').pop().split('?')[0]} on ${document.getElementById('story-step').textContent}`); return Promise.resolve(); } }; };
    });
    await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'reader-repairs' }; });
    await page.route(/\.mp3(\?|$)/, async r => { if (late) await new Promise(done => setTimeout(done, late)); await r.fulfill({ status: 200, contentType: 'audio/mpeg', body: '' }); });
    await page.goto('/peter-story');
    await expect(page.locator('#story-next')).toBeEnabled();
    await expect(page.locator('.st-dots button')).toHaveCount(10);
    await expect(page.locator('#story-voice-pack option')).not.toHaveCount(0); // The book knows its recordings.
    await page.locator('#story-read').click();
    await page.waitForFunction(() => window.clips.length === 1);
    if (late) for (let i = 0; i < 2; i++) await page.evaluate(() => document.getElementById('story-next').click());
    else await page.locator('.st-dots button').nth(4).evaluate(dot => dot.click());
    const open_ = late ? 3 : 5;
    await expect.poll(() => step(page)).toBe(open_);
    await page.waitForTimeout(late * 2 + 600);
    expect(await page.evaluate(() => window.clips)).toEqual(['page-01.mp3 on Page 1 of 10', `page-0${open_}.mp3 on Page ${open_} of 10`]);
  });
}

test('every translation is read by a voice of its language, and the line above the buttons speaks it too', async ({ page }) => {
  test.setTimeout(90000);
  await open(page, '/veronica-giuliani-story', {});
  for (const [route, language] of Object.entries(LANGUAGES)) {
    await page.goto(`${route && `/${route}`}/veronica-giuliani-story`);
    await expect(page.locator('#story-next')).toBeEnabled();
    const words = await (await page.request.get(`/locales/${route || 'en'}/storybook.json`)).json();
    const reading = await page.locator('#story-reading-label').textContent();
    await expect(page.locator('.story-shelf-link'), route).toHaveText(words.allStories);
    await page.locator('#story-read').click();
    await page.waitForFunction(() => window.spoken.length === 1);
    const [first] = await page.evaluate(() => window.spoken);
    expect(first.voice.split('-')[0], route || 'en').toBe(language);
    await expect(page.locator('#story-reading-label'), route).toHaveText(reading);
    if (route) expect(reading, route).not.toBe('Reading…');
    await page.locator('#story-read').click();
    await expect(page.locator('#story-reading-label'), route).toHaveText(words.pausedLabel);
  }
});

for (const url of BOOKS) {
  test(`${url}: the saved page is offered until the visitor turns, continues or says no`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, url);
    await page.locator('#story-next').click();
    await page.locator('#story-next').click();
    const banner = page.locator('#story-resume-banner');
    for (let visit = 0; visit < 3; visit++) {
      await page.reload();
      await expect(banner, `visit ${visit + 2}`).toBeVisible();
      await expect(page.locator('#story-resume-text')).toContainText('3');
    }
    await page.locator('#story-resume-dismiss').click();
    await expect(banner).toBeHidden();
    await page.reload();
    await expect(page.locator('#story-next')).toBeEnabled();
    await expect(page.locator('.story-shelf-link')).toBeVisible();
    await expect(banner).toBeHidden();
  });

  test(`${url}: after a reload the question for the saved page is in sight, and going on opens the page at its top`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, ...PHONE, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const translated = `/de${url === '/joyful-nativity' ? '/joyful-annunciation' : url}`;
    for (const book of [url, translated]) {
      await open(page, book);
      for (let i = 0; i < 2; i++) await page.locator('#story-next').tap();
      await expect.poll(() => step(page)).toBe(3);
      await page.reload();
      const banner = page.locator('#story-resume-banner');
      await expect(banner).toBeVisible();
      await page.waitForTimeout(400);
      const box = await banner.boundingBox(), bar = await page.locator('.topbar').boundingBox();
      expect(box.y, `${book}: the question lies under the bar or above the window`).toBeGreaterThanOrEqual(Math.max(0, bar.y + bar.height));
      expect(box.y + box.height).toBeLessThan(400);
      await page.locator('#story-resume-btn').tap();
      await expect.poll(() => step(page)).toBe(3);
      await page.waitForTimeout(300);
      const top = (await page.locator('.storybook-panel').boundingBox()).y;
      expect(top, `${book}: the top of the page is cut off`).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(120);
      // Whoever reads far below the book stays there.
      await page.evaluate(() => scrollTo({ top: document.getElementById('about-the-saint')?.offsetTop || document.documentElement.scrollHeight - innerHeight, behavior: 'instant' }));
      await page.waitForTimeout(200);
      const place = await page.evaluate(() => scrollY);
      await page.reload();
      await expect(banner).toBeVisible();
      await page.waitForTimeout(400);
      if (place > 1200) expect(await page.evaluate(() => scrollY), `${book}: the place far below the book`).toBeGreaterThan(700);
    }
    await context.close();
  });

  test(`${url}: a browser that goes back late after a reload does not push the question out of sight`, async ({ browser, baseURL }) => {
    // Safari puts the old place back some time after the page is complete. Here a script does it in every browser.
    const context = await browser.newContext({ baseURL, ...PHONE, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page, url);
    for (let i = 0; i < 2; i++) await page.locator('#story-next').tap();
    await expect.poll(() => step(page)).toBe(3);
    const place = await page.evaluate(() => scrollY) + 60, banner = page.locator('#story-resume-banner'); // The visitor has read on a little.
    await page.addInitScript(y => addEventListener('load', () => setTimeout(() => { window.late = true; scrollTo({ top: y, behavior: 'instant' }); }, 350)), place);
    await page.reload();
    await expect(banner).toBeVisible();
    await page.waitForFunction(() => window.late);
    await page.waitForTimeout(150);
    const box = await banner.boundingBox(), bar = await page.locator('.topbar').boundingBox();
    expect(box.y, 'the question lies under the bar or above the window').toBeGreaterThanOrEqual(Math.max(0, bar.y + bar.height));
    expect(box.y + box.height).toBeLessThan(400);
    // From the first movement by hand on the page goes where the visitor wants it.
    await page.locator('.storybook-panel').dispatchEvent('touchstart');
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), place);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => Math.round(scrollY))).toBe(Math.round(place));
    await context.close();
  });

  test(`${url}: the bar of the site does not come back over the page when the book takes its place`, async ({ browser, baseURL }) => {
    for (const [width, height] of [[844, 390], [844, 340], [390, 664]]) {
      const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width, height }, serviceWorkers: 'block' });
      const page = await context.newPage();
      await open(page, url);
      // The visitor has scrolled down to the buttons and a little further. The book then goes up to its place.
      await page.evaluate(async () => {
        const next = document.querySelector('#story-next'), frame = () => new Promise(requestAnimationFrame);
        while (next.getBoundingClientRect().bottom > innerHeight - 4) { scrollBy({ top: 24, behavior: 'instant' }); await frame(); }
        scrollBy({ top: 90, behavior: 'instant' }); await frame(); await frame();
      });
      const look = () => page.evaluate(() => {
        const bar = document.querySelector('.topbar').getBoundingClientRect(), book = document.querySelector('.storybook-panel').getBoundingClientRect();
        return { y: Math.round(scrollY), top: Math.round(book.top), covered: Math.max(0, Math.round(Math.min(bar.bottom, book.bottom) - Math.max(book.top, 0))) };
      });
      for (const turn of [2, 3]) {
        await page.locator('#story-next').tap();
        await expect.poll(() => step(page)).toBe(turn);
        await expect.poll(async () => (await look()).top, `${width}x${height}, page ${turn}`).toBeLessThan(24);
        await page.waitForTimeout(700); // The way of the book and the glide of the bar.
        expect((await look()).covered, `${width}x${height}, page ${turn}: the bar lies over the page`).toBe(0);
      }
      // Scrolling up by hand brings the bar as everywhere.
      await page.waitForTimeout(600);
      await page.evaluate(async () => { for (let i = 0; i < 6; i++) { scrollBy({ top: -12, behavior: 'instant' }); await new Promise(requestAnimationFrame); } });
      await expect.poll(async () => Math.round((await page.locator('.topbar').boundingBox()).y), `${width}x${height}: by hand`).toBe(0);
      await context.close();
    }
  });

  test(`${url}: in a low window every page shows its whole picture and the first words, and the buttons`, async ({ browser, baseURL }) => {
    // Phones held sideways and a small laptop. The last page once hid its painting under the words.
    for (const [width, height] of [[844, 390], [667, 375], [1280, 720]]) {
      if (url !== '/joyful-nativity' && width === 844) continue; // Its pages are higher than such a window; they scroll with it.
      const context = await browser.newContext({ baseURL, viewport: { width, height }, isMobile: width < 1000, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
      const page = await context.newPage();
      await open(page, url === '/joyful-nativity' ? '/luminous-baptism' : url); // A tall painting.
      const pages = await page.locator('#story-step').textContent().then(text => Number(text.match(/\d+/g)[1]));
      for (let turn = 2; turn <= pages; turn++) {
        await page.locator('#story-next').tap();
        await expect.poll(() => step(page)).toBe(turn);
        await page.waitForTimeout(120);
        const seen = await page.evaluate(() => {
          const box = s => document.querySelector(s).getBoundingClientRect(), panel = box('.storybook-panel'), bar = box('.storybook-controls'), photo = box('.scene-photo');
          const low = Math.min(innerHeight, panel.bottom, bar.top > panel.top ? bar.top : innerHeight), range = document.createRange();
          range.selectNodeContents(document.querySelector('#story-body'));
          return { photo: (Math.min(photo.bottom, low) - Math.max(photo.top, panel.top, 0)) / photo.height,
            free: Boolean(document.elementFromPoint(photo.left + photo.width / 2, photo.top + photo.height * 0.7)?.closest('.storybook-illustration')),
            lines: [...range.getClientRects()].filter(r => r.height > 6 && r.top >= Math.max(0, panel.top) - 1 && r.bottom <= low + 2).length, words: range.toString().length, bar: bar.bottom - innerHeight };
        });
        const where = `${width}x${height}, page ${turn}`;
        expect(seen.photo, `${where}: the picture`).toBeGreaterThan(0.97);
        expect(seen.free, `${where}: something lies over the picture`).toBe(true);
        expect(seen.lines, `${where}: the words`).toBeGreaterThan(1);
        if (width < 1000 || seen.words < 700) expect(seen.bar, `${where}: the buttons`).toBeLessThanOrEqual(1);
      }
      await context.close();
    }
  });

  test(`${url}: held sideways, a phone shows the book and not the page above it`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width: 844, height: 390 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page, url);
    await page.locator('#story-next').tap();
    await expect.poll(() => step(page)).toBe(2);
    const seen = await page.evaluate(() => {
      const book = document.querySelector('.storybook-panel').getBoundingClientRect(), bar = document.querySelector('.storybook-controls').getBoundingClientRect();
      return { top: book.top, rows: Math.min(book.bottom, bar.top) - Math.max(book.top, 0), room: bar.top };
    });
    expect(seen.top).toBeLessThan(60);
    expect(seen.rows / seen.room, 'the room above the buttons belongs to the book').toBeGreaterThan(0.75);
    await context.close();
  });

  test(`${url}: the text on the turning leaf looks like the page it was`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, url);
    const look = selector => page.evaluate(selector => {
      const text = document.querySelector(selector), style = getComputedStyle(text), first = getComputedStyle(text, '::first-letter');
      return [style.color, style.fontSize, style.lineHeight, first.color, first.fontSize];
    }, selector);
    const before = await look('#story-body');
    await page.locator('#story-next').click();
    expect(await look('.st-flip .st-front .st-body')).toEqual(before);
    expect(await page.evaluate(() => document.querySelectorAll('#story-body').length)).toBe(1);
  });
}

for (const url of ['/veronica-giuliani-story', '/michael-story']) {
  test(`${url}: a late picture leaves the book its height, and the next picture comes in advance`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    let late = 0;
    await page.route(/\/images\/|\/storybook-[^/]+\/.*\.(webp|jpg|png)$/, async route => {
      if (late) await new Promise(done => setTimeout(done, late));
      await route.continue().catch(() => {});
    });
    await open(page, url);
    // The Rosary books keep one picture on all their pages, so only the books of the saints are tried here.
    const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').filter(e => e.initiatorType === 'img' && e.responseEnd && /\/(images|storybook-)/.test(e.name)).length);
    await expect.poll(loaded).toBeGreaterThan(1);
    await page.locator('#story-next').click(); // The second picture is there already.
    expect(await page.evaluate(() => document.querySelector('.storybook-illustration .scene-photo').complete), 'fetched in advance').toBe(true);
    await expect(page.locator('.st-flip')).toHaveCount(0);
    late = 1500;
    await page.evaluate(() => { window.heights = []; const box = document.querySelector('.storybook-illustration'); const look = () => { window.heights.push(box.getBoundingClientRect().height); window.looking = requestAnimationFrame(look); }; look(); });
    await page.locator('#story-next').click();
    await page.locator('#story-prev').click();
    await page.waitForTimeout(400);
    const heights = await page.evaluate(() => { cancelAnimationFrame(window.looking); return window.heights; });
    expect(Math.min(...heights) / Math.max(...heights), 'the picture part never collapses').toBeGreaterThan(0.85);
    late = 0;
    await expect.poll(() => page.evaluate(() => document.querySelector('.storybook-illustration').style.minHeight), { timeout: 6000 }).toBe('');
  });
}

for (const url of ['/pio-story', '/de/glorious-resurrection', '/ar/veronica-giuliani-story']) {
  test(`${url}: from the first turn on the book has the window of a phone, and every page shows its words`, async ({ browser, baseURL }) => {
    // 664 pixels are what the bars of the browser leave of an ordinary phone.
    const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width: 390, height: 664 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page, url);
    const look = () => page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect(), book = box('.storybook-panel'), words = box('#story-body');
      return { top: book.top, height: book.height, title: box('#story-title').bottom <= book.bottom, lines: (Math.min(words.bottom, book.bottom) - words.top) / parseFloat(getComputedStyle(document.querySelector('#story-body')).lineHeight), next: innerHeight - box('#story-next').bottom };
    });
    expect((await look()).title, 'the first view shows picture and title').toBe(true);
    const heights = [];
    for (const way of ['#story-next', '#story-next', '#story-prev']) {
      await page.locator(way).tap();
      await page.waitForFunction(() => document.querySelector('.storybook-illustration .scene-photo')?.naturalWidth);
      const now = await look();
      expect(Math.abs(now.top), 'the page begins at the top of the window').toBeLessThan(40);
      expect(now.lines, 'lines of the story in sight').toBeGreaterThan(2);
      expect(now.next, 'the button for the next page is in the window').toBeGreaterThan(0);
      heights.push(Math.round(now.height));
    }
    expect(new Set(heights).size, 'every page has the same height').toBe(1);
    await context.close();
  });
}

for (const url of ['/ar/veronica-giuliani-story', '/ar/joyful-nativity', '/joyful-nativity']) {
  const arabic = url.startsWith('/ar/');
  test(`${url}: buttons, swipe and leaf go the way the book is read`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, ...PHONE, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page, url);
    const left = selector => page.locator(selector).boundingBox().then(box => box.x);
    const order = [await left('#story-prev'), await left('#story-read'), await left('#story-next')];
    expect([...order].sort((a, b) => a - b)).toEqual(arabic ? [...order].reverse() : order);
    const swipe = distance => page.evaluate(distance => {
      const panel = document.querySelector('.storybook-panel'), at = x => new Touch({ identifier: 1, target: panel, clientX: x, clientY: 300 });
      panel.dispatchEvent(new TouchEvent('touchstart', { touches: [at(200)], changedTouches: [at(200)], bubbles: true }));
      panel.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [at(200 + distance)], bubbles: true }));
    }, distance);
    await swipe(arabic ? 120 : -120);
    await expect.poll(() => step(page)).toBe(2);
    await swipe(arabic ? -120 : 120);
    await expect.poll(() => step(page)).toBe(1);
    await context.close();
  });
}

for (const url of ['/pio-story', '/de/joyful-annunciation']) {
  test(`${url} opens although a file with words never comes`, async ({ page }) => {
    await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'reader-repairs' }; });
    await page.route('**/locales/*/storybook.json', () => {});
    await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('#story-step')).toContainText('1', { timeout: 9000 });
    await expect(page.locator('#story-body')).not.toHaveText(/Please wait|wird geladen/, { timeout: 9000 });
    await page.locator('#story-next').click();
    await expect.poll(() => step(page)).toBe(2);
  });
}

test('without the file with the words a translated book keeps the words that stand in the page', async ({ page }) => {
  await page.route('**/locales/**', () => {});
  for (const url of ['/de/veronica-giuliani-story', '/pl/sorrowful-crucifixion', '/hi/veronica-giuliani-story']) {
    const read = html => page.evaluate(html => { const d = html ? new DOMParser().parseFromString(html, 'text/html') : document; return ['story-prev', 'story-read', 'story-next', 'story-evidence-title'].map(id => d.getElementById(id).textContent.trim()); }, html);
    const html = await (await page.request.get(url)).text(), words = await read(html);
    await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('#story-next')).toBeEnabled({ timeout: 9000 });
    await expect(page.locator('#story-title')).not.toHaveText(html.match(/id="story-title">([^<]*)</)[1], { timeout: 9000 }); // The book is open.
    expect(await read(''), url).toEqual(words);
    await expect(page.locator('#story-step')).not.toContainText('Page');
  }
});

for (const url of ['/joyful-nativity', '/ar/joyful-nativity']) {
  test(`${url}: held sideways, a phone has the buttons in sight after every turn`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width: 844, height: 390 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page, url);
    for (let n = 2; n < 5; n++) {
      await page.locator('#story-next').tap();
      await expect.poll(() => step(page)).toBe(n);
      await page.waitForTimeout(300);
      const book = await page.locator('.storybook-panel').boundingBox(), next = await page.locator('#story-next').boundingBox();
      expect(book.y, `page ${n}`).toBeGreaterThanOrEqual(0);
      expect(next.y + next.height, `page ${n}: the button is below the window`).toBeLessThanOrEqual(390);
      expect(await page.locator('.storybook-panel').evaluate(e => e.scrollTop), `page ${n} opens at its top`).toBe(0);
    }
    await context.close();
  });
}

test('the card for the next book shows the figures of a painting, not only their robes', async ({ page }) => {
  for (const [book, painting] of [['sorrowful-carrying-cross', 's5'], ['sorrowful-crucifixion', 'g1'], ['glorious-assumption', 'g5']]) {
    await open(page, `/${book}`);
    for (let n = 1; n < 4; n++) await page.locator('#story-next').click();
    const picture = page.locator('.st-next-art img');
    await expect(picture, book).toHaveAttribute('src', new RegExp(`/${painting}\\.webp$`));
    // The middle of an upright painting has no faces.
    expect(await picture.evaluate(img => parseFloat(getComputedStyle(img).objectPosition.split(' ')[1])), book).toBeLessThan(20);
  }
});

test('a key pressed while a leaf is in the air shows the new page at once', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, '/pio-story');
  await page.locator('#story-next').click();
  await expect(page.locator('.st-flip')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  expect(await step(page)).toBe(3);
  await expect(page.locator('.st-flip')).toHaveCount(0, { timeout: 100 });
});

test('after a tap the words on the reading button can be read', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...PHONE, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page, '/pio-story', {});
  await page.locator('#story-read').tap();
  await page.waitForFunction(() => window.spoken.length === 1);
  const contrast = await page.locator('#story-read').evaluate(button => {
    const light = c => c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    const numbers = text => text.match(/[\d.]+/g).slice(0, 3).map(Number), style = getComputedStyle(button), word = light(numbers(style.color));
    return Math.min(...style.backgroundImage.match(/rgba?\([^)]+\)/g).map(c => light(numbers(c))).map(ground => (Math.max(word, ground) + .05) / (Math.min(word, ground) + .05)));
  });
  expect(contrast).toBeGreaterThan(4.5);
  await context.close();
});

test('a Rosary book opens in English when the address asks for a language that it does not have', async ({ page }) => {
  for (const [query, title] of [['ru', 'en'], ['zh-Hans', 'en'], ['es', 'es']]) {
    await open(page, `/joyful-annunciation?lang=${query}`);
    const words = await page.evaluate(code => window[`JOYFUL_ANNUNCIATION_STORY_${code.toUpperCase()}`][0].title, title);
    await expect(page.locator('#story-title'), query).toHaveText(words);
  }
});

test('letters of 200 % on a small phone: the page turns, no button lies over another, nothing sticks out', async ({ browser, baseURL }) => {
  test.setTimeout(60000);
  const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width: 360, height: 740 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const url of ['/de/veronica-giuliani-story', '/ru/veronica-giuliani-story', '/ar/joyful-nativity', '/pio-story']) {
    await open(page, url);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.locator('#story-next').tap();
    await expect.poll(() => step(page), { message: url }).toBe(2);
    const seen = await page.evaluate(() => {
      const words = id => { const range = document.createRange(); range.selectNodeContents(document.querySelector(id)); return range.getBoundingClientRect(); };
      const buttons = ['#story-prev', '#story-read', '#story-next'].map(words), over = [];
      buttons.forEach((a, i) => buttons.slice(i + 1).forEach(b => over.push(a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1)));
      return { over: over.some(Boolean), width: document.documentElement.scrollWidth };
    });
    expect(seen, url).toEqual({ over: false, width: 360 });
  }
  await context.close();
});

test('with large letters the line "continue" stays inside a small phone', async ({ browser, baseURL }) => {
  test.setTimeout(60000);
  const context = await browser.newContext({ baseURL, ...PHONE, viewport: { width: 360, height: 740 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const url of ['/ru/veronica-giuliani-story', '/de/veronica-giuliani-story', '/fr/joyful-nativity']) {
    await open(page, url);
    await page.locator('#story-next').tap();
    await page.reload();
    await expect(page.locator('#story-resume-banner')).toBeVisible();
    await page.addStyleTag({ content: 'html { font-size: 150% !important; }' });
    const sides = await page.locator('#story-resume-banner').evaluate(line => [line, ...line.children].map(e => e.getBoundingClientRect()).map(r => [r.left >= 0, r.right <= innerWidth + 1]).flat());
    expect(sides.every(Boolean), url).toBe(true);
  }
  await context.close();
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  for (const url of ['/joyful-nativity', '/ar/joyful-nativity']) {
    test(`${url} opens with one request for its picture`, async ({ page }) => {
      await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring' }; });
      await page.goto(url);
      const ready = () => page.waitForFunction(() => navigator.serviceWorker.controller && document.querySelector('.scene-photo')?.naturalWidth && !document.querySelector('#story-next').disabled);
      await ready();
      const file = await page.evaluate(() => new URL(document.querySelector('.scene-photo').currentSrc).pathname);
      const asked = [];
      page.on('request', r => { if (new URL(r.url()).pathname === file) asked.push(file); });
      await page.reload(); // Now the worker is there from the first moment.
      await ready();
      await expect(page.locator('.story-shelf-link')).toBeVisible();
      await page.waitForTimeout(500);
      expect(asked).toEqual([file]);
    });
  }
});
