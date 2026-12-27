(() => {
  const root = document.querySelector('[data-catalogue]');
  const filter = root?.querySelector('[data-art-filter]');
  const rooms = [...document.querySelectorAll('[data-art-room]')];
  const cards = [...document.querySelectorAll('[data-picture]')];
  const credit = document.querySelector('[data-art-credit]').textContent;
  const previews = new Map();
  const key = card => 'picture-' + card.dataset.picture;
  const subject = card => card.dataset.subjects.split(' ');
  const roomOf = card => card.closest('[data-art-room]');
  let go, current = '';

  // The store owns the sheet, variants, tote, history entries for dialogs and checkout.
  // Picture addresses stay the same before and after a product is assigned.
  window.artStore = {
    share: () => new URL('/art/' + root.dataset.catalogue + location.search + location.hash, location.origin).href,
    products: cards.some(card => card.dataset.handle),
    connect(known, open) {
      go = open;
      for (const card of cards) {
        const preview = {
          handle: key(card), name: card.querySelector('strong').textContent,
          about: credit, shot: card.href, options: [], variants: [], pictures: [],
          open: false, alt: card.querySelector('img').alt, soonText: card.querySelector('small').textContent
        };
        previews.set(key(card), preview);
        known.set(key(card), preview);
        card.setAttribute('aria-haspopup', 'dialog');
        card.setAttribute('href', '#' + key(card));
      }
    },
    match(products) {
      const live = new Map();
      for (const card of cards) {
        const product = products.get(card.dataset.handle);
        if (!product?.open) continue;
        const preview = previews.get(key(card));
        live.set(key(card), { ...preview, ...product, about: credit });
        card.dataset.available = 'true';
        const label = card.querySelector('small');
        label.textContent = label.dataset.options;
      }
      notify();
      return live;
    },
    detail(piece, sheet) {
      sheet.querySelector('.stage-still').alt = piece.alt;
      sheet.querySelector('.piece-many').hidden = !piece.open;
      sheet.querySelector('.piece-ships').hidden = !piece.open;
      if (!piece.open) sheet.querySelector('.piece-about').append(document.createElement('br'), piece.soonText);
    },
    change(name) {
      current = name;
      notify();
    }
  };
  if (!root) return;

  function state() {
    const selected = cards.find(card => key(card) === current && !card.hidden);
    const active = selected ? roomOf(selected) : rooms.find(room => '#' + room.id === location.hash && !room.hidden);
    return {
      catalogue: root.dataset.catalogue, subject: filter.value, room: active?.dataset.artRoom ?? null,
      picture: selected?.dataset.picture ?? null, bag: current === 'bag',
      rooms: rooms.filter(room => !room.hidden).map(room => ({
        id: room.dataset.artRoom, title: room.querySelector('h2').textContent,
        wall: room.dataset.wall, light: room.dataset.light, frame: room.dataset.frame,
        accent: room.style.getPropertyValue('--accent'),
        pictures: [...room.querySelectorAll('[data-picture]:not([hidden])')].map(card => {
          const img = card.querySelector('img');
          return {
            id: card.dataset.picture, title: card.querySelector('strong').textContent,
            subjects: subject(card), available: !!card.dataset.available, size: Number(card.dataset.size),
            alt: img.alt, width: Number(img.getAttribute('width')), height: Number(img.getAttribute('height')),
            src: img.src, webp: img.srcset, avif: card.querySelector('source').srcset
          };
        })
      }))
    };
  }
  function notify() {
    if (root) window.dispatchEvent(new CustomEvent('art:change', { detail: state() }));
  }
  function apply() {
    const url = new URL(location.href);
    const value = url.searchParams.get('subject') || '';
    const selected = cards.find(card => '#' + key(card) === url.hash);
    filter.value = value;
    if (filter.selectedIndex < 0 || (selected && value && !subject(selected).includes(value))) {
      filter.value = '';
      url.searchParams.delete('subject');
      history.replaceState(history.state, '', url);
    }
    for (const card of cards) card.hidden = !!filter.value && !subject(card).includes(filter.value);
    for (const room of rooms) {
      room.hidden = !room.querySelector('[data-picture]:not([hidden])');
      root.querySelector(`nav a[href="#${room.id}"]`).hidden = room.hidden;
    }
    root.querySelector('[data-empty]').hidden = rooms.some(room => !room.hidden);
    notify();
  }
  filter.parentElement.hidden = false;
  filter.addEventListener('change', () => {
    const url = new URL(location.href);
    if (filter.value) url.searchParams.set('subject', filter.value);
    else url.searchParams.delete('subject');
    url.hash = '';
    history.pushState(null, '', url);
    apply();
  });
  window.addEventListener('popstate', apply);
  window.addEventListener('hashchange', apply);
  window.artGallery = {
    state,
    openPicture(id) {
      const card = cards.find(c => !c.hidden && c.dataset.picture === id);
      if (card && go) go(key(card));
    },
    goToRoom(id) {
      const room = rooms.find(r => !r.hidden && r.dataset.artRoom === id);
      if (!room) return;
      if (location.hash === '#' + room.id) room.scrollIntoView();
      else location.hash = room.id;
    }
  };
  apply();
  window.addEventListener('load', () => {
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) import('/art-gallery.js');
  }, { once: true });
})();
