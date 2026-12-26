/** A 2D noise basis: returns [value, d/dx, d/dy]. */
export type Noise2 = (x: number, y: number, seed: number) => [number, number, number];

/** A 3D noise basis: returns [value, d/dx, d/dy, d/dz]. */
export type Noise3 = (
  x: number,
  y: number,
  z: number,
  seed: number,
) => [number, number, number, number];

/** A 4D noise basis: returns [value, d/dx, d/dy, d/dz, d/dw]. */
export type Noise4 = (
  x: number,
  y: number,
  z: number,
  w: number,
  seed: number,
) => [number, number, number, number, number];

/** A periodic 2D noise: integer periods px, py (0: that axis is not periodic); returns [value, d/dx, d/dy]. */
export type PeriodicNoise2 = (x: number, y: number, px: number, py: number, seed: number) => [number, number, number];

/** A periodic 3D noise: integer periods px, py, pz (0: that axis is not periodic); returns [value, d/dx, d/dy, d/dz]. */
export type PeriodicNoise3 = (
  x: number,
  y: number,
  z: number,
  px: number,
  py: number,
  pz: number,
  seed: number,
) => [number, number, number, number];

/**
 * A 2D noise in split coordinates (ADR 0007): the point is cell + fraction on
 * each axis, the cell an i32 and the fraction in [0, 1]. Returns [value, d/dx, d/dy].
 */
export type SplitNoise2 = (ix: number, iy: number, fx: number, fy: number, seed: number) => [number, number, number];

/** A 3D noise in split coordinates. Returns [value, d/dx, d/dy, d/dz]. */
export type SplitNoise3 = (
  ix: number,
  iy: number,
  iz: number,
  fx: number,
  fy: number,
  fz: number,
  seed: number,
) => [number, number, number, number];
