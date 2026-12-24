import { FOES, BAD } from '../data/foes.js';
// A small, repeatable source of chance. The state is one number, so it can be saved.
export const roll = S => { S.rng = (S.rng + 0x6d2b79f5) | 0; let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const seedOf = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };

export const read = text => text.split(',').map(part => part.split('+').map(g => {
  const [a, b] = g.trim().split(/\s+/); return a === 'BOSS' ? { boss: b } : { k: a, n: +b };
}));
// How big and how tough wave w (from 0) is.
export const points = (L, w) => L.pts + L.grow * w + (w > 8 ? 0.35 * (w - 8) ** 1.5 : 0);
export const tough = (L, w) => L.power * (L.steep ? 1.055 ** Math.max(0, w - 6) : 1) * (1 + 0.2 * w + (w > 7 ? 0.07 * (w - 7) ** 2 : 0));

// Endless shifts are the same strength on every map, so scores can be compared.
export const OPEN = { power: 1.2, pts: 10, grow: 2.3, steep: true };
// Endless and daily waves make up their own mix.
export function invent(S, w, kinds) {
  if (w > 0 && w % 8 === 7) return `${kinds[(roll(S) * kinds.length) | 0]} 1 + syn 1, BOSS ${['botnet', 'smith', 'herd', 'dns'][((w / 8) | 0) % 4]}`;
  const pick = () => kinds[(roll(S) * Math.min(kinds.length, 2 + w)) | 0], a = pick(), b = pick(), c = pick(), form = roll(S);
  if (w < 1) return 'ping 1';
  return form < 0.3 ? `${a} 1` : form < 0.6 ? `${a} 1 + ${b} 1` : form < 0.8 ? `${a} 2, ${b} 1` : `${a} 1 + ${b} 1, ${c} 1`;
}
// What wave w is made of: [{ k, n }], for the preview, and a list of arrivals.
export function plan(S, L, w, text) {
  const steps = read(text), out = [], tally = {}, tw = S.twists, pts = points(L, w) * (tw.includes('crowd') ? 1.2 : 1) * (tw.includes('thick') ? 0.72 : 1);
  const total = steps.flat().reduce((n, g) => n + (g.n || 0), 0) || 1, lanes = lanesOf(L, w); let t = 0, turn = 0;
  for (const step of steps) {
    let long = 0;
    for (const g of step) {
      if (g.boss) { out.push({ t: t + 1, k: g.boss, r: lanes[0] }); tally[g.boss] = 1; long = Math.max(long, 3); continue; }
      const p = pts * g.n / total * (steps.flat().some(q => q.boss) ? 0.75 : 1), n = Math.max(1, Math.round(p / FOES[g.k].cost)), dur = Math.min(15, 3 + p * 0.8), gap = Math.min(3.2, dur / n);
      for (let i = 0; i < n; i++) out.push({ t: t + i * gap + roll(S) * gap * 0.3, k: g.k, r: lanes[(turn + i) % lanes.length] });
      tally[g.k] = (tally[g.k] || 0) + n; long = Math.max(long, gap * n); turn++;
    }
    t += long + 1.5;
  }
  const people = Math.round((4 + w * 0.5) * (L.users || 1) * (tw.includes('crowd') ? 2 : 1));
  for (let i = 0; i < people; i++) out.push({ t: (i + 0.5 + roll(S) * 0.4) * t / people, k: 'user', r: lanes[i % lanes.length] });
  tally.user = people;
  return { list: out.sort((a, b) => a.t - b.t), tally };
}
export const lanesOf = (L, w) => (L.flap ? [w % L.routes.length] : L.routes.map((_, i) => i));
export const commonKinds = BAD.filter(k => !FOES[k].boss);
