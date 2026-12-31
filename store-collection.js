for (const img of document.querySelectorAll('#candles img')) {
  img.onerror = () => { img.hidden = true; };
  if (img.complete && !img.naturalWidth) img.onerror();
}

window.storeCount = (event, items) => {
  if (window.__MARSHARBEL_QA__ || typeof window.gtag !== 'function' || !items.length) return;
  try {
    window.gtag('event', event, {
      currency: items[0].currency, value: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100,
      items: items.map(i => ({ item_name: i.name, price: i.price, quantity: i.quantity }))
    });
  } catch {}
};

window.storeProductPage = (piece, shop, failed) => {
  const url = `${shop}/products/${encodeURIComponent(piece.handle)}`;
  return (failed && piece.kind || !piece.kind && !piece.soon && piece.url === url) && url;
};

// Every way out to the shop says where it came from. The address keeps each byte it already had.
window.storeCampaign = (address, content) => {
  const [head, ...fragment] = address.split('#');
  if (/[?&]utm_source=/.test(head)) return address;
  const join = !head.includes('?') ? '?' : /[?&]$/.test(head) ? '' : '&';
  return [`${head}${join}utm_source=marsharbel&utm_medium=referral&utm_campaign=store&utm_content=${content}`, ...fragment].join('#');
};

window.storeDetailLink = (sheet, url) => {
  const more = sheet.querySelector('.piece-elsewhere'), link = more.querySelector('a');
  more.hidden = !url;
  if (url) link.href = window.storeCampaign(url, new URL(url, document.baseURI).pathname.split('/').pop()); else link.removeAttribute('href');
  sheet.querySelector('.piece-made').hidden = !url && !sheet.querySelector('.piece-facts ul');
};

window.garmentFacts = variants => {
  function code(v) {
    const [, model, color] = /^MS-(?:[A-Z]+-)+(\d+)-([A-Z]{2,3})-(?:[SML]|[2-5]?XL|OS|[2-5]T|\d+-\d+M)$/.exec(v?.sku) || [];
    if (model === '308' || model === '306') {
      if (color === 'HC' || color === 'DG') return model + '-heather';
      if (color === 'AH') return model + '-athletic';
      if (!['WH', 'PK', 'BK'].includes(color)) return;
    }
    return model;
  }
  const model = code(variants[0]);
  if (model && variants.every(v => code(v) === model)) {
    return document.querySelector('#garment-facts')?.content.querySelector('#facts-' + model);
  }
};

const seenShelves = new Set();
window.storeList = (name, items) => {
  if (seenShelves.has(name)) return;
  seenShelves.add(name);
  window.storeCount('view_item_list', items());
};

window.storeHover = (link, shot) => {
  link.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    const other = new Image();
    Object.assign(other, { className: 'other', alt: '', src: shot.replace('.', '-2.') });
    other.decode().then(() => link.firstChild.append(other), () => {});
  }, { once: true });
};

window.storeGlide = (from, place, bag, still) => {
  clearTimeout(from.back);
  from.classList.add('is-done');
  from.back = setTimeout(() => from.classList.remove('is-done'), 2200);
  if (still) return;
  const hang = bag?.querySelector('svg');
  if (!hang) return;
  const a = from.getBoundingClientRect(), b = hang.getBoundingClientRect();
  if (!b.width) return;
  const light = document.createElement('i'), x = a.left + a.width / 2, y = a.top + a.height / 2, X = b.left + b.width / 2, Y = b.top + b.height * .45;
  light.className = 'token';
  [x, y, (x + X) / 2, Math.min(y, Y) - 34, X, Y].forEach((v, i) => light.style.setProperty(`--${'xy'[i % 2]}${i >> 1}`, `${v}px`));
  light.onanimationcancel = () => light.remove();
  light.onanimationend = () => { light.remove(); hang.classList.add('is-swinging'); };
  hang.onanimationend = () => hang.classList.remove('is-swinging');
  place.append(light);
};

(() => {
  const copy = document.getElementById('garment-facts')?.dataset;
  const later = document.getElementById('store-grid')?.dataset.previews?.split(' ');
  const available = product => product.variants.filter(v => v.open);
  let catalog, money, open;

  function photographs(product, variant) {
    const photo = variant.image;
    if (!product.pictures.includes(photo)) return [];
    if (product.variants.some(v => v.image !== photo || v.picks.Color !== variant.picks.Color)) return [photo];
    return [photo, ...product.pictures.filter(url => url !== photo)];
  }

  function prepare(section) {
    const find = selector => section.querySelector(selector);
    const stage = find('.collection-stage'), buttons = section.querySelectorAll('.collection-pieces button');
    const captions = section.querySelectorAll('.collection-info [data-piece]');
    const notes = section.querySelectorAll('.collection-info [data-pattern]');
    const pattern = find('select'), chosen = find('.collection-select span');
    const flip = find('.collection-flip'), zoom = find('.collection-zoom');
    const error = find('.collection-error'), loading = find('.collection-loading'), status = find('[role="status"]');
    let image = find('img');
    const views = section.collectionViews = [image, ...find('template').content.querySelectorAll('img')];
    const links = [...section.querySelectorAll('.collection-targets span')], link = () => links.find(el => '#' + el.id === location.hash);
    const src = el => el.getAttribute('src');
    let piece;
    const kicker = find('.room-kicker'), live = kicker.textContent, offer = find('.collection-offer');
    const handles = [], descriptions = new Map();
    for (const el of captions) {
      const title = el.querySelector('h3'), sizes = el.querySelector('.collection-sizes');
      const slug = o => o.dataset.slug + '-' + el.dataset.slug;
      for (const option of pattern.options) handles.push(slug(option));
      descriptions.set(el.dataset.piece, { title, sizes, name: title.textContent, range: sizes.textContent, slug });
    }

    function panel() {
      if (!offer || !catalog) return;
      const { title, sizes, name, range, slug } = descriptions.get(piece);
      const handle = slug(pattern.selectedOptions[0]), product = catalog.get(handle), soon = !product && later?.includes(handle);
      const price = offer.querySelector('strong'), action = offer.querySelector('button');
      title.textContent = product?.name || name;
      const choices = product?.open ? available(product) : [], values = [...new Set(choices.map(v => v.picks.Size))];
      sizes.hidden = !!product && !product.open;
      sizes.textContent = product?.open ? piece === 'caps' ? values[0] : copy.sizes.replace('{sizes}', values.join(' · ')) : range;
      offer.hidden = !product && !soon;
      action.hidden = !product?.open;
      action.onclick = null;
      price.textContent = soon ? copy.soon : product ? copy.out : '';
      if (!product) {
        status.textContent = soon ? image.alt + ' ' + copy.soon : image.alt;
        return;
      }
      if (product.open) {
        const prices = choices.map(v => v.price), low = Math.min(...prices), cost = money(low, choices[0].currency);
        price.textContent = low === Math.max(...prices) ? cost : copy.from.replace('{price}', cost);
        action.textContent = piece === 'caps' ? copy.add : copy.choose;
        action.onclick = () => {
          action.focus({ preventScroll: true }); // Safari does not.
          open(product.handle);
        };
      }
      status.textContent = [product.name, price.textContent, ...values].join(', ');
    }

    function enlarge(pressed) {
      zoom.setAttribute('aria-pressed', pressed);
      stage.classList.toggle('is-enlarged', pressed);
    }
    async function readImage() {
      if (this !== image) return;
      let missing = image.complete && !image.naturalWidth;
      if (image.dataset.view === 'model' && !missing) {
        image.hidden = zoom.hidden = error.hidden = true;
        loading.hidden = false;
        stage.setAttribute('aria-busy', true);
        if (!image.complete) return;
        try { await image.decode(); } catch { missing = true; }
        if (this !== image) return;
      }
      image.hidden = zoom.hidden = missing;
      loading.hidden = image.complete;
      error.hidden = !missing;
      stage.setAttribute('aria-busy', !image.complete);
      if (image.complete && !missing) image.setAttribute('data-lit', '');
      if (missing) {
        enlarge(false);
        status.textContent = error.textContent;
      }
    }
    function show(view, initial, turn) {
      if (!pattern.value) pattern.value = image.dataset.pattern;
      const options = views.filter(el => el.dataset.piece === piece && el.dataset.pattern === pattern.value);
      const choice = options.find(el => el.dataset.view === view) || options[0];
      if (!choice) return;
      const next = options[(options.indexOf(choice) + 1) % options.length].dataset.view;
      chosen.textContent = pattern.selectedOptions[0].textContent;
      buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.piece === piece));
      captions.forEach(el => {
        el.hidden = el.dataset.piece !== piece;
        el.id = el.hidden ? '' : section.id + '-selection';
      });
      notes.forEach(el => { el.hidden = el.dataset.pattern !== pattern.value; });
      flip.hidden = options.length === 1;
      flip.querySelectorAll('[data-show]').forEach(el => { el.hidden = el.dataset.show !== next; });
      flip.onclick = () => show(next, false, true);
      enlarge(false);
      const old = image;
      if (!initial || old !== choice) {
        image = choice.cloneNode();
        image.removeAttribute('data-lit');
        image.loading = 'eager';
        image.hidden = false;
        old.replaceWith(image);
        status.textContent = image.alt;
      }
      try {
        const url = link() ? '#' + links.find(el => el.dataset.piece === piece).id : location.href;
        history.replaceState({ ...history.state, [section.id]: src(image) }, '', url);
      } catch {}
      if (!turn) panel();
      image.onload = image.onerror = readImage;
      readImage.call(image);
    }
    buttons.forEach(b => b.onclick = () => {
      piece = b.dataset.piece;
      show();
    });
    pattern.onchange = () => show();
    zoom.onclick = () => {
      zoom.focus({ preventScroll: true });
      enlarge(zoom.getAttribute('aria-pressed') !== 'true');
    };
    section.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !e.defaultPrevented) enlarge(false);
    });
    // Safari leaves an enlarged page where it was, and undoes a scroll in the same frame.
    section.addEventListener('focusin', ({ target }) => requestAnimationFrame(() => {
      if (target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }));
    function restore(initial = false) {
      const choice = views.find(el => src(el) === history.state?.[section.id]) || image;
      piece = link()?.dataset.piece || choice.dataset.piece;
      pattern.value = choice.dataset.pattern;
      if (initial || piece !== image.dataset.piece || src(choice) !== src(image)) {
        show(piece === choice.dataset.piece ? choice.dataset.view : null, initial);
      }
    }
    bar.observe(section);
    restore(true);
    find('.collection-choices').hidden = false;
    for (const event of ['pageshow', 'popstate', 'hashchange']) addEventListener(event, () => restore());
    return groups => {
      if (!offer) return;
      const items = handles.filter(h => catalog.has(h));
      kicker.textContent = catalog.size && !items.length ? section.dataset.soon : live;
      for (const h of items) {
        const product = catalog.get(h);
        product.name = product.name.replace(' · ', '\u00a0· ');
        product.garment = v => photographs(product, v);
      }
      if (items.length) {
        const rail = section.id === 'clothing' && groups.find(c => c.handle === 'vespers');
        groups.push({ handle: section.id, title: section.dataset.filter, handles: [...new Set([...items, ...(rail?.handles || [])])] });
      }
      panel();
    };
  }
  const sections = document.querySelectorAll('.store-page .collection'), bar = new IntersectionObserver(list => {
    for (const e of list) e.target.toggleAttribute('data-under-strip', e.isIntersecting);
  }, { rootMargin: '-6% 0px -93%' });
  const stands = Array.from(sections, prepare);
  window.storeCollection = (products = new Map(), groups = [], format, go) => {
    catalog = products;
    money = format;
    open = go;
    stands.forEach(update => update(groups));
    const script = document.querySelector('script[type="application/ld+json"]');
    if (!script) return;
    let page;
    try { page = JSON.parse(script.textContent); } catch { return; }
    const items = [...catalog.values()].filter(p => p.open).map((p, i) => {
      const choices = available(p), prices = choices.map(v => v.price);
      return { '@type': 'ListItem', position: i + 1, item: {
        '@type': 'Product', name: p.name, url: page.url + '#' + p.handle, image: p.pictures[0],
        offers: { '@type': 'AggregateOffer', priceCurrency: choices[0].currency, lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length }
      } };
    });
    page.mainEntity = items.length ? { '@type': 'ItemList', itemListElement: items } : undefined;
    script.textContent = JSON.stringify(page);
  };

  const fragment = location.hash, target = document.getElementById(fragment.slice(1));
  if (!navigator.connection?.saveData) {
    const load = () => {
      near.disconnect();
      document.head.append(Object.assign(document.createElement('script'), { src: '/store-wardrobe.js?v=5' }));
    };
    const near = new IntersectionObserver(list => {
      if (list.some(e => e.isIntersecting)) load();
    }, { rootMargin: Math.round(innerHeight / 3) + 'px' });
    if (target?.closest('.collection')) load();
    else sections.forEach(el => near.observe(el));
  }

  if (!target?.matches('.collection, .collection-targets span, #candlelight, #candles, #bench, #everything') ||
      performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
  const guard = new AbortController(), stop = () => guard.abort();
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate', 'hashchange', 'pagehide']) {
    addEventListener(type, stop, { capture: true, passive: true, signal: guard.signal });
  }
  function align() {
    if (guard.signal.aborted || location.hash !== fragment || document.querySelector('dialog[open]')) return;
    const above = target.getBoundingClientRect().top < 0;
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (above || document.documentElement.classList.contains('is-up')) {
      const gap = target.closest('section').querySelector('.room-kicker, h2').getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      if (gap < 0) scrollBy({ top: gap, behavior: 'instant' });
    }
  }
  addEventListener('load', async () => {
    await document.fonts.ready;
    requestAnimationFrame(() => {
      align();
      const grid = document.getElementById('store-grid');
      if (guard.signal.aborted || !grid?.hasAttribute('aria-busy')) return stop();
      const loaded = new MutationObserver(() => {
        if (!grid.hasAttribute('aria-busy')) {
          align();
          stop();
        }
      });
      guard.signal.addEventListener('abort', () => loaded.disconnect(), { once: true });
      loaded.observe(grid, { attributes: true, attributeFilter: ['aria-busy'] });
    });
  }, { once: true, signal: guard.signal });
})();
