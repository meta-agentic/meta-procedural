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
