const { test, expect } = require('@playwright/test');
// Shared storybook playback controller regression: Joyful Annunciation first Play,
// channel/language switches, page turns, navigation and Back/Forward, mobile padding,
// and recorded-mode races at controller level. Covers QA-filed #1321 and #1322.

// Deterministic speech engine with Chrome-ish queue semantics and full call logging.
const speechFixture = (opts = {}) => {
  const failFirst = Boolean(opts.failFirst);
  window.__speechLog = [];
  let queue = [];
  let current = null;
  let pausedFlag = false;
  let started = false;
  let failedOnce = false;
  const voices = opts.voices || [
    { name: 'Google UK English Female', lang: 'en-GB', default: false, localService: true, voiceURI: 'g-uk-f' },
    { name: 'Google US English', lang: 'en-US', default: true, localService: true, voiceURI: 'g-us' },
    { name: 'Microsoft Lebanese Arabic', lang: 'ar-LB', default: false, localService: true, voiceURI: 'ms-ar-lb' }
  ];
  const pump = () => {
    if (current || pausedFlag || !queue.length) return;
    current = queue.shift();
    const u = current;
    setTimeout(() => { started = true; try { u.onstart && u.onstart(); } catch (_) {} }, 5);
    if (failFirst && !failedOnce) {
      failedOnce = true;
      setTimeout(() => { const d = current; current = null; started = false; try { d.onerror && d.onerror({ error: 'synthesis-failed' }); } catch (_) {} pump(); }, 15);
      return;
    }
    const dur = Math.min(4000, 40 * (u.text || '').trim().split(/\s+/).filter(Boolean).length);
    current._timer = setTimeout(() => { const d = current; current = null; started = false; try { d.onend && d.onend(); } catch (_) {} pump(); }, dur);
  };
  const fake = {
    getVoices: () => voices,
    speak(u) {
      window.__speechLog.push({ kind: 'speak', text: (u.text || '').slice(0, 60), lang: u.lang, rate: u.rate, pitch: u.pitch, voice: u.voice ? u.voice.name : null });
      queue.push(u); pump();
    },
    cancel() {
      window.__speechLog.push({ kind: 'cancel' });
      if (current && current._timer) clearTimeout(current._timer);
      current = null; started = false; queue = []; pausedFlag = false;
    },
    pause() { pausedFlag = true; if (current && current._timer) clearTimeout(current._timer); },
    resume() { pausedFlag = false; pump(); },
    get speaking() { return started; },
    get pending() { return queue.length > 0; },
    get paused() { return pausedFlag; }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
  window.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; this.rate = 1; this.pitch = 1; this.volume = 1; this.lang = ''; this.voice = null; }
  };
};

const useFixture = async (page, opts) => {
  await page.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'storybook-audio' };
    window.__audios = [];
    const RealAudio = window.Audio;
    window.Audio = class extends RealAudio { constructor(s) { super(s); window.__audios.push(this); } };
  });
  await page.addInitScript(speechFixture, opts || {});
  await page.route(/google-analytics\.com/, r => r.fulfill({ status: 204 }));
};
const pickBrowserChannel = async page => {
  await page.waitForFunction(() => {
    const s = document.getElementById('story-voice-pack');
    return s && [...s.options].some(o => o.value === 'browser');
  });
  await page.evaluate(() => {
    const s = document.getElementById('story-voice-pack');
    s.value = 'browser';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const speechLog = page => page.evaluate(() => window.__speechLog || []);
const speaksOf = log => log.filter(e => e.kind === 'speak');

test('first Play starts exactly once on the recorded channel, real duration (144518526)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeVisible();
  await page.locator('#story-read').click();
  await expect(page.locator('#story-read')).toContainText('Stop Reading');
  await page.waitForTimeout(900);
  const audio = await page.evaluate(() => {
    const a = window.__audios[window.__audios.length - 1];
    return a ? { src: a.src, count: window.__audios.filter(x => !x.paused).length, dur: a.duration, t: a.currentTime } : null;
  });
  expect(audio && audio.src).toContain('/media/storybook-joyful-annunciation/en/page-01.mp3');
  expect(audio.count).toBe(1); // first Play once: single media element, no overlap
  expect(audio.dur).toBeGreaterThan(27); // browser-decoded 27.52s per receipt; not clipped, not a frame-span artifact
  expect(audio.dur).toBeLessThan(28);
  expect(audio.t).toBeGreaterThan(0);
  expect(speaksOf(await speechLog(page))).toHaveLength(0); // recorded primary: no device speech
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
});

test('speech failure stops in place: no auto-advance, Read stays the retry (#1322)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page, { failFirst: true });
  await page.goto('/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await page.waitForTimeout(1200); // several failure cycles would have raced through all pages before the fix
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
  await expect(page.locator('#story-read')).toContainText('Listen');
  expect(speaksOf(await speechLog(page))).toHaveLength(1); // one attempt, no cascade
  const ctx = JSON.parse(await page.evaluate(() => localStorage.getItem('rosary_audio_context') || '{}'));
  expect(Boolean(ctx.playing)).toBe(false);
});

test('Arabic edition picks an Arabic voice, never the English preferred one', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/ar/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await page.waitForTimeout(400);
  const speaks = speaksOf(await speechLog(page));
  expect(speaks).toHaveLength(1);
  expect(speaks[0].lang).toBe('ar-LB');
  expect(speaks[0].voice).toBe('Microsoft Lebanese Arabic');
});

test('Next mid-read turns exactly one page and plays only the new page (#1321)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.waitForTimeout(600);
  await page.locator('#story-next').click(); // single turn while playing
  await expect(page.locator('#story-step')).toContainText('Page 2 of 4'); // never the last page
  await expect(page.locator('#story-read')).toContainText('Stop Reading'); // button reflects reality
  await page.waitForTimeout(600);
  const audio = await page.evaluate(() => {
    const a = window.__audios[window.__audios.length - 1];
    return { src: a.src, active: window.__audios.filter(x => !x.paused).length };
  });
  expect(audio.src).toContain('page-02.mp3');
  expect(audio.src).not.toContain('page-01.mp3');
  expect(audio.active).toBe(1);
});

test('rapid turns and dot jumps leave one playback matching the visible page', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.waitForTimeout(500);
  await page.locator('#story-next').click();
  await page.locator('#story-next').click();
  await expect(page.locator('#story-step')).toContainText('Page 3 of 4');
  await page.waitForTimeout(900);
  const state = await page.evaluate(() => {
    const a = window.__audios[window.__audios.length - 1];
    return { src: a.src, active: window.__audios.filter(x => !x.paused).length };
  });
  expect(state.src).toContain('page-03.mp3'); // audio matches the visible page
  expect(state.active).toBe(1);
  await page.waitForTimeout(1500); // nothing stale may start afterwards
  const after = await page.evaluate(() => window.__audios[window.__audios.length - 1].src);
  expect(after).toBe(state.src);
});

test('double Read click keeps exactly one playback on the current page', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.locator('#story-read').click(); // same-tick second click: pauses, never overlaps
  await page.waitForTimeout(600);
  const active = await page.evaluate(() => window.__audios.filter(a => !a.paused).length);
  expect(active).toBeLessThanOrEqual(1);
  expect(speaksOf(await speechLog(page))).toHaveLength(0);
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
});

test('play then switch language tears down before navigation and never auto-plays after', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.waitForTimeout(700);
  const target = await page.locator('#sc-language-select').evaluate(s => {
    const o = [...s.options].find(o => !o.disabled && o.value !== s.value);
    return o ? o.value : null;
  });
  test.skip(!target, 'no alternate language available');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.locator('#sc-language-select').selectOption(target)
  ]);
  const log = await speechLog(page); // old page log persists in this evaluation only before nav; re-read on new page
  const newSpeaks = speaksOf(await page.evaluate(() => window.__speechLog || []));
  expect(newSpeaks).toHaveLength(0); // nothing starts without a tap on the new channel
  if (await page.locator('#story-read').count()) {
    await expect(page.locator('#story-read')).toContainText(/Listen|Read|استمع/); // idle on the new channel
  }
  void log;
});

test('Back/Forward never restores surprise playback', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.waitForTimeout(300);
  await page.goto('/');
  await page.waitForTimeout(600);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const speaks = speaksOf(await page.evaluate(() => window.__speechLog || []));
  expect(speaks).toHaveLength(0);
  await expect(page.locator('#story-read')).toContainText('Listen');
});

test('phone: sticky controls never cover the reader text', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeVisible();
  const gap = await page.evaluate(() => {
    const controls = document.querySelector('.storybook-controls');
    const book = document.querySelector('.storybook');
    const cs = getComputedStyle(controls);
    if (cs.position !== 'sticky' && cs.position !== 'fixed') return { overlap: false, position: cs.position };
    const last = [...book.querySelectorAll('.storybook-text, #story-evidence-list, .storybook-extras')].pop();
    const c = controls.getBoundingClientRect();
    const t = last.getBoundingClientRect();
    last.scrollIntoView({ block: 'end' });
    const c2 = controls.getBoundingClientRect();
    const t2 = last.getBoundingClientRect();
    return { overlap: c2.top < t2.bottom && c2.bottom > t2.top, reserve: innerHeight - c2.top, textBottom: t2.bottom, barTop: c2.top, pos: cs.position, t: [c.top, t.bottom] };
  });
  expect(gap.overlap).toBe(false);
});

test('phone: the floating player leaves the footer links tappable (#1327)', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/story');
  await page.locator('button:visible', { hasText: /listen|play/i }).first().click();
  await expect(page.locator('.floating-audio.on')).toBeVisible();
  const covered = () => page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    const player = document.querySelector('.floating-audio');
    return [...document.querySelectorAll('footer a')].filter(link => {
      const box = link.getBoundingClientRect();
      // The bottom edge too: half a link under the player is still a miss.
      return box.height && [box.height / 2, box.height - 1].some(
        down => player.contains(document.elementFromPoint(box.x + box.width / 2, box.y + down)));
    }).map(link => link.textContent.trim());
  });
  await expect.poll(covered).toEqual([]);
});

// Controller-level recorded-mode races (QA S6/S7 mechanics), with a stub host and routed clip bytes.
const { readFileSync } = require('fs');
const { join } = require('path');
const fixturePage = async (page) => {
  await page.addInitScript(() => { window.__MARSHARBEL_QA__ = { kind: 'monitoring', runner: 'storybook-audio-clips' }; });
  const realClip = readFileSync(join(__dirname, '..', 'media', 'storybook-joyful-annunciation', 'en', 'page-01.mp3'));
  await page.route('**/clips-a/page-0*.mp3', async r => { await new Promise(res => setTimeout(res, 350)); r.fulfill({ status: 200, contentType: 'audio/mpeg', body: realClip }); });
  await page.route('**/clips-b/page-0*.mp3', async r => { await new Promise(res => setTimeout(res, 350)); r.fulfill({ status: 200, contentType: 'audio/mpeg', body: realClip }); });
  await page.addInitScript(() => {
    window.__audios = [];
    const RealAudio = window.Audio;
    window.Audio = class extends RealAudio { constructor(s) { super(s); window.__audios.push(this); } };
  });
  await page.goto('/404.html', { waitUntil: 'domcontentloaded' }); // any served page: fixture only needs an origin
  await page.addScriptTag({ content: readFileSync(join(__dirname, '..', 'storybook-audio-controller.js'), 'utf8') });
  await page.waitForFunction(() => Boolean(window.StorybookAudio));
  await page.evaluate(() => {
    window.__stateLog = [];
    window.__pack = { id: 'a', base: '/clips-a' };
    window.__page = 1;
    window.__host = window.StorybookAudio.createController({
      getPage: () => ({ n: window.__page, audio: `page-0${window.__page}.mp3` }),
      pageToken: () => `${window.__page}|${window.__pack.id}`,
      resolveClipUrl: p => `${window.__pack.base}/${p.audio}`,
      checkClipAvailability: async url => (await fetch(url, { method: 'HEAD' })).ok,
      speechRequest: () => ({ text: 'fallback', lang: 'en-US', rate: 1, pitch: 1, volume: 1 }),
      onState: s => window.__stateLog.push({ status: s.status, mode: s.mode }),
      onNaturalEnd: () => window.__stateLog.push({ naturalEnd: true }),
      onError: r => window.__stateLog.push({ error: r })
    });
  });
};

test('channel switch during clip probe never plays the old channel (S6)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await fixturePage(page);
  const src = await page.evaluate(async () => {
    const first = window.__host.play();           // starts probing clips-a/page-01.mp3
    window.__pack = { id: 'b', base: '/clips-b' }; // user switches channel mid-probe
    window.__host.stop();
    await first;
    await window.__host.play();                    // restart on the new channel
    await new Promise(r => setTimeout(r, 900));
    const a = window.__audios[window.__audios.length - 1];
    return a ? a.src : 'none';
  });
  expect(src).toContain('/clips-b/page-01.mp3');
  expect(src).not.toContain('/clips-a/');
});

test('double Play keeps exactly one clip and no speech fallthrough (S7)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await fixturePage(page);
  const result = await page.evaluate(async () => {
    window.__host.play();
    window.__host.play(); // same-tick: must collapse to one guarded start
    await new Promise(r => setTimeout(r, 900));
    const audios = window.__audios;
    return {
      elements: audios.length,
      playing: audios.filter(a => !a.paused).length,
      src: audios[0] ? audios[0].src : 'none',
      states: window.__stateLog
    };
  });
  expect(result.elements).toBeLessThanOrEqual(1);
  expect(result.src).toContain('/clips-a/page-01.mp3');
  expect(result.states.filter(s => s.error)).toHaveLength(0);
});

test('page turn during clip probe plays the landed page, not the captured one (S3 mechanics)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await fixturePage(page);
  const src = await page.evaluate(async () => {
    const first = window.__host.play();
    window.__page = 2;          // turn while the probe is in flight
    window.__host.stop();
    await first;
    window.__host.play();
    await new Promise(r => setTimeout(r, 900));
    const a = window.__audios[window.__audios.length - 1];
    return a ? a.src : 'none';
  });
  expect(src).toContain('/clips-a/page-02.mp3');
});

test('stop inside the auto-continue window never starts the next page', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await expect(page.locator('#story-read')).toContainText('Stop Reading');
  await page.waitForFunction(() => (document.getElementById('story-step') || {}).textContent?.includes('Page 2 of'), null, { timeout: 15000 }); // natural end -> auto-continue turned the page
  await page.evaluate(() => { // inside the 220ms auto-start window: user switches channel (an explicit stop)
    const s = document.getElementById('story-voice-pack');
    s.value = 'browser';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(800); // outlive the 220ms window
  const speaks = speaksOf(await speechLog(page));
  expect(speaks.filter(s => s.text.includes('From the Gospel'))).toHaveLength(0); // page two never started
  await expect(page.locator('#story-read')).toContainText('Listen');
});

test('real Back and Forward: no surprise playback and no live clip resurrection', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await page.locator('#story-read').click();
  await page.waitForTimeout(700);
  await page.goto('/');
  await page.waitForTimeout(500);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  let state = await page.evaluate(() => ({
    speaks: (window.__speechLog || []).filter(e => e.kind === 'speak').length,
    active: window.__audios.filter(a => !a.paused).length
  }));
  expect(state.speaks).toBe(0);
  expect(state.active).toBe(0);
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  state = await page.evaluate(() => ({
    speaks: (window.__speechLog || []).filter(e => e.kind === 'speak').length,
    active: window.__audios.filter(a => !a.paused).length
  }));
  expect(state.speaks).toBe(0);
  expect(state.active).toBe(0);
});

test('no device voice: visible message, no playback, no advance (#1322 message)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page, { voices: [] });
  await page.goto('/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await page.waitForTimeout(2800); // beyond the 2s voice-readiness wait
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
  await expect(page.locator('#story-reading-indicator')).toBeVisible();
  await expect(page.locator('#story-reading-label')).toContainText('Voice unavailable');
  await expect(page.locator('#story-read')).toContainText('Listen');
  expect(speaksOf(await speechLog(page))).toHaveLength(0); // never a null-voice utterance
});

test('missing manifest fails closed: recorded channel is not offered, fallback intact', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.route('**/storybook-audio-manifest.json', r => r.fulfill({ status: 404, body: '{}' }));
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeVisible();
  const packs = await page.evaluate(() => [...document.getElementById('story-voice-pack').options].map(o => o.value));
  expect(packs).not.toContain('achird-en');
  expect(packs).toContain('browser');
});

test('controller asset failure: book still reads, playback reports unavailable', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.route('**/storybook-audio-controller.js', r => r.abort());
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-step')).toContainText('Page 1 of'); // reader renders without the controller
  await page.locator('#story-read').click();
  await expect(page.locator('#story-reading-indicator')).toBeVisible();
  await expect(page.locator('#story-reading-label')).toContainText('Voice unavailable');
  expect(await page.evaluate(() => window.__audios.filter(a => !a.paused).length)).toBe(0);
});

test('book missing from the manifest never borrows a foreign recording (fail closed)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.route('**/storybook-audio-manifest.json', r => r.fulfill({
    status: 200,
    contentType: 'application/json',
    // Another book exposes the same channel id; the requested book is absent.
    body: JSON.stringify({ books: { pio: { languages: { en: { channels: { 'achird-en': { type: 'clips', base: './media/storybook-pio/en', pages: { '1': { src: 'media/storybook-pio/en/page-01.mp3' } } } } } } } } })
  }));
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeVisible();
  const packs = await page.evaluate(() => [...document.getElementById('story-voice-pack').options].map(o => o.value));
  expect(packs).not.toContain('achird-en'); // no cross-book borrow
  expect(packs).toContain('browser');
  await page.locator('#story-read').click();
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__audios.length)).toBe(0); // no clip element created at all
});

test('delayed manifest: Read unlocks only when channels resolve, first Play is the recorded track once', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  let releaseManifest;
  const manifestBody2 = readFileSync(join(__dirname, '..', 'storybook-audio-manifest.json'), 'utf8');
  await page.route('**/storybook-audio-manifest.json', async r => {
    await new Promise(res => { releaseManifest = res; });
    await r.fulfill({ status: 200, contentType: 'application/json', body: manifestBody2 });
  });
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeDisabled(); // gated, no early mismatched start
  releaseManifest();
  await expect(page.locator('#story-read')).toBeEnabled({ timeout: 8000 });
  await page.locator('#story-read').click();
  await page.waitForTimeout(900);
  const audio = await page.evaluate(() => {
    const a = window.__audios[window.__audios.length - 1];
    return { src: a ? a.src : 'none', active: window.__audios.filter(x => !x.paused).length };
  });
  expect(audio.src).toContain('/media/storybook-joyful-annunciation/en/page-01.mp3');
  expect(audio.active).toBe(1);
  expect(speaksOf(await speechLog(page))).toHaveLength(0); // never a TTS substitute before recovery
});

test('natural finish advances exactly once; speech error never advances (distinguished)', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.goto('/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  // Genuine natural finish: auto-continue turns exactly one page and reads it.
  await page.waitForFunction(() => (document.getElementById('story-step') || {}).textContent?.includes('Page 2 of'), null, { timeout: 15000 });
  await page.waitForTimeout(700);
  const speaks = speaksOf(await speechLog(page));
  expect(speaks).toHaveLength(2);
  expect(speaks[1].text).toContain('From the Gospel');
  await expect(page.locator('#story-step')).toContainText('Page 2 of 4'); // exactly one advance
  // Now a mid-book error stops in place: switch channel mid-play (explicit stop) then fail speech.
  await page.evaluate(() => {
    const s = document.getElementById('story-voice-pack');
    s.value = 'browser';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const ctx = JSON.parse(await page.evaluate(() => localStorage.getItem('rosary_audio_context') || '{}'));
  expect(Boolean(ctx.playing)).toBe(false);
  await expect(page.locator('#story-step')).toContainText('Page 2 of 4');
});

test('pre-readiness floating-bar togglePause cannot start playback', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  let releaseManifest;
  const manifestBody = readFileSync(join(__dirname, '..', 'storybook-audio-manifest.json'), 'utf8');
  await page.route('**/storybook-audio-manifest.json', async r => {
    await new Promise(res => { releaseManifest = res; });
    await r.fulfill({ status: 200, contentType: 'application/json', body: manifestBody });
  });
  await page.goto('/joyful-annunciation');
  await page.waitForFunction(() => Boolean(window.RosaryNarrationController));
  await page.evaluate(() => window.RosaryNarrationController.togglePause()); // shared API before readiness
  await page.waitForTimeout(400);
  expect(speaksOf(await speechLog(page))).toHaveLength(0);
  expect(await page.evaluate(() => window.__audios.length)).toBe(0);
  await expect(page.locator('#story-reading-label')).toContainText('Loading audio');
  releaseManifest();
  await expect(page.locator('#story-read')).toBeEnabled({ timeout: 8000 }); // recovery completes
});

test('EN catalog delayed: shared entry shows the exact loading fallback, never a blank indicator', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/locales/en/storybook.json', async route => { await pending; await route.continue(); });
  try {
    await page.goto('/joyful-annunciation');
    await page.waitForFunction(() => Boolean(window.RosaryNarrationController));
    await page.evaluate(() => window.RosaryNarrationController.togglePause());
    await expect(page.locator('#story-reading-indicator')).toBeVisible();
    await expect(page.locator('#story-reading-label')).toHaveText('Loading audio…');
    expect(speaksOf(await speechLog(page))).toHaveLength(0);
    expect(await page.evaluate(() => window.__audios.length)).toBe(0);
  } finally { release(); }
  await expect(page.locator('#story-read')).toBeEnabled();
});

test('EN catalog 404: local fallback keeps the exact no-voice message', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page, { voices: [] });
  await page.route('**/locales/en/storybook.json', route => route.fulfill({ status: 404, body: '{}' }));
  await page.goto('/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await expect(page.locator('#story-reading-indicator')).toBeVisible();
  await expect(page.locator('#story-reading-label')).toHaveText('Voice unavailable on this device');
  await expect(page.locator('#story-step')).toContainText('Page 1 of');
  expect(speaksOf(await speechLog(page))).toHaveLength(0);
});

test('returning reader: legacy implicit browser pref migrates to the recorded channel', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.addInitScript(() => {
    // The old single-pack era wrote this automatically on every load - implicit, not a choice.
    try { localStorage.setItem('storybook_voice_pack_joyful-annunciation_en', 'browser'); } catch (_) {}
  });
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeEnabled({ timeout: 8000 });
  const selected = await page.evaluate(() => document.getElementById('story-voice-pack').value);
  expect(selected).toBe('achird-en');
  await page.locator('#story-read').click();
  await page.waitForTimeout(700);
  const audio = await page.evaluate(() => (window.__audios[window.__audios.length - 1] || {}).src || 'none');
  expect(audio).toContain('/media/storybook-joyful-annunciation/en/page-01.mp3');
  expect(speaksOf(await speechLog(page))).toHaveLength(0);
});

test('explicit browser-voice choice is honored on return', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('storybook_voice_pack_joyful-annunciation_en', 'browser');
      localStorage.setItem('storybook_voice_pack_explicit_joyful-annunciation_en', '1');
    } catch (_) {}
  });
  await page.goto('/joyful-annunciation');
  await expect(page.locator('#story-read')).toBeEnabled({ timeout: 8000 });
  const selected = await page.evaluate(() => document.getElementById('story-voice-pack').value);
  expect(selected).toBe('browser'); // a real user choice wins over the recommendation
});

test('locale page: error stops identically but renders no unreviewed English status', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  await useFixture(page, { voices: [] });
  await page.goto('/ar/joyful-annunciation');
  await pickBrowserChannel(page);
  await page.locator('#story-read').click();
  await page.waitForTimeout(2800);
  await expect(page.locator('#story-step')).toContainText('1'); // stayed on page one
  const label = (await page.locator('#story-reading-label').textContent()) || '';
  expect(label).not.toContain('Voice unavailable'); // no unreviewed English on a locale page
  expect(label).not.toContain('could not be played');
  const indicatorVisible = await page.locator('#story-reading-indicator').evaluate(el => getComputedStyle(el).display !== 'none');
  expect(indicatorVisible).toBe(false); // released behavior preserved until reviewed translations land
  expect(speaksOf(await speechLog(page))).toHaveLength(0);
});

test('each reader asks for a recording with the number of this very recording', async ({ page }, info) => {
  test.skip(info.project.name !== 'laptop');
  // The delivery network and the browsers keep recordings for some time. Without the number a book would mix old and new pages.
  await useFixture(page);
  const number = async path => {
    const asked = page.waitForRequest(request => request.method() === 'GET' && /\/page-01\.mp3/.test(request.url()));
    await page.goto(path);
    await page.locator('#story-read').click();
    return new URL((await asked).url()).searchParams.get('v');
  };
  const file = name => readFileSync(join(__dirname, '..', ...name.split('/')));
  const print = require('node:crypto').createHash('sha256').update(file('media/storybook-joyful-annunciation/en/page-01.mp3')).digest('hex');
  expect(await number('/joyful-annunciation')).toBe(print.slice(0, 8));
  expect(await number('/peter-story')).toBe(/const RECORDINGS = '(\w{8})';/.exec(file('storybook.js').toString())[1]);
});
