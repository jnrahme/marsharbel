// The shelf comes to life: every book near the window gets its thickness, turns with the row under the finger and opens
// with the scroll, in both directions. Nothing here runs by a clock but the birds, which fly once.
// The whole card stays one plain link that is never held up.
(() => {
  const shelf = document.querySelector('body.is-story-shelf>main');
  if (!shelf || !window.scMotion) return;
  const root = document.documentElement;
  const motion = window.scMotion(), print = matchMedia('print');
  // Where graphics are switched off the shelf stands still. The interface alone proves nothing.
  const card = (() => {
    try {
      const gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return !!gl;
    } catch { return false; }
  })();
  // No movement without a button that stops it. Its words may still be missing in a language.
  const button = () => !!window.SC_MENU_WORDS?.[root.lang]?.['motion.stop'];
  const still = () => motion.matches || print.matches || !card || !button();
  const hidden = () => document.hidden || root.classList.contains('sc-menu-open');
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
  const smooth = v => (v = clamp(v)) * v * (3 - 2 * v);
  const rtl = document.dir === 'rtl', way = rtl ? -1 : 1;

  const style = document.createElement('style');
  style.textContent = `
@view-transition{navigation:auto}
.shelf-flight{position:absolute;z-index:-1;bottom:100%;left:0;width:100%;height:var(--flight);overflow:visible;pointer-events:none}
[dir=rtl] .shelf-flight{transform:scaleX(-1)}
@media print{.shelf-flight{display:none}}
[data-binding=leather]{--stuff:url(/media/shelf/leather.webp)}
.promo-card>.promo-body{transition:opacity .22s}
.is-aside>.promo-body{opacity:0}
.promo-card.promo-card.promo-card.is-real>picture{box-shadow:inset 0 0 0 1px #0003,inset 0 1px #ffffff40!important}`;
  document.head.append(style);

  /* ---------- the morning over the first case ---------- */
  function svg(parent, name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    parent.append(el);
    return el;
  }
  const piece = (parent, d, fill) => svg(parent, 'path', { d, fill });
  const sky = svg(shelf.querySelector('.shelf-section'), 'svg', { 'aria-hidden': true, class: 'shelf-flight' });
  const glow = svg(svg(sky, 'defs', {}), 'radialGradient', { id: 'shelf-dawn' });
  svg(glow, 'stop', { 'stop-color': '#fff' });
  svg(glow, 'stop', { offset: .45, 'stop-color': '#fff2b8', 'stop-opacity': .75 });
  svg(glow, 'stop', { offset: 1, 'stop-color': '#ffe27d', 'stop-opacity': 0 });
  const dawn = svg(sky, 'g', {});
  svg(dawn, 'circle', { r: 122, fill: 'url(#shelf-dawn)' });
  svg(dawn, 'circle', { r: 33, fill: '#fffbd6' });
  for (let i = 0; i < 15; i++) piece(dawn, 'M-1,40L0,61L1,40Z', '#fff8c2').setAttribute('transform', `rotate(${24 * i})`);
  const clouds = [0, 1, 2, 3].map(() => piece(sky, 'M0,0Q8,-9,27,-9Q43,-30,70,-21Q93,-50,119,-18Q145,-23,151,-9Q177,-9,187,0Z', '#fff9e7ac'));
  const birds = [['#bd5120', '#ffac44'], ['#227282', '#78c4bb'], ['#a64133', '#f07747']].map(([ink, fold]) => {
    const bird = svg(sky, 'g', { class: 'paper-bird' });
    const back = svg(bird, 'g', {});
    piece(back, 'M-18,-9L16,-59L9,-14Z', fold);
    piece(back, 'M-18,-9L7,-35L9,-14Z', ink);
    piece(bird, 'M-17,-10L-55,-31L-25,-4L-5,0Z', fold);
    piece(bird, 'M-55,-31L-22,-9L-14,-10Z', '#fff7d6');
    piece(bird, 'M-27,-16L-10,0L9,0L23,-13Z', ink);
    piece(bird, 'M-25,-15L-7,-4L18,-13Z', fold);
    piece(bird, 'M7,0L27,-35L35,-34L21,-11Z', fold);
    piece(bird, 'M7,0L26,-34L19,-11Z', '#fff1b4');
    piece(bird, 'M27,-35L37,-35L46,-26L33,-30Z', ink);
    const wing = svg(bird, 'g', {});
    piece(wing, 'M-8,-3L-37,-61L12,-15Z', '#fffef2');
    piece(wing, 'M-8,-3L-37,-61L-6,-21Z', '#ffe4a3');
    piece(wing, 'M-8,-3L-6,-21L12,-15Z', fold);
    piece(wing, 'M-6,-21L-37,-61L12,-15Z', '#fff8df');
    return { bird, back, wing };
  });
  const FLIGHT = 4700;
  let w = 0, h = 0, age = 0, drawn = 0, skyVisible = false;
  function fly(time) {
    const unit = Math.min(w / 465, h / 115), t = smooth(time);
    dawn.setAttribute('transform', `translate(${w * .57} ${h * (1.2 - t * .5)}) scale(${h / 100})`);
    clouds.forEach((cloud, i) => {
      const x = w * ([.005, .27, .53, .72][i] + t * .024);
      cloud.setAttribute('transform', `translate(${x} ${h * (.63 + i % 2 * .22)}) scale(${Math.min(w / 740, unit) * [.98, .67, .85, .98][i]})`);
    });
    birds.forEach(({ bird, wing, back }, i) => {
      const v = clamp((time - .048 * i) / .90), u = smooth(v);
      const a = Math.sin(2 * Math.PI * v), x = w * (.105 + i * .242 + .236 * u + .064 * a);
      const y = h * (1 - (1 - u) * (.21 + .25 * Math.sin(Math.PI * v) ** 2 + .035 * a)) - 1;
      bird.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.sin(v * 5 * Math.PI) * (1 - u) * 11}) scale(${unit * [.72, 1.04, .8][i]})`);
      const beat = Math.sin(v * Math.PI * 9 + i) * Math.sin(Math.PI * v);
      back.setAttribute('transform', `translate(0,-12),scale(1,${.76 - beat * .57}) translate(0 12)`);
      wing.setAttribute('transform', `translate(-7,-10),skewX(${beat * 23}) scale(1 ${.74 + beat * .66}) translate(7 10)`);
    });
  }

  /* ---------- a book with its thickness ---------- */
  // Rules of the site watch the attribute "style" of everything in the page: one change of it makes the browser look at 926
  // elements again, in every frame. So a card gets a shadow tree. In it stand the parts of the book and a mount that turns the
  // cover; the picture, the words and the link stay where they are in the page. Parts of the class "in" lie between the boards.
  const PARTS = `<style>
.parts{position:absolute;display:none;left:calc(50% - var(--cover) / 2);top:var(--air);width:var(--cover);height:var(--tall);pointer-events:none}
.mount{align-self:center;position:relative;z-index:1;transform-origin:0 var(--air);pointer-events:none}
:host(.is-real) .parts{display:block}:host(.is-real) .mount{z-index:3;will-change:transform}
i{position:absolute;left:0;top:0;width:100%;height:100%;display:block;z-index:1;pointer-events:none;transform-origin:0 0}
.in{visibility:hidden}.is-open .in{visibility:visible}
.spill{z-index:0;transform-origin:50% 50%;background:radial-gradient(46% 7% at 46% 98%,#ffe3a2d9,#ffc46a00),radial-gradient(closest-side,#ffd27fe6,#ffad4a7a 38%,#ff9a3026 70%,#ff932800)}
.foot{z-index:0;height:46px;background:radial-gradient(50% 50%,#0d0300cc,#0d030066 50%,#0d030000)}
.back{border-radius:2px 5px 5px 2px;background:linear-gradient(90deg,#0000 60%,#0006),var(--cloth);box-shadow:14px 10px 24px #120500b8}
.spine,.joint{background:linear-gradient(90deg,#0009,#fff1 38%,#0000 60%,#0007),var(--stuff,url(/media/shelf/linen.webp)) 0 0/200px,var(--spine,var(--cloth));background-blend-mode:normal,hard-light,normal}
.fore{background:linear-gradient(90deg,#5a340f80,#0000 22%,#0000 70%,#3a1f0899),linear-gradient(#5a340f66,#0000 6% 94%,#5a340f99),repeating-linear-gradient(90deg,#fbf0d0 0 1px,#dcc290 1px 2px,#f1e0b4 2px 3px)}
.top{background:linear-gradient(#0000,#3a1f0880),repeating-linear-gradient(#f8ebc8 0 1px,#d2b67e 1px 2px)}
.page,.lit{clip-path:inset(3.5px 4px 3.5px 6%)}
.page{background:linear-gradient(90deg,#8a5a26 6%,#d9b478 10%,#0000 26%,#0000 84%,#b98a4a66),url(/media/shelf/leather.webp) 0 0/150px,#f7ead0;background-blend-mode:normal,soft-light,normal}
.lit{background:radial-gradient(105% 80% at 6% 48%,#fffdf2,#ffefb8e6 40%,#ffd77a99 68%,#ffb84d33 90%,#ffb84d00)}
.rim{z-index:4;width:4px;height:calc(100% - 5px);background:linear-gradient(90deg,var(--cloth) 45%,#ffd98c)}
.joint{z-index:5;clip-path:inset(0 92.4% 0 0);background-image:linear-gradient(90deg,#0006,#ffffff38 2.4%,#0000 4.4%,#0007 6.7%,#fff3 7.6%),var(--stuff,url(/media/shelf/linen.webp));border-radius:2px}
.bloom{z-index:6;transform-origin:50% 50%;background:radial-gradient(closest-side,#ffe7a8b8,#ffc65c45 50%,#ffb03c00)}
</style><span class="parts" aria-hidden="true">` + ['spill in', 'foot', 'back', 'spine', 'fore', 'top', 'page in', 'page in', 'page in', 'lit in', 'rim', 'joint', 'bloom in'].map(name => `<i class="${name}"></i>`).join('') +
    '</span><div class="mount"><slot name="cover"></slot></div><slot></slot>';
  const books = new Map(), near = new Set(), rows = [];
  function equip(book) {
    const tree = book.card.attachShadow({ mode: 'open' });
    tree.innerHTML = PARTS;
    book.host = tree.querySelector('.parts');
    book.parts = [...book.host.children];
    book.mount = tree.querySelector('.mount');
    book.cover.slot = 'cover';
  }
  // Four at a time while nothing else is to do, so that no swipe has to wait for a whole row.
  const idle = window.requestIdleCallback || (work => setTimeout(work, 90));
  function prepare() {
    const next = still() ? [] : [...books.values()].filter(book => !book.host).slice(0, 4);
    next.forEach(equip);
    if (next.length) idle(prepare);
  }
  // First everything is written, then measured once, then posed: the page is laid out one time and not once for every book.
  function dress(list) {
    list = list.filter(book => !book.real);
    for (const book of list) {
      if (!book.host) equip(book);
      book.real = true; book.last = '';
      book.card.classList.add('is-real');
    }
    rows.forEach(look);
    list.map(book => [book, book.host.getBoundingClientRect()]).forEach(([book, box]) => { goal(book, box, 0); pose(book); });
  }
  function stay(book) {
    if (book.leaving) book.cover.style.viewTransitionName = '';
    book.leaving = false;
  }
  function undress(book) {
    if (!book.real) return;
    book.real = false;
    book.mount.style.transform = '';
    book.open = book.speed = 0;
    book.held = book.over = book.out = false;
    book.card.classList.remove('is-real', 'is-aside');
  }
  // Everything is measured from the upper left corner of the closed cover, in points of the screen. A book that is read from
  // right to left is the same book in a mirror; only its cover, with the painting and the title, is mirrored once more.
  function pose(book) {
    const { w, h, parts, open } = book, t = w * (.125 + book.id * 7 % 5 * .012), ex = rtl ? w - book.ex : book.ex, ey = book.ey, yaw = way * book.yaw;
    const now = [open, yaw, ex, ey].map(v => v.toFixed(2)).join();
    if (now === book.last) return false;
    book.last = now;
    const [spill, foot, back, spine, fore, top, page, leaf, leaf2, lit, rim, joint, bloom] = parts;
    if (book.sized !== w) {
      book.sized = w;
      spine.style.width = fore.style.width = top.style.height = t + 'px';
      fore.style.height = h - 7 + 'px';
    }
    const far = w * 5.4, board = 3.5, hinge = w * .075, flip = rtl ? `translateX(${w}px) scaleX(-1) ` : '';
    const eye = `${flip}translate(${ex}px,${ey}px) perspective(${far}px) translate(${-ex}px,${-ey}px) translate3d(${w / 2}px,0,${-t / 2}px) rotateY(${yaw}deg) translate3d(${-w / 2}px,0,${t / 2}px) `;
    const turn = (angle, z = 0) => `${eye}translate3d(${hinge}px,0,${z}px) rotateY(${-angle}deg) translateX(${-hinge}px)`, cover = turn(open);
    book.mount.style.transform = cover + ' ' + flip;
    joint.style.transform = eye;
    foot.style.transform = `${cover} translate3d(0,${h}px,0) rotateX(90deg) translateY(-24px)`;
    rim.style.transform = `${cover} translate(${w - .7}px,2.5px) rotateY(90deg)`;
    back.style.transform = `${eye}translateZ(${board - t}px)`;
    spine.style.transform = `${eye}rotateY(90deg)`;
    fore.style.transform = `${eye}translate(${w - 4}px,3.5px) rotateY(90deg)`;
    top.style.transform = `${eye}translateY(3.5px) rotateX(-90deg)`;
    // What lies between the boards is hidden while they are closed.
    const ajar = open > .4, shine = smooth(open / 30);
    if (ajar !== book.ajar) book.host.classList.toggle('is-open', book.ajar = ajar);
    if (!ajar) return true;
    page.style.transform = `${eye}translateZ(${-board}px)`;
    leaf.style.transform = turn(open * .16, -board + .4);
    leaf2.style.transform = lit.style.transform = turn(open * .4, -board + .8); // The light lies on the first leaf.
    lit.style.opacity = spill.style.opacity = shine;
    bloom.style.opacity = shine * .8;
    spill.style.transform = `translateX(${way * w * .5}px) scale(${way * (.8 + shine * .6)},${.9 + shine * .3})`;
    bloom.style.transform = `translateX(${way * w * (Math.cos(open / 57.3) - .32)}px) scale(.5,1)`;
    return true;
  }

  /* ---------- what the finger, the mouse and the scroll ask for ---------- */
  let frame = 0, last = 0;
  function wake() { if (!frame && !hidden() && !still()) frame = requestAnimationFrame(step); }
  function cancel() { cancelAnimationFrame(frame); frame = last = 0; }
  // A painting counts when all of it has come, is decoded and had a frame to appear in. No blank cover opens.
  function paint(book) {
    const image = book.image;
    if (book.painted || !image.complete || !image.naturalWidth) return;
    image.decode().then(() => requestAnimationFrame(() => requestAnimationFrame(() => { book.painted = true; wake(); })), () => {});
  }
  // Where the eye rests in a row that is swiped: on the first book at its beginning, on the last one at its end.
  function look(row) {
    if (!row.swipe) return;
    const { grid } = row, far = grid.scrollWidth - grid.clientWidth, side = grid.clientWidth / 2 - row.side;
    row.focus = way * side * (far > 0 ? 2 * Math.abs(grid.scrollLeft) / far - 1 : -1);
  }
  function goal(book, box, now) {
    const middle = innerHeight * .5, center = box.left + box.width / 2 - innerWidth / 2;
    const row = book.row, height = box.top + box.height * .5;
    book.w = box.width; book.h = box.height;
    const place = (height - middle) / middle;                  // 1: at the lower edge of the window, -1: at the upper one
    let ask;
    if (row.swipe) {
      const aside = (center - row.focus) / row.pitch;
      // On a phone the words of the neighbours are cut by the window: they wait until their book is in the middle.
      const out = row.pitch * 1.6 > innerWidth && Math.abs(aside) > .55 && !book.focus;
      if (out !== book.out) book.card.classList.toggle('is-aside', book.out = out);
      book.yaw = -clamp(aside, -1.5, 1.5) * 20 - way * 8;
      ask = 32 * smooth(1.16 - Math.abs(place) * 1.25) * smooth(1.12 - Math.abs(aside) * 1.75);
    } else {
      // On a wide screen the books of a row take turns as the row goes by, in reading order.
      book.yaw = -center / innerWidth * 20 - way * 6;
      const turn = .46 - .92 * book.column / Math.max(1, row.columns - 1);
      ask = 30 * smooth(1.05 - Math.abs(place - turn) * 2.9);
    }
    if (book.finger && now - book.finger > 95) book.held = true;
    if (book.over) ask = Math.max(16, Math.acos(clamp(book.reach, 0, 1)) * 57.3 * .92); // The edge of the cover goes with the mouse.
    if (book.focus) ask = Math.max(ask, 46);
    if (book.held) ask = Math.max(ask, 58);
    // A story whose reader begins with the closed book gets it closed and turned to the front; into the others it opens wide.
    if (book.leaving) ask = book.living ? 0 : 82;
    book.ex = innerWidth / 2 - box.left;
    book.ey = clamp(middle * .92 - box.top, -box.height * .35, box.height * .8);
    return book.painted ? ask : 0;
  }
  function step(now) {
    frame = 0;
    if (hidden() || still()) return;
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    let more = false;
    if (skyVisible && age < FLIGHT) {
      age = Math.min(age + dt, FLIGHT);
      if (now - drawn > 30 || age === FLIGHT) { drawn = now; fly(age / FLIGHT); }
      more = age < FLIGHT;
    }
    const boxes = [...near].filter(book => book.real).map(book => [book, book.host.getBoundingClientRect()]);
    rows.forEach(look);
    for (const [book, box] of boxes) {
      const target = goal(book, box, now);
      book.front += ((book.leaving && book.living ? 1 : 0) - book.front) * (1 - Math.exp(-dt / 60));
      book.yaw *= 1 - book.front;
      // A spring: soft at the beginning, soft at the end, at rest after about 300 ms.
      const stiff = book.held || book.leaving ? 210 : 300, damp = 2 * Math.sqrt(stiff) * .92;
      for (let rest = dt; rest > 0; rest -= 8) {
        const s = Math.min(8, rest) / 1000;
        book.speed += ((target - book.open) * stiff - book.speed * damp) * s;
        book.open += book.speed * s;
      }
      if (Math.abs(target - book.open) < .05 && Math.abs(book.speed) < .6) { book.open = target; book.speed = 0; }
      else more = true;
      book.open = clamp(book.open, 0, 88);
      if ((book.finger && !book.held) || book.front % 1 > .01) more = true;
      if (pose(book)) more = true;
    }
    if (more) wake();
    else last = 0;
  }

  /* ---------- who is near, who touches ---------- */
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const book = books.get(target);
      if (target === sky) skyVisible = isIntersecting;
      else if (isIntersecting) { near.add(book); paint(book); book.focus = book.link.matches(':focus-visible'); }
      else { near.delete(book); undress(book); }
    }
    if (!still()) dress([...near]);
    wake();
  }, { rootMargin: '15% 20%' });
  shelf.querySelectorAll('.shelf-section .promo-grid').forEach(grid => {
    const row = { grid, focus: 0, books: [] };
    rows.push(row);
    grid.querySelectorAll('.promo-card').forEach(card => {
      const cover = card.querySelector('picture'), link = card.querySelector('.promo-link');
      const book = { id: books.size, row, card, cover, link, image: cover.querySelector('img'), living: 'living' in card.dataset, open: 0, speed: 0, front: 0 };
      books.set(card, card.book = book);
      row.books.push(book);
      const free = () => { book.finger = 0; book.held = false; wake(); };
      card.addEventListener('pointerdown', e => {
        if (e.button) return;
        book.finger = performance.now(); book.from = [e.clientX, e.clientY]; wake();
      });
      // A finger that scrolls the page or the row wants no book.
      card.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse') {
          const box = card.getBoundingClientRect(), x = e.clientX - box.left - (card.offsetWidth - cover.offsetWidth) / 2;
          book.over = true; book.reach = (rtl ? cover.offsetWidth - x : x) / cover.offsetWidth; wake();
        } else if (book.finger && Math.hypot(e.clientX - book.from[0], e.clientY - book.from[1]) > 9) free();
      });
      card.addEventListener('pointerleave', () => { book.over = false; free(); });
      card.addEventListener('pointerup', free);
      card.addEventListener('pointercancel', free);
      link.addEventListener('focus', () => { book.focus = link.matches(':focus-visible'); wake(); });
      link.addEventListener('blur', () => { book.focus = false; wake(); });
      link.addEventListener('click', e => {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        book.leaving = true; wake();
        // The browser carries the cover over to a reader that begins with the same closed book.
        cover.style.viewTransitionName = 'sc-book';
        setTimeout(() => { stay(book); wake(); }, 6000); // No network: the book closes again.
        try { sessionStorage.setItem('scBook', JSON.stringify({ href: link.href, at: Date.now() })); } catch { /* Storage is optional. */ }
      });
    });
  });
  function size() {
    w = sky.clientWidth; h = sky.clientHeight;
    fly(still() ? 1 : age / FLIGHT);
    for (const row of rows) {
      const { grid } = row, style = getComputedStyle(grid), shown = row.books.filter(book => book.card.offsetWidth);
      if (!shown.length) continue;
      row.swipe = style.display === 'flex';
      row.pitch = Math.min(...shown.map(book => book.card.offsetWidth)); // One book may have the room of two.
      row.side = parseFloat(style.paddingInlineStart) + row.pitch / 2;
      row.columns = Math.round(grid.clientWidth / row.pitch);
      // The place of a book in its row, from where one begins to read.
      for (const book of shown) { const { offsetLeft: x, offsetWidth: wide } = book.card; book.column = Math.round((rtl ? grid.clientWidth - x - wide : x) / row.pitch); }
    }
    wake();
  }
  function sync() {
    cancel();
    for (const book of books.values()) {
      stay(book);
      book.held = false; book.finger = 0; book.focus = book.link.matches(':focus-visible');
      if (still()) undress(book);
    }
    if (!still()) dress([...near]);
    fly(still() ? 1 : age / FLIGHT);
    wake();
    idle(prepare);
  }
  observer.observe(sky);
  books.forEach((book, card) => observer.observe(card));
  shelf.addEventListener('load', () => near.forEach(paint), true); // A late painting still gets its turn.
  shelf.addEventListener('scroll', wake, { capture: true, passive: true }); // The rows under a finger.
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(size).observe(shelf);
  new MutationObserver(() => hidden() ? cancel() : wake()).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => hidden() ? cancel() : wake());
  addEventListener('pageshow', sync);
  motion.addEventListener('change', sync);
  print.addEventListener('change', sync);
  size();
  sync();
})();
