// Rank just the prayer cards with the site's search engine. The browser
// downloads a language index, never a visitor's search terms.
(function () {
  var input = document.getElementById('prayer-finder-q');
  var grid = document.getElementById('prayer-finder-grid');
  var empty = document.getElementById('prayer-finder-empty');
  if (!input || !grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.prayer-finder-card'));
  var field = input.parentNode;
  var label = field.querySelector('label[for="prayer-finder-q"]');
  if (label) {
    label.id = 'prayer-finder-label';
    field.setAttribute('role', 'search');
    field.setAttribute('aria-labelledby', label.id);
  }
  var query = document.createElement('div');
  query.className = 'prayer-query';
  field.insertBefore(query, input);
  query.appendChild(input);
  input.setAttribute('role', 'searchbox');
  input.setAttribute('enterkeyhint', 'search');

  var live = document.createElement('span');
  live.id = 'prayer-finder-count';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  field.appendChild(live);
  var lang = document.documentElement.lang;
  var format = new Intl.NumberFormat(lang);
  var count = cards.length;
  var copy, timer, clear;
  function renderCount() {
    var number = format.format(count);
    if (!copy) live.textContent = number;
    else if (count < 2) live.textContent = count ? copy.one : copy.none;
    else live.textContent = copy.many.replace('{n}', number);
  }
  function announce(n) {
    count = n;
    if (clear) clear.hidden = !input.value;
    clearTimeout(timer);
    timer = setTimeout(renderCount, 250);
  }
  function reset() {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus({ preventScroll: true });
  }
  renderCount();
  // Keep the original labels and a numeric count if the catalog is unavailable.
  fetch('/locales/' + lang + '/prayer-finder.json').then(function (response) {
    if (response.ok) return response.json();
  }).then(function (messages) {
    if (!messages || !['hint', 'clear', 'none', 'one', 'many'].every(function (key) {
      return typeof messages[key] === 'string' && messages[key].trim();
    })) return;
    copy = messages;
    input.placeholder = copy.hint;
    clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'prayer-finder-clear';
    clear.textContent = '×';
    clear.setAttribute('aria-label', copy.clear);
    clear.hidden = !input.value;
    clear.addEventListener('click', reset);
    query.appendChild(clear);
    renderCount();
  }).catch(function () { /* Keep the page's own hint and a numeric count. */ });

  function focusFirst() {
    var first = Array.prototype.find.call(grid.querySelectorAll('h3 a[href]'), function (link) {
      return link.getClientRects().length;
    });
    if (first) first.focus();
  }
  var focusWhenReady = false;
  input.addEventListener('blur', function () { focusWhenReady = false; });
  input.addEventListener('keydown', function (event) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var key = event.key.toLowerCase();
    if (key === 'escape' && input.value) {
      event.preventDefault();
      reset();
    } else if (key === 'enter' && input.value.trim()) {
      event.preventDefault();
      // Ranking can change when the index arrives. Avoid focusing a card
      // about to move, or taking focus back after the user has moved on.
      if (loading) focusWhenReady = true;
      else focusFirst();
    }
  });

  // Give each link its existing short answer and let native fragment links
  // transfer focus to the corresponding prayer without adding extra tab stops.
  cards.forEach(function (card, i) {
    var link = card.querySelector('h3 a[href]');
    var answer = card.querySelector('p');
    if (!link || !answer) return;
    if (!answer.id) answer.id = 'prayer-summary-' + i;
    link.setAttribute('aria-describedby', answer.id);
  });
  document.querySelectorAll('.cta-row.finder a[href^="#"]').forEach(function (link) {
    var target = document.getElementById(link.hash.slice(1));
    if (target && target.classList.contains('prayer-card')) target.tabIndex = -1;
  });
  // History navigation may restore a field value without firing an input event.
  window.addEventListener('pageshow', function () {
    if (input.value || count !== cards.length) input.dispatchEvent(new Event('input'));
  });

  var prepared, requested = false, loading = false, deferredResults = false;
  var rows = cards.map(function (card) {
    var link = card.querySelector('h3 a[href]');
    var summary = card.querySelector('p');
    return [link.pathname, link.textContent, summary ? summary.textContent : '',
      card.getAttribute('data-keywords') || '', '', 0.5];
  });

  // translate.js already loads search-core.js. Work with the cards alone
  // until it is ready, or if the full index is unavailable offline.
  function prepare() {
    if (requested) return;
    requested = loading = true;
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 4000);
    fetch('/search-index/' + lang + '.json', { signal: controller.signal })
      .then(function (response) { return response.ok ? response.json() : []; })
      .then(function (pages) {
        var bodies = new Map();
        pages.forEach(function (page) {
          if (Array.isArray(page)) bodies.set(page[0], page[3] + ' ' + page[4]);
        });
        rows.forEach(function (row) { row[4] = bodies.get(row[0]) || ''; });
        prepared = null;
      }).catch(function () { /* The cards still have their summaries and keywords. */ })
      .then(function () {
        clearTimeout(timeout);
        loading = false;
        // Reordering the active link would throw focus onto the body.
        deferredResults = Boolean(input.value.trim()) && grid.contains(document.activeElement);
        if (input.value.trim() && !deferredResults) show();
        if (focusWhenReady && document.activeElement === input) focusFirst();
        focusWhenReady = false;
      });
  }
  function matches(q) {
    if (!q) return cards;
    // Very short words are normally ignored by the engine. A number can
    // itself be one of the card's keywords, including an Arabic numeral.
    var digits = q.replace(/[٠-٩۰-۹]/g, function (c) { return String(c.charCodeAt(0) & 15); });
    if (/^\d+$/.test(digits)) {
      var numbered = cards.filter(function (card, i) {
        return rows[i][3].split(/\s+/).some(function (key) {
          return key.replace(/(st|nd|rd|th)$/, '') === digits;
        });
      });
      if (numbered.length) return numbered;
    }
    var core = window.SCSearchCore;
    if (core) {
      if (!prepared) prepared = core.prepare(rows);
      var hits = core.search(prepared, q, cards.length);
      // Keep related prayers, but drop passing mentions far below the best match.
      return hits.filter(function (hit) { return hit.score > hits[0].score * 0.12; })
        .map(function (hit) { return cards[prepared.indexOf(hit.doc)]; });
    }
    var words = q.toLowerCase().split(/\s+/).filter(function (word) { return word.length > 2; });
    return cards.filter(function (card, i) {
      var text = rows[i].slice(1, 4).join(' ').toLowerCase();
      return words.some(function (word) { return text.indexOf(word) !== -1; });
    });
  }
  document.addEventListener('focusin', function (event) {
    if (deferredResults && !grid.contains(event.target)) show();
  });
  function show() {
    deferredResults = false;
    var q = input.value.trim();
    var found = matches(q);
    if (!found.length && (loading || !/\S{3}/.test(q))) found = cards;
    cards.forEach(function (card) { card.style.display = found.includes(card) ? '' : 'none'; });
    // Move just the out-of-order cards. Clearing restores the original order.
    found.forEach(function (card, i) {
      if (grid.children[i] !== card) grid.insertBefore(card, grid.children[i]);
    });
    if (empty) empty.hidden = found.length !== 0;
    announce(found.length);
  }
  input.addEventListener('focus', prepare);
  input.addEventListener('input', function () {
    focusWhenReady = false;
    if (input.value.trim()) prepare();
    show();
  });
})();
