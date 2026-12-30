(() => {
  const root = document.querySelector('[data-catalogue]');
  const filter = root?.querySelector('[data-art-filter]');
  const search = root?.querySelector('[data-art-search]');
  const clear = root?.querySelector('[data-art-clear]');
  const count = root?.querySelector('[data-art-count]');
  const tour = root?.querySelector('a[href="#walk"]');
  const box = root?.querySelector('[data-gallery]');
  const rooms = [...document.querySelectorAll('[data-art-room]')];
  const cards = [...document.querySelectorAll('[data-picture]')];
  const credit = document.querySelector('[data-art-credit]').textContent;
  const key = card => 'picture-' + card.dataset.picture;
  const subject = card => card.dataset.subjects.split(' ');
  const roomOf = card => card.closest('[data-art-room]');
  let go, current = '';

  const print = root?.dataset.print && JSON.parse(root.dataset.print);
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
    sheet.querySelector('.art-missing')?.remove();
    if (piece.sourceLink) {
      still.onerror = () => {
        still.onerror = null;
        const note = document.createElement('p');
        note.className = 'art-missing';
        note.setAttribute('role', 'status');
        note.textContent = fill(root.dataset.missing, { description: piece.alt });
        still.removeAttribute('src');
        still.alt = '';
        still.after(note);
      };
      return;
    }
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

  // A walk along one wall follows the actual neighbours on that wall.
  // Opening a card from the catalogue still uses the complete filtered list.
  const byPicture = new Map(cards.map(card => [card.dataset.picture, card]));
  const visible = () => cards.filter(card => !card.hidden);
  function adjacent(id, by, order) {
    const list = order ? order.map(id => byPicture.get(id)).filter(card => card && !card.hidden) : visible();
    const at = list.findIndex(card => card.dataset.picture === id);
    if (at < 0 || list.length < 2) return;
    return list[(at + by + list.length) % list.length];
  }
  function neighbours(host, choose, signal) {
    const stage = document.querySelector('#store-piece .stage');
    const arrows = [...stage.querySelectorAll('.stage-arrow')].map(original => {
      const button = host === stage ? original : original.cloneNode(true);
      const by = button.classList.contains('is-next') ? 1 : -1;
      if (host !== stage) host.append(button);
      button.classList.add('art-neighbour');
      button.hidden = true;
      button.addEventListener('click', () => {
        choose(by);
        if (!button.hidden) button.focus({ preventScroll: true });
      });
      return { button, by };
    });
    // A trackpad swipe sends a stream of wheel events, including momentum
    // after the fingers lift. Take one step per gesture. Vertical movement
    // in the walk stays native, so the page can scroll out into the catalogue.
    let last = -Infinity, travel = 0, stepped = false;
    host.addEventListener('wheel', e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || arrows[0].button.hidden) return;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const sideways = horizontal || e.shiftKey;
      if (host !== stage && (!sideways || e.target.closest('.gallery-words,.gallery-tools'))) return;
      const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? host.clientWidth : 1;
      // Deeper into the room is screen left when facing the right wall.
      const reverse = !sideways && history.state?.artWalk?.wall === 1;
      const delta = (horizontal ? e.deltaX : e.deltaY) * units * (reverse ? -1 : 1);
      if (!delta) return;
      e.preventDefault();
      if (e.timeStamp - last > 160 || travel * delta < 0) {
        travel = 0;
        stepped = false;
      }
      last = e.timeStamp;
      travel += delta;
      if (stepped || Math.abs(travel) < 36) return;
      stepped = true;
      choose(Math.sign(travel));
    }, { passive: false, signal });
    return (id, order) => {
      for (const { button, by } of arrows) {
        const card = id && adjacent(id, by, order);
        button.hidden = !card;
        if (!card) continue;
        button.setAttribute('aria-label', fill(by > 0 ? root.dataset.forward : root.dataset.previous, {
          title: card.querySelector('strong').textContent, room: roomOf(card).querySelector('h2').textContent
        }));
      }
    };
  }
  function sheetControls() {
    const sheet = document.getElementById('store-piece');
    const stage = sheet.querySelector('.stage');
    const move = by => {
      const card = adjacent(sheet.dataset.handle.slice('picture-'.length), by, sheetOrder);
      if (card) go(key(card));
    };
    sheet.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || e.target.closest('input, select, textarea')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      move(e.key === 'ArrowRight' ? 1 : -1);
    });
    let start;
    stage.addEventListener('pointerdown', e => {
      start = e.isPrimary && e.pointerType !== 'mouse' && !e.target.closest('button') ? e : null;
    });
    stage.addEventListener('pointercancel', () => { start = null; });
    stage.addEventListener('pointerup', e => {
      const down = start;
      start = null;
      if (!down || down.pointerId !== e.pointerId) return;
      const dx = e.clientX - down.clientX;
      if (Math.abs(dx) > Math.max(42, 1.5 * Math.abs(e.clientY - down.clientY))) move(dx < 0 ? 1 : -1);
    });
    return neighbours(stage, move);
  }
  let showNeighbours, sheetOrder;

  // The store owns the sheet, variants, tote, history entries for dialogs and checkout.
  // Picture addresses stay the same before and after a product is assigned.
  window.artStore = {
    share: () => location.href,
    connect(known, open) {
      go = open;
      showNeighbours = sheetControls();
      for (const card of cards) {
        const archive = card.hasAttribute('data-archive');
        const study = card.hasAttribute('data-study');
        const info = card.querySelector('span')?.textContent;
        const preview = {
          handle: key(card), name: card.querySelector('strong').textContent,
          about: archive ? info : [info, credit].filter(Boolean).join(' '), shot: card.href, pictures: [],
          ...(archive || study ? { sourceLink: card.nextElementSibling, options: [], variants: [] } : choices(card)),
          open: false, alt: card.querySelector('img').alt, soonText: card.querySelector('small').textContent
        };
        known.set(key(card), preview);
        card.setAttribute('aria-haspopup', 'dialog');
        card.setAttribute('href', '#' + key(card));
      }
    },
    preview,
    detail(piece, sheet) {
      sheet.querySelector('.sheet-words').scrollTop = 0;
      sheet.querySelector('.art-proof')?.remove();
      sheet.querySelector('.art-scene')?.remove();
      sheet.querySelector('.art-scale')?.remove();
      sheet.querySelector('.art-source')?.remove();
      sheet.classList.toggle('is-archive', !!piece.sourceLink);
      if (piece.sourceLink) sheet.querySelector('.piece-about').after(piece.sourceLink.cloneNode(true));
      else if (!piece.open) sheet.querySelector('.piece-measure').after(comparison(piece));
      showNeighbours(piece.handle.slice('picture-'.length), sheetOrder);
      sheet.querySelector('.stage-still').alt = piece.alt;
      sheet.querySelector('.piece-many').hidden = !piece.open;
      sheet.querySelector('.piece-ships').hidden = !piece.open;
      if (!piece.open && !piece.sourceLink) sheet.querySelector('.piece-about').append(document.createElement('br'), piece.soonText);
    },
    change(name) {
      if (!name?.startsWith('picture-')) sheetOrder = undefined;
      else if (Array.isArray(history.state?.artOrder)) sheetOrder = history.state.artOrder;
      current = name;
      return notify(); // True: the gallery keeps the place of the page itself.
    }
  };
  if (!root) return;

  function state() {
    const selected = cards.find(card => key(card) === current && !card.hidden);
    const active = selected ? roomOf(selected) : rooms.find(room => '#' + room.id === location.hash && !room.hidden);
    return {
      catalogue: root.dataset.catalogue, subject: filter.value, search: search.value, room: active?.dataset.artRoom ?? null,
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
            src: img.src, webp: img.srcset, avif: card.querySelector('source')?.srcset ?? ''
          };
        })
      }))
    };
  }
  function notify(typing = false) {
    return !!root && !window.dispatchEvent(new CustomEvent('art:change', { cancelable: true, detail: { ...state(), typing } }));
  }
  // Index only descriptive fields. Purchase messages and source links aren't search results.
  const tokens = s => s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) || [];
  const skip = new Set(tokens(search.dataset.skip));
  const subjects = new Map([...filter.options].map(o => [o.value, [o.text, o.dataset.terms].join(' ')]));
  const index = new Map(cards.map(card => [card, tokens([
    card.querySelector('strong').textContent, card.querySelector('img').alt,
    card.dataset.terms ?? card.querySelector('span')?.textContent,
    roomOf(card).querySelector('h2').textContent, ...subject(card).map(id => subjects.get(id))
  ].join(' '))]));
  const catalogue = root.querySelector('#everything');
  const related = root.querySelector('[data-related]');
  const destination = related?.href, linkText = related?.textContent;
  const other = JSON.parse(related?.dataset.related || '[]').map(item => ({
    ...item, words: tokens(item.title + ' ' + item.terms)
  }));
  function linkGallery(terms, localCount) {
    if (!related) return 0;
    const url = new URL(destination);
    const supportsSubject = other.some(item => item.subjects.includes(filter.value));
    const matches = terms.length && (!filter.value || supportsSubject) ? other.filter(item =>
      (!supportsSubject || item.subjects.includes(filter.value)) && terms.every(t => item.words.some(w => w.startsWith(t)))) : [];
    if (matches.length) url.searchParams.set('q', search.value);
    if (supportsSubject) url.searchParams.set('subject', filter.value);
    related.href = url.href;
    related.textContent = url.search ? related.dataset.results : linkText;

    // A search for a photograph among paintings can still find the exact
    // photograph next door. Respect an explicit subject when counting results.
    const show = !localCount && matches.length > 0;
    related.classList.toggle('has-match', show);
    if (!show) return 0;
    const label = document.createElement('span');
    label.textContent = related.dataset.results;
    if (matches.length === 1) {
      const title = document.createElement('strong');
      title.textContent = matches[0].title;
      const action = document.createElement('span');
      action.textContent = related.dataset.single;
      label.replaceChildren(title, action);
    }
    const shots = matches.slice(0, 3).map(item => {
      const img = new Image();
      img.alt = '';
      img.onerror = () => img.remove();
      img.src = item.thumb;
      return img;
    });
    related.replaceChildren(...shots, label);
    return matches.length;
  }
  const readings = root.querySelector('[data-art-readings]');
  let editing = false;
  function apply(typing = false) {
    const url = new URL(location.href);
    const selected = cards.find(card => '#' + key(card) === url.hash);
    const value = url.searchParams.get('subject') || '';
    filter.value = value;
    if (filter.selectedIndex < 0 || (selected && value && !subject(selected).includes(value))) {
      filter.value = '';
      url.searchParams.delete('subject');
    }
    const query = (url.searchParams.get('q') || '').slice(0, search.maxLength);
    if (search.value !== query) search.value = query;
    const typed = tokens(query);
    let terms = typed.filter(t => !skip.has(t));
    if (!terms.length) terms = typed;
    const matches = card => terms.every(t => index.get(card).some(word => word.startsWith(t)));
    // A shared picture address takes priority over stale, incompatible filters.
    if (selected && !matches(selected)) {
      terms = [];
      search.value = '';
      url.searchParams.delete('q');
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    for (const card of cards) {
      card.hidden = (!!filter.value && !subject(card).includes(filter.value)) || !matches(card);
      if (card.parentElement.classList.contains('art-record')) card.parentElement.hidden = card.hidden;
    }
    for (const room of rooms) {
      room.hidden = !room.querySelector('[data-picture]:not([hidden])');
      root.querySelector(`nav a[href="#${room.id}"]`).hidden = room.hidden;
    }
    const n = visible().length;
    const found = n + linkGallery(terms, n);
    root.classList.toggle('no-matches', !n);
    if (readings) readings.open = !n && !!terms.length && terms.every(t => tokens(readings.textContent).some(w => w.startsWith(t)));
    root.classList.toggle('is-filtered', !!filter.value || !!search.value);
    clear.hidden = !filter.value && !search.value;
    count.textContent = !found ? count.dataset.empty : found === 1 ? count.dataset.one : fill(count.dataset.many, { count: found });
    tour.hidden = box.hidden || !n;
    notify(typing);
  }
  function write(replace, typing = false) {
    const url = new URL(location.href);
    for (const [k, value] of [['subject', filter.value], ['q', search.value]]) {
      if (value) url.searchParams.set(k, value);
      else url.searchParams.delete(k);
    }
    url.hash = '';
    if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState']({ artResults: true }, '', url);
    apply(typing);
  }
  function focusSearch() {
    catalogue.scrollIntoView({ behavior: 'instant' });
    search.focus({ preventScroll: true });
  }
  function reset() {
    filter.value = search.value = '';
    editing = false;
    write(false);
    focusSearch();
  }
  catalogue.querySelector('.art-search').hidden = false;
  count.parentElement.hidden = false;
  root.querySelector('.gallery-find').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== '#everything' || history.state?.artWalk) history.pushState({ artSearch: true }, '', '#everything');
    focusSearch();
  });
  clear.addEventListener('click', reset);
  filter.addEventListener('change', () => { editing = false; write(false); });
  search.addEventListener('blur', () => { editing = false; });
  search.addEventListener('input', e => {
    if (e.isComposing) return;
    write(editing, true);
    editing = true;
  });
  search.addEventListener('compositionend', () => { write(editing, true); editing = true; });
  search.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && !clear.hidden) { e.preventDefault(); reset(); }
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = visible()[0];
      if (first) first.focus();
      else if (related?.classList.contains('has-match')) related.focus();
    }
  });
  for (const event of ['popstate', 'hashchange']) window.addEventListener(event, e => {
    editing = false;
    apply();
    // Native scroll restoration runs after popstate. A rebuilt walk above
    // the search field may now have a completely different height.
    if ((e.state?.artSearch || e.state?.artResults) && !current) {
      const previous = document.activeElement;
      requestAnimationFrame(() => {
        const active = document.activeElement;
        // A quick keyboard user may already have moved to a result by this frame.
        if (active !== previous && active !== document.body && active !== catalogue && !box.contains(active)) return;
        const state = history.state;
        if ((state?.artSearch || state?.artResults) && !state.artWalk && !current) focusSearch();
      });
    }
    if (box.contains(document.activeElement)) requestAnimationFrame(() => {
      if (box.contains(document.activeElement) && !tour.hidden && box.getBoundingClientRect().bottom <= 0) {
        tour.focus({ preventScroll: true });
      }
    });
  });
  window.artGallery = {
    state, neighbours,
    showWalk(ready) {
      box.hidden = !ready;
      tour.hidden = !ready;
    },
    openPicture(id, order) {
      const card = cards.find(c => !c.hidden && c.dataset.picture === id);
      if (!card) return;
      if (go) {
        sheetOrder = order;
        go(key(card));
        if (order) history.replaceState({ ...history.state, artOrder: order }, '');
      } else card.click(); // The plain card still points at the full artwork.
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
    const calm = matchMedia('(prefers-reduced-motion:reduce)');
    if (!location.hash && !scrollY && (search.value || filter.value)) catalogue.scrollIntoView({ behavior: 'instant' });
    const load = () => import('/art-gallery.js?v=20261228-3').catch(() => {
      // The searchable catalogue and its links work without the optional room renderer.
      const gallery = document.querySelector('[data-gallery]');
      if (gallery) gallery.hidden = true;
    });
    if (calm.matches) calm.addEventListener('change', load, { once: true });
    else load();
  }, { once: true });
})();
