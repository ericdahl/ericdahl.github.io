// A small band made of sums: every note and noise is worked out here as plain numbers, so it can be tested without a sound card.
import { TUNES, score } from './tunes.js';
export const RATE = 24000;
const TAU = Math.PI * 2, { sin, exp, min, max, floor, PI } = Math;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 9; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff - 1;
const saw = p => { p -= floor(p); return 2 * p - 1; }, sq = (p, w = 0.5) => (p - floor(p) < w ? 1 : -1), tri = p => { p -= floor(p); return p < 0.5 ? 4 * p - 1 : 3 - 4 * p; };

// Each player: [attack, decay to rest level, rest level, release, wave(phase, time, frequency), loudness, brightness of the filter, how it closes]
const BAND = {
  flute: [0.04, 0.2, 0.8, 0.12, (p, t) => { const v = p + 0.012 * sin(TAU * 5.2 * t) * min(1, t * 3); return sin(TAU * v) + 0.22 * sin(TAU * 2 * v) + 0.06 * rnd(); }, 0.32, 1, 0],
  clar: [0.015, 0.12, 0.7, 0.06, p => sq(p) * 0.6 + tri(p) * 0.4, 0.22, 0.16, 0], reed: [0.01, 0.15, 0.65, 0.05, p => sq(p, 0.28) * 0.6 + saw(p) * 0.3, 0.24, 0.3, 0.4],
  bassoon: [0.02, 0.16, 0.6, 0.06, p => saw(p) * 0.5 + sq(p, 0.2) * 0.5, 0.26, 0.14, 0.3], brass: [0.03, 0.2, 0.75, 0.07, (p, t) => saw(p) * 0.6 + saw(p * 1.004 + 0.3) * 0.4 + 0 * t, 0.25, 0.2, -0.6],
  harpsi: [0.002, 0.5, 0, 0.05, p => saw(p) * 0.5 + sq(p * 2, 0.3) * 0.3, 0.27, 0.45, 0.8], marimba: [0.002, 0.34, 0, 0.05, (p, t) => sin(TAU * p) + 0.5 * exp(-t * 22) * sin(TAU * 4 * p) + 0.2 * exp(-t * 60) * sin(TAU * 9.2 * p), 0.42, 1, 0],
  steel: [0.003, 0.5, 0, 0.08, (p, t) => sin(TAU * p + 1.4 * exp(-t * 7) * sin(TAU * 2.01 * p)) + 0.3 * exp(-t * 9) * sin(TAU * 3 * p), 0.36, 1, 0], box: [0.002, 0.8, 0, 0.1, (p, t) => sin(TAU * p) + 0.5 * exp(-t * 6) * sin(TAU * 3.01 * p) + 0.22 * exp(-t * 14) * sin(TAU * 6.8 * p), 0.3, 1, 0],
  bell: [0.002, 1.1, 0, 0.1, (p, t) => sin(TAU * p + 2 * exp(-t * 3) * sin(TAU * 1.41 * p)), 0.12, 1, 0], pad: [0.25, 0.4, 0.8, 0.4, p => saw(p) * 0.4 + saw(p * 1.006) * 0.3 + saw(p * 0.994) * 0.3, 0.075, 0.09, 0],
  soft: [0.01, 0.4, 0.4, 0.08, p => sin(TAU * p) + 0.3 * tri(p), 0.34, 1, 0], tuba: [0.015, 0.2, 0.35, 0.05, p => tri(p) * 0.8 + sq(p) * 0.2, 0.36, 0.2, 0], pick: [0.004, 0.18, 0.5, 0.03, p => sq(p, 0.4) * 0.5 + tri(p) * 0.6, 0.3, 0.16, 0.5], stab: [0.004, 0.14, 0.1, 0.04, p => sq(p, 0.35) * 0.5 + tri(p) * 0.5, 0.1, 0.22, 0.5],
};
/** Add one note to a stretch of sound. at and len in seconds. */
export function note(out, who, m, at, len, vol = 1) {
  const [a, d, s, r, wave, loud, bright, shut] = BAND[who], f = hz(m), n0 = max(0, floor(at * RATE)), n1 = min(out.length, floor((at + len + r + (s ? 0 : d * 0.6)) * RATE)), full = s ? len : max(len, d * 1.2); let lp = 0, lp2 = 0;
  for (let i = n0; i < n1; i++) { const t = (i - n0) / RATE, e = (t < a ? t / a : s + (1 - s) * exp(-(t - a) / d * 3)) * (t > full ? max(0, 1 - (t - full) / r) : 1); let v = wave(f * t, t, f); if (bright < 1) { const k = min(0.9, bright * (shut > 0 ? 1 - shut * min(1, t * 5) : 1 - shut * exp(-t * 9)) + f / RATE * 1.5); lp += (v - lp) * k; lp2 += (lp - lp2) * k; v = lp2; } out[i] += v * e * loud * vol; }
}
function drum(out, k, at, vol = 1) {
  const n0 = floor(at * RATE), len = { k: 0.16, s: 0.16, h: 0.04, o: 0.16, c: 0.05, b: 0.1, x: 0.03 }[k], n1 = min(out.length, n0 + floor(len * RATE)); let lp = 0;
  for (let i = n0; i < n1; i++) { const t = (i - n0) / RATE, q = rnd(); let v = 0; if (k === 'k') v = sin(TAU * (48 * t + 5.5 * (1 - exp(-t * 34)))) * exp(-t * 19) * 0.62; else if (k === 's') v = (q * 0.3 + sin(TAU * 190 * t) * 0.22) * exp(-t * 24); else if (k === 'h') { v = (q - lp) * 0.13 * exp(-t * 90); lp = q; } else if (k === 'o') { v = (q - lp) * 0.1 * exp(-t * 22); lp = q; } else if (k === 'c') v = sin(TAU * 900 * t) * exp(-t * 90) * 0.24; else if (k === 'b') { lp += (q - lp) * 0.35; v = lp * 0.22 * exp(-t * 26); } else v = q * 0.2 * exp(-t * 130); out[i] += v * vol; }
}
const DRUMS = { light: 'k.h.s.h.', rock: 'khhhshhk|khkhshhh', march: 'k.ssk.s.', shake: 'k.hks.hh', brush3: 'k.b.b.', tick3: 'c...x.', snip: 'x..x....' };
const beatOf = t => 60 / t.bpm / 2;
const scores = new Map(); const barsOf = n => { let s = scores.get(n); if (!s) { s = score(TUNES[n]); scores.set(n, s); } return s; };
export const length = name => barsOf(name).length;
export const barTime = name => TUNES[name].beat * beatOf(TUNES[name]);
/** One bar of a tune, with room after it for notes to die away. round: which time through, for variety. */
export function bar(name, i, round = 0) {
  const t = TUNES[name], B = barsOf(name), q = B[i % B.length], st = beatOf(t), len = t.beat * st, out = new Float32Array(floor((len + 1.1) * RATE)), [r, third] = q.ch, sw = s => s * st + (s & 1 ? (t.swing ?? 0) * st : 0), low = 36 + (r > 7 ? r - 12 : r), mid = 55 + ((r + 5) % 12), tones = [mid, mid + third, mid + 7];
  for (const [s, n, m] of q.notes) { note(out, t.lead, m, sw(s), n * st * 0.94, 1); if (t.two || (round % 2 === 1 && i >= 8)) { const pc = ((m - r) % 12 + 12) % 12, down = pc === 0 ? 12 - 7 : pc === third ? third : pc === 7 ? 7 - third : 12; note(out, t.two ? 'clar' : 'marimba', m - down, sw(s), n * st * 0.9, t.two ? 0.5 : 0.35); } }
  const N = t.beat, b = (s, m, l = 1.6, v = 1) => note(out, t.bass, m, sw(s), l * st * 0.9, v), c = (s, l = 0.9, v = 1, w = 'stab') => { for (const m of tones) note(out, w, m, sw(s), l * st, v); };
  if (t.back === 'waltz') { b(0, low + 12, 2); c(2, 1.2, 0.8, 'stab'); c(4, 1.2, 0.8, 'stab'); } else if (t.back === 'oom') { b(0, low + 12); b(4, low + 7); c(2); c(6); } else if (t.back === 'off') { b(0, low + 12, 2.6); b(3, low + 12, 1); b(4, low + 7, 2); b(6, low + 12, 1); c(1, 0.6); c(3, 0.6); c(6, 0.6); c(7, 0.6); } else if (t.back === 'drive') { for (let s = 0; s < N; s++) b(s, low + (s === 3 || s === 6 ? 12 : s === 7 ? 7 : 0) + 12 - 12 * (low > 40 ? 1 : 0), 0.85, 0.85); c(0, 1.2, 0.9); c(3, 1, 0.9); c(6, 1, 0.8); } else { b(0, low + 12, N * 0.8, 0.8); if (i % 2 === 0) c(0, 2, 0.5, 'box'); }
  if (t.pad) for (const m of tones) note(out, 'pad', m, 0, len * 0.92, 1); if (t.bells && i % 2 === 1) note(out, 'bell', tones[(i >> 1) % 3] + 24, (N - 2) * st, st, 1);
  if (t.drum) { const p = DRUMS[t.drum].split('|'), l = p[i % p.length]; [...l].forEach((k, s) => { if (k !== '.') drum(out, k, sw(s), s === 0 ? 1 : 0.85); }); if (t.drum === 'rock' && i % 8 === 7) { drum(out, 's', sw(6.5), 0.6); drum(out, 's', sw(7.5), 0.8); } }
  for (let k = 0; k < out.length; k++) { const v = out[k] * 0.62; out[k] = v / (1 + Math.abs(v) * 0.35); } return out;
}

// ---------------------------------------------------------------- noises
const buf = s => new Float32Array(floor(s * RATE)), run = (o, fn) => { for (let i = 0; i < o.length; i++) o[i] += fn(i / RATE, i); return o; };
const slide = (len, f0, f1, wave, vol, d = 8) => { const o = buf(len); let p = 0; return run(o, t => { p += (f0 + (f1 - f0) * t / len) / RATE; return wave(p) * vol * exp(-t * d) * min(1, t * 200) * min(1, (len - t) * 60); }); };
const hiss = (len, vol, d, k0, k1 = k0) => { let lp = 0; const o = buf(len); return run(o, t => { lp += (rnd() - lp) * (k0 + (k1 - k0) * t / len); return lp * vol * exp(-t * d) * min(1, t * 150) * min(1, (len - t) * 60); }); };
const plus = (...l) => { const o = buf(max(...l.map(q => (q[1] ?? 0) + q[0].length / RATE))); for (const [q, at = 0] of l) { const n = floor(at * RATE); for (let i = 0; i < q.length; i++) o[i + n] += q[i]; } return o; };
const seq = (who, st, vol, notes, len = 0.2) => { const o = buf(st * notes.length + len + 0.6); notes.forEach((m, i) => { for (const q of [m].flat()) if (q) note(o, who, q, i * st, len, vol); }); return o; };
const thud = (f = 90, v = 0.8, d = 16) => run(buf(0.3), t => sin(TAU * (f * t + 3 * (1 - exp(-t * 40)))) * exp(-t * d) * v);
export const SFX = {
  ok: () => seq('marimba', 0.05, 0.7, [79, 84], 0.08), move: () => seq('marimba', 0.05, 0.4, [76], 0.05), back: () => seq('marimba', 0.05, 0.5, [79, 74], 0.06), no: () => seq('reed', 0.09, 0.6, [52, 51], 0.08), open: () => plus([hiss(0.14, 0.7, 14, 0.3, 0.8)], [seq('marimba', 0.04, 0.4, [72, 79], 0.06), 0.03]), pop: () => slide(0.08, 420, 700, p => sin(TAU * p), 0.3, 24), page: () => hiss(0.24, 0.9, 9, 0.2, 0.9),
  step: () => plus([thud(120, 0.16, 50)], [hiss(0.04, 0.12, 60, 0.4)]), jump: () => slide(0.16, 280, 620, p => tri(p), 0.3, 8), land: () => thud(110, 0.4, 32), boing: () => run(buf(0.42), t => sin(TAU * (240 * t + 260 * t * t + 6 * sin(TAU * 13 * t) / 13)) * 0.42 * exp(-t * 6)), splash: () => plus([hiss(0.5, 1.3, 7, 0.5, 0.15)], [thud(80, 0.5, 14)]), fall: () => slide(0.6, 900, 120, p => sin(TAU * p), 0.25, 2),
  swing: () => hiss(0.14, 0.8, 12, 0.15, 0.6), stamp: () => plus([thud(85, 1.0, 20)], [hiss(0.06, 0.9, 50, 0.5)]), crack: () => plus([hiss(0.18, 1.3, 20, 0.7)], [thud(140, 0.7, 24)], [hiss(0.1, 0.8, 30, 0.9), 0.06]), penny: () => seq('box', 0.055, 0.8, [88, 95], 0.1), box: () => plus([thud(160, 0.5, 26)], [seq('box', 0.05, 0.5, [76, 81, 88], 0.12), 0.08]), item: () => seq('box', 0.08, 0.8, [72, 76, 79, 84], 0.2), tab: () => plus([hiss(0.2, 0.8, 8, 0.6, 0.2)], [thud(200, 0.5, 26), 0.14]), fold: () => plus([hiss(0.1, 1, 12, 0.7)], [hiss(0.1, 1, 12, 0.5), 0.09], [hiss(0.12, 1, 12, 0.35), 0.18], [thud(100, 0.6), 0.24]), door: () => plus([thud(130, 0.5, 26)], [hiss(0.2, 0.3, 10, 0.2)]), bell: () => seq('bell', 0.18, 3, [84, 84], 0.5),
  spot: () => seq('reed', 0.05, 0.7, [76, 83], 0.08), foe: () => seq('bassoon', 0.06, 0.5, [50, 53], 0.07), throw: () => hiss(0.16, 0.7, 10, 0.5, 0.1), whoosh: () => hiss(0.4, 0.9, 5, 0.08, 0.5), hit: () => plus([thud(150, 0.7, 24)], [hiss(0.08, 0.8, 34, 0.6)]), hit2: () => plus([thud(110, 1, 15)], [hiss(0.16, 1.1, 20, 0.8)], [seq('box', 0.03, 0.4, [91, 96], 0.1)]), hurt: () => slide(0.2, 330, 150, p => sq(p, 0.3), 0.18, 9), refuse: () => plus([seq('box', 0.04, 0.7, [84, 91], 0.2)], [thud(220, 0.5, 30)]), perfect: () => seq('box', 0.045, 0.7, [79, 86, 91], 0.2), down: () => slide(0.42, 420, 70, p => tri(p), 0.4, 5), till: () => plus([seq('bell', 0.05, 3, [88, 93], 0.3)], [hiss(0.08, 0.6, 30, 0.8), 0.02]),
  heal: () => seq('flute', 0.07, 0.7, [72, 76, 79, 84], 0.12), raise: () => seq('flute', 0.08, 0.7, [60, 67, 72, 76, 79, 84], 0.14), chime: () => seq('bell', 0.05, 2.6, [86], 0.4), shush: () => hiss(0.5, 0.8, 3, 0.75), turn: () => seq('marimba', 0.05, 0.4, [67, 74], 0.06), guard: () => plus([thud(180, 0.5, 22)], [seq('brass', 0.05, 0.4, [55], 0.12)]), run: () => plus(...[0, 1, 2, 3, 4].map(i => [thud(130, 0.35, 34), i * 0.08])), cast: () => seq('box', 0.045, 0.5, [67, 71, 74, 79, 83], 0.12), gulp: () => slide(0.2, 200, 520, p => sin(TAU * p), 0.4, 6), fire: () => hiss(0.5, 1.3, 5, 0.12, 0.4), beam: () => plus([slide(0.5, 1300, 900, p => saw(p), 0.14, 3)], [seq('pad', 0.1, 4, [[76, 83]], 0.4)]), horn: () => { const o = buf(0.9); note(o, 'brass', 43, 0, 0.7, 1.6); note(o, 'brass', 50, 0, 0.7, 1); return o; }, tap: () => seq('marimba', 0.04, 0.5, [84], 0.04), rise: () => slide(0.4, 180, 420, p => sin(TAU * p), 0.35, 2), puff: () => hiss(0.45, 1, 5, 0.6, 0.1), scratch: () => plus([hiss(0.1, 1, 10, 0.8)], [hiss(0.14, 1, 9, 0.6), 0.12]), snip: () => plus([hiss(0.05, 1, 30, 0.95)], [slide(0.08, 2400, 3000, p => sin(TAU * p), 0.16, 20)], [hiss(0.05, 1, 30, 0.95), 0.12]), rumble: () => { let lp = 0; return run(buf(0.8), t => { lp += (rnd() - lp) * 0.03; return lp * 4 * exp(-t * 3); }); },
  late: () => seq('marimba', 0.05, 0.4, [60], 0.06),
};
/** The little chime that says how a press went; it climbs with a streak. */
export const tick = (q, streak) => q === 0 ? SFX.late() : seq('box', 0.03, q === 2 ? 0.9 : 0.55, q === 2 ? [79 + min(12, streak * 2), 86 + min(12, streak * 2)] : [74], 0.12);
export const JINGLE = {
  win: () => plus([seq('brass', 0.13, 1, [67, 67, 67, 72, 0, 70, 72, 0], 0.16)], [seq('tuba', 0.13, 1, [48, 0, 0, 53, 0, 46, 48, 0], 0.24)], [seq('box', 0.13, 0.7, [0, 0, 0, 76, 79, 82, 84], 0.3)]), lose: () => plus([seq('clar', 0.34, 1, [67, 66, 65, 62], 0.3)], [seq('tuba', 0.34, 1, [48, 47, 46, 43], 0.3)]), join: () => plus([seq('flute', 0.12, 1, [72, 76, 79, 77, 81, 84], 0.2)], [seq('tuba', 0.36, 1, [48, 53], 0.3)]), final: () => plus([seq('brass', 0.08, 1.1, [60, 64, 67, 72, 76], 0.24)], [hiss(0.6, 0.6, 3, 0.05, 0.6)]), level: () => plus([seq('box', 0.09, 1, [72, 79, 76, 84, 79, 88], 0.3)], [seq('pad', 0.5, 4, [[60, 64, 67]], 0.6)]), book: () => plus([seq('brass', 0.16, 1, [65, 69, 72, 77, 0, 74, 77], 0.3)], [seq('tuba', 0.32, 1.1, [53, 58, 60, 53], 0.3)], [seq('bell', 0.16, 2, [0, 0, 0, 89, 93, 96], 0.5)]),
};
const VOICE = { wren: [330, 'tri'], nibs: [620, 'sine'], crumb: [165, 'saw'], marrow: [140, 'sq'], tilda: [205, 'tri'], colophon: [270, 'sq'], abridger: [185, 'saw'], vellum: [230, 'tri'], kraken: [150, 'sine'], volume: [90, 'saw'], redpen: [410, 'sq'], terms: [120, 'sq'], souffle: [130, 'saw'], dragon: [170, 'tri'] };
export function blip(who) { const [f, w] = VOICE[who] ?? [220 + (who.length * 37 % 160), 'tri'], k = 1 + rnd() * 0.09, W = { tri, sine: p => sin(TAU * p), saw: p => saw(p) * 0.6, sq: p => sq(p, 0.4) * 0.5 }[w]; return slide(0.05, f * k, f * k * 0.92, W, 0.2, 14); }
void PI;
