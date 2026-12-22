import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
const out = resolve(tmpdir(), 'crownfall-campaign.mjs');
await build({ entryPoints: [resolve(import.meta.dirname, '../campaign.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error' });
const { campaign } = await import(pathToFileURL(out).href + `?${Date.now()}`);
const diff = process.argv[2] ?? 'captain', runs = +(process.argv[3] ?? 1);
const all = [];
for (let i = 0; i < runs; i++) all.push(campaign(diff, 100 + i * 77, +(process.argv[4] ?? 0), runs > 1).tries);
if (runs > 1) { const n = all[0].length; console.log('average tries per battle:'); console.log(Array.from({ length: n }, (_, k) => (all.reduce((a, r) => a + r[k], 0) / runs).toFixed(1)).join('  ')); }
