// A small stand-in for the parts of a browser the game touches: WebGL2, 2D canvases and fonts.
import createGL from 'gl';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { build } from 'esbuild';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const root = resolve(here, '../..');
export const out = process.env.SHOTS ?? resolve(here, 'out');
mkdirSync(out, { recursive: true });
for (const [f, fam] of [['baloo-2', 'Baloo 2'], ['nunito', 'Nunito']]) for (const w of [400, 600, 700, 800]) { const p = resolve(root, `node_modules/@fontsource/${f}/files/${f}-latin-${w}-normal.woff2`); if (existsSync(p)) GlobalFonts.registerFromPath(p, fam); }

export const opts = (o) => ({ bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], loader: { '.css': 'empty', '.woff2': 'empty', '.woff': 'empty' }, define: { 'import.meta.env.DEV': 'false' }, logLevel: 'error', ...o });
/** Bundle a TypeScript file and import it. */
export async function load(entry) { const file = resolve(here, 'out', `.${entry.replace(/\W+/g, '_')}.${process.pid}.mjs`); await build(opts({ entryPoints: [resolve(root, entry)], outfile: file })); return import(pathToFileURL(file).href); }
export const makeCanvas = (w, h) => createCanvas(Math.max(1, w), Math.max(1, h));
export function makeGL(w, h) { const gl = createGL(w, h, { preserveDrawingBuffer: true, antialias: false }, { contextType: 'webgl2' }); return { gl, canvas: { width: w, height: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl } }; }
/** Read the picture back, lay the interface over it, and save it. */
export function save(name, gl, w, h, over) {
  const c = createCanvas(w, h), g = c.getContext('2d');
  if (gl) { const px = new Uint8Array(w * h * 4), im = g.createImageData(w, h); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); }
  if (over) g.drawImage(over, 0, 0, w, h); const f = resolve(out, `${name}.jpg`); writeFileSync(f, c.toBuffer('image/jpeg', 88)); return f;
}
export { createCanvas };
