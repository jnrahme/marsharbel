// Read Aloud: speaks the prayers of the page with the browser's built-in voices.
// One button (.read-aloud-btn) toggles speak/stop. No dependencies.
(function () {
  var btn = document.querySelector('.read-aloud-btn');
  if (!btn) return;
  if (!('speechSynthesis' in window)) { btn.hidden = true; return; }
  var label = btn.textContent.trim();
  var english = /^en\b/.test(document.documentElement.lang || 'en');
  var turn = 0; // Counts the readings: what an older one still reports is of no interest.
  var speaking = false;

  // The questions and answers, the links and the sources behind them are for the eye.
  function questions() {
    var known = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (node) {
      try {
        (function look(o) {
          if (!o || typeof o !== 'object') return;
          if (/^Question$/.test(o['@type']) && o.name) known.push(o.name.trim());
          Object.keys(o).forEach(function (k) { look(o[k]); });
        })(JSON.parse(node.textContent));
      } catch (e) { /* Data that cannot be read tells nothing. */ }
    });
    return known;
  }

  function words(el) { return el.innerText.replace(/\s+/g, ' ').trim(); }

  // Titles, paragraphs and lines, in order, up to the questions. No captions, buttons, labels or credits.
  function pieces() {
    var main = document.querySelector('main');
    if (!main) return [];
    var known = questions(), end = null;
    var OUT = ['figure', 'nav', 'button', 'form', 'table', 'aside', '[hidden]', '[aria-hidden="true"]', '.cta-row', '.share-bar', '.kicker', '.tag', '.sr-only', '.source-meta', '.enc-trail'].join();
    var TITLES = ['h1', 'h2', 'h3', 'h4'], TEXTS = ['p', 'li', 'blockquote'].join();
    main.querySelectorAll(TITLES.slice(1).concat('summary').join()).forEach(function (h) {
      if (!end && known.indexOf(h.textContent.trim()) !== -1) end = h.closest('section') || h;
    });
    var read = Array.prototype.filter.call(main.querySelectorAll(TITLES.concat(TEXTS).join()), function (el) {
      if (end && (end.contains(el) || end.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return false;
      if (el.closest(OUT) || el.querySelector(TEXTS) || !el.getClientRects().length || !words(el)) return false;
      // A line that is nothing but a link leads to a source or to another page.
      var link = el.localName === 'li' && el.querySelector('a');
      return !link || words(link) !== words(el);
    });
    // The title of a list of links has nothing left to announce.
    var rank = function (el) { return el ? TITLES.indexOf(el.localName) : 0; };
    for (var i = read.length - 1; i > 0; i--) {
      if (rank(read[i]) > 0 && rank(read[i + 1]) !== -1 && rank(read[i + 1]) <= rank(read[i])) read.splice(i, 1);
    }
    var out = [];
    read.forEach(function (el) {
      var text = words(el);
      // Some voices refuse a long text or stop in the middle of it: one or two sentences at a time.
      var part = '';
      var sentences = [];
      (text.match(/[^.!?؟。]+[.!?؟。]*["”»)]*\s*/g) || [text]).forEach(function (sentence) {
        if (sentence.length < 240) sentences.push(sentence);
        else sentences = sentences.concat(sentence.match(/[^,;:،؛]+[,;:،؛]*\s*/g) || [sentence]);
      });
      sentences.forEach(function (sentence) {
        if (part && (part + sentence).length > 220) { out.push(part.trim()); part = ''; }
        part += sentence;
      });
      if (part.trim()) out.push(part.trim());
    });
    return out;
  }

  function show(on) {
    speaking = on;
    // Where no words for "stop" are published, the name stays and a sign stands before it. The state itself is in aria-pressed.
    btn.textContent = !on ? label : english ? 'Stop Reading' : '\u25A0 ' + label;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function stop() {
    turn++;
    window.speechSynthesis.cancel();
    show(false);
  }

  btn.addEventListener('click', function () {
    if (speaking) { stop(); return; }
    var list = pieces(), mine = ++turn, at = 0;
    if (!list.length) return;
    window.speechSynthesis.cancel();
    show(true);
    (function next() {
      if (mine !== turn) return;
      if (at >= list.length) { show(false); return; }
      var utterance = new SpeechSynthesisUtterance(list[at++]);
      utterance.lang = document.documentElement.lang || 'en';
      utterance.rate = 0.95;
      utterance.onend = next;
      utterance.onerror = function () { if (mine === turn) stop(); };
      window.speechSynthesis.speak(utterance);
    })();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && speaking) stop();
  });
  window.addEventListener('pagehide', function () { if (speaking) stop(); });
})();
