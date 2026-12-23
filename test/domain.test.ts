import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Sdf } from '../src/index.ts';
import { rng } from './util.ts';

type Field = (x: number, y: number, z: number) => Sdf;

// A shape that is not symmetric about its cell walls: a capsule towards one corner. It fits in a cell of period 2.
const lopsided: Field = (x, y, z) => mp.sdfCapsule(x, y, z, 0.2, 0.1, 0.3, 0.7, 0.6, -0.1, 0.25);

/** The steepest slope found over random pairs of points, close and far. */
function steepest(f: Field, seed: number, pairs = 4000, span = 6): number {
  const r = rng(seed);
  let worst = 0;
  for (let k = 0; k < pairs; k++) {
    const p = [r() * span - span / 2, r() * span - span / 2, r() * span - span / 2];
    const len = k % 2 === 0 ? 1e-4 : r();
    const dir = [r() - 0.5, r() - 0.5, r() - 0.5];
    const n = Math.hypot(dir[0]!, dir[1]!, dir[2]!) || 1;
    const q = p.map((v, i) => v + (dir[i]! / n) * len);
    worst = Math.max(worst, Math.abs(f(p[0]!, p[1]!, p[2]!)[0] - f(q[0]!, q[1]!, q[2]!)[0]) / len);
  }
  return worst;
}

test('repetition: the union over the candidates is the exact distance to every copy', () => {
  const r = rng(13);
  for (const [px, py, pz] of [
    [2, 2, 2],
    [2, 0, 3],
    [0, 2.5, 0],
  ] as const) {
    for (let i = 0; i < 3000; i++) {
      const p = [r() * 14 - 7, r() * 14 - 7, r() * 14 - 7];
      let truth = Infinity;
      for (let a = px > 0 ? -5 : 0; a <= (px > 0 ? 5 : 0); a++)
        for (let b = py > 0 ? -5 : 0; b <= (py > 0 ? 5 : 0); b++)
          for (let c = pz > 0 ? -5 : 0; c <= (pz > 0 ? 5 : 0); c++) truth = Math.min(truth, lopsided(p[0]! - a * px, p[1]! - b * py, p[2]! - c * pz)[0]);
      const got = mp.sdfRepeat(lopsided, p[0]!, p[1]!, p[2]!, px, py, pz);
      assert.ok(Math.abs(got[0] - truth) < 1e-12, `period ${[px, py, pz]} at ${p}: ${got[0]} against ${truth}`);
      assert.equal(got[1], 1);
    }
  }
  assert.ok(steepest((x, y, z) => mp.sdfRepeat(lopsided, x, y, z, 2, 2, 2), 3) <= 1 + 1e-6);
});

test('repetition: folding into the own cell alone overestimates, which is why it is not offered', () => {
  const r = rng(13);
  let over = 0;
  for (let i = 0; i < 3000; i++) {
    const p = [r() * 14 - 7, r() * 14 - 7, r() * 14 - 7];
    const own = mp.repeatCandidate(p[0]!, p[1]!, p[2]!, 2, 2, 2, 0);
    if (lopsided(own.x, own.y, own.z)[0] > mp.sdfRepeat(lopsided, p[0]!, p[1]!, p[2]!, 2, 2, 2)[0] + 1e-9) over++;
  }
  assert.ok(over > 300, `${over} of 3000 points`);
});

test('repetition: candidates are the own cell and the neighbour the point leans towards', () => {
  const own = mp.repeatCandidate(2.3, -0.4, 7, 2, 2, 0, 0);
  assert.ok(own.ix === 1 && own.iy + 0 === 0 && own.iz === 0);
  assert.ok(Math.abs(own.x - 0.3) < 1e-12 && own.y === -0.4 && own.z === 7);
  const c = mp.repeatCandidate(2.3, -0.4, 7, 2, 2, 0, 3);
  assert.deepEqual([c.ix, c.iy, c.iz], [2, -1, 0]);
  assert.ok(Math.abs(c.x + 1.7) < 1e-12 && Math.abs(c.y - 1.6) < 1e-12 && c.z === 7);
  // The local coordinate of the own cell lies in [-period / 2, period / 2].
  const r = rng(2);
  for (let i = 0; i < 2000; i++) {
    const v = r() * 100 - 50;
    const o = mp.repeatCandidate(v, v, v, 3, 3, 3, 0);
    assert.ok(Math.abs(o.x) <= 1.5 + 1e-12);
    assert.ok(Math.abs(v - (o.x + 3 * o.ix)) < 1e-12);
  }
});

test('stretch: an ellipsoid keeps its surface and its bound, and is not an exact distance', () => {
  const s = [2, 0.5, 1.25] as const;
  const ellipsoid: Field = (x, y, z) => mp.sdfStretch(mp.sdfSphere(x / s[0], y / s[1], z / s[2], 1), s[0], s[1], s[2]);
  assert.ok(Math.abs(ellipsoid(2, 0, 0)[0]) < 1e-12 && Math.abs(ellipsoid(0, 0.5, 0)[0]) < 1e-12 && Math.abs(ellipsoid(0, 0, -1.25)[0]) < 1e-12);
  const slope = steepest(ellipsoid, 8);
  assert.ok(slope <= 1 + 1e-6, `${slope}`);
  // Along the long axis the field reads a quarter of the true distance.
  assert.ok(Math.abs(ellipsoid(6, 0, 0)[0] - 1) < 1e-12);
  assert.deepEqual(mp.sdfStretch([0.4, 1.5], 3, 3, 3), [1.2000000000000002, 1.5]);
});

test('warp: the declared bound holds, and a warped shape is traced without stepping through', () => {
  const options = { amplitude: 0.25, frequency: 1.5, octaves: 2, lacunarity: 2, gain: 0.5 };
  const stretch = mp.warpStretchBound(3, 0.25, 1.5, mp.fbmGradientBound(mp.GRADIENT_BOUND_SIMPLEX3D, 2, 2, 0.5));
  const warped: Field = (x, y, z) => {
    const q = mp.warp3d(mp.simplex3d, x, y, z, 4, options);
    return mp.sdfWarp(mp.sdfBox(q.x, q.y, q.z, 0.9, 0.5, 0.7), stretch);
  };
  assert.equal(warped(0, 0, 0)[1], stretch);
  const slope = steepest(warped, 17, 6000, 4);
  assert.ok(slope <= stretch, `slope ${slope} exceeds the bound ${stretch}`);
  // The pointwise stretch of the library's own Jacobian never exceeds the global bound.
  const r = rng(19);
  for (let i = 0; i < 4000; i++) {
    const q = mp.warp3d(mp.simplex3d, r() * 8 - 4, r() * 8 - 4, r() * 8 - 4, 4, options);
    assert.ok(mp.warpStretch3d(q.jacobian) <= Math.sqrt(3) * stretch);
  }
  let hits = 0;
  for (let k = 0; k < 120; k++) {
    const o = [r() - 0.5, r() - 0.5, r() - 0.5];
    const n = Math.hypot(o[0]!, o[1]!, o[2]!) || 1;
    const origin = o.map((v) => (v / n) * 3.5);
    const d = [r() - 0.5, r() - 0.5, r() - 0.5].map((v, i) => v - origin[i]!);
    const dn = Math.hypot(d[0]!, d[1]!, d[2]!);
    const dir = d.map((v) => v / dn);
    const value = (t: number): number => warped(origin[0]! + t * dir[0]!, origin[1]! + t * dir[1]!, origin[2]! + t * dir[2]!)[0];
    let truth = Infinity;
    for (let t = 2e-3, prev = value(0); t < 7; t += 2e-3) {
      const cur = value(t);
      if (prev > 0 && cur <= 0) {
        truth = t;
        break;
      }
      prev = cur;
    }
    const s = mp.sphereTrace(warped, origin[0]!, origin[1]!, origin[2]!, dir[0]!, dir[1]!, dir[2]!, { tMax: 7, epsilon: 1e-4, maxSteps: 4000 });
    if (s.status === mp.TRACE_HIT) {
      hits++;
      assert.ok(s.t <= truth + 1e-6, `hit at ${s.t}, behind the first surface at ${truth}`);
    } else {
      assert.equal(truth, Infinity, `a miss, but the ray crosses at ${truth}`);
    }
  }
  assert.ok(hits > 60, `${hits} hits`);
  assert.equal(mp.warpStretchBound(2, 0, 3, 5), 1);
  assert.equal(mp.sdfWarp([0.5, 2], 3)[1], 6);
});
