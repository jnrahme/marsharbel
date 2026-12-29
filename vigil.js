/* The Vigil of Annaya: decorative light. Contract: docs/specs/vigil-visual-revamp.md
   Adds no text, changes no content, never takes pointer events. */
(function () {
  /* tiers:start */
  var FULL = '/,|/ar/,|/de/,|/es/,|/fr/,|/hi/,|/it/,|/pl/,|/pt/,|/ru/,|/th/,|/zh-Hans/,';
  var AMBIENT = '/,abouna-yaacoub,all-saints-and-all-souls,annaya-tour,become-like-charbel,bekaa-kafra,bekaa-tour,bkerke-maronite-patriarchate,blessed-fulton-sheen,cedars-of-god-lebanon,gallery,history,how-did-saint-charbel-die,maronite-history,massabki-brothers,music,news,our-lady-of-lebanon-harissa,pope-leo-xiv-annaya-visit,qadisha-valley,qannoubine-monastery,qozhaya-monastery,saint-charbel,saint-charbel-around-the-world,saint-charbel-canonization,saint-charbel-christmas-week,saint-charbel-encyclopedia,saint-charbel-feast-day,saint-charbel-hermitage,saint-charbel-medal,saint-charbel-miracles-2026,saint-charbel-movie,saint-charbel-oil,saint-charbel-patron-saint,saint-charbel-pilgrimage,saint-charbel-places-lebanon,saint-charbel-quotes,saint-charbel-relics,saint-charbel-tomb,saint-charbel-trail,saint-marina-qadisha,saint-of-the-day,saints,st-anthony-of-padua,st-augustine-of-hippo,st-estephan-nehme,st-francis-of-assisi,st-john-chrysostom,st-john-paul-ii,st-lucy,st-maroun,st-nimatullah,st-padre-pio,st-rafqa,st-sarkis-bakhos,st-spyridon,st-teresa-of-calcutta,testimonies,travel,videos,visit-annaya|/ar/,all-saints,annaya,biography,encyclopedia,feast-day,gallery,music,news,pilgrimage,qadisha-valley,qannoubine-monastery,qozhaya-monastery,saint-charbel-medal,saint-charbel-movie,saint-of-the-day,saints,testimonies,travel,videos|/ar/miracles/,,dafne-gutierrez,nohad-el-shami,raymond-nader|/ar/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/de/,allerheiligen,annaya,annaya-tour,bekaa-kafra,biografie,bkerke-maronite-patriarchate,cedars-of-god-lebanon,gedenktag,music,our-lady-of-lebanon-harissa,pilgerreise,qadisha-valley,qannoubine-monastery,qozhaya-monastery,saint-charbel-hermitage,saint-charbel-medal,saint-charbel-places-lebanon,saint-charbel-trail,saint-of-the-day,travel|/de/miracles/,|/de/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/es/,annaya,biografia,monasterio-qannoubine,monasterio-qozhaya,music,peregrinacion,saint-charbel-medal,saint-of-the-day,todos-los-santos,travel,valle-qadisha|/es/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/fr/,annaya,biographie,monastere-qannoubine,monastere-qozhaya,music,pelerinage,saint-charbel-medal,saint-of-the-day,toussaint,travel,vallee-qadisha|/fr/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/hi/,history,music,saint-charbel-medal,saint-of-the-day,travel|/it/,annaya,biografia,music,pellegrinaggio,saint-charbel-medal,saint-of-the-day,travel,tutti-i-santi|/it/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/miracles/,,canonization,dafne-gutierrez,latest-register-entries,nohad-el-shami,raymond-nader|/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/pl/,annaya,biografia,music,pielgrzymka,saint-charbel-medal,saint-of-the-day,travel,wszystkich-swietych|/pl/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/pt/,annaya,biografia,music,peregrinacao,saint-charbel-medal,saint-of-the-day,todos-os-santos,travel|/pt/miracles/eucharistic/,,amsterdam,bolsena-orvieto,faverney,ivorra,lanciano,legnica,ludbreg,santarem,siena,sokolka|/ru/,annaya,annaya-tour,bekaa-kafra,biography,bkerke-maronite-patriarchate,cedars-of-god-lebanon,our-lady-of-lebanon-harissa,palomnichestvo,qadisha-valley,qannoubine-monastery,qozhaya-monastery,saint-charbel-hermitage,saint-charbel-medal,saint-charbel-places-lebanon,saint-charbel-trail,saint-of-the-day,travel|/th/,history,music,saint-charbel-medal,saint-of-the-day,travel|/zh-Hans/,annaya-tour,bekaa-kafra,bkerke-maronite-patriarchate,cedars-of-god-lebanon,our-lady-of-lebanon-harissa,pilgrimage,qadisha-valley,qannoubine-monastery,qozhaya-monastery,saint-charbel-hermitage,saint-charbel-medal,saint-charbel-places-lebanon,saint-charbel-trail,saint-of-the-day,travel,visit-annaya';
  var QUIET = '/,22nd-of-the-month,abouna-yaacoub-prayer,lebanese-mountain-prayers,litany-of-saint-charbel,mary-who-goes-ahead-prayer,massabki-brothers-prayer,mystery-meditation,powerful-secret-prayers,prayer-library,rosary-intro,rosary-minibook,rosary-prayer-coach,rosary-visual-guide,saint-charbel-chaplet,saint-charbel-novena,saint-charbel-novena-day-1,saint-charbel-novena-day-2,saint-charbel-novena-day-3,saint-charbel-novena-day-4,saint-charbel-novena-day-5,saint-charbel-novena-day-6,saint-charbel-novena-day-7,saint-charbel-novena-day-8,saint-charbel-novena-day-9,saint-charbel-prayer-for-a-miracle,saint-charbel-prayer-for-addiction,saint-charbel-prayer-for-anxiety,saint-charbel-prayer-for-depression,saint-charbel-prayer-for-family,saint-charbel-prayer-for-healing,saint-charbel-prayer-for-pregnancy,saint-charbel-prayer-for-students,saint-charbel-prayer-for-the-sick,saint-charbel-prayer-request,saint-charbel-prayers,saint-marina-qadisha-prayer,st-anthony-of-padua-prayer,st-augustine-of-hippo-prayer,st-francis-of-assisi-prayer,st-john-chrysostom-prayer,st-john-paul-ii-prayer,st-teresa-of-calcutta-prayer,terco-da-batalha|/ar/,22nd-of-the-month,lebanese-mountain-prayers,litany-of-saint-charbel,mary-who-goes-ahead-prayer,novena,powerful-secret-prayers,prayer-library,prayers,rosary,saint-charbel-chaplet,saint-charbel-prayer-for-a-miracle,saint-charbel-prayer-for-addiction,saint-charbel-prayer-for-anxiety,saint-charbel-prayer-for-depression,saint-charbel-prayer-for-family,saint-charbel-prayer-for-healing,saint-charbel-prayer-for-pregnancy,saint-charbel-prayer-for-students,saint-charbel-prayer-for-the-sick,terco-da-batalha|/de/,der-22-des-monats,gebete,novene|/en/,prayers|/es/,el-22-de-cada-mes,novena,oraciones|/fr/,22-du-mois,lebanese-mountain-prayers,mary-who-goes-ahead-prayer,neuvaine,powerful-secret-prayers,prieres,terco-da-batalha|/it/,il-22-del-mese,novena,preghiere|/mysteries/,glorious-1,glorious-2,glorious-3,glorious-4,glorious-5,joyful-1,joyful-2,joyful-3,joyful-4,joyful-5,luminous-1,luminous-2,luminous-3,luminous-4,luminous-5,sorrowful-1,sorrowful-2,sorrowful-3,sorrowful-4,sorrowful-5|/pl/,22-dnia-miesiaca,modlitwy,nowenna|/pt/,novena,o-dia-22-do-mes,oracoes|/ru/,22-chislo-mesyaca,molitvy,novena';
  /* tiers:end */

  var path = location.pathname.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '');
  /* Each list holds groups: a folder, then the page names in it. */
  function listed(list) {
    return list.split('|').some(function (group) {
      var names = group.split(','), folder = names.shift();
      return names.some(function (name) { return folder + name === path; });
    });
  }
  var tier = listed(FULL) ? 'full' : listed(AMBIENT) ? 'ambient' : listed(QUIET) ? 'quiet' : 'off';
  var root = document.documentElement, rtl = root.dir === 'rtl';
  if (tier === 'off' || root.classList.contains('sc-vigil')) return;

  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  var plain = window.matchMedia('(forced-colors:active)'), quit = [], gone = false;
  var link = navigator.connection || {};
  var frugal = link.saveData === true || /(^|-)2g$/.test(link.effectiveType || '');

  function make(name) {
    var el = document.createElement(/canvas|sky|cave|candles|trail/.test(name) ? 'canvas' : 'div');
    el.className = name;
    el.setAttribute('data-sc-vigil', '');
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  function add(parent, name, before) { return parent.insertBefore(make(name), before || null); }
  /* A script of ours. Each one is asked for once. */
  function load(name, done) {
    var script = document.createElement('script');
    script.src = '/' + name + '.js?v=1';
    script.onload = function () { done(true); };
    script.onerror = function () { done(false); };
    document.head.appendChild(script);
  }
  /* In a free moment of the page. */
  function free(f) { if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 400 }); else setTimeout(f, 60); }

  var sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/vigil.css?v=1';
  var styled = window.scStyled || free; /* Safari holds the styles of the page back while this one is on the way, and this one back for others. */
  sheet.onload = function () { styled(function () { try { keep(start); } catch (e) { undo(); } }, '--vg-look'); };
  sheet.onerror = function () { sheet.remove(); };
  styled(function () { document.head.appendChild(sheet); });

  /* Someone who reads keeps his line when the look arrives, or when room is made above. On the open sky the next page keeps its place. */
  function keep(change) {
    var mark = scrollY > 0 && document.elementFromPoint(innerWidth / 2, innerHeight / 2), own = scrollY - life.kept, top, back;
    if (mark && mark.closest('.topbar')) mark = null; /* The open menu lies over the page. */
    if (mark && /^(HTML|BODY|MAIN)$/.test(mark.tagName)) mark = pages().find(function (e) { return e.getBoundingClientRect().bottom > 0; });
    top = mark && mark.getBoundingClientRect().top;
    back = change();
    go(scrollY + (!back && mark ? mark.getBoundingClientRect().top - top : 0), own, !back);
  }
  /* This is no movement of the visitor, and the menu hears of it. fresh: from now on he is held here. */
  function go(to, own, fresh) {
    if (Math.abs(to - scrollY) > 0.5) scrollTo({ top: to, behavior: 'instant' });
    life.kept = scrollY - own;
    if (fresh && was.y) was = { y: scrollY, high: innerHeight, edges: edges() };
    dispatchEvent(new Event('vg-go'));
  }

  /* The place of a reader (D111). The browser knows only a number, and after a reload the rooms are closed. So each entry of the history remembers for this tab how the page lay,
     and it lies like that again in one frame with the look. */
  var ROOM = '185vh', meet = document.getElementById('start-here'), why = document.getElementById('why-people-pray'), snow = document.querySelector('.home-travel');
  var was = {}, home = null, known = true, entry = '', later = 0, hand = false; /* was: his place before a reload, until all has loaded or he moves. */
  function folds() { return Array.from(document.querySelectorAll('details')); }
  function write() {
    try {
      sessionStorage.setItem(entry, JSON.stringify({ y: life.top, high: land.high, edges: land.edges, open: pages().map(function (e) { return e.style.getPropertyValue('--vg-room'); }), glass: glass(), folds: folds().map(function (e) { return e.open; }) }));
    } catch (e) { /* No memory: the browser's own number stays. */ }
  }
  function read() {
    entry = 'vg-place' + (window.navigation && navigation.currentEntry ? navigation.currentEntry.key : location.href);
    try { return JSON.parse(sessionStorage.getItem(entry)); } catch (e) { /* As above. */ }
  }
  function remember() {
    if (was.y) return; /* The old place holds. */
    if (same() || !scenes[SKY]) note();
    write();
  }
  if (tier === 'full') {
    try { /* Was he here before? Half a second after the first picture he may have moved unseen. Then only a number of the browser counts: the old one, also with the saint of the day
             above it, the one of the same words, or the end of a page that is still too short. */
      var place = read(), paint = performance.getEntriesByType('paint')[0], saint = document.querySelector('[data-saint-id]');
      if (place && /reload|back/.test(performance.getEntriesByType('navigation')[0].type) && (!paint || performance.now() - paint.startTime < 500 || !scrollY || edges().map(function (v, n) {
        return Math.abs((place.edges[n] - place.y) / place.high - 0.5) < 1 && v - place.edges[n]; /* The ways of the edges near him. */
      }).concat(Math.min(0, root.scrollHeight - innerHeight - place.y), saint && saint.offsetTop < scrollY && saint.offsetHeight + 45).some(function (v) { return Math.abs(scrollY - place.y - v) < 48; }))) was = place;
    } catch (e) { /* As above. */ }
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (name) { /* root: the scroll bar. */
      addEventListener(name, function (e) { hand = !covered() && (e.target === root || /^(wheel|touchmove|9|3[2-9]|40)$/.test(e.keyCode || e.type)); }, { passive: true });
    });
    addEventListener('scroll', function () {
      if (was.y && (hand || was.lay === String(edges()) && Math.abs(scrollY - again(was)) > 48)) was = {}; /* He goes on by himself. */
      known = !home; clearTimeout(later); later = setTimeout(remember, 400); /* A tab says no farewell. */
    }, { passive: true });
    addEventListener('pagehide', function () { remember(); over(); });
    addEventListener('popstate', leaving);
    addEventListener('hashchange', arriving);
  }
  /* All that was open is open again. The browser would set its own number once more when all has loaded. */
  function recall() {
    var list = pages();
    if (typing() || was.edges.length !== 2 * list.length) { was = {}; return; }
    history.scrollRestoration = 'manual';
    folds().forEach(function (e, n) { if (was.folds[n]) e.open = true; });
    if (scenes[SKY]) {
      list.forEach(function (e, n) { if (was.open[n]) put(e, '--vg-room', was.open[n]); });
      if (was.open[list.length - 1]) root.classList.add('vg-wax'); /* As below the grotto. */
      if (was.glass && why.style.getPropertyValue('--vg-room')) cover();
    }
    return true;
  }
  /* He stands there until all has loaded and found its size. */
  function hold(times) {
    if (was.y && !life.held && !typing()) {
      go(again(was), scrollY - life.kept);
      was.lay = String(edges());
      lay();
      dawn();
    }
    if (times) requestAnimationFrame(function () { hold(times - (document.readyState === 'complete')); }); else over();
  }
  function over() {
    was = {};
    history.scrollRestoration = 'auto';
  }
  /* On the way back to a place on this page rooms may have opened above it. */
  function leaving() {
    if (same()) land.edges = edges(); /* The address has just opened a fold. */
    if (known && land.high && !was.y) write();
    over(); /* A new entry inherits 'manual'. */
    known = false; /* The number belongs to the place before until the page moves. */
    home = read(); /* A new entry has none. */
  }
  function arriving() {
    requestAnimationFrame(function () { /* What opens with the address is open by then. */
      var to = window.navigation ? 0 : document.getElementById(location.hash.slice(1));
      if (home && !(to && Math.abs(to.getBoundingClientRect().top) < innerHeight)) go(again(home), scrollY - life.kept); /* An older browser: a link has just led there. */
      home = null;
    });
  }

  /* With the dark glass comes the night: dark ground, until the cave is drawn. */
  var ground = null, late = false;
  function glass(on) { return on === undefined ? root.hasAttribute('data-vg-cave') : root.toggleAttribute('data-vg-cave', on); }
  function cover() {
    glass(true);
    ground = add(document.body, 'vg-ground');
    if (!scenes[CAVE]) enter(CAVE, { wake: dawn, calm: unearth, leave: unearth, survey: lay });
  }
  function lay() {
    if (!ground) return;
    var from = meet.offsetTop + meet.offsetHeight + innerHeight * 0.3;
    ground.style.top = from + 'px';
    ground.style.height = snow.offsetTop - from + 'px';
  }
  /* Does night stand under the menu? Only our own word is taken back: the grotto says the same. */
  function dim(dark) {
    if (dark !== late) if (dark) root.setAttribute('data-act', 'night'); else root.removeAttribute('data-act');
    late = dark;
  }
  function dawn() {
    if (!ground) return;
    var q = ground.getBoundingClientRect();
    dim(q.top < innerHeight * 0.2 && q.bottom > innerHeight * 0.14);
  }
  /* The cave is drawn. Or it cannot come, and it is day again. */
  function unearth(drawn) {
    if (ground) ground.remove();
    ground = null;
    if (drawn === true) return;
    dim(false);
    keep(function () { glass(false); });
    if (why) room([why], '', true);
  }

  /* Final: nothing that is still loading or compiling may come back afterwards. */
  function undo() {
    gone = true;
    quit.forEach(function (f) { try { f(); } catch (e) { /* Already stopped. */ } });
    root.classList.remove('sc-vigil', 'vg-earth');
    ['data-vigil', 'data-vg-kind', 'data-vg-page', 'data-vg-light', 'data-vg-wide', 'data-vg-big', 'data-vg-glory', 'data-vg-still', 'data-vg-cave'].forEach(function (a) { root.removeAttribute(a); });
    GLORY.forEach(function (name) { root.style.removeProperty(name); });
    document.querySelectorAll('[data-sc-vigil]').forEach(function (el) { el.remove(); });
  }

  /* Wide layouts need a window of 62.5 text sizes: enlarged text gets one column. */
  function fitText() {
    measure();
    watch([add(document.body, 'vg-probe')], measure);
  }
  function measure() {
    var size = parseFloat(getComputedStyle(root).fontSize);
    root.toggleAttribute('data-vg-wide', innerWidth >= 62.5 * size);
    root.toggleAttribute('data-vg-big', size > 20); /* The margins are full of words then: no light at the page edge. */
  }

  /* Where words, controls and pictures are. Light may only use what is left. */
  function taken(box, within, more) {
    var o = box.getBoundingClientRect(), found = [], walk = document.createTreeWalker(within, NodeFilter.SHOW_TEXT), range = document.createRange(), n;
    function note(q) { if (q.width > 1 && q.height > 1) found.push({ l: q.left - o.left, t: q.top - o.top, r: q.right - o.left, b: q.bottom - o.top }); }
    while ((n = walk.nextNode())) {
      if (!n.data.trim()) continue;
      range.selectNodeContents(n);
      Array.from(range.getClientRects()).forEach(note);
    }
    within.querySelectorAll('a.btn,button,.home-hero-quick>a,img,video:not(.home-hero-media),picture,iframe,input' + (more || '')).forEach(function (el) { note(el.getBoundingClientRect()); });
    return found;
  }
  function empty(list, l, t, r, b, gap) {
    return list.every(function (q) { return q.r + gap <= l || q.l - gap >= r || q.b + gap <= t || q.t - gap >= b; });
  }

  function start() {
    /* The pilgrims' film does not belong to this look (D29). It is not loaded. */
    var film = document.querySelector('.home-hero-media');
    if (film) { film.removeAttribute('data-src-mp4'); film.textContent = ''; film.load(); }
    if (plain.matches || gone) return;
    if (plain.addEventListener) plain.addEventListener('change', function () { if (plain.matches) undo(); });
    fitText();
    root.setAttribute('data-vigil', tier);
    /* Text pages share one layout. A translation is styled like its English twin. */
    var body = document.body, main = document.querySelector('main.site-shell:not(.media-hub):not(.gallery-page)');
    if (tier !== 'full' && main && main.querySelector('.hero') && !/travel-page|eucharistic|shelf/.test(body.className)) root.setAttribute('data-vg-kind', 'text');
    var twin = document.querySelector('link[hreflang="en"]') || document.querySelector('link[rel="canonical"]');
    var slug = twin ? twin.getAttribute('href').replace(/^https?:\/\/[^/]+\//, '') : '';
    root.setAttribute('data-vg-page', slug);
    /* Each family has its own light (D17). */
    root.setAttribute('data-vg-light', /prayer|novena|litany|chaplet|rosary|22nd|terco/.test(slug) ? 'flame' : /^(st-|blessed|saints|saint-marina|abouna|massabki|all-saints)/.test(slug) ? 'halo' : /history|encyclopedia|tomb|hermitage|relics|feast|canoniz|how-did|saint-charbel$/.test(slug) ? 'window' : 'rays');
    root.classList.add('sc-vigil');
    if (tier === 'full') {
      var hero = document.querySelector('.home-hero-v2');
      if (!frugal) live();
      if (hero && !frugal) rosary(hero);
      cord();
      if (hero && !frugal && !calm.matches && window.WebGL2RenderingContext) heavens(hero); else root.setAttribute('data-vg-still', '');
    } else {
      var place = document.querySelector('main:not(.media-hub):not(.gallery-page)'), head = place && place.querySelector('.hero'); /* Those two have their own halo. */
      if (head && getComputedStyle(head).getPropertyValue('--room')) { if (!frugal && window.WebGL2RenderingContext) load('prayer-room', function () {}); } /* The stylesheet knows the pages that open in the cave of prayer. That room has its own lamp. */
      else {
        var open = document.querySelector('main > .hero');
        if (open && getComputedStyle(open).getPropertyValue('--sky')) { if (frugal) ; else if (window.WebGL2RenderingContext) load('living-sky', function () {}); else root.classList.add('sc-sky-still'); } /* Clouds, a halo, a sunrise or the window of a chapel. */
        else if (head && !body.classList.contains('travel-page')) glory(head); /* Light pages: a cream light would look like a stain. */
      }
    }
    if (tier === 'full') {
      kindle();
      candle();
      if (!frugal && !calm.matches) trail();
      var back = was.y && recall();
      hold(9);
      note();
      return back;
    }
  }

  /* The glory takes the largest empty circle near a title, or does not appear. The stylesheet paints it. */
  var GLORY = ['--vg-gx', '--vg-gy', '--vg-gs'];
  function glory(head) {
    var before = '';
    function place() {
      var w = head.clientWidth, h = Math.min(head.clientHeight, innerHeight), list = taken(head, head, w > 820 ? ',h1,p' : ''), key = JSON.stringify([w, h, list.length, list[0], list[list.length - 1]]);
      if (key === before) return;
      before = key;
      var style = getComputedStyle(head), best = null, roof = Math.max(0, -parseFloat(style.marginTop)); /* The floating bar lies over the upper edge. */
      for (var size = Math.min(290, w * 0.24); size >= 58 && !best; size -= 8) {
        for (var y = size * 0.8 + roof; y <= Math.min(h - size, size * 0.8 + roof + 260) && !best; y += 14) {
          for (var x = w - size; x >= w * 0.4; x -= 14) {
            var cx = rtl ? w - x : x;
            if (clearCircle(list, cx, y, size + 6)) { best = [cx, y, size]; break; }
          }
        }
      }
      root.toggleAttribute('data-vg-glory', !!best);
      if (best) [best[0] - best[2], best[1] - best[2], best[2] * 2].forEach(function (v, n) { root.style.setProperty(GLORY[n], v + 'px'); });
    }
    place();
    watch([head, head.querySelector('.hero-figure')], place); /* A late picture moves the free space. */
  }
  function clearCircle(list, x, y, size) {
    return list.every(function (q) {
      var dx = Math.max(q.l - x, 0, x - q.r), dy = Math.max(q.t - y, 0, y - q.b);
      return dx * dx + dy * dy >= size * size;
    });
  }
  function watch(boxes, again, slides) {
    var queued = 0;
    function soon() { if (!queued) queued = requestAnimationFrame(function () { queued = 0; again(); }); }
    if ('ResizeObserver' in window) { var ro = new ResizeObserver(soon); boxes.forEach(function (b) { if (b) ro.observe(b); }); }
    addEventListener('resize', soon, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    if (slides) slides.addEventListener('transitionend', function (e) { if (e.target.matches('.reveal')) soon(); }); /* Words that slid in have found their place. */
  }

  /* Text is never hidden while waiting. */
  function kindle() {
    var marks = document.querySelector('main').querySelectorAll('h2,.doors-card,.home-portrait,.home-travel-card,.home-medal-card,.promo-card');
    if (!('IntersectionObserver' in window)) return;
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('vg-lit'); seen.unobserve(e.target); }
      });
    }, { rootMargin: '0% 0% -12%' });
    marks.forEach(function (m) { seen.observe(m); });
  }

  /* A soft light that follows the pointer across a card. */
  function candle() {
    if (!window.matchMedia('(hover:hover)').matches || !window.matchMedia('(pointer:fine)').matches) return;
    var cards = '.doors-card,.promo-card,.home-travel-card,.home-medal-card,.home-gallery-card,.home-letter,.monthly-prayer,.sc-latest-episode-card,.home-portrait,.card';
    var queued = 0, event = null, lean = null, pictures = '.doors-card,.promo-card,.home-medal-card,.home-gallery-card,.home-portrait';
    document.addEventListener('pointermove', function (e) {
      if (away || calm.matches || plain.matches) return;
      event = e;
      if (!queued) queued = requestAnimationFrame(function () {
        queued = 0;
        var card = event.target.closest && event.target.closest(cards);
        if (!card) { if (lean) lean.classList.remove('vg-lean'); lean = null; return; }
        var r = card.getBoundingClientRect();
        card.style.setProperty('--vx', Math.round(event.clientX - r.left) + 'px');
        card.style.setProperty('--vy', Math.round(event.clientY - r.top) + 'px');
        if (lean !== card) { if (lean) lean.classList.remove('vg-lean'); lean = card; }
        if (!card.matches(pictures) || card.contains(document.activeElement)) return void card.classList.remove('vg-lean');
        card.classList.add('vg-lean');
        /* The edge under the pointer comes nearer, so it cannot slip away from the mouse. */
        card.style.setProperty('--ry', ((0.5 - (event.clientX - r.left) / r.width) * 6).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (((event.clientY - r.top) / r.height - 0.5) * 4).toFixed(2) + 'deg');
      });
    }, { passive: true });
  }

  /* A card that holds the keyboard focus stands still. */
  document.addEventListener('focusin', function (e) {
    var card = e.target.closest && e.target.closest('.vg-lean');
    if (card) card.classList.remove('vg-lean');
  });

  /* One life for all that moves (D62). One heartbeat draws the scenes in this order. They share the clock, the hand and the sleep, and each may say that it hides what is behind it.
     Tired: a device too slow for the sky. Then everything rests. */
  var ROOMS = 0, CAVE = 1, SKY = 2, ROSARY = 3, CANDLES = 4, EDGE = 5;
  var life = { usual: 17, clock: 0, moved: 0, until: 0, scrolled: 0, top: 0, kept: 0, held: false, tired: false, x: 0, y: 0, at: -9e9, px: 0, py: 0, hides: [] };
  var scenes = [], turns = [], turn = 0, last = 0, beat = 0;
  /* A scene brings what it does to wake, to rest, with less motion, and to leave for good. */
  function enter(who, scene) { scenes[who] = scene; quit.push(scene.leave); }
  function tell(what, e) { scenes.forEach(function (scene) { if (scene[what]) scene[what](e); }); }
  function next(who, draw) {
    turns[who] = draw;
    if (!turn) turn = requestAnimationFrame(heartbeat);
    return true;
  }
  function rest(who) {
    delete turns[who];
    if (turn && !turns.some(Boolean)) { cancelAnimationFrame(turn); turn = 0; }
  }
  /* Nothing runs in a hidden tab, nor under the open menu, which covers the window. */
  var away = false;
  function covered() { return document.hidden || root.classList.contains('sc-menu-open'); }
  function heartbeat(now) {
    var due = turns;
    turn = 0; turns = [];
    if (away = covered()) return tell('rest');
    if (calm.matches) return tell('calm'); /* A browser may drop the change event while the page scrolls. */
    life.clock += Math.min(0.05, (life.gap = now - last) / 1000) * breath(now);
    last = now;
    due.forEach(function (draw, who) { if (who === life.solo || !due[life.solo]) draw(now); else next(who, draw); });
  }
  /* All rest 45 seconds after the last movement, and slow down before. */
  function breath(now) { return part((life.until - now) / 2000); }
  function part(x) { return Math.max(0, Math.min(1, x)); }
  /* While nobody moves, half the frames are enough, the same ones for all. */
  function spare(now) {
    if (now - life.moved < 1500) return false;
    if (now !== beat && now - beat < 30) return true;
    beat = now;
    return false;
  }
  /* Told how long the pictures take, it says how long when that is too much, and -1 when a smaller picture was no help: then it is the pace of the browser,
     and the fine picture comes back (D110). */
  function strain() {
    var sum = 0, n = 0, before = 0;
    return function (gap) {
      if (gap > 0 && gap < 200) { sum += Math.min(gap, 70); n++; }
      if (n < 20) return 0;
      var mean = sum / n, was = before;
      sum = n = before = 0;
      if (was && mean > 0.85 * was && mean < 40) { life.usual = mean; return -1; }
      if (mean < 0.8 * life.usual) life.usual = Math.max(17, mean);
      return mean > 1.4 * life.usual ? before = mean : 0;
    };
  }
  /* For a while everything is shown at the full rate. */
  function stay(more) { life.moved = Math.max(life.moved, performance.now() + more); }
  function wake(e) {
    var rests = away;
    if (away = covered()) return rests || tell('rest'); /* A hand on the menu wakes nothing. */
    life.until = performance.now() + 45000;
    tell('wake', e);
  }
  function stir(e) {
    var p = e.touches ? e.touches[0] || {} : e, now = performance.now();
    if (/^touch/.test(e.type)) life.held = !!(e.touches && e.touches[0]);
    if (e.type === 'scroll') { life.scrolled = now; if (same()) life.top = scrollY; }
    if (p.clientX !== undefined) { life.x = p.clientX; life.y = p.clientY; life.at = now; }
    if (e.pointerType === 'mouse') { life.px = p.clientX / innerWidth * 2 - 1; life.py = p.clientY / innerHeight * 2 - 1; }
    life.moved = Math.max(life.moved, now);
    wake(e);
  }
  function live() {
    ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (name) { addEventListener(name, stir, { passive: true }); });
    document.addEventListener('visibilitychange', wake);
    new MutationObserver(function () { /* The menu, or a scene for which the light at the edge makes way. */
      if (covered() === away) return void (away || !scenes[EDGE] || scenes[EDGE].wake());
      wake({ type: 'visibilitychange' });
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
    if (calm.addEventListener) calm.addEventListener('change', function () { if (calm.matches) tell('calm'); });
  }

  /* One list of the pages and of the words on the open sky, for all scenes. In pixels of the page without any movement. */
  var land = { pages: [], words: [], edges: [], high: 0, wide: 0 };
  function pages() { return tier === 'full' ? Array.from(document.querySelector('main').children).concat(document.querySelector('.footer') || []).filter(function (e) { return e.offsetHeight >= 40; }) : []; }
  /* The upper and the lower edge of each page, from the top down. */
  function edges() { return pages().reduce(function (all, e) { return all.concat(e.offsetTop, e.offsetTop + e.offsetHeight); }, []); }
  /* Still the same window? The event of a new one may come later than another reason to look. */
  function same() { return innerHeight === land.high && innerWidth === land.wide; }
  function survey() { if (land.high && !same()) turned(); else record(); }
  function note() {
    land.edges = edges();
    land.high = innerHeight;
    land.wide = innerWidth;
    life.top = scrollY;
  }
  function record() {
    if (gone) return;
    note();
    land.pages = pages().map(function (e) {
      return { e: e, l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight };
    });
    land.words = [];
    document.querySelectorAll('.cinematic-content,.follow-us,.sc-latest-episode-credit').forEach(function (e) { land.words = land.words.concat(taken(root, e)); });
    for (var n = scenes.length; n--;) if (scenes[n] && scenes[n].survey) scenes[n].survey(); /* From the grotto up: the doves have to know where the dusk begins. */
  }

  /* Rooms of free sky above a page. They open and close only where nobody sees it: below the window, or above it while the page lies still (D65). */
  var rooms = [], tried = 0, wide = window.matchMedia('(pointer:fine)'); /* A phone would fit its window to a page that is wider for a moment. */
  function room(list, size, now, tail) {
    rooms = rooms.filter(function (r) { return list.indexOf(r.e) < 0; });
    list = list.filter(function (e) { return e.style.getPropertyValue('--vg-room') !== size; }).map(function (e) { return { e: e, size: size, old: e.style.getPropertyValue('--vg-room'), tail: tail }; });
    if (!list.length) return;
    if (!now) {
      rooms = rooms.concat(list);
      return next(ROOMS, settle);
    }
    keep(function () { build(list, 'size'); });
    survey();
  }
  function build(list, which) { list.forEach(function (r) { put(r.e, '--vg-room', r[which]); }); }
  /* After a reload the room of the candles was open again, but they cannot come. */
  function vacate() {
    root.classList.remove('vg-wax');
    room(pages().slice(-1), '', true);
  }
  /* Without gliding: with reduced motion the site gives everything a very short transition, and the line would jump. */
  function put(e, name, value) {
    e.style.transition = 'none';
    e.style.setProperty(name, value);
    requestAnimationFrame(function () { e.style.transition = ''; });
  }
  function typing() { return (document.activeElement || root).matches('input,textarea,select'); }
  function settle(now) {
    var H = innerHeight, y = scrollY, below = [], above = [];
    rooms = rooms.filter(function (r) {
      var top = r.e.getBoundingClientRect().top, end = (r.tail || r.e).getBoundingClientRect();
      return !(top > H + 220 ? below.push(r) : (r.tail ? end.bottom : top) <= 0 && above.push(r)); /* The mist and the shadow of a page reach up that far. */
    });
    build(below, 'size');
    /* The titles in view have drawn their threads by now. */
    if (above.length && tried !== life.scrolled && now - life.scrolled > 1800 && !life.held && !typing() && (wide.matches || document.body.scrollWidth <= innerWidth)) {
      tried = life.scrolled;
      root.style.overflowX = 'visible'; /* With two clips, on the page and its body, a browser takes this for a layout shift. */
      setTimeout(function () { root.style.overflowX = ''; }, 90);
      keep(function () { build(above, 'size'); });
      y = scrollY - y;
      if (Math.abs(y) >= H) {
        veil(document.querySelectorAll('main > *, .footer'), y, H);
        below = above;
        above = [];
      } else keep(function () { build(above, 'old'); });
    }
    rooms = rooms.concat(above);
    if (below.length) survey();
    if (rooms.length && breath(now)) next(ROOMS, settle);
  }
  /* It also counts far pages that clip their pictures. For these frames they are see-through. */
  function veil(list, from, H) {
    Array.from(list).forEach(function (e) {
      var q = e.getBoundingClientRect();
      if (q.bottom <= from || q.top >= from + H) return;
      if (q.bottom > 0 && q.top < H) return veil(e.children, from, H);
      put(e, 'opacity', 0);
      setTimeout(put, 90, e, 'opacity', '');
    });
  }

  /* The same place in another layout: the middle of the window is as far through the same page, or through the same room between two. The end stays the end.
     scene: only rooms count, because the browser has found the words by itself. */
  function again(was) {
    var now = edges(), old = was.edges, last = old.length - 1, middle = was.y + was.high / 2, n = old.findIndex(function (v) { return v > middle; });
    if (was.y < 2 || String(now) === String(old)) return was.y;
    if (now.length !== old.length) return scrollY;
    if (was.y + was.high > old[last] - 2) return now[last] - innerHeight;
    if (was.scene && (n % 2 || !pages()[n / 2].style.getPropertyValue('--vg-room'))) return life.top;
    return now[n - 1] + (middle - old[n - 1]) / (old[n] - old[n - 1]) * (now[n] - now[n - 1]) - innerHeight / 2;
  }
  /* A turned phone, or a window of another size. In a room the browser has no words to hold on to. Open rooms take their new size at once. Until somebody moves the page,
     its place is the one before the first turn. Some phones go to their own place once more afterwards. */
  var spot = null;
  function turned() {
    var own = scrollY;
    measure();
    if (String(edges()) === String(land.edges)) return record(); /* Only the bars of the browser came or went. */
    if (!spot || moved()) spot = { y: life.top, high: land.high, edges: land.edges };
    spot.time = performance.now();
    spot.own = own;
    spot.scene = Math.abs(own - life.top) > 1;
    record();
    rooms = rooms.filter(function (r) { if (r.old) build([r], 'size'); return !r.old; });
    record();
    back();
    setTimeout(function () { if (!moved() && !life.held && !typing()) back(); }, 600);
  }
  /* By a hand, or to a place that is neither ours nor the phone's own. */
  function moved() { return life.at > spot.time || Math.abs(life.top - spot.now) > 2 && (wide.matches || Math.abs(life.top - spot.own) > innerHeight / 3); }
  function back() {
    go(again(spot), life.top - life.kept, true);
    spot.now = life.top = scrollY;
  }

  /* Where the rosary and the sun hang, in parts of the window and in hero pixels. */
  var crest = { x: 0.5, y: 0.2, cx: 0, cy: 0, r: 0, sun: 0, yaw: 0, spread: 1, flare: 0, dir: 1 };
  var engine = null;
  /* vigil3d.js is asked for once and shared by the rosary and the sky. */
  function withEngine(done) {
    if (!engine) {
      engine = { state: 0, waiting: [] };
      load('vigil3d', function () {
        engine.state = window.scVigil3D ? 1 : -1;
        engine.waiting.splice(0).forEach(function (f) { setTimeout(f, 0, engine.state > 0); }); /* One after the other, so that the page can breathe. */
      });
    }
    if (engine.state) done(engine.state > 0); else engine.waiting.push(done);
  }

  /* After the sky and the rosary the cave is prepared in free moments, then the candles, before anyone scrolls: he may jump to the end. */
  var births = 2, waxed = false;
  function born() {
    if (--births) return;
    free(cave);
    enter(ROOMS, { wake: function () { if (rooms.length) next(ROOMS, settle); }, leave: function () { rooms = []; } });
    setTimeout(follow, 2600);
  }
  /* The cave is there, or cannot come. */
  function follow() {
    if (!waxed) free(candles);
    waxed = true;
  }

  /* The living sky. Each gap between two sections is a pass between two towers of cloud. Where it cannot run, the painted sky stays. */
  function heavens(hero) {
    var canvas = make('vg-sky'), sky = null, going = false, last = 0, risen = false, W = 0, H = 0, left = false;
    var bar = document.querySelector('.topbar'), tap = null, press = null, gaps = [], full = [], closed = [], place = 0, ahead = 0, places = [], beside, head = 0, low = 0, base = 0;
    function pause() { rest(SKY); going = false; last = 0; }
    function leave() {
      left = true;
      pause();
      var old = sky;
      sky = null;
      canvas.remove();
      root.setAttribute('data-vg-still', ''); /* The photograph of the monastery stands in for the clouds. */
      if (births > 0 || ground) unearth();
      if (births > 0) vacate();
      if (old) old.destroy();
    }
    enter(SKY, { wake: wake, rest: pause, calm: leave, leave: leave, survey: chart });
    function size() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (w === W && h === H) return;
      sky.resize({ w: W = w, h: H = h, scale: Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.6e6 / (w * h))) });
    }
    /* The gaps between the sections, and the towers gone by at each. */
    function chart() {
      if (!sky) return;
      var foot = 0, y = 0, way = 0;
      gaps = [[0, 0]];
      land.pages.forEach(function (q) {
        var middle = (foot + q.t - innerHeight) / 2;
        if (q.e.matches('.footer')) return;
        if (foot && middle > y + 90) {
          way += Math.max(1, Math.round((middle - y) / innerHeight));
          gaps.push([y = middle, way - 0.35]);
        }
        foot = q.b;
      });
      /* What is in the way of a dove, in pixels of the opening: also the cave and the dusk. */
      base = hero.getBoundingClientRect().top + scrollY;
      closed = lie(land.words);
      if (meet && why && why.style.getPropertyValue('--vg-room') && snow) closed.push({ l: 0, r: W, t: meet.offsetTop + meet.offsetHeight * 0.4 - base, b: snow.offsetTop - base });
      if (life.dusk) closed.push({ l: 0, r: W, t: life.dusk - base, b: 1e6 });
      full = closed.concat(lie(land.pages.filter(function (q) { return q.e !== hero; })));
      /* Free sky for the doves: in the opening, in every gap, and beside the pages of a wide window. */
      var known = places;
      head = bar ? bar.offsetHeight : 0;
      low = innerHeight;
      places = [];
      seek(head - base, low - base);
      if (!places.length && crest.r) places.push({ x: crest.cx, y: crest.sun, w: crest.r * 1.4, h: crest.r }); /* Within the loop. */
      land.pages.forEach(function (q, n) { if (n) seek(land.pages[n - 1].b - base, q.t - base); });
      if (!places.length) places.push({ x: W / 2, y: H / 2 - base, w: W, h: H });
      /* A place that only moved a little is still the same one, so the doves in it stay. */
      places = places.map(function (r) { return Object.assign(known.find(function (k) { return Math.abs(k.x - r.x) + Math.abs(k.y - r.y) < 60; }) || r, r); });
      var edge = lie(land.pages).reduce(function (m, q) { return q.r - q.l > W - 40 ? m : Math.min(m, rtl ? q.l : W - q.r); }, W);
      if (risen) ahead += Math.round(place - goal()[0]); /* Room made above the visitor is no flight. */
      beside = edge > 170 && { x: rtl ? edge / 2 : W - edge / 2, y: (H + head) / 2, w: edge, h: (H - head) * 0.6 };
    }
    function lie(list) { return list.map(function (q) { return { l: q.l, t: q.t - base, r: q.r, b: q.b - base }; }); }
    /* The widest free place between two heights. */
    function seek(roof, foot) {
      var best = 30, near = full.filter(function (q) { return q.b > roof && q.t < foot; }), x, y, s, at;
      function clear(l, r) { return l > W * -0.06 && r < W * 1.06 && y - s > roof && y + s < foot && empty(near, l, y - s, r, y + s, 8); }
      for (y = roof + 40; y < foot; y += 10) for (x = W / 16; x < W; x += W / 16) {
        for (s = best + 8; clear(x - s * 1.3, x + s * 1.3); s += 8) { best = s; at = { l: x - s * 1.3, y: y, r: x + s * 1.3 }; }
      }
      if (!at) return;
      y = at.y; s = best;
      while (at.l > 0 && clear(at.l - 20, at.l)) at.l -= 20;
      while (at.r < W && clear(at.r, at.r + 20)) at.r += 20;
      places.push({ x: (at.l + at.r) / 2, y: y, w: at.r - at.l, h: best * 2 });
    }
    /* For the flight: towers passed, part of the page read, and how much of the opening is still in view. */
    function goal() {
      var room = root.scrollHeight - innerHeight, y = scrollY, n = 1;
      while (n < gaps.length - 1 && gaps[n][0] < y) n++;
      var a = gaps[n - 1], b = gaps[n] || [innerHeight, 1];
      return [ahead + a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]), part(y / Math.max(1, room)), Math.max(0, 1 - y / Math.max(1, hero.offsetHeight * 0.8))];
    }
    function draw(now, dt) {
      var age = now - life.at, to = goal();
      place = to[0];
      sky.draw({
        clock: life.clock, energy: breath(now), dt: dt, gap: dt && life.gap, now: now, to: to, aim: [life.px, life.py], x: crest.x, y: crest.y * innerHeight / H, tap: tap, top: hero.getBoundingClientRect().top, words: closed, pages: full, rooms: places, beside: beside, base: base, head: head, foot: low, rosary: crest,
        hand: age < 6000 && { x: life.x, y: life.y, on: age < 1500 ? 1 : 0, fear: Math.max(0, 1 - age / 1600) } /* The doves make way for it. */
      });
    }
    function still() { try { draw(performance.now(), 0); } catch (e) { leave(); } }
    function tick(now) {
      going = false;
      if (!sky) return;
      var behind = life.heavy || life.hides.some(Boolean); /* Nothing is drawn behind a full cave or the grotto. */
      if (last && spare(now)) return void (going = next(SKY, tick));
      var dt = last ? Math.min(0.04, (now - last) / 1000) : 0.016;
      last = now;
      if (!risen) { risen = true; stay(3700); } /* The arrival is shown at the full rate. */
      if (behind) place = goal()[0]; else try { draw(now, dt); } catch (e) { return leave(); }
      if (sky.slow) { life.tired = true; tell('slow'); } /* Too slow a device: the last picture stays, and everything rests. */
      if (breath(now) && !life.tired) going = next(SKY, tick); else last = 0;
    }
    function wake() { if (sky && !life.tired && !going) going = next(SKY, tick); }
    function listen() {
      addEventListener('resize', function () { if (sky) { size(); survey(); still(); stir({}); } }, { passive: true });
      watch([hero, hero.parentNode, document.querySelector('.footer')], survey, hero.parentNode);
      /* A short touch on the open sky puts a candle out or lights it, or sends light through the clouds. */
      function touched(e) { return life.find && /^(HTML|BODY|MAIN)$/.test(e.target.tagName) && life.find(e.pageX, e.pageY); }
      addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') root.classList.toggle('vg-near', !!touched(e)); }, { passive: true });
      addEventListener('pointerdown', function (e) { press = e.isPrimary && e.target.matches('html,body,main,.home-hero-v2,.home-hero-v2>*') && e; }, { passive: true });
      addEventListener('pointerup', function (e) {
        if (!press || e.timeStamp - press.timeStamp > 500 || Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 12) return;
        var it = touched(e);
        stir(e);
        if (it) life.use(it); else tap = { x: e.clientX, y: e.clientY, time: performance.now() };
      }, { passive: true });
    }
    function rise() {
      if (calm.matches) leave(); /* Asking takes the change event away. */
      if (left) return;
      withEngine(function (ok) {
        if (left) return;
        try {
          var made = ok && window.scVigil3D.sky(canvas);
          if (!made) return leave();
          made.onLost = leave;
          (function compile() {
            try {
              if (calm.matches || plain.matches) leave();
              if (left || gone) return void made.destroy();
              var done = made.ready();
              /* A quick device will show the cave soon. Its room opens at once, on the dark ground of a reload, so that a hard first flick does not miss it. */
              if (window.scVigil3D.quick && !glass() && why && why.getBoundingClientRect().top > innerHeight * 1.3) { room([why], ROOM, true); cover(); lay(); }
              if (!done) return void requestAnimationFrame(compile);
              sky = made;
              document.body.insertBefore(canvas, document.body.firstChild);
              size();
              survey();
              still();
              listen();
              life.until = performance.now() + 45000;
              wake();
              born();
            } catch (e) { made.destroy(); leave(); }
          })();
        } catch (e) { leave(); }
      });
    }
    setTimeout(rise, 24); /* One beat after the rosary starts, so no task crosses 50 ms. */
  }

  /* A round point of light, drawn once. */
  function sprite(size, stops) {
    var c = document.createElement('canvas'), g = c.getContext('2d'), h = size / 2;
    c.width = c.height = size;
    var f = g.createRadialGradient(h, h, 0, h, h, h);
    stops.forEach(function (s) { f.addColorStop(s[0], s[1]); });
    g.fillStyle = f; g.fillRect(0, 0, size, size);
    return c;
  }

  /* The cave of prayer, from Meet him to the snow, with Why people pray and the candle in it. */
  function cave() {
    var prayer = document.getElementById('monthly-prayer'), view = document.querySelector('.home-travel-photo'), guide = prayer && prayer.querySelector('details'), sky = document.querySelector('.vg-sky'), canvas = make('vg-cave'), bar = document.querySelector('.topbar');
    var scene = null, ready = false, left = false, going = false, shown = 0, last = 0, at = 0, fine = 1, finer = 1, judge = strain(), box = '', soft = 0, pan = 0, near = 0, flareAt = -9e9, edge = 0;
    if (!meet || !why || !prayer || !snow || !view || !sky || gone || life.tired || calm.matches) { unearth(); return follow(); }
    function ss(a, b, x) { x = part((x - a) / (b - a)); return x * x * (3 - 2 * x); }
    function onToggle() {
      if (left) return;
      survey();
      if (guide.open && ready && glass()) { flareAt = performance.now(); stay(1800); wake({}); }
    }
    if (guide) guide.addEventListener('toggle', onToggle);
    function pause() { rest(CAVE); going = life.heavy = life.hides[CAVE] = false; last = 0; }
    function leave(softly) {
      if (left) return;
      left = true;
      pause();
      dim(false);
      life.cave = false;
      unearth(true);
      if (guide) guide.removeEventListener('toggle', onToggle);
      keep(function () { glass(false); });
      room([why], '', softly !== true, prayer);
      canvas.remove();
      if (scene) scene.destroy();
      follow();
    }
    enter(CAVE, { wake: look, rest: pause, calm: leave, leave: leave, slow: function () { leave(true); }, survey: function () { lay(); look(); } });
    canvas.addEventListener('webglcontextlost', leave);
    canvas.style.display = 'none';
    if (why.getBoundingClientRect().top < 0) follow(); /* Opened further down: the candles are nearer. */
    load('vigil-cave', function (ok) {
      try {
        if (calm.matches || plain.matches) leave();
        if (!left) scene = ok && window.scVigilCave.create(canvas, innerWidth < 700);
        if (left || !scene) return leave();
        /* This device can show it, so its room may open. */
        room([why], ROOM, false, prayer);
        document.body.insertBefore(canvas, sky.nextSibling);
        look();
      } catch (e) { leave(); }
    });
    function look() {
      if (left) return;
      if (!ready) dawn();
      if (!scene) return;
      var H = innerHeight, top = meet.getBoundingClientRect().bottom, open = why.getBoundingClientRect().top, pEnd = prayer.getBoundingClientRect().bottom, end = snow.getBoundingClientRect().top;
      /* Both cards wear dark glass only while the cave can draw behind them. It changes where nobody sees it. */
      if (ready && !glass() && why.style.getPropertyValue('--vg-room') && (open > H || pEnd <= 0)) {
        if (pEnd <= 0) keep(function () { glass(true); }); else glass(true);
        soft = top < H && end > 0 ? 900 : 0; /* It comes softly only where someone already looks. */
        requestAnimationFrame(survey);
      }
      if (ready && (!glass() || open - top < H || top > H * 1.1 || end < -H * 0.36)) {
        dim(false);
        unearth(true);
        if (box) { box = ''; pause(); life.cave = false; canvas.style.display = 'none'; scene.rest(); soft = 0; }
        return;
      }
      if (!going) going = next(CAVE, tick);
    }
    function tick(now) {
      var W = innerWidth, H = innerHeight, phone = W < 700, gap = now - last, alone = now - life.moved > 1500;
      going = false;
      try {
        if (!ready) {
          /* The first pictures cost most. They wait until the opening is born, or the visitor is on the way. */
          ready = scene.ready(scrollY > 0 || alone);
          life.solo = ready === 0 && CAVE; /* In Firefox it builds a program now. */
          if (!ready) return void (going = next(CAVE, tick));
          follow();
          return look();
        }
        if (!breath(now)) return void (last = 0);
        going = next(CAVE, tick);
        if (last && spare(now)) return;
        /* Slow frames: a smaller picture, then a still sky beside it, and at last the clouds come back. */
        var late = judge(last && (!alone || gap > 48) ? gap : 0);
        if (late < 0) fine = finer;
        else if (late && fine < 0.45) { if (late > 60) return leave(true); }
        else if (late) { finer = fine; fine *= Math.max(0.7, Math.sqrt(18 / late)); }
        life.heavy = fine < 0.7;
        var dt = last ? Math.min(0.05, gap / 1000) : 0.016, a = meet.getBoundingClientRect(), w = why.getBoundingClientRect(), p = prayer.getBoundingClientRect(), tr = snow.getBoundingClientRect(), key = [W, H, fine].join();
        if (!box) { canvas.style.display = ''; if (ground) soft = 900; canvas.style.animation = soft ? '' : 'none'; shown = now; life.cave = true; tell('wake', {}); } /* The light at the edge makes way, also after a jump. */
        if (key !== box) { box = key; scene.resize({ w: W, h: H, scale: fine * Math.min(devicePixelRatio || 1, phone ? 1.3 : 1.5, Math.sqrt((phone ? 5e5 : 2e6) / (W * H))) }); }
        var to = part((H - a.bottom) / (2.75 * H)), jump = !last || Math.abs(to - at) >= 0.4;
        at += (to - at) * (jump ? 1 : Math.min(1, dt * 5));
        var wideMode = root.hasAttribute('data-vg-wide'), panTo = wideMode ? 0.4 * ss(H, H * 0.42, w.top) : 0, nearTo = ss(H, H * 0.28, p.top);
        pan += (panTo - pan) * (jump ? 1 : Math.min(1, dt * 6));
        near += (nearTo - near) * (jump ? 1 : Math.min(1, dt * 5));
        var u = (now - flareAt) / 1000, flare = u >= 0 && u < 1.35 ? ss(0, 0.28, u) * (u > 0.28 ? Math.exp(-(u - 0.28) * 3.6) * ss(1.35, 1.05, u) : 1) : 0;
        last = now;
        /* The page may be further than this picture knows, so the part without rock keeps away from the edges of the card. */
        var slip = 70 + 3 * Math.abs(a.bottom - edge);
        edge = a.bottom;
        var head = bar ? bar.offsetHeight : 0, pull = Math.max(head, a.bottom) * (1 - ss(0.28, 0.42, at)) + head * ss(0.28, 0.42, at);
        var lift = wideMode ? 0 : (H < 620 ? 0.14 : 0.18) * ss(H, H * 0.36, w.top);
        var mid = 1 - (pull + H) / 2 / H + lift;
        var lintel = Math.min(0.185, Math.max(0.145, (tr.top - p.bottom) / H - 0.01));
        var says = scene.draw({ /* 1: it hides the sky. 2: it is night. */
          at: at, card: a.bottom > slip * 2 && [(a.left + 30) / W, 1 - (a.bottom - slip) / H, (a.width - 60) / W, (a.height - slip * 2) / H], clock: life.clock, px: life.px, py: life.py,
          top: 1 - (a.bottom - Math.min(a.height * 0.8, H * 0.7)) / H,
          bottom: 1 - tr.top / H - 0.026,
          middle: mid, pan: pan, near: near, flare: flare, lintel: lintel
        });
        life.hides[CAVE] = (!!(says & 1) || at > 0.33 && view.getBoundingClientRect().bottom >= H) && now - shown >= soft;
        if (now - shown >= soft) unearth(true);
        dim(!!(says & 2));
      } catch (e) { leave(); }
    }
  }

  /* Wax, stone and flames beside the pages, from the first section down. */
  function candles() {
    function none() { if (!scenes[CANDLES]) vacate(); }
    if (gone || life.tired || calm.matches || !document.querySelector('.vg-sky')) return none(); /* Only where the sky lives: the graphics card has shown that it can. */
    load('vigil-candles', function (ok) {
      try {
        if (ok && !gone && !calm.matches) window.scVigilCandles.start({ who: CANDLES, life: life, land: land, add: add, enter: enter, next: next, rest: rest, breath: breath, spare: spare, room: room, strain: strain });
      } catch (e) { /* The page is complete without them. */ }
      none();
    });
  }

  /* One decade at the page edge: a bead is lit for each tenth of the page. */
  function cord() {
    var line = add(document.body, 'vg-cord'), beads = [], lit = -1, queued = 0;
    for (var i = 0; i < 10; i++) beads.push(add(line, 'vg-bead'));
    function update() {
      queued = 0;
      var room = root.scrollHeight - innerHeight;
      var now = room > 0 ? Math.min(10, Math.floor(scrollY / room * 10 + 0.02)) : 0;
      if (now === lit) return;
      lit = now;
      beads.forEach(function (b, n) { b.classList.toggle('is-on', n < now); });
    }
    addEventListener('scroll', function () { if (!queued && innerWidth >= 1280 && innerHeight >= 600) queued = requestAnimationFrame(update); }, { passive: true });
    update();
  }

  /* A golden light glides down the free margin with the scrolling and shakes gold dust loose. It leads down to the cave. There the flames take over (D45, D66). */
  function trail() {
    var canvas = make('vg-trail'), ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);
    var bar = document.querySelector('.topbar'), line = document.querySelector('.vg-cord'), track = null, W = 0, H = 0, X = 0, big = 0, y = -1, going = false, last = 0, shine = 0, from = scrollY - life.kept, dust = [], over = false, grain = sprite(32, [[0, 'rgba(255,247,227,1)'], [0.32, 'rgba(211,178,110,.95)'], [0.6, 'rgba(211,178,110,.45)'], [1, 'rgba(211,178,110,0)']]);
    function pause() { rest(EDGE); going = false; last = 0; }
    function leave() {
      over = true;
      pause();
      root.classList.remove('vg-earth');
      canvas.remove();
    }
    enter(EDGE, { wake: wake, rest: pause, calm: leave, slow: leave, leave: leave });
    function goal() {
      var top = track ? track.top + 3 : (bar ? bar.offsetHeight : 0) + 14, foot = track ? track.bottom - 3 : H - 14, room = root.scrollHeight - innerHeight;
      return top + (foot - top) * part(scrollY / Math.max(1, room));
    }
    function size() {
      var scale = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      var from = canvas.getBoundingClientRect().left;
      track = line && line.offsetHeight ? line.getBoundingClientRect() : null;
      X = track ? (track.left + track.right) / 2 - from : W * (rtl ? 0.32 : 0.68); /* Closer to the edge than to the words. */
      big = from > W ? X : W - X; /* Its glow ends before the words. */
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      y = goal();
    }
    function glow(x, at, r, inner, outer, strength) {
      var g = ctx.createRadialGradient(x, at, 0, x, at, r);
      g.addColorStop(0, 'rgba(255,247,227,' + strength + ')');
      g.addColorStop(inner, 'rgba(211,178,110,' + strength * 0.85 + ')');
      g.addColorStop(outer, 'rgba(169,138,102,' + strength * 0.28 + ')');
      g.addColorStop(1, 'rgba(169,138,102,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, at - r, r * 2, r * 2);
    }
    function draw() {
      var x = X;
      ctx.clearRect(0, 0, W, H);
      dust.forEach(function (d) {
        var left = 1 - d.age / d.life, r = d.r * (0.5 + 0.5 * left), long = r + Math.min(5, Math.abs(d.vy) * 0.008); /* Fast dust draws a short line. */
        ctx.globalAlpha = Math.max(0, Math.min(1, left * 1.7, d.x / 5, (W - d.x) / 5) * (0.6 + 0.4 * Math.sin(d.age * d.beat + d.turn)));
        ctx.drawImage(grain, d.x - r, d.y - long, r * 2, long * 2);
      });
      ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 1 + shine * 1.5); ctx.translate(-x, -y); /* It stretches into a small comet. */
      glow(x, y, big * (0.8 + 0.2 * shine), 0.18, 0.5, 0.75 + 0.25 * shine);
      ctx.restore();
      ctx.fillStyle = 'rgb(211,178,110)';
      ctx.beginPath(); ctx.arc(x, y, 4.0, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgb(255,247,227)';
      ctx.beginPath(); ctx.arc(x - 0.6, y - 0.7, 2.3, 0, 6.3); ctx.fill();
    }
    function tick(now) {
      going = false;
      var dt = last ? Math.max(0.004, Math.min(0.05, (now - last) / 1000)) : 0.016, to = goal(), way = (scrollY - life.kept - from) / dt, n; /* The speed of the page, not of the light. */
      last = now; from = scrollY - life.kept;
      y += (to - y) * Math.min(1, dt * 9);
      shine += (Math.min(1, Math.abs(way) / 1500) - shine) * Math.min(1, dt * 6);
      for (n = Math.min(9, Math.abs(way) * dt * (W < 30 ? 0.07 : 0.14) + Math.random() * (Math.abs(way) > 30)); n >= 1 && dust.length < 220; n--) {
        dust.push({ x: X + (Math.random() - 0.5) * W * 0.4, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * W * 0.7, vy: way * (0.04 + Math.random() * 0.34), r: 1.6 + Math.random() * Math.random() * 3.6, age: 0, life: 0.8 + Math.random() * 1.6, beat: 6 + Math.random() * 14, turn: Math.random() * 6 });
      }
      dust = dust.filter(function (d) {
        d.age += dt; d.vy += 30 * dt; d.vy *= 1 - 1.6 * dt; d.vx *= 1 - 1.4 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        return d.age < d.life;
      });
      draw();
      if (dust.length || Math.abs(to - y) > 0.3 || shine > 0.02) going = next(EDGE, tick); else last = 0;
    }
    function wake(e) {
      if (over) return;
      var H = innerHeight, earth = life.wax && scrollY > life.wax || (life.cave || ground) && meet.getBoundingClientRect().bottom < H * 0.75 && snow.getBoundingClientRect().top > 0;
      root.classList.toggle('vg-earth', !!earth);
      if ((dust.length || e && e.type === 'scroll' && !earth) && !going && canvas.clientWidth) going = next(EDGE, tick); /* Dust that was stopped falls on. */
    }
    size();
    draw();
    watch([canvas], function () { if (!over) { size(); if (W) draw(); } });
  }

  function rosary(hero) {
    var canvas = make('vg-canvas'), ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;

    enter(ROSARY, { wake: feel, rest: finish, calm: finish, slow: finish, leave: function () {
      ready = shown = false;
      stop();
      var old = deep;
      deep = null;
      if (old) old.destroy();
    } });
    var OPENING = 4.6, REST = 2, TAU = Math.PI * 2;
    var loop = [], gaps = [], total = 0, i, d;
    for (d = 0; d < 5; d++) {
      for (i = 0; i < 10; i++) { gaps.push(i ? 1 : 1.7); loop.push(0); }
      if (d < 4) { gaps.push(1.7); loop.push(1); }
    }
    gaps.forEach(function (g) { total += g; });
    total += 1.7;
    var run = 0, beads = [];
    /* Prayed order: the cross, the pendant, the centre, then around the loop. */
    [[1.53, 1], [1.43, 0], [1.35, 0], [1.27, 0], [1.17, 1]].forEach(function (b) { beads.push({ x: 0, y: b[0], big: b[1] }); });
    beads.push({ x: 0, y: 1.04, big: 2 });
    loop.forEach(function (big, n) {
      run += gaps[n];
      var a = Math.PI / 2 + run / total * TAU;
      beads.push({ x: Math.cos(a), y: Math.sin(a), big: big });
    });

    var random = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(1898);
    var bar = document.querySelector('.topbar');
    var W = 0, H = 0, R = 0, cx = 0, cy = 0, sun = 0, dim = 1, narrow = false, topWord = 0, topSafe = 0, shown = false, veil = null, mark = '', begun = 0, until = 0, ready = false, deep = null, face = canvas, stage = null, hold = null, dust = [], incense = [], rays = null;
    var clock = 0, age = 0, energy = 0, yaw = 0, aim = 0, spin = 0, step = 0, grip = null, pulse = 0, pulsePower = 0, last = 0, frame = false, visible = true;

    var glow = sprite(96, [[0, 'rgba(255,247,227,1)'], [0.1, 'rgba(255,247,227,.95)'], [0.22, 'rgba(211,178,110,.5)'], [0.5, 'rgba(211,178,110,.13)'], [1, 'rgba(211,178,110,0)']]);
    var halo = sprite(128, [[0, 'rgba(211,178,110,.5)'], [0.35, 'rgba(211,178,110,.2)'], [1, 'rgba(211,178,110,0)']]);
    var mote = sprite(24, [[0, 'rgba(255,247,227,.95)'], [0.3, 'rgba(212,181,142,.5)'], [1, 'rgba(212,181,142,0)']]);

    function paintRays() {
      var s = Math.min(1100, Math.round(R * 4.2)), c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = s;
      g.translate(s / 2, s / 2);
      for (var n = 0; n < 120; n++) {
        var a = n / 120 * TAU, long = n % 10 === 0 ? 1 : n % 5 === 0 ? 0.82 : 0.5 + random() * 0.22;
        var x = Math.cos(a), y = Math.sin(a), r0 = s * 0.075, r1 = s * 0.5 * long;
        var f = g.createLinearGradient(x * r0, y * r0, x * r1, y * r1);
        f.addColorStop(0, 'rgba(255,247,227,0)'); f.addColorStop(0.2, 'rgba(255,247,227,.34)'); f.addColorStop(1, 'rgba(211,178,110,0)');
        g.strokeStyle = f; g.lineWidth = n % 10 === 0 ? 1.6 : 0.8;
        g.beginPath(); g.moveTo(x * r0, y * r0); g.lineTo(x * r1, y * r1); g.stroke();
      }
      rays = c;
    }

    /* Cuts the light away behind words, but not at the foot of the cross. */
    function paintVeil(list) {
      var k = 14, c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = Math.ceil(W / k); c.height = Math.ceil(H / k);
      g.fillStyle = '#000';
      list.forEach(function (q) { g.fillRect(q.l / k - 1.4, q.t / k - 0.8, (q.r - q.l) / k + 2.8, (q.b - q.t) / k + 1.8); });
      veil = c;
    }

    function size() {
      var w = hero.clientWidth, h = hero.clientHeight, phone = innerWidth < 821;
      var text = hero.querySelector('.cinematic-content'), list = text ? taken(hero, text) : [];
      var key = JSON.stringify([w, h, innerHeight, list]);
      if (!w || !h || key === mark) return false;
      mark = key;
      var fresh = w !== W || h !== H, was = R, n;
      W = w; H = h;
      if (fresh) {
        var scale = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2, Math.sqrt(2.6e6 / (w * h)));
        canvas.width = Math.floor(w * scale); canvas.height = Math.floor(h * scale);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
      }
      var room = Math.min(h, Math.max(420, innerHeight - hero.getBoundingClientRect().top - scrollY));
      topWord = list.reduce(function (m, q) { return Math.min(m, q.t); }, h);
      topSafe = bar ? bar.offsetHeight : 0;
      R = 0; narrow = phone;
      if (!phone) {
        /* The whole rosary, beside the words and above the fold. */
        for (var t = Math.min(w * 0.17, room * 0.256, 260); t >= 84 && !R; t -= 5) {
          for (var x = Math.min(w * 0.785, w - t * 1.53 - 2); x <= w - t * 1.12; x += 10) {
            var c = rtl ? w - x : x, y = t * 1.5 + 10;
            if (clearCircle(list, c, y, t * 1.16) && empty(list, c - t * 0.34, y + t, c + t * 0.34, y + t * 2.2, 4)) { R = t; cx = c; cy = y; break; }
          }
        }
      }
      if (!R) {
        narrow = true;
        var fit, clearBot = topWord - 26;
        fit = Math.min(w * 0.44, (clearBot + 32) / 2.26, 225);
        if (clearBot > topSafe + 20) fit = Math.min(fit, Math.max(42, (clearBot - topSafe + 24) / 2.26));
        if (fit >= 42 && clearBot > topSafe + 10) { R = fit; cx = w / 2; cy = clearBot - R * 2.26; }
      }
      shown = R > 0;
      face.style.display = shown ? '' : 'none';
      if (hold) hold.style.display = face.style.display;
      /* One sun for the sky and the rosary. On phones it stands where the stylesheet has painted it. */
      var hb = hero.getBoundingClientRect();
      sun = phone ? Math.min(topWord - 24, document.querySelector('.vg-probe').getBoundingClientRect().top - hb.top) : cy + R * (narrow ? 0.4 : -0.08);
      if (phone || shown) { crest.x = (hb.left + (cx || w / 2)) / innerWidth; crest.y = (hb.top + scrollY + sun) / innerHeight; }
      crest.cx = hb.left + cx; crest.cy = cy; crest.r = R; crest.sun = sun; crest.spread = narrow ? 0.84 : 1; crest.flare = narrow ? Math.max(0, Math.min(0.3, 0.36 * w / R / 0.84 - 1)) : 0; /* The strands leave the first screen at 14 and 86 percent of its width. */ crest.dir = rtl ? -1 : 1;
      if (!shown) return true;
      dim = phone ? 0.92 : 1;
      if (fresh || !dust.length) {
        dust = []; incense = [];
        for (n = 0; n < (phone ? 260 : 760); n++) {
          var spread = (random() + random() + random() - 1.5) / 1.5;
          dust.push({ a: random() * TAU, r: 1 + spread * 0.5, z: (random() - 0.5) * 0.9 * (1 - Math.abs(spread) * 0.6), v: 0.05 + random() * 0.16, s: 1 + random() * random() * 5, o: (0.2 + random() * 0.6) * (1 - Math.abs(spread) * 0.55) });
        }
        for (n = 0; n < (phone ? 26 : 70); n++) incense.push({ x: random(), y: random(), v: 0.018 + random() * 0.04, w: random() * TAU, s: 1.5 + random() * 4, o: 0.08 + random() * 0.3 });
      }
      if (!rays || Math.abs(was - R) > 1) paintRays();
      paintVeil(list);
      if (deep) deep.resize(layout());
      return true;
    }

    /* A smaller canvas, so that every bead can be finer. */
    function layout() {
      var l = narrow ? 0 : Math.max(0, cx - R * 2.4), w = (narrow ? W : Math.min(W, cx + R * 2.4)) - l;
      var h = Math.min(H, narrow ? Math.max(topWord + 20, sun + R * 2.38) : cy + R * 2.5);
      [['left', l], ['width', w], ['height', h]].forEach(function (v) { stage.style[v[0]] = v[1] + 'px'; });
      /* The part a hand can hold, never over words or the header. */
      if (hold) {
        hold.classList.toggle('vg-tall', !narrow);
        hold.classList.toggle('vg-arch', narrow);
        if (narrow) {
          var top = topSafe + 2, bot = Math.max(top + 20, topWord - 8), hw = Math.min(W - 16, Math.max(180, R * 2.1));
          [['left', cx - hw / 2], ['top', top], ['width', hw], ['height', bot - top]].forEach(function (v) { hold.style[v[0]] = v[1] + 'px'; });
        } else {
          var a = R * 1.12;
          [['left', cx - a], ['top', sun - a], ['width', a * 2], ['height', a * 2]].forEach(function (v) { hold.style[v[0]] = v[1] + 'px'; });
        }
      }
      return { w: w, h: h, x: l, scale: Math.min(devicePixelRatio || 1, narrow ? 1.5 : 2, Math.sqrt(2.6e6 / (w * h))), cx: cx - l, cy: sun, chainCy: cy, R: R, narrow: narrow, flare: crest.flare, tilt: 1, veil: veil, head: narrow ? 0.7 + 40 / R : 0.6 };
    }

    /* Three dimensions, if this device can do it in time. */
    function deepen(done) {
      var over = false, made = null;
      function settle(ok) {
        if (over || gone) return;
        over = true;
        clearTimeout(limit);
        try {
          if (ok) {
            grasp();
            made.resize(layout());
            made.draw({ age: 0, clock: 0, yaw: yaw, energy: 0, scroll: 0, px: 0, py: 0, dir: crest.dir });
            canvas.replaceWith(stage);
            face = stage; deep = made;
            seen.unobserve(hero);
            seen.observe(stage);
          } else if (made) made.destroy();
        } catch (e) { flatten(); }
        done();
      }
      function compile() {
        if (over) return;
        if (gone) { over = true; clearTimeout(limit); return void made.destroy(); }
        try {
          if (made.ready()) settle(true); else requestAnimationFrame(compile);
        } catch (e) { settle(false); }
      }
      if (document.hidden) {
        document.addEventListener('visibilitychange', function seen() {
          if (document.hidden) return;
          document.removeEventListener('visibilitychange', seen);
          deepen(done);
        });
        return;
      }
      var limit = setTimeout(function () { settle(false); }, 1800);
      withEngine(function (ok) {
        if (over || gone) return;
        try {
          stage = ok && shown && make('vg-canvas');
          made = stage && window.scVigil3D.create(stage);
          if (!made) return settle(false);
          stage.classList.add('vg-deep');
          made.onLost = function () { if (deep) flatten(); else settle(false); };
          compile();
        } catch (e) { settle(false); }
      });
    }
    /* A hand can turn the rosary. A finger moving up or down still scrolls. */
    function grasp() {
      hold = add(hero, 'vg-hold');
      hold.onpointerdown = function (e) {
        if (e.button || calm.matches) return;
        grip = { x: e.clientX, to: yaw };
        if (pulse <= 0 || pulse > 0.55) pulse = 0.02;
        pulsePower = Math.max(pulsePower, 0.85);
        hold.setPointerCapture(e.pointerId);
        wake(true);
      };
      hold.onpointermove = function (e) {
        if (!grip) return;
        var dx = grip.x - e.clientX;
        grip = { x: e.clientX, to: grip.to + dx / Math.max(115, narrow ? R * 0.9 : R) };
        if (Math.abs(dx) > 1.5) {
          if (pulse <= 0 || pulse > 0.9) pulse = 0.02;
          pulsePower = Math.min(1, pulsePower + Math.min(0.35, Math.abs(dx) / 80));
        }
      };
      hold.onlostpointercapture = function () { grip = null; };
      /* On an enlarged page a finger on the rosary moves the page in every direction. */
      var view = window.visualViewport;
      function loosen() { if (hold) hold.style.pointerEvents = view.scale > 1.05 ? 'none' : ''; }
      if (view) { view.addEventListener('resize', loosen); loosen(); }
    }
    function flatten() {
      var old = deep;
      deep = null;
      if (hold) hold.remove();
      hold = null;
      if (face !== canvas) { seen.unobserve(face); seen.observe(hero); face.replaceWith(canvas); face = canvas; }
      if (old) old.destroy();
      canvas.style.display = shown ? '' : 'none';
      if (shown) draw();
    }

    function ease(t) { t = part(t); return 1 - Math.pow(1 - t, 3); }

    function stamp(img, x, y, s, o) {
      if (o <= 0.01) return;
      ctx.globalAlpha = Math.min(1, o * dim);
      ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    }

    function cross(x, y, s, o) {
      if (o <= 0) return;
      stamp(halo, x, y - s * 0.12, s * 4.2, o * 0.9);
      stamp(glow, x, y - s * 0.17, s * 1.5, o * 0.45);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, o);
      var g = ctx.createLinearGradient(x - s * 0.3, y - s * 0.5, x + s * 0.3, y + s * 0.5);
      g.addColorStop(0, '#fff7e3'); g.addColorStop(0.45, '#d4b58e'); g.addColorStop(0.6, '#fff7e3'); g.addColorStop(1, '#d3b26e');
      ctx.fillStyle = g;
      var t = s * 0.04, e = s * 0.075, m = y - s * 0.17, k = s * 0.32;
      ctx.beginPath();
      ctx.moveTo(x - e, y - s * 0.5); ctx.lineTo(x + e, y - s * 0.5); ctx.lineTo(x + t, m - t);
      ctx.lineTo(x + k, m - e); ctx.lineTo(x + k, m + e); ctx.lineTo(x + t, m + t);
      ctx.lineTo(x + e, y + s * 0.5); ctx.lineTo(x - e, y + s * 0.5); ctx.lineTo(x - t, m + t);
      ctx.lineTo(x - k, m + e); ctx.lineTo(x - k, m - e); ctx.lineTo(x - t, m - t);
      ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
    }

    function draw() {
      if (gone) return;
      if (deep) { deep.draw({ age: age, clock: clock, step: step, still: calm.matches, yaw: yaw, energy: energy, scroll: part(scrollY / H), px: life.px, py: life.py, pulse: pulse, pulsePower: pulsePower, dir: crest.dir }); step = 0; return; }
      var open = Math.min(1, age / OPENING), n, b, p;
      var turn = Math.cos(yaw), depth = Math.sin(yaw), spread = narrow ? 0.84 : 1;
      var dropOff = !calm.matches ? (narrow ? 1.14 : 0.6) * Math.pow(1 - Math.min(1, age / 2.9), 3) : 0;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      function place(x, y, z) {
        var sx = x * spread * (1 + crest.flare * part(1 - y)), sy = y - dropOff, far = sx * depth + z * turn, k = 1 / (1 - far * 0.22);
        return { x: cx + (sx * turn - z * depth) * R * k, y: cy + sy * R * k, k: k };
      }

      var glory = ease(age / 2.6);
      stamp(halo, cx, sun, R * 4.6, 0.62 * (0.48 + 0.52 * ease(age / 2.4)));
      if (rays && glory > 0) {
        ctx.save(); ctx.translate(cx, sun); ctx.rotate(clock * 0.03);
        var rs = R * 4.2 * (0.7 + 0.3 * glory);
        ctx.globalAlpha = 0.8 * glory * dim; ctx.drawImage(rays, -rs / 2, -rs / 2, rs, rs); ctx.restore();
      }

      for (n = 0; n < incense.length; n++) {
        b = incense[n]; p = (b.y + clock * b.v) % 1;
        stamp(mote, (b.x + Math.sin(clock * 0.5 + b.w) * 0.012) * W, H * (1.04 - p * 1.08), b.s * 2.2, b.o * Math.sin(p * Math.PI) * ease(age / 2));
      }
      var swirl = 1 + (1 - ease(age / 3.8)) * 1.5;
      for (n = 0; n < dust.length; n++) {
        b = dust[n]; var a = b.a + clock * b.v, q = place(Math.cos(a) * b.r * swirl, Math.sin(a) * b.r * swirl, b.z);
        stamp(mote, q.x, q.y, b.s * 2.4 * q.k, b.o * ease(age / 2.6) * (0.65 + 0.35 * Math.sin(b.a * 9 + clock * 2)));
      }

      /* Arrives whole on one slow descent on every screen. */
      var reach = beads.length + 1, pts = [];
      for (n = 0; n < beads.length; n++) pts.push(place(beads[n].x, beads[n].y, 0));
      ctx.strokeStyle = '#d4b58e'; ctx.lineWidth = 1; ctx.globalAlpha = 0.5 * dim;
      ctx.beginPath();
      var foot = place(0, 1.6, 0);
      ctx.moveTo(foot.x, foot.y);
      for (n = 0; n < pts.length; n++) ctx.lineTo(pts[n].x, pts[n].y);
      ctx.lineTo(pts[5].x, pts[5].y);
      ctx.stroke();
      var walker = (clock * 5) % beads.length;
      for (n = 0; n < beads.length; n++) {
        b = beads[n]; p = pts[n];
        var near = Math.abs(n - walker); near = Math.min(near, beads.length - near);
        var warm = Math.exp(-near * near / 5);
        var s = R * [0.24, 0.38, 0.46][b.big] * p.k;
        stamp(glow, p.x, p.y, s * (1 + 0.35 * warm), 0.74 + 0.26 * warm);
      }
      var c = place(0, 1.82, 0);
      cross(c.x, c.y, R * 0.46, 1);
      if (veil) { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.drawImage(veil, 0, 0, veil.width * 14, veil.height * 14); }
      ctx.globalAlpha = 1;
    }

    function stop() { rest(ROSARY); frame = false; last = 0; }
    function finish() { if (!ready) return; stop(); age = OPENING; energy = until = pulsePower = 0; if (shown) draw(); }
    /* On computers it turns a little to the words. */
    function home() { return narrow ? 0 : aim; }
    /* Clock time decides when light rests, however slowly frames arrive. */
    function tick(now) {
      frame = false;
      if (deep && last && age === OPENING && !grip && spare(now)) return void (frame = next(ROSARY, tick));
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (!begun) { begun = now; stay(3100); }
      age = Math.min(OPENING, Math.max(age, (now - begun) / 1000));
      energy = Math.max(0, Math.min(1, (until - now) / 1000 / REST), Math.min(1, (OPENING - age) / 1.2));
      step = dt * energy;
      clock += step;
      /* It sways, turns back slowly and goes a little too far. */
      var most = 3.8;
      if (grip) spin += (Math.max(-most, Math.min(most, (grip.to - yaw) * 14)) - spin) * Math.min(1, step * 12); else spin += (2.15 * Math.sin(home() + 0.26 * Math.sin(clock * 0.43) + 0.09 * Math.sin(clock * 1.07) - yaw) - 1.05 * spin) * step;
      crest.yaw = yaw += spin * step;
      if (pulsePower > 0.005) {
        pulse += step * (0.52 + Math.min(0.35, Math.abs(spin) * 0.14));
        if (pulse > 1.16) { if (grip || Math.abs(spin) > 0.45) pulse = 0.02; else pulsePower = Math.max(0, pulsePower - step * 1.6); }
        else if (!grip && Math.abs(spin) < 0.2) pulsePower = Math.max(0, pulsePower - step * 0.35);
      } else pulse = pulsePower = 0;
      draw();
      if (energy > 0) frame = next(ROSARY, tick); else last = 0;
    }
    function wake(force) {
      if (!ready || life.tired || calm.matches || !shown || !visible || document.hidden) return;
      if (force) { stay(0); until = performance.now() + (deep ? 45 : REST) * 1000; }
      if (!frame) frame = next(ROSARY, tick);
    }

    var seen = new IntersectionObserver(function (e) {
      visible = e[e.length - 1].isIntersecting;
      if (!visible) finish(); else if (deep) wake(true);
    }, { rootMargin: '-11% 0% 0%' }); /* Behind the menu bar it is out of sight too. */
    size();
    yaw = -0.82 * crest.dir; aim = 0.24;
    seen.observe(hero);
    draw(); /* Everything has been made once before the canvas joins the page. */
    hero.insertBefore(canvas, hero.querySelector('.cinematic-content'));
    function begin() { if (gone) return; ready = true; setTimeout(function () { var end = until; if (age < OPENING) { finish(); until = end; if (deep) wake(); } }, OPENING * 1000); if (calm.matches || life.tired) { yaw = home(); finish(); } else wake(deep); born(); }
    ctx.clearRect(0, 0, W, H);
    if (shown && window.WebGL2RenderingContext) deepen(begin);
    else begin();

    watch([hero, hero.querySelector('.cinematic-content'), hero.querySelector('h1')], function () { if (size() && shown) { if (calm.matches || begun) draw(); else wake(); } }, hero);
    function feel(e) {
      if (/^(touchstart|visibilitychange)$/.test(e.type)) { if (deep) wake(true); return; }
      if (e.pointerType === 'mouse' && e.type === 'pointermove') aim = (e.clientX / innerWidth - 0.5) * 1.1;
      else if (e.type === 'scroll' && visible) aim = 0.24 + Math.min(1, scrollY / H) * 0.8;
      else return;
      wake(true);
    }
  }
})();
