/* The tote belongs to the visitor. Every single piece he chooses lies in his browser by itself, as he saw it when he chose or confirmed it: options, code, price.
   So no window writes over another one, and an order that is paid takes out its own pieces and no others. What the shop says otherwise is heard, shown, and makes the
   line ask until he has looked. Nothing else he does agrees to it. This file knows neither the page nor the shop.
   Until March 2027 a window may still have the version before: one list and one cart for all. We speak its language, COPY, KEY, WAITS and GONE (AGENTS.md says what can go then). */
window.storeTote = (() => {
  const PIECE = 'storePiece:', ORDER = 'storeOrder:', NEW = 'storeTote2', COPY = 'storeTote', CART = 'gid://shopify/Cart/', WEEK = 7 * 864e5, MOST = 99;
  const KEY = 'cartId', WAITS = 'storeToteWaits', GONE = 'storeCheckout';
  const spare = new Map(), told = new Map(); // What the browser could not keep stays in this window. What the shop said, line by line.
  let pieces = new Map(), turn = 0, unsure = false, missed = null, opened = false;

  // Keep the exact list observed beside a checkout, one tentative read, and edits arriving after payment.
  let shared = null, missing = null, edits = null, observed = null, acknowledged = null, pending = null;
  const use = act => { try { return act(localStorage); } catch { return null; } };
  const stored = at => use(s => s.getItem(at));
  // A window receives no storage events for its own additions, removals or Undo.
  // Only in-memory bookkeeping uses an underscore prefix. Stored fields and the public API keep their names.
  let legacyPayment = null;
  function write(at, text) {
    use(s => s.setItem(at, text));
    const kept = stored(at) === text;
    if (kept && at.startsWith(PIECE)) legacyPayment?.keys.add(at);
    return kept;
  }
  function drop(at) {
    spare.delete(at);
    use(s => s.removeItem(at));
    legacyPayment?.keys.delete(at);
  }
  function defer(at, text) {
    const before = spare.has(at) ? spare.get(at).before : stored(at);
    spare.set(at, { text, before });
  }
  function put(at, value) {
    const text = JSON.stringify(value), kept = write(at, text) || !!stored(NEW) && write(COPY, '[]') && write(at, text); // The number in the menu makes room.
    if (kept) spare.delete(at); else defer(at, text);
    return kept;
  }
  const names = start => [...new Set([...use(Object.keys) || [], ...spare.keys()])].filter(at => at.startsWith(start)).sort();
  const parse = text => { try { return JSON.parse(text); } catch { return null; } }, there = at => parse(stored(at)), read = at => parse(spare.get(at)?.text ?? stored(at));

  const word = v => typeof v === 'string', cents = n => Math.round(n * 100), lineOf = p => p.handle + ' ' + p.id;
  const right = p => ['id', 'handle', 'name', 'currency'].every(k => word(p?.[k]) && p[k]) && ['size', 'sku', 'picture'].every(k => !p[k] || word(p[k])) && Number.isFinite(p.price) && p.price >= 0 && Object.values(p.picks || {}).every(word);
  const plain = ({ id, handle, name, size, picks, sku, price, currency, picture }) => ({ id, handle, name, size, picks, sku, price, currency, picture });
  const choice = p => Object.values(p.picks).join(', '), named = p => JSON.stringify(Object.entries(p.picks || {}).sort()), values = p => (p.picks ? choice(p) : p.size || '').split(', ').sort().join();
  const fits = (a, b) => (a.picks && b.picks ? named(a) === named(b) : values(a) === values(b)); // The version before knew only the values.
  const same = (p, v) => !p.ask && fits(p, v) && p.price === v.price && p.currency === v.currency;
  const pieceKey = key => word(key) && key.startsWith(PIECE);
  const order = (at, get = read) => { const o = get(at); return at.startsWith(ORDER + CART) && o?.at > 0 && Array.isArray(o.pieces) && o.pieces.every(pieceKey) ? o : null; };

  const rows = text => [].concat(parse(text)).filter(i => right(i) && Number.isInteger(i.quantity) && i.quantity > 0).map(i => ({ ...i, id: i.id.replace('!', '') }));
  const what = all => all.map(i => i.id + ' ' + i.quantity).sort().join();
  const stamped = list => list[0]?.of === what(list);
  const keysOf = key => [...pieces].filter(([, p]) => lineOf(p) === key).map(([at]) => at), bare = id => id?.split('?')[0];
  function save(all) { // Until the old tote is taken over it is all or nothing: it stays where it is until the new one has room.
    const safe = stored(NEW);
    if (all.map(([at, value]) => put(at, value)).includes(false) && !safe) all.forEach(([at, value]) => { drop(at); defer(at, JSON.stringify(value)); });
  }
  function find(get) { // A piece that was paid never comes back, whoever still holds it.
    const paid = new Set(names(ORDER).map(at => order(at, get)).flatMap(o => (o?.paid ? o.pieces : [])));
    return new Map(names(PIECE).filter(at => !paid.has(at)).map(at => [at, get(at)]).filter(([, p]) => right(p)));
  }
  function meet(all, first, more, checkout = stored(GONE)) { // The list of the version before: all of it the first time, later what was added or taken out there. Nothing gets lost, but such a line asks (1), and what was taken out there stays away there (2). `held` is not for sale there. Several windows write the same.
    const lain = new Set(names(ORDER).map(at => order(at)).flatMap(o => o?.pieces || [])), start = first ? '0' : (Math.floor(Date.now() / 6e5) * 6e5).toString(36);
    const anew = !checkout && !all.some(i => i.of); // It has bought, and has begun a new list.
    return [...new Set([...all, ...pieces.values()].map(lineOf))].flatMap((key, line) => {
      const its = all.filter(i => lineOf(i) === key), i = its[0], most = Math.min(its.reduce((sum, i) => sum + i.quantity, 0), MOST);
      const own = keysOf(key), fresh = own.some(k => !lain.has(k) && pieces.get(k).ask !== 2);
      // The old plus button keeps the row's stamp. A new choice of the same size
      // must not reuse an item still waiting for an earlier payment to settle.
      const old = at => lain.has(at) && (anew || pieces.get(at).ask === 2 && (!i?.of || fresh));
      own.sort((a, b) => old(a) - old(b));
      const free = own.filter(at => !old(at)).length;
      let k = 0;
      const next = () => { for (;;) { const at = PIECE + [start, String(line).padStart(3, '0'), i.id, String(k++).padStart(2, '0')].join('.'); if (!pieces.has(at) && !lain.has(at)) return at; } };
      // Undo in an older tab can replace a new choice with a paid row. A numeric
      // stamp is the old row index. Moving earlier, or sharing this size with an
      // unsettled purchase, makes an increase ambiguous even after a reload.
      const warning = (Number.isInteger(i?.of) && i.of > line ||
        fresh && i?.of && free < own.length) && { held: 1 };
      const listed = own.map((at, n) => {
        const p = pieces.get(at);
        if (n >= free || n >= most && !more) return [at, { ...p, ask: 2 }];
        if (n < most && p.ask === 2) return [at, { ...p, ask: 1, ...warning }];
        return [at, p];
      });
      return [...listed, ...Array.from({ length: Math.max(0, most - free) }, () => [next(), {
        ...plain(i), ask: first ? undefined : 1, ...warning
      }])];
    });
  }
  function sameOrder(last) {
    const o = order(ORDER + last.id);
    return o && (o.paid || o.at === last.at) && o.pieces.length === last.keys.length &&
      o.pieces.every((k, n) => k === last.keys[n]) && Date.now() - o.at <= WEEK ? o : null;
  }
  function matches(last, o = last && sameOrder(last)) {
    if (!last?._later || missed || stored(KEY) || stored(GONE) || stored(NEW) !== '1') return false;
    if (!o) return false;
    const actual = find(there);
    for (const [k, before] of last.pieces) {
      if (o.paid && o.pieces.includes(k)) continue;
      if (JSON.stringify(actual.get(k)) !== before || spare.has(k)) return false;
      actual.delete(k);
    }
    return !actual.size;
  }
  function remember(text, items) {
    const id = stored(GONE), o = order(ORDER + id);
    if (shared && !shared.paid && !stored(KEY) && (!id || id === shared.id)) return;
    shared = null;
    if (!o?.pieces.length || o.paid || bare(stored(KEY)) !== bare(id) || stored(COPY) !== text || text === '[]') return;
    if (o.pieces.every(k => items.has(k))) {
      shared = {
        id, at: o.at, keys: o.pieces, text,
        _later: stored(WAITS) === '1' && o.pieces.length < items.size,
        pieces: [...items].map(([k, p]) => [k, JSON.stringify(p)])
      };
    }
  }
  function pendingEdit(last, list) {
    const id = stored(GONE), key = stored(KEY);
    if (id || key) return id === last.id && bare(key) === bare(id);
    const original = sameOrder(last);
    if (!original || original.paid || list.some(p => p.of)) return false;
    // An old Add replaces the row before its checkout clears. The notification may still be queued.
    // Attribute only the overlapping quantities. A new list after payment has its own COPY event.
    return rows(last.text).some(before => list.some(p => lineOf(p) === lineOf(before) &&
      same(p, before) && p.quantity > before.quantity));
  }
  // A newly opened tab can land between the old tab's list write and its waiting flag.
  // Keep the previous order until that exact list settles. Another tab may hear the flag first.
  let initial = null, cleared = null, paused = false;
  function checkInitial() {
    if (!initial) return;
    const { id, text, at } = initial, o = order(ORDER + id), now = stored(COPY);
    // Current tabs write the new piece before the waiting flag and the list after it.
    // Their flag is independent of the legacy quantity we observed when opening.
    if (!o || o.paid || o.at !== at || !Array.isArray(o.previous) || (now && now !== text) ||
        stored(GONE) && stored(GONE) !== id || stored(KEY) && bare(stored(KEY)) !== bare(id)) {
      initial = null;
    } else if (initial._snapshot !== JSON.stringify([...find(there)])) {
      initial = null;
      if (now === text && stored(GONE) === id && bare(stored(KEY)) === bare(id)) return text;
    } else if (initial._wait || stored(WAITS) === '1') {
      if (o.previous.every(pieceKey)) put(ORDER + id, { at, pieces: o.previous });
      initial = null;
    }
  }
  function beforeRemoval(was) {
    // Payment can clear the old cart between a completed sync and our scheduled read.
    // Record its last confirmed quantities before handling the separate payment notice.
    if (observed?._done && observed.id === was && was &&
        !stored(KEY) && !stored(WAITS) && stored(NEW) === '1') {
      const gone = stored(GONE), current = stored(COPY), o = order(ORDER + was);
      if ((!gone || gone === was) && (current === null || current === observed.text) &&
          o && !o.paid && Date.now() - o.at <= WEEK) refresh(observed);
    }
  }
  function load(settling = false) {
    const stale = checkInitial();
    if (cleared) {
      const id = cleared;
      cleared = initial = null;
      return paid([id]);
    }
    const last = observed?.id || initial?.id || acknowledged?.id || pending?.id || shared?.id;
    // A local storage clear sends no event to this tab. Only pause for a
    // checkout that still has an unpaid order while an older tab removes its keys.
    const previous = !settling && !paused && last && !stored(KEY) && order(ORDER + last);
    paused = !!(previous && !previous.paid && (!stored(GONE) || stored(GONE) === last));
    if (paused) {
      pieces = find(read);
      return;
    }
    beforeRemoval(observed?.id);
    refresh(null, stale);
  }
  function refresh(completed, stale) { // As any window may have left it.
    const first = !read(NEW);
    // A read can precede the other tab's storage event. Never replay a warning
    // onto a piece it removed or changed. New local choices still have no prior value.
    for (const [at, { before }] of spare) {
      if (at.startsWith(PIECE) && stored(at) !== before) spare.delete(at);
    }
    if (stored(NEW)) [...spare].sort().some(([at, { text }]) => !(write(at, text) && spare.delete(at))); // Perhaps there is room by now; first for the orders.
    pieces = find(read);
    if (stored(KEY) || stored(GONE)) edits = null;
    // The last confirmed list is still part of the old checkout until the older window clears it.
    if (completed) acknowledged = completed;
    // Never import the superseded list between another tab's piece update and its new copy.
    const current = completed?.text ?? stored(COPY);
    const text = stale && stale === current ? '[]' : current;
    if (acknowledged && (text !== acknowledged.text || stored(KEY) || stored(GONE) && stored(GONE) !== acknowledged.id)) acknowledged = null;
    const list = rows(text), theirs = all => first || stored(NEW) && !stamped(all);
    if (pending && (stored(KEY) && bare(stored(KEY)) !== bare(pending.id) || stored(GONE) && stored(GONE) !== pending.id)) pending = null;
    if (shared && theirs(list) && text && stored(WAITS) === '1' && pendingEdit(shared, list)) pending = { ...shared, text };
    const bring = (items, initial, more) => {
      const source = more ? missed : text;
      const checkout = completed?.id ?? acknowledged?.id ?? (pending?.text === source ? pending?.id : undefined);
      save([...meet(items, initial, more, checkout), [NEW, read(NEW) || 1]]);
      pieces = find(read);
    };
    // A missing list alone never proves payment. Ask and leave storage alone for one read.
    missing = text === null && matches(shared) ? shared : null;
    if (missing) { shared = null; return; }
    // A temporary empty copy makes room for a write. Importing it can make two full tabs
    // keep clearing and rebuilding each other's lists even though no item was added.
    const delayed = missed && rows(missed);
    if (delayed?.length && theirs(delayed)) bring(delayed, false, true);
    missed = null;
    if (theirs(list) && (first || text !== '[]')) bring(list, first);
    else list.forEach(i => { // What was taken out there and put back looks as we had written it once.
      const own = keysOf(lineOf(i));
      if (own.every(at => pieces.get(at).ask === 2)) own.slice(0, i.quantity).forEach(at => keep(at, { ...pieces.get(at), ask: 1 }));
    });
    const gone = completed?.id ?? stored(GONE), key = completed?.id ?? stored(KEY), o = order(ORDER + gone), same = bare(key) === bare(gone); // A checkout begun there is noted like ours, and anew when something else lies in its cart.
    const lie = same || !key ? list.flatMap(i => keysOf(lineOf(i)).filter(at => !spare.has(at)).slice(0, i.quantity)) : [], whole = lie.length && lie.length === list.reduce((sum, i) => sum + i.quantity, 0);
    // The older page writes the list before it marks the cart as waiting. Its original quantity stamp
    // can survive a real sync, so accept that exact list after the matching wait has ended.
    // A newly opened page did not hear the older page finish syncing while it was away.
    // Only a matching live cart without a wait can update an existing checkout below.
    const cold = !opened && !observed && !stored(WAITS) && theirs(list) && stored(COPY) === text && !spare.size;
    const confirmed = observed?._done && observed.id === gone && observed.text === text;
    const synced = cold || !theirs(list) || confirmed;
    opened = true;
    if (!synced && o && !o.paid && same && whole) {
      if (observed?.id !== gone || observed.text !== text) observed = { id: gone, text, _awaitingList: !stored(WAITS) };
      else if (stored(WAITS) === '1') observed._awaitingList = false;
    } else observed = null;
    if (gone?.startsWith(CART) && (!o || !o.paid && same && !stored(WAITS) && synced && whole && o.pieces.join() !== lie.join())) {
      const at = Date.now(), previous = cold && o ? o.pieces : undefined;
      const kept = put(ORDER + gone, { at, pieces: lie, previous });
      if (previous && (!kept || stored(COPY) !== text)) put(ORDER + gone, o);
    } else if (confirmed && o?.previous && !o.paid && same && !stored(WAITS) && whole) {
      // This is now the reference quantity for the next edit.
      put(ORDER + gone, { at: o.at, pieces: o.pieces });
      initial = null;
    }
    if (cold && gone && same && whole && !stored(WAITS)) {
      const current = order(ORDER + gone);
      if (current?.previous && !current.paid && stored(COPY) === text) {
        initial = { id: gone, text, at: current.at, _snapshot: JSON.stringify([...find(there)]) };
        observed = { id: gone, text };
      }
    }
    if (completed) return;
    const replayed = legacyPayment?._replayed ||
      ((!current || current === '[]') && legacyPayment?._removed?.keys);
    if (replayed) {
      // Only the original pieces ask. A replacement of the same size has a new key.
      for (const k of replayed) {
        const p = pieces.get(k);
        if (p && p.ask !== 2) keep(k, { ...p, ask: 2 });
      }
      legacyPayment._replayed = null;
    }
    open();
    // A Dec 29 tab derives the shared warning from the pieces. If we changed only
    // the list prefix, the two versions would keep undoing each other's writes.
    if (stored(NEW) === '2') pieces.forEach((p, at) => {
      if (!p.ask || !p.held) keep(at, { ...p, ask: p.ask || 1, held: 1 });
    });
    copy();
    unsure ||= read(NEW) === 2; // An order could not be noted, see below. Only his word in this window ends it.
  }
  function copy() { // For the menu and for the version before. Every window writes the same. `of` tells us whether somebody else has changed it, WAITS tells the other that its cart has to follow. A number with ! is counted and shown there, but the shop refuses it.
    if (!stored(NEW) || missing || paused) return;
    const all = new Map(), held = new Set();
    const items = find(there);
    items.forEach(p => {
      const key = lineOf(p);
      if (p.held) held.add(key);
      if (p.ask !== 2) all.set(key, { ...plain(p), quantity: Math.min((all.get(key)?.quantity || 0) + 1, MOST) });
    });
    const uncertain = stored(NEW) === '2'; // Only the shared flag belongs here. A window can still be waiting for its own confirmation.
    const list = [...all.values()], text = JSON.stringify(list.map((i, n) => ({ ...i, id: (uncertain || held.has(lineOf(i)) ? '!' : '') + i.id, of: n || what(list) })));
    // Do not replace an unchanged legacy list or restart its wait while its completion is still in flight.
    if (observed?.id && !observed._done && observed.id === stored(GONE) &&
        bare(stored(KEY)) === bare(observed.id) && !uncertain && !held.size && stored(COPY) === observed.text) {
      const old = rows(observed.text);
      if (old.length === list.length && old.every(p => {
        const current = all.get(lineOf(p));
        return current && p.quantity === current.quantity && same(p, current);
      })) return;
    }
    if (stored(COPY) === text) return remember(text, items);
    initial = null;
    if (list.length && order(ORDER + stored(KEY))?.paid) drop(KEY); // It would take the new pieces for paid.
    use(s => s.setItem(WAITS, '1'));
    write(COPY, text) || write(COPY, '[]');
    remember(text, items);
  }
  function lines() { // One line for every choice, in his order, as it is to be shown now. `asks`: the shop says something he has not seen.
    const all = new Map();
    pieces.forEach(p => all.set(lineOf(p), [...all.get(lineOf(p)) || [], p]));
    return [...all].map(([key, each]) => {
      const says = told.get(key), newest = each[each.length - 1], most = says ? says.most : MOST, quantity = Math.min(each.length, most);
      const now = most && says ? { ...newest, price: says.price, currency: says.currency, picks: says.picks, sku: newest.sku || says.sku, size: fits(newest, says) ? newest.size : choice(says) === newest.size ? Object.entries(says.picks).map(([k, v]) => k + ': ' + v).join(', ') : choice(says) } : newest; // The same words in other places: then the names of the choices are said too.
      return {
        ...plain(now), key, quantity, most, wanted: each.length, heard: !!says, codes: each.map(p => p.sku), asks: !!says && (!!missing || paused || unsure || quantity < each.length || each.some(p => !same(p, now))),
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
    legacyPayment = null;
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
  function markPaid(ids) {
    ids.map(id => ORDER + id).forEach(at => {
      const o = order(at);
      if (!o) return;
      o.pieces.forEach(drop);
      put(at, { pieces: o.pieces, at: Date.now(), paid: 1 });
    });
  }
  function paid(ids) {
    load(true);
    markPaid(ids);
    // A legacy refresh can reorder the same rows, leaving the quantity stamp on a different row.
    // Publish the remaining pieces before another read can import that same paid list again.
    if (observed?.id && ids.includes(observed.id) && order(ORDER + observed.id)?.paid &&
        observed.id === stored(GONE) && bare(stored(KEY)) === bare(observed.id) && observed.text === stored(COPY)) {
      observed = null;
      copy();
    }
    load(true);
  }
  // The older page may still be editing the list it saw before payment. One quantity can include both
  // an ordered piece and a later addition of the same size. Account for each ordered piece exactly once.
  function unpaid(text, last) {
    const bought = new Map();
    for (const [k, value] of last.pieces) if (last.keys.includes(k)) {
      const key = lineOf(parse(value));
      bought.set(key, (bought.get(key) || 0) + 1);
    }
    return JSON.stringify(rows(text).map(p => {
      const key = lineOf(p), count = bought.get(key) || 0;
      bought.set(key, Math.max(0, count - p.quantity));
      return { ...p, of: undefined, quantity: p.quantity - count };
    }).filter(p => p.quantity > 0));
  }
  function seeList(last, was, text) {
    const current = stored(COPY);
    if (last?.paid && text === null && was === last.text && current === null && matches(last)) write(COPY, '[]');
    if (edits && edits.text === was && was !== '[]') {
      if (text) {
        missed = unpaid(text, edits);
        edits.text = text;
      } else edits = null;
    } else {
      edits = null;
      if (text !== current || text && last && last.text === was && !last.paid) missed = text;
    }
    if (text !== last?.text) shared = missing = null;
  }
  // An older tab can put back an item removed just after a purchase.
  // A Dec 30 copy sets the wait flag before the list. Undo writes the list first.
  // The first removal belongs to the checkout. Later ones are shopper actions.
  function observePayment(payment, at, text, was) {
    const removal = payment._removed;
    if (at.startsWith(PIECE)) {
      // A read can already see a future change. Use the order in the event queue.
      if (text) payment.keys.add(at);
      else payment.keys.delete(at);
      if (!text || (parse(was)?.ask && !parse(text)?.ask)) {
        // Respect the other window taking out or explicitly confirming a piece.
        removal?.keys.delete(at);
        payment._replayed?.delete(at);
      }
    }
    if (at === WAITS && removal) removal._copying = text === '1';
    if (at !== COPY) return;

    // A newer tab can hide the old line before this one sees the event.
    // It may have published a fresh choice since, even one of the same size.
    if (removal?._copying && (text === removal.text || text === '[]' && stored(COPY) === text)) payment._replayed = removal.keys;
    payment._removed = null;
    // During an outstanding request two legacy removals can share one wait
    // flag. Their intermediate list still has the original quantity stamp.
    const before = rows(was);
    if (stamped(before)) payment._full = was;
    if (text) return;
    if (was && payment._cleared) {
      if (before.length) was = payment._full || was;
      // Local additions can be newer than this event. Only the oldest matching
      // pieces, up to the quantities removed, belong to it. An already empty
      // copy can carry warnings left by a previous tab but no new choice.
      const list = rows(was), keys = new Set(), empty = stored(COPY) === '[]';
      for (const k of payment.keys) {
        const p = there(k);
        if (!p) continue;
        if (was === '[]' && p.ask === 2) keys.add(k);
        const line = (empty || p.ask !== 2) && list.find(i => i.quantity && lineOf(i) === lineOf(p));
        if (line) { keys.add(k); line.quantity--; }
      }
      // An already-set wait flag emits no event. In that case a stamped
      // Undo can be identical to an automatic copy. Keep it for review.
      payment._removed = { text: was, keys, _copying: true };
    }
    payment._full = null;
    payment._cleared = true;
  }
  function forget(at, text, was) { // Another window has written there.
    // A delayed reply may assign a cart ID between the removal and this
    // window's next load. Only a new checkout supersedes the previous one.
    if (!at || at === GONE && text) legacyPayment = null;
    if (!at) {
      spare.clear();
      initial = cleared = null;
      paused = false;
      shared = missing = edits = missed = observed = acknowledged = pending = null;
      return;
    }
    spare.delete(at);
    // A current tab sets its wait *before* replacing the list. Read the pair together at
    // the next load or on checkout removal. A changed list supersedes our observation.
    if (initial) {
      if (at === WAITS) initial._wait = text === '1' || was === '1' && cleared === initial.id;
      if (at === COPY && text && text !== initial.text) initial = null;
      if (at === KEY && !text || at === GONE && !text) checkInitial();
    }
    const last = missing || shared;
    if (legacyPayment) observePayment(legacyPayment, at, text, was);
    if (at === COPY) {
      // A pending Add includes quantities from the prior cart, even if it replaced the only row.
      // Keep that relationship without recording the new quantities as part of the checkout.
      const from = last?.text === was ? last : pending && (pending.text === was || pending.text === text) ? pending : null;
      // A cleared list or a complete, stamped copy from a current tab is not an old Add.
      const list = from && text && rows(text);
      const o = list?.length && !stamped(list) && sameOrder(from);
      pending = o && !o.paid ? { ...from, text } : null;
      acknowledged = null;
      // Every write from the other window can be queued until after the last removal.
      // Associate only a direct edit of the list we saw for this checkout.
      const current = stored(COPY);
      observed = text && text === current ? { text, id: stored(GONE) || (!stored(KEY) ? pending?.id : null) } :
        !current && pending && !stored(KEY) && !stored(GONE) ? { text, id: pending.id } : null;
      return seeList(last, was, text);
    }
    if (at === KEY && !text) {
      beforeRemoval(was);
      if (observed?.id === was && observed.text === stored(COPY)) acknowledged = observed;
    }
    if (at === KEY || at === GONE) observed = null;
    if (at === WAITS && observed) {
      if (text === '1') observed._awaitingList = false;
      const current = stored(COPY);
      observed._done = !observed._awaitingList && was === '1' && text === null &&
        (observed.text === current || current === null && !stored(KEY) && !stored(GONE));
    }
    if (at !== GONE || !was || text) return;
    legacyPayment = { keys: new Set(last?.id === was ? last.pieces.map(([k]) => k) : pieces.keys()) };
    paused = false;
    if (initial?.id === was && !stored(COPY)) {
      // Its last waiting-flag removal follows the checkout removal in the event queue.
      cleared = was;
      return;
    }
    // The older page removes the cart, checkout, list and waiting flag in that order. Never put a
    // later choice into the list it is about to delete. A normal load resumes even if it stopped there.
    const current = stored(COPY), original = last?.id === was && sameOrder(last);
    edits = original ? { ...last } : null;
    if (original && matches(last, original) && (current === null || original.paid && current === '[]' ||
        current === last.text && stored(WAITS) === '1' && write(COPY, '[]'))) {
      // A second tab can still be waiting for the first list removal after payment.
      if (!original.paid || current !== null) markPaid([was]);
      pieces = find(read);
      last.paid = true;
      if (current !== null) last.text = '[]';
      shared = current === null ? null : last;
      missing = current === null ? last : null;
      return;
    }
    paid([was]);
  }
  const safe = () => ![...spare.keys()].some(at => at.startsWith(PIECE)); // All kept?

  return { load, lines, hear, add, take, back, change, agree, begin, open, paid, forget, safe, fits, named, choice, lineOf };
})();
