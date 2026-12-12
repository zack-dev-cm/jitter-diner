// Simulate fixed offsets and independently jittered press and release times.
// These describe the game, not the odds that a human will finish an order.
import { orders, makeTrack, roundup } from '../src/track.js';
import { forecast, simulate } from '../src/physics.js';
let n = 270960;
const uniform = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
const rows = [];
for (const o of orders) {
  const t = makeTrack(o),
    p = forecast(t);
  const at = (delay) =>
    roundup(simulate(t, (k) => p.zones.some((z) => k >= z.from + delay && k < z.to + delay)));
  const scores = [];
  for (const ms of [0, 100, 180, 250, 350, 450]) {
    const score = at(Math.round(ms * 0.12));
    scores.push([ms, score]);
  }
  function sample(mean, spread, rng) {
    let pass = 0;
    let points = [];
    for (let i = 0; i < 250; i++) {
      const sampled = () => Math.round(0.12 * (mean + (rng() * 2 - 1) * spread));
      const input = p.zones.map((z) => [z.from + sampled(), z.to + sampled()]);
      const q = roundup(simulate(t, (k) => input.some(([from, to]) => k >= from && k < to)));
      if (q >= t.goal) pass++;
      points.push(q);
    }
    points.sort((a, b) => a - b);
    return { mean, spread, pass, tries: 250, median: points[125], min: points[0], max: points[249] };
  }
  // Keep the paired before-and-after comparison independent of the wider sweep.
  const samples = [180, 250, 350].map((mean) => sample(mean, 70, uniform));
  const sensitivity = [];
  for (const mean of [180, 250, 350, 450])
    for (const spread of [35, 70, 105]) {
      let seed = 6182026;
      const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      sensitivity.push(sample(mean, spread, rng));
    }
  rows.push({ id: t.id, goal: t.goal, none: p.bare, scores, samples, sensitivity });
}
console.log(JSON.stringify(rows));
