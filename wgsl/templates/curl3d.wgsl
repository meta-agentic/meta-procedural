//! template: basis3d
//! module: curl/{{BASIS}}
// Curl noise (Bridson et al. 2007) from the analytic gradients of mp_{{BASIS}}:
// a divergence-free field. The vector potential is three independent noises,
// with seeds seed, seed + 1 and seed + 2.
fn mp_curl_{{BASIS}}(p: vec3f, seed: u32) -> vec3f {
  let a = mp_{{BASIS}}(p, seed);
  let b = mp_{{BASIS}}(p, seed + 1u);
  let c = mp_{{BASIS}}(p, seed + 2u);
  return vec3f(c.z - b.w, a.w - c.y, b.y - a.z);
}
