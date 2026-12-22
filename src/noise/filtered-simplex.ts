/**
 * Filtered simplex noise: an approximation of the mean of the noise over the
 * axis-aligned box of side `footprint` centred on the point (ADR 0005, the
 * approximate tier).
 *
 * Simplex noise is not separable, so its box mean has no short closed form.
 * The mean is taken by two-point Gauss-Legendre quadrature on each axis: the
 * average of the noise at the 4 (2D) or 8 (3D) points
 * p + footprint * (+-1, +-1) / (2 sqrt 3). The rule integrates a cubic exactly
 * on each axis, so the error starts at the fourth order of the footprint.
 * Measured against a supersampled mean, as a share of the rms of the
 * unfiltered noise: 0.3% at a footprint of 1/4, 4% at 1/2, 12% at 3/4.
 *
 * - footprint <= 0 returns the unfiltered noise.
 * - Up to FILTER_SIMPLEX_FOOTPRINT_MAX (3/4) the taps span the footprint.
 * - Beyond it the taps stay at 3/4 and the result fades linearly to zero,
 *   reached at twice that footprint; the error of the fade stays below 18%.
 *
 * Returns the mean and its gradient: [value, d/dx, d/dy(, d/dz)]. The
 * gradient is the mean of the gradient, by the same quadrature.
 */
import { simplex2d, simplex3d } from './simplex.ts';

/** The footprint up to which filtered simplex noise approximates the mean; it reaches zero at twice this. */
export const FILTER_SIMPLEX_FOOTPRINT_MAX = 0.75;

/** The node of two-point Gauss-Legendre quadrature on [-1/2, 1/2]: 1 / (2 sqrt 3). */
const NODE = 0.28867513459481288;
const SIGNS = [-1, 1];

export function filteredSimplex2d(x: number, y: number, footprint: number, seed: number): [number, number, number] {
  if (!(footprint > 0)) return simplex2d(x, y, seed);
  const k = 2 - footprint / FILTER_SIMPLEX_FOOTPRINT_MAX;
  if (k <= 0) return [0, 0, 0];
  const h = NODE * Math.min(footprint, FILTER_SIMPLEX_FOOTPRINT_MAX);
  let v = 0;
  let dx = 0;
  let dy = 0;
  for (const sy of SIGNS) {
    for (const sx of SIGNS) {
      const n = simplex2d(x + sx * h, y + sy * h, seed);
      v += n[0];
      dx += n[1];
      dy += n[2];
    }
  }
  const s = 0.25 * Math.min(k, 1);
  return [s * v, s * dx, s * dy];
}

export function filteredSimplex3d(x: number, y: number, z: number, footprint: number, seed: number): [number, number, number, number] {
  if (!(footprint > 0)) return simplex3d(x, y, z, seed);
  const k = 2 - footprint / FILTER_SIMPLEX_FOOTPRINT_MAX;
  if (k <= 0) return [0, 0, 0, 0];
  const h = NODE * Math.min(footprint, FILTER_SIMPLEX_FOOTPRINT_MAX);
  let v = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  for (const sz of SIGNS) {
    for (const sy of SIGNS) {
      for (const sx of SIGNS) {
        const n = simplex3d(x + sx * h, y + sy * h, z + sz * h, seed);
        v += n[0];
        dx += n[1];
        dy += n[2];
        dz += n[3];
      }
    }
  }
  const s = 0.125 * Math.min(k, 1);
  return [s * v, s * dx, s * dy, s * dz];
}
