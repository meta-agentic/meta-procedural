//! requires:
// Threefry 4x32-20: a keyed bijection of four 32-bit words (Salmon et al.
// 2011). For a fixed key, two different counters never give the same output.
// Only u32 addition, rotation and exclusive-or, so the result is bit-exact on
// every device. The derivation function of the seed tree; too costly for a
// per-pixel hash.

const MP_THREEFRY_ROTATIONS = array<vec2u, 8>(
  vec2u(10u, 26u), vec2u(11u, 21u), vec2u(13u, 27u), vec2u(23u, 5u),
  vec2u(6u, 20u), vec2u(17u, 11u), vec2u(25u, 10u), vec2u(18u, 20u));

fn mp_rotl(x: u32, n: u32) -> u32 {
  return (x << n) | (x >> (32u - n));
}

fn mp_threefry4x32(key: vec4u, counter: vec4u) -> vec4u {
  let ks = array<u32, 5>(key.x, key.y, key.z, key.w, 0x1bd11bdau ^ key.x ^ key.y ^ key.z ^ key.w);
  var x = counter + key;
  for (var r = 0u; r < 20u; r++) {
    let rot = MP_THREEFRY_ROTATIONS[r % 8u];
    if (r % 2u == 0u) {
      x.x += x.y;
      x.y = mp_rotl(x.y, rot.x) ^ x.x;
      x.z += x.w;
      x.w = mp_rotl(x.w, rot.y) ^ x.z;
    } else {
      x.x += x.w;
      x.w = mp_rotl(x.w, rot.x) ^ x.x;
      x.z += x.y;
      x.y = mp_rotl(x.y, rot.y) ^ x.z;
    }
    if (r % 4u == 3u) {
      let s = (r + 1u) / 4u;
      x += vec4u(ks[s % 5u], ks[(s + 1u) % 5u], ks[(s + 2u) % 5u], ks[(s + 3u) % 5u] + s);
    }
  }
  return x;
}
