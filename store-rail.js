/* The same Shopify records supply the rail, detail sheet and tote. */
(() => {
  const section = document.querySelector('#vespers'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!section) return;
  const rail = section.querySelector('.rail'), item = section.querySelector('template'), link = section.querySelector('.rail-link');
  const prev = section.querySelector('.rail-prev'), next = section.querySelector('.rail-next'), flip = section.querySelector('.rail-flip');
  let slots = [], active = -1, tick = 0;
  function center(i, instant = false) {
    const slot = slots[i];
    if (slot) rail.scrollTo({ left: slot.el.offsetLeft - (rail.clientWidth - slot.el.offsetWidth) / 2, behavior: instant || calm.matches ? 'instant' : 'smooth' });
  }
  function label() {
    const slot = slots[active];
    if (!slot) return;
    link.href = '#' + slot.product.handle;
    link.textContent = slot.product.name;
    flip.textContent = slot.front ? section.dataset.back : section.dataset.front;
    prev.disabled = active === 0;
    next.disabled = active === slots.length - 1;
  }
  function turn() {
    const slot = slots[active];
    if (!slot) return;
    slot.front = !slot.front;
    slot.el.classList.toggle('front', slot.front);
    label();
  }
  function align() {
    tick = 0;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let nearest = 0, min = Infinity;
    slots.forEach(({el}, i) => {
      const distance = el.offsetLeft + el.offsetWidth / 2 - mid;
      if (Math.abs(distance) < min) { min = Math.abs(distance); nearest = i; }
      el.style.setProperty('--angle', Math.max(-1, Math.min(1, distance / el.offsetWidth)) * -27 + 'deg');
    });
    if (nearest === active) return;
    slots[active]?.el.classList.remove('chosen');
    const direction = Math.sign(nearest - active);
    active = nearest;
    const el = slots[active].el;
    el.classList.add('chosen');
    if (!calm.matches && el.animate) el.animate([0, -3, 1.7, -.55, 0].map(a => ({transform:'rotate('+ (a * direction)+'deg)'})), {duration:730,easing:'ease-out'});
    label();
  }
  prev.onclick = () => center(active-1);
  next.onclick = () => center(active+1);
  flip.onclick = turn;
  rail.onkeydown = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      center(active + (e.key === 'ArrowRight' ? 1 : -1));
    }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); }
  };
  rail.onscroll = () => { if (!tick) tick = requestAnimationFrame(align); };
  window.storeRail = (products, cdn) => {
    if (slots.length) return;
    const priority = Array.from(section.querySelectorAll('[data-preview]'), el => el.dataset.preview);
    const rank = p => priority.includes(p.handle) ? priority.indexOf(p.handle) : priority.length;
    const list = products.filter(p => p?.pictures.length >= 2).sort((a,b) => rank(a)-rank(b));
    if (!list.length) return;
    slots = list.map((product,i) => {
      const el = item.content.firstElementChild.cloneNode(true);
      el.classList.toggle('hood',product.handle.endsWith('-hoodie'));
      el.querySelectorAll('img').forEach((img,j) => { img.src = cdn(product.pictures[j], 800); });
      el.onclick = () => active === i ? turn() : center(i);
      rail.append(el);
      return {el, product, front:false};
    });
    section.classList.add('rail-ready');
    if (slots.length > 2) center(1, true);
    align();
    new ResizeObserver(() => { center(active, true); align(); }).observe(rail);
  };
})();

window.storeColors = (piece, color) => {
  if (!color) return [];
  const tone = color.toLowerCase().replace(' ', '_');
  const tag = tone.includes('_') ? tone : 'tone_' + tone;
  return piece.pictures.filter(url => url.includes('-' + tag + '-'));
};
