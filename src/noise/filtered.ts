/**
 * Filtered value and gradient noise: the mean of the noise over the
 * axis-aligned box of side `footprint` centred on the point (ADR 0005).
 *
 * Both noises are a sum over lattice points of a separable piecewise
 * polynomial: value noise of phi(x) phi(y), gradient noise of
 * g.x psi(x) phi(y) + g.y phi(x) psi(y), with phi(t) = 1 - fade(|t|) on
 * [-1, 1] and psi(t) = t phi(t). The mean over a box is the same sum with
 * each factor replaced by its own mean over the footprint, which is a
 * difference of antiderivatives. For a footprint up to 1 the mean of phi is
 * supported on 3 lattice points per axis, so the form is exact there.
 *
 * - footprint <= 0 returns the unfiltered noise.
 * - A footprint below FILTER_FOOTPRINT_MIN is treated as that width, which
 *   keeps the difference of antiderivatives accurate in 32-bit arithmetic.
 * - Beyond 1 the mean at 1 fades linearly to zero, reached at 2.
 *
 * Returns the mean and its gradient: [value, d/dx, d/dy(, d/dz)].
 */
import { hash2, hash3, snorm } from '../hash/pcg.ts';
import { unit2, unit3 } from '../hash/unit.ts';
import { gradient2d, gradient3d } from './gradient.ts';
import { fade, value2d, value3d } from './value.ts';

/** A filtered 2D noise: the mean over a box of side `footprint`; returns [value, d/dx, d/dy]. */
export type FilteredNoise2 = (x: number, y: number, footprint: number, seed: number) => [number, number, number];

/** A filtered 3D noise: the mean over a cube of side `footprint`; returns [value, d/dx, d/dy, d/dz]. */
export type FilteredNoise3 = (x: number, y: number, z: number, footprint: number, seed: number) => [number, number, number, number];

/** Footprints below this are treated as this width. */
export const FILTER_FOOTPRINT_MIN = 1 / 64;
/** The footprint up to which the filtered lattice noises are exact; they reach zero at twice this. */
export const FILTER_FOOTPRINT_MAX = 1;

const SCALE2 = Math.SQRT2;
const SCALE3 = 2 / Math.sqrt(3);

/** phi(t) = 1 - fade(|t|) on [-1, 1], zero outside: the weight of a lattice point at offset t. */
const phi = (t: number): number => 1 - fade(Math.min(Math.abs(t), 1));

/** Antiderivative of phi from -1: rises from 0 to 1. */
function phiInt(t: number): number {
  const a = Math.min(Math.abs(t), 1);
  const s = a - a * a * a * a * (a * (a - 3) + 2.5);
  return t < 0 ? 0.5 - s : 0.5 + s;
}

/** psi(t) = t phi(t): the weight of a lattice gradient component at offset t. */
const psi = (t: number): number => t * phi(t);

/** Antiderivative of psi from -1: even, -1/7 at 0, zero outside [-1, 1]. */
function psiInt(t: number): number {
  const a = Math.min(Math.abs(t), 1);
  return a * a * (0.5 + a * a * a * (-2 + a * (2.5 - (6 / 7) * a))) - 1 / 7;
}

/** The three lattice points nearest to x on one axis, and the weights each kernel gives them. */
interface Axis {
  /** Index of the middle lattice point. */
  i: number;
  /** Mean of phi over the footprint, per point. */
  p: [number, number, number];
  /** Its derivative with respect to x. */
  dp: [number, number, number];
  /** Mean of psi over the footprint, per point. */
  q: [number, number, number];
  /** Its derivative with respect to x. */
  dq: [number, number, number];
}

function axis(x: number, w: number): Axis {
  const c = Math.floor(x + 0.5);
  const f = x - c;
  const h = 0.5 * w;
  const out: Axis = { i: c | 0, p: [0, 0, 0], dp: [0, 0, 0], q: [0, 0, 0], dq: [0, 0, 0] };
  for (let k = 0; k < 3; k++) {
    const t = f - (k - 1);
    out.p[k] = (phiInt(t + h) - phiInt(t - h)) / w;
    out.dp[k] = (phi(t + h) - phi(t - h)) / w;
    out.q[k] = (psiInt(t + h) - psiInt(t - h)) / w;
    out.dq[k] = (psi(t + h) - psi(t - h)) / w;
  }
  return out;
}

/** The width the closed form is evaluated at, and the fade applied beyond FILTER_FOOTPRINT_MAX. */
const width = (footprint: number): number => Math.min(Math.max(footprint, FILTER_FOOTPRINT_MIN), FILTER_FOOTPRINT_MAX);
const fadeOut = (footprint: number): number => Math.min(Math.max(2 - footprint / FILTER_FOOTPRINT_MAX, 0), 1);

/** Mean of value2d over the box of side `footprint` centred on (x, y). */
export const filteredValue2d: FilteredNoise2 = (x, y, footprint, seed) => {
  if (!(footprint > 0)) return value2d(x, y, seed);
  const k = fadeOut(footprint);
  if (k === 0) return [0, 0, 0];
  const w = width(footprint);
  const ax = axis(x, w);
  const ay = axis(y, w);
  let s = 0;
  let sx = 0;
  let sy = 0;
  for (let b = 0; b < 3; b++) {
    for (let a = 0; a < 3; a++) {
      const v = snorm(hash2(ax.i + a - 1, ay.i + b - 1, seed)[0]);
      s += v * ax.p[a]! * ay.p[b]!;
      sx += v * ax.dp[a]! * ay.p[b]!;
      sy += v * ax.p[a]! * ay.dp[b]!;
    }
  }
  return [k * s, k * sx, k * sy];
};

/** Mean of gradient2d over the box of side `footprint` centred on (x, y). */
export const filteredGradient2d: FilteredNoise2 = (x, y, footprint, seed) => {
  if (!(footprint > 0)) return gradient2d(x, y, seed);
  const k = SCALE2 * fadeOut(footprint);
  if (k === 0) return [0, 0, 0];
  const w = width(footprint);
  const ax = axis(x, w);
  const ay = axis(y, w);
  let s = 0;
  let sx = 0;
  let sy = 0;
  for (let b = 0; b < 3; b++) {
    for (let a = 0; a < 3; a++) {
      const g = unit2(hash2(ax.i + a - 1, ay.i + b - 1, seed)[0]);
      s += g[0] * ax.q[a]! * ay.p[b]! + g[1] * ax.p[a]! * ay.q[b]!;
      sx += g[0] * ax.dq[a]! * ay.p[b]! + g[1] * ax.dp[a]! * ay.q[b]!;
      sy += g[0] * ax.q[a]! * ay.dp[b]! + g[1] * ax.p[a]! * ay.dq[b]!;
    }
  }
  return [k * s, k * sx, k * sy];
};

/** Mean of value3d over the cube of side `footprint` centred on (x, y, z). */
export const filteredValue3d: FilteredNoise3 = (x, y, z, footprint, seed) => {
  if (!(footprint > 0)) return value3d(x, y, z, seed);
  const k = fadeOut(footprint);
  if (k === 0) return [0, 0, 0, 0];
  const w = width(footprint);
  const ax = axis(x, w);
  const ay = axis(y, w);
  const az = axis(z, w);
  let s = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (let c = 0; c < 3; c++) {
    for (let b = 0; b < 3; b++) {
      for (let a = 0; a < 3; a++) {
        const v = snorm(hash3(ax.i + a - 1, ay.i + b - 1, az.i + c - 1, seed)[0]);
        s += v * ax.p[a]! * ay.p[b]! * az.p[c]!;
        sx += v * ax.dp[a]! * ay.p[b]! * az.p[c]!;
        sy += v * ax.p[a]! * ay.dp[b]! * az.p[c]!;
        sz += v * ax.p[a]! * ay.p[b]! * az.dp[c]!;
      }
    }
  }
  return [k * s, k * sx, k * sy, k * sz];
};

/** Mean of gradient3d over the cube of side `footprint` centred on (x, y, z). */
export const filteredGradient3d: FilteredNoise3 = (x, y, z, footprint, seed) => {
  if (!(footprint > 0)) return gradient3d(x, y, z, seed);
  const k = SCALE3 * fadeOut(footprint);
  if (k === 0) return [0, 0, 0, 0];
  const w = width(footprint);
  const ax = axis(x, w);
  const ay = axis(y, w);
  const az = axis(z, w);
  let s = 0;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (let c = 0; c < 3; c++) {
    for (let b = 0; b < 3; b++) {
      for (let a = 0; a < 3; a++) {
        const h = hash3(ax.i + a - 1, ay.i + b - 1, az.i + c - 1, seed);
        const g = unit3(h[0], h[1]);
        const pyz = ay.p[b]! * az.p[c]!;
        const pzx = az.p[c]! * ax.p[a]!;
        const pxy = ax.p[a]! * ay.p[b]!;
        s += g[0] * ax.q[a]! * pyz + g[1] * ay.q[b]! * pzx + g[2] * az.q[c]! * pxy;
        sx += g[0] * ax.dq[a]! * pyz + g[1] * ay.q[b]! * az.p[c]! * ax.dp[a]! + g[2] * az.q[c]! * ax.dp[a]! * ay.p[b]!;
        sy += g[0] * ax.q[a]! * ay.dp[b]! * az.p[c]! + g[1] * ay.dq[b]! * pzx + g[2] * az.q[c]! * ax.p[a]! * ay.dp[b]!;
        sz += g[0] * ax.q[a]! * ay.p[b]! * az.dp[c]! + g[1] * ay.q[b]! * az.dp[c]! * ax.p[a]! + g[2] * az.dq[c]! * pxy;
      }
    }
  }
  return [k * s, k * sx, k * sy, k * sz];
};
