//! requires:
// The measured band edge of each basis, in cycles per unit of its input: the
// frequency below which 99% of one octave's energy lies (npm run spectrum).
const MP_BAND_EDGE_VALUE: f32 = 0.89;
const MP_BAND_EDGE_GRADIENT: f32 = 1.15;
const MP_BAND_EDGE_SIMPLEX: f32 = 1.84;

// The number of octaves a sample can resolve. `footprint` is the width of the
// sample (a pixel, a texel) in the units of the noise input; in a fragment
// shader, max(length(dpdx(p)), length(dpdy(p))). An octave of frequency f is
// kept while f * footprint <= 1/2 (Nyquist). The result is fractional, so the
// last octave fades. Clamped to [0, max_octaves].
fn mp_lod_octaves(footprint: f32, lacunarity: f32, max_octaves: f32) -> f32 {
  return mp_lod_octaves_band(footprint, lacunarity, max_octaves, 1.0);
}

// The same, calibrated: octave i reaches band_edge * lacunarity^i. Pass one of
// the MP_BAND_EDGE_* constants of the basis.
fn mp_lod_octaves_band(footprint: f32, lacunarity: f32, max_octaves: f32, band_edge: f32) -> f32 {
  if (!(footprint > 0.0)) {
    return max_octaves;
  }
  return clamp(1.0 + log(0.5 / (band_edge * footprint)) / log(lacunarity), 0.0, max_octaves);
}

// The total amplitude of a fractal of `octaves` octaves with amplitude ratio
// `gain`: what fBm divides its sum by. Multiply clamped fBm by
// mp_fractal_amplitude(clamped, gain) / mp_fractal_amplitude(max, gain) to keep
// the contrast of the full fractal.
fn mp_fractal_amplitude(octaves: f32, gain: f32) -> f32 {
  var sum = 0.0;
  var amp = 1.0;
  for (var i = 0; i < i32(ceil(octaves)); i++) {
    sum += amp * clamp(octaves - f32(i), 0.0, 1.0);
    amp *= gain;
  }
  return sum;
}

// The gradient bound of fBm over a basis whose gradient bound is basis_bound
// (noise/bounds): basis_bound * sum(gain^i lacunarity^i w_i) / sum(gain^i w_i).
fn mp_fbm_gradient_bound(basis_bound: f32, octaves: f32, lacunarity: f32, gain: f32) -> f32 {
  var slope = 0.0;
  var norm = 0.0;
  var amp = 1.0;
  var freq = 1.0;
  for (var i = 0; i < i32(ceil(octaves)); i++) {
    let a = amp * clamp(octaves - f32(i), 0.0, 1.0);
    slope += a * freq;
    norm += a;
    amp *= gain;
    freq *= lacunarity;
  }
  if (norm == 0.0) {
    return 0.0;
  }
  return basis_bound * slope / norm;
}
