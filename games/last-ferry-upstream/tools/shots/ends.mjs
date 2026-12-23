// Pictures of the ends, and a check that the words fit.
import { Play } from './driver.mjs'; import { readFileSync } from 'node:fs';
const st = (n) => JSON.parse(readFileSync(new URL(`out/r0/save-${n}.json`, import.meta.url), 'utf8')); let worst = 0;
await Promise.all(['Sing', 'Catch', 'Let her'].map(async (e) => { const P = new Play(960, 540), s = st('hour'); Object.assign(s, { place: 'reed:town', x: 27, y: 19 }); s.f.flood = 1; s.f.night = 1; P.picks = { 'She puts one foot': e }; let n = 0, seen = -1; P.onScene = async (k, r) => { if (k === 'Reel' && r.pic && r.i !== seen) { seen = r.i; await P.tick(50); P.app.draw(); P.app.sg.font = '15.6px "Jersey 15"'; const w = P.app.sg.measureText(r.frames[r.i].t).width / 430; worst = Math.max(worst, w); await P.shot(`e-${e[0]}${n++}`); } }; await P.resume(s); console.log(e, P.f.end, n, 'pictures'); }));
console.log('longest caption, in lines:', worst.toFixed(2)); process.exit();
