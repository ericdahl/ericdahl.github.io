// A tiny stand-in for the parts of a browser the game touches: WebGL2, 2D canvases, fonts and a clock.
import createGL from 'gl';
import { createCanvas, GlobalFonts, Image } from '@napi-rs/canvas';
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const root = resolve(here, '../..');
export const out = process.env.SHOTS ?? resolve(here, 'out');
mkdirSync(out, { recursive: true });

for (const f of ['alegreya', 'alegreya-sans', 'grenze-gotisch']) {
  const d = resolve(root, 'node_modules/@fontsource', f, 'files');
  const fam = { alegreya: 'Alegreya', 'alegreya-sans': 'Alegreya Sans', 'grenze-gotisch': 'Grenze Gotisch' }[f];
  if (!existsSync(d)) continue;
  for (const w of ['400-normal', '500-normal', '700-normal', '800-normal']) {
    const p = resolve(d, `${f}-latin-${w}.woff2`);
    if (existsSync(p)) GlobalFonts.registerFromPath(p, fam);
  }
}

/** Bundle TypeScript and import it. */
export async function load(entry) {
  const file = resolve(here, 'out', `.${entry.replace(/\W+/g, '_')}.mjs`);
  mkdirSync(dirname(file), { recursive: true });
  await build({ entryPoints: [resolve(root, entry)], bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], outfile: file, loader: { '.css': 'empty', '.woff2': 'empty', '.woff': 'empty' }, define: { 'import.meta.env.DEV': 'false' }, logLevel: 'error' });
  return import(`${pathToFileURL(file).href}?${Date.now()}`);
}

export function makeCanvas(w, h) { return createCanvas(Math.max(1, w), Math.max(1, h)); }

export function makeGL(w, h) {
  const gl = createGL(w, h, { preserveDrawingBuffer: true, antialias: false }, { contextType: 'webgl2' });
  const canvas = { width: w, height: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
  return { gl, canvas };
}

/** Read the GL picture back, draw anything else over it, and save it. */
export function save(name, gl, w, h, over, under) {
  const c = createCanvas(w, h), g = c.getContext('2d');
  if (under) { g.imageSmoothingEnabled = false; g.drawImage(under, 0, 0, w, h); }
  if (gl) {
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    g.putImageData(im, 0, 0);
  }
  if (over) g.drawImage(over, 0, 0);
  const f = resolve(out, `${name}.png`);
  writeFileSync(f, c.toBuffer('image/png'));
  return f;
}
export { createCanvas, Image, readdirSync };
