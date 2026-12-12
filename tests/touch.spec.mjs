import { test, expect } from '@playwright/test';
import { open, manualFrames, elapse, mode } from './browser.mjs';

test.use({ hasTouch: true, viewport: { width: 375, height: 760 } });
test('phone tap controls cover two bumps, retry with a new order and enter a challenge', async ({
  page,
}) => {
  await open(page);
  await manualFrames(page);
  const t = (id) => page.locator('#' + id).tap();
  await t('help');
  await t('toggle');
  await t('close');
  await t('run');
  const badge = page.locator('#incomingPeak');
  await elapse(page, 1200);
  await expect(badge).toHaveText('237 ms');
  await elapse(page, 750);
  await expect(badge).toHaveText('Cover!');
  await t('lid');
  await elapse(page, 500);
  await expect(badge).toHaveText('Covered');
  await expect(page.locator('#approach [data-icon="check"]')).toBeVisible();
  await elapse(page, 500);
  await expect(badge).toHaveText('Release!');
  await t('lid');
  await elapse(page, 2400);
  await expect(badge).toHaveText('424 ms');
  await elapse(page, 700);
  await expect(badge).toHaveText('Cover!');
  await t('scene');
  await elapse(page, 1000);
  await expect(badge).toHaveText('Release!');
  await t('scene');
  await elapse(page, 5100);
  await mode(page, 'done');
  await expect(page.locator('#percent')).toHaveText('100%');
  await t('send');
  const code = await page.inputValue('#outgoing');
  await t('close');
  await t('next');
  await expect(page.locator('#name')).toHaveText('Movie night');
  await t('menu');
  await t('openFriend');
  await page.fill('#incoming', code);
  await t('accept');
  await expect(page.locator('#target')).toHaveText('Match 100%');
  await expect(page.locator('#instruction')).toContainText('2.00s');
});

test('a fast tap in hold mode never drains the lid after releasing on its changing label', async ({
  page,
}) => {
  await open(page);
  await manualFrames(page);
  await page.tap('#run');
  await elapse(page, 500);
  const box = await page.locator('#lid').boundingBox();
  for (const fraction of [0.35, 0.5, 0.72]) {
    await page.touchscreen.tap(box.x + box.width * fraction, box.y + box.height * 0.5);
    await expect(page.locator('#lid')).toHaveAttribute('aria-pressed', 'false');
    await elapse(page, 300);
    await expect(page.locator('#fuel')).toHaveText('2.25s');
  }
});
