// From a kept state, how often is a battle won? node bout.mjs save:group ... (SKILL=1.1 is a so-so button presser)
import { load } from './env.mjs'; import { readFileSync } from 'node:fs';
const F = await load('src/game/fight.ts'), r = await load('src/game/rules.ts'), N = 120;
for (const a of process.argv.slice(2)) { const [sv, g] = a.split(':'), s = JSON.parse(readFileSync((process.env.SHOTS ?? new URL('out', import.meta.url).pathname) + `/save-${sv}.json`, 'utf8')), out = [];
  for (const diff of [0, 1, 2]) for (const skill of [1, 1.18]) { let w = 0, n = 0; for (let i = 0; i < N; i++) { const q = F.simulate(s.party.map((id) => ({ id, hp: 9999, br: 9999, worn: s.heroes[id].worn })), r.GROUPS[g], s.lv, diff, i * 31 + 7, s.items, skill); if (q.f.over === 'won') w++; n += q.n; } out.push(`${r.DIFFS[diff].id}/${skill} ${Math.round(w / N * 100)}% ${Math.round(n / N)}t`); }
  console.log(a, 'lv' + s.lv, s.party.map((id) => `${s.heroes[id].worn.tool.slice(-2)}/${s.heroes[id].worn.coat.slice(-1)}`).join(' '), '|', out.join(' | ')); }
