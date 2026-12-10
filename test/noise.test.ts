import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradient2d, gradient3d, hash2, hash3, simplex2d, simplex3d, snorm, value2d, value3d } from '../src/index.ts';
import type { Noise2, Noise3 } from '../src/index.ts';
import { rng, uniform } from './util.ts';

const bases2: [string, Noise2][] = [
  ['value2d', value2d],
  ['gradient2d', gradient2d],
  ['simplex2d', simplex2d],
];
const bases3: [string, Noise3][] = [
  ['value3d', value3d],
  ['gradient3d', gradient3d],
  ['simplex3d', simplex3d],
];

for (const [name, f] of bases2) {
  test(`${name}: stays in [-1, 1], uses the range, has zero mean`, () => {
    const r = rng(20);
    let lo = 1;
    let hi = -1;
    let mean = 0;
    const n = 200000;
    for (let i = 0; i < n; i++) {
      const v = f(uniform(r, -300, 300), uniform(r, -300, 300), 5)[0];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
      mean += v / n;
    }
    assert.ok(lo >= -1 && hi <= 1, `range [${lo}, ${hi}]`);
    assert.ok(lo < -0.7 && hi > 0.7, `range [${lo}, ${hi}] is too narrow: the normalisation is off`);
    assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`);
  });

  test(`${name}: analytic gradient matches central differences`, () => {
    const r = rng(21);
    const h = 1e-5;
    for (let i = 0; i < 4000; i++) {
      const x = uniform(r, -40, 40);
      const y = uniform(r, -40, 40);
      const n = f(x, y, 3);
      const dx = (f(x + h, y, 3)[0] - f(x - h, y, 3)[0]) / (2 * h);
      const dy = (f(x, y + h, 3)[0] - f(x, y - h, 3)[0]) / (2 * h);
      assert.ok(Math.abs(n[1] - dx) < 1e-6 && Math.abs(n[2] - dy) < 1e-6, `at (${x}, ${y}): ${n[1]}, ${n[2]} vs ${dx}, ${dy}`);
    }
  });

  test(`${name}: value and gradient are continuous across lattice lines`, () => {
    const r = rng(22);
    const e = 1e-9;
    for (let i = 0; i < 2000; i++) {
      const k = Math.round(uniform(r, -30, 30));
      const t = uniform(r, -30, 30);
      for (const [a, b] of [
        [f(k - e, t, 1), f(k + e, t, 1)],
        [f(t, k - e, 1), f(t, k + e, 1)],
        [f(t - e, k - t, 1), f(t + e, k - t, 1)], // crosses the simplex diagonal x + y = k
      ] as const) {
        for (let c = 0; c < 3; c++) assert.ok(Math.abs(a[c]! - b[c]!) < 1e-6, `${name} component ${c} jumps by ${a[c]! - b[c]!}`);
      }
    }
  });

  test(`${name}: deterministic, and the seed selects an unrelated field`, () => {
    const r = rng(23);
    let corr = 0;
    let power = 0;
    const n = 40000;
    for (let i = 0; i < n; i++) {
      const x = uniform(r, -200, 200);
      const y = uniform(r, -200, 200);
      const a = f(x, y, 100)[0];
      assert.equal(a, f(x, y, 100)[0]);
      corr += a * f(x, y, 101)[0];
      power += a * a;
    }
    assert.ok(Math.abs(corr / power) < 0.03, `correlation between seeds ${corr / power}`);
  });
}

for (const [name, f] of bases3) {
  test(`${name}: stays in [-1, 1], uses the range, has zero mean`, () => {
    const r = rng(30);
    let lo = 1;
    let hi = -1;
    let mean = 0;
    const n = 300000;
    for (let i = 0; i < n; i++) {
      const v = f(uniform(r, -300, 300), uniform(r, -300, 300), uniform(r, -300, 300), 5)[0];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
      mean += v / n;
    }
    assert.ok(lo >= -1 && hi <= 1, `range [${lo}, ${hi}]`);
    assert.ok(lo < -0.6 && hi > 0.6, `range [${lo}, ${hi}] is too narrow: the normalisation is off`);
    assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`);
  });

  test(`${name}: analytic gradient matches central differences`, () => {
    const r = rng(31);
    const h = 1e-5;
    for (let i = 0; i < 4000; i++) {
      const p = [uniform(r, -40, 40), uniform(r, -40, 40), uniform(r, -40, 40)] as const;
      const n = f(p[0], p[1], p[2], 3);
      const dx = (f(p[0] + h, p[1], p[2], 3)[0] - f(p[0] - h, p[1], p[2], 3)[0]) / (2 * h);
      const dy = (f(p[0], p[1] + h, p[2], 3)[0] - f(p[0], p[1] - h, p[2], 3)[0]) / (2 * h);
      const dz = (f(p[0], p[1], p[2] + h, 3)[0] - f(p[0], p[1], p[2] - h, 3)[0]) / (2 * h);
      assert.ok(Math.abs(n[1] - dx) < 1e-6 && Math.abs(n[2] - dy) < 1e-6 && Math.abs(n[3] - dz) < 1e-6, `at ${p}: ${n} vs ${dx}, ${dy}, ${dz}`);
    }
  });

  test(`${name}: value and gradient are continuous across lattice planes`, () => {
    const r = rng(32);
    const e = 1e-9;
    for (let i = 0; i < 2000; i++) {
      const k = Math.round(uniform(r, -30, 30));
      const s = uniform(r, -30, 30);
      const t = uniform(r, -30, 30);
      for (const [a, b] of [
        [f(k - e, s, t, 1), f(k + e, s, t, 1)],
        [f(s, k - e, t, 1), f(s, k + e, t, 1)],
        [f(s, t, k - e, 1), f(s, t, k + e, 1)],
        [f(s - e, s, t, 1), f(s + e, s, t, 1)], // crosses the simplex plane x = y
        [f(s - e, t, k - s - t, 1), f(s + e, t, k - s - t, 1)], // crosses x + y + z = k
      ] as const) {
        for (let c = 0; c < 4; c++) assert.ok(Math.abs(a[c]! - b[c]!) < 1e-6, `${name} component ${c} jumps by ${a[c]! - b[c]!}`);
      }
    }
  });
}

test('value noise interpolates the hashed lattice values', () => {
  for (let j = -4; j < 4; j++) {
    for (let i = -4; i < 4; i++) {
      assert.equal(value2d(i, j, 8)[0], snorm(hash2(i, j, 8)[0]));
      assert.equal(value3d(i, j, i - j, 8)[0], snorm(hash3(i, j, i - j, 8)[0]));
      for (const d of value2d(i, j, 8).slice(1)) assert.ok(d === 0, 'the fade is flat at lattice points');
    }
  }
});

test('gradient noise is zero at every lattice point', () => {
  for (let j = -4; j < 4; j++) {
    for (let i = -4; i < 4; i++) {
      assert.ok(gradient2d(i, j, 8)[0] === 0);
      assert.ok(gradient3d(i, j, j - i, 8)[0] === 0);
    }
  }
});
