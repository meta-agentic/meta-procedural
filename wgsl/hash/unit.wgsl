//! requires: hash/pcg
// Unit vectors from hash bits without sin or cos, whose error WGSL bounds only
// by 2^-11. The angle is folded into the first octant exactly and two fixed
// polynomials are evaluated there: add, multiply, floor.

// (cos, sin) of pi f / 2 for f in [0, 1/2]: Taylor series, error below 1e-7 in f32.
fn mp_cossin_octant(f: f32) -> vec2f {
  let f2 = f * f;
  let c = 1.0 + f2 * (-1.2337005501361697 + f2 * (0.25366950790104797 + f2 * (-0.020863480763352957 + f2 * (0.00091926027483942626 + f2 * -0.000025202042373060596))));
  let s = f * (1.5707963267948966 + f2 * (-0.64596409750624617 + f2 * (0.079692626246167034 + f2 * (-0.0046817541353186866 + f2 * 0.00016044118478735975))));
  return vec2f(c, s);
}

// (cos, sin) of 2 pi t, for any t. Exact on the axes.
fn mp_cossin_turn(t: f32) -> vec2f {
  let x = (t - floor(t)) * 4.0;
  let fl = floor(x);
  let q = u32(fl) & 3u;
  let f = x - fl;
  var cs: vec2f;
  if (f > 0.5) {
    cs = mp_cossin_octant(1.0 - f).yx;
  } else {
    cs = mp_cossin_octant(f);
  }
  switch q {
    case 0u { return cs; }
    case 1u { return vec2f(-cs.y, cs.x); }
    case 2u { return -cs; }
    default { return vec2f(cs.y, -cs.x); }
  }
}

// Unit vector in the plane, uniform in angle.
fn mp_unit2(h: u32) -> vec2f {
  return mp_cossin_turn(mp_unorm(h));
}

// Unit vector on the sphere, uniform in area.
fn mp_unit3(h0: u32, h1: u32) -> vec3f {
  let z = 2.0 * mp_unorm(h0) - 1.0;
  let r = sqrt(max(0.0, 1.0 - z * z));
  return vec3f(r * mp_cossin_turn(mp_unorm(h1)), z);
}

// Unit vector on the 3-sphere, uniform in volume (Hopf coordinates).
fn mp_unit4(h0: u32, h1: u32, h2: u32) -> vec4f {
  let u = mp_unorm(h0);
  return vec4f(sqrt(u) * mp_cossin_turn(mp_unorm(h1)), sqrt(1.0 - u) * mp_cossin_turn(mp_unorm(h2)));
}
