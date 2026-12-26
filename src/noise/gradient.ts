/**
 * Gradient ("Perlin") noise: random unit gradients at lattice points, quintic
 * interpolation, analytic gradient. Zero at every lattice point.
 */
import { hash2, hash3, wrap } from '../hash/pcg.ts';
import { unit2, unit3 } from '../hash/unit.ts';
import type { Noise2, Noise3, PeriodicNoise2, PeriodicNoise3, SplitNoise2, SplitNoise3 } from '../types.ts';
import { fade, fadeD } from './value.ts';

// With unit gradients the extreme value is sqrt(N)/2, at a cell centre.
const SCALE2 = Math.SQRT2; // 2 / sqrt(2)
const SCALE3 = 2 / Math.sqrt(3);

/** The cell between lattice columns x0, x1 and rows y0, y1 (its corners' hash inputs), at (fx, fy). */
function gradient2dCell(fx: number, fy: number, x0: number, x1: number, y0: number, y1: number, seed: number): [number, number, number] {
  const u = fade(fx);
  const v = fade(fy);
  const ga = unit2(hash2(x0, y0, seed)[0]);
  const gb = unit2(hash2(x1, y0, seed)[0]);
  const gc = unit2(hash2(x0, y1, seed)[0]);
  const gd = unit2(hash2(x1, y1, seed)[0]);
  const a = ga[0] * fx + ga[1] * fy;
  const b = gb[0] * (fx - 1) + gb[1] * fy;
  const c = gc[0] * fx + gc[1] * (fy - 1);
  const d = gd[0] * (fx - 1) + gd[1] * (fy - 1);
  const k1 = b - a;
  const k2 = c - a;
  const k4 = a - b - c + d;
  const value = a + k1 * u + k2 * v + k4 * u * v;
  const out: [number, number, number] = [SCALE2 * value, 0, 0];
  for (let i = 0; i < 2; i++) {
    // Interpolated lattice gradients, plus the derivative of the fade weights.
    const g = ga[i]! + (gb[i]! - ga[i]!) * u + (gc[i]! - ga[i]!) * v + (ga[i]! - gb[i]! - gc[i]! + gd[i]!) * u * v;
    const w = i === 0 ? fadeD(fx) * (k1 + k4 * v) : fadeD(fy) * (k2 + k4 * u);
    out[i + 1] = SCALE2 * (g + w);
  }
  return out;
}

/** Returns [value, d/dx, d/dy]; value in [-1, 1]. */
export const gradient2d: Noise2 = (x, y, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  return gradient2dCell(x - fx0, y - fy0, ix, ix + 1, iy, iy + 1, seed);
};

/**
 * gradient2d with integer periods px, py (0: that axis is not periodic).
 * Inside [0, px - 1) x [0, py - 1) it equals gradient2d.
 */
export const gradient2dPeriodic: PeriodicNoise2 = (x, y, px, py, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  return gradient2dCell(x - fx0, y - fy0, wrap(ix, px), wrap(ix + 1, px), wrap(iy, py), wrap(iy + 1, py), seed);
};

/** The cell between lattice planes xs = [x0, x1], ys, zs (its corners' hash inputs), at (fx, fy, fz). */
function gradient3dCell(
  fx: number,
  fy: number,
  fz: number,
  xs: [number, number],
  ys: [number, number],
  zs: [number, number],
  seed: number,
): [number, number, number, number] {
  const u = fade(fx);
  const v = fade(fy);
  const w = fade(fz);
  const corner = (dx: number, dy: number, dz: number): [number, number, number, number] => {
    const h = hash3(xs[dx]!, ys[dy]!, zs[dz]!, seed);
    const g = unit3(h[0], h[1]);
    return [g[0], g[1], g[2], g[0] * (fx - dx) + g[1] * (fy - dy) + g[2] * (fz - dz)];
  };
  const A = corner(0, 0, 0);
  const B = corner(1, 0, 0);
  const C = corner(0, 1, 0);
  const D = corner(1, 1, 0);
  const E = corner(0, 0, 1);
  const F = corner(1, 0, 1);
  const G = corner(0, 1, 1);
  const H = corner(1, 1, 1);
  // Trilinear blend of a per-corner quantity, in the same monomial form as value3d.
  const k = (i: number): number[] => [
    A[i]!,
    B[i]! - A[i]!,
    C[i]! - A[i]!,
    E[i]! - A[i]!,
    A[i]! - B[i]! - C[i]! + D[i]!,
    A[i]! - C[i]! - E[i]! + G[i]!,
    A[i]! - B[i]! - E[i]! + F[i]!,
    -A[i]! + B[i]! + C[i]! - D[i]! + E[i]! - F[i]! - G[i]! + H[i]!,
  ];
  const blend = (c: number[]): number =>
    c[0]! + c[1]! * u + c[2]! * v + c[3]! * w + c[4]! * u * v + c[5]! * v * w + c[6]! * w * u + c[7]! * u * v * w;
  const kv = k(3);
  return [
    SCALE3 * blend(kv),
    SCALE3 * (blend(k(0)) + fadeD(fx) * (kv[1]! + kv[4]! * v + kv[6]! * w + kv[7]! * v * w)),
    SCALE3 * (blend(k(1)) + fadeD(fy) * (kv[2]! + kv[4]! * u + kv[5]! * w + kv[7]! * u * w)),
    SCALE3 * (blend(k(2)) + fadeD(fz) * (kv[3]! + kv[5]! * v + kv[6]! * u + kv[7]! * u * v)),
  ];
}

/** Returns [value, d/dx, d/dy, d/dz]; value in [-1, 1]. */
export const gradient3d: Noise3 = (x, y, z, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fz0 = Math.floor(z);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const iz = fz0 | 0;
  return gradient3dCell(x - fx0, y - fy0, z - fz0, [ix, ix + 1], [iy, iy + 1], [iz, iz + 1], seed);
};

/** gradient3d with integer periods px, py, pz (0: that axis is not periodic). */
export const gradient3dPeriodic: PeriodicNoise3 = (x, y, z, px, py, pz, seed) => {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fz0 = Math.floor(z);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const iz = fz0 | 0;
  return gradient3dCell(
    x - fx0,
    y - fy0,
    z - fz0,
    [wrap(ix, px), wrap(ix + 1, px)],
    [wrap(iy, py), wrap(iy + 1, py)],
    [wrap(iz, pz), wrap(iz + 1, pz)],
    seed,
  );
};

/** gradient2d in split coordinates: the point is (ix + fx, iy + fy), the fraction in [0, 1]. See value2dSplit. */
export const gradient2dSplit: SplitNoise2 = (ix, iy, fx, fy, seed) => gradient2dCell(fx, fy, ix, ix + 1, iy, iy + 1, seed);

/** gradient3d in split coordinates. */
export const gradient3dSplit: SplitNoise3 = (ix, iy, iz, fx, fy, fz, seed) => gradient3dCell(fx, fy, fz, [ix, ix + 1], [iy, iy + 1], [iz, iz + 1], seed);
