// A tiny stand-in for the parts of a browser the game touches. Not part of the site build.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
export const root = resolve(here, '../..');
export const out = process.env.SHOTS ?? resolve(here, 'out');
mkdirSync(out, { recursive: true });
for (const w of [400, 600, 700]) { const p = resolve(root, `node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-${w}-normal.woff2`); if (existsSync(p)) GlobalFonts.registerFromPath(p, 'Pixelify Sans'); }
export async function load(entry) {
  const file = resolve(here, 'out', `.${entry.replace(/\W+/g, '_')}.mjs`);
  mkdirSync(dirname(file), { recursive: true });
  await build({ entryPoints: [resolve(root, entry)], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], outfile: file, loader: { '.css': 'empty', '.woff2': 'empty', '.woff': 'empty' }, define: { 'import.meta.env.DEV': 'false' }, logLevel: 'error' });
  return import(`${pathToFileURL(file).href}?${Date.now()}`);
}
export const makeCanvas = (w, h) => createCanvas(Math.max(1, w), Math.max(1, h));
export function save(name, c, scale = 1) {
  let k = c;
  if (scale !== 1) { k = createCanvas(c.width * scale, c.height * scale); const g = k.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, k.width, k.height); }
  const f = resolve(out, `${name}.png`); writeFileSync(f, k.toBuffer('image/png')); return f;
}
