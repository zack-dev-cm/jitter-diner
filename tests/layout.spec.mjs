import { test, expect } from '@playwright/test';
import { open, manualFrames, elapse, tap, mode } from './browser.mjs';

const sizes = [
  [1280, 800],
  [375, 760],
  [740, 360],
  [1440, 900],
  [320, 568],
  [1024, 768],
  [568, 320],
  [844, 390],
  [390, 670],
  [932, 430],
  [768, 1024],
  [1366, 768],
  [812, 375],
  [360, 800],
  [390, 844],
  [1280, 600],
  [480, 320],
  [720, 720],
  [1024, 600],
  [900, 600],
  [450, 780],
  [1536, 864],
  [667, 375],
  [1000, 690],
  [960, 720],
  [428, 926],
  [820, 1180],
  [1280, 720],
  [1440, 777],
  [768, 540],
  [500, 800],
  [375, 520],
  [640, 360],
  [1280, 1024],
  [320, 480],
  [340, 600],
  [800, 560],
  [720, 600],
  [667, 665],
  [600, 880],
];
async function geometry(page) {
  return page.evaluate(() => {
    const rect = (id) => document.querySelector('#' + id).getBoundingClientRect();
    const h = innerHeight,
      w = innerWidth;
    const outside = ['theatre', 'run', 'lid', 'sound', 'help'].filter((id) => {
      const b = rect(id);
      return (
        b.x < -0.5 ||
        b.y < -0.5 ||
        b.right > w + 0.5 ||
        b.bottom > h + 0.5 ||
        b.width < 33 ||
        b.height < 33
      );
    });
    if (![...document.querySelectorAll('#help span')].some((e) => e.getBoundingClientRect().width > 0))
      outside.push('help-icon');
    if (document.documentElement.scrollWidth > w + 1) outside.push('page-width');
    if (rect('run').height < 43 || rect('lid').height < 43) outside.push('control-height');
    if (rect('screen').height < 130) outside.push('scene-too-small');
    return outside;
  });
}
test('40 desktop, tablet, portrait, landscape and zoom-size viewports keep controls in view', async ({
  page,
}) => {
  test.setTimeout(90000);
  await open(page);
  const issues = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const out = await geometry(page);
    if (out.length) issues.push([width, height, out]);
  }
  expect(issues).toEqual([]);
});
test('rotation while playing, modal controls and receipt fit on short screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await manualFrames(page);
  await tap(page, 'run');
  await elapse(page, 500);
  await page.setViewportSize({ width: 740, height: 360 });
  await mode(page, 'playing');
  expect(await geometry(page)).toEqual([]);
  await tap(page, 'run');
  await expect(page.locator('#resume')).toBeInViewport({ ratio: 1 });
  await tap(page, 'resume');
  await elapse(page, 12000);
  await mode(page, 'done');
  await expect(page.locator('#report')).toBeInViewport({ ratio: 1 });
  await tap(page, 'report');
  await expect(page.locator('#close')).toBeInViewport({ ratio: 1 });
  await tap(page, 'close');
  await page.setViewportSize({ width: 375, height: 700 });
  await tap(page, 'again');
  await expect(page.locator('#lid')).toBeInViewport({ ratio: 1 });
});

test('close, cover and release indicators stay clear of the gauges on compact screens', async ({
  page,
}) => {
  test.setTimeout(90000);
  await open(page);
  await manualFrames(page);
  await tap(page, 'run');
  const issues = [];
  for (const [duration, stage] of [
    [2230, 'Cover!'],
    [175, 'Covered'],
    [620, 'Release!'],
  ]) {
    if (stage === 'Covered') await page.keyboard.down('Space');
    await elapse(page, duration);
    await expect(page.locator('#incomingPeak')).toHaveText(stage);
    for (const [width, height] of [
      [320, 480],
      [320, 541],
      [320, 568],
      [375, 760],
      [475, 540],
      [480, 320],
      [500, 550],
      [640, 360],
      [740, 360],
      [980, 600],
    ]) {
      await page.setViewportSize({ width, height });
      const errors = await page.evaluate(() => {
        const visible = ['#approach', '#flash', '.latency', '.soup']
          .map((name) => ({ name, b: document.querySelector(name).getBoundingClientRect() }))
          .filter((x) => x.b.width > 0);
        const hits = [];
        for (const [i, { name, b }] of visible.entries()) {
          for (const { name: other, b: r } of visible.slice(0, i)) {
            if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)
              hits.push([name, other]);
          }
        }
        return hits;
      });
      if (errors.length) issues.push({ stage, width, height, errors });
    }
  }
  await page.keyboard.up('Space');
  expect(issues).toEqual([]);
});
