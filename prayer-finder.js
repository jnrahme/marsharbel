// Prayer finder: shows the prayer-page cards on prayer-library that answer what the
// visitor types, the best one first. It asks the engine of the site search
// (search-core.js) about these cards only: their words, their data-keywords and the
// beginning of the page behind each card, from the search index of the language.
// Nothing that is typed leaves the browser, and nothing is stored.
(function () {
  var input = document.getElementById('prayer-finder-q');
  var grid = document.getElementById('prayer-finder-grid');
  var empty = document.getElementById('prayer-finder-empty');
  if (!input || !grid) return;
  // Screen-reader announcement of the result count. English only until native-reviewed translations exist.
  var msgs = {
    en: ['No prayer pages match.', '1 prayer page shown.', '{n} prayer pages shown.']
  };
  var set = msgs.en;
  var live = document.createElement('p');
  live.id = 'prayer-finder-count';
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0';
  grid.parentNode.insertBefore(live, grid);
  var timer;
  function announce(n) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      live.textContent = n === 0 ? set[0] : n === 1 ? set[1] : set[2].replace('{n}', n);
    }, 400);
  }
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.prayer-finder-card'));
  var prepared = null, wanted = null;
  function rows(bodies) {
    return cards.map(function (card) {
      var link = card.querySelector('a[href]'), text = card.querySelector('p');
      var path = link ? new URL(link.href, location.href).pathname : '';
      return [path, link ? link.textContent : '', text ? text.textContent : '', card.getAttribute('data-keywords') || '', bodies[path] || '', 0.5];
    });
  }
  function engine() {
    if (window.SCSearchCore) return Promise.resolve(window.SCSearchCore);
    return new Promise(function (done, failed) {
      var script = document.createElement('script');
      script.src = '/search-core.js';
      script.onload = function () { done(window.SCSearchCore); };
      script.onerror = failed;
      document.head.appendChild(script);
    });
  }
  // Loaded when somebody comes to the field, not with the page.
  function prepare() {
    if (wanted) return wanted;
    var lang = document.documentElement.lang || 'en';
    var texts = fetch('/search-index/' + lang + '.json', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    wanted = Promise.all([engine(), texts]).then(function (got) {
      var bodies = {};
      got[1].forEach(function (page) { bodies[page[0]] = page[3] + ' ' + page[4]; });
      prepared = got[0].prepare(rows(bodies));
    }).catch(function () { wanted = null; });
    return wanted;
  }
  // Without the engine: every card with one of the words, from the beginning of a word.
  function plain(q) {
    var words = q.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 2; });
    return cards.filter(function (card) {
      var text = ' ' + (card.textContent + ' ' + (card.getAttribute('data-keywords') || '')).toLowerCase().replace(/\s+/g, ' ');
      return words.some(function (w) { return text.indexOf(' ' + w) !== -1; });
    });
  }
  function answers(q) {
    if (!prepared) return plain(q);
    var hits = window.SCSearchCore.search(prepared, q, cards.length);
    // Cards that only mention a word far below the best answer would bury it.
    return hits.filter(function (hit) { return hit.score > hits[0].score * 0.12; }).map(function (hit) { return cards[prepared.indexOf(hit.doc)]; });
  }
  // One or two letters are the beginning of a word, and as long as the engine is on its way its answer is open:
  // nothing found is then no answer yet, and the cards stay.
  function show(waiting) {
    var q = input.value.trim();
    var found = q ? answers(q) : cards;
    if (!found.length && (waiting || !q.split(/\s+/).some(function (w) { return w.length > 2; }))) found = cards;
    cards.forEach(function (card) { card.style.display = found.indexOf(card) === -1 ? 'none' : ''; });
    found.concat(cards.filter(function (card) { return found.indexOf(card) === -1; })).forEach(function (card) { grid.appendChild(card); });
    if (empty) empty.hidden = found.length !== 0;
    announce(found.length);
  }
  input.addEventListener('focus', prepare);
  input.addEventListener('input', function () {
    show(!prepared);
    if (!prepared) prepare().then(function () { show(false); });
  });
  if (input.value.trim()) prepare().then(function () { show(false); }); // The browser puts the words back after a reload.
})();
