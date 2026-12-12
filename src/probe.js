// A test is explicit, only targets this game's own tiny static file and
// never runs after the player exits the dialog. Results stay in memory.
export async function sampleHost({
  signal,
  progress,
  base,
  timeout = 4000,
  gap = 200,
  request = fetch,
  clock = () => performance.now(),
}) {
  const url = new URL('tick.txt', base);
  if (!/^https?:$/.test(url.protocol)) throw Error('Paste response times when playing offline.');
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  signal.addEventListener('abort', cancel, { once: true });
  const results = [];
  let task;
  try {
    for (let i = 0; i < 16; i++) {
      if (signal.aborted) throw Error();
      url.searchParams.set('sample', Date.now() + '-' + i);
      progress(i);
      task = setTimeout(cancel, timeout);
      const t = clock();
      const res = await request(url.href, {
        cache: 'no-store',
        credentials: 'omit',
        mode: 'same-origin',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: ctrl.signal,
      });
      if (!res.ok || (await res.text()).trim() !== 'soup' || ctrl.signal.aborted) throw Error();
      results.push(Math.min(60000, Math.max(0, Math.round(clock() - t))));
      clearTimeout(task);
      if (i !== 15 && gap) await new Promise((done) => setTimeout(done, gap));
    }
    if (signal.aborted) throw Error();
    return results;
  } catch {
    throw Error(
      signal.aborted
        ? 'Sampling cancelled.'
        : 'Couldn’t reach the diner. Try again or paste timings instead.',
    );
  } finally {
    clearTimeout(task);
    signal.removeEventListener('abort', cancel);
  }
}
