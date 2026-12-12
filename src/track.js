// Positions are in scene pixels. Time always advances in whole 120 Hz ticks.
export const HZ = 120,
  TRAVEL = 10,
  END = 11.8;
export const DRIVE = HZ * TRAVEL,
  FINISH = HZ * END,
  BUDGET = 270;
export const PITCH = 137,
  EDGE = 144,
  FLOOR = 414;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const mix = (a, b, u) => a + (b - a) * u;
export const roundup = (b) => Math.round(b.soup);
export function noise(i) {
  const x = Math.sin(i * 12.9898 + 84.32) * 43758.5453;
  return x - Math.floor(x);
}

export const orders = [
  {
    id: 'cafe',
    name: 'Café rush',
    guest: 'Pepper',
    theme: 0,
    goal: 90,
    values: [37, 31, 62, 237, 44, 38, 60, 107, 56, 39, 424, 64, 42, 123, 39, 38],
  },
  {
    id: 'matinee',
    name: 'Movie night',
    guest: 'Peach',
    theme: 1,
    goal: 84,
    values: [55, 59, 301, 56, 60, 65, 401, 61, 43, 47, 46, 43, 440, 38, 31, 42],
  },
  {
    id: 'rain',
    name: 'Rain check',
    guest: 'Mochi',
    theme: 2,
    goal: 77,
    values: [30, 33, 30, 370, 40, 280, 54, 50, 67, 89, 431, 42, 318, 30, 31, 47],
  },
  {
    id: 'train',
    name: 'Last train',
    guest: 'Nori',
    theme: 3,
    goal: 73,
    values: [45, 64, 325, 93, 40, 287, 47, 84, 652, 40, 165, 87, 385, 39, 242, 42],
  },
  {
    id: 'dawn',
    name: 'Sunrise club',
    guest: 'Sunny',
    theme: 4,
    goal: 68,
    values: [40, 48, 295, 36, 512, 356, 39, 34, 489, 40, 35, 351, 49, 284, 411, 36, 42, 45],
  },
];
export const quiet = {
  id: 'quiet',
  name: 'Quiet line',
  guest: 'Pepper',
  theme: 0,
  goal: 100,
  values: [27, 29, 27, 31, 30, 29, 25, 31, 33, 28, 28, 28, 29, 25, 28, 27],
};
export function daily(iso = new Date().toISOString().slice(0, 10)) {
  // UTC keeps the order identical everywhere. Small integer PRNG for repeatable routes.
  let n = Number(iso.replaceAll('-', '')) | 0;
  function rng() {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  }
  rng();
  rng();
  rng();
  const count = 2 + Math.floor(rng() * 4),
    size = count > 3 ? 16 + Math.floor(rng() * 2) : 13 + Math.floor(rng() * 5);
  const values = Array.from({ length: size }, () => Math.floor(30 + rng() * 34));
  const slots = size - 3 - count * 2;
  const beats = Array.from({ length: count }, () => Math.floor(rng() * (slots + 1))).sort(
    (a, b) => a - b,
  );
  for (let i = 0; i < count; i++)
    values[2 + i * 2 + beats[i]] = Math.floor(250 + rng() * (count > 3 ? 160 : 260));
  const server = orders[Math.floor(rng() * orders.length)];
  return {
    id: 'day-' + iso,
    guest: server.guest,
    theme: server.theme,
    name: 'Daily special',
    day: iso,
    values,
    goal: [0, 0, 94, 77, 76, 63][count],
  };
}
export function parseTrace(text) {
  if (typeof text !== 'string' || text.length > 450) throw Error('Paste 8 to 24 times in milliseconds.');
  const parts = text.trim().split(/(?:\s*,\s*|\s+)/);
  if (!parts.every((s) => /^\d+(?:\.\d+)?$/.test(s) && Number(s) <= 60000))
    throw Error('Use numbers from 0 to 60000 without units. Separate them with a space or comma.');
  if (parts.length < 8 || parts.length > 24)
    throw Error('Use 8 to 24 times. You entered ' + parts.length + '.');
  return parts.map((s) => Math.round(Number(s)));
}
export function validTrace(values) {
  return (
    Array.isArray(values) &&
    values.length >= 8 &&
    values.length <= 24 &&
    Array.from(values).every((n) => Number.isInteger(n) && n >= 0 && n <= 60000)
  );
}
export function makeTrack(spec) {
  if (!validTrace(spec.values)) throw Error('Invalid timing list.');
  const route = Object.freeze([...spec.values]);
  const sorted = [...route].sort((a, b) => a - b),
    n = route.length;
  const median = (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2;
  const total = EDGE * 2 + (n - 1) * PITCH;
  const speed = total / TRAVEL;
  const heights = Object.freeze(
    route.map((ms) => 110 * (1 - Math.exp(-Math.max(0, ms - median) / 152))),
  );
  function road(x) {
    const f = (x - EDGE) / PITCH,
      i = Math.floor(f),
      u = (1 - Math.cos(Math.PI * (f - i))) / 2;
    return FLOOR - mix(heights[i] || 0, heights[i + 1] || 0, u);
  }
  return Object.freeze({
    ...spec,
    values: route,
    route,
    heights,
    median,
    peak: sorted[n - 1],
    total,
    speed,
    road,
  });
}
export function custom(values, kind = 'paste') {
  return {
    name: kind === 'spike' ? 'Extra bump' : kind === 'sample' ? 'My connection' : 'My route',
    guest: 'Pepper',
    theme: 0,
    values,
    kind,
  };
}
export function bump(track) {
  // Rebuild the entire course before departure. Never edit a floor under a moving skater.
  const values = [...track.route],
    mid = Math.floor(values.length / 2);
  let best = -1,
    rank = -Infinity;
  for (let i = 1; i < values.length - 1; i++) {
    if (values[i] >= 60000) continue;
    const quality =
      (values[i] <= track.median ? 1e6 : 0) - values[i - 1] - values[i + 1] - Math.abs(i - mid) * 50;
    if (quality > rank) {
      rank = quality;
      best = i;
    }
  }
  if (best < 0 || track.median >= 60000)
    throw Error('This route has no room for another bump. Try a different trace.');
  values[best] = Math.min(60000, Math.max(values[best] + 420, Math.ceil(track.median + 490)));
  return custom(values, 'spike');
}

// Challenge codes intentionally omit provenance. Never label another player's
// numbers as measured merely because they arrived in a replay.
export function traceSource(track) {
  if (track.day) return 'Generated daily route';
  return (
    {
      friend: 'Challenge · original source unknown',
      paste: 'Pasted timings',
      spike: 'Includes a fictional spike',
      sample: 'Browser response times to this host',
    }[track.kind] ?? 'Simulated route'
  );
}
