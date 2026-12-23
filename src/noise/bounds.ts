/**
 * Gradient bounds of the lattice noises: the largest length the gradient of
 * each basis can have, at any point and for any seed.
 *
 * They are what a distance field needs to be displaced by noise and still be
 * traced safely (ADR 0006): sdfDisplace(shape, n, amplitude, bound) declares a
 * Lipschitz bound of lip + |amplitude| * bound. A noise sampled at k * p has k
 * times the bound.
 *
 * Each is the maximum, over the position in a cell and the direction, of the
 * derivative the basis would have with the worst possible data at its lattice
 * points; the hashed data of a seed are one choice among those, so no seed
 * exceeds it. Derived by scripts/gradient-bounds.ts (npm run bounds) and
 * rounded up. The periodic forms of value and gradient noise use the same cell
 * and have the same bound.
 */

/** value2d and value3d: 2 * max fade' = 15/4, reached along an axis. */
export const GRADIENT_BOUND_VALUE = 3.75;
export const GRADIENT_BOUND_GRADIENT2D = 2.9262;
export const GRADIENT_BOUND_GRADIENT3D = 3.2243;
/** simplex2d: 3 sqrt(6). */
export const GRADIENT_BOUND_SIMPLEX2D = 7.3485;
export const GRADIENT_BOUND_SIMPLEX3D = 7.8027;
