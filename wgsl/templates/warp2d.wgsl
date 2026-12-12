//! template: basis2d
//! module: warp/{{BASIS}}
//! requires: fractal/{{BASIS}}, warp/jacobian
// Domain warp by fBm of mp_{{BASIS}}: q = p + amplitude * (n0, n1), where n0
// and n1 are fBm of p * frequency with seeds seed and seed + 64. Returns q and
// the Jacobian dq/dp, from the analytic gradients.
fn mp_warp_{{BASIS}}(p: vec2f, seed: u32, amplitude: f32, frequency: f32, octaves: f32, lacunarity: f32, gain: f32) -> MpWarp2 {
  let n0 = mp_fbm_{{BASIS}}(p * frequency, seed, octaves, lacunarity, gain);
  let n1 = mp_fbm_{{BASIS}}(p * frequency, seed + 64u, octaves, lacunarity, gain);
  let k = amplitude * frequency;
  return MpWarp2(
    p + amplitude * vec2f(n0.x, n1.x),
    mat2x2f(vec2f(1.0 + k * n0.y, k * n1.y), vec2f(k * n0.z, 1.0 + k * n1.z)));
}
