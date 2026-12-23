/** Crawls, hops and climbs outward from the floor with the real rules, to find what can be reached and what cannot be left.
 *  npx vitest run --config tools/reach/vitest.config.ts      (about a minute; prints a report) */
import { test } from 'vitest';
import { writeFileSync } from 'fs';
import { Game, NOTHING, newSave, type Input, type Player } from '../../src/sim/game';
import { NOTES } from '../../src/sim/extra';

const KEY = (x: number, y: number, z: number) => `${Math.floor(x / 3)},${Math.round(y / 1)},${Math.floor(z / 3)}`;
export function explore(step: number, tools: string[], miles: object, from: { x: number; y: number; z: number }): { g: Game; cells: Map<string, Player>; back: Map<string, Set<string>>; ticks: number } {
  const g = new Game({ ...newSave('cozy'), step, tools: tools as never, miles, flags: { gus: 1 } }); g.nodes.forEach((n) => { if (n.solid) g.w.remove(n.solid); }); g.nodes = []; g.loose = []; g.foes = []; if (!g.gus.body.off) { g.w.remove(g.gus.body); g.gus.body.off = true; }
  const move = (g as unknown as { alex(dt: number, i: Input): void }).alex.bind(g), cells = new Map<string, Player>(), back = new Map<string, Set<string>>(), Q: string[] = []; let ticks = 0;
  const add = (p: Player, f: string | null) => { const k = KEY(p.x, p.y, p.z); if (!cells.has(k)) { cells.set(k, { ...p, safe: { ...p.safe } }); Q.push(k); } if (f && f !== k) { if (!back.has(k)) back.set(k, new Set()); back.get(k)!.add(f); } };
  g.place(from); for (let i = 0; i < 60; i++) move(1 / 60, NOTHING); add(g.p, null);
  const run = (k: string, a: number, how: number) => {
    Object.assign(g.p, cells.get(k)!, { energy: 100, tired: false, inv: 0 }); g.p.safe = { ...cells.get(k)!.safe }; g.hint = null; const x = Math.sin(a), z = Math.cos(a);
    for (let i = 0; i < 480 && (how || i < 24 || !g.p.grounded); i++) { ticks++; const p = g.p; move(1 / 60, { ...NOTHING, x, z, scoot: how === 2, jump: how > 0 && (i === 0 || (i % 26 === 0 && !p.climb)), jumpHeld: how > 0 }); g.ev.length = 0; if (p.energy < 40) p.energy = 100; if (i > 6 && p.grounded && !p.climb && (how || i > 20)) { add(p, k); break; } if (p.on?.bounce && i > 30 && !p.climb && p.vy > 0) add(p, k); }
  };
  while (Q.length) { const k = Q.pop()!; const low = cells.get(k)!.y < 0.5; for (let d = 0; d < 8; d++) { run(k, (d * Math.PI) / 4, 0); if (!low || d % 2 === 0) run(k, (d * Math.PI) / 4, 1); if (!low) run(k, (d * Math.PI) / 4, 2); } if (ticks > 3e7) break; }
  return { g, cells, back, ticks };
}
test('reach', () => {
  const out: string[] = [], ALL = ['rattle', 'snips', 'scoop', 'flinger', 'maraca', 'lantern', 'booties', 'cape'];
  for (const [name, step, tools, miles] of [['story tools only', 24, ['rattle', 'flinger'], {}], ['cape and booties', 24, ALL, {}], ['everything', 24, ALL, { bottom: 1, knees: 3 }]] as const) {
    const t = Date.now(), { g, cells, back, ticks } = explore(step, [...tools], miles, { x: 58, y: 0, z: 60 }), P = [...cells.values()];
    out.push(`== ${name}: ${cells.size} places, ${ticks} steps, ${Math.round((Date.now() - t) / 1000)} s`);
    g.h.socks.forEach((q, i) => { let b = 1e9, w: Player | null = null; for (const p of P) { const d = Math.hypot(p.x - q.x, p.z - q.z) + Math.max(0, Math.abs(p.y - q.y) - 1.4) * 2; if (d < b) { b = d; w = p; } } if (b > 3.4) out.push(`sock ${i} at ${q.x},${q.y.toFixed(1)},${q.z}: nearest place is ${b.toFixed(1)} away (${w!.x.toFixed(0)},${w!.y.toFixed(1)},${w!.z.toFixed(0)})`); });
    NOTES.forEach((q, i) => { let b = 1e9; for (const p of P) b = Math.min(b, Math.hypot(p.x - q.x, p.z - q.z) + Math.max(0, Math.abs(p.y - q.y) - 1.4) * 2); if (b > 3.4) out.push(`note ${i} (${q.where}): nearest place is ${b.toFixed(1)} away`); });
    // What cannot get back to the start?
    const home = [...cells.keys()][0], ok = new Set([home]), q = [home]; while (q.length) for (const f of back.get(q.pop()!) ?? []) if (!ok.has(f)) { ok.add(f); q.push(f); }
    const lost = [...cells].filter(([k]) => !ok.has(k)); out.push(`no way home from ${lost.length}: ${lost.slice(0, 40).map(([k, p]) => `${k}@${p.x.toFixed(0)},${p.y.toFixed(1)},${p.z.toFixed(0)}`).join(' | ')}`);
    const tops = new Map<string, number>(); for (const p of P) if (p.y > 8) { const k = `${Math.floor(p.x / 20) * 20},${Math.floor(p.z / 20) * 20}`; tops.set(k, Math.max(tops.get(k) ?? 0, p.y)); } out.push(`high places: ${[...tops].map(([k, y]) => `${k}:${y.toFixed(0)}`).join('  ')}`);
  }
  writeFileSync('/tmp/reach.txt', out.join('\n'));
}, 600000);
