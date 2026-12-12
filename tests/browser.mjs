import { expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
export const offline = pathToFileURL(resolve('index.html')).href;
export const open = async (page, url = '/') => {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'ready');
};
// Schedule the browser’s public animation frames in controlled increments.
// Game code, event handlers, rendering, audio and DOM all remain unmodified.
export async function manualFrames(page) {
  await page.evaluate(() => {
    let now = performance.now(),
      id = 100000;
    const requests = new Map();
    Object.defineProperty(performance, 'now', { value: () => now, configurable: true });
    window.requestAnimationFrame = (f) => {
      requests.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (k) => requests.delete(k);
    // Time can pass between input events without a paint in between.
    window.deferFrame = (ms) => {
      now += ms;
    };
    window.elapse = (ms, maxStep) => {
      while (ms > 0) {
        const dt = Math.min(ms, maxStep);
        ms -= dt;
        now += dt;
        const due = Array.from(requests.values());
        requests.clear();
        for (const frame of due) frame(now);
      }
    };
  });
}
export const elapse = (page, ms, maxStep = 100) =>
  page.evaluate(([amount, max]) => window.elapse(amount, max), [ms, maxStep]);
export const mode = (page, expected) =>
  expect(page.locator('body')).toHaveAttribute('data-mode', expected);
export const tap = (page, id) => page.locator('#' + id).click();
export async function serve(page, covered = false) {
  await tap(page, (await page.locator('#again').isVisible()) ? 'again' : 'run');
  if (!covered) {
    await elapse(page, 12000);
    return;
  }
  await elapse(page, 1950);
  await page.keyboard.down('Space');
  await elapse(page, 1000);
  await page.keyboard.up('Space');
  await elapse(page, 3100);
  await page.keyboard.down('Space');
  await elapse(page, 1000);
  await page.keyboard.up('Space');
  await elapse(page, 5100);
}
