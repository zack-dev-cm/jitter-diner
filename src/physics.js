import { HZ, DRIVE, FINISH, BUDGET, PITCH, EDGE, clamp, noise, roundup } from './track.js';

const dt = 1 / HZ;
const mask = (step) => 1 << (step % 8);
export const coveredAt = (tape, step) => step >= 0 && step < DRIVE && !!(tape[step >> 3] & mask(step));

// Simulation, HUD, receipt and shared replay all consume this same state.
export function newRun(track) {
  return {
    track,
    tick: 0,
    t: 0,
    x: 0,
    soup: 100,
    tilt: 0,
    w: 0,
    grade: 0,
    impact: 0,
    trail: [],
    spent: 0,
    steady: false,
    spill: 0,
    sample: 0,
    shield: 0,
    tape: new Uint8Array(DRIVE / 8),
    lost: new Float64Array(DRIVE),
    risk: 0,
  };
}
export function advance(b, hold = false, particles = true) {
  if (b.tick >= FINISH) return;
  const { road, speed, total, route } = b.track;
  const j = b.tick++;
  b.t = b.tick / HZ;
  b.x = Math.min(1, b.tick / DRIVE) * total;
  const s = b.x,
    q = road(s);
  b.sample = clamp(Math.round((s - EDGE) / PITCH), 0, route.length - 1);
  const slope = (road(s + 18) - road(s - 18)) / 36;
  const change = (slope - b.grade) * HZ;
  b.grade = slope;
  b.steady = !!hold && b.spent < BUDGET && j < DRIVE;
  if (b.steady) {
    b.tape[j >> 3] |= mask(j);
    b.spent++;
  }
  b.shield += ((b.steady ? 1 : 0) - b.shield) * 0.22;
  b.w += dt * (54 * (0.48 * slope - b.tilt) + 2.8 * change - (b.steady ? 18 : 5.5) * b.w);
  b.tilt = clamp(b.tilt + dt * b.w, -1.15, 1.15);
  b.impact = Math.max(b.impact * 0.969, Math.abs(change) * 0.135, Math.abs(b.tilt));
  b.spill = Math.max(0, b.spill - dt * 2.25);
  // The rim is more forgiving as the soup level recedes. A closed lid seals it.
  b.risk = Math.abs(b.tilt) + Math.abs(b.w) * 0.037 - 0.395;
  const force = Math.max(0, b.risk - (100 - b.soup) * 0.0035);
  const loss = j >= DRIVE || b.steady ? 0 : Math.min(b.soup, force * dt * 98);
  const prev = b.soup;
  b.soup -= loss;
  if (j < DRIVE) b.lost[j] = loss;
  if (loss > 0) b.spill = 1;
  if (!particles) return;
  if (loss > 0) {
    const drops = Math.floor((100 - b.soup) * 1.6) - Math.floor((100 - prev) * 1.6);
    for (let i = 0; i < drops; i++) {
      const seed = b.tick + i * 20,
        dir = b.tilt < 0 ? -1 : 1;
      b.trail.push({
        x: s + 105 + dir * 45,
        y: q - 124 + b.tilt * 9,
        dx: dir * (40 + 130 * noise(seed)) + speed * 0.57,
        dy: -128 - 176 * noise(seed + 12),
        r: 2 + noise(seed + 7) * 5.5,
        life: 1,
        bean: noise(seed + 173) < 0.23,
      });
    }
  }
  if (b.trail.length)
    b.trail = b.trail.filter((p) => {
      p.x += dt * p.dx;
      p.dy += dt * 890;
      p.y += p.dy * dt;
      if (p.dy > 0 && p.y >= road(p.x) - 2) {
        p.dy *= -0.33;
        p.y = road(p.x) - 3;
        p.dx *= 0.42;
        p.life -= 0.3;
      }
      p.life -= dt * 0.85;
      return p.life > 0;
    });
}
export function simulate(track, input = () => false) {
  const b = newRun(track);
  while (b.tick < FINISH)
    advance(b, typeof input === 'function' ? input(b.tick) : coveredAt(input, b.tick), false);
  return b;
}
export function segmentLoss(b, start, end) {
  let loss = 0;
  for (let j = start; j < end; j++) loss += b.lost[j];
  return loss;
}
// Split the no-lid run at the valleys between local crests. This prevents two
// quick bumps from looking like one long command to drain the entire meter.
export function forecast(track) {
  const base = simulate(track),
    peaks = [];
  for (const [i, h] of track.heights.entries()) {
    if (h <= 0 || h <= (track.heights[i - 1] || 0) || h < (track.heights[i + 1] || 0)) continue;
    const at = Math.round(((EDGE + i * PITCH) * HZ) / track.speed);
    peaks.push({ i, at, ms: track.values[i] });
  }
  if (roundup(base) === 100) return { bare: 100, zones: [], practice: true, goal: 100 };
  function divide(list) {
    for (let index = 0; index < list.length; index++) {
      const z = list[index];
      z.left = index ? Math.round((list[index - 1].at + z.at) / 2) : 0;
      z.right = index + 1 < list.length ? Math.round((list[index + 1].at + z.at) / 2) : DRIVE;
      z.uncovered = segmentLoss(base, z.left, z.right);
    }
  }
  divide(peaks);
  const risky = peaks.filter((z) => z.uncovered >= 0.45);
  const zones = risky.length ? risky : peaks;
  divide(zones);
  const length = Math.min(120, Math.floor(BUDGET / zones.length));
  function place(lead, width = length) {
    for (const z of zones) {
      z.from = clamp(z.at - lead, 0, DRIVE - width);
      z.to = z.from + width;
    }
  }
  // Key the lead by window count so a replay and its original agree.
  const lead = { 3: 19, 4: 16, 5: 13 }[zones.length] ?? 12;
  place(Math.floor(0.55 * length) + lead);
  const bare = roundup(base);
  if (track.goal != null) return { bare, zones, practice: false, goal: track.goal };

  // Require a real improvement, both on the stripe and with reaction time.
  function achievable() {
    return Math.min(
      ...[0, 12, 22, 30].map((delay) =>
        roundup(simulate(track, (j) => zones.some((z) => j >= z.from + delay && j < z.to + delay))),
      ),
    );
  }
  let score = achievable();
  if (score <= bare) {
    // On some traces most of the spill happens on the downhill side.
    // Try covering through the descent before falling back to practice.
    place(12);
    score = achievable();
  }
  // A single broad hill can use two seconds without taking any cover away
  // from a later hill. Try a centered window, then one biased downhill.
  if (score <= bare && zones.length === 1) {
    for (const before of [HZ + 15, 12]) {
      place(before, 2 * HZ);
      score = achievable();
      if (score > bare) break;
    }
  }
  const practice = score <= bare;
  const goal = practice ? 100 : bare + Math.ceil((score - bare) * 0.62);
  return { bare, zones, practice, goal };
}
export function zoneResult(b, z) {
  let closed = 0;
  for (let j = z.left; j < Math.min(b.tick, z.right); j++) if (coveredAt(b.tape, j)) closed++;
  return { ...z, closed, lost: segmentLoss(b, z.left, z.right) };
}
// Intervals are half-open. Use the recorded tape, including all the short
// taps, instead of estimating activation time from a rounded receipt value.
export function heldIntervals(tape) {
  const result = [];
  for (let j = 0; j < DRIVE;) {
    if (!coveredAt(tape, j)) {
      j++;
      continue;
    }
    const from = j++;
    while (coveredAt(tape, j)) j++;
    result.push({ from, to: j });
  }
  return result;
}

function diagnosis(b, z, holds) {
  // The score rounds to a whole percent. The receipt reports smaller losses.
  if (z.lost === 0) return z.closed ? 'Saved' : 'Clear';
  const local = holds.filter((h) => h.to > z.left && h.from < z.right);
  const empty = b.spent === BUDGET && holds.at(-1)?.to <= z.to;
  if (!local.length) return empty ? 'Lid empty' : 'No cover';
  const first = local[0].from,
    last = local.at(-1).to;
  const before = segmentLoss(b, z.left, first);
  const after = segmentLoss(b, last, z.right);
  if (first > z.from && before >= Math.max(0.1, after)) return 'Late press';
  if (last < z.to && after > 0.1) return empty ? 'Lid empty' : 'Early release';
  if (local.length > 1 && segmentLoss(b, Math.max(first, z.left), Math.min(last, z.right)) > 0)
    return 'Gap in cover';
  if (last <= z.at) return 'Early release';
  if (first > z.at) return 'Late press';
  if (before > 0 && after > 0) return 'Both sides';
  return before > 0 ? 'Before press' : 'After release';
}
export function report(b, plan) {
  const score = roundup(b),
    change = score - plan.bare;
  const holds = heldIntervals(b.tape);
  const losses = plan.zones.map((z) => {
    const entry = zoneResult(b, z);
    return { ...entry, timing: diagnosis(b, entry, holds) };
  });
  const worst = losses.reduce((a, z) => (!a || z.lost > a.lost ? z : a), null);
  return { score, change, worst, losses, holds };
}

// A covered crest can still spill on either slope. Keep the player's other
// holds intact and suggest a shift only if it helps both this hill and the
// delivery. Equal scores favor the smaller correction.
export function betterHold(b, { worst, holds, score }) {
  if (!worst || worst.lost < 0.5 || score === 100) return null;
  const local = holds.filter((h) => h.from < worst.right && h.to > worst.left);
  if (local.length !== 1) return null;
  const [hold] = local;
  let best = null;
  for (const shift of [-12, 12, -24, 24]) {
    const from = hold.from + shift,
      to = hold.to + shift;
    if (from < worst.left || to > worst.right) continue;
    const trial = simulate(
      b.track,
      (tick) =>
        (tick >= from && tick < to) ||
        ((tick < hold.from || tick >= hold.to) && coveredAt(b.tape, tick)),
    );
    if (trial.spent !== b.spent || roundup(trial) <= (best?.score ?? score)) continue;
    if (segmentLoss(trial, worst.left, worst.right) >= worst.lost) continue;
    best = { shift, score: roundup(trial) };
  }
  return best;
}

export function cueAt(tick, plan) {
  const next = plan.zones.find((z) => tick < z.to);
  if (!next) return { phase: 'clear' };
  const left = next.from - tick;
  return { next, left, phase: left > HZ ? 'idle' : left > 0 ? 'ready' : 'hold' };
}
