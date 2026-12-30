// Use real page markup and visibility, a silent speech engine and a controllable screen lock.
const { test, expect } = require('@playwright/test');
const arabicLetters = require('./helpers/arabic-letters');
test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ page, baseURL }, info) => {
  test.skip(!['phone', 'laptop'].includes(info.project.name), 'One phone and one laptop.');
  if (info.project.name === 'phone') await page.setViewportSize({ width: 390, height: 664 });
  await page.context().route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, r => r.abort());
  await arabicLetters(page);
  await page.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { runner: 'look' };
    window.events = [];
    window.pending = [];
    window.mode = '';
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
      request(kind) {
        window.events.push(kind);
        if (window.mode === 'refuse') return Promise.reject(new DOMException('', 'NotAllowedError'));
        const lock = Object.assign(new EventTarget(), {
          async release() { window.events.push('off'); this.dispatchEvent(new Event('release')); }
        });
        if (window.mode === 'wait') return new Promise(resolve => window.pending.push(() => resolve(lock)));
        return Promise.resolve(lock);
      }
    } });
    const set = window.setTimeout;
    window.setTimeout = function (f, ms, ...args) {
      if (ms === 600000) window.deadline = f;
      return set.call(this, f, ms, ...args);
    };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(utterance) { window.reading = utterance; } } });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    window.visible = shown => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: !shown });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
});
const see = (page, sel) => page.locator(sel).first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
const check = (page, events) => expect.poll(() => page.evaluate(() => window.events)).toEqual(events);
const top = page => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
const route = '/saint-charbel-novena';
test('a prayer in sight keeps the screen awake for ten minutes at most, then a new visit may ask again', async ({ page }) => {
  await page.goto(route);
  await see(page, '#day-1');
  await check(page, ['screen']);
  await see(page, '#day-2');
  await page.evaluate(() => window.deadline());
  await page.mouse.click(10, 250);
  await see(page, '#day-3');
  await page.waitForTimeout(250);
  await check(page, ['screen', 'off']);
  await top(page);
  await page.waitForTimeout(250);
  await see(page, '#day-3');
  await check(page, ['screen', 'off', 'screen']);
  await top(page);
  await check(page, ['screen', 'off', 'screen', 'off']);
});
test('hidden pages and history release immediately and reacquire on return', async ({ page }) => {
  await page.goto('/ar/novena');
  await see(page, '#day-2');
  await check(page, ['screen']);
  await page.evaluate(() => window.visible(false));
  await check(page, ['screen', 'off']);
  await page.evaluate(() => window.visible(true));
  await check(page, ['screen', 'off', 'screen']);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await check(page, ['screen', 'off', 'screen', 'off']);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await check(page, ['screen', 'off', 'screen', 'off', 'screen']);
});
test('a late answer cannot keep a phone awake after leaving or replace a newer lock', async ({ page }) => {
  await page.goto(route);
  await page.evaluate(() => window.mode = 'wait');
  await see(page, '#day-2');
  await check(page, ['screen']);
  await page.evaluate(() => { window.visible(false); window.mode = ''; window.visible(true); });
  await check(page, ['screen', 'screen']);
  await page.evaluate(() => window.pending.shift()());
  await check(page, ['screen', 'screen', 'off']);
  await top(page);
  await check(page, ['screen', 'screen', 'off', 'off']);
});
test('a refusal is silent and a first touch can retry', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/saint-charbel-prayer-for-anxiety');
  await page.evaluate(() => window.mode = 'refuse');
  await see(page, 'main .story p > em');
  await check(page, ['screen']);
  await page.evaluate(() => window.mode = '');
  await page.mouse.click(10, 350);
  await check(page, ['screen', 'screen']);
  await top(page);
  await check(page, ['screen', 'screen', 'off']);
  expect(errors).toEqual([]);
});
test('the real reader holds the lock away from the text, and stops when hidden', async ({ page }) => {
  await page.goto('/saint-charbel-prayer-for-anxiety');
  const button = page.locator('.read-aloud-btn');
  await button.evaluate(el => el.click());
  await check(page, ['screen']);
  await button.evaluate(el => el.click());
  await check(page, ['screen', 'off']);
  await button.evaluate(el => el.click());
  await check(page, ['screen', 'off', 'screen']);
  await page.evaluate(() => window.visible(false));
  await check(page, ['screen', 'off', 'screen', 'off']);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});
test('the lock is never requested on information pages, cards of quotes or links to prayers', async ({ page }) => {
  for (const path of ['/news', '/saint-charbel-quotes', '/saint-charbel-novena-day-9', '/powerful-secret-prayers']) {
    await page.goto(path);
    await see(page, 'main .prayer-card,main .section');
    await page.waitForTimeout(200);
    await check(page, []);
    expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('/awake.js')))).toBe(false);
  }
});

test('the prayer on a home page, in a collection or on its own counts only when visible', async ({ page }) => {
  for (const [path, selector] of [
    ['/', '.monthly-prayer-text'], ['/prayer-library', '#p-morning-offering'], ['/en/novena', '#section-commonPrayer p'],
    ['/en/prayers', '.practice p'],
    ['/saint-charbel-chaplet', '.story p > em'], ['/become-like-charbel', '[data-prayer-text]']
  ]) {
    await page.goto(path);
    if (path === '/') await page.locator('.monthly-prayer-guide').evaluate(el => el.open = true);
    await see(page, selector);
    await check(page, ['screen']);
    await page.evaluate(() => document.documentElement.classList.add('sc-menu-open'));
    await check(page, ['screen', 'off']);
    await page.evaluate(() => document.documentElement.classList.remove('sc-menu-open'));
    await check(page, ['screen', 'off', 'screen']);
  }
});

test('a browser without a screen lock keeps the prayer and reader', async ({ page }) => {
  await page.addInitScript(() => { delete Navigator.prototype.wakeLock; delete navigator.wakeLock; });
  await page.goto('/saint-charbel-prayer-for-healing');
  await page.locator('.read-aloud-btn').evaluate(el => el.click());
  await expect(page.locator('.read-aloud-btn')).toHaveAttribute('aria-pressed', 'true');
  await see(page, '.prayer-card');
  await page.waitForTimeout(200);
  await check(page, []);
});

test('the angel prayers keep the phone awake only while a verse or prayer is in view', async ({ page }) => {
  await page.goto('/angel-prayers');
  await see(page, 'blockquote .angel-verse');
  await check(page, ['screen']);
  await top(page);
  await check(page, ['screen', 'off']);
  await see(page, 'article > .angel-verse');
  await check(page, ['screen', 'off', 'screen']);
  await top(page);
  await check(page, ['screen', 'off', 'screen', 'off']);
});

test('a guided Rosary step keeps the screen on without a printed prayer in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  for (const path of ['/mystery-meditation', '/mysteries/joyful-1']) {
    await page.goto(path);
    await page.locator('#start-prayer').evaluate(el => el.click());
    const step = page.locator('#stage-text');
    await expect(step).not.toBeEmpty();
    await see(page, '#stage-text');
    await expect(step).toBeInViewport();
    await expect(page.locator('main .prayer-grid .prayer-card').first()).not.toBeInViewport();
    await check(page, ['screen']);
    await top(page);
    await check(page, ['screen','off']);
  }
});

test('a first click can authorize a later scroll to prayer and releases the trial lock', async ({ page }) => {
  await page.goto(route);
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('/awake.js')));
  await page.evaluate(() => {
    let allowed = false;
    const ask = navigator.wakeLock.request;
    navigator.wakeLock.request = kind => {
      allowed ||= window.inClick;
      return allowed ? ask(kind) : Promise.reject(new DOMException('', 'NotAllowedError'));
    };
    addEventListener('click', () => {
      window.inClick = true;
      setTimeout(() => { window.inClick = false; }, 0);
    }, true);
  });
  const heading = page.locator('h1').first();
  await heading.click();
  await check(page, ['screen', 'off']);
  await heading.click();
  await page.waitForFunction(() => window.inClick === false);
  await see(page, '#day-2');
  await check(page, ['screen', 'off', 'screen']);
  await top(page);
  await check(page, ['screen', 'off', 'screen', 'off']);
});

test('a keyboard click retries a refused wake request without a pointer event', async ({ page }) => {
  await page.goto(route);
  await page.evaluate(() => window.mode = 'refuse');
  await see(page, '#day-2');
  await check(page, ['screen']);
  await page.evaluate(() => {
    window.mode = '';
    const key = document.createElement('button');
    document.querySelector('#day-2').prepend(key);
    key.focus({preventScroll:true});
  });
  await page.keyboard.press('Enter');
  await check(page, ['screen','screen']);
});

test('the five printed candles finish their flicker within five seconds and respect a saved stop', async ({page}) => {
  for (const name of ['charbel','heart','joseph','mary','michael']) {
    await page.goto('/light/'+name);
    const flame = page.locator('.flame');
    const span = await flame.evaluate(el => {
      const style = getComputedStyle(el);
      return parseFloat(style.animationDuration)*Number(style.animationIterationCount);
    });
    expect(span).toBeGreaterThan(0);
    expect(span).toBeLessThanOrEqual(5);
    await page.evaluate(() => localStorage.setItem('scStill','1'));
    await page.reload();
    await expect(flame).toHaveCSS('animation-name','none');
    await page.evaluate(() => localStorage.removeItem('scStill'));
  }
});

test('a candle keeps the screen on while its prayer is in view, ten minutes at most, and for the whole chosen silence', async ({page}) => {
  await page.goto('/light/charbel');
  await expect(page.locator('.prayer')).toBeInViewport();
  await check(page,['screen']);
  await page.evaluate(() => window.deadline());
  await check(page,['screen','off']);
  // The silence asks for itself, also after the ten minutes of the prayer.
  await page.evaluate(() => { window.events = []; });
  await page.locator('[data-min="5"]').click();
  await check(page,['screen']);
  await page.evaluate(() => window.visible(false));
  await check(page,['screen','off']);
  await page.evaluate(() => window.visible(true));
  await check(page,['screen','off','screen','screen']); // The prayer and the silence, each for itself.
  await page.evaluate(() => { const t = Date.now(); Date.now = () => t+301000; });
  await expect(page.locator('#running')).toBeHidden();
  await check(page,['screen','off','screen','screen','off']);
  await page.evaluate(() => window.deadline());
  await check(page,['screen','off','screen','screen','off','off']);
  // A late grant is given back.
  await page.evaluate(() => { window.events = []; window.mode = 'wait'; });
  await page.locator('[data-min="1"]').click();
  await check(page,['screen']);
  await page.locator('#running button').click();
  await page.evaluate(() => window.pending.pop()());
  await check(page,['screen','off']);
});

test('a candle asks again with the first touch when a phone wants one, and rests out of sight', async ({page}) => {
  await page.addInitScript(() => { window.mode = 'refuse'; });
  await page.goto('/light/heart');
  await page.waitForTimeout(300);
  await check(page,['screen']);
  // Refused for good: one more request with the first touch, none with the others.
  for (let i = 0; i < 3; i++) await page.locator('h1').click();
  await page.waitForTimeout(200);
  await check(page,['screen','screen']);
  // A new visit to the prayer begins anew, and this time the touch helps.
  await page.evaluate(() => { window.events = []; window.visible(false); window.visible(true); });
  await check(page,['screen']);
  await page.evaluate(() => { window.mode = ''; });
  await page.locator('h1').click();
  await check(page,['screen','screen']);
  await page.locator('h1').click();
  await page.waitForTimeout(200);
  await check(page,['screen','screen']);
  await page.setViewportSize({ width: 390, height: 240 });
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(page.locator('.prayer')).not.toBeInViewport();
  await check(page,['screen','screen','off']);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await see(page,'.prayer');
  await page.waitForTimeout(200);
  await check(page,['screen','screen','off']);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await check(page,['screen','screen','off','screen']);
});

test('the accessibility statement explains the button and the lit screen', async ({ page }) => {
  const copy = require('../locales/en/a11y-statement-copy.json').copy;
  await page.goto('/accessibility');
  const body = page.locator('main');
  await expect(body).not.toContainText('no button yet');
  await expect(body).toContainText(copy['done.motion']);
  await expect(body).toContainText(copy['done.screen']);
  expect(copy['done.motion']).toMatch(/beside Menu.*remember.*reduced motion/i);
  expect(copy['done.motion']).toContain('Arabic or German');
  expect(copy['done.screen']).toMatch(/read aloud.*up to ten minutes/i);
  await expect(page.locator('.sc-motion')).toHaveCount(0);
});
