// Walks from the title page through the first contract, taking pictures of every screen.
import { start } from './driver.mjs';
const D = await start(+(process.env.W ?? 1280), +(process.env.H ?? 720));
const { G, app } = D;
const pre = process.env.PRE ?? 't';
const game = new G.Game(app);
await D.step(2.4); D.shot(`${pre}1-title`);
await D.press('A new company'); await D.step(0.4); D.shot(`${pre}2-new`);
await D.press('Captain'); await D.step(1.8); D.shot(`${pre}3-chapter`);
const scene = () => app.screen.talk;
let n = 0;
/** Click through talk, with pictures of the first few lines. */
export async function talkThrough(name, shots = 3) {
  let k = 0;
  for (let i = 0; i < 400; i++) {
    const s = app.screen;
    if (!s?.talk) return;
    if (s.talk.line) { await D.step(0.9, 0.1); if (k < shots) D.shot(`${pre}${name}${k}`); k++; await D.click(D.W / 2, D.H * 0.3); await D.click(D.W / 2, D.H * 0.3); } else { await D.step(0.3, 0.05); if (s.mode === 'deploy' || s.mode === 'menu') return; }
    if (app.screen !== s) return;
  }
}
await D.until(() => app.screen.talk, 10); await D.step(1.4);
await talkThrough('4-scene', 6);
await D.until(() => app.screen.mode === 'deploy', 20); await D.step(0.8); D.shot(`${pre}5-deploy`);
await D.press('Begin'); await D.step(0.5);
await talkThrough('6-open', 2);
await D.until(() => app.screen.mode === 'menu', 30); await D.step(0.5); D.shot(`${pre}7-menu`);
console.log(D.words().join(' | '));
