//! requires:
// Signed distance primitives with a declared Lipschitz bound. Each returns
// vec2f(d, lip): d the signed distance (negative inside), lip a Lipschitz bound
// of the field. A primitive is an exact distance, so lip is 1. Centred on the
// origin.

// A sphere of radius r.
fn mp_sdf_sphere(p: vec3f, r: f32) -> vec2f {
  return vec2f(length(p) - r, 1.0);
}

// An axis-aligned box of half-extents h.
fn mp_sdf_box(p: vec3f, h: vec3f) -> vec2f {
  let q = abs(p) - h;
  return vec2f(length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0), 1.0);
}

// A torus in the xz plane: ring radius ring, tube radius tube.
fn mp_sdf_torus(p: vec3f, ring: f32, tube: f32) -> vec2f {
  return vec2f(length(vec2f(length(p.xz) - ring, p.y)) - tube, 1.0);
}

// A capsule: the points within r of the segment from a to b.
fn mp_sdf_capsule(p: vec3f, a: vec3f, b: vec3f, r: f32) -> vec2f {
  let pa = p - a;
  let e = b - a;
  let ee = dot(e, e);
  var t = 0.0;
  if (ee > 0.0) {
    t = clamp(dot(pa, e) / ee, 0.0, 1.0);
  }
  return vec2f(length(pa - t * e) - r, 1.0);
}

// A capped cylinder along y: radius r, half-height h.
fn mp_sdf_cylinder(p: vec3f, r: f32, h: f32) -> vec2f {
  let q = vec2f(length(p.xz) - r, abs(p.y) - h);
  return vec2f(length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0), 1.0);
}

// The half-space below the plane dot(n, p) = h; n must be a unit vector.
fn mp_sdf_plane(p: vec3f, n: vec3f, h: f32) -> vec2f {
  return vec2f(dot(p, n) - h, 1.0);
}
