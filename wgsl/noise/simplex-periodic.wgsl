//! requires: hash/pcg, hash/unit
// Periodic simplex noise (after Gustavson and McEwan 2022, JCGT 11(1)) on
// lattices that tile along the axes. 2D: vertices (i - j/2, j), kernel
// (0.8 - r^2)^4, periods any integer in x and any even integer in y. 3D: the
// simplex3d lattice reoriented, vertices M^-1 i with M = [[0,1,1],[1,0,1],[1,1,0]],
// kernel (1/2 - r^2)^4, any integer periods. A period of 0 leaves that axis
// non-periodic. Vertices are wrapped in integer arithmetic before hashing.

fn mp_simplex2d_periodic_vertex(v: vec2i, period: vec2i) -> vec2i {
  let j = mp_wrap2(v, period).y;
  let i = v.x - (v.y - j) / 2;
  let x2 = 2 * i - j;
  return vec2i(i - (x2 - mp_wrap2(vec2i(x2, 0), vec2i(2 * period.x, 0)).x) / 2, j);
}

fn mp_simplex2d_periodic_corner(o: vec2f, cell: vec2i, period: vec2i, seed: u32) -> vec3f {
  let t = 0.8 - dot(o, o);
  if (t <= 0.0) {
    return vec3f(0.0);
  }
  let g = mp_unit2(mp_hash2(mp_simplex2d_periodic_vertex(cell, period), seed).x);
  let gd = dot(g, o);
  let t2 = t * t;
  let t4 = t2 * t2;
  return vec3f(t4 * gd, t4 * g - (8.0 * t2 * t * gd) * o);
}

fn mp_simplex2d_periodic(p: vec2f, period: vec2i, seed: u32) -> vec3f {
  let u = p.x + 0.5 * p.y;
  let fi = floor(vec2f(u, p.y));
  let p0 = p - vec2f(fi.x - 0.5 * fi.y, fi.y);
  let i1 = step(p.y - fi.y, u - fi.x);
  let o1 = vec2f(i1, 1.0 - i1);
  let i = vec2i(fi);
  let n = mp_simplex2d_periodic_corner(p0, i, period, seed)
    + mp_simplex2d_periodic_corner(p0 - vec2f(o1.x - 0.5 * o1.y, o1.y), i + vec2i(o1), period, seed)
    + mp_simplex2d_periodic_corner(p0 - vec2f(0.5, 1.0), i + vec2i(1, 1), period, seed);
  return 10.928215285841131 * n;
}

// Twice a vertex's position is an integer vector whose components share a
// parity; wrapping each by an even 2p keeps it, so the halves are exact.
fn mp_simplex3d_periodic_vertex(c: vec3i, period: vec3i) -> vec3i {
  let v = mp_wrap3(vec3i(-c.x + c.y + c.z, c.x - c.y + c.z, c.x + c.y - c.z), 2 * period);
  return vec3i(v.y + v.z, v.x + v.z, v.x + v.y) / 2;
}

// M^-1 c: the position of lattice vertex c.
fn mp_simplex3d_periodic_pos(c: vec3f) -> vec3f {
  return 0.5 * vec3f(-c.x + c.y + c.z, c.x - c.y + c.z, c.x + c.y - c.z);
}

fn mp_simplex3d_periodic_corner(o: vec3f, cell: vec3i, period: vec3i, seed: u32) -> vec4f {
  let t = 0.5 - dot(o, o);
  if (t <= 0.0) {
    return vec4f(0.0);
  }
  let h = mp_hash3(mp_simplex3d_periodic_vertex(cell, period), seed);
  let g = mp_unit3(h.x, h.y);
  let gd = dot(g, o);
  let t2 = t * t;
  let t4 = t2 * t2;
  return vec4f(t4 * gd, t4 * g - (8.0 * t2 * t * gd) * o);
}

fn mp_simplex3d_periodic(p: vec3f, period: vec3i, seed: u32) -> vec4f {
  let uvw = vec3f(p.y + p.z, p.x + p.z, p.x + p.y);
  let fi = floor(uvw);
  let f = uvw - fi;
  let p0 = p - mp_simplex3d_periodic_pos(fi);
  // Rank the fractional parts to pick the simplex, as in simplex3d.
  let a = step(f.yz, f.xx);
  let b = step(f.z, f.y);
  let rank = vec3f(a.x + a.y, 1.0 - a.x + b, 2.0 - a.y - b);
  let o1 = step(vec3f(1.5), rank);
  let o2 = step(vec3f(0.5), rank);
  let i = vec3i(fi);
  let n = mp_simplex3d_periodic_corner(p0, i, period, seed)
    + mp_simplex3d_periodic_corner(p0 - mp_simplex3d_periodic_pos(o1), i + vec3i(o1), period, seed)
    + mp_simplex3d_periodic_corner(p0 - mp_simplex3d_periodic_pos(o2), i + vec3i(o2), period, seed)
    + mp_simplex3d_periodic_corner(p0 - vec3f(0.5), i + vec3i(1), period, seed);
  return 107.6534853972 * n;
}
