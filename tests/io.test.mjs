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
