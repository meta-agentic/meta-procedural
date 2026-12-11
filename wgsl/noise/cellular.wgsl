//! requires: hash/pcg
// Cellular (Worley 1996) noise: one jittered feature point per cell, searched
// over the 3x3 (3x3x3) block around the sample. Both distances are saturated
// at 1, the lattice spacing: a point outside the block is at least 1 away, so
// min(F, 1) is exact and the result is continuous everywhere.

struct MpCellular {
  f1: f32, // distance to the nearest feature point, saturated at 1
  f2: f32, // distance to the second-nearest, saturated at 1
  id: u32, // identifies the nearest point's cell
}

fn mp_cellular2d(p: vec2f, seed: u32) -> MpCellular {
  return mp_cellular2d_periodic(p, vec2i(0), seed);
}

// Periodic in x and y with integer periods (0: that axis is not periodic). The
// feature points repeat with the lattice, so f1, f2 and id repeat too.
fn mp_cellular2d_periodic(p: vec2f, period: vec2i, seed: u32) -> MpCellular {
  let pf = floor(p);
  let i = vec2i(pf);
  let f = p - pf;
  var d1 = 1e30;
  var d2 = 1e30;
  var id = 0u;
  for (var dj = -1; dj <= 1; dj++) {
    for (var di = -1; di <= 1; di++) {
      let o = vec2i(di, dj);
      let h = mp_hash2(mp_wrap2(i + o, period), seed);
      let r = vec2f(o) + vec2f(mp_unorm(h.x), mp_unorm(h.y)) - f;
      let d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = h.z;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return MpCellular(min(sqrt(d1), 1.0), min(sqrt(d2), 1.0), id);
}

fn mp_cellular3d(p: vec3f, seed: u32) -> MpCellular {
  return mp_cellular3d_periodic(p, vec3i(0), seed);
}

fn mp_cellular3d_periodic(p: vec3f, period: vec3i, seed: u32) -> MpCellular {
  let pf = floor(p);
  let i = vec3i(pf);
  let f = p - pf;
  var d1 = 1e30;
  var d2 = 1e30;
  var id = 0u;
  for (var dk = -1; dk <= 1; dk++) {
    for (var dj = -1; dj <= 1; dj++) {
      for (var di = -1; di <= 1; di++) {
        let o = vec3i(di, dj, dk);
        let h = mp_hash3(mp_wrap3(i + o, period), seed);
        let r = vec3f(o) + vec3f(mp_unorm(h.x), mp_unorm(h.y), mp_unorm(h.z)) - f;
        let d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = h.w;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  return MpCellular(min(sqrt(d1), 1.0), min(sqrt(d2), 1.0), id);
}
