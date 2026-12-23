/**
 * Light from a distance field: the normal, a soft shadow and ambient occlusion
 * (ADR 0006). Like the tracer, each is written so the caller evaluates the
 * field: a shader function cannot take the field as a parameter.
 *
 * The shadow and the occlusion read the field as a distance. They are right on
 * an exact distance; on a field that is only a bound (lip above 1, or inside a
 * smooth blend) the surface reads closer than it is, so both come out darker,
 * never lighter.
 */
import type { Sdf } from './sdf.ts';
import { TRACE_HIT, TRACE_MARCHING, TRACE_MISS } from './trace.ts';

type Field = (x: number, y: number, z: number) => Sdf;

/**
 * The four sample directions of the normal estimate: the vertices of a
 * tetrahedron. Four field evaluations, against six for central differences;
 * the price is an error of first order in h, about h times the curvature.
 */
export const SDF_NORMAL_OFFSETS: readonly (readonly [number, number, number])[] = [
  [1, -1, -1],
  [-1, -1, 1],
  [-1, 1, -1],
  [1, 1, 1],
];

/**
 * The unit normal from the field's distances d0..d3 at p + h * SDF_NORMAL_OFFSETS[i].
 * Returns [0, 0, 0] where the four are equal.
 */
export function sdfNormalFrom(d0: number, d1: number, d2: number, d3: number): [number, number, number] {
  const x = d0 - d1 - d2 + d3;
  const y = -d0 - d1 + d2 + d3;
  const z = -d0 + d1 - d2 + d3;
  const n = Math.hypot(x, y, z);
  return n > 0 ? [x / n, y / n, z / n] : [0, 0, 0];
}

/** The unit normal of a field at a point, sampled at distance h along the tetrahedron directions. */
export function sdfNormal(field: Field, x: number, y: number, z: number, h: number): [number, number, number] {
  const d = SDF_NORMAL_OFFSETS.map(([ox, oy, oz]) => field(x + h * ox, y + h * oy, z + h * oz)[0]);
  return sdfNormalFrom(d[0]!, d[1]!, d[2]!, d[3]!);
}

export interface Shadow {
  /** Distance along the shadow ray of the next sample. */
  t: number;
  /** Safe radius at the previous sample. */
  previous: number;
  /** The light that reaches the point so far, in [0, 1]. */
  light: number;
  /** TRACE_MARCHING, TRACE_HIT (occluded) or TRACE_MISS (the ray reached tMax). */
  status: number;
}

/** A shadow ray about to take its first sample at tMin, which should clear the surface it starts on. */
export function shadowBegin(tMin: number): Shadow {
  return { t: tMin, previous: 1e20, light: 1, status: TRACE_MARCHING };
}

/**
 * Advances a shadow ray with the field's value d at its current point.
 * `sharpness` is k: a light of angular radius about 1 / k. The penumbra is
 * min over the samples of k * (closest approach) / (distance to it), with the
 * closest approach between two samples estimated from their radii (Quilez,
 * after Aaltonen), which removes the banding of the plain form.
 */
export function shadowStep(s: Shadow, d: Sdf, tMax: number, sharpness: number, epsilon: number): Shadow {
  if (s.status !== TRACE_MARCHING) return s;
  const h = d[0] / d[1];
  if (h < epsilon) return { t: s.t, previous: h, light: 0, status: TRACE_HIT };
  const y = (h * h) / (2 * s.previous);
  const closest = Math.sqrt(Math.max(h * h - y * y, 0));
  const light = Math.min(s.light, (sharpness * closest) / Math.max(s.t - y, 1e-20));
  const t = s.t + h;
  return { t, previous: h, light, status: t > tMax ? TRACE_MISS : TRACE_MARCHING };
}

/**
 * The light that reaches a point from a direction, in [0, 1]: the loop around
 * shadowStep. tMax is the distance to the light. A spent budget returns the
 * light found so far.
 */
export function softShadow(
  field: Field,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  options: { tMin: number; tMax: number; sharpness: number; epsilon?: number; maxSteps?: number },
): number {
  const { tMin, tMax, sharpness, epsilon = 1e-4, maxSteps = 64 } = options;
  let s = shadowBegin(tMin);
  for (let i = 0; i < maxSteps && s.status === TRACE_MARCHING; i++) {
    s = shadowStep(s, field(ox + s.t * dx, oy + s.t * dy, oz + s.t * dz), tMax, sharpness, epsilon);
  }
  return s.light;
}

/** The number of samples ambient occlusion takes along the normal. */
export const SDF_AO_SAMPLES = 5;

/** How far along the normal sample i of the ambient occlusion sits, for a given radius. */
export function sdfAoDistance(i: number, radius: number): number {
  return (radius * (i + 1)) / SDF_AO_SAMPLES;
}

/**
 * Adds sample i to an occlusion that starts at 0. On open ground the field at
 * distance h along the normal reads h; anything nearer is an occluder, and the
 * shortfall (h - d) / h is its share, weighted 2^-i so near samples count most.
 * The ambient light is 1 minus the total, which stays in [0, 1].
 */
export function sdfAoAdd(occlusion: number, i: number, d: Sdf, radius: number): number {
  const h = sdfAoDistance(i, radius);
  const shortfall = Math.min(Math.max((h - d[0] / d[1]) / h, 0), 1);
  return occlusion + (shortfall * 0.5 ** i) / 1.9375;
}

/** The ambient light at a surface point with unit normal n, in [0, 1]: 1 on open ground. */
export function sdfAmbientOcclusion(field: Field, x: number, y: number, z: number, nx: number, ny: number, nz: number, radius: number): number {
  let occlusion = 0;
  for (let i = 0; i < SDF_AO_SAMPLES; i++) {
    const h = sdfAoDistance(i, radius);
    occlusion = sdfAoAdd(occlusion, i, field(x + h * nx, y + h * ny, z + h * nz), radius);
  }
  return 1 - occlusion;
}
