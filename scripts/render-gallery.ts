/**
 * Renders docs/public/gallery.png with the TypeScript reference implementation: one
 * tile per function, in the order of the table in the README. No dependencies:
 * the PNG encoder is the forty lines at the bottom.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { GALLERY_TILES as tiles } from './gallery-tiles.ts';

const TILE = 192;
const COLS = 4;
const GAP = 4;


const rows = Math.ceil(tiles.length / COLS);
const width = COLS * TILE + (COLS + 1) * GAP;
const height = rows * TILE + (rows + 1) * GAP;
const pixels = new Uint8Array(width * height).fill(24);
tiles.forEach((tile, k) => {
  const ox = GAP + (k % COLS) * (TILE + GAP);
  const oy = GAP + Math.floor(k / COLS) * (TILE + GAP);
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const v = tile(((i + 0.5) / TILE) * 8, ((j + 0.5) / TILE) * 8, 8 / TILE);
      pixels[(oy + j) * width + ox + i] = Math.round(255 * Math.min(Math.max(v, 0), 1));
    }
  }
});

// ---- A minimal PNG encoder: 8-bit greyscale, one IDAT chunk.
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) crc = crcTable[(crc ^ out[i]!) & 0xff]! ^ (crc >>> 8);
  view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
  return out;
}

const header = new Uint8Array(13);
new DataView(header.buffer).setUint32(0, width);
new DataView(header.buffer).setUint32(4, height);
header[8] = 8; // bit depth; colour type 0 (grey), default compression, filter and interlace follow as zeros
const raw = new Uint8Array((width + 1) * height);
for (let j = 0; j < height; j++) raw.set(pixels.subarray(j * width, (j + 1) * width), j * (width + 1) + 1);
const png = Buffer.concat([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))]);
const target = fileURLToPath(new URL('../docs/public/gallery.png', import.meta.url));
writeFileSync(target, png);
console.log(`wrote ${target} (${width} x ${height}, ${png.length} bytes)`);
