import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, manualFrames, elapse, tap, mode, serve } from './browser.mjs';

test('play, settings, narrow route menu, receipts and challenge forms pass tagged axe checks', async ({
  page,
}) => {
  await open(page);
  const failures = [];
  async function check(label) {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of violations)
      failures.push([label, v.id, v.nodes.map((n) => [n.target, n.failureSummary])]);
  }
  await check('ready');
  await tap(page, 'help');
  await check('settings');
  await tap(page, 'close');
  await page.setViewportSize({ width: 360, height: 780 });
  await tap(page, 'menu');
  await check('orders');
  await tap(page, 'close');
  await tap(page, 'quickCustom');
  await check('custom');
  await tap(page, 'close');
  await tap(page, 'quickFriend');
  await check('challenge');
  await tap(page, 'close');
  await page.setViewportSize({ width: 1280, height: 800 });
  await manualFrames(page);
  await tap(page, 'run');
  await elapse(page, 1950);
  await check('cover');
  await elapse(page, 10500);
  await mode(page, 'done');
  await check('result');
  await tap(page, 'report');
  await check('receipt');
  await tap(page, 'routeInfo');
  await check('receipt details');
  await tap(page, 'close');
  await tap(page, 'send');
  await check('share');
  expect(failures).toEqual([]);
});

test('16 same-host samples on demand, including cancellation and bad response', async ({
  page,
  baseURL,
}) => {
  const req = [];
  page.on('request', (r) => {
    if (r.url().includes('tick.txt')) req.push(r);
  });
  await open(page);
  await page.context().addCookies([{ name: 'marker', value: 'only-on-page', url: baseURL }]);
  await tap(page, 'openCustom');
  expect(req).toHaveLength(0);
  await tap(page, 'sample');
  await expect(page.locator('#traceStatus')).toContainText('16 readings ready', { timeout: 12000 });
  expect(req.length).toBe(16);
  for (const x of req) {
    expect(x.url()).toContain(baseURL + '/tick.txt?sample=');
    const headers = await x.allHeaders();
    expect(headers.referer || '').toBe('');
    expect(headers.cookie || '').toBe('');
  }
  const trace = await page.inputValue('#trace');
  expect(trace.split(' ')).toHaveLength(16);
  await tap(page, 'load');
  await expect(page.locator('#name')).toHaveText('My connection');
  await tap(page, 'openCustom');
  await tap(page, 'sample');
  await page.waitForTimeout(300);
  await tap(page, 'close');
  const n = req.length;
  await page.waitForTimeout(600);
  expect(req.length).toBe(n);
  await page.route('**/tick.txt?*', (r) => r.fulfill({ status: 404, body: 'no soup' }));
  await tap(page, 'openCustom');
  await tap(page, 'sample');
  await expect(page.locator('#traceStatus')).toContainText('Couldn’t');
  await expect(page.locator('#load')).toBeEnabled();
  await expect(page.locator('#trace')).toHaveValue(trace);
});

test('pasted route inputs, spike change, stats, offline privacy, and challenge errors', async ({
  page,
}) => {
  await open(page);
  await manualFrames(page);
  await tap(page, 'openCustom');
  await page.fill('#trace', '1 2 3 <b>invalid</b> 5 6 7 8');
  await tap(page, 'load');
  await expect(page.locator('#traceStatus')).toContainText('numbers');
  await tap(page, 'useCurrent');
  await tap(page, 'spike');
  await expect(page.locator('#traceStatus')).toContainText('58 ms');
  await tap(page, 'load');
  await expect(page.locator('#name')).toHaveText('Extra bump');
  await serve(page);
  await tap(page, 'report');
  await expect(page.locator('#totals')).toContainText('Median 58 ms');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  await tap(page, 'close');
  await tap(page, 'openCustom');
  await page.fill('#trace', '310 '.repeat(16));
  await tap(page, 'load');
  await expect(page.locator('#target')).toHaveText('Practice');
  await serve(page);
  await expect(page.locator('#percent')).toHaveText('100%');
  await page.goto('/index.html#run=JD1-error');
  await expect(page.locator('#friendStatus')).toContainText('incomplete');
  await tap(page, 'close');
  await mode(page, 'ready');
});

test('blocked storage and unavailable audio leave play and per-tab scores intact', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Storage unavailable');
      },
    });
    Object.defineProperty(window, 'AudioContext', { value: undefined });
    Object.defineProperty(window, 'webkitAudioContext', { value: undefined });
  });
  await open(page);
  await manualFrames(page);
  await tap(page, 'sound');
  await expect(page.locator('#instruction')).toContainText('Audio unavailable');
  await serve(page, true);
  await expect(page.locator('#count')).toHaveText('1 / 5');
  await expect(page.locator('#record')).toContainText('This tab only');
  await tap(page, 'again');
  await elapse(page, 3000);
  await mode(page, 'playing');
});

test('discarding an interrupted order is explicit, and locked focus resumes correctly', async ({
  page,
}) => {
  await open(page);
  await manualFrames(page);
  await tap(page, 'run');
  await elapse(page, 3000);
  await page.keyboard.press('Escape');
  await mode(page, 'paused');
  await expect(page.locator('#resume')).toBeFocused();
  await page.keyboard.press('Enter');
  await mode(page, 'playing');
  await elapse(page, 1000);
  await tap(page, 'run');
  await tap(page, 'cancelOrder');
  await mode(page, 'ready');
  await expect(page.locator('#percent')).toHaveText('100%');
  await expect(page.locator('#count')).toHaveText('0 / 5');
});

test('phone orders open, choose a daily or custom route and return to the correct viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 710 });
  await open(page);
  await tap(page, 'menu');
  await tap(page, 'daily');
  await expect(page.locator('#name')).toHaveText('Daily special');
  await tap(page, 'menu');
  await tap(page, 'openCustom');
  await tap(page, 'load');
  await expect(page.locator('#name')).toHaveText('My route');
  await tap(page, 'menu');
  await page.locator('[data-route="rain"]').click();
  await expect(page.locator('#name')).toHaveText('Rain check');
  await page.setViewportSize({ width: 740, height: 360 });
  await tap(page, 'menu');
  await tap(page, 'openFriend');
  await expect(page.locator('#incoming')).toBeVisible();
  await page.keyboard.press('Escape');
  await tap(page, 'run');
  await mode(page, 'playing');
  await expect(page.locator('#menu')).toBeDisabled();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('#ticket')).toBeVisible();
  await expect(page.locator('[data-route="cafe"]')).toBeDisabled();
});
