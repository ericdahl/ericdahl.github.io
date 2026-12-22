// Put several pictures on one sheet. node sheet.mjs out.jpg cols a.jpg b.jpg ...
import { createCanvas, loadImage } from '@napi-rs/canvas'; import { writeFileSync } from 'node:fs';
const [o, cols, ...f] = process.argv.slice(2), im = await Promise.all(f.map((x) => loadImage(x))), n = +cols, w = +(process.env.CW ?? 800), h = Math.round((w * im[0].height) / im[0].width), c = createCanvas(w * n, h * Math.ceil(f.length / n)), g = c.getContext('2d');
im.forEach((i, k) => g.drawImage(i, (k % n) * w, Math.floor(k / n) * h, w, h)); writeFileSync(o, c.toBuffer('image/jpeg', 88));
