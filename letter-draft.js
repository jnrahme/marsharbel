// Both editors must show the current draft before they accept typing. This
// script runs before the submission service or the rest of the homepage.
(function () {
  const form = document.getElementById('testimony-form') || document.getElementById('home-letter-form');
  if (!form || form.letterDraft) return;
  const text = form.querySelector('textarea');
  const language = form.elements.namedItem('language');
  const key = 'saint_charbel_letter_draft';
  const languageKey = key + '_language';
  const feedback = document.getElementById(language ? 'submit-status' : 'home-letter-error');
  const source = document.querySelector('script[src="/letter-draft.js"]');
  let warning = source?.dataset.storageError;
  form.autocomplete = 'off';
  text.autocomplete = 'off';
  let chosen = false;
  let edited = false;
  let failedAt = null;

  // The form's language and the language of a letter are separate choices.
  if (language) {
    const matched = Array.from(language.options).find(option => option.value === document.documentElement.lang);
    if (matched) matched.defaultSelected = true;
    language.required = true;
    form.elements.namedItem('display_name').autocomplete = 'off';
    for (const name of ['display_name', 'country']) form.elements.namedItem(name).dir = 'auto';
    // A cached document can outlive the request, or even the submission client.
    window.addEventListener('pagehide', event => {
      if (!event.persisted) return;
      for (const name of ['display_name', 'country', 'event_date', 'website']) form.elements.namedItem(name).value = '';
      for (const box of form.querySelectorAll('input[type=checkbox]')) box.checked = false;
    });
  }

  function snapshot() {
    try { return { text: sessionStorage.getItem(key), language: sessionStorage.getItem(languageKey) }; }
    catch { return null; }
  }

  function sameDraft(a, b) {
    return a && b && a.text === b.text && a.language === b.language;
  }

  function restore(fallback) {
    edited = false;
    chosen = false;
    // Storage can still read the previous value after a quota error. Keep
    // edits in the cached document until the tab actually has a new draft.
    const current = snapshot();
    if (failedAt && current && !sameDraft(current, failedAt)) {
      // A receipt can remove the saved predecessor while a different letter
      // exists only in this document. Never put the sent text back.
      const unsaved = fallback?.text && fallback.text !== failedAt.text;
      failedAt = current.text === null && unsaved ? current : null;
    }
    const draft = current && !failedAt ? current : fallback;
    if (!draft) return;
    text.value = (draft.text || '').slice(0, text.maxLength);
    if (language) {
      chosen = Boolean(text.value && draft.language && Array.from(language.options).some(o => o.value === draft.language));
      if (chosen) language.value = draft.language;
    }
  }

  function save() {
    try {
      sessionStorage.setItem(key, text.value);
      if (text.value && chosen && language?.value) sessionStorage.setItem(languageKey, language.value);
      else if (language || !text.value) sessionStorage.removeItem(languageKey);
      if (sessionStorage.getItem(key) === text.value) {
        failedAt = null;
        return true;
      }
    } catch { /* Keep unsaved edits in this document. */ }
    failedAt = snapshot();
    return false;
  }

  function remember(event) {
    edited = true;
    if (event.target === language) chosen = Boolean(language.value);
    if (event.target !== text && event.target !== language) return;
    const saved = save();
    if ((!text.value || saved) && feedback.textContent === warning) {
      feedback.textContent = '';
      if (!language) feedback.hidden = true;
    }
  }

  function clear(sent) {
    chosen = false;
    failedAt = null;
    // The homepage can save a different letter before the receipt arrives.
    const current = snapshot();
    if (!current) return;
    if (!sameDraft(current, sent)) {
      restore();
      return;
    }
    try {
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(languageKey);
      // A cached homepage from before the shared editor expects this signal.
      sessionStorage.setItem('saint_charbel_letter_sent', '1');
    } catch { /* Nothing was kept when storage was denied. */ }
  }

  async function warn() {
    // A pre-update page has the original warning in its homepage catalog only.
    if (!warning) {
      try {
        const copy = document.getElementById('sc-home-labels');
        const lang = encodeURIComponent(document.documentElement.lang);
        const labels = copy ? JSON.parse(copy.textContent) : await fetch('/locales/' + lang + '/home-copy.json').then(r => r.json());
        warning = labels['home.runtime.letter.storageError'];
      } catch { return; }
      if (!warning || !text.value || form.inert) return;
    }
    feedback.lang = document.documentElement.lang;
    feedback.dir = document.documentElement.dir || 'ltr';
    feedback.textContent = warning;
    feedback.hidden = false;
    feedback.tabIndex = -1;
    feedback.focus();
  }

  // A draft can be edited while other scripts are still loading. Protect
  // both the enhanced selector and ordinary language links from the start.
  function protect(event) {
    if (!form.inert && (!text.value || save())) return false;
    event.preventDefault();
    if (!form.inert) warn();
    return true;
  }
  document.addEventListener('sc-before-language-change', protect);
  document.addEventListener('change', event => {
    const select = event.target;
    const current = document.documentElement.lang;
    if (select.id !== 'sc-language-select' || select.value === current) return;
    if (protect(event)) {
      select.value = current;
      event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('.footer-locales a[hreflang], [data-locale-fallback] a[hreflang], a[data-language-switch]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    if (protect(event)) event.stopImmediatePropagation();
  }, true);

  form.letterDraft = { save, snapshot, clear, warn };
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', remember);
  form.addEventListener('change', remember);
  // Old HTML allowed typing before the first script ran. Preserve that input
  // on initial navigation, never a browser-restored field on Back or reload.
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  if (!source && text.value && navigation === 'navigate') edited = true;
  else restore();
  text.dir = 'auto';
  text.readOnly = false;
  if (language) language.disabled = false;
  form.inert = false;

  // Reconcile history here even if the form client or homepage script fails.
  // A fresh document must never trust a browser-filled copy. Only a cached
  // document can retain a local edit that storage could not accept.
  function restoreHistory(persisted) {
    const refresh = () => {
      const fallback = persisted && { text: text.value, language: language?.value };
      form.reset();
      restore(fallback);
      form.dispatchEvent(new Event('sc-letter-restored'));
    };
    if (persisted || !edited) refresh();
    requestAnimationFrame(() => { if (!edited) refresh(); });
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted) restoreHistory(true);
  });
  if (navigation === 'back_forward' || navigation === 'reload') {
    const check = () => restoreHistory(false);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check, { once: true });
    else check();
  }
})();
