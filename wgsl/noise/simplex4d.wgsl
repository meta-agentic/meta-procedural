//! requires: hash/pcg, hash/unit
// 4D simplex noise with analytic gradient (Perlin 2001; Gustavson 2005).
// Kernel (1/2 - r^2)^4; value in [-1, 1]. Use the fourth coordinate as time
// to animate a solid texture.

struct MpNoise4 {
  value: f32,
  gradient: vec4f,
}

// Contribution of one corner. o is the offset from the corner to the sample;
// its gradient is added to grad and the value term is returned.
fn mp_simplex4d_corner(o: vec4f, cell: vec4i, seed: u32, grad: ptr<function, vec4f>) -> f32 {
  let t = 0.5 - dot(o, o);
  if (t <= 0.0) {
    return 0.0;
  }
  let h = mp_hash4(cell, seed);
  let g = mp_unit4(h.x, h.y, h.z);
  let gd = dot(g, o);
  let t2 = t * t;
  let t4 = t2 * t2;
  *grad += t4 * g - (8.0 * t2 * t * gd) * o;
  return t4 * gd;
}

fn mp_simplex4d(p: vec4f, seed: u32) -> MpNoise4 {
  const G4 = 0.1381966011250105;
  let s = (p.x + p.y + p.z + p.w) * 0.30901699437494745;
  let fi = floor(p + s);
  let t = (fi.x + fi.y + fi.z + fi.w) * G4;
  let p0 = p - (fi - t);
  // Rank each coordinate by the number of others it exceeds; a tie goes to the
  // earlier coordinate, so the ranks are a permutation of 0..3.
  let a = step(p0.yzw, p0.xxx);
  let b = step(p0.zw, p0.yy);
  let c = step(p0.w, p0.z);
  let rank = vec4f(
    a.x + a.y + a.z,
    1.0 - a.x + b.x + b.y,
    2.0 - a.y - b.x + c,
    3.0 - a.z - b.y - c);
  let i = vec4i(fi);
  var grad = vec4f(0.0);
  var n = 0.0;
  // Corner m steps along the coordinates of rank >= 4 - m.
  for (var m = 0; m < 5; m++) {
    let d = step(vec4f(3.5 - f32(m)), rank);
    n += mp_simplex4d_corner(p0 - d + f32(m) * G4, i + vec4i(d), seed, &grad);
  }
  return MpNoise4(108.567826464 * n, 108.567826464 * grad);
}
