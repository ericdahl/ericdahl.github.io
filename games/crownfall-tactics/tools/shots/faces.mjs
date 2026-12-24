import * as env from './env.mjs';
import { writeFileSync } from 'node:fs';
const R = env.root;
writeFileSync(`${env.out}/faces.ts`, `export { portrait } from '${R}/src/ui/portraits'; export { setCanvasMaker } from '${R}/src/render/canvas'; export { JOBS } from '${R}/src/data/jobs'; export { randomLook, BEASTS } from '${R}/src/data/people';`);
const G = await env.load(`${env.out}/faces.ts`);
G.setCanvasMaker(env.makeCanvas);
const list = [];
const rng = { rng: +(process.argv[2] ?? 5) };
const facs = ['penny', 'thornwald', 'morcant', 'vessaly', 'vigil', 'ledger'];
const moods = ['calm', 'angry', 'smile', 'sad', 'shock', 'grim'];
Object.keys(G.JOBS).filter((j) => j !== 'beast' && j !== 'keeper').forEach((j, i) => list.push([G.randomLook(rng, facs[i % 6]), j, moods[i % 6]]));
list.push([{ body: 'ismene', skin: '#f3cfae', hair: '#e8e0d0', style: 'long', c1: '#d9cfb8', c2: '#e2813a', fem: true, age: 'old' }, 'keeper', 'calm']);
for (const b of ['wolf', 'boar', 'bogmaw', 'wisp', 'harpy', 'bear', 'hollow', 'saint']) { const d = G.BEASTS[b]; list.push([{ body: d.body, skin: d.c[0], hair: d.c[1], style: 'bald', c1: d.c[0], c2: d.c[1], c3: d.c[2] }, 'beast', 'calm']); }
const n = 8, s = 190, c = env.createCanvas(n * s, Math.ceil(list.length / n) * s * 1.2), g = c.getContext('2d');
list.forEach(([l, j, m], i) => { g.drawImage(G.portrait(l, j, m, s), (i % n) * s, Math.floor(i / n) * s * 1.2); });
console.log(env.save('faces', null, c.width, c.height, c));
