/* What the angel prayers need at once: the moment for their scene, and the reader's place. Both are described in docs/angel-scene.md. */
(() => {
  const loaded = go => { if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); };

  // The scene is heavier than the first words and the first picture, and its start would hold both back on a slow phone. So it is asked for when the picture is on the screen.
  // Some browsers cannot tell when that is, and none does for a picture that fills the whole window: then a moment after everything has loaded.
  const first = document.querySelector('.angel-view')?.querySelector('img'), tells = window.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint');
  let asked = false; const scene = () => { if (!asked) document.head.append(Object.assign(document.createElement('script'), { src: '/angel-scene.js?v=20261230-4' })); asked = true; };
  if (tells) new PerformanceObserver((list, eye) => { if (list.getEntries().some(e => e.element === first)) { eye.disconnect(); scene(); } }).observe({ type: 'largest-contentful-paint', buffered: true });
  loaded(() => setTimeout(scene, tells ? 1500 : 300));

  // The same prayer stays before the reader, on a turned phone and on a page opened again.
  const words = [...document.querySelectorAll('[data-eye]')]; let place = null, wide = innerWidth, quiet = 0, own = false;
  const spot = () => { const mid = innerHeight / 2, i = words.findIndex(el => el.getBoundingClientRect().bottom > mid); if (i < 0 || scrollY < 40) return [0, 0]; const r = words[i].getBoundingClientRect(); return [i, Math.max(-.5, Math.min(1, (mid - r.top) / r.height))]; };
  const back = () => { if (own || !place || !(place[0] || place[1])) return; const now = spot(); if (now[0] === place[0] && Math.abs(now[1] - place[1]) < .1) return; const r = words[place[0]].getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height * place[1] - innerHeight / 2, behavior: 'instant' }); };
  addEventListener('scroll', () => { if (innerWidth === wide && performance.now() > quiet) place = spot(); }, { passive: true });
  addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; own = false; quiet = performance.now() + 700; setTimeout(back, 120); setTimeout(back, 600); }, { passive: true });
  for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { own = true; quiet = 0; }, { passive: true }); // Whoever moves on is not taken back.
  let paper = 0; addEventListener('beforeprint', () => { paper = scrollY; }); addEventListener('afterprint', () => { setTimeout(() => scrollTo({ top: paper, behavior: 'instant' }), 120); }); // The sheet is shorter than the page.
  addEventListener('pagehide', () => { try { history.replaceState({ ...history.state, angel: [...spot(), innerWidth] }, ''); } catch { /* the browser's own memory is enough */ } });
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward' && history.state?.angel) loaded(() => document.fonts.ready.then(() => setTimeout(() => { if (scrollY < 40 || history.state.angel[2] !== innerWidth) { place = history.state.angel; back(); } }, 120)));
})();
