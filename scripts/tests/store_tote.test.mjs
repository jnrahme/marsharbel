// Storage notifications can arrive on either side of the store's scheduled read.
// The old checkout writes these keys in tests/fixtures/store-before-2026-12-29.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Script } from 'node:vm';

const script = new Script(readFileSync(new URL('../../store-tote.js', import.meta.url), 'utf8'), { filename: 'store-tote.js' });
const cart = 'gid://shopify/Cart/42', order = 'storeOrder:' + cart;
const key = 'cartId', checkout = 'storeCheckout', list = 'storeTote', wait = 'storeToteWaits';
const garment = size => ({
  id: 'gid://shopify/ProductVariant/' + size, handle: 'test-tee', open: true, price: 48, currency: 'USD',
  name: 'Test tee', picture: 'test.webp', size, sku: 'test-' + size, picks: { Size: size }
});
const read = (storage, name) => JSON.parse(storage.getItem(name));
const lines = tote => Array.from(tote.lines(), p => p.size + p.quantity + (p.asks ? '?' : '')).sort();
const changed = (storage, name, text = null) => {
  const before = storage.getItem(name);
  if (text === null) storage.removeItem(name);
  else storage.setItem(name, text);
  return text === before ? [] : [[name, text, before]];
};
const clear = (storage, ...names) => names.flatMap(name => changed(storage, name));
const deliver = (tote, events) => events.forEach(row => tote.forget(...row));

function prices(tote) {
  for (const size of ['M', 'S', 'XL']) {
    const item = garment(size);
    tote.hear(tote.lineOf(item), item, 99, true);
  }
}
function open(storage, version = script, clock = Date) {
  const window = {};
  version.runInNewContext({ window, localStorage: storage, Date: clock });
  const tote = window.storeTote;
  tote.load();
  prices(tote);
  return tote;
}
function memory(notify) {
  const storage = Object.defineProperties({}, {
    getItem: { value: name => Object.hasOwn(storage, name) ? storage[name] : null },
    setItem: { value: (name, value) => {
      if (storage.refuse?.(name, value)) throw new Error('Storage full');
      const before = storage.getItem(name);
      storage[name] = String(value);
      if (before !== storage[name]) notify?.(name, storage[name], before);
    } },
    removeItem: { value: name => {
      const before = storage.getItem(name);
      delete storage[name];
      if (before !== null) notify?.(name, null, before);
    } }
  });
  return storage;
}
function started(...sizes) {
  const storage = memory();
  const tote = open(storage);
  for (const size of sizes) tote.add(garment(size));
  storage.removeItem(wait);
  storage.setItem(key, cart);
  storage.setItem(checkout, cart);
  tote.load();
  assert.equal(read(storage, order).pieces.length, sizes.length);
  return { storage, tote };
}

test('only the paid pieces leave when the old checkout clears the list', () => {
  for (const schedule of ['ab*', 'a*b*', 'abl*', 'axlb*', 'axbl*']) {
    const { storage, tote } = started('M', 'S'), events = [];
    tote.add(garment('XL'));
    tote.add(garment('M'));
    for (const step of schedule) {
      if (step === 'a') events.push(...clear(storage, key, checkout));
      if (step === 'b') events.push(...clear(storage, list, wait));
      if (step === 'l') tote.load();
      if (step === 'x') tote.forget(...events.shift());
      if (step === '*') deliver(tote, events.splice(0));
    }
    tote.load();
    tote.load();
    assert.equal(read(storage, order).paid, 1, schedule);
    assert.deepEqual(lines(tote), ['M1', 'XL1'], schedule);
    assert.deepEqual(read(storage, list).map(p => p.size + p.quantity).sort(), ['M1', 'XL1']);
  }
});

test('missing keys are not payment and do not imply consent', () => {
  const { storage, tote } = started('M', 'S');
  tote.add(garment('XL'));
  clear(storage, key, checkout, list, wait);
  tote.load();
  assert.equal(storage.getItem(list), null);
  assert.deepEqual(lines(tote), ['M1?', 'S1?', 'XL1?']);
  tote.load();
  assert.ok(!read(storage, order).paid);
  assert.deepEqual(lines(tote), ['M1?', 'S1?', 'XL1?']);
});

test('clearing site data in this tab leaves a new checkout independent of the last one', () => {
  for (const size of ['M', 'XL']) {
    const storage = memory(), tote = open(storage);
    tote.add(garment('M'), 2);
    tote.begin(cart);
    assert.equal(read(storage, order).pieces.length, 2);

    // A local clear sends no storage event to this document. It stays open
    // when the checkout handoff is canceled and the next visit changes only the hash.
    clear(storage, ...Object.keys(storage));
    tote.load();
    assert.deepEqual(lines(tote), []);
    tote.add(garment(size), 2);
    prices(tote);
    for (let i = 0; i < 4; i++) {
      tote.load();
      assert.deepEqual(lines(tote), [size + '2']);
    }
    assert.equal(read(storage, order), null);
    assert.deepEqual(Array.from(tote.open()), []);
    const next = cart + '3';
    tote.begin(next);
    const saved = read(storage, 'storeOrder:' + next);
    assert.equal(saved.pieces.length, 2);
    assert.deepEqual(saved.pieces.map(at => read(storage, at).size), [size, size]);
    assert.equal(storage.getItem(checkout), next);
  }
});

test('a removal between the two halves of payment is respected', () => {
  const { storage, tote } = started('M', 'S');
  tote.add(garment('XL'));
  const first = clear(storage, key, checkout);
  const reduced = read(storage, list).filter(p => p.size !== 'XL');
  const edit = changed(storage, list, JSON.stringify(reduced));
  const last = clear(storage, list, wait);
  tote.load();
  deliver(tote, [...first, ...edit, ...last]);
  tote.load();
  tote.load();
  assert.deepEqual(lines(tote), ['XL1?']);
  assert.deepEqual(read(storage, list), []);
});

function oldAdd(size, quantity) {
  // The old Add action replaces a whole row. Its stepper keeps the previous quantity marker.
  const { name, price, currency, id, handle, picture } = garment(size);
  return JSON.stringify([{ name, price, currency, id, handle, size, picture, quantity }]);
}
function addOne(storage, method) {
  const next = method === 'add' ? oldAdd('M', 2) : JSON.stringify([{ ...read(storage, list)[0], quantity: 2 }]);
  return [...changed(storage, list, next), ...changed(storage, wait, '1')];
}
for (const method of ['add', 'stepper']) {
  test('a completed old ' + method + ' belongs to the paid order even before the next read', () => {
    for (const split of [-1, 0, 1, 2]) for (const gap of [-1, 0, 1, 2, 3]) {
      const { storage, tote } = started('M');
      const events = [...addOne(storage, method), ...clear(storage, wait)];
      if (split >= 0) {
        deliver(tote, events.splice(0, split));
        tote.load();
        prices(tote);
        assert.equal(read(storage, order).pieces.length, 1);
      }
      deliver(tote, events);
      const paid = clear(storage, key, checkout, list, wait);
      if (gap >= 0) {
        deliver(tote, paid.splice(0, gap));
        tote.load();
      }
      deliver(tote, paid);
      tote.load();
      tote.agree();
      prices(tote);
      assert.equal(read(storage, order).paid, 1);
      assert.equal(read(storage, order).pieces.length, 2);
      assert.deepEqual(lines(tote), []);
    }
  });
  test('an old ' + method + ' still waiting for sync keeps exactly one new piece', () => {
    for (const split of [0, 1, 2]) for (const gap of [0, 1, 2]) {
      const { storage, tote } = started('M');
      const events = addOne(storage, method);
      deliver(tote, events.splice(0, split));
      const keys = [key, checkout];
      events.push(...clear(storage, ...keys.splice(0, gap)));
      tote.load();
      prices(tote);
      deliver(tote, [...events, ...clear(storage, ...keys, list, wait)]);
      tote.load();
      tote.load();
      assert.equal(read(storage, order).pieces.length, 1);
      assert.equal(read(storage, order).paid, 1);
      assert.deepEqual(lines(tote), ['M1?']);
      tote.agree();
      prices(tote);
      assert.deepEqual(lines(tote), ['M1']);
    }
  });
}

test('a genuinely new list after payment keeps its entire quantity', () => {
  for (const size of ['M', 'XL']) for (const n of [1, 2, 3]) {
    const { storage, tote } = started('M');
    const events = [...clear(storage, key, checkout, list, wait),
      ...changed(storage, list, oldAdd(size, n)), ...changed(storage, wait, '1')];
    tote.load();
    deliver(tote, events);
    tote.load();
    tote.load();
    assert.deepEqual(lines(tote), [size + n + '?']);
    tote.agree();
    prices(tote);
    assert.deepEqual(lines(tote), [size + n]);
  }
});

test('two tabs agree on the shared list without clearing a local warning', () => {
  const { storage, tote } = started('M');
  const other = open(storage);
  storage.setItem('storeTote2', '2');
  tote.load();
  other.load();
  assert.ok(read(storage, list)[0].id.startsWith('!'));
  tote.agree();
  prices(tote);
  const final = storage.getItem(list);
  for (let i = 0; i < 3; i++) {
    other.load();
    assert.equal(storage.getItem(list), final);
    tote.load();
    assert.equal(storage.getItem(list), final);
  }
  assert.deepEqual(lines(other), ['M1?']);
  assert.deepEqual(lines(tote), ['M1']);
});

test('two tabs keep a delayed quantity edit once and retire the same paid pieces', () => {
  for (const size of ['M', 'XL']) for (const reverse of [false, true]) {
    const { storage, tote } = started('M', 'S');
    tote.add(garment('XL'));
    const other = open(storage);
    const events = clear(storage, key, checkout);
    const larger = read(storage, list).map(p => p.size === size ? { ...p, quantity: 2 } : p);
    events.push(...changed(storage, list, JSON.stringify(larger)), ...clear(storage, list, wait));
    deliver(tote, events);
    deliver(other, events);
    for (const tab of reverse ? [other, tote] : [tote, other]) {
      tab.load();
      tab.load();
    }
    tote.agree();
    prices(tote);
    other.load();
    const expected = size === 'M' ? ['M1', 'XL1'] : ['XL2'];
    assert.deepEqual(lines(tote), expected);
    assert.deepEqual(lines(other), expected);
    assert.equal(read(storage, order).paid, 1);
  }
});

test('a new tab sees a legacy quantity synced while the other tabs were closed', () => {
  for (const method of ['add', 'stepper']) for (const pending of [false, true]) {
    const { storage } = started('M');
    addOne(storage, method);
    if (!pending) clear(storage, wait);
    const reopened = open(storage);
    assert.equal(read(storage, order).pieces.length, pending ? 1 : 2);
    deliver(reopened, clear(storage, key, checkout, list, wait));
    reopened.load();
    reopened.load();
    assert.equal(read(storage, order).paid, 1);
    reopened.agree();
    prices(reopened);
    assert.deepEqual(lines(reopened), pending ? ['M1'] : []);
  }
});

test('a legacy reorder just before the shop confirms payment cannot bring paid pieces back', () => {
  for (const later of [false, true]) {
    const { storage, tote } = started('M', 'S');
    const rows = read(storage, list).reverse();
    if (later) rows[1].quantity++;
    deliver(tote, changed(storage, list, JSON.stringify(rows)));
    tote.load();
    tote.paid([cart]);
    tote.load();
    const expected = later ? ['M1'] : [];
    tote.agree();
    prices(tote);
    assert.deepEqual(lines(tote), expected);
    assert.deepEqual(read(storage, list).map(p => p.size + p.quantity), expected);
    assert.equal(read(storage, order).paid, 1);
  }
});

test('temporary empty copies do not cause two full tabs to clear each other repeatedly', () => {
  const { storage, tote } = started('M');
  let clears = 0;
  storage.refuse = (name, value) => {
    if (name === list && value === '[]') clears++;
    return name.startsWith('storePiece:') && JSON.parse(value).size === 'XL';
  };
  tote.add(garment('XL'));
  assert.equal(tote.safe(), false);
  const current = storage.getItem(list);
  clears = 0;
  for (let i = 0; i < 3; i++) {
    deliver(tote, [[list, '[]', current], [list, current, '[]']]);
    tote.load();
    assert.equal(clears, 0);
    assert.deepEqual(lines(tote), ['M1', 'XL1']);
  }
  delete storage.refuse;
  tote.load();
  assert.equal(tote.safe(), true);
  assert.deepEqual(read(storage, list).map(p => p.size + p.quantity).sort(), ['M1', 'XL1']);
});

test('opening between the old quantity change and its waiting flag protects the new piece', () => {
  for (const method of ['add', 'stepper']) for (const delivery of ['pending', 'observed', 'read', 'completed']) {
    const { storage } = started('M');
    const next = method === 'add' ? oldAdd('M', 2) : JSON.stringify([{ ...read(storage, list)[0], quantity: 2 }]);
    changed(storage, list, next);
    const tab = open(storage);
    assert.equal(storage.getItem(list), next);
    assert.equal(storage.getItem(wait), null);
    const marker = changed(storage, wait, '1');
    if (delivery === 'observed' || delivery === 'completed') deliver(tab, marker);
    if (delivery === 'read') tab.load();
    if (delivery === 'completed') deliver(tab, clear(storage, wait));
    deliver(tab, clear(storage, key, checkout, list, wait));
    tab.load();
    tab.load();
    assert.equal(read(storage, order).paid, 1);
    assert.equal(read(storage, order).pieces.length, delivery === 'completed' ? 2 : 1, method + ' ' + delivery);
    tab.agree();
    prices(tab);
    assert.deepEqual(lines(tab), delivery === 'completed' ? [] : ['M1']);
  }
});

test('a full old tab can change the quantity without room for the wait marker', () => {
  for (const room of [0, 10]) {
    const { storage } = started('M', 'S');
    const used = skip => Object.entries(storage).reduce((n, [k, v]) =>
      n + (k === skip || typeof v !== 'string' ? 0 : k.length + v.length), 0);
    const cap = used() + room;
    storage.refuse = (k, v) => used(k) + k.length + String(v).length > cap;
    const next = read(storage, list).map(p => p.size === 'M' ? { ...p, quantity: 2 } : p);
    changed(storage, list, JSON.stringify(next));
    assert.throws(() => changed(storage, wait, '1'), /Storage full/);
    const tab = open(storage);
    assert.equal(read(storage, order).pieces.length, 2);
    deliver(tab, clear(storage, key, checkout, list, wait));
    delete storage.refuse;
    tab.load();
    tab.load();
    tab.agree();
    prices(tab);
    assert.deepEqual(lines(tab), ['M1']);
  }
});

test('a new tab watching the old sync from start to finish removes the exact purchased list', () => {
  for (const method of ['add', 'stepper']) for (const sync of [false, true]) for (const start of ['before', 'between', 'during']) {
    const { storage, tote } = started('M');
    const next = method === 'add' ? oldAdd('M', 2) : JSON.stringify([{ ...read(storage, list)[0], quantity: 2 }]);
    const edit = changed(storage, list, next);
    const other = start === 'between' ? open(storage) : null;
    const waiting = changed(storage, wait, '1');
    const tab = start === 'before' ? tote : other || open(storage);
    if (start === 'before') deliver(tab, edit);
    if (start !== 'during') deliver(tab, waiting);
    tab.load();
    prices(tab);
    if (sync) deliver(tab, clear(storage, wait));
    deliver(tab, clear(storage, key, checkout, list, wait));
    tab.load();
    tab.load();
    tab.agree();
    prices(tab);
    assert.deepEqual(lines(tab), sync ? [] : ['M1'], method + ' ' + start + ' sync=' + sync);
  }
});

test('two tabs starting during the old write keep just the new choice', () => {
  for (const first of [0, 1]) for (const sync of [false, true]) {
    const { storage } = started('M');
    changed(storage, list, oldAdd('M', 2));
    const tabs = [open(storage), open(storage)];
    const events = changed(storage, wait, '1');
    if (sync) events.push(...clear(storage, wait));
    for (const tab of tabs) deliver(tab, events);
    const paid = clear(storage, key, checkout, list, wait);
    for (const tab of [tabs[first], tabs[1 - first]]) {
      deliver(tab, paid);
      tab.load();
      tab.load();
    }
    tabs[0].agree();
    for (const tab of tabs) {
      tab.load();
      prices(tab);
      assert.deepEqual(lines(tab), sync ? [] : ['M1']);
    }
  }
});

test('an intervening read during a delayed sequence never changes what was paid', () => {
  for (const method of ['add', 'stepper']) for (const complete of [false, true]) {
    // A completed sync clears its wait before removing the cart. A pending one clears it last.
    const orderOfKeys = complete ? [wait, key, checkout, list] : [key, checkout, list, wait];
    for (const start of complete ? [0, 1, 2, 3] : [0, 1, 2]) {
      for (let readAt = start; readAt <= 6; readAt++) for (let sent = 0; sent <= readAt - start; sent++) {
        const { storage, tote } = started('M');
        const next = method === 'add' ? oldAdd('M', 2) : JSON.stringify([{ ...read(storage, list)[0], quantity: 2 }]);
        const writes = [[list, next], [wait, '1'], ...orderOfKeys.map(k => [k])];
        const events = [];
        let tab = tote;
        for (let i = 0; i <= writes.length; i++) {
          if (i && i === start) {
            tab = open(storage);
            events.length = 0;
          }
          if (i === readAt) {
            deliver(tab, events.splice(0, sent));
            tab.load();
            prices(tab);
          }
          if (i < writes.length) events.push(...changed(storage, ...writes[i]));
        }
        deliver(tab, events);
        tab.load();
        tab.load();
        const scenario = JSON.stringify({ method, complete, start, readAt, sent });
        assert.equal(read(storage, order).paid, 1, scenario);
        assert.equal(read(storage, order).pieces.length, complete ? 2 : 1, scenario);
        tab.agree();
        prices(tab);
        assert.deepEqual(lines(tab), complete ? [] : ['M1'], scenario);
      }
    }
  }
});

test('an unrelated modern change cannot undo a legacy sync in another tab', () => {
  const { storage } = started('M');
  changed(storage, list, oldAdd('M', 2));
  const first = open(storage), second = open(storage);
  const previous = storage.getItem(list);
  first.add(garment('XL'));
  deliver(second, [[wait, '1', null], [list, storage.getItem(list), previous]]);
  second.load();
  assert.equal(read(storage, order).pieces.length, 2);
  const events = clear(storage, key, checkout, list, wait);
  for (const tab of [second, first]) {
    deliver(tab, events);
    tab.load();
    tab.load();
    tab.agree();
    prices(tab);
    assert.deepEqual(lines(tab), ['XL1']);
  }
});

test('a current tab may update its pieces before the wait flag or the shared list', () => {
  const medium = garment('M');
  const edits = [
    ['another size', tab => tab.add(garment('XL')), ['XL1']],
    ['same size', tab => tab.add(medium), ['M1']],
    ['decrement', tab => tab.change(tab.lineOf(medium), -1), []],
    ['price warning', tab => tab.hear(tab.lineOf(medium), { ...medium, price: 60 }, 99, true), []]
  ];
  for (const [label, edit, expected] of edits) for (const boundary of [wait, list]) {
    const { storage } = started('M');
    changed(storage, list, oldAdd('M', 2));
    const first = open(storage), other = open(storage);
    const previous = storage.getItem(list);
    let fired = false;
    storage.refuse = name => {
      if (!fired && name === boundary) {
        fired = true;
        if (boundary === list) deliver(other, [[wait, '1', null]]);
        other.load();
      }
      return false;
    };
    edit(first);
    delete storage.refuse;
    const scenario = label + ' before ' + boundary;
    assert.equal(fired, true, scenario);
    deliver(other, [[list, storage.getItem(list), previous]]);
    other.load();
    assert.equal(read(storage, order).pieces.length, 2, scenario);
    const done = clear(storage, key, checkout, list, wait);
    for (const tab of [other, first]) {
      deliver(tab, done);
      tab.load();
      tab.load();
      tab.agree();
      prices(tab);
      assert.deepEqual(lines(tab), expected, scenario);
    }
  }
});

test('a second legacy edit can only go back to the most recent synced quantity', () => {
  const { storage } = started('M');
  changed(storage, list, oldAdd('M', 2));
  const first = open(storage);
  deliver(first, changed(storage, wait, '1'));
  deliver(first, clear(storage, wait));
  first.load();
  deliver(first, clear(storage, wait));
  first.load();
  assert.equal(read(storage, order).pieces.length, 2);
  assert.equal(read(storage, order).previous, undefined);
  changed(storage, list, oldAdd('M', 3));
  const second = open(storage);
  deliver(second, [...changed(storage, wait, '1'), ...clear(storage, key, checkout, list, wait)]);
  second.load();
  second.load();
  second.agree();
  prices(second);
  assert.equal(read(storage, order).pieces.length, 2);
  assert.deepEqual(lines(second), ['M1']);
});

// This is the actual script a tab opened on Dec 29 may still be running.
const prior = new Script(readFileSync(new URL('../../tests/fixtures/store-tote-2026-12-29.js', import.meta.url), 'utf8'));

// This deployed version restored a missing list for three seconds after payment.
const dec30 = new Script(readFileSync(new URL('../../tests/fixtures/store-tote-2026-12-30.js', import.meta.url), 'utf8'));

function checkoutWindows(other) {
  let now = 1_800_000_019_000;
  const clock = { now: () => now };
  let writer;
  const queue = [[], []];
  const storage = memory((...event) => {
    if (writer === undefined) return;
    queue.forEach((events, i) => { if (writer !== i) events.push(event); });
  });
  const own = open(storage, script, clock);
  for (const size of ['M', 'S']) own.add(garment(size));
  storage.removeItem(wait);
  storage.setItem(key, cart);
  storage.setItem(checkout, cart);
  own.load();
  own.add(garment('XL'));
  const tabs = [own, open(storage, other, clock)];
  const tab = i => {
    writer = i;
    return tabs[i];
  };
  const receive = i => {
    deliver(tab(i), queue[i].splice(0));
  };
  function settle(start) {
    for (let n = 0; n < 20 && queue.some(events => events.length); n++) {
      for (const i of [start, 1 - start]) {
        if (!queue[i].length) continue;
        receive(i);
        tabs[i].load();
      }
    }
    assert.deepEqual(queue, [[], []]);
  }

  const advance = ms => { now += ms; };
  function pay(first = 0, gap = 0) {
    // The original store clears the cart ID and checkout before the list.
    writer = -1;
    clear(storage, key, checkout);
    if (gap) {
      receive(first);
      receive(1 - first);
      advance(gap);
    }
    writer = -1;
    clear(storage, list, wait);
  }
  function remove(delay) {
    advance(delay);
    writer = -1;
    const text = storage.getItem(list);
    clear(storage, list);
    changed(storage, wait, '1');
    clear(storage, wait);
    return text;
  }
  // The old page can call remember() again while the same shop request is pending.
  function edit(text, pending = true) {
    writer = -1;
    changed(storage, list, text);
    changed(storage, wait, pending ? '1' : null);
  }
  function reply() {
    writer = -1;
    changed(storage, key, cart + '-next');
    clear(storage, wait);
  }
  return { storage, tabs, tab, advance, receive, settle, pay, remove, edit, reply };
}

function afterCheckout(other, first, gap, delay, removalFirst) {
  const { storage, tabs, settle, pay, remove } = checkoutWindows(other);
  pay(first, gap);
  settle(first);
  assert.equal(read(storage, order).paid, 1);
  for (const tab of tabs) {
    // Older versions can ask prematurely if the payment arrives in two halves.
    if (gap && other !== script) assert.match(lines(tab).join(), /^XL1\??$/);
    else assert.deepEqual(lines(tab), ['XL1']);
  }
  remove(delay);
  settle(removalFirst);
  for (const tab of tabs) assert.deepEqual(lines(tab), ['XL1?']);
  assert.deepEqual(read(storage, list), []);
}

test('a separate removal after payment stays out of the shared list in both tab orders', () => {
  for (const other of [dec30, prior, script]) {
    for (const gap of [0, 1, 3000, 15000]) for (const delay of [1, 500, 2999, 3000, 15000]) {
      for (const first of [0, 1]) for (const removalFirst of [0, 1])
        afterCheckout(other, first, gap, delay, removalFirst);
    }
  }
});

// A background tab can receive notifications long before its scheduled load.
function lateRead(start, action, beforeEvents = false) {
  const { storage, tabs, tab, receive, settle, pay, remove, advance } = checkoutWindows(dec30);
  const [current, old] = tabs;
  pay();
  if (start === 'active') settle(0);
  else {
    if (start === 'events') receive(0);
    receive(1);
    old.load();
    if (start === 'events') receive(0);
  }
  assert.deepEqual(lines(old), ['XL1']);
  const original = remove(600);
  if (action === 'undo') {
    // A real Undo writes the list before its wait flag, with the shop reply pending.
    advance(500);
    changed(storage, list, original);
    changed(storage, wait, '1');
  } else {
    if (start === 'events') receive(0);
    receive(1);
    old.load();
    if (action === 'replace') old.take(old.lineOf(garment('XL')));
    if (action !== 'remove') old.add(garment(action === 'another size' ? 'M' : 'XL'));
  }
  // Returning to the page can read the future storage state ahead of its events.
  if (beforeEvents) tab(0).load();
  advance(1500);
  settle(0);
  receive(0);
  current.load();
  receive(1);
  old.load();
  settle(1);
  const shared = read(storage, list).map(p => p.size + p.quantity);
  const expected = action === 'remove' ? ['XL1?'] : action === 'add' ? ['XL2?'] :
    action === 'another size' ? ['M1', 'XL1?'] : ['XL1'];
  for (const tab of tabs) assert.deepEqual(lines(tab), expected, start + ' ' + action);
  assert.deepEqual(shared, action === 'remove' ? [] : [action === 'another size' ? 'M1' : 'XL1']);
}

for (const action of ['remove', 'undo', 'add', 'another size', 'replace']) {
  test('delayed reads preserve the latest cart action of ' + action, () => {
    for (const start of ['active', 'events', 'suspended']) {
      lateRead(start, action);
      lateRead(start, action, true);
    }
  });
}

test('a removal after another choice follows the new piece, even at the same size', () => {
  for (const size of ['M', 'XL']) for (const writer of [0, 1]) {
    const { storage, tabs, advance, receive, settle, pay, remove } = checkoutWindows(dec30);
    pay();
    settle(0);
    advance(350);
    receive(writer);
    const tab = tabs[writer];
    tab.take(tab.lineOf(garment('XL')));
    advance(500);
    tab.add(garment(size));
    assert.deepEqual(read(storage, list).map(p => p.size), [size]);
    remove(800);
    receive(1);
    tabs[1].load();
    settle(0);
    for (const t of tabs) assert.deepEqual(lines(t), [size + '1?']);
    assert.deepEqual(read(storage, list), []);
  }
});

test('a pair of removals can share one pending shop request without a new wait flag', () => {
  for (const first of [0, 1]) for (const left of ['M', 'XL']) {
    for (const intermediate of [true, false]) for (const undo of [true, false]) {
      const { storage, tabs, tab, advance, receive, settle, pay, edit } = checkoutWindows(dec30);
      pay();
      settle(first);
      advance(250);
      tab(0).add(garment('M'));
      settle(first);
      assert.equal(storage.getItem(wait), '1');
      // The old page changes its list before the shop acknowledges the first removal.
      edit(JSON.stringify(read(storage, list).filter(i => i.size === left)));
      if (intermediate) settle(first);
      const last = storage.getItem(list);
      advance(150);
      edit(null);
      if (undo) edit(last);
      receive(1);
      tabs[1].load();
      settle(first);
      // The earlier quantity stamp identifies Undo. Once a newer tab has replaced it,
      // the genuine Undo and a Dec 30 copy are indistinguishable. Require review.
      const restored = undo && !intermediate;
      for (const pending of [true, false]) {
        if (!pending) {
          edit(storage.getItem(list), false);
          settle(first);
        }
        assert.deepEqual(read(storage, list).map(p => p.size), restored ? [left] : []);
        for (const t of tabs) {
          assert.deepEqual(lines(t), ['M', 'XL'].map(s => s + (restored && s === left ? '1' : '1?')));
        }
      }
      tab(0).agree();
      settle(first);
      for (const t of tabs) assert.deepEqual(lines(t), ['M1', 'XL1']);
      assert.deepEqual(read(storage, list).map(p => p.size).sort(), ['M', 'XL']);
    }
  }
});

test('a cart ID from the shop cannot restore either removed size', () => {
  for (const first of [0, 1]) for (const left of ['M', 'XL']) {
    for (const timing of ['before removal', 'before load', 'before events']) {
      const { storage, tabs, tab, advance, receive, settle, pay, edit, reply } = checkoutWindows(dec30);
      pay();
      settle(first);
      advance(250);
      tab(0).add(garment('M'));
      settle(first);
      edit(JSON.stringify(read(storage, list).filter(i => i.size === left)));
      if (timing === 'before removal') {
        settle(first);
        advance(200);
        reply();
        settle(first);
      }
      advance(800);
      edit(null);
      receive(1);
      tabs[1].load();
      if (timing === 'before load') receive(0);
      if (timing !== 'before removal') {
        advance(10);
        reply();
      }
      settle(first);
      for (const t of tabs) assert.deepEqual(lines(t), ['M1?', 'XL1?']);
      assert.deepEqual(read(storage, list), []);
      tab(0).agree();
      settle(first);
      for (const t of tabs) assert.deepEqual(lines(t), ['M1', 'XL1']);
    }
  }
});

test('removing a second choice while an earlier removal awaits review keeps both out of the old list', () => {
  for (const size of ['M', 'XL']) for (const first of [0, 1]) {
    const { storage, tabs, tab, advance, receive, settle, pay, remove } = checkoutWindows(dec30);
    pay();
    settle(first);
    remove(500);
    settle(first);
    assert.deepEqual(read(storage, list), []);
    advance(550);
    tab(0).load();
    tab(0).add(garment(size));
    settle(first);
    assert.deepEqual(read(storage, list).map(p => p.size + p.quantity), [size + '1']);
    remove(800);
    receive(1);
    tabs[1].load();
    settle(first);
    for (const t of tabs) assert.deepEqual(lines(t), size === 'M' ? ['M1?', 'XL1?'] : ['XL2?']);
    assert.deepEqual(read(storage, list), []);
  }
});

test('changing another line does not erase a local choice from a later removal', () => {
  for (const first of [0, 1]) {
    const { storage, tabs, tab, advance, receive, settle, pay, remove } = checkoutWindows(dec30);
    pay();
    settle(first);
    advance(350);
    tab(0).add(garment('M'));
    settle(first);
    advance(500);
    tab(1).take(tabs[1].lineOf(garment('XL')));
    settle(first);
    assert.deepEqual(read(storage, list).map(p => p.size), ['M']);
    remove(800);
    receive(1);
    tabs[1].load();
    settle(first);
    for (const t of tabs) assert.deepEqual(lines(t), ['M1?']);
    assert.deepEqual(read(storage, list), []);
  }
});

test('another local addition before a removal arrives leaves only the new piece in the old list', () => {
  for (const size of ['M', 'XL']) {
    const { storage, tabs, tab, advance, receive, settle, pay, remove } = checkoutWindows(dec30);
    pay();
    settle(0);
    advance(300);
    tab(0).add(garment('M'));
    settle(0);
    remove(600);
    receive(1);
    tabs[1].load();
    advance(250);
    tab(0).load();
    tab(0).add(garment(size));
    settle(0);
    for (const t of tabs) assert.deepEqual(lines(t), size === 'M' ? ['M2?', 'XL1?'] : ['M1?', 'XL2?']);
    assert.deepEqual(read(storage, list).map(p => p.size + p.quantity), [size + '1']);
  }
});

test('a local Undo can be followed by a fresh removal in a tab with the old list', () => {
  const { storage, tabs, tab, advance, receive, settle, pay, remove } = checkoutWindows(dec30);
  pay();
  settle(0);
  advance(300);
  const out = tab(0).take(tabs[0].lineOf(garment('XL')));
  settle(0);
  advance(300);
  tab(0).back(out);
  settle(0);
  assert.deepEqual(read(storage, list).map(p => p.size), ['XL']);
  remove(600);
  receive(1);
  tabs[1].load();
  settle(0);
  for (const t of tabs) assert.deepEqual(lines(t), ['XL1?']);
  assert.deepEqual(read(storage, list), []);
});

test('a delayed notification preserves a genuine later choice in either updated tab', () => {
  for (const writer of [0, 1]) for (const size of ['M', 'XL']) {
    const { storage, tabs, tab, receive, settle, pay, remove } = checkoutWindows(script);
    pay();
    settle(0);
    remove(600);
    receive(1);
    tabs[1].load();
    if (writer === 0) {
      // The background window has a fresh view of the data but still has queued events.
      tab(0).load();
    }
    tab(writer).add(garment(size));
    tab(0).load();
    settle(0);
    for (const tab of tabs)
      assert.deepEqual(lines(tab), size === 'M' ? ['M1', 'XL1?'] : ['XL2?']);
    assert.deepEqual(read(storage, list).map(p => p.size + p.quantity), [size + '1']);
  }
});

test('another tab cannot undo the shopper’s explicit review', () => {
  const { storage, tabs, receive, settle, pay, remove } = checkoutWindows(script);
  pay();
  settle(0);
  remove(600);
  receive(1);
  tabs[1].load();
  assert.deepEqual(lines(tabs[1]), ['XL1?']);
  tabs[1].agree();
  settle(0);
  for (const tab of tabs) assert.deepEqual(lines(tab), ['XL1']);
  assert.deepEqual(read(storage, list).map(p => p.size), ['XL']);
});

test('a delayed copy of an old removal cannot discard a new choice of the same size', () => {
  const { storage, tote } = started('M');
  const item = garment('XL');
  tote.add(item);
  deliver(tote, clear(storage, key, checkout, list, wait));
  tote.load();
  const previous = storage.getItem(list);
  assert.deepEqual(lines(tote), ['XL1']);
  deliver(tote, [[list, null, previous]]);
  tote.take(tote.lineOf(item));
  tote.add(item);
  tote.load();
  assert.deepEqual(lines(tote), ['XL1']);
  assert.equal(storage.getItem(list), previous);
});

function fullCheckout(writer, pair, quantity, recover) {
  const queue = [];
  let from;
  const storage = memory((...event) => {
    if (from !== undefined) queue.push([1 - from, event]);
  });
  const initial = open(storage, writer);
  initial.add(garment('M'), quantity);
  const used = skip => Object.entries(storage).reduce((n, [k, v]) =>
    n + (k === skip || typeof v !== 'string' ? 0 : k.length + v.length), 0);
  const limit = used();
  storage.refuse = (k, v) => used(k) + k.length + String(v).length > limit;
  initial.begin(cart);
  assert.equal(read(storage, order), null);
  assert.equal(storage.getItem('storeTote2'), '2');
  if (recover) delete storage.refuse;

  const first = open(storage, pair[0]);
  from = 1;
  const tabs = [first, open(storage, pair[1])];
  function tab(index) {
    from = index;
    return tabs[index];
  }
  function settle() {
    for (let step = 0; queue.length && step < 48; step++) {
      const [to, change] = queue.shift();
      const next = tab(to);
      next.forget(...change);
      next.load();
    }
    assert.equal(queue.length, 0, 'the two versions keep rewriting the shared list');
  }
  settle();
  return { storage, tabs, tab, settle };
}

test('two versions settle on one review warning when a full browser could not save the order', () => {
  for (const writer of [script, prior]) for (const pair of [[prior, script], [script, prior]]) {
    const { storage, tabs, tab, settle } = fullCheckout(writer, pair, 6, true);
    for (const current of tabs) assert.deepEqual(lines(current), ['M6?']);
    assert.deepEqual(read(storage, list).map(p => [p.id, p.quantity]), [['!' + garment('M').id, 6]]);

    const current = tab(pair.indexOf(script));
    current.agree();
    prices(current);
    settle();
    assert.equal(storage.getItem('storeTote2'), '1');
    assert.deepEqual(lines(current), ['M6']);
    assert.deepEqual(read(storage, list).map(p => [p.id, p.quantity]), [[garment('M').id, 6]]);
  }
});

test('a delayed warning cannot put back pieces removed before storage notifications arrive', () => {
  for (const other of [prior, script]) for (const quantity of [14, 20]) for (const priceChange of [false, true]) {
    const { storage, tabs, tab, settle } = fullCheckout(prior, [other, script], quantity, false);
    const item = garment('M'), line = tab(1).lineOf(item);
    if (priceChange) tab(1).hear(line, { ...item, price: 50 }, 99, true);
    tab(0).load();
    tab(0).take(line);
    const saved = () => Object.keys(storage).filter(name => name.startsWith('storePiece:'));
    assert.deepEqual(saved(), []);
    // A page restored from history can reload the tote before the removal events arrive.
    tab(1).load();
    assert.deepEqual(saved(), []);
    settle();
    for (const current of tabs) assert.deepEqual(lines(current), []);
    assert.deepEqual(read(storage, list), []);
  }
});

test('a failed price warning yields to a newer confirmation but an unsaved new piece survives', () => {
  const storage = memory(), current = open(storage);
  const item = garment('M'), line = current.lineOf(item);
  current.add(item);
  const other = open(storage);
  storage.refuse = k => k.startsWith('storePiece:');
  current.hear(line, { ...item, price: 50 }, 99, true);
  current.add(garment('S'));
  assert.equal(current.safe(), false);
  assert.deepEqual(lines(current), ['M1?', 'S1']);
  delete storage.refuse;
  other.hear(line, { ...item, price: 51 }, 99, true);
  other.agree();
  other.hear(line, { ...item, price: 51 }, 99, true);
  const saved = () => Object.keys(storage).filter(k => k.startsWith('storePiece:')).map(k => read(storage, k));
  assert.equal(saved().find(p => p.size === 'M').price, 51);
  current.load();
  assert.equal(current.safe(), true);
  assert.deepEqual(saved().map(p => [p.size, p.price]).sort(), [['M', 51], ['S', 48]]);
});

test('an older tab can increase a new quantity while payment for the same size is being checked', () => {
  for (const n of [1, 4]) for (const extra of [false, true]) for (const delivery of ['batch', 'early', 'late', 'reopen']) {
    const { storage } = started(...Array(n).fill('M'));
    // Only the old window was open when the shop confirmed the first purchase.
    clear(storage, key, checkout, list, wait);
    let current = open(storage);
    if (extra) current.add(garment('S'));
    current.add(garment('M'));
    const copy = read(storage, list), line = copy.find(i => i.size === 'M');
    assert.equal(line.quantity, 1);
    assert.ok(line.of);
    line.quantity++; // The old plus button edits the row in place and keeps its original stamp.
    const events = changed(storage, list, JSON.stringify(copy));
    if (delivery === 'early') {
      deliver(current, events);
      current.load();
    }
    const rest = [...changed(storage, wait, '1'), ...changed(storage, key, cart + '7'), ...clear(storage, wait)];
    if (delivery === 'late') current.load();
    if (delivery === 'reopen') current = open(storage);
    else deliver(current, delivery === 'early' ? rest : [...events, ...rest]);
    current.load();
    current.paid([cart]);
    prices(current);
    const expected = extra ? ['M2?', 'S1'] : ['M2?'];
    assert.deepEqual(lines(current), expected);
    assert.deepEqual(lines(open(storage)), expected);
    assert.equal(read(storage, list).find(i => i.size === 'M').quantity, 2);
    assert.equal(read(storage, order).paid, 1);
  }
});

test('restoring only a checkout row is not a new choice of that size', () => {
  for (const extra of [false, true]) {
    const { storage } = started('M');
    const [removed] = read(storage, list);
    clear(storage, key, checkout, list, wait);
    const current = open(storage);
    if (extra) current.add(garment('S'));
    // Undo restores the original row, even when the other rows have changed.
    const restored = [...read(storage, list), removed];
    deliver(current, [...changed(storage, list, JSON.stringify(restored)), ...changed(storage, wait, '1')]);
    current.load();
    current.paid([cart]);
    prices(current);
    const expected = extra ? ['S1'] : [];
    assert.deepEqual(lines(current), expected);
    assert.deepEqual(lines(open(storage)), expected);
  }
});

test('Undo over a new choice cannot sell an ambiguous quantity in the older tab', () => {
  for (const prior of [1, 2]) for (let now = 0; now <= prior; now++) for (const total of [2, 3]) {
    const other = ['S', 'XL'].slice(0, prior);
    const { storage } = started(...other, ...Array(total).fill('M'));
    const priorRow = read(storage, list)[prior];
    assert.equal(priorRow.of, prior);
    clear(storage, key, checkout, list, wait);
    const current = open(storage);
    other.slice(0, now).forEach(size => current.add(garment(size)));
    current.add(garment('M'));
    const saved = () => read(storage, list).find(i => i.size === 'M');
    const medium = garment('M').id;
    // The old Undo inserts the removed row at its previous index. When it
    // follows the new row, the old Map keeps that last quantity for the size.
    const rows = read(storage, list);
    rows.splice(prior, 0, priorRow);
    const undone = [...new Map(rows.map(i => [i.id, i])).values()];
    const moved = now < prior;
    assert.equal(undone.find(i => i.id === medium).quantity, moved ? total : 1);
    deliver(current, [...changed(storage, list, JSON.stringify(undone)), ...changed(storage, wait, '1')]);
    current.load();
    current.paid([cart]);
    prices(current);

    const again = open(storage);
    const expected = [...other.slice(0, now).map(size => size + '1'), moved ? 'M' + total + '?' : 'M1'].sort();
    assert.deepEqual(lines(current), expected);
    assert.deepEqual(lines(again), expected);
    assert.equal(saved().id, moved ? '!' + medium : medium);
    if (moved) {
      again.agree();
      assert.equal(saved().id, '!' + medium);
      prices(again);
      assert.equal(saved().id, medium);
      assert.equal(saved().quantity, total);
    }
  }
});

test('an old Undo must not make a paid quantity available after the payment reply or a decrement', () => {
  for (const early of [false, true]) for (const method of ['add', 'decrease', 'replace']) for (const total of [2, 3]) {
    const { storage } = started('S', ...Array(total).fill('M'));
    const removed = read(storage, list)[1];
    clear(storage, key, checkout, list, wait);
    const current = open(storage);
    const medium = garment('M'), saved = () => read(storage, list)[0];
    const edit = rows => {
      deliver(current, [...changed(storage, list, JSON.stringify(rows)), ...changed(storage, wait, '1')]);
      current.load();
    };
    current.add(medium, method === 'decrease' ? total : total - 1);
    if (method === 'decrease') edit([{ ...saved(), quantity: total - 1 }]);
    if (method === 'replace') {
      // Another old tab removes the new line, leaving hidden pieces of the same size.
      deliver(current, [...clear(storage, list), ...changed(storage, wait, '1')]);
      current.load();
      current.add(medium, total - 1);
    }
    assert.equal(saved().quantity, total - 1);
    if (early) current.paid([cart]);
    edit([removed]);
    if (!early) current.paid([cart]);
    const after = open(storage);
    assert.equal(saved().id, '!' + medium.id);
    assert.equal(saved().quantity, total);
    // The newer tab also shows any earlier removals for review. Only the
    // shared quantity is visible in the old list until the visitor confirms.
    const shown = method === 'replace' ? 2 * (total - 1) : total;
    assert.deepEqual(lines(after), ['M' + shown + '?']);
    after.agree();
    assert.equal(saved().id, '!' + medium.id);
    prices(after);
    assert.equal(saved().id, medium.id);
    assert.equal(saved().quantity, shown);
  }
});
