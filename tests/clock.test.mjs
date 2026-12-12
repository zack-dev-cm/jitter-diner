import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/clock.js';

function ticks(start, duration, fps, slow) {
  const clock = createClock(start, slow);
  let count = 0;
  const step = () => count++;
  for (let i = 1; (i * 1000) / fps < duration; i++) {
    clock.frame(start + (i * 1000) / fps, step);
  }
  clock.frame(start + duration, step);
  return count;
}

test('tick boundaries survive different frame rates and clock origins', () => {
  for (const origin of [0, 810.123, 1000, 86_400_000.25]) {
    for (const fps of [30, 40, 50, 60, 90, 100, 120, 144, 165, 240]) {
      for (const [ms, tick] of [
        [1250, 150],
        [1700, 204],
        [10_000, 1200],
      ]) {
        for (const delta of [-0.01, 0, 0.01]) {
          assert.equal(ticks(origin, ms + delta, fps, false), delta < 0 ? tick - 1 : tick);
        }
      }
    }
  }
});

test('practice runs at 65%, a frame is capped at 125 ms and stale timestamps add nothing', () => {
  for (const fps of [30, 60, 100, 144]) {
    assert.equal(ticks(250.123, 10_000, fps, true), 780);
  }
  const clock = createClock(200);
  let count = 0;
  const step = () => count++;
  for (const t of [190, 220, 215, 220, 225]) clock.frame(t, step);
  assert.equal(count, 3);
  clock.frame(365, step);
  assert.equal(count, 18);
  clock.frame(390, step);
  assert.equal(count, 21);
});

test('queued lid changes split the frame at the input time, even when a callback lags behind', () => {
  const clock = createClock(1000);
  const tape = [];
  const step = (closed) => tape.push(Number(closed));
  clock.input(1025, true);
  clock.input(1050, false);
  clock.input(1075, true);
  clock.input(1092, false);
  clock.frame(1010, step);
  assert.deepEqual(tape, [0]);
  clock.frame(1100, step);
  assert.deepEqual(tape, [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0]);
});

test('skipped frames cost no lid time and resume clears queued input while keeping a partial tick', () => {
  const clock = createClock(0);
  const tape = [];
  const step = (closed) => tape.push(closed);
  clock.input(120, true);
  assert.equal(clock.frame(400, step), 'skip');
  assert.deepEqual(tape, []);
  clock.frame(410, step);
  assert.deepEqual(tape, [true]);
  clock.input(500, false);
  assert.equal(clock.frame(810, step), 'skip');
  clock.input(1320, true);
  assert.equal(clock.frame(1310, step), 'pause');
  clock.resume(2100);
  assert.equal(clock.frame(2107, step), 'draw');
  assert.deepEqual(tape, [true, false]);
});
