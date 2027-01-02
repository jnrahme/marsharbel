/* Grouped navigation: touch/mobile tap-to-open, Escape/outside-click close, aria sync.
   Desktop hover and keyboard use pure CSS (:hover / :focus-within). */
(function () {
  var groups = Array.prototype.slice.call(document.querySelectorAll('.nav-group'));
  if (!groups.length) return;

  function closeAll(except) {
    groups.forEach(function (g) {
      if (g === except) return;
      g.classList.remove('open');
      var p = g.querySelector('.nav-parent');
      if (p) {
        p.setAttribute('aria-expanded', 'false');
        // release focus so :focus-within cannot hold a closed menu open
        var ae = document.activeElement;
        if (ae && g.contains(ae)) ae.blur();
      }
    });
  }

  function coarse() {
    return window.matchMedia('(hover: none)').matches || window.innerWidth <= 820;
  }

  var lastPointerMove = 0;
  var tabNavigation = false;

  function pointerOwnsHeader() {
    return !tabNavigation && !document.hidden && Date.now() - lastPointerMove < 2000;
  }

  function returnFrameFocus(g) {
    var active = document.activeElement;
    if (active && active.tagName === 'IFRAME') {
      g.querySelector('.nav-parent').focus({ preventScroll: true });
    }
  }

  // A late-loading embed can take focus while a header menu is already
  // hovered. Recover only while the pointer is in the header, never while
  // the visitor is interacting with the player itself.
  window.addEventListener('blur', function () {
    var hovered = groups.find(function (g) { return g.matches(':hover'); });
    if (!hovered || !pointerOwnsHeader()) return;
    // Wait for the browser to finish entering the frame's focus context.
    // Focusing during blur can update activeElement without moving keys.
    window.setTimeout(function () {
      if (!hovered.matches(':hover') || !pointerOwnsHeader()) return;
      var parent = hovered.querySelector('.nav-parent');
      var active = document.activeElement;
      if (active && active.tagName === 'IFRAME') {
        parent.blur();
        parent.focus({ preventScroll: true });
      }
    }, 0);
  });

  groups.forEach(function (g) {
    var parent = g.querySelector('.nav-parent');
    if (!parent) return;

    // Keep an opened dropdown inside the viewport (large text can wrap the nav so a menu lands near either edge).
    var fitMenu = function () {
      var sub = g.querySelector('.nav-sub');
      if (!sub || window.innerWidth <= 820) return;
      sub.style.left = '';
      sub.style.right = '';
      sub.style.maxHeight = '';
      var r = sub.getBoundingClientRect();
      var pad = 8;
      // Tall menus (large text) scroll inside themselves instead of running off the bottom of the viewport.
      var room = window.innerHeight - r.top - pad;
      if (room > 120 && r.height > room) sub.style.maxHeight = room + 'px';
      if (r.width > window.innerWidth - pad * 2) return;
      var shift = 0;
      if (r.right > window.innerWidth - pad) shift = window.innerWidth - pad - r.right;
      if (r.left + shift < pad) shift = pad - r.left;
      if (shift) sub.style.left = shift + 'px';
    };
    g.addEventListener('mouseenter', fitMenu);
    g.addEventListener('focusin', fitMenu);
    g.addEventListener('click', function () { setTimeout(fitMenu, 0); });
    g.addEventListener('mouseenter', function () {
      lastPointerMove = Date.now();
      tabNavigation = false;
      if (!coarse()) {
        document.documentElement.classList.remove('nav-suppress');
        // An embedded player can hold keyboard focus after loading. Hovering
        // the header must return Escape/Tab to this document, not the frame.
        returnFrameFocus(g);
        parent.setAttribute('aria-expanded', 'true');
      }
    });
    g.addEventListener('mouseleave', function () {
      if (!g.contains(document.activeElement) && !g.classList.contains('open')) {
        parent.setAttribute('aria-expanded', 'false');
      }
    });
    g.addEventListener('focusin', function () {
      if (!document.documentElement.classList.contains('nav-suppress')) {
        parent.setAttribute('aria-expanded', 'true');
      }
    });

    parent.addEventListener('click', function (e) {
      if (!coarse()) return; // desktop: link navigates normally
      if (!g.classList.contains('open')) {
        e.preventDefault();
        closeAll(g);
        document.documentElement.classList.remove('nav-suppress');
        g.classList.add('open');
        parent.setAttribute('aria-expanded', 'true');
      } else {
        e.preventDefault(); // second tap closes the dropdown; never navigate on toggle
        closeAll();
        // touch leaves a sticky :hover on the parent; suppress it from holding the menu open
        document.documentElement.classList.add('nav-suppress');
      }
    });

    g.addEventListener('focusout', function () {
      window.setTimeout(function () {
        if (!g.contains(document.activeElement)) {
          g.classList.remove('open');
          parent.setAttribute('aria-expanded', String(!coarse() && g.matches(':hover') && !document.documentElement.classList.contains('nav-suppress')));
        }
      }, 0);
    });
  });

  document.addEventListener('keydown', function (e) {
    /* menu:start */
    if (!groups.length) return; // the menu below has its own rules
    /* menu:end */
    if (e.key === 'Tab') {
      tabNavigation = true;
      document.documentElement.classList.remove('nav-suppress');
    }
    if (e.key === 'Escape') {
      var focusedGroup = document.activeElement.closest('.nav-group');
      document.documentElement.classList.add('nav-suppress');
      closeAll();
      if (focusedGroup) focusedGroup.querySelector('.nav-parent').focus();
    }
  });
  // Conventional behavior: an open dropdown closes when the page scrolls
  // (the pinned bar stays). Scrolls inside the mobile panel do not reach this.
  var scrollHideTimer = null;
  window.addEventListener('scroll', function () {
    /* menu:start */
    if (!groups.length) return;
    /* menu:end */
    closeAll();
    // suppress hover/focus re-open until the pointer actually moves again
    document.documentElement.classList.add('nav-suppress');
    // Release nav focus so focus-within does not hold a dropdown open
    var ae = document.activeElement;
    if (ae && ae.closest && ae.closest('.nav-group')) ae.blur();
    // Force-hide hover/focus dropdowns while the page is scrolling
    document.documentElement.classList.add('nav-scrolling');
    if (scrollHideTimer) window.clearTimeout(scrollHideTimer);
    scrollHideTimer = window.setTimeout(function () {
      document.documentElement.classList.remove('nav-scrolling');
    }, 180);
  }, { passive: true });
  document.addEventListener('mousemove', function () {
    /* menu:start */
    if (!groups.length) return;
    /* menu:end */
    lastPointerMove = Date.now();
    tabNavigation = false;
    document.documentElement.classList.remove('nav-suppress');
    if (!coarse()) groups.forEach(function (g) {
      var parent = g.querySelector('.nav-parent');
      if (parent) parent.setAttribute('aria-expanded', String(g.matches(':hover') || g.contains(document.activeElement) || g.classList.contains('open')));
    });
  }, { passive: true });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-group')) closeAll();
  });
  /* menu:start */
  /* The menu. At the top of a page one quiet line: three lines, the name, the language. Once the page is scrolled, a slim glass bar
     that leaves while people read on and returns when they scroll up. Opened, one calm page with every place.
     It is made from the header that is already in the page, and every link stays the page's own. The look is in styles.css, the
     movement in vigil.css (between menu:start and menu:end), the words in locales/<language>/common.json, the small photographs
     in media/menu. Without scripting, and in browsers that cannot tell, the plain header stays. */
  /* Safari runs this script before the styles have come, and a style sheet counts for it only when none is on the way any more, also none that
     a script has asked for. What reads styles waits until it can read their mark: the colour of the header, at the latest when all is loaded,
     or a mark of its own, however long that takes. */
  function styled(run, mark) {
    var place = mark ? document.documentElement : document.querySelector('.topbar');
    function look() {
      if (!run || place && (mark || document.readyState !== 'complete') && !getComputedStyle(place).getPropertyValue(mark || '--sc-ink')) return;
      ['load', 'error'].forEach(function (name) { window.removeEventListener(name, look, true); });
      window.clearInterval(clock);
      run(run = null);
    }
    ['load', 'error'].forEach(function (name) { window.addEventListener(name, look, true); }); /* On the way down: every style sheet, every picture, and the page itself. */
    var clock = mark && window.setInterval(look, 200); /* Safari uses a style sheet a moment after it has said that it is there. */
    look();
  }
  window.scStyled = styled; /* For vigil.js. */

  styled(function () {
    /* The places in their order, known by the address of their word. Their photographs have the same names. */
    var ORDER = ['prayer', 'miracles', 'encyclopedia', 'saints', 'travel', 'news', 'music', 'store'];
    /* A tall photograph leads to the page of its place. In these two it leads to the next one of the list. */
    var NEXT = ['encyclopedia', 'travel'];
    /* The note "in English" beside a link, as the pages write it. */
    var NOTE = '.enc-language,.launch-english-qualifier';
    /* The language of the page is the one of its own address. Whoever translates the page writes another one into it, sometimes before any script runs. */
    var folder = /^[^:]+:\/\/[^\/]+\/([a-z]{2}|zh-Hans)(?=[\/?#]|$)/.exec((document.querySelector('link[rel="canonical"]') || window.location).href);
    var pageLanguage = folder ? folder[1] : 'en';
    var root = document.documentElement, bar = document.querySelector('.topbar');
    var box = bar && bar.querySelector('.nav'), links = box && box.querySelector('.links');
    /* styles.css alone decides which pages have the menu. An older browser does not read those rules and keeps the plain header. */
    if (!links || !window.matchMedia('(scripting:enabled)').matches || !getComputedStyle(bar).getPropertyValue('--sc-ink')) return;
    if (window.SC_MENU_WORDS) return build();
    var script = document.createElement('script');
    script.src = '/menu-words.js?v=20261230-4';
    script.fetchPriority = 'high';
    script.onload = build;
    script.onerror = plain;
    document.head.appendChild(script);

    /* Without its words there is no menu. The header becomes the plain one again, which is complete. */
    function plain() { document.body.classList.add('sc-plain'); }

    function make(kind, name, inside) {
      var el = document.createElement(kind);
      el.className = name;
      if (kind === 'button') el.type = 'button';
      el.innerHTML = inside || '';
      return el;
    }
    function icon(shape) {
      return '<svg class="sc-menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + shape + '</svg>';
    }
    var flames = 0;
    function flame() {
      var id = 'sc-flame-' + ++flames;
      return '<svg class="sc-menu-flame" viewBox="0 0 28 44" aria-hidden="true" focusable="false"><radialGradient id="' + id + '" cy=".7" r=".75"><stop stop-color="#fff7e3"/><stop offset=".42" stop-color="#fbdc96"/><stop offset=".74" stop-color="#e0a34a"/><stop offset="1" stop-color="#a8692a"/></radialGradient>' +
        '<radialGradient id="' + id + 'g"><stop stop-color="#fbdc96" stop-opacity=".85"/><stop offset=".4" stop-color="#e0a34a" stop-opacity=".34"/><stop offset="1" stop-color="#e0a34a" stop-opacity="0"/></radialGradient>' +
        '<circle class="sc-menu-glow" cx="14" cy="24" r="40" fill="url(#' + id + 'g)"/><g class="sc-menu-fire"><path d="M14 2c1.5 8 9.5 14 9.5 24.5C23.5 34 19.5 39 14 39s-9.5-5-9.5-12.5C4.5 16 12.5 10 14 2z" fill="url(#' + id + ')"/><path d="M14 18c.8 5 4.3 7.5 4.3 12.5 0 3.5-1.8 5.7-4.3 5.7s-4.3-2.2-4.3-5.7C9.7 25.5 13.2 23 14 18z" fill="#ffffff" opacity=".85"/></g></svg>';
    }
    function photo(file, name, width, height) {
      var img = new Image(width, height);
      img.className = name;
      img.alt = '';
      img.src = '/media/menu/' + file + '.webp';
      return img;
    }
    /* A link without its note. */
    function text(link) {
      var copy = link.cloneNode(true);
      copy.querySelectorAll(NOTE).forEach(function (el) { el.remove(); });
      return copy.textContent.trim();
    }
    function write(el, words, note) {
      var name = el.appendChild(make('span', 'sc-menu-name'));
      name.append(words);
      if (note) name.append(' ', note.cloneNode(true));
      return el;
    }
    /* The way of a link of the header under another word: same address, same language, same mark for the current page. */
    function follow(link, el, words) {
      var foreign = link.querySelector('[lang]'); /* A name in another language keeps its mark. */
      el.href = link.getAttribute('href');
      if (link.hreflang) el.hreflang = link.hreflang;
      if (link.matches('[aria-current]')) el.setAttribute('aria-current', 'page');
      return write(el, words || foreign && foreign.cloneNode(true) || text(link), link.querySelector(NOTE));
    }
    function put(parent, all) { /* In this order. What already stands right is not touched, so it keeps the focus. */
      all.filter(Boolean).forEach(function (el, n) { if (parent.children[n] !== el) parent.insertBefore(el, parent.children[n] || null); });
    }
    function address(link) { return link.pathname.replace(/(\.html|\/)$/, ''); }

    function build() {
      var words = (window.SC_MENU_WORDS || {})[pageLanguage];
      if (!words) return plain();
      if (root.classList.contains('sc-menu')) return;
      /* The handlers above stay with the old groups. In the menu a list opens by other rules. */
      groups.splice(0).forEach(function (g) { g.replaceWith(g.cloneNode(true)); });
      var every = Array.prototype.slice.call(links.querySelectorAll('a')), home = every[0];
      var novena = every.find(function (a) { return /novena|neuvaine|novene|nowenna/.test(a.pathname); });
      var intention = every.find(function (a) { return a.hash === '#find-a-prayer'; });
      /* What stands before the search in the list of prayers are places with a picture of their own, as on the homepage: the library in its mountain, and the angel.
         On a computer a list that needs their room hides them. The list of prayers names both first. */
      var SCENES = ['library', 'angels'], prayers = Array.prototype.slice.call(intention.closest('.nav-sub').querySelectorAll('a')), doors = make('div', 'sc-menu-doors');
      prayers.slice(0, Math.min(prayers.indexOf(intention), SCENES.length)).forEach(function (a) { doors.append(follow(a, make('a', 'sc-menu-door'))); });
      every.forEach(function (a) { if (!a.hash && address(a) === address(location) && !a.matches('.nav-parent')) a.setAttribute('aria-current', 'page'); });

      var places = Array.prototype.filter.call(links.children, function (item) { return item !== home && item.matches('a,.nav-group'); }).map(function (item) {
        var word = item.querySelector('.nav-parent') || item, list = item.querySelector('.nav-sub'), name = text(word), note = word.querySelector(NOTE), sign = word.querySelector('.nav-chev') || make('span', 'sc-menu-go');
        /* On a phone the word only opens its list. Where the list lacks the page of the word itself, it begins with it. */
        if (list && !Array.prototype.some.call(list.querySelectorAll('a'), function (a) { return address(a) === address(word); })) list.prepend(follow(word, make('a', 'sc-menu-own')));
        word.classList.add('sc-menu-place');
        word.replaceChildren();
        write(word, name, note).append(sign);
        return { item: item, word: word, list: list, key: item.contains(intention) ? 'prayer' : ORDER.find(function (key) { return word.pathname.indexOf(key) > 0; }) }; /* The library has its own address in seven languages. */
      });
      var sorted = places.slice().sort(function (a, b) { return (ORDER.indexOf(a.key) + 99) % 99 - (ORDER.indexOf(b.key) + 99) % 99; }); /* An unknown place comes last. */
      /* The place the visitor is in: the one that lists this page, or else the one that the page itself marks. */
      function having(mark) { return places.find(function (p) { return p.item.matches(mark) || p.item.querySelector(mark); }); }
      var here = placeOf(every.find(function (a) { return a !== home && !a.hash && address(a) === address(location); })) || having('.active') || having('[aria-current]');
      if (here) here.word.classList.add('sc-menu-here');
      /* A few pages mark a link that leads elsewhere as the current page. */
      every.forEach(function (a) { if (a !== home && address(a) !== address(location)) a.removeAttribute('aria-current'); });
      function placeOf(target) { return places.find(function (p) { return p.item.contains(target); }); }

      var toggle = make('button', 'sc-menu-btn', icon('<path class="sc-menu-line" d="M3.5 6.5h17"/><path class="sc-menu-line" d="M3.5 12h17"/><path class="sc-menu-line" d="M3.5 17.5h17"/>'));
      write(toggle, words['navigation.menu']);
      var brand = box.querySelector('.brand'), tools = make('div', 'sc-menu-tools');
      var seal = follow(novena, make('a', 'sc-menu-begin', flame()), words['navigation.novena']);
      write(seal, words['navigation.beginNovena'], novena.querySelector(NOTE)).lastChild.classList.add('sc-menu-long');
      /* The tote of the store hangs at the end of the line on every page. What is in it, the store writes down in this browser.
         The store speaks English: in the other languages its tote appears as soon as it holds something. */
      var english = /^en/.test(pageLanguage), foreign = !english && every.map(function (a) { return a.querySelector(NOTE); }).find(Boolean);
      var tote = make('a', 'sc-menu-tote', icon('<path d="M5.6 8.4h12.8l1.1 11.9h-15z"/><path d="M8.7 11.2V7.1a3.3 3.3 0 0 1 6.6 0v4.1"/>') + '<span class="sc-menu-held" aria-hidden="true"></span>');
      function fill(e) {
        var n = e.detail;
        if (typeof n !== 'number') try { n = JSON.parse(localStorage.getItem('storeTote') || '[]').reduce(function (sum, i) { return sum + (i.id && i.quantity > 0 ? i.quantity : 0); }, 0); } catch (none) { n = 0; }
        tote.hidden = !n && !english;
        tote.href = document.body.matches('.store-page') ? '#bag' : n ? '/store#bag' : '/store';
        tote.lastChild.textContent = n > 99 ? '99+' : n || '';
        var inside = document.getElementById('store-tote'); /* In the store itself both have one name. */
        tote.setAttribute('aria-label', inside ? inside.getAttribute('aria-label') : words[n ? 'navigation.toteCount' : 'navigation.toteEmpty'].replace('{count}', n) + (foreign ? ' ' + foreign.textContent.trim() : ''));
      }
      tote.hreflang = 'en';
      fill({});
      ['storage', 'pageshow', 'store-tote'].forEach(function (type) { window.addEventListener(type, fill); });
      var sheet = make('div', 'sc-menu-sheet'), tiles = make('div', 'sc-menu-tiles'), view = make('div', 'sc-menu-view'), end = make('div', 'sc-menu-end');
      tiles.append(follow(novena, make('a', 'sc-menu-tile', flame()), words['navigation.beginNovena']),
        follow(intention, make('a', 'sc-menu-tile', icon('<path d="M12 6.4C10.2 5 7.5 4.4 4 4.4v13.4c3.5 0 6.2.6 8 2 1.8-1.4 4.5-2 8-2V4.4c-3.5 0-6.2.6-8 2zM12 6.4v13.4"/>'))));
      sheet.id = 'sc-menu-sheet';
      toggle.setAttribute('aria-controls', sheet.id);
      toggle.setAttribute('aria-expanded', 'false');
      bar.id = 'sc-bar'; /* Its rules in styles.css begin with this name. */
      box.prepend(toggle);
      box.append(tools, sheet);

      var open = false, wide = null, shown = null, floating = false, bright = !!getComputedStyle(bar).getPropertyValue('--sc-day');
      root.classList.remove('nav-suppress');
      root.classList.add('sc-menu');

      /* Search, language and Install App arrive from their own scripts. Each has one place, for the window as it is now. */
      var tongue = null, label = null;
      function settle() {
        var find = box.querySelector('.scs-trigger'), arrived = box.querySelector('#sc-language-switcher');
        if (arrived && !tongue) {
          var select = arrived.querySelector('select'), short = make('span', 'sc-menu-short');
          tongue = arrived;
          short.setAttribute('aria-hidden', 'true');
          short.append(words['navigation.languageShort']);
          tongue.insertAdjacentHTML('beforeend', icon('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3.3 3 3.3 14 0 17M12 3.5c-3.3 3-3.3 14 0 17"/>'));
          tongue.append(short);
          /* At the end of the menu the whole name of the language. It is a label of the one control and opens its list. */
          label = make('label', 'sc-menu-tongue');
          label.htmlFor = select.id;
          label.append(select.selectedOptions[0].textContent);
          label.addEventListener('click', function (e) {
            if (!select.showPicker) return; /* There the label takes the visitor to the control. */
            e.preventDefault();
            select.focus();
            select.showPicker();
          });
        }
        put(tools, [wide && find, tongue, seal, tote]);
        put(sheet, [!wide && find, !wide && doors, tiles, links, wide && doors, view, end]);
        put(end, [label, box.querySelector('#sc-install-app-btn')]);
      }
      new MutationObserver(settle).observe(box, { childList: true, subtree: true });

      /* One place is open at a time. On a computer its pages and its photograph stand beside the words. */
      function choose(place) {
        shown = place;
        places.forEach(function (p) {
          p.word.classList.toggle('sc-menu-on', p === place);
          if (p.list) p.word.setAttribute('aria-expanded', String(p === place));
        });
        if (wide) yieldRoom();
        if (!wide || !place || getComputedStyle(view).display === 'none') return;
        var goal = place.key === 'prayer' ? novena : place.list ? place.list.querySelectorAll('a')[NEXT.indexOf(place.key) < 0 ? 0 : 1] : place.word;
        var way = follow(goal, make('a', 'sc-menu-way')), step = way.appendChild(make('span', 'sc-menu-step', place.key === 'prayer' ? flame() : icon('<path d="M4.5 12h15M13.5 6l6 6-6 6"/>')));
        if (place.key === 'prayer') write(step, words['navigation.beginNovena']);
        if (view.lastElementChild && view.lastElementChild.matches('a')) view.lastElementChild.remove();
        view.append(way);
        /* The new photograph rises over the one before, as soon as it is there. */
        look(place).decode().then(function () { if (shown === place && view.contains(way)) view.insertBefore(place.tall, way); }, function () {});
      }
      /* The two pictures leave their room to a list that needs it. */
      function yieldRoom() { doors.classList.toggle('sc-menu-full', !!(shown && shown.list) && shown.list.getBoundingClientRect().bottom > doors.getBoundingClientRect().top - 4); }
      function look(place) { return place.tall || (place.tall = photo(place.key, 'sc-menu-tall', 640, 1040)); }

      function fit() {
        root.classList.remove('sc-menu-spare');
        var now = window.innerWidth > 820 && window.innerHeight > 559 && window.innerWidth > 51 * parseFloat(getComputedStyle(root).fontSize); /* Enlarged text gets the simple form. */
        if (now === wide) return;
        wide = now;
        root.classList.toggle('sc-menu-wide', wide);
        places.forEach(function (p) { if (p.list && !wide) p.word.setAttribute('role', 'button'); else p.word.removeAttribute('role'); });
        settle();
        if (open) enter();
      }
      function enter() { /* The photographs are asked for here, when the menu is opened, and not before. */
        view.replaceChildren();
        choose(wide ? shown || here || sorted[0] : null);
        if (!wide) places.forEach(function (p) { if (p.key && !p.round) p.word.append(p.round = photo(p.key + '-round', 'sc-menu-face', 44, 44)); });
        else window.setTimeout(function () { if (open && wide && getComputedStyle(view).display !== 'none') sorted.forEach(function (p) { if (p.key) look(p); }); }, 400);
        if (doors.getClientRects().length) SCENES.forEach(function (scene, n) { var door = doors.children[n]; if (door && !door.querySelector('img')) door.prepend(photo(scene, 'sc-menu-scene', 240, 136)); });
        sheet.scrollTop = 0;
        if (!box.contains(document.activeElement) || !document.activeElement.getClientRects().length) toggle.focus({ preventScroll: true });
      }

      /* The browser's own bar takes the color of the page behind the line. */
      function tint() {
        var meta = document.querySelector('meta[name="theme-color"]');
        root.classList.toggle('sc-menu-day', open || bright && root.dataset.act !== 'night');
        if (meta) meta.content = getComputedStyle(bar).getPropertyValue('--sc-ground').trim();
      }
      new MutationObserver(tint).observe(root, { attributes: true, attributeFilter: ['data-act'] });

      /* What changes its place in the line glides there. */
      function glide(change) {
        /* The name stands in the middle of its box, and the box is wider in the line than in the open menu: only the middles tell how far it has to go. */
        var place = function (el) { var r = el.getClientRects()[0]; return r && { left: el === brand ? (r.left + r.right) / 2 : r.left, top: r.top, width: r.width }; };
        var start = toggle.closest('.sc-menu-start'), name;
        var all = [start || toggle, brand].concat(Array.prototype.slice.call(tools.children)), was = all.map(place);
        change();
        all.forEach(function (el, n) {
          var now = place(el);
          if (!was[n] || !now) return;
          el.style.transition = 'none';
          el.style.transform = 'translate3d(' + (was[n].left - now.left) + 'px,' + (was[n].top - now.top) + 'px,0)';
          /* The seal leaves when the menu opens. The name can grow by a whole word
             before the buttons move. Keep the letters inside the old gap at first. */
          if (start && !wide && el === brand && was[n].width < now.width) {
            name = brand.lastElementChild;
            if (name) {
              name.style.transition = 'none';
              name.style.transform = 'scale(' + was[n].width / now.width + ')';
            }
          }
        });
        void bar.offsetWidth;
        all.forEach(function (el) { el.style.transition = el.style.transform = ''; });
        if (name) name.style.transition = name.style.transform = '';
      }
      /* In the store the bar stays, with the tote in it. There the names of the rooms leave on the way down. */
      var stays = document.body.matches('.store-page');
      function float(on, away) {
        away = on && !open && !!away && !bar.querySelector(':focus-visible'); /* The bar stays with the keyboard in it. */
        floating = on;
        root.classList.toggle('sc-menu-afloat', on && !open);
        root.classList.toggle('sc-menu-away', away && !stays);
        root.classList.toggle('sc-menu-down', away && stays);
      }

      var shut = [], back = null, order = 0, spot = 0;
      function sort(list) { put(links, [home].concat(list.map(function (p, n) { p.item.style.setProperty('--sc-n', n + 1); return p.item; }))); }
      function show(on, quick) {
        if (on === open) return;
        window.clearTimeout(order);
        if (on) {
          /* Both before the page changes. Where no scroll bar takes room, none is kept for it: another width would move the words behind the menu. */
          spot = window.scrollY;
          root.style.scrollbarGutter = window.innerWidth > root.clientWidth ? '' : 'auto';
          sort(sorted);
        }
        else {
          /* The open list fades with the menu. On paper, and for scripts, the header keeps its own order. */
          var rest = function () { sort(places); choose(null); };
          if (quick === 'now') rest(); else order = window.setTimeout(rest, 200);
        }
        glide(function () {
          open = on;
          root.classList.toggle('sc-menu-open', on);
          float(floating);
          tint();
          toggle.setAttribute('aria-expanded', String(on));
          toggle.querySelector('.sc-menu-name').textContent = words[on ? 'navigation.closeMenu' : 'navigation.menu'];
        });
        if (!on) {
          if (back) { back.destroy(); back = null; }
          ['role', 'aria-modal', 'aria-label'].forEach(function (a) { box.removeAttribute(a); });
          shut.splice(0).forEach(function (el) { el.inert = false; });
          if (!quick) {
            toggle.focus({ preventScroll: true });
            window.scrollTo({ top: spot, behavior: 'instant' }); /* The keyboard may have moved the page behind the menu. */
          }
          return;
        }
        /* The back gesture of a telephone closes the menu first, where the browser can tell. */
        if (window.CloseWatcher) { back = new window.CloseWatcher(); back.onclose = function () { show(false); }; }
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', words['navigation.menu']);
        shut = Array.prototype.filter.call(document.body.children, function (el) { return el !== bar && !el.inert && !el.matches('script,style,link,.scs-root,#sc-install-hint'); });
        shut.forEach(function (el) { el.inert = true; });
        toggle.focus({ preventScroll: true });
        enter();
      }
      toggle.addEventListener('click', function () { show(!open); });

      /* On a phone a word opens its list and closes the one before. The pressed word stays where it was, and as much of its list as fits comes into view. */
      function press(place) {
        var top = place.word.getBoundingClientRect().top;
        choose(shown === place ? null : place);
        sheet.scrollTop += place.word.getBoundingClientRect().top - top;
        if (!shown) return;
        var room = place.word.getBoundingClientRect().top - sheet.clientTop - 12;
        var need = Math.min(place.item.getBoundingClientRect().bottom + 16 - window.innerHeight, room);
        if (need > 0 || room < 0) sheet.scrollBy({ top: need, behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' });
      }
      /* On a computer the word that is pointed at or focused is the open one, and it leads to its page. A finger opens it first. */
      var ready = true, later = 0, across = 0, down = 0, moved = 0;
      links.addEventListener('pointerdown', function (e) { var place = placeOf(e.target); ready = !place || place === shown; }, true);
      links.addEventListener('focusin', function (e) { var place = placeOf(e.target); if (open && wide && place) choose(place); });
      links.addEventListener('pointermove', function (e) {
        window.clearTimeout(later);
        if (e.timeStamp - moved > 100) across = down = 0; /* After a rest the hand begins a new way. */
        moved = e.timeStamp;
        across = across * .6 + e.movementX * (root.dir === 'rtl' ? -1 : 1);
        down = down * .6 + Math.abs(e.movementY);
        var place = placeOf(e.target);
        if (!open || !wide || e.pointerType !== 'mouse' || !place || place === shown || !place.word.contains(e.target)) return;
        /* A hand on its way to a page beside the words may cross other words. */
        if (across > down / 2) later = window.setTimeout(choose, 250, place); else choose(place);
      });
      links.addEventListener('pointerleave', function () { window.clearTimeout(later); });
      box.addEventListener('click', function (e) {
        var link = e.target.closest('a'), place = link && placeOf(link);
        if (!open || !link || e.defaultPrevented) return;
        if (place && place.word === link && (wide ? !ready && e.detail : place.list)) {
          e.preventDefault();
          if (wide) choose(place); else press(place);
        } else if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) show(false, true);
        ready = true;
      });
      box.addEventListener('keydown', function (e) {
        if (!open) return;
        var word = e.target.closest('.sc-menu-place'), step = { 38: -1, 40: 1 }[e.keyCode];
        if (word && step) {
          e.preventDefault();
          sorted[(sorted.indexOf(placeOf(word)) + step + sorted.length) % sorted.length].word.focus();
        }
        if (word && e.keyCode === 32 && word.getAttribute('role')) { e.preventDefault(); word.click(); }
        if (e.keyCode !== 9) return;
        /* From the last place back to the first: the menu is a page of its own. */
        var stops = Array.prototype.filter.call(box.querySelectorAll('a[href],button,select'), function (el) { return el.getClientRects().length && getComputedStyle(el).visibility === 'visible'; });
        if (e.shiftKey) stops.reverse();
        if (document.activeElement === stops[stops.length - 1]) { e.preventDefault(); stops[0].focus(); }
      });
      document.addEventListener('keydown', function (e) { if (e.keyCode === 27 && !e.defaultPrevented) show(false); }); /* A search above the menu closes first. */
      window.addEventListener('pagehide', function () { show(false, 'now'); });

      /* The line belongs to the top of the page and scrolls away with it. Scrolling up brings the bar, scrolling down sends it away. */
      var was = window.scrollY, turn = was, falling = true, queued = 0, still = 0, kept = false;
      function scrolled() {
        queued = 0;
        if (open) return;
        var y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - window.innerHeight));
        if (y >= 1 && Date.now() < still) { was = turn = y; falling = true; return; }
        if (y !== was && y > was !== falling) { falling = !falling; turn = was; }
        was = y;
        if (y >= 1) kept = false;
        if (y < 1) { if (floating && !kept) glide(function () { float(false); }); }
        else if (stays && !floating) { if (y > bar.offsetHeight / 2) glide(function () { float(true, falling); }); }
        else if (floating && falling && y - turn > 8) float(true, true);
        else if (!falling && turn - y > 8 && (floating || y > bar.offsetHeight)) {
          if (!floating) { /* It comes from above, whatever its place was. */
            bar.style.transition = 'none';
            float(true, true);
            void bar.offsetWidth;
            bar.style.transition = '';
          }
          float(true);
        }
      }
      window.addEventListener('scroll', function () { if (!queued) queued = window.requestAnimationFrame(scrolled); }, { passive: true });
      /* After a reload the browser and the look put the page back where it belongs, also under the open menu. That is no way up or down, and the menu keeps the new place. */
      /* The bar keeps its form, too, until the reader scrolls: whoever has just pressed a button in it finds it under the finger again. */
      function placed() { spot = was = turn = window.scrollY; kept = floating && was < 1; }
      /* A storybook brings its page into place after a turn. That is no way up either: the bar would lie over the page. */
      window.addEventListener('sc-own-way', function () { still = Date.now() + 1200; if (floating) float(true, true); });
      window.addEventListener('vg-go', placed);
      window.addEventListener('load', function () { window.requestAnimationFrame(placed); });
      bar.addEventListener('focusin', function () { if (floating && !open) float(true); });

      /* The page's own novena button comes first. The seal waits until it has scrolled away. */
      var own = Array.prototype.find.call(document.querySelectorAll('main .btn[href]'), function (a) { return address(a) === address(novena); });
      function free(yes) { root.classList.toggle('sc-menu-seal', yes); }
      free(!own);
      if (own) new IntersectionObserver(function (all) { free(!all[all.length - 1].isIntersecting); }, { rootMargin: ['-72px', '0px', '0px'].join(' ') }).observe(own);

      function sized() { fit(); if (open && wide) yieldRoom(); scrolled(); }
      window.addEventListener('resize', sized);
      /* Fitting the seal also changes the menu button's width. Measure the
         whole line together, outside the resize notification. */
      var sizes = new ResizeObserver(function () {
        window.requestAnimationFrame(function () {
          sized();
          if (seal.scrollHeight > seal.clientHeight + 4) root.classList.add('sc-menu-spare');
        });
      });
      [toggle, tiles, seal].forEach(function (el) { sizes.observe(el); });
      fit();
      tint();
      scrolled();

      /* The movement comes with vigil.css. Pages without the light of the vigil need it for the menu alone. */
      function move() {
        if (document.querySelector('link[rel="stylesheet"][href^="/vigil.css"]')) return;
        var css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = '/vigil.css?v=2';
        document.head.appendChild(css);
      }
      if (document.readyState === 'complete') move(); else window.addEventListener('load', move);
    }
  });
  /* menu:end */
})();

/* The phone story page scrolls inside the book. A scrollable region needs a keyboard stop. */
(function () {
  var panel = document.querySelector('.storybook-panel');
  if (!panel) return;
  function mark() {
    if (panel.scrollHeight > panel.clientHeight + 1) panel.tabIndex = 0;
    else panel.removeAttribute('tabindex');
  }
  mark();
  window.addEventListener('resize', mark);
})();

/* Vigil: decorative light. Set VIGIL_ON to false to switch it off everywhere.
   Contract and rollback: docs/specs/vigil-visual-revamp.md */
(function () {
  var VIGIL_ON = true;
  if (!VIGIL_ON || window.scVigilRequested || document.querySelector('.is-story-page')) return;
  window.scVigilRequested = true;
  try {
    var script = document.createElement('script');
    script.src = '/vigil.js?v=3';
    script.async = true;
    document.head.appendChild(script);
    var look = document.createElement('link'); /* Asked for together, so the look arrives early. */
    look.rel = 'preload'; look.as = 'style'; look.href = '/vigil.css?v=2';
    document.head.appendChild(look);
  } catch (e) { /* The page is complete without it. */ }
})();
