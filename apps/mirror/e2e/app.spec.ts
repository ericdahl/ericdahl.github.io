import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Chromium runs with a fake camera (a moving test pattern) and SwiftShader for WebGL2;
// see playwright.config.ts. window.__mirror is the app's small test hook (src/main.ts).

type Hook = {
  effects: string[];
  current: () => string;
  frames: () => number;
  errors: () => string[];
  compileAll: () => boolean[];
  grid: (id: string, n?: number) => number[];
};
declare global {
  interface Window {
    __mirror: Hook;
  }
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

async function startCamera(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('.start')).toBeHidden();
  await page.waitForFunction(() => window.__mirror.frames() > 3);
}

async function framesAfter(page: Page, n: number): Promise<void> {
  const from = await page.evaluate(() => window.__mirror.frames());
  await page.waitForFunction((f) => window.__mirror.frames() >= f, from + n);
}

const meanDiff = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
const maxDiff = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
const spread = (a: number[]) => {
  const m = a.reduce((s, v) => s + v, 0) / a.length;
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
};

test('every effect compiles and draws its own picture', async ({ page }, info) => {
  await startCamera(page);
  const ids = await page.evaluate(() => window.__mirror.effects);
  expect(ids.length).toBeGreaterThanOrEqual(10);
  expect(await page.evaluate(() => window.__mirror.compileAll())).toEqual(ids.map(() => true));

  const phone = info.project.name === 'phone';
  const box = (await page.locator('canvas.stage').boundingBox())!;
  const seen: { id: string; grid: number[] }[] = [];
  for (let i = 0; i < ids.length; i++) {
    if (i > 0) {
      // phones swipe, desktops use the arrow keys
      if (phone) {
        const y = box.y + box.height * 0.35;
        await page.mouse.move(box.x + box.width * 0.8, y);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.5, y, { steps: 4 });
        await page.mouse.move(box.x + box.width * 0.2, y, { steps: 4 });
        await page.mouse.up();
      } else {
        await page.keyboard.press('ArrowRight');
      }
    }
    const id = ids[i];
    await expect.poll(() => page.evaluate(() => window.__mirror.current())).toBe(id);
    await expect(page.locator('.banner')).toHaveClass(/show/);
    await expect(page.locator('.ename')).toHaveText(await page.locator(`.thumb[data-effect="${id}"] span`).innerText());
    await framesAfter(page, 12); // let history and feedback effects build up some past
    const grid = await page.evaluate((x) => window.__mirror.grid(x), id);
    const plain = await page.evaluate(() => window.__mirror.grid('plain'));
    expect(grid.length).toBe(16 * 16 * 3);
    expect(spread(grid), `${id} is blank`).toBeGreaterThan(4);
    expect(maxDiff(grid, plain), `${id} looks like the plain camera`).toBeGreaterThan(12);
    for (const s of seen) expect(meanDiff(grid, s.grid), `${id} looks like ${s.id}`).toBeGreaterThan(1);
    seen.push({ id, grid });
  }
  expect(await page.evaluate(() => window.__mirror.errors())).toEqual([]);
  // one more swipe/arrow wraps around to the first
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.__mirror.current())).toBe(ids[0]);
});

test('the thumbnail strip jumps straight to an effect, and sliders stick', async ({ page }) => {
  await startCamera(page);
  await page.locator('.thumb[data-effect="kaleidoscope"]').click();
  await expect(page.locator('.thumb[data-effect="kaleidoscope"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ename')).toHaveText('Kaleidoscope');
  const seg = page.getByLabel('Segments');
  await expect(seg).toHaveValue('8');
  await seg.fill('12');
  await expect(page.locator('.slider').first().locator('output')).toHaveText('12');
  await seg.dispatchEvent('change');
  // thumbnails are drawn from the live camera
  await expect
    .poll(async () => {
      await page.mouse.move(5 + Math.random() * 20, 200); // keep the strip from fading
      return page.locator('.thumb[data-effect="funhouse"] canvas').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let lit = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) lit++;
        return lit;
      });
    })
    .toBeGreaterThan(1000);

  await page.reload();
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.locator('.ename')).toHaveText('Kaleidoscope');
  await expect(page.getByLabel('Segments')).toHaveValue('12');
});

test('snapshot saves a PNG of what is on screen', async ({ page }) => {
  await startCamera(page);
  await page.locator('.thumb[data-effect="comic"]').click();
  await framesAfter(page, 3);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Take a photo' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^mirror-\d{4}-\d\d-\d\d-\d{6}-comic\.png$/);
  const bytes = readFileSync((await download.path())!);
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(bytes.length).toBeGreaterThan(5000);
  // PNG IHDR holds the size: the canvas backing size, which follows the screen's shape
  // (the render scale may have moved since, so compare shapes)
  const w = bytes.readUInt32BE(16);
  const h = bytes.readUInt32BE(20);
  const vp = page.viewportSize()!;
  expect(Math.abs(w / h - vp.width / vp.height)).toBeLessThan(0.02);
  await expect(page.locator('.toast')).toContainText('Photo saved');
});

test('records a short clip with an indicator', async ({ page }) => {
  await startCamera(page);
  const rec = page.getByRole('button', { name: 'Record a clip' });
  await rec.click();
  await expect(page.locator('.rec-pill')).toBeVisible();
  await expect(page.locator('.rec-pill')).toContainText('/ 0:15');
  await expect(page.locator('.rec-pill')).toContainText('0:01', { timeout: 5000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Stop recording' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^mirror-.*-funhouse\.webm$/);
  const bytes = readFileSync((await download.path())!);
  expect([...bytes.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]); // EBML header
  expect(bytes.length).toBeGreaterThan(2000);
  await expect(page.locator('.rec-pill')).toBeHidden();
});

test('controls fade when idle and come back on a tap', async ({ page }) => {
  await startCamera(page);
  await expect(page.locator('body')).toHaveClass(/idle/, { timeout: 8000 });
  await expect(page.locator('.chrome')).toHaveCSS('opacity', '0');
  const box = (await page.locator('canvas.stage').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.3);
  await expect(page.locator('body')).not.toHaveClass(/idle/);
});

test('a blocked camera gets a clear message and a retry', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByRole('alert')).toContainText('Camera access was blocked');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();
});

test('without WebGL2 it says so instead of starting', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === 'webgl2') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof orig;
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('WebGL2');
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeDisabled();
});
