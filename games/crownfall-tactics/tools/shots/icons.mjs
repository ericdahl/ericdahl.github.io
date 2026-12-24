import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync, writeFileSync } from 'node:fs';
const pub = new URL('../../public/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', pub), 'utf8');
for (const s of [180, 512]) { const im = await loadImage(Buffer.from(svg.replace('<svg ', `<svg width="${s}" height="${s}" `).replace('rx="14"', 'rx="0"'))); const c = createCanvas(s, s); c.getContext('2d').drawImage(im, 0, 0, s, s); writeFileSync(new URL(`icon-${s}.png`, pub), c.toBuffer('image/png')); }
