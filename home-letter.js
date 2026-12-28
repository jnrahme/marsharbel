(async function () {
  const form = document.getElementById('home-letter-form');
  if (!form) return;
  const config = document.getElementById('sc-home-labels');
  const labels = config ? JSON.parse(config.textContent) : await fetch('/locales/en/home-copy.json').then(response => {
    if (!response.ok) throw new Error('HOME_CATALOG_UNAVAILABLE');
    return response.json();
  });
  const storageError = labels['home.runtime.letter.storageError'];
  if (typeof storageError !== 'string') throw new Error('HOME_LETTER_STORAGE_KEY_MISSING');
  const draft = document.getElementById('home-letter-draft');
  const error = document.getElementById('home-letter-error');
  const editor = form.letterDraft;
  if (!editor) {
    error.textContent = storageError;
    error.hidden = false;
    return;
  }
  const grow = () => {
    draft.style.height = 'auto';
    draft.style.height = `${Math.max(draft.scrollHeight, 160)}px`;
  };
  // On Back, an edit made in the next step is newer than the cached home.
  // Clearing a sent letter also clears every earlier view of the editor.
  const restore = () => {
    editor.restore();
    error.hidden = true;
    grow();
  };
  const comeBack = event => {
    const back = event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    if (!back) return;
    if (event.persisted || !editor.edited) restore();
    requestAnimationFrame(() => { if (!editor.edited) restore(); });
  };
  window.addEventListener('pageshow', event => { if (event.persisted) comeBack(event); });
  document.addEventListener('DOMContentLoaded', comeBack, { once: true });
  if (document.readyState !== 'loading') comeBack({ persisted: false });
  form.querySelector('button[type=submit]').disabled = false;
  const warn = () => {
    error.textContent = storageError;
    error.hidden = false;
    error.tabIndex = -1;
    error.focus();
  };
  draft.addEventListener('input', () => {
    grow();
    if (editor.saved || !draft.value) error.hidden = true;
  });
  document.addEventListener('sc-before-language-change', event => {
    if (draft.value && !editor.save()) { event.preventDefault(); warn(); }
  });
  grow();
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (editor.save()) window.location.assign(form.action);
    else warn();
  });
})();
