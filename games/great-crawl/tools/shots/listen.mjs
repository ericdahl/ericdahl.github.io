// Hear the game without a browser: works out every sound, room and tune, prints how loud each is, and saves them as WAV files.
// node listen.mjs [sfx|rooms|tunes|<a tune's name>...]
import * as env from './env.mjs'; import { Ear, measure, wav } from './ear.mjs'; import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const { Sound } = await env.load('src/audio/sound.ts'), { TUNES } = await env.load('src/audio/tunes.ts'), want = process.argv.slice(2), on = (n) => !want.length || want.includes(n), R = 22050;
const hear = (name, f, m = 0.7, s = 0.8) => { const e = new Ear(R), q = new Sound(e); q.volumes(m, s); f(e, q); const o = e.take(); writeFileSync(resolve(env.out, `${name}.wav`), wav(o, R)); console.log(name.padEnd(18), JSON.stringify(measure(o, R))); };
if (on('sfx')) for (const id of new Set([...readFileSync(resolve(env.root, 'src/audio/sound.ts'), 'utf8').matchAll(/case '([a-z0-9]+)'/g)].map((m) => m[1]))) hear(`sfx-${id}`, (e, q) => { q.play(id, { n: 2 }); e.run(2); });
if (on('rooms')) for (const room of ['nursery', 'hall', 'living', 'kitchen', 'bath', 'laundry']) for (const night of [0, 1]) hear(`room-${room}-${night ? 'night' : 'day'}`, (e, q) => { for (let i = 0; i < 200; i++) { q.update({ night, danger: 0, rumble: 0, room }); e.run(0.05); } }, 0);
for (const id of Object.keys(TUNES)) if (on('tunes') || want.includes(id)) hear(`tune-${id}`, (e, q) => { q.music(id); for (let i = 0; i < 400; i++) { q.update({ night: id === 'night' ? 1 : 0, danger: 0, rumble: 0 }); e.run(0.05); } });
process.exit(0);
