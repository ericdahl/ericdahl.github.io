// Pictures of every screen at a few sizes: node tools/look.js <folder> [saves folder]
import fs from 'node:fs';
import { game, step, tap, shot } from './driver.js';
import { Battle } from '../src/game/battle.js';
import { Menu, Shop, Levels, Settings } from '../src/game/menu.js';
import { Shelving } from '../src/game/shelving.js';
const dir = process.argv[2] ?? '/tmp/look', saves = process.argv[3] ?? '/tmp/loS', only = process.argv[4]; fs.mkdirSync(dir, { recursive: true });
const SIZES = { wide: [480, 270], long: [507, 234], tall: [293, 633], small: [270, 405], low: [400, 222] }, late = fs.readFileSync(`${saves}/after.json`, 'utf8');
for (const [name, [w, h]] of Object.entries(SIZES)) {
  if (only && only !== name) continue; const touch = name !== 'wide', g = game(w, h, { 'long-overdue:0': late, 'long-overdue:1': late }), snap = n => { shot(g, `${dir}/${name}-${n}.png`, 1); }, keys = (...k) => k.forEach(q => { tap(g, q); step(g, 6); });
  g.input.touch = touch; step(g, 90); snap('00-title'); g.load(0); step(g, 90); snap('01-field');
  g.menu(); step(g, 20); for (let i = 0; i < 7; i++) { snap(`02-tab${i}`); keys('down'); snap(`02-tab${i}-in`); if (i === 1) { keys('a'); snap('02-tab1-pick'); keys('back'); } if (i === 6) { keys('back'); } else keys('back', 'right'); if (g.over?.set) keys('back'); }
  g.over = new Shop(g, ['tea', 'inkwell', 'blotter', 'salts', 'builders', 'limerick']); step(g, 5); snap('03-shop');
  g.over = new Shelving(g); step(g, 100); snap('04-shelving');
  g.over = null; g.map('margin'); step(g, 30); snap('05-map');
  g.load(0); g.battle = new Battle(g, ['dragon'], { boss: 'dragon', arena: 'castle' }); for (let i = 0; i < 1500 && !g.battle.menu; i++) { step(g); if (g.battle.talk && i % 20 === 0) tap(g, 'a'); if (i === 200) snap('06-battle-talk'); } step(g, 20); snap('07-battle-menu'); keys('down', 'a'); step(g, 10); snap('08-battle-skills'); keys('back', 'up', 'a'); step(g, 10); snap('09-battle-target'); keys('a'); step(g, 40); snap('10-battle-cue'); step(g, 25); snap('11-battle-hit');
  const lv = new Levels(g, g.s.lv - 1); g.over = lv; step(g, 30); snap('12-level');
  g.battle = null; g.over = new Settings(g); step(g, 5); snap('13-settings');
}
