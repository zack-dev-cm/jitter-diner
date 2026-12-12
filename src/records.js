import { orders } from './track.js';

// Custom traces and friend challenges stay in this tab. Only order scores
// share a storage key across tabs. All UTC dates share one daily slot.
const prefix = 'jd-v1-';
const dailyKey = prefix + 'daily';
const slots = new Set([dailyKey, ...orders.map((o) => prefix + o.id)]);

function parse(key, raw) {
  if (!raw) return null;
  let r;
  try {
    r = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!r || ![r.best, r.last].every((x) => Number.isInteger(x) && x >= 0 && x <= 100) || r.best < r.last)
    return null;
  if (key === dailyKey) {
    if (typeof r.id !== 'string' || !/^day-\d{4}-\d{2}-\d{2}$/.test(r.id)) return null;
    const iso = r.id.slice(4);
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  } else if (r.id !== key.slice(prefix.length)) return null;
  return { id: r.id, best: r.best, last: r.last };
}

// UTC IDs sort chronologically. Never mix scores from two different dates.
// Within one date/order the most recent attempt wins only the "last" field.
function merge(latest, earlier) {
  if (!earlier) return latest;
  if (latest.id !== earlier.id) return latest.id > earlier.id ? latest : earlier;
  return latest.best >= earlier.best ? latest : { ...latest, best: earlier.best };
}

export function createRecords(getStore = () => window.localStorage) {
  const cache = new Map();
  const unsaved = new Set();
  function keys(track) {
    const id = track.id || track.values.join(',');
    const key = track.id ? (track.day ? dailyKey : prefix + id) : null;
    return { id, key: slots.has(key) ? key : null };
  }
  function read(track) {
    const { id, key } = keys(track);
    const local = cache.get(id);
    if (key) {
      try {
        const saved = parse(key, getStore().getItem(key));
        if (saved?.id === id) {
          const value = unsaved.has(id) ? merge(local, saved) : merge(saved, local);
          cache.set(id, value);
          return value;
        }
      } catch {
        // A blocked store leaves the in-memory score available.
      }
    }
    return local ?? null;
  }
  function record(track, score) {
    const { id, key } = keys(track);
    const attempt = merge({ id, best: score, last: score }, cache.get(id));
    cache.set(id, attempt);
    if (!key) return true;
    try {
      // Re-read immediately before writing. A storage event can still be queued.
      const db = getStore();
      const next = merge(attempt, parse(key, db.getItem(key)));
      if (next.id !== id) return true;
      cache.set(id, next);
      db.setItem(key, JSON.stringify(next));
      unsaved.delete(id);
      return true;
    } catch {
      unsaved.add(id);
      return false;
    }
  }

  // Two windows can finish in the same frame. Compare the observed write
  // against the current value and repair only a lost best or newer date.
  function sync({ key, oldValue, newValue, storageArea }) {
    if (key !== null && !slots.has(key)) return false;
    try {
      const db = getStore();
      if (storageArea && storageArea !== db) return false;
      if (newValue === null) {
        // Respect an explicit clear. Per-tab routes have no shared key.
        for (const id of cache.keys()) {
          const slot = id.startsWith('day-') ? dailyKey : prefix + id;
          if (slots.has(slot) && (!key || key === slot)) {
            cache.delete(id);
            unsaved.delete(id);
          }
        }
        return true;
      }
      const seen = parse(key, newValue);
      if (!seen) return false;
      const current = parse(key, db.getItem(key));
      if (!current) return false;
      const next = merge(current, merge(seen, parse(key, oldValue)));
      if (next !== current) db.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }
  return { read, record, sync };
}
