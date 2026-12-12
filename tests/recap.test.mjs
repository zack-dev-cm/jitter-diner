import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTrack, orders, daily, custom, traceSource, DRIVE } from '../src/track.js';
import { report, heldIntervals, simulate, forecast } from '../src/physics.js';
import { challenge, decode } from '../src/challenges.js';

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
