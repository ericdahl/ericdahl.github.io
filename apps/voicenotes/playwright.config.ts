import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// The microphone is Chromium's fake device playing e2e/fixtures/speech.wav once (a short sentence
// spoken by espeak-ng), and the permission prompt is answered automatically.
const speech = fileURLToPath(new URL('./e2e/fixtures/speech.wav', import.meta.url));
const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${speech}%noloop`, '--autoplay-policy=no-user-gesture-required'];
// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
const launchOptions = { args, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) };

// The tests run against the production build (vite build + vite preview), so they cover the
// bundled worker and the onnxruntime WASM files as GitHub Pages serves them.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5207', launchOptions, permissions: ['microphone'] },
  webServer: { command: 'npx vite build --logLevel warn && npx vite preview --port 5207 --strictPort', url: 'http://localhost:5207', reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
