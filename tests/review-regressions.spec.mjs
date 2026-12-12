// Regression cases from release reviews. Drive the same controls as a player.
import { test, expect } from '@playwright/test';
import { open, manualFrames, serve, tap, mode, elapse } from './browser.mjs';
import { makeTrack, orders, custom, HZ, FINISH } from '../src/track.js';
import { simulate, forecast, heldIntervals } from '../src/physics.js';
import { challenge, decode } from '../src/challenges.js';

const cafe = makeTrack(orders[0]);
const code = (both) =>
  challenge(cafe, simulate(cafe, (j) => (j >= 234 && j < 354) || (both && j >= 726 && j < 846)).tape);
const original = code(false);
const replacement = code(true);

test('the same 1250–1700 ms hold produces identical ticks at different frame rates', async ({
  page,
}) => {
  await start(page);
  await page.locator('[data-route="dawn"]').click();
  let reference;
  for (const step of [25, 10, 20]) {
    await tap(page, reference ? 'again' : 'run');
    await elapse(page, 1250, step);
    await page.keyboard.down('Space');
    await elapse(page, 450, step);
    await page.keyboard.up('Space');
    await elapse(page, 10500);
    await mode(page, 'done');
    await tap(page, 'send');
    const token = await page.inputValue('#outgoing');
    const round = decode(token);
    expect(heldIntervals(round.tape), step + ' ms frames').toEqual([{ from: 150, to: 204 }]);
    expect(round.used).toBe(54);
    if (reference) expect(token).toBe(reference);
    reference = token;
    await tap(page, 'close');
  }
});

test('a 50 ms tap between paints spends six ticks and produces the same replay', async ({ page }) => {
  await start(page);
  await page.locator('[data-route="dawn"]').click();
  let reference;
  for (const defer of [false, true]) {
    await tap(page, defer ? 'again' : 'run');
    await elapse(page, 1210);
    const wait = (ms) =>
      defer ? page.evaluate((time) => window.deferFrame(time), ms) : elapse(page, ms);
    await wait(40);
    await page.keyboard.down('Space');
    await wait(50);
    await page.keyboard.up('Space');
    await elapse(page, 10);
    await elapse(page, 10700);
    await mode(page, 'done');
    await tap(page, 'send');
    const token = await page.inputValue('#outgoing');
    const round = decode(token);
    expect(heldIntervals(round.tape)).toEqual([{ from: 150, to: 156 }]);
    expect(round.used).toBe(6);
    if (reference) expect(token).toBe(reference);
    reference = token;
    await tap(page, 'close');
  }
});

async function start(p, url = '/') {
  await p.bringToFront();
  await open(p, url);
  await manualFrames(p);
}
async function paste(p, token) {
  await tap(p, 'openFriend');
  await p.fill('#incoming', token);
  await tap(p, 'accept');
  await mode(p, 'ready');
}
async function perform(p, order, sampleTicks = [], delay = 0) {
  const t = makeTrack(order);
  const plan = forecast(t);
  const keys = plan.zones.flatMap((z) => [
    [z.from + delay, 'down'],
    [z.to + delay, 'up'],
  ]);
  for (const tick of sampleTicks) keys.push([tick, 'sample']);
  keys.push([FINISH, 'finish']);
  await tap(p, 'run');
  let elapsed = 0;
  const flashes = [];
  for (const [tick, key] of keys.sort(([a], [b]) => a - b)) {
    // Sample one quarter tick past each boundary to avoid float drift.
    const ms = ((tick + 0.25) * 1000) / HZ;
    await elapse(p, ms - elapsed, 1000 / 60);
    elapsed = ms;
    if (key === 'down') await p.keyboard.down('Space');
    if (key === 'up') await p.keyboard.up('Space');
    if (key === 'sample')
      flashes.push((await p.locator('#flash').isVisible()) ? await p.innerText('#flash') : null);
  }
  await mode(p, 'done');
  await tap(p, 'send');
  const replay = decode(await p.inputValue('#outgoing'));
  const control = simulate(t, (j) => plan.zones.some((z) => j >= z.from + delay && j < z.to + delay));
  expect(replay.tape, 'input must match the requested holds tick for tick').toEqual(control.tape);
  await tap(p, 'close');
  return flashes;
}
test('01 An older tab cannot erase a better score and stamp', async ({ context, page: a }) => {
  await start(a);
  await serve(a);
  await expect(a.locator('#verdict')).toContainText('75%');
  const b = await context.newPage();
  await start(b);
  await serve(b, true);
  await expect(b.locator('#count')).toHaveText('1 / 5');
  await expect(b.locator('[data-route="cafe"] .high')).toHaveText('100%');
  await a.bringToFront();
  await expect(a.locator('#count')).toHaveText('1 / 5');
  await expect(a.locator('#record')).toContainText('Best 100%');
  await serve(a);
  await mode(a, 'done');
  await expect(a.locator('#record')).toContainText('Previous 100%');
  await expect(a.locator('#verdict')).toContainText('75%');
  await a.reload();
  await mode(a, 'ready');
  await expect(a.locator('#count')).toHaveText('1 / 5');
  await expect(a.locator('[data-route="cafe"] .high')).toHaveText('100%');
  await b.bringToFront();
  await expect(b.locator('#count')).toHaveText('1 / 5');
});
test('02 Finishing a previous UTC order keeps the new daily best', async ({ context, page: a }) => {
  const tomorrow = new Date('2026-12-13T00:01:17Z');
  await a.clock.setFixedTime(new Date('2026-12-12T23:59:29Z'));
  await start(a);
  await tap(a, 'daily');
  await a.clock.setFixedTime(tomorrow);
  const b = await context.newPage();
  await b.clock.setFixedTime(tomorrow);
  await start(b);
  await tap(b, 'daily');
  await serve(b);
  await mode(b, 'done');
  await expect(b.locator('#dailyBest')).toHaveText('70%');
  await a.bringToFront();
  await serve(a);
  await mode(a, 'done');
  await expect(a.locator('#verdict')).toContainText('69%');
  await expect(a.locator('#dailyBest')).toHaveText('70%');
  await b.bringToFront();
  await b.reload();
  await mode(b, 'ready');
  expect(await b.locator('#dailyBest').textContent()).toBe('70%');
});
test('03 Accepting a different challenge retires the previous URL', async ({ page }) => {
  await start(page, '/?via=menu#run=' + original);
  await expect(page.locator('#target')).toHaveText('Beat 81%');
  const before = page.url();
  await tap(page, 'openFriend');
  await page.fill('#incoming', 'JD1-invalid');
  await tap(page, 'accept');
  await expect(page.locator('#friendStatus')).toContainText('incomplete');
  await tap(page, 'close');
  expect(page.url()).toBe(before);
  await paste(page, new URL('/#run=' + replacement, page.url()).href);
  await expect(page.locator('#target')).toHaveText('Match 100%');
  expect(page.url()).toBe(before.split('#')[0]);
  await page.reload();
  await mode(page, 'ready');
  await expect(page.locator('#target')).toHaveText('Goal 90%');
  await open(page, '/#run=' + replacement);
  await expect(page.locator('#target')).toHaveText('Match 100%');
  expect(new URL(page.url()).hash).toBe('#run=' + replacement);
});
test('04 Scored custom route requires action and rewards the shown holds', async ({ page }) => {
  const values = [575, 120, 40, 800, 85, 575, 40, 800];
  await start(page);
  await tap(page, 'openCustom');
  await page.fill('#trace', values.join(' '));
  await tap(page, 'load');
  await serve(page);
  await mode(page, 'done');
  await expect(page.locator('#target')).toHaveText('Goal 66%');
  await expect(page.locator('#verdict')).toHaveText('Delivered · 61%');
  await page.locator('[data-route="cafe"]').click();
  await tap(page, 'openCustom');
  await page.fill('#trace', values.join(' '));
  await tap(page, 'load');
  await perform(page, custom(values));
  await expect(page.locator('#verdict')).toHaveText('Served! · 69%');
  await expect(page.locator('#instruction')).toContainText('0.1s later scored 70%');
  await tap(page, 'report');
  await expect(page.locator('#split .worst')).toHaveCount(1);
  await expect(page.locator('#split .worst')).toContainText('4.5s');
  await expect(page.locator('#split .worst small')).toHaveText('Both sides');
  await expect(page.locator('#split .worst td').last()).toHaveText('13.5%');
});
test('05 A spill on the receipt must not be announced as Saved!', async ({ page }) => {
  await start(page);
  await page.locator('[data-route="dawn"]').click();
  const flashes = await perform(page, orders[4], [382, 430, 444]);
  expect(flashes).not.toContain('Saved!');
  expect(flashes.at(-1)).toBe('−5% spilled');
  await tap(page, 'report');
  const row = page.locator('#split tr').filter({ hasText: '512 ms' });
  await expect(row).toHaveCount(1);
  await expect(row.locator('td').last()).toHaveText('5.0%');
  await expect(page.locator('#split small').first()).toHaveText('After release');
});
test('06 A challenge at practice speed warns before the player starts', async ({ page }) => {
  await start(page);
  await tap(page, 'help');
  await tap(page, 'slow');
  await tap(page, 'close');
  await paste(page, original);
  await expect(page.locator('#target')).toHaveText('Practice');
  await expect(page.locator('#instruction')).toContainText('Practice speed');
  await tap(page, 'run');
  await elapse(page, 3000);
  await page.keyboard.down('Space');
  await elapse(page, 1500);
  await page.keyboard.up('Space');
  await elapse(page, 4800);
  await page.keyboard.down('Space');
  await elapse(page, 1500);
  await page.keyboard.up('Space');
  await elapse(page, 8500);
  await mode(page, 'done');
  await expect(page.locator('#verdict')).toHaveText('Practice · 100%');
  await expect(page.locator('#send')).toBeHidden();
  await paste(page, replacement);
  await expect(page.locator('#target')).toHaveText('Practice');
  await expect(page.locator('#instruction')).toContainText('Practice speed');
  await tap(page, 'help');
  await tap(page, 'slow');
  await tap(page, 'close');
  await expect(page.locator('#instruction')).toContainText('Match a full bowl');
  await expect(page.locator('#target')).toHaveText('Match 100%');
  await serve(page, true);
  await expect(page.locator('#verdict')).toContainText('Tie!');
  await expect(page.locator('#send')).toBeVisible();
});

test('a difficult practice import stays unranked, but a legacy duel on it still works', async ({
  page,
}) => {
  const values = [50, 47, 78, 211, 41, 435, 510, 211];
  const t = makeTrack(custom(values));
  await start(page);
  await tap(page, 'openCustom');
  await page.fill('#trace', values.join(' '));
  await tap(page, 'load');
  await expect(page.locator('#target')).toHaveText('Practice');
  await expect(page.locator('#instruction')).toContainText('Practice only');
  await expect(page.locator('#cue')).toHaveText('2 bumps');
  await serve(page);
  await expect(page.locator('#verdict')).toHaveText('Practice · 92%');
  await expect(page.locator('#record')).not.toContainText('Best');
  await expect(page.locator('#send')).toBeHidden();
  await tap(page, 'report');
  await tap(page, 'routeInfo');
  await expect(page.locator('#receiptStats')).toContainText('Practice');
  await tap(page, 'close');
  await paste(page, challenge(t, simulate(t).tape));
  await expect(page.locator('#target')).toHaveText('Beat 92%');
  await serve(page);
  await expect(page.locator('#verdict')).toHaveText('Tie! · 92%');
  await expect(page.locator('#send')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('a clean cover earns feedback after the interval ends, including the last hill', async ({
  page,
}) => {
  await start(page);
  expect(await perform(page, orders[0], [400, 531, 1201])).toEqual([null, 'Saved!', 'Saved!']);
  await tap(page, 'report');
  await expect(page.locator('#split .worst')).toHaveCount(0);
  await expect(page.locator('#split small')).toHaveText(['Saved', 'Saved']);
});

test('the phone receipt identifies a small spill even when the score rounds to 100%', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await start(page);
  for (const [delay, loss] of [
    [33, '0.1%'],
    [32, '<0.1%'],
  ]) {
    if (delay === 32) {
      await tap(page, 'menu');
      await page.locator('[data-route="cafe"]').click();
    }
    expect(await perform(page, orders[0], [1201], delay)).toEqual([null]);
    await expect(page.locator('#verdict')).toHaveText('Served! · 100%');
    await expect(page.locator('#instruction')).toHaveText(
      'Rounded to 100%. You spilled ' + (delay === 32 ? 'under 0.1%' : '0.1%') + ' in total.',
    );
    await tap(page, 'report');
    await expect(page.locator('#split small')).toHaveText(['Saved', 'Before press']);
    await expect(page.locator('#split .worst td').last()).toHaveText(loss);
    await expect(page.locator('#save')).toBeInViewport({ ratio: 1 });
    await tap(page, 'close');
  }
});
