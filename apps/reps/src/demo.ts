import { repSequence, SIDE_VIEW, type SeqFrame, type View } from './synth';
import type { Landmarks } from './geometry';

/**
 * The demo: a synthetic person doing five squats, the third one too shallow, with a little
 * landmark jitter like a real camera. It is replayed through the real tracker, so the demo
 * should end with 4 squats and 1 half rep.
 */
export const DEMO_DEPTHS = [1, 1, 0.5, 1, 1];
export const DEMO_REPS = 4;
export const DEMO_HALF = 1;

let cached: SeqFrame[] | null = null;

export function demoFrames(): SeqFrame[] {
  cached ??= repSequence('squat', DEMO_DEPTHS, { repMs: 2200, pauseMs: 1500, noise: 0.0025, seed: 3, view: DEMO_VIEW });
  return cached;
}

/** Squarer than a camera frame, so the figure is big on a phone held upright too. */
export const DEMO_VIEW: View = { ...SIDE_VIEW, width: 600, height: 640, scale: 255, cx: 250, floorY: 600 };

/** A plain room behind the demo figure. */
export function drawDemoBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  const floor = DEMO_VIEW.floorY / DEMO_VIEW.height - 0.015;
  g.addColorStop(0, '#2a2f3a');
  g.addColorStop(floor, '#3a4150');
  g.addColorStop(floor, '#262a33');
  g.addColorStop(1, '#1c1f26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 2, h * floor);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = `600 ${Math.round(h / 30)}px system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('DEMO · synthetic squats', w * 0.96, h * 0.985);
  ctx.textAlign = 'left';
}

/** A head for the stick figure (the camera view has a real one). */
export function drawDemoHead(ctx: CanvasRenderingContext2D, lm: Landmarks, w: number, h: number): void {
  const x = ((lm[7].x + lm[8].x) / 2) * w;
  const y = ((lm[7].y + lm[8].y) / 2) * h;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y, h / 26, 0, Math.PI * 2);
  ctx.fill();
}
