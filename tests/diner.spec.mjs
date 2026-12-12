import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { open, manualFrames, elapse, tap, serve, mode, offline } from './browser.mjs';
import { forecast } from '../src/physics.js';
import { makeTrack, orders } from '../src/track.js';
import { decode } from '../src/challenges.js';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await open(page);
  await manualFrames(page);
});

test('offline game, no remote requests, receipt is a valid full-size PNG', async ({ page }) => {
  const traffic = [];
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) traffic.push(req.url());
  });
  await open(page, offline);
  await manualFrames(page);
  await tap(page, 'openCustom');
  await expect(page.locator('#sample')).toBeHidden();
  await tap(page, 'close');
  await serve(page);
  await mode(page, 'done');
  await expect(page.locator('#percent')).toHaveText('75%');
  await expect(page.locator('#instruction')).toContainText('Biggest spill');
  await tap(page, 'report');
  await expect(page.locator('#totals')).toContainText('Median 50 ms');
  await expect(page.locator('#split tbody tr')).toHaveCount(2);
  const ready = page.waitForEvent('download');
  await tap(page, 'save');
  const file = await ready;
  expect(file.suggestedFilename()).toBe('jitter-diner-75.png');
  const png = await readFile(await file.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  expect(traffic).toEqual([]);
});
test('pause, held input, blur, pointer cancellation, resume, menu lock and a 1s stall', async ({
  page,
}) => {
  await tap(page, 'run');
  await elapse(page, 1500);
  await page.keyboard.down('Space');
  await elapse(page, 350);
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#orders button').last()).toBeDisabled();
  await expect(page.locator('#openCustom')).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await mode(page, 'paused');
  await page.keyboard.up('Space');
  const prior = await page.locator('#fuel').textContent();
  await elapse(page, 4000);
  await tap(page, 'resume');
  await elapse(page, 500);
  await expect(page.locator('#fuel')).toHaveText(prior);
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('p');
  await mode(page, 'paused');
  await page.keyboard.press('p');
  await mode(page, 'playing');
  await page
    .locator('#lid')
    .dispatchEvent('pointerdown', { pointerId: 9, button: 0, pointerType: 'touch' });
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'true');
  await page
    .locator('#lid')
    .dispatchEvent('pointercancel', { pointerId: 9, button: 0, pointerType: 'touch' });
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'false');
  await elapse(page, 1050, 1050);
  await mode(page, 'paused');
  await tap(page, 'cancelOrder');
  await mode(page, 'ready');
  await expect(page.locator('#fuel')).toHaveText('2.25s');
  await expect(page.locator('#percent')).toHaveText('100%');
});
test('lid budget, simultaneous inputs, full reset and loss feedback', async ({ page }) => {
  await tap(page, 'run');
  await elapse(page, 500);
  await page.keyboard.down('Space');
  await page.keyboard.down('z');
  await page.keyboard.up('Space');
  await elapse(page, 2250);
  await expect(page.locator('#fuel')).toHaveText('0.00s');
  await expect(page.locator('#lid')).toBeDisabled();
  await page.keyboard.up('z');
  await elapse(page, 4500);
  await expect(page.locator('#flash')).toContainText('spilled');
  await elapse(page, 5000);
  await mode(page, 'done');
  await tap(page, 'again');
  await expect(page.locator('#fuel')).toHaveText('2.25s');
  await expect(page.locator('#flash')).toBeHidden();
  await page.keyboard.press('Escape');
  await mode(page, 'paused');
});
test('hold twice, beat best, replay without re-awarding scores and restore on reload', async ({
  page,
}) => {
  await serve(page, true);
  await mode(page, 'done');
  await expect(page.locator('#percent')).toHaveText('100%');
  await expect(page.locator('#count')).toHaveText('1 / 5');
  await tap(page, 'report');
  await tap(page, 'replay');
  await mode(page, 'playing');
  await expect(page.locator('#lid')).toBeDisabled();
  await elapse(page, 12000);
  await mode(page, 'done');
  await expect(page.locator('#record')).not.toContainText('Previous');
  await serve(page);
  await expect(page.locator('#record')).toContainText('Previous 100%');
  await expect(page.locator('#record')).toContainText('Best 100%');
  await page.reload();
  await expect(page.locator('#count')).toHaveText('1 / 5');
  await expect(page.locator('#record')).toContainText('Best 100%');
});
test('earn all five stamps with human-scale delays, finish shift, play daily', async ({ page }) => {
  for (const [i, item] of orders.entries()) {
    await expect(page.locator('#name')).toHaveText(item.name);
    const plan = forecast(makeTrack(item));
    await tap(page, 'run');
    let at = 0;
    for (const z of plan.zones) {
      const from = Math.round((z.from * 1000) / 120) + 183,
        to = Math.round((z.to * 1000) / 120) + 183;
      await elapse(page, from - at);
      await expect(page.locator('body')).toHaveAttribute('data-cue', 'hold');
      await page.keyboard.down('Space');
      await elapse(page, to - from);
      await page.keyboard.up('Space');
      at = to;
    }
    await elapse(page, 12000 - at);
    await mode(page, 'done');
    await expect(page.locator('#count')).toHaveText(i + 1 + ' / 5');
    if (i === 4) await expect(page.locator('#verdict')).toContainText('Shift complete');
    await tap(page, 'next');
  }
  await expect(page.locator('#name')).toHaveText('Daily special');
  await serve(page);
  await expect(page.locator('#dailyBest')).toContainText('%');
});
test('tap to lock, scene controls, practice, sound, live pause from settings', async ({ page }) => {
  await tap(page, 'sound');
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'sound');
  await tap(page, 'help');
  await tap(page, 'toggle');
  await tap(page, 'slow');
  await tap(page, 'close');
  await tap(page, 'run');
  await elapse(page, 500);
  await tap(page, 'lid');
  await elapse(page, 450);
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'true');
  await tap(page, 'scene');
  await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'false');
  await tap(page, 'help');
  await mode(page, 'paused');
  await expect(page.locator('#slow')).toBeDisabled();
  await page.keyboard.press('Escape');
  await mode(page, 'paused');
  await tap(page, 'resume');
  await elapse(page, 12000);
  await mode(page, 'playing');
  await elapse(page, 6500);
  await mode(page, 'done');
  await expect(page.locator('#send')).toBeHidden();
  await expect(page.locator('#record')).not.toContainText('Best');
  await expect(page.locator('#verdict')).toContainText('Practice');
});
test('challenge round trip includes a watchable run, bad codes and losing tabs leave records intact', async ({
  page,
}) => {
  await serve(page, true);
  await tap(page, 'send');
  const value = await page.inputValue('#outgoing');
  expect(value).toMatch(/^JD1-/);
  const friend = decode(value);
  expect(friend.score).toBe(100);
  await tap(page, 'close');
  await tap(page, 'openFriend');
  await page.fill('#incoming', 'JD1-damaged');
  await tap(page, 'accept');
  await expect(page.locator('#friendStatus')).toContainText('incomplete');
  await page.fill('#incoming', value);
  await tap(page, 'accept');
  await mode(page, 'ready');
  await expect(page.locator('#target')).toHaveText('Match 100%');
  await tap(page, 'watch');
  await elapse(page, 3000);
  await mode(page, 'playing');
  await page.keyboard.press('p');
  await tap(page, 'cancelOrder');
  await mode(page, 'ready');
  await tap(page, 'watch');
  await elapse(page, 12000);
  await mode(page, 'ready');
  await serve(page);
  await expect(page.locator('#percent')).toHaveText('75%');
  await expect(page.locator('#verdict')).toContainText('Try again');
  await expect(page.locator('#count')).toHaveText('1 / 5');
  await page.goto('/index.html#run=' + value);
  await expect(page.locator('#name')).toHaveText('Friend’s table');
  await page.locator('[data-route="cafe"]').click();
  await expect(page).not.toHaveURL(/#run=/);
});

test('frame gaps before a cue, on Cover! and during a hold preserve the prompt and the entire replay', async ({
  page,
}) => {
  async function perform(stalled) {
    if (await page.locator('#again').isVisible()) await tap(page, 'again');
    else await tap(page, 'run');
    await elapse(page, 1700);
    if (stalled) await elapse(page, 367, 367);
    await elapse(page, 250);
    if (stalled) {
      await expect(page.locator('#incomingPeak')).toHaveText('Cover!');
      await elapse(page, 583, 583);
      await expect(page.locator('#incomingPeak')).toBeVisible();
      await expect(page.locator('#incomingPeak')).toHaveText('Cover!');
    }
    await page.keyboard.down('Space');
    await elapse(page, 400);
    const current = () =>
      page.evaluate(() =>
        ['fuel', 'percent', 'seconds', 'cue'].map((id) => document.getElementById(id).textContent),
      );
    const before = await current();
    if (stalled) await elapse(page, 367, 367);
    expect(await current()).toEqual(before);
    await elapse(page, 600);
    await page.keyboard.up('Space');
    await elapse(page, 3100);
    await page.keyboard.down('Space');
    await elapse(page, 400);
    if (stalled) {
      const held = await current();
      await elapse(page, 666, 666);
      expect(await current()).toEqual(held);
      await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#incomingPeak')).toHaveText('Covered');
    }
    await elapse(page, 600);
    await page.keyboard.up('Space');
    await elapse(page, 5100);
    await mode(page, 'done');
    await tap(page, 'send');
    const code = await page.inputValue('#outgoing');
    await tap(page, 'close');
    expect(decode(code).used).toBe(240);
    return code;
  }
  const reference = await perform(false);
  expect(await perform(true)).toBe(reference);
});

test('two perfect bowls compare cover time consistently across the cue, result and receipt', async ({
  page,
}) => {
  await serve(page, true);
  await tap(page, 'send');
  const code = await page.inputValue('#outgoing');
  await tap(page, 'close');
  await tap(page, 'openFriend');
  await page.fill('#incoming', code);
  await tap(page, 'accept');
  await expect(page.locator('#instruction')).toContainText('2.00s');
  for (const [press, verdict, used, won] of [
    [1100, 'Try again', '2.20s', false],
    [1000, 'Tie!', '2.00s', false],
    [800, 'You win!', '1.60s', true],
  ]) {
    await tap(page, press === 1100 ? 'run' : 'again');
    await elapse(page, 1950);
    await page.keyboard.down('Space');
    await elapse(page, press);
    await page.keyboard.up('Space');
    await elapse(page, 4100 - press);
    await page.keyboard.down('Space');
    await elapse(page, press);
    await page.keyboard.up('Space');
    await elapse(page, 6100 - press);
    await mode(page, 'done');
    await expect(page.locator('#verdict')).toHaveText(verdict + ' · 100%');
    await expect(page.locator('#cue')).toHaveText(verdict);
    await expect(page.locator('#delta')).toHaveText('Lid ' + used + ' vs 2.00s');
    await expect(page.locator('#again')).toHaveClass(won ? 'plain' : 'primary');
    await expect(page.locator('#finish .summary')).toHaveClass(won ? 'summary win' : 'summary');
    await tap(page, 'report');
    await expect(page.locator('#totals')).toContainText('Lid used ' + (press / 500).toFixed(3) + 's');
    await tap(page, 'close');
  }
  await expect(page.locator('#count')).toHaveText('1 / 5');
});
test('receipt compares actual holds with suggestions, labels first and second errors, and identifies sources', async ({
  page,
}) => {
  await tap(page, 'run');
  await elapse(page, 1750);
  await page.keyboard.down('Space');
  await elapse(page, 225);
  await page.keyboard.up('Space');
  await elapse(page, 4750);
  await page.keyboard.down('Space');
  await elapse(page, 400);
  await page.keyboard.up('Space');
  await elapse(page, 5100);
  await mode(page, 'done');
  await tap(page, 'report');
  await expect(page.locator('#suggested i')).toHaveCount(2);
  await expect(page.locator('#actual i')).toHaveCount(2);
  await expect(page.locator('#actual')).toHaveAttribute('aria-label', /1.75 to 1.98/);
  await expect(page.locator('#split small')).toHaveText(['Early release', 'Late press']);
  await expect(page.locator('#totals')).toContainText('Simulated route');
  await tap(page, 'close');
  await tap(page, 'send');
  await expect(page.locator('#shareText')).toContainText('Simulated route');
});

test('phone receipt leads with the correction and challenge copy keeps a manual fallback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (t) => {
          window.capturedCode = t;
        },
      },
    });
  });
  await serve(page);
  await tap(page, 'report');
  await expect(page.locator('#advice')).toContainText('Biggest spill');
  await expect(page.locator('#advice')).toBeInViewport({ ratio: 1 });
  expect((await page.locator('#suggested').boundingBox()).height).toBeGreaterThanOrEqual(22);
  await expect(page.locator('#save')).toBeInViewport({ ratio: 1 });
  await tap(page, 'close');
  await tap(page, 'send');
  const code = await page.inputValue('#outgoing');
  await expect(page.locator('#outgoing')).toBeHidden();
  await tap(page, 'copy');
  await expect(page.locator('#copyStatus')).toContainText('Copied');
  expect(await page.evaluate(() => window.capturedCode)).toBe(code);
  await tap(page, 'sendLabel');
  await expect(page.locator('#outgoing')).toBeVisible();
  await tap(page, 'sendLabel');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('Copy denied');
    };
    document.execCommand = () => false;
  });
  await tap(page, 'copy');
  await expect(page.locator('#outgoing')).toBeVisible();
  await expect(page.locator('#copyStatus')).toContainText('Text selected');
  expect(
    await page.locator('#outgoing').evaluate((f) => f.value.slice(f.selectionStart, f.selectionEnd)),
  ).toBe(code);
});

test('receipt clock lines up both tracks with each crest and keeps detailed stats reachable', async ({
  page,
}) => {
  await serve(page, true);
  await tap(page, 'report');
  const zones = forecast(makeTrack(orders[0])).zones;
  const byId = (id) => page.locator('#' + id);
  await expect(page.locator('.timeScale span')).toHaveText(['0s', '2s', '4s', '6s', '8s', '10s']);
  for (const [width, height] of [
    [1280, 800],
    [740, 360],
    [320, 568],
    [375, 760],
  ]) {
    await page.setViewportSize({ width, height });
    const [base, actual, axis] = await Promise.all([
      byId('suggested').boundingBox(),
      byId('actual').boundingBox(),
      page.locator('.timeScale').boundingBox(),
    ]);
    expect(await byId('dialog').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
      1,
    );
    for (const line of [actual, axis]) {
      expect(Math.abs(line.x - base.x)).toBeLessThan(1);
      expect(Math.abs(line.width - base.width)).toBeLessThan(1);
    }
    for (const id of ['actual', 'suggested']) {
      const marks = await byId(id)
        .locator('.crestMark')
        .evaluateAll((items) =>
          items.map((el) => {
            const r = el.getBoundingClientRect();
            return r.x + r.width / 2;
          }),
        );
      expect(marks).toHaveLength(zones.length);
      for (const [i, mark] of marks.entries()) {
        expect(Math.abs(mark - (base.x + (zones[i].at / 1200) * base.width))).toBeLessThan(1);
      }
    }
  }
  await expect(byId('receiptStats')).toBeHidden();
  await expect(byId('routeInfo')).toBeInViewport({ ratio: 1 });
  await tap(page, 'routeInfo');
  await expect(byId('receiptStats')).toBeVisible();
  await expect(byId('receiptStats')).toContainText('Peak 424 ms');
  await expect(byId('coaching')).toBeInViewport({ ratio: 1 });
  const gap = await byId('dialog').evaluate(
    (d) =>
      d.getBoundingClientRect().bottom - d.querySelector('#coaching').getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThanOrEqual(12);
  await tap(page, 'close');
  await tap(page, 'report');
  await expect(byId('receiptStats')).toBeHidden();
  await expect(byId('advice')).toBeInViewport({ ratio: 1 });
});
