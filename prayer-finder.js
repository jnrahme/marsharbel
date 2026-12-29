// Prayer finder: filters the prayer-page cards on prayer-library by what the
// visitor types. Cards carry data-keywords; matching is case-insensitive
// substring over title + keywords. Search terms stay in the browser.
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
  // Only the interface strings are requested. The filter works offline too.
  fetch('/locales/' + lang + '/prayer-finder.json').then(function (response) {
    if (response.ok) return response.json();
  }).then(function (messages) {
    if (!messages || !['hint', 'clear', 'none', 'one', 'many'].every(function (key) {
      return typeof messages[key] === 'string' && messages[key].trim();
    })) return;
    copy = messages;
    input.placeholder = copy.hint;
    for (var item of index) {
      var keywords = copy.keywords && copy.keywords[item.el.dataset.search];
      if (typeof keywords === 'string') item.text += ' ' + keywords.toLowerCase();
    }
    // A visitor can start typing before the localized search terms arrive.
    if (input.value) input.dispatchEvent(new Event('input'));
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

  input.addEventListener('keydown', function (event) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var key = event.key.toLowerCase();
    if (key === 'escape' && input.value) {
      event.preventDefault();
      reset();
    } else if (key === 'enter' && input.value.trim()) {
      var first = Array.prototype.find.call(grid.querySelectorAll('h3 a[href]'), function (link) {
        return link.getClientRects().length;
      });
      if (first) {
        event.preventDefault();
        first.focus();
      }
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

  var index = cards.map(function (card) {
    return {
      el: card,
      text: (card.textContent + ' ' + (card.getAttribute('data-keywords') || '')).toLowerCase()
    };
  });
  input.addEventListener('input', function () {
    var q = input.value.trim().toLowerCase();
    var words = q.split(/\s+/).filter(Boolean);
    var shown = 0;
    index.forEach(function (item) {
      var hit = words.every(function (w) { return item.text.indexOf(w) !== -1; });
      item.el.style.display = hit ? '' : 'none';
      if (hit) shown++;
    });
    if (empty) empty.hidden = shown !== 0;
    announce(shown);
  });
})();
