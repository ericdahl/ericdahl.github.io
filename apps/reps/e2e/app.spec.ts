import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test('the demo counts 4 squats and a half rep, and a saved session shows in history', async ({ page }) => {
  await page.goto('/?demo&speed=5');
  const go = page.locator('.go');
  await expect(go).toBeVisible();
  // the count climbs while the demo plays
  await expect(page.getByTestId('count')).toHaveText('2', { timeout: 15_000 });
  const summary = page.getByTestId('summary');
  await expect(summary).toBeVisible({ timeout: 20_000 });
  await expect(summary.locator('.sum-total b')).toHaveText('4');
  await expect(summary).toContainText('1 half rep');
  await summary.getByRole('button', { name: 'Save to history' }).click();
  await expect(summary).toContainText('Saved to history');
  await summary.getByRole('button', { name: 'Done' }).click();
  await expect(go).toHaveCount(0);
  await expect(page).toHaveURL(/#\/history$/);

  const week = page.getByTestId('week');
  await expect(week.locator('.big-num b')).toHaveText('4');
  const row = page.getByTestId('sessions').locator('.session');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Squats');
  await expect(row).toContainText('demo');
  await expect(row).toContainText('1 half rep');

  // export: one session line with the reps
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .jsonl' }).click()]);
  const lines = readFileSync((await dl.path())!, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  expect(lines[0]).toMatchObject({ type: 'meta', app: 'reps' });
  expect(lines.find((l) => l.type === 'session')).toMatchObject({ exercise: 'squat', total_reps: 4, half_reps: 1, demo: true });

  // survives a reload; can be deleted and undone
  await page.reload();
  await row.click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
  await expect(row).toHaveCount(1);
});

test('the demo button on the start screen, stopped early', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ex')).toHaveCount(6);
  await page.getByRole('button', { name: 'Watch the demo' }).click();
  await expect(page.locator('.go canvas')).toBeVisible();
  await expect(page.locator('.cue')).toBeVisible();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  const summary = page.getByTestId('summary');
  await expect(summary).toBeVisible();
  await summary.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.go')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Start squats/ })).toBeVisible();
});

test('the setup choices are remembered', async ({ page }) => {
  await page.goto('/');
  await page.locator('.ex[data-ex="pushup"]').click();
  await expect(page.locator('.ex[data-ex="pushup"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.tip')).toContainText('Side-on, phone on the floor');
  await page.getByRole('radio', { name: 'Timer' }).click();
  await page.getByRole('button', { name: 'More seconds per set' }).click();
  await page.getByRole('button', { name: 'Less sets' }).click();
  await page.getByRole('button', { name: 'Less sets' }).click();
  await expect(page.getByRole('group', { name: 'Rest between sets' })).toBeHidden();
  await page.reload();
  await expect(page.locator('.ex[data-ex="pushup"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('group', { name: 'Seconds per set' })).toContainText('50s');
  await expect(page.getByRole('group', { name: 'Sets' })).toContainText('1');
  await expect(page.getByRole('button', { name: /Start push-ups/ })).toBeVisible();
});

test('a blocked camera says so and offers the demo', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Start squats/ }).click();
  await expect(page.locator('.go-error')).toContainText('Camera access was blocked');
  await page.locator('.go-error').getByRole('button', { name: 'Watch the demo' }).click();
  await expect(page.locator('.go.demo')).toBeVisible();
});

// Chromium runs with a fake camera (see playwright.config.ts): a test pattern, no person in it.
test.describe('real camera path', () => {
  test('starts the fake camera and loads the real pose model', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('/');
    await page.getByRole('button', { name: /Start squats/ }).click();
    const go = page.locator('.go');
    // WASM from jsDelivr and the model from storage.googleapis.com
    await expect(go).toHaveAttribute('data-model', 'ready', { timeout: 75_000 });
    await expect(go).not.toHaveAttribute('data-error', '1');
    // the video is playing, and the fake feed has no person in it
    await expect.poll(() => page.locator('.go video').evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
    await expect(page.locator('.cue')).toHaveText('Step into the frame', { timeout: 15_000 });
    await expect(page.getByTestId('count')).toHaveText('0');
    await page.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByTestId('summary')).toContainText('Nothing was counted');
    expect(errors).toEqual([]);
  });
});
