// A whole battle with the keyboard alone, and a reload in the middle of it.
import { start } from './driver.mjs';
const D = await start(1280, 720), { G, app } = D;
let game = new G.Game(app);
await D.step(2);
const K = async (...ks) => { for (const k of ks) { await D.key(k); await D.step(0.1); } };
D.shot('k-title0'); await K('Tab'); D.shot('k-title');
console.log(D.words().slice(0, 12).join(' | '));
await K('Enter'); await D.step(0.5); D.shot('k-new'); await K('Tab', 'Tab', 'Enter'); await D.step(1.5); D.shot('k-card');
let turns = 0, reloaded = false, st = 0;
for (let i = 0; i < 6000; i++) {
  const s = app.screen;
  if (s.talk?.line) { await K('Enter', 'Enter'); continue; }
  if (D.find('Contract met') || D.find('The company breaks')) { D.shot('k-end'); console.log('over', D.words().slice(0, 14).join(' | ')); break; }
  if (s.paused) { await K('Escape'); continue; }
  if (s.mode === 'deploy') { await D.step(0.5); D.shot('k-deploy'); await K('b'); await D.step(0.5); if (s.mode === 'deploy') { await K('Tab'); D.shot('k-deploy2'); for (let t = 0; t < 30 && s.mode === 'deploy'; t++) await K('Tab', 'Enter'); } for (const u of s.b.units) if (u.team === 0) { u.base.hp *= 3; u.hp = u.base.hp; u.base.pa *= 2.5; } continue; }
  if (s.b && s.mode === 'menu') {
    turns++;
    if (turns === 5 && !reloaded) {
      reloaded = true;
      const before = JSON.stringify(s.b.units.map((u) => [u.id, u.hp, u.x, u.y])), was = s.b.tick;
      game = new G.Game(app); await D.step(2, 0.1); D.shot('k-back'); await D.press('Carry on'); await D.until(() => app.screen.b && app.screen !== s, 20); await D.until(() => app.screen.mode === 'menu', 20);
      const q = app.screen.b; console.log('reloaded', was, q.tick, before === JSON.stringify(q.units.map((u) => [u.id, u.hp, u.x, u.y])) ? 'same board' : `differs\n${before}\n${JSON.stringify(q.units.map((u) => [u.id, u.hp, u.x, u.y]))}`);
      D.shot('k-resumed'); continue;
    }
    if (turns % 2) { await K('ArrowDown', 'Enter'); await D.step(0.3); if (turns < 6) D.shot(`k-aim${turns}`); await K('Enter'); await D.step(0.6); if (s.mode === 'aim') await K('Escape'); }
    for (let t = 0; t < 8 && s.mode !== 'face' && app.screen === s && s.mode === 'menu'; t++) await K('ArrowUp', 'Enter');
    if (s.mode === 'move') await K('Escape');
    if (s.mode === 'aim') await K('Escape');
    if (s.mode === 'face') { if (st++ < 1) D.shot('k-face'); await K('ArrowLeft', 'Enter'); }
    continue;
  }
  if (s.mode === 'face') { await K('Enter'); continue; }
  if (s.mode === 'aim' || s.mode === 'move' || s.mode === 'skills') { await K('Escape'); continue; }
  if (!s.b) await K('Enter');
  await D.step(0.3, 0.1);
}
console.log('turns', turns, app.screen.constructor.name, app.screen.mode);
await K('Enter'); await D.step(2, 0.1); D.shot('k-map'); await K('Enter'); await D.step(3, 0.1); D.shot('k-next'); console.log(app.screen.constructor.name);
