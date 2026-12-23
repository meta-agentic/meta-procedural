import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Sdf } from '../src/index.ts';
import { BOUNDS } from '../scripts/gradient-bounds.ts';
import { rng } from './util.ts';

const DECLARED: Record<string, number> = {
  value2d: mp.GRADIENT_BOUND_VALUE,
  value3d: mp.GRADIENT_BOUND_VALUE,
  gradient2d: mp.GRADIENT_BOUND_GRADIENT2D,
  gradient3d: mp.GRADIENT_BOUND_GRADIENT3D,
  simplex2d: mp.GRADIENT_BOUND_SIMPLEX2D,
  simplex3d: mp.GRADIENT_BOUND_SIMPLEX3D,
};

test('each declared bound is the derived maximum, rounded up by less than one part in a thousand', () => {
  for (const [name, bound] of Object.entries(DECLARED)) {
    const derived = BOUNDS[name]!(name.endsWith('3d') ? 60000 : 20000);
    assert.ok(derived <= bound * (1 + 1e-12), `${name}: derived ${derived} exceeds the declared ${bound}`);
    assert.ok(derived > bound * 0.999, `${name}: derived ${derived}, declared ${bound} is loose`);
  }
});

test('no sampled gradient exceeds its bound, and the bounds are tight', () => {
  const r = rng(31);
  const at = () => r() * 200 - 100;
  const bases: [string, () => number[], number][] = [
    ['value2d', () => mp.value2d(at(), at(), (r() * 256) | 0), 0.9],
    ['gradient2d', () => mp.gradient2d(at(), at(), (r() * 256) | 0), 0.9],
    ['simplex2d', () => mp.simplex2d(at(), at(), (r() * 256) | 0), 0.9],
    ['value3d', () => mp.value3d(at(), at(), at(), (r() * 256) | 0), 0.8],
    ['gradient3d', () => mp.gradient3d(at(), at(), at(), (r() * 256) | 0), 0.6],
    ['simplex3d', () => mp.simplex3d(at(), at(), at(), (r() * 256) | 0), 0.8],
    ['value2d', () => mp.value2dPeriodic(at(), at(), 5, 7, 3), 0.8],
    ['gradient3d', () => mp.gradient3dPeriodic(at(), at(), at(), 4, 4, 4, 3), 0.5],
  ];
  for (const [name, sample, reach] of bases) {
    let worst = 0;
    for (let i = 0; i < 200000; i++) worst = Math.max(worst, Math.hypot(...sample().slice(1)));
    assert.ok(worst <= DECLARED[name]!, `${name}: gradient ${worst} exceeds the bound ${DECLARED[name]}`);
    assert.ok(worst > DECLARED[name]! * reach, `${name}: the largest gradient found, ${worst}, is far below the bound ${DECLARED[name]}`);
  }
});

test('fbmGradientBound bounds the gradient of fBm, whole and fractional octaves', () => {
  const r = rng(5);
  for (const [octaves, lacunarity, gain] of [
    [1, 2, 0.5],
    [4, 2, 0.5],
    [5.4, 1.9, 0.65],
  ] as const) {
    const bound = mp.fbmGradientBound(mp.GRADIENT_BOUND_SIMPLEX3D, octaves, lacunarity, gain);
    let worst = 0;
    for (let i = 0; i < 60000; i++) {
      const v = mp.fbm3d(mp.simplex3d, r() * 40 - 20, r() * 40 - 20, r() * 40 - 20, i & 15, { octaves, lacunarity, gain });
      worst = Math.max(worst, Math.hypot(v[1], v[2], v[3]));
    }
    assert.ok(worst <= bound, `${octaves} octaves: gradient ${worst} exceeds ${bound}`);
    assert.ok(worst > bound * 0.3);
  }
  assert.equal(mp.fbmGradientBound(mp.GRADIENT_BOUND_VALUE, 1, 2, 0.5), mp.GRADIENT_BOUND_VALUE);
  assert.equal(mp.fbmGradientBound(2, 3, 2, 0.5), (2 * 3) / 1.75);
  assert.equal(mp.fbmGradientBound(2, 0, 2, 0.5), 0);
});

test('a sphere displaced by fBm is traced without stepping through, using the declared bound', () => {
  const options = { octaves: 4, lacunarity: 2, gain: 0.5 };
  const frequency = 3;
  const bound = frequency * mp.fbmGradientBound(mp.GRADIENT_BOUND_SIMPLEX3D, 4, 2, 0.5);
  const field = (x: number, y: number, z: number): Sdf =>
    mp.sdfDisplace(mp.sdfSphere(x, y, z, 1), mp.fbm3d(mp.simplex3d, frequency * x, frequency * y, frequency * z, 9, options)[0], 0.15, bound);
  const r = rng(77);
  let hits = 0;
  for (let k = 0; k < 150; k++) {
    const o = [r() - 0.5, r() - 0.5, r() - 0.5];
    const n = Math.hypot(o[0]!, o[1]!, o[2]!) || 1;
    const origin = o.map((v) => (v / n) * 3);
    const d = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1].map((v, i) => v - origin[i]!);
    const dn = Math.hypot(d[0]!, d[1]!, d[2]!);
    const dir = d.map((v) => v / dn);
    const value = (t: number): number => field(origin[0]! + t * dir[0]!, origin[1]! + t * dir[1]!, origin[2]! + t * dir[2]!)[0];
    let truth = Infinity;
    for (let t = 2e-3, prev = value(0); t < 6; t += 2e-3) {
      const cur = value(t);
      if (prev > 0 && cur <= 0) {
        truth = t;
        break;
      }
      prev = cur;
    }
    const s = mp.sphereTrace(field, origin[0]!, origin[1]!, origin[2]!, dir[0]!, dir[1]!, dir[2]!, { tMax: 6, epsilon: 1e-4, maxSteps: 4000 });
    if (s.status === mp.TRACE_HIT) {
      hits++;
      assert.ok(s.t <= truth + 1e-6, `hit at ${s.t}, behind the first surface at ${truth}`);
    } else {
      assert.equal(s.status, mp.TRACE_MISS);
      assert.equal(truth, Infinity, `a miss, but the ray crosses at ${truth}`);
    }
  }
  assert.ok(hits > 60, `${hits} hits`);
});
