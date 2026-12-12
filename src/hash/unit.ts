/**
 * Unit vectors from hash bits without trigonometric built-ins.
 *
 * WGSL only bounds the absolute error of sin and cos by 2^-11, so a noise built
 * on them could differ visibly between GPUs. cossinTurn folds the angle into
 * the first octant exactly and evaluates two fixed polynomials there: add,
 * multiply and floor only.
 */
import { unorm } from './pcg.ts';

// Taylor coefficients of cos(pi f / 2) in f^2 and of sin(pi f / 2) / f in f^2,
// used for f in [0, 1/2]. Truncation error below 1.2e-10 and 1.8e-9; the f32
// result is good to about 1e-7.
const C1 = -1.2337005501361697;
const C2 = 0.25366950790104797;
const C3 = -0.020863480763352957;
const C4 = 0.00091926027483942626;
const C5 = -0.000025202042373060596;
const S0 = 1.5707963267948966;
const S1 = -0.64596409750624617;
const S2 = 0.079692626246167034;
const S3 = -0.0046817541353186866;
const S4 = 0.00016044118478735975;

/**
 * (cos, sin) of 2 pi t, for any real t. Exact at the eight multiples of 1/8
 * turn that are axes (t = 0, 1/4, 1/2, 3/4), and continuous to 2e-9 elsewhere.
 */
export function cossinTurn(t: number): [number, number] {
  const x = (t - Math.floor(t)) * 4;
  const fl = Math.floor(x);
  const q = fl & 3;
  const f = x - fl;
  // Fold the quarter turn at its middle: cos(pi f / 2) = sin(pi (1 - f) / 2).
  const swap = f > 0.5;
  const g = swap ? 1 - f : f;
  const g2 = g * g;
  const pc = 1 + g2 * (C1 + g2 * (C2 + g2 * (C3 + g2 * (C4 + g2 * C5))));
  const ps = g * (S0 + g2 * (S1 + g2 * (S2 + g2 * (S3 + g2 * S4))));
  const c = swap ? ps : pc;
  const s = swap ? pc : ps;
  if (q === 0) return [c, s];
  if (q === 1) return [-s, c];
  if (q === 2) return [-c, -s];
  return [s, -c];
}

/** Unit vector in the plane, uniform in angle. */
export function unit2(h: number): [number, number] {
  return cossinTurn(unorm(h));
}

/** Unit vector on the sphere, uniform in area (z uniform, azimuth uniform). */
export function unit3(h0: number, h1: number): [number, number, number] {
  const z = 2 * unorm(h0) - 1;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  const [c, s] = cossinTurn(unorm(h1));
  return [r * c, r * s, z];
}

/**
 * Unit vector on the 3-sphere, uniform in volume: Hopf coordinates, with the
 * squared radius of the first plane uniform and both angles uniform.
 */
export function unit4(h0: number, h1: number, h2: number): [number, number, number, number] {
  const u = unorm(h0);
  const r1 = Math.sqrt(u);
  const r2 = Math.sqrt(1 - u);
  const [c1, s1] = cossinTurn(unorm(h1));
  const [c2, s2] = cossinTurn(unorm(h2));
  return [r1 * c1, r1 * s1, r2 * c2, r2 * s2];
}
