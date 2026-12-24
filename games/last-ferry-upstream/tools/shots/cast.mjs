import { load, makeCanvas, save } from './env.mjs';
const A = await load('src/art/index.ts'); A.setCanvasMaker(makeCanvas);
const ids = Object.keys(A.CAST), c = makeCanvas(8 * 118, Math.ceil(ids.length / 8) * 74 + 70), g = c.getContext('2d');
g.fillStyle = '#6f8f5c'; g.fillRect(0, 0, c.width, c.height);
ids.forEach((id, i) => { const x = i % 8 * 118, y = Math.floor(i / 8) * 74; g.drawImage(A.portrait(A.CAST[id], ['calm', 'glad', 'sad', 'cross', 'awed', 'calm'][i % 6]).canvas(), x, y);
  [0, 2, 3].forEach((d, j) => g.drawImage(A.person(A.CAST[id], d, { leg: j ? 0.9 : 0 }).canvas(), x + 62 + (j % 2) * 24, y + (j >> 1) * 36)); });
const Y = Math.ceil(ids.length / 8) * 74;
['teal', 'hild', 'oru', 'ambrose', 'weirkeeper', 'esk'].forEach((id, i) => { g.drawImage(A.person(A.CAST[id], 2, { leg: 0.3 }, 1.8).canvas(), i * 104, Y + 2); g.drawImage(A.person(A.CAST[id], 2, { leg: 0.7, raise: 0.8, swing: 1.3, lean: 0.5 }, 1.8).canvas(), i * 104 + 48, Y + 2); });
console.log(save('cast', c, 2));
