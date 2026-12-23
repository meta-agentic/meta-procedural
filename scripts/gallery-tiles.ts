/**
 * The thirty-six gallery tiles, evaluated with the TypeScript reference. The static
 * gallery (scripts/render-gallery.ts) draws them; the live gallery's shader
 * (docs/.vitepress/theme/gallery-shader.ts) draws the same functions with the
 * same seeds and parameters, and conformance/gallery.ts checks that it does.
 */
import {
  cellular2d,
  cellular2dPeriodic,
  catmullRom,
  clamp,
  curl2d,
  damped2d,
  fbm2d,
  fbm3d,
  filteredFbm2d,
  filteredGradient2d,
  filteredPulseTrain,
  gabor2d,
  gradient2d,
  lodOctaves,
  fractalAmplitude,
  BAND_EDGE_GRADIENT,
  phasor2d,
  pulseTrain,
  ridged2d,
  simplex2d,
  simplex2dPeriodic,
  simplex3d,
  simplex3dPeriodic,
  simplex4d,
  value2d,
  value2dPeriodic,
  warp2d,
  warpStretch2d,
  sdfBox,
  sdfSphere,
  sdfPlane,
  sdfUnion,
  sdfSmoothUnion,
  sdfDisplace,
  sdfUnit,
  sdfNormal,
  sdfAmbientOcclusion,
  shadowBegin,
  shadowStep,
  traceBegin,
  traceStep,
  fbmGradientBound,
  GRADIENT_BOUND_SIMPLEX3D,
  TRACE_MARCHING,
  TRACE_MISS,
} from '../src/index.ts';
import type { Sdf } from '../src/index.ts';

const SPLINE_KNOTS = [0, 0, 0.08, 0.42, 0.5, 0.92, 1, 1];
const WARP = { amplitude: 1.5, frequency: 0.35, octaves: 2 };
const FBM5 = { octaves: 5 };

/** Row 9's distance field: a box blended with a sphere on a ground plane, optionally displaced by fBm. */
function shapeScene(x: number, y: number, z: number, rough: boolean): Sdf {
  let shape = sdfSmoothUnion(sdfBox(x, y, z, 0.9, 0.45, 0.7), sdfSphere(x - 0.7, y - 0.25, z, 0.6), 0.3);
  if (rough) {
    const bound = 3 * fbmGradientBound(GRADIENT_BOUND_SIMPLEX3D, 3, 2, 0.5);
    shape = sdfUnit(sdfDisplace(shape, fbm3d(simplex3d, 3 * x, 3 * y, 3 * z, 20, { octaves: 3 })[0], 0.08, bound));
  }
  return sdfUnion(shape, sdfPlane(x, y, z, 0, 1, 0, -0.6));
}

/** Row 9's tile: the scene traced from a fixed camera, lit, or shown as field evaluations per ray. */
function shapeTile(px: number, py: number, rough: boolean, count: boolean): number {
  const u = (px - 4) / 4;
  const v = (py - 4) / 4;
  const fl = Math.hypot(1, 4.5);
  const forward = [0, -1 / fl, 4.5 / fl];
  const up = [0, forward[2]!, -forward[1]!];
  const r = [1.8 * forward[0]! + u, 1.8 * forward[1]! - v * up[1]!, 1.8 * forward[2]! - v * up[2]!];
  const rl = Math.hypot(r[0]!, r[1]!, r[2]!);
  const ray = r.map((c) => c / rl);
  const origin = [0, 1.2, -4.5];
  const scene = (x: number, y: number, z: number): Sdf => shapeScene(x, y, z, rough);
  let tr = traceBegin(0);
  let evaluations = 0;
  for (let i = 0; i < 96 && tr.status === TRACE_MARCHING; i++) {
    tr = traceStep(tr, scene(origin[0]! + tr.t * ray[0]!, origin[1]! + tr.t * ray[1]!, origin[2]! + tr.t * ray[2]!), 20, 0.002, 0.001);
    evaluations++;
  }
  if (count) return evaluations / 96;
  if (tr.status === TRACE_MISS) return 0.8;
  const hit = origin.map((c, k) => c + tr.t * ray[k]!);
  const normal = sdfNormal(scene, hit[0]!, hit[1]!, hit[2]!, 0.002);
  const light = [0.48795003647426655, 0.7807200583588265, -0.39036002917941326];
  const from = hit.map((c, k) => c + 0.02 * normal[k]!);
  let sh = shadowBegin(0.02);
  for (let i = 0; i < 32 && sh.status === TRACE_MARCHING; i++) {
    sh = shadowStep(sh, scene(from[0]! + sh.t * light[0]!, from[1]! + sh.t * light[1]!, from[2]! + sh.t * light[2]!), 8, 10, 0.001);
  }
  const ambient = sdfAmbientOcclusion(scene, hit[0]!, hit[1]!, hit[2]!, normal[0], normal[1], normal[2], 0.4);
  const diffuse = Math.max(normal[0] * light[0]! + normal[1] * light[1]! + normal[2] * light[2]!, 0);
  return 0.08 + 0.92 * ambient * (0.25 + 0.75 * diffuse * Math.min(sh.light, 1));
}

/** A tile maps a point of [0, 8)^2, and the width of a pixel in the same units, to a grey level in [0, 1]. */
export const GALLERY_TILES: ((x: number, y: number, pix: number) => number)[] = [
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
  // Row 6: 4D simplex, and the utility math. The zone plate has stripes of the
  // phase 2 (x^2 + y^2), whose frequency 4 |p| grows without bound: sampled at a
  // point it aliases, averaged over the pixel's footprint it fades to grey.
  (x, y) => 0.5 + 0.5 * simplex4d(x, y, 0.5, 0.37, 12)[0],
  (x, y) => pulseTrain(2 * (x * x + y * y), 1, 0.5),
  (x, y, pix) => filteredPulseTrain(2 * (x * x + y * y), 1, 0.5, 4 * Math.hypot(x, y) * pix),
  (x, y) => {
    const v = clamp(0.5 + 0.9 * fbm2d(simplex2d, x / 2, y / 2, 13, { octaves: 6 })[0], 0, 1) * 5;
    const span = Math.min(Math.floor(v), 4);
    const k = SPLINE_KNOTS;
    return catmullRom(k[span]!, k[span + 1]!, k[span + 2]!, k[span + 3]!, v - span);
  },
  // Row 7: one domain warp, used four ways: a noise seen through it, how much
  // it stretches, a cellular pattern seen through it, and stripes filtered
  // with the footprint the Jacobian gives.
  (x, y) => {
    const w = warp2d(simplex2d, x, y, 14, WARP);
    return 0.5 + 0.9 * fbm2d(simplex2d, w.x / 2, w.y / 2, 15, { octaves: 6 })[0];
  },
  (x, y) => warpStretch2d(warp2d(simplex2d, x, y, 14, WARP).jacobian) / 4,
  (x, y) => {
    const w = warp2d(simplex2d, x, y, 14, WARP);
    const c = cellular2d(w.x, w.y, 7);
    return Math.min(4 * (c.f2 - c.f1), 1);
  },
  (x, y, pix) => {
    const w = warp2d(simplex2d, x, y, 14, WARP);
    return filteredPulseTrain(3 * w.x, 1, 0.5, 3 * Math.hypot(w.jacobian[0], w.jacobian[1]) * pix);
  },
  // Row 8: fBm of gradient noise seen through q = p |p| / 2, which compresses it
  // away from the origin: a pixel covers a width |p| pix of q. Sampled at a
  // point it aliases; with the octave count clamped it loses its detail early;
  // averaged over the pixel (and over twice the pixel) it fades as a mean does.
  (x, y) => {
    const r = Math.hypot(x, y);
    return 0.5 + 0.9 * fbm2d(gradient2d, 0.5 * x * r, 0.5 * y * r, 16, FBM5)[0];
  },
  (x, y, pix) => {
    const r = Math.hypot(x, y);
    const n = lodOctaves(r * pix, 2, 5, BAND_EDGE_GRADIENT);
    return 0.5 + 0.9 * (fractalAmplitude(n, 0.5) / fractalAmplitude(5, 0.5)) * fbm2d(gradient2d, 0.5 * x * r, 0.5 * y * r, 16, { octaves: n })[0];
  },
  (x, y, pix) => {
    const r = Math.hypot(x, y);
    return 0.5 + 0.9 * filteredFbm2d(filteredGradient2d, 0.5 * x * r, 0.5 * y * r, r * pix, 16, FBM5)[0];
  },
  (x, y, pix) => {
    const r = Math.hypot(x, y);
    return 0.5 + 0.9 * filteredFbm2d(filteredGradient2d, 0.5 * x * r, 0.5 * y * r, 2 * r * pix, 16, FBM5)[0];
  },
  // Row 9: a distance field, sphere-traced: lit, and as the number of field
  // evaluations each ray spent; then the same shape displaced by fBm.
  (x, y) => shapeTile(x, y, false, false),
  (x, y) => shapeTile(x, y, false, true),
  (x, y) => shapeTile(x, y, true, false),
  (x, y) => shapeTile(x, y, true, true),
];
