// Writes a picture file with nothing but Node.
import zlib from 'node:zlib';
import fs from 'node:fs';
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
const chunk = (k, d) => { const b = Buffer.concat([Buffer.from(k), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
/** px: Uint32Array of RGBA pixels. */
export function png(file, w, h, px, scale = 1) {
  const W = w * scale, H = h * scale, raw = Buffer.alloc((W * 4 + 1) * H), src = new Uint8Array(px.buffer, px.byteOffset, w * h * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y / scale | 0) * w + (x / scale | 0)) * 4, d = y * (W * 4 + 1) + 1 + x * 4; raw[d] = src[s]; raw[d + 1] = src[s + 1]; raw[d + 2] = src[s + 2]; raw[d + 3] = src[s + 3]; }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
