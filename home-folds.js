/* The library of the homepage is folded. A link to something inside a fold opens the fold first.
   The words are in the page from the start; the browser itself opens a fold when a search finds words inside. */
(function () {
  function open(hash) {
    var target = null;
    try { target = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); } catch (error) { return; }
    if (!target) return;
    var closed = false;
    for (var fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) {
      if (!fold.open) { fold.open = true; closed = true; }
    }
    if (closed) target.scrollIntoView();
  }
  open(location.hash);
  window.addEventListener('hashchange', function () { open(location.hash); });
  // The same link pressed twice changes no address, but the fold may have been closed again.
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href*="#"]');
    if (link && !event.defaultPrevented && link.pathname === location.pathname && link.hash) open(link.hash);
  });
  // The five windows of the library: one is open at a time. What closes above the pressed one must not move it, and its links come into view.
  var windows = document.querySelector('#library .doors-grid');
  if (!windows) return;
  var barOfMenu = 96;
  windows.addEventListener('click', function (event) {
    var pressed = event.target.closest('summary'), card = pressed && pressed.parentElement;
    if (!card || card.open) return;
    var before = pressed.getBoundingClientRect().top;
    windows.querySelectorAll('details[open]').forEach(function (other) { other.open = false; });
    scrollBy({ top: pressed.getBoundingClientRect().top - before, behavior: 'instant' });
    card.addEventListener('toggle', function () {
      if (!card.open) return;
      var calm = document.documentElement.hasAttribute('data-sc-still') || matchMedia('(prefers-reduced-motion:reduce)').matches;
      var links = card.querySelectorAll('.doors-links a[href]');
      var above = function (el) { return el.getBoundingClientRect().top - barOfMenu; };
      // In the row of five the links of the window before are still leaving while these come: what counts is where these will stand.
      var row = Math.max.apply(null, [].map.call(windows.querySelectorAll('summary'), function (other) {
        var box = other.getBoundingClientRect();
        return Math.abs(box.top - pressed.getBoundingClientRect().top) < 4 ? box.bottom : 0;
      }));
      var panel = pressed.nextElementSibling, leaving = panel.getBoundingClientRect().top - parseFloat(getComputedStyle(panel).marginTop) - row;
      var below = function (el) { return el.getBoundingClientRect().bottom - leaving + 24 - innerHeight; };
      // The whole window stays in view. Where it is too tall for that (large letters, a low screen), its name and the first three links do.
      var room = Math.max(above(pressed), Math.min(above(pressed.querySelector('h3')), below(links[Math.min(2, links.length - 1)])));
      var move = Math.min(room, below(card.lastElementChild));
      if (move > 0) scrollBy({ top: move, behavior: calm ? 'instant' : 'smooth' });
    }, { once: true });
  });
  // A wide window shows the wide picture. Its form depends on the size of the letters too, and the rule in the page knows only the screen.
  if (!window.ResizeObserver) return;
  var forms = new ResizeObserver(function (entries) {
    entries.forEach(function (entry) {
      var wide = entry.target.querySelector('source'), fits = entry.contentRect.width > entry.contentRect.height * 1.5;
      if (matchMedia(wide.media).matches !== fits) wide.media = fits ? 'all' : '(max-width:0px)';
    });
  });
  windows.querySelectorAll('source').forEach(function (wide) { forms.observe(wide.closest('.doors-view')); });
}());
