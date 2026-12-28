const { test, expect } = require('@playwright/test');
const registry = require('../locales/registry.json');
const family = registry.pageMirrors['submit-testimony-master'];
const forms = { en: family.english, ...family.routes };
const draftKey = 'saint_charbel_letter_draft';
const sample = 'A fictional test letter kept inside a single browser tab for this test only. <b>Example</b>';
const service = 'https://test.supabase.co';

test.use({ serviceWorkers: 'block' });

async function localForm(page, baseURL, provider = 'hcaptcha', responses = []) {
  const origin = new URL(baseURL).origin;
  const posts = [], leaked = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.__MARSHARBEL_QA__ = { runner: 'letters form tests' };
    window.supabase = { createClient: () => ({}) };
    const mock = {
      render(container, options) {
        window.verificationOptions = options;
        const box = document.createElement('div');
        box.style.width = options.size === 'compact' ? '164px' : '304px';
        box.style.height = options.size === 'compact' ? '144px' : '78px';
        box.dataset.challenge = 'test';
        container.append(box);
        return 1;
      },
      remove() {},
      reset() {}
    };
    window.hcaptcha = window.turnstile = mock;
  });
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (decodeURIComponent(url.href).includes('fictional test letter')) leaked.push(url.pathname);
    if (url.origin === service && url.pathname === '/functions/v1/submit-testimony' && request.method() === 'POST') {
      posts.push(request.postDataJSON());
      const response = responses.shift() || (posts.length === 1 ? { status: 403 } : { status: 202, json: { accepted: true, reference: 'TEST-123' } });
      if (response.wait) await response.wait;
      return route.fulfill({
        status: response.status,
        headers: { 'access-control-allow-origin': origin },
        json: response.json || { message: 'UNTRANSLATED BACKEND ERROR' }
      });
    }
    // The mocked SDK and challenge above need no network. Block every other write and third party.
    if (url.origin !== origin || request.method() !== 'GET') return route.abort();
    if (url.pathname === '/testimony-config.js') {
      const config = { supabaseUrl: service, supabaseAnonKey: 'test', submissionsEnabled: true,
        submissionCaptchaProvider: provider, hcaptchaSiteKey: 'test', turnstileSiteKey: 'test' };
      return route.fulfill({ contentType: 'application/javascript', body: 'window.TESTIMONY_CONFIG=' + JSON.stringify(config) });
    }
    return route.continue();
  });
  return { posts, leaked, errors };
}

async function ready(page, text) {
  await page.locator('[name=display_name]').fill('Test reader');
  await page.locator('[name=story]').fill(text);
  for (const name of ['age_confirmed', 'consent_publish', 'ai_consent']) await page.locator('[name=' + name + ']').check();
  await page.evaluate(() => window.verificationOptions.callback('test'));
}

for (const failed of ['home-letter.js', 'submit-testimony.js', 'testimony-client.js']) {
  test('a cached editor clears sent text even without ' + failed, async ({ page, baseURL }) => {
    const { posts, errors } = await localForm(page, baseURL);
    const home = failed === 'home-letter.js';
    let blocked = 0;
    await page.route('**/' + failed + '*', route => { blocked++; return route.abort(); });
    await page.goto(home ? registry.locales.en.home : forms.en);
    expect(blocked).toBeGreaterThan(0);
    const editor = page.locator(home ? '#home-letter-draft' : '[name=story]');
    await editor.fill(sample);
    if (!home) await page.locator('[name=language]').selectOption('fr');
    await page.evaluate(key => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(key + '_language');
      sessionStorage.setItem('saint_charbel_letter_sent', '1');
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    }, draftKey);
    await expect(editor).toHaveValue('');
    if (!home) await expect(page.locator('[name=language]')).toHaveValue('en');
    expect({ posts, errors }).toEqual({ posts: [], errors: [] });
  });
}

test('a receipt for the saved letter keeps a newer unsaved homepage edit when storage is full', async ({ page, baseURL }) => {
  const { posts, errors } = await localForm(page, baseURL);
  await page.goto(registry.locales.en.home);
  const editor = page.locator('#home-letter-draft');
  await editor.fill(sample);
  await page.evaluate(key => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Full', 'QuotaExceededError');
      set.call(this, name, value);
    };
  }, draftKey);
  const fresh = 'A second unsaved letter in this tab.';
  await editor.fill(fresh);
  expect(await page.evaluate(key => sessionStorage.getItem(key), draftKey)).toBe(sample);
  await page.evaluate(async key => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    sessionStorage.removeItem(key);
    sessionStorage.setItem('saint_charbel_letter_sent', '1');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, draftKey);
  await expect(editor).toHaveValue(fresh);
  expect(await page.evaluate(key => sessionStorage.getItem(key), draftKey)).toBeNull();
  expect({ posts, errors }).toEqual({ posts: [], errors: [] });
});

test('a completed receipt does not label a later draft as sent on Forward', async ({ page, baseURL }) => {
  const { posts, errors } = await localForm(page, baseURL, 'hcaptcha', [
    { status: 202, json: { accepted: true, reference: 'PREVIOUS-LETTER' } }
  ]);
  await page.goto(forms.en);
  await ready(page, sample);
  await page.locator('#submit-testimony-btn').click();
  const status = page.locator('#submit-status');
  await expect(status).toContainText('PREVIOUS-LETTER');
  const fresh = 'A different letter written after the first receipt.';
  await page.evaluate(([key, text]) => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    sessionStorage.setItem(key, text);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  }, [draftKey, fresh]);
  await expect(page.locator('[name=story]')).toHaveValue(fresh);
  await expect(status).toHaveText('');
  expect(posts).toHaveLength(1);
  expect(errors).toEqual([]);
});

for (const accepted of [true, false]) {
  test('return during a pending submission protects a newer draft on ' + (accepted ? 'acceptance' : 'rejection'), async ({ page, baseURL }) => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const reply = accepted ? { status: 202, json: { accepted: true, reference: 'FIRST-ONLY' } } : { status: 403 };
    const { posts, leaked, errors } = await localForm(page, baseURL, 'hcaptcha', [{ ...reply, wait }]);
    await page.goto(forms.en);
    await ready(page, sample);
    await page.locator('[name=country]').fill('Fictionland');
    await page.locator('[name=event_date]').fill('2020-01-01');
    const newer = 'Another draft started from the homepage while the first request was pending.';
    const form = page.locator('#testimony-form');
    let pending;
    try {
      await page.locator('#submit-testimony-btn').click();
      await expect.poll(() => posts.length).toBe(1);
      pending = await form.evaluate((form, [key, text]) => {
        window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
        sessionStorage.setItem(key, text);
        sessionStorage.setItem(key + '_language', 'fr');
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
        const value = name => form.elements.namedItem(name).value;
        return { name: value('display_name'), country: value('country'), date: value('event_date'),
          checks: form.querySelectorAll('input:checked').length, story: value('story'), locked: form.inert };
      }, [draftKey, newer]);
    } finally { release(); }
    await expect(form).toHaveJSProperty('inert', false);
    const status = page.locator('#submit-status');
    if (accepted) await expect(status).toContainText('FIRST-ONLY');
    else await expect(status).not.toHaveText('');
    expect.soft(pending).toEqual({ name: '', country: '', date: '', checks: 0, story: newer, locked: true });
    expect.soft(await page.evaluate(key => [sessionStorage.getItem(key), sessionStorage.getItem(key + '_language'),
      sessionStorage.getItem('saint_charbel_letter_sent')], draftKey)).toEqual([newer, 'fr', null]);
    await expect(page.locator('[name=story]')).toHaveValue(newer);
    await expect(page.locator('[name=language]')).toHaveValue('fr');
    await expect(form.locator('input:checked')).toHaveCount(0);
    await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    await expect(form.locator('.human-verification')).toBeVisible();
    await page.locator('[name=story]').fill(newer + ' Updated.');
    expect(posts).toHaveLength(1);
    expect(posts[0].story).toBe(sample);
    expect({ leaked, errors }).toEqual({ leaked: [], errors: [] });
  });
}

for (const blocked of ['denied', 'full']) {
  test('blocked storage on return keeps the unsent letter private and editable when ' + blocked, async ({ page, baseURL }) => {
    const { posts, errors } = await localForm(page, baseURL);
    await page.addInitScript(({ blocked, draftKey }) => {
      if (blocked === 'denied') {
        Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } });
      } else {
        sessionStorage.setItem(draftKey, 'Older version');
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === draftKey) throw new DOMException('Full', 'QuotaExceededError');
          set.call(this, key, value);
        };
      }
    }, { blocked, draftKey });
    await page.goto(forms.en);
    await ready(page, sample);
    await page.locator('[name=language]').selectOption('ar');
    await page.evaluate(async () => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await expect(page.locator('[name=display_name]')).toHaveValue('');
    await expect(page.locator('#testimony-form input:checked')).toHaveCount(0);
    await expect(page.locator('[name=language]')).toHaveValue('ar');
    await expect(page.locator('[name=story]')).toHaveValue(sample);
    await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    expect({ posts, errors }).toEqual({ posts: [], errors: [] });
  });
}

for (const [path, field, script] of [
  [forms.ar, '[name=story]', '**/testimony-config.js*'],
  [forms.en, '[name=story]', '**/testimony-config.js*'],
  [registry.locales.es.home, '#home-letter-draft', '**/home-letter.js*']
]) {
  test('a saved draft is editable before a delayed script on ' + path, async ({ page, baseURL }) => {
    const { posts, leaked, errors } = await localForm(page, baseURL);
    await page.goto(registry.locales.en.home);
    await page.locator('#home-letter-draft').fill(sample);
    let release;
    let intercepted = false;
    const wait = new Promise(resolve => { release = resolve; });
    await page.route(script, async route => {
      intercepted = true;
      await wait;
      await route.fallback();
    }, { times: 1 });
    const editor = page.locator(field);
    const onForm = field === '[name=story]';
    const language = page.locator('[name=language]');
    try {
      await page.goto(path, { waitUntil: 'commit' });
      await expect.poll(() => intercepted).toBe(true);
      await expect(editor).toBeEditable();
      await expect(editor).toHaveValue(sample);
      if (onForm) {
        await language.selectOption('ar');
        await language.selectOption('en');
      }
      await editor.focus();
      await editor.evaluate(el => el.setSelectionRange(el.value.length, el.value.length));
      await editor.pressSequentially(' more');
      expect(await page.evaluate(key => sessionStorage.getItem(key), draftKey)).toBe(sample + ' more');
    } finally { release(); }
    await page.waitForLoadState('load');
    await expect(editor).toHaveValue(sample + ' more');
    if (onForm) {
      await expect(language).toHaveValue('en');
      expect(await page.evaluate(key => sessionStorage.getItem(key + '_language'), draftKey)).toBe('en');
      await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    }
    expect({ posts, leaked, errors }).toEqual({ posts: [], leaked: [], errors: [] });
  });
}


for (const [lang, path] of Object.entries(forms)) {
  test(lang + ' clears identity and consent on reload and keeps the latest unsent draft', async ({ page, baseURL }) => {
    const { posts, errors, leaked } = await localForm(page, baseURL);
    await page.goto(path);
    if (lang === 'ar') {
      await expect(page.locator('#submit-readiness')).toHaveAttribute('lang', 'en');
      await expect(page.locator('#submit-readiness')).toHaveCSS('direction', 'ltr');
      await expect(page.locator('#turnstile-slot .submit-status')).toHaveCSS('direction', 'ltr');
      await expect(page.locator('#testimony-form')).toHaveCSS('direction', 'rtl');
    }
    await page.locator('[name=language]').selectOption('fr');
    await ready(page, sample);
    await page.locator('[name=country]').fill('Test country');
    await page.locator('[name=event_date]').fill('2020-01-01');
    await page.reload();
    await expect(page.locator('[name=story]')).toHaveValue(sample);
    await expect(page.locator('[name=language]')).toHaveValue('fr');
    for (const name of ['display_name', 'country', 'event_date']) {
      await expect(page.locator('[name=' + name + ']')).toHaveValue('');
    }
    await expect(page.locator('#testimony-form input:checked')).toHaveCount(0);
    await page.evaluate(() => window.verificationOptions.callback('test'));
    await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    expect({ posts, errors, leaked }).toEqual({ posts: [], errors: [], leaked: [] });
  });

  test(lang + ' Back before service startup cannot expose an earlier letter or old consent', async ({ page, baseURL }) => {
    const { posts, errors, leaked } = await localForm(page, baseURL);
    await page.goto(path);
    await ready(page, sample);
    await page.goto(registry.locales[lang].home);
    await page.locator('#home-letter-draft').fill('');
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    let intercepted = false;
    await page.route('**/testimony-config.js*', async route => {
      intercepted = true;
      await wait;
      await route.fallback();
    }, { times: 1 });
    try {
      await page.goBack({ waitUntil: 'commit' });
      await expect.poll(() => intercepted).toBe(true);
      await expect(page.locator('[name=story]')).toBeEditable();
      expect(await page.locator('[name=story]').inputValue()).toBe('');
      expect(await page.locator('[name=display_name]').inputValue()).toBe('');
      expect(await page.locator('#testimony-form input:checked').count()).toBe(0);
      await page.locator('[name=story]').fill('New words');
    } finally { release(); }
    await page.waitForLoadState('load');
    await expect(page.locator('[name=story]')).toHaveValue('New words');
    await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    expect({ posts, errors, leaked }).toEqual({ posts: [], errors: [], leaked: [] });
  });

  test(lang + ' only a receipt removes the draft, including on two trips Back', async ({ page, baseURL }) => {
    const { posts, errors, leaked } = await localForm(page, baseURL, 'hcaptcha', [
      { status: 202, json: { accepted: true } },
      { status: 202, json: { accepted: true, reference: 'ABC-TEST' } }
    ]);
    await page.goto(registry.locales[lang].home);
    await page.locator('#home-letter-draft').fill(sample);
    await page.locator('#home-letter-form button[type=submit]').click();
    await expect(page).toHaveURL(new URL(path, baseURL).href);
    const story = page.locator('[name=story]');
    await expect(story).toHaveValue(sample);
    await ready(page, sample);
    const button = page.locator('#submit-testimony-btn');
    const buttonLabel = await button.innerText();
    await button.click();
    await expect(page.locator('#submit-status')).toContainText('could not be confirmed');
    await expect(story).toHaveValue(sample);
    await expect(button).toHaveText(buttonLabel);
    await page.goto(registry.locales[lang].home);
    await page.locator('#home-letter-form button[type=submit]').click();
    await expect(page).toHaveURL(new URL(path, baseURL).href);
    await ready(page, sample + ' New details.');
    await page.evaluate(() => { window.MarGrowth = { event() { throw new Error('Unavailable'); } }; });
    await button.click();
    await expect(page.locator('#submit-status')).toContainText('ABC-TEST');
    await expect(story).toHaveValue('');
    await expect(page.locator('.human-verification')).toBeHidden();
    await expect(page.locator('#testimony-form input:checked')).toHaveCount(0);
    expect(await page.evaluate(key => sessionStorage.getItem(key), draftKey)).toBeNull();
    await page.goBack();
    await expect(page.locator('#home-letter-draft')).toHaveValue('');
    await page.goBack();
    await expect(story).toHaveValue('');
    await expect(page.locator('[name=display_name]')).toHaveValue('');
    await expect(page.locator('#testimony-form input:checked')).toHaveCount(0);
    await expect(button).toBeDisabled();
    await page.goBack();
    await expect(page.locator('#home-letter-draft')).toHaveValue('');
    expect(posts).toHaveLength(2);
    expect(posts[1].story).toBe(sample + ' New details.');
    expect({ errors, leaked }).toEqual({ errors: [], leaked: [] });
  });
}

for (const [path, selector, message, failed, method] of [
  [registry.locales.en.home, '#home-letter-draft', '#home-letter-error', '**/locales/en/home-copy.json*', 'header'],
  [registry.locales.de.home, '#home-letter-draft', '#home-letter-error', '**/home-letter.js*', 'header'],
  [registry.locales.fr.home, '#home-letter-draft', '#home-letter-error', '**/same-page-switcher.js*', 'footer'],
]) {
  test('blocked storage protects an editor even without ' + failed, async ({ page, baseURL }) => {
    const { posts, leaked, errors } = await localForm(page, baseURL);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } });
    });
    let blocked = 0;
    await page.route(failed, route => { blocked++; return route.abort(); });
    const monthly = failed.includes('home-copy.json');
    if (monthly) await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
    await page.goto(path);
    expect(blocked).toBeGreaterThan(0);
    if (monthly) {
      await expect(page.locator('#monthly-prayer details')).toHaveAttribute('open', '');
      await expect(page.locator('#monthly-prayer [data-prayer-timing]')).toContainText('21st');
    }
    const lang = await page.locator('html').getAttribute('lang');
    const warning = require('../locales/' + lang + '/home-copy.json')['home.runtime.letter.storageError'];
    const text = page.locator(selector);
    await text.fill(sample);
    await page.evaluate(() => localStorage.removeItem('sc_last_explicit_language'));
    const change = async () => {
      if (method === 'footer') await page.locator('.footer-locales a[hreflang=es]').click();
      else {
        // Typing scrolls the mobile header out of view. Return to it as a reader would.
        await text.blur();
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await expect(page.locator('#sc-language-select')).toBeVisible();
        await page.locator('#sc-language-select').selectOption('es');
      }
    };
    await change();
    await expect(page.locator(message)).toHaveText(warning);
    await expect(page.locator(message)).toBeVisible();
    await expect(page).toHaveURL(new URL(path, baseURL).href);
    if (method === 'header') await expect(page.locator('#sc-language-select')).toHaveValue(lang);
    await expect(text).toHaveValue(sample);
    expect(await page.evaluate(() => localStorage.getItem('sc_last_explicit_language'))).toBeNull();
    await text.clear();
    await text.blur();
    await change();
    await expect(page).toHaveURL(new URL(registry.locales.es.home, baseURL).href);
    expect({ posts, leaked, errors }).toEqual({ posts: [], leaked: [], errors: [] });
  });
}

test('a slow editor cannot accept identity or consent before a reload reset', async ({ page, baseURL }) => {
  const { posts, errors, leaked } = await localForm(page, baseURL);
  await page.goto(forms.en);
  await ready(page, sample);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/letter-draft.js', async route => { await pending; await route.fallback(); });
  await page.reload({ waitUntil: 'commit' });
  const form = page.locator('#testimony-form');
  const name = form.locator('[name=display_name]');
  try {
    await expect(form).toHaveJSProperty('inert', true);
    await name.evaluate(field => field.focus());
    await expect(name).not.toBeFocused();
  } finally { release(); }
  await expect(form).toHaveJSProperty('inert', false);
  await page.waitForLoadState('load');
  await expect(form.locator('input:checked')).toHaveCount(0);
  await expect(form.locator('[name=story]')).toHaveValue(sample);
  await name.fill('New reader');
  await expect(name).toHaveValue('New reader');
  expect({ posts, leaked, errors }).toEqual({ posts: [], leaked: [], errors: [] });
});

for (const fault of ['older HTML', 'first load lost', 'editor unavailable']) {
  test('letter editor recovery with ' + fault, async ({ page, baseURL }) => {
    const { posts, errors, leaked } = await localForm(page, baseURL);
    const unavailable = fault === 'editor unavailable';
    const legacy = fault === 'older HTML';
    let attempts = 0;
    await page.route('**/letter-draft.js', route => {
      attempts++;
      return unavailable || (!legacy && attempts === 1) ? route.abort() : route.fallback();
    });
    if (legacy) {
      // A page already in a browser cache has no editor or embedded form catalog.
      for (const path of [registry.locales.en.home, forms.en]) {
        await page.route(new URL(path, baseURL).href, async route => {
          const response = await route.fetch();
          const body = (await response.text())
            .replace(/<script\b[^>]*src="\/letter-draft\.js"[^>]*><\/script>/, '')
            .replace(/<script\b[^>]*id="sc-letter-labels"[^>]*>[^<]*<\/script>/, '')
            .replace(/(<textarea\b[^>]*) readonly\b/, '$1')
            .replace(/(<form\b[^>]*) inert\b/, '$1')
            .replace(/(name="display_name"[^>]*)autocomplete="off"/, '$1autocomplete="nickname"');
          await route.fulfill({ response, body });
        });
      }
    }
    await page.goto(registry.locales.en.home);
    const home = page.locator('#home-letter-draft'), next = page.locator('#home-letter-form button[type=submit]');
    if (unavailable) {
      await expect.poll(() => attempts).toBe(2);
      await expect(home).not.toBeEditable();
      await expect(next).toBeDisabled();
      await page.evaluate(([key, text]) => sessionStorage.setItem(key, text), [draftKey, sample]);
      attempts = 0;
      await page.goto(forms.en);
    } else {
      await expect(home).toBeEditable();
      expect(attempts).toBe(legacy ? 1 : 2);
      await home.fill(sample);
      attempts = 0;
      await next.click();
      await expect(page).toHaveURL(new URL(forms.en, baseURL).href);
    }
    const story = page.locator('[name=story]');
    if (unavailable) {
      await expect.poll(() => attempts).toBe(2);
      await expect(story).not.toBeEditable();
      await expect(page.locator('#submit-testimony-btn')).toBeDisabled();
    } else {
      await expect(story).toBeEditable();
      await expect(story).toHaveValue(sample);
      await expect(page.locator('[name=display_name]')).toHaveAttribute('autocomplete', 'off');
      await ready(page, sample);
      await expect(page.locator('#submit-testimony-btn')).toBeEnabled();
    }
    expect(attempts).toBe(legacy ? 1 : 2);
    expect(await page.evaluate(key => sessionStorage.getItem(key), draftKey)).toBe(sample);
    expect({ posts, errors, leaked }).toEqual({ posts: [], errors: [], leaked: [] });
  });
}

test('a receipt clears the cached homepage even when the older editor needs a sent flag', async ({ page, baseURL }) => {
  const { posts, errors, leaked } = await localForm(page, baseURL, 'hcaptcha', [
    { status: 202, json: { accepted: true, reference: 'MIXED-TEST' } }
  ]);
  await page.goto(registry.locales.en.home);
  await page.locator('#home-letter-draft').fill(sample);
  await page.locator('#home-letter-form button[type=submit]').click();
  await expect(page).toHaveURL(new URL(forms.en, baseURL).href);
  await ready(page, sample + ' More.');
  await page.locator('#submit-testimony-btn').click();
  await expect(page.locator('#submit-status')).toContainText('MIXED-TEST');
  expect(await page.evaluate(() => sessionStorage.getItem('saint_charbel_letter_sent'))).toBe('1');
  await page.goBack();
  await expect(page.locator('#home-letter-draft')).toHaveValue('');
  expect(posts).toHaveLength(1);
  expect({ errors, leaked }).toEqual({ errors: [], leaked: [] });
});

for (const path of ['/feedback', '/ar/feedback', '/daily-prayer']) {
  test(path + ' fits Turnstile and keeps a completed check when the screen narrows', async ({ page, baseURL }) => {
    const { errors, posts } = await localForm(page, baseURL, 'turnstile');
    const box = page.locator('[data-challenge]');
    for (const width of [320, 1366]) {
      await page.setViewportSize({ width, height: 780 });
      await page.goto(path);
      await expect(box).toHaveCount(1);
      expect(await box.evaluate(el => {
        const widget = el.getBoundingClientRect();
        const host = el.closest('#turnstile-slot').getBoundingClientRect();
        return {
          width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
          fits: widget.left >= host.left && widget.right <= host.right,
          mode: window.verificationOptions.size
        };
      })).toEqual({ width, overflow: 0, fits: true, mode: width === 320 ? 'compact' : 'normal' });
    }
    await page.evaluate(() => {
      window.completedChallenge = window.verificationOptions;
      window.completedChallenge.callback('fixture');
    });
    await page.setViewportSize({ width: 320, height: 780 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      same: window.completedChallenge === window.verificationOptions
    }))).toEqual({ overflow: 0, same: true });
    await expect(box).toHaveCount(1);
    expect({ errors, posts }).toEqual({ errors: [], posts: [] });
  });
}

for (const provider of ['hcaptcha', 'turnstile']) {
  test(provider + ' fits a narrow letter form in both directions and keeps the site locale', async ({ page, baseURL }) => {
    const { errors } = await localForm(page, baseURL, provider);
    for (const [width, locale] of [[320, 'ar'], [390, 'en'], [1366, 'ar']]) {
      await page.setViewportSize({ width, height: 780 });
      await page.goto(forms[locale]);
      const box = page.locator('[data-challenge]');
      await expect(box).toBeVisible();
      const size = await box.evaluate(el => {
        const host = el.closest('#turnstile-slot').getBoundingClientRect();
        const widget = el.getBoundingClientRect();
        const options = window.verificationOptions;
        return { viewport: innerWidth, fits: widget.left >= host.left && widget.right <= host.right,
          mode: options.size, lang: options.language || options.hl };
      });
      expect(size).toEqual({ viewport: width, fits: true, mode: width < 400 ? 'compact' : 'normal',
        lang: locale });
    }
    await page.setViewportSize({ width: 375, height: 780 });
    await expect.poll(() => page.evaluate(() => window.verificationOptions.size)).toBe('compact');
    await expect(page.locator('[data-challenge]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test(provider + ' preserves completed verification when the form narrows', async ({ page, baseURL }) => {
    const { posts, errors } = await localForm(page, baseURL, provider);
    await page.setViewportSize({ width: 900, height: 780 });
    await page.goto(forms.en);
    await ready(page, sample);
    const submit = page.locator('#submit-testimony-btn');
    await expect(submit).toBeEnabled();
    await page.evaluate(() => { window.completedChallenge = window.verificationOptions; });
    await page.setViewportSize({ width: 320, height: 780 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => ({
      width: innerWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
      same: window.completedChallenge === window.verificationOptions
    }))).toEqual({ width: 320, overflow: 0, same: true });
    await expect(submit).toBeEnabled();
    await expect(page.locator('[data-challenge]')).toHaveCount(1);
    expect({ posts, errors }).toEqual({ posts: [], errors: [] });
  });
}
