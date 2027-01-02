/* The doors of the homepage. Their pictures are in the page, and the page is complete with them. What moves behind them (ways-scene.js and its
   pictures) is asked for when the page has loaded, somebody begins to move, and a door is no more than a window away. Who only looks at the
   opening loads nothing of it, unless a door already stands in his window. Not with less motion, Save-Data, a very slow line or colours of
   the reader's own. docs/home-doors.md */
(() => {
  const doors = document.querySelectorAll('[data-way]'); if (!doors.length || !window.WebGL2RenderingContext || !window.IntersectionObserver) return;
  const plain = matchMedia('(forced-colors:active)'), net = navigator.connection;
  let near = false, stands = false, calm; // Whether the movement was stopped on another page is known only when translate.js has run.
  function look() {
    if (!near || calm.matches || plain.matches || net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || ''))) return;
    near = false; eye.disconnect(); calm.removeEventListener('change', look); const script = document.createElement('script'); script.src = '/ways-scene.js'; document.head.append(script);
  }
  const eye = new IntersectionObserver(all => { near = all.some(x => x.isIntersecting) || near && all.length < doors.length; look(); }, { rootMargin: '100% 0px' });
  function begin() { if (stands) return; stands = true; calm = window.scMotion?.('read') || matchMedia('(prefers-reduced-motion:reduce)'); doors.forEach(door => eye.observe(door)); calm.addEventListener('change', look); }
  function loaded() { ['scroll', 'pointerdown', 'keydown'].forEach(what => addEventListener(what, begin, { once: true, passive: true })); setTimeout(() => { if (doors[0].getBoundingClientRect().top < innerHeight * .9) begin(); }, 2000); if (scrollY > 0) begin(); }
  if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded, { once: true });
})();
