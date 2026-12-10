/**
 * Simplex noise (Perlin 2001; Gustavson 2005) with analytic gradient.
 *
 * The kernel is (1/2 - r^2)^4 in both 2D and 3D. 1/2 is the squared height of
 * the simplex in both dimensions, so each kernel vanishes, with three zero
 * derivatives, before it reaches the opposite face: the noise is C2 everywhere.
 */
import { hash2, hash3 } from '../hash/pcg.ts';
import { unit2, unit3 } from '../hash/unit.ts';
import type { Noise2, Noise3 } from '../types.ts';

const F2 = 0.3660254037844386; // (sqrt(3) - 1) / 2
const G2 = 0.21132486540518713; // (3 - sqrt(3)) / 6
const F3 = 1 / 3;
const G3 = 1 / 6;

// 1 / max over the simplex of sum_k (1/2 - |d_k|^2)^4 |d_k|, the value reached
// when every gradient points along its offset. In 2D it is attained at the
// midpoint of an edge, where two kernels each give (1/3)^4 / sqrt(6): the scale
// is 81 sqrt(6) / 2. In 3D the maximum is found numerically and the scale is
// rounded down. Both are recomputed by test/simplex.test.ts.
export const SIMPLEX2_SCALE = 99.20433458271867;
export const SIMPLEX3_SCALE = 107.6534853972;

const step = (edge: number, x: number): number => (x >= edge ? 1 : 0);

/** Returns [value, d/dx, d/dy]; value in [-1, 1]. */
export const simplex2d: Noise2 = (x, y, seed) => {
  const s = (x + y) * F2;
  const fi = Math.floor(x + s);
  const fj = Math.floor(y + s);
  const t = (fi + fj) * G2;
  const x0 = x - (fi - t);
  const y0 = y - (fj - t);
  const i1 = step(y0, x0);
  const j1 = 1 - i1;
  const i = fi | 0;
  const j = fj | 0;
  const offs: [number, number, number, number][] = [
    [0, 0, x0, y0],
    [i1, j1, x0 - i1 + G2, y0 - j1 + G2],
    [1, 1, x0 - 1 + 2 * G2, y0 - 1 + 2 * G2],
  ];
  let n = 0;
  let dx = 0;
  let dy = 0;
  for (const [di, dj, px, py] of offs) {
    const tk = 0.5 - px * px - py * py;
    if (tk > 0) {
      const g = unit2(hash2(i + di, j + dj, seed)[0]);
      const gd = g[0] * px + g[1] * py;
      const t2 = tk * tk;
      const t4 = t2 * t2;
      n += t4 * gd;
      const t3gd = 8 * t2 * tk * gd;
      dx += t4 * g[0] - t3gd * px;
      dy += t4 * g[1] - t3gd * py;
    }
  }
  return [SIMPLEX2_SCALE * n, SIMPLEX2_SCALE * dx, SIMPLEX2_SCALE * dy];
};

/** Returns [value, d/dx, d/dy, d/dz]; value in [-1, 1]. */
export const simplex3d: Noise3 = (x, y, z, seed) => {
  const s = (x + y + z) * F3;
  const fi = Math.floor(x + s);
  const fj = Math.floor(y + s);
  const fk = Math.floor(z + s);
  const t = (fi + fj + fk) * G3;
  const x0 = x - (fi - t);
  const y0 = y - (fj - t);
  const z0 = z - (fk - t);
  // Rank the coordinates to pick the simplex (McEwan et al. 2012).
  const gx = step(y0, x0);
  const gy = step(z0, y0);
  const gz = step(x0, z0);
  const lx = 1 - gx;
  const ly = 1 - gy;
  const lz = 1 - gz;
  const i1 = Math.min(gx, lz);
  const j1 = Math.min(gy, lx);
  const k1 = Math.min(gz, ly);
  const i2 = Math.max(gx, lz);
  const j2 = Math.max(gy, lx);
  const k2 = Math.max(gz, ly);
  const i = fi | 0;
  const j = fj | 0;
  const k = fk | 0;
  const offs: [number, number, number, number, number, number][] = [
    [0, 0, 0, x0, y0, z0],
    [i1, j1, k1, x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3],
    [i2, j2, k2, x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3],
    [1, 1, 1, x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3],
  ];
  let n = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  for (const [di, dj, dk, px, py, pz] of offs) {
    const tk = 0.5 - px * px - py * py - pz * pz;
    if (tk > 0) {
      const h = hash3(i + di, j + dj, k + dk, seed);
      const g = unit3(h[0], h[1]);
      const gd = g[0] * px + g[1] * py + g[2] * pz;
      const t2 = tk * tk;
      const t4 = t2 * t2;
      n += t4 * gd;
      const t3gd = 8 * t2 * tk * gd;
      dx += t4 * g[0] - t3gd * px;
      dy += t4 * g[1] - t3gd * py;
      dz += t4 * g[2] - t3gd * pz;
    }
  }
  return [SIMPLEX3_SCALE * n, SIMPLEX3_SCALE * dx, SIMPLEX3_SCALE * dy, SIMPLEX3_SCALE * dz];
};
