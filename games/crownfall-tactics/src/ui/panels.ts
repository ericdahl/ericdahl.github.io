import { ability } from '../data/abilities';
import { ITEMS } from '../data/items';
import { JOBS, PASSIVES } from '../data/jobs';
import { STATUS } from '../data/statuses';
import { alive, chargeOf, maOf, mpCost, paOf, rangeOf, speedOf, weaponOf, type Outcome } from '../sim/battle';
import type { Ability, Unit } from '../sim/types';
import { INK, type Gui, type Rect } from './gui';
import { icon, iconOf, statusChip } from './icons';
import { portrait } from './portraits';

export const TEAM: Record<number, { edge: string; bar: string }> = { 0: { edge: '#7fd0ff', bar: '#5fb4ee' }, 1: { edge: '#ff8a7a', bar: '#e0604f' }, 2: { edge: '#9af0b0', bar: '#6fd08c' }, 3: { edge: '#ffc46a', bar: '#e8a040' } };
const DPR = 2;

export function face(ui: Gui, u: Pick<Unit, 'look' | 'job'>, r: Rect, edge?: string, dim = 0, mood: Parameters<typeof portrait>[2] = 'calm'): void {
  const g = ui.g, p = portrait(u.look, u.job, mood, Math.ceil((r.w * DPR * Math.max(1, ui.s)) / 40) * 40);
  g.save();
  ui.round(r, 3); g.clip();
  // Crop to the shape asked for, from the top
  const ar = r.h / r.w, sw = p.width, sh = Math.min(p.height, sw * ar);
  g.drawImage(p, 0, 0, sw, sh, r.x, r.y, r.w, r.h);
  if (dim) { g.fillStyle = `rgba(14,12,26,${dim})`; g.fillRect(r.x, r.y, r.w, r.h); }
  g.restore();
  g.lineWidth = 2; g.strokeStyle = edge ?? INK.line; ui.round(r, 3); g.stroke();
}

/** Name, health and state, for the corner of the battle screen. */
export function unitCard(ui: Gui, u: Unit, r: Rect, o: { flip?: boolean; after?: number; id: string }): void {
  const c = TEAM[u.team];
  ui.panel(o.id, r);
  const pw = 66, ph = r.h - 22;
  const px = o.flip ? r.x + r.w - pw - 11 : r.x + 11, x = o.flip ? r.x + 16 : px + pw + 11, w = r.w - pw - 38;
  face(ui, u, { x: px, y: r.y + 11, w: pw, h: ph }, c.edge, u.down !== undefined ? 0.5 : 0);
  ui.text(u.name, x, r.y + 28, { size: 18, weight: 800, color: '#fff3d8', max: w });
  ui.text(`Level ${u.level} ${u.look.body === 'human' || u.job === 'keeper' ? JOBS[u.job].name : u.boss ? 'Leader' : 'Beast'}`, x, r.y + 44, { size: 13.5, color: INK.dim, max: w });
  const bar = (y: number, label: string, v: number, m: number, col: string, ghost = 0) => {
    ui.text(label, x, y + 8, { size: 12, weight: 700, color: INK.dim });
    const n = `${v}/${m}`; ui.text(n, x + w, y + 8, { size: 13.5, weight: 700, align: 'right' });
    ui.bar(x + 21, y + 1.5, w - 80, 7.5, m ? v / m : 0, col, '#0b0d16', ghost);
  };
  bar(r.y + 52, 'HP', o.after !== undefined ? Math.max(0, o.after) : u.hp, u.base.hp, c.bar, o.after !== undefined ? u.hp / u.base.hp : 0);
  bar(r.y + 68, 'MP', u.mp, u.base.mp, '#8f8af0');
  ui.text('CT', x, r.y + 92, { size: 12, weight: 700, color: INK.dim });
  ui.bar(x + 21, r.y + 86, 62, 5, Math.min(1, u.ct / 100), INK.gold);
  if (r.h >= 116) {
    if (u.st.length) { let sx = x + 6; for (const s of u.st.slice(0, 7)) { statusChip(ui.g, s.id, sx, r.y + r.h - 17, 7.4, s.left); sx += 20; } } else ui.text(`Nerve ${u.nerve}   Kindle ${u.kindle}`, x, r.y + r.h - 12, { size: 13, color: INK.dim });
  } else { let sx = x + 96; for (const s of u.st.slice(0, 4)) { statusChip(ui.g, s.id, sx, r.y + 88, 6.4); sx += 15; } }
}

export function rangeText(a: Ability, u?: Unit): string {
  const [lo, hi] = u ? rangeOf(u, a) : a.range === 'weapon' ? [0, 0] : a.range;
  if (a.area?.shape === 'allies') return 'All allies';
  if (a.area?.shape === 'foes') return 'All foes';
  if (a.range === 'weapon' && !u) return 'Weapon reach';
  if (hi === 0) return a.area ? 'Around you' : 'Self';
  return lo > 1 ? `Reach ${lo} to ${hi}` : `Reach ${hi}`;
}
export function abilityFoot(a: Ability, u?: Unit): string {
  const p = [rangeText(a, u)];
  if (a.mp) p.push(`${u ? mpCost(u, a) : a.mp} MP`);
  if (a.charge) p.push(a.song ? 'Repeats' : `Charge ${u ? chargeOf(u, a) : a.charge}`);
  else p.push('Instant');
  if (a.area && !['allies', 'foes'].includes(a.area.shape)) p.push(a.spare ? 'Area, spares friends' : a.who === 'foe' ? 'Area, hits anyone' : 'Area');
  return p.join('  ·  ');
}

/** What the thing being aimed would do. */
export function forecast(ui: Gui, a: Ability, u: Unit, os: Outcome[], main: Outcome | undefined, r: Rect, timing: string, warn: string): void {
  ui.panel('forecast', r);
  const x = r.x + 16, w = r.w - 32;
  ui.text(a.name, x, r.y + 28, { size: 20, font: 'title', color: INK.gold, max: w - 70 });
  ui.text(rangeText(a, u), r.x + r.w - 16, r.y + 27, { size: 12.5, align: 'right', color: INK.dim });
  let y = r.y + 50;
  if (main) {
    const foe = main.dmg > 0 || main.heal === 0;
    const big = main.raise ? `Raise to ${Math.round((main.u.base.hp * main.raise) / 100)} HP` : main.dmg ? `${main.dmg} damage` : main.heal ? `Heals ${Math.min(main.heal, main.u.base.hp - main.u.hp)}` : main.mp ? `${main.mp > 0 ? '+' : ''}${main.mp} MP` : '';
    if (big) ui.text(big + (main.times > 1 ? ` (${main.times} blows)` : ''), x, y, { size: 18, weight: 800, color: foe ? '#ffd0c0' : '#c8f5c0', max: w - 74 });
    const hc = main.hit >= 85 ? INK.good : main.hit >= 55 ? INK.gold : INK.bad;
    ui.text(`${main.hit}%`, r.x + r.w - 16, y, { size: 20, weight: 800, align: 'right', color: hc });
    y += 19;
    const bits: string[] = [];
    if (main.ko) bits.push('Fells the target');
    if (main.special && a.eff.some((e) => e.t === 'kill')) bits.push(`${main.special}% outright kill`);
    for (const s of main.st) bits.push(`${STATUS[s.id].name} ${s.chance}%`);
    for (const e of a.eff) if (e.t === 'stat') bits.push(`${{ pa: 'Attack', ma: 'Magic', sp: 'Speed', nerve: 'Nerve', kindle: 'Kindle' }[e.s]} ${e.amt > 0 ? '+' : ''}${e.amt}`); else if (e.t === 'ct') bits.push(`Clock ${e.amt > 0 ? '+' : ''}${e.amt}`); else if (e.t === 'push') bits.push(`Pushes ${e.n}`);
    bits.push(...main.notes);
    for (const l of ui.wrap([...new Set(bits)].join('  ·  '), w, 13.5).slice(0, 3)) { ui.text(l, x, y, { size: 13.5, color: INK.text }); y += 16; }
    if (main.react) { ui.text(`May answer: ${main.react.name}, ${main.react.chance}%`, x, y, { size: 13.5, color: '#ffc49a' }); y += 16; }
  } else { for (const l of ui.wrap(a.desc, w, 14.5).slice(0, 3)) { ui.text(l, x, y, { size: 14.5, color: INK.dim }); y += 17; } }
  if (os.length > 1) { ui.text(`${os.length} caught in it`, x, y, { size: 13.5, color: INK.dim }); y += 16; }
  if (timing) { for (const l of ui.wrap(timing, w, 13.5).slice(0, 2)) { ui.text(l, x, y, { size: 13.5, color: '#bfd8ff' }); y += 16; } }
  if (warn) ui.text(warn, x, y, { size: 13.5, weight: 700, color: INK.bad, max: w });
}

/** The full sheet for one unit in a battle. */
export function sheet(ui: Gui, u: Unit, r: Rect): void {
  ui.panel('sheet', r, { alpha: 0.98 });
  const x = r.x + 20;
  face(ui, u, { x, y: r.y + 20, w: 92, h: 110 }, TEAM[u.team].edge);
  ui.text(u.name, x + 108, r.y + 42, { size: 24, font: 'title', color: INK.gold, max: r.w - 150 });
  ui.text(`Level ${u.level} ${JOBS[u.job]?.name ?? ''}${u.second ? `, with ${JOBS[u.second].set}` : ''}`, x + 108, r.y + 61, { size: 14.5, color: INK.dim, max: r.w - 150 });
  const w = weaponOf(u);
  const st: [string, string][] = [['HP', `${u.hp}/${u.base.hp}`], ['MP', `${u.mp}/${u.base.mp}`], ['Attack', paOf(u).toFixed(0)], ['Magic', maOf(u).toFixed(0)], ['Speed', speedOf(u).toFixed(0)], ['Move', String(u.base.mv)], ['Jump', String(u.base.jump)], ['Evade', `${Math.round(100 * (1 - (1 - u.base.ev / 100) * (1 - u.base.shield / 100) * (1 - u.base.cloak / 100)))}%`], ['Nerve', String(u.nerve)], ['Kindle', String(u.kindle)]];
  st.forEach(([k, v], i) => { const cx = x + 108 + (i % 3) * ((r.w - 150) / 3), cy = r.y + 82 + Math.floor(i / 3) * 17; ui.text(k, cx, cy, { size: 13, color: INK.dim }); ui.text(v, cx + 44, cy, { size: 14, weight: 700 }); });
  let y = r.y + 156;
  ui.rule(r.x + 16, y - 12, r.w - 32);
  const half = (r.w - 48) / 2;
  let ly = y + 6;
  ui.text('Wearing', x, ly, { size: 13, color: INK.gold, weight: 700 }); ly += 18;
  const eq = (Object.values(u.eq) as string[]).map((i) => ITEMS[i]).filter(Boolean);
  if (!eq.length) { ui.text(u.look.body === 'human' ? 'Nothing' : 'Tooth and claw', x, ly, { size: 14.5, color: INK.dim }); ly += 18; }
  for (const i of eq) { icon(ui.g, iconOf(i), x + 8, ly - 5, 8); ui.text(i.name, x + 22, ly, { size: 14.5, max: half - 26 }); ly += 19; }
  if (!w && u.look.body === 'human') { ui.text('Fights bare-handed', x, ly, { size: 13.5, color: INK.dim }); ly += 18; }
  const ps = u.passives.filter((p) => PASSIVES[p]);
  if (ps.length) { ly += 6; ui.text('Habits', x, ly, { size: 13, color: INK.gold, weight: 700 }); ly += 18; for (const p of ps) { ui.text(PASSIVES[p].name, x, ly, { size: 14.5, max: half - 8 }); ly += 18; } }
  if (u.weak?.length) { ly += 4; ui.text(`Weak to ${u.weak.join(', ')}`, x, ly, { size: 14, color: INK.good, max: half }); ly += 18; }
  if (u.strong?.length) ui.text(`Resists ${u.strong.join(', ')}`, x, ly, { size: 14, color: INK.bad, max: half });
  y += 6;
  const rx = x + half + 12;
  ui.text('Knows', rx, y, { size: 13, color: INK.gold, weight: 700 }); y += 18;
  const all = [...u.skills, ...(u.secondSkills ?? [])];
  for (const s of all.slice(0, Math.floor((r.y + r.h - y - 40) / 18))) { ui.text(ability(s).name, rx, y, { size: 14.5, max: half - 10 }); y += 18; }
  if (!all.length) { ui.text('Nothing but hitting', rx, y, { size: 14.5, color: INK.dim }); y += 18; }
  if (u.st.length && alive(u)) {
    let sy = Math.max(y, r.y + r.h - 24 - u.st.length * 18);
    for (const s of u.st) { statusChip(ui.g, s.id, rx + 8, sy - 5, 7.4, s.left); ui.text(STATUS[s.id].desc, rx + 24, sy, { size: 12.5, color: INK.dim, max: half - 26 }); sy += 18; }
  }
}
