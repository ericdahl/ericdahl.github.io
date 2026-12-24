// The window changes shape (a phone turned, a window dragged) on the title, in the opening and in a fight: nothing may be cut short.
import { Play, A } from './driver.mjs'; import { readFileSync } from 'node:fs';
const st = (n) => JSON.parse(readFileSync(new URL(`out/r0/save-${n}.json`, import.meta.url), 'utf8')); let bad = 0;
const ok = (n, v) => { console.log(v ? 'ok  ' : 'BAD ', n); if (!v) bad++; };
const full = (c, a, h) => c.width >= a.W && c.height >= h;
{ const P = new Play(600, 900); void P.game.start(); await P.tick(30); P.app.resize(1688, 780); await P.tick(10); ok('title', P.top.pics.length === 5 && P.top.pics.every((c) => full(c, P.app, P.app.H))); await P.shot('u-title', 0.6);
  P.top.pick = { kind: 'new', diff: 1 }; for (let i = 0; i < 600 && P.kind() !== 'Reel'; i++) await P.tick(1); await P.tick(40); P.app.resize(900, 700); await P.tick(5); P.app.resize(1688, 780); await P.tick(60); ok('opening', full(P.top.pic, P.app, P.app.H - 52)); }
for (const [s, g] of [['ambrose', 'stillfolk2'], ['bells', 'ringer']]) { const P = new Play(700, 540); await P.resume(st(s)); void P.g.fight(g); for (let i = 0; i < 3000 && P.top?.mode !== 'root'; i++) await P.tick(1); P.app.resize(1688, 780); await P.tick(3); const Q = new Play(1688, 780); await Q.resume(st(s)); void Q.g.fight(g); for (let i = 0; i < 3000 && Q.top?.mode !== 'root'; i++) await Q.tick(1);
  ok(`fight ${g}`, full(P.top.bg, P.app, P.app.H) && P.top.bodies.every((b, i) => Math.abs(b.hx - Q.top.bodies[i].hx) < 0.01 && Math.abs(b.hy - Q.top.bodies[i].hy) < 0.01)); await P.shot(`u-${g}`, 0.6);
  let n = 0; P.watch = async () => { if (++n % 41 === 0) P.app.resize(...[[1280, 720], [700, 540], [1688, 780]][(n / 41) % 3]); }; await P.settle(); ok(`and it can be won while turning (${g})`, P.kind() === 'Field'); }
{ const P = new Play(1280, 720); await P.resume(st('ambrose')); P.app.inp.pointer('move', P.app.W / 2, P.app.H / 2, false, 0); await P.tick(3); P.press('menu'); await P.tick(3); P.press('prev'); await P.tick(2); P.app.draw(); const seen = []; for (let i = 0; i < 7; i++) { await P.tick(2); P.app.draw(); seen.push(`${P.top.list.i}:${A.prefs.music}`); P.press('ok'); await P.tick(1); P.app.draw(); }
  ok(`a mouse left lying does not move the cursor, and the music steps (${seen.join(' ')})`, seen.every((s) => s.startsWith('0:')) && seen.map((s) => s.slice(2)).join() === '0.8,1,0,0.2,0.4,0.6,0.8'); P.app.draw(); P.app.inp.pointer('move', P.app.W / 2, P.app.H / 2 + 2, false, 0); await P.tick(1); ok('but moving it does', P.top.list.i > 0); }
process.exit(bad ? 1 : 0);
