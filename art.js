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

  const print = root && JSON.parse(root.dataset.print);
  const words = print?.labels;
  const fill = (message, values) => message.replace(/\{(\w+)\}/g, (_, k) => values[k]);

  function choices(card) {
    const img = card.querySelector('img');
    const sizes = Object.keys(print.sizes).map(id => {
      const sides = id.split('x').map(Number);
      if (Number(img.getAttribute('height')) < Number(img.getAttribute('width'))) sides.reverse();
      return { id, sides, label: sides.join(' × ') };
    });
    const defaultFrame = roomOf(card).dataset.frame;
    const frames = [defaultFrame, ...print.frames.filter(f => f !== defaultFrame)];
    const formats = ['print', 'framed', 'canvas'];
    const options = [
      { name: words.format, values: formats.map(k => words[k]) },
      { name: words.size, values: sizes.map(s => s.label) },
      { name: words.frame, values: print.frames.map(k => words[k]) }
    ];
    // Remember the frame when switching away from a framed print. These are
    // display choices only. They never enter the store's purchasable products.
    const variants = formats.flatMap(format => sizes.flatMap(size => frames.map(frame => ({
      format, frame, size, id: print.sizes[size.id][format === 'framed' ? frame : format],
      picks: { [words.format]: words[format], [words.size]: size.label, [words.frame]: words[frame] }
    }))));
    const last = variants.find(v => v.format === 'print' && v.size.id === '16x20');
    return { options, variants, sizes, last, soon: true, image: card.dataset.image, proofs: card.dataset.proofs.split(' '), scenes: card.dataset.scenes.split(' ') };
  }

  function comparison(piece) {
    const figure = document.createElement('figure');
    figure.className = 'art-scale';
    const caption = document.createElement('figcaption');
    caption.textContent = words.scale;
    figure.append(caption);
    for (const { sides: [w, h], label } of piece.sizes) {
      const item = document.createElement('div');
      const img = document.createElement('img');
      img.src = '/media/art/' + piece.image + '-400.webp';
      img.alt = '';
      img.width = w;
      img.height = h;
      img.style.aspectRatio = w + ' / ' + h;
      item.style.flex = String(w);
      item.append(img, label + '″');
      figure.append(item);
    }
    return figure;
  }

  function preview(piece, sheet, { format, frame, size, id }) {
    const still = sheet.querySelector('.stage-still');
    sheet.querySelector('.art-proof')?.remove();
    sheet.querySelector('.art-scene')?.remove();
    const framed = format === 'framed';
    sheet.querySelector('.piece-picks').lastElementChild.hidden = !framed;
    const measure = sheet.querySelector('.piece-measure');
    const dimensions = document.createElement('strong');
    dimensions.textContent = fill(words.measure, {
      inches: size.label, cm: size.sides.map(n => Number((n * 2.54).toFixed(2))).join(' × ')
    });
    const note = document.createElement('small');
    const info = framed ? words.frameInfo : format === 'canvas' ? words.canvasInfo : words.paperInfo;
    measure.setAttribute('aria-live', 'polite');
    measure.replaceChildren(dimensions, info, note);
    if (size.id === '11x14') note.append(words.crop, ' ');
    note.append(words.finish);
    const status = document.createElement('small');
    status.className = 'art-proof';
    status.setAttribute('role', 'status');
    still.after(status);
    const artwork = () => {
      sheet.querySelector('.art-scene')?.remove();
      still.onerror = null;
      still.alt = piece.alt;
      still.src = piece.shot;
      status.textContent = words.pending;
    };
    const shown = piece.proofs.includes(String(id)) ? size : piece.sizes.find(s => s.id === '16x20');
    const variant = print.sizes[shown.id][framed ? frame : format];
    if (!piece.proofs.includes(String(variant))) return artwork();
    still.onerror = artwork;
    still.alt = fill(framed ? words.framedAlt : words.proofAlt, {
      title: piece.name, format: words[format], frame: words[frame], size: shown.label
    });
    const source = pattern => pattern.replace('{image}', piece.image).replace('{variant}', variant);
    still.src = source(print.preview);
    if (piece.scenes.includes(String(variant))) {
      const scene = document.createElement('figure');
      const caption = document.createElement('figcaption');
      const img = document.createElement('img');
      scene.className = 'art-scene';
      caption.textContent = fill(words.room, { size: shown.label });
      img.alt = still.alt;
      img.loading = 'lazy';
      img.onerror = () => scene.remove();
      img.src = source(print.room);
      scene.append(caption, img);
      sheet.querySelector('.art-scale').after(scene);
    }
    status.textContent = fill(words.proof, { size: shown.label });
  }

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
          about: credit, shot: card.href, ...choices(card), pictures: [],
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
        live.set(key(card), { ...preview, ...product, last: product.last, soon: product.soon, about: credit });
        card.dataset.available = 'true';
        const label = card.querySelector('small');
        label.textContent = label.dataset.options;
      }
      notify();
      return live;
    },
    preview,
    detail(piece, sheet) {
      sheet.querySelector('.sheet-words').scrollTop = 0;
      sheet.querySelector('.art-proof')?.remove();
      sheet.querySelector('.art-scene')?.remove();
      sheet.querySelector('.art-scale')?.remove();
      if (!piece.open) sheet.querySelector('.piece-measure').after(comparison(piece));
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
