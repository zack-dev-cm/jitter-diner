import { BUDGET, DRIVE, custom, makeTrack, validTrace } from './track.js';
import { simulate } from './physics.js';

// One unsigned length byte, 16-bit millisecond readings, 1 bit per control
// tick, then a check value for copy errors. No user identifiers or result.
const prefix = 'JD1-';
function checksum(bytes) {
  let sum = 0xffff;
  for (const b of bytes) {
    sum ^= b;
    for (let j = 0; j < 8; j++) sum = sum & 1 ? (sum >>> 1) ^ 0xa001 : sum >>> 1;
  }
  return sum;
}
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
function validTape(tape) {
  if (!(tape instanceof Uint8Array) || tape.length !== DRIVE / 8) return false;
  let n = 0;
  for (let v of tape)
    while (v) {
      v &= v - 1;
      n++;
    }
  return n <= BUDGET;
}
export function challenge(track, tape) {
  if (!validTrace(track.route) || !validTape(tape)) throw Error('Invalid delivery.');
  const buf = new Uint8Array(3 + track.route.length * 2 + tape.length),
    view = new DataView(buf.buffer);
  buf[0] = track.route.length;
  track.route.forEach((v, i) => view.setUint16(1 + i * 2, v));
  buf.set(tape, 1 + track.route.length * 2);
  view.setUint16(buf.length - 2, checksum(buf.subarray(0, -2)));
  return prefix + encode(buf);
}
export function decode(value) {
  try {
    if (typeof value !== 'string' || value.length > 4096) throw Error();
    const code = value.trim().split('#run=').at(-1);
    if (!/^JD1-[a-zA-Z0-9_-]{220,270}$/.test(code)) throw Error();
    const buf = Uint8Array.from(
      atob(code.slice(prefix.length).replaceAll('-', '+').replaceAll('_', '/')),
      (ch) => ch.charCodeAt(0),
    );
    const view = new DataView(buf.buffer),
      n = buf[0];
    if (
      n < 8 ||
      n > 24 ||
      buf.length !== 3 + 2 * n + DRIVE / 8 ||
      checksum(buf.subarray(0, -2)) !== view.getUint16(buf.length - 2) ||
      prefix + encode(buf) !== code
    )
      throw Error();
    const values = Array.from({ length: n }, (_, i) => view.getUint16(1 + 2 * i));
    const tape = buf.slice(1 + 2 * n, -2);
    if (!validTrace(values) || !validTape(tape)) throw Error();
    const track = makeTrack({ ...custom(values, 'friend'), name: 'Friend’s table' });
    const replay = simulate(track, tape);
    return { track, tape, score: Math.round(replay.soup), used: replay.spent };
  } catch {
    throw Error('That challenge looks incomplete. Paste the entire JD1- code or link.');
  }
}
export function shareValue(where, code) {
  if (
    !['https:', 'http:'].includes(where.protocol) ||
    ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(where.hostname)
  )
    return code;
  return where.origin + where.pathname + '#run=' + code;
}

// A tie at 100% goes to the player who spent fewer lid ticks.
export function duel(score, spent, friend) {
  if (score !== friend.score) return Math.sign(score - friend.score);
  return score === 100 ? Math.sign(friend.used - spent) : 0;
}
