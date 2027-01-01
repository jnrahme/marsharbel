/* The way under the finger, the moment for the scene, the reader's place: docs/angel-scene.md. */
(() => {
  const main = document.querySelector('.angel'), view = main?.querySelector('.angel-view'), first = view?.querySelector('img'); if (!first) return;
  const open = main.querySelector('.angel-open'), skip = open.querySelector('[href="#prayers"]'), words = [...main.querySelectorAll('[data-eye]')], { min, max, exp, abs } = Math, clamp = v => max(0, min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const loaded = go => { if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); };
  const jump = y => { if (abs(y - scrollY) > .5) scrollTo({ top: y, behavior: 'instant' }); dispatchEvent(new Event('vg-go')); }; // The menu learns: this was us.

  /* The way from the Earth (0) to his foot (1): a tall stretch of the page, with the picture held behind it. The place depends on the scroll alone. The numbers: see there. */
  const PATH = [
    [0, .43, 0, 1.02, -5.6, 90, .002, .002, 0, 0], [.05, .41, -.05, 1, -5.3, 90, .0025, .006, 0, 0], [.09, .375, -.17, .97, -5, 90, .003, .016, .8, 0], [.155, .30, -.75, .94, -4.5, 90, .004, .055, .9, .15], [.22, .22, -1.75, .89, -3.75, 90, .005, .11, .95, .3],
    [.27, .145, -2.8, .81, -2.95, 90, .006, .17, .95, .45], [.33, .06, -3.7, .735, -2.05, 90, .008, .20, .9, .55], [.37, -.02, -4.2, .69, -1.5, 90, .018, .185, .85, .6], [.42, -.13, -4.6, .65, -.95, 90, .07, .14, .8, .7], [.48, -.35, -5, .61, -.35, 90, .17, .075, .7, .8], [.54, -.6, -5.4, .56, .55, 88, .22, .045, .7, .9], [.60, -.8, -6, .54, 1.75, 61, .17, .04, .7, .9],
    [.66, -.8, -6, .56, 3, 29, .13, .05, .7, .9], [.70, -.8, -6, .59, 3.7, 14, .13, .08, .6, .8], [.745, -.8, -6, .64, 4.3, 4, .17, .14, .5, .7], [.79, -.8, -6, .71, 4.8, 0, .24, .22, .4, .6], [.84, -.8, -6, .79, 5.3, 0, .3, .3, .3, .4], [.90, -.8, -6, .86, 5.7, 0, .3, .3, .2, .2], [1, -.8, -6, .73, 5.3, 0, .3, .3, 0, 0]];
  const shape = matchMedia('(min-aspect-ratio:5/4)');
  const at = (p, end) => { // a curve through all these points
    if (shape.matches) p = min(p * 1.084, .9 + (p - .83) * .588); let i = 0; while (i < PATH.length - 2 && PATH[i + 1][0] <= p) i++; const [a, b, c, d] = [-1, 0, 1, 2].map(k => PATH[max(0, min(PATH.length - 1, i + k))]), h = c[0] - b[0], t = clamp((p - b[0]) / h);
    if (end) PATH.at(-1)[3] = end;
    return b.map((v, k) => { const m = (c[k] - a[k]) / (c[0] - a[0]) * h, n = (d[k] - v) / (d[0] - b[0]) * h; return (2 * t ** 3 - 3 * t * t + 1) * v + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * n; });
  };
  const rtl = document.documentElement.dir === 'rtl' ? -1 : 1;
  let far = 0, late = 0, left = 1, stays = false, gone = false; // its length; how much later large letters leave; where Stop was pressed, else his foot; the still picture is asked for; it does not come
  const whole = () => { // Each picture has a box of its own as soon as it is there: so nothing shifts.
    const s = first.style, was = view.classList.contains('is-whole'), is = first.complete && first.naturalWidth ? /angel-whole-/.test(first.currentSrc) : was; if (is !== was) { s.display = 'none'; first.offsetTop; view.classList.toggle('is-whole', is); s.display = ''; }
    if (is || gone) s.opacity = ''; return is;
  };
  const way = view.way = {
    at, get place() { return far ? clamp(scrollY / far) : 1; },
    earth(p) { const [, y, k] = at(p), s = shape.matches, t = smooth(p / .19); return [s ? .62 + .04 * t : .5, s ? y + .07 * (1 - t) : y, exp(k)]; },
    still(on = true) { on = on && !gone; if (on !== stays) view.querySelectorAll('[data-whole]').forEach(s => { [s.media, s.dataset.whole] = [s.dataset.whole, s.media]; }); stays = on; whole(); },
    // What stands before the reader stays there; Play leads back to where Stop was pressed, else to his foot. If the system closed the way first, the last place counts.
    open(on) { if (on === !!far) return; const was = far, s = main.style, y = on || !place || parseFloat(getComputedStyle(open).marginBlockEnd) ? scrollY : place[0] < 0 ? place[1] * was : was + place[2], p = clamp(y / was); if (!on && y < was) { s.display = 'none'; main.offsetTop; } main.classList.toggle('is-way', on); size(); walk(); s.display = ''; if (!on) left = y < was ? p : 1; jump(!on ? max(0, y - was) : y > 2 ? y + far : left * far); walk(); },
    walk: () => walk()
  };
  const rest = () => { if (far && skip && !main.classList.contains('is-there')) late = max(0, min(2.2, (skip.getBoundingClientRect().bottom + scrollY + 16) / innerHeight - 1)); };
  const size = () => { far = main.classList.contains('is-way') && parseFloat(getComputedStyle(open).marginBlockEnd) || 0; };
  const walk = () => {
    const p = way.place, there = p > .5; main.classList.toggle('is-there', there); rest(); // In the second half the title waits under his foot. It changes its place out of sight.
    const seen = there ? 1 : 1 - smooth((p * 5.5 - late - .06) / .3); open.style.opacity = seen === 1 ? '' : seen; open.style.pointerEvents = seen < .4 ? 'none' : '';
    if (far && view.classList.contains('is-live')) return; // Until the scene is there, the picture follows the finger, and at the prayers he stands still.
    if (far) way.still(p > .97);
    const s = first.style, he = whole(), moves = far && p && !he, [x, y, k] = way.earth(min(p, .17)), [a, b] = way.earth(0); if (far) s.opacity = he && p <= .97 ? 0 : '';
    s.transformOrigin = moves ? '0 0' : ''; s.translate = moves ? `${(x - a) * rtl * view.clientWidth}px ${(y - b) * view.clientHeight}px` : ''; s.scale = moves ? k : '';
  };
  first.addEventListener('load', () => { whole(); if (view.classList.contains('is-live')) first.style.opacity = 0; walk(); }); first.addEventListener('error', () => { if (stays) { gone = true; way.still(); } }); // Then the Earth stays.
  size(); if (!far) { main.classList.remove('is-way'); way.still(); } walk();
  addEventListener('scroll', () => { if (!far && scrollY > 2) left = 1; walk(); }, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(walk).observe(open.firstElementChild); // Letters that come late or grow.

  // The scene is asked for when the first picture is on the screen, or a moment after loading.
  const tells = window.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint');
  let asked = false; const scene = () => { if (!asked) document.head.append(Object.assign(document.createElement('script'), { src: '/angel-scene.js?v=20261231-1', onerror() { way.still(); way.open(false); } })); asked = true; };
  if (tells) new PerformanceObserver((list, eye) => { if (list.getEntries().some(e => e.element === first)) { eye.disconnect(); scene(); } }).observe({ type: 'largest-contentful-paint', buffered: true });
  loaded(() => setTimeout(scene, tells && way.place < .2 ? 1500 : 300));

  // The same place stays before the reader: on the way the same picture (-1), among the prayers the same line, or the same words where the page has another height.
  let place = null, wide = innerWidth, quiet = 0, own = false, held = false, again = /reload|back/.test(performance.getEntriesByType('navigation')[0]?.type), later = 0, tries = 0;
  const spot = () => { if (far && scrollY < far + 2) return [-1, min(1, scrollY / far)]; const mid = innerHeight / 2, i = words.findIndex(el => el.getBoundingClientRect().bottom > mid); if (i < 0) return [0, 0]; const r = words[i].getBoundingClientRect(); return [i, max(-.5, min(1, (mid - r.top) / r.height)), scrollY - far, main.offsetHeight]; };
  // Whoever leaves takes it along in the history of this tab; the browser's storage gets nothing. Shown again, the page forgets it.
  const keep = (angel, to) => history.replaceState({ ...history.state, angel }, '', to);
  const back = () => { if (own || !place) return; if (place[0] < 0) return jump(place[1] * far); if (place[3] === main.offsetHeight) return jump(far + place[2]); const now = spot(); if (now[0] === place[0] && abs(now[1] - place[1]) < .1) return; main.classList.add('is-there'); const r = words[place[0]].getBoundingClientRect(); jump(scrollY + r.top + r.height * place[1] - innerHeight / 2); };
  addEventListener('scroll', () => { if (held && !own && ++tries < 12) return back(); // Who goes on moving is the reader.
    if (innerWidth === wide && performance.now() > quiet) place = spot(); clearTimeout(later); later = setTimeout(() => { if (location.hash === '#prayers' && far && scrollY < 2) keep(null, location.pathname + location.search); }, 400); }, { passive: true });
  addEventListener('resize', () => { const was = far; if (was) size(); if (innerWidth === wide && far === was) return; wide = innerWidth; own = false; quiet = performance.now() + 700; back(); setTimeout(back, 120); setTimeout(back, 600); }, { passive: true });
  for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { own = true; quiet = 0; }, { passive: true }); // Whoever moves on, goes.
  addEventListener('click', e => { const to = again && e.target.closest('[href^="#"]')?.hash; if (to) { document.querySelector(to)?.scrollIntoView({ behavior: 'instant' }); own = false; held = true; place = spot(); } }); // Then its goal is the place that is held.
  let paper = 0; addEventListener('beforeprint', () => { paper = scrollY; }); addEventListener('afterprint', () => { setTimeout(() => jump(paper), 120); }); // The sheet is shorter than the page.
  addEventListener('pagehide', () => keep(spot())); addEventListener('pageshow', () => { if (history.state?.angel) keep(); });
  // Some browsers put a page back once more: the place is held until every letter is there.
  if (again) { place = history.state?.angel; held = !!place; back(); loaded(() => document.fonts.ready.then(() => setTimeout(() => { if (held) back(); held = again = false; }, 120))); }
})();
