/**
 * 4D simplex noise with analytic gradient: a solid texture animated through
 * its fourth coordinate, or a 3D noise that loops in time when sampled on a
 * circle in two of its coordinates.
 *
 * The lattice is the A4* lattice of Perlin (2001) and Gustavson (2005): skew
 * by F4 = (sqrt(5) - 1) / 4, pick one of the 24 simplices of the unit cell by
 * ranking the four fractional coordinates, unskew by G4 = (5 - sqrt(5)) / 20.
 * The least squared height of those simplices is 1/2, so the kernel is
 * (1/2 - r^2)^4 as in 2D and 3D and the noise is C2 everywhere.
 */
import { hash4 } from '../hash/pcg.ts';
import { unit4 } from '../hash/unit.ts';
import type { Noise4 } from '../types.ts';

const F4 = 0.30901699437494745; // (sqrt(5) - 1) / 4
const G4 = 0.1381966011250105; // (5 - sqrt(5)) / 20

// 1 / max over the simplex of sum_k (1/2 - |d_k|^2)^4 |d_k|, found numerically
// and rounded down. Recomputed by test/simplex4d.test.ts.
export const SIMPLEX4_SCALE = 108.567826464;

const step = (edge: number, x: number): number => (x >= edge ? 1 : 0);

/** Returns [value, d/dx, d/dy, d/dz, d/dw]; value in [-1, 1]. */
export const simplex4d: Noise4 = (x, y, z, w, seed) => {
  const s = (x + y + z + w) * F4;
  const fi = Math.floor(x + s);
  const fj = Math.floor(y + s);
  const fk = Math.floor(z + s);
  const fl = Math.floor(w + s);
  const t = (fi + fj + fk + fl) * G4;
  const x0 = x - (fi - t);
  const y0 = y - (fj - t);
  const z0 = z - (fk - t);
  const w0 = w - (fl - t);
  // Rank each coordinate by the number of others it exceeds; a tie goes to the
  // earlier coordinate, so the ranks are always a permutation of 0..3.
  const xy = step(y0, x0);
  const xz = step(z0, x0);
  const xw = step(w0, x0);
  const yz = step(z0, y0);
  const yw = step(w0, y0);
  const zw = step(w0, z0);
  const rx = xy + xz + xw;
  const ry = 1 - xy + yz + yw;
  const rz = 2 - xz - yz + zw;
  const rw = 3 - xw - yw - zw;
  const i = fi | 0;
  const j = fj | 0;
  const k = fk | 0;
  const l = fl | 0;
  let n = 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;
  let dw = 0;
  // Corner m steps along the coordinates of rank >= 4 - m.
  for (let m = 0; m < 5; m++) {
    const edge = 3.5 - m;
    const di = step(edge, rx);
    const dj = step(edge, ry);
    const dk = step(edge, rz);
    const dl = step(edge, rw);
    const ox = x0 - di + m * G4;
    const oy = y0 - dj + m * G4;
    const oz = z0 - dk + m * G4;
    const ow = w0 - dl + m * G4;
    const tk = 0.5 - ox * ox - oy * oy - oz * oz - ow * ow;
    if (tk > 0) {
      const h = hash4(i + di, j + dj, k + dk, l + dl, seed);
      const g = unit4(h[0], h[1], h[2]);
      const gd = g[0] * ox + g[1] * oy + g[2] * oz + g[3] * ow;
      const t2 = tk * tk;
      const t4 = t2 * t2;
      n += t4 * gd;
      const t3gd = 8 * t2 * tk * gd;
      dx += t4 * g[0] - t3gd * ox;
      dy += t4 * g[1] - t3gd * oy;
      dz += t4 * g[2] - t3gd * oz;
      dw += t4 * g[3] - t3gd * ow;
    }
  }
  const c = SIMPLEX4_SCALE;
  return [c * n, c * dx, c * dy, c * dz, c * dw];
};
