// Plays the whole story through the real screens, with the AI holding the reins and a thumb on the scale.
// FROM=6 TO=9 node full.mjs
import { at } from './visit.mjs';
const from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? 18), pics = process.env.PICS !== '0';
const D = await at(from), { app, G } = D;
const kind = () => app.screen?.constructor.name ?? '';
let shotNo = 0, won = from, lines = 0, t0 = Date.now(), lastScreen = null, fightNo = 0, said = 0;
const seen = new Set(); let idle = 0, lastIdle = null;
const buff = Number(process.env.BUFF ?? 2.2);
for (let guard = 0; guard < 9000 && won < to; guard++) {
  const s = app.screen;
  if (s !== lastScreen) { lastScreen = s; said = 0; }
  if (s.talk?.line) {
    const l = s.talk.line; said++;
    if (pics && (said === 4 || said === 11)) { await D.step(0.9, 0.1); D.shot(`f${String(won + 1).padStart(2, '0')}-${String(++shotNo).padStart(3, '0')}-talk`); }
    s.talk.shown = 9999; await D.step(0.05, 0.05); await D.click(D.W / 2, 200); lines++; void l; continue;
  }
  if (s.talk?.opts) { await D.step(0.5, 0.1); D.shot('f-choice'); await D.key('ArrowDown'); await D.key(process.env.PICK ?? 'Enter'); await D.step(0.3, 0.1); continue; }
  if (s.mode === 'deploy') { await D.step(0.4, 0.1); await D.press('Begin'); fightNo++; s.shots = 0; for (const u of s.b.units) if (u.team === 0) { u.ai = 'steady'; u.base.hp = Math.round(u.base.hp * buff); u.hp = u.base.hp; u.base.pa *= buff * 0.7; u.base.ma *= buff * 0.7; } app.rush = 4; continue; }
  if (s.b) {
    for (const u of s.b.units) if (u.team === 0 && u.ai === 'player') u.ai = 'steady';
    await D.step(0.4, 0.1);
    if (pics && s.b.tick > 14 && s.shots < 1) { s.shots++; await D.step(0.4, 0.04); D.shot(`f${String(won + 1).padStart(2, '0')}-${String(++shotNo).padStart(3, '0')}-fight`); }
    if (s.b.tick > 12 * 40) throw new Error(`Battle ${won + 1} drags on`);
    continue;
  }
  if (D.find('Contract met')) { await D.step(2.4, 0.1); D.shot(`f${String(won + 1).padStart(2, '0')}-${String(++shotNo).padStart(3, '0')}-pay`); await D.key('Enter'); console.log(`${won + 1} won in ${s.r?.title}, lines so far ${lines}, ${Math.round((Date.now() - t0) / 1000)} s`); await D.step(0.6, 0.1); won = D.save().won; if (won >= 18) to_end = true; continue; }
  if (D.find('The company breaks')) { console.log(`${won + 1} lost, again`); await D.step(0.8, 0.1); await D.press('Fight it again'); await D.step(0.6, 0.1); continue; }
  if (D.find('March')) { await D.step(0.5, 0.1); if (!seen.has(won)) { seen.add(won); 0; } await D.press('March'); await D.step(1.5, 0.1); continue; }
  if (D.find('Go on')) { D.shot('f-end'); break; }
  await D.step(0.2, 0.1); idle = lastIdle === s ? idle + 1 : 0; lastIdle = s; if (idle > 400) { D.shot('stuck'); console.log('stuck', s.mode, s.b?.tick, D.words().join(' | ')); process.exit(1); }
}
D.shot('last'); console.log(app.screen.constructor.name, app.screen.mode, app.screen.b?.tick, app.screen.b?.active, D.words().slice(0, 30).join(' | '));
var to_end;
// See it out: last scene, ending, credits
if (to >= 18) for (let i = 0; i < 9000; i++) {
  const s = app.screen;
  if (s.talk?.line) { said++; if (said % 9 === 3) { await D.step(0.9, 0.1); D.shot(`g-${said}`); } s.talk.shown = 9999; await D.step(0.05, 0.05); await D.click(D.W / 2, 200); continue; }
  if (s.talk?.opts) { await D.step(0.6, 0.1); D.shot('g-choice'); for (let k = 0; k < +(process.env.PICKN ?? 3); k++) await D.key('ArrowDown'); await D.key('Enter'); await D.step(0.4, 0.1); continue; }
  if (D.find('Go on')) { await D.step(3, 0.1); D.shot('g-end'); await D.press('Go on'); await D.step(2, 0.1); D.shot('g-map'); console.log('ended', D.save().ended); break; }
  await D.step(0.2, 0.1);
}
console.log('done', won, 'lines', lines);
