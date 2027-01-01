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
  windows.addEventListener('click', function (event) {
    var pressed = event.target.closest('summary'), card = pressed && pressed.parentElement;
    if (!card || card.open) return;
    var before = pressed.getBoundingClientRect().top;
    windows.querySelectorAll('details[open]').forEach(function (other) { other.open = false; });
    scrollBy({ top: pressed.getBoundingClientRect().top - before, behavior: 'instant' });
    card.addEventListener('toggle', function () {
      if (!card.open) return;
      var calm = document.documentElement.hasAttribute('data-sc-still') || matchMedia('(prefers-reduced-motion:reduce)').matches;
      var hidden = card.lastElementChild.getBoundingClientRect().bottom + 24 - innerHeight;
      var room = pressed.getBoundingClientRect().top - 96; // The window itself stays in view, below the bar of the menu.
      if (hidden > 0 && room > 0) scrollBy({ top: Math.min(hidden, room), behavior: calm ? 'instant' : 'smooth' });
    }, { once: true });
  });
}());
