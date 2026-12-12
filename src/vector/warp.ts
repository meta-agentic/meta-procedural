/**
 * Domain warping with its Jacobian.
 *
 * A warp moves the sample before a function is evaluated: q = p + A n(f p),
 * with n a vector of independent fBm (seeds seed, seed + 64, seed + 128, so
 * the components share no octave). Feeding q to a noise gives the folded,
 * flowing look of marble and eroded rock.
 *
 * The Jacobian J = dq/dp = I + A f grad n comes from the analytic gradients,
 * and is what makes a warp usable beyond a picture:
 *   - the gradient of g(warp(p)) with respect to p is J^T grad g(q)
 *     (warpGradient2d, warpGradient3d): normals of a warped height field;
 *   - a pixel's footprint after the warp is J times the footprint before it:
 *     filtering a warped pattern;
 *   - the largest singular value of J (warpStretch2d; warpStretch3d bounds it)
 *     is how far apart the warp pulls two nearby points. If g is a distance
 *     (slope at most 1), g(warp(p)) / stretch is a conservative step near p.
 *
 * That last bound is local: it holds where J is evaluated. A bound over a
 * region needs a bound on the basis's gradient, which the library does not
 * state yet.
 */
import { fbm2d, fbm3d, type FractalOptions } from '../fractal/fractal.ts';
import type { Noise2, Noise3 } from '../types.ts';

export interface WarpOptions extends FractalOptions {
  /** Displacement, in the units of p, per unit of noise. Default 1. */
  amplitude?: number;
  /** Frequency of the displacement field. Default 1. */
  frequency?: number;
}

/** Row-major 2x2: [dqx/dx, dqx/dy, dqy/dx, dqy/dy]. */
export type Jacobian2 = [number, number, number, number];
/** Row-major 3x3: row i is the gradient of q_i. */
export type Jacobian3 = [number, number, number, number, number, number, number, number, number];

export interface Warp2 {
  x: number;
  y: number;
  jacobian: Jacobian2;
}

export interface Warp3 {
  x: number;
  y: number;
  z: number;
  jacobian: Jacobian3;
}

export function warp2d(basis: Noise2, x: number, y: number, seed: number, options?: WarpOptions): Warp2 {
  const a = options?.amplitude ?? 1;
  const f = options?.frequency ?? 1;
  const n0 = fbm2d(basis, x * f, y * f, seed >>> 0, options);
  const n1 = fbm2d(basis, x * f, y * f, (seed + 64) >>> 0, options);
  const k = a * f;
  return {
    x: x + a * n0[0],
    y: y + a * n1[0],
    jacobian: [1 + k * n0[1], k * n0[2], k * n1[1], 1 + k * n1[2]],
  };
}

export function warp3d(basis: Noise3, x: number, y: number, z: number, seed: number, options?: WarpOptions): Warp3 {
  const a = options?.amplitude ?? 1;
  const f = options?.frequency ?? 1;
  const n0 = fbm3d(basis, x * f, y * f, z * f, seed >>> 0, options);
  const n1 = fbm3d(basis, x * f, y * f, z * f, (seed + 64) >>> 0, options);
  const n2 = fbm3d(basis, x * f, y * f, z * f, (seed + 128) >>> 0, options);
  const k = a * f;
  return {
    x: x + a * n0[0],
    y: y + a * n1[0],
    z: z + a * n2[0],
    jacobian: [
      1 + k * n0[1], k * n0[2], k * n0[3],
      k * n1[1], 1 + k * n1[2], k * n1[3],
      k * n2[1], k * n2[2], 1 + k * n2[3],
    ],
  };
}

/** J^T g: the gradient with respect to p of a function whose gradient at q is g. */
export function warpGradient2d(j: Jacobian2, gx: number, gy: number): [number, number] {
  return [j[0] * gx + j[2] * gy, j[1] * gx + j[3] * gy];
}

/** J^T g in 3D. */
export function warpGradient3d(j: Jacobian3, gx: number, gy: number, gz: number): [number, number, number] {
  return [j[0] * gx + j[3] * gy + j[6] * gz, j[1] * gx + j[4] * gy + j[7] * gz, j[2] * gx + j[5] * gy + j[8] * gz];
}

/** The largest singular value of a 2x2 Jacobian, in closed form. */
export function warpStretch2d(j: Jacobian2): number {
  // Columns c0 = (j0, j2), c1 = (j1, j3).
  const a = j[0] * j[0] + j[2] * j[2];
  const b = j[1] * j[1] + j[3] * j[3];
  const c = j[0] * j[1] + j[2] * j[3];
  const s = 0.5 * (a + b);
  const d = 0.5 * (a - b);
  return Math.sqrt(s + Math.sqrt(d * d + c * c));
}

/**
 * An upper bound of the largest singular value of a 3x3 Jacobian: its
 * Frobenius norm, at most sqrt(3) times too large.
 */
export function warpStretch3d(j: Jacobian3): number {
  // Summed column by column, as the shader does.
  const c0 = j[0] * j[0] + j[3] * j[3] + j[6] * j[6];
  const c1 = j[1] * j[1] + j[4] * j[4] + j[7] * j[7];
  const c2 = j[2] * j[2] + j[5] * j[5] + j[8] * j[8];
  return Math.sqrt(c0 + c1 + c2);
}
