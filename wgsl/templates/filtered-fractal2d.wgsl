//! template: filtered2d
//! module: fractal-filtered/{{BASIS}}
// fBm of mp_filtered_{{BASIS}}: the mean of the fBm over the box of side
// `footprint` centred on p, with its gradient. Octave i is the filtered basis
// at footprint * lacunarity^i. The sum is divided by the unfiltered total
// amplitude, so a filtered fractal loses contrast as a mean does.
fn mp_filtered_fbm_{{BASIS}}(p: vec2f, footprint: f32, seed: u32, octaves: f32, lacunarity: f32, gain: f32) -> vec3f {
  var sum = vec3f(0.0);
  var norm = 0.0;
  var amp = 1.0;
  var freq = 1.0;
  let count = u32(ceil(max(octaves, 0.0)));
  for (var i = 0u; i < count; i++) {
    let a = amp * clamp(octaves - f32(i), 0.0, 1.0);
    let n = mp_filtered_{{BASIS}}(p * freq, footprint * freq, seed + i);
    sum += a * vec3f(n.x, freq * n.yz);
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm == 0.0) {
    return vec3f(0.0);
  }
  return sum / norm;
}
