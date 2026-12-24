// The second round's own screens: choices, fireside talks, red and gold ground, shoves, other ways in, and losing.
// Name some to take only those: node round2.mjs camp pass
import { at } from './visit.mjs';
const want = process.argv.slice(2), on = (k) => !want.length || want.includes(k);
const quiet = async (D) => { const s = D.app.screen; for (let i = 0; i < 400 && (s.talk?.line || !s.b); i++) { if (s.talk?.line) { s.talk.shown = 9999; await D.step(0.04, 0.04); await D.click(D.W / 2, 200); } else await D.step(0.1, 0.1); } };
/** Straight to a story battle, past the scene before it. */
async function field(won, flags = {}) {
  const D = await at(won), { G, app, game } = D;
  Object.assign(game.s.flags, flags);
  const j = game.storyJob(G.STORY[won]);
  game.field(j, j.make(game.s), []);
  await D.until(() => app.screen.mode === 'deploy', 20);
  D.f = app.screen;
  return D;
}
async function begin(D) { await D.step(0.3); await D.press('Begin'); await D.step(0.3); for (let i = 0; i < 600 && D.f.mode !== 'menu'; i++) { if (D.f.talk.line) { D.f.talk.shown = 9999; await D.step(0.04, 0.04); await D.click(D.W / 2, 200); } else await D.step(0.1, 0.1); } }
/** Everyone waits until something shows. */
async function idle(D, until, max = 900) {
  const f = D.f;
  for (const u of f.b.units) { u.ai = u.team === 0 ? 'idle' : 'idle'; u.skills = []; }
  if (f.goTurn) { f.actor.ai = 'idle'; const g = f.goTurn; f.goTurn = null; f.actor = null; f.b.active = undefined; for (const u of f.b.units) if (u.ct >= 100) u.ct = 20; g(); }
  D.app.rush = 3;
  for (let i = 0; i < max && !until(); i++) { if (f.talk.line) { f.talk.shown = 9999; await D.step(0.04, 0.04); await D.click(D.W / 2, 200); } else await D.step(0.1, 0.05); }
  D.app.rush = 1;
}
if (on('choice')) for (const [n, name] of [[0, 'hob'], [4, 'aldous'], [10, 'jory'], [12, 'silver']]) {
  const D = await at(n), { G, app, game } = D, e = G.STORY[n];
  game.scene(e.after, e, () => {});
  const s = app.screen;
  for (let i = 0; i < 900 && !s.talk.opts; i++) { if (s.talk.line) { s.talk.shown = 9999; await D.step(0.04, 0.04); await D.click(D.W / 2, 200); } else await D.step(0.1, 0.1); }
  await D.step(1); D.shot(`n-choice-${name}`);
}
if (on('camp')) {
  const D = await at(7), { app } = D;
  D.shot('n-map'); await D.press('The company'); await D.step(1.6); D.shot('n-camp'); await D.press('Learn'); await D.step(0.4); D.shot('n-learn');
  await D.press('Sit down with them'); await D.step(2.5); app.screen.talk.shown = 9999; await D.step(0.1); D.shot('n-talk');
  for (let i = 0; i < 400 && app.screen.hand; i++) { if (app.screen.talk.line) { app.screen.talk.shown = 9999; await D.step(0.04, 0.04); await D.click(D.W / 2, 200); } else { if (app.board.banner) { await D.step(0.3); D.shot('n-bond'); } await D.step(0.1, 0.1); } }
}
if (on('postern')) { const D = await field(4, { postern: 1 }); await D.step(0.6); D.shot('n-postern'); }
if (on('pass')) { const D = await field(5); await D.step(0.6); D.shot('n-pass-deploy'); await begin(D); await idle(D, () => D.f.b.hazards.some((h) => h.warned)); await D.step(0.8); D.shot('n-pass-warn'); await idle(D, () => D.f.b.hazards[0].i > 0); await D.step(0.25); D.shot('n-pass-hit'); }
if (on('corrin')) { const D = await field(9); await D.step(0.6); D.shot('n-corrin-deploy'); await begin(D); await D.step(0.6); D.shot('n-corrin'); }
if (on('mint')) { const D = await field(12); await D.step(0.6); D.shot('n-mint-deploy'); await begin(D); await D.step(0.6); D.shot('n-mint'); await idle(D, () => D.f.b.hazards.some((h) => h.warned)); await D.step(0.8); D.shot('n-mint-warn'); }
if (on('tide')) { const D = await field(15); await begin(D); await idle(D, () => D.f.b.hazards.some((h) => h.warned)); await D.step(0.8); D.shot('n-tide-warn'); await idle(D, () => D.f.b.hazards.some((h) => h.i > 1)); await D.step(1.2); D.shot('n-tide-hit'); }
if (on('shove')) {
  const D = await field(0); await begin(D);
  const f = D.f, b = f.b, u = f.actor, t = b.units.find((q) => q.team === 1);
  Object.assign(u, { x: 5, y: 7, skills: ['barge'], moved: false }); Object.assign(t, { x: 4, y: 7 });
  for (const q of b.units) if (q !== u && q !== t && q.x < 7 && q.y === 7) q.y = 9;
  f.board.resync(); for (const a of f.board.actors.values()) if (a.unit) f.board.sync(a);
  f.startAim(D.G.ability('barge'), 'menu'); f.app.settings.hints = true; await D.step(0.8); D.shot('n-shove');
}
if (on('beaten')) { const D = await field(16); const f = D.f; f.done = true; D.game.lost(D.game.storyJob(D.G.STORY[16]), f.b); await D.step(1.6); D.shot('n-beaten'); }
if (on('beam')) { const D = await field(17); await begin(D); const b = D.f.b; const i = b.units.find((q) => q.id === 'ismene'); i.hp = Math.round(i.base.hp * 0.35); await idle(D, () => !!b.hazards?.some((h) => h.warned)); await D.step(0.8); D.shot('n-beam'); }
void quiet;
console.log('done');
