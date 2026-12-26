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

// The cell whose corners hash as (i0.x | i1.x, i0.y | i1.y), at fractional position f.
fn mp_value2d_cell(f: vec2f, i0: vec2i, i1: vec2i, seed: u32) -> vec3f {
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let a = mp_snorm(mp_hash2(i0, seed).x);
  let b = mp_snorm(mp_hash2(vec2i(i1.x, i0.y), seed).x);
  let c = mp_snorm(mp_hash2(vec2i(i0.x, i1.y), seed).x);
  let d = mp_snorm(mp_hash2(i1, seed).x);
  let k1 = b - a;
  let k2 = c - a;
  let k4 = a - b - c + d;
  return vec3f(
    a + k1 * u + k2 * v + k4 * u * v,
    mp_fade_d(f.x) * (k1 + k4 * v),
    mp_fade_d(f.y) * (k2 + k4 * u));
}

fn mp_value2d(p: vec2f, seed: u32) -> vec3f {
  let pf = floor(p);
  let i = vec2i(pf);
  return mp_value2d_cell(p - pf, i, i + vec2i(1), seed);
}

// Periodic in x and y with integer periods (0: that axis is not periodic).
fn mp_value2d_periodic(p: vec2f, period: vec2i, seed: u32) -> vec3f {
  let pf = floor(p);
  let i = vec2i(pf);
  return mp_value2d_cell(p - pf, mp_wrap2(i, period), mp_wrap2(i + vec2i(1), period), seed);
}

fn mp_value3d_cell(f: vec3f, i0: vec3i, i1: vec3i, seed: u32) -> vec4f {
  let u = mp_fade(f.x);
  let v = mp_fade(f.y);
  let w = mp_fade(f.z);
  let a = mp_snorm(mp_hash3(i0, seed).x);
  let b = mp_snorm(mp_hash3(vec3i(i1.x, i0.y, i0.z), seed).x);
  let c = mp_snorm(mp_hash3(vec3i(i0.x, i1.y, i0.z), seed).x);
  let d = mp_snorm(mp_hash3(vec3i(i1.x, i1.y, i0.z), seed).x);
  let e = mp_snorm(mp_hash3(vec3i(i0.x, i0.y, i1.z), seed).x);
  let g = mp_snorm(mp_hash3(vec3i(i1.x, i0.y, i1.z), seed).x);
  let h = mp_snorm(mp_hash3(vec3i(i0.x, i1.y, i1.z), seed).x);
  let j = mp_snorm(mp_hash3(i1, seed).x);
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

fn mp_value3d(p: vec3f, seed: u32) -> vec4f {
  let pf = floor(p);
  let i = vec3i(pf);
  return mp_value3d_cell(p - pf, i, i + vec3i(1), seed);
}

// Periodic in x, y and z with integer periods (0: that axis is not periodic).
fn mp_value3d_periodic(p: vec3f, period: vec3i, seed: u32) -> vec4f {
  let pf = floor(p);
  let i = vec3i(pf);
  return mp_value3d_cell(p - pf, mp_wrap3(i, period), mp_wrap3(i + vec3i(1), period), seed);
}

// mp_value2d in split coordinates: the point is cell + f, f in [0, 1]. It keeps
// the fraction's full precision at any cell, and is continuous at f = 1. The
// cell index wraps at 2^32.
fn mp_value2d_split(cell: vec2i, f: vec2f, seed: u32) -> vec3f {
  return mp_value2d_cell(f, cell, cell + vec2i(1), seed);
}

fn mp_value3d_split(cell: vec3i, f: vec3f, seed: u32) -> vec4f {
  return mp_value3d_cell(f, cell, cell + vec3i(1), seed);
}
