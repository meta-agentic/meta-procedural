//! requires: hash/pcg
// Value noise with analytic gradient. 2D returns (value, d/dx, d/dy);
// 3D returns (value, d/dx, d/dy, d/dz). Value in [-1, 1].

// Quintic fade 6t^5 - 15t^4 + 10t^3 and its derivative.
fn mp_fade(t: f32) -> f32 {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

fn mp_fade_d(t: f32) -> f32 {
  return 30.0 * t * t * (t * (t - 2.0) + 1.0);
}

fn mp_value2d(p: vec2f, seed: u32) -> vec3f {
  let pf = floor(p);
  let i = vec2i(pf);
  let f = p - pf;
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let a = mp_snorm(mp_hash2(i, seed).x);
  let b = mp_snorm(mp_hash2(i + vec2i(1, 0), seed).x);
  let c = mp_snorm(mp_hash2(i + vec2i(0, 1), seed).x);
  let d = mp_snorm(mp_hash2(i + vec2i(1, 1), seed).x);
  let k1 = b - a;
  let k2 = c - a;
  let k4 = a - b - c + d;
  return vec3f(
    a + k1 * u + k2 * v + k4 * u * v,
    mp_fade_d(f.x) * (k1 + k4 * v),
    mp_fade_d(f.y) * (k2 + k4 * u));
}

fn mp_value3d(p: vec3f, seed: u32) -> vec4f {
  let pf = floor(p);
  let i = vec3i(pf);
  let f = p - pf;
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let w = mp_fade(f.z);
  let a = mp_snorm(mp_hash3(i, seed).x);
  let b = mp_snorm(mp_hash3(i + vec3i(1, 0, 0), seed).x);
  let c = mp_snorm(mp_hash3(i + vec3i(0, 1, 0), seed).x);
  let d = mp_snorm(mp_hash3(i + vec3i(1, 1, 0), seed).x);
  let e = mp_snorm(mp_hash3(i + vec3i(0, 0, 1), seed).x);
  let g = mp_snorm(mp_hash3(i + vec3i(1, 0, 1), seed).x);
  let h = mp_snorm(mp_hash3(i + vec3i(0, 1, 1), seed).x);
  let j = mp_snorm(mp_hash3(i + vec3i(1, 1, 1), seed).x);
  let k1 = b - a;
  let k2 = c - a;
  let k3 = e - a;
  let k4 = a - b - c + d;
  let k5 = a - c - e + h;
  let k6 = a - b - e + g;
  let k7 = -a + b + c - d + e - g - h + j;
  return vec4f(
    a + k1 * u + k2 * v + k3 * w + k4 * u * v + k5 * v * w + k6 * w * u + k7 * u * v * w,
    mp_fade_d(f.x) * (k1 + k4 * v + k6 * w + k7 * v * w),
    mp_fade_d(f.y) * (k2 + k4 * u + k5 * w + k7 * u * w),
    mp_fade_d(f.z) * (k3 + k5 * v + k6 * u + k7 * u * v));
}
