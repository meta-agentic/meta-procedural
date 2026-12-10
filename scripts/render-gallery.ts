/**
 * Renders docs/gallery.png with the TypeScript reference implementation: one
 * tile per function, in the order of the table in the README. No dependencies:
 * the PNG encoder is the forty lines at the bottom.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { cellular2d, curl2d, damped2d, fbm2d, fbm3d, gabor2d, gradient2d, phasor2d, ridged2d, simplex2d, simplex3d, value2d } from '../src/index.ts';

const TILE = 192;
const COLS = 4;
const GAP = 4;

/** A tile maps a point of [0, 8)^2 to a grey level in [0, 1]. */
const tiles: ((x: number, y: number) => number)[] = [
  // Row 1: the three lattice bases, and five octaves of fBm.
  (x, y) => 0.5 + 0.5 * value2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.5 * gradient2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.5 * simplex2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.9 * fbm2d(simplex2d, x / 2, y / 2, 1, { octaves: 6 })[0],
  // Row 2: fractal variants and a slice of 3D fBm.
  (x, y) => 0.5 + 0.5 * ridged2d(simplex2d, x / 3, y / 3, 2, { octaves: 6 }),
  (x, y) => 0.5 + 1.2 * damped2d(gradient2d, x / 2, y / 2, 3, { octaves: 7 }),
  (x, y) => 0.5 + 0.9 * fbm3d(simplex3d, x / 2, y / 2, 0.37, 4, { octaves: 5 })[0],
  (x, y) => {
    // Curl noise, drawn by line integral convolution of a value-noise texture.
    let px = x;
    let py = y;
    let sum = 0;
    for (let i = 0; i < 24; i++) {
      const v = curl2d(simplex2d, px / 3, py / 3, 5);
      const n = Math.hypot(v[0], v[1]) + 1e-6;
      px += (v[0] / n) * 0.02;
      py += (v[1] / n) * 0.02;
      sum += value2d(px * 24, py * 24, 6)[0];
    }
    return 0.5 + sum / 14;
  },
  // Row 3: cellular.
  (x, y) => cellular2d(x, y, 7).f1,
  (x, y) => cellular2d(x, y, 7).f2,
  (x, y) => {
    const c = cellular2d(x, y, 7);
    return Math.min(4 * (c.f2 - c.f1), 1);
  },
  (x, y) => ((cellular2d(x, y, 7).id >>> 8) & 0xff) / 255,
  // Row 4: sparse convolution.
  (x, y) => 0.5 + gabor2d(x, y, 8, { frequency: 2, bandwidth: 0.6, direction: [Math.SQRT1_2, Math.SQRT1_2] }) / 5,
  (x, y) => 0.5 + gabor2d(x, y, 8, { frequency: 2, bandwidth: 0.6 }) / 5,
  (x, y) => 0.5 + 0.5 * phasor2d(x, y, 9, { frequency: 2, bandwidth: 0.6, direction: [Math.SQRT1_2, Math.SQRT1_2] })[1],
  (x, y) => (phasor2d(x, y, 9, { frequency: 2, bandwidth: 0.6 })[1] > 0 ? 0.9 : 0.1),
];

const rows = Math.ceil(tiles.length / COLS);
const width = COLS * TILE + (COLS + 1) * GAP;
const height = rows * TILE + (rows + 1) * GAP;
const pixels = new Uint8Array(width * height).fill(24);
tiles.forEach((tile, k) => {
  const ox = GAP + (k % COLS) * (TILE + GAP);
  const oy = GAP + Math.floor(k / COLS) * (TILE + GAP);
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const v = tile(((i + 0.5) / TILE) * 8, ((j + 0.5) / TILE) * 8);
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
const target = fileURLToPath(new URL('../docs/gallery.png', import.meta.url));
writeFileSync(target, png);
console.log(`wrote ${target} (${width} x ${height}, ${png.length} bytes)`);
