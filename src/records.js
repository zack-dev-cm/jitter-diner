// Only known order IDs and integer scores may reach browser storage. Custom
// tracks and friends' traces keep per-tab records, keyed by their actual values.
export function createRecords(getStore = () => window.localStorage) {
  const cache = new Map();
  function keys(track) {
    const persisted = track.id;
    const id = persisted || track.values.join(',');
    const store = persisted ? 'jd-v1-' + (track.day ? 'daily' : id) : null;
    return { id, store };
  }
  function read(track) {
    const { id, store } = keys(track);
    if (cache.has(id)) return cache.get(id);
    if (store)
      try {
        const r = JSON.parse(getStore().getItem(store));
        if (
          r &&
          r.id === id &&
          [r.best, r.last].every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
          r.best >= r.last
        ) {
          cache.set(id, r);
          return r;
        }
      } catch {
        /* A disabled or corrupt store never blocks a round. */
      }
    return null;
  }
  function record(track, score) {
    const { id, store } = keys(track);
    const r = { id, best: Math.max(read(track)?.best ?? 0, score), last: score };
    cache.set(id, r);
    if (store)
      try {
        getStore().setItem(store, JSON.stringify(r));
      } catch {
        return false;
      }
    return true;
  }
  return { read, record };
}
