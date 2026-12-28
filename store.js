/* Shopify Storefront. See AGENTS.md. */
(() => {
  const STOREFRONT_ENDPOINT = 'https://aca2dx-ts.myshopify.com/api/2025-01/graphql.json';
  const STOREFRONT_PUBLIC_TOKEN = 'eeee526a4052a1baf451124feaf56b51';
  const $ = (find, inside = document) => inside.querySelector(find);
  const $$ = (find, inside = document) => [...inside.querySelectorAll(find)];
  // Keep the choices readable if an image fails before or after the shop loads.
  for (const image of $$('#candles img')) {
    const failed = () => { image.hidden = true; };
    image.addEventListener('error', failed, { once: true });
    if (image.complete && !image.naturalWidth) failed();
  }
  const grid = $('#store-grid'), art = window.artStore;
  if (!(grid || art) || !window.HTMLDialogElement) return; /* The plain page stays. */

  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), book = $('#store-parts').content, words = {};
  $$('[data-word]', book).forEach(p => { words[p.dataset.word] = p.textContent; });
  const say = (key, values) => words[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const part = find => $(find, book).cloneNode(true);
  const make = (tag, name = '', text = '') => {
    const el = document.createElement(tag);
    el.className = name;
    el.textContent = text;
    return el;
  };
  const watch = (all, options, then) => {
    const eye = new IntersectionObserver(list => list.forEach(e => then(e.target, e.isIntersecting)), options);
    all.forEach(el => eye.observe(el));
  };
  const within = (n, low, high) => Math.max(low, Math.min(high, n));
  const press = (all, right) => all.forEach(el => el.setAttribute('aria-pressed', String(!!right(el))));
  const memory = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch {} }
  };

  /* ---- Money, sizes and pictures ---- */
  function money(amount, currency) {
    try { return new Intl.NumberFormat(root.lang, { style: 'currency', currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : undefined }).format(amount); }
    catch { return `${amount.toFixed(2)} ${currency}`; }
  }
  const LETTERS = 'xxs xs s m l xl xxl 2xl 3xl 4xl 5xl 6xl'.split(' ');
  function rank(value) {
    const letter = LETTERS.indexOf(value.trim().toLowerCase());
    return letter < 0 ? (value.match(/\d+(\.\d+)?/g) || []).map(Number) : [letter];
  }
  function natural(a, b) {
    const x = rank(a), y = rank(b), i = x.findIndex((n, at) => n !== y[at]);
    return i < 0 ? 0 : x[i] - (y[i] ?? 1e9);
  }
  const sign = value => value.toLowerCase().replace(/[″"”]/g, '').replace(/×/g, 'x').trim().replace(/\s+/g, '-');
  const tidy = name => name.replace(/\s*[-–—]\s*coming soon\s*$/i, '').replace(/\s+[-–—]\s+/g, ', ');
  const sizes = variant => Object.values(variant.picks);
  const label = (piece, variant) => [piece.name, ...sizes(variant)].join(', ');
  const cdn = (url, width) => (/^https:\/\/cdn\.shopify\.com\//.test(url) ? `${url}${url.includes('?') ? '&' : '?'}width=${width}` : '');
  function photographs(piece, variant) {
    const pair = window.storeColors?.(piece, variant.picks.Color);
    if (pair?.length) return pair;
    const mine = sizes(variant).map(sign), others = piece.variants.flatMap(v => sizes(v).map(sign)).filter(s => !mine.includes(s));
    const order = url => (/handle-on-left/.test(url) ? 0 : /-(wo)?man-/.test(url) ? 2 : 1), fit = piece.pictures.filter(url => !others.some(s => url.includes(`-${s}-`)));
    return [...(fit.length ? fit : piece.pictures)].sort((a, b) => order(a) - order(b));
  }
  function picture(piece, variant, width) {
    const frame = make('span', 'frame'), img = make('img');
    const photo = () => {
      const url = variant ? photographs(piece, variant)[0] : piece.pictures[0];
      frame.classList.add('is-photo');
      img.onerror = () => img.remove();
      img.srcset = [1, 2, 3].map(n => `${cdn(url, width * n)} ${n}x`).join(', ');
      img.src = cdn(url, width * 2);
    };
    Object.assign(img, { alt: '', loading: 'lazy', decoding: 'async', onerror: photo });
    frame.append(img);
    if (piece.shot) img.src = piece.shot; else photo();
    return frame;
  }

  /* ---- The page and the shop ---- */
  const lines = $$('.line'), known = new Map(lines.map(el => [el.dataset.handle, {
    handle: el.dataset.handle, kind: el.dataset.kind, room: el.closest('.room').dataset.room, name: $('.line-name', el).textContent, about: $('.line-about', el).textContent,
    shows: el.dataset.shows, shot: `/media/store/shots/${el.dataset.handle}.webp`, variants: [], pictures: [], options: []
  }]));
  let pieces = new Map(), collections = [], chosen = '', failed = false;
  const pieceOf = handle => pieces.get(handle) || (art || !pieces.size) && known.get(handle), handlesOf = name => collections.find(c => c.handle === name)?.handles;

  async function ask(query, variables = {}) {
    for (let round = 0; ; round++) {
      try {
        const reply = await fetch(STOREFRONT_ENDPOINT, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': STOREFRONT_PUBLIC_TOKEN },
          body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout?.(15000)
        });
        const body = await reply.json();
        if (!body.data || body.errors) throw new Error(reply.status);
        return body.data;
      } catch (error) {
        if (round || error.name === 'TimeoutError') throw error;
        await new Promise(done => { setTimeout(done, 600); });
      }
    }
  }
  const CATALOG = `query StoreCatalog($after: String) {
    collections(first: 30) { nodes { handle title products(first: 100) { nodes { handle } } } }
    products(first: 100, after: $after, query: "-tag:marsharbel-art") {
      pageInfo { hasNextPage endCursor }
      nodes { handle title availableForSale images(first: 40) { nodes { url } } variants(first: 100) { nodes { id availableForSale price { amount currencyCode } selectedOptions { name value } } } }
    }
  }`;
  function read(product) {
    const soon = /coming soon/i.test(product.title), variants = product.variants.nodes.map(v => ({
      id: v.id, open: v.availableForSale, price: Number(v.price.amount), currency: v.price.currencyCode,
      picks: Object.fromEntries(v.selectedOptions.filter(o => o.value !== 'Default Title').map(o => [o.name, o.value]))
    })), names = Object.keys(variants[0].picks);
    variants.sort((a, b) => names.reduce((so, name) => so || natural(a.picks[name], b.picks[name]), 0));
    return {
      about: '', ...known.get(product.handle), handle: product.handle, name: tidy(product.title), soon, variants,
      options: names.map(name => ({ name, values: [...new Set(variants.map(v => v.picks[name]))].sort(natural) })),
      open: !soon && product.availableForSale && variants.some(v => v.open), pictures: product.images.nodes.map(i => i.url).filter(url => cdn(url, 1))
    };
  }
  const first = piece => piece.variants.find(v => v.open && sizes(v)[0] === piece.shows) || piece.variants.find(v => v.open) || piece.variants[0];
  const closed = piece => say(piece.soon ? 'list.soon' : 'list.out');
  const price = (piece, variant, n = 1) => (piece.open ? money(variant.price * n, variant.currency) : closed(piece));

  function count(event, items) {
    if (window.__MARSHARBEL_QA__ || typeof window.gtag !== 'function' || !items.length) return;
    try {
      window.gtag('event', event, {
        currency: items[0].currency, value: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100,
        items: items.map(i => ({ item_name: i.name, price: i.price, quantity: i.quantity }))
      });
    } catch {}
  }
  const counted = (piece, variant, quantity = 1) => ({ name: piece.name, price: variant.price, currency: variant.currency, quantity });

  /* The tote holds what the visitor wants; the shop's cart follows. */
  const KEY = 'cartId', MEMO = 'storeTote', WAITS = 'storeToteWaits', GONE = 'storeCheckout';
  const FIELDS = 'id checkoutUrl cost { subtotalAmount { amount currencyCode } } lines(first: 250) { nodes { id quantity merchandise { ... on ProductVariant { id price { amount currencyCode } selectedOptions { name value } image { url } product { handle title } } } } }';
  const change = (name, list, type) => `mutation($cartId: ID!, $${list}: [${type}!]!) { change: ${name}(cartId: $cartId, ${list}: $${list}) { cart { ${FIELDS} } userErrors { message } } }`;
  const want = new Map(), bare = id => id?.split('?')[0];
  let cart = null, sure = 0, waits = false, working = null;

  function recall() {
    want.clear();
    waits = memory.get(WAITS) === '1';
    try { JSON.parse(memory.get(MEMO) || '[]').forEach(i => { if (i.id && i.quantity > 0) want.set(i.id, i); }); } catch {}
  }
  function remember() {
    memory.set(MEMO, want.size && JSON.stringify([...want.values()]));
    memory.set(WAITS, waits && '1');
  }
  function adopt() {
    const old = new Map(want);
    want.clear();
    cart.lines.nodes.forEach(({ quantity, merchandise: m }) => want.set(m.id, {
      picture: m.image?.url, ...old.get(m.id), id: m.id, handle: m.product.handle, name: tidy(m.product.title), size: m.selectedOptions.map(o => o.value).filter(v => v !== 'Default Title').join(', '),
      price: Number(m.price.amount), currency: m.price.currencyCode, quantity: quantity + (want.get(m.id)?.quantity || 0)
    }));
  }
  async function follow() {
    for (let step = 0; step < 12; step++) {
      const id = memory.get(KEY);
      if (id && (!cart || Date.now() - sure > 6e5)) {
        cart = (await ask(`query StoreCart($id: ID!) { cart(id: $id) { ${FIELDS} } }`, { id })).cart;
        sure = Date.now();
        if (cart && !waits) adopt();
        if (!cart) {
          memory.set(KEY);
          if (bare(memory.get(GONE)) === bare(id)) { want.clear(); memory.set(GONE); } /* It was bought. */
        }
      }
      const cartId = cart?.id, nodes = cart?.lines.nodes || [], items = [...want.values()], there = new Map(nodes.map(l => [l.merchandise.id, l]));
      const fresh = items.filter(i => !there.has(i.id)).map(i => ({ merchandiseId: i.id, quantity: i.quantity }));
      const other = items.filter(i => there.has(i.id) && there.get(i.id).quantity !== i.quantity).map(i => ({ id: there.get(i.id).id, merchandiseId: i.id, quantity: i.quantity }));
      const lineIds = nodes.filter(l => !want.has(l.merchandise.id) || there.get(l.merchandise.id) !== l).map(l => l.id);
      if (!fresh.length && !other.length && !lineIds.length) break;
      sure = 0;
      const answer = (await ask(...!cart ? [`mutation($input: CartInput) { change: cartCreate(input: $input) { cart { ${FIELDS} } userErrors { message } } }`, { input: { lines: fresh } }]
        : fresh.length ? [change('cartLinesAdd', 'lines', 'CartLineInput'), { cartId, lines: fresh }]
          : other.length ? [change('cartLinesUpdate', 'lines', 'CartLineUpdateInput'), { cartId, lines: other }]
            : [change('cartLinesRemove', 'lineIds', 'ID'), { cartId, lineIds }])).change;
      const lost = items.filter(i => answer.userErrors.some(e => e.message.includes(i.id)));
      lost.forEach(i => { want.delete(i.id); trouble(say('trouble.gone', i)); });
      if (answer.cart) {
        cart = answer.cart;
        sure = Date.now();
        memory.set(KEY, cart.id);
        if (!cartId || bare(cartId) === bare(cart.id)) (fresh.length ? fresh : other).forEach(({ merchandiseId, quantity }) => {
          const mine = want.get(merchandiseId), n = cart.lines.nodes.filter(l => l.merchandise.id === merchandiseId).reduce((sum, l) => sum + l.quantity, 0);
          if (n >= quantity || mine?.quantity !== quantity) return;
          if (n) mine.quantity = n; else want.delete(merchandiseId);
          trouble(say(n ? 'trouble.fewer' : 'trouble.gone', { name: mine.name, n }));
        });
      } else if (!lost.length) { if (!cart || step > 4) throw new Error('cart'); cart = null; memory.set(KEY); }
    }
    waits = false;
  }
  function sync() {
    working ||= follow().then(() => true, () => { cart = null; trouble(say('trouble.tote'), sync); return false; }).then(ok => { working = null; remember(); draw(); return ok; });
    return working;
  }
  function changed() {
    waits = true;
    remember();
    draw();
    sync();
  }
  function place(piece, variant, quantity, from) {
    want.set(variant.id, { ...counted(piece, variant), id: variant.id, handle: piece.handle, size: sizes(variant).join(', '), picture: photographs(piece, variant)[0], quantity: Math.min(99, quantity + (want.get(variant.id)?.quantity || 0)) });
    trouble('');
    glide(from);
    note(say('tote.in', { name: label(piece, variant) }));
    count('add_to_cart', [counted(piece, variant, quantity)]);
    changed();
  }

  /* ---- Drawing the tote ---- */
  const bag = $('#store-bag'), sheet = $('#store-piece'), list = $('.bag-lines', bag), checkout = $('.bag-checkout', bag);
  function draw() {
    const all = [...want.values()], n = all.reduce((sum, i) => sum + i.quantity, 0);
    $$('[data-tote]').forEach(el => {
      el.dataset.fill = Math.min(2, Math.ceil(n / 2));
      el.setAttribute('aria-label', say(n > 1 ? 'tote.many' : n ? 'tote.one' : 'tote.none', { n }));
      $('.tote-count', el).textContent = n > 99 ? '99+' : n || '';
    });
    dispatchEvent(new CustomEvent('store-tote', { detail: n }));
    if (!bag.open) return;
    const shown = new Map($$('.bag-line', list).map(el => [el.dataset.id, el]));
    all.forEach(i => {
      const el = shown.get(i.id) || row(i);
      shown.delete(i.id);
      $('output', el).textContent = i.quantity;
      $('[data-step="-1"]', el).disabled = i.quantity < 2;
      $('.bag-price', el).textContent = money(i.price * i.quantity, i.currency);
      if (!el.isConnected) list.append(el);
    });
    shown.forEach(el => el.remove());
    $('.bag-empty', bag).hidden = !!n;
    $('.bag-made', bag).hidden = $('.bag-foot', bag).hidden = !n;
    if (!n) return;
    const sum = !waits && cart?.cost.subtotalAmount;
    $('.bag-sum strong', bag).textContent = sum ? money(Number(sum.amount), sum.currencyCode) : money(all.reduce((so, i) => so + i.price * i.quantity, 0), all[0].currency);
    checkout.href = cart?.checkoutUrl || '#bag';
  }
  function counter(box, change) {
    $('.count', box).addEventListener('click', e => { const by = Number(e.target.closest('button')?.dataset.step); if (by) change(by); });
  }
  function row(i) {
    const el = part('.bag-line'), piece = pieces.get(i.handle);
    el.dataset.id = i.id;
    $('.frame', el).replaceWith(picture(piece || { ...known.get(i.handle), pictures: [i.picture] }, piece?.variants.find(v => v.id === i.id), 76));
    $('.bag-name', el).append(i.name, make('small', '', i.size));
    $$('.of', el).forEach(of => { of.textContent = i.name; });
    counter(el, by => { const it = want.get(i.id); it.quantity = within(it.quantity + by, 1, 99); changed(); });
    $('.quiet', el).addEventListener('click', () => takeOut(i.id, el));
    return el;
  }
  function takeOut(id, el) {
    const all = [...want], at = all.findIndex(([key]) => key === id), i = want.get(id), out = part('.bag-out'), text = say('tote.removed', i);
    want.delete(id);
    $('span', out).textContent = text;
    $('button', out).addEventListener('click', () => {
      const rest = [...want], back = row(i);
      rest.splice(at, 0, [id, i]);
      want.clear();
      rest.forEach(([key, x]) => want.set(key, x));
      out.replaceWith(back);
      $('.quiet', back).focus();
      changed();
    });
    $$('.bag-out', list).forEach(x => x.remove());
    el.replaceWith(out);
    $('button', out).focus();
    tell(text);
    count('remove_from_cart', [i]);
    changed();
  }

  function tell(text) {
    const el = $('dialog[open] .sr[role="status"]') || $('#store-found');
    el.textContent = '';
    setTimeout(() => { el.textContent = text; }, 60);
  }
  function saying(text, again) {
    const el = part(again ? '.is-trouble' : '.note-line');
    $('span', el).textContent = text;
    $('button', el).addEventListener('click', () => { el.remove(); if (again) again(); else go('bag'); });
    return el;
  }
  let noteTime = 0;
  function note(text, again) {
    const el = $('.note', sheet.open ? sheet : document);
    clearTimeout(noteTime);
    $$('.note').forEach(x => x.replaceChildren());
    if (!text) return;
    el.append(saying(text, again));
    const hide = () => { if (el.matches(':hover, :focus-within')) noteTime = setTimeout(hide, 2000); else el.replaceChildren(); };
    if (!again) noteTime = setTimeout(hide, 7000);
  }
  function trouble(text, again) {
    const el = $('.bag-trouble', bag);
    el.replaceChildren();
    if (!text) return;
    el.append(again ? saying(text, again) : text);
    if (!bag.open) note(text, again);
  }
  const tote = () => $('.sc-menu-tote') || $('#store-tote');
  function glide(from) {
    const place = sheet.open ? sheet : document.body, hang = $('svg', place === sheet ? $('.buy-tote') : tote()), a = from.getBoundingClientRect(), b = hang.getBoundingClientRect();
    if (calm.matches || !b.width) return;
    const light = make('i', 'token'), x = a.left + a.width / 2, y = a.top + a.height / 2, X = b.left + b.width / 2, Y = b.top + b.height * .45;
    [x, y, (x + X) / 2, Math.min(y, Y) - 34, X, Y].forEach((v, i) => light.style.setProperty(`--${'xy'[i % 2]}${i >> 1}`, `${v}px`));
    light.onanimationend = () => { light.remove(); hang.classList.add('is-swinging'); };
    hang.onanimationend = () => hang.classList.remove('is-swinging');
    place.append(light);
  }
  function done(el) {
    clearTimeout(el.back);
    el.classList.add('is-done');
    el.back = setTimeout(() => el.classList.remove('is-done'), 2200);
  }

  let groups = 0;
  function picks(piece, now, then) {
    const all = [], show = () => all.forEach(i => { i.checked = now.picks[i.dataset.option] === i.value; });
    const sets = piece.options.map(({ name, values }) => {
      const set = make('fieldset', 'pick'), group = `pick-${++groups}`;
      set.append(make('legend', '', name), ...values.map(value => {
        const el = make('label'), input = make('input');
        Object.assign(input, { type: 'radio', name: group, value, disabled: !piece.soon && !(!piece.open && name === 'Color' && window.storeColors?.(piece, value)?.length) && !piece.variants.some(v => v.open && v.picks[name] === value) });
        input.dataset.option = name;
        input.addEventListener('change', () => {
          const wish = { ...now.picks, [name]: value }, right = piece.variants.filter(v => v.picks[name] === value);
          now = right.find(v => Object.keys(wish).every(k => v.picks[k] === wish[k]) && (v.open || !piece.open)) || right.find(v => v.open) || right[0];
          show();
          then(piece.last = now);
        });
        all.push(input);
        el.append(input, make('span', '', value));
        return el;
      }));
      return set;
    });
    show();
    return sets;
  }

  /* ---- The list beside each room, and the grid ---- */
  function drawLine(el, piece) {
    const v = first(piece), old = $('.line-add', el), add = old.cloneNode(true), look = $('.line-look', el), cost = $('.line-price', el);
    el.dataset.handle = piece.handle;
    $('.line-name', el).textContent = piece.name;
    look.href = `#${piece.handle}`;
    look.removeAttribute('rel');
    cost.replaceChildren(piece.open ? price(piece, v) : make('small', '', closed(piece)));
    if (piece.open && piece.options.length) cost.append(make('small', '', sizes(v).join(', ')));
    $('.sr', add).textContent = ` ${label(piece, v)}`;
    el.classList.toggle('is-open', piece.open);
    old.replaceWith(add);
    add.addEventListener('click', () => { place(piece, v, 1, add); done(add); });
  }
  function drawLists() {
    lines.forEach(el => { const piece = pieces.get(el.dataset.handle); el.hidden = !piece; if (piece) drawLine(el, piece); });
    $$('.room').forEach(room => {
      const box = $('.lines', room);
      $$('.is-new', box).forEach(el => el.remove());
      (handlesOf(room.dataset.collection) || []).filter(h => !known.has(h)).forEach(h => {
        const el = lines[0].cloneNode(true);
        el.classList.add('is-new');
        el.hidden = false;
        drawLine(el, pieces.get(h));
        box.append(el);
      });
    });
  }
  function tile(piece, width) {
    const a = part('.card-look');
    a.href = `#${piece.handle}`;
    $('.frame', a).replaceWith(picture(piece, first(piece), width));
    $('.card-name', a).textContent = piece.name.replace(/ (?=\w{1,2}\b)/g, '\u00a0');
    if (piece.shot) a.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      const other = make('img', 'other');
      Object.assign(other, { alt: '', src: piece.shot.replace('.', '-2.') });
      other.decode().then(() => a.firstChild.append(other), () => {});
    }, { once: true });
    return a;
  }
  function card(piece) {
    const el = part('.card'), look = tile(piece, 300), add = $('.card-add', el);
    let v = first(piece);
    el.prepend(look);
    if (!piece.open) { look.firstChild.append(make('b', '', closed(piece))); add.remove(); return el; }
    const show = () => { $('.cost', add).textContent = price(piece, v); $('.sr', add).textContent = `, ${label(piece, v)}`; };
    $('.picks', el).append(...picks(piece, v, next => { v = next; show(); if (!piece.shot) look.firstChild.replaceWith(picture(piece, v, 300)); }));
    add.addEventListener('click', () => { place(piece, v, 1, add); done(add); });
    show();
    return el;
  }
  const cards = new Map(), seen = new Set();
  function shelf() {
    const inside = handlesOf(chosen);
    return [...pieces.values()].filter(p => !inside || inside.includes(p.handle));
  }
  function drawGrid() {
    const all = shelf();
    grid.replaceChildren(...all.map(p => cards.get(p.handle) || cards.set(p.handle, card(p)).get(p.handle)));
    tell(say(all.length === 1 ? 'all.found-one' : 'all.found', { n: all.length }));
  }
  function listed() {
    if (seen.has(chosen)) return;
    seen.add(chosen);
    count('view_item_list', shelf().map(p => counted(p, first(p))));
  }
  function drawFilters() {
    const box = $('#store-filters');
    box.replaceChildren(...[{ handle: '', title: say('all.every'), handles: [...pieces.keys()] }, ...collections].map(c => {
      const el = make('button', '', c.title);
      el.type = 'button';
      el.append(make('small', '', c.handles.length));
      el.addEventListener('click', () => { chosen = c.handle; press($$('button', box), b => b === el); drawGrid(); listed(); });
      press([el], () => c.handle === chosen);
      return el;
    }));
    box.hidden = collections.length < 2;
  }
  async function open() {
    if (!art) {
      const shut = $('#store-shut');
      $('#store-plain').hidden = shut.hidden = true;
      grid.hidden = failed = false;
      grid.setAttribute('aria-busy', 'true');
      grid.replaceChildren(...Array.from({ length: 8 }, () => part('.is-waiting')));
      tell(say('all.wait'));
    }
    try {
      let data, after = null, all = [];
      do {
        data = await ask(CATALOG, { after });
        all = all.concat(data.products.nodes);
        after = data.products.pageInfo.hasNextPage && data.products.pageInfo.endCursor;
      } while (after && all.length < 1000);
      if (!all.length) throw all;
      const at = [...known.keys()], order = p => (p.open ? 0 : 1e6) + (at.includes(p.handle) ? at.indexOf(p.handle) : 1e3);
      pieces = new Map(all.filter(p => p.variants.nodes.length).map(read).sort((a, b) => order(a) - order(b)).map(p => [p.handle, p]));
      collections = data.collections.nodes.filter(c => !/^(frontpage|home-gifts)$/.test(c.handle)).map(c => ({ ...c, handles: c.products.nodes.map(p => p.handle).filter(h => pieces.has(h)) })).filter(c => c.handles.length);
      window.storeRail?.((handlesOf('vespers') || []).map(h => pieces.get(h)), cdn);
      cards.clear();
      drawLists();
      drawFilters();
      drawGrid();
      names();
      watch([grid], {}, (el, on) => { if (on) listed(); });
    } catch {
      failed = true;
      if (art) return;
      grid.hidden = true;
      grid.replaceChildren();
      $('#store-shut').hidden = false;
    }
    grid.removeAttribute('aria-busy');
    route(true);
  }

  const vigil = { candle: true, forge: true }, asked = new Set(), lamps = new Map();
  let engine = null;
  function light() {
    engine ||= navigator.connection?.saveData ? Promise.resolve(null) : new Promise(got => {
      const script = make('script');
      script.src = '/store3d.js?v=1';
      script.onload = () => {
        const lit = window.scStore3D?.can() ? window.scStore3D : null;
        vigil.morning = !!lit?.vigil();
        got(lit);
      };
      script.onerror = () => got(null);
      document.head.append(script);
    });
    return engine;
  }
  function shine(one, name) {
    lamps.set(one, name);
    if (asked.has(name)) one.light(+vigil[name]);
    show();
  }
  function show() {
    rooms.forEach(room => {
      const { classList } = room.el, late = !!vigil[room.name] && lamps.has(room.engine), mine = asked.has(room.name);
      classList.toggle('is-chosen', mine);
      if (late === classList.contains('is-vigil')) return;
      classList.toggle('is-vigil', late);
      clearTimeout(room.turn);
      room.turn = setTimeout(() => { classList.toggle('is-late', late); dusk(); }, calm.matches ? 0 : mine ? 260 : 1500);
    });
    $$('.light').forEach(el => press($$('button', el), b => (b.value === 'vigil') === !!vigil[el.dataset.room]));
  }
  function lamp(name, box) {
    const el = part('.light');
    el.dataset.room = name;
    box.append(el);
    return el;
  }

  /* ---- The rooms ---- */
  function dusk() { root.dataset.act = $$('.is-under').some(el => el.id !== 'morning' || el.matches('.is-late')) ? 'night' : 'day'; }
  const wide = matchMedia('(min-aspect-ratio: 1/1)'), rooms = $$('.room').map(el => ({ el, name: el.dataset.room, view: $('.room-view', el), engine: null }));
  const side = () => (wide.matches ? 'l' : 'p');
  let map = null;
  function points() {
    $$('.thing, .flame').forEach(el => el.remove());
    rooms.forEach(room => {
      const { things, flames } = map[room.name][side()], put = (el, box) => { Object.keys(box).forEach(k => { el.style[k] = `${box[k] * 100}%`; }); room.view.append(el); };
      flames.filter(f => f.z > .1 || !things.some(t => f.x > t.x && f.x < t.x + t.w && f.y > t.y + t.h / 4)).forEach(f => put(make('i', 'flame'), { left: f.x, top: f.y, height: f.s }));
      things.forEach((t, i) => {
        const el = make('button', t.x + t.w / 2 > .6 ? 'thing is-far' : 'thing');
        el.type = 'button';
        Object.assign(el.dataset, { handle: t.handle, kind: known.get(t.handle)?.kind });
        el.style.setProperty('--i', i);
        el.append(make('span'));
        put(el, { left: t.x, top: t.y, width: t.w, height: t.h });
      });
    });
    names();
  }
  function names() {
    $$('.thing').forEach(el => {
      const piece = pieceOf(el.dataset.handle);
      el.hidden = !piece;
      if (piece) el.firstChild.textContent = piece.name + (piece.variants.length ? `, ${price(piece, first(piece))}` : '');
    });
  }
  async function wake(room) {
    const lit = await light();
    if (!lit || room.engine || !room.near) return;
    const canvas = make('canvas'), one = room.engine = lit.rooms(canvas, { room: room.name, view: side(), still: $('img', room.view) });
    canvas.setAttribute('aria-hidden', 'true');
    $('picture', room.view).after(canvas);
    one.onLost = () => rest(room);
    const ok = await one.ready();
    if (room.engine !== one) return;
    if (ok === false) { rest(room); return; }
    room.el.classList.add('is-alive');
    room.lamp = lamp(room.name, $('.room-list', room.el));
    shine(one, room.name);
    if (!asked.has(room.name)) one.hour(new Date().getHours() + new Date().getMinutes() / 60);
    if (root.matches('.store-open')) one.pause();
  }
  function rest(room) {
    const one = room.engine;
    if (!one) return;
    room.engine = null;
    clearTimeout(room.turn);
    room.el.classList.remove('is-alive', 'is-vigil', 'is-late');
    room.lamp?.remove();
    lamps.delete(one);
    one.destroy();
    $('canvas', room.view).remove();
  }
  const alive = () => rooms.map(r => r.engine).filter(one => lamps.has(one));
  function startRooms() {
    fetch('/media/store/rooms.json').then(r => r.json()).then(all => { map = all; points(); }).catch(() => {});
    const views = rooms.map(r => r.view);
    watch(views, { rootMargin: '10% 0px' }, (view, on) => {
      const room = rooms[views.indexOf(view)];
      clearTimeout(room.soon);
      room.near = on;
      if (on) room.soon = setTimeout(wake, 250, room);
    });
    watch(views, { threshold: .5 }, (view, on) => { if (on) view.classList.add('is-seen'); });
    [wide, calm].forEach(media => media.addEventListener('change', () => { if (map) points(); rooms.forEach(room => { rest(room); if (room.near) wake(room); }); }));
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') alive().forEach(one => one.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)); }, { passive: true });
    addEventListener('scroll', () => rooms.forEach(({ engine: one, view, near }) => { if (near && lamps.has(one)) { const r = view.getBoundingClientRect(); one.scroll((r.top + r.height / 2) / innerHeight - .5); } }), { passive: true });
  }
  let meant = '';
  const mean = e => {
    if (e.pointerType === 'touch' || e.type === 'focusin' && !root.matches('.by-keys')) return;
    const handle = e.type !== 'pointerout' && e.target.closest?.('.line, .thing')?.dataset.handle || '';
    if (handle === meant) return;
    meant = handle;
    $$('.thing').forEach(el => el.classList.toggle('is-meant', el.dataset.handle === handle));
    alive().forEach(one => one.glow?.(handle));
  };
  ['pointerover', 'pointerout', 'focusin'].forEach(type => document.addEventListener(type, mean, { passive: true }));
  const tabs = $$('.strip-rooms a[href^="#"]');
  watch(rooms.map(r => r.el), { rootMargin: '-3% 0px -96%' }, (el, on) => { el.classList.toggle('is-under', on); dusk(); });
  tabs.forEach(a => a.onclick = () => { root.classList.toggle('is-up', $(a.hash).getBoundingClientRect().top < 0); });
  watch(tabs.map(a => $(a.hash)), { rootMargin: '-45% 0px -54%' }, (el, on) => tabs.forEach(a => {
    const own = a.hash === `#${el.id}`;
    if (on || own) a[on && own ? 'setAttribute' : 'removeAttribute']('aria-current', true);
  }));

  /* ---- One piece in the hand ---- */
  const stage = $('.stage', sheet), still = $('.stage-still', sheet), photos = $('.stage-photos', sheet), buy = $('.buy-add', sheet), sides = $$('.stage-sides button', stage);
  let hold = null, held = null, canvas = $('.stage-canvas', stage); /* What is shown, its model. */
  function mode(name) {
    stage.dataset.mode = name;
    photos.hidden = name !== 'photos';
    $$('.stage-arrow', stage).forEach(a => { a.hidden = photos.hidden || photos.children.length < 2; });
    held?.[photos.hidden ? 'play' : 'pause']();
  }
  const modes = () => { $('.stage-modes', stage).hidden = !pieces.has(hold.piece.handle) || !(held || hold.piece.shot); };
  function showSize() {
    const { piece, variant, quantity } = hold, all = photographs(piece, variant), size = sizes(variant), base = `measure.${piece.kind}`;
    const inches = /^([\d.]+)x([\d.]+)$/.exec(sign(size[0] || '')), cm = n => String(Math.round(n * 25.4) / 10);
    $('.piece-price', sheet).textContent = $('.cost', buy).textContent = price(piece, variant, quantity);
    $('.piece-measure', sheet).textContent = words[[base, ...size.map(sign)].join('.')] || words[base] || (inches ? say('measure.any', { inches: `${inches[1]} × ${inches[2]}`, cm: `${cm(inches[1])} × ${cm(inches[2])}` }) : '');
    $('output', sheet).textContent = quantity;
    $('[data-step="-1"]', sheet).disabled = quantity < 2;
    $('.ask', buy).textContent = piece.open ? say('sheet.add') : '';
    buy.classList.remove('is-done');
    buy.disabled = !piece.open;
    held?.size(size[0]);
    if (photos.dataset.all === all.join()) return;
    photos.dataset.all = all.join();
    photos.replaceChildren(...all.map((url, i) => {
      const box = make('div'), img = make('img');
      Object.assign(img, { alt: say('sheet.photo', { name: piece.name, n: i + 1, all: all.length }), loading: 'lazy', sizes: '(min-width: 821px) 55vw, 90vw', srcset: [500, 900, 1400].map(w => `${cdn(url, w)} ${w}w`).join(', '), src: cdn(url, 900), onerror: () => box.remove() });
      box.append(img);
      return box;
    }));
    photos.scrollLeft = 0;
  }
  async function showModel(piece) {
    stage.classList.toggle('is-coming', !!piece.kind);
    const lit = piece.kind && await light(), here = () => hold?.piece === piece && !held;
    if (!here()) return;
    const one = lit && lit.thing(canvas, { handle: piece.handle, size: sizes(hold.variant)[0], room: piece.room }), ok = one && await one.ready();
    if (here()) stage.classList.remove('is-coming');
    if (!here() || !ok) { one?.destroy(); return; }
    held = one;
    one.onLost = () => {
      if (one !== held) return;
      dropModel();
      canvas.replaceWith(canvas = canvas.cloneNode());
      modes();
      mode(piece.shot ? stage.dataset.mode : 'photos');
    };
    canvas.inert = false;
    stage.classList.add('is-alive');
    const room = piece.room || 'candle';
    stage.lamp = lamp(room, $('.stage-foot', stage));
    shine(one, room);
    if (!asked.has(room) && room === 'morning' && vigil.morning) one.light(1);
    one.size(sizes(hold.variant)[0]);
    modes();
    mode(piece.shot || photos.scrollLeft ? stage.dataset.mode : 'piece');
  }
  function dropModel() {
    if (!held) return;
    lamps.delete(held);
    held.destroy();
    held = null;
    stage.lamp.remove();
    canvas.inert = true;
    stage.classList.remove('is-alive');
  }
  function showPiece(handle, again) {
    const live = pieces.has(handle), piece = pieceOf(handle), variant = piece.last || first(piece) || { picks: {} }, set = (find, on) => { $(find, sheet).hidden = !on; };
    dropModel();
    hold = { piece, variant, quantity: 1 };
    sheet.dataset.handle = handle;
    $('.piece-name', sheet).textContent = piece.name;
    $('.piece-about', sheet).textContent = piece.about;
    stage.style.setProperty('--room', piece.shot ? `url(${piece.shot})` : 'none');
    stage.classList.toggle('is-known', memory.get('storeTurned') === '1');
    press(sides, b => b.dataset.side === 'front');
    if (!again) {
      still.onerror = () => { still.removeAttribute('src'); piece.shot = ''; modes(); if (!held) mode('photos'); };
      if (piece.shot) still.src = piece.shot; else still.removeAttribute('src');
      $('.sheet-scroll', sheet).scrollTop = 0;
    }
    $('.piece-picks', sheet).replaceChildren(...picks(piece, variant, next => {
      hold.variant = next;
      if (live || !art) showSize();
      else art.preview(piece, sheet, next);
    }));
    const facts = $$(`[data-facts="${piece.kind}"]`, book).map(x => x.cloneNode(true)), read = !art && (failed || live && !facts.length && !piece.soon);
    $('.piece-facts', sheet).replaceChildren(...facts);
    set('.piece-made', facts.length || read);
    set('.piece-elsewhere', read);
    $('.piece-elsewhere a', sheet).href = `https://aca2dx-ts.myshopify.com/products/${encodeURIComponent(handle)}`;
    $('.piece-share span', sheet).textContent = '';
    const others = art ? [] : [...pieces.values()].filter(p => p.handle !== handle && p.open), near = others.filter(p => (piece.room ? p.room === piece.room : collections.some(c => c.handles.includes(p.handle) && c.handles.includes(handle))));
    const gift = others.filter(p => p.kind === 'gift-bag' && !near.includes(p)), some = [...near.slice(0, 4 - gift.length), ...gift];
    $('.piece-with', sheet).replaceChildren(...some.map(p => { const el = make('li'); el.append(tile(p, 220)); return el; }));
    set('.piece-with-title', some.length);
    set('.piece-many', piece.open);
    art?.detail(piece, sheet);
    set('.piece-price', piece.open || !live);
    set('.buy-fact', piece.open);
    $('.buy-fact', sheet).textContent = [words[`fact.${piece.kind}`], words['fact.arrives']].filter(Boolean).join(' ');
    set('.buy', live);
    modes();
    if (live) showSize();
    else { $('.piece-price', sheet).textContent = failed ? say('trouble.shop') : ''; $('.piece-measure', sheet).textContent = ''; }
    if (!live) art?.preview(piece, sheet, variant);
    mode(piece.shot ? 'piece' : 'photos');
    showModel(piece);
    if (live) count('view_item', [counted(piece, variant)]);
  }
  const title = $('.piece-with-title', sheet);
  function clear() {
    const { style } = title;
    style.marginTop = '';
    const more = buy.parentNode.offsetTop - title.offsetTop;
    if (more > 0 && more < title.nextElementSibling.offsetHeight + 40) style.marginTop = `${more + 48}px`;
  }
  new ResizeObserver(() => requestAnimationFrame(clear)).observe($('.sheet-words', sheet));
  buy.addEventListener('click', () => { place(hold.piece, hold.variant, hold.quantity, buy); done(buy); });
  counter(sheet, by => { hold.quantity = within(hold.quantity + by, 1, 20); showSize(); });
  function turned(name) {
    memory.set('storeTurned', '1');
    stage.classList.add('is-known');
    press(sides, b => b.dataset.side === name);
  }
  stage.addEventListener('click', e => {
    const el = e.target.closest('button'), way = el?.dataset.side;
    if (el?.closest('.stage-modes')) mode(photos.hidden ? 'photos' : 'piece');
    if (way) { held?.side(way); turned(way); }
    if (el?.matches('.stage-arrow')) photos.scrollBy({ left: (el.matches('.is-next') ? 1 : -1) * photos.clientWidth, behavior: calm.matches ? 'instant' : 'smooth' });
  });
  const fingers = new Map(), onModel = e => held && e.target === canvas, closer = by => held.zoom(held.near = within((held.near || 1) * by, .75, 2.6));
  let spread = 0;
  stage.addEventListener('pointerdown', e => {
    if (!onModel(e)) return;
    fingers.set(e.pointerId, e);
    e.target.setPointerCapture(e.pointerId);
    spread = 0;
  });
  stage.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was || !held) return;
    fingers.set(e.pointerId, e);
    if (fingers.size > 1) {
      const [a, b] = [...fingers.values()], apart = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (spread) closer(apart / spread);
      spread = apart;
    } else held.turn((e.clientX - was.clientX) * .009, (e.clientY - was.clientY) * .006);
    turned();
  });
  ['pointerup', 'pointercancel'].forEach(type => stage.addEventListener(type, e => { fingers.delete(e.pointerId); spread = 0; }));
  stage.addEventListener('dblclick', e => { if (onModel(e)) closer(held.near > 1.2 ? 1 / held.near : 1.8); });
  stage.addEventListener('keydown', e => {
    const by = { ArrowLeft: [-.26, 0], ArrowRight: [.26, 0], ArrowUp: [0, -.14], ArrowDown: [0, .14] }[e.key];
    if (!by || !onModel(e)) return;
    e.preventDefault();
    held.turn(...by);
    turned();
  });
  $('.piece-share button', sheet).addEventListener('click', async () => {
    const url = art ? art.share() : `https://marsharbel.com/store#${sheet.dataset.handle}`, native = !!navigator.share;
    try {
      if (native) await navigator.share({ title: hold.piece.name, url }); else await navigator.clipboard.writeText(url);
      if (!native) $('.piece-share span', sheet).textContent = say('sheet.shared');
      window.MarGrowth?.event('share', native ? 'native' : 'copy');
    } catch {}
  });

  /* ---- The address decides what is open ---- */
  let opener = null;
  const now = () => (bag.open ? 'bag' : sheet.open ? sheet.dataset.handle : '');
  function go(name) {
    if (name === now()) return;
    if (!now()) opener = document.activeElement;
    if (!name) { if (history.state?.store) history.back(); else plain(); return; }
    if (sheet.open && name !== 'bag') history.replaceState(history.state, '', `#${name}`); else history.pushState({ store: (history.state?.store || 0) + 1 }, '', `#${name}`);
    route();
  }
  function plain() { history.replaceState(null, '', location.pathname + location.search); route(); }
  function route(fresh) {
    let name = '';
    try { name = decodeURIComponent(location.hash.slice(1)); } catch {}
    if ((art || name !== 'bag') && !pieceOf(name)) name = '';
    if (name === now()) { if (fresh && sheet.open) showPiece(name, true); return; }
    const next = name === 'bag' ? bag : name ? sheet : null;
    art?.change(name);
    note('');
    [sheet, bag].forEach(d => { if (d.open && d !== next) shut(d, !next); });
    if (!next) return;
    next.classList.remove('is-leaving');
    if (!next.open) next.showModal();
    root.classList.add('store-open');
    alive().forEach(one => one.pause());
    if (next === sheet) showPiece(name);
    else {
      $$('.bag-out', list).forEach(x => x.remove());
      draw();
      count('view_cart', [...want.values()]);
    }
    $('h2', next).focus({ preventScroll: true });
  }
  function shut(dialog, last) {
    const end = () => {
      if (!dialog.matches('.is-leaving')) return;
      dialog.classList.remove('is-leaving');
      dialog.close();
      if (dialog === sheet) { dropModel(); hold = null; }
      if (last) (opener?.isConnected && opener !== document.body ? opener : tote()).focus({ preventScroll: true });
    };
    dialog.classList.add('is-leaving');
    if (last) { root.classList.remove('store-open'); alive().forEach(one => one.play()); }
    if (calm.matches || !last) end(); else setTimeout(end, 200);
  }
  ['popstate', 'hashchange'].forEach(type => addEventListener(type, () => route()));
  [sheet, bag].forEach(dialog => {
    dialog.addEventListener('cancel', e => { e.preventDefault(); go(''); });
    dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('.sheet-close')) go(''); });
  });
  document.addEventListener('click', e => {
    const name = e.target.closest('a[href^="#"]')?.hash.slice(1) || e.target.closest('.thing')?.dataset.handle || e.target.closest('[data-tote]') && 'bag', wish = e.target.closest('.light button');
    if (wish) {
      const { room } = wish.parentElement.dataset;
      vigil[room] = wish.value === 'vigil';
      asked.add(room);
      lamps.forEach((name, one) => { if (name === room) one.light(+vigil[room]); });
      show();
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || name !== 'bag' && !pieceOf(name)) return;
    e.preventDefault();
    go(name);
  });
  $('.bag-browse', bag).addEventListener('click', () => {
    const back = history.state?.store, there = () => { plain(); setTimeout(() => $('#everything').scrollIntoView(), 220); };
    if (back) { addEventListener('popstate', there, { once: true }); history.go(-back); } else there();
  });
  checkout.addEventListener('click', async e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (checkout.matches('.is-done')) return;
    checkout.classList.add('is-done');
    if (await sync() && want.size && /^https:\/\//.test(cart?.checkoutUrl)) {
      count('begin_checkout', [...want.values()]);
      memory.set(GONE, cart.id);
      window.location.href = cart.checkoutUrl;
    } else checkout.classList.remove('is-done');
  });

  addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) root.classList.add('by-keys'); }, true);
  addEventListener('pointerdown', () => root.classList.remove('by-keys'), true);

  // Art is a catalogue only, even if a matching Shopify product has stock.
  if (art) {
    art.connect(known, go);
    route();
    return;
  }
  $('#store-again')?.addEventListener('click', open);
  addEventListener('online', () => { if (waits) sync(); if (failed) open(); });
  addEventListener('pageshow', e => { if (e.persisted) { checkout.classList.remove('is-done'); cart = null; sync(); } });
  addEventListener('storage', e => { if (e.key === MEMO) { recall(); cart = null; draw(); } });
  recall();
  draw();
  if (memory.get(KEY) || want.size) sync();
  route();
  open();
  if (document.readyState === 'complete') startRooms(); else addEventListener('load', startRooms);
})();
