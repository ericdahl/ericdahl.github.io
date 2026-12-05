// The ASCII effect's glyph atlas: one row of 40×64 cells drawn with the system's
// monospace font. Fonts differ in weight, so the candidates are measured (how much of
// the cell each glyph inks) and a ramp of evenly spaced darknesses is picked from them.

export const CELL_W = 40;
export const CELL_H = 64;
export const GLYPH_COUNT = 16;
const CANDIDATES = ` .'\`,-_:;^"~=+!/|()<>?ilrcvx1tfjzsonuaeJYCLT7I3FZ25SEVXOQPAhkbdpqgy8KHU0D6949GR&N$B%MW#@`;

/** Pick `n` glyphs whose coverage is spread evenly from the faintest to the darkest.
 *  The first glyph is always the faintest (normally the space). */
export function pickRamp(measured: { ch: string; cov: number }[], n: number): string[] {
  const sorted = [...measured].sort((a, b) => a.cov - b.cov);
  if (sorted.length <= n) return sorted.map((m) => m.ch);
  const lo = sorted[0].cov;
  const hi = sorted[sorted.length - 1].cov;
  const out: string[] = [];
  let from = 0;
  for (let i = 0; i < n; i++) {
    const target = lo + ((hi - lo) * i) / (n - 1);
    let best = from;
    for (let j = from; j < sorted.length; j++) {
      if (Math.abs(sorted[j].cov - target) < Math.abs(sorted[best].cov - target)) best = j;
    }
    // never reuse a glyph; keep enough left for the remaining slots
    best = Math.min(best, sorted.length - (n - i));
    out.push(sorted[best].ch);
    from = best + 1;
  }
  return out;
}

export function buildAtlas(): { canvas: HTMLCanvasElement; glyphs: string[] } {
  const measure = document.createElement('canvas');
  measure.width = CELL_W;
  measure.height = CELL_H;
  const mctx = measure.getContext('2d', { willReadFrequently: true })!;
  const font = `bold ${Math.round(CELL_H * 0.78)}px ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace`;
  const draw = (ctx: CanvasRenderingContext2D, ch: string, x: number) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(ch, x + CELL_W / 2, CELL_H * 0.54);
  };
  const measured = [...CANDIDATES].map((ch) => {
    mctx.clearRect(0, 0, CELL_W, CELL_H);
    draw(mctx, ch, 0);
    const d = mctx.getImageData(0, 0, CELL_W, CELL_H).data;
    let sum = 0;
    for (let i = 3; i < d.length; i += 4) sum += d[i];
    return { ch, cov: sum / (255 * CELL_W * CELL_H) };
  });
  const glyphs = pickRamp(measured, GLYPH_COUNT);
  const canvas = document.createElement('canvas');
  canvas.width = CELL_W * glyphs.length;
  canvas.height = CELL_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  glyphs.forEach((ch, i) => draw(ctx, ch, i * CELL_W));
  return { canvas, glyphs };
}
