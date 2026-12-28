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
  draft.addEventListener('input', grow);
  grow();
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (editor.save()) window.location.assign(form.action);
    else editor.warn();
  });
})();
