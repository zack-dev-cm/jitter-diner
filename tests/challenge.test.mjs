import test from 'node:test';
import assert from 'node:assert/strict';
import { custom, makeTrack, orders, roundup } from '../src/track.js';
import { simulate, forecast } from '../src/physics.js';
import { challenge, decode, shareValue, duel } from '../src/challenges.js';

test('the replay contains only integers and inputs and recomputes the score', () => {
  const track = makeTrack({ ...orders[0], name: 'Private name' });
  const b = simulate(track, (step) => step > 167 && step < 300);
  const code = challenge(track, b.tape);
  assert.match(code, /^JD1-[A-Za-z0-9_-]+$/);
  assert.ok(!code.includes('Private'));
  const replay = decode(code);
  assert.equal(replay.score, roundup(b));
  assert.equal(replay.used, b.spent);
  assert.deepEqual(replay.tape, b.tape);
  assert.deepEqual(replay.track.values, b.track.values);
  assert.deepEqual(simulate(replay.track, replay.tape).lost, b.lost);
  assert.equal(decode('https://example.org/play/#run=' + code).score, roundup(b));
});
test('shares omit the local path as well as any host search string and hash', () => {
  const code = 'JD1-test';
  for (const uri of [
    'file:///private/index.html',
    'http://localhost:4000/',
    'http://127.0.0.1/a',
    'http://[::1]:5432/game/',
  ])
    assert.equal(shareValue(new URL(uri), code), code);
  assert.equal(
    shareValue(new URL('https://example.org/arcade/?hello=world#old'), code),
    'https://example.org/arcade/#run=' + code,
  );
});
test('challenge data fails closed on unsupported versions, copy errors, or excess input', () => {
  const t = makeTrack(orders[0]),
    b = simulate(t),
    code = challenge(t, b.tape);
  for (const bad of [
    '',
    '',
    'JD2-' + code.slice(4),
    'a'.repeat(5000),
    code.slice(0, -1),
    code + 'a',
    null,
    'JD1-' + '.'.repeat(244),
  ]) {
    assert.throws(() => decode(bad), /incomplete/);
  }
  for (let i = 4; i < code.length; i += 3)
    assert.throws(() => decode(code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1)));
  assert.throws(() => challenge(t, new Uint8Array(150).fill(255)));
  assert.throws(() => challenge(t, new Uint8Array(149)));
});
test('850 extreme and irregular tracks survive replays and stay within bounds', () => {
  let v = 123456;
  const next = () => (v = (Math.imul(1664525, v) + 1013904223) >>> 0);
  for (let len = 8; len <= 24; len++)
    for (let r = 0; r < 50; r++) {
      const values = Array.from({ length: len }, (_, i) =>
        r % 3 === 0 ? (i % 2 ? 60000 : 0) : r % 3 === 1 ? next() % 60001 : next() % 1321,
      );
      const t = makeTrack(custom(values));
      const p = forecast(t);
      const b = simulate(t, () => next() % 7 === 0);
      const other = decode(challenge(t, b.tape));
      assert.deepEqual(other.track.values, values);
      assert.deepEqual(other.tape, b.tape);
      assert.equal(other.score, roundup(b));
      assert.ok(b.soup >= 0 && b.soup <= 100);
      assert.ok(p.goal <= 100);
      if (!p.practice) {
        assert.ok(p.goal > p.bare);
        const onTime = simulate(t, (j) => p.zones.some((z) => j >= z.from && j < z.to));
        assert.ok(roundup(onTime) >= p.goal);
      }
      for (const z of p.zones) assert.ok(z.from >= 0 && z.to <= 1200 && z.to > z.from);
    }
});

test('friend duels break perfect ties with lid ticks only', () => {
  const perfect = { score: 100, used: 240 };
  assert.equal(duel(100, 221, perfect), 1);
  assert.equal(duel(100, 250, perfect), -1);
  assert.equal(duel(100, 240, perfect), 0);
  assert.equal(duel(95, 200, perfect), -1);
  assert.equal(duel(94, 223, { score: 94, used: 221 }), 0);
  assert.equal(duel(95, 236, { score: 94, used: 221 }), 1);
});
