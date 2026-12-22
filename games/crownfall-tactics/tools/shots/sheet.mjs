// Put several pictures on one: node sheet.mjs out.png cols width a.png b.png ...
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
const [out, cols, w, ...f] = process.argv.slice(2);
const ims = await Promise.all(f.map((p) => loadImage(p))), W = +w, h = Math.round((ims[0].height / ims[0].width) * W), n = +cols;
const c = createCanvas(W * n, h * Math.ceil(f.length / n)), g = c.getContext('2d');
ims.forEach((im, i) => g.drawImage(im, (i % n) * W, Math.floor(i / n) * h, W, h));
writeFileSync(out, c.toBuffer('image/png'));
