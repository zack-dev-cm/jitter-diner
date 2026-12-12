// Keep one WebKit page and its local records alive across multiple duels.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { webkit } from '@playwright/test';
import { mode, open, manualFrames, tap, serve, elapse, offline } from './browser.mjs';
const log = (e) => console.log(JSON.stringify({ at: Date.now(), ...e }));
log({ build: createHash('sha256').update(readFileSync('index.html')).digest('hex') });
const browser = await webkit.launch({
  headless: process.env.JITTER_WEBKIT_HEADED !== '1',
  executablePath: process.env.JITTER_WEBKIT_BINARY,
});
let closing = false,
  errors = [];
function fail(label) {
  errors.push(label);
  log({ error: label });
}
browser.on('disconnected', () => {
  if (!closing) fail('disconnected');
});
try {
  const pg = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  pg.setDefaultTimeout(14000);
  pg.on('crash', () => fail('page crashed'));
  pg.on('pageerror', (e) => fail('script ' + e.message));
  pg.on('close', () => {
    if (!closing) fail('unexpected close');
  });
  pg.on('request', (r) => {
    if (r.url().startsWith('http')) fail('network request');
  });
  await open(pg, offline);
  await manualFrames(pg);
  async function record(k, step) {
    const state = await pg.evaluate(() =>
      Object.fromEntries(
        ['name', 'cue', 'percent', 'fuel', 'verdict', 'count'].map((id) => [
          id,
          document.getElementById(id).textContent,
        ]),
      ),
    );
    log({ k, step, ...state });
    return state;
  }
  for (let k = 1; k <= 15; k++) {
    if (k > 1) await pg.locator('[data-route="cafe"]').click();
    await serve(pg, true);
    await mode(pg, 'done');
    assert.equal((await record(k, 'original')).percent, '100%');
    await tap(pg, 'send');
    const code = await pg.inputValue('#outgoing');
    await tap(pg, 'close');
    await tap(pg, 'openFriend');
    await pg.fill('#incoming', code);
    await tap(pg, 'accept');
    await tap(pg, 'watch');
    await elapse(pg, 3000);
    await pg.keyboard.press('p');
    await mode(pg, 'paused');
    await tap(pg, 'cancelOrder');
    await mode(pg, 'ready');
    await record(k, 'exit');
    await tap(pg, 'watch');
    await elapse(pg, 8000);
    await record(k, 'watch');
    await elapse(pg, 4000);
    await mode(pg, 'ready');
    await record(k, 'returned');
    await serve(pg);
    await mode(pg, 'done');
    const state = await record(k, 'served');
    assert.equal(state.percent, '75%');
    assert.match(state.verdict, /Try again/);
    assert.equal(state.count, '1 / 5');
  }
  assert.deepEqual(errors, []);
  log({ complete: true });
} catch (e) {
  fail(e.message);
  throw e;
} finally {
  closing = true;
  await browser.close();
}
