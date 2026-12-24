import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
const [f, out, x, y, w, h, k] = process.argv.slice(2); const im = await loadImage(f); const c = createCanvas(w * k, h * k); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, +x, +y, +w, +h, 0, 0, w * k, h * k); writeFileSync(out, c.toBuffer('image/png'));
