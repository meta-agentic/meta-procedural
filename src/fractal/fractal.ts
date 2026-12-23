/**
 * Fractal sums over a noise basis.
 *
 * `octaves` is a real number: the fractional part fades the last octave in, so
 * a level-of-detail change never pops. Octave i uses seed + i, frequency
 * lacunarity^i and amplitude gain^i. Sums are divided by the total amplitude,
 * so the range of the basis is kept.
 */
import type { Noise2, Noise3 } from '../types.ts';
import type { FilteredNoise2, FilteredNoise3 } from '../noise/filtered.ts';

export interface FractalOptions {
  /** Number of octaves; may be fractional. Default 5. */
  octaves?: number;
  /** Frequency ratio between octaves. Default 2. */
  lacunarity?: number;
  /** Amplitude ratio between octaves. Default 0.5 (a 1/f amplitude spectrum). */
  gain?: number;
}

const defaults = (o: FractalOptions | undefined): Required<FractalOptions> => ({
  octaves: o?.octaves ?? 5,
  lacunarity: o?.lacunarity ?? 2,
  gain: o?.gain ?? 0.5,
});

/** Weight of octave i: 1 for whole octaves, the fractional part for the last. */
const octaveWeight = (octaves: number, i: number): number => Math.min(Math.max(octaves - i, 0), 1);

/** fBm with analytic gradient. Returns [value, d/dx, d/dy]. */
export function fbm2d(basis: Noise2, x: number, y: number, seed: number, options?: FractalOptions): [number, number, number] {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, (seed + i) >>> 0);
    sum += a * n[0];
    dx += a * freq * n[1];
    dy += a * freq * n[2];
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return [0, 0, 0];
  return [sum / norm, dx / norm, dy / norm];
}

/** fBm with analytic gradient. Returns [value, d/dx, d/dy, d/dz]. */
export function fbm3d(basis: Noise3, x: number, y: number, z: number, seed: number, options?: FractalOptions): [number, number, number, number] {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, z * freq, (seed + i) >>> 0);
    sum += a * n[0];
    dx += a * freq * n[1];
    dy += a * freq * n[2];
    dz += a * freq * n[3];
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return [0, 0, 0, 0];
  return [sum / norm, dx / norm, dy / norm, dz / norm];
}

/**
 * Ridged multifractal (after Musgrave): each octave is (1 - |n|)^2, weighted by
 * the octave before it, so ridges carry detail and valleys stay smooth.
 * Returns a value in [-1, 1].
 */
export function ridged2d(basis: Noise2, x: number, y: number, seed: number, options?: FractalOptions): number {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    let r = 1 - Math.abs(basis(x * freq, y * freq, (seed + i) >>> 0)[0]);
    r = r * r * weight;
    weight = Math.min(Math.max(r * 2, 0), 1);
    sum += a * r;
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return 0;
  return (sum / norm) * 2 - 1;
}

export function ridged3d(basis: Noise3, x: number, y: number, z: number, seed: number, options?: FractalOptions): number {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  let weight = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    let r = 1 - Math.abs(basis(x * freq, y * freq, z * freq, (seed + i) >>> 0)[0]);
    r = r * r * weight;
    weight = Math.min(Math.max(r * 2, 0), 1);
    sum += a * r;
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return 0;
  return (sum / norm) * 2 - 1;
}

/**
 * Slope-damped fBm (after Quilez): each octave is divided by 1 + |d|^2, where d
 * accumulates the basis gradients of the octaves so far. Detail is suppressed
 * on slopes and kept on flats, which reads as erosion at the price of noise.
 * Returns a value in [-1, 1].
 */
export function damped2d(basis: Noise2, x: number, y: number, seed: number, options?: FractalOptions): number {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  let ddx = 0;
  let ddy = 0;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, (seed + i) >>> 0);
    ddx += n[1];
    ddy += n[2];
    sum += (a * n[0]) / (1 + ddx * ddx + ddy * ddy);
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return 0;
  return sum / norm;
}

export function damped3d(basis: Noise3, x: number, y: number, z: number, seed: number, options?: FractalOptions): number {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  let ddx = 0;
  let ddy = 0;
  let ddz = 0;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, z * freq, (seed + i) >>> 0);
    ddx += n[1];
    ddy += n[2];
    ddz += n[3];
    sum += (a * n[0]) / (1 + ddx * ddx + ddy * ddy + ddz * ddz);
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return 0;
  return sum / norm;
}

/**
 * fBm of a filtered basis: the mean of the fBm over the box of side
 * `footprint` centred on the point. Octave i is the filtered basis at
 * footprint * lacunarity^i, so each octave is averaged over the same box. The
 * sum is divided by the unfiltered total amplitude: a filtered fractal loses
 * contrast as a mean does. Returns [value, d/dx, d/dy].
 */
export function filteredFbm2d(
  basis: FilteredNoise2,
  x: number,
  y: number,
  footprint: number,
  seed: number,
  options?: FractalOptions,
): [number, number, number] {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, footprint * freq, (seed + i) >>> 0);
    sum += a * n[0];
    dx += a * freq * n[1];
    dy += a * freq * n[2];
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return [0, 0, 0];
  return [sum / norm, dx / norm, dy / norm];
}

/** fBm of a filtered 3D basis: the mean over the cube of side `footprint`. Returns [value, d/dx, d/dy, d/dz]. */
export function filteredFbm3d(
  basis: FilteredNoise3,
  x: number,
  y: number,
  z: number,
  footprint: number,
  seed: number,
  options?: FractalOptions,
): [number, number, number, number] {
  const { octaves, lacunarity, gain } = defaults(options);
  let sum = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    const n = basis(x * freq, y * freq, z * freq, footprint * freq, (seed + i) >>> 0);
    sum += a * n[0];
    dx += a * freq * n[1];
    dy += a * freq * n[2];
    dz += a * freq * n[3];
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm === 0) return [0, 0, 0, 0];
  return [sum / norm, dx / norm, dy / norm, dz / norm];
}

/**
 * The measured band edge of each basis, in cycles per unit of its input: the
 * frequency below which 99% of one octave's energy lies (`npm run spectrum`,
 * the larger of the 2D and 3D figures). Pass one to `lodOctaves` to clamp at
 * the frequency the basis actually reaches, not at a nominal 1.
 */
export const BAND_EDGE_VALUE = 0.89;
export const BAND_EDGE_GRADIENT = 1.15;
export const BAND_EDGE_SIMPLEX = 1.84;

/**
 * The number of octaves a sample can resolve. `footprint` is the width of the
 * sample (a pixel, a texel) in the units of the noise input. Octave i reaches
 * the frequency bandEdge * lacunarity^i and is kept while that frequency times
 * the footprint is at most 1/2 (Nyquist); the result is fractional, so the last
 * octave fades. Clamped to [0, maxOctaves]. The default band edge, 1, keeps the
 * results of earlier versions; a basis's BAND_EDGE_* constant calibrates it.
 */
export function lodOctaves(footprint: number, lacunarity: number, maxOctaves: number, bandEdge = 1): number {
  if (!(footprint > 0)) return maxOctaves;
  const n = 1 + Math.log(0.5 / (bandEdge * footprint)) / Math.log(lacunarity);
  return Math.min(Math.max(n, 0), maxOctaves);
}

/**
 * The total amplitude of a fractal of `octaves` octaves (fractional, as fBm
 * takes it) with amplitude ratio `gain`: the number fBm divides its sum by.
 * fBm with clamped octaves, times fractalAmplitude(clamped, gain) /
 * fractalAmplitude(maxOctaves, gain), keeps the contrast of the full fractal
 * instead of raising it as octaves are dropped.
 */
export function fractalAmplitude(octaves: number, gain: number): number {
  let sum = 0;
  let amp = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    sum += amp * Math.min(Math.max(octaves - i, 0), 1);
    amp *= gain;
  }
  return sum;
}

/**
 * The gradient bound of fBm over a basis whose gradient bound is `basisBound`
 * (see noise/bounds): octave i has amplitude gain^i and frequency
 * lacunarity^i, and fBm divides by the sum of the amplitudes, so the bound is
 * basisBound * sum(gain^i lacunarity^i w_i) / sum(gain^i w_i). It grows with
 * the octave count whenever gain * lacunarity >= 1: the fine octaves are what
 * make a fractal steep.
 */
export function fbmGradientBound(basisBound: number, octaves: number, lacunarity: number, gain: number): number {
  let slope = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  for (let i = 0; i < Math.ceil(octaves); i++) {
    const a = amp * octaveWeight(octaves, i);
    slope += a * freq;
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  return norm === 0 ? 0 : (basisBound * slope) / norm;
}
