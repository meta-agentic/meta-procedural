/**
 * The live gallery: one fragment shader that draws twenty tiles, one per
 * function, in the same order and with the same parameters as the static
 * gallery rendered by scripts/render-gallery.ts from the TypeScript reference.
 * The library code comes from the linker; only the tile layout is written here.
 */
import { wgsl } from '../../../src/index.ts';

export const TILE_NAMES = [
  'value', 'gradient', 'simplex', 'fBm (simplex, 6 octaves)',
  'ridged (simplex)', 'slope-damped (gradient)', '3D fBm, animated slice', 'curl noise (line integral)',
  'cellular F1', 'cellular F2', 'cellular F2 − F1', 'cellular cell id',
  'Gabor, oriented', 'Gabor, isotropic', 'phasor, oriented', 'phasor, isotropic, thresholded',
  'value, period 4', 'simplex, period 4', '3D simplex, period 4, animated slice', 'cellular F2 − F1, period 4',
];

export const COLS = 4;
export const ROWS = Math.ceil(TILE_NAMES.length / COLS);
export const GAP = 4;

/** The canvas height that fits ROWS square tiles at a given width, in pixels. */
export const galleryHeight = (width: number): number => {
  const edge = (width - GAP * (COLS + 1)) / COLS;
  return Math.round(ROWS * edge + GAP * (ROWS + 1));
};

const layout = /* wgsl */ `
struct Params {
  size: vec2f,    // canvas size in pixels
  offset: vec2f,  // pan, in noise units
  scale: f32,     // noise units per tile edge, divided by 8
  time: f32,      // seconds, for the animated tiles
  seed: u32,      // added to every tile's seed
  _pad: u32,
}
@group(0) @binding(0) var<uniform> P: Params;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  // One triangle that covers the viewport.
  let xy = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(xy * 2.0 - 1.0, 0.0, 1.0);
}

fn tile_value(t: u32, p: vec2f) -> f32 {
  let s = P.seed;
  let d = vec2f(0.70710678, 0.70710678);
  switch t {
    case 0u: { return 0.5 + 0.5 * mp_value2d(p, 1u + s).x; }
    case 1u: { return 0.5 + 0.5 * mp_gradient2d(p, 1u + s).x; }
    case 2u: { return 0.5 + 0.5 * mp_simplex2d(p, 1u + s).x; }
    case 3u: { return 0.5 + 0.9 * mp_fbm_simplex2d(p / 2.0, 1u + s, 6.0, 2.0, 0.5).x; }
    case 4u: { return 0.5 + 0.5 * mp_ridged_simplex2d(p / 3.0, 2u + s, 6.0, 2.0, 0.5); }
    case 5u: { return 0.5 + 1.2 * mp_damped_gradient2d(p / 2.0, 3u + s, 7.0, 2.0, 0.5); }
    case 6u: { return 0.5 + 0.9 * mp_fbm_simplex3d(vec3f(p / 2.0, 0.37 + 0.15 * P.time), 4u + s, 5.0, 2.0, 0.5).x; }
    case 7u: {
      var q = p;
      var sum = 0.0;
      for (var i = 0; i < 24; i++) {
        let v = mp_curl_simplex2d(q / 3.0, 5u + s);
        q += v / (length(v) + 1e-6) * 0.02;
        sum += mp_value2d(q * 24.0, 6u + s).x;
      }
      return 0.5 + sum / 14.0;
    }
    case 8u: { return mp_cellular2d(p, 7u + s).f1; }
    case 9u: { return mp_cellular2d(p, 7u + s).f2; }
    case 10u: { let c = mp_cellular2d(p, 7u + s); return min(4.0 * (c.f2 - c.f1), 1.0); }
    case 11u: { return f32((mp_cellular2d(p, 7u + s).id >> 8u) & 255u) / 255.0; }
    case 12u: { return 0.5 + mp_gabor2d(p, 8u + s, 2.0, d, 0.6, 8u) / 5.0; }
    case 13u: { return 0.5 + mp_gabor2d_iso(p, 8u + s, 2.0, 0.6, 8u) / 5.0; }
    case 14u: { return 0.5 + 0.5 * mp_phasor2d(p, 9u + s, 2.0, d, 0.6, 8u).y; }
    // Isotropic phasor: only the sign of sin(phi) is needed, which the raw sum carries.
    case 15u: { return select(0.1, 0.9, mp_gabor2d_sum(p, 9u + s, 2.0, vec2f(1.0, 0.0), 0.6, 8u, 1u, 1u).y > 0.0); }
    // Periodic forms with period 4: each tile holds 2 x 2 periods, with no seam.
    case 16u: { return 0.5 + 0.5 * mp_value2d_periodic(p, vec2i(4), 10u + s).x; }
    case 17u: { return 0.5 + 0.5 * mp_simplex2d_periodic(p, vec2i(4), 10u + s).x; }
    case 18u: { return 0.5 + 0.5 * mp_simplex3d_periodic(vec3f(p, 0.37 + 0.15 * P.time), vec3i(4, 4, 0), 10u + s).x; }
    default: { let c = mp_cellular2d_periodic(p, vec2i(4), 11u + s); return min(4.0 * (c.f2 - c.f1), 1.0); }
  }
}

@fragment
fn fs(@builtin(position) frag: vec4f) -> @location(0) vec4f {
  let gap = ${GAP.toFixed(1)};
  let cols = ${COLS.toFixed(1)};
  let rows = ${ROWS.toFixed(1)};
  let edge = (P.size.x - gap * (cols + 1.0)) / cols;
  let q = frag.xy - gap;
  let cell = floor(q / (edge + gap));
  let local = q - cell * (edge + gap);
  if (local.x >= edge || local.y >= edge || cell.x < 0.0 || cell.y < 0.0 || cell.x >= cols || cell.y >= rows) {
    return vec4f(0.08, 0.08, 0.09, 1.0);
  }
  let t = u32(cell.y * cols + cell.x);
  let p = local / edge * 8.0 * P.scale + P.offset;
  let v = clamp(tile_value(t, p), 0.0, 1.0);
  return vec4f(v, v, v, 1.0);
}
`;

export function galleryShader(): string {
  return wgsl(
    'noise/value', 'noise/gradient', 'noise/simplex', 'noise/cellular',
    'fractal/simplex2d', 'fractal/simplex3d', 'fractal/gradient2d',
    'curl/simplex2d', 'sparse/gabor', 'noise/simplex-periodic',
  ) + layout;
}
