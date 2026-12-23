//! requires:
// Operators on the domain of a distance field: they change where the field is
// evaluated, and state what that does to its Lipschitz bound.

// One axis of a repetition: the cell index of the own cell (near false) or of
// the neighbour the point leans towards (near true). A period of 0 leaves the
// axis alone.
fn mp_repeat_axis(v: f32, period: f32, near: bool) -> f32 {
  if (!(period > 0.0)) {
    return 0.0;
  }
  let id = floor(v / period + 0.5);
  if (!near) {
    return id;
  }
  if (v - period * id >= 0.0) {
    return id + 1.0;
  }
  return id - 1.0;
}

// The cell index of candidate k of a repetition with the given period. Bit 0
// of k chooses, along x, between the point's own cell and the neighbour it
// leans towards; bits 1 and 2 do the same along y and z.
fn mp_repeat_cell(p: vec3f, period: vec3f, k: u32) -> vec3f {
  return vec3f(
    mp_repeat_axis(p.x, period.x, (k & 1u) != 0u),
    mp_repeat_axis(p.y, period.y, (k & 2u) != 0u),
    mp_repeat_axis(p.z, period.z, (k & 4u) != 0u));
}

// The point in the frame of candidate cell k. The union of the shape over
// k = 0..7 is the exact distance to the repeated shape, provided the copies
// are identical and the shape fits in its cell. Folding into the own cell
// alone (k = 0) is not a bound for a shape that is not symmetric about the
// cell walls.
//
//   var d = vec2f(1e20, 1.0);
//   for (var k = 0u; k < 8u; k++) {
//     d = mp_sdf_union(d, shape(mp_repeat_local(p, period, k)));
//   }
fn mp_repeat_local(p: vec3f, period: vec3f, k: u32) -> vec3f {
  return p - period * mp_repeat_cell(p, period, k);
}

// A shape stretched by s (all positive): pass the field's value at p / s.
// A bound, not an exact distance, unless the three factors are equal.
fn mp_sdf_stretch(a: vec2f, s: vec3f) -> vec2f {
  return vec2f(a.x * min(s.x, min(s.y, s.z)), a.y);
}

// A field evaluated at a warped point q(p): pass the field's value at q and a
// bound of the largest singular value of dq/dp. Bound: lip * stretch_bound.
fn mp_sdf_warp(a: vec2f, stretch_bound: f32) -> vec2f {
  return vec2f(a.x, a.y * stretch_bound);
}

// The stretch bound of q = p + amplitude * n(frequency * p), n a vector of
// `dimensions` noises whose gradients are no longer than gradient_bound.
fn mp_warp_stretch_bound(dimensions: f32, amplitude: f32, frequency: f32, gradient_bound: f32) -> f32 {
  return 1.0 + sqrt(dimensions) * abs(amplitude * frequency) * gradient_bound;
}
