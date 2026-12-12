import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTrack, orders, daily, custom, traceSource, DRIVE } from '../src/track.js';
import { betterHold, report, heldIntervals, simulate, forecast } from '../src/physics.js';
import { challenge, decode } from '../src/challenges.js';
import { customerLine } from '../src/art.js';

test('receipt recovers disjoint holds including the very first and last ticks', () => {
  const track = makeTrack(orders[0]);
  const run = simulate(track, (k) => k === 0 || (k >= 54 && k < 133) || k === DRIVE - 1);
  const parts = heldIntervals(run.tape);
  assert.deepEqual(parts, [
    { from: 0, to: 1 },
    { from: 54, to: 133 },
    { from: 1199, to: 1200 },
  ]);
  assert.equal(
    parts.reduce((sum, it) => sum + it.to - it.from, 0),
    run.spent,
  );
});
test('timing advice distinguishes late, short, unused, exhausted and successful holds', () => {
  const track = makeTrack(orders[0]),
    plan = forecast(track);
  const play = (from, to) =>
    report(
      simulate(track, (k) => k >= from && k < to),
      plan,
    ).losses;
  assert.equal(play(0, 0)[0].timing, 'No cover');
  assert.equal(play(0, 270)[1].timing, 'Lid empty');
  assert.equal(play(205, 230)[0].timing, 'Early release');
  assert.equal(play(307, 360)[0].timing, 'Late press');
  assert.equal(play(245, 330)[0].timing, 'Saved');
  const gap = report(
    simulate(track, (k) => k >= 200 && k <= 365 && !(k >= 269 && k < 315)),
    plan,
  );
  assert.equal(gap.losses[0].timing, 'Gap in cover');
});
test('a rounded 100% score can include a spill, and only a clean hill is Saved', () => {
  const t = makeTrack(orders[0]);
  const plan = forecast(t);
  for (const delay of [32, 33]) {
    const b = simulate(t, (k) => plan.zones.some((z) => k >= z.from + delay && k < z.to + delay));
    const result = report(b, plan);
    assert.equal(result.score, 100);
    assert.equal(decode(challenge(t, b.tape)).score, 100);
    assert.equal(result.losses[0].timing, 'Saved');
    assert.ok(result.losses[1].lost > 0 && result.losses[1].lost < 0.1);
    assert.equal(result.losses[1].timing, 'Before press');
    assert.notEqual(customerLine(b.soup, true), customerLine(100, true));
  }
  for (const spec of orders) {
    const track = makeTrack(spec);
    const recipe = forecast(track);
    for (let delay = 0; delay <= 54; delay++) {
      const run = simulate(track, (k) =>
        recipe.zones.some((z) => k >= z.from + delay && k < z.to + delay),
      );
      for (const z of report(run, recipe).losses)
        assert.equal(['Saved', 'Clear'].includes(z.timing), z.lost === 0);
    }
  }
});
test('source attribution is explicit and replays preserve cue windows across the shift', () => {
  assert.equal(traceSource(orders[0]), 'Simulated route');
  assert.equal(traceSource(daily('2026-08-18')), 'Generated daily route');
  assert.match(traceSource(custom(orders[0].values, 'sample')), /host/);
  assert.match(traceSource(custom(orders[0].values, 'paste')), /Pasted/);
  assert.match(traceSource(custom(orders[0].values, 'spike')), /fictional/);
  for (const item of orders) {
    const t = makeTrack(item);
    const c = decode(challenge(t, simulate(t).tape));
    assert.match(traceSource(c.track), /unknown/);
    assert.deepEqual(forecast(t).zones, forecast(c.track).zones);
  }
});

test('receipt advice improves the total and the worst hill without spending more lid', () => {
  const customOrder = custom([575, 120, 40, 800, 85, 575, 40, 800]);
  for (const [order, expected] of [
    [orders[4], 71],
    [customOrder, 70],
  ]) {
    const t = makeTrack(order),
      plan = forecast(t);
    const b = simulate(t, (k) => plan.zones.some((z) => k >= z.from && k < z.to));
    const before = report(b, plan),
      tape = b.tape.slice();
    const tip = betterHold(b, before);
    assert.deepEqual(tip, { shift: 12, score: expected });
    const changed = before.holds.map((h) => {
      const d = h.from <= before.worst.at && before.worst.at < h.to ? tip.shift : 0;
      return { from: h.from + d, to: h.to + d };
    });
    const trial = simulate(t, (k) => changed.some((h) => k >= h.from && k < h.to));
    const after = report(trial, plan);
    assert.equal(after.score, tip.score);
    assert.ok(after.score > before.score);
    assert.ok(after.losses.find((z) => z.at === before.worst.at).lost < before.worst.lost);
    assert.equal(b.spent, trial.spent);
    assert.deepEqual(b.tape, tape);
  }
});
test('receipt advice never invents a change for no cover, a perfect delivery or a broken hold', () => {
  const t = makeTrack(orders[0]),
    p = forecast(t);
  for (const input of [
    () => false,
    (k) => p.zones.some((z) => k >= z.from && k < z.to),
    (k) => (k >= 200 && k < 345) || (k >= 690 && k < 811 && !(k >= 748 && k < 795)),
  ]) {
    const b = simulate(t, input);
    assert.equal(betterHold(b, report(b, p)), null);
  }
});
