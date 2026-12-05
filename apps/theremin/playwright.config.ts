import { defineConfig } from '@playwright/test';

// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
// The fake-media flags give Chromium a synthetic camera and grant it without a prompt.
const launchOptions = {
  ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
};

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: { baseURL: 'http://localhost:5202', launchOptions },
  webServer: { command: 'npx vite --port 5202 --strictPort', url: 'http://localhost:5202', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
