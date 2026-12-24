import { expect, test } from '@playwright/test';

// The real thing: record the fake microphone (e2e/fixtures/speech.wav, "Remember to buy apples and
// bananas at the market tomorrow morning.") and transcribe it with whisper-tiny.en, downloaded from
// Hugging Face, on the WebAssembly backend. Needs the network; set SKIP_WHISPER=1 to skip.

test.skip(!!process.env.SKIP_WHISPER, 'SKIP_WHISPER is set');

test('records the microphone and transcribes it with Whisper on the device', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one download is enough');
  test.setTimeout(300_000);
  page.on('pageerror', (e) => {
    throw e;
  });
  const hosts = new Set<string>();
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http')) hosts.add(u.hostname);
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem('voicenotes:settings')) localStorage.setItem('voicenotes:settings', JSON.stringify({ size: 'tiny', englishOnly: true, backend: 'wasm' }));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Record a voice note' }).click();
  const rec = page.getByRole('dialog', { name: 'Recording' });
  // the model starts downloading while recording
  await expect(rec.locator('.model-status')).toContainText('Whisper tiny (English)');
  if (process.env.SCREENSHOTS) {
    await expect(rec.locator('.ms-num')).toContainText(/\d+ MB of \d+ MB/);
    await page.screenshot({ path: 'test-results/screens/desktop-downloading.png' });
  }
  await expect(rec.locator('.rec-time')).toHaveText('0:08', { timeout: 15_000 });
  await rec.getByRole('button', { name: 'Stop and save' }).click();

  await expect(page).toHaveURL(/#\/note\//);
  const segs = page.locator('.seg');
  await expect(segs.first()).toBeVisible({ timeout: 240_000 });
  if (process.env.SCREENSHOTS) await page.screenshot({ path: 'test-results/screens/desktop-transcribed.png' });
  await expect(page.locator('.tx-status')).toBeHidden({ timeout: 60_000 });
  const text = (await page.locator('.segments').innerText()).toLowerCase();
  console.log('Transcript:', text.replace(/\s+/g, ' '));
  for (const word of ['remember', 'apples', 'market', 'tomorrow']) expect(text).toContain(word);
  await expect(page.locator('.note-meta')).toContainText('Whisper tiny (English)');

  // Only this site and Hugging Face were contacted.
  const others = [...hosts].filter((h) => h !== 'localhost' && h !== 'huggingface.co' && !h.endsWith('.huggingface.co') && !h.endsWith('.hf.co'));
  expect(others).toEqual([]);

  // The model is cached and listed in Settings, where it can be removed.
  await page.goto('/#/settings');
  await expect(page.locator('.cache-list')).toContainText('Whisper tiny (English)');
  await expect(page.locator('.cache-list')).toContainText('Speech engine (ONNX Runtime)');
  await expect(page.locator('.model-line')).toContainText('Whisper tiny (English): downloaded');
  await page.getByRole('button', { name: 'Remove Whisper tiny (English)' }).click();
  await expect(page.locator('.cache-list')).not.toContainText('Whisper tiny (English)');
  await expect(page.locator('.model-line')).toContainText('not downloaded yet, about 44 MB');
});
