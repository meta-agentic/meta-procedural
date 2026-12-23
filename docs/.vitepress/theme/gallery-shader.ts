/**
 * The live gallery: one fragment shader that draws thirty-two tiles, one per
 * function, in the same order and with the same parameters as the static
 * gallery rendered by scripts/render-gallery.ts from the TypeScript reference.
 * The library code comes from the linker; only the tile layout is written here.
 */
import { wgsl } from '../../../src/index.ts';

/** One entry per tile, in drawing order: what it shows, and the WGSL function it draws. */
export const TILES: { name: string; fn: string }[] = [
  { name: 'value', fn: 'mp_value2d' },
  { name: 'gradient', fn: 'mp_gradient2d' },
  { name: 'simplex', fn: 'mp_simplex2d' },
  { name: 'fBm (simplex, 6 octaves)', fn: 'mp_fbm_simplex2d' },
  { name: 'ridged (simplex)', fn: 'mp_ridged_simplex2d' },
  { name: 'slope-damped (gradient)', fn: 'mp_damped_gradient2d' },
  { name: '3D fBm, animated slice', fn: 'mp_fbm_simplex3d' },
  { name: 'curl noise (line integral)', fn: 'mp_curl_simplex2d' },
  { name: 'cellular F1', fn: 'mp_cellular2d' },
  { name: 'cellular F2', fn: 'mp_cellular2d' },
  { name: 'cellular F2 − F1', fn: 'mp_cellular2d' },
  { name: 'cellular cell id', fn: 'mp_cellular2d' },
  { name: 'Gabor, oriented', fn: 'mp_gabor2d' },
  { name: 'Gabor, isotropic', fn: 'mp_gabor2d_iso' },
  { name: 'phasor, oriented', fn: 'mp_phasor2d' },
  { name: 'phasor, isotropic, thresholded', fn: 'mp_gabor2d_sum' },
  { name: 'value, period 4', fn: 'mp_value2d_periodic' },
  { name: 'simplex, period 4', fn: 'mp_simplex2d_periodic' },
  { name: '3D simplex, period 4, animated slice', fn: 'mp_simplex3d_periodic' },
  { name: 'cellular F2 − F1, period 4', fn: 'mp_cellular2d_periodic' },
  { name: '4D simplex, animated through w', fn: 'mp_simplex4d' },
  { name: 'zone plate, point-sampled', fn: 'mp_pulse_train' },
  { name: 'zone plate, box-filtered', fn: 'mp_filtered_pulse_train' },
  { name: 'fBm through a spline', fn: 'mp_catmull_rom' },
  { name: 'fBm warped by fBm', fn: 'mp_warp_simplex2d' },
  { name: 'warp stretch (largest singular value)', fn: 'mp_warp_stretch2' },
  { name: 'cellular F2 − F1, warped', fn: 'mp_warp_simplex2d' },
  { name: 'warped stripes, filtered through the Jacobian', fn: 'mp_filtered_pulse_train' },
  { name: 'fBm compressed with distance, point-sampled', fn: 'mp_fbm_gradient2d' },
  { name: 'the same, octaves clamped and rescaled', fn: 'mp_lod_octaves_band' },
  { name: 'the same, averaged over each pixel', fn: 'mp_filtered_fbm_gradient2d' },
  { name: 'the same, averaged over twice the pixel', fn: 'mp_filtered_fbm_gradient2d' },
  { name: 'a blended shape, sphere-traced and lit', fn: 'mp_trace_step' },
  { name: 'field evaluations per ray (white: 96)', fn: 'mp_trace_step' },
  { name: 'the shape displaced by fBm, traced with its bound', fn: 'mp_sdf_displace' },
  { name: 'evaluations per ray, displaced', fn: 'mp_fbm_gradient_bound' },
];

export const TILE_NAMES = TILES.map((t) => t.name);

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

// The knots of the spline tile: two plateaus joined by steep ramps.
const SPLINE_KNOTS = array<f32, 8>(0.0, 0.0, 0.08, 0.42, 0.5, 0.92, 1.0, 1.0);

// Row 9: a distance field. A box blended with a sphere, on a ground plane;
// rough displaces the shape by three octaves of fBm and declares the bound
// that keeps it safe to trace.
fn shape_scene(q: vec3f, rough: bool) -> vec2f {
  var shape = mp_sdf_smooth_union(mp_sdf_box(q, vec3f(0.9, 0.45, 0.7)), mp_sdf_sphere(q - vec3f(0.7, 0.25, 0.0), 0.6), 0.3);
  if (rough) {
    let bound = 3.0 * mp_fbm_gradient_bound(MP_GRADIENT_BOUND_SIMPLEX3D, 3.0, 2.0, 0.5);
    // Divided by its bound, so the exact ground plane keeps its full step.
    shape = mp_sdf_unit(mp_sdf_displace(shape, mp_fbm_simplex3d(3.0 * q, 20u + P.seed, 3.0, 2.0, 0.5).x, 0.08, bound));
  }
  return mp_sdf_union(shape, mp_sdf_plane(q, vec3f(0.0, 1.0, 0.0), -0.6));
}

// The tile seen from a camera above and in front of the shape: traced, then
// either lit (normal, soft shadow, ambient occlusion) or shown as the number
// of field evaluations the ray spent.
fn shape_tile(p: vec2f, rough: bool, count: bool) -> f32 {
  let uv = (p - 4.0) / 4.0;
  let origin = vec3f(0.0, 1.2, -4.5);
  let forward = normalize(vec3f(0.0, -1.0, 4.5));
  let up = vec3f(0.0, forward.z, -forward.y);
  let ray = normalize(1.8 * forward + uv.x * vec3f(1.0, 0.0, 0.0) - uv.y * up);
  var tr = mp_trace_begin(0.0);
  var evaluations = 0.0;
  for (var i = 0; i < 96 && tr.status == MP_TRACE_MARCHING; i++) {
    tr = mp_trace_step(tr, shape_scene(origin + tr.t * ray, rough), 20.0, 0.002, 0.001, MP_TRACE_BETA);
    evaluations += 1.0;
  }
  if (count) {
    return evaluations / 96.0;
  }
  if (tr.status == MP_TRACE_MISS) {
    return 0.8;
  }
  let hit = origin + tr.t * ray;
  var d = vec4f(0.0);
  for (var i = 0u; i < 4u; i++) {
    d[i] = shape_scene(hit + 0.002 * mp_sdf_normal_offset(i), rough).x;
  }
  let normal = mp_sdf_normal(d);
  // The light turns about the vertical axis with time.
  let a = 0.5 * P.time;
  let l0 = vec3f(0.48795003647426655, 0.7807200583588265, -0.39036002917941326);
  let light = vec3f(l0.x * cos(a) - l0.z * sin(a), l0.y, l0.x * sin(a) + l0.z * cos(a));
  let start = hit + 0.02 * normal;
  var sh = mp_shadow_begin(0.02);
  for (var i = 0; i < 32 && sh.status == MP_TRACE_MARCHING; i++) {
    sh = mp_shadow_step(sh, shape_scene(start + sh.t * light, rough), 8.0, 10.0, 0.001);
  }
  var occlusion = 0.0;
  for (var i = 0u; i < MP_SDF_AO_SAMPLES; i++) {
    occlusion = mp_sdf_ao_add(occlusion, i, shape_scene(hit + mp_sdf_ao_distance(i, 0.4) * normal, rough), 0.4);
  }
  return 0.08 + 0.92 * (1.0 - occlusion) * (0.25 + 0.75 * max(dot(normal, light), 0.0) * min(sh.light, 1.0));
}

// p is the sample in noise units and pix the width of a pixel in the same units.
fn tile_value(t: u32, p: vec2f, pix: f32) -> f32 {
  let s = P.seed;
  let d = vec2f(0.70710678, 0.70710678);
  switch t {
    case 0u: { return 0.5 + 0.5 * mp_value2d(p, 1u + s).x; }
    case 32u: { return shape_tile(p, false, false); }
    case 33u: { return shape_tile(p, false, true); }
    case 34u: { return shape_tile(p, true, false); }
    case 35u: { return shape_tile(p, true, true); }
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
    case 19u: { let c = mp_cellular2d_periodic(p, vec2i(4), 11u + s); return min(4.0 * (c.f2 - c.f1), 1.0); }
    case 20u: { return 0.5 + 0.5 * mp_simplex4d(vec4f(p, 0.5, 0.37 + 0.15 * P.time), 12u + s).value; }
    // A zone plate: stripes of the phase 2|p|^2, whose frequency 4|p| grows without bound.
    // Sampled at a point it aliases; averaged over the pixel's footprint it fades to grey.
    case 21u: { return mp_pulse_train(2.0 * dot(p, p), 1.0, 0.5); }
    case 22u: { return mp_filtered_pulse_train(2.0 * dot(p, p), 1.0, 0.5, 4.0 * length(p) * pix); }
    case 23u: {
      let v = clamp(0.5 + 0.9 * mp_fbm_simplex2d(p / 2.0, 13u + s, 6.0, 2.0, 0.5).x, 0.0, 1.0) * 5.0;
      let span = min(u32(v), 4u);
      var k = SPLINE_KNOTS;
      return mp_catmull_rom(k[span], k[span + 1u], k[span + 2u], k[span + 3u], v - f32(span));
    }
    case 28u, 29u, 30u, 31u: {
      // Row 8: fBm of gradient noise seen through q = p |p| / 2, which compresses
      // it away from the origin: a pixel covers a width |p| pix of q.
      let q = 0.5 * p * length(p);
      let fp = length(p) * pix;
      switch t {
        case 28u: { return 0.5 + 0.9 * mp_fbm_gradient2d(q, 16u + s, 5.0, 2.0, 0.5).x; }
        case 29u: {
          // The calibrated clamp, rescaled so that dropping octaves lowers the contrast.
          let n = mp_lod_octaves_band(fp, 2.0, 5.0, MP_BAND_EDGE_GRADIENT);
          return 0.5 + 0.9 * mp_fractal_amplitude(n, 0.5) / mp_fractal_amplitude(5.0, 0.5) * mp_fbm_gradient2d(q, 16u + s, n, 2.0, 0.5).x;
        }
        case 30u: { return 0.5 + 0.9 * mp_filtered_fbm_gradient2d(q, fp, 16u + s, 5.0, 2.0, 0.5).x; }
        default: { return 0.5 + 0.9 * mp_filtered_fbm_gradient2d(q, 2.0 * fp, 16u + s, 5.0, 2.0, 0.5).x; }
      }
    }
    default: {
      // Row 7: one domain warp, used four ways.
      let w = mp_warp_simplex2d(p, 14u + s, 1.5, 0.35, 2.0, 2.0, 0.5);
      switch t {
        case 24u: { return 0.5 + 0.9 * mp_fbm_simplex2d(w.q / 2.0, 15u + s, 6.0, 2.0, 0.5).x; }
        case 25u: { return mp_warp_stretch2(w.jacobian) / 4.0; }
        case 26u: { let c = mp_cellular2d(w.q, 7u + s); return min(4.0 * (c.f2 - c.f1), 1.0); }
        // Stripes of 3 q.x: the footprint of a pixel in that phase is 3 |grad q.x| pix,
        // and grad q.x is the first row of the Jacobian.
        default: { return mp_filtered_pulse_train(3.0 * w.q.x, 1.0, 0.5, 3.0 * length(vec2f(w.jacobian[0].x, w.jacobian[1].x)) * pix); }
      }
    }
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
  let pix = 8.0 * P.scale / edge;
  let p = local * pix + P.offset;
  let v = clamp(tile_value(t, p, pix), 0.0, 1.0);
  return vec4f(v, v, v, 1.0);
}
`;

export function galleryShader(): string {
  return wgsl(
    'noise/value', 'noise/gradient', 'noise/simplex', 'noise/cellular',
    'fractal/simplex2d', 'fractal/simplex3d', 'fractal/gradient2d',
    'curl/simplex2d', 'sparse/gabor', 'noise/simplex-periodic', 'noise/simplex4d', 'math/shape', 'warp/simplex2d',
    'noise/filtered', 'fractal-filtered/gradient2d', 'fractal/lod',
    'sdf/primitives', 'sdf/operators', 'sdf/trace', 'sdf/light', 'noise/bounds',
  ) + layout;
}
