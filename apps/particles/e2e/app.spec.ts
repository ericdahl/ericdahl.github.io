import { expect, test, type Page } from '@playwright/test';
import { changed, frames, grab, hold, luminance, stats, type Box } from './helpers';

// Headless Chromium runs both renderers on SwiftShader, on the CPU, so counts are kept small.
const RENDERERS = [
  { kind: 'webgpu', label: 'WebGPU', query: 'count=4096' },
  { kind: 'webgl', label: 'WebGL2', query: 'renderer=webgl&count=8192' },
] as const;

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

function viewport(page: Page): { width: number; height: number } {
  return page.viewportSize()!;
}

/** A box away from the centre (where the first-run hint sits) and the controls. */
function sampleBox(page: Page): { box: Box; cx: number; cy: number } {
  const { width, height } = viewport(page);
  const cx = Math.round(width * 0.32);
  const cy = Math.round(height * 0.3);
  const r = Math.round(Math.min(width, height) * 0.08);
  return { box: { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r }, cx, cy };
}

for (const r of RENDERERS) {
  test.describe(r.label, () => {
    test('draws a moving particle field and says which renderer it is', async ({ page }) => {
      await page.goto(`/?${r.query}`);
      await expect(page.locator('.badge')).toHaveText(r.label);
      expect((await stats(page)).renderer).toBe(r.kind);
      await frames(page, 6);
      const a = await grab(page);
      await frames(page, 6);
      const b = await grab(page);
      expect(luminance(a).lit).toBeGreaterThan(0.02); // not blank
      expect(changed(a, b)).toBeGreaterThan(0.005); // and moving

      // Tapping the badge shows frames per second and the particle count.
      await page.locator('.badge').click();
      await expect(page.locator('.readout')).toContainText(/\d+ fps · \d/);
    });

    test('a held pointer pulls particles in; with Repel on it pushes them away', async ({ page }, info) => {
      const touch = info.project.name === 'phone';
      await page.goto(`/?${r.query}&preset=sandstorm`);
      await frames(page, 8);
      const { box, cx, cy } = sampleBox(page);
      const before = luminance(await grab(page, box)).mean;
      await hold(page, cx, cy, 3500, { touch });
      const pulled = luminance(await grab(page, box)).mean;
      expect(pulled).toBeGreaterThan(before * 1.4 + 4);

      // Let the clump drift off, then push.
      await page.getByRole('button', { name: 'Repel' }).click();
      await expect(page.getByRole('button', { name: 'Repel' })).toHaveAttribute('aria-pressed', 'true');
      await frames(page, 12);
      const before2 = luminance(await grab(page, box)).mean;
      await hold(page, cx, cy, 3000, { touch });
      const pushed = luminance(await grab(page, box)).mean;
      expect(pushed).toBeLessThan(before2 * 0.75);
    });

    test('stir mode measures motion in the (fake) camera image on the GPU', async ({ page }) => {
      await page.goto(`/?${r.query}`);
      await frames(page, 3);
      const stir = page.getByRole('button', { name: 'Stir' });
      await stir.click();
      await expect(stir).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(async () => (await stats(page)).cameraFrames, { timeout: 20_000 }).toBeGreaterThan(10);
      await frames(page, 10);
      await expect
        .poll(() => page.evaluate(() => (window as unknown as { __particles: { readMotion(): Promise<number> } }).__particles.readMotion()), { timeout: 20_000 })
        .toBeGreaterThan(0);
      await stir.click();
      await expect(stir).toHaveAttribute('aria-pressed', 'false');
      expect((await stats(page)).stir).toBe(false);
    });

    test('recovers when the GPU device or context is lost', async ({ page }) => {
      await page.goto(`/?${r.query}`);
      await frames(page, 3);
      await page.evaluate(() => (window as unknown as { __particles: { simulateLoss(): void } }).__particles.simulateLoss());
      await expect.poll(async () => (await stats(page)).restarts, { timeout: 20_000 }).toBe(1);
      await expect(page.locator('.badge')).toHaveText(r.label);
      await frames(page, 5);
      expect(luminance(await grab(page)).lit).toBeGreaterThan(0.02);
    });
  });
}

test('falls back to WebGL2 when the browser has no WebGPU', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true }));
  await page.goto('/?count=8192');
  await expect(page.locator('.badge')).toHaveText('WebGL2');
  await frames(page, 5);
  expect(luminance(await grab(page)).lit).toBeGreaterThan(0.02);
  expect((await stats(page)).fallbackNote).toContain('WebGPU');
});

test('falls back to WebGL2 when no WebGPU adapter is offered', async ({ page }) => {
  await page.addInitScript(() => {
    GPU.prototype.requestAdapter = async () => null;
  });
  await page.goto('/?count=8192');
  await expect(page.locator('.badge')).toHaveText('WebGL2');
  await frames(page, 3);
});

test('says so when there is neither WebGPU nor WebGL2', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof get;
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('needs WebGPU or WebGL2');
  await expect(page.getByRole('toolbar')).toBeHidden();
});

test('a blocked camera gets a clear message', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
  });
  await page.goto('/?renderer=webgl&count=8192');
  await page.getByRole('button', { name: 'Stir' }).click();
  await expect(page.locator('.toast')).toContainText('Camera access was blocked');
  await expect(page.getByRole('button', { name: 'Stir' })).toHaveAttribute('aria-pressed', 'false');
});

test('a browser without camera support gets a clear message', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'mediaDevices', { get: () => undefined, configurable: true }));
  await page.goto('/?renderer=webgl&count=8192');
  await page.getByRole('button', { name: 'Stir' }).click();
  await expect(page.locator('.toast')).toContainText('can’t use the camera');
});

test('presets, palettes, sliders and Random; settings survive a reload', async ({ page }) => {
  await page.goto('/?renderer=webgl&count=8192');
  await expect(page.getByRole('button', { name: /next preset/ })).toContainText('Galaxy');
  await page.getByRole('button', { name: /next preset/ }).click();
  await expect(page.getByRole('button', { name: /next preset/ })).toContainText('Ink in water');
  await expect(page.locator('html')).toHaveClass(/paper/); // ink is dark on light

  await page.getByRole('button', { name: 'Tune' }).click();
  const panel = page.getByRole('region', { name: 'Settings' });
  await expect(panel).toBeVisible();
  const presets = panel.getByRole('radiogroup', { name: 'Preset' });
  const palettes = panel.getByRole('radiogroup', { name: 'Palette' });
  await presets.getByRole('radio', { name: 'Aurora' }).click();
  await expect(presets.getByRole('radio', { name: 'Aurora' })).toHaveAttribute('aria-checked', 'true');
  expect((await stats(page)).preset).toBe('aurora');
  await palettes.getByRole('radio', { name: 'Ember' }).click();
  expect((await stats(page)).palette).toBe('ember');
  await panel.getByRole('slider', { name: 'Trail length' }).fill('0.2');
  await expect(panel.locator('output').nth(2)).toHaveText('20%');
  await panel.getByRole('slider', { name: 'Particle size' }).fill('3');

  await page.reload();
  await page.getByRole('button', { name: 'Tune' }).click();
  await expect(presets.getByRole('radio', { name: 'Aurora' })).toHaveAttribute('aria-checked', 'true');
  await expect(panel.getByRole('slider', { name: 'Trail length' })).toHaveValue('0.2');
  await expect(panel.getByRole('slider', { name: 'Particle size' })).toHaveValue('3');
  await panel.getByRole('button', { name: 'Close settings' }).click();
  await expect(panel).toBeHidden();

  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Random' }).click();
    const s = await stats(page);
    seen.add(`${s.preset}/${s.palette}`);
  }
  expect(seen.size).toBeGreaterThan(1);
  await frames(page, 3);
});

test('pauses while the page is hidden', async ({ page }) => {
  await page.goto('/?renderer=webgl&count=8192');
  await frames(page, 3);
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { value: h, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  const a = (await stats(page)).frames;
  await page.waitForTimeout(600);
  expect((await stats(page)).frames).toBe(a);
  await setHidden(false);
  await frames(page, 3);
});
