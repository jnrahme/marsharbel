/* Shelf live search over the cards (storybook shelf and saints page). The page works without this script. */
(function () {
  var tools = document.querySelector('[data-shelf-tools]');
  var input = document.getElementById('shelf-q');
  var count = document.getElementById('shelf-count');
  var empty = document.getElementById('shelf-empty');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.shelf-section'));
  var jump = document.querySelector('.shelf-jump');
  if (!tools || !input || !count || !sections.length) return;

  var cards = [];
  sections.forEach(function (section) {
    Array.prototype.forEach.call(section.querySelectorAll('.promo-card'), function (card) {
      var text = (card.getAttribute('data-keywords') || '') + ' ' + card.textContent;
      cards.push({ card: card, section: section, text: fold(text) });
    });
    Array.prototype.forEach.call(section.querySelectorAll('.shelf-card'), function (card) {
      cards.push({ card: card, section: section, text: fold((card.getAttribute('data-keywords') || '') + ' ' + card.textContent) });
    });
  });

  function fold(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').replace(/[^\p{L}\p{N}\p{M} ]+/gu, ' ').replace(/\s+/g, ' ');
  }

  var L = tools.dataset;
  function plural(n) { return n + ' ' + (n === 1 ? L.one : L.many); }

  // The five words beside the field are English. A translated page keeps its own sentence about the whole shelf and
  // counts with the words of the site search.
  var lang = document.documentElement.lang, whole = count.textContent, words = null;
  if (lang !== 'en') {
    input.removeAttribute('placeholder');
    fetch('/search-index/labels.json').then(function (r) { return r.json(); }).then(function (all) { words = all[lang]; if (input.value) apply(); }).catch(function () {});
  }
  function found(n, searching) {
    if (lang === 'en') return searching ? (n ? plural(n) + ' ' + L.match : L.none) : plural(n);
    if (!searching) return whole;
    if (!words) return String(n);
    return n ? (n === 1 ? words.one : words.many.replace('{n}', n)) : words.none.replace('{q}', input.value.trim());
  }

  function apply() {
    var terms = fold(input.value).trim().split(' ').filter(Boolean);
    var shown = 0;
    var perSection = new Map();
    cards.forEach(function (c) {
      var ok = terms.every(function (t) { return c.text.indexOf(t) !== -1; });
      c.card.hidden = !ok;
      if (ok) { shown++; perSection.set(c.section, (perSection.get(c.section) || 0) + 1); }
    });
    sections.forEach(function (s) { s.hidden = !perSection.get(s); });
    if (jump) {
      Array.prototype.forEach.call(jump.querySelectorAll('a'), function (a) {
        var s = document.getElementById(a.getAttribute('href').slice(1));
        var n = perSection.get(s) || 0;
        var badge = a.querySelector('.shelf-n');
        if (badge) badge.textContent = n;
        a.classList.toggle('is-empty', n === 0);
      });
    }
    empty.hidden = shown !== 0;
    count.textContent = found(terms.length ? shown : cards.length, terms.length > 0);
  }

  tools.hidden = false;
  input.addEventListener('input', apply);
  input.addEventListener('keydown', function (e) { if (e.which === 27 && input.value) { input.value = ''; apply(); } });
  var clear = document.querySelector('[data-shelf-clear]');
  if (clear) clear.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });
  var q = new URLSearchParams(location.search).get('q');
  if (q) { input.value = q; apply(); }
})();

// Veronica card locale routing on the English shelf only. Locale shelves already
// list the twin. A ?lang=<locale> hint (set by a reader return that still lands
// on English /stories) routes the Veronica card; anything unrecognized keeps EN.
(function () {
  if (!/^\/stories\/?$/.test(location.pathname)) return;
  const VERONICA_TWIN_LOCALES = { ar: 'ar', fr: 'fr', es: 'es', pt: 'pt', it: 'it', de: 'de', pl: 'pl', ru: 'ru', hi: 'hi', th: 'th', 'zh-hans': 'zh-Hans' };
  const lang = (new URLSearchParams(location.search).get('lang') || '').toLowerCase();
  const route = VERONICA_TWIN_LOCALES[lang];
  if (!route) return;
  const card = document.querySelector('article[data-keywords^="veronica giuliani"] .promo-link');
  if (card) card.href = '/' + route + '/veronica-giuliani-story';
})();

// Who comes back from a story finds its book again, in the middle of its row, before the shelf comes to life. The button of
// a story is a plain link: the browser knows only the way it came, and forgets the place of a row that was swiped.
(function () {
  if (!document.querySelector('.is-story-shelf')) return;
  var links = document.querySelectorAll('.shelf-section>.promo-grid .promo-link');
  var way = (performance.getEntriesByType('navigation')[0] || {}).type, from;
  if (way === 'back_forward') from = (history.state || {}).book;
  else if (way === 'navigate' && !location.hash && document.referrer.indexOf(location.origin + '/') === 0) from = new URL(document.referrer).pathname;
  Array.prototype.forEach.call(links, function (link) {
    link.addEventListener('click', function () { history.replaceState(Object.assign({}, history.state, { book: link.pathname }), ''); });
    if (link.pathname === from) link.closest('.promo-card').scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  });
})();
