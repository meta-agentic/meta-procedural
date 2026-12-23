/**
 * Sphere tracing with automatic step relaxation (ADR 0006).
 *
 * The tracer is a stepper: it never calls the field. The caller evaluates the
 * field at the tracer's current point and hands the result to `traceStep`,
 * which decides where the next sample goes. That is the only form a shader
 * language without function parameters allows, and the reference keeps it so
 * the two implementations are the same code.
 *
 *   let s = traceBegin(tMin);
 *   for (let i = 0; i < budget && s.status === TRACE_MARCHING; i++) {
 *     s = traceStep(s, field(origin + s.t * direction), tMax, cone, epsilon, beta);
 *   }
 *
 * Steps follow Bán and Valasek (2023): the step is 2r / (1 - m), with m a
 * running average of the slope of the distance along the ray, so a ray that
 * runs beside a surface takes steps up to twice the safe radius. A step longer
 * than the safe radius is checked afterwards: it is accepted when the safe
 * spheres at its two ends overlap, step <= r + |R|, and replaced by the plain
 * step r otherwise. The safe radius is |d| / lip, so the tracer is correct for
 * any field that declares a true Lipschitz bound.
 */
import type { Sdf } from './sdf.ts';

/** The ray has neither hit nor left the interval yet. */
export const TRACE_MARCHING = 0;
/** The safe radius fell below the tolerance: `t` is the hit distance. */
export const TRACE_HIT = 1;
/** The ray passed tMax without a hit. */
export const TRACE_MISS = 2;
/** The slope-averaging weight Bán and Valasek recommend. 0 gives plain sphere tracing. */
export const TRACE_BETA = 0.3;

export interface Trace {
  /** Distance along the ray of the point the field must be evaluated at next (or of the hit). */
  t: number;
  /** Safe radius at the last accepted sample. */
  radius: number;
  /** Length of the step that led to `t`. */
  step: number;
  /** Running slope of the distance along the ray, in [-1, 1]. */
  slope: number;
  /** Distance of the accepted sample that came closest to a hit, by radius / t. */
  bestT: number;
  /** That sample's signed radius / t: the half-angle of the widest cone that misses the surface there. */
  bestRatio: number;
  status: number;
}

/** A tracer about to take its first sample at tMin. */
export function traceBegin(tMin: number): Trace {
  return { t: tMin, radius: 0, step: 0, slope: -1, bestT: tMin, bestRatio: Infinity, status: TRACE_MARCHING };
}

/**
 * Advances the tracer with the field's value `d` at its current point.
 *
 * - tMax: the ray is a miss once t passes it.
 * - cone: the tangent of the half-angle of the pixel's cone; a sample is a hit
 *   when its safe radius is below max(epsilon, cone * t). 0 for a fixed tolerance.
 * - epsilon: the smallest tolerance, in distance units. Must be positive.
 * - beta: the relaxation weight, TRACE_BETA by default; 0 for plain sphere tracing.
 *
 * A tracer that is not marching is returned unchanged.
 */
export function traceStep(s: Trace, d: Sdf, tMax: number, cone: number, epsilon: number, beta: number = TRACE_BETA): Trace {
  if (s.status !== TRACE_MARCHING) return s;
  const signed = d[0] / d[1];
  const R = Math.abs(signed);
  if (s.step > s.radius + R) {
    // The relaxed step may have crossed a surface: take the plain step instead.
    return { ...s, t: s.t - s.step + s.radius, step: s.radius, slope: -1 };
  }
  let slope = s.slope;
  if (s.step > 0) slope = (1 - beta) * slope + beta * ((R - s.radius) / s.step);
  const ratio = signed / Math.max(s.t, 1e-20);
  const better = ratio < s.bestRatio;
  const bestT = better ? s.t : s.bestT;
  const bestRatio = better ? ratio : s.bestRatio;
  if (signed < Math.max(epsilon, cone * s.t)) {
    return { t: s.t, radius: R, step: s.step, slope, bestT, bestRatio, status: TRACE_HIT };
  }
  const step = (2 * R) / (1 - slope);
  const t = s.t + step;
  return { t, radius: R, step, slope, bestT, bestRatio, status: t > tMax ? TRACE_MISS : TRACE_MARCHING };
}

export interface SphereTraceOptions {
  tMin?: number;
  tMax: number;
  cone?: number;
  epsilon?: number;
  beta?: number;
  /** The most field evaluations the trace may spend. */
  maxSteps?: number;
}

/**
 * Traces a ray through a field: the loop around `traceStep`. Returns the final
 * tracer state and the number of field evaluations spent. A result that is
 * still marching ran out of budget; its `bestT` is the closest approach.
 * The direction must be a unit vector.
 */
export function sphereTrace(
  field: (x: number, y: number, z: number) => Sdf,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  options: SphereTraceOptions,
): Trace & { steps: number } {
  const { tMin = 0, tMax, cone = 0, epsilon = 1e-4, beta = TRACE_BETA, maxSteps = 128 } = options;
  let s = traceBegin(tMin);
  let steps = 0;
  while (steps < maxSteps && s.status === TRACE_MARCHING) {
    s = traceStep(s, field(ox + s.t * dx, oy + s.t * dy, oz + s.t * dz), tMax, cone, epsilon, beta);
    steps++;
  }
  return { ...s, steps };
}
