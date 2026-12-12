import test from 'node:test';
import assert from 'node:assert/strict';
import { custom, orders, daily } from '../src/track.js';
import { createRecords } from '../src/records.js';
import { sampleHost } from '../src/probe.js';

function memory() {
  const pairs = new Map();
  return { pairs, setItem: (k, v) => pairs.set(k, v), getItem: (k) => pairs.get(k) };
}
test('only standard order IDs and scores persist. A daily result replaces the previous day in storage', () => {
  const store = memory(),
    r = createRecords(() => store);
  const d1 = daily('2026-12-12'),
    d2 = daily('2026-12-13');
  r.record(orders[0], 95);
  r.record(orders[0], 92);
  r.record(d1, 79);
  r.record(d2, 85);
  const mine = custom([110, 234, 912, 650, 471, 43, 19, 14]);
  r.record(mine, 91);
  assert.equal(store.pairs.size, 2);
  assert.deepEqual(r.read(orders[0]), { id: 'cafe', best: 95, last: 92 });
  assert.equal(r.read(mine).last, 91);
  const next = createRecords(() => store);
  assert.equal(next.read(orders[0]).best, 95);
  assert.equal(next.read(d1), null);
  assert.equal(next.read(d2).last, 85);
  assert.equal(next.read(mine), null);
  for (const v of store.pairs.values()) {
    assert.deepEqual(Object.keys(JSON.parse(v)), ['id', 'best', 'last']);
  }
});
test('blocked reads and writes, corrupt values and invalid highscores fall back cleanly', () => {
  const r = createRecords(() => {
    throw Error('unavailable');
  });
  assert.equal(r.read(orders[1]), null);
  assert.equal(r.record(orders[1], 75), false);
  assert.equal(r.read(orders[1]).best, 75);
  for (const junk of [
    '{',
    '{"best":101,"last":99,"id":"cafe"}',
    '{"best":60,"last":99,"id":"cafe"}',
    '{"best":"89","last":80,"id":"cafe"}',
  ]) {
    assert.equal(createRecords(() => ({ getItem: () => junk })).read(orders[0]), null);
  }
});
test('two writers keep the best score and the actual last attempt, even with a warm cache', () => {
  const store = memory();
  const a = createRecords(() => store),
    b = createRecords(() => store);
  const t = orders[0];
  a.record(t, 75);
  b.record(t, 100);
  assert.equal(a.read(t).best, 100);
  a.record(t, 75);
  const expected = { id: 'cafe', best: 100, last: 75 };
  assert.deepEqual(b.read(t), expected);
  assert.deepEqual(createRecords(() => store).read(t), expected);
  const older = createRecords(() => store);
  older.record(orders[2], 55);
  b.record(orders[2], 90);
  older.record(orders[2], 60);
  assert.equal(JSON.parse(store.pairs.get('jd-v1-rain')).best, 90);
});
test('a daily replay cannot evict a newer day, even with a higher percentage', () => {
  const store = memory();
  const a = createRecords(() => store),
    b = createRecords(() => store);
  const before = daily('2026-12-31'),
    after = daily('2027-01-01');
  a.record(before, 60);
  b.record(after, 70);
  assert.equal(a.record(before, 100), true);
  assert.equal(a.read(before).best, 100);
  assert.equal(createRecords(() => store).read(after).best, 70);
  a.record(after, 50);
  assert.deepEqual(b.read(after), { id: after.id, best: 70, last: 50 });
  store.pairs.set('jd-v1-daily', JSON.stringify({ id: 'day-9999-99-99', best: 98, last: 90 }));
  b.record(after, 82);
  assert.equal(createRecords(() => store).read(after).best, 82);
});
test('a failed read or write keeps the local attempt without overwriting unseen progress', () => {
  const store = memory(),
    t = orders[1];
  const db = createRecords(() => store);
  db.record(t, 98);
  const local = createRecords(() => ({
    ...store,
    getItem() {
      throw Error('blocked');
    },
  }));
  assert.equal(local.record(t, 55), false);
  assert.equal(local.read(t).last, 55);
  assert.equal(createRecords(() => store).read(t).best, 98);
  const limited = createRecords(() => ({
    ...store,
    setItem() {
      throw Error('quota');
    },
  }));
  assert.equal(limited.record(t, 100), false);
  assert.equal(limited.read(t).best, 100);
  assert.equal(limited.record(t, 70), false);
  assert.deepEqual(limited.read(t), { id: t.id, best: 100, last: 70 });
});
test('queued storage events repair racing writes without looping or undoing a clear', () => {
  const store = memory();
  const r = createRecords(() => store),
    t = orders[0];
  const key = 'jd-v1-cafe';
  const high = JSON.stringify({ id: t.id, best: 100, last: 100 });
  const low = JSON.stringify({ id: t.id, best: 75, last: 75 });
  const merged = JSON.stringify({ id: t.id, best: 100, last: 75 });
  let writes = 0;
  store.setItem = (key, value) => {
    writes++;
    store.pairs.set(key, value);
  };
  store.pairs.set(key, low);
  // The events can arrive in either order while the current value is already lower.
  r.sync({ key, oldValue: null, newValue: high });
  assert.equal(store.pairs.get(key), merged);
  r.sync({ key, oldValue: high, newValue: low });
  r.sync({ key, oldValue: low, newValue: merged });
  assert.equal(writes, 1);
  store.pairs.set(key, low);
  r.sync({ key, oldValue: high, newValue: low });
  assert.equal(r.read(t).best, 100);
  const mine = custom([30, 50, 60, 100, 30, 20, 40, 200]);
  r.record(mine, 88);
  store.pairs.clear();
  r.sync({ key: null, oldValue: null, newValue: null });
  r.sync({ key, oldValue: low, newValue: high });
  assert.equal(store.pairs.size, 0);
  assert.equal(r.read(t), null);
  assert.equal(r.read(mine).best, 88);
  assert.equal(r.sync({ key: 'jd-v1-unrelated', newValue: high }), false);
});
test('a late event cannot roll the daily slot backward or transfer a score to a different day', () => {
  const store = memory(),
    r = createRecords(() => store),
    key = 'jd-v1-daily';
  const prior = daily('2026-12-31'),
    current = daily('2027-01-01');
  const old = JSON.stringify({ id: prior.id, best: 100, last: 100 });
  const fresh = JSON.stringify({ id: current.id, best: 70, last: 68 });
  store.pairs.set(key, old);
  r.sync({ key, oldValue: fresh, newValue: old });
  r.sync({ key, oldValue: old, newValue: fresh });
  assert.equal(store.pairs.get(key), fresh);
  assert.equal(r.read(prior), null);
});
const config = () => ({
  signal: new AbortController().signal,
  base: 'https://example.org/sub/index.html?private=1#sensitive',
  progress: () => {},
  gap: 0,
});
test('sampling makes exactly 16 fresh, same-host requests with no credentials', async () => {
  const calls = [],
    labels = [];
  let time = 1;
  const result = await sampleHost({
    ...config(),
    progress: (i) => labels.push(i),
    clock: () => (time += 12),
    request: async (url, options) => {
      calls.push([url, options]);
      return new Response('soup\n');
    },
  });
  assert.deepEqual(result, Array(16).fill(12));
  assert.equal(labels.length, 16);
  assert.equal(new Set(calls.map((c) => c[0])).size, 16);
  for (const [href, o] of calls) {
    assert.match(href, /^https:\/\/example.org\/sub\/tick.txt\?sample=\d+-\d+$/);
    assert.equal(o.referrerPolicy, 'no-referrer');
    assert.equal(o.cache, 'no-store');
    assert.equal(o.mode, 'same-origin');
    assert.equal(o.redirect, 'error');
    assert.equal(o.credentials, 'omit');
  }
});
test('offline, timeout, non-soup responses and HTTP failures never turn into a trace', async () => {
  await assert.rejects(sampleHost({ ...config(), base: 'file:///game/index.html' }), /offline/);
  for (const request of [
    async () => new Response('oops'),
    async () => new Response('soup', { status: 404 }),
    async () => {
      throw Error();
    },
  ])
    await assert.rejects(sampleHost({ ...config(), request }), /Couldn/);
  await assert.rejects(
    sampleHost({
      ...config(),
      timeout: 5,
      request: (_, { signal }) =>
        new Promise((_, reject) => signal.addEventListener('abort', reject, { once: true })),
    }),
    /Couldn/,
  );
});
test('cancel interrupts a live sample and a pre-aborted request does no work', async () => {
  let calls = 0;
  for (const initial of [true, false]) {
    const ctrl = new AbortController();
    if (initial) ctrl.abort();
    await assert.rejects(
      sampleHost({
        ...config(),
        signal: ctrl.signal,
        request: async () => {
          calls++;
          ctrl.abort();
          return new Response('soup');
        },
      }),
      /cancel/,
    );
    assert.equal(calls, initial ? 0 : 1);
  }
});
