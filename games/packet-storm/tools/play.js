// node tools/play.js [skill ...]   plays every level, prints uptime, stars and minutes
import { shift, perksFor } from './bot.js';
import * as sim from '../src/sim/sim.js';
import { LEVELS } from '../src/data/levels.js';
const skills = process.argv.slice(2).map(Number); if (!skills.length) skills.push(0.2, 0.5, 0.8, 1); const kind = process.env.SHIFT || 'normal', N = +(process.env.N || 5), only = process.env.ONLY ? process.env.ONLY.split(',') : null;
console.log('level'.padEnd(20), skills.map(s => `skill ${s}`.padEnd(26)).join(''));
LEVELS.forEach((L, level) => { let row = `${level + 1} ${L.name}`.padEnd(20);
  for (const skill of skills) { let up = 0, st = 0, t = 0, won = 0, wv = 0; const each = process.env.STARS !== undefined ? +process.env.STARS : 1 + skill * 1.6; for (let seed = 1; seed <= N; seed++) { const S = shift({ level, skill, shift: kind, seed, only, perks: perksFor(level * each), naive: !!process.env.NAIVE }); up += S.up; st += sim.starsOf(S); t += S.t; won += S.phase === 'won'; wv += S.wave + 1; } row += `${won}/${N} up${(up / N).toFixed(0).padStart(3)} *${(st / N).toFixed(1)} w${(wv / N).toFixed(1)} ${(t / N / 60).toFixed(1)}m  `.padEnd(26); }
  console.log(row); });
