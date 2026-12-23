//! requires:
// Sphere tracing with automatic step relaxation (Bán and Valasek 2023).
//
// The tracer is a stepper: the caller evaluates its field at the tracer's
// current point and hands the result, vec2f(d, lip), to mp_trace_step.
//
//   var s = mp_trace_begin(t_min);
//   for (var i = 0; i < budget && s.status == MP_TRACE_MARCHING; i++) {
//     s = mp_trace_step(s, scene(origin + s.t * direction), t_max, cone, epsilon, MP_TRACE_BETA);
//   }
//
// The step is 2r / (1 - m), with m a running average of the slope of the
// distance along the ray. A step is accepted when the safe spheres at its two
// ends overlap, step <= r + |R|, and replaced by the plain step r otherwise.

const MP_TRACE_MARCHING: u32 = 0u;
const MP_TRACE_HIT: u32 = 1u;
const MP_TRACE_MISS: u32 = 2u;
// The slope-averaging weight. 0 gives plain sphere tracing.
const MP_TRACE_BETA: f32 = 0.3;

struct MpTrace {
  // Distance along the ray of the next sample (or of the hit).
  t: f32,
  // Safe radius at the last accepted sample.
  radius: f32,
  // Length of the step that led to t.
  step: f32,
  // Running slope of the distance along the ray.
  slope: f32,
  // The accepted sample that came closest to a hit, by radius / t.
  best_t: f32,
  best_ratio: f32,
  status: u32,
}

// A tracer about to take its first sample at t_min.
fn mp_trace_begin(t_min: f32) -> MpTrace {
  return MpTrace(t_min, 0.0, 0.0, -1.0, t_min, 3.4e38, MP_TRACE_MARCHING);
}

// Advances the tracer with the field's value d at its current point. A sample
// is a hit when its safe radius is below max(epsilon, cone * t); the ray is a
// miss once t passes t_max. A tracer that is not marching is returned unchanged.
fn mp_trace_step(s: MpTrace, d: vec2f, t_max: f32, cone: f32, epsilon: f32, beta: f32) -> MpTrace {
  if (s.status != MP_TRACE_MARCHING) {
    return s;
  }
  let signed = d.x / d.y;
  let r = abs(signed);
  var o = s;
  if (s.step > s.radius + r) {
    o.t = s.t - s.step + s.radius;
    o.step = s.radius;
    o.slope = -1.0;
    return o;
  }
  if (s.step > 0.0) {
    o.slope = (1.0 - beta) * s.slope + beta * ((r - s.radius) / s.step);
  }
  let ratio = signed / max(s.t, 1e-20);
  if (ratio < s.best_ratio) {
    o.best_t = s.t;
    o.best_ratio = ratio;
  }
  o.radius = r;
  if (signed < max(epsilon, cone * s.t)) {
    o.status = MP_TRACE_HIT;
    return o;
  }
  o.step = 2.0 * r / (1.0 - o.slope);
  o.t = s.t + o.step;
  if (o.t > t_max) {
    o.status = MP_TRACE_MISS;
  }
  return o;
}
