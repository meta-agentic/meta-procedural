/**
 * Utility math: the shaping functions of chapter 2 of Ebert et al.,
 * "Texturing and Modeling" (2003), and the box-filtered forms of the ones
 * with a hard edge.
 *
 * clamp, step, smoothstep, mix and fract are WGSL built-ins; the functions of
 * those names here are their references, with the built-ins' definitions. The
 * rest exist in WGSL as mp_* functions in module math/shape.
 *
 * A filtered form takes w, the width of the sample's footprint in the units
 * of x (in a fragment shader, fwidth of the argument), and returns the mean
 * of the unfiltered function over [x - w/2, x + w/2] in closed form. w <= 0
 * returns the unfiltered function.
 */

/** x limited to [lo, hi]. */
export const clamp = (x: number, lo: number, hi: number): number => Math.min(Math.max(x, lo), hi);

/** 0 below the edge, 1 at and above it. */
export const step = (edge: number, x: number): number => (x >= edge ? 1 : 0);

/** Hermite ramp from 0 at e0 to 1 at e1, e0 < e1, with zero slope at both ends. */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Linear blend: a at t = 0, b at t = 1. */
export const mix = (a: number, b: number, t: number): number => a * (1 - t) + b * t;

/** Fractional part, in [0, 1) for every x. */
export const fract = (x: number): number => x - Math.floor(x);

/** Positive modulo: x - m floor(x / m), in [0, m) for m > 0 and every x. */
export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);

/** 1 on [a, b), 0 elsewhere; a <= b. A zero-width pulse is 0 everywhere. */
export const pulse = (a: number, b: number, x: number): number => step(a, x) - step(b, x);

/**
 * A train of pulses of the given period: 1 for the first `duty` share of each
 * period, 0 for the rest. duty 0 is constantly 0 and duty 1 constantly 1.
 */
export const pulseTrain = (x: number, period: number, duty: number): number => (fract(x / period) < duty ? 1 : 0);

const INV_LN_HALF = -1.4426950408889634; // 1 / ln(1/2)

/**
 * Perlin's bias: x^(ln b / ln 1/2) on [0, 1]. Fixes 0 and 1 and sends 1/2 to
 * b; b = 1/2 is the identity. b in (0, 1). Exactly 0 at x <= 0: a GPU's pow
 * may return a small positive number there (3e-4 was measured for a small
 * exponent), so the zero is selected, not computed.
 */
export const bias = (b: number, x: number): number => (x > 0 ? Math.pow(x, Math.log(b) * INV_LN_HALF) : 0);

/**
 * Perlin's gain on [0, 1]: fixes 0, 1/2 and 1; g = 1/2 is the identity,
 * g > 1/2 steepens the middle (more contrast), g < 1/2 flattens it. g in (0, 1).
 */
export const gain = (g: number, x: number): number =>
  x < 0.5 ? 0.5 * bias(1 - g, 2 * x) : 1 - 0.5 * bias(1 - g, 2 - 2 * x);

/**
 * Schlick's rational bias (Graphics Gems IV, 1994): the same fixed points as
 * bias, with a division in place of a power, so it is identical on every device.
 */
export const biasRational = (b: number, x: number): number => x / ((1 / b - 2) * (1 - x) + 1);

/** The gain built on biasRational, with the same convention as gain. */
export const gainRational = (g: number, x: number): number =>
  x < 0.5 ? 0.5 * biasRational(1 - g, 2 * x) : 1 - 0.5 * biasRational(1 - g, 2 - 2 * x);

/** x^(1 / gamma), x >= 0; exactly 0 at x <= 0, as for bias. */
export const gammaCorrect = (gamma: number, x: number): number => (x > 0 ? Math.pow(x, 1 / gamma) : 0);

/** Linear ramp from 0 at a to 1 at b, clamped. With b <= a it is step(a, x). */
export const boxstep = (a: number, b: number, x: number): number =>
  b > a ? clamp((x - a) / (b - a), 0, 1) : step(a, x);

/** The affine map that sends [a, b] to [c, d]; not clamped. a != b. */
export const remap = (x: number, a: number, b: number, c: number, d: number): number =>
  c + ((d - c) * (x - a)) / (b - a);

/**
 * One span of a Catmull-Rom spline: k1 at t = 0, k2 at t = 1, with slopes
 * (k2 - k0) / 2 and (k3 - k1) / 2 there.
 */
export function catmullRom(k0: number, k1: number, k2: number, k3: number, t: number): number {
  const c3 = -0.5 * k0 + 1.5 * k1 - 1.5 * k2 + 0.5 * k3;
  const c2 = k0 - 2.5 * k1 + 2 * k2 - 0.5 * k3;
  const c1 = -0.5 * k0 + 0.5 * k2;
  return ((c3 * t + c2) * t + c1) * t + k1;
}

/**
 * A Catmull-Rom spline through evenly spaced knots, as in the book: x in [0, 1]
 * (clamped) runs from the second knot to the second-to-last; the first and
 * last knots only shape the end slopes. At least four knots.
 */
export function spline(x: number, knots: readonly number[]): number {
  const spans = knots.length - 3;
  if (spans < 1) throw new RangeError('spline needs at least four knots');
  const u = clamp(x, 0, 1) * spans;
  const span = Math.min(Math.floor(u), spans - 1);
  return catmullRom(knots[span]!, knots[span + 1]!, knots[span + 2]!, knots[span + 3]!, u - span);
}

/** step(edge, x) averaged over a footprint of width w: a linear ramp of width w centred on the edge. */
export const filteredStep = (edge: number, x: number, w: number): number =>
  w > 0 ? clamp((x - edge) / w + 0.5, 0, 1) : step(edge, x);

/** pulse(a, b, x) averaged over a footprint of width w: the share of the footprint inside [a, b]. */
export const filteredPulse = (a: number, b: number, x: number, w: number): number =>
  w > 0 ? Math.max(0, Math.min(b, x + 0.5 * w) - Math.max(a, x - 0.5 * w)) / w : pulse(a, b, x);

/**
 * pulseTrain(x, period, duty) averaged over a footprint of width w. The
 * integral of the train from 0 to t periods is duty floor(t) + min(fract(t), duty),
 * so the mean needs no loop however many periods the footprint covers; it
 * tends to duty as w grows.
 */
export function filteredPulseTrain(x: number, period: number, duty: number, w: number): number {
  if (!(w > 0)) return pulseTrain(x, period, duty);
  const x0 = (x - 0.5 * w) / period;
  const x1 = (x + 0.5 * w) / period;
  const whole = duty * (Math.floor(x1) - Math.floor(x0));
  return (whole + Math.min(fract(x1), duty) - Math.min(fract(x0), duty)) / (x1 - x0);
}
