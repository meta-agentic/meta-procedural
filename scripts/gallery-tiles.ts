/**
 * The twenty gallery tiles, evaluated with the TypeScript reference. The static
 * gallery (scripts/render-gallery.ts) draws them; the live gallery's shader
 * (docs/.vitepress/theme/gallery-shader.ts) draws the same functions with the
 * same seeds and parameters, and conformance/gallery.ts checks that it does.
 */
import {
  cellular2d,
  cellular2dPeriodic,
  curl2d,
  damped2d,
  fbm2d,
  fbm3d,
  gabor2d,
  gradient2d,
  phasor2d,
  ridged2d,
  simplex2d,
  simplex2dPeriodic,
  simplex3d,
  simplex3dPeriodic,
  value2d,
  value2dPeriodic,
} from '../src/index.ts';

/** A tile maps a point of [0, 8)^2 to a grey level in [0, 1]. */
export const GALLERY_TILES: ((x: number, y: number) => number)[] = [
  // Row 1: the three lattice bases, and five octaves of fBm.
  (x, y) => 0.5 + 0.5 * value2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.5 * gradient2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.5 * simplex2d(x, y, 1)[0],
  (x, y) => 0.5 + 0.9 * fbm2d(simplex2d, x / 2, y / 2, 1, { octaves: 6 })[0],
  // Row 2: fractal variants and a slice of 3D fBm.
  (x, y) => 0.5 + 0.5 * ridged2d(simplex2d, x / 3, y / 3, 2, { octaves: 6 }),
  (x, y) => 0.5 + 1.2 * damped2d(gradient2d, x / 2, y / 2, 3, { octaves: 7 }),
  (x, y) => 0.5 + 0.9 * fbm3d(simplex3d, x / 2, y / 2, 0.37, 4, { octaves: 5 })[0],
  (x, y) => {
    // Curl noise, drawn by line integral convolution of a value-noise texture.
    let px = x;
    let py = y;
    let sum = 0;
    for (let i = 0; i < 24; i++) {
      const v = curl2d(simplex2d, px / 3, py / 3, 5);
      const n = Math.hypot(v[0], v[1]) + 1e-6;
      px += (v[0] / n) * 0.02;
      py += (v[1] / n) * 0.02;
      sum += value2d(px * 24, py * 24, 6)[0];
    }
    return 0.5 + sum / 14;
  },
  // Row 3: cellular.
  (x, y) => cellular2d(x, y, 7).f1,
  (x, y) => cellular2d(x, y, 7).f2,
  (x, y) => {
    const c = cellular2d(x, y, 7);
    return Math.min(4 * (c.f2 - c.f1), 1);
  },
  (x, y) => ((cellular2d(x, y, 7).id >>> 8) & 0xff) / 255,
  // Row 4: sparse convolution.
  (x, y) => 0.5 + gabor2d(x, y, 8, { frequency: 2, bandwidth: 0.6, direction: [Math.SQRT1_2, Math.SQRT1_2] }) / 5,
  (x, y) => 0.5 + gabor2d(x, y, 8, { frequency: 2, bandwidth: 0.6 }) / 5,
  (x, y) => 0.5 + 0.5 * phasor2d(x, y, 9, { frequency: 2, bandwidth: 0.6, direction: [Math.SQRT1_2, Math.SQRT1_2] })[1],
  (x, y) => (phasor2d(x, y, 9, { frequency: 2, bandwidth: 0.6 })[1] > 0 ? 0.9 : 0.1),
  // Row 5: periodic forms with period 4, so each tile holds 2 x 2 periods with no seam.
  (x, y) => 0.5 + 0.5 * value2dPeriodic(x, y, 4, 4, 10)[0],
  (x, y) => 0.5 + 0.5 * simplex2dPeriodic(x, y, 4, 4, 10)[0],
  (x, y) => 0.5 + 0.5 * simplex3dPeriodic(x, y, 0.37, 4, 4, 0, 10)[0],
  (x, y) => {
    const c = cellular2dPeriodic(x, y, 4, 4, 11);
    return Math.min(4 * (c.f2 - c.f1), 1);
  },
];
