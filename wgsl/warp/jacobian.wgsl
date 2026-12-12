//! requires:
// The result of a domain warp and what its Jacobian is for.
//
// A warp maps p to q = p + displacement(p). Its Jacobian J = dq/dp (column j
// is dq/dp_j, as WGSL stores matrices) carries derivatives through the warp:
//   gradient of f(warp(p)) with respect to p  =  transpose(J) * (gradient of f at q)
//   footprint of a pixel after the warp       =  J * (footprint before it)
// and its largest singular value bounds how far apart the warp can pull two
// nearby points, which is what a distance field needs: if f is a distance
// (slope at most 1), f(warp(p)) / stretch is a conservative step near p.

struct MpWarp2 {
  q: vec2f,
  jacobian: mat2x2f,
}

struct MpWarp3 {
  q: vec3f,
  jacobian: mat3x3f,
}

// The largest singular value of a 2x2 Jacobian, in closed form.
fn mp_warp_stretch2(j: mat2x2f) -> f32 {
  let s = 0.5 * (dot(j[0], j[0]) + dot(j[1], j[1]));
  let d = 0.5 * (dot(j[0], j[0]) - dot(j[1], j[1]));
  let c = dot(j[0], j[1]);
  return sqrt(s + sqrt(d * d + c * c));
}

// An upper bound of the largest singular value of a 3x3 Jacobian: its
// Frobenius norm. Exact when the matrix has rank one; at most sqrt(3) too large.
fn mp_warp_stretch3(j: mat3x3f) -> f32 {
  return sqrt(dot(j[0], j[0]) + dot(j[1], j[1]) + dot(j[2], j[2]));
}
