//! requires: hash/pcg, hash/unit
// Simplex noise (Perlin 2001; Gustavson 2005) with analytic gradient.
// 2D returns (value, d/dx, d/dy); 3D returns (value, d/dx, d/dy, d/dz).
// Kernel (1/2 - r^2)^4 in both dimensions; value in [-1, 1].

// Contribution of one corner. o is the offset from the corner to the sample.
fn mp_simplex2d_corner(o: vec2f, cell: vec2i, seed: u32) -> vec3f {
  let t = 0.5 - dot(o, o);
  if (t <= 0.0) {
    return vec3f(0.0);
  }
  let g = mp_unit2(mp_hash2(cell, seed).x);
  let gd = dot(g, o);
  let t2 = t * t;
  let t4 = t2 * t2;
  return vec3f(t4 * gd, t4 * g - (8.0 * t2 * t * gd) * o);
}

fn mp_simplex2d(p: vec2f, seed: u32) -> vec3f {
  const G2 = 0.21132486540518713;
  let s = (p.x + p.y) * 0.3660254037844386;
  let fi = floor(p + s);
  let t = (fi.x + fi.y) * G2;
  let p0 = p - (fi - t);
  let i1 = step(p0.y, p0.x);
  let o1 = vec2f(i1, 1.0 - i1);
  let i = vec2i(fi);
  let n = mp_simplex2d_corner(p0, i, seed)
    + mp_simplex2d_corner(p0 - o1 + G2, i + vec2i(o1), seed)
    + mp_simplex2d_corner(p0 - 1.0 + 2.0 * G2, i + vec2i(1, 1), seed);
  return 99.20433458271867 * n;
}

fn mp_simplex3d_corner(o: vec3f, cell: vec3i, seed: u32) -> vec4f {
  let t = 0.5 - dot(o, o);
  if (t <= 0.0) {
    return vec4f(0.0);
  }
  let h = mp_hash3(cell, seed);
  let g = mp_unit3(h.x, h.y);
  let gd = dot(g, o);
  let t2 = t * t;
  let t4 = t2 * t2;
  return vec4f(t4 * gd, t4 * g - (8.0 * t2 * t * gd) * o);
}

fn mp_simplex3d(p: vec3f, seed: u32) -> vec4f {
  const G3 = 0.16666666666666666;
  let s = (p.x + p.y + p.z) * 0.3333333333333333;
  let fi = floor(p + s);
  let t = (fi.x + fi.y + fi.z) * G3;
  let p0 = p - (fi - t);
  // Rank each coordinate by the number of others it exceeds; a tie goes to the
  // earlier coordinate, so the ranks are a permutation of 0, 1, 2 even when
  // all three are equal.
  let a = step(p0.yz, p0.xx);
  let b = step(p0.z, p0.y);
  let rank = vec3f(a.x + a.y, 1.0 - a.x + b, 2.0 - a.y - b);
  let o1 = step(vec3f(1.5), rank);
  let o2 = step(vec3f(0.5), rank);
  let i = vec3i(fi);
  let n = mp_simplex3d_corner(p0, i, seed)
    + mp_simplex3d_corner(p0 - o1 + G3, i + vec3i(o1), seed)
    + mp_simplex3d_corner(p0 - o2 + 2.0 * G3, i + vec3i(o2), seed)
    + mp_simplex3d_corner(p0 - 1.0 + 3.0 * G3, i + vec3i(1, 1, 1), seed);
  return 107.6534853972 * n;
}
