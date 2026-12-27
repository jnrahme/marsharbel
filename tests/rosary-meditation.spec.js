// The guided Rosary (/mystery-meditation and /mysteries/*): light with the name, the painting and one way to begin above,
// a quiet dark room for the words below. Contract: docs/specs/vigil-visual-revamp.md, "The guided Rosary".
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');

test.use({ serviceWorkers: 'block' });

const SETS = ['joyful', 'luminous', 'sorrowful', 'glorious'];
const MYSTERIES = SETS.flatMap(set => [1, 2, 3, 4, 5].map(n => `${set}-${n}`));
/* From the crown of the highest head to the chin of the lowest one that has to be seen, as parts of the height of the painting.
   A wide painting has faces at both sides and is never cut at all. */
const FACES = {
  'joyful-1': [0.46, 0.58], 'joyful-2': [0.14, 0.44], 'joyful-3': [0.1, 0.78], 'joyful-4': [0.18, 0.4], 'joyful-5': [0.04, 0.5],
  'luminous-1': [0.32, 0.53], 'luminous-2': [0.05, 0.95], 'luminous-3': [0.14, 0.5], 'luminous-4': [0.02, 0.2], 'luminous-5': [0.1, 0.5],
  'sorrowful-1': [0.32, 0.48], 'sorrowful-2': [0.2, 0.45], 'sorrowful-3': [0.33, 0.52], 'sorrowful-4': [0.17, 0.4], 'sorrowful-5': [0.09, 0.3],
  'glorious-1': [0.07, 0.55], 'glorious-2': [0.19, 0.5], 'glorious-3': [0.21, 0.36], 'glorious-4': [0.13, 0.36], 'glorious-5': [0.07, 0.38]
};
/* Silence in place of every recording: a short one, so that a step is over at once, or a long one. */
const silence = seconds => {
  const samples = 8000 * seconds, wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  return wav;
};
const plain = text => text.replace(/\s+/g, ' ').trim();

async function open(page, route, { letters, voice = 0.2 } = {}) {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), r => r.abort());
  await page.route(/\.mp3(\?|$)/, r => r.fulfill({ contentType: 'audio/wav', body: silence(voice) }));
  await page.goto(route);
  if (letters) await page.addStyleTag({ content: `html { font-size: ${letters}% !important; }` });
  await expect(page.locator('#sound-status')).toHaveText('Press Play Guided Audio to begin.');
  await page.evaluate(() => document.fonts.ready);
}
const status = page => page.locator('#sound-status');
const box = (page, selector) => page.locator(selector).evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; });
/* The smooth way of the page has ended when it stands still for sixteen frames. Frames are counted, not time: a busy computer
   may begin the way late. */
const still = page => page.evaluate(() => new Promise(done => { let y = scrollY, same = 0; (function look() { same = scrollY === y ? same + 1 : 0; y = scrollY; if (same > 15) done(); else requestAnimationFrame(look); })(); }));
const begin = async page => { await page.locator('#start-prayer').click(); await expect(page.locator('.floating-audio')).toHaveClass(/\bon\b/); await still(page); };
const step = async (page, times = 1) => { for (let i = 0; i < times; i++) await page.locator('#next-step').evaluate(e => e.click()); await still(page); };

for (const set of SETS) test(`${set}: every painting shows its faces, and the way to begin stands in the first screen`, async ({ page }) => {
  const { width, height } = page.viewportSize();
  for (const n of [1, 2, 3, 4, 5]) {
    const name = `${set}-${n}`;
    await open(page, `/mysteries/${name}`);
    const seen = await page.locator('#mystery-hero-image').evaluate(i => {
      const r = i.getBoundingClientRect(), whole = i.getAttribute('height') / i.getAttribute('width'), high = Math.min(1, r.height / r.width / whole), from = (1 - high) * parseFloat(getComputedStyle(i).objectPosition.split(' ')[1]) / 100;
      return { from, to: from + high, wide: Math.min(1, whole / (r.height / r.width)), inside: r.left >= 0 && r.right <= innerWidth };
    });
    expect(seen.from, `${name}: the highest face`).toBeLessThanOrEqual(FACES[name][0]);
    expect(seen.to, `${name}: the lowest face`).toBeGreaterThanOrEqual(FACES[name][1]);
    expect(seen.wide, `${name}: nobody is cut off at the sides`).toBeGreaterThan(0.97);
    expect(seen.inside, `${name}: the painting is in the window`).toBe(true);
    if (width >= 720) expect(seen.to - seen.from, `${name}: beside the words the whole painting is seen`).toBeGreaterThan(0.97);
    /* On the smallest phones, and where the name of the mystery needs two lines on a phone, the button follows just below. */
    if (width >= 375 && !(width < 700 && /luminous-3|glorious-3/.test(name))) {
      // The line below the painting needs a second line where the letters run wider, on Linux for two of them. The button stays in the window then too.
      await page.locator('.mystery-art-credit').evaluate(e => { if (e.getBoundingClientRect().height < 32) e.append(document.createElement('br'), 'a second line'); });
      expect((await box(page, '#start-prayer')).bottom, `${name}: Start Prayer`).toBeLessThanOrEqual(height);
    }
  }
});

test('the name of the mystery stands on lines of its own, with the words of before', async ({ page }) => {
  for (const route of ['/mysteries/sorrowful-5', '/mysteries/glorious-3', '/mysteries/luminous-1', '/mystery-meditation?m=joyful_5']) {
    await open(page, route);
    const lines = await page.evaluate(() => {
      const text = document.querySelector('h1').firstChild, key = window.MYSTERY_KEY || document.querySelector('script[data-mystery-key]').dataset.mysteryKey, tops = [];
      for (const word of text.data.matchAll(/[^\s ]+/g)) { const range = document.createRange(); range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length); const r = range.getClientRects(); tops.push({ word: word[0], line: Math.round(r[0].bottom), pieces: r.length }); }
      const dash = window.CSS?.highlights?.get('mystery-dash');
      return { said: document.querySelector('h1').textContent, title: window.ROSARY_MYSTERIES[key].title, tops, dash: dash ? [...dash].map(String).join() : '-' };
    });
    expect(plain(lines.said), route).toBe(lines.title);
    expect(lines.tops.every(t => t.pieces === 1), `${route}: no word is broken`).toBe(true);
    const at = lines.tops.findIndex(t => t.word === '-');
    expect(new Set(lines.tops.slice(0, at + 1).map(t => t.line)).size, `${route}: the number of the mystery is one line`).toBe(1);
    expect(lines.tops[at + 1].line, `${route}: its name begins below`).toBeGreaterThan(lines.tops[0].line + 10);
    expect(lines.dash, `${route}: the dash at the end of the line is not painted`).toBe('-');
  }
});

test('the pages carry the title that the script writes, so nothing changes when it comes', () => {
  const data = JSON.parse(fs.readFileSync('mystery-data.js', 'utf8').replace(/^window\.ROSARY_MYSTERIES\s*=/, '').trim().replace(/;$/, ''));
  for (const [file, key] of [...MYSTERIES.map(name => [`mysteries/${name}.html`, name.replace('-', '_')]), ['mystery-meditation.html', 'luminous_1']]) {
    const written = fs.readFileSync(file, 'utf8').match(/<h1 id="mystery-main-title">([\s\S]*?)<\/h1>/)[1].replaceAll('&nbsp;', '\u00a0');
    const made = data[key].title.replace(' - ', ' -\n').replace(/ (?:of|in|at|with) .*$/, end => ` ${end.slice(1).replace(/ /g, '\u00a0')}`);
    expect(written, file).toBe(made);
  }
});

test('Start Prayer leads to the words and to the button that pauses them', async ({ page }) => {
  await open(page, '/mysteries/joyful-1');
  await page.locator('#start-prayer').focus();
  await page.keyboard.press('Enter');
  await expect(status(page)).toHaveText(/Voice complete|Audio clip playing/);
  await still(page);
  const place = async () => { const [badge, title, words] = [await box(page, '#stage-badge'), await box(page, '#stage-title'), await box(page, '#stage-text')]; return { badge: badge.top, title: Math.round(title.top), words: words.top }; };
  const first = await place();
  expect(first.badge, 'the step is seen below the bar of the site').toBeGreaterThan(68);
  expect(first.title, 'near the top of the window').toBeLessThan(180);
  expect(first.words, 'and its words with it').toBeLessThan(page.viewportSize().height / 2);
  expect(await page.evaluate(() => document.activeElement.id)).toBe('start-guided-audio');
  /* Every step begins at the same place, also when the page stands somewhere else. */
  await step(page, 2);
  expect(Math.abs((await place()).title - first.title), 'the next step').toBeLessThan(20);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await step(page);
  expect(Math.abs((await place()).title - first.title), 'a step taken from the top of the page').toBeLessThan(20);
});

test('pausing from above moves nothing', async ({ page }) => {
  await open(page, '/mysteries/joyful-2', { voice: 30 });
  await page.locator('#start-prayer').click();
  await expect(page.locator('#start-prayer')).toHaveText('Pause Prayer');
  await still(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('#start-prayer').evaluate(e => e.click());
  await expect(page.locator('#start-prayer')).toHaveText('Resume Prayer');
  await still(page);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('with less motion the way to the words is one step', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/mysteries/joyful-2');
  await page.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); window.places = new Set(); (function look() { window.places.add(Math.round(scrollY)); requestAnimationFrame(look); })(); });
  await page.locator('#start-prayer').evaluate(e => e.click());
  await still(page);
  expect(await page.evaluate(() => window.places.size), 'the top and the words, and nothing between them').toBeLessThanOrEqual(2);
  expect((await box(page, '#stage-title')).top).toBeLessThan(180);
});

for (const letters of [100, 200]) test(`while somebody prays nothing covers the words, letters of ${letters} %`, async ({ page }) => {
  const sizes = [page.viewportSize(), ...(page.viewportSize().width < 500 ? [{ width: 844, height: 390 }] : [{ width: 1024, height: 768 }])];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await open(page, '/mysteries/luminous-4', { letters });
    await begin(page);
    await step(page, 2);
    await expect(status(page)).toHaveText(/Voice complete/);
    const look = () => page.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect(), range = document.createRange();
      range.selectNodeContents(document.querySelector('#stage-text'));
      const lines = [...range.getClientRects()].filter(r => r.bottom > 0 && r.top < innerHeight), over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return { bar: lines.filter(r => over(r, q('.meditation-actions'))).length, player: lines.filter(r => over(r, q('.floating-audio'))).length, high: q('.floating-audio').height, low: document.querySelector('.floating-audio').classList.contains('is-mobile-pill'), next: document.querySelector('.floating-audio-next').checkVisibility() };
    });
    const start = await page.evaluate(() => Math.round(document.querySelector('.meditation-content').getBoundingClientRect().top + scrollY)), end = await page.evaluate(() => Math.round(document.querySelector('.med-tracks').getBoundingClientRect().top + scrollY));
    for (let y = start; y < end; y += Math.round(size.height / 3)) {
      await page.evaluate(to => scrollTo({ top: to, behavior: 'instant' }), y);
      const now = await look(), where = `${size.width}x${size.height} at ${y}`;
      expect(now.bar, `${where}: the buttons of the room`).toBe(0);
      if (size.width >= 1000 && size.height >= 560 && letters === 100) expect(now.player, `${where}: the player has a corner of its own`).toBe(0);
      if (size.width < 1000 || size.height < 560) {
        expect(now.low, `${where}: the player stays low when a step is over`).toBe(true);
        expect(now.high, `${where}: and is one low bar`).toBeLessThanOrEqual(Math.max(76, size.height / 10));
        expect(now.next, `${where}: which offers the next step`).toBe(true);
      }
    }
  }
});

test('the hands-free timer leads from step to step', async ({ page }) => {
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  await step(page, 2);
  await page.locator('#auto-timer-toggle').evaluate(e => e.click()); // One press is enough: the prayer begins with the timer.
  for (const next of [5, 6]) {
    await expect(status(page)).toHaveText(/Prayer time: \d+s before next step\./, { timeout: 10000 });
    await page.clock.runFor(12500);
    await expect(page.locator('#step-counter')).toHaveText(`Step ${next} of 14`);
  }
  await expect(page.locator('#auto-timer-toggle')).toHaveText(/^Auto: \d+s$/);
  await page.locator('#auto-timer-toggle').evaluate(e => e.click());
  await page.clock.runFor(14000);
  await expect(page.locator('#step-counter'), 'switched off it stays').toHaveText('Step 6 of 14');
});

test('the timer begins the prayer if no voice sounds', async ({ page }) => {
  await open(page, '/mysteries/joyful-2', { voice: 20 });
  await expect(page.locator('#play-studio'), 'a button without a recording').toBeHidden();
  await page.locator('#auto-timer-toggle').click();
  await expect(page.locator('#start-guided-audio')).toHaveText('Pause Guided Audio');
  await expect(page.locator('#auto-timer-toggle')).toHaveText('Auto: 12s');
});

test('without its recordings the timer still leads from step to step, and nothing offers to pause them', async ({ page }) => {
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  await page.route(/\.mp3(\?|$)/, r => r.fulfill({ status: 404 }));
  await page.locator('#auto-timer-toggle').evaluate(e => e.click());
  for (const next of [3, 4]) {
    await expect(status(page)).toHaveText(/Prayer time: \d+s before next step\./, { timeout: 10000 });
    await expect(page.locator('#start-prayer')).toHaveText('Replay Prayer');
    await expect(page.locator('#start-guided-audio')).toHaveText('Replay Guided Audio');
    await page.clock.runFor(12500);
    await expect(page.locator('#step-counter')).toHaveText(`Step ${next} of 14`);
  }
});

/* Every recording lasts `voice` seconds, the prayers `prayer` seconds; what `lost` matches is not there. */
const recordings = async (page, { voice = 0.2, prayer = voice, lost = /^$/ } = {}) => {
  // The newest answer counts, the older ones stay: between taking one away and giving the next a real recording could slip in.
  await page.route(/\.mp3(\?|$)/, r => (lost.test(r.request().url()) ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'audio/wav', body: silence(/\/prayers\//.test(r.request().url()) ? prayer : voice) })));
};
const words = page => page.evaluate(() => ['start-prayer', 'start-guided-audio'].map(id => document.getElementById(id).textContent.split(' ')[0]).join(' '));

test('a decade that is over leaves no player on the next one, also none from an earlier visit', async ({ page }) => {
  await open(page, '/mysteries/joyful-1');
  await step(page, 12);
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(page.locator('.floating-audio')).toHaveClass(/is-complete/);
  await page.locator('#next-step').evaluate(e => e.click());
  await page.waitForURL(/joyful-2/);
  await expect(status(page)).toHaveText('Press Play Guided Audio to begin.');
  await page.waitForTimeout(700); // The player looks twice a second.
  await expect(page.locator('.floating-audio')).not.toHaveClass(/\bon\b/);
  // What an older version of the page has left in the browser.
  await page.evaluate(() => localStorage.setItem('rosary_audio_context', JSON.stringify({ source: 'rosary', mode: 'prerendered', completed: true, playing: false, url: location.href })));
  await page.goto('/mysteries/joyful-3');
  await expect(status(page)).toHaveText('Press Play Guided Audio to begin.');
  await page.waitForTimeout(700);
  await expect(page.locator('.floating-audio')).not.toHaveClass(/\bon\b/);
  const button = page.locator('#start-prayer');
  expect(await button.evaluate(e => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight || document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; }), 'nothing lies over the button').toBe(true);
});

test('in the automatic prayer the voice that sounds is the one that is paused, and the buttons say what they do', async ({ page }) => {
  await open(page, '/mysteries/joyful-2');
  await recordings(page, { voice: 0.2, prayer: 0.2 });
  await page.locator('#auto-prayer-toggle').evaluate(e => e.click());
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(page.locator('#step-counter')).toHaveText('Step 5 of 14', { timeout: 15000 }); // Prayers have sounded before.
  await recordings(page, { voice: 20, prayer: 0.2 }); // From now on the words last, the prayers are over at once.
  await page.waitForTimeout(1500);
  await expect(status(page)).toHaveText('Audio clip playing.');
  expect(await words(page)).toBe('Pause Pause');
  const at = await page.locator('#step-counter').textContent();
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(status(page)).toHaveText('Audio clip paused.');
  expect(await words(page)).toBe('Resume Resume');
  await page.waitForTimeout(600);
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(status(page)).toHaveText('Audio clip resumed.');
  expect(await words(page)).toBe('Pause Pause');
  await expect(page.locator('#step-counter')).toHaveText(at);
});

test('Auto Prayer switched on after the words of a step goes on from there', async ({ page }) => {
  await open(page, '/mysteries/joyful-2');
  const auto = page.locator('#auto-prayer-toggle'), counter = page.locator('#step-counter');
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(status(page)).toHaveText('Voice complete. Press Next when ready.');
  await auto.evaluate(e => e.click());
  await expect(counter).toHaveText(/Step [4-9] of 14/, { timeout: 15000 });
  await auto.evaluate(e => e.click()); // Off again: it stops within the step.
  await page.waitForTimeout(1500);
  const at = await counter.textContent();
  await page.waitForTimeout(1200);
  expect(await counter.textContent()).toBe(at);
});

test('Auto Prayer switched off ends the silence of a step without recordings', async ({ page }) => {
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  await recordings(page, { lost: /./ });
  const auto = page.locator('#auto-prayer-toggle');
  await auto.evaluate(e => e.click());
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(status(page)).toHaveText(/^Recorded audio is unavailable/);
  await auto.evaluate(e => e.click());
  await page.clock.runFor(14000);
  await expect(page.locator('#step-counter')).toHaveText('Step 2 of 14');
});

test('a recording that stands still for ever is given up, and the timer leads on', async ({ page }) => {
  await page.clock.install();
  // Safari says "playing", then "stalled", and never an error.
  await page.addInitScript(() => { Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { configurable: true, get: () => 0, set() {} }); });
  await open(page, '/mysteries/joyful-2', { voice: 60 });
  await page.locator('#auto-timer-toggle').evaluate(e => e.click());
  await expect(status(page)).toHaveText('Audio clip playing.');
  await page.clock.runFor(31000);
  await expect(status(page)).toHaveText(/Prayer time: \d+s before next step\./);
  expect(await words(page)).toBe('Replay Replay');
});

test('the seconds of the timer never run over a voice, and Off and Close end them', async ({ page }) => {
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  const timer = page.locator('#auto-timer-toggle'), counting = /Prayer time: \d+s before next step\./;
  await timer.evaluate(e => e.click());
  await expect(status(page)).toHaveText(counting, { timeout: 10000 });
  // The words once more: they are heard to their end, however long they are.
  await recordings(page, { voice: 20 });
  expect(await words(page)).toBe('Replay Replay');
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  await expect(status(page)).toHaveText('Audio clip playing.');
  await page.clock.runFor(14000);
  await expect(page.locator('#step-counter')).toHaveText('Step 2 of 14');
  await expect(timer).toHaveText('Auto: 12s');
  // Off, in the list beside the button.
  await page.locator('#auto-timer-seconds').evaluate(e => { e.value = '0'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(timer).toHaveText('Start Auto');
  await page.locator('#auto-timer-seconds').evaluate(e => { e.value = '12'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await timer.evaluate(e => e.click());
  await expect(timer).toHaveText('Auto: 12s');
  // Close, in the player.
  await page.locator('#floating-audio-close').evaluate(e => e.click());
  await expect(timer).toHaveText('Start Auto');
  await expect(status(page)).toHaveText('Press Play Guided Audio to begin.');
  await page.clock.runFor(14000);
  await expect(page.locator('#step-counter')).toHaveText('Step 2 of 14');
});

test('on a slow line two taps on Start Prayer are one', async ({ page }) => {
  await open(page, '/mysteries/joyful-2');
  let come; const line = new Promise(done => { come = done; });
  await page.route(/\.mp3(\?|$)/, async r => { await line; await r.fulfill({ contentType: 'audio/wav', body: silence(20) }); });
  await page.locator('#start-prayer').evaluate(e => { e.click(); setTimeout(() => e.click(), 150); });
  await page.waitForTimeout(400);
  expect(await words(page), 'nothing sounds yet').toBe('Starting... Starting...');
  await expect(status(page)).toHaveText('Starting...'); // And no longer what the step before has said.
  come();
  await expect(status(page)).toHaveText('Audio clip playing.');
  expect(await words(page)).toBe('Pause Pause');
});

test('an automatic prayer without any recording gives every step its silence', async ({ page }) => {
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  await recordings(page, { lost: /./ });
  await page.locator('#auto-prayer-toggle').evaluate(e => e.click());
  await page.locator('#start-guided-audio').evaluate(e => e.click());
  for (const next of [3, 4]) {
    for (let i = 0; i < 10; i++) { await page.clock.runFor(300); await page.waitForTimeout(30); } // The recordings fail one after the other.
    await expect(page.locator('#step-counter')).toHaveText(`Step ${next - 1} of 14`);
    expect(await words(page)).toBe('Replay Replay');
    await page.clock.runFor(12000);
    await expect(page.locator('#step-counter')).toHaveText(`Step ${next} of 14`);
  }
});

test('the low player says the seconds once and nothing lies over its button', async ({ page }) => {
  const { width, height } = page.viewportSize();
  test.skip(width >= 1000 && height >= 560, 'a computer has the large player');
  await page.clock.install();
  await open(page, '/mysteries/joyful-2');
  await page.locator('#auto-timer-toggle').evaluate(e => e.click());
  await expect(status(page)).toHaveText(/Prayer time: \d+s before next step\./, { timeout: 10000 });
  await page.clock.runFor(1000);
  await expect(page.locator('#floating-audio-elapsed')).toHaveText(/Next step in \d+s/);
  await expect(page.locator('#floating-audio-next')).toHaveClass(/is-countdown/);
  expect(await page.locator('#floating-audio-next').evaluate(e => getComputedStyle(e, '::before').content)).toBe('none');
});

test('a reload and the way back keep the step, another mystery begins at its first', async ({ page }) => {
  await open(page, '/mysteries/joyful-3', { voice: 20 });
  await page.locator('#start-prayer').click();
  await step(page, 3);
  await expect(page.locator('#step-counter')).toHaveText('Step 5 of 14');
  await page.reload();
  await expect(page.locator('#step-counter')).toHaveText('Step 5 of 14');
  await expect(status(page)).toHaveText('Press Play Guided Audio to begin.');
  // The voice of the page before has ended with it: no clock runs in the player.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rosary_audio_context')).playing)).toBe(false);
  await page.goto('/prayer-library');
  await page.goBack();
  await expect(page.locator('#step-counter')).toHaveText('Step 5 of 14');
  await expect(page.locator('#mystery-picker')).toHaveValue('joyful_3');
  await page.goto('/mysteries/joyful-4');
  await expect(page.locator('#step-counter')).toHaveText('Step 2 of 14');
  await step(page, 12);
  await expect(page.locator('#step-counter')).toHaveText('Step 14 of 14');
  await page.reload();
  await expect(page.locator('#step-counter'), 'prayed to its end').toHaveText('Step 2 of 14');
});

test('the bar of the site is bright above, dark in the room and bright again below', async ({ page }) => {
  await open(page, '/mysteries/glorious-1');
  const day = expect(page.locator('html')).toHaveClass(/sc-menu-day/), html = page.locator('html');
  await day;
  const under = selector => page.locator(selector).first().evaluate(e => scrollTo({ top: e.getBoundingClientRect().top + scrollY + 20, behavior: 'instant' }));
  await under('.stage-text');
  await expect(html).toHaveAttribute('data-act', 'night');
  await expect(html).not.toHaveClass(/sc-menu-day/);
  await under('.med-tracklist');
  await expect(html, 'the list belongs to the room').not.toHaveClass(/sc-menu-day/);
  await under('.prayer-grid');
  await expect(html).toHaveClass(/sc-menu-day/);
  await expect(html).not.toHaveAttribute('data-act', 'night');
});

test('the lines that the script writes above the painting have room to spare, or two lines on purpose', async ({ page }) => {
  // Linux and some telephones draw the letters a little wider. A line that only just fits becomes two there, and the painting jumps.
  const { width, height } = page.viewportSize(), wide = process.platform === 'linux' ? '.014em' : '.03em';
  const sizes = width < 700 ? [320, 345, 360, 375, 390, 393, 402, 412, 430] : [width];
  for (const name of ['joyful-2', 'luminous-3', 'luminous-5', 'sorrowful-2', 'glorious-1', 'glorious-4', 'glorious-5']) {
    await open(page, `/mysteries/${name}`);
    for (const size of sizes) {
      await page.setViewportSize({ width: size, height });
      const lines = await page.evaluate(wide => ['mystery-hero-ref', 'mystery-hero-progress'].map(id => {
        const e = document.getElementById(id), text = e.textContent, high = () => Math.round(e.getBoundingClientRect().height), now = high();
        e.style.letterSpacing = wide; const wider = high(); e.style.letterSpacing = '';
        e.textContent = ''; const kept = high(); e.textContent = text;
        return { id, now, wider, kept };
      }), wide);
      for (const { id, now, wider, kept } of lines) {
        expect(wider, `${name} at ${size} px: ${id} with wider letters`).toBe(now);
        if (id === 'mystery-hero-ref') expect(now, `${name} at ${size} px: ${id} before the script`).toBeLessThanOrEqual(Math.max(kept, 24));
      }
    }
  }
  // The page of the day: the line below the painting is written by the script as well.
  for (const day of [27, 28, 29, 31]) {
    await page.clock.setFixedTime(new Date(2026, 11, day, 12));
    await open(page, '/mystery-meditation');
    for (const size of sizes) {
      await page.setViewportSize({ width: size, height });
      const { wider, kept } = await page.locator('.mystery-art-credit').evaluate((e, wide) => {
        const high = () => Math.round(e.getBoundingClientRect().height), kids = [...e.childNodes];
        e.style.letterSpacing = wide; const wider = high(); e.style.letterSpacing = '';
        e.replaceChildren(); const kept = high(); e.replaceChildren(...kids);
        return { wider, kept };
      }, wide);
      expect(wider, `the ${day}th at ${size} px: the line below the painting`).toBeLessThanOrEqual(kept + 1);
    }
  }
});

test('nothing jumps while the page arrives, and nothing moves beside the prayer', async ({ page }) => {
  await page.addInitScript(() => { window.jumps = []; new PerformanceObserver(list => { for (const e of list.getEntries()) window.jumps.push([e.value, ...e.sources.map(s => s.node?.id || s.node?.className || s.node?.nodeName)]); }).observe({ type: 'layout-shift', buffered: true }); });
  await page.route(/\.js(\?|$)/, async r => { await new Promise(done => setTimeout(done, 500)); await r.fallback(); }); // The scripts come late.
  // The page of today has the mysteries of the weekday: Sunday, Monday, Tuesday, Thursday.
  for (const [route, day] of [['/mysteries/joyful-1'], ['/mysteries/luminous-5'], ...[27, 28, 29, 31].map(day => ['/mystery-meditation', day])]) {
    if (day) await page.clock.setFixedTime(new Date(2026, 11, day, 12));
    await open(page, route);
    await page.waitForTimeout(400);
    expect((await page.evaluate(() => window.jumps)).filter(j => j[0] > 0.001), `${route} ${day || ''}`).toEqual([]);
  }
  await page.locator('#auto-timer-toggle').click();
  await begin(page);
  await page.waitForTimeout(700); // The glass of the bar takes its time.
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !a.effect.target.closest('.topbar')).map(a => a.effect.target.id || a.effect.target.className))).toEqual([]);
});

test('what gets the focus is never hidden by the open player', async ({ page }) => {
  await open(page, '/mysteries/sorrowful-1');
  await begin(page);
  const hidden = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    await still(page);
    const at = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { name: e.id || plain(e), free: Boolean(top && (e.contains(top) || top.contains(e))), marked: getComputedStyle(e).outlineStyle !== 'none' }; function plain(x) { return x.textContent.trim().slice(0, 30); } });
    if (!at.free || !at.marked) hidden.push(at);
  }
  expect(hidden).toEqual([]);
});

test('letters of 200 % leave the window nowhere, on the smallest phone either', async ({ page }) => {
  const sizes = page.viewportSize().width < 500 ? [{ width: 320, height: 568 }, { width: 390, height: 664 }] : [page.viewportSize(), { width: 1000, height: 800 }];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await open(page, '/mysteries/luminous-3', { letters: 200 });
    for (let i = 0; i < 3; i++) {
      const lost = await page.evaluate(() => {
        const out = document.documentElement.scrollWidth > innerWidth ? [`the page is ${document.documentElement.scrollWidth} wide`] : [];
        for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main button:not([hidden]), main label, main li')) if (e.checkVisibility()) { const r = document.createRange(); r.selectNodeContents(e); for (const q of r.getClientRects()) if (q.width > 2 && (q.right > innerWidth + 1 || q.left < -1)) out.push(e.id || e.textContent.trim().slice(0, 30)); if (e.matches('button, label') && e.scrollWidth > e.clientWidth + 1) out.push(`too narrow: ${e.id || e.textContent}`); }
        return [...new Set(out)];
      });
      expect(lost, `${size.width}x${size.height}, step ${i + 2}`).toEqual([]);
      await step(page);
    }
  }
});
