/**
 * Cellular (Worley 1996) noise: one jittered feature point per lattice cell.
 * F1 and F2 are the Euclidean distances to the nearest and second-nearest point.
 *
 * The search covers the 3x3 (3x3x3) block of cells around the sample, and both
 * distances are saturated at 1, the lattice spacing. A feature point outside the
 * block is at least 1 away, so min(F, 1) is exact: the function returned is
 * continuous everywhere, which the unsaturated 3x3 search is not (it misses a
 * nearer point two cells away about once in two million samples, and jumps on
 * cell edges). F1 reaches 1 in fewer than one sample in a thousand.
 */
import { hash2, hash3, unorm, wrap } from '../hash/pcg.ts';

export interface Cellular {
  /** Distance to the nearest feature point, saturated at 1. In [0, 1]. */
  f1: number;
  /** Distance to the second-nearest feature point, saturated at 1. f1 <= f2 <= 1. */
  f2: number;
  /** A u32 that identifies the nearest feature point's cell (the nearest in the block, where f1 = 1). */
  id: number;
}

export function cellular2d(x: number, y: number, seed: number): Cellular {
  return cellular2dPeriodic(x, y, 0, 0, seed);
}

/**
 * cellular2d with integer periods px, py (0: that axis is not periodic). The
 * feature points repeat with the lattice, so F1, F2 and id repeat too; with
 * periods 0 it is cellular2d.
 */
export function cellular2dPeriodic(x: number, y: number, px: number, py: number, seed: number): Cellular {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const fx = x - fx0;
  const fy = y - fy0;
  let d1 = 1e30;
  let d2 = 1e30;
  let id = 0;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const h = hash2(wrap(ix + di, px), wrap(iy + dj, py), seed);
      const rx = di + unorm(h[0]) - fx;
      const ry = dj + unorm(h[1]) - fy;
      const d = rx * rx + ry * ry;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = h[2];
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return { f1: Math.min(Math.sqrt(d1), 1), f2: Math.min(Math.sqrt(d2), 1), id };
}

export function cellular3d(x: number, y: number, z: number, seed: number): Cellular {
  return cellular3dPeriodic(x, y, z, 0, 0, 0, seed);
}

/** cellular3d with integer periods px, py, pz (0: that axis is not periodic). */
export function cellular3dPeriodic(
  x: number,
  y: number,
  z: number,
  px: number,
  py: number,
  pz: number,
  seed: number,
): Cellular {
  const fx0 = Math.floor(x);
  const fy0 = Math.floor(y);
  const fz0 = Math.floor(z);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const iz = fz0 | 0;
  const fx = x - fx0;
  const fy = y - fy0;
  const fz = z - fz0;
  let d1 = 1e30;
  let d2 = 1e30;
  let id = 0;
  for (let dk = -1; dk <= 1; dk++) {
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const h = hash3(wrap(ix + di, px), wrap(iy + dj, py), wrap(iz + dk, pz), seed);
        const rx = di + unorm(h[0]) - fx;
        const ry = dj + unorm(h[1]) - fy;
        const rz = dk + unorm(h[2]) - fz;
        const d = rx * rx + ry * ry + rz * rz;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = h[3];
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  return { f1: Math.min(Math.sqrt(d1), 1), f2: Math.min(Math.sqrt(d2), 1), id };
}
