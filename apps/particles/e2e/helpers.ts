import { expect, type Page } from '@playwright/test';

export interface Stats {
  renderer: 'webgpu' | 'webgl' | null;
  fallbackNote: string;
  count: number;
  simCount: number;
  capacity: number;
  frames: number;
  fps: number;
  stir: boolean;
  cameraFrames: number;
  preset: string;
  palette: string;
  restarts: number;
  size: [number, number];
}

export function stats(page: Page): Promise<Stats> {
  return page.evaluate(() => (window as unknown as { __particles: { stats(): Stats } }).__particles.stats());
}

/** Wait until at least `n` more frames have been drawn. */
export async function frames(page: Page, n: number): Promise<void> {
  const start = (await stats(page)).frames;
  await expect.poll(async () => (await stats(page)).frames - start, { timeout: 40_000 }).toBeGreaterThanOrEqual(n);
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Screenshot (CSS pixels) of part of the page, decoded in the page so no PNG library is needed. */
export async function grab(page: Page, clip?: Box): Promise<{ w: number; h: number; data: number[] }> {
  const png = await page.screenshot({ clip, scale: 'css', animations: 'allow' });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return { w: c.width, h: c.height, data: Array.from(ctx.getImageData(0, 0, c.width, c.height).data) };
  }, png.toString('base64'));
}

/** Mean luminance 0..255 and the fraction of pixels that differ from the background by more than 24. */
export function luminance(img: { data: number[] }, background = 0): { mean: number; lit: number } {
  let sum = 0;
  let lit = 0;
  const n = img.data.length / 4;
  for (let i = 0; i < img.data.length; i += 4) {
    const l = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3;
    sum += l;
    if (Math.abs(l - background) > 24) lit++;
  }
  return { mean: sum / n, lit: lit / n };
}

/** Fraction of pixels whose colour changed by more than 24 between two grabs. */
export function changed(a: { data: number[] }, b: { data: number[] }): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (d > 24) n++;
  }
  return n / (a.data.length / 4);
}

/** Hold a finger (touch projects) or the mouse button down at x, y, wiggling slightly, for `ms`. */
export async function hold(page: Page, x: number, y: number, ms: number, opts: { button?: 'left' | 'right'; touch?: boolean } = {}): Promise<void> {
  if (opts.touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    const end = Date.now() + ms;
    let i = 0;
    while (Date.now() < end) {
      await page.waitForTimeout(100);
      i++;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (i % 2), y, id: 1 }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.down({ button: opts.button ?? 'left' });
  const end = Date.now() + ms;
  let i = 0;
  while (Date.now() < end) {
    await page.waitForTimeout(100);
    await page.mouse.move(x + (++i % 2), y);
  }
  await page.mouse.up({ button: opts.button ?? 'left' });
}
