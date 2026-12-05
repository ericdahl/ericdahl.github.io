import { expect, type Page } from '@playwright/test';

/** What the page exposes as window.fletchwood, as far as the tests need it. */
export interface Hook {
  state: 'title' | 'playing' | 'paused' | 'over';
  frames: number;
  game: {
    started: boolean;
    station: number;
    timeLeft: number;
    over: boolean;
    finished: boolean;
    arrows: unknown[];
    stats: { score: number; arrows: number; hits: number; stations: number; streak: number };
    bow: { state: string; pull: number };
    player: { pos: { x: number; y: number; z: number }; yaw: number };
    course: { stations: { targets: { id: number; hit: boolean }[] }[]; targets: { id: number; hit: boolean; station: number }[] };
  };
}

export function hook<T>(page: Page, fn: (h: Hook) => T): Promise<T> {
  return page.evaluate(`(${fn.toString()})(window.fletchwood)`) as Promise<T>;
}

/** Wait until at least `n` more frames have been drawn. */
export async function frames(page: Page, n: number): Promise<void> {
  const start = await hook(page, (h) => h.frames);
  await expect.poll(() => hook(page, (h) => h.frames), { timeout: 40_000 }).toBeGreaterThanOrEqual(start + n);
}

/**
 * Starts a run and waits out the countdown. Low graphics: SwiftShader draws High at a
 * couple of frames a second, and the game advances at most 0.1 s per frame.
 */
export async function begin(page: Page, query = ''): Promise<void> {
  await page.goto(`/?nolock&quality=low${query}`);
  // The menu is plain HTML, so it can be clicked before the game has finished loading.
  await page.waitForFunction(() => (window as unknown as { fletchwood?: { frames: number } }).fletchwood?.frames, null, { timeout: 60_000 });
  await page.getByRole('button', { name: 'Take up the bow' }).click();
  expect(await hook(page, (h) => h.state)).toBe('playing');
  await expect.poll(() => hook(page, (h) => h.game.started), { timeout: 40_000 }).toBe(true);
}

/**
 * Stands you on a station's mark and keeps the bow on its next standing target every
 * frame, like a player tracking it, allowing for drop, wind and the target's motion.
 */
export async function trackTargets(page: Page, station: number): Promise<void> {
  await page.evaluate((index) => {
    type F = { game: { station: number; course: { stations: { targets: { id: number; hit: boolean }[] }[] } }; goTo(i: number): void; aimAt(id: number): void };
    const f = (window as unknown as { fletchwood: F }).fletchwood;
    f.goTo(index);
    const w = window as unknown as { trackOn?: boolean };
    w.trackOn = true;
    const track = () => {
      if (!w.trackOn) return;
      const t = f.game.course.stations[f.game.station].targets.find((x) => !x.hit);
      if (t) f.aimAt(t.id);
      requestAnimationFrame(track);
    };
    track();
  }, station);
}

/** Holds the draw until the bow is fully drawn, then lets go: with the mouse, or the DRAW button on touch screens. */
export async function shoot(page: Page, touch = false): Promise<void> {
  const full = () => expect.poll(() => hook(page, (h) => h.game.bow.pull), { timeout: 30_000 }).toBe(1);
  if (touch) {
    const box = (await page.getByRole('button', { name: 'Hold to draw, release to shoot' }).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 3 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await full();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await full();
    await page.mouse.up();
  }
}

/** Screenshot of the page decoded in the page, so no PNG library is needed. */
export async function grab(page: Page): Promise<{ data: number[] }> {
  const png = await page.screenshot({ scale: 'css', animations: 'allow' });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.min(img.width, 400);
    c.height = Math.round((img.height * c.width) / img.width);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { data: Array.from(ctx.getImageData(0, 0, c.width, c.height).data) };
  }, png.toString('base64'));
}

/** Fraction of pixels brighter than a dark background. */
export function lit(img: { data: number[] }): number {
  let n = 0;
  for (let i = 0; i < img.data.length; i += 4) if ((img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3 > 30) n++;
  return n / (img.data.length / 4);
}

export function changed(a: { data: number[] }, b: { data: number[] }): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 24) n++;
  }
  return n / (a.data.length / 4);
}
