//! requires: hash/pcg, hash/unit
// Sparse-convolution noises with direct spectral control.
//
// Gabor noise (Lagae et al. 2009): a sum of kernels
//   exp(-pi a^2 |d|^2) cos(2 pi F d.w)
// at random impulses. Its power spectrum is a pair of Gaussians at +/- F w of
// width a. A fixed number of impulses per cell with weights +/-1 (Tavernier et
// al. 2019); the result is divided by its analytic standard deviation, so the
// output has zero mean and unit variance.
//
// Phasor noise (Tricard et al. 2019): the same sum with complex kernels; the
// phase is kept, so the oscillation has full contrast everywhere.
//
// The impulse grid has cell size r = MP_GABOR_RADIUS / a, where the Gaussian has
// fallen to MP_GABOR_TAU = 1%; the 3x3 block of cells covers every kernel
// reaching the sample. The envelope is exp(-pi a^2 |d|^2) - MP_GABOR_TAU, zero
// at r, so the noise is continuous.

const MP_GABOR_TAU: f32 = 0.01;
const MP_GABOR_RADIUS: f32 = 1.2107316786798201;
// a^2 times the integral of the squared envelope over its disc.
const MP_GABOR_ENERGY: f32 = 0.48061051701859883;
const MP_GABOR_PI: f32 = 3.14159265358979323846;

// xy: the complex sum (re, im). z: impulse density per unit area.
// isotropic != 0: a random direction per impulse. phasor != 0: no random sign.
fn mp_gabor2d_sum(p: vec2f, seed: u32, frequency: f32, direction: vec2f, bandwidth: f32, impulses: u32, isotropic: u32, phasor: u32) -> vec3f {
  let r = MP_GABOR_RADIUS / bandwidth;
  let q = p / r;
  let qf = floor(q);
  let cell = vec2i(qf);
  let f = q - qf;
  let pia2 = MP_GABOR_PI * bandwidth * bandwidth;
  var acc = vec2f(0.0);
  for (var dj = -1; dj <= 1; dj++) {
    for (var di = -1; di <= 1; di++) {
      let o = vec2i(di, dj);
      let c = bitcast<vec2u>(cell + o);
      for (var k = 0u; k < impulses; k++) {
        let h = mp_pcg4d(vec4u(c, k, seed));
        let d = (f - vec2f(o) - vec2f(mp_unorm(h.x), mp_unorm(h.y))) * r;
        let d2 = dot(d, d);
        if (d2 < r * r) {
          var w = direction;
          if (isotropic != 0u) {
            w = mp_cossin_turn(mp_unorm(h.w));
          }
          let e = max(exp(-pia2 * d2) - MP_GABOR_TAU, 0.0);
          let cs = mp_cossin_turn(frequency * dot(d, w));
          var sign = 1.0;
          if (phasor == 0u && (h.z >> 31u) != 0u) {
            sign = -1.0;
          }
          acc += e * vec2f(sign * cs.x, cs.y);
        }
      }
    }
  }
  return vec3f(acc, f32(impulses) / (r * r));
}

fn mp_gabor2d_normalize(s: vec3f, frequency: f32, bandwidth: f32) -> f32 {
  let a2 = bandwidth * bandwidth;
  let variance = (s.z * MP_GABOR_ENERGY / (2.0 * a2)) * (1.0 + exp(-2.0 * MP_GABOR_PI * frequency * frequency / a2));
  return s.x / sqrt(variance);
}

// Anisotropic Gabor noise. `direction` is a unit vector; `frequency` in cycles
// per unit; `bandwidth` in 1/unit (smaller: narrower spectrum, larger kernels).
fn mp_gabor2d(p: vec2f, seed: u32, frequency: f32, direction: vec2f, bandwidth: f32, impulses: u32) -> f32 {
  return mp_gabor2d_normalize(mp_gabor2d_sum(p, seed, frequency, direction, bandwidth, impulses, 0u, 0u), frequency, bandwidth);
}

// Isotropic Gabor noise: a ring in the spectrum at radius `frequency`.
fn mp_gabor2d_iso(p: vec2f, seed: u32, frequency: f32, bandwidth: f32, impulses: u32) -> f32 {
  return mp_gabor2d_normalize(mp_gabor2d_sum(p, seed, frequency, vec2f(1.0, 0.0), bandwidth, impulses, 1u, 0u), frequency, bandwidth);
}

// Phasor noise: (cos phi, sin phi, magnitude). Feed the unit phasor to any
// periodic profile; .y is the sine wave. The magnitude is divided by its root
// mean square. Where it is zero the phase is undefined and (1, 0) is returned.
fn mp_phasor2d(p: vec2f, seed: u32, frequency: f32, direction: vec2f, bandwidth: f32, impulses: u32) -> vec3f {
  let s = mp_gabor2d_sum(p, seed, frequency, direction, bandwidth, impulses, 0u, 1u);
  let mag = length(s.xy);
  if (!(mag > 0.0)) {
    return vec3f(1.0, 0.0, 0.0);
  }
  return vec3f(s.xy / mag, mag / sqrt(s.z * MP_GABOR_ENERGY / (bandwidth * bandwidth)));
}
