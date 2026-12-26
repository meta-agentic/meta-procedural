/** Value noise: random values at lattice points, quintic interpolation, analytic gradient. */
import { hash2, hash3, snorm, wrap } from '../hash/pcg.ts';
import type { Noise2, Noise3, PeriodicNoise2, PeriodicNoise3, SplitNoise2, SplitNoise3 } from '../types.ts';

/** Quintic fade 6t^5 - 15t^4 + 10t^3 (Perlin 2002): C2 across cells. */
export function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Derivative of fade: 30 t^2 (t - 1)^2. */
export function fadeD(t: number): number {
  return 30 * t * t * (t * (t - 2) + 1);
}

/**
 * The cell between lattice columns x0, x1 and rows y0, y1 (the hash inputs of
 * its corners), at fractional position (fx, fy).
 */
function value2dCell(fx: number, fy: number, x0: number, x1: number, y0: number, y1: number, seed: number): [number, number, number] {
  const u = fade(fx);
  const v = fade(fy);
  const a = snorm(hash2(x0, y0, seed)[0]);
  const b = snorm(hash2(x1, y0, seed)[0]);
  const c = snorm(hash2(x0, y1, seed)[0]);
  const d = snorm(hash2(x1, y1, seed)[0]);
  const k1 = b - a;
  const k2 = c - a;
  const k4 = a - b - c + d;
  return [a + k1 * u + k2 * v + k4 * u * v, fadeD(fx) * (k1 + k4 * v), fadeD(fy) * (k2 + k4 * u)];
}

/** Returns [value, d/dx, d/dy]; value in [-1, 1]. */
export const value2d: Noise2 = (x, y, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  return value2dCell(x - fx0, y - fy0, ix, ix + 1, iy, iy + 1, seed);
};

/**
 * value2d with period px along x and py along y: value(x + px, y) = value(x, y).
 * Periods are integers; 0 makes that axis non-periodic. Inside [0, px - 1) x
 * [0, py - 1) it equals value2d.
 */
export const value2dPeriodic: PeriodicNoise2 = (x, y, px, py, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  return value2dCell(x - fx0, y - fy0, wrap(ix, px), wrap(ix + 1, px), wrap(iy, py), wrap(iy + 1, py), seed);
};

/** The cell between lattice planes (x0, x1), (y0, y1), (z0, z1), at fractional position (fx, fy, fz). */
function value3dCell(
  fx: number,
  fy: number,
  fz: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  seed: number,
): [number, number, number, number] {
  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);
  const a = snorm(hash3(x0, y0, z0, seed)[0]);
  const b = snorm(hash3(x1, y0, z0, seed)[0]);
  const c = snorm(hash3(x0, y1, z0, seed)[0]);
  const d = snorm(hash3(x1, y1, z0, seed)[0]);
  const e = snorm(hash3(x0, y0, z1, seed)[0]);
  const f = snorm(hash3(x1, y0, z1, seed)[0]);
  const g = snorm(hash3(x0, y1, z1, seed)[0]);
  const h = snorm(hash3(x1, y1, z1, seed)[0]);
  const k1 = b - a;
  const k2 = c - a;
  const k3 = e - a;
  const k4 = a - b - c + d;
  const k5 = a - c - e + g;
  const k6 = a - b - e + f;
  const k7 = -a + b + c - d + e - f - g + h;
  return [
    a + k1 * u + k2 * v + k3 * w + k4 * u * v + k5 * v * w + k6 * w * u + k7 * u * v * w,
    fadeD(fx) * (k1 + k4 * v + k6 * w + k7 * v * w),
    fadeD(fy) * (k2 + k4 * u + k5 * w + k7 * u * w),
    fadeD(fz) * (k3 + k5 * v + k6 * u + k7 * u * v),
  ];
}

/** Returns [value, d/dx, d/dy, d/dz]; value in [-1, 1]. */
export const value3d: Noise3 = (x, y, z, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fz0 = Math.floor(z);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const iz = fz0 | 0;
  return value3dCell(x - fx0, y - fy0, z - fz0, ix, ix + 1, iy, iy + 1, iz, iz + 1, seed);
};

/** value3d with integer periods px, py, pz (0: that axis is not periodic). */
export const value3dPeriodic: PeriodicNoise3 = (x, y, z, px, py, pz, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fz0 = Math.floor(z);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const iz = fz0 | 0;
  return value3dCell(
    x - fx0,
    y - fy0,
    z - fz0,
    wrap(ix, px),
    wrap(ix + 1, px),
    wrap(iy, py),
    wrap(iy + 1, py),
    wrap(iz, pz),
    wrap(iz + 1, pz),
    seed,
  );
};

/**
 * value2d in split coordinates: the point is (ix + fx, iy + fy), the cell an
 * i32 and the fraction in [0, 1]. Equal to value2d(ix + fx, iy + fy) wherever
 * that sum is exact, and it keeps the fraction's full precision at any cell.
 * Continuous at a fraction of 1: (ix, 1) and (ix + 1, 0) give the same value.
 * The cell index wraps at 2^32.
 */
export const value2dSplit: SplitNoise2 = (ix, iy, fx, fy, seed) => value2dCell(fx, fy, ix, ix + 1, iy, iy + 1, seed);

/** value3d in split coordinates. */
export const value3dSplit: SplitNoise3 = (ix, iy, iz, fx, fy, fz, seed) => value3dCell(fx, fy, fz, ix, ix + 1, iy, iy + 1, iz, iz + 1, seed);
