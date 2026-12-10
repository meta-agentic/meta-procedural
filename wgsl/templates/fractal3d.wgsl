//! template: basis3d
//! module: fractal/{{BASIS}}
// Fractal sums over mp_{{BASIS}}. `octaves` is real: its fractional part fades
// the last octave in. Octave i uses seed + i, frequency lacunarity^i and
// amplitude gain^i; sums are divided by the total amplitude.

// fBm with analytic gradient: (value, d/dx, d/dy, d/dz).
fn mp_fbm_{{BASIS}}(p: vec3f, seed: u32, octaves: f32, lacunarity: f32, gain: f32) -> vec4f {
  var sum = vec4f(0.0);
  var norm = 0.0;
  var amp = 1.0;
  var freq = 1.0;
  let count = u32(ceil(max(octaves, 0.0)));
  for (var i = 0u; i < count; i++) {
    let a = amp * clamp(octaves - f32(i), 0.0, 1.0);
    let n = mp_{{BASIS}}(p * freq, seed + i);
    sum += a * vec4f(n.x, freq * n.yzw);
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm == 0.0) {
    return vec4f(0.0);
  }
  return sum / norm;
}

// Ridged multifractal (after Musgrave): value in [-1, 1].
fn mp_ridged_{{BASIS}}(p: vec3f, seed: u32, octaves: f32, lacunarity: f32, gain: f32) -> f32 {
  var sum = 0.0;
  var norm = 0.0;
  var amp = 1.0;
  var freq = 1.0;
  var weight = 1.0;
  let count = u32(ceil(max(octaves, 0.0)));
  for (var i = 0u; i < count; i++) {
    let a = amp * clamp(octaves - f32(i), 0.0, 1.0);
    var r = 1.0 - abs(mp_{{BASIS}}(p * freq, seed + i).x);
    r = r * r * weight;
    weight = clamp(r * 2.0, 0.0, 1.0);
    sum += a * r;
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm == 0.0) {
    return 0.0;
  }
  return (sum / norm) * 2.0 - 1.0;
}

// Slope-damped fBm (after Quilez): octaves are divided by 1 + |d|^2, d the
// accumulated basis gradient. Value in [-1, 1].
fn mp_damped_{{BASIS}}(p: vec3f, seed: u32, octaves: f32, lacunarity: f32, gain: f32) -> f32 {
  var sum = 0.0;
  var norm = 0.0;
  var amp = 1.0;
  var freq = 1.0;
  var d = vec3f(0.0);
  let count = u32(ceil(max(octaves, 0.0)));
  for (var i = 0u; i < count; i++) {
    let a = amp * clamp(octaves - f32(i), 0.0, 1.0);
    let n = mp_{{BASIS}}(p * freq, seed + i);
    d += n.yzw;
    sum += (a * n.x) / (1.0 + dot(d, d));
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm == 0.0) {
    return 0.0;
  }
  return sum / norm;
}
