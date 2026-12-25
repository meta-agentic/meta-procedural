/**
 * Integer hashing. Everything in this file is exact 32-bit integer arithmetic,
 * so the TypeScript and WGSL implementations agree bit for bit on every device.
 *
 * pcg3d and pcg4d are the hashes of Jarzynski and Olano, "Hash Functions for GPU
 * Rendering", JCGT 9(3), 2020, section 6, which recommends them as the default
 * multidimensional hashes.
 */

export type U32x3 = [number, number, number];
export type U32x4 = [number, number, number, number];

/** 3 -> 3 hash. Inputs are taken modulo 2^32. */
export function pcg3d(x: number, y: number, z: number): U32x3 {
  x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
  y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  y = (y ^ (y >>> 16)) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  x = (x + Math.imul(y, z)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  return [x, y, z];
}

/** 4 -> 4 hash. Inputs are taken modulo 2^32. */
export function pcg4d(x: number, y: number, z: number, w: number): U32x4 {
  x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
  y = (Math.imul(y, 1664525) + 1013904223) >>> 0;
  z = (Math.imul(z, 1664525) + 1013904223) >>> 0;
  w = (Math.imul(w, 1664525) + 1013904223) >>> 0;
  x = (x + Math.imul(y, w)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  w = (w + Math.imul(y, z)) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  y = (y ^ (y >>> 16)) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  w = (w ^ (w >>> 16)) >>> 0;
  x = (x + Math.imul(y, w)) >>> 0;
  y = (y + Math.imul(z, x)) >>> 0;
  z = (z + Math.imul(x, y)) >>> 0;
  w = (w + Math.imul(y, z)) >>> 0;
  return [x, y, z, w];
}

/** Hash of a 2D integer lattice point and a seed: three independent u32. */
/**
 * Folds the high half of a word into its low half. pcg3d and pcg4d carry a
 * low input bit into every output bit, but a high input bit only into the
 * output bits above it: flipping bit 25 of an input leaves some of the 24 bits
 * the library reads unchanged every time. That is invisible near the origin,
 * where the high bits of a lattice index are constant, and wrong for an index
 * or a seed that uses all 32 bits. The lattice hashes therefore pass each
 * index and the seed through this bijection first; it leaves a value below
 * 65,536 as it is.
 */
const mix = (v: number): number => (v ^ (v >>> 16)) >>> 0;

export function hash2(ix: number, iy: number, seed: number): U32x3 {
  return pcg3d(mix(ix), mix(iy), mix(seed));
}

/** Hash of a 3D integer lattice point and a seed: four independent u32. */
export function hash3(ix: number, iy: number, iz: number, seed: number): U32x4 {
  return pcg4d(mix(ix), mix(iy), mix(iz), mix(seed));
}

/**
 * Hash of a 4D integer lattice point and a seed: four independent u32. pcg4d has
 * no fifth input, so the point is hashed first and the seed is mixed into a
 * second round; adding the seed to a coordinate instead would make (w, seed)
 * and (w + 1, seed - 1) collide.
 */
export function hash4(ix: number, iy: number, iz: number, iw: number, seed: number): U32x4 {
  const a = pcg4d(mix(ix), mix(iy), mix(iz), mix(iw));
  return pcg4d(a[0], a[1], a[2], (a[3] ^ mix(seed)) >>> 0);
}

/**
 * The lattice index of a periodic noise: i modulo period, in [0, period).
 * A period of 0 leaves the index unwrapped, so that axis is not periodic.
 * Periods are integers in [0, 2^30].
 */
export function wrap(i: number, period: number): number {
  if (period <= 0) return i;
  // Adding the period before the second remainder also turns -0 into 0.
  return ((i % period) + period) % period;
}

const INV_2_24 = 1 / 16777216;

/** u32 -> float in [0, 1). Uses the top 24 bits, so the result is exact in f32. */
export function unorm(h: number): number {
  return (h >>> 8) * INV_2_24;
}

/** u32 -> float in [-1, 1). Exact in f32. */
export function snorm(h: number): number {
  return (h >>> 8) * (2 * INV_2_24) - 1;
}
