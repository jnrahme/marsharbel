// Both editors must show the current draft before they accept typing. This
// script runs before the submission service or the rest of the homepage.
(function () {
  'use strict';
  const form = document.getElementById('testimony-form') || document.getElementById('home-letter-form');
  if (!form || form.letterDraft) return;
  const text = form.querySelector('textarea');
  const language = form.elements.namedItem('language');
  const key = 'saint_charbel_letter_draft';
  const languageKey = key + '_language';
  let chosen = false;
  let edited = false;
  let saved = false;

  // The form's language and the language of a letter are separate choices.
  if (language) {
    const matched = Array.from(language.options).find(option => option.value === document.documentElement.lang);
    if (matched) matched.defaultSelected = true;
    language.required = true;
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
    if (event.target === text || event.target === language) saved = save();
  }

  function clear() {
    chosen = false;
    try {
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(languageKey);
    } catch { /* Nothing was kept when storage was denied. */ }
  }

  form.letterDraft = { save, restore, clear, get edited() { return edited; }, get saved() { return saved; } };
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', remember);
  form.addEventListener('change', remember);
  restore();
  text.dir = 'auto';
  text.readOnly = false;
  if (language) language.disabled = false;
})();
