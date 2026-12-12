// Use the real compositor clock here. A missed cue fails the run rather than
// replaying until we see a good result. Frame statistics describe this host.
import { chromium, firefox, webkit } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { offline } from './browser.mjs';
const all = { chromium, firefox, webkit };
const metrics = {
  hash: createHash('sha256').update(readFileSync('index.html')).digest('hex'),
  results: [],
};
for (const key of ['chromium', 'webkit', 'firefox']) {
  const pw = all[key],
    b = await pw.launch(
      key === 'webkit'
        ? {
            headless: process.env.JITTER_WEBKIT_HEADED !== '1',
            executablePath: process.env.JITTER_WEBKIT_BINARY,
          }
        : {},
    );
  try {
    const mobile = key === 'chromium';
    const pg = await b.newPage({
      hasTouch: mobile,
      isMobile: mobile,
      viewport: mobile ? { width: 375, height: 760 } : { width: 1280, height: 800 },
    });
    const errors = [],
      net = [];
    pg.on('pageerror', (e) => errors.push(e.message));
    pg.on('request', (r) => {
      if (r.url().startsWith('http')) net.push(r.url());
    });
    await pg.goto(offline);
    await pg.evaluate(() => document.fonts.ready);
    await pg.evaluate(() => {
      window.times = [];
      function tick(t) {
        if (document.body.dataset.mode === 'playing') times.push(t);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    await pg.locator('#sound').click();
    const cdp = mobile ? await pg.context().newCDPSession(pg) : null;
    const start = Date.now();
    if (mobile) await pg.tap('#run');
    else await pg.click('#run');
    const coords = await pg.locator('#lid').boundingBox();
    const points = [{ x: coords.x + 22, y: coords.y + 22 }];
    const inputs = [];
    for (let i = 0; i < 2; i++) {
      await pg.waitForFunction(() => document.body.dataset.cue === 'hold');
      await pg.waitForTimeout(185);
      if (mobile)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
      else await pg.keyboard.down('Space');
      inputs.push(await pg.locator('#lid').getAttribute('aria-pressed'));
      await pg.waitForFunction(() => document.body.dataset.cue !== 'hold');
      await pg.waitForTimeout(135);
      if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await pg.keyboard.up('Space');
      inputs.push(await pg.locator('#lid').getAttribute('aria-pressed'));
    }
    await pg.waitForFunction(() => document.body.dataset.mode === 'done');
    const elapsed = Date.now() - start;
    const perf = await pg.evaluate(() => {
      const gaps = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        count: times.length,
        fps: Math.round((1000 * (times.length - 1)) / (times.at(-1) - times[0])),
        p95ms: Math.round(gaps[Math.floor(gaps.length * 0.95)]),
        worst: Math.round(gaps.at(-1)),
        over50ms: gaps.filter((x) => x > 50).length,
        score: document.querySelector('#percent').textContent,
        msg: document.querySelector('#verdict').textContent,
        sound: document.querySelector('#sound').getAttribute('aria-pressed'),
      };
    });
    const row = {
      engine: key,
      version: b.version(),
      input: mobile ? 'emulated touch' : 'keyboard',
      elapsed,
      inputs,
      ...perf,
      net,
      errors,
    };
    metrics.results.push(row);
    assert.deepEqual(inputs, ['true', 'false', 'true', 'false']);
    assert.equal(perf.score, '100%');
    assert.equal(perf.sound, 'true');
    assert.deepEqual(errors, []);
    assert.deepEqual(net, []);
  } finally {
    await b.close();
  }
}
console.log(JSON.stringify(metrics, null, 2));
