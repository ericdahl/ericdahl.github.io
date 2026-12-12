// Screenshot -> Wordle rows (letters + colours), entirely in the browser.
//  1. estimate the page background from the image border; mark pixels brighter/darker
//  2. connected blobs that are filled squares are candidate tiles
//  3. rows of exactly 5 equal, evenly spaced squares that line up with each other
//     form the board (keyboard keys are taller than wide, and come 9-10 to a row)
//  4. each tile's colour (sampled near its edge) gives grey / yellow / green; the
//     high-contrast palette (orange = correct, blue = present) is recognised too
//  5. the letter is cut out by contrast with the tile and compared with A-Z rendered
//     in a few fonts; each row is then snapped to the closest accepted word.

import { N, wordAt, WORDS, ABSENT, PRESENT, CORRECT } from './wordle.js';

const G = 10;        // feature grid
const A_W = 12;      // weight of the aspect-ratio feature

// ------------------------------------------------------------------ image helpers

export async function loadImage(src) {
  if (src instanceof Blob) {
    if (typeof createImageBitmap === 'function') {
      try { return await createImageBitmap(src); } catch { /* fall through */ }
    }
    src = URL.createObjectURL(src);
  }
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  await img.decode();
  return img;
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toRGBA(img, maxDim = 1600) {
  const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
  const k = Math.min(1, maxDim / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data, canvas: c };
}

function backgroundColour({ w, h, data }) {
  const counts = new Map();
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  const add = (x, y) => {
    const j = (y * w + x) * 4;
    const key = ((data[j] >> 3) << 10) | ((data[j + 1] >> 3) << 5) | (data[j + 2] >> 3);
    const e = counts.get(key);
    if (e) { e.n++; e.r += data[j]; e.g += data[j + 1]; e.b += data[j + 2]; }
    else counts.set(key, { n: 1, r: data[j], g: data[j + 1], b: data[j + 2] });
  };
  for (let y = 0; y < h; y += 2) for (let x = 0; x < band; x += 2) { add(x, y); add(w - 1 - x, y); }
  for (let x = 0; x < w; x += 2) for (let y = 0; y < band; y += 2) { add(x, y); add(x, h - 1 - y); }
  let best = null;
  for (const e of counts.values()) if (!best || e.n > best.n) best = e;
  return [best.r / best.n, best.g / best.n, best.b / best.n];
}

/** Connected components (4-neighbour) of a 0/1 mask: [{x0,y0,x1,y1,area}]. */
function components(mask, w, h, minArea) {
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const out = [];
  let next = 1;
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s]) continue;
    let sp = 0, area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[sp++] = s; label[s] = next;
    while (sp) {
      const p = stack[--sp];
      const x = p % w, y = (p - x) / w;
      area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = next; stack[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = next; stack[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = next; stack[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = next; stack[sp++] = p + w; }
    }
    if (area >= minArea) out.push({ x0, y0, x1, y1, area, label: next });
    next++;
  }
  return { comps: out, label };
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// ------------------------------------------------------------------ finding the board

function findTiles(img) {
  const { w, h, data } = img;
  const bg = backgroundColour(img);
  const mask = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 4) {
    // brightness only: JPEG keeps it at full resolution, while colour bleeds into the gaps
    const d = Math.abs(0.299 * (data[j] - bg[0]) + 0.587 * (data[j + 1] - bg[1]) + 0.114 * (data[j + 2] - bg[2]));
    mask[i] = d > 18 ? 1 : 0;
  }
  // erode once: blur and JPEG ringing can bridge the thin gaps between neighbouring tiles
  const er = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    er[i] = mask[i] & mask[i - 1] & mask[i + 1] & mask[i - w] & mask[i + w];
  }
  const minSide = Math.max(10, Math.min(w, h) * 0.02);
  const { comps } = components(er, w, h, minSide * minSide * 0.4);
  const squares = [];
  for (const c of comps) {
    c.x0--; c.y0--; c.x1++; c.y1++; // undo the erosion
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    if (bw < minSide || bh < minSide) continue;
    const ar = bw / bh;
    if (ar < 0.82 || ar > 1.22) continue;
    if (c.area / (bw * bh) < 0.5) continue;
    squares.push({ x: c.x0, y: c.y0, w: bw, h: bh, cx: c.x0 + bw / 2, cy: c.y0 + bh / 2, s: (bw + bh) / 2 });
  }
  return { squares, bg };
}

function fitBoard(squares) {
  // rows: squares at the same height and size
  squares.sort((a, b) => a.cy - b.cy);
  const used = new Set();
  const rows = [];
  for (const a of squares) {
    if (used.has(a)) continue;
    const same = squares.filter((b) => !used.has(b) && Math.abs(b.cy - a.cy) < a.s * 0.3 && Math.abs(b.s - a.s) < a.s * 0.15);
    same.forEach((b) => used.add(b));
    same.sort((p, q) => p.cx - q.cx);
    // split into runs of evenly spaced squares
    let run = [same[0]];
    const flush = () => {
      if (run.length === 5) {
        const s = med(run.map((t) => t.s));
        const gaps = run.slice(1).map((t, k) => t.cx - run[k].cx);
        const pitch = med(gaps);
        if (pitch >= s * 0.98 && pitch <= s * 1.45 && gaps.every((g) => Math.abs(g - pitch) < s * 0.12)) {
          rows.push({ tiles: run, s, pitch, x0: run[0].cx, cy: med(run.map((t) => t.cy)) });
        }
      }
    };
    for (let k = 1; k < same.length; k++) {
      const s = same[k].s, gap = same[k].cx - same[k - 1].cx;
      if (gap >= s * 0.98 && gap <= s * 1.45 && (run.length < 2 || Math.abs(gap - (run[1].cx - run[0].cx)) < s * 0.12)) run.push(same[k]);
      else { flush(); run = [same[k]]; }
    }
    flush();
  }
  if (!rows.length) return null;
  // the board: the biggest set of rows that line up
  let bestSet = null;
  for (const r of rows) {
    const set = rows.filter((q) => Math.abs(q.x0 - r.x0) < r.s * 0.3 && Math.abs(q.s - r.s) < r.s * 0.12 && Math.abs(q.pitch - r.pitch) < r.s * 0.1);
    if (!bestSet || set.length > bestSet.length || (set.length === bestSet.length && r.s > bestSet[0].s)) bestSet = set;
  }
  return bestSet.sort((a, b) => a.cy - b.cy);
}

// ------------------------------------------------------------------ tile colour

function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue = 0;
  if (d) {
    if (mx === r) hue = ((g - b) / d) % 6;
    else if (mx === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return [hue, mx ? d / mx : 0, mx / 255];
}

function tileColour(img, t) {
  const { w, data } = img;
  const rs = [], gs = [], bs = [];
  const lo = 0.06, hi = 0.17;
  for (let y = t.y; y < t.y + t.h; y++) {
    const fy = (y - t.y) / t.h;
    for (let x = t.x; x < t.x + t.w; x++) {
      const fx = (x - t.x) / t.w;
      const e = Math.min(fx, fy, 1 - fx, 1 - fy);
      if (e < lo || e > hi) continue;
      const j = (y * w + x) * 4;
      rs.push(data[j]); gs.push(data[j + 1]); bs.push(data[j + 2]);
    }
  }
  return [med(rs), med(gs), med(bs)];
}

/** 'green' | 'yellow' | 'orange' | 'blue' | 'grey' */
function hueClass([r, g, b]) {
  const [hue, sat, val] = rgbToHsv(r, g, b);
  if (sat < 0.2 || val < 0.12) return 'grey';
  if (hue >= 75 && hue < 175) return 'green';
  if (hue >= 38 && hue < 75) return 'yellow';
  if (hue < 38 || hue >= 330) return 'orange';
  if (hue >= 175 && hue < 260) return 'blue';
  return 'grey';
}

// ------------------------------------------------------------------ glyphs

/** Feature vector of the glyph in region (x0,y0,w,h) of an RGBA buffer, by contrast with colour `bg`. */
function glyphFeatures(data, W, x0, y0, rw, rh, bg) {
  const d = new Float32Array(rw * rh);
  let maxD = 0;
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const j = ((y0 + y) * W + x0 + x) * 4;
    const v = Math.abs(data[j] - bg[0]) + Math.abs(data[j + 1] - bg[1]) + Math.abs(data[j + 2] - bg[2]);
    d[y * rw + x] = v;
  }
  const sorted = Float32Array.from(d).sort();
  maxD = sorted[Math.floor(sorted.length * 0.985)];
  if (maxD < 60) return null;
  const thr = maxD * 0.5;
  const mask = new Uint8Array(rw * rh);
  for (let i = 0; i < mask.length; i++) mask[i] = d[i] > thr ? 1 : 0;
  const { comps } = components(mask, rw, rh, 2);
  if (!comps.length) return null;
  const big = Math.max(...comps.map((c) => c.area));
  let bx0 = rw, by0 = rh, bx1 = -1, by1 = -1;
  for (const c of comps) {
    if (c.area < big * 0.3) continue;
    bx0 = Math.min(bx0, c.x0); by0 = Math.min(by0, c.y0); bx1 = Math.max(bx1, c.x1); by1 = Math.max(by1, c.y1);
  }
  const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
  const f = new Float32Array(G * G + 1);
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const sx0 = bx0 + (gx * bw) / G, sx1 = bx0 + ((gx + 1) * bw) / G;
    const sy0 = by0 + (gy * bh) / G, sy1 = by0 + ((gy + 1) * bh) / G;
    let sum = 0, n = 0;
    for (let y = Math.floor(sy0); y < Math.max(Math.floor(sy0) + 1, Math.ceil(sy1)); y++) {
      for (let x = Math.floor(sx0); x < Math.max(Math.floor(sx0) + 1, Math.ceil(sx1)); x++) {
        const v = d[Math.min(rh - 1, y) * rw + Math.min(rw - 1, x)];
        sum += Math.min(1, Math.max(0, (v - maxD * 0.25) / (maxD * 0.5)));
        n++;
      }
    }
    f[gy * G + gx] = sum / n;
  }
  f[G * G] = (bw / bh) * A_W;
  return f;
}

const FONTS = [
  '700 {s}px "Libre Franklin", "Franklin Gothic Medium", "Helvetica Neue", Arial, sans-serif',
  '700 {s}px Arial, Helvetica, sans-serif',
  '800 {s}px "Clear Sans", "Segoe UI", Roboto, sans-serif',
  '600 {s}px "Helvetica Neue", Helvetica, sans-serif',
  '700 {s}px Verdana, "DejaVu Sans", sans-serif',
  '700 {s}px Georgia, "Times New Roman", serif',
  '700 {s}px sans-serif',
];
let templates = null;
function getTemplates() {
  if (templates) return templates;
  const S = 80;
  const c = makeCanvas(S * 26, S);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  templates = [];
  for (const font of FONTS) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S * 26, S);
    ctx.fillStyle = '#fff';
    ctx.font = font.replace('{s}', 52);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let l = 0; l < 26; l++) ctx.fillText(String.fromCharCode(65 + l), l * S + S / 2, S / 2 + 2);
    const { data } = ctx.getImageData(0, 0, S * 26, S);
    for (let l = 0; l < 26; l++) {
      const f = glyphFeatures(data, S * 26, l * S + 4, 4, S - 8, S - 8, [0, 0, 0]);
      if (f) templates.push({ l, f });
    }
  }
  return templates;
}

const dist2 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const t = a[i] - b[i]; s += t * t; } return s; };

function letterDistances(f, extra = []) {
  const D = new Float32Array(26).fill(Infinity);
  for (const t of getTemplates().concat(extra)) {
    const v = dist2(f, t.f);
    if (v < D[t.l]) D[t.l] = v;
  }
  return D;
}

/** Closest accepted word to per-position letter distances D[5][26]; returns [{i, score}] best two. */
function snapToWord(D) {
  let b1 = { i: -1, score: Infinity }, b2 = { i: -1, score: Infinity };
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let k = 0; k < 5; k++) { s += D[k][WORDS[i * 5 + k]]; if (s >= b2.score) break; }
    if (s < b1.score) { b2 = b1; b1 = { i, score: s }; } else if (s < b2.score) b2 = { i, score: s };
  }
  return [b1, b2];
}

// ------------------------------------------------------------------ main

/**
 * Read the submitted rows of a Wordle board in an image (canvas / bitmap / img).
 * Returns { rows: [{ word, marks, uncertain:[k] }], preview: dataURL, highContrast }.
 */
export function recognize(source) {
  const img = toRGBA(source);
  const { squares } = findTiles(img);
  const board = fitBoard(squares);
  if (!board) throw new Error("Couldn't find a Wordle board in that image. Try a screenshot that shows the whole grid.");

  const classes = board.map((r) => r.tiles.map((t) => hueClass(tileColour(img, t))));
  const highContrast = classes.flat().some((c) => c === 'orange' || c === 'blue');
  const markOf = (c) => {
    if (c === 'grey') return ABSENT;
    if (c === 'green') return CORRECT;
    if (c === 'orange') return highContrast ? CORRECT : PRESENT;
    return PRESENT; // yellow, blue
  };

  // letters, pass 1: against font templates
  const feats = board.map((r) => r.tiles.map((t) => {
    const col = tileColour(img, t);
    const ix = Math.round(t.w * 0.1), iy = Math.round(t.h * 0.1);
    return glyphFeatures(img.data, img.w, t.x + ix, t.y + iy, t.w - 2 * ix, t.h - 2 * iy, col);
  }));
  const decode = (extra) => feats.map((fs) => {
    const D = fs.map((f) => (f ? letterDistances(f, extra) : new Float32Array(26)));
    for (const d of D) { const m = Math.min(...d); for (let l = 0; l < 26; l++) d[l] -= m; }
    const [b1, b2] = snapToWord(D);
    return { D, b1, b2 };
  });
  let dec = decode([]);
  // pass 2: letters this image shows confidently become templates too (same font, same rendering)
  const own = [];
  dec.forEach((r, ri) => {
    if (r.b1.i < 0 || r.b2.score - r.b1.score < 3) return;
    for (let k = 0; k < 5; k++) {
      const l = WORDS[r.b1.i * 5 + k];
      if (feats[ri][k] && r.D[k][l] === 0) own.push({ l, f: feats[ri][k] });
    }
  });
  if (own.length >= 5) dec = decode(own);

  const rows = board.map((r, ri) => {
    const { D, b1, b2 } = dec[ri];
    const word = b1.i >= 0 ? wordAt(b1.i) : '';
    const uncertain = [];
    for (let k = 0; k < 5; k++) {
      const l = word.charCodeAt(k) - 97;
      const sorted = [...D[k]].sort((a, b) => a - b);
      if (D[k][l] > 0 || sorted[1] < 1.5 || !feats[ri][k]) uncertain.push(k);
    }
    if (b2.score - b1.score < 1 && !uncertain.length) {
      const alt = wordAt(b2.i);
      for (let k = 0; k < 5; k++) if (alt[k] !== word[k]) uncertain.push(k);
    }
    return { word, marks: classes[ri].map(markOf), uncertain };
  });

  // preview crop of the board
  const first = board[0], last = board[board.length - 1];
  const pad = first.s * 0.3;
  const x0 = Math.max(0, first.tiles[0].x - pad), y0 = Math.max(0, first.tiles[0].y - pad);
  const x1 = Math.min(img.w, last.tiles[4].x + last.tiles[4].w + pad), y1 = Math.min(img.h, last.tiles[4].y + last.tiles[4].h + pad);
  let preview = null;
  try {
    const pc = document.createElement('canvas');
    const k = Math.min(1, 320 / (x1 - x0));
    pc.width = Math.round((x1 - x0) * k); pc.height = Math.round((y1 - y0) * k);
    pc.getContext('2d').drawImage(img.canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, pc.width, pc.height);
    preview = pc.toDataURL('image/png');
  } catch { /* no DOM (worker) */ }

  return { rows, preview, highContrast };
}
