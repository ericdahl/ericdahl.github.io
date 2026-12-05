import { defineConfig } from '@playwright/test';

// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
const launchOptions = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // the service worker is only registered in production builds; blocking it also keeps
  // page.route() in charge of the stroke-data requests
  use: { baseURL: 'http://localhost:5205', launchOptions, serviceWorkers: 'block' },
  webServer: { command: 'npx vite --port 5205 --strictPort', url: 'http://localhost:5205', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
