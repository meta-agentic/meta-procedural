//! requires:
// Integer hashing: exact 32-bit arithmetic, identical on every device.
// pcg3d and pcg4d: Jarzynski and Olano, "Hash Functions for GPU Rendering",
// JCGT 9(3), 2020.

fn mp_pcg3d(v_in: vec3u) -> vec3u {
  var v = v_in * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

fn mp_pcg4d(v_in: vec4u) -> vec4u {
  var v = v_in * 1664525u + 1013904223u;
  v.x += v.y * v.w;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v.w += v.y * v.z;
  v ^= v >> vec4u(16u);
  v.x += v.y * v.w;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v.w += v.y * v.z;
  return v;
}

// Hash of a 2D integer lattice point and a seed: three independent u32.
fn mp_hash2(p: vec2i, seed: u32) -> vec3u {
  return mp_pcg3d(vec3u(bitcast<vec2u>(p), seed));
}

// Hash of a 3D integer lattice point and a seed: four independent u32.
fn mp_hash3(p: vec3i, seed: u32) -> vec4u {
  return mp_pcg4d(vec4u(bitcast<vec3u>(p), seed));
}

// u32 -> [0, 1). Top 24 bits, so the result is exact.
fn mp_unorm(h: u32) -> f32 {
  return f32(h >> 8u) * 5.9604644775390625e-8;
}

// u32 -> [-1, 1). Exact.
fn mp_snorm(h: u32) -> f32 {
  return f32(h >> 8u) * 1.1920928955078125e-7 - 1.0;
}
