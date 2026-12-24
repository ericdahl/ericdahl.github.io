// Each of the four endings, from the last scene to the map afterwards
import { at } from './visit.mjs';
for (let pick = 0; pick < 4; pick++) {
  const D = await at(17), { app, G } = D;
  D.game.s.won = 18; const e = G.STORY[17];
  D.game.scene(e.after, e, (p) => D.game.end(p.crown ?? 3));
  await D.step(1);
  let n = 0;
  for (let i = 0; i < 6000; i++) {
    const s = app.screen;
    if (s.talk?.line) { n++; if (pick === 0 && [3, 24].includes(n)) { await D.step(1, 0.1); D.shot(`e-after${n}`); } s.talk.shown = 9999; await D.step(0.05, 0.05); await D.click(D.W / 2, 200); continue; }
    if (s.talk?.opts) { await D.step(0.6, 0.1); if (!pick) D.shot('e-choice'); for (let k = 0; k < pick; k++) await D.key('ArrowDown'); await D.key('Enter'); await D.step(1.2, 0.1); D.shot(`e-${pick}`); n = 100; continue; }
    if (D.find('Go on')) { await D.step(3, 0.1); D.shot(`e-${pick}-card`); await D.press('Go on'); await D.step(2, 0.1); console.log('ending', pick, 'saved as', D.save().ended, app.screen.constructor.name, 'lines', n - 100); break; }
    await D.step(0.2, 0.1);
  }
}
