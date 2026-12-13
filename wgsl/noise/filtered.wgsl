//! requires: hash/pcg, hash/unit, noise/value, noise/gradient
// Filtered value and gradient noise: the mean of the noise over the
// axis-aligned box of side `footprint` centred on the point, with its
// gradient. 2D returns (value, d/dx, d/dy); 3D returns (value, d/dx, d/dy, d/dz).
//
// Both noises are a sum over lattice points of a separable piecewise
// polynomial, built from phi(t) = 1 - fade(|t|) on [-1, 1] and
// psi(t) = t phi(t). The mean over a box is the same sum with each factor
// replaced by its mean over the footprint: a difference of antiderivatives.
// For a footprint up to 1 this needs 3 lattice points per axis and is exact.
//
// footprint <= 0 returns the unfiltered noise. A footprint below
// MP_FILTER_FOOTPRINT_MIN is treated as that width. Beyond 1 the mean at 1
// fades linearly to zero, reached at 2.

const MP_FILTER_FOOTPRINT_MIN: f32 = 0.015625;

// phi at three offsets.
fn mp_filter_phi(t: vec3f) -> vec3f {
  let a = min(abs(t), vec3f(1.0));
  return 1.0 - a * a * a * (a * (a * 6.0 - 15.0) + 10.0);
}

// Antiderivative of phi from -1: rises from 0 to 1.
fn mp_filter_phi_int(t: vec3f) -> vec3f {
  let a = min(abs(t), vec3f(1.0));
  let s = a - a * a * a * a * (a * (a - 3.0) + 2.5);
  return 0.5 + sign(t) * s;
}

// Antiderivative of psi from -1: even, -1/7 at 0, zero outside [-1, 1].
fn mp_filter_psi_int(t: vec3f) -> vec3f {
  let a = min(abs(t), vec3f(1.0));
  return a * a * (0.5 + a * a * a * (-2.0 + a * (2.5 - 0.8571428571428571 * a))) - 0.14285714285714285;
}

// The weights one axis gives its three nearest lattice points: the means of
// phi (p) and psi (q) over the footprint, and their derivatives.
struct MpFilterAxis {
  p: vec3f,
  dp: vec3f,
  q: vec3f,
  dq: vec3f,
}

// f is the offset from the middle lattice point, in [-1/2, 1/2).
fn mp_filter_axis(f: f32, w: f32) -> MpFilterAxis {
  let t = vec3f(f + 1.0, f, f - 1.0);
  let hi = t + 0.5 * w;
  let lo = t - 0.5 * w;
  let phi_hi = mp_filter_phi(hi);
  let phi_lo = mp_filter_phi(lo);
  var ax: MpFilterAxis;
  ax.p = (mp_filter_phi_int(hi) - mp_filter_phi_int(lo)) / w;
  ax.dp = (phi_hi - phi_lo) / w;
  ax.q = (mp_filter_psi_int(hi) - mp_filter_psi_int(lo)) / w;
  ax.dq = (hi * phi_hi - lo * phi_lo) / w;
  return ax;
}

fn mp_filtered_value2d(p: vec2f, footprint: f32, seed: u32) -> vec3f {
  if (!(footprint > 0.0)) {
    return mp_value2d(p, seed);
  }
  let k = clamp(2.0 - footprint, 0.0, 1.0);
  if (k == 0.0) {
    return vec3f(0.0);
  }
  let w = clamp(footprint, MP_FILTER_FOOTPRINT_MIN, 1.0);
  let c = floor(p + 0.5);
  let i = vec2i(c);
  let ax = mp_filter_axis(p.x - c.x, w);
  let ay = mp_filter_axis(p.y - c.y, w);
  var s = vec3f(0.0);
  for (var b = 0; b < 3; b++) {
    for (var a = 0; a < 3; a++) {
      let v = mp_snorm(mp_hash2(i + vec2i(a - 1, b - 1), seed).x);
      s += v * vec3f(ax.p[a] * ay.p[b], ax.dp[a] * ay.p[b], ax.p[a] * ay.dp[b]);
    }
  }
  return k * s;
}

fn mp_filtered_gradient2d(p: vec2f, footprint: f32, seed: u32) -> vec3f {
  if (!(footprint > 0.0)) {
    return mp_gradient2d(p, seed);
  }
  let k = 1.4142135623730951 * clamp(2.0 - footprint, 0.0, 1.0);
  if (k == 0.0) {
    return vec3f(0.0);
  }
  let w = clamp(footprint, MP_FILTER_FOOTPRINT_MIN, 1.0);
  let c = floor(p + 0.5);
  let i = vec2i(c);
  let ax = mp_filter_axis(p.x - c.x, w);
  let ay = mp_filter_axis(p.y - c.y, w);
  var s = vec3f(0.0);
  for (var b = 0; b < 3; b++) {
    for (var a = 0; a < 3; a++) {
      let g = mp_unit2(mp_hash2(i + vec2i(a - 1, b - 1), seed).x);
      s += vec3f(
        g.x * ax.q[a] * ay.p[b] + g.y * ax.p[a] * ay.q[b],
        g.x * ax.dq[a] * ay.p[b] + g.y * ax.dp[a] * ay.q[b],
        g.x * ax.q[a] * ay.dp[b] + g.y * ax.p[a] * ay.dq[b]);
    }
  }
  return k * s;
}

fn mp_filtered_value3d(p: vec3f, footprint: f32, seed: u32) -> vec4f {
  if (!(footprint > 0.0)) {
    return mp_value3d(p, seed);
  }
  let k = clamp(2.0 - footprint, 0.0, 1.0);
  if (k == 0.0) {
    return vec4f(0.0);
  }
  let w = clamp(footprint, MP_FILTER_FOOTPRINT_MIN, 1.0);
  let c = floor(p + 0.5);
  let i = vec3i(c);
  let ax = mp_filter_axis(p.x - c.x, w);
  let ay = mp_filter_axis(p.y - c.y, w);
  let az = mp_filter_axis(p.z - c.z, w);
  var s = vec4f(0.0);
  for (var d = 0; d < 3; d++) {
    for (var b = 0; b < 3; b++) {
      for (var a = 0; a < 3; a++) {
        let v = mp_snorm(mp_hash3(i + vec3i(a - 1, b - 1, d - 1), seed).x);
        s += v * vec4f(
          ax.p[a] * ay.p[b] * az.p[d],
          ax.dp[a] * ay.p[b] * az.p[d],
          ax.p[a] * ay.dp[b] * az.p[d],
          ax.p[a] * ay.p[b] * az.dp[d]);
      }
    }
  }
  return k * s;
}

fn mp_filtered_gradient3d(p: vec3f, footprint: f32, seed: u32) -> vec4f {
  if (!(footprint > 0.0)) {
    return mp_gradient3d(p, seed);
  }
  let k = 1.1547005383792517 * clamp(2.0 - footprint, 0.0, 1.0);
  if (k == 0.0) {
    return vec4f(0.0);
  }
  let w = clamp(footprint, MP_FILTER_FOOTPRINT_MIN, 1.0);
  let c = floor(p + 0.5);
  let i = vec3i(c);
  let ax = mp_filter_axis(p.x - c.x, w);
  let ay = mp_filter_axis(p.y - c.y, w);
  let az = mp_filter_axis(p.z - c.z, w);
  var s = vec4f(0.0);
  for (var d = 0; d < 3; d++) {
    for (var b = 0; b < 3; b++) {
      for (var a = 0; a < 3; a++) {
        let h = mp_hash3(i + vec3i(a - 1, b - 1, d - 1), seed);
        let g = mp_unit3(h.x, h.y);
        let pyz = ay.p[b] * az.p[d];
        let pzx = az.p[d] * ax.p[a];
        let pxy = ax.p[a] * ay.p[b];
        s += vec4f(
          g.x * ax.q[a] * pyz + g.y * ay.q[b] * pzx + g.z * az.q[d] * pxy,
          g.x * ax.dq[a] * pyz + g.y * ay.q[b] * az.p[d] * ax.dp[a] + g.z * az.q[d] * ax.dp[a] * ay.p[b],
          g.x * ax.q[a] * ay.dp[b] * az.p[d] + g.y * ay.dq[b] * pzx + g.z * az.q[d] * ax.p[a] * ay.dp[b],
          g.x * ax.q[a] * ay.p[b] * az.dp[d] + g.y * ay.q[b] * az.dp[d] * ax.p[a] + g.z * az.dq[d] * pxy);
      }
    }
  }
  return k * s;
}
