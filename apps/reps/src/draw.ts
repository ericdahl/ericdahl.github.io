import { exercisePose, synthLandmarks } from './synth';
import type { Exercise, ExerciseId } from './exercises';
import { metricJoints } from './exercises';
import { CONNECTIONS, idx, visible, type Landmarks, type Side } from './geometry';

/** Landmark indices to highlight: the joints the exercise is measuring, on the side(s) used. */
export function trackedPoints(ex: Exercise, side: Side): Set<number> {
  const sides: Side[] = ex.combine === 'visible' ? [side] : ['left', 'right'];
  const out = new Set<number>();
  for (const j of metricJoints(ex.metric)) {
    if (ex.metric.kind === 'rise' && (j === 'hip')) continue;
    for (const s of sides) out.add(idx(j, s));
  }
  return out;
}

const FACE = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

/**
 * The stick figure, in canvas pixels (the canvas is the size of the video frame).
 * `hot` joints and the bones between them are drawn in the accent colour.
 */
export function drawSkeleton(ctx: CanvasRenderingContext2D, lm: Landmarks, w: number, h: number, hot: Set<number>, accent: string): void {
  const u = Math.max(2, Math.min(w, h) / 90);
  const P = (i: number) => [lm[i].x * w, lm[i].y * h] as const;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [a, b] of CONNECTIONS) {
    if (!visible(lm[a], 0.35) || !visible(lm[b], 0.35)) continue;
    const isHot = hot.has(a) && hot.has(b);
    const face = FACE.has(a) || FACE.has(b) || a === 0;
    ctx.strokeStyle = isHot ? accent : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = isHot ? u * 1.6 : face ? u * 0.5 : u;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = u;
    ctx.beginPath();
    ctx.moveTo(...P(a));
    ctx.lineTo(...P(b));
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (let i = 0; i < lm.length; i++) {
    if (!visible(lm[i], 0.35) || FACE.has(i) || (i >= 17 && i <= 22) || i >= 29) continue;
    const isHot = hot.has(i);
    ctx.fillStyle = isHot ? accent : '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = u * 0.4;
    ctx.beginPath();
    ctx.arc(...P(i), isHot ? u * 1.7 : u * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** A small SVG stick figure of an exercise at its far end, for the picker. */
export function pictogram(id: ExerciseId): string {
  // push-ups read best at the top, curls from a three-quarter angle
  const { pose, view: v } = exercisePose(id, id === 'pushup' ? 0.1 : 0.9);
  const view = id === 'curl' ? { ...v, yaw: 40 } : v;
  const lm = synthLandmarks(pose, view);
  const pts = lm.map((q) => [q.x * view.width, q.y * view.height]);
  const used = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32];
  const xs = used.map((i) => pts[i][0]);
  const ys = [...used.map((i) => pts[i][1]), pts[0][1] - 40];
  const pad = 30;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad / 2;
  const wd = Math.max(...xs) - minX + pad;
  const ht = Math.max(...ys) - minY + pad / 2;
  const size = Math.max(wd, ht);
  const ox = minX - (size - wd) / 2;
  const oy = minY - (size - ht) / 2;
  const line = (a: number, b: number) => `M${(pts[a][0] - ox).toFixed(1)} ${(pts[a][1] - oy).toFixed(1)}L${(pts[b][0] - ox).toFixed(1)} ${(pts[b][1] - oy).toFixed(1)}`;
  const limbs = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
  const torso = `M${(pts[11][0] - ox).toFixed(1)} ${(pts[11][1] - oy).toFixed(1)}L${(pts[12][0] - ox).toFixed(1)} ${(pts[12][1] - oy).toFixed(1)}L${(pts[24][0] - ox).toFixed(1)} ${(pts[24][1] - oy).toFixed(1)}L${(pts[23][0] - ox).toFixed(1)} ${(pts[23][1] - oy).toFixed(1)}Z`;
  // the head: a circle beyond the shoulders, along the neck
  const sx = (pts[11][0] + pts[12][0]) / 2;
  const sy = (pts[11][1] + pts[12][1]) / 2;
  const hx = (pts[7][0] + pts[8][0]) / 2;
  const hy = (pts[7][1] + pts[8][1]) / 2;
  const d = Math.hypot(hx - sx, hy - sy) || 1;
  const head = [sx + ((hx - sx) / d) * 34, sy + ((hy - sy) / d) * 34];
  const sw = size / 16;
  return `<svg class="picto" viewBox="0 0 ${size.toFixed(0)} ${size.toFixed(0)}" aria-hidden="true"><path d="${limbs.map(([a, b]) => line(a, b)).join('')}${torso}" fill="currentColor" stroke="currentColor" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${(head[0] - ox).toFixed(1)}" cy="${(head[1] - oy).toFixed(1)}" r="${(sw * 1.25).toFixed(1)}" fill="currentColor"/></svg>`;
}
