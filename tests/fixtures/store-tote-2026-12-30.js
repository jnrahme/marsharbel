/* The tote belongs to the visitor. Every single piece he chooses lies in his browser by itself, as he saw it when he chose or confirmed it: options, code, price.
   So no window writes over another one, and an order that is paid takes out its own pieces and no others. What the shop says otherwise is heard, shown, and makes the
   line ask until he has looked. Nothing else he does agrees to it. This file knows neither the page nor the shop.
   Until March 2027 a window may still have the version before: one list and one cart for all. We speak its language, COPY, KEY, WAITS and GONE (AGENTS.md says what can go then). */
window.storeTote = (() => {
  const PIECE = 'storePiece:', ORDER = 'storeOrder:', NEW = 'storeTote2', COPY = 'storeTote', CART = 'gid://shopify/Cart/', WEEK = 7 * 864e5, MOST = 99;
  const KEY = 'cartId', WAITS = 'storeToteWaits', GONE = 'storeCheckout';
  const spare = new Map(), told = new Map(); // What the browser could not keep stays in this window. What the shop said, line by line.
  let pieces = new Map(), turn = 0, unsure = false, missed = null, bought = 0;

  const use = act => { try { return act(localStorage); } catch { return null; } };
  const stored = at => use(s => s.getItem(at)), write = (at, text) => { use(s => s.setItem(at, text)); return stored(at) === text; };
  function drop(at) { spare.delete(at); use(s => s.removeItem(at)); }
  function put(at, value) {
    const text = JSON.stringify(value), kept = write(at, text) || !!stored(NEW) && write(COPY, '[]') && write(at, text); // The number in the menu makes room.
    if (kept) spare.delete(at); else spare.set(at, text);
    return kept;
  }
  const names = start => [...new Set([...use(Object.keys) || [], ...spare.keys()])].filter(at => at.startsWith(start)).sort();
  const parse = text => { try { return JSON.parse(text); } catch { return null; } }, there = at => parse(stored(at)), read = at => parse(spare.get(at) ?? stored(at));

  const word = v => typeof v === 'string', cents = n => Math.round(n * 100), lineOf = p => p.handle + ' ' + p.id;
  const right = p => ['id', 'handle', 'name', 'currency'].every(k => word(p?.[k]) && p[k]) && ['size', 'sku', 'picture'].every(k => !p[k] || word(p[k])) && Number.isFinite(p.price) && p.price >= 0 && Object.values(p.picks || {}).every(word);
  const plain = ({ id, handle, name, size, picks, sku, price, currency, picture }) => ({ id, handle, name, size, picks, sku, price, currency, picture });
  const choice = p => Object.values(p.picks).join(', '), named = p => JSON.stringify(Object.entries(p.picks || {}).sort()), values = p => (p.picks ? choice(p) : p.size || '').split(', ').sort().join();
  const fits = (a, b) => (a.picks && b.picks ? named(a) === named(b) : values(a) === values(b)); // The version before knew only the values.
  const same = (p, v) => !p.ask && fits(p, v) && p.price === v.price && p.currency === v.currency;
  const order = (at, get = read) => { const o = get(at); return at.startsWith(ORDER + CART) && o?.at > 0 && Array.isArray(o.pieces) && o.pieces.every(p => word(p) && p.startsWith(PIECE)) ? o : null; };

  const rows = text => [].concat(parse(text)).filter(i => right(i) && Number.isInteger(i.quantity) && i.quantity > 0).map(i => ({ ...i, id: i.id.replace('!', '') }));
  const what = all => all.map(i => i.id + ' ' + i.quantity).sort().join();
  const keysOf = key => [...pieces].filter(([, p]) => lineOf(p) === key).map(([at]) => at), bare = id => id?.split('?')[0];
  function save(all) { // Until the old tote is taken over it is all or nothing: it stays where it is until the new one has room.
    const safe = stored(NEW);
    if (all.map(([at, value]) => put(at, value)).includes(false) && !safe) all.forEach(([at, value]) => { drop(at); spare.set(at, JSON.stringify(value)); });
  }
  function find(get) { // A piece that was paid never comes back, whoever still holds it.
    const paid = new Set(names(ORDER).map(at => order(at, get)).flatMap(o => (o?.paid ? o.pieces : [])));
    return new Map(names(PIECE).filter(at => !paid.has(at)).map(at => [at, get(at)]).filter(([, p]) => right(p)));
  }
  function meet(all, first, more) { // The list of the version before: all of it the first time, later what was added or taken out there. Nothing gets lost, but such a line asks (1), and what was taken out there stays away there (2). `held` is not for sale there. Several windows write the same.
    const lain = new Set(names(ORDER).map(at => order(at)).flatMap(o => o?.pieces || [])), start = first ? '0' : (Math.floor(Date.now() / 6e5) * 6e5).toString(36);
    const anew = !stored(GONE) && !all.some(i => i.of); // It has bought, and has begun a new list.
    return [...new Set([...all, ...pieces.values()].map(lineOf))].flatMap((key, line) => {
      const its = all.filter(i => lineOf(i) === key), i = its[0], most = Math.min(its.reduce((sum, i) => sum + i.quantity, 0), MOST), old = at => lain.has(at) && (anew || pieces.get(at).ask === 2 && !i?.of); // It may be paid, and is not what he chooses there now.
      const own = keysOf(key).sort((a, b) => old(a) - old(b)), free = own.filter(at => !old(at)).length;
      let k = 0;
      const next = () => { for (;;) { const at = PIECE + [start, String(line).padStart(3, '0'), i.id, String(k++).padStart(2, '0')].join('.'); if (!pieces.has(at) && !lain.has(at)) return at; } };
      return [...own.map((at, n) => [at, { ...pieces.get(at), ask: n < Math.min(most, free) ? pieces.get(at).ask === 2 ? 1 : pieces.get(at).ask : more && !old(at) ? pieces.get(at).ask : 2 }]), ...Array.from({ length: Math.max(0, most - free) }, () => [next(), { ...plain(i), ask: first ? undefined : 1 }])];
    });
  }
  function load() { // As any window may have left it.
    const first = !read(NEW);
    if (stored(NEW)) [...spare].sort().some(([at, text]) => !(write(at, text) && spare.delete(at))); // Perhaps there is room by now; first for the orders.
    pieces = find(read);
    const text = stored(COPY) ?? (Date.now() - bought < 3000 ? '[]' : null), list = rows(text), theirs = all => first || stored(NEW) && all[0]?.of !== what(all), bring = (...all) => { save([...meet(...all), [NEW, read(NEW) || 1]]); pieces = find(read); }; // Not as we have written it.
    if (missed && theirs(rows(missed))) bring(rows(missed), false, true); // It added something at the moment in which we wrote.
    missed = null;
    if (theirs(list) && (first || text !== '[]')) bring(list, first);
    else list.forEach(i => { // What was taken out there and put back looks as we had written it once.
      const own = keysOf(lineOf(i));
      if (own.every(at => pieces.get(at).ask === 2)) own.slice(0, i.quantity).forEach(at => keep(at, { ...pieces.get(at), ask: 1 }));
    });
    const gone = stored(GONE), key = stored(KEY), o = order(ORDER + gone), same = bare(key) === bare(gone); // A checkout begun there is noted like ours, and anew when something else lies in its cart.
    const lie = same || !key ? list.flatMap(i => keysOf(lineOf(i)).filter(at => !spare.has(at)).slice(0, i.quantity)) : [], whole = lie.length && lie.length === list.reduce((sum, i) => sum + i.quantity, 0);
    if (gone?.startsWith(CART) && (!o || !o.paid && same && !stored(WAITS) && whole && o.pieces.join() !== lie.join())) put(ORDER + gone, { at: Date.now(), pieces: lie });
    open();
    copy();
    unsure ||= read(NEW) === 2; // An order could not be noted, see below. Only his word in this window ends it.
  }
  function copy() { // For the menu and for the version before. Every window writes the same. `of` tells us whether somebody else has changed it, WAITS tells the other that its cart has to follow. A number with ! is counted and shown there, but the shop refuses it.
    if (!stored(NEW)) return;
    const all = new Map(), held = new Set();
    find(there).forEach(p => {
      const key = lineOf(p);
      if (p.held) held.add(key);
      if (p.ask !== 2) all.set(key, { ...plain(p), quantity: Math.min((all.get(key)?.quantity || 0) + 1, MOST) });
    });
    const list = [...all.values()], text = JSON.stringify(list.map((i, n) => ({ ...i, id: (held.has(lineOf(i)) ? '!' : '') + i.id, of: n || what(list) })));
    if (stored(COPY) === text) return;
    if (list.length && order(ORDER + stored(KEY))?.paid) drop(KEY); // It would take the new pieces for paid.
    use(s => s.setItem(WAITS, '1'));
    write(COPY, text) || write(COPY, '[]');
  }
  function lines() { // One line for every choice, in his order, as it is to be shown now. `asks`: the shop says something he has not seen.
    const all = new Map();
    pieces.forEach(p => all.set(lineOf(p), [...all.get(lineOf(p)) || [], p]));
    return [...all].map(([key, each]) => {
      const says = told.get(key), newest = each[each.length - 1], most = says ? says.most : MOST, quantity = Math.min(each.length, most);
      const now = most && says ? { ...newest, price: says.price, currency: says.currency, picks: says.picks, sku: newest.sku || says.sku, size: fits(newest, says) ? newest.size : choice(says) === newest.size ? Object.entries(says.picks).map(([k, v]) => k + ': ' + v).join(', ') : choice(says) } : newest; // The same words in other places: then the names of the choices are said too.
      return {
        ...plain(now), key, quantity, most, wanted: each.length, heard: !!says, codes: each.map(p => p.sku), asks: !!says && (unsure || quantity < each.length || each.some(p => !same(p, now))),
        cost: most && says ? cents(now.price) * quantity : each.reduce((sum, p) => sum + cents(p.price), 0)
      };
    });
  }

  const keep = (at, p) => { pieces.set(at, p); put(at, p); };
  function hear(key, v, most = MOST, fresh) { // An old piece without a code takes the first one it hears, and no later one.
    const n = v?.open ? Math.floor(most) : 0;
    told.set(key, n > 0 ? { price: v.price, currency: v.currency, picks: v.picks, sku: v.sku, most: n } : { most: 0 });
    keysOf(key).forEach((at, i) => {
      const p = pieces.get(at), fine = i < n && same({ ...p, ask: 0 }, v), next = { ...p, ...!p.sku && n > 0 && same(p, v) && { sku: v.sku, picks: v.picks }, ask: p.ask || (fine ? undefined : 1), held: !fine || p.held && (p.ask || !fresh) || undefined }; // What it says otherwise is asked about in every window, also later, and held until he has looked and it has said the same once more.
      if (JSON.stringify(next) !== JSON.stringify(p)) keep(at, next);
    });
    copy();
  }
  function add(p, n = 1) {
    n = Math.min(n, MOST - keysOf(lineOf(p)).length);
    for (let i = 0; i < n; i++) keep(PIECE + Date.now().toString(36) + String(turn++ % 1e4).padStart(4, '0') + Math.random().toString(36).slice(2, 8), plain(p));
    copy();
  }
  function take(key, leave = 0) { // The newest first. What was taken can be put back.
    const out = [...pieces].filter(([, p]) => lineOf(p) === key).slice(leave);
    out.forEach(([at]) => { pieces.delete(at); drop(at); });
    copy();
    return { out, unsure, orders: names(ORDER).filter(at => out.some(([p]) => order(at)?.pieces.includes(p))) };
  }
  function back(was) {
    const lost = was.orders.some(at => !order(at)); // It may be paid and forgotten by now.
    was.out.forEach(([at, p]) => put(at, lost ? { ...p, ask: 1, held: true } : p));
    if (was.unsure) put(NEW, 2);
    load();
  }
  function change(key, by) { // One more is chosen as the line stands there now.
    const l = lines().find(l => l.key === key);
    if (l) by > 0 ? add(l) : take(key, Math.max(1, l.quantity + by));
  }
  function agree() { // He has looked: from now on this is what he saw.
    lines().filter(l => l.asks).forEach(l => {
      take(l.key, l.quantity);
      pieces.forEach((p, at) => { if (lineOf(p) === l.key) keep(at, { ...plain({ ...p, price: l.price, currency: l.currency, picks: l.picks, size: l.size, sku: p.sku || l.sku }), held: p.held }); });
    });
    if (unsure) put(NEW, 1);
    unsure = false;
    copy();
  }

  function begin(id) { // Which pieces lie in which checkout.
    const at = ORDER + id, all = { at: Date.now(), pieces: [...pieces.keys()] };
    if (put(at, all)) { if (stored(NEW)) [[KEY, id], [GONE, id], [COPY, '[]']].forEach(([at, text]) => write(at, text)); } // The version before shares this cart from now on, and so does not sell it once more.
    else {
      write(COPY, '[]'); // No room, not even for this line. One digit always fits: he is asked about everything when he comes back.
      put(NEW, 2);
      pieces.forEach((p, key) => put(key, p) || put(key, { ...p, picture: undefined }));
      if (put(at, all) || !stored(NEW)) put(NEW, 1);
    }
    copy();
  }
  function open() { // Orders that may be paid by now. After a week nobody knows whether a cart was paid or only grew old.
    return names(ORDER).filter(at => {
      const o = order(at), old = !o || Date.now() - o.at > WEEK;
      if (old) {
        o?.pieces.forEach(o.paid ? drop : at => { const p = pieces.get(at); if (p) keep(at, { ...p, ask: p.ask || 1, held: true }); }); // So he is asked.
        drop(at);
        if (at === ORDER + stored(GONE)) drop(GONE);
      }
      return !old && !o.paid;
    }).map(at => at.slice(ORDER.length));
  }
  function paid(ids) {
    load();
    ids.map(id => ORDER + id).forEach(at => {
      const o = order(at);
      if (!o) return;
      o.pieces.forEach(drop);
      put(at, { ...o, at: Date.now(), paid: 1 });
    });
    load();
  }
  function forget(at, text, was) { // Another window has written there. The version before takes GONE away when that checkout was paid.
    if (at) spare.delete(at); else spare.clear();
    if (at === COPY && text !== stored(COPY)) missed = text;
    if (at !== GONE || !was || text) return;
    bought = Date.now(); // It takes its list away right after this. What we write in between it takes away too, and that is not him taking things out.
    if (stored(NEW) && !stored(COPY)) write(COPY, '[]'); // It has cleared its list because it bought, not because he took something out.
    paid([was]);
  }
  const safe = () => ![...spare.keys()].some(at => at.startsWith(PIECE)); // All kept?

  return { load, lines, hear, add, take, back, change, agree, begin, open, paid, forget, safe, fits, named, choice, lineOf };
})();
