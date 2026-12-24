// Draw the PNG app icons from public/icon.svg.
import { createCanvas, loadImage } from '@napi-rs/canvas'; import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { root } from './env.mjs';
const svg = readFileSync(resolve(root, 'public/icon.svg'), 'utf8').replace('<svg ', '<svg width="512" height="512" '), im = await loadImage(Buffer.from(svg)); for (const s of [180, 512]) { const c = createCanvas(s, s); c.getContext('2d').drawImage(im, 0, 0, s, s); writeFileSync(resolve(root, `public/icon-${s}.png`), c.toBuffer('image/png')); } process.exit(0);
