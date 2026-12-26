/**
 * Split coordinates (ADR 0007): a position is an integer cell and a fraction
 * per axis, value = cell + fraction. The cell is an i32 and wraps at 2^32; the
 * fraction is an f32 in the closed interval [0, 1]. Nothing here uses `fract`,
 * and nothing depends on how a float operation is rounded: `floor`, a
 * subtraction of a float from one it is close to, and a multiplication by a
 * power of two are exact.
 */
import type { SplitNoise2, SplitNoise3 } from '../types.ts';

/** One axis of a split coordinate: [cell, fraction]. */
export type Split = [cell: number, fraction: number];

/** Splits a coordinate: the cell is floor(x), the fraction x - floor(x). Exact for |x| < 2^31. */
export function split(x: number): Split {
  const c = Math.floor(x);
  return [c | 0, x - c];
}

/**
 * Brings a fraction that has left [0, 1] back, carrying into the cell. The
 * result's fraction is in [0, 1]: a tiny negative fraction rounds to exactly
 * 1, which every split function accepts.
 */
export function splitNormalize(cell: number, fraction: number): Split {
  const c = Math.floor(fraction);
  return [(cell + c) | 0, Math.fround(fraction - c)];
}

/**
 * The coordinate times 2^octave, exactly: the cell is shifted and takes the
 * integer part of 2^octave * fraction. This is why split fractals have
 * lacunarity 2. `octave` is 0 to 30.
 */
export function splitScale(cell: number, fraction: number, octave: number): Split {
  const m = fraction * 2 ** octave;
  const c = Math.floor(m);
  return [((cell << octave) + c) | 0, m - c];
}

/** An f32 fraction has 24 bits: from octave 24 on, 2^octave * fraction has no fractional part left. */
export const SPLIT_OCTAVES_MAX = 24;

/**
 * fBm over a split basis, with analytic gradient. Lacunarity is 2: octave i
 * evaluates the basis at the coordinate times 2^i, formed exactly, with seed
 * + i and amplitude gain^i. `octaves` is real, as in fbm2d, and at most
 * SPLIT_OCTAVES_MAX. Returns [value, d/dx, d/dy].
 */
export function fbmSplit2d(basis: SplitNoise2, ix: number, iy: number, fx: number, fy: number, seed: number, octaves = 5, gain = 0.5): [number, number, number] {
  const n = Math.min(Math.max(octaves, 0), SPLIT_OCTAVES_MAX);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let norm = 0;
  let amp = 1;
  for (let i = 0; i < Math.ceil(n); i++) {
    const a = amp * Math.min(Math.max(n - i, 0), 1);
    const x = splitScale(ix, fx, i);
    const y = splitScale(iy, fy, i);
    const v = basis(x[0], y[0], x[1], y[1], (seed + i) >>> 0);
    const freq = 2 ** i;
    sum += a * v[0];
    dx += a * freq * v[1];
    dy += a * freq * v[2];
    norm += a;
    amp *= gain;
  }
  if (norm === 0) return [0, 0, 0];
  return [sum / norm, dx / norm, dy / norm];
}

/** fBm over a split basis in 3D. Returns [value, d/dx, d/dy, d/dz]. */
export function fbmSplit3d(
  basis: SplitNoise3,
  ix: number,
  iy: number,
  iz: number,
  fx: number,
  fy: number,
  fz: number,
  seed: number,
  octaves = 5,
  gain = 0.5,
): [number, number, number, number] {
  const n = Math.min(Math.max(octaves, 0), SPLIT_OCTAVES_MAX);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let norm = 0;
  let amp = 1;
  for (let i = 0; i < Math.ceil(n); i++) {
    const a = amp * Math.min(Math.max(n - i, 0), 1);
    const x = splitScale(ix, fx, i);
    const y = splitScale(iy, fy, i);
    const z = splitScale(iz, fz, i);
    const v = basis(x[0], y[0], z[0], x[1], y[1], z[1], (seed + i) >>> 0);
    const freq = 2 ** i;
    sum += a * v[0];
    dx += a * freq * v[1];
    dy += a * freq * v[2];
    dz += a * freq * v[3];
    norm += a;
    amp *= gain;
  }
  if (norm === 0) return [0, 0, 0, 0];
  return [sum / norm, dx / norm, dy / norm, dz / norm];
}
