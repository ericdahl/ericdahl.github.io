// A lettering made of cable: every letter is one or more bent lines on a 4 x 6 grid.
const G = {
  A: ['0,6 0,2 2,0 4,2 4,6', '0,4 4,4'], B: ['0,0 0,6 4,6 4,3 0,3', '0,0 3.4,0 3.4,3'], C: ['4,1 4,0 0,0 0,6 4,6 4,5'], D: ['0,0 0,6 2.4,6 4,4.4 4,1.6 2.4,0 0,0'], E: ['4,0 0,0 0,6 4,6', '0,3 3,3'], F: ['4,0 0,0 0,6', '0,3 3,3'],
  G: ['4,1 4,0 0,0 0,6 4,6 4,3 2.3,3'], H: ['0,0 0,6', '4,0 4,6', '0,3 4,3'], I: ['1,0 1,6'], J: ['4,0 4,6 0,6 0,4.4'], K: ['0,0 0,6', '4,0 0,3.4', '1.4,2.5 4,6'], L: ['0,0 0,6 4,6'], M: ['0,6 0,0 2.5,3 5,0 5,6'], N: ['0,6 0,0 4,6 4,0'], O: ['2,0 0,0 0,6 4,6 4,0 2,0'],
  P: ['0,6 0,0 4,0 4,3.4 0,3.4'], Q: ['2,0 0,0 0,6 4,6 4,0 2,0', '2.6,4.4 4.4,6.6'], R: ['0,6 0,0 4,0 4,3.2 0,3.2', '1.8,3.2 4,6'], S: ['4,1 4,0 0,0 0,3 4,3 4,6 0,6 0,5'], T: ['0,0 4,0', '2,0 2,6'], U: ['0,0 0,6 4,6 4,0'], V: ['0,0 2,6 4,0'], W: ['0,0 1,6 2.5,2.4 4,6 5,0'],
  X: ['0,0 4,6', '4,0 0,6'], Y: ['0,0 2,3 4,0', '2,3 2,6'], Z: ['0,0 4,0 0,6 4,6'],
  0: ['2,0 0,0 0,6 4,6 4,0 2,0'], 1: ['0,1.4 1.6,0 1.6,6'], 2: ['0,1.2 0,0 4,0 4,3 0,3 0,6 4,6'], 3: ['0,0 4,0 4,6 0,6', '1,3 4,3'], 4: ['0,0 0,3.6 4,3.6', '3.2,1.6 3.2,6'], 5: ['4,0 0,0 0,2.6 4,2.6 4,6 0,6'], 6: ['3.6,0 0,0 0,6 4,6 4,2.8 0,2.8'], 7: ['0,0 4,0 1.4,6'], 8: ['2,0 0,0 0,6 4,6 4,0 2,0', '0,3 4,3'], 9: ['4,3.2 0,3.2 0,0 4,0 4,6 .4,6'],
  '%': ['4,0 0,6', '0,.1 1,.1 1,1.2 0,1.2 0,.1', '3,4.8 4,4.8 4,5.9 3,5.9 3,4.8'], '.': ['.3,5.9 .3,6'], ',': ['.6,5.6 0,7'], '+': ['2,1.4 2,5', '.2,3.2 3.8,3.2'], '-': ['.4,3.2 3,3.2'], '/': ['3,0 0,6'], ':': ['.3,1.8 .3,1.9', '.3,5 .3,5.1'], '!': ['.3,0 .3,4', '.3,5.9 .3,6'], '?': ['0,1 0,0 4,0 4,3 2,3 2,4.2', '2,5.9 2,6'], "'": ['.4,0 .2,1.4'], x: ['.4,2.4 3.6,6', '3.6,2.4 .4,6'],
};
const lines = {}, wide = { I: 2, 1: 1.6, '.': .6, ',': .8, ':': .6, '!': .6, "'": .6, M: 5, W: 5, '-': 3.4, ' ': 2.4, '/': 3 };
for (const k in G) lines[k] = G[k].map(s => s.split(' ').map(p => p.split(',').map(Number)));
// How round a corner may be: sharp corners and short lines get less.
function soft(L, i) {
  const [ax, ay] = L[i - 1], [bx, by] = L[i], [cx, cy] = L[i + 1], p = Math.hypot(ax - bx, ay - by), q = Math.hypot(cx - bx, cy - by);
  const half = Math.acos(Math.max(-1, Math.min(1, ((ax - bx) * (cx - bx) + (ay - by) * (cy - by)) / (p * q)))) / 2;
  return Math.min(1.25, Math.min(p, q) * 0.42 * Math.tan(half), half < 0.75 ? 0.25 : 9);
}
const GAP = 1.8;
export const cableWide = (text, size) => { let w = 0; for (const c of String(text)) w += (wide[c] ?? 4) + GAP; return (w - GAP) * size / 6; };
export function cableText(g, text, x, y, size, { align = 0, weight = 0.95, color = '#fff', under = null, underWide = 0, drop = 0 } = {}) {
  const u = size / 6; text = String(text); let px = x - cableWide(text, size) * align;
  const path = new Path2D();
  for (const c of text) {
    for (const L of lines[c] || []) {
      path.moveTo(px + L[0][0] * u, y + L[0][1] * u);
      for (let i = 1; i < L.length; i++) { if (i < L.length - 1) path.arcTo(px + L[i][0] * u, y + L[i][1] * u, px + L[i + 1][0] * u, y + L[i + 1][1] * u, u * soft(L, i)); else path.lineTo(px + L[i][0] * u, y + L[i][1] * u); }
    }
    px += ((wide[c] ?? 4) + GAP) * u;
  }
  g.save(); g.lineCap = g.lineJoin = 'round';
  if (under) { g.strokeStyle = under; g.lineWidth = u * weight + underWide * 2; if (drop) { g.save(); g.translate(0, drop); g.stroke(path); g.restore(); } g.stroke(path); }
  g.strokeStyle = color; g.lineWidth = u * weight; g.stroke(path); g.restore();
}
