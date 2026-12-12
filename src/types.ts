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
