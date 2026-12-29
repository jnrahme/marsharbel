// A small world for store-tote.js, without a page: three windows of one browser, a shop that changes its mind, orders that are paid, and a memory that may be full.
// One seed is one story. Two rules are watched: only what the visitor saw is ordered, and what he paid is never ordered again. And nothing he chose gets lost.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const SOURCE = path.resolve(__dirname, '..', '..', 'store-tote.js'), PIECE = 'storePiece:';

function story(seed, { late = false, room = Infinity, steps = 60, old = false, source = fs.readFileSync(SOURCE, 'utf8') } = {}) {
  let n = seed * 7919 + 13, clock = 1.7e12;
  const chance = most => { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor(n / 2147483648 * most); }, one = all => all[chance(all.length)];
  const disk = new Map(), windows = [], faults = [], told = [], size = () => [...disk].reduce((sum, [k, v]) => sum + k.length + v.length, 0);
  const eye = new Map(), eyes = new Map(), code = new Map(), out = new Set(), paid = new Set(), carts = new Map(); // What he saw of each piece; what he took out; what he paid; carts that are open.
  const truth = Object.fromEntries(['1', '2', '3'].map(id => [id, { id, handle: 'tee', name: 'Tee', price: 48, currency: 'USD', picks: { Size: 'M', Color: ['Black', 'White', 'Sand'][id - 1] }, sku: 'S' + id, open: true, most: 99 }]));
  const now = () => JSON.parse(JSON.stringify(truth)), terms = v => JSON.stringify([v.price, v.currency, Object.entries(v.picks).sort()]);

  const see = (at, what) => { eye.set(at, what); eyes.set(at, (eyes.get(at) || new Set()).add(what)); }; // The last he saw; and all he ever saw, for windows that cannot agree: they hear late, or the memory is full.
  const sawIt = (at, what) => (late || room < Infinity ? eyes.get(at)?.has(what) : eye.get(at) === what);

  function write(w, k, v) { // The one who writes sees it at once, the others soon.
    if (v === null) { if (!disk.has(k)) return; disk.delete(k); w.view.delete(k); }
    else {
      if (disk.get(k) === v) { w.view.set(k, v); return; }
      if (size() - (disk.has(k) ? k.length + disk.get(k).length : 0) + k.length + v.length > room) throw new Error('full');
      disk.set(k, v);
      w.view.set(k, v);
    }
    windows.filter(x => x !== w).forEach(x => x.late.push([k, v]));
  }
  function hear(w, all = Infinity) {
    for (; w.late.length && all > 0; all--) {
      const [k, v] = w.late.shift();
      if (v === null) w.view.delete(k); else w.view.set(k, v);
      if (/^store(Piece|Order|Tote2)/.test(k)) { w.tote.forget(k); w.tote.load(); }
    }
  }
  function window(view = disk) {
    const w = { view: new Map(view), late: [], shop: now(), gone: null }, api = { getItem: k => w.view.get(k) ?? null, setItem: (k, v) => write(w, k, String(v)), removeItem: k => write(w, k, null) };
    const localStorage = new Proxy({}, { get: (_, k) => api[k], ownKeys: () => [...w.view.keys()], getOwnPropertyDescriptor: (_, k) => (w.view.has(k) ? { enumerable: true, configurable: true, value: w.view.get(k) } : undefined) });
    const world = { window: {}, localStorage, Date: { now: () => (clock += 1 + chance(3)) }, Math: Object.create(Math, { random: { value: () => chance(1e9) / 1e9 } }) };
    vm.runInNewContext(source.replace('return { load,', 'return { pieces: () => [...pieces], load,'), world);
    w.tote = world.window.storeTote;
    windows.push(w);
    w.tote.load();
    listen(w, true);
    return w;
  }
  const listen = (w, anew) => w.tote.lines().forEach(l => { if (anew || !l.heard) w.tote.hear(l.key, w.shop[l.id]); });
  const load = w => { w.tote.load(); listen(w); };
  const seen = w => w.tote.lines().filter(l => l.quantity), look = w => JSON.stringify(seen(w).map(l => [l.key, l.size, l.price, l.cost, l.quantity, l.asks && w.tote.named(l)]).sort()), asks = w => w.tote.lines().some(l => l.asks);
  const pieces = w => new Map(w.tote.pieces()), keysOf = (w, key) => [...pieces(w)].filter(([, p]) => w.tote.lineOf(p) === key).map(([at]) => at);
  function noting(w, act, shown) { // Which pieces came, and which went.
    const before = new Set(pieces(w).keys());
    act();
    const after = new Set(pieces(w).keys());
    after.forEach(at => { if (!before.has(at)) { if (shown) { see(at, terms(shown)); code.set(at, shown.sku); } out.delete(at); } });
    before.forEach(at => { if (!after.has(at) && !paid.has(at)) out.add(at); });
  }

  const acts = {
    choose(w) {
      const v = w.shop[one(['1', '2', '3'])];
      if (!v.open) return;
      load(w);
      const it = { ...v, size: Object.values(v.picks).join(', '), picture: 'https://cdn.shopify.com/' + 'x'.repeat(30 + chance(60)) };
      noting(w, () => { w.tote.hear(w.tote.lineOf(it), v); w.tote.add(it, 1 + chance(3)); }, v);
    },
    number(w) {
      load(w);
      const l = one(seen(w).concat(null)), by = chance(2) ? 1 : -1, count = () => seen(w).find(x => x.key === l.key)?.quantity;
      if (!l) return;
      noting(w, () => w.tote.change(l.key, by), l);
      if (count() !== Math.max(1, Math.min(l.most, l.quantity + by))) faults.push(`${l.quantity} and ${by} made ${count()}`);
    },
    takeOut(w) { load(w); const l = one(seen(w).concat(null)); if (l) noting(w, () => { w.gone = w.tote.take(l.key); }); },
    putBack(w) { load(w); if (w.gone) noting(w, () => w.tote.back(w.gone)); w.gone = null; },
    agree(w) {
      load(w);
      const all = w.tote.lines().filter(l => l.asks), mine = new Map(all.map(l => [l.key, l]));
      noting(w, () => w.tote.agree());
      mine.forEach((l, key) => keysOf(w, key).forEach(at => { see(at, terms(l)); if (room < Infinity) { paid.delete(at); carts.forEach(list => list.delete(at)); } })); // Where the memory was too full for the order he is asked again. If he says yes, it is his own wish.
    },
    shop() {
      const v = truth[one(['1', '2', '3'])], what = chance(9);
      if (what < 4) v.price = one([40, 48, 52]); else if (what < 6) v.picks = { ...v.picks, Color: one(['Black', 'White', 'Sand']) }; else if (what < 7) v.most = one([99, 2, 1, 0]); else if (what < 8) v.open = !!chance(3); else v.sku = one(['S', 'T']) + v.id;
    },
    reload(w) { hear(w); w.shop = now(); load(w); listen(w, true); },
    another(w) { windows.splice(windows.indexOf(w), 1); window(); },
    pay() { windows.forEach(x => hear(x)); const id = one([...carts.keys(), null]); if (id) { carts.get(id).forEach(at => paid.add(at)); carts.delete(id); } },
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
      all.forEach(l => { const v = answer[l.id]; w.tote.hear(l.key, v, v.most < l.quantity ? v.most : 99); });
      if (asks(w)) return;
      meanwhile();
      const known = new Set(paid), done = w.tote.open().filter(id => !carts.has(id)); // The shop's answer: which of the carts are gone.
      if (done.length) { w.tote.load(); w.tote.paid(done); }
      if (!still()) return;
      const id = 'gid://shopify/Cart/' + ++clock, order = [...pieces(w).keys()];
      w.tote.begin(id);
      if (order.length !== all.reduce((sum, l) => sum + l.quantity, 0)) faults.push('another number of pieces than ordered');
      order.forEach(at => {
        const p = pieces(w).get(at) || {}, v = answer[p.id];
        if (!v || !sawIt(at, terms(v))) faults.push(`ordered at ${v && terms(v)}, seen at ${eye.get(at)}`);
        if (known.has(at)) faults.push('ordered again after it was paid');
        if (code.get(at) && code.get(at) !== v?.sku) faults.push('ordered under another code than it was chosen');
      });
      carts.set(id, new Set(order));
      if (chance(2)) acts.another(w);
    }
  };
  let inside = false;
  function meanwhile() { if (inside) return; inside = true; for (let i = chance(3); i; i--) step(); inside = false; }
  function step() {
    const w = one(windows), name = one(['choose', 'choose', 'number', 'takeOut', 'putBack', 'agree', 'agree', 'shop', 'shop', 'reload', 'another', 'pay', 'press', 'press', 'press']);
    if (inside && (name === 'press' || name === 'another')) return;
    told.push(name + windows.indexOf(w));
    acts[name](w);
    windows.forEach(x => hear(x, late ? chance(4) : Infinity));
  }

  if (old) { // The tote of the version before, perhaps with an order that is open.
    const rows = ['1', '2'].map(id => ({ ...truth[id], size: Object.values(truth[id].picks).join(', '), picks: undefined, sku: undefined, quantity: 1 + chance(3) }));
    disk.set('storeTote', JSON.stringify(rows));
    if (chance(2)) disk.set('storeCheckout', 'gid://shopify/Cart/1');
  }
  const first = new Map(disk);
  for (let i = 0; i < 3; i++) window(first); // Three windows of a browser that opens again take over the old tote at the same moment.
  windows.forEach(w => hear(w));
  if (old) { pieces(windows[0]).forEach((p, at) => see(at, terms(truth[p.id]))); if (disk.has('storeCheckout')) carts.set('gid://shopify/Cart/1', new Set(pieces(windows[0]).keys())); }
  for (let i = 0; i < steps; i++) step();

  windows.forEach(w => hear(w));
  const last = window(disk), done = last.tote.open().filter(id => !carts.has(id));
  if (done.length) last.tote.paid(done);
  const left = new Set(pieces(last).keys());
  if (room === Infinity) {
    eye.forEach((_, at) => { if (!left.has(at) && !out.has(at) && !paid.has(at)) faults.push('a piece got lost'); });
    left.forEach(at => { if (!eye.has(at)) faults.push('a piece that nobody chose'); if (paid.has(at)) faults.push('a paid piece came back'); if (!late && out.has(at)) faults.push('a piece that was taken out came back'); });
    const copy = JSON.parse(disk.get('storeTote') || '[]').reduce((sum, i) => sum + i.quantity, 0);
    if (!late && copy > left.size) faults.push(`the menu says ${copy} of ${left.size}`);
  }
  return { faults, told, orders: told.filter(x => x.startsWith('press')).length, begun: [...disk.keys()].filter(k => k.startsWith('storeOrder:')).length };
}

module.exports = { story, PIECE };
