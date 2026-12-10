//! requires:
// The number of octaves a sample can resolve. `footprint` is the width of the
// sample (a pixel, a texel) in the units of the noise input; in a fragment
// shader, max(length(dpdx(p)), length(dpdy(p))). An octave of frequency f is
// kept while f * footprint <= 1/2 (Nyquist). The result is fractional, so the
// last octave fades. Clamped to [0, max_octaves].
fn mp_lod_octaves(footprint: f32, lacunarity: f32, max_octaves: f32) -> f32 {
  if (!(footprint > 0.0)) {
    return max_octaves;
  }
  return clamp(1.0 + log(0.5 / footprint) / log(lacunarity), 0.0, max_octaves);
}
