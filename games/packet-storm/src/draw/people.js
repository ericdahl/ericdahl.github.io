// The people of Little Latency, from a few choices each.
import { C, ball, line, oval, box, poly, rr } from './art.js';
const S = ['#f3c9a5', '#d99e6f', '#a96f47', '#7a4b30', '#f7d9bf'];
export const LOOKS = {
  stairs: { s: 0, hair: '#e6e6ea', st: 'bun', top: C.plum, specs: 1 }, bakery: { s: 1, hair: '#5a3a26', st: 'none', hat: 'chef', top: '#fff', tash: 1 }, school: { s: 3, hair: '#26201f', st: 'bob', top: C.teal, specs: 1 }, hall: { s: 4, hair: '#c9a24a', st: 'side', hat: 'top', top: C.brick, chain: 1, tash: 1 },
  clinic: { s: 2, hair: '#2c211c', st: 'tail', top: '#e9f4f5', steth: 1 }, depot: { s: 0, hair: '#8a4a2a', st: 'none', hat: 'hard', top: '#f08a2c', beard: 1 }, farm: { s: 1, hair: '#caa35a', st: 'side', hat: 'straw', top: '#5c93a8' }, bank: { s: 4, hair: '#9aa3ad', st: 'bob', top: C.ink, specs: 1 },
  dome: { s: 3, hair: '#3b2a55', st: 'big', top: '#46507f' }, port: { s: 1, hair: '#dfe3e6', st: 'none', hat: 'cap', top: '#22405a', beard: 1 }, power: { s: 0, hair: '#33292a', st: 'spike', top: C.gold }, arena: { s: 2, hair: '#1f1a19', st: 'none', hat: 'band', top: C.coral, tash: 1 },
  radio: { s: 3, hair: '#e0567a', st: 'spike', top: '#2b1c3b', phones: 1 }, exchange: { s: 4, hair: '#a8452f', st: 'side', top: C.sky, twin: 1 }, lab: { s: 0, hair: '#e8e4da', st: 'big', top: '#fff', specs: 1 }, tower: { s: 2, hair: '#4a332a', st: 'tail', hat: 'rain', top: C.gold },
};
// Head and shoulders inside a circle of radius r.
export function person(g, id, x, y, r, back = '#cfe0d2', t = 0) {
  const L = LOOKS[id]; g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = back; g.fill(); g.save(); g.clip(); g.scale(r / 30, r / 30);
  const one = (L, dx, z) => { g.save(); g.translate(dx, 0); g.scale(z, z); const skin = S[L.s], blink = t % 4 < 0.12;
    if (L.st === 'big') { ball(g, 0, -4, 17, L.hair); } if (L.st === 'bob') { rr(g, -15, -17, 30, 30, 12); g.fillStyle = L.hair; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); } if (L.st === 'tail') { oval(g, 14, 2, 5, 11, L.hair); } if (L.st === 'bun') ball(g, 0, -19, 7, L.hair);
    rr(g, -20, 14, 40, 30, 13); g.fillStyle = L.top; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); box(g, -5, 7, 10, 11, 4, skin, 0); if (L.chain) { g.beginPath(); g.arc(0, 14, 11, 0.2, 2.94); g.strokeStyle = C.gold; g.lineWidth = 3.4; g.stroke(); ball(g, 0, 26, 4, C.gold, 1.6); } if (L.steth) { g.beginPath(); g.arc(0, 15, 9, 0, 3.14); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    ball(g, -12.4, 0, 3, skin); ball(g, 12.4, 0, 3, skin); rr(g, -12.5, -14, 25, 26, 12); g.fillStyle = skin; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    if (L.beard) { g.beginPath(); g.moveTo(-12.5, 0); g.quadraticCurveTo(-12, 18, 0, 17); g.quadraticCurveTo(12, 18, 12.5, 0); g.quadraticCurveTo(8, 6, 0, 5); g.quadraticCurveTo(-8, 6, -12.5, 0); g.fillStyle = L.hair; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    for (const q of [-1, 1]) { if (blink) line(g, [[q * 5 - 2, -1], [q * 5 + 2, -1]], C.ink, 1.7); else ball(g, q * 5, -1, 1.9, C.ink, 0); } g.beginPath(); g.arc(0, 4.4, 3.6, 0.25, 2.9); g.strokeStyle = C.ink; g.lineWidth = 1.7; g.lineCap = 'round'; g.stroke(); ball(g, -8.6, 4, 2, 'rgba(240,110,90,.35)', 0); ball(g, 8.6, 4, 2, 'rgba(240,110,90,.35)', 0);
    if (L.tash) line(g, [[-5, 4], [0, 2.6], [5, 4]], L.hair === '#5a3a26' || L.s ? L.hair : L.hair, 3);
    if (['side', 'bob', 'tail', 'bun', 'big'].includes(L.st)) { g.beginPath(); g.moveTo(-13, -3); g.quadraticCurveTo(-14, -17, 0, -17); g.quadraticCurveTo(14, -17, 13, -3); g.quadraticCurveTo(9, -9, 2, -10); g.quadraticCurveTo(-7, -9, -13, -3); g.fillStyle = L.hair; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    if (L.st === 'spike') poly(g, [[-13, -5], [-15, -15], [-8, -13], [-6, -21], [0, -14], [6, -21], [8, -13], [15, -15], [13, -5], [0, -10]], L.hair);
    if (L.specs) { for (const q of [-1, 1]) { g.beginPath(); g.arc(q * 5.2, -1, 4.2, 0, 7); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.stroke(); } line(g, [[-1, -1], [1, -1]], C.ink, 1.6); }
    if (L.hat === 'chef') { box(g, -11, -20, 22, 9, 2, '#fff'); for (const q of [-8, 0, 8]) ball(g, q, -23, 6.4, '#fff'); box(g, -10, -21, 20, 7, 0, '#fff', 0); } if (L.hat === 'top') { box(g, -10, -30, 20, 17, 2, C.ink); box(g, -16, -15, 32, 4, 2, C.ink); line(g, [[-9, -18], [9, -18]], C.coral, 3); }
    if (L.hat === 'hard') { g.beginPath(); g.arc(0, -10, 13.5, Math.PI, 0); g.closePath(); g.fillStyle = C.gold; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); box(g, -16, -12, 32, 4, 2, C.gold); box(g, -2.5, -24, 5, 12, 2, '#ffd873', 1.6); } if (L.hat === 'straw') { oval(g, 0, -11, 21, 5, '#e8c56a'); box(g, -10, -23, 20, 11, 5, '#e8c56a'); line(g, [[-9, -14], [9, -14]], C.brick, 3); }
    if (L.hat === 'cap') { box(g, -13, -21, 26, 9, 5, '#fff'); box(g, -13, -14, 26, 4, 1, C.ink, 0); oval(g, 0, -10, 9, 2.6, C.ink, 0); } if (L.hat === 'band') { ball(g, 0, -10, 11, L.hair, 0); box(g, -13, -11, 26, 5, 2, '#fff', 1.8); } if (L.hat === 'rain') { g.beginPath(); g.moveTo(-19, -6); g.quadraticCurveTo(-13, -11, -11, -19); g.quadraticCurveTo(0, -27, 11, -19); g.quadraticCurveTo(13, -11, 19, -6); g.quadraticCurveTo(0, -13, -19, -6); g.fillStyle = C.gold; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    if (L.phones) { g.beginPath(); g.arc(0, -3, 14.5, Math.PI, 0); g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke(); box(g, -17, -5, 6, 11, 3, C.gold); box(g, 11, -5, 6, 11, 3, C.gold); } g.restore(); };
  if (L.twin) { one(L, -11, 0.8); one({ ...L, hair: '#26201f', top: C.coral, st: 'spike' }, 12, 0.8); } else one(L, 0, 1);
  g.restore(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.strokeStyle = C.ink; g.lineWidth = 2.6; g.stroke(); g.restore();
}
