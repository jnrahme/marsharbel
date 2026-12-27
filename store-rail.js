/* The same Shopify records supply the rail, detail sheet and tote.
   store-rack.js draws the clothes; without it the photographs hang here as plain pictures. */
(() => {
  const section = document.querySelector('#vespers'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!section) return;
  const find = s => section.querySelector(s), rail = find('.rail'), item = find('template'), link = find('.rail-link');
  const prev = find('.rail-prev'), next = find('.rail-next'), flip = find('.rail-flip'), pick = find('.rail-pick'), sorry = find('.rail-sorry');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let slots = [], active = -1, tick = 0, rack = null, goal = null, pace = 1, held = null, dragged = false, send = null;

  // ---- One place on the rail. A fraction stands between two garments.
  const place = () => rail.scrollLeft / pace, last = () => slots.length - 1;
  function free() { cancelAnimationFrame(glide.raf); goal = null; rail.style.scrollSnapType = ''; }
  function glide(to, push = 0) {
    to = clamp(to, 0, last());
    if (calm.matches) { free(); rail.scrollTo({ left: to * pace, behavior: 'instant' }); return; }
    let at = goal === null ? place() : glide.at, speed = goal === null ? push : glide.speed, was = 0;
    goal = to; glide.at = at; glide.speed = speed; rail.style.scrollSnapType = 'none'; cancelAnimationFrame(glide.raf);
    glide.raf = requestAnimationFrame(function move(t) {
      let rest = Math.min((t - (was || t - 16)) / 1000, .05); was = t;
      while (rest > 1e-4) { const dt = Math.min(rest, 1 / 240); glide.speed += (72 * (goal - glide.at) - 16.4 * glide.speed) * dt; glide.at += glide.speed * dt; rest -= dt; }
      if (Math.abs(goal - glide.at) < .002 && Math.abs(glide.speed) < .02) { const end = goal; rail.scrollLeft = end * pace; free(); return; }
      rail.scrollLeft = glide.at * pace; glide.raf = requestAnimationFrame(move);
    });
  }
  const center = i => rack ? glide(i) : slots[i] && rail.scrollTo({ left: slots[i].el.offsetLeft - (rail.clientWidth - slots[i].el.offsetWidth) / 2, behavior: calm.matches ? 'instant' : 'smooth' });
  const go = by => center(clamp((goal ?? active) + by, 0, last()));

  function label() {
    const slot = slots[active];
    if (!slot) return;
    link.href = '#' + slot.product.handle;
    link.textContent = slot.product.name;
    flip.textContent = slot.front ? section.dataset.back : section.dataset.front;
    flip.disabled = slot.bad[0] || slot.bad[1];
    sorry.hidden = !(slot.bad[0] && slot.bad[1]);
    pick.value = active; pick.setAttribute('aria-valuetext', slot.product.name);
    prev.disabled = active === 0;
    next.disabled = active === last();
  }
  function face(slot, front) { slot.front = front; slot.el.classList.toggle('front', front); rack?.turn(slots.indexOf(slot), front); }
  const rests = slot => slot.bad[0] && !slot.bad[1]; // The art looks out; without its photograph, the other side does.
  function lack(i, side) { const slot = slots[i]; slot.bad[side] = true; face(slot, rests(slot)); if (i === active) label(); }
  function turn() {
    const slot = slots[active];
    if (!slot || slot.bad[0] || slot.bad[1]) return;
    face(slot, !slot.front);
    label();
  }
  function align() {
    tick = 0;
    let nearest = 0, min = Infinity;
    if (rack) { if (slots[0].el.offsetWidth !== pace) return fit(goal ?? Math.max(active, 0)); const p = place(); nearest = clamp(Math.round(p), 0, last()); rack.at(p); }
    else {
      const mid = rail.scrollLeft + rail.clientWidth / 2;
      slots.forEach(({ el }, i) => {
        const distance = el.offsetLeft + el.offsetWidth / 2 - mid;
        if (Math.abs(distance) < min) { min = Math.abs(distance); nearest = i; }
        el.style.setProperty('--angle', clamp(distance / el.offsetWidth, -1, 1) * -27 + 'deg');
      });
    }
    if (nearest === active) return;
    const before = slots[active], direction = Math.sign(nearest - active);
    before?.el.classList.remove('chosen');
    if (before && before.front !== rests(before)) face(before, rests(before));
    active = nearest;
    const el = slots[active].el;
    el.classList.add('chosen');
    if (!rack && !calm.matches && el.animate) el.animate([0, -3, 1.7, -.55, 0].map(a => ({ transform: 'rotate(' + a * direction + 'deg)' })), { duration: 730, easing: 'ease-out' });
    label();
  }

  prev.onclick = () => go(-1);
  next.onclick = () => go(1);
  flip.onclick = turn;
  pick.oninput = () => center(+pick.value);
  rail.onkeydown = e => {
    const to = { ArrowRight: () => go(1), ArrowLeft: () => go(-1), Home: () => center(0), End: () => center(last()), Enter: turn, ' ': turn }[e.key];
    if (to) { e.preventDefault(); to(); }
  };
  rail.onscroll = () => { if (!tick) tick = requestAnimationFrame(align); };

  // ---- A mouse takes hold of the rack; a finger scrolls it with the phone's own momentum.
  const at = e => { const r = section.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  rail.addEventListener('touchstart', () => { if (goal !== null) free(); }, { passive: true });
  rail.addEventListener('wheel', e => { if (goal !== null && Math.abs(e.deltaX) > Math.abs(e.deltaY)) free(); }, { passive: true });
  rail.addEventListener('pointerdown', e => {
    dragged = false;
    if (e.pointerType === 'mouse' && e.button === 0) held = { id: e.pointerId, x: e.clientX, from: rail.scrollLeft, trail: [[e.timeStamp, e.clientX]] };
  });
  rail.addEventListener('pointermove', e => {
    if (!held) { if (e.pointerType === 'mouse' && rack) { const i = rack.over(...at(e)); rail.style.cursor = i >= 0 ? 'pointer' : ''; } return; }
    if (e.pointerId !== held.id) return;
    if (!(e.buttons & 1)) return letGo(e); // It let go somewhere else.
    if (!dragged) { if (Math.abs(e.clientX - held.x) < 5) return; dragged = true; free(); held.from = rail.scrollLeft; held.x = e.clientX; rail.setPointerCapture(held.id); rail.style.scrollSnapType = 'none'; rail.classList.add('is-held'); rack?.over(null); }
    held.trail.push([e.timeStamp, e.clientX]); if (held.trail.length > 6) held.trail.shift();
    rail.scrollLeft = held.from - (e.clientX - held.x);
  });
  const letGo = e => {
    if (!held || e.pointerId !== held.id) return;
    const { trail } = held; held = null; rail.classList.remove('is-held');
    if (!dragged) return;
    const [t, x] = trail[0], fresh = e.timeStamp - trail.at(-1)[0] < 90, speed = fresh ? -(e.clientX - x) / Math.max(e.timeStamp - t, 8) * 1000 : 0;
    if (!rack) { rail.style.scrollSnapType = ''; return; }
    const p = place(), to = Math.round(p + speed / pace * .3); goal = null;
    glide(to === Math.round(p) && Math.abs(speed) > 250 ? to + Math.sign(speed) : to, clamp(speed / pace, -26, 26));
  };
  addEventListener('pointerup', letGo); addEventListener('blur', () => { if (held) letGo({ pointerId: held.id, timeStamp: Infinity }); }); rail.addEventListener('pointercancel', letGo);
  rail.addEventListener('pointerleave', () => { if (!held) rack?.over(null); });
  rail.addEventListener('dragstart', e => e.preventDefault());
  rail.addEventListener('click', e => {
    if (dragged) { dragged = false; return; }
    const i = rack ? rack.pick(...at(e)) : slots.findIndex(s => s.el.contains(e.target));
    if (i < 0) return;
    if (i === active) turn(); else center(i);
  });

  // ---- The drawn rack, loaded when the section comes near.
  function plain() {
    send = null;
    const i = Math.max(active, 0), had = !!rack; rack = null; free();
    section.classList.remove('rail-drawn', 'rail-live'); find('canvas')?.remove();
    slots.forEach((slot, i) => {
      slot.bad = [false, false];
      slot.el.querySelectorAll('img').forEach((img, j) => { img.hidden = false; img.onerror = () => { img.hidden = true; lack(i, j); }; img.src = cdn(slot.product.pictures[j], 800); });
    });
    active = -1; if (had || i) { const el = slots[i].el; rail.scrollTo({ left: el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: 'instant' }); }
    align();
  }
  let cdn;
  function fit(keep) {
    if (!rack) return;
    const r = section.getBoundingClientRect(), b = rail.getBoundingClientRect(), unit = b.height / 1.2;
    pace = slots[0].el.offsetWidth; rack.size({ width: r.width, height: r.height }, unit, b.top - r.top + unit * .055);
    if (held && dragged) { held.from = keep * pace; held.x = held.trail.at(-1)[1]; }
    if (goal === null) rail.scrollTo({ left: keep * pace, behavior: 'instant' });
  }
  function draw() {
    const canvas = document.createElement('canvas'), start = Math.max(active, 0); canvas.className = 'rail-canvas'; canvas.setAttribute('aria-hidden', 'true');
    let met = false, ready = false, inView = false;
    const greet = () => { if (ready && inView && !met) { met = true; rack.enter(); } };
    const made = window.scRack?.(canvas, { list: slots.map(s => s.product), cdn, still: () => calm.matches, onLost: plain, onBad: lack, onReady() { ready = true; section.classList.add('rail-live'); greet(); } });
    if (!made) return plain();
    rack = made; section.prepend(canvas); section.classList.add('rail-drawn'); fit(start); active = -1; align();
    new IntersectionObserver(l => { const e = l.at(-1); inView = e.intersectionRatio > .3 || e.intersectionRect.height > innerHeight * .4; rack?.look(e.isIntersecting); greet(); }, { threshold: [0, .1, .2, .3, .4, .5] }).observe(section);
    calm.addEventListener('change', () => rack?.redraw()); document.addEventListener('visibilitychange', () => { if (!document.hidden) rack?.redraw(); });
  }

  window.storeRail = (products, sized) => {
    if (slots.length) return;
    cdn = sized;
    const priority = Array.from(section.querySelectorAll('[data-preview]'), el => el.dataset.preview);
    const rank = p => priority.includes(p.handle) ? priority.indexOf(p.handle) : priority.length;
    const list = products.filter(p => p?.pictures.length >= 2).sort((a, b) => rank(a) - rank(b));
    if (!list.length) return;
    // The first choices hang in the middle, so there are clothes to both sides.
    const middle = list.length - 1 >> 1, hung = [], left = [...list], hooded = p => p.handle.endsWith('-hoodie');
    list.forEach((_, i) => { // Tees and hoodies take turns.
      const step = i + 1 >> 1, kind = hooded(list[0]) === (step % 2 === 0), at = Math.max(0, left.findIndex(p => hooded(p) === kind));
      hung[middle + (i % 2 ? step : -step)] = left.splice(at, 1)[0];
    });
    slots = hung.map(product => {
      const el = item.content.firstElementChild.cloneNode(true);
      el.classList.toggle('hood', product.handle.endsWith('-hoodie'));
      rail.append(el);
      return { el, product, front: false, bad: [false, false] };
    });
    pick.max = last(); pick.style.setProperty('--n', last());
    section.classList.add('rail-ready');
    active = middle; label();
    let width = 0;
    new ResizeObserver(() => { const w = rail.clientWidth; if (w === width && !rack) return; const keep = goal ?? Math.max(active, 0); if (rack) fit(keep); else if (width) { const el = slots[keep].el; rail.scrollTo({ left: el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: 'instant' }); align(); } width = w; }).observe(section, { box: 'border-box' }); // Its padding counts too.
    send = new IntersectionObserver(l => {
      if (!l.some(e => e.isIntersecting)) return;
      send?.disconnect();
      const script = document.createElement('script'); script.src = '/store-rack.js?v=1'; script.onload = draw; script.onerror = plain; document.head.append(script);
    }, { rootMargin: '900px 0px' });
    send.observe(section);
  };
})();

window.storeColors = (piece, color) => {
  if (!color) return [];
  const tone = color.toLowerCase().replace(' ', '_');
  const tag = tone.includes('_') ? tone : 'tone_' + tone;
  return piece.pictures.filter(url => url.includes('-' + tag + '-'));
};
