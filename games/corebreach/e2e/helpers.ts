import { expect, type Page } from '@playwright/test';

/** What the page exposes as window.corebreach, as far as the tests need it. */
export interface Hook {
  state: 'title' | 'playing' | 'paused' | 'over';
  frames: number;
  game: {
    stats: { score: number; kills: number; shotsFired: number; shotsHit: number; wave: number };
    drones: { id: number; kind: string; alive: boolean; warp: number; pos: { x: number; y: number; z: number } }[];
    player: { health: number; shield: number; feet: { x: number; y: number; z: number }; yaw: number };
    weapon: { heat: number; overheated: boolean };
    phase: string;
    phaseTimer: number;
    over: boolean;
  };
}

export function hook<T>(page: Page, fn: (h: Hook) => T): Promise<T> {
  return page.evaluate(`(${fn.toString()})(window.corebreach)`) as Promise<T>;
}

/** Wait until at least `n` more frames have been drawn. */
export async function frames(page: Page, n: number): Promise<void> {
  const start = await hook(page, (h) => h.frames);
  await expect.poll(() => hook(page, (h) => h.frames), { timeout: 40_000 }).toBeGreaterThanOrEqual(start + n);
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

/** Places a drone that has finished warping in, and keeps the player's view on it, like a player tracking it. */
export async function droneInFront(page: Page, kind: string, x: number, y: number, z: number): Promise<number> {
  return page.evaluate(
    ([k, px, py, pz]) => {
      type D = { id: number; warp: number; alive: boolean; pos: { x: number; y: number; z: number } };
      const cb = (window as unknown as { corebreach: { game: { phaseTimer: number; spawnDrone(k: string, p: object): D }; aimAt(x: number, y: number, z: number): void } }).corebreach;
      cb.game.phaseTimer = 999;
      const d = cb.game.spawnDrone(k, { x: px, y: py, z: pz });
      d.warp = 0;
      const track = () => {
        if (d.alive) cb.aimAt(d.pos.x, d.pos.y, d.pos.z);
        requestAnimationFrame(track);
      };
      track();
      return d.id;
    },
    [kind, x, y, z] as const,
  );
}
