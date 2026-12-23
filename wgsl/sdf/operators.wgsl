//! requires:
// Operators on signed distance fields carried as vec2f(d, lip). Each states
// how the Lipschitz bound of its result follows from its arguments, so a
// tracer may step by |d| / lip through any composition.

// Union. Bound: the larger of the two.
fn mp_sdf_union(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(min(a.x, b.x), max(a.y, b.y));
}

// Intersection. Bound: the larger of the two.
fn mp_sdf_intersect(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(max(a.x, b.x), max(a.y, b.y));
}

// a without b. Bound: the larger of the two.
fn mp_sdf_subtract(a: vec2f, b: vec2f) -> vec2f {
  return vec2f(max(a.x, -b.x), max(a.y, b.y));
}

// The quadratic smooth minimum with blend width k: min(a, b) where
// |a - b| >= k, below it by at most k / 4 in between. Its gradient is a convex
// combination of the gradients of a and b.
fn mp_sdf_smin(a: f32, b: f32, k: f32) -> f32 {
  if (!(k > 0.0)) {
    return min(a, b);
  }
  let h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

// Smooth union with blend width k. Bound: the larger of the two.
fn mp_sdf_smooth_union(a: vec2f, b: vec2f, k: f32) -> vec2f {
  return vec2f(mp_sdf_smin(a.x, b.x, k), max(a.y, b.y));
}

// Smooth intersection with blend width k. Bound: the larger of the two.
fn mp_sdf_smooth_intersect(a: vec2f, b: vec2f, k: f32) -> vec2f {
  return vec2f(-mp_sdf_smin(-a.x, -b.x, k), max(a.y, b.y));
}

// a without b, smoothly. Bound: the larger of the two.
fn mp_sdf_smooth_subtract(a: vec2f, b: vec2f, k: f32) -> vec2f {
  return vec2f(-mp_sdf_smin(-a.x, b.x, k), max(a.y, b.y));
}

// Rounds a shape by r. Bound unchanged.
fn mp_sdf_round(a: vec2f, r: f32) -> vec2f {
  return vec2f(a.x - r, a.y);
}

// A shell of half-thickness t around the surface. Bound unchanged.
fn mp_sdf_shell(a: vec2f, t: f32) -> vec2f {
  return vec2f(abs(a.x) - t, a.y);
}

// The result of evaluating a field at p / s, for a uniform scale s > 0.
// Bound unchanged.
fn mp_sdf_scale(a: vec2f, s: f32) -> vec2f {
  return vec2f(a.x * s, a.y);
}

// Displaces a surface by amplitude * value, where value is a field whose
// gradient is no longer than gradient_bound. Bound: lip + |amplitude| * gradient_bound.
fn mp_sdf_displace(a: vec2f, value: f32, amplitude: f32, gradient_bound: f32) -> vec2f {
  return vec2f(a.x + amplitude * value, a.y + abs(amplitude) * gradient_bound);
}

// The same surface as a field of Lipschitz bound 1: d / lip. Apply it to a
// steep member before a union, so the union's bound is not raised for the
// members that are exact.
fn mp_sdf_unit(a: vec2f) -> vec2f {
  return vec2f(a.x / a.y, 1.0);
}

// The largest step a tracer may take from a point where the field reads a.
fn mp_sdf_safe_step(a: vec2f) -> f32 {
  return abs(a.x) / a.y;
}
