// OCR regression test: reads real screenshots in tests/fixtures and synthetic boards
// (light/dark, high contrast, several fonts, sizes, an unsubmitted row, a keyboard)
// drawn on a canvas in headless Chromium, and checks recognize() reads them back.
// Run: node tests/ocr-e2e.mjs   (needs the `playwright` package and Chromium)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;

// Real screenshots: file -> expected rows ("word:marks", 0 grey, 1 yellow, 2 green)
const FIXTURES = {
  'nyt-dark.png': ['rouse:00002', 'paint:01000', 'cheap:00110', 'chalk:00200', 'blade:00202'],
};

const ROWS = ['crane:00102', 'sloth:01000', 'gleam:02110', 'fable:02202', 'eagle:22222'];
const PAL = {
  dark: { bg: '#121213', fg: '#fff', 0: '#3a3a3c', 1: '#b59f3b', 2: '#538d4e', empty: '#3a3a3c', key: '#818384' },
  light: { bg: '#ffffff', fg: '#fff', 0: '#787c7e', 1: '#c9b458', 2: '#6aaa64', empty: '#d3d6da', key: '#d3d6da' },
  hc: { bg: '#ffffff', fg: '#fff', 0: '#787c7e', 1: '#85c0f9', 2: '#f5793a', empty: '#d3d6da', key: '#d3d6da' },
};
const CASES = [
  { name: 'dark, franklin-ish bold', pal: 'dark', font: '700 {s}px "Libre Franklin", Arial, sans-serif' },
  { name: 'light', pal: 'light', font: '700 {s}px Arial, sans-serif' },
  { name: 'high contrast', pal: 'hc', font: '700 {s}px Helvetica, sans-serif', rows: ['crane:00102', 'sloth:01000', 'gleam:02110'] },
  { name: 'small tiles', pal: 'light', font: '700 {s}px sans-serif', tile: 26 },
  { name: 'big phone screenshot', pal: 'dark', font: '800 {s}px sans-serif', tile: 180 },
  { name: 'typed row not submitted', pal: 'dark', font: '700 {s}px sans-serif', rows: ['crane:00102', 'sloth:01000'], typed: 'gl' },
  { name: 'repeated letters', pal: 'light', font: '700 {s}px "DejaVu Sans", sans-serif', rows: ['geese:01100', 'eerie:10002', 'there:00222'] },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${port}/tests/blank.html`);
let failed = 0;
const check = (name, got, want) => {
  const ok = !got.err && JSON.stringify(got.rows) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '\n     got  ' + JSON.stringify(got) + '\n     want ' + JSON.stringify(want)}`);
};

// each screenshot as is, and shrunk + saved as a low-quality JPEG (as a messaging app might)
for (const [file, want] of Object.entries(FIXTURES)) for (const degrade of [0, 1]) {
  const got = await page.evaluate(async ({ file, degrade }) => {
    const { recognize, loadImage } = await import('/js/ocr.js');
    try {
      let blob = await (await fetch('/tests/fixtures/' + file)).blob();
      if (degrade) {
        const im = await loadImage(blob);
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * 0.55); cv.height = Math.round(im.height * 0.55);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.3));
      }
      const r = recognize(await loadImage(blob));
      return { rows: r.rows.map((x) => x.word + ':' + x.marks.join('')), uncertain: r.rows.map((x) => x.uncertain.join('')).join('|') };
    } catch (e) { return { err: e.message }; }
  }, { file, degrade });
  check(file + (degrade ? ' (small, JPEG q30)' : ''), got, want);
}

for (const c of CASES) {
  const rows = c.rows || ROWS;
  const got = await page.evaluate(async ({ c, rows, P }) => {
    const { recognize } = await import('/js/ocr.js');
    const t = c.tile || 62, gap = Math.round(t * 0.08), pitch = t + gap;
    const W = Math.max(pitch * 5 + 200, t * 0.7 * 10 + 300), H = pitch * 6 + 140 + t * 4;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = P.bg === '#ffffff' ? '#000' : '#fff';
    g.font = '700 24px serif'; g.textAlign = 'left'; g.fillText('Wordle', 20, 40);
    const ox = Math.round((W - pitch * 5) / 2), oy = 70;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let r = 0; r < 6; r++) for (let k = 0; k < 5; k++) {
      const x = ox + k * pitch, y = oy + r * pitch;
      const row = rows[r];
      if (row) {
        const [w, m] = row.split(':');
        g.fillStyle = P[m[k]]; g.fillRect(x, y, t, t);
        g.fillStyle = P.fg; g.font = c.font.replace('{s}', Math.round(t * 0.52));
        g.fillText(w[k].toUpperCase(), x + t / 2, y + t / 2 + t * 0.03);
      } else {
        g.strokeStyle = P.empty; g.lineWidth = Math.max(1, t / 31); g.strokeRect(x + 1, y + 1, t - 2, t - 2);
        if (c.typed && r === rows.length && c.typed[k]) {
          g.fillStyle = P.bg === '#ffffff' ? '#000' : '#fff'; g.font = c.font.replace('{s}', Math.round(t * 0.52));
          g.fillText(c.typed[k].toUpperCase(), x + t / 2, y + t / 2);
        }
      }
    }
    // keyboard: taller-than-wide keys
    const kw = t * 0.7, kh = t * 0.93, ky = oy + pitch * 6 + 30;
    ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach((line, li) => {
      [...line].forEach((ch, i) => {
        const x = 20 + li * kw / 2 + i * (kw + 6), y = ky + li * (kh + 8);
        g.fillStyle = 'aeg'.includes(ch) ? P[2] : 'rn'.includes(ch) ? P[1] : P.key; g.fillRect(x, y, kw, kh);
        g.fillStyle = P.fg; g.font = `700 ${Math.round(kh * 0.35)}px sans-serif`; g.fillText(ch.toUpperCase(), x + kw / 2, y + kh / 2);
      });
    });
    try {
      const r = recognize(cv);
      return { rows: r.rows.map((x) => x.word + ':' + x.marks.join('')), hc: r.highContrast };
    } catch (e) { return { err: e.message }; }
  }, { c, rows, P: PAL[c.pal] });
  check(c.name, { rows: got.rows, err: got.err }, rows);
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
