// Side paths: hunts, wild fights, reloading mid-battle, keyboard-only turns.
import { at } from './visit.mjs';
const D = await at(12), { app, G } = D;
const fightOut = async (name) => {
  for (let i = 0; i < 4000; i++) {
    const s = app.screen;
    if (s.talk?.line) { s.talk.shown = 9999; await D.step(0.05, 0.05); await D.click(D.W / 2, 200); continue; }
    if (s.mode === 'deploy') { D.shot(`s-${name}-deploy`); await D.press('Begin'); for (const u of s.b.units) if (u.team === 0) { u.base.hp *= 2; u.hp = u.base.hp; u.base.pa *= 1.8; u.base.ma *= 1.8; } app.hurry = true; continue; }
    if (s.b) { for (const u of s.b.units) if (u.team === 0 && u.ai === 'player') u.ai = 'steady'; await D.step(0.4, 0.1); if (s.b.tick > 20 && !s.pic) { s.pic = 1; D.shot(`s-${name}`); } continue; }
    if (D.find('Contract met') || D.find('The company breaks')) { await D.step(2, 0.1); D.shot(`s-${name}-end`); const won = !!D.find('Contract met'); app.hurry = false; if (won) await D.key('Enter'); else await D.press('Back to'); await D.step(2, 0.1); return won; }
    await D.step(0.2, 0.1);
  }
  throw new Error(`${name} never ended`);
};
export { D, fightOut };
for (const h of G.HUNTS) { app.screen.under.act.hunt(h); await D.step(1.5, 0.1); console.log(h.id, h.level, await fightOut(h.id), 'marks', D.save().marks); }
for (const k of Object.keys(G.SITES).slice(0, 4)) { app.screen.under.act.roam(k); await D.step(1.5, 0.1); console.log('wild', k, await fightOut(`wild-${k}`)); }
