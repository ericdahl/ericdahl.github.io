import { expect, test, type Page } from '@playwright/test';

// Chromium's fake microphone loops e2e/fixtures/tone4.wav: a synthetic voice with a falling
// pitch (240 → 125 Hz), i.e. a fourth tone. See playwright.config.ts and scripts/fixture.py.

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

async function choose(page: Page, label: RegExp) {
  const select = page.getByLabel('Choose what to say');
  const value = await select.locator('option', { hasText: label }).first().getAttribute('value');
  await select.selectOption(value!);
}

const rec = (page: Page) => page.getByRole('button', { name: 'Hold to speak' });

async function enableMic(page: Page) {
  await rec(page).click();
  await expect(page.locator('.plot-msg')).toContainText('Microphone on');
}

test('shows the word, its pinyin and tone targets, and moves between decks', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hanzi')).toHaveText('妈');
  await expect(page.locator('.pinyin')).toHaveText('mā');
  await expect(page.locator('.tone-line')).toContainText('55');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('.hanzi')).toHaveText('麻');

  await page.getByRole('tab', { name: 'Tone pairs' }).click();
  await expect(page.locator('.hanzi')).toHaveText('飞机');
  await choose(page, /你好/);
  await expect(page.locator('.pinyin')).toHaveText('nǐhǎo');
  await expect(page.locator('.said')).toContainText('níhǎo');
  await expect(page.locator('.tone-line')).toContainText('35');
  await expect(page.locator('.tone-line')).toContainText('214');

  await page.getByRole('tab', { name: 'Phrases' }).click();
  await expect(page.locator('.pinyin')).toHaveText('Nǐ hǎo ma?');

  // the deck and word are remembered
  await page.reload();
  await expect(page.locator('.pinyin')).toHaveText('Nǐ hǎo ma?');
});

test('records a synthetic falling voice and scores it as a fourth tone', async ({ page }) => {
  await page.goto('/');
  await choose(page, /骂/);
  await expect(page.locator('.hanzi')).toHaveText('骂');
  await enableMic(page);

  // a quick tap listens until the speech ends
  await rec(page).click();
  await expect(page.locator('.rec-label')).toContainText('tap to stop');
  const result = page.locator('.result-card');
  await expect(result).toBeVisible({ timeout: 10_000 });
  await expect(result.locator('.chip-heard')).toHaveText('4th tone ✓');
  const score = Number(await result.locator('.ring b').textContent());
  expect(score).toBeGreaterThanOrEqual(70);
  await expect(page.locator('.status')).toContainText('1 of 3');

  // the same voice for a first-tone target: wrong tone, low score
  await choose(page, /妈/);
  await rec(page).click();
  await expect(result).toBeVisible({ timeout: 10_000 });
  await expect(result.locator('.chip-heard')).toHaveText('sounded like 4th tone');
  expect(Number(await result.locator('.ring b').textContent())).toBeLessThan(60);

  // progress has both attempts
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.locator('.tone-card.t4 .tc-num')).toHaveText(String(score));
  await expect(page.locator('.tone-card.t1')).toContainText('1 syllable');
  await expect(page.locator('.chart .series')).toHaveCount(2);
  await expect(page.locator('.voice-card .range')).toContainText('2 of 3');
});

test('hold to speak, then release', async ({ page }) => {
  await page.goto('/');
  await choose(page, /是/);
  await enableMic(page);
  await rec(page).hover();
  await page.mouse.down();
  await expect(page.locator('.rec-label')).toContainText('release when done');
  // long enough to contain one whole loop of the fixture's glide
  await page.waitForTimeout(2200);
  await page.mouse.up();
  const result = page.locator('.result-card');
  await expect(result).toBeVisible({ timeout: 5_000 });
  await expect(result.locator('.chip-heard')).toHaveText('4th tone ✓');
});

test('hums the target and plays it along the plot', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Hum it' }).click();
  await expect(page.getByRole('button', { name: 'Hum it' })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Hum it' })).not.toHaveClass(/active/, { timeout: 3000 });
});

test('a blocked microphone gets a clear message', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await rec(page).click();
  await expect(page.locator('.notice')).toContainText('Microphone access was blocked');
  await expect(page.locator('.rec-label')).toHaveText('Hold to speak');
});

test('progress picks out the weakest tone pair and links to it', async ({ page }) => {
  await page.addInitScript(() => {
    const day = 86_400_000;
    const t = Date.now() - 3 * day;
    const a = (id: string, tones: number[], score: number, d: number) => ({ t: t + d * day, id, deck: 'pairs', tones, said: tones, heard: tones, scores: tones.map(() => score), score });
    localStorage.setItem(
      'tones.attempts',
      JSON.stringify([
        a('p-fei1ji1', [1, 1], 90, 0),
        a('p-fei1ji1', [1, 1], 86, 1),
        a('p-mei3guo2', [3, 2], 40, 1),
        a('p-mei3guo2', [3, 2], 52, 2),
        a('p-xie4xie5', [4, 5], 30, 2),
        a('p-zai4jian4', [4, 4], 75, 3),
        a('p-zai4jian4', [4, 4], 81, 3),
      ]),
    );
  });
  await page.goto('/#/progress');
  // 4 + neutral is lower but tried once; pairs tried at least twice come first
  await expect(page.locator('.weak-pair')).toHaveText('3 + 2');
  await expect(page.locator('.weak')).toContainText('美国');
  await expect(page.locator('.cell.weakest .cell-num')).toHaveText('46');
  await expect(page.locator('.chart .series')).toHaveCount(5);
  await page.getByRole('button', { name: 'Practise 3 + 2' }).click();
  await expect(page.locator('.hanzi')).toHaveText('美国');
  await expect(page.getByRole('tab', { name: 'Tone pairs' })).toHaveAttribute('aria-selected', 'true');
});
