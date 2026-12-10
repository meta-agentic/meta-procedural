//! requires: hash/pcg, hash/unit, noise/value
// Gradient ("Perlin") noise with unit gradients and analytic gradient.
// 2D returns (value, d/dx, d/dy); 3D returns (value, d/dx, d/dy, d/dz).
// Value in [-1, 1], zero at every lattice point.

fn mp_gradient2d(p: vec2f, seed: u32) -> vec3f {
  let pf = floor(p);
  let i = vec2i(pf);
  let f = p - pf;
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let ga = mp_unit2(mp_hash2(i, seed).x);
  let gb = mp_unit2(mp_hash2(i + vec2i(1, 0), seed).x);
  let gc = mp_unit2(mp_hash2(i + vec2i(0, 1), seed).x);
  let gd = mp_unit2(mp_hash2(i + vec2i(1, 1), seed).x);
  let a = dot(ga, f);
  let b = dot(gb, f - vec2f(1.0, 0.0));
  let c = dot(gc, f - vec2f(0.0, 1.0));
  let d = dot(gd, f - vec2f(1.0, 1.0));
  let k1 = b - a;
  let k2 = c - a;
  let k4 = a - b - c + d;
  let value = a + k1 * u + k2 * v + k4 * u * v;
  // Interpolated lattice gradients, plus the derivative of the fade weights.
  let g = ga + (gb - ga) * u + (gc - ga) * v + (ga - gb - gc + gd) * (u * v);
  let dw = vec2f(mp_fade_d(f.x) * (k1 + k4 * v), mp_fade_d(f.y) * (k2 + k4 * u));
  return 1.4142135623730951 * vec3f(value, g + dw);
}

// One lattice corner: xyz is its gradient, w the dot product with the offset.
fn mp_gradient3d_corner(i: vec3i, f: vec3f, o: vec3i, seed: u32) -> vec4f {
  let h = mp_hash3(i + o, seed);
  let g = mp_unit3(h.x, h.y);
  return vec4f(g, dot(g, f - vec3f(o)));
}

fn mp_gradient3d(p: vec3f, seed: u32) -> vec4f {
  let pf = floor(p);
  let i = vec3i(pf);
  let f = p - pf;
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let w = mp_fade(f.z);
  let ca = mp_gradient3d_corner(i, f, vec3i(0, 0, 0), seed);
  let cb = mp_gradient3d_corner(i, f, vec3i(1, 0, 0), seed);
  let cc = mp_gradient3d_corner(i, f, vec3i(0, 1, 0), seed);
  let cd = mp_gradient3d_corner(i, f, vec3i(1, 1, 0), seed);
  let ce = mp_gradient3d_corner(i, f, vec3i(0, 0, 1), seed);
  let cf = mp_gradient3d_corner(i, f, vec3i(1, 0, 1), seed);
  let cg = mp_gradient3d_corner(i, f, vec3i(0, 1, 1), seed);
  let ch = mp_gradient3d_corner(i, f, vec3i(1, 1, 1), seed);
  let k1 = cb - ca;
  let k2 = cc - ca;
  let k3 = ce - ca;
  let k4 = ca - cb - cc + cd;
  let k5 = ca - cc - ce + cg;
  let k6 = ca - cb - ce + cf;
  let k7 = -ca + cb + cc - cd + ce - cf - cg + ch;
  let bl = ca + k1 * u + k2 * v + k3 * w + k4 * (u * v) + k5 * (v * w) + k6 * (w * u) + k7 * (u * v * w);
  let dw = vec3f(
    mp_fade_d(f.x) * (k1.w + k4.w * v + k6.w * w + k7.w * v * w),
    mp_fade_d(f.y) * (k2.w + k4.w * u + k5.w * w + k7.w * u * w),
    mp_fade_d(f.z) * (k3.w + k5.w * v + k6.w * u + k7.w * u * v));
  return 1.1547005383792517 * vec4f(bl.w, bl.xyz + dw);
}
