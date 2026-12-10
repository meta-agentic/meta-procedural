/**
 * Curl noise (Bridson, Houriham and Nordenstam 2007): the curl of a noise
 * potential is divergence-free, so it moves particles like an incompressible
 * flow. Computed from the analytic gradients of the basis, with no differencing.
 */
import type { Noise2, Noise3 } from '../types.ts';

/** 2D: the potential is a scalar psi; the field is (d psi/dy, -d psi/dx). */
export function curl2d(basis: Noise2, x: number, y: number, seed: number): [number, number] {
  const n = basis(x, y, seed);
  return [n[2], -n[1]];
}

/** 3D: the potential is three independent noises, with seeds seed, seed+1, seed+2. */
export function curl3d(basis: Noise3, x: number, y: number, z: number, seed: number): [number, number, number] {
  const a = basis(x, y, z, seed >>> 0);
  const b = basis(x, y, z, (seed + 1) >>> 0);
  const c = basis(x, y, z, (seed + 2) >>> 0);
  return [c[2] - b[3], a[3] - c[1], b[1] - a[2]];
}
