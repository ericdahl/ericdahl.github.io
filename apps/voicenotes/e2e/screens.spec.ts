import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Screenshots of the main screens for a visual check, light and dark, at 1x.
// Run: SCREENSHOTS=1 npx playwright test screens --workers=1   (images in test-results/screens/)

test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1');
test.use({ deviceScaleFactor: 1 });

const speech = fileURLToPath(new URL('./fixtures/speech.wav', import.meta.url));

for (const scheme of ['light', 'dark'] as const) {
  test(`screens (${scheme})`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme });
    const shot = (name: string) => page.screenshot({ path: `test-results/screens/${info.project.name}-${scheme}-${name}.png` });
    await page.goto('/?fake-asr');
    await expect(page.locator('.empty')).toBeVisible();
    await shot('1-empty');

    await page.getByRole('button', { name: 'Record a voice note' }).click();
    await expect(page.locator('.rec-time')).toHaveText('0:03', { timeout: 6000 });
    await shot('2-recording');
    await page.getByRole('button', { name: 'Stop and save' }).click();
    await expect(page.locator('.seg').first()).toBeVisible();

    for (let i = 0; i < 2; i++) {
      await page.goto('/?fake-asr#/');
      await page.locator('input[type=file]').setInputFiles(speech);
      await expect(page.locator('.seg')).toHaveCount(3);
    }
    await page.getByRole('button', { name: 'Edit text' }).click();
    await page.getByLabel('Title').fill('Garden plan for the spring');
    await page.getByLabel('Text at 0:00').fill('Plant the garlic in October, and order seed potatoes before the end of February so they can chit on the windowsill.');
    await shot('5-edit');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.locator('.seg').nth(1).locator('.seg-text').click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await shot('4-note');
    await page.getByRole('button', { name: 'More' }).click();
    await page.waitForTimeout(400);
    await shot('6-menu');

    await page.goto('/?fake-asr#/');
    await expect(page.locator('.note-card')).toHaveCount(3);
    await shot('3-list');
    await page.getByLabel('Search notes').fill('garlic');
    await shot('3b-search');

    await page.goto('/?fake-asr#/settings');
    await expect(page.getByText('Nothing downloaded yet.')).toBeVisible();
    await page.getByText('Other languages', { exact: true }).click();
    await shot('7-settings');
    await page.screenshot({ path: `test-results/screens/${info.project.name}-${scheme}-7b-settings-full.png`, fullPage: true });
  });
}
