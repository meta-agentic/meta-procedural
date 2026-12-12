import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fbm2d,
  gradient2d,
  gradient3d,
  simplex2d,
  simplex3d,
  value2d,
  value3d,
  warp2d,
  warp3d,
  warpGradient2d,
  warpGradient3d,
  warpStretch2d,
  warpStretch3d,
} from '../src/index.ts';
import type { Jacobian2, Jacobian3 } from '../src/index.ts';
import { rng, uniform } from './util.ts';

const OPT = { amplitude: 0.8, frequency: 0.7, octaves: 3.5 };

test('a warp of amplitude 0 is the identity, with the identity Jacobian', () => {
  // + 0 turns a negative zero into zero, which deepEqual tells apart.
  const w = warp2d(simplex2d, 1.25, -3.5, 4, { amplitude: 0 });
  assert.deepEqual([w.x, w.y, ...w.jacobian].map((v) => v + 0), [1.25, -3.5, 1, 0, 0, 1]);
  const v = warp3d(simplex3d, 1.25, -3.5, 2, 4, { amplitude: 0 });
  assert.deepEqual([v.x, v.y, v.z, ...v.jacobian].map((c) => c + 0), [1.25, -3.5, 2, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
});

test('warp2d returns the Jacobian of its own map, for every basis', () => {
  const r = rng(71);
  const e = 1e-5;
  for (const basis of [value2d, gradient2d, simplex2d]) {
    for (let q = 0; q < 400; q++) {
      const p = [uniform(r, -9, 9), uniform(r, -9, 9)];
      const w = warp2d(basis, p[0]!, p[1]!, 5, OPT);
      for (let c = 0; c < 2; c++) {
        const a = p.slice();
        const b = p.slice();
        a[c]! += e;
        b[c]! -= e;
        const wa = warp2d(basis, a[0]!, a[1]!, 5, OPT);
        const wb = warp2d(basis, b[0]!, b[1]!, 5, OPT);
        assert.ok(Math.abs((wa.x - wb.x) / (2 * e) - w.jacobian[c]!) < 1e-6);
        assert.ok(Math.abs((wa.y - wb.y) / (2 * e) - w.jacobian[2 + c]!) < 1e-6);
      }
    }
  }
});

test('warp3d returns the Jacobian of its own map, for every basis', () => {
  const r = rng(72);
  const e = 1e-5;
  for (const basis of [value3d, gradient3d, simplex3d]) {
    for (let q = 0; q < 200; q++) {
      const p = [uniform(r, -9, 9), uniform(r, -9, 9), uniform(r, -9, 9)];
      const w = warp3d(basis, p[0]!, p[1]!, p[2]!, 5, OPT);
      for (let c = 0; c < 3; c++) {
        const a = p.slice();
        const b = p.slice();
        a[c]! += e;
        b[c]! -= e;
        const wa = warp3d(basis, a[0]!, a[1]!, a[2]!, 5, OPT);
        const wb = warp3d(basis, b[0]!, b[1]!, b[2]!, 5, OPT);
        assert.ok(Math.abs((wa.x - wb.x) / (2 * e) - w.jacobian[c]!) < 1e-6);
        assert.ok(Math.abs((wa.y - wb.y) / (2 * e) - w.jacobian[3 + c]!) < 1e-6);
        assert.ok(Math.abs((wa.z - wb.z) / (2 * e) - w.jacobian[6 + c]!) < 1e-6);
      }
    }
  }
});

test('the displacement components are independent: they share no seed with each other', () => {
  const r = rng(73);
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (let q = 0; q < 50000; q++) {
    const p = [uniform(r, -40, 40), uniform(r, -40, 40)];
    const w = warp2d(simplex2d, p[0]!, p[1]!, 9, { octaves: 5 });
    const dx = w.x - p[0]!;
    const dy = w.y - p[1]!;
    xy += dx * dy;
    xx += dx * dx;
    yy += dy * dy;
  }
  assert.ok(Math.abs(xy / Math.sqrt(xx * yy)) < 0.03, `correlation ${xy / Math.sqrt(xx * yy)}`);
});

test('warpGradient2d is the chain rule: the gradient of a noise seen through the warp', () => {
  const r = rng(74);
  const e = 1e-5;
  const through = (x: number, y: number): number => {
    const w = warp2d(gradient2d, x, y, 3, OPT);
    return fbm2d(simplex2d, w.x, w.y, 8)[0];
  };
  for (let q = 0; q < 500; q++) {
    const x = uniform(r, -9, 9);
    const y = uniform(r, -9, 9);
    const w = warp2d(gradient2d, x, y, 3, OPT);
    const n = fbm2d(simplex2d, w.x, w.y, 8);
    const g = warpGradient2d(w.jacobian, n[1], n[2]);
    assert.ok(Math.abs((through(x + e, y) - through(x - e, y)) / (2 * e) - g[0]) < 1e-5);
    assert.ok(Math.abs((through(x, y + e) - through(x, y - e)) / (2 * e) - g[1]) < 1e-5);
  }
});

test('warpGradient3d is J^T g', () => {
  const j: Jacobian3 = [1, 2, 3, 4, 5, 6, 7, 8, 10];
  assert.deepEqual(warpGradient3d(j, 1, 0, 0), [1, 2, 3]);
  assert.deepEqual(warpGradient3d(j, 0, 1, 0), [4, 5, 6]);
  assert.deepEqual(warpGradient3d(j, 0, 0, 1), [7, 8, 10]);
});

test('warpStretch2d is the largest singular value: the most any direction is stretched', () => {
  const r = rng(75);
  for (let q = 0; q < 500; q++) {
    const j: Jacobian2 = [uniform(r, -3, 3), uniform(r, -3, 3), uniform(r, -3, 3), uniform(r, -3, 3)];
    let most = 0;
    for (let k = 0; k < 2000; k++) {
      const t = (k / 2000) * Math.PI;
      most = Math.max(most, Math.hypot(j[0] * Math.cos(t) + j[1] * Math.sin(t), j[2] * Math.cos(t) + j[3] * Math.sin(t)));
    }
    const s = warpStretch2d(j);
    assert.ok(s >= most - 1e-12 && s <= most * (1 + 2e-6), `${s} against ${most}`);
  }
  assert.equal(warpStretch2d([1, 0, 0, 1]), 1);
  assert.ok(Math.abs(warpStretch2d([3, 0, 0, -2]) - 3) < 1e-12);
});

test('warpStretch3d bounds the largest stretch from above, within sqrt(3)', () => {
  const r = rng(76);
  for (let q = 0; q < 300; q++) {
    const j = Array.from({ length: 9 }, () => uniform(r, -3, 3)) as Jacobian3;
    let most = 0;
    for (let k = 0; k < 4000; k++) {
      const z = uniform(r, -1, 1);
      const t = uniform(r, 0, 2 * Math.PI);
      const s = Math.sqrt(1 - z * z);
      const v = [s * Math.cos(t), s * Math.sin(t), z];
      most = Math.max(most, Math.hypot(...[0, 3, 6].map((o) => j[o]! * v[0]! + j[o + 1]! * v[1]! + j[o + 2]! * v[2]!)));
    }
    const b = warpStretch3d(j);
    assert.ok(b >= most, `${b} is below a measured stretch of ${most}`);
    assert.ok(b <= most * Math.sqrt(3) * 1.05, `${b} against ${most}`);
  }
});

test('two nearby points are pulled apart by at most the stretch: the distance bound', () => {
  const r = rng(77);
  for (let q = 0; q < 2000; q++) {
    const x = uniform(r, -9, 9);
    const y = uniform(r, -9, 9);
    const t = uniform(r, 0, 2 * Math.PI);
    const h = 1e-5;
    const a = warp2d(simplex2d, x, y, 2, OPT);
    const b = warp2d(simplex2d, x + h * Math.cos(t), y + h * Math.sin(t), 2, OPT);
    const moved = Math.hypot(b.x - a.x, b.y - a.y);
    assert.ok(moved <= warpStretch2d(a.jacobian) * h * (1 + 1e-3), `${moved / h} against ${warpStretch2d(a.jacobian)}`);
  }
});
