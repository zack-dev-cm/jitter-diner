// Compare every simulated tick with lid intervals computed directly from event
// times. The reference uses hundredths of a millisecond and no frame clock.
import assert from 'node:assert/strict';
import { createClock } from '../src/clock.js';

const seed = 0x534f5550;
let state = seed;
function random(limit) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state % limit;
}

const end = 1_000_000; // ten seconds
const totals = { seed, rounds: 0, edges: 0, ticks: 0, normal: 0, practice: 0 };
for (let run = 0; run < 10_000; run++) {
  const slow = run % 2 === 1;
  const hz = slow ? 78 : 120;
  const start = random(86_400_000) + random(1000) / 1000;
  const clock = createClock(start, slow);
  const expected = new Uint8Array(10 * hz);
  const events = [];
  for (let press = random(100_000); press < end;) {
    const release = Math.min(end, press + 1 + random(75_550));
    expected.fill(1, Math.floor((press * hz) / 100_000), Math.floor((release * hz) / 100_000));
    events.push([press, true], [release, false]);
    press = release + random(65_000);
  }

  let cursor = 0;
  let tick = 0;
  function check(covered) {
    if (expected[tick] !== Number(covered))
      assert.fail('Unexpected lid state at run ' + run + ', tick ' + tick);
    tick++;
  }
  for (let frame = 0; frame < end;) {
    // Gaps of 3.5 to 125 ms. An input may reach the game before a callback
    // whose frame timestamp is up to 15 ms earlier than the input.
    frame = Math.min(end, frame + 350 + random(12_151));
    while (cursor < events.length && events[cursor][0] <= frame + random(1500)) {
      const [at, down] = events[cursor++];
      clock.input(start + at / 100, down);
    }
    clock.frame(start + frame / 100, check);
  }
  assert.equal(tick, expected.length);
  assert.equal(cursor, events.length);
  totals.edges += cursor;
  totals.ticks += tick;
  totals[slow ? 'practice' : 'normal']++;
  totals.rounds++;
}
console.log(JSON.stringify(totals, null, 2));
