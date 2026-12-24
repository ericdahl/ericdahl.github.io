// Buttons, cards and text on a canvas. Each frame lists what can be touched; the page asks which one a finger is on.
import { C, rr, box, ball, line, star } from './art.js';
const FACE = 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif'; let face = FACE;
export const setFace = f => { face = f || FACE; };
export const P = { back: '#14262f', panel: '#1b323d', tile: '#28454f', tileOn: '#33565f', edge: '#0d1b22', text: '#fbf2dc', soft: '#b4c8c6', paper: '#fbf2dc', ink: '#172a33', inkSoft: '#56676c', go: C.coral, goDark: '#b53f22', ok: C.teal, okDark: '#14695f', gold: C.gold, goldDark: '#b37c0d', dim: '#3a525b' };
export class UI {
  constructor() { this.hits = []; this.down = null; this.at = null; this.t = 0; }
  frame(g, w, h, t) { this.g = g; this.w = w; this.h = h; this.t = t; this.hits.length = 0; this.off = 0; this.clip = null; }
  font(size, weight = 600) { this.g.font = `${weight} ${size}px ${face}`; }
  wide(text, size, weight = 600) { this.font(size, weight); return this.g.measureText(text).width; }
  // One line. max: shrink to fit this width.
  text(s, x, y, { size = 16, weight = 600, color = P.text, align = 'left', max = 0, min = 9, line = null } = {}) {
    const g = this.g; let z = size; this.font(z, weight); if (max) { let w = g.measureText(s).width; if (w > max) { z = Math.max(min, Math.floor(z * max / w * 2) / 2); this.font(z, weight); while (z > min && g.measureText(s).width > max) { z -= 0.5; this.font(z, weight); } } }
    g.textAlign = align; g.textBaseline = 'middle'; if (line) { g.strokeStyle = line; g.lineWidth = z * 0.28; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = color; g.fillText(s, x, y); return z;
  }
  lines(s, max, size, weight = 500) { this.font(size, weight); const out = []; for (const para of String(s).split('\n')) { let cur = ''; for (const w of para.split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && this.g.measureText(n).width > max) { out.push(cur); cur = w; } else cur = n; } out.push(cur); } return out; }
  // A paragraph from its top edge; gives back how tall it was.
  para(s, x, y, max, { size = 15, weight = 500, color = P.text, align = 'left', lead = 1.32, dry = false } = {}) {
    const L = this.lines(s, max, size, weight), h = size * lead; if (!dry) { const g = this.g; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; this.font(size, weight); L.forEach((q, i) => g.fillText(q, align === 'center' ? x + max / 2 : x, y + h * (i + 0.5))); } return L.length * h;
  }
  hit(id, x, y, w, h, o = {}) { y += this.off; if (this.clip) { const [cy, ch] = this.clip; const top = Math.max(y, cy), bot = Math.min(y + h, cy + ch); if (bot - top < 6) return false; y = top; h = bot - top; } this.hits.push({ id, x, y, w, h, ...o }); return !!this.down && this.down.id === id && this.down.inside; }
  // A chunky key that sinks when pressed. draw(cx, cy, pressed) puts something on it.
  button(id, x, y, w, h, o = {}) {
    const g = this.g, on = this.hit(id, x, y, w, h, o) && !o.off, [f, d] = o.off ? [P.dim, '#2a3d44'] : o.kind === 'go' ? [P.go, P.goDark] : o.kind === 'ok' ? [P.ok, P.okDark] : o.kind === 'gold' ? [P.gold, P.goldDark] : o.kind === 'paper' ? [P.paper, '#c9b98f'] : [P.tileOn, '#162c35'], r = o.r ?? Math.min(14, h / 3), sink = on ? 3 : 0;
    rr(g, x, y, w, h, r); g.fillStyle = d; g.fill(); rr(g, x, y + sink, w, h - 4, r); g.fillStyle = f; g.fill(); if (!o.off) { rr(g, x + 3, y + sink + 2, w - 6, Math.min(5, h * 0.1), 3); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(); }
    if (o.ring) { rr(g, x - 3, y - 3, w + 6, h + 6, r + 3); g.strokeStyle = P.gold; g.lineWidth = 3; g.stroke(); }
    const cx = x + w / 2, cy = y + sink + (h - 4) / 2, col = o.off ? '#8ba0a4' : o.kind === 'gold' || o.kind === 'paper' ? P.ink : P.text;
    if (o.draw) o.draw(cx, cy, on, col); if (o.label) this.text(o.label, cx, cy + (o.sub ? -8 : 0) + (o.dy || 0), { size: o.size || 17, weight: 800, color: col, align: 'center', max: w - 16 }); if (o.sub) this.text(o.sub, cx, cy + 11, { size: 12.5, weight: 600, color: col, align: 'center', max: w - 12 }); return on;
  }
  sheet(x, y, w, h, f = P.panel, r = 18) { rr(this.g, x, y, w, h, r); this.g.fillStyle = f; this.g.fill(); this.g.strokeStyle = P.edge; this.g.lineWidth = 2; this.g.stroke(); }
  icon(k, x, y, s, col) {
    const g = this.g, L = (p, w = s * 0.17) => line(g, p.map(([a, b]) => [x + a * s, y + b * s]), col, w), T = p => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s))); g.closePath(); g.fillStyle = col; g.fill(); };
    if (k === 'pause') { box(g, x - s * 0.34, y - s * 0.42, s * 0.24, s * 0.84, s * 0.07, col, 0); box(g, x + s * 0.1, y - s * 0.42, s * 0.24, s * 0.84, s * 0.07, col, 0); }
    if (k === 'play') T([[-0.3, -0.45], [0.45, 0], [-0.3, 0.45]]); if (k === 'x') { L([[-0.3, -0.3], [0.3, 0.3]]); L([[0.3, -0.3], [-0.3, 0.3]]); } if (k === 'back') L([[0.18, -0.36], [-0.2, 0], [0.18, 0.36]]);
    if (k === 'tick') L([[-0.34, 0.02], [-0.08, 0.28], [0.36, -0.26]]); if (k === 'up') L([[-0.32, 0.14], [0, -0.2], [0.32, 0.14]]);
    if (k === 'lock') { box(g, x - s * 0.32, y - s * 0.05, s * 0.64, s * 0.48, s * 0.08, col, 0); g.beginPath(); g.arc(x, y - s * 0.08, s * 0.2, Math.PI, 0); g.strokeStyle = col; g.lineWidth = s * 0.12; g.stroke(); }
    if (k === 'bolt') T([[0.12, -0.5], [-0.32, 0.08], [-0.04, 0.08], [-0.14, 0.5], [0.32, -0.1], [0.04, -0.1]]); if (k === 'hole') { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y, s * (0.14 + i * 0.15), i * 2 + this.t * 2, i * 2 + 4.4 + this.t * 2); g.strokeStyle = col; g.lineWidth = s * 0.09; g.lineCap = 'round'; g.stroke(); } }
    if (k === 'star') star(g, x, y, s * 0.5, col, 0); if (k === 'gear') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(g, [[x + Math.cos(a) * s * 0.28, y + Math.sin(a) * s * 0.28], [x + Math.cos(a) * s * 0.44, y + Math.sin(a) * s * 0.44]], col, s * 0.15); } g.beginPath(); g.arc(x, y, s * 0.24, 0, 7); g.strokeStyle = col; g.lineWidth = s * 0.16; g.stroke(); }
    if (k === 'book') { box(g, x - s * 0.42, y - s * 0.34, s * 0.4, s * 0.68, s * 0.06, col, 0); box(g, x + s * 0.02, y - s * 0.34, s * 0.4, s * 0.68, s * 0.06, col, 0); }
    if (k === 'aim') { g.beginPath(); g.arc(x, y, s * 0.28, 0, 7); g.strokeStyle = col; g.lineWidth = s * 0.1; g.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) L([[a * 0.2, b * 0.2], [a * 0.46, b * 0.46]], s * 0.1); }
    if (k === 'cal') { box(g, x - s * 0.4, y - s * 0.34, s * 0.8, s * 0.76, s * 0.1, col, 0); }
  }
  find(x, y) { for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } let best = null, bd = 9; for (const h of this.hits) if (!h.bg) { const d = Math.hypot(Math.max(h.x - x, 0, x - h.x - h.w), Math.max(h.y - y, 0, y - h.y - h.h)); if (d < bd) { bd = d; best = h; } } return best; }
}
export { rr, box, ball, line, star, C };
