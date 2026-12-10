//! template: basis2d
//! module: curl/{{BASIS}}
// Curl noise (Bridson et al. 2007) from the analytic gradient of mp_{{BASIS}}:
// a divergence-free field in the plane, (d psi/dy, -d psi/dx).
fn mp_curl_{{BASIS}}(p: vec2f, seed: u32) -> vec2f {
  let n = mp_{{BASIS}}(p, seed);
  return vec2f(n.z, -n.y);
}
