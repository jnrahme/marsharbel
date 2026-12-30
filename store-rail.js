/* The same Shopify records supply the rail, detail sheet and tote.
   store-rack.js draws the clothes; without it the photographs hang here as plain pictures. */
(() => {
  const section = document.querySelector('#vespers'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!section) return;
  const find = s => section.querySelector(s), rail = find('.rail'), item = find('template'), link = find('.rail-link');
  const prev = find('.rail-prev'), next = find('.rail-next'), flip = find('.rail-flip'), pick = find('.rail-pick'), sorry = find('.rail-sorry'), told = find('.rail-told'), tones = find('.rail-tones');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let slots = [], active = -1, tick = 0, rack = null, goal = null, pace = 1, held = null, dragged = false, caught = null, resume = null, since = 0, moves = 0, send = null;

  // ---- One place on the rail. A fraction stands between two garments.
  const place = () => rail.scrollLeft / pace, last = () => slots.length - 1;
  function free() { cancelAnimationFrame(glide.raf); glide.on = false; goal = null; rail.style.scrollSnapType = ''; aim(); }
  function glide(to, push = 0) {
    to = clamp(to, 0, last()); moves++;
    if (calm.matches) { free(); goal = to === active ? null : to; aim(); rail.scrollTo({ left: to * pace, behavior: 'instant' }); return; }
    const at = glide.on ? glide.at : place(), speed = glide.on ? glide.speed : push; let was = 0; glide.on = true;
    goal = to; aim(); rack?.over(null); glide.at = at; glide.speed = speed; rail.style.scrollSnapType = 'none'; cancelAnimationFrame(glide.raf);
    glide.raf = requestAnimationFrame(function move(t) {
      let rest = Math.min((t - (was || t - 16)) / 1000, .05); was = t;
      while (rest > 1e-4) { const dt = Math.min(rest, 1 / 240); glide.speed += (72 * (goal - glide.at) - 16.4 * glide.speed) * dt; glide.at += glide.speed * dt; rest -= dt; }
      if (Math.abs(goal - glide.at) < .002 && Math.abs(glide.speed) < .02) { const end = goal; rail.scrollLeft = end * pace; free(); return; }
      rail.scrollLeft = glide.at * pace; glide.raf = requestAnimationFrame(move);
    });
  }
  const middleOf = i => slots[i].el.offsetLeft - (rail.clientWidth - slots[i].el.offsetWidth) / 2;
  function center(i) {
    if (rack) return glide(i);
    if (!slots[i]) return;
    goal = i === active ? null : i; aim(); rail.scrollTo({ left: middleOf(i), behavior: calm.matches ? 'instant' : 'smooth' });
  }
  const go = by => center(clamp((goal ?? active) + by, 0, last()));

  // The slider stands where the rack is going, so quick keys add up and the knob stays under the finger.
  function point() { const i = goal ?? active, slot = slots[i]; if (slot) { pick.value = i; pick.setAttribute('aria-valuetext', slot.product.name); } }
  // The button and the note speak of the garment that is coming; one that was turned and then left behind shows its art again.
  function aim() {
    const to = goal ?? active, slot = slots[to];
    if (!slot) return;
    slots.forEach((s, i) => { if (i !== to && i !== active && s.front !== rests(s)) face(s, rests(s)); });
    flip.textContent = slot.front && !rests(slot) ? section.dataset.back : section.dataset.front;
    flip.disabled = slot.bad[0] || slot.bad[1];
    sorry.hidden = !(slot.bad[0] && slot.bad[1]); sorry.textContent = sorry.hidden ? '' : section.dataset.sorry;
    point();
  }
  // One name is read out once the rack has come to rest; the slider says its own.
  function tell() { clearTimeout(tell.wait); tell.wait = setTimeout(() => { if (goal !== null) return tell(); const slot = slots[active]; if (document.activeElement !== pick) told.textContent = sorry.hidden ? slot.product.name : `${slot.product.name}. ${sorry.textContent}`; }, 450); }
  // The maker's cloths, measured on his photographs. More colours are told before a piece is opened.
  const CLOTH = { black: '#151414', vintage_black: '#363533', navy_blazer: '#1b2229', navy: '#262a3e', forest: '#243f29', maroon: '#641c29', true_royal: '#2a57c0', asphalt: '#716c65', vintage_brown: '#9b7450', vintage_heather_grey: '#d2ccbf', athletic_heather: '#cfcfcf', dust: '#eee1cd', vintage_white: '#fbf4ea', white: '#ffffff' };
  const cloth = color => CLOTH[color.toLowerCase().replaceAll(' ', '_')];
  function dots(product) {
    if (!tones || !section.dataset.tones) return; // For a moment in a release, the page can be older than this file.
    const one = product.variants[0]?.picks.Color, all = product.options.find(o => o.values.includes(one))?.values || [];
    if (all.length < 2) return tones.replaceChildren();
    const words = document.createElement('span'); words.className = 'sr'; words.textContent = section.dataset.tones.replace('{n}', all.length);
    tones.replaceChildren(words, ...all.map(c => { const dot = document.createElement('i'); dot.style.setProperty('--cloth', cloth(c) || 'transparent'); return dot; }));
  }
  function label() {
    const slot = slots[active];
    if (!slot) return;
    dots(slot.product);
    link.href = '#' + slot.product.handle;
    link.textContent = slot.product.name;
    aim();
    prev.disabled = active === 0;
    next.disabled = active === last();
  }
  function face(slot, front) { slot.front = front; slot.el.classList.toggle('front', front); rack?.turn(slots.indexOf(slot), front); }
  const rests = slot => slot.bad[0] && !slot.bad[1]; // The art looks out; without its photograph, the other side does.
  function lack(i, side, bad = true) { const slot = slots[i]; slot.bad[side] = bad; face(slot, rests(slot)); label(); }
  function turn() {
    const slot = slots[goal ?? active];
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
    if ((!rack || calm.matches) && nearest === goal) goal = null;
    if (nearest === active) return;
    if (active >= 0) tell();
    const before = slots[active], direction = Math.sign(nearest - active);
    before?.el.classList.remove('chosen');
    if (before && nearest !== goal && slots.indexOf(before) !== goal && before.front !== rests(before)) face(before, rests(before));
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
  pick.onpointerdown = () => { pick.from = goal ?? active; };
  pick.onpointercancel = () => { pick.back = pick.from; setTimeout(() => { if (pick.back !== undefined) center(pick.back); pick.back = undefined; }); }; // That finger was scrolling the page.
  rail.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const to = { ArrowRight: () => go(1), ArrowLeft: () => go(-1), Home: () => center(0), End: () => center(last()), Enter: turn, ' ': turn }[e.key];
    if (to) { e.preventDefault(); to(); }
  };
  rail.onscroll = () => { if (!tick) tick = requestAnimationFrame(align); };

  // ---- A mouse takes hold of the rack; a finger scrolls it with the phone's own momentum.
  const at = e => { const r = section.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  ['pointerdown', 'touchstart', 'wheel'].forEach(k => rail.addEventListener(k, () => { moves++; }, { passive: true }));
  rail.addEventListener('touchstart', () => { if (goal !== null) free(); }, { passive: true });
  rail.addEventListener('wheel', e => { if (goal !== null && Math.abs(e.deltaX) > Math.abs(e.deltaY)) free(); }, { passive: true });
  rail.addEventListener('pointerdown', e => {
    dragged = false; since = e.timeStamp; resume = goal; caught = goal !== null && (!rack || Math.abs(glide.speed) > .8) ? e.pointerType : null; // Seen to move.
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (caught) { free(); rail.style.scrollSnapType = 'none'; }
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, from: rail.scrollLeft, trail: [[e.timeStamp, e.clientX]] };
  });
  rail.addEventListener('pointermove', e => {
    if (!held) { if (e.pointerType === 'mouse' && rack) { const i = rack.over(...at(e)); rail.style.cursor = i >= 0 ? 'pointer' : ''; } return; }
    if (e.pointerId !== held.id) return;
    if (!(e.buttons & 1)) return letGo(e); // It let go somewhere else.
    if (Math.abs(e.clientY - held.y) > 8) { caught ||= 'mouse'; resume = null; }
    if (!dragged) { if (Math.abs(e.clientX - held.x) < 5) return; dragged = true; free(); held.from = rail.scrollLeft; held.x = e.clientX; rail.setPointerCapture(held.id); rail.style.scrollSnapType = 'none'; rail.classList.add('is-held'); rack?.over(null); }
    held.trail.push([e.timeStamp, e.clientX]); if (held.trail.length > 6) held.trail.shift();
    rail.scrollLeft = held.from - (e.clientX - held.x);
  });
  const letGo = e => {
    if (!held || e.pointerId !== held.id) return;
    const { trail } = held; held = null; rail.classList.remove('is-held');
    if (!dragged) { // A second quick press does not call the first one back; a longer one stops the rack.
      if (rail.style.scrollSnapType) { if (rack) glide(resume !== null && e.timeStamp - since < 350 ? resume : Math.round(place())); else { rail.style.scrollSnapType = ''; if (resume !== null) center(resume); } }
      return;
    }
    const [t, x] = trail[0], fresh = e.timeStamp - trail.at(-1)[0] < 90, speed = fresh ? -(e.clientX - x) / Math.max(e.timeStamp - t, 8) * 1000 : 0;
    if (!rack) { rail.style.scrollSnapType = ''; return; }
    const p = place(), to = Math.round(p + speed / pace * .3); goal = null;
    glide(to === Math.round(p) && Math.abs(speed) > 250 ? to + Math.sign(speed) : to, clamp(speed / pace, -26, 26));
  };
  addEventListener('pointerup', letGo); addEventListener('blur', () => { if (held) letGo({ pointerId: held.id, timeStamp: Infinity }); }); rail.addEventListener('pointercancel', letGo);
  rail.addEventListener('pointerleave', () => { if (!held) rack?.over(null); });
  rail.addEventListener('dragstart', e => e.preventDefault());
  rail.addEventListener('click', e => {
    if (dragged || caught) { if (caught && caught !== 'mouse' && resume !== null && e.timeStamp - since < 350) center(resume); dragged = false; caught = null; return; }
    const i = rack ? rack.pick(...at(e)) : slots.findIndex(s => s.el.contains(e.target));
    if (i < 0) return;
    if (i === active) turn(); else center(i);
  });

  // A link to the clothes stays on them while the page takes shape, until the visitor moves.
  let moved = false; ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(k => addEventListener(k, () => { moved = true; }, { once: true, passive: true, capture: true }));
  const stay = () => { if (!moved && location.hash === '#vespers') section.scrollIntoView({ block: 'start', behavior: 'instant' }); };

  // ---- The drawn rack, loaded when the section comes near.
  function plain() {
    send = null;
    const i = Math.max(goal ?? active, 0); rack = null; held = null; dragged = false; free(); settled = true;
    rail.classList.remove('is-held'); section.classList.remove('rail-drawn', 'rail-live'); find('canvas')?.remove();
    slots.forEach((slot, i) => {
      slot.bad = [false, false];
      slot.el.querySelectorAll('img').forEach((img, j) => { img.hidden = false; img.onerror = () => { img.hidden = true; lack(i, j); }; img.onload = () => { img.hidden = false; if (slot.bad[j]) lack(i, j, false); }; img.src = cdn(slot.product.pictures[j], 800); });
    });
    active = -1; rail.scrollTo({ left: middleOf(i), behavior: 'instant' }); align();
    setTimeout(() => slots.forEach((slot, i) => slot.el.querySelectorAll('img').forEach((img, j) => { if (!img.complete && !slot.bad[j]) lack(i, j); })), 6000); // Silent ones too; they are shown if they come after all.
  }
  addEventListener('online', () => { if (!rack && settled) slots.forEach(slot => slot.el.querySelectorAll('img').forEach((img, j) => { if (slot.bad[j]) { const url = img.src; img.removeAttribute('src'); img.hidden = false; img.src = url; } })); }); // Safari ignores the same address twice.
  let cdn, settled = false;
  function fit(keep) {
    if (!rack) return;
    const r = section.getBoundingClientRect(), b = rail.getBoundingClientRect(), unit = b.height / 1.2;
    pace = slots[0].el.offsetWidth; rack.size({ width: r.width, height: r.height }, unit, b.top - r.top + unit * .055);
    if (held && dragged) { held.from = keep * pace; held.x = held.trail.at(-1)[1]; }
    if (goal === null || calm.matches) rail.scrollTo({ left: keep * pace, behavior: 'instant' });
  }
  function draw() {
    if (settled) return; settled = true; // It came too late, or twice.
    const canvas = document.createElement('canvas'), start = Math.max(goal ?? active, 0); free(); canvas.className = 'rail-canvas'; canvas.setAttribute('aria-hidden', 'true');
    let met = false, ready = false, inView = false;
    const greet = () => { if (rack && ready && inView && !met) { met = true; rack.enter(); } };
    const made = window.scRack?.(canvas, { list: slots.map(s => s.product), cdn, still: () => calm.matches, onLost: plain, onBad: lack, onReady() { ready = true; section.classList.add('rail-live'); greet(); } });
    if (!made) return plain();
    rack = made; section.prepend(canvas); section.classList.add('rail-drawn'); slots.forEach((slot, i) => { if (slot.front) rack.turn(i, true); }); fit(start); active = start; slots[start].el.classList.add('chosen'); align(); label(); stay();
    const until = moves, settle = () => { if (rack && moves === until) { fit(start); align(); } }; requestAnimationFrame(() => requestAnimationFrame(settle)); setTimeout(settle, 140); // A scroll of the plain rail may still run on.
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
    active = middle; label(); rail.scrollTo({ left: middleOf(middle), behavior: 'instant' }); stay();
    let width = 0;
    new ResizeObserver(() => requestAnimationFrame(() => { const w = rail.clientWidth; if (w === width && !rack) return; const keep = goal ?? Math.max(active, 0); if (rack) fit(keep); else if (width) { rail.scrollTo({ left: middleOf(keep), behavior: 'instant' }); align(); } width = w; })).observe(section, { box: 'border-box' }); // Its padding counts too.
    send = new IntersectionObserver(l => {
      if (!l.some(e => e.isIntersecting)) return;
      send?.disconnect();
      const script = document.createElement('script'); script.src = '/store-rack.js?v=1'; script.onload = draw; script.onerror = () => { if (!settled) plain(); }; document.head.append(script); setTimeout(script.onerror, 6000);
    }, { rootMargin: '900px 0px' });
    send.observe(section);
  };
})();

window.storeColors = (piece, color) => {
  if (!color) return [];
  const tone = color.toLowerCase().replaceAll(' ', '_');
  const tag = tone.includes('_') ? tone : 'tone_' + tone;
  return piece.pictures.filter(url => url.includes('-' + tag + '-'));
};
