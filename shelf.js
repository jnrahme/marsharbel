// Every book near the window gets its thickness, turns with the row under the finger and opens with the scroll, in both
// directions. No clock moves a book; the birds fly once. The whole card stays one plain link that is never held up.
(() => {
  const shelf = document.querySelector('body.is-story-shelf>main');
  if (!shelf || !window.scMotion) return;
  const root = document.documentElement;
  // Without graphics the shelf stands still. The interface alone proves nothing.
  const card = (() => {
    try {
      const gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return !!gl;
    } catch { return false; }
  })();
  // Where nothing can move the page offers no button for it.
  const motion = window.scMotion(card ? '' : 'read'), print = matchMedia('print');
  // No movement without a button that stops it. Its words may be missing in a language.
  const button = () => !!window.SC_MENU_WORDS?.[root.lang]?.['motion.stop'];
  // Chromium reports no change of a medium that a frame has just read: whoever asks notices it.
  let calm;
  const still = () => { if (calm === !(calm = motion.matches || print.matches || !card || !button())) queueMicrotask(sync); return calm; };
  const hidden = () => document.hidden || root.classList.contains('sc-menu-open');
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
  const smooth = v => (v = clamp(v)) * v * (3 - 2 * v);
  const rtl = document.dir === 'rtl', way = rtl ? -1 : 1;

  const style = document.createElement('style');
  style.textContent = `${shelf.querySelector('[data-living]') ? '@view-transition{navigation:auto}' : ''}
.shelf-flight{position:absolute;z-index:-1;bottom:100%;left:calc(50% - 50vw);width:100vw;height:calc(var(--flight) * 1.7);pointer-events:none}
@media print{.shelf-flight{display:none}}
[data-binding=leather]{--stuff:url(/media/shelf/leather.webp)}
.promo-card>.promo-body{transition:opacity .22s}
@media screen and (max-width:32em){.is-aside:not(:focus-within){pointer-events:none}.is-aside:not(:focus-within)>.promo-body{opacity:0}.is-aside:not(:focus-within) .promo-link::after{pointer-events:auto;bottom:auto;height:var(--deep)}}
.promo-card.promo-card.promo-card.is-real>picture{box-shadow:inset 0 0 0 1px #0003,inset 0 1px #ffffff40,0 2px 3px #120500c0!important}
.wakes>picture{transition:box-shadow .3s}
@media(hover:none){.is-real .promo-link{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-user-drag:none}}`;
  document.head.append(style);

  /* ---------- the morning over the first case: /shelf-birds.js ---------- */
  const FLIGHT = 4700, ROUND = 2300;
  const sky = document.createElement('canvas');
  sky.className = 'shelf-flight';
  sky.setAttribute('aria-hidden', 'true');
  shelf.querySelector('.shelf-section').prepend(sky);
  let scene = null, age = 0, lean = 0, drawn = '', skyVisible = false;
  function fly() {
    if (!scene || !sky.clientWidth) return;
    const box = sky.getBoundingClientRect(), rest = still();
    if (rest) for (const bird of scene.birds) bird.trip = 0; // Who stops the movement finds no crane hanging in the air.
    lean = rest ? 0 : clamp((box.bottom / root.clientHeight - .55) * 2, -1, 1);
    const now = [rest ? 1 : age / FLIGHT, lean, ...scene.birds.map(bird => bird.trip)].map(v => v.toFixed(3)).join();
    if (now !== drawn) scene.draw(rest ? 1 : age / FLIGHT, lean);
    drawn = now;
  }
  // A touched crane flies a short round. The window listens: on the page some screen readers would call everything clickable.
  addEventListener('click', e => {
    if (still() || !scene || age < FLIGHT || e.target.closest?.('a,button,input,label')) return;
    const box = sky.getBoundingClientRect(), bird = scene.find(e.clientX - box.left, e.clientY - box.top);
    if (bird && !bird.trip) { bird.trip = .001; wake(); }
  });

  /* ---------- a book with its thickness ---------- */
  // Rules of the site watch every attribute "style" in the page: one change makes the browser look at 926 elements again. So a
  // card gets a shadow tree with the parts of the book and a mount that turns the cover. Parts "in" lie between the boards.
  const PARTS = `<style>
.parts{position:absolute;display:none;left:calc(50% - var(--cover) / 2);top:var(--air);width:var(--cover);height:var(--tall);pointer-events:none}
.mount{align-self:center;position:relative;z-index:1;transform-origin:0 var(--air);pointer-events:none}
:host(.is-real) .parts{display:block}:host(.is-real) .mount{z-index:3;will-change:transform}
i{position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;transform-origin:0 0}
.in{visibility:hidden}.is-open .in{visibility:visible}
.spill{z-index:0;transform-origin:50% 50%;background:radial-gradient(46% 7% at 46% 98%,#ffe3a2d9,#ffc46a00),radial-gradient(closest-side,#ffd27fe6,#ffad4a7a 38%,#ff9a3026 70%,#ff932800)}
.foot{z-index:0;height:46px;background:radial-gradient(50% 50%,#0d0300cc,#0d030066 50%,#0d030000)}
.back{border-radius:2px 5px 5px 2px;background:linear-gradient(90deg,#0000 60%,#0006),var(--cloth);box-shadow:14px 10px 24px #120500b8}
.spine,.joint{background:linear-gradient(90deg,#0009,#fff1 38%,#0000 60%,#0007),var(--stuff,url(/media/shelf/linen.webp)) 0 0/200px,var(--spine,var(--cloth));background-blend-mode:normal,hard-light,normal}
.fore{background:linear-gradient(90deg,#5a340f80,#0000 22%,#0000 70%,#3a1f0899),linear-gradient(#5a340f66,#0000 6% 94%,#5a340f99),repeating-linear-gradient(90deg,#fbf0d0 0 1px,#dcc290 1px 2px,#f1e0b4 2px 3px)}
.top{clip-path:inset(0 4px 0 6%);background:linear-gradient(#ecd9aa,#8d6a3a)}
.page,.lit{clip-path:inset(3.5px 4px 3.5px 6%)}
.page{background:linear-gradient(90deg,#8a5a26 6%,#d9b478 10%,#0000 26%,#0000 84%,#b98a4a66),url(/media/shelf/leather.webp) 0 0/150px,#f7ead0;background-blend-mode:normal,soft-light,normal}
.page b{position:absolute;inset:7% 17% 8% 14%;background:50% 40%/contain no-repeat;transform:scaleX(var(--way))}
.lit{background:radial-gradient(105% 80% at 6% 48%,#fffdf29e,#ffefb82b 26%,#ffd77a1a 66%,#ffb84d00)}
.rim{z-index:4;width:4px;height:calc(100% - 5px);background:linear-gradient(90deg,var(--cloth) 45%,#ffd98c)}
.joint{z-index:5;clip-path:inset(0 92.4% 0 0);background-image:linear-gradient(90deg,#0006,#ffffff38 2.4%,#0000 4.4%,#0007 6.7%,#fff3 7.6%),var(--stuff,url(/media/shelf/linen.webp));border-radius:2px}
.bloom{z-index:6;transform-origin:50% 50%;background:radial-gradient(closest-side,#ffe7a8b8,#ffc65c45 50%,#ffb03c00)}
</style><span class="parts" aria-hidden="true"><i class="spill in"></i><i class="foot"></i><i class="back"></i><i class="spine"></i><i class="fore"></i><i class="top"></i><i class="page in"></i><i class="page in"></i><i class="page in"><b></b></i><i class="lit in"></i><i class="rim"></i><i class="joint"></i><i class="bloom in"></i></span><div class="mount"><slot name="cover"></slot></div><slot></slot>`;
  const books = new Map(), near = new Set(), rows = [];
  function equip(book) {
    const tree = book.card.attachShadow({ mode: 'open' });
    tree.innerHTML = PARTS;
    book.host = tree.querySelector('.parts');
    book.parts = [...book.host.children];
    book.mount = tree.querySelector('.mount');
    book.cover.slot = 'cover';
  }
  // Four at a time, in idle moments: no swipe waits for a whole row.
  const idle = window.requestIdleCallback || (work => setTimeout(work, 90));
  function prepare() {
    const next = still() || hidden() ? [] : [...books.values()].filter(book => !book.host).slice(0, 4);
    next.forEach(equip);
    if (next.length) idle(prepare);
  }
  // The window as it is laid out: Safari takes the zoom of two fingers off innerWidth.
  let wide = 0, tall = 0;
  function measure(list, soft = 1) {
    wide = root.clientWidth; tall = root.clientHeight;
    rows.forEach(row => look(row, soft));
    return list.map(book => [book, book.host.getBoundingClientRect()]);
  }
  // All is written, then measured once, then posed: one layout for all books.
  // The first books are seen while they get up: they begin as flat as their still picture.
  let awake = false;
  function dress() {
    if (still()) return;
    const list = [...near].filter(book => !book.real);
    list.forEach(book => book.host || equip(book));
    if (!awake && list[0]) getComputedStyle(list[0].cover).boxShadow; // Now the painted edge can fade into the real one.
    for (const book of list) {
      book.real = true; book.last = '';
      book.front = awake ? 0 : 1;
      book.card.classList.add('is-real');
      book.card.classList.toggle('wakes', !awake);
    }
    awake ||= list.length > 0;
    measure(list).forEach(([book, box]) => { goal(book, box, 0); book.yaw *= 1 - book.front; pose(book); });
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
    book.held = book.over = false;
    book.card.classList.remove('is-real');
  }
  // Measured from the upper left corner of the closed cover. A book read from right to left is the same in a mirror; only its
  // cover is mirrored once more.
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
    const far = w * 5.4, board = 3.5, hinge = w * .075, flip = rtl ? `translateX(${w}px)scaleX(-1)` : '';
    const eye = `${flip}translate(${ex}px,${ey}px)perspective(${far}px)translate(${-ex}px,${-ey}px)translate3d(${w / 2}px,0,${-t / 2}px)rotateY(${yaw}deg)translate3d(${-w / 2}px,0,${t / 2}px)`;
    const turn = (angle, z = 0) => `${eye}translate3d(${hinge}px,0,${z}px)rotateY(${-angle}deg)translateX(${-hinge}px)`, cover = turn(open);
    book.mount.style.transform = cover + flip;
    joint.style.transform = eye;
    foot.style.transform = `${cover}translate3d(0,${h}px,0)rotateX(90deg)translateY(-24px)`;
    rim.style.transform = `${cover}translate(${w - .7}px,2.5px)rotateY(90deg)`;
    back.style.transform = `${eye}translateZ(${board - t}px)`;
    spine.style.transform = `${eye}rotateY(90deg)`;
    fore.style.transform = `${eye}translate(${w - 4}px,3.5px)rotateY(90deg)`;
    top.style.transform = `${eye}translateY(3.5px)rotateX(-90deg)`;
    const ajar = open > .4, shine = smooth(open / 30);
    if (ajar !== book.ajar) {
      book.host.classList.toggle('is-open', book.ajar = ajar);
      // The first leaf bears the painting of the cover.
      leaf2.firstChild.style.backgroundImage = `url("${book.image.currentSrc}")`;
    }
    if (!ajar) return true;
    page.style.transform = `${eye}translateZ(${-board}px)`;
    leaf.style.transform = turn(open * .16, -board + .4);
    leaf2.style.transform = lit.style.transform = turn(open * .4, -board + .8); // The light lies on the first leaf.
    leaf2.firstChild.style.opacity = smooth(open / 12 - 2.7); // No dark strip beside the cover.
    lit.style.opacity = spill.style.opacity = shine;
    bloom.style.opacity = shine * .8;
    // The light of the last book ends with its row, or the row would snap to and fro and never rest.
    const long = .8 + shine * .6;
    spill.style.transform = `translateX(${way * Math.min(w * .5, book.room + w * (1 - long) / 2)}px)scale(${way * long},${.9 + shine * .3})`;
    bloom.style.transform = `translateX(${way * Math.min(w * (Math.cos(open / 57.3) - .32), book.room + w * .25)}px)scale(.5,1)`;
    return true;
  }

  /* ---------- what the finger, the mouse and the scroll ask for ---------- */
  let frame = 0, last = 0;
  function wake() { if (!frame && !hidden() && !still()) frame = requestAnimationFrame(step); }
  function cancel() { cancelAnimationFrame(frame); frame = last = 0; }
  // A painting counts when it has come, is decoded and had a frame to appear in: no blank cover opens.
  function paint(book) {
    const image = book.image;
    if (book.painted || !image.complete || !image.naturalWidth) return;
    image.decode().then(() => requestAnimationFrame(() => requestAnimationFrame(() => { book.painted = true; wake(); })), () => {});
  }
  // Where the eye rests in a row that is swiped, from its first book to its last. It goes there softly: some rows are short.
  // Safari's zoom of two fingers moves a row with its books.
  function look(row, soft) {
    const { grid, far } = row, side = grid.clientWidth / 2 - row.side;
    row.middle = grid.getBoundingClientRect().left + grid.clientWidth / 2;
    if (!row.swipe) return;
    row.focus += (way * side * (far > 0 ? 2 * clamp(Math.abs(grid.scrollLeft) / far) - 1 : -1) - row.focus) * soft;
  }
  function goal(book, box, now) {
    const row = book.row, middle = tall / 2, center = box.left + box.width / 2 - row.middle, height = box.top + box.height * .5;
    book.w = box.width; book.h = box.height;
    const place = (height - middle) / middle; // 1: at the lower edge of the window, -1: at the upper one
    let ask;
    if (row.swipe) {
      const aside = (center - row.focus) / row.pitch;
      book.yaw = -clamp(aside, -1.5, 1.5) * 20 - way * 8;
      ask = 32 * smooth(1.16 - Math.abs(place) * 1.25) * smooth(1.12 - Math.abs(aside) * 1.75);
    } else {
      // On a wide screen the books of a row take turns, in reading order.
      book.yaw = -center / wide * 20 - way * 6;
      const turn = .46 - .92 * book.column / Math.max(1, row.columns - 1);
      ask = 30 * smooth(1.05 - Math.abs(place - turn) * 2.9);
    }
    if (book.finger && now - book.finger > 95) book.held = true;
    if (book.over) ask = Math.max(16, Math.acos(clamp(book.reach, 0, 1)) * 57.3 * .92); // The edge of the cover goes with the mouse.
    if (book.focus) ask = Math.max(ask, 46);
    if (book.held) ask = Math.max(ask, 58);
    // A reader that begins with the closed book gets it closed and from the front; into the others it opens wide.
    if (book.leaving) ask = book.living ? 0 : 82;
    book.ex = wide / 2 - box.left;
    book.ey = clamp(middle * .92 - box.top, -box.height * .35, box.height * .8);
    return book.painted ? ask : 0;
  }
  function step(now) {
    frame = 0;
    if (hidden() || still()) return;
    // The flight keeps its time, the books move in small steps.
    const past = last ? Math.min(200, now - last) : 16, dt = Math.min(50, past);
    last = now;
    let more = false;
    if (scene && skyVisible) {
      age = Math.min(age + past, FLIGHT);
      for (const bird of scene.birds) if (bird.trip) { bird.trip += past / ROUND; if (bird.trip >= 1) bird.trip = 0; else more = true; }
      fly();
      more ||= age < FLIGHT;
    }
    for (const [book, box] of measure([...near].filter(book => book.real), 1 - Math.exp(-dt / 70))) {
      const target = goal(book, box, now);
      book.front += ((book.leaving && book.living ? 1 : 0) - book.front) * (1 - Math.exp(-dt / 60));
      book.yaw *= 1 - book.front;
      // A spring, at rest after about 300 ms.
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
    dress();
    wake();
  }, { rootMargin: '15% 20%' });
  shelf.querySelectorAll('.shelf-section>.promo-grid').forEach(grid => {
    const row = { grid, focus: 0, books: [] };
    // On a phone the window cuts the words of the neighbours: they wait for their turn, also on a still shelf.
    const turns = new IntersectionObserver(all => all.forEach(e => e.target.classList.toggle('is-aside', !e.isIntersecting)), { root: grid, rootMargin: '0px -45%' });
    rows.push(row);
    grid.querySelectorAll('.promo-card').forEach(card => {
      const cover = card.querySelector('picture'), link = card.querySelector('.promo-link');
      const book = { id: books.size, row, card, cover, link, image: cover.querySelector('img'), living: 'living' in card.dataset, open: 0, speed: 0, front: 0 };
      books.set(card, card.book = book);
      turns.observe(card);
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
      // A finger that rests looks into the book. The menu of the browser would lie over it.
      card.addEventListener('contextmenu', e => { if (book.held) e.preventDefault(); });
      link.addEventListener('focus', () => { book.focus = link.matches(':focus-visible'); wake(); });
      link.addEventListener('blur', () => { book.focus = false; wake(); });
      link.addEventListener('click', e => {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        book.leaving = true; wake();
        // The browser carries the cover over to such a reader.
        cover.style.viewTransitionName = 'sc-book';
        setTimeout(() => { stay(book); wake(); }, 6000); // No network: the book closes again.
        try { sessionStorage.setItem('scBook', JSON.stringify({ href: link.href, at: Date.now() })); } catch { /* Storage is optional. */ }
      });
    });
  });
  function size() {
    if (scene) { scene.size(); drawn = ''; fly(); }
    for (const row of rows) {
      const { grid } = row, style = getComputedStyle(grid), shown = row.books.filter(book => book.card.offsetWidth);
      if (!shown.length) continue;
      row.swipe = style.display === 'flex';
      row.pitch = Math.min(...shown.map(book => book.card.offsetWidth)); // One book may have the room of two.
      row.side = parseFloat(style.paddingInlineStart) + row.pitch / 2;
      row.far = shown.reduce((sum, book) => sum + book.card.offsetWidth, 2 * row.side - row.pitch - grid.clientWidth);
      row.columns = Math.round(grid.clientWidth / row.pitch);
      // Its place, as one reads.
      for (const book of shown) {
        const { offsetLeft: x, offsetWidth: wide } = book.card;
        book.column = Math.round((rtl ? grid.clientWidth - x - wide : x) / row.pitch);
        book.room = row.swipe && book === shown.at(-1) ? row.side - book.cover.offsetWidth / 2 : 1e4;
      }
    }
    wake();
  }
  function sync() {
    cancel();
    if (still()) awake = false;
    for (const book of books.values()) {
      stay(book);
      book.held = false; book.finger = 0; book.focus = book.link.matches(':focus-visible');
      if (still()) undress(book);
    }
    dress();
    fly();
    wake();
    idle(prepare);
    pieces?.sync();
    if (!still() && !asked && shelf.querySelector('.shelf-piece')) { asked = true; idle(() => load('/shelf-pieces.js', () => { pieces = window.scShelfPieces?.({ still, hidden }); })); }
  }
  observer.observe(sky);
  books.forEach((book, card) => observer.observe(card));
  shelf.addEventListener('load', () => near.forEach(paint), true); // A late painting still gets its turn.
  addEventListener('scroll', wake, { capture: true, passive: true }); // The page, and the rows under a finger.
  addEventListener('resize', size); // Before the next frame: a light from the old window leaves its row too long.
  new ResizeObserver(size).observe(shelf);
  new MutationObserver(size).observe(shelf, { subtree: true, attributeFilter: ['hidden'] }); // The search takes books out of their row.
  const pause = () => hidden() ? cancel() : (wake(), idle(prepare));
  new MutationObserver(pause).observe(root, { attributeFilter: ['class'] });
  new MutationObserver(sync).observe(root, { attributeFilter: ['lang'] }); // When a browser translates the page.
  document.addEventListener('visibilitychange', pause);
  addEventListener('pageshow', sync);
  motion.addEventListener('change', sync);
  print.addEventListener('change', sync);
  let pieces = null, asked = false;
  const load = (src, onload) => document.head.append(Object.assign(document.createElement('script'), { src, onload }));
  size();
  sync();
  load('/shelf-birds.js', () => { scene = window.scShelfSky?.(sky); sky.birds = scene?.birds; size(); });
})();
