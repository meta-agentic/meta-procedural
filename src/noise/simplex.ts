/**
 * Simplex noise (Perlin 2001; Gustavson 2005) with analytic gradient.
 *
 * The kernel is (1/2 - r^2)^4 in both 2D and 3D. 1/2 is the squared height of
 * the simplex in both dimensions, so each kernel vanishes, with three zero
 * derivatives, before it reaches the opposite face: the noise is C2 everywhere.
 */
import { hash2, hash3, wrap } from '../hash/pcg.ts';
import { unit2, unit3 } from '../hash/unit.ts';
import type { Noise2, Noise3, PeriodicNoise2, PeriodicNoise3 } from '../types.ts';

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
  // Rank each coordinate by the number of others it exceeds; a tie goes to the
  // earlier coordinate, so the ranks are always a permutation of 0, 1, 2. (The
  // cyclic comparison x>=y, y>=z, z>=x is not: on x0 = y0 = z0 it picks the
  // first and last corners twice.)
  const xy = step(y0, x0);
  const xz = step(z0, x0);
  const yz = step(z0, y0);
  const rx = xy + xz;
  const ry = 1 - xy + yz;
  const rz = 2 - xz - yz;
  const i1 = step(1.5, rx);
  const j1 = step(1.5, ry);
  const k1 = step(1.5, rz);
  const i2 = step(0.5, rx);
  const j2 = step(0.5, ry);
  const k2 = step(0.5, rz);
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

/*
 * Periodic simplex noise (after Gustavson and McEwan 2022, "Tiling simplex
 * noise and flow noise in two and three dimensions", JCGT 11(1)).
 *
 * The lattices of simplex2d and simplex3d are not periodic along the axes, so
 * the periodic forms use lattices that are:
 *
 *   2D: vertices (i - j/2, j). Triangles of base 1 and height 1; squared
 *       heights 0.8, 0.8 and 1, so the kernel is (0.8 - r^2)^4. Periodic with
 *       any integer period in x and any even period in y.
 *   3D: vertices M^-1 i, M = [[0,1,1],[1,0,1],[1,1,0]], the simplex3d lattice
 *       reoriented. Squared heights 0.5, kernel (1/2 - r^2)^4. Periodic with
 *       any integer period on each axis.
 *
 * A vertex is wrapped in integer arithmetic before it is hashed, so the noise
 * repeats exactly. With periods 0 these are aperiodic noises of the same
 * character as simplex2d and simplex3d, but not equal to them.
 */

// 1 / max over a triangle of sum_k (0.8 - |d_k|^2)^4 |d_k|: reached at the
// midpoint of a unit edge, where two kernels each give 0.55^4 / 2.
export const SIMPLEX2_PERIODIC_SCALE = 160000 / 14641;

/** A 2D lattice vertex (i, j), wrapped to its representative in the period cell. */
function wrapVertex2(i: number, j: number, px: number, py: number): [number, number] {
  // Moving j by a multiple k of py moves the vertex by (k py / 2) in i.
  const jw = wrap(j, py);
  let iw = i - (j - jw) / 2;
  // Then wrap the doubled x coordinate 2i - j into [0, 2 px).
  const x2 = 2 * iw - jw;
  iw -= (x2 - wrap(x2, 2 * px)) / 2;
  return [iw, jw];
}

/**
 * Simplex noise with period px along x and py along y (py even; 0 leaves an
 * axis non-periodic). Returns [value, d/dx, d/dy]; value in [-1, 1].
 */
export const simplex2dPeriodic: PeriodicNoise2 = (x, y, px, py, seed) => {
  const u = x + 0.5 * y;
  const fi = Math.floor(u);
  const fj = Math.floor(y);
  const i = fi | 0;
  const j = fj | 0;
  // Offset from the base vertex (i - j/2, j) to the sample.
  const x0 = x - (fi - 0.5 * fj);
  const y0 = y - fj;
  const i1 = step(y - fj, u - fi);
  const j1 = 1 - i1;
  const offs: [number, number, number, number][] = [
    [0, 0, x0, y0],
    [i1, j1, x0 - i1 + 0.5 * j1, y0 - j1],
    [1, 1, x0 - 0.5, y0 - 1],
  ];
  let n = 0;
  let dx = 0;
  let dy = 0;
  for (const [di, dj, ox, oy] of offs) {
    const tk = 0.8 - ox * ox - oy * oy;
    if (tk > 0) {
      const [hi, hj] = wrapVertex2(i + di, j + dj, px, py);
      const g = unit2(hash2(hi, hj, seed)[0]);
      const gd = g[0] * ox + g[1] * oy;
      const t2 = tk * tk;
      const t4 = t2 * t2;
      n += t4 * gd;
      const t3gd = 8 * t2 * tk * gd;
      dx += t4 * g[0] - t3gd * ox;
      dy += t4 * g[1] - t3gd * oy;
    }
  }
  const k = SIMPLEX2_PERIODIC_SCALE;
  return [k * n, k * dx, k * dy];
};

/** A 3D lattice vertex i (vertex M^-1 i), wrapped to its representative in the period cell. */
function wrapVertex3(a: number, b: number, c: number, px: number, py: number, pz: number): [number, number, number] {
  // Twice the vertex position is an integer vector whose components share a parity;
  // wrapping each by an even 2p keeps that parity, so the halves below are exact.
  const vx = wrap(-a + b + c, 2 * px);
  const vy = wrap(a - b + c, 2 * py);
  const vz = wrap(a + b - c, 2 * pz);
  return [(vy + vz) / 2, (vx + vz) / 2, (vx + vy) / 2];
}

/**
 * Simplex noise with integer periods px, py, pz (0 leaves an axis
 * non-periodic). Returns [value, d/dx, d/dy, d/dz]; value in [-1, 1].
 */
export const simplex3dPeriodic: PeriodicNoise3 = (x, y, z, px, py, pz, seed) => {
  const u = y + z;
  const v = x + z;
  const w = x + y;
  const fi = Math.floor(u);
  const fj = Math.floor(v);
  const fk = Math.floor(w);
  const i = fi | 0;
  const j = fj | 0;
  const k = fk | 0;
  const fu = u - fi;
  const fv = v - fj;
  const fw = w - fk;
  // Offset from the base vertex M^-1 (i, j, k) to the sample.
  const x0 = x - 0.5 * (-fi + fj + fk);
  const y0 = y - 0.5 * (fi - fj + fk);
  const z0 = z - 0.5 * (fi + fj - fk);
  // Rank the fractional parts to pick the simplex, as in simplex3d.
  const uv = step(fv, fu);
  const uw = step(fw, fu);
  const vw = step(fw, fv);
  const ru = uv + uw;
  const rv = 1 - uv + vw;
  const rw = 2 - uw - vw;
  const o1: [number, number, number] = [step(1.5, ru), step(1.5, rv), step(1.5, rw)];
  const o2: [number, number, number] = [step(0.5, ru), step(0.5, rv), step(0.5, rw)];
  const corners: [number, number, number][] = [[0, 0, 0], o1, o2, [1, 1, 1]];
  let n = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  for (const [di, dj, dk] of corners) {
    // M^-1 (di, dj, dk), the corner's position relative to the base vertex.
    const ox = x0 - 0.5 * (-di + dj + dk);
    const oy = y0 - 0.5 * (di - dj + dk);
    const oz = z0 - 0.5 * (di + dj - dk);
    const tk = 0.5 - ox * ox - oy * oy - oz * oz;
    if (tk > 0) {
      const [ha, hb, hc] = wrapVertex3(i + di, j + dj, k + dk, px, py, pz);
      const h = hash3(ha, hb, hc, seed);
      const g = unit3(h[0], h[1]);
      const gd = g[0] * ox + g[1] * oy + g[2] * oz;
      const t2 = tk * tk;
      const t4 = t2 * t2;
      n += t4 * gd;
      const t3gd = 8 * t2 * tk * gd;
      dx += t4 * g[0] - t3gd * ox;
      dy += t4 * g[1] - t3gd * oy;
      dz += t4 * g[2] - t3gd * oz;
    }
  }
  const s = SIMPLEX3_SCALE;
  return [s * n, s * dx, s * dy, s * dz];
};
