import { HZ } from './track.js';

const UNITS_PER_TICK = 1_000_000;

export function createClock(start, slow = false) {
  const rate = ((HZ * UNITS_PER_TICK) / 1000) * (slow ? 0.65 : 1);
  const inputs = [];
  let previous = start;
  let pending = 0;
  let covered = false;
  let stalled = 0;

  function advanceTo(end, step) {
    // Round timestamps, not individual frame lengths. Adjacent endpoints cancel.
    pending += Math.round(end * rate) - Math.round(previous * rate);
    previous = end;
    while (pending >= UNITS_PER_TICK) {
      step(covered);
      pending -= UNITS_PER_TICK;
    }
  }

  return {
    input(at, down) {
      inputs.push({ at, down });
    },
    resume(now) {
      previous = now;
      stalled = 0;
      covered = false;
      inputs.length = 0;
    },
    frame(timestamp, step) {
      // A callback can have a timestamp earlier than the click that started play.
      const now = Math.max(previous, timestamp);
      const elapsed = now - previous;
      const skip = elapsed > 145;
      const end = skip ? previous : Math.min(now, previous + 125);

      // A press and release can both arrive before paint. Run the intervening
      // ticks with the lid down. During a stall only the final state carries over.
      while (inputs.length && inputs[0].at <= now) {
        const { at, down } = inputs.shift();
        advanceTo(Math.max(previous, Math.min(at, end)), step);
        covered = down;
      }
      advanceTo(end, step);
      previous = now;
      stalled = skip ? stalled + elapsed : 0;
      if (stalled >= 900) return 'pause';
      return skip ? 'skip' : 'draw';
    },
  };
}
