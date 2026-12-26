/* Site search: header trigger and overlay. Loads search-core.js first (see translate.js). Every page, every locale. */
(function () {
  if (window.__scSearchInit || !window.SCSearchCore) return;
  window.__scSearchInit = true;
  var core = window.SCSearchCore;

  var htmlLang = document.documentElement.getAttribute('lang') || 'en';
  var loc = 'en';
  var T = null; // labels for this locale, loaded from search-index/labels.json before anything is shown
  var dir = document.documentElement.getAttribute('dir') || (loc === 'ar' ? 'rtl' : 'ltr');
  var INDEX_BASE = '/search-index/';

  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  function el(tag, cls, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  // Layout only: / can open search before search.css arrives, and a 404 never applies it.
  // Inserted before that link so the real sheet still wins when it loads.
  function ensureFallback() {
    var css = document.querySelector('link[data-scs-css]');
    if (getComputedStyle(root).position === 'fixed' || document.querySelector('style[data-scs-fallback]')) return;
    var style = document.createElement('style');
    style.setAttribute('data-scs-fallback', '');
    style.textContent = 'html.scs-lock{overflow:hidden}' +
      '.scs-root{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:max(4.5rem,9vh) 1rem 1rem;box-sizing:border-box;color:#f3ede3}' +
      '.scs-root[hidden]{display:none}' +
      '.scs-scrim{position:absolute;inset:0;background:rgba(14,12,10,.74)}' +
      '.scs-panel{position:relative;inline-size:min(44rem,100%);max-block-size:min(40rem,calc(100dvh - 5.5rem));display:flex;flex-direction:column;background:#1d1a17;overflow:hidden}' +
      '.scs-bar{display:flex;align-items:center;gap:.75rem;flex:none}' +
      '.scs-bar>svg,.scs-close svg,.scs-trigger svg{inline-size:1.25rem;block-size:1.25rem;flex:none}' +
      '.scs-input{flex:1;min-inline-size:0;font:500 1.2rem/1.3 sans-serif;background:transparent;border:0;color:inherit}' +
      '.scs-close{flex:none;inline-size:2.5rem;block-size:2.5rem}' +
      '.scs-body{overflow-y:auto;min-block-size:0;flex:1}' +
      '.scs-list{list-style:none;margin:0;padding:.2rem .5rem}' +
      '.scs-row{display:block;color:inherit;text-decoration:none;padding:.6rem;border-block-end:1px solid currentColor;overflow-wrap:anywhere}' +
      '.scs-row[aria-selected=true]{outline:2px solid currentColor;outline-offset:-3px}' +
      '.scs-title{font-weight:bold}' +
      '.scs-title,.scs-path,.scs-snip{display:block}' +
      '.scs-sr{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip:rect(0 0 0 0)}' +
      '.scs-trigger{display:inline-flex;align-items:center;justify-content:center;min-inline-size:2.4rem;block-size:2.4rem}' +
      '.scs-trigger .scs-trigger-label{display:none}' +
      '@media (max-width:640px){.scs-root{padding:0}.scs-panel{inline-size:100%;max-block-size:100dvh;block-size:100dvh}}';
    if (css && css.parentNode) {
      css.addEventListener('load', function () { style.remove(); }, { once: true });
      css.parentNode.insertBefore(style, css);
    }
    else (document.head || document.documentElement).appendChild(style);
  }
  function fmt(s, vars) { return s.replace(/\{(\w+)\}/g, function (_, k) { return vars[k]; }); }
  function shortTitle(t) { return String(t).split(/\s[|:\u2013\u2014-]\s/)[0]; }

  // ---------- index loading ----------
  var cache = {};
  function loadIndex(code) {
    if (cache[code]) return cache[code];
    cache[code] = fetch(INDEX_BASE + code + '.json', { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('index ' + r.status);
      return r.json();
    }).then(function (rows) { return core.prepare(rows); }).catch(function (e) { delete cache[code]; throw e; });
    return cache[code];
  }
  var indexLoc = 'en';
  function loadLabels() {
    return fetch(INDEX_BASE + 'labels.json', { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('labels ' + r.status);
      return r.json();
    }).then(function (all) {
      loc = all[htmlLang] ? htmlLang : (all[htmlLang.split('-')[0]] ? htmlLang.split('-')[0] : 'en');
      T = all[loc]; indexLoc = loc;
      if (pendingShortcut) {
        cancelShortcut();
        openSearch('');
      }
    });
  }

  // ---------- recent searches ----------
  var RK = 'sc-search-recent';
  function getRecent() { try { return JSON.parse(localStorage.getItem(RK) || '[]').slice(0, 5); } catch (e) { return []; } }
  function setRecent(list) { try { localStorage.setItem(RK, JSON.stringify(list.slice(0, 5))); } catch (e) { /* private mode */ } }
  function pushRecent(q) {
    q = q.trim(); if (q.length < 2) return;
    var list = getRecent().filter(function (x) { return x !== q; }); list.unshift(q); setRecent(list);
  }

  // ---------- overlay ----------
  var root, input, listEl, bodyEl, statusEl, srEl, trigger, panel;
  var open = false, results = [], active = -1, lastFocus = null, token = 0, built = false;

  function build() {
    if (built) return; built = true;
    root = el('div', 'scs-root', { hidden: '', lang: htmlLang, dir: dir });
    var scrim = el('div', 'scs-scrim');
    panel = el('div', 'scs-panel', { role: 'dialog', 'aria-modal': 'true', 'aria-label': T.open });
    var bar = el('div', 'scs-bar');
    bar.insertAdjacentHTML('beforeend', ICON_SEARCH);
    input = el('input', 'scs-input', {
      type: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'scs-list', 'aria-autocomplete': 'list',
      autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search',
      placeholder: T.ph, 'aria-label': T.open, name: 'q'
    });
    var closeBtn = el('button', 'scs-close', { type: 'button', 'aria-label': T.close });
    closeBtn.innerHTML = ICON_CLOSE;
    bar.appendChild(input); bar.appendChild(closeBtn);
    bodyEl = el('div', 'scs-body');
    statusEl = el('p', 'scs-status', { 'aria-hidden': 'true' });
    srEl = el('p', 'scs-sr', { role: 'status', 'aria-live': 'polite' });
    listEl = el('ul', 'scs-list', { id: 'scs-list', role: 'listbox', 'aria-label': T.open });
    bodyEl.appendChild(statusEl); bodyEl.appendChild(listEl);
    panel.appendChild(bar); panel.appendChild(bodyEl); panel.appendChild(srEl);
    root.appendChild(scrim); root.appendChild(panel);
    document.body.appendChild(root);

    scrim.addEventListener('click', close);
    closeBtn.addEventListener('click', close);
    input.addEventListener('input', run);
    input.addEventListener('keydown', onKey);
    root.addEventListener('keydown', function (e) {
      if (e.keyCode === 27) { e.preventDefault(); close(); return; }
      if (e.keyCode === 9) {
        // Recompute after each render: empty-state links and recent-search
        // buttons are tabbable; combobox options keep tabindex=-1/arrow keys.
        var f = Array.prototype.filter.call(panel.querySelectorAll('a[href],button,input,select,textarea,[tabindex]'), function (node) {
          var style = window.getComputedStyle(node);
          return node.tabIndex >= 0 && !node.matches(':disabled') && !node.closest('[hidden],[inert]') &&
            node.getClientRects().length > 0 && style.visibility !== 'hidden' && style.visibility !== 'collapse';
        });
        var i = f.indexOf(document.activeElement);
        if (!f.length) { e.preventDefault(); input.focus(); }
        else if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
      }
    });
    listEl.addEventListener('mousemove', function (e) {
      var a = e.target.closest && e.target.closest('.scs-row');
      if (a) setActive(Number(a.getAttribute('data-i')), false);
    });
    listEl.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.scs-row');
      if (a) pushRecent(input.value);
    });
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) setActive((active + 1) % results.length, true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (results.length) setActive((active - 1 + results.length) % results.length, true); }
    else if (e.keyCode === 36 && results.length && input.selectionStart === 0 && input.selectionEnd === 0) { e.preventDefault(); setActive(0, true); }
    else if (e.keyCode === 35 && results.length && input.selectionStart === input.value.length) { e.preventDefault(); setActive(results.length - 1, true); }
    else if (e.keyCode === 13) {
      var a = listEl.querySelector('.scs-row[data-i="' + active + '"]');
      if (a) { e.preventDefault(); pushRecent(input.value); window.location.assign(a.getAttribute('href')); }
    }
  }

  function setActive(i, scroll) {
    active = i;
    var rows = listEl.querySelectorAll('.scs-row');
    for (var k = 0; k < rows.length; k++) {
      var on = Number(rows[k].getAttribute('data-i')) === i;
      rows[k].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) {
        input.setAttribute('aria-activedescendant', rows[k].id);
        if (scroll) rows[k].scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function addMarked(host, text, ranges) {
    var pos = 0;
    (ranges || []).forEach(function (r) {
      if (r[0] < pos) return;
      if (r[0] > pos) host.appendChild(document.createTextNode(text.slice(pos, r[0])));
      var m = document.createElement('mark'); m.textContent = text.slice(r[0], r[1]); host.appendChild(m);
      pos = r[1];
    });
    if (pos < text.length) host.appendChild(document.createTextNode(text.slice(pos)));
  }

  function clearList() {
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    var extra = bodyEl.querySelectorAll('.scs-group,.scs-none,.scs-divider');
    for (var i = 0; i < extra.length; i++) extra[i].remove();
  }

  function renderRows(items, englishStart, toks) {
    items.forEach(function (it, i) {
      if (i === englishStart && englishStart >= 0) {
        var dv = el('li', 'scs-divider', { role: 'presentation' }); dv.textContent = T.eng; listEl.appendChild(dv);
      }
      var li = el('li', null, { role: 'presentation' });
      var a = el('a', 'scs-row', { id: 'scs-o-' + i, role: 'option', href: it.doc.url, tabindex: '-1', 'aria-selected': 'false', 'data-i': String(i) });
      if (it.en) { a.setAttribute('lang', 'en'); a.setAttribute('dir', 'ltr'); }
      var t = el('span', 'scs-title'); addMarked(t, it.doc.title, core.titleRanges(it.doc, toks));
      var p = el('span', 'scs-path'); p.textContent = it.doc.url === '/' ? '/' : it.doc.url;
      var sn = core.snippet(it.doc, toks, 150);
      a.appendChild(t); a.appendChild(p);
      if (sn.text) { var s = el('span', 'scs-snip'); addMarked(s, sn.text, sn.ranges); a.appendChild(s); }
      li.appendChild(a); listEl.appendChild(li);
    });
  }

  function chipLink(href, text) { var a = el('a', 'scs-chip', { href: href }); a.textContent = text; return a; }

  function renderEmpty(prepared) {
    clearList(); results = []; active = -1;
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
    statusEl.textContent = ''; srEl.textContent = '';
    var recent = getRecent();
    if (recent.length) {
      var g = el('div', 'scs-group'); var h = el('h3'); h.textContent = T.rec;
      var clr = el('button', 'scs-clear', { type: 'button' }); clr.textContent = T.clear;
      clr.addEventListener('click', function () { setRecent([]); renderEmpty(prepared); input.focus(); });
      h.appendChild(clr); g.appendChild(h);
      var chips = el('div', 'scs-chips');
      recent.forEach(function (q) {
        var b = el('button', 'scs-chip', { type: 'button' }); b.textContent = q;
        b.addEventListener('click', function () { input.value = q; run(); input.focus(); });
        chips.appendChild(b);
      });
      g.appendChild(chips); bodyEl.appendChild(g);
    }
    if (prepared && prepared.length) {
      // Curated stems first (same page in any locale that keeps the English slug), then priority order.
      var STEMS = ['prayer-library', 'novena', 'prayer-for-healing', 'miracles', 'annaya', 'encyclopedia', 'rosary', 'saints'];
      var pop = [], seen = {};
      var leaf = function (u) { return u.replace(/\/+$/, '').split('/').pop() || ''; };
      var add = function (d) { if (!seen[d.url] && d.url.replace(/\/+$/, '').split('/').filter(Boolean).length > (loc === 'en' ? 0 : 1) && pop.length < 7) { seen[d.url] = 1; pop.push(d); } };
      STEMS.forEach(function (st) { var m = prepared.filter(function (d) { return leaf(d.url).indexOf(st) >= 0 && !/story|stories|kids/.test(d.url); })[0]; if (m) add(m); });
      prepared.forEach(function (d) { if (!/story|stories|kids/.test(d.url)) add(d); });
      if (pop.length) {
        var g2 = el('div', 'scs-group'); var h2 = el('h3'); h2.textContent = T.pop; g2.appendChild(h2);
        var c2 = el('div', 'scs-chips');
        pop.forEach(function (d) { c2.appendChild(chipLink(d.url, shortTitle(d.title))); });
        g2.appendChild(c2); bodyEl.appendChild(g2);
      }
    }
  }

  var prepared = null, preparedEn = null;
  function run() {
    var q = input.value, my = ++token;
    if (!prepared) return;
    if (!q.trim()) { renderEmpty(prepared); return; }
    var hits = core.search(prepared, q, 12);
    var englishStart = -1;
    function finish(en) {
      if (my !== token) return;
      var items = hits.map(function (h) { return { doc: h.doc, en: false }; });
      var tk = hits.length ? hits[0].tokens : core.tokens(q);
      if (en && en.length) {
        englishStart = items.length;
        en.forEach(function (h) { items.push({ doc: h.doc, en: true }); });
      }
      clearList();
      results = items;
      if (!items.length) {
        var none = el('div', 'scs-none'); var st = el('strong'); st.textContent = fmt(T.none, { q: q.trim() });
        var sp = el('span'); sp.textContent = T.help; none.appendChild(st); none.appendChild(sp); bodyEl.appendChild(none);
        statusEl.textContent = ''; srEl.textContent = fmt(T.none, { q: q.trim() });
        input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1;
        return;
      }
      renderRows(items, englishStart, tk);
      var label = items.length === 1 ? T.one : fmt(T.many, { n: items.length });
      statusEl.textContent = label; srEl.textContent = label;
      input.setAttribute('aria-expanded', 'true');
      setActive(0, false);
      bodyEl.scrollTop = 0;
    }
    // Locales with a thin catalogue also show English matches, labelled, below the local ones.
    if (loc !== 'en' && hits.length < 5) {
      loadIndex('en').then(function (en) {
        preparedEn = en;
        var enHits = core.search(en, q, 8);
        var have = {}; hits.forEach(function (h) { have[h.doc.url] = 1; });
        finish(enHits.filter(function (h) { return !have[h.doc.url]; }).slice(0, 8));
      }).catch(function () { finish(null); });
    } else finish(null);
  }

  function lockScroll(on) { document.documentElement.classList.toggle('scs-lock', on); }

  function openSearch(prefill) {
    if (open || !T) return;
    build();
    ensureFallback();
    open = true;
    lastFocus = document.activeElement;
    root.hidden = false; lockScroll(true);
    void root.offsetWidth; // start the transition from the closed state
    root.classList.add('scs-open');
    input.value = prefill || '';
    input.focus({ preventScroll: true });
    renderEmpty(prepared);
    loadIndex(indexLoc).then(function (p) { prepared = p; if (open) run(); }).catch(function () {
      if (!open) return;
      clearList(); var none = el('div', 'scs-none'); var sp = el('span'); sp.textContent = T.err; none.appendChild(sp); bodyEl.appendChild(none);
    });
  }

  function close() {
    if (!open) return; open = false;
    root.classList.remove('scs-open'); lockScroll(false);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    setTimeout(function () { if (!open) root.hidden = true; }, reduce ? 0 : 200);
    if (lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    else if (trigger) trigger.focus({ preventScroll: true });
  }

  // ---------- header trigger ----------
  function mountTrigger() {
    var inside = function (outer, inner) { var o = document.querySelector(outer); return o && o.querySelector(inner); };
    var host = inside('.topbar', '.nav') || document.querySelector('.masthead') || inside('header', '.site-shell') || inside('header', '.shell') || document.querySelector('header');
    if (!host || document.querySelector('.scs-trigger')) return;
    trigger = el('button', 'scs-trigger', { type: 'button', 'aria-label': T.open, 'aria-haspopup': 'dialog', title: T.open });
    trigger.innerHTML = ICON_SEARCH;
    var lab = el('span', 'scs-trigger-label'); lab.textContent = T.open; trigger.appendChild(lab);
    host.appendChild(trigger);
    if (host.classList.contains('nav')) {
      // Wide phones and up: a fourth cell in the brand row. Small phones: the end of the link row, so the sticky header never grows
      // a row (longer German, Russian and Polish labels have no spare width beside Install and Language).
      var links = host.querySelector('.links');
      var narrow = window.matchMedia('(max-width:480px)');
      var place = function () {
        if (narrow.matches && links) { host.classList.remove('scs-grid'); trigger.classList.remove('scs-in-grid'); trigger.classList.add('scs-in-links'); links.appendChild(trigger); }
        else { host.classList.add('scs-grid'); trigger.classList.add('scs-in-grid'); trigger.classList.remove('scs-in-links'); host.appendChild(trigger); }
      };
      place();
      if (narrow.addEventListener) narrow.addEventListener('change', place); else if (narrow.addListener) narrow.addListener(place);
    }
    trigger.addEventListener('click', function () { openSearch(''); });
    // Real clearance for skip-link and anchor jumps: keep scroll-padding equal to the sticky header height.
    var bar = document.querySelector('.topbar') || host;
    var syncPad = function () {
      var pos = window.getComputedStyle(bar).position;
      document.documentElement.style.setProperty('--scs-hdr', (pos === 'sticky' || pos === 'fixed') ? Math.round(bar.getBoundingClientRect().height) + 'px' : '0px');
    };
    syncPad();
    if (window.ResizeObserver) new ResizeObserver(syncPad).observe(bar); else window.addEventListener('resize', syncPad);
    var warm = function () { loadIndex(indexLoc).then(function (p) { prepared = p; }).catch(function () {}); };
    trigger.addEventListener('pointerenter', warm, { once: true });
    trigger.addEventListener('focus', warm, { once: true });
  }

  var pendingShortcut = false;
  function cancelShortcut() { pendingShortcut = false; }
  document.addEventListener('pointerdown', cancelShortcut, true);
  document.addEventListener('focusin', cancelShortcut, true);
  window.addEventListener('pagehide', cancelShortcut);
  document.addEventListener('keydown', function (e) {
    cancelShortcut();
    if (open) return;
    var t = e.target, tag = t && t.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
    var command = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey;
    var slash = e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey;
    if (!command && !slash) return;
    e.preventDefault();
    if (T) openSearch('');
    else pendingShortcut = true;
  });
  window.addEventListener('pagehide', function () { lockScroll(false); });

  // Public hook (also used by internal links and tests).
  window.SCSearch = { open: openSearch, close: close };

  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  // Mount once the stylesheet is applied, so the button never flashes unstyled.
  ready(function () {
    var css = document.querySelector('link[data-scs-css]');
    var styled = new Promise(function (res) {
      if (!css || css.sheet) res();
      else { css.addEventListener('load', res, { once: true }); css.addEventListener('error', res, { once: true }); }
    });
    // No labels, no trigger: the header stays exactly as it was if the files are unreachable.
    Promise.all([loadLabels(), styled]).then(mountTrigger).catch(function () {});
  });
})();
