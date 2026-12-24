//! requires: sdf/trace
// Light from a distance field: the normal, a soft shadow and ambient
// occlusion. The caller evaluates the field; these decide where and combine
// the results. The march steps by the safe radius d / lip; the shadow and the
// occlusion are computed from d itself, so they are exact on an exact distance
// and otherwise as good as d is as an estimate of the distance.

// The four sample directions of the normal estimate: a tetrahedron's vertices.
// Four evaluations against six for central differences; the error is of first
// order in h, about h times the curvature.
fn mp_sdf_normal_offset(i: u32) -> vec3f {
  let a = f32(i & 1u) * 2.0 - 1.0;
  let b = f32((i >> 1u) & 1u) * 2.0 - 1.0;
  return vec3f(a * b, b, a);
}

// The unit normal from the field's distances at p + h * mp_sdf_normal_offset(i),
// i = 0..3, packed in d. Returns vec3f(0) where the four are equal.
fn mp_sdf_normal(d: vec4f) -> vec3f {
  let n = vec3f(d.x - d.y - d.z + d.w, -d.x - d.y + d.z + d.w, -d.x + d.y - d.z + d.w);
  let l = length(n);
  if (l > 0.0) {
    return n / l;
  }
  return vec3f(0.0);
}

struct MpShadow {
  // Distance along the shadow ray of the next sample.
  t: f32,
  // The field's value at the previous sample.
  previous: f32,
  // The length of the step that led to t; 0 before the first sample.
  step: f32,
  // The light that reaches the point so far, in [0, 1].
  light: f32,
  // MP_TRACE_MARCHING, MP_TRACE_HIT (occluded) or MP_TRACE_MISS (reached t_max).
  status: u32,
}

// A shadow ray about to take its first sample at t_min, which should clear the
// surface it starts on.
fn mp_shadow_begin(t_min: f32) -> MpShadow {
  return MpShadow(t_min, 0.0, 0.0, 1.0, MP_TRACE_MARCHING);
}

// Advances a shadow ray with the field's value d at its current point.
// sharpness is k: a light of angular radius about 1 / k.
fn mp_shadow_step(s: MpShadow, d: vec2f, t_max: f32, sharpness: f32, epsilon: f32) -> MpShadow {
  if (s.status != MP_TRACE_MARCHING) {
    return s;
  }
  let h = d.x;
  let step = h / d.y;
  if (step < epsilon) {
    return MpShadow(s.t, h, s.step, 0.0, MP_TRACE_HIT);
  }
  // The spheres of radius previous and h, a step apart, meet on a circle: y is
  // how far behind the current sample its plane lies, closest its radius. They
  // meet only if the two values differ by less than the step, which a distance
  // always satisfies; where a field that is not a distance breaks it, the
  // sample's own value is used.
  var y = 0.0;
  var closest = h;
  if (s.step > 0.0 && abs(h - s.previous) < s.step) {
    y = max((h * h - s.previous * s.previous + s.step * s.step) / (2.0 * s.step), 0.0);
    closest = sqrt(max(h * h - y * y, 0.0));
  }
  var o = MpShadow(s.t + step, h, step, min(s.light, sharpness * closest / max(s.t - y, 1e-20)), MP_TRACE_MARCHING);
  if (o.t > t_max) {
    o.status = MP_TRACE_MISS;
  }
  return o;
}

// The number of samples ambient occlusion takes along the normal.
const MP_SDF_AO_SAMPLES: u32 = 5u;

// How far along the normal sample i sits, for a given radius.
fn mp_sdf_ao_distance(i: u32, radius: f32) -> f32 {
  return radius * f32(i + 1u) / 5.0;
}

// Adds sample i, the field's value d at p + mp_sdf_ao_distance(i, radius) * n,
// to an occlusion that starts at 0. The ambient light is 1 minus the total.
fn mp_sdf_ao_add(occlusion: f32, i: u32, d: vec2f, radius: f32) -> f32 {
  let h = mp_sdf_ao_distance(i, radius);
  let shortfall = clamp((h - d.x) / h, 0.0, 1.0);
  return occlusion + shortfall / f32(1u << i) / 1.9375;
}
