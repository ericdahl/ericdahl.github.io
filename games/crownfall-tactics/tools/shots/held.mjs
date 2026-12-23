// The pause menu by keyboard: no key may reach the battle behind it.
import { start } from './driver.mjs';
const D = await start(1280, 720), { G, app } = D;
new G.Game(app);
await D.step(2);
const K = async (...ks) => { for (const k of ks) { await D.key(k); await D.step(0.1); } };
await K('Tab', 'Enter'); await D.step(0.5); await K('Tab', 'Tab', 'Enter'); await D.step(1.5);
for (let i = 0; i < 900 && app.screen.mode !== 'menu'; i++) {
  const s = app.screen;
  if (s.mode === 'deploy') { await K('Tab'); for (let t = 0; t < 30 && s.mode === 'deploy'; t++) await K('Tab', 'Enter'); } else await K('Enter');
  await D.step(0.3, 0.1);
}
const s = app.screen, state = () => JSON.stringify([s.mode, s.b.tick, s.b.active, s.b.units.map((u) => [u.x, u.y, u.hp, u.dir])]);
let bad = 0; const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) bad++; };
await K('Escape'); const was = state(); ok('held', s.paused);
const hints = app.settings.hints;
await K('ArrowDown', 'Enter'); ok('hints toggled', app.settings.hints !== hints && s.paused);
await K('Enter', 'ArrowDown'); D.shot('held-keys');
await K('Enter'); ok('asks before starting again', s.paused && s.confirmQuit === 'retry');
await K('ArrowUp', 'ArrowUp', 'Enter'); ok('carry on', !s.paused); ok('battle untouched', state() === was);
await K('Escape', 'Tab', 'Enter'); await D.step(0.3); console.log('after tab', s.paused, s.mode); ok('tab stays in the menu', state() === was);
if (s.paused) await K('Escape'); ok('escape lets go', !s.paused && state() === was);
process.exit(bad ? 1 : 0);
