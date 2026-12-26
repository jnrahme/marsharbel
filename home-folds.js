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
}());
