import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cossinTurn, unit2, unit3 } from '../src/index.ts';
import { rng, u32, uniform } from './util.ts';

test('cossinTurn matches cos and sin of 2 pi t to 1e-7', () => {
  const r = rng(10);
  let worst = 0;
  for (let i = 0; i < 20000; i++) {
    const t = uniform(r, -50, 50);
    const [c, s] = cossinTurn(t);
    worst = Math.max(worst, Math.abs(c - Math.cos(2 * Math.PI * t)), Math.abs(s - Math.sin(2 * Math.PI * t)));
  }
  assert.ok(worst < 1e-7, `worst error ${worst}`);
});

test('cossinTurn is exact on the axes, has period 1 and is continuous at the octant folds', () => {
  // `+ 0` turns a negative zero into zero: the two compare equal everywhere but in deepEqual.
  const at = (t: number): number[] => cossinTurn(t).map((v) => v + 0);
  assert.deepEqual(at(0), [1, 0]);
  assert.deepEqual(at(0.25), [0, 1]);
  assert.deepEqual(at(0.5), [-1, 0]);
  assert.deepEqual(at(0.75), [0, -1]);
  assert.deepEqual(at(-3), [1, 0]);
  assert.deepEqual(at(7.25), [0, 1]);
  for (let k = 0; k < 8; k++) {
    const a = cossinTurn(k / 8 - 1e-12);
    const b = cossinTurn(k / 8 + 1e-12);
    assert.ok(Math.abs(a[0] - b[0]) < 1e-8 && Math.abs(a[1] - b[1]) < 1e-8, `fold ${k}/8`);
  }
});

test('unit2 and unit3 have unit length', () => {
  const r = rng(11);
  for (let i = 0; i < 5000; i++) {
    const [x, y] = unit2(u32(r));
    assert.ok(Math.abs(Math.hypot(x, y) - 1) < 2e-8);
    const v = unit3(u32(r), u32(r));
    assert.ok(Math.abs(Math.hypot(v[0], v[1], v[2]) - 1) < 2e-8);
  }
});

test('unit3 is uniform on the sphere: every component has mean 0 and variance 1/3', () => {
  const r = rng(12);
  const n = 60000;
  const mean = [0, 0, 0];
  const sq = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const v = unit3(u32(r), u32(r));
    for (let c = 0; c < 3; c++) {
      mean[c]! += v[c]! / n;
      sq[c]! += (v[c]! * v[c]!) / n;
    }
  }
  for (let c = 0; c < 3; c++) {
    assert.ok(Math.abs(mean[c]!) < 0.012, `mean ${mean[c]}`);
    assert.ok(Math.abs(sq[c]! - 1 / 3) < 0.006, `second moment ${sq[c]}`);
  }
});
