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

  // The form's language and the language of a letter are separate choices.
  if (language) {
    const matched = Array.from(language.options).find(option => option.value === document.documentElement.lang);
    if (matched) matched.defaultSelected = true;
    language.required = true;
    form.elements.namedItem('display_name').autocomplete = 'off';
    for (const name of ['display_name', 'country']) form.elements.namedItem(name).dir = 'auto';
  }

  function restore() {
    edited = false;
    chosen = false;
    try {
      text.value = (sessionStorage.getItem(key) || '').slice(0, text.maxLength);
      if (language) {
        const value = sessionStorage.getItem(languageKey);
        chosen = Boolean(text.value && value && Array.from(language.options).some(o => o.value === value));
        if (chosen) language.value = value;
      }
    } catch { /* A fresh draft remains usable without storage. */ }
  }

  function save() {
    try {
      sessionStorage.setItem(key, text.value);
      if (text.value && chosen && language?.value) sessionStorage.setItem(languageKey, language.value);
      else if (language || !text.value) sessionStorage.removeItem(languageKey);
      return sessionStorage.getItem(key) === text.value;
    } catch { return false; }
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

  function clear() {
    chosen = false;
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

  form.letterDraft = { save, restore, clear, warn, get edited() { return edited; } };
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', remember);
  form.addEventListener('change', remember);
  // Old HTML allowed typing before the first script ran. Preserve that input
  // on initial navigation, never a browser-restored field on Back or reload.
  if (!source && text.value && performance.getEntriesByType('navigation')[0]?.type === 'navigate') edited = true;
  else restore();
  text.dir = 'auto';
  text.readOnly = false;
  if (language) language.disabled = false;
  form.inert = false;
})();
