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
  var root = document.documentElement;
  if (tier === 'off' || root.classList.contains('sc-vigil')) return;

  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');
  var plain = window.matchMedia('(forced-colors:active)'), quit = [], gone = false;
  var link = navigator.connection || {};
  var frugal = link.saveData === true || /(^|-)2g$/.test(link.effectiveType || '');

  function add(parent, name, before) {
    var el = document.createElement(name === 'vg-canvas' ? 'canvas' : 'div');
    el.className = name;
    el.setAttribute('data-sc-vigil', '');
    el.setAttribute('aria-hidden', 'true');
    parent.insertBefore(el, before || null);
    return el;
  }

  var sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/vigil.css?v=1';
  sheet.onload = function () {
    try { keep(start); } catch (e) { undo(); }
  };
  sheet.onerror = function () { sheet.remove(); };
  document.head.appendChild(sheet);

  /* Someone already reading keeps their line in place when the look arrives. */
  function keep(change) {
    var mark = scrollY > 0 && document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    if (mark && mark.closest('.topbar')) mark = null; /* The open menu lies over the page. */
    var top = mark ? mark.getBoundingClientRect().top : 0;
    change();
    var moved = mark ? mark.getBoundingClientRect().top - top : 0;
    if (Math.abs(moved) > 1) scrollTo({ top: scrollY + moved, behavior: 'instant' });
  }

  /* Final: nothing that is still loading or compiling may come back afterwards. */
  function undo() {
    gone = true;
    quit.forEach(function (f) { try { f(); } catch (e) { /* Already stopped. */ } });
    root.classList.remove('sc-vigil');
    ['data-vigil', 'data-vg-kind', 'data-vg-page', 'data-vg-light', 'data-vg-wide', 'data-vg-glory'].forEach(function (a) { root.removeAttribute(a); });
    GLORY.forEach(function (name) { root.style.removeProperty(name); });
    document.querySelectorAll('[data-sc-vigil]').forEach(function (el) { el.remove(); });
  }

  /* Wide layouts depend on the window measured in text sizes, so enlarged text gets the simple one-column page. */
  function fitText() {
    var probe = add(document.body, 'vg-probe');
    function measure() { root.toggleAttribute('data-vg-wide', innerWidth >= 62.5 * parseFloat(getComputedStyle(root).fontSize)); }
    measure();
    watch([probe], measure);
  }

  /* Where words, controls and pictures are. Light may only use what is left. */
  function taken(box, within, more) {
    var o = box.getBoundingClientRect(), found = [], walk = document.createTreeWalker(within, NodeFilter.SHOW_TEXT), range = document.createRange(), n;
    function note(q) { if (q.width > 1 && q.height > 1) found.push({ l: q.left - o.left, t: q.top - o.top, r: q.right - o.left, b: q.bottom - o.top }); }
    while ((n = walk.nextNode())) {
      if (!n.data.trim()) continue;
      range.selectNodeContents(n);
      Array.prototype.forEach.call(range.getClientRects(), note);
    }
    within.querySelectorAll('a.btn,button,.home-hero-quick>a,img,video:not(.home-hero-media),picture,iframe,input' + (more || '')).forEach(function (el) { note(el.getBoundingClientRect()); });
    return found;
  }
  function free(list, l, t, r, b, gap) {
    return list.every(function (q) { return q.r + gap <= l || q.l - gap >= r || q.b + gap <= t || q.t - gap >= b; });
  }

  function start() {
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
    /* Each family has its own light: a flame for prayer, a halo for the saints, a chapel window for history and places. */
    root.setAttribute('data-vg-light', /prayer|novena|litany|chaplet|rosary|22nd|terco/.test(slug) ? 'flame' : /^(st-|blessed|saints|saint-marina|abouna|massabki|all-saints)/.test(slug) ? 'halo' : /history|encyclopedia|tomb|hermitage|relics|feast|canoniz|how-did|saint-charbel$/.test(slug) ? 'window' : 'rays');
    root.classList.add('sc-vigil');
    if (tier === 'full') {
      var hero = document.querySelector('.home-hero-v2');
      if (hero && !frugal) rosary(hero);
      cord();
      if (hero && !frugal && !calm.matches && window.WebGL2RenderingContext) heavens(hero);
    } else {
      var place = document.querySelector('main:not(.media-hub):not(.gallery-page)'), head = place && place.querySelector('.hero'); /* Those two have their own halo. */
      if (head && !body.classList.contains('travel-page')) glory(head); /* Light pages: a cream light would look like a stain. */
    }
    if (tier === 'full') { kindle(); candle(); }
  }

  /* The glory behind a title takes the largest empty circle near the top, or does not appear. It is painted by the
     stylesheet, so nothing is added to or changed in the page's own content. */
  var GLORY = ['--vg-gx', '--vg-gy', '--vg-gs'];
  function glory(head) {
    var before = '';
    function place() {
      var w = head.clientWidth, h = Math.min(head.clientHeight, innerHeight), list = taken(head, head, w > 820 ? ',h1,p' : ''), key = JSON.stringify([w, h, list.length, list[0], list[list.length - 1]]);
      if (key === before) return;
      before = key;
      var style = getComputedStyle(head), rtl = style.direction === 'rtl', best = null, roof = Math.max(0, -parseFloat(style.marginTop)); /* The floating bar lies over the upper edge. */
      for (var size = Math.min(290, w * 0.32); size >= 58 && !best; size -= 8) {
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
  function watch(boxes, again) {
    var queued = 0;
    function soon() { if (!queued) queued = requestAnimationFrame(function () { queued = 0; again(); }); }
    if ('ResizeObserver' in window) { var ro = new ResizeObserver(soon); boxes.forEach(function (b) { if (b) ro.observe(b); }); }
    addEventListener('resize', soon, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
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
    var queued = 0, event = null, lean = null, pictures = '.doors-card,.promo-card,.home-travel-card,.home-medal-card,.home-gallery-card,.home-portrait';
    document.addEventListener('pointermove', function (e) {
      if (calm.matches || plain.matches) return;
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

  /* Where the rosary hangs, in parts of the window. The sun of the opening shines through it. */
  var crest = { x: 0.5, y: 0.2 };
  var engine = null;
  /* vigil3d.js is asked for once and shared by the rosary and the sky. */
  function withEngine(done) {
    if (!engine) {
      engine = { state: 0, waiting: [] };
      var script = document.createElement('script');
      var end = function (ok) { engine.state = ok ? 1 : -1; engine.waiting.splice(0).forEach(function (f) { f(ok); }); };
      script.src = '/vigil3d.js?v=1';
      script.onload = function () { end(!!window.scVigil3D); };
      script.onerror = function () { end(false); };
      document.head.appendChild(script);
    }
    if (engine.state) done(engine.state > 0); else engine.waiting.push(done);
  }

  /* The living sky behind the whole homepage. Scrolling is the ascent; it rests within two seconds of the last movement.
     Until it is ready, and wherever it cannot run, the painted sky in styles.css stays. */
  function heavens(hero) {
    var canvas = document.createElement('canvas'), sky = null, frame = 0, last = 0, until = 0, clock = 0, moved = 0, at = -1, speed = 0, px = 0, py = 0, W = 0, H = 0, left = false;
    canvas.className = 'vg-sky';
    canvas.setAttribute('data-sc-vigil', '');
    canvas.setAttribute('aria-hidden', 'true');
    function pause() { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; until = 0; }
    function leave() {
      left = true;
      pause();
      var old = sky;
      sky = null;
      canvas.remove();
      try { if (old) old.destroy(); } catch (e) { /* Already gone. */ }
    }
    quit.push(leave);
    if (calm.addEventListener) calm.addEventListener('change', function () { if (calm.matches) leave(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
    function size() {
      if (innerWidth === W && innerHeight === H) return;
      W = innerWidth; H = innerHeight;
      sky.resize({ w: W, h: H, scale: Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.6e6 / (W * H))) });
    }
    /* The free sky for the doves, measured from the opening: clear of its words, its photograph and the pages below. */
    var words = [], pages = [], space, looked = 0, hand = { x: 0, y: 0, at: -9e9 }, bar = document.querySelector('.topbar');
    function survey() {
      if (left) return;
      var o = hero.getBoundingClientRect(), k = 0.98 * H, text = hero.querySelector('.cinematic-content');
      pages = text ? taken(hero, text) : [];
      words = pages.map(function (q) { return { l: across(q.l + o.left), t: q.t / k, r: across(q.r + o.left), b: q.b / k }; });
      pages.push({ l: -W, t: o.height * 0.62, r: 2 * W, b: o.height });
      Array.prototype.forEach.call(hero.parentNode.children, function (e) {
        var q = e.getBoundingClientRect();
        if (e !== hero) pages.push({ l: q.left - o.left, t: q.top - o.top, r: q.right - o.left, b: q.bottom - o.top });
      });
      looked = 0;
    }
    /* The engine counts from the middle of the upper edge, in focal lengths. */
    function across(x) { return (x - W / 2) / (0.98 * H); }
    /* The widest clear place on the screen, or all of it behind the pages. */
    function room(top) {
      var best = 30, roof = (bar ? bar.offsetHeight : 0) - top, foot = H - top, x, y, s;
      function clear(l, t, r, b) { return t > roof && b < foot && free(pages, l, t, r, b, 8); }
      space = { l: 0, t: roof, r: W, b: foot };
      for (y = roof + 40; y < foot; y += 15) for (x = W / 16; x < W; x += W / 16) {
        for (s = best + 8; clear(x - s * 1.3, y - s, x + s * 1.3, y + s); s += 8) { best = s; space = { l: x - s * 1.3, t: y - s, r: x + s * 1.3, b: y + s }; }
      }
      while (space.l > 0 && clear(space.l - 20, space.t, space.l, space.b)) space.l -= 20;
      while (space.r < W && clear(space.r, space.t, space.r + 20, space.b)) space.r += 20;
    }
    /* Everything the engine needs to know for one frame. */
    function scene(energy, scroll, speed, now) {
      var o = hero.getBoundingClientRect(), k = 0.98 * H;
      if (!looked || now - looked > 300) { looked = now; room(o.top); }
      return { clock: clock, energy: energy, scroll: scroll, speed: speed, px: px, py: py, x: crest.x, y: crest.y, hung: hung(), top: o.top / k, words: words,
        room: { x: across((space.l + space.r) / 2 + o.left), y: (space.t + space.b) / 2 / k, w: (space.r - space.l) / k, h: (space.b - space.t) / k },
        hand: { x: across(hand.x), y: hand.y / k, fear: Math.max(0, 1 - (now - hand.at) / 1600) } };
    }
    /* The page opens above the clouds. The arrival rises to that height out of the dawn. */
    var HIGH = 0.47, DAWN = 0.3, born = 0;
    function hung() { return Math.max(0, 1 - scrollY / Math.max(1, hero.offsetHeight * 0.8)); }
    function goal() {
      var room = root.scrollHeight - innerHeight;
      return HIGH + (1 - HIGH) * (room > 0 ? Math.max(0, Math.min(1, scrollY / room)) : 0);
    }
    function still() { try { sky.draw(scene(0, born ? goal() : DAWN, 0, performance.now())); } catch (e) { leave(); } }
    function tick(now) {
      frame = 0;
      if (!sky) return;
      if (calm.matches) return leave();
      if (document.hidden) return pause();
      if (last && now - last < 30 && now - moved > 1500) { frame = requestAnimationFrame(tick); return; } /* Drifting alone needs half the frames. */
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016, energy = Math.max(0, Math.min(1, (until - now) / 2000)), to = goal(), step;
      last = now;
      if (!born) born = now;
      var risen = 1 - Math.pow(1 - Math.min(1, (now - born) / 5200), 3);
      to = DAWN + (to - DAWN) * risen;
      if (at < 0) at = to;
      step = (to - at) * Math.min(1, dt * 5);
      at += step;
      speed += (Math.max(-1, Math.min(1, step / dt * 6)) - speed) * Math.min(1, dt * 6);
      clock += dt * energy;
      try { sky.draw(scene(energy, at, energy ? speed : 0, now)); } catch (e) { return leave(); }
      if (energy > 0) frame = requestAnimationFrame(tick); else { at = to; last = 0; }
    }
    function wake() {
      if (!sky || document.hidden) return;
      if (calm.matches) return leave(); /* A browser may drop the change event while the page scrolls. */
      until = performance.now() + 45000; /* The clouds drift while someone is here, and rest when nobody has moved for a while. */
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function rise() {
      if (left || calm.matches) return;
      withEngine(function (ok) {
        if (left) return;
        try {
          var made = ok && window.scVigil3D.sky && window.scVigil3D.sky(canvas);
          if (!made) return;
          made.onLost = leave;
          (function compile() {
            try {
              if (calm.matches || plain.matches || gone) left = true;
              if (left) return void made.destroy();
              if (!made.ready()) return void requestAnimationFrame(compile);
              sky = made;
              size();
              survey();
              still();
              watch([hero, hero.parentNode], survey);
              document.body.insertBefore(canvas, document.body.firstChild);
              addEventListener('scroll', function () { moved = performance.now(); wake(); }, { passive: true });
              addEventListener('touchstart', wake, { passive: true });
              document.addEventListener('visibilitychange', wake);
              addEventListener('resize', function () { if (sky) { size(); survey(); still(); wake(); } }, { passive: true });
              ['pointerdown', 'pointermove'].forEach(function (name) { addEventListener(name, function (e) { hand = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { passive: true }); }); /* The doves make way for a hand. */
              addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && sky) { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; wake(); } }, { passive: true });
              wake();
            } catch (e) { made.destroy(); leave(); }
          })();
        } catch (e) { leave(); }
      });
    }
    setTimeout(rise, 60); /* After the first paint of the words. */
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
    addEventListener('scroll', function () { if (!queued && innerWidth >= 1200 && innerHeight >= 600) queued = requestAnimationFrame(update); }, { passive: true });
    update();
  }

  function rosary(hero) {
    var canvas = document.createElement('canvas'), ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'vg-canvas';
    canvas.setAttribute('data-sc-vigil', '');
    canvas.setAttribute('aria-hidden', 'true');

    quit.push(function () {
      ready = shown = false;
      stop();
      var old = deep;
      deep = null;
      if (old) old.destroy();
    });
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
    var W = 0, H = 0, R = 0, cx = 0, cy = 0, dim = 1, tilt = 1, drop = 1, shown = false, arched = false, veil = null, mark = '', begun = 0, until = 0, ready = false, deep = null, face = canvas, stage = null, hold = null, px = 0, py = 0, dust = [], incense = [], rays = null;
    var clock = 0, age = 0, energy = 0, yaw = 0, aim = 0, spin = 0, step = 0, grip = null, moved = 0, last = 0, frame = 0, visible = true;

    function sprite(size, stops) {
      var c = document.createElement('canvas'), g = c.getContext('2d'), h = size / 2;
      c.width = c.height = size;
      var f = g.createRadialGradient(h, h, 0, h, h, h);
      stops.forEach(function (s) { f.addColorStop(s[0], s[1]); });
      g.fillStyle = f; g.fillRect(0, 0, size, size);
      return c;
    }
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

    /* Cuts the light away behind words. */
    function paintVeil(list) {
      var k = 14, c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = Math.ceil(W / k); c.height = Math.ceil(H / k);
      g.fillStyle = '#000';
      list.forEach(function (q) { g.fillRect(q.l / k - 1.6, q.t / k - 1.3, (q.r - q.l) / k + 3.2, (q.b - q.t) / k + 2.6); });
      veil = c;
    }

    function size() {
      var w = hero.clientWidth, h = hero.clientHeight, phone = w < 821;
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
      var rtl = getComputedStyle(hero).direction === 'rtl', room = Math.min(h, Math.max(420, innerHeight - hero.getBoundingClientRect().top - scrollY));
      R = 0; tilt = drop = 1; arched = false;
      if (!phone) {
        /* The whole rosary, from the loop to the foot of the cross, beside the words and above the fold. */
        for (var t = Math.min(w * 0.17, room * 0.262, 260); t >= 84 && !R; t -= 5) {
          for (var x = Math.min(w * 0.785, w - t * 1.53 - 2); x <= w - t * 1.12; x += 10) {
            var c = rtl ? w - x : x, y = t * 1.6 + 10;
            if (clearCircle(list, c, y, t * 1.16) && free(list, c - t * 0.34, y + t, c + t * 0.34, y + t * 2.1, 4)) { R = t; cx = c; cy = y; break; }
          }
        }
        arched = R > 0 && cx - R * 1.52 > 0 && cx + R * 1.52 < w && free(list, cx - R * 1.52, 0, cx + R * 1.52, cy + R * 2.12, 8);
      }
      if (!R) {
        /* Little room: a crown of light in the clear space above the words. */
        var clear = list.reduce(function (m, q) { return Math.min(m, q.t); }, h) - 6;
        var fit = Math.min(w * 0.36, clear / 1.4, 170);
        if (fit >= 62) { R = fit; cx = w / 2; tilt = 0.36; drop = 0.42; cy = R * 0.42; }
      }
      shown = R > 0;
      face.style.display = shown ? '' : 'none';
      if (hold) hold.style.display = face.style.display;
      if (!shown) return true;
      crest.x = (hero.getBoundingClientRect().left + cx) / innerWidth; crest.y = (hero.getBoundingClientRect().top + scrollY + cy) / innerHeight;
      dim = phone ? 0.9 : 1;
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

    /* The three-dimensional rosary has a canvas of its own size: smaller, so that every bead can be finer. */
    function layout() {
      var crown = tilt < 1, l = crown ? 0 : Math.max(0, cx - R * 2.4), w = (crown ? W : Math.min(W, cx + R * 2.4)) - l, h = Math.min(H, crown ? R * 1.7 : cy + R * 2.4);
      [['left', l], ['width', w], ['height', h]].forEach(function (v) { stage.style[v[0]] = v[1] + 'px'; });
      /* The part a hand can hold: the loop, and in the stylesheet the pendant below it. */
      var a = R * (crown ? 1.36 : 1.12), b = crown ? R * 0.7 : a;
      if (hold) hold.classList.toggle('vg-tall', !crown);
      if (hold) [['left', cx - a], ['top', crown ? 0 : cy - b], ['width', a * 2], ['height', b * 2]].forEach(function (v) { hold.style[v[0]] = v[1] + 'px'; });
      return { w: w, h: h, x: l, scale: Math.min(devicePixelRatio || 1, crown ? 3 : 2, Math.sqrt(2.6e6 / (w * h))), cx: cx - l, cy: cy, R: R, tilt: tilt, veil: veil, head: hero.previousElementSibling ? 0.6 : 0.01 };
    }

    /* Three dimensions if this device draws them well and they arrive in time; otherwise the drawing above. */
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
            made.draw({ age: 0, clock: 0, yaw: yaw, energy: 0, scroll: 0, px: 0, py: 0 });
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
          stage = ok && shown && document.createElement('canvas');
          made = stage && window.scVigil3D.create(stage);
          if (!made) return settle(false);
          stage.className = 'vg-canvas';
          stage.classList.add('vg-deep');
          stage.setAttribute('data-sc-vigil', '');
          stage.setAttribute('aria-hidden', 'true');
          made.onLost = function () { if (deep) flatten(); else settle(false); };
          compile();
        } catch (e) { settle(false); }
      });
    }
    /* A hand can turn the rosary. It lies over empty sky only, and a finger moving up or down still scrolls. */
    function grasp() {
      hold = add(hero, 'vg-hold');
      hold.onpointerdown = function (e) {
        if (e.button || calm.matches) return;
        grip = { x: e.clientX, to: yaw };
        hold.setPointerCapture(e.pointerId);
        wake(true);
      };
      hold.onpointermove = function (e) {
        if (grip) grip = { x: e.clientX, to: grip.to + (grip.x - e.clientX) / R };
      };
      hold.onlostpointercapture = function () { grip = null; };
    }
    function flatten() {
      var old = deep;
      deep = null;
      if (hold) hold.remove();
      hold = null;
      if (face !== canvas) { seen.unobserve(face); seen.observe(hero); face.replaceWith(canvas); face = canvas; }
      try { if (old) old.destroy(); } catch (e) { /* Already gone with its context. */ }
      canvas.style.display = shown ? '' : 'none';
      if (shown) draw();
    }

    function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }

    function stamp(img, x, y, s, o) {
      if (o <= 0.01) return;
      ctx.globalAlpha = Math.min(1, o * dim);
      ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    }

    function arch(p) {
      if (p <= 0 || !arched) return;
      var w = R * 1.42, top = cy - R * 0.06, floor = Math.min(H, cy + R * 2.12), wall = floor - top, arc = w * Math.PI / 2, len = wall + arc;
      for (var ring = 0; ring < 2; ring++) {
        var k = ring ? 1.06 : 1, go = len * p;
        ctx.globalAlpha = (ring ? 0.2 : 0.42) * dim; ctx.lineWidth = ring ? 0.8 : 1.2; ctx.strokeStyle = '#d3b26e';
        [-1, 1].forEach(function (side) {
          ctx.beginPath(); ctx.moveTo(cx + side * w * k, floor);
          ctx.lineTo(cx + side * w * k, floor - Math.min(wall, go));
          if (go > wall) {
            var sweep = (go - wall) / arc * Math.PI / 2;
            if (side > 0) ctx.arc(cx, top, w * k, 0, -sweep, true); else ctx.arc(cx, top, w * k, Math.PI, Math.PI + sweep);
          }
          ctx.stroke();
        });
      }
    }

    function cross(x, y, s, o) {
      if (o <= 0) return;
      stamp(halo, x, y - s * 0.12, s * (tilt < 1 ? 2.6 : 4.2), o * (tilt < 1 ? 0.6 : 0.9));
      if (tilt === 1) stamp(glow, x, y - s * 0.17, s * 1.5, o * 0.45);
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
      if (deep) { deep.draw({ age: age, clock: clock, step: step, still: calm.matches, yaw: yaw, energy: energy, scroll: Math.min(1, Math.max(0, scrollY / H)), px: px, py: py }); step = 0; return; }
      var open = Math.min(1, age / OPENING), n, b, p;
      var turn = Math.cos(yaw), depth = Math.sin(yaw);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      function place(x, y, z) {
        var far = x * depth + z * turn, k = 1 / (1 - far * 0.22);
        if (tilt < 1) {
          k = 1 + Math.min(1, y) * 0.16;
          return { x: cx + (x + (y > 1 ? 0 : z * 0.2)) * R, y: cy + (y > 1 ? tilt + (y - 1) * drop : y * tilt + z * 0.16) * R, k: k };
        }
        return { x: cx + (x * turn - z * depth) * R * k, y: cy + y * R * k, k: k };
      }

      var glory = ease((age - 1.6) / 2.6);
      stamp(halo, cx, cy, R * 4.6, 0.62 * ease(age / 2.4));
      if (rays && glory > 0) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(clock * 0.03);
        var rs = R * 4.2 * (0.7 + 0.3 * glory);
        ctx.globalAlpha = 0.8 * glory * dim; ctx.drawImage(rays, -rs / 2, -rs / 2, rs, rs); ctx.restore();
      }
      arch(ease((age - 0.3) / 2.6));

      for (n = 0; n < incense.length; n++) {
        b = incense[n]; p = (b.y + clock * b.v) % 1;
        stamp(mote, (b.x + Math.sin(clock * 0.5 + b.w) * 0.012) * W, H * (1.04 - p * 1.08), b.s * 2.2, b.o * Math.sin(p * Math.PI) * ease(age / 2));
      }
      var swirl = 1 + (1 - ease(age / 3.8)) * 1.5;
      for (n = 0; n < dust.length; n++) {
        b = dust[n]; var a = b.a + clock * b.v, q = place(Math.cos(a) * b.r * swirl, Math.sin(a) * b.r * swirl, b.z);
        stamp(mote, q.x, q.y, b.s * 2.4 * q.k, b.o * ease(age / 2.6) * (0.65 + 0.35 * Math.sin(b.a * 9 + clock * 2)));
      }

      /* The thread, then the beads. The light reaches bead n in the order it is prayed. */
      var reach = ease((age - 0.35) / 3.5) * (beads.length + 1), pts = [];
      for (n = 0; n < beads.length; n++) pts.push(place(beads[n].x, beads[n].y, 0));
      ctx.strokeStyle = '#d4b58e'; ctx.lineWidth = 1; ctx.globalAlpha = 0.5 * dim;
      ctx.beginPath();
      var foot = place(0, 1.6, 0);
      ctx.moveTo(foot.x, foot.y);
      for (n = 0; n < pts.length && n < reach; n++) ctx.lineTo(pts[n].x, pts[n].y);
      if (reach >= pts.length) ctx.lineTo(pts[5].x, pts[5].y);
      ctx.stroke();
      var walker = (clock * 5) % beads.length;
      for (n = 0; n < beads.length; n++) {
        var lit = Math.max(0, Math.min(1, reach - n));
        if (!lit) break;
        b = beads[n]; p = pts[n];
        var near = Math.abs(n - walker); near = Math.min(near, beads.length - near);
        var fresh = open < 1 ? Math.max(0, 1 - (reach - n) / 5) : 0, warm = Math.exp(-near * near / 5);
        var s = R * [0.24, 0.38, 0.46][b.big] * p.k * (tilt < 1 ? (n < 6 ? 0.36 : 0.56) : 1);
        stamp(glow, p.x, p.y, s * (1 + 0.45 * fresh + 0.35 * warm), lit * (0.72 + 0.28 * Math.max(fresh, warm)));
      }
      var c = place(0, 1.82, 0);
      cross(c.x, c.y, R * (tilt < 1 ? 0.33 : 0.46), ease(age / 0.9) * (0.72 + 0.28 * ease((age - 3.4) / 1.1)));
      if (veil) { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.drawImage(veil, 0, 0, veil.width * 14, veil.height * 14); }
      ctx.globalAlpha = 1;
    }

    function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; }
    function finish() { if (!ready) return; stop(); age = OPENING; energy = until = 0; if (shown) draw(); }
    /* The crown hangs its cross in the middle. */
    function home() { return tilt < 1 && deep ? (aim - 0.32) * 0.5 : aim; }
    /* Clock time decides when light rests, however slowly frames arrive. */
    function tick(now) {
      frame = 0;
      if (calm.matches) return finish(); /* A browser may drop the change event. */
      if (deep && last && now - last < 30 && now - moved > 2500 && age === OPENING && !grip) { frame = requestAnimationFrame(tick); return; } /* Drifting alone needs half the frames. */
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (!begun) begun = now;
      age = Math.min(OPENING, Math.max(age, (now - begun) / 1000));
      energy = Math.max(0, Math.min(1, (until - now) / 1000 / REST), Math.min(1, (OPENING - age) / 1.2));
      step = dt * energy;
      clock += step;
      /* It hangs in moving air: it sways, turns back slowly and goes a little too far. */
      if (grip) spin = Math.max(-4, Math.min(4, (grip.to - yaw) * 14)); else spin += (2.4 * Math.sin(home() + 0.2 * Math.sin(clock * 0.41) + 0.08 * Math.sin(clock * 0.97) - yaw) - 1.25 * spin) * step;
      yaw += spin * step;
      draw();
      if (energy > 0) frame = requestAnimationFrame(tick); else last = 0;
    }
    function wake(force) {
      if (!ready || calm.matches || !shown || !visible || document.hidden) return;
      if (force) until = (moved = performance.now()) + (deep ? 45 : REST) * 1000;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    var seen = new IntersectionObserver(function (e) {
      visible = e[e.length - 1].isIntersecting;
      if (!visible) finish(); else if (deep) wake(true);
    }, { rootMargin: '-11% 0% 0%' }); /* Behind the menu bar it is out of sight too. */
    seen.observe(hero);
    yaw = -0.9; aim = 0.32;
    size();
    draw(); /* Everything has been made once before the canvas joins the page. */
    hero.insertBefore(canvas, hero.querySelector('.cinematic-content'));
    function begin() { if (gone) return; ready = true; setTimeout(function () { if (age < OPENING) { finish(); if (deep) wake(true); } }, OPENING * 1000); if (calm.matches) { yaw = home(); finish(); } else wake(deep); }
    ctx.clearRect(0, 0, W, H);
    if (shown && window.WebGL2RenderingContext) { if (document.readyState === 'complete') deepen(begin); else addEventListener('load', function () { deepen(begin); }, { once: true }); }
    else begin();

    document.addEventListener('visibilitychange', function () { if (document.hidden) finish(); else if (deep) wake(true); });
    (calm.addEventListener ? calm.addEventListener.bind(calm, 'change') : calm.addListener.bind(calm))(function () { if (calm.matches) finish(); });
    watch([hero, hero.querySelector('.cinematic-content'), hero.querySelector('h1')], function () { if (size() && shown) { if (calm.matches || begun) draw(); else wake(); } });
    addEventListener('touchstart', function () { if (deep) wake(true); }, { passive: true });
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      aim = (e.clientX / innerWidth - 0.5) * 1.1;
      px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
      wake(true);
    }, { passive: true });
    addEventListener('scroll', function () {
      if (!visible) return;
      aim = 0.32 + Math.min(1, scrollY / H) * 0.8;
      wake(true);
    }, { passive: true });
  }
})();
