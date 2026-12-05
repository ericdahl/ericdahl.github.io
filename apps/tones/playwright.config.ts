import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Chromium's fake microphone plays e2e/fixtures/tone4.wav (a synthetic falling tone) on a loop.
const wav = fileURLToPath(new URL('./e2e/fixtures/tone4.wav', import.meta.url));
const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`];
// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
const launchOptions = { args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) };

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5201', launchOptions, permissions: ['microphone'] },
  webServer: { command: 'npx vite --port 5201 --strictPort', url: 'http://localhost:5201', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
