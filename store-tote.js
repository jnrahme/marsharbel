/* The tote belongs to the visitor. Every single piece he chooses lies in his browser by itself, as he saw it when he chose or confirmed it: options, code, price.
   So no window writes over another one, and an order that is paid takes out its own pieces and no others. What the shop says otherwise is heard, shown, and makes the
   line ask until he has looked. Nothing else he does agrees to it. This file knows neither the page nor the shop. */
window.storeTote = (() => {
  const PIECE = 'storePiece:', ORDER = 'storeOrder:', NEW = 'storeTote2', COPY = 'storeTote', OLD = 'storeCheckout', CART = 'gid://shopify/Cart/', WEEK = 6e8, MOST = 99;
  const spare = new Map(), told = new Map(); // What the browser could not keep stays in this window. What the shop said, line by line.
  let pieces = new Map(), turn = 0, unsure = false;

  const use = act => { try { return act(localStorage); } catch { return null; } };
  const stored = at => use(s => s.getItem(at));
  function drop(at) { spare.delete(at); use(s => s.removeItem(at)); }
  function put(at, value) {
    const text = JSON.stringify(value), write = () => { use(s => s.setItem(at, text)); return stored(at) === text; };
    let kept = write();
    if (!kept && at !== COPY && stored(NEW)) { drop(COPY); kept = write(); } // The number in the menu makes room.
    if (kept) spare.delete(at); else spare.set(at, text);
    return kept;
  }
  const names = start => [...new Set([...use(Object.keys) || [], ...spare.keys()])].filter(at => at.startsWith(start)).sort();
  const read = at => { try { return JSON.parse(spare.get(at) ?? stored(at)); } catch { return null; } };

  const word = v => typeof v === 'string', cents = n => Math.round(n * 100), lineOf = p => p.handle + ' ' + p.id;
  const right = p => ['id', 'handle', 'name', 'currency'].every(k => word(p?.[k]) && p[k]) && ['size', 'sku', 'picture'].every(k => !p[k] || word(p[k])) && Number.isFinite(p.price) && p.price >= 0 && Object.values(p.picks || {}).every(word);
  const plain = ({ id, handle, name, size, picks, sku, price, currency, picture }) => ({ id, handle, name, size, picks, sku, price, currency, picture });
  const choice = p => Object.values(p.picks).join(', '), named = p => JSON.stringify(Object.entries(p.picks || {}).sort()), values = p => (p.picks ? choice(p) : p.size || '').split(', ').sort().join();
  const fits = (a, b) => (a.picks && b.picks ? named(a) === named(b) : values(a) === values(b)); // The version before knew only the values.
  const same = (p, v) => fits(p, v) && p.price === v.price && p.currency === v.currency;
  const order = at => { const o = read(at); return at.startsWith(ORDER + CART) && o?.at > 0 && Array.isArray(o.pieces) && o.pieces.every(p => word(p) && p.startsWith(PIECE)) ? o : null; };

  function adopt() { // Once: what the version before had kept. Two windows that do it together write the same.
    if (read(NEW)) return;
    const all = [], cart = stored(OLD), long = (n, letters) => String(n).padStart(letters, '0');
    [].concat(read(COPY)).filter(i => right(i) && Number.isInteger(i.quantity) && i.quantity > 0).forEach((i, line) => {
      for (let n = 0; n < Math.min(i.quantity, MOST); n++) all.push([PIECE + '0' + long(line, 3) + long(n, 2), plain(i)]);
    });
    if (cart?.startsWith(CART) && all.length) all.push([ORDER + cart, { at: Date.now(), pieces: all.map(([at]) => at) }]);
    all.push([NEW, 1]);
    if (all.map(([at, value]) => put(at, value)).includes(false)) all.forEach(([at, value]) => { drop(at); spare.set(at, JSON.stringify(value)); }); // No room: the old tote stays where it is.
  }
  function load() { // As any window may have left it. A piece that was paid never comes back, whoever still holds it.
    adopt();
    const paid = new Set(names(ORDER).map(order).flatMap(o => (o?.paid ? o.pieces : [])));
    unsure ||= read(NEW) === 2; // An order could not be noted, see below. Only his word in this window ends it.
    pieces = new Map(names(PIECE).filter(at => !paid.has(at)).map(at => [at, read(at)]).filter(([, p]) => right(p)));
  }
  function copy() { // For the number in the menu, and for the version before, should it ever have to come back.
    if (!stored(NEW)) return;
    const all = lines().filter(l => l.quantity).map(l => ({ ...plain(l), quantity: l.quantity }));
    if (!all.length || !put(COPY, all)) drop(COPY);
  }
  function lines() { // One line for every choice, in his order, as it is to be shown now. `asks`: the shop says something he has not seen.
    const all = new Map();
    pieces.forEach(p => all.set(lineOf(p), [...all.get(lineOf(p)) || [], p]));
    return [...all].map(([key, each]) => {
      const says = told.get(key), newest = each[each.length - 1], most = says ? says.most : MOST, quantity = Math.min(each.length, most);
      const now = most && says ? { ...newest, price: says.price, currency: says.currency, picks: says.picks, sku: newest.sku || says.sku, size: fits(newest, says) ? newest.size : choice(says) } : newest;
      return {
        ...plain(now), key, quantity, most, wanted: each.length, heard: !!says, codes: each.map(p => p.sku), asks: !!says && (unsure || quantity < each.length || each.some(p => !same(p, now))),
        cost: most && says ? cents(now.price) * quantity : each.reduce((sum, p) => sum + cents(p.price), 0)
      };
    });
  }

  const keep = (at, p) => { pieces.set(at, p); put(at, p); };
  function hear(key, v, most = MOST) { // An old piece without a code takes the first one it hears, and no later one.
    const n = v?.open ? Math.floor(most) : 0;
    told.set(key, n > 0 ? { price: v.price, currency: v.currency, picks: v.picks, sku: v.sku, most: n } : { most: 0 });
    if (n > 0) pieces.forEach((p, at) => { if (!p.sku && lineOf(p) === key && same(p, v)) keep(at, { ...p, sku: v.sku, picks: v.picks }); });
  }
  function add(p, n = 1) {
    const room = MOST - [...pieces.values()].filter(x => lineOf(x) === lineOf(p)).length;
    for (let i = 0; i < Math.min(n, room); i++) keep(PIECE + Date.now().toString(36) + String(turn++ % 1e4).padStart(4, '0') + Math.random().toString(36).slice(2, 8), plain(p));
    copy();
  }
  function take(key, leave = 0) { // The newest first. What was taken can be put back.
    const out = [...pieces].filter(([, p]) => lineOf(p) === key).slice(leave);
    out.forEach(([at]) => { pieces.delete(at); drop(at); });
    copy();
    return { out, unsure };
  }
  function back(was) {
    was.out.forEach(([at, p]) => put(at, p));
    if (was.unsure) put(NEW, 2);
    load();
    copy();
  }
  function change(key, by) { // One more is chosen as the line stands there now.
    const l = lines().find(l => l.key === key);
    if (l) by > 0 ? add(l) : take(key, Math.max(1, l.quantity + by));
  }
  function agree() { // He has looked: from now on this is what he saw.
    lines().filter(l => l.asks).forEach(l => {
      take(l.key, l.quantity);
      pieces.forEach((p, at) => { if (lineOf(p) === l.key) keep(at, { ...p, price: l.price, currency: l.currency, picks: l.picks, size: l.size, sku: p.sku || l.sku }); });
    });
    if (unsure) put(NEW, 1);
    unsure = false;
    copy();
  }

  function begin(id) { // Which pieces lie in which checkout.
    const at = ORDER + id, all = { at: Date.now(), pieces: [...pieces.keys()] };
    if (put(at, all)) return;
    drop(COPY); // No room at all, not even for this line. One digit always fits: he is asked about everything when he comes back.
    put(NEW, 2);
    pieces.forEach((p, key) => put(key, p) || put(key, { ...p, picture: undefined }));
    if (put(at, all) || !stored(NEW)) put(NEW, 1);
  }
  function open() { // Orders that were begun and may be paid by now. After a week nobody knows whether a cart was paid or only grew old.
    return names(ORDER).filter(at => {
      const o = order(at), old = !o || Date.now() - o.at > WEEK;
      if (old) { if (o?.paid) o.pieces.forEach(drop); drop(at); }
      return !old && !o.paid;
    }).map(at => at.slice(ORDER.length));
  }
  function paid(ids) {
    ids.map(id => ORDER + id).forEach(at => {
      const o = order(at);
      if (!o) return;
      o.pieces.forEach(drop);
      put(at, { ...o, at: Date.now(), paid: 1 });
    });
    load();
    copy();
  }
  const forget = at => (at ? spare.delete(at) : spare.clear()); // Another window has written there.

  return { load, lines, hear, add, take, back, change, agree, begin, open, paid, forget, fits, named, choice, lineOf };
})();
