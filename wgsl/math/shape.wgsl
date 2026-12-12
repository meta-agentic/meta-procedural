//! requires:
// Utility math: the shaping functions of chapter 2 of Ebert et al. (2003) that
// are not WGSL built-ins, and box-filtered forms of the ones with a hard edge.
// A filtered form takes w, the width of the sample's footprint in the units of
// x (fwidth of the argument in a fragment shader), and returns the mean of the
// unfiltered function over [x - w/2, x + w/2]. w <= 0 returns it unfiltered.

// Positive modulo, in [0, m) for m > 0 and every x.
fn mp_mod(x: f32, m: f32) -> f32 {
  return x - m * floor(x / m);
}

// 1 on [a, b), 0 elsewhere; a <= b.
fn mp_pulse(a: f32, b: f32, x: f32) -> f32 {
  return step(a, x) - step(b, x);
}

// 1 for the first `duty` share of each period, 0 for the rest.
fn mp_pulse_train(x: f32, period: f32, duty: f32) -> f32 {
  return select(0.0, 1.0, fract(x / period) < duty);
}

// Perlin's bias on [0, 1]: fixes 0 and 1, sends 1/2 to b. b in (0, 1).
// The zero at x <= 0 is selected, not computed: pow(0, y) is not exactly 0 on
// every device.
fn mp_bias(b: f32, x: f32) -> f32 {
  if (x > 0.0) {
    return pow(x, log(b) * -1.4426950408889634);
  }
  return 0.0;
}

// Perlin's gain on [0, 1]: fixes 0, 1/2 and 1; g > 1/2 steepens the middle.
fn mp_gain(g: f32, x: f32) -> f32 {
  if (x < 0.5) {
    return 0.5 * mp_bias(1.0 - g, 2.0 * x);
  }
  return 1.0 - 0.5 * mp_bias(1.0 - g, 2.0 - 2.0 * x);
}

// Schlick's rational bias: the same fixed points, without pow.
fn mp_bias_rational(b: f32, x: f32) -> f32 {
  return x / ((1.0 / b - 2.0) * (1.0 - x) + 1.0);
}

fn mp_gain_rational(g: f32, x: f32) -> f32 {
  if (x < 0.5) {
    return 0.5 * mp_bias_rational(1.0 - g, 2.0 * x);
  }
  return 1.0 - 0.5 * mp_bias_rational(1.0 - g, 2.0 - 2.0 * x);
}

// x^(1 / gamma), x >= 0; exactly 0 at x <= 0.
fn mp_gamma_correct(gamma: f32, x: f32) -> f32 {
  if (x > 0.0) {
    return pow(x, 1.0 / gamma);
  }
  return 0.0;
}

// Linear ramp from 0 at a to 1 at b, clamped. With b <= a it is step(a, x).
fn mp_boxstep(a: f32, b: f32, x: f32) -> f32 {
  if (b > a) {
    return clamp((x - a) / (b - a), 0.0, 1.0);
  }
  return step(a, x);
}

// The affine map that sends [a, b] to [c, d]; not clamped.
fn mp_remap(x: f32, a: f32, b: f32, c: f32, d: f32) -> f32 {
  return c + ((d - c) * (x - a)) / (b - a);
}

// One span of a Catmull-Rom spline: k1 at t = 0, k2 at t = 1. Index your own
// knot array with floor(x * spans) to build a spline of several spans.
fn mp_catmull_rom(k0: f32, k1: f32, k2: f32, k3: f32, t: f32) -> f32 {
  let c3 = -0.5 * k0 + 1.5 * k1 - 1.5 * k2 + 0.5 * k3;
  let c2 = k0 - 2.5 * k1 + 2.0 * k2 - 0.5 * k3;
  let c1 = -0.5 * k0 + 0.5 * k2;
  return ((c3 * t + c2) * t + c1) * t + k1;
}

// step(edge, x) averaged over a footprint of width w.
fn mp_filtered_step(edge: f32, x: f32, w: f32) -> f32 {
  if (w > 0.0) {
    return clamp((x - edge) / w + 0.5, 0.0, 1.0);
  }
  return step(edge, x);
}

// mp_pulse(a, b, x) averaged over a footprint of width w.
fn mp_filtered_pulse(a: f32, b: f32, x: f32, w: f32) -> f32 {
  if (w > 0.0) {
    return max(0.0, min(b, x + 0.5 * w) - max(a, x - 0.5 * w)) / w;
  }
  return mp_pulse(a, b, x);
}

// mp_pulse_train averaged over a footprint of width w, in closed form for any
// number of periods under the footprint. Tends to duty as w grows.
fn mp_filtered_pulse_train(x: f32, period: f32, duty: f32, w: f32) -> f32 {
  if (!(w > 0.0)) {
    return mp_pulse_train(x, period, duty);
  }
  let x0 = (x - 0.5 * w) / period;
  let x1 = (x + 0.5 * w) / period;
  let whole = duty * (floor(x1) - floor(x0));
  return (whole + min(fract(x1), duty) - min(fract(x0), duty)) / (x1 - x0);
}
