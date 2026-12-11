import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cellular2d,
  cellular2dPeriodic,
  cellular3d,
  cellular3dPeriodic,
  gradient2d,
  gradient2dPeriodic,
  gradient3d,
  gradient3dPeriodic,
  simplex2dPeriodic,
  simplex3dPeriodic,
  SIMPLEX2_PERIODIC_SCALE,
  value2d,
  value2dPeriodic,
  value3d,
  value3dPeriodic,
  wrap,
} from '../src/index.ts';
import type { Noise2, Noise3, PeriodicNoise2, PeriodicNoise3 } from '../src/index.ts';
import { rng, uniform } from './util.ts';

const close = (a: number[], b: number[], tol: number, what: string): void => {
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i]! - b[i]!) <= tol, `${what}[${i}]: ${a[i]} vs ${b[i]}`);
};

test('wrap: modulo into [0, period), identity for period 0', () => {
  assert.deepEqual([-7, -5, -1, 0, 4, 5, 12].map((i) => wrap(i, 5)), [3, 0, 4, 0, 4, 0, 2]);
  assert.deepEqual([-3, 0, 9].map((i) => wrap(i, 0)), [-3, 0, 9]);
  assert.deepEqual([-2, 0, 3].map((i) => wrap(i, 1)), [0, 0, 0]);
});

const periodic2: [string, PeriodicNoise2, Noise2][] = [
  ['value2dPeriodic', value2dPeriodic, value2d],
  ['gradient2dPeriodic', gradient2dPeriodic, gradient2d],
];
const periodic3: [string, PeriodicNoise3, Noise3][] = [
  ['value3dPeriodic', value3dPeriodic, value3d],
  ['gradient3dPeriodic', gradient3dPeriodic, gradient3d],
];

for (const [name, f, plain] of periodic2) {
  test(`${name}: value and gradient repeat with the period, along each axis`, () => {
    const r = rng(70);
    for (const [px, py] of [[3, 5], [1, 2], [16, 7]] as const) {
      for (let n = 0; n < 2000; n++) {
        const x = uniform(r, -40, 40);
        const y = uniform(r, -40, 40);
        const s = n;
        const a = f(x, y, px, py, s);
        close(f(x + px, y, px, py, s), a, 1e-9, `${name} x+${px}`);
        close(f(x, y - 3 * py, px, py, s), a, 1e-9, `${name} y-3*${py}`);
      }
    }
  });
  test(`${name}: equals the plain noise inside the base tile, and with periods 0`, () => {
    const r = rng(71);
    for (let n = 0; n < 2000; n++) {
      const x = uniform(r, 0, 5);
      const y = uniform(r, 0, 7);
      assert.deepEqual(f(x, y, 6, 8, n), plain(x, y, n));
      const u = uniform(r, -100, 100);
      const v = uniform(r, -100, 100);
      assert.deepEqual(f(u, v, 0, 0, n), plain(u, v, n));
    }
  });
  test(`${name}: continuous across the seam of the tile`, () => {
    for (const [px, py] of [[3, 5], [1, 1]] as const) {
      for (let k = 0; k < 50; k++) {
        const y = 0.13 + k * 0.097;
        close(f(px - 1e-9, y, px, py, 9), f(px + 1e-9, y, px, py, 9), 1e-6, `${name} seam x`);
        close(f(y, py - 1e-9, px, py, 9), f(y, py + 1e-9, px, py, 9), 1e-6, `${name} seam y`);
      }
    }
  });
  test(`${name}: one axis periodic, the other not`, () => {
    const r = rng(72);
    for (let n = 0; n < 1000; n++) {
      const x = uniform(r, -20, 20);
      const y = uniform(r, -20, 20);
      close(f(x + 4, y, 4, 0, n), f(x, y, 4, 0, n), 1e-9, `${name} x-periodic`);
      assert.notDeepEqual(f(x, y + 4, 4, 0, n), f(x, y, 4, 0, n));
    }
  });
}

for (const [name, f, plain] of periodic3) {
  test(`${name}: value and gradient repeat with the period, along each axis`, () => {
    const r = rng(73);
    for (const [px, py, pz] of [[3, 5, 2], [1, 4, 7]] as const) {
      for (let n = 0; n < 1500; n++) {
        const x = uniform(r, -30, 30);
        const y = uniform(r, -30, 30);
        const z = uniform(r, -30, 30);
        const a = f(x, y, z, px, py, pz, n);
        close(f(x - px, y, z, px, py, pz, n), a, 1e-9, `${name} x`);
        close(f(x, y + 2 * py, z, px, py, pz, n), a, 1e-9, `${name} y`);
        close(f(x, y, z + pz, px, py, pz, n), a, 1e-9, `${name} z`);
      }
    }
  });
  test(`${name}: equals the plain noise inside the base tile, and with periods 0`, () => {
    const r = rng(74);
    for (let n = 0; n < 1500; n++) {
      const x = uniform(r, 0, 3);
      const y = uniform(r, 0, 4);
      const z = uniform(r, 0, 5);
      assert.deepEqual(f(x, y, z, 4, 5, 6, n), plain(x, y, z, n));
      const u = uniform(r, -100, 100);
      assert.deepEqual(f(u, -u, 2 * u, 0, 0, 0, n), plain(u, -u, 2 * u, n));
    }
  });
}

test('cellular periodic: f1, f2 and id repeat with the period; equal to cellular inside the tile and with periods 0', () => {
  const r = rng(75);
  for (const [px, py] of [[1, 1], [2, 3], [5, 8]] as const) {
    for (let n = 0; n < 1500; n++) {
      const x = uniform(r, -30, 30);
      const y = uniform(r, -30, 30);
      const a = cellular2dPeriodic(x, y, px, py, n);
      const b = cellular2dPeriodic(x + px, y - py, px, py, n);
      close([b.f1, b.f2], [a.f1, a.f2], 1e-9, `cellular2d ${px}x${py}`);
      // id identifies the feature point; a tie between two points may pick either one.
      if (a.f2 - a.f1 > 1e-6) assert.equal(b.id, a.id);
    }
  }
  for (let n = 0; n < 1500; n++) {
    // With every searched cell inside [0, period) nothing wraps.
    const x = uniform(r, 1, 5);
    const y = uniform(r, 1, 6);
    assert.deepEqual(cellular2dPeriodic(x, y, 7, 8, n), cellular2d(x, y, n));
    const z = uniform(r, 1, 4);
    assert.deepEqual(cellular3dPeriodic(x, y, z, 7, 8, 6, n), cellular3d(x, y, z, n));
    const u = uniform(r, -50, 50);
    assert.deepEqual(cellular3dPeriodic(u, z, -u, 0, 0, 0, n), cellular3d(u, z, -u, n));
  }
  for (let n = 0; n < 1000; n++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    const z = uniform(r, -20, 20);
    const a = cellular3dPeriodic(x, y, z, 2, 3, 4, n);
    const b = cellular3dPeriodic(x - 2, y + 3, z + 8, 2, 3, 4, n);
    close([b.f1, b.f2], [a.f1, a.f2], 1e-9, 'cellular3d 2x3x4');
  }
});

const jumps = (a: number[], b: number[], tol: number, what: string): void => {
  for (let c = 0; c < a.length; c++) assert.ok(Math.abs(a[c]! - b[c]!) < tol, `${what}: component ${c} jumps by ${a[c]! - b[c]!}`);
};

test('simplex2dPeriodic: stays in [-1, 1], uses the range, has zero mean', () => {
  const r = rng(80);
  let lo = 1;
  let hi = -1;
  let mean = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) {
    const v = simplex2dPeriodic(uniform(r, -300, 300), uniform(r, -300, 300), 0, 0, 5)[0];
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    mean += v / n;
  }
  assert.ok(lo >= -1 && hi <= 1, `range [${lo}, ${hi}]`);
  assert.ok(lo < -0.7 && hi > 0.7, `range [${lo}, ${hi}] is too narrow`);
  assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`);
});

test('simplex3dPeriodic: stays in [-1, 1], uses the range, has zero mean', () => {
  const r = rng(81);
  let lo = 1;
  let hi = -1;
  let mean = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) {
    const v = simplex3dPeriodic(uniform(r, -100, 100), uniform(r, -100, 100), uniform(r, -100, 100), 0, 0, 0, 5)[0];
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    mean += v / n;
  }
  assert.ok(lo >= -1 && hi <= 1, `range [${lo}, ${hi}]`);
  assert.ok(lo < -0.7 && hi > 0.7, `range [${lo}, ${hi}] is too narrow`);
  assert.ok(Math.abs(mean) < 0.01, `mean ${mean}`);
});

test('periodic simplex: the scale constants are the maxima of the kernel sums', () => {
  // 2D: at the midpoint of a unit edge two kernels each give (0.8 - 1/4)^4 * 1/2.
  assert.ok(Math.abs(SIMPLEX2_PERIODIC_SCALE - 1 / 0.55 ** 4) < 1e-12);
  // The maximum over the triangle (0,0), (1,0), (1/2,1) is not exceeded anywhere.
  const r = rng(82);
  const V = [[0, 0], [1, 0], [0.5, 1]] as const;
  let best = 0;
  for (let n = 0; n < 200000; n++) {
    let a = r();
    let b = r();
    if (a + b > 1) [a, b] = [1 - a, 1 - b];
    const x = a * V[1][0] + b * V[2][0];
    const y = a * V[1][1] + b * V[2][1];
    let s = 0;
    for (const [vx, vy] of V) {
      const r2 = (x - vx) ** 2 + (y - vy) ** 2;
      if (r2 < 0.8) s += (0.8 - r2) ** 4 * Math.sqrt(r2);
    }
    best = Math.max(best, s);
  }
  assert.ok(best * SIMPLEX2_PERIODIC_SCALE <= 1, `${best * SIMPLEX2_PERIODIC_SCALE}`);
});

test('periodic simplex: analytic gradient matches central differences', () => {
  const r = rng(83);
  const h = 1e-5;
  for (let i = 0; i < 4000; i++) {
    const x = uniform(r, -40, 40);
    const y = uniform(r, -40, 40);
    const z = uniform(r, -40, 40);
    const a = simplex2dPeriodic(x, y, 5, 6, 3);
    const ax = (simplex2dPeriodic(x + h, y, 5, 6, 3)[0] - simplex2dPeriodic(x - h, y, 5, 6, 3)[0]) / (2 * h);
    const ay = (simplex2dPeriodic(x, y + h, 5, 6, 3)[0] - simplex2dPeriodic(x, y - h, 5, 6, 3)[0]) / (2 * h);
    assert.ok(Math.abs(a[1] - ax) < 1e-6 && Math.abs(a[2] - ay) < 1e-6, `2D at (${x}, ${y})`);
    const b = simplex3dPeriodic(x, y, z, 3, 4, 7, 3);
    const d = [
      (simplex3dPeriodic(x + h, y, z, 3, 4, 7, 3)[0] - simplex3dPeriodic(x - h, y, z, 3, 4, 7, 3)[0]) / (2 * h),
      (simplex3dPeriodic(x, y + h, z, 3, 4, 7, 3)[0] - simplex3dPeriodic(x, y - h, z, 3, 4, 7, 3)[0]) / (2 * h),
      (simplex3dPeriodic(x, y, z + h, 3, 4, 7, 3)[0] - simplex3dPeriodic(x, y, z - h, 3, 4, 7, 3)[0]) / (2 * h),
    ];
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(b[c + 1]! - d[c]!) < 1e-6, `3D at (${x}, ${y}, ${z}) component ${c}`);
  }
});

test('periodic simplex: value and gradient are continuous across every simplex edge and face', () => {
  const r = rng(84);
  const e = 1e-9;
  for (let i = 0; i < 2000; i++) {
    const k = Math.round(uniform(r, -30, 30));
    const t = uniform(r, -30, 30);
    const s = uniform(r, -30, 30);
    // 2D lattice lines: y = k, x + y/2 = k, x - y/2 = k.
    jumps(simplex2dPeriodic(t, k - e, 4, 6, 1), simplex2dPeriodic(t, k + e, 4, 6, 1), 1e-6, '2D y = k');
    jumps(simplex2dPeriodic(k - t / 2 - e, t, 4, 6, 1), simplex2dPeriodic(k - t / 2 + e, t, 4, 6, 1), 1e-6, '2D x + y/2 = k');
    jumps(simplex2dPeriodic(k + t / 2 - e, t, 4, 6, 1), simplex2dPeriodic(k + t / 2 + e, t, 4, 6, 1), 1e-6, '2D x - y/2 = k');
    // 3D lattice planes: y + z, x + z, x + y = k, and y - x, z - y, x - z = k.
    const f = (x: number, y: number, z: number): number[] => simplex3dPeriodic(x, y, z, 3, 0, 5, 1);
    jumps(f(t, k - s - e, s), f(t, k - s + e, s), 1e-6, '3D y + z = k');
    jumps(f(k - s - e, t, s), f(k - s + e, t, s), 1e-6, '3D x + z = k');
    jumps(f(k - t - e, t, s), f(k - t + e, t, s), 1e-6, '3D x + y = k');
    jumps(f(t, t + k - e, s), f(t, t + k + e, s), 1e-6, '3D y - x = k');
    jumps(f(s, t, t + k - e), f(s, t, t + k + e), 1e-6, '3D z - y = k');
    jumps(f(s + k - e, t, s), f(s + k + e, t, s), 1e-6, '3D x - z = k');
  }
});

test('periodic simplex: repeats with its periods; an axis with period 0 does not', () => {
  const r = rng(85);
  for (let n = 0; n < 3000; n++) {
    const x = uniform(r, -60, 60);
    const y = uniform(r, -60, 60);
    const z = uniform(r, -60, 60);
    for (const [px, py] of [[1, 2], [5, 6], [7, 4]] as const) {
      const a = simplex2dPeriodic(x, y, px, py, n);
      close(simplex2dPeriodic(x + px, y, px, py, n), a, 1e-9, `2D x+${px}`);
      close(simplex2dPeriodic(x, y - 2 * py, px, py, n), a, 1e-9, `2D y-2*${py}`);
    }
    for (const [px, py, pz] of [[1, 1, 1], [3, 4, 7], [2, 5, 3]] as const) {
      const a = simplex3dPeriodic(x, y, z, px, py, pz, n);
      close(simplex3dPeriodic(x - px, y, z, px, py, pz, n), a, 1e-9, '3D x');
      close(simplex3dPeriodic(x, y + py, z, px, py, pz, n), a, 1e-9, '3D y');
      close(simplex3dPeriodic(x, y, z + 2 * pz, px, py, pz, n), a, 1e-9, '3D z');
    }
    assert.notDeepEqual(simplex2dPeriodic(x, y + 6, 5, 0, n), simplex2dPeriodic(x, y, 5, 0, n));
    assert.notDeepEqual(simplex3dPeriodic(x, y, z + 4, 3, 4, 0, n), simplex3dPeriodic(x, y, z, 3, 4, 0, n));
  }
});

test('periodic simplex: the seed selects an unrelated field', () => {
  const r = rng(86);
  let c2 = 0;
  let p2 = 0;
  let c3 = 0;
  let p3 = 0;
  for (let i = 0; i < 40000; i++) {
    const x = uniform(r, -200, 200);
    const y = uniform(r, -200, 200);
    const a = simplex2dPeriodic(x, y, 0, 0, 100)[0];
    c2 += a * simplex2dPeriodic(x, y, 0, 0, 101)[0];
    p2 += a * a;
    const b = simplex3dPeriodic(x, y, x - y, 0, 0, 0, 100)[0];
    c3 += b * simplex3dPeriodic(x, y, x - y, 0, 0, 0, 101)[0];
    p3 += b * b;
  }
  assert.ok(Math.abs(c2 / p2) < 0.03 && Math.abs(c3 / p3) < 0.03, `${c2 / p2}, ${c3 / p3}`);
});
