//! template: split3d
//! module: fractal-split/{{BASIS}}
//! requires: noise/split
// fBm over mp_{{BASIS}}_split, in split coordinates, with analytic gradient:
// (value, d/dx, d/dy, d/dz). Lacunarity is 2; octaves is real and at most 24.
fn mp_fbm_{{BASIS}}_split(cell: vec3i, f: vec3f, seed: u32, octaves: f32, gain: f32) -> vec4f {
  let n = clamp(octaves, 0.0, 24.0);
  var sum = vec4f(0.0);
  var norm = 0.0;
  var amp = 1.0;
  let count = u32(ceil(n));
  for (var i = 0u; i < count; i++) {
    let a = amp * clamp(n - f32(i), 0.0, 1.0);
    let s = mp_split_scale3(cell, f, i);
    let v = mp_{{BASIS}}_split(s.cell, s.f, seed + i);
    sum += a * vec4f(v.x, f32(1u << i) * v.yzw);
    norm += a;
    amp *= gain;
  }
  if (norm == 0.0) {
    return vec4f(0.0);
  }
  return sum / norm;
}
