(async function () {
  const form = document.getElementById('home-letter-form');
  if (!form) return;
  const draft = document.getElementById('home-letter-draft');
  const error = document.getElementById('home-letter-error');
  // A cached page can predate the editor script. Retry a failed first load once, too.
  if (!form.letterDraft) {
    draft.readOnly = true;
    try { await import('/letter-draft.js'); } catch { /* Keep Continue disabled. */ }
  }
  const editor = form.letterDraft;
  if (!editor) {
    error.textContent = document.querySelector('script[src="/letter-draft.js"]')?.dataset.storageError || '';
    error.hidden = false;
    return;
  }
  const grow = () => {
    draft.style.height = 'auto';
    draft.style.height = `${Math.max(draft.scrollHeight, 160)}px`;
  };
  form.addEventListener('sc-letter-restored', () => {
    error.hidden = true;
    grow();
  });
  form.querySelector('button[type=submit]').disabled = false;
  draft.addEventListener('input', grow);
  grow();
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (editor.save()) window.location.assign(form.action);
    else editor.warn();
  });
})();
