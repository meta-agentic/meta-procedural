/**
 * Operators on the domain of a distance field (ADR 0006): they change where
 * the field is evaluated, and state what that does to its Lipschitz bound.
 */
import type { Sdf } from './sdf.ts';

type Field = (x: number, y: number, z: number) => Sdf;

/** One axis of a repetition: the cell index of candidate `near` (0 own cell, 1 the neighbour the point leans towards). */
function repeatAxis(v: number, period: number, near: number): number {
  if (!(period > 0)) return 0;
  const id = Math.floor(v / period + 0.5);
  if (near === 0) return id;
  return v - period * id >= 0 ? id + 1 : id - 1;
}

/**
 * Repetition with period (px, py, pz); a period of 0 leaves that axis alone.
 * Returns candidate k of the point: its coordinates in a cell's own frame
 * (x, y, z) and that cell's index (ix, iy, iz). Bit 0 of k chooses, along x,
 * between the point's own cell and the neighbour it leans towards; bits 1 and
 * 2 do the same along y and z.
 *
 * The union of the shape over the candidates (all 8, or those whose bits lie
 * on repeated axes) is the exact distance to the repeated shape, provided the
 * copies are identical and the shape fits in its cell, |coordinate| <=
 * period / 2. Folding the point into its own cell alone (k = 0) overestimates
 * for a shape that is not symmetric about the cell walls, and is not a bound.
 * The cell index is for varying colour or material, not the shape.
 */
export function repeatCandidate(x: number, y: number, z: number, px: number, py: number, pz: number, k: number): { x: number; y: number; z: number; ix: number; iy: number; iz: number } {
  const ix = repeatAxis(x, px, k & 1);
  const iy = repeatAxis(y, py, (k >> 1) & 1);
  const iz = repeatAxis(z, pz, (k >> 2) & 1);
  return { x: x - px * ix, y: y - py * iy, z: z - pz * iz, ix, iy, iz };
}

/** The repeated shape: the union over the candidates of repeatCandidate. Bound unchanged; exact if the shape is. */
export function sdfRepeat(field: Field, x: number, y: number, z: number, px: number, py: number, pz: number): Sdf {
  const skip = (px > 0 ? 0 : 1) | (py > 0 ? 0 : 2) | (pz > 0 ? 0 : 4);
  let d = Infinity;
  let lip = 0;
  for (let k = 0; k < 8; k++) {
    if (k & skip) continue;
    const c = repeatCandidate(x, y, z, px, py, pz, k);
    const v = field(c.x, c.y, c.z);
    d = Math.min(d, v[0]);
    lip = Math.max(lip, v[1]);
  }
  return [d, lip];
}

/**
 * A shape stretched by (sx, sy, sz), all positive: pass the field's value at
 * (x / sx, y / sy, z / sz). The distance is multiplied by the smallest factor,
 * which keeps the bound; the result is a bound, not an exact distance, unless
 * the three factors are equal.
 */
export function sdfStretch(a: Sdf, sx: number, sy: number, sz: number): Sdf {
  return [a[0] * Math.min(sx, sy, sz), a[1]];
}

/**
 * A field evaluated at a warped point q(p): pass the field's value at q and a
 * bound of the largest singular value of dq/dp over the whole domain. Bound:
 * lip * stretchBound.
 */
export function sdfWarp(a: Sdf, stretchBound: number): Sdf {
  return [a[0], a[1] * stretchBound];
}

/**
 * The stretch bound of q = p + amplitude * n(frequency * p), n a vector of
 * `dimensions` independent noises whose gradients are no longer than
 * gradientBound (noise/bounds, or fbmGradientBound for the fBm that warp2d and
 * warp3d use): 1 + sqrt(dimensions) * amplitude * frequency * gradientBound.
 * The Jacobian is I + amplitude * frequency * N with the rows of N the
 * gradients, and the spectral norm of N is at most its Frobenius norm.
 */
export function warpStretchBound(dimensions: number, amplitude: number, frequency: number, gradientBound: number): number {
  return 1 + Math.sqrt(dimensions) * Math.abs(amplitude * frequency) * gradientBound;
}
