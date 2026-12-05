import { defineConfig } from '@playwright/test';

// Set PW_CHROMIUM to use an already-installed Chromium instead of Playwright's own download.
// The fake media flags give getUserMedia a moving test pattern and accept the permission
// prompt; SwiftShader gives headless Chromium a WebGL2 context without a GPU.
const launchOptions = {
  ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: { baseURL: 'http://localhost:5203', launchOptions },
  webServer: { command: 'npx vite --port 5203 --strictPort', url: 'http://localhost:5203', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
});
