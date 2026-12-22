//! requires: hash/pcg, hash/unit, noise/simplex
// Filtered simplex noise: an approximation of the mean of the noise over the
// axis-aligned box of side `footprint` centred on p, with its gradient, by
// two-point Gauss-Legendre quadrature on each axis (4 taps in 2D, 8 in 3D).
// Error against the true mean, as a share of the unfiltered rms: 0.3% at a
// footprint of 1/4, 4% at 1/2, 12% at 3/4. Beyond 3/4 the taps stay there and
// the result fades linearly to zero, reached at 3/2. A footprint <= 0 returns
// the unfiltered noise.
const MP_FILTER_SIMPLEX_FOOTPRINT_MAX: f32 = 0.75;
// 1 / (2 sqrt 3): the node of two-point Gauss-Legendre quadrature on [-1/2, 1/2].
const MP_FILTER_GL2_NODE: f32 = 0.28867513459481288;

fn mp_filtered_simplex2d(p: vec2f, footprint: f32, seed: u32) -> vec3f {
  if (!(footprint > 0.0)) {
    return mp_simplex2d(p, seed);
  }
  let k = 2.0 - footprint / MP_FILTER_SIMPLEX_FOOTPRINT_MAX;
  if (k <= 0.0) {
    return vec3f(0.0);
  }
  let h = MP_FILTER_GL2_NODE * min(footprint, MP_FILTER_SIMPLEX_FOOTPRINT_MAX);
  var sum = vec3f(0.0);
  for (var j = 0; j < 2; j++) {
    for (var i = 0; i < 2; i++) {
      let s = vec2f(f32(2 * i - 1), f32(2 * j - 1));
      sum += mp_simplex2d(p + s * h, seed);
    }
  }
  return 0.25 * min(k, 1.0) * sum;
}

fn mp_filtered_simplex3d(p: vec3f, footprint: f32, seed: u32) -> vec4f {
  if (!(footprint > 0.0)) {
    return mp_simplex3d(p, seed);
  }
  let k = 2.0 - footprint / MP_FILTER_SIMPLEX_FOOTPRINT_MAX;
  if (k <= 0.0) {
    return vec4f(0.0);
  }
  let h = MP_FILTER_GL2_NODE * min(footprint, MP_FILTER_SIMPLEX_FOOTPRINT_MAX);
  var sum = vec4f(0.0);
  for (var l = 0; l < 2; l++) {
    for (var j = 0; j < 2; j++) {
      for (var i = 0; i < 2; i++) {
        let s = vec3f(f32(2 * i - 1), f32(2 * j - 1), f32(2 * l - 1));
        sum += mp_simplex3d(p + s * h, seed);
      }
    }
  }
  return 0.125 * min(k, 1.0) * sum;
}
