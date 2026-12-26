//! requires:
// Split coordinates: a position is an integer cell and a fraction per axis,
// value = cell + f. The cell is an i32 and wraps at 2^32; the fraction is in
// the closed interval [0, 1]. Nothing here uses fract or depends on how a
// float operation is rounded.

struct MpSplit2 {
  cell: vec2i,
  f: vec2f,
}

struct MpSplit3 {
  cell: vec3i,
  f: vec3f,
}

// Splits a coordinate: the cell is floor(p), the fraction p - floor(p).
fn mp_split2(p: vec2f) -> MpSplit2 {
  let c = floor(p);
  return MpSplit2(vec2i(c), p - c);
}

fn mp_split3(p: vec3f) -> MpSplit3 {
  let c = floor(p);
  return MpSplit3(vec3i(c), p - c);
}

// Brings a fraction that has left [0, 1] back, carrying into the cell. A tiny
// negative fraction comes back as exactly 1, which every split function accepts.
fn mp_split_normalize2(cell: vec2i, f: vec2f) -> MpSplit2 {
  let c = floor(f);
  return MpSplit2(cell + vec2i(c), f - c);
}

fn mp_split_normalize3(cell: vec3i, f: vec3f) -> MpSplit3 {
  let c = floor(f);
  return MpSplit3(cell + vec3i(c), f - c);
}

// The coordinate times 2^octave, exactly. octave is 0 to 30.
fn mp_split_scale2(cell: vec2i, f: vec2f, octave: u32) -> MpSplit2 {
  let m = f * f32(1u << octave);
  let c = floor(m);
  return MpSplit2((cell << vec2u(octave)) + vec2i(c), m - c);
}

fn mp_split_scale3(cell: vec3i, f: vec3f, octave: u32) -> MpSplit3 {
  let m = f * f32(1u << octave);
  let c = floor(m);
  return MpSplit3((cell << vec3u(octave)) + vec3i(c), m - c);
}
