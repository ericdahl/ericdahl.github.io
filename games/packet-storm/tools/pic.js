// Drawing without a browser, for looking at the game while building it. Needs @napi-rs/canvas somewhere node can find it.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const where = process.env.CANVAS || '/opt/node-tools/node_modules/@napi-rs/canvas'; const nc = createRequire(import.meta.url)(where);
globalThis.Path2D = nc.Path2D; export const make = (w, h) => nc.createCanvas(w, h); globalThis.OffscreenCanvas ??= class { constructor(w, h) { return make(w, h); } };
if (process.env.FONT) nc.GlobalFonts.registerFromPath(process.env.FONT, 'Test');
export const save = (c, f) => writeFileSync(f, c.toBuffer('image/png')); export const fonts = nc.GlobalFonts;
