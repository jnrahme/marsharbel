// Ask once for each continuous time in prayer. Leaving and returning starts a
// new visit. A late answer belongs to the visit which asked for it.
(() => {
  const reader = document.querySelector('.read-aloud-btn');
  if (!navigator.wakeLock?.request || !window.IntersectionObserver) return;
  const texts = document.querySelectorAll([
    '.angel-verse', '.prayer-first', '[data-prayer-text]', '.monthly-prayer-text', '.prayer-sample-text',
    '#section-commonPrayer p', '#the-litany .story', '#main-content.prayer-page .practice p',
    'main .prayer-grid .prayer-card:not(#selection .prayer-card)',
    'main .story p > em:only-child'
  ].join());
  const standalone = (reader && !document.querySelector('.prayer-grid')) ||
    document.querySelector('link[hreflang="en"][href$="/saint-charbel-chaplet"]');
  const visible = new Set();
  let visit, away = false;
  async function release(lock) {
    try { await lock?.release(); } catch { /* The browser may already have released it. */ }
  }
  async function request(current) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (visit !== current || current.expired) return release(lock);
      current.lock = lock;
      lock.addEventListener('release', () => { current.lock = null; }, { once: true });
    } catch { /* Some browsers need a gesture. Try just once on the first touch. */ }
    current.waiting = false;
  }
  function sync() {
    const reading = reader?.getAttribute('aria-pressed') === 'true';
    const showing = visible.size && !document.documentElement.classList.contains('sc-menu-open');
    if (away || document.hidden || !(reading || showing)) {
      if (visit) {
        clearTimeout(visit.timer);
        release(visit.lock);
        visit = null;
      }
    } else if (!visit) {
      const current = visit = { waiting: true };
      current.timer = setTimeout(() => {
        current.expired = true;
        release(current.lock);
        current.lock = null;
      }, 600000);
      request(current);
    }
  }
  document.addEventListener('pointerup', () => {
    if (visit && !visit.expired && !visit.lock && !visit.waiting && !visit.retried) {
      visit.retried = visit.waiting = true;
      request(visit);
    }
  }, { passive: true });
  const eyes = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRect.height > 0) visible.add(e.target);
      else visible.delete(e.target);
    }
    sync();
  }, { threshold: .001 });
  for (const el of texts) {
    // A single italic word in a text about prayer is a citation or an explanation.
    if (el.matches('em') && (!standalone || el.parentElement.textContent.trim() !== el.textContent.trim())) continue;
    eyes.observe(el);
  }
  if (reader) new MutationObserver(sync).observe(reader, { attributes: true, attributeFilter: ['aria-pressed'] });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  addEventListener('pagehide', () => { away = true; sync(); });
  addEventListener('pageshow', () => { away = false; sync(); });
  sync();
})();
