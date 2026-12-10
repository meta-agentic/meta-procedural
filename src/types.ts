/** A 2D noise basis: returns [value, d/dx, d/dy]. */
export type Noise2 = (x: number, y: number, seed: number) => [number, number, number];

/** A 3D noise basis: returns [value, d/dx, d/dy, d/dz]. */
export type Noise3 = (
  x: number,
  y: number,
  z: number,
  seed: number,
) => [number, number, number, number];
