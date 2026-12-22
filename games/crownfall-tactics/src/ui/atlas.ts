import { NODES, ROADS, node } from '../data/world';
import { hash2, noise, type Ctx } from '../render/canvas';
import { cached } from './gui';

const INKC = '#4a3222';
export const MW = 1000, MH = 620;

/** Land on the left, sea to the east and a bite of it to the south. */
function land(x: number, y: number): number {
  const n = noise(x / 90, y / 90, 64, 5) * 60 + noise(x / 34, y / 34, 64, 9) * 26 + noise(x / 14, y / 14, 64, 2) * 9 - 47;
  const east = 838 - x + Math.sin(y / 70) * 26 - Math.max(0, 200 - y) * 0.35;
  const south = 598 - y + (x < 420 ? (420 - x) * 0.05 : (x - 420) * -0.02) + (x > 660 ? (660 - x) * 0.35 : 0);
  const north = y - 22, west = x - 30;
  const rock = 34 - Math.hypot((x - 926) * 0.9, y - 182);
  return Math.max(Math.min(east, south, north + 40, west + 40) + n, rock * 1.2 + n * 0.35);
}
const isLand = (x: number, y: number) => land(x, y) > 0;

function hill(g: Ctx, x: number, y: number, s: number, snow: boolean): void {
  g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 1.15); g.lineTo(x + s * 0.12, y - s * 0.8); g.lineTo(x + s * 0.35, y - s * 0.95); g.lineTo(x + s, y); g.closePath();
  g.fillStyle = snow ? '#e9e4d4' : '#cbb38a'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INKC; g.stroke();
  g.beginPath(); g.moveTo(x - s * 0.25, y - s * 1.15); g.lineTo(x + s * 0.02, y - s * 0.5); g.lineTo(x - s * 0.12, y); g.lineTo(x + s, y); g.lineTo(x + s * 0.35, y - s * 0.95); g.lineTo(x + s * 0.12, y - s * 0.8); g.closePath(); g.fillStyle = 'rgba(90,60,40,0.32)'; g.fill();
}
function tree(g: Ctx, x: number, y: number, s: number, pine: boolean): void {
  g.lineWidth = 1.1; g.strokeStyle = INKC;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.5); g.stroke();
  g.beginPath();
  if (pine) { g.moveTo(x - s * 0.42, y - s * 0.3); g.lineTo(x, y - s * 1.3); g.lineTo(x + s * 0.42, y - s * 0.3); g.closePath(); } else g.arc(x, y - s * 0.78, s * 0.46, 0, 7);
  g.fillStyle = pine ? '#7f8f63' : '#93a069'; g.fill(); g.stroke();
}
function spot(g: Ctx, art: string, x: number, y: number): void {
  g.save(); g.translate(x, y); g.lineWidth = 1.5; g.strokeStyle = INKC; g.lineJoin = 'round';
  const P = (c: string, ...p: [number, number][]) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill(); g.stroke(); };
  const house = (a: number, b: number, w: number, roof: string) => { P('#efe0bd', [a - w, b], [a - w, b - w * 1.1], [a + w, b - w * 1.1], [a + w, b]); P(roof, [a - w * 1.25, b - w * 1.05], [a, b - w * 2.2], [a + w * 1.25, b - w * 1.05]); };
  const tower = (a: number, b: number, w: number, h: number, roof?: string) => { P('#d9cbb0', [a - w, b], [a - w, b - h], [a + w, b - h], [a + w, b]); if (roof) P(roof, [a - w * 1.3, b - h], [a, b - h - w * 3], [a + w * 1.3, b - h]); else P('#d9cbb0', [a - w * 1.25, b - h], [a - w * 1.25, b - h - 4], [a - w * 0.4, b - h - 4], [a - w * 0.4, b - h - 1], [a + w * 0.4, b - h - 1], [a + w * 0.4, b - h - 4], [a + w * 1.25, b - h - 4], [a + w * 1.25, b - h]); };
  switch (art) {
    case 'town': house(-15, 2, 8, '#a8523a'); house(14, 1, 8, '#8c5a3a'); tower(0, 0, 5, 24, '#a8523a'); house(-4, 10, 8, '#b8643f'); house(11, 12, 7, '#a8523a'); break;
    case 'port': house(-14, 3, 8, '#3f64a0'); tower(-1, 1, 5, 26, '#3f64a0'); house(8, 6, 8, '#4a73b4'); P('#efe6cf', [22, 10], [22, -14], [36, 6]); P('#7a5236', [16, 11], [38, 11], [33, 18], [20, 18]); break;
    case 'castle': tower(-13, 6, 6, 20); tower(13, 6, 6, 20); P('#d9cbb0', [-9, 6], [-9, -8], [9, -8], [9, 6]); P('#4a3222', [-3, 6], [-3, -1], [3, -1], [3, 6]); break;
    case 'tower': tower(-10, 7, 5, 18, '#5a2030'); tower(9, 7, 5, 22, '#5a2030'); tower(0, 6, 6, 36, '#3a1a28'); break;
    case 'mill': tower(0, 8, 7, 18, '#8c5a3a'); g.lineWidth = 2.6; for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(Math.cos(a) * 17, -12 + Math.sin(a) * 17); g.stroke(); } break;
    case 'abbey': P('#efe0bd', [-16, 8], [-16, -4], [10, -4], [10, 8]); P('#c98a3a', [-19, -4], [-12, -13], [6, -13], [13, -4]); tower(15, 8, 5, 24, '#e2813a'); break;
    case 'lamp': tower(-13, 9, 5, 16); tower(13, 9, 5, 16); tower(0, 8, 7, 32); { const f = g.createRadialGradient(0, -32, 1, 0, -32, 22); f.addColorStop(0, '#fff3c0'); f.addColorStop(0.35, 'rgba(255,180,70,0.8)'); f.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = f; g.beginPath(); g.arc(0, -32, 22, 0, 7); g.fill(); } break;
    case 'arch': for (const a of [-16, 0, 16]) { P('#d9cbb0', [a - 9, 8], [a - 9, -12], [a + 9, -12], [a + 9, 8], [a + 5, 8], [a + 5, -2], [a, -7], [a - 5, -2], [a - 5, 8]); } break;
    case 'ford': g.lineWidth = 6; g.strokeStyle = '#7a5236'; g.beginPath(); g.moveTo(-17, 5); g.quadraticCurveTo(0, -9, 17, 5); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#d0a878'; g.stroke(); break;
    case 'field': for (const a of [-12, -2, 8]) { g.beginPath(); g.moveTo(a, 9); g.lineTo(a, -13); g.stroke(); P(['#2b4f9e', '#3d6b3a', '#8e2536'][(a + 12) / 10], [a, -13], [a + 11, -9], [a, -4]); } break;
    case 'barn': P('#b08a60', [-13, 8], [-13, -4], [13, -4], [13, 8]); P('#7a5236', [-16, -3], [-9, -14], [4, -14], [7, -8], [16, -3]); break;
    case 'forge': P('#b8a488', [-15, 8], [-15, -5], [8, -5], [8, 8]); tower(13, 8, 4, 28); g.fillStyle = 'rgba(80,60,60,0.5)'; for (const [a, b, r] of [[16, -26, 5], [22, -33, 7], [31, -39, 9]]) { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); } P('#e2813a', [-7, 8], [-7, 1], [0, 1], [0, 8]); break;
    case 'gallows': g.lineWidth = 2.6; g.beginPath(); g.moveTo(-8, 10); g.lineTo(-8, -15); g.lineTo(9, -15); g.lineTo(9, -7); g.moveTo(-8, -7); g.lineTo(0, -15); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(9, -3, 3.6, 0, 7); g.stroke(); break;
    case 'quarry': P('#c9b48e', [-19, 9], [-15, -5], [-4, -5], [-2, 1], [7, 1], [9, -7], [19, -3], [21, 9]); g.beginPath(); g.moveTo(2, 1); g.lineTo(2, -17); g.lineTo(15, -14); g.stroke(); break;
    case 'peak': hill(g, -10, 9, 16, true); hill(g, 11, 11, 19, true); break;
    case 'wood': for (const [a, b] of [[-14, 3], [0, 0], [13, 3], [-7, 10], [7, 11]]) tree(g, a, b, 16, false); break;
    case 'marsh': g.lineWidth = 2; for (const [a, b] of [[-14, 6], [-4, 10], [7, 5], [16, 10]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a - 3, b - 13); g.moveTo(a, b); g.lineTo(a, b - 16); g.moveTo(a, b); g.lineTo(a + 4, b - 12); g.stroke(); } break;
    case 'road': g.lineWidth = 5; g.strokeStyle = '#efe0bd'; g.beginPath(); g.moveTo(-18, 9); g.quadraticCurveTo(0, 3, 18, -9); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = INKC; g.stroke(); break;
  }
  g.restore();
}
/** A gently bent path between two places. */
export function roadPoint(a: string, b: string, t: number): { x: number; y: number } {
  const [p, q] = a < b ? [node(a), node(b)] : [node(b), node(a)], k = a < b ? t : 1 - t;
  const bend = (hash2(p.x, q.y, 3) - 0.5) * 46, dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1;
  const cx = (p.x + q.x) / 2 - (dy / l) * bend, cy = (p.y + q.y) / 2 + (dx / l) * bend, m = 1 - k;
  return { x: m * m * p.x + 2 * m * k * cx + k * k * q.x, y: m * m * p.y + 2 * m * k * cy + k * k * q.y };
}

/** The whole kingdom on one sheet, without the names. */
export function atlas(scale: number): HTMLCanvasElement {
  const px = Math.max(0.5, Math.min(2.5, Math.round(scale * 10) / 10));
  return cached(`atlas:${px}`, MW * px, MH * px, (g) => {
    g.scale(px, px);
    // Sea and land, in small squares so the coast looks inked on rough paper
    const S = 3;
    for (let y = 0; y < MH; y += S) for (let x = 0; x < MW; x += S) {
      const l = land(x, y), n = noise(x / 26, y / 26, 64, 11), f = hash2(x, y, 1) * 5;
      let c: number[];
      if (l > 0) { const t = n * 14 + f; c = l < 4 ? [116, 84, 56] : [226 - t, 206 - t, 164 - t * 1.1]; } else { const band = Math.floor(-l / 9) % 2 === 0 && l > -40 ? 10 : 0; const t = n * 10 + f; c = [138 + band - t, 158 + band - t, 158 + band - t * 0.7]; }
      g.fillStyle = `rgb(${c.map(Math.round).join(',')})`; g.fillRect(x, y, S + 0.4, S + 0.4);
    }
    // Rivers
    g.lineCap = 'round';
    const river = (p: [number, number][], w: number) => { for (const [lw, col] of [[w + 2, INKC], [w, '#8ba3a6']] as const) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p[p.length - 1]); g.stroke(); } };
    river([[520, 90], [500, 170], [440, 270], [390, 330], [354, 392], [300, 430], [250, 480], [190, 520], [150, 600], [140, 625]], 5);
    river([[640, 170], [650, 260], [720, 330], [760, 400], [840, 440]], 4);
    river([[330, 130], [360, 190], [400, 240], [440, 272]], 3);
    // Hills, woods
    const busy = (x: number, y: number, r: number) => NODES.some((n) => Math.hypot(n.x - x, n.y - y) < r) || !isLand(x - 12, y) || !isLand(x + 16, y) || !isLand(x, y + 8);
    const things: { y: number; d: () => void }[] = [];
    for (let i = 0; i < 520; i++) {
      const x = 30 + hash2(i, 1) * 830, y = 40 + hash2(i, 2) * 540;
      const ridge = Math.abs(y - (92 + Math.sin(x / 90) * 26)) < 46 && x > 180 && x < 780, west = x < 260 && y > 120 && y < 262;
      const wood = Math.hypot((x - 316) / 1.35, y - 236) < 62 || Math.hypot((x - 150) / 1.4, y - 300) < 36 || Math.hypot((x - 640) / 1.5, y - 470) < 34 || Math.hypot((x - 520) / 1.6, y - 224) < 30 || Math.hypot((x - 380) / 1.6, y - 530) < 34;
      const onRoad = ROADS.some(([a, b]) => [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].some((t) => { const p = roadPoint(a, b, t); return Math.hypot(p.x - x, p.y - y) < 17; }));
      if (busy(x, y, 36) || onRoad) continue;
      if ((ridge || west) && hash2(i, 5) < 0.6) things.push({ y, d: () => hill(g, x, y, 12 + hash2(i, 3) * 13, y < 130) });
      else if (wood) things.push({ y, d: () => tree(g, x, y, 11 + hash2(i, 4) * 6, y < 200) });
      else if (hash2(i, 6) < 0.16) things.push({ y, d: () => tree(g, x, y, 10, hash2(i, 7) < 0.4) });
    }
    things.sort((a, b) => a.y - b.y).forEach((t) => t.d());
    // Waves
    g.lineWidth = 1.3; g.strokeStyle = 'rgba(60,80,90,0.45)';
    for (let i = 0; i < 90; i++) { const x = hash2(i, 21) * MW, y = 20 + hash2(i, 22) * 580; if (land(x, y) > -26 || land(x + 20, y) > -26) continue; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 5, x + 8, y); g.quadraticCurveTo(x + 12, y - 5, x + 16, y); g.stroke(); }
    // Compass
    g.save(); g.translate(930, 520); g.strokeStyle = INKC; g.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); const r = i % 2 ? 40 : 24; g.beginPath(); g.moveTo(0, -r); g.lineTo(5, -6); g.lineTo(-5, -6); g.closePath(); g.fillStyle = i % 2 ? '#a8523a' : '#e2ce9c'; g.fill(); g.stroke(); }
    g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = '#e2ce9c'; g.fill(); g.stroke(); g.restore();
    // Age
    for (let i = 0; i < 14; i++) { const x = hash2(i, 31) * MW, y = hash2(i, 32) * MH, r = 40 + hash2(i, 33) * 110, f = g.createRadialGradient(x, y, r * 0.2, x, y, r); f.addColorStop(0, 'rgba(110,70,30,0.09)'); f.addColorStop(1, 'rgba(110,70,30,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const v = g.createRadialGradient(MW / 2, MH / 2, 260, MW / 2, MH / 2, 660); v.addColorStop(0, 'rgba(60,30,10,0)'); v.addColorStop(1, 'rgba(50,25,10,0.5)'); g.fillStyle = v; g.fillRect(0, 0, MW, MH);
  });
}
export function placeArt(g: Ctx, art: string, x: number, y: number, k: number): void { g.save(); g.translate(x, y); g.scale(k, k); spot(g, art, 0, 0); g.restore(); }
export function drawRoad(g: Ctx, a: string, b: string, dim: boolean): void {
  g.save(); g.setLineDash(dim ? [2, 7] : [7, 5]); g.lineCap = 'round'; g.lineWidth = dim ? 1.6 : 2.6; g.strokeStyle = dim ? 'rgba(74,50,34,0.4)' : '#6b3a24';
  g.beginPath(); for (let i = 0; i <= 20; i++) { const p = roadPoint(a, b, i / 20); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke(); g.restore();
}
