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
// The lattice hashes fold the high half of each index and of the seed into its
// low half first (v ^ (v >> 16), a bijection that leaves values below 65536
// alone). mp_pcg3d and mp_pcg4d carry a high input bit only into the output
// bits above it, which is wrong for an index or a seed that uses all 32 bits.
fn mp_hash2(p: vec2i, seed: u32) -> vec3u {
  let v = vec3u(bitcast<vec2u>(p), seed);
  return mp_pcg3d(v ^ (v >> vec3u(16u)));
}

// Hash of a 3D integer lattice point and a seed: four independent u32.
fn mp_hash3(p: vec3i, seed: u32) -> vec4u {
  let v = vec4u(bitcast<vec3u>(p), seed);
  return mp_pcg4d(v ^ (v >> vec4u(16u)));
}

// Hash of a 4D integer lattice point and a seed: four independent u32. The
// point is hashed first and the seed mixed into a second round.
fn mp_hash4(p: vec4i, seed: u32) -> vec4u {
  let v = bitcast<vec4u>(p);
  let a = mp_pcg4d(v ^ (v >> vec4u(16u)));
  return mp_pcg4d(vec4u(a.xyz, a.w ^ seed ^ (seed >> 16u)));
}

// The lattice index of a periodic noise: i modulo period, in [0, period).
// A period of 0 leaves that axis unwrapped (not periodic).
fn mp_wrap2(i: vec2i, period: vec2i) -> vec2i {
  let r = i % max(period, vec2i(1));
  return select(i, select(r, r + period, r < vec2i(0)), period > vec2i(0));
}

fn mp_wrap3(i: vec3i, period: vec3i) -> vec3i {
  let r = i % max(period, vec3i(1));
  return select(i, select(r, r + period, r < vec3i(0)), period > vec3i(0));
}

// u32 -> [0, 1). Top 24 bits, so the result is exact.
fn mp_unorm(h: u32) -> f32 {
  return f32(h >> 8u) * 5.9604644775390625e-8;
}

// u32 -> [-1, 1). Exact.
fn mp_snorm(h: u32) -> f32 {
  return f32(h >> 8u) * 1.1920928955078125e-7 - 1.0;
}
