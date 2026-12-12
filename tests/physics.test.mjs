import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeTrack,
  parseTrace,
  custom,
  bump,
  orders,
  quiet,
  daily,
  roundup,
  BUDGET,
  FINISH,
  FLOOR,
  DRIVE,
  EDGE,
  HZ,
  PITCH,
} from '../src/track.js';
import { simulate, newRun, advance, forecast, coveredAt, cueAt, report } from '../src/physics.js';

test('readings are unsigned decimals, 8–24 entries, whole ms after rounding', () => {
  assert.deepEqual(parseTrace('0,  1  2\n3, 4.4 ,5.5\t6,60000'), [0, 1, 2, 3, 4, 6, 6, 60000]);
  for (const bad of [
    '',
    '   ',
    '0 1',
    '2 3 4 5 6 7 8',
    '1 2 3 4 5 6 7 1e2',
    '1 2 3 4 5 6 7 -1',
    '1 2 3 4 5 6 7 60001',
    '1 2 3 4 5 6 7 NaN',
    '1 2 3 4 5 6 7 00ms',
    '1 2 3 4 5 6,,7 8',
    '1 2 3 4 5 6 7 8,',
    '3 '.repeat(25),
    ' '.repeat(501) + '7 '.repeat(8),
    null,
  ])
    assert.throws(() => parseTrace(bad));
  for (const values of [
    [],
    Array(9),
    Array(10).fill(-100),
    Array(8).fill(NaN),
    Array(8).fill(2.1),
    Array(25).fill(20),
  ])
    assert.throws(() => makeTrack({ values }));
});
test('smooth lines stay flat and get marked as practice regardless of speed', () => {
  for (const n of [8, 16, 24])
    for (const v of [0, 1, 310, 60000]) {
      const t = makeTrack(custom(Array(n).fill(v)));
      assert.equal(t.road(EDGE), FLOOR);
      assert.equal(t.median, v);
      assert.equal(simulate(t).soup, 100);
      assert.ok(forecast(t).practice);
    }
  assert.ok(forecast(makeTrack(quiet)).practice);
  assert.throws(() => bump(makeTrack(custom(Array(8).fill(60000)))));
});
test('editing creates a different immutable floor with a fresh median, including the old 50 → 58 regression', () => {
  const t = makeTrack(orders[0]),
    array = [...t.route];
  const draft = bump(t),
    spiked = makeTrack(draft);
  assert.equal(t.median, 50);
  assert.equal(spiked.median, 58);
  assert.deepEqual(t.route, array);
  assert.throws(() => {
    t.route[1] = 220;
  });
  assert.notDeepEqual(t.heights, spiked.heights);
  const s = makeTrack(custom([0, 1, 2, 3, 4, 5, 6, 7, 8]));
  assert.equal(s.median, 4);
  assert.equal(s.peak, 8);
  draft.values.fill(0);
  assert.notEqual(spiked.route[0], 0);
  assert.ok(t.road(EDGE + 3 * PITCH) < t.road(EDGE));
});
test('fixed reference runs preserve the soup joke and a meaningful challenge', () => {
  assert.deepEqual(
    orders.map((o) => roundup(simulate(makeTrack(o)))),
    [75, 57, 45, 45, 41],
  );
  assert.equal(roundup(simulate(makeTrack(quiet))), 100);
});
test('lid lasts exactly 270 held ticks, seals the bowl, and never refills on release', () => {
  const t = makeTrack(orders[0]),
    b = newRun(t);
  for (let j = 0; j < FINISH; j++) {
    const old = b.soup;
    advance(b, j >= 132 && j !== 160);
    const wanted = j >= 132 && j !== 160 && j < 132 + BUDGET + 1;
    assert.equal(b.steady, wanted);
    assert.equal(coveredAt(b.tape, j), wanted);
    if (b.steady) assert.equal(b.soup, old);
  }
  assert.equal(b.spent, 270);
  assert.equal(b.spent / HZ, 2.25);
  assert.equal(b.x, t.total);
  assert.equal(b.tick, FINISH);
  advance(b, true);
  assert.equal(b.tick, FINISH);
  const endOnly = simulate(t, (j) => j >= DRIVE - 1);
  assert.equal(endOnly.spent, 1);
});
test('exact cues have a start and release. With 180 ms reaction all orders beat goal', () => {
  for (const o of orders) {
    const t = makeTrack(o),
      p = forecast(t);
    assert.ok(p.goal > p.bare);
    for (const z of p.zones) {
      assert.equal(cueAt(z.from, p).phase, 'hold');
      assert.notEqual(cueAt(z.to, p).phase, 'hold');
    }
    const b = simulate(t, (j) => p.zones.some((z) => j >= z.from + 22 && j < z.to + 22)),
      res = report(b, p);
    assert.ok(res.score >= p.goal, o.id);
    assert.ok(Math.abs(res.losses.reduce((acc, z) => acc + z.lost, 0) + b.soup - 100) < 0.00001);
    assert.ok(res.losses.reduce((acc, z) => acc + z.closed, 0) === b.spent);
    assert.equal(res.change, res.score - p.bare);
    assert.deepEqual(simulate(t, b.tape).lost, b.lost);
  }
});
test('replay and an idle renderer have the same physics, independent of frame batching', () => {
  for (const o of orders) {
    const t = makeTrack(o),
      b = newRun(t),
      hold = (j) => j % 60 < 8;
    while (b.tick < FINISH) {
      const budget = 1 + (b.tick % 23);
      for (let j = 0; j < budget; j++) advance(b, hold(b.tick), true);
    }
    const a = simulate(t, hold);
    assert.equal(b.spent, a.spent);
    assert.equal(b.soup, a.soup);
    assert.deepEqual(b.tape, a.tape);
    assert.deepEqual(b.lost, a.lost);
    assert.equal(b.trail.length, 0);
  }
});
test('180 stable random routes and matched routes with a 424 ms bump', () => {
  let seed = 39455;
  for (let k = 0; k < 180; k++) {
    const values = Array.from({ length: 16 }, () =>
      Math.round(20 + ((seed = (seed * 16807) % 2147483647) / 2147483647) * 40),
    );
    assert.equal(roundup(simulate(makeTrack(custom(values)))), 100);
    values[4] = 424;
    assert.ok(roundup(simulate(makeTrack(custom(values)))) < 100);
  }
});
test('repositioned and wider custom windows beat an open bowl with realistic delays', () => {
  for (const [values, bare, goal] of [
    [[575, 120, 40, 800, 85, 575, 40, 800], 61, 66],
    [[48, 50, 243, 214, 71, 50, 31, 74], 97, 99],
  ]) {
    const track = makeTrack(custom(values)),
      plan = forecast(track);
    assert.equal(plan.practice, false);
    assert.equal(plan.bare, bare);
    assert.equal(plan.goal, goal);
    for (const delay of [0, 12, 22, 30]) {
      const run = simulate(track, (tick) =>
        plan.zones.some((z) => tick >= z.from + delay && tick < z.to + delay),
      );
      assert.ok(roundup(run) >= goal);
      if (bare === 61 && delay === 0) assert.equal(roundup(run), 69);
    }
    assert.deepEqual(forecast(makeTrack(custom(values, 'friend'))).zones, plan.zones);
  }
  const practice = forecast(makeTrack(custom([50, 47, 78, 211, 41, 435, 510, 211])));
  assert.equal(practice.practice, true);
  assert.ok(practice.bare < 100 && practice.zones.length > 0);
});
test('3653 daily rounds, Jan 2026 through Dec 2035 inclusive, have fair goals and differing cues', () => {
  const count = {},
    traces = new Set();
  for (let i = 0; i < 3653; i++) {
    const day = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
    const t = makeTrack(daily(day)),
      p = forecast(t);
    assert.deepEqual(daily(day).values, t.values);
    traces.add(t.route.join(','));
    assert.ok(p.bare < t.goal, day);
    count[p.zones.length] = (count[p.zones.length] || 0) + 1;
    for (const delay of [0, 12, 22, 30]) {
      const run = simulate(t, (j) => p.zones.some((z) => j >= z.from + delay && j < z.to + delay));
      assert.ok(
        roundup(run) >= t.goal,
        day + ' ' + roundup(run) + '% with ' + delay + ' ticks of delay',
      );
    }
  }
  assert.deepEqual(Object.keys(count), ['2', '3', '4', '5']);
  assert.equal(traces.size, 3653);
});

test('every shift order rewards both exact anticipation and all reaction offsets up to 450 ms', () => {
  for (const o of orders) {
    const t = makeTrack(o),
      p = forecast(t);
    for (let delay = 0; delay <= Math.round(HZ * 0.45); delay++) {
      const run = simulate(t, (j) => p.zones.some((z) => j >= z.from + delay && j < z.to + delay));
      assert.ok(
        roundup(run) >= t.goal,
        o.name + ' ' + roundup(run) + '% with ' + delay + ' ticks of delay',
      );
    }
  }
});

test('a single full-budget hold cannot clear later orders at any starting tick', () => {
  for (const item of orders.slice(1)) {
    const t = makeTrack(item);
    let highest = 0;
    for (let start = 0; start <= DRIVE - BUDGET; start++) {
      highest = Math.max(highest, roundup(simulate(t, (j) => j >= start && j < start + BUDGET)));
    }
    assert.ok(highest < t.goal, item.name + ' had a shortcut at ' + highest + '%');
  }
});
