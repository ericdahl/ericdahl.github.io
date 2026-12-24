import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// These run with ?fake-asr: no model download, made-up sentences every 3 seconds (see FAKE_LINES
// in src/asr.ts). whisper.spec.ts runs the real model.

const speech = fileURLToPath(new URL('./fixtures/speech.wav', import.meta.url));

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
  // Nothing but the app itself may be fetched in these tests.
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
});

async function importSpeech(page: Page) {
  await page.locator('input[type=file]').setInputFiles(speech);
  await expect(page).toHaveURL(/#\/note\//);
  await expect(page.locator('.seg')).toHaveCount(3);
}

test('empty list explains the app', async ({ page }) => {
  await page.goto('/?fake-asr');
  await expect(page.getByRole('heading', { name: 'Record a voice note' })).toBeVisible();
  await expect(page.locator('.empty')).toContainText('never leaves');
  await expect(page.getByRole('button', { name: 'Record a voice note' })).toBeVisible();
  await expect(page.getByLabel('Search notes')).toBeHidden();
});

test('record from the microphone, see the level meter, save and transcribe', async ({ page }) => {
  await page.goto('/?fake-asr');
  await page.getByRole('button', { name: 'Record a voice note' }).click();
  const rec = page.getByRole('dialog', { name: 'Recording' });
  await expect(rec).toBeVisible();
  await expect(rec.locator('.rec-time')).toHaveText('0:04', { timeout: 8000 });
  // the meter has drawn something
  const drawn = await rec.locator('canvas').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });
  expect(drawn).toBeGreaterThan(100);
  await rec.getByRole('button', { name: 'Stop and save' }).click();
  await expect(rec).toBeHidden();
  await expect(page).toHaveURL(/#\/note\//);
  await expect(page.locator('.seg').first()).toContainText('The quick brown fox');
  await expect(page.locator('.tx-status')).toBeHidden();
  await expect(page.locator('.note-meta')).toContainText('Whisper tiny');
  // MediaRecorder's WebM has no duration or seek index; seeking into it still works
  await expect(page.locator('.seg')).toHaveCount(2);
  await page.locator('.seg').nth(1).locator('.seg-text').click();
  await expect(page.locator('.seg').nth(1)).toHaveClass(/\bon\b/);
  expect(await page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.p-times')).toContainText('0:04');

  await page.getByRole('link', { name: 'Back to notes' }).click();
  const card = page.locator('.note-card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.nc-title')).toHaveText('The quick brown fox jumps over the lazy dog');
  await expect(card.locator('.nc-dur')).toHaveText(/^0:0[45]$/);
  await expect(card.locator('.nc-meta')).toContainText('Today');

  // stored: survives a reload
  await page.reload();
  await expect(page.locator('.note-card')).toHaveCount(1);
});

test('pause and discard a recording', async ({ page }) => {
  await page.goto('/?fake-asr');
  await page.getByRole('button', { name: 'Record a voice note' }).click();
  const rec = page.getByRole('dialog', { name: 'Recording' });
  await rec.getByRole('button', { name: 'Pause' }).click();
  await expect(rec.locator('.rec-state')).toHaveText('Paused');
  await rec.getByRole('button', { name: 'Resume' }).click();
  await rec.getByRole('button', { name: 'Discard recording' }).click();
  await expect(rec).toBeHidden();
  await expect(page.locator('.note-card')).toHaveCount(0);
});

test('a blocked microphone and a browser without MediaRecorder get a clear message', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/?fake-asr');
  await page.getByRole('button', { name: 'Record a voice note' }).click();
  const dlg = page.locator('dialog.sheet');
  await expect(dlg).toContainText('Microphone unavailable');
  await expect(dlg).toContainText('Microphone access was blocked');
  await dlg.getByRole('button', { name: 'OK' }).click();

  await page.evaluate(() => {
    // @ts-expect-error simulate an old browser
    delete window.MediaRecorder;
  });
  await page.getByRole('button', { name: 'Record a voice note' }).click();
  await expect(page.locator('dialog.sheet')).toContainText('no MediaRecorder');
});

test('import a file; segments appear with times; tapping one seeks and highlights it', async ({ page }) => {
  await page.goto('/?fake-asr');
  await importSpeech(page);
  const segs = page.locator('.seg');
  await expect(segs.nth(0).locator('.seg-time')).toHaveText('0:00');
  await expect(segs.nth(1).locator('.seg-time')).toHaveText('0:03');
  await expect(segs.nth(1)).toContainText('Remember to water the tomatoes');
  await expect(page.locator('.note-title')).toHaveText('The quick brown fox jumps over the lazy dog');

  await segs.nth(1).locator('.seg-text').click();
  await expect(segs.nth(1)).toHaveClass(/\bon\b/);
  const t = await page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime);
  expect(t).toBeGreaterThanOrEqual(3);
  expect(t).toBeLessThan(4.5);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // playback moves the highlight on to the last segment
  await expect(segs.nth(2)).toHaveClass(/\bon\b/, { timeout: 6000 });
  await expect(segs.nth(1)).not.toHaveClass(/\bon\b/);

  // the time button and the scrubber seek too
  await segs.nth(0).locator('.seg-time').click();
  await expect(segs.nth(0)).toHaveClass(/\bon\b/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByLabel('Position').fill('600');
  await expect(segs.nth(1)).toHaveClass(/\bon\b/);
});

test('edit the title and text, then find the note by search', async ({ page }) => {
  await page.goto('/?fake-asr');
  await importSpeech(page);
  await page.getByRole('link', { name: 'Back to notes' }).click();
  await importSpeech(page);

  await page.getByRole('button', { name: 'Edit text' }).click();
  await page.getByLabel('Title').fill('Garden plan');
  await page.getByLabel('Text at 0:00').fill('Plant the garlic in October.');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.note-title')).toHaveText('Garden plan');
  await expect(page.locator('.seg').first()).toContainText('Plant the garlic in October.');
  await expect(page.locator('.note-meta')).toContainText('edited');
  // edited text still seeks
  await page.locator('.seg').nth(1).locator('.seg-text').click();
  await expect(page.locator('.seg').nth(1)).toHaveClass(/\bon\b/);

  await page.getByRole('link', { name: 'Back to notes' }).click();
  await expect(page.locator('.note-card')).toHaveCount(2);
  const search = page.getByLabel('Search notes');
  await search.fill('GARLIC october');
  await expect(page.locator('.note-card')).toHaveCount(1);
  await expect(page.locator('.note-card .nc-title')).toHaveText('Garden plan');
  await expect(page.locator('.note-card mark')).toHaveText('garlic');
  await search.fill('tomatoes');
  await expect(page.locator('.note-card')).toHaveCount(2);
  await search.fill('zebra');
  await expect(page.locator('.note-card')).toHaveCount(0);
  await expect(page.locator('.empty')).toContainText('No notes match “zebra”');
});

test('export Markdown and JSON Lines', async ({ page }) => {
  await page.goto('/?fake-asr');
  await importSpeech(page);

  await page.getByRole('button', { name: 'More' }).click();
  const [md] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Markdown (.md)' }).click()]);
  expect(md.suggestedFilename()).toMatch(/^The quick brown fox.*\.md$/);
  const mdText = readFileSync((await md.path())!, 'utf8');
  expect(mdText).toMatch(/^# The quick brown fox jumps over the lazy dog\n\n\d{4}-\d\d-\d\d \d\d:\d\d · 0:06 · Whisper tiny/);
  expect(mdText).toContain('[0:03] Remember to water the tomatoes on Friday.');

  await page.goto('/?fake-asr#/settings');
  const [jl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'JSON Lines' }).click()]);
  expect(jl.suggestedFilename()).toMatch(/^voice-notes-\d{4}-\d\d-\d\d\.jsonl$/);
  const lines = readFileSync((await jl.path())!, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  expect(lines[0]).toMatchObject({ type: 'meta', app: 'voicenotes', note_count: 1 });
  expect(lines[1]).toMatchObject({ type: 'note', source: 'import', file_name: 'speech', audio_type: 'audio/wav', model: 'onnx-community/whisper-tiny.en' });
  expect(lines[1].duration_s).toBeCloseTo(6.4, 1);
  expect(lines[1].segments).toHaveLength(3);
  expect(lines[1].segments[1]).toEqual({ start_s: 3, end_s: 6, text: 'Remember to water the tomatoes on Friday.' });
});

test('settings: model size, language and backend; delete a note', async ({ page }) => {
  await page.goto('/?fake-asr#/settings');
  await expect(page.getByText('Nothing downloaded yet.')).toBeVisible();
  await page.getByText('Base', { exact: true }).click();
  await page.getByText('Other languages', { exact: true }).click();
  await page.getByLabel('Spoken language').selectOption('de');
  await page.getByText('CPU', { exact: true }).click();
  await expect(page.locator('.model-line')).toContainText('Whisper base: not downloaded yet, about 80 MB');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('voicenotes:settings')!));
  expect(saved).toMatchObject({ size: 'base', englishOnly: false, language: 'de', backend: 'wasm' });

  await page.goto('/?fake-asr');
  await importSpeech(page);
  await expect(page.locator('.note-meta')).toContainText('Whisper base · German');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Delete note' }).click();
  await page.locator('dialog.sheet').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('.note-card')).toHaveCount(0);
});
