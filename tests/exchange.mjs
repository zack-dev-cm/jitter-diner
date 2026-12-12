import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import * as pw from '@playwright/test';
import { open, manualFrames, tap, mode, elapse, serve } from './browser.mjs';
import { decode } from '../src/challenges.js';
// Pass a challenge between completely fresh browsers with no shared storage.
// The optional argument accepts the exact offline HTML handed to the player.
const game = process.argv[2] || 'index.html';
const metrics = { hash: createHash('sha256').update(readFileSync(game)).digest('hex'), steps: [] };
let token;
for (const [i, engine] of ['chromium', 'firefox', 'webkit', 'chromium'].entries()) {
  const b = await pw[engine].launch(
    engine === 'webkit'
      ? {
          headless: process.env.JITTER_WEBKIT_HEADED !== '1',
          executablePath: process.env.JITTER_WEBKIT_BINARY,
        }
      : {},
  );
  try {
    const m = { engine, version: b.version(), errors: [], traffic: [] };
    const pg = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    pg.on('request', (r) => {
      if (r.url().startsWith('http')) m.traffic.push('unexpected network');
    });
    pg.on('pageerror', (e) => m.errors.push(e.message));
    await open(pg, pathToFileURL(game).href);
    await manualFrames(pg);
    if (token) {
      const ref = decode(token);
      await tap(pg, 'openFriend');
      await pg.fill('#incoming', token);
      await tap(pg, 'accept');
      await mode(pg, 'ready');
      await tap(pg, 'watch');
      await elapse(pg, 10300);
      await mode(pg, 'playing');
      m.replayed = await pg.innerText('#percent');
      assert.equal(m.replayed, ref.score + '%');
      const fuel = await pg.innerText('#fuel');
      assert.equal(fuel, ((270 - ref.used) / 120).toFixed(2) + 's');
      await elapse(pg, 1800);
      await mode(pg, 'ready');
      assert.equal(await pg.innerText('#count'), '0 / 5');
    }
    if (i < 3) {
      await serve(pg, i !== 1);
      await mode(pg, 'done');
      m.served = await pg.innerText('#percent');
      assert.equal(m.served, i !== 1 ? '100%' : '75%');
      await tap(pg, 'send');
      token = await pg.inputValue('#outgoing');
      assert.match(token, /^JD1-/);
      m.tokenBytes = token.length;
      m.codeDigest = createHash('sha256').update(token).digest('hex');
      if (i === 2) assert.equal(m.codeDigest, metrics.steps[0].codeDigest);
    }
    assert.deepEqual(m.traffic, []);
    assert.deepEqual(m.errors, []);
    metrics.steps.push(m);
  } finally {
    await b.close();
  }
}
console.log(JSON.stringify(metrics, null, 2));
