import { load, makeCanvas, save } from './env.mjs';
const A = await load('src/art/index.ts'); A.setCanvasMaker(makeCanvas);
const c = makeCanvas(960, 560 + 540), g = c.getContext('2d'); g.fillStyle = '#6f8f5c'; g.fillRect(0, 0, 960, 1100);
let x = 4, y = 4, row = 0; for (const l of A.looks()) { const a = A.monster(l); if (x + a.w > 960) { x = 4; y += row + 6; row = 0; } g.drawImage(a.canvas(), x, y); x += a.w + 8; row = Math.max(row, a.h); }
[['reed', 'wood'], ['bell', 'fen'], ['mill', 'town'], ['quiet', 'gorge'], ['bell', 'belfry'], ['mill', 'factory'], ['quiet', 'dam'], ['reed', 'weir']].forEach(([t, w], i) => g.drawImage(A.backdrop(t, w, 480, 270, 118), (i % 4) * 240, 560 + Math.floor(i / 4) * 136, 238, 134));
g.drawImage(A.backdrop('quiet2', 'fen', 480, 270, 118), 0, 832); g.drawImage(A.backdrop('bell', 'wood', 480, 270, 118), 480, 832);
console.log(save('beasts', c, 1.5));
