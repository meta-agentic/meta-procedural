import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIMPLEX2_SCALE, SIMPLEX3_SCALE, simplex3d, simplex3dPeriodic } from '../src/index.ts';
import { rng, uniform } from './util.ts';

type V = number[];
const sub = (a: V, b: V): V => a.map((v, i) => v - b[i]!);
const dot = (a: V, b: V): number => a.reduce((s, v, i) => s + v * b[i]!, 0);
const cross = (a: V, b: V): V => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];

/** The simplex corners in input space: lattice path corners, unskewed by g per coordinate sum. */
function corners(path: V[], g: number): V[] {
  return path.map((p) => {
    const s = p.reduce((a, b) => a + b, 0) * g;
    return p.map((v) => v - s);
  });
}

const G2 = (3 - Math.sqrt(3)) / 6;
const tri = corners([[0, 0], [1, 0], [1, 1]], G2);
const tet = corners([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]], 1 / 6);

/** sum_k max(0, 1/2 - |p - c_k|^2)^4 |p - c_k|: the noise when every gradient points along its offset. */
function bound(cs: V[], p: V): number {
  let s = 0;
  for (const c of cs) {
    const d = sub(p, c);
    const r2 = dot(d, d);
    const t = Math.max(0.5 - r2, 0);
    s += t * t * t * t * Math.sqrt(r2);
  }
  return s;
}

test('the kernel radius^2 = 1/2 is the squared distance from a corner to the opposite face', () => {
  // 2D: distance from each corner to the opposite edge.
  for (let k = 0; k < 3; k++) {
    const [a, b, c] = [tri[k]!, tri[(k + 1) % 3]!, tri[(k + 2) % 3]!];
    const e = sub(c, b);
    const d = sub(a, b);
    const h2 = dot(d, d) - (dot(d, e) * dot(d, e)) / dot(e, e);
    assert.ok(h2 >= 0.5 - 1e-12, `2D corner ${k}: squared height ${h2}`);
  }
  // 3D: distance from each corner to the plane of the other three. The other
  // five tetrahedra of the cell are images of this one under permutations of
  // the axes, which are isometries of the unskewed lattice.
  let least = Infinity;
  for (let k = 0; k < 4; k++) {
    const [a, b, c, d] = [tet[k]!, tet[(k + 1) % 4]!, tet[(k + 2) % 4]!, tet[(k + 3) % 4]!];
    const n = cross(sub(c, b), sub(d, b));
    const h2 = (dot(sub(a, b), n) * dot(sub(a, b), n)) / dot(n, n);
    least = Math.min(least, h2);
    assert.ok(h2 >= 0.5 - 1e-12, `3D corner ${k}: squared height ${h2}`);
  }
  assert.ok(Math.abs(least - 0.5) < 1e-12, `the bound is tight: least squared height ${least}`);
});

test('SIMPLEX2_SCALE is 81 sqrt(6) / 2: the largest sum is attained at the midpoint of an edge', () => {
  assert.ok(Math.abs(SIMPLEX2_SCALE - (81 * Math.sqrt(6)) / 2) < 1e-12);
  const mid = [0, 1].map((i) => (tri[0]![i]! + tri[2]![i]!) / 2);
  assert.ok(Math.abs(bound(tri, mid) * SIMPLEX2_SCALE - 1) < 1e-12);
  let best = 0;
  const n = 400;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; i + j <= n; j++) {
      const w = [i / n, j / n, 1 - (i + j) / n];
      const p = [0, 1].map((c) => w[0]! * tri[0]![c]! + w[1]! * tri[1]![c]! + w[2]! * tri[2]![c]!);
      best = Math.max(best, bound(tri, p));
    }
  }
  assert.ok(best * SIMPLEX2_SCALE <= 1 + 1e-12, `the scale lets the noise reach ${best * SIMPLEX2_SCALE}`);
  assert.ok(best * SIMPLEX2_SCALE > 1 - 1e-4, `the grid found only ${best * SIMPLEX2_SCALE}`);
});

test('SIMPLEX3_SCALE is the reciprocal of the largest reachable sum over the tetrahedron, rounded down', () => {
  let best = 0;
  let arg: V = [];
  const n = 96;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; i + j <= n; j++) {
      for (let k = 0; i + j + k <= n; k++) {
        const w = [i / n, j / n, k / n, 1 - (i + j + k) / n];
        const p = [0, 1, 2].map((c) => w.reduce((s, wk, q) => s + wk * tet[q]![c]!, 0));
        const b = bound(tet, p);
        if (b > best) {
          best = b;
          arg = p;
        }
      }
    }
  }
  // Refine the grid maximum by a shrinking pattern search.
  for (let step = 1 / n; step > 1e-9; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false;
      for (let c = 0; c < 3; c++) {
        for (const s of [-step, step]) {
          const q = arg.slice();
          q[c]! += s;
          const b = bound(tet, q);
          if (b > best) {
            best = b;
            arg = q;
            moved = true;
          }
        }
      }
    }
  }
  assert.ok(best * SIMPLEX3_SCALE <= 1, `the scale lets the noise reach ${best * SIMPLEX3_SCALE}`);
  assert.ok(best * SIMPLEX3_SCALE > 1 - 1e-9, `the scale wastes range: ${best * SIMPLEX3_SCALE}`);
});

test('3D simplex noise is continuous where the lattice coordinates tie, the diagonal x = y = z included', () => {
  // Points whose coordinates differ by integers have three equal fractional
  // lattice coordinates. A cyclic ranking (x >= y, y >= z, z >= x) is not an
  // order there and counts two corners twice.
  const r = rng(51);
  const e = 1e-9;
  for (let q = 0; q < 20000; q++) {
    const a = uniform(r, -30, 30);
    const p = [a, a + Math.round(uniform(r, -4, 4)), a + Math.round(uniform(r, -4, 4))];
    const d = [uniform(r, -1, 1), uniform(r, -1, 1), uniform(r, -1, 1)];
    const at = simplex3d(p[0]!, p[1]!, p[2]!, 3);
    const near = simplex3d(p[0]! + e * d[0]!, p[1]! + e * d[1]!, p[2]! + e * d[2]!, 3);
    for (let c = 0; c < 4; c++) assert.ok(Math.abs(at[c]! - near[c]!) < 1e-6, `simplex3d component ${c} jumps by ${at[c]! - near[c]!} at ${p}`);
    // The periodic lattice ties where y + z, x + z and x + y have equal fractional parts.
    const h = [a / 2 + Math.round(uniform(r, -4, 4)), a / 2 + Math.round(uniform(r, -4, 4)), a / 2];
    const pat = simplex3dPeriodic(h[0]!, h[1]!, h[2]!, 0, 0, 0, 3);
    const pnear = simplex3dPeriodic(h[0]! + e * d[0]!, h[1]! + e * d[1]!, h[2]! + e * d[2]!, 0, 0, 0, 3);
    for (let c = 0; c < 4; c++) assert.ok(Math.abs(pat[c]! - pnear[c]!) < 1e-6, `simplex3dPeriodic component ${c} jumps by ${pat[c]! - pnear[c]!} at ${h}`);
  }
});
