// A small world for store-tote.js, without a page: three windows of one browser, a shop that changes its mind, orders that are paid, and a memory that may be full.
// One seed is one story. Two rules are watched: only what the visitor saw is ordered, and what he paid is never ordered again. And nothing he chose gets lost.
// With `before` one more window is open in which the version before still runs: the real code of its cart, from tests/fixtures. There he adds, takes out and goes to the checkout as well.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
// The simulation adds a private view of the pieces. The store tests check the browser file against this exact source.
const SOURCE = path.resolve(__dirname, '..', '..', 'scripts', 'store-tote.src.js'), BEFORE = path.resolve(__dirname, '..', 'fixtures', 'store-before-2026-12-29.js'), PIECE = 'storePiece:';

let cart = '';
function cartBefore(world) { // From the names of its keys to the end of follow(). Only `await` is another word here: the story decides when the shop answers.
  if (!cart) {
    const all = fs.readFileSync(BEFORE, 'utf8'), from = all.indexOf("  const KEY = 'cartId'"), to = all.indexOf('  function sync() {');
    cart = all.slice(from, to).replace('async function follow()', 'function* follow()').replaceAll('(await ask(', '(yield ask(');
    if (from < 0 || to < from || cart.split('(yield ask(').length !== 3 || cart.includes('await')) throw new Error('the version before is not as expected');
  }
  return vm.runInNewContext(`(() => { ${cart}
    return { want, recall, remember, follow, get cart() { return cart; }, set cart(c) { cart = c; }, set waits(w) { waits = w; } }; })()`, world);
}

function story(seed, { late = false, room = Infinity, steps = 60, old = false, before = false, wild = false, source = fs.readFileSync(SOURCE, 'utf8') } = {}) {
  let n = seed * 7919 + 13, clock = 1.7e12;
  const chance = most => { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor(n / 2147483648 * most); }, one = all => all[chance(all.length)];
  const disk = new Map(), windows = [], faults = [], told = [], size = () => [...disk].reduce((sum, [k, v]) => sum + k.length + v.length, 0), date = { now: () => (clock += 1 + chance(3)) };
  const eye = new Map(), eyes = new Map(), code = new Map(), out = new Set(), paid = new Set(), kind = new Map(); // What he saw of each piece; what he took out; what he paid; of which variant it is.
  const carts = new Map(), bare = id => id.split('?')[0]; // At the shop, by their number: { lines, left: a checkout is open with it, pieces }. One that was paid is gone.
  const wish = Object.fromEntries(['1', '2', '3'].map(id => [id, { low: 0, high: 0 }])); // How many he wants. Without the version before both are the same. What he took out there may stay in the tote, but asks.
  const truth = Object.fromEntries(['1', '2', '3'].map(id => [id, { id, handle: 'tee', name: 'Tee', price: 48, currency: 'USD', picks: { Size: 'M', Color: ['Black', 'White', 'Sand'][id - 1] }, sku: 'S' + id, open: true, most: 99 }]));
  const now = () => JSON.parse(JSON.stringify(truth)), terms = v => JSON.stringify([v.price, v.currency, Object.entries(v.picks).sort()]), words = v => Object.values(v.picks).join(', ');

  const see = (at, what) => { eye.set(at, what); eyes.set(at, (eyes.get(at) || new Set()).add(what)); }; // The last he saw; and all he ever saw, for windows that cannot agree: they hear late, or the memory is full.
  const sawIt = (at, what) => (late || room < Infinity ? eyes.get(at)?.has(what) : eye.get(at) === what);
  const picture = () => 'https://cdn.shopify.com/' + 'x'.repeat(30 + chance(60));

  const brought = at => before && at.includes('.'); // A piece that came in from the version before. The same one may come twice.
  let turn = 0;
  function write(w, k, v) { // The one who writes sees it at once, the others soon. In the end all see the same: an older message does not undo a later writing.
    const was = disk.get(k), first = v !== null && was === undefined;
    if (v !== null && was !== v && size() - (first ? 0 : k.length + was.length) + k.length + v.length > room) throw new Error('full');
    w.last.set(k, ++turn);
    if (v === null) { w.view.delete(k); if (!disk.has(k)) return; disk.delete(k); }
    else {
      if (was === v) { w.view.set(k, v); return; }
      disk.set(k, v);
      w.view.set(k, v);
      if (k.startsWith(PIECE)) { kind.set(k, JSON.parse(v).id); if (brought(k) && first) out.delete(k); }
    }
    windows.filter(x => x !== w && !x.away).forEach(x => x.late.push([k, v, turn, was]));
  }
  function hear(w, all = Infinity) { // The new window looks when the others are done.
    let news = false;
    for (; w.late.length && all > 0; all--) {
      const [k, v, when, was] = w.late.shift();
      if (!(w.last.get(k) > when)) { if (v === null) w.view.delete(k); else w.view.set(k, v); }
      if (w.cart) { if (k === 'storeTote') { w.cart.recall(); w.cart.cart = null; } continue; }
      if (!/^(cartId|store(Piece|Order|Tote|Checkout))/.test(k)) continue;
      w.tote.forget(k, v, was);
      news = true;
    }
    if (news) load(w);
  }
  function quiet() { // Until everyone has heard everything. Two windows must not answer each other for ever.
    let rounds = 0;
    while (windows.some(w => w.late.length)) { windows.forEach(w => hear(w)); if (++rounds > 60) { faults.push('the windows never stop writing'); return; } }
    if (before && windows.some(w => w.tote) && !windows.some(w => w.work)) noted();
  }
  function memory(w) { return { getItem: k => w.view.get(k) ?? null, setItem: (k, v) => write(w, k, String(v)), removeItem: k => write(w, k, null) }; }
  function window(view = disk) {
    const w = { view: new Map(view), last: new Map(), late: [], shop: now(), gone: null }, api = memory(w);
    const localStorage = new Proxy({}, { get: (_, k) => api[k], ownKeys: () => [...w.view.keys()], getOwnPropertyDescriptor: (_, k) => (w.view.has(k) ? { enumerable: true, configurable: true, value: w.view.get(k) } : undefined) });
    const world = { window: {}, localStorage, Date: date, Math: Object.create(Math, { random: { value: () => chance(1e9) / 1e9 } }) };
    vm.runInNewContext(source.replace('return { load,', 'return { pieces: () => [...pieces], load,'), world);
    w.tote = world.window.storeTote;
    windows.push(w);
    w.tote.load();
    listen(w, true);
    return w;
  }
  const listen = (w, anew) => w.tote.lines().forEach(l => { if (anew || !l.heard) w.tote.hear(l.key, w.shop[l.id], undefined, anew); });
  const load = w => { w.tote.load(); listen(w); };
  const seen = w => w.tote.lines().filter(l => l.quantity), look = w => JSON.stringify(seen(w).map(l => [l.key, l.size, l.price, l.cost, l.quantity, l.asks && w.tote.named(l)]).sort()), asks = w => w.tote.lines().some(l => l.asks);
  const pieces = w => new Map(w.tote.pieces()), keysOf = (w, key) => [...pieces(w)].filter(([, p]) => w.tote.lineOf(p) === key).map(([at]) => at);
  function noting(w, act, shown) { // Which pieces came, and which went.
    const was = new Set(pieces(w).keys());
    act();
    const after = new Set(pieces(w).keys());
    after.forEach(at => { if (!was.has(at)) { if (shown) { see(at, terms(shown)); code.set(at, shown.sku); } out.delete(at); } });
    was.forEach(at => { if (!after.has(at) && !paid.has(at)) out.add(at); });
  }
  const wants = (id, low, high = low) => { wish[id] = { low, high }; };
  const alone = { 1: 0, 2: 0, 3: 0 }; // Paid while only the version before was open. It does not always notice, and nobody here could tell it.
  const open_ = (w, l, most = l.quantity) => Math.max(0, keysOf(w, l.key).slice(0, most).filter(at => !paid.has(at)).length - alone[l.id]); // Of those in sight the ones that are surely not paid; the window may not know it yet.

  /* ---- The window with the version before ---- */
  function windowBefore() {
    const w = { view: new Map(disk), last: new Map(), late: [], shop: now(), work: null }, api = memory(w), quietly = act => { try { return act(); } catch { return null; } };
    w.memory = { get: k => api.getItem(k), set: (k, v) => quietly(() => (v ? api.setItem(k, v) : api.removeItem(k))) };
    w.cart = cartBefore({ memory: w.memory, ask: (query, variables) => ({ query, variables }), trouble() {}, say: () => '', tidy: s => s, Date: date });
    windows.push(w);
    w.cart.recall();
    if (w.memory.get('cartId') || w.cart.want.size) sync(w);
    return w;
  }
  const show = c => ({
    id: c.id, checkoutUrl: 'https://shop/cart/c/' + c.id, cost: {}, lines: {
      nodes: [...c.lines].map(([id, quantity]) => ({ id: 'line' + id, quantity, merchandise: { id, price: { amount: String(truth[id].price), currencyCode: truth[id].currency }, selectedOptions: Object.entries(truth[id].picks).map(([name, value]) => ({ name, value })), image: { url: picture() }, product: { handle: 'tee', title: 'Tee' } } }))
    }
  });
  function serve({ query, variables: v }) { // What the shop answers it.
    if (query.includes('StoreCart(')) return { cart: carts.has(bare(v.id)) ? show(carts.get(bare(v.id))) : null };
    const c = query.includes('cartCreate') ? open() : carts.get(bare(v.cartId)), userErrors = [];
    if (!c) return { change: { cart: null, userErrors: [{ message: 'The specified cart does not exist.' }] } };
    c.before = true;
    (v.input?.lines || v.lines || []).forEach(l => {
      const t = truth[l.merchandiseId], most = t.open ? t.most : 0;
      if (!most) { userErrors.push({ message: `The merchandise with id ${t.id} is not available.` }); return; }
      c.lines.set(t.id, Math.min(most, l.quantity));
    });
    (v.lineIds || []).forEach(id => c.lines.delete(id.slice(4)));
    return { change: { cart: show(c), userErrors } };
  }
  function open(lines = new Map()) {
    const c = { id: `gid://shopify/Cart/${++clock}?key=k`, lines };
    carts.set(bare(c.id), c);
    return c;
  }
  const listed = w => Object.entries(many(w)).forEach(([id, n]) => { wish[id].low = Math.min(wish[id].low, n); wish[id].high = Math.max(wish[id].high, n); }); // What it lists comes into the tote, and asks. What it does not list any more stays there, and asks.
  const real = id => id.replace('!', ''), many = w => Object.fromEntries(['1', '2', '3'].map(id => [id, (w.cart.want.get(id)?.quantity || 0) + (w.cart.want.get('!' + id)?.quantity || 0)])); // With ! what asks in the new tote: it is shown there, and the shop refuses it.
  function sync(w, then) {
    if (then) w.then = then;
    if (w.work) return;
    w.work = w.cart.follow();
    answer(w, true);
  }
  function answer(w, begin) { // The next answer of the shop, or none at all.
    let r;
    try { r = begin ? w.work.next() : w.offline || JSON.stringify(w.asked.variables || {}).includes('"!') ? w.work.throw(new Error('offline')) : w.work.next(serve(w.asked)); } catch (e) { if (e.message !== 'offline' && e.message !== 'cart') throw e; w.cart.cart = null; }
    if (r && !r.done) { w.asked = r.value; return; }
    w.work = null;
    w.cart.remember();
    const mine = carts.get(bare(disk.get('cartId') || ''));
    if (mine) mine.loose = !r; // It could not tell the shop: nobody knows exactly what lies in there.
    listed(w);
    const then = w.then;
    w.then = null;
    then?.(!!r);
  }
  const finish = w => { while (w.work) { if (!late) quiet(); answer(w); } }; // The shop is slower than the other windows.
  const count = keys => { const all = { 1: 0, 2: 0, 3: 0 }; for (const k of keys) all[kind.get(k)]++; return all; };
  function noted() { // Is the checkout that was begun there known here, with just these pieces?
    carts.forEach((c, id) => {
      if (!c.left || !c.before || !c.lines.size) return; // Nobody pays for nothing.
      const what = JSON.stringify([...c.lines].sort());
      if (c.what !== what) { c.what = what; c.there = count([...disk.keys()].filter(k => k.startsWith(PIECE) && !paid.has(k))); }
      know(c, id);
    });
    lost.forEach((c, id) => { if (know(c, id, true)) { settle(c); lost.delete(id); } });
  }
  const unknown = new Set(); // Paid with an older checkout than the last one: the version before knows only the last, and asks nobody.
  const lost = new Map(); // Paid before anyone here had noted the checkout.
  function know(c, id, late_) {
    const at = [...disk.keys()].find(k => k.startsWith('storeOrder:' + id)), o = at && JSON.parse(disk.get(at));
    if (!o) return false;
    c.pieces = new Set(o.pieces);
    const all = count(o.pieces);
    if (!wild && !late && !late_ && !c.loose) ['1', '2', '3'].forEach(v => { const n = c.lines.get(v) || 0; if (all[v] > n || all[v] < Math.min(n, c.there?.[v] ?? 0)) faults.push(`a checkout with ${n} of ${v} is noted with ${all[v]}`); });
    return true;
  }
  function settle(c) { c.pieces.forEach(at => { if (paid.has(at)) return; paid.add(at); if (disk.has(at) && !out.has(at)) { const x = wish[kind.get(at)]; x.low = Math.max(0, x.low - 1); x.high = Math.max(0, x.high - 1); } }); }

  const there = { // What he does in that window, as its code did it.
    choose(w) {
      const v = w.shop[one(['1', '2', '3'])], n = 1 + chance(3), was = w.cart.want.get(v.id);
      if (!v.open) return;
      w.cart.want.set(v.id, { name: v.name, price: v.price, currency: v.currency, id: v.id, handle: v.handle, size: words(v), picture: picture(), quantity: Math.min(99, n + (was?.quantity || 0)) });
      wish[v.id].low += n;
      wish[v.id].high += n;
      changed(w);
    },
    number(w) {
      const it = one([...w.cart.want.values(), null]), by = chance(2) ? 1 : -1;
      if (!it) return;
      const n = Math.min(99, Math.max(1, it.quantity + by)) - it.quantity;
      it.quantity += n;
      if (n > 0) { const w = wish[real(it.id)]; w.low++; w.high++; }
      changed(w);
    },
    takeOut(w) { const id = one([...w.cart.want.keys(), null]); if (id) { w.gone = w.cart.want.get(id); w.cart.want.delete(id); changed(w); } },
    putBack(w) { if (w.gone) { const { id, quantity } = w.gone; w.cart.want.set(id, w.gone); wish[real(id)].high += quantity; w.gone = null; changed(w); } },
    press(w) {
      const still = count([...unknown].filter(at => disk.has(at))), high = Object.fromEntries(Object.entries(wish).map(([id, x]) => [id, x.high + still[id] + alone[id]]));
      sync(w, ok => {
        const c = w.cart.cart;
        if (!ok || !w.cart.want.size || !c?.checkoutUrl) return;
        w.memory.set('storeCheckout', c.id);
        const cart = carts.get(bare(c.id));
        if (!cart) return; // It asks only every ten minutes whether its cart is still there. The shop then shows an empty one.
        cart.lines.forEach((n, id) => { if (!wild && !late && n > high[id]) faults.push(`the version before sells ${n} of ${id} once more, he wants ${high[id]}`); });
        cart.left = cart.before = true;
        w.away = true; // The page rests in the browser's memory. It hears nothing.
      });
    },
    alone(w) { // For a while only this window is open. Then the store is opened anew.
      windows.splice(0, windows.length, w);
      for (let i = 1 + chance(5); i; i--) { const name = w.away ? 'back' : one(['choose', 'choose', 'number', 'takeOut', 'putBack', 'press', 'press']); told.push('before, alone, ' + name); there[name](w); finish(w); quiet(); if (w.away && chance(2)) acts.pay(w, bare(disk.get('storeCheckout') || '')); else if (!chance(3)) acts.pay(); }
      for (let i = 1 + chance(3); i; i--) window();
      quiet();
    },
    back(w) { w.view = new Map(disk); w.late = []; w.cart.cart = null; w.away = false; sync(w); } // The Back button: as it was, and then it asks the shop.
  };
  function changed(w) {
    w.cart.waits = true;
    w.cart.remember();
    listed(w);
    w.offline = chance(12) === 0;
    sync(w);
  }

  const acts = {
    choose(w) {
      const v = w.shop[one(['1', '2', '3'])], n = 1 + chance(3);
      if (!v.open) return;
      load(w);
      const it = { ...v, size: words(v), picture: picture() }, key = w.tote.lineOf(it), l = seen(w).find(l => l.key === key), has = l?.quantity || 0, mine = l ? open_(w, l) : 0; // As place() in store.js.
      noting(w, () => { w.tote.take(key, has); w.tote.hear(key, v); w.tote.add(it, n); }, v);
      wants(v.id, mine + n, (before ? has : mine) + n);
    },
    number(w) {
      load(w);
      const l = one(seen(w).concat(null)), by = chance(2) ? 1 : -1, count = () => seen(w).find(x => x.key === l.key)?.quantity;
      if (!l) return;
      const mine = by > 0 ? open_(w, l, 1e3) + 1 : open_(w, l, Math.max(1, l.quantity - 1));
      noting(w, () => w.tote.change(l.key, by), l);
      if (count() !== Math.max(1, Math.min(l.most, l.quantity + by))) faults.push(`${l.quantity} and ${by} made ${count()}`);
      wants(l.id, mine, before ? by > 0 ? l.wanted + 1 : Math.max(1, l.quantity - 1) : mine);
    },
    takeOut(w) { load(w); const l = one(seen(w).concat(null)); if (l) { noting(w, () => { w.gone = w.tote.take(l.key); }); w.gone.id = l.id; wants(l.id, 0); } },
    putBack(w) {
      load(w);
      const g = w.gone;
      if (g) { const has = pieces(w), back = g.out.filter(([at]) => !paid.has(at) && !has.has(at)).length; noting(w, () => w.tote.back(g)); wish[g.id].low += back; wish[g.id].high += back; }
      w.gone = null;
    },
    agree(w) {
      load(w);
      const all = w.tote.lines().filter(l => l.asks), mine = new Map(all.map(l => [l.key, l]));
      all.forEach(l => wants(l.id, open_(w, l), before ? l.quantity : open_(w, l))); // What he confirms may be paid without this window knowing it yet. Then it is his wish once more, until the shop says so.
      noting(w, () => w.tote.agree());
      mine.forEach((l, key) => { keysOf(w, key).forEach(at => { see(at, terms(l)); if (room < Infinity) { paid.delete(at); carts.forEach(c => c.pieces?.delete(at)); } }); }); // Where the memory was too full for the order he is asked again. If he says yes, it is his own wish.
      if (!late || chance(2)) { w.shop = now(); listen(w, true); } // The store reads its catalog anew.
    },
    shop() {
      const v = truth[one(['1', '2', '3'])], what = chance(9);
      if (what < 4) v.price = one([40, 48, 52]); else if (what < 6) v.picks = { ...v.picks, Color: one(['Black', 'White', 'Sand']) }; else if (what < 7) v.most = one([99, 2, 1, 0]); else if (what < 8) v.open = !!chance(3); else v.sku = one(['S', 'T']) + v.id;
    },
    reload(w) { hear(w); w.shop = now(); load(w); listen(w, true); },
    another(w) { windows.splice(windows.indexOf(w), 1); window(); },
    pay(w, id = one([...[...carts].filter(([, c]) => c.left && (c.lines.size || !c.before)).map(([id]) => id), null])) {
      if (!late) quiet(); else windows.forEach(x => hear(x));
      const c = carts.get(id);
      if (!c) return;
      carts.delete(id);
      if (room < Infinity && disk.get('storeTote2') !== '2' && ![...disk].some(([k, v]) => k.startsWith('storeOrder:' + id) && JSON.parse(v).pieces.length)) return; // There was no room to note it. He was asked about everything since, and has said yes.
      const known = c.before ? windows.some(w => w.tote) && know(c, id) : c.pieces; // With only the version before open nobody here takes notes. He finds it out later.
      if (known && bare(disk.get('storeCheckout') || '') !== id) c.pieces.forEach(at => unknown.add(at));
      if (known) settle(c);
      else if (windows.some(w => w.tote)) lost.set(id, c);
      else c.lines.forEach((n, v) => { alone[v] += n; wish[v].low = Math.max(0, wish[v].low - n); wish[v].high = Math.max(0, wish[v].high - n); }); // Bought while only the version before was open. If nobody here finds out, he has to be asked before any of it is ordered again.
    },
    press(w) { // As store.js does it. Between two steps anything may happen.
      load(w);
      const asked = look(w), still = () => { load(w); return look(w) === asked && !asks(w); };
      if (asks(w) || !seen(w).length) return;
      meanwhile();
      w.shop = now(); load(w); listen(w, true);
      if (!still()) return;
      meanwhile();
      if (!still()) return;
      const answer = now(), all = seen(w);
      if (all.some(l => answer[l.id].open && l.codes.some(code => code !== answer[l.id].sku))) return;
      all.forEach(l => { const v = answer[l.id]; w.tote.hear(l.key, v, v.most < l.quantity ? v.most : 99, true); });
      if (asks(w)) return;
      meanwhile();
      const known = new Set(paid), done = w.tote.open().filter(id => !carts.has(bare(id))); // The shop's answer: which of the carts are gone.
      if (done.length) { w.tote.load(); w.tote.paid(done); }
      if (!still()) return;
      const c = open(new Map(all.map(l => [l.id, l.quantity]))), order = [...pieces(w).keys()];
      if (before && !wild && !late) all.forEach(l => { if (l.quantity > wish[l.id].high) faults.push(`ordered ${l.quantity} of ${l.id}, he wants ${wish[l.id].high}`); });
      w.tote.begin(c.id);
      if (order.length !== all.reduce((sum, l) => sum + l.quantity, 0)) faults.push('another number of pieces than ordered');
      order.forEach(at => {
        const p = pieces(w).get(at) || {}, v = answer[p.id];
        if (!v || !sawIt(at, terms(v))) faults.push(`ordered at ${v && terms(v)}, seen at ${eye.get(at)}`);
        if (known.has(at) && !before) faults.push('ordered again after it was paid');
        if (code.get(at) && code.get(at) !== v?.sku) faults.push('ordered under another code than it was chosen');
      });
      Object.assign(c, { left: true, pieces: new Set(order) });
      if (chance(2)) acts.another(w);
    }
  };
  let inside = false;
  function meanwhile() { if (inside) return; inside = true; for (let i = chance(3); i; i--) step(); inside = false; }
  function step() {
    const w = one(windows);
    if (w.cart) {
      const name = w.away ? one(['back', 'rest', 'rest']) : one(['choose', 'choose', 'number', 'takeOut', 'putBack', 'press', 'press', 'alone']);
      if (inside && name === 'alone') return;
      told.push('before ' + name);
      there[name]?.(w);
    } else {
      const name = one(['choose', 'choose', 'number', 'takeOut', 'putBack', 'agree', 'agree', 'shop', 'shop', 'reload', 'another', 'pay', 'press', 'press', 'press']);
      if (inside && (name === 'press' || name === 'another')) return;
      told.push(name + windows.indexOf(w));
      acts[name](w);
    }
    windows.filter(x => x.work).forEach(x => { if (wild) { if (chance(2)) answer(x); } else finish(x); }); // He does not change windows faster than the shop answers, unless it is wild.
    if (late) windows.forEach(x => hear(x, chance(4))); else quiet();
  }
  const fromRow = p => ({ price: p.price, currency: p.currency, picks: p.picks || { Size: p.size.split(', ')[0], Color: p.size.split(', ')[1] } });

  if (old) { // The tote of the version before, perhaps with an order that is open.
    const rows = ['1', '2'].map(id => ({ ...truth[id], size: words(truth[id]), picks: undefined, sku: undefined, quantity: 1 + chance(3) }));
    disk.set('storeTote', JSON.stringify(rows));
    rows.forEach(i => wants(i.id, i.quantity));
    if (chance(2)) disk.set('storeCheckout', 'gid://shopify/Cart/1');
  }
  if (before) { // First there was only the version before.
    const w = windowBefore();
    for (let i = chance(4); i && !w.away; i--) { there[one(['choose', 'choose', 'number', 'press'])](w); finish(w); }
    Object.values(wish).forEach(x => { x.high = Math.max(x.low, x.high); });
  }
  const first = new Map(disk);
  for (let i = 0; i < 3; i++) window(first); // Three windows of a browser that opens again take over the old tote at the same moment.
  windows.forEach(w => hear(w));
  const start = windows.find(w => w.tote);
  if (old || before) pieces(start).forEach((p, at) => see(at, terms(fromRow(p))));
  if (old && disk.has('storeCheckout')) carts.set('gid://shopify/Cart/1', { left: true, lines: new Map(), pieces: new Set(pieces(start).keys()) });
  quiet();
  for (let i = 0; i < steps; i++) step();

  windows.forEach(w => { if (w.cart) finish(w); });
  quiet();
  const last = window(disk);
  quiet();
  const done = last.tote.open().filter(id => !carts.has(bare(id)));
  if (done.length) last.tote.paid(done);
  const left = new Set(pieces(last).keys());
  if (room === Infinity) { // With the version before two equal pieces may change places. Then only the numbers count.
    if (!before) eye.forEach((_, at) => { if (!left.has(at) && !out.has(at) && !paid.has(at)) faults.push(`a piece got lost: ${at}`); });
    left.forEach(at => { if (!eye.has(at) && !brought(at)) faults.push('a piece that nobody chose'); if (paid.has(at) && !before) faults.push('a paid piece came back'); if (!late && out.has(at) && !brought(at)) faults.push('a piece that was taken out came back'); });
    const copy = JSON.parse(disk.get('storeTote') || '[]').reduce((sum, i) => sum + i.quantity, 0);
    if (!late && copy > left.size) faults.push(`the menu says ${copy} of ${left.size}`);
    if (!late && !wild) ['1', '2', '3'].forEach(id => { const mine = [...left].filter(at => kind.get(at) === id), n = mine.length, sure = mine.filter(at => !(disk.has(at) && JSON.parse(disk.get(at)).ask)).length, { low, high } = wish[id]; if (n < low || sure > high) /* What still asks is not ordered. */ faults.push(`${n} of ${id} in the tote, he wants ${low === high ? low : low + ' to ' + high}`); });
  }
  return { faults, told, orders: told.filter(x => x.startsWith('press')).length, begun: [...disk.keys()].filter(k => k.startsWith('storeOrder:')).length };
}

module.exports = { story, PIECE };
