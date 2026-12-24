// Turns a list of corners into a smooth cable that can be asked "where is 212 along?"
const STEP = 3, CELL = 40;
export const at = ([c, r]) => [c * CELL + 20, r * CELL + 20];
export function cable(points, round = 17) {
  const P = points.map(at), line = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
    const l1 = Math.hypot(ax - bx, ay - by), l2 = Math.hypot(cx - bx, cy - by), k = Math.min(round, l1 / 2, l2 / 2);
    const s = [bx + (ax - bx) / l1 * k, by + (ay - by) / l1 * k], e = [bx + (cx - bx) / l2 * k, by + (cy - by) / l2 * k];
    for (let j = 0; j <= 8; j++) { const t = j / 8, u = 1 - t; line.push([u * u * s[0] + 2 * u * t * bx + t * t * e[0], u * u * s[1] + 2 * u * t * by + t * t * e[1]]); }
  }
  line.push(P[P.length - 1]);
  // Walk the line and drop a mark every STEP units.
  const xs = [line[0][0]], ys = [line[0][1]]; let left = STEP, len = 0;
  for (let i = 1; i < line.length; i++) {
    let [x, y] = line[i - 1]; const [ex, ey] = line[i]; let d = Math.hypot(ex - x, ey - y);
    len += d;
    while (d >= left) { const t = left / d; x += (ex - x) * t; y += (ey - y) * t; d -= left; left = STEP; xs.push(x); ys.push(y); }
    left -= d;
  }
  return { xs, ys, len: (xs.length - 1) * STEP, corners: P };
}
export function spot(c, d, out = { x: 0, y: 0, a: 0 }) {
  const n = c.xs.length - 1, f = Math.max(0, Math.min(n - 1e-6, d / STEP)), i = f | 0, t = f - i;
  out.x = c.xs[i] + (c.xs[i + 1] - c.xs[i]) * t; out.y = c.ys[i] + (c.ys[i + 1] - c.ys[i]) * t;
  out.a = Math.atan2(c.ys[i + 1] - c.ys[i], c.xs[i + 1] - c.xs[i]);
  return out;
}
// The closest place on any of the cables to a point.
export function nearest(cables, x, y) {
  let best = null;
  cables.forEach((c, r) => { for (let i = 0; i < c.xs.length; i++) { const d = Math.hypot(c.xs[i] - x, c.ys[i] - y); if (!best || d < best.far) best = { r, d: i * STEP, x: c.xs[i], y: c.ys[i], far: d }; } });
  return best;
}
