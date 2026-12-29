(() => {
  const STOREFRONT_ENDPOINT = 'https://aca2dx-ts.myshopify.com/api/2026-10/graphql.json';
  const STOREFRONT_PUBLIC_TOKEN = 'eeee526a4052a1baf451124feaf56b51';
  const $ = (find, inside = document) => inside.querySelector(find);
  const $$ = (find, inside = document) => [...inside.querySelectorAll(find)];
  const grid = $('#store-grid'), art = window.artStore, shop = new URL(STOREFRONT_ENDPOINT).origin;
  if (!(grid || art) || !window.HTMLDialogElement) return;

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
  const sizes = v => Object.values(v.picks);
  const label = (piece, variant) => [piece.name, ...sizes(variant)].join(', ');
  const cdn = (url, width) => (/^https:\/\/cdn\.shopify\.com\//.test(url) ? `${url}${url.includes('?') ? '&' : '?'}width=${width}` : '');
  window.storeColors = (piece, color) => {
    const tone = color.toLowerCase().replaceAll(' ', '_');
    const tag = `-${tone.includes('_') ? tone : 'tone_' + tone}-`;
    return piece.pictures.filter(url => url.includes(tag));
  };
  function photographs(piece, variant) {
    if (variant.picks.Color) return window.storeColors(piece, variant.picks.Color);
    const mine = sizes(variant).map(sign), others = piece.variants.flatMap(v => sizes(v).map(sign)).filter(s => !mine.includes(s));
    const order = url => (/handle-on-left/.test(url) ? 0 : /-(wo)?man-/.test(url) ? 2 : 1), fit = piece.pictures.filter(url => !others.some(s => url.includes(`-${s}-`)));
    return [...(fit.length ? fit : piece.pictures)].sort((a, b) => order(a) - order(b));
  }
  function picture(piece, variant, width) {
    const frame = make('span', 'frame'), img = make('img'), left = variant ? photographs(piece, variant) : [...piece.pictures];
    const photo = () => {
      const url = left.shift();
      frame.classList.add('is-photo');
      if (!url) return img.replaceWith(make('small', '', words['photo.none']));
      img.srcset = [1, 2, 3].map(n => `${cdn(url, width * n)} ${n}x`).join(', ');
      img.src = cdn(url, width * 2);
    };
    Object.assign(img, { alt: '', loading: 'lazy', decoding: 'async', onerror: photo });
    frame.append(img);
    if (piece.shot) img.src = piece.shot; else photo();
    return frame;
  }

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
  const previews = new Set(grid?.dataset.previews?.split(' '));
  const preview = handle => previews.has(handle) || /^ms-(art|candle)-/.test(handle);
  const CATALOG = `query StoreCatalog($after: String) {
    collections(first: 30) { nodes { handle title products(first: 100) { nodes { handle } } } }
    products(first: 100, after: $after, query: "-tag:marsharbel-art") {
      pageInfo { hasNextPage endCursor }
      nodes { handle title onlineStoreUrl availableForSale images(first: 40) { nodes { url } } variants(first: 100) { nodes { id sku availableForSale price { amount currencyCode } selectedOptions { name value } } } }
    }
  }`;
  const codes = new Map(), identified = v => !!v.id && codes.get(v.sku) === v.id;
  const option = v => ({
    id: v.id, sku: v.sku, open: v.availableForSale === true && identified(v), price: +v.price.amount, currency: v.price.currencyCode,
    picks: Object.fromEntries(v.selectedOptions.filter(o => o.value !== 'Default Title').map(o => [o.name, o.value]))
  });
  function read(product) {
    const soon = /coming soon/i.test(product.title) || product.handle.endsWith('-coming-soon');
    const variants = product.variants.nodes.map(option), names = Object.keys(variants[0].picks);
    variants.sort((a, b) => names.reduce((so, name) => so || natural(a.picks[name], b.picks[name]), 0));
    return {
      about: '', ...known.get(product.handle), handle: product.handle, url: product.onlineStoreUrl, name: tidy(product.title), soon, variants,
      options: names.map(name => ({ name, values: [...new Set(variants.map(v => v.picks[name]))].sort(natural) })),
      open: !soon && product.availableForSale === true && variants.some(v => v.open), pictures: product.images.nodes.map(i => i.url).filter(url => cdn(url, 1))
    };
  }
  const first = piece => piece.variants.find(v => v.open && sizes(v)[0] === piece.shows) || piece.variants.find(v => v.open) || piece.variants[0];
  const closed = piece => say(piece.soon ? 'list.soon' : 'list.out');
  const price = (piece, variant, n = 1) => (piece.open && variant.open ? money(variant.price * n, variant.currency) : piece.open && !variant.id && grid ? grid.dataset.missing : closed(piece));

  const count = window.storeCount || (() => {});
  const counted = (piece, variant, quantity = 1) => ({ name: piece.name, price: variant.price, currency: variant.currency, quantity });

  const KEY = 'cartId', MEMO = 'storeTote', GONE = 'storeCheckout';
  const FIELDS = 'id checkoutUrl cost { subtotalAmount { amount currencyCode } } lines(first: 250) { pageInfo { hasNextPage } nodes { id quantity merchandise { ... on ProductVariant { id sku availableForSale price { amount currencyCode } selectedOptions { name value } product { handle title } } } } }';
  const change = (name, list, type) => `mutation($cartId: ID!, $${list}: [${type}!]!) { change: ${name}(cartId: $cartId, ${list}: $${list}) { cart { ${FIELDS} } userErrors { message } } }`;
  const want = new Map(), rows = () => [...want.values()], bare = id => id?.split('?')[0];
  let cart = null, sure = 0, waits = false, working = null, remote = 0, attempt = 0, strange = false, agreed;
  const choice = v => sizes(v).join(', '), full = i => [i.name, i.size].filter(Boolean).join(', ');

  /* Only what the visitor has seen can be bought: `agreed`. A line that he changes himself is agreed, that line alone; any other change locks the checkout until he has looked. Both are one record in the memory. */
  const cents = n => Math.round(n * 100), adds = rows => rows.reduce((n, i) => n + cents(i.price) * i.quantity, 0);
  const sound = c => [c.cost?.subtotalAmount, ...c.lines.nodes.map(l => l.merchandise.price)].every(m => /^\d{1,9}(\.\d\d?0*)?$/.test(m?.amount));
  const named = i => JSON.stringify(Object.entries(i.picks).sort()), values = i => (i.picks ? choice(i) : i.size || '').split(', ').sort().join();
  const fits = (a, b) => (a.picks && b.picks ? named(a) === named(b) : values(a) === values(b)); // Old totes know only the values.
  const alike = (a, b) => !!a && !!b && fits(a, b) && ['handle', 'price', 'currency', 'quantity'].every(k => a[k] === b[k]);
  const face = () => JSON.stringify(rows().map(i => [i.id, i.name, i.size, i.price, i.currency, i.quantity]).sort());
  const dearer = () => agreed.total < 0 || !waits && !!cart && cents(sum().amount) > agreed.total;
  function news() { // What differs from it, in words. Nothing, when he may go on.
    const all = rows(), old = agreed.rows, told = [];
    old.forEach((i, id) => {
      const n = want.get(id)?.quantity || 0;
      if (n < i.quantity && (n || !all.some(x => x.handle === i.handle && !old.has(x.id)))) told.push(say(n ? 'trouble.fewer' : 'trouble.gone', { name: full(i), n }));
    });
    const other = strange || dearer() || all.length !== old.size || all.some(i => !alike(i, old.get(i.id)));
    return (all.length && other ? [...told, grid?.dataset.review] : told).join(' ').trim();
  }
  function agree(all = rows(), total = cents(sum().amount)) {
    agreed = { rows: new Map(all.map(i => [i.id, { ...i }])), total };
    strange = false;
  }
  function own(id, act, fine = !want.has(id) || alike(want.get(id), agreed.rows.get(id))) { // The visitor changes one line himself. Had it changed without him, he still has to look.
    const more = dearer();
    act();
    if (!want.has(id)) agreed.rows.delete(id); else if (fine) agreed.rows.set(id, { ...want.get(id) });
    agreed.total = more ? -1 : adds([...agreed.rows.values()]); // A higher sum stays to be looked at.
    halt();
    waits = true;
    remember();
    draw();
    sync();
  }
  function recall() {
    let kept = [], last;
    try { kept = JSON.parse(memory.get(MEMO)) || []; last = kept.find(i => i?.agreed !== undefined); } catch {}
    const right = all => [].concat(all).filter(i => i?.id && i.name && i.currency && i.price >= 0 && i.quantity > 0 && i.quantity % 1 === 0);
    want.clear();
    right(kept).forEach(i => want.set(i.id, i));
    waits = last ? !!last.waits : memory.get('storeToteWaits') === '1';
    const seen = right(last ? last.agreed : kept); // An old tote holds what he chose.
    agree(seen, last ? +last.total || 0 : adds(seen));
  }
  function remember() {
    memory.set(MEMO, (waits || want.size || agreed.rows.size) && JSON.stringify([...rows(), { agreed: [...agreed.rows.values()], total: agreed.total, waits }]));
  }
  function sum() {
    const all = rows();
    return !waits && cart?.cost.subtotalAmount || { amount: adds(all) / 100, currencyCode: all[0]?.currency };
  }
  function adopt() { // The tote shows what the shop holds. The same, or for less, is agreed.
    const checked = new Map();
    for (const { quantity, merchandise: m } of cart.lines.nodes) {
      const v = option(m), { id, price, currency, picks } = v, i = want.get(id), handle = m.product.handle, same = !!i && i.handle === handle && fits(i, v);
      checked.set(id, {
        id, handle, price, currency, picks, size: same ? i.size : choice(v), name: tidy(m.product.title), sku: i?.sku || agreed.rows.get(id)?.sku || (identified(m) ? m.sku : null),
        picture: same ? i.picture : null, quantity: quantity + (checked.get(id)?.quantity || 0)
      });
    }
    want.clear();
    checked.forEach((i, id) => { if (i.quantity) want.set(id, i); });
    if (!waits && !news()) agree();
  }
  async function follow(version, review) {
    for (let step = 0; step < 12; step++) {
      const id = memory.get(KEY) || cart?.id;
      if (id && (!cart || Date.now() - sure > 6e5)) {
        const reply = (await ask(`query StoreCart($id: ID!) { cart(id: $id) { ${FIELDS} } }`, { id })).cart;
        if (version !== remote) return false;
        if (reply && (reply.id !== id || !sound(reply))) throw new Error('cart');
        cart = reply;
        sure = Date.now();
        if (cart && !waits) {
          adopt();
          if (cart.lines.nodes.every(l => l.quantity) || cart.lines.pageInfo?.hasNextPage !== false) return true;
        }
        if (!cart) {
          if (review && step) throw new Error('cart');
          memory.set(KEY);
          if (bare(memory.get(GONE)) === bare(id)) { want.clear(); agree(); memory.set(GONE); }
        }
      }
      const cartId = cart?.id, nodes = cart?.lines.nodes || [], items = rows(), there = new Map(nodes.map(l => [l.merchandise.id, l]));
      const fresh = items.filter(i => !there.has(i.id)).map(i => ({ merchandiseId: i.id, quantity: i.quantity }));
      const other = items.filter(i => there.has(i.id) && there.get(i.id).quantity !== i.quantity).map(i => ({ id: there.get(i.id).id, merchandiseId: i.id, quantity: i.quantity }));
      const lineIds = nodes.filter(l => !want.has(l.merchandise.id) || there.get(l.merchandise.id) !== l).map(l => l.id);
      if (!fresh.length && !other.length && !lineIds.length) {
        waits = false;
        if (cart) adopt();
        return !review || !!sure;
      }
      sure = 0;
      const answer = (await ask(...!cart ? [`mutation($input: CartInput) { change: cartCreate(input: $input) { cart { ${FIELDS} } userErrors { message } } }`, { input: { lines: fresh } }]
        : fresh.length ? [change('cartLinesAdd', 'lines', 'CartLineInput'), { cartId, lines: fresh }]
          : other.length ? [change('cartLinesUpdate', 'lines', 'CartLineUpdateInput'), { cartId, lines: other }]
            : [change('cartLinesRemove', 'lineIds', 'ID'), { cartId, lineIds }])).change;
      if (version !== remote) return false;
      const lost = items.filter(i => answer.userErrors.some(e => e.message.includes(i.id)));
      lost.forEach(i => want.delete(i.id));
      if (answer.cart) {
        if (!sound(answer.cart)) throw new Error('cart');
        cart = answer.cart;
        sure = review ? 0 : Date.now();
        memory.set(KEY, cart.id);
        if (!cartId || bare(cartId) === bare(cart.id)) (fresh.length ? fresh : other).forEach(({ merchandiseId, quantity }) => {
          const mine = want.get(merchandiseId), n = cart.lines.nodes.filter(l => l.merchandise.id === merchandiseId).reduce((sum, l) => sum + l.quantity, 0);
          if (n >= quantity || mine?.quantity !== quantity) return;
          if (n) mine.quantity = n; else want.delete(merchandiseId);
        });
      } else if (!lost.length) { if (!cart || step > 4) throw new Error('cart'); cart = null; memory.set(KEY); }
    }
    throw new Error('cart');
  }
  function sync(review = false) {
    const version = remote;
    working ||= follow(version, review).catch(() => { cart = null; trouble(say('trouble.tote'), sync); return false; }).then(ok => {
      working = null;
      if (version !== remote) return false;
      remember();
      draw();
      return ok;
    });
    return working;
  }
  const halt = () => { attempt++; checkout.classList.remove('is-done'); };
  function place(piece, variant, quantity, from) {
    if (!piece.open || !variant.open || !variant.id) return;
    const { id, sku, picks } = variant, i = want.get(id);
    trouble('');
    window.storeGlide?.(from, sheet.open ? sheet : document.body, sheet.open ? $('.buy-tote') : tote(), calm.matches);
    note(say('tote.in', { name: label(piece, variant) }));
    count('add_to_cart', [counted(piece, variant, quantity)]);
    own(id, () => want.set(id, { ...counted(piece, variant), id, sku: i?.sku || sku, handle: piece.handle, picks, size: choice(variant), picture: photographs(piece, variant)[0], quantity: Math.min(99, quantity + (i?.quantity || 0)) }));
  }

  const bag = $('#store-bag'), sheet = $('#store-piece'), list = $('.bag-lines', bag), checkout = $('.bag-checkout', bag);
  function draw() {
    const all = rows(), n = all.reduce((sum, i) => sum + i.quantity, 0);
    $$('[data-tote]').forEach(el => {
      el.dataset.fill = Math.min(2, Math.ceil(n / 2));
      el.setAttribute('aria-label', say(n > 1 ? 'tote.many' : n ? 'tote.one' : 'tote.none', { n }));
      $('.tote-count', el).textContent = n > 99 ? '99+' : n || '';
    });
    dispatchEvent(new CustomEvent('store-tote', { detail: n }));
    lookFirst();
    if (!bag.open) return;
    const shown = new Map($$('.bag-line', list).map(el => [el.dataset.id, el]));
    all.forEach(i => {
      let el = shown.get(i.id);
      if (el && el.dataset.choice !== looks(i)) { // Keeps the focus.
        const at = $$('button', el).indexOf(document.activeElement), fresh = row(i);
        el.replaceWith(fresh);
        el = fresh;
        if (at >= 0) $$('button', el)[at].focus();
      }
      el ||= row(i);
      shown.delete(i.id);
      const output = $('output', el);
      if (output.textContent !== String(i.quantity)) output.textContent = i.quantity;
      $('[data-step="-1"]', el).disabled = i.quantity < 2;
      $('[data-step="1"]', el).disabled = i.quantity > 98;
      $('.bag-price', el).textContent = money(i.price * i.quantity, i.currency);
      if (!el.isConnected) list.append(el);
    });
    shown.forEach(el => el.remove());
    $('.bag-empty', bag).hidden = !!n;
    $('.bag-made', bag).hidden = $('.bag-foot', bag).hidden = !n;
    if (!n) return;
    const total = sum();
    $('.bag-sum strong', bag).textContent = money(+total.amount, total.currencyCode);
  }
  function counter(box, change) {
    $('.count', box).addEventListener('click', e => { const by = Number(e.target.closest('button')?.dataset.step); if (by) change(by); });
  }
  const known_ = i => pieces.get(i.handle)?.variants.find(v => v.id === i.id && fits(i, v));
  const looks = i => JSON.stringify([i.handle, i.name, i.size, !!known_(i)]);
  function row(i) {
    const el = part('.bag-line'), piece = pieces.get(i.handle), match = known_(i);
    el.dataset.id = i.id;
    el.dataset.choice = looks(i);
    $('.frame', el).replaceWith(picture(match ? piece : { pictures: [i.picture] }, match, 76));
    $('.bag-name', el).append(i.name, make('small', '', i.size));
    $$('.of', el).forEach(of => { of.textContent = full(i); });
    counter(el, by => { const it = want.get(i.id); if (it) own(i.id, () => { it.quantity = within(it.quantity + by, 1, 99); }); });
    $('.quiet', el).addEventListener('click', () => takeOut(i.id, el));
    return el;
  }
  function lookFirst() { // Until the visitor has seen what changed and said so, nothing goes to the checkout.
    const text = news(), box = $('.bag-trouble', bag), old = $('.is-review', box), shown = text + !want.size;
    checkout.setAttribute('aria-disabled', String(!!text && !!want.size));
    if (old?.dataset.shown === shown) return; // Not said twice; the focus stays.
    const held = old?.contains(document.activeElement);
    old?.remove();
    if (!text) return held && checkout.focus();
    const el = saying(text, () => { if (pressed && pressed !== mark()) return draw(); agree(); remember(); draw(); checkout.focus(); });
    el.classList.add('is-review');
    el.dataset.shown = shown;
    if (want.size) $('button', el).textContent = say('tote.reviewed'); else $('button', el).remove();
    box.replaceChildren(el);
    if (held) ($('button', el) || $('h2', bag)).focus();
    if (bag.open) return;
    note(text);
    if (!want.size) { agree(); remember(); }
  }
  const mark = () => face() + cents(sum().amount) + sum().currencyCode; // What was in sight when a finger or a key went down.
  let pressed = '', lifted = 0;
  function takeOut(id, el) {
    const all = [...want], at = all.findIndex(([key]) => key === id), i = want.get(id), fine = !dearer() && alike(i, agreed.rows.get(id)), out = part('.bag-out'), text = say('tote.removed', i);
    $('span', out).textContent = text;
    $('button', out).addEventListener('click', () => {
      if (want.has(id)) { out.remove(); return draw(); } // Another window brought it back.
      const back = row(i);
      out.replaceWith(back);
      $('.quiet', back).focus();
      own(id, () => {
        const rest = [...want];
        rest.splice(at, 0, [id, i]);
        want.clear();
        rest.forEach(([key, x]) => want.set(key, x));
      }, fine);
    });
    $$('.bag-out', list).forEach(x => x.remove());
    el.replaceWith(out);
    $('button', out).focus();
    tell(text);
    count('remove_from_cart', [i]);
    own(id, () => want.delete(id));
  }

  function tell(text, el = $('dialog[open] .sr[role="status"]') || $('#store-found')) {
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

  let groups = 0;
  function picks(piece, now, then, tile) {
    const all = [];
    function choice(input) {
      const picks = { ...now.picks, [input.dataset.option]: input.value };
      return piece.variants.find(v => Object.keys(picks).every(k => v.picks[k] === picks[k])) || { picks };
    }
    function show() {
      for (const i of all) {
        i.checked = now.picks[i.dataset.option] === i.value;
        i.ariaDescription = grid && piece.open && !choice(i).open ? grid.dataset.missing : null;
      }
    }
    function select(next) { now = next; show(); then(now); }
    if (tile) piece.select = select;
    const sets = piece.options.map(({ name, values }) => {
      const set = make('fieldset', 'pick'), group = `pick-${++groups}`;
      set.append(make('legend', '', name), ...values.map(value => {
        const el = make('label'), input = make('input');
        Object.assign(input, { type: 'radio', name: group, value, disabled: !piece.soon && !(!piece.open && name === 'Color' && window.storeColors(piece, value).length) && !piece.variants.some(v => v.open && v.picks[name] === value) });
        input.dataset.option = name;
        input.onchange = () => {
          select(piece.last = choice(input));
          if (!tile) piece.select?.(now);
          if (piece.line) drawLine(piece.line, piece);
        };
        all.push(input);
        el.append(input, make('span', '', value));
        return el;
      }));
      return set;
    });
    show();
    return sets;
  }

  function offer(button, piece, variant, quantity) {
    button.disabled = !(piece.open && variant.open);
    button.classList.remove('is-done');
    $('.ask', button).hidden = button.disabled;
    const cost = $('.cost', button);
    cost.setAttribute('aria-live', 'polite');
    cost.textContent = price(piece, variant, quantity);
    return cost.textContent;
  }

  function drawLine(el, piece) {
    piece.line = el;
    const v = piece.last || first(piece), add = $('.line-add', el), look = $('.line-look', el), cost = $('.line-price', el);
    el.dataset.handle = piece.handle;
    $('.line-name', el).textContent = piece.name;
    look.href = `#${piece.handle}`;
    look.removeAttribute('rel');
    cost.replaceChildren(piece.open ? price(piece, v) : make('small', '', closed(piece)));
    if (piece.open && piece.options.length) cost.append(make('small', '', choice(v)));
    $('.sr', add).textContent = ` ${label(piece, v)}`;
    add.classList.remove('is-done');
    add.disabled = !(piece.open && v.open);
    el.classList.toggle('is-open', !add.disabled);
    add.onclick = () => place(piece, v, 1, add);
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
    $('.frame', a).replaceWith(picture(piece, piece.last || first(piece), width));
    $('.card-name', a).textContent = piece.name.replace(/ (?=\w{1,2}\b)/g, '\u00a0');
    if (piece.shot) window.storeHover?.(a, piece.shot);
    return a;
  }
  function card(piece) {
    const el = part('.card'), look = tile(piece, 300), add = $('.card-add', el);
    let v = piece.last || first(piece);
    el.prepend(look);
    if (!piece.open) { look.firstChild.append(make('b', '', closed(piece))); add.remove(); return el; }
    const show = () => { offer(add, piece, v); $('.sr', add).textContent = `, ${label(piece, v)}`; };
    $('.picks', el).append(...picks(piece, v, next => { v = next; show(); if (!piece.shot) look.firstChild.replaceWith(picture(piece, v, 300)); }, true));
    add.onclick = () => place(piece, v, 1, add);
    show();
    return el;
  }
  const cards = new Map();
  function shelf() {
    const inside = handlesOf(chosen);
    return [...pieces.values()].filter(p => !inside || inside.includes(p.handle));
  }
  function drawGrid() {
    const all = shelf();
    grid.replaceChildren(...all.map(p => cards.get(p.handle) || cards.set(p.handle, card(p)).get(p.handle)));
    tell(say(all.length === 1 ? 'all.found-one' : 'all.found', { n: all.length }), $('#store-found'));
  }
  const listed = () => window.storeList?.(chosen, () => shelf().map(p => counted(p, first(p))));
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
  let loading;
  const open = () => loading ||= catalog().finally(() => { loading = null; });
  async function catalog() {
    const shut = $('#store-shut');
    $('#store-plain').hidden = shut.hidden = true;
    grid.hidden = failed = false;
    grid.setAttribute('aria-busy', 'true');
    grid.replaceChildren(...Array.from({ length: 8 }, () => part('.is-waiting')));
    tell(say('all.wait'), $('#store-found'));
    try {
      let data, after = null, all = [];
      do {
        data = await ask(CATALOG, { after });
        all = all.concat(data.products.nodes);
        after = data.products.pageInfo.hasNextPage && data.products.pageInfo.endCursor;
      } while (after && all.length < 1000);
      if (!all.length) throw all;
      codes.clear();
      for (const p of all) for (const { id, sku } of p.variants.nodes) {
        if (sku?.trim()) codes.set(sku, codes.has(sku) ? null : id);
      }
      const before = pieces, at = [...known.keys()], order = p => (p.open ? 0 : 1e6) + (at.includes(p.handle) ? at.indexOf(p.handle) : 1e3);
      pieces = new Map(all.filter(p => p.variants.nodes.length && !preview(p.handle)).map(read).sort((a, b) => order(a) - order(b)).map(p => [p.handle, p]));
      before.forEach((old, handle) => { // What was chosen stays chosen, also when it has sold out since.
        const piece = pieces.get(handle), { picks } = old.last || first(old);
        if (piece) piece.last = piece.variants.find(v => Object.keys({ ...picks, ...v.picks }).every(k => v.picks[k] === picks[k])) || { picks };
      });
      collections = data.collections.nodes.filter(c => !/^(frontpage|home-gifts)$/.test(c.handle)).map(c => ({ ...c, handles: c.products.nodes.map(p => p.handle).filter(h => pieces.has(h)) })).filter(c => c.handles.length);
      window.storeRail?.((handlesOf('vespers') || []).map(h => pieces.get(h)), cdn);
      cards.clear();
      drawLists();
      drawFilters();
      drawGrid();
      names();
      draw(); // The lines of the tote get their photographs.
      watch([grid], {}, (el, on) => { if (on) listed(); });
    } catch {
      failed = true;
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
      script.src = '/store3d.js?v=4';
      script.onload = () => {
        const lit = window.scStore3D?.can() ? window.scStore3D : null;
        lit?.gestures(stage, () => held, turned, rooms, lamps);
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
    window.scStore3D.lightRooms?.(rooms, { vigil, lamps, asked, calm, dusk });
    $$('.light').forEach(el => press($$('button', el), b => (b.value === 'vigil') === !!vigil[el.dataset.room]));
  }
  function lamp(name, box) {
    const el = part('.light');
    el.dataset.room = name;
    box.append(el);
    return el;
  }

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
  tabs.concat($$('.collection-links a')).forEach(a => a.onclick = () => { root.classList.toggle('is-up', $(a.hash).getBoundingClientRect().top < 0); });
  watch($$('.store > section'), { rootMargin: '-45% 0px -54%' }, (el, on) => {
    if (!on) return;
    const id = el.dataset.tab || el.id;
    tabs.forEach(a => a[a.hash === '#' + id ? 'setAttribute' : 'removeAttribute']('aria-current', true));
  });

  const stage = $('.stage', sheet), still = $('.stage-still', sheet), photos = $('.stage-photos', sheet), buy = $('.buy-add', sheet), sides = $$('.stage-sides button', stage);
  let hold = null, held = null, canvas = $('.stage-canvas', stage);
  function arrows() {
    if (art) return;
    if (!photos.childElementCount) photos.append(make('div', 'no-photo', grid.dataset.photo));
    for (const a of $$('.stage-arrow', stage)) a.hidden = photos.hidden || photos.childElementCount < 2;
  }
  function mode(name) {
    stage.dataset.mode = name;
    photos.hidden = name !== 'photos';
    arrows();
    held?.[photos.hidden ? 'play' : 'pause']();
  }
  const modes = () => { $('.stage-modes', stage).hidden = !pieces.has(hold.piece.handle) || !(held || hold.piece.shot); };
  function showSize() {
    const { piece, variant, quantity, read } = hold, all = photographs(piece, variant), size = sizes(variant), base = `measure.${piece.kind}`;
    const inches = /^([\d.]+)x([\d.]+)$/.exec(sign(size[0] || '')), cm = n => String(Math.round(n * 25.4) / 10);
    $('.piece-price', sheet).textContent = offer(buy, piece, variant, quantity);
    $('.piece-measure', sheet).textContent = words[[base, ...size.map(sign)].join('.')] || words[base] || (inches ? say('measure.any', { inches: `${inches[1]} × ${inches[2]}`, cm: `${cm(inches[1])} × ${cm(inches[2])}` }) : '');
    $('output', sheet).textContent = quantity;
    $('.buy-fact', sheet).textContent = variant.picks.Color ? quantity + ' × ' + size.join(' · ') : [words[`fact.${piece.kind}`], words['fact.arrives']].filter(Boolean).join(' ');
    $('[data-step="-1"]', sheet).disabled = quantity < 2;
    for (const el of $$('.piece-many,.piece-ships,.buy-fact', sheet)) el.hidden = buy.disabled;
    const id = variant.id?.match(/^gid:\/\/shopify\/ProductVariant\/(\d+)$/);
    window.storeDetailLink?.(sheet, read && id && !buy.disabled && read + '?variant=' + id[1]);
    held?.size(size[0]);
    if (photos.dataset.all === all.join()) return;
    photos.dataset.all = all.join();
    photos.replaceChildren(...all.map((url, i) => {
      const box = make('div'), img = make('img');
      Object.assign(img, { alt: say('sheet.photo', { name: piece.name, n: i + 1, all: all.length }), loading: 'lazy', sizes: '(min-width: 821px) 55vw, 90vw', srcset: [500, 900, 1400].map(w => `${cdn(url, w)} ${w}w`).join(', '), src: cdn(url, 900), onerror: () => { box.remove(); arrows(); } });
      box.append(img);
      return box;
    }));
    arrows();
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
    const facts = window.garmentFacts?.(piece.variants) || $(`[data-facts="${piece.kind}"]`, book);
    $('.piece-facts', sheet).replaceChildren(facts?.cloneNode(true) || '');
    hold.read = window.storeProductPage?.(piece, shop, failed);
    set('.piece-made', facts);
    if (!live) window.storeDetailLink?.(sheet, hold.read);
    $('.piece-share span', sheet).textContent = '';
    const others = art ? [] : [...pieces.values()].filter(p => p.handle !== handle && p.open), near = others.filter(p => (piece.room ? p.room === piece.room : collections.some(c => c.handles.includes(p.handle) && c.handles.includes(handle))));
    const gift = others.filter(p => p.kind === 'gift-bag' && !near.includes(p)), some = [...near.slice(0, 4 - gift.length), ...gift];
    $('.piece-with', sheet).replaceChildren(...some.map(p => { const el = make('li'); el.append(tile(p, 220)); return el; }));
    set('.piece-with-title', some.length);
    art?.detail(piece, sheet);
    set('.piece-price', piece.open || !live);
    set('.buy', live);
    modes();
    if (live) showSize();
    else { $('.piece-price', sheet).textContent = failed ? say('trouble.shop') : ''; $('.piece-measure', sheet).textContent = ''; }
    if (!live) art?.preview(piece, sheet, variant);
    mode(piece.shot ? 'piece' : 'photos');
    showModel(piece);
    if (live && variant.id) count('view_item', [counted(piece, variant)]);
  }
  const title = $('.piece-with-title', sheet);
  function clear() {
    const { style } = title;
    style.marginTop = '';
    const more = buy.parentNode.offsetTop - title.offsetTop;
    if (more > 0 && more < title.nextElementSibling.offsetHeight + 40) style.marginTop = `${more + 48}px`;
  }
  new ResizeObserver(() => requestAnimationFrame(clear)).observe($('.sheet-words', sheet));
  buy.onclick = () => place(hold.piece, hold.variant, hold.quantity, buy);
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
    if (!art && el?.matches('.stage-arrow')) photos.scrollBy({ left: (el.matches('.is-next') ? 1 : -1) * photos.clientWidth, behavior: calm.matches ? 'instant' : 'smooth' });
  });
  $('.piece-share button', sheet).addEventListener('click', async () => {
    const url = art ? art.share() : `https://marsharbel.com/store#${sheet.dataset.handle}`, native = !!navigator.share;
    try {
      if (native) await navigator.share({ title: hold.piece.name, url }); else await navigator.clipboard.writeText(url);
      if (!native) $('.piece-share span', sheet).textContent = say('sheet.shared');
      window.MarGrowth?.event('share', native ? 'native' : 'copy');
    } catch {}
  });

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
      count('view_cart', rows());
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
    if (dialog === bag) { halt(); if (!want.size) { agree(); remember(); } }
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
  for (const type of ['pointerdown', 'keydown']) bag.addEventListener(type, () => { clearTimeout(lifted); pressed = mark(); }, true);
  for (const type of ['pointerup', 'pointercancel', 'keyup']) addEventListener(type, () => { clearTimeout(lifted); lifted = setTimeout(() => { pressed = ''; }, 700); }, true);
  checkout.addEventListener('click', async e => {
    e.preventDefault();
    e.stopPropagation();
    if (art || checkout.matches('.is-done')) return;
    const asked = mark();
    if (pressed && pressed !== asked) strange = true; // The tote changed under the finger.
    pressed = '';
    if (news()) { draw(); $('.is-review button', bag)?.focus(); return; }
    checkout.classList.add('is-done');
    const mine = ++attempt, still = () => mine === attempt && bag.open && !bag.matches('.is-leaving');
    if (loading) await loading;
    await open();
    while (working) await working;
    if (!still()) return;
    sure = 0;
    const ok = await sync(true);
    if (!still()) return;
    if (ok && !news() && mark() === asked && want.size && cart) { // Not even the sum may differ from what was in sight.
      const total = cart.cost.subtotalAmount, left = new Map(want);
      let message = grid.dataset.review;
      const same = !failed && cart.checkoutUrl?.startsWith?.(shop + '/cart/c/') && cart.lines.pageInfo?.hasNextPage === false && cart.lines.nodes.length === want.size &&
        cents(total.amount) <= adds(rows()) && rows().every(i => i.currency === total.currencyCode) && cart.lines.nodes.every(({ merchandise: v, quantity }) => {
        const i = left.get(v.id), p = pieces.get(i?.handle);
        if (i && (!identified(v) || (i.sku && i.sku !== v.sku))) {
          message = grid.dataset.code;
          return false;
        }
        const live = option(v);
        const matches = x => x.open && x.id === v.id && x.sku === v.sku && fits(x, live) && fits(i, x) && i.price === x.price && i.currency === x.currency;
        return left.delete(v.id) && i.handle === v.product.handle && i.quantity === quantity && p?.open && matches(live) && p.variants.some(matches);
      });
      if (same) {
        count('begin_checkout', rows());
        memory.set(GONE, cart.id);
        window.location.href = cart.checkoutUrl;
        return;
      }
      trouble(message);
    } else if (ok && !news() && want.size) trouble(grid.dataset.review);
    else draw();
    checkout.classList.remove('is-done');
  });

  addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) root.classList.add('by-keys'); }, true);
  addEventListener('pointerdown', () => root.classList.remove('by-keys'), true);

  if (art) {
    art.connect(known, go);
    route();
    return;
  }
  $('#store-again')?.addEventListener('click', open);
  addEventListener('online', () => { if (waits) sync(); if (failed) open(); });
  addEventListener('pagehide', halt);
  addEventListener('pageshow', async e => { if (!e.persisted) return; while (working) await working; recall(); cart = null; sync(); });
  addEventListener('storage', e => { // Another window changed the tote.
    if (e.key && ![MEMO, KEY].includes(e.key)) return;
    const before = face(), odd = strange, look = () => { if (bag.open && !waits) sync(); };
    remote++;
    recall();
    cart = null;
    strange = odd || bag.open && before !== face(); // He was looking at another one.
    draw();
    if (working) working.then(look); else look();
  });
  recall();
  draw();
  if (memory.get(KEY) || want.size) sync();
  route();
  open();
  if (document.readyState === 'complete') startRooms(); else addEventListener('load', startRooms);
})();
