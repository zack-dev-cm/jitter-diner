// Synthetic trace families with a fixed seed. This measures route scoring,
// not the distribution of real connections or the skill of human players.
import { makeTrack, custom, roundup } from '../src/track.js';
import { simulate, forecast } from '../src/physics.js';

const seed = 1725642;
let state = seed;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
const pick = (n) => Math.floor(random() * n);
const varying = () => 30 + pick(50) + (random() < 0.24 ? pick(500) : 0);
const mixed = [35, 40, 40, 60, 85, 120, 250, 375, 575, 800];
const samples = {
  uniform: () => Array.from({ length: 16 }, () => 30 + pick(300)),
  variable: () => Array.from({ length: 16 }, varying),
  long: () => Array.from({ length: 24 }, varying),
  short: () => Array.from({ length: 8 }, varying),
  mixed: () => Array.from({ length: 8 + pick(17) }, () => mixed[pick(mixed.length)]),
};
const delays = [0, 12, 22, 30];
const groups = {};
for (const [name, generate] of Object.entries(samples)) {
  const counts = { trials: 500, practice: 0, scored: 0, noInputWins: 0, missedGoals: 0 };
  for (let k = 0; k < counts.trials; k++) {
    const track = makeTrack(custom(generate()));
    const plan = forecast(track);
    if (plan.practice) {
      counts.practice++;
      continue;
    }
    counts.scored++;
    if (roundup(simulate(track)) >= plan.goal) counts.noInputWins++;
    const reachesGoal = (delay) => {
      const run = simulate(track, (tick) =>
        plan.zones.some((z) => tick >= z.from + delay && tick < z.to + delay),
      );
      return roundup(run) >= plan.goal;
    };
    if (!delays.every(reachesGoal)) counts.missedGoals++;
  }
  groups[name] = counts;
}
const totals = {};
for (const counts of Object.values(groups)) {
  for (const [k, v] of Object.entries(counts)) totals[k] = (totals[k] || 0) + v;
}
console.log(JSON.stringify({ seed, delays, groups, totals }, null, 2));
if (totals.noInputWins || totals.missedGoals || totals.scored === 0) process.exitCode = 1;
