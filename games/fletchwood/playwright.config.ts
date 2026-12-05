import { defineConfig } from '@playwright/test';

// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
// WebGL runs on SwiftShader (Chromium's CPU renderer) in headless mode, which is slow but exact.
const launchOptions = {
  ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 2,
  use: { baseURL: 'http://localhost:5208', launchOptions },
  webServer: { command: 'npx vite --port 5208 --strictPort', url: 'http://localhost:5208', reuseExistingServer: true },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 720 } } },
    { name: 'phone-landscape', use: { browserName: 'chromium', viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
});
