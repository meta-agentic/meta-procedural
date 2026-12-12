//! template: basis3d
//! module: warp/{{BASIS}}
//! requires: fractal/{{BASIS}}, warp/jacobian
// Domain warp by fBm of mp_{{BASIS}}: q = p + amplitude * (n0, n1, n2), fBm of
// p * frequency with seeds seed, seed + 64 and seed + 128. Returns q and the
// Jacobian dq/dp, from the analytic gradients.
fn mp_warp_{{BASIS}}(p: vec3f, seed: u32, amplitude: f32, frequency: f32, octaves: f32, lacunarity: f32, gain: f32) -> MpWarp3 {
  let n0 = mp_fbm_{{BASIS}}(p * frequency, seed, octaves, lacunarity, gain);
  let n1 = mp_fbm_{{BASIS}}(p * frequency, seed + 64u, octaves, lacunarity, gain);
  let n2 = mp_fbm_{{BASIS}}(p * frequency, seed + 128u, octaves, lacunarity, gain);
  let k = amplitude * frequency;
  return MpWarp3(
    p + amplitude * vec3f(n0.x, n1.x, n2.x),
    mat3x3f(
      vec3f(1.0 + k * n0.y, k * n1.y, k * n2.y),
      vec3f(k * n0.z, 1.0 + k * n1.z, k * n2.z),
      vec3f(k * n0.w, k * n1.w, 1.0 + k * n2.w)));
}
