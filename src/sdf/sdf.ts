/**
 * Signed distance fields with a declared Lipschitz bound (ADR 0006).
 *
 * Every function here returns a pair [d, lip]:
 * - d is a signed distance estimate: negative inside, positive outside, zero on
 *   the surface;
 * - lip is a Lipschitz bound of the field that produced d: |f(p) - f(q)| <=
 *   lip |p - q| for all p and q.
 *
 * A primitive is an exact distance, so its bound is 1. An operator computes the
 * bound of its result from the bounds of its arguments. A sphere tracer may
 * step by |d| / lip without passing through the surface, whatever the
 * composition; a composition never has to be re-analysed by hand.
 */

/** A signed distance estimate and a Lipschitz bound of the field it comes from. */
export type Sdf = [d: number, lip: number];

// --- Primitives: exact distances, Lipschitz bound 1. Centred on the origin. ---

/** A sphere of radius r. */
export function sdfSphere(x: number, y: number, z: number, r: number): Sdf {
  return [Math.hypot(x, y, z) - r, 1];
}

/** An axis-aligned box of half-extents (hx, hy, hz). */
export function sdfBox(x: number, y: number, z: number, hx: number, hy: number, hz: number): Sdf {
  const qx = Math.abs(x) - hx;
  const qy = Math.abs(y) - hy;
  const qz = Math.abs(z) - hz;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return [outside + Math.min(Math.max(qx, qy, qz), 0), 1];
}

/** A torus in the xz plane: ring radius R, tube radius r. */
export function sdfTorus(x: number, y: number, z: number, R: number, r: number): Sdf {
  return [Math.hypot(Math.hypot(x, z) - R, y) - r, 1];
}

/** A capsule: the points within r of the segment from a to b. */
export function sdfCapsule(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): Sdf {
  const px = x - ax;
  const py = y - ay;
  const pz = z - az;
  const ex = bx - ax;
  const ey = by - ay;
  const ez = bz - az;
  const ee = ex * ex + ey * ey + ez * ez;
  const t = ee > 0 ? Math.min(Math.max((px * ex + py * ey + pz * ez) / ee, 0), 1) : 0;
  return [Math.hypot(px - t * ex, py - t * ey, pz - t * ez) - r, 1];
}

/** A capped cylinder along y: radius r, half-height h. */
export function sdfCylinder(x: number, y: number, z: number, r: number, h: number): Sdf {
  const qr = Math.hypot(x, z) - r;
  const qy = Math.abs(y) - h;
  return [Math.hypot(Math.max(qr, 0), Math.max(qy, 0)) + Math.min(Math.max(qr, qy), 0), 1];
}

/** The half-space below the plane n . p = h; (nx, ny, nz) must be a unit vector. */
export function sdfPlane(x: number, y: number, z: number, nx: number, ny: number, nz: number, h: number): Sdf {
  return [x * nx + y * ny + z * nz - h, 1];
}

// --- Operators. Each states how the bound of its result follows from its arguments. ---

/** Union: min(a, b). Bound: the larger of the two. */
export function sdfUnion(a: Sdf, b: Sdf): Sdf {
  return [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
}

/** Intersection: max(a, b). Bound: the larger of the two. */
export function sdfIntersect(a: Sdf, b: Sdf): Sdf {
  return [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

/** a without b: max(a, -b). Bound: the larger of the two. */
export function sdfSubtract(a: Sdf, b: Sdf): Sdf {
  return [Math.max(a[0], -b[0]), Math.max(a[1], b[1])];
}

/**
 * The quadratic smooth minimum of two distances with blend width k: equal to
 * min(a, b) where |a - b| >= k, and below it by at most k / 4 in between. Its
 * gradient is a convex combination of the gradients of a and b, so it is no
 * steeper than the steeper of the two.
 */
const smin = (a: number, b: number, k: number): number => {
  if (!(k > 0)) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Smooth union with blend width k (in distance units). Bound: the larger of the two. */
export function sdfSmoothUnion(a: Sdf, b: Sdf, k: number): Sdf {
  return [smin(a[0], b[0], k), Math.max(a[1], b[1])];
}

/** Smooth intersection with blend width k. Bound: the larger of the two. */
export function sdfSmoothIntersect(a: Sdf, b: Sdf, k: number): Sdf {
  return [-smin(-a[0], -b[0], k), Math.max(a[1], b[1])];
}

/** a without b, smoothly, with blend width k. Bound: the larger of the two. */
export function sdfSmoothSubtract(a: Sdf, b: Sdf, k: number): Sdf {
  return [-smin(-a[0], b[0], k), Math.max(a[1], b[1])];
}

/** Rounds a shape by r: the surface moves outwards by r. Bound unchanged. */
export function sdfRound(a: Sdf, r: number): Sdf {
  return [a[0] - r, a[1]];
}

/** A shell of half-thickness t around the surface. Bound unchanged. */
export function sdfShell(a: Sdf, t: number): Sdf {
  return [Math.abs(a[0]) - t, a[1]];
}

/**
 * The result of evaluating a field at p / s, for a uniform scale s > 0 of the
 * shape: the distance is multiplied back by s. Bound unchanged.
 */
export function sdfScale(a: Sdf, s: number): Sdf {
  return [a[0] * s, a[1]];
}

/**
 * Displaces a surface by amplitude * value, where value is a field whose
 * gradient is no longer than gradientBound. Bound: lip + |amplitude| *
 * gradientBound. The result is no longer an exact distance; the bound is what
 * keeps a tracer from stepping through it.
 */
export function sdfDisplace(a: Sdf, value: number, amplitude: number, gradientBound: number): Sdf {
  return [a[0] + amplitude * value, a[1] + Math.abs(amplitude) * gradientBound];
}

/**
 * The union for a finished scene: the value is min(a, b), as in sdfUnion, and
 * the safe radius is the smaller of the two members' own, min(a / lip_a,
 * b / lip_b). A steep member then no longer shortens the steps taken near an
 * exact one, where sdfUnion would divide every step by the larger bound.
 *
 * The second component it returns is the ratio of the two, which is right for
 * a tracer and for light at this point but is not a Lipschitz bound of the
 * union. Use it to assemble what is traced; do not displace or warp its result.
 */
export function sdfUnionTight(a: Sdf, b: Sdf): Sdf {
  const d = Math.min(a[0], b[0]);
  const radius = Math.min(a[0] / a[1], b[0] / b[1]);
  return [d, radius > 0 ? d / radius : Math.max(a[1], b[1])];
}

/** The largest step a tracer may take from a point where the field reads `a`: |d| / lip. */
export function sdfSafeStep(a: Sdf): number {
  return Math.abs(a[0]) / a[1];
}
