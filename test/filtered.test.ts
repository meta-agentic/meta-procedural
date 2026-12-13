import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FILTER_FOOTPRINT_MAX,
  FILTER_FOOTPRINT_MIN,
  fbm2d,
  fbm3d,
  filteredFbm2d,
  filteredFbm3d,
  filteredGradient2d,
  filteredGradient3d,
  filteredValue2d,
  filteredValue3d,
  gradient2d,
  gradient3d,
  value2d,
  value3d,
} from '../src/index.ts';
import type { FilteredNoise2, FilteredNoise3, Noise2, Noise3 } from '../src/index.ts';
import { rng, u32, uniform } from './util.ts';

const pairs2: [string, FilteredNoise2, Noise2][] = [
  ['value2d', filteredValue2d, value2d],
  ['gradient2d', filteredGradient2d, gradient2d],
];
const pairs3: [string, FilteredNoise3, Noise3][] = [
  ['value3d', filteredValue3d, value3d],
  ['gradient3d', filteredGradient3d, gradient3d],
];

/** Mean of f over the square of side w centred on (x, y), by the midpoint rule on n x n samples. */
function mean2(f: (x: number, y: number) => number, x: number, y: number, w: number, n: number): number {
  let acc = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) acc += f(x + w * ((i + 0.5) / n - 0.5), y + w * ((j + 0.5) / n - 0.5));
  return acc / (n * n);
}

/** Mean of f over the cube of side w centred on (x, y, z), on n^3 samples. */
function mean3(f: (x: number, y: number, z: number) => number, x: number, y: number, z: number, w: number, n: number): number {
  let acc = 0;
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) acc += f(x + w * ((i + 0.5) / n - 0.5), y + w * ((j + 0.5) / n - 0.5), z + w * ((k + 0.5) / n - 0.5));
  return acc / n ** 3;
}

test('filtered 2D noise is the mean of the noise over the footprint, up to a footprint of 1', () => {
  const r = rng(11);
  for (const [name, filtered, plain] of pairs2) {
    for (const w of [0.05, 0.3, 0.7, 1]) {
      for (let t = 0; t < 12; t++) {
        const x = uniform(r, -20, 20);
        const y = uniform(r, -20, 20);
        const seed = u32(r);
        const want = mean2((a, b) => plain(a, b, seed)[0], x, y, w, 48);
        // The tolerance is the error of the 48 x 48 midpoint rule, not of the closed form.
        assert.ok(Math.abs(filtered(x, y, w, seed)[0] - want) < 2e-4, `${name} w=${w}`);
      }
    }
  }
});

test('filtered 3D noise is the mean of the noise over the footprint, up to a footprint of 1', () => {
  const r = rng(12);
  for (const [name, filtered, plain] of pairs3) {
    for (const w of [0.3, 1]) {
      for (let t = 0; t < 6; t++) {
        const x = uniform(r, -20, 20);
        const y = uniform(r, -20, 20);
        const z = uniform(r, -20, 20);
        const seed = u32(r);
        const want = mean3((a, b, c) => plain(a, b, c, seed)[0], x, y, z, w, 20);
        assert.ok(Math.abs(filtered(x, y, z, w, seed)[0] - want) < 6e-4, `${name} w=${w}`);
      }
    }
  }
});

test('the returned gradient is the gradient of the filtered value', () => {
  const r = rng(13);
  const d = 1e-5;
  for (let t = 0; t < 300; t++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    const z = uniform(r, -20, 20);
    const w = uniform(r, 0.02, 1.9);
    const seed = u32(r);
    for (const [name, f] of pairs2) {
      const v = f(x, y, w, seed);
      assert.ok(Math.abs(v[1] - (f(x + d, y, w, seed)[0] - f(x - d, y, w, seed)[0]) / (2 * d)) < 1e-6, `${name} d/dx`);
      assert.ok(Math.abs(v[2] - (f(x, y + d, w, seed)[0] - f(x, y - d, w, seed)[0]) / (2 * d)) < 1e-6, `${name} d/dy`);
    }
    for (const [name, f] of pairs3) {
      const v = f(x, y, z, w, seed);
      assert.ok(Math.abs(v[1] - (f(x + d, y, z, w, seed)[0] - f(x - d, y, z, w, seed)[0]) / (2 * d)) < 1e-6, `${name} d/dx`);
      assert.ok(Math.abs(v[2] - (f(x, y + d, z, w, seed)[0] - f(x, y - d, z, w, seed)[0]) / (2 * d)) < 1e-6, `${name} d/dy`);
      assert.ok(Math.abs(v[3] - (f(x, y, z + d, w, seed)[0] - f(x, y, z - d, w, seed)[0]) / (2 * d)) < 1e-6, `${name} d/dz`);
    }
  }
});

test('a zero footprint is the unfiltered noise, and the smallest footprint is within 5e-4 of it', () => {
  const r = rng(14);
  let worst = 0;
  for (let t = 0; t < 4000; t++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    const z = uniform(r, -20, 20);
    const seed = u32(r);
    for (const [, f, plain] of pairs2) {
      assert.deepEqual(f(x, y, 0, seed), plain(x, y, seed));
      // Below FILTER_FOOTPRINT_MIN the footprint is treated as that width.
      assert.deepEqual(f(x, y, FILTER_FOOTPRINT_MIN / 8, seed), f(x, y, FILTER_FOOTPRINT_MIN, seed));
      worst = Math.max(worst, Math.abs(f(x, y, FILTER_FOOTPRINT_MIN, seed)[0] - plain(x, y, seed)[0]));
    }
    for (const [, f, plain] of pairs3) {
      assert.deepEqual(f(x, y, z, 0, seed), plain(x, y, z, seed));
      worst = Math.max(worst, Math.abs(f(x, y, z, FILTER_FOOTPRINT_MIN, seed)[0] - plain(x, y, z, seed)[0]));
    }
  }
  assert.ok(worst < 5e-4, `worst ${worst}`);
});

test('the filtered value is continuous in the footprint, fades beyond 1 and is zero from 2', () => {
  const r = rng(15);
  for (let t = 0; t < 2000; t++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    const z = uniform(r, -20, 20);
    const seed = u32(r);
    const w = uniform(r, FILTER_FOOTPRINT_MIN, 2.2);
    const dw = 1e-6;
    for (const [name, f] of pairs2) {
      assert.ok(Math.abs(f(x, y, w + dw, seed)[0] - f(x, y, w, seed)[0]) < 1e-4, `${name} jumps at w=${w}`);
      assert.deepEqual(f(x, y, 2 * FILTER_FOOTPRINT_MAX + uniform(r, 0, 5), seed), [0, 0, 0]);
      // Beyond the exact range the value is the mean at 1, scaled.
      const at1 = f(x, y, 1, seed)[0];
      assert.ok(Math.abs(f(x, y, 1.5, seed)[0] - 0.5 * at1) < 1e-12);
      assert.ok(Math.abs(f(x, y, w, seed)[0]) <= 1);
    }
    for (const [name, f] of pairs3) {
      assert.ok(Math.abs(f(x, y, z, w + dw, seed)[0] - f(x, y, z, w, seed)[0]) < 1e-4, `${name} jumps at w=${w}`);
      assert.deepEqual(f(x, y, z, 2 * FILTER_FOOTPRINT_MAX, seed), [0, 0, 0, 0]);
      assert.ok(Math.abs(f(x, y, z, w, seed)[0]) <= 1);
    }
  }
});

test('filtering reduces the variance, more for a wider footprint', () => {
  const r = rng(16);
  const points = Array.from({ length: 3000 }, () => [uniform(r, -50, 50), uniform(r, -50, 50)] as const);
  for (const [name, f] of pairs2) {
    const variance = (w: number): number => points.reduce((acc, [x, y]) => acc + f(x, y, w, 7)[0] ** 2, 0) / points.length;
    const v = [0, 0.25, 0.5, 1, 1.5].map(variance);
    for (let i = 1; i < v.length; i++) assert.ok(v[i]! < v[i - 1]!, `${name}: ${v}`);
  }
});

test('a filtered fractal with a zero footprint is the fractal, and with a footprint it is its mean', () => {
  const r = rng(17);
  const options = { octaves: 3.5, lacunarity: 2, gain: 0.5 };
  for (let t = 0; t < 40; t++) {
    const x = uniform(r, -10, 10);
    const y = uniform(r, -10, 10);
    const z = uniform(r, -10, 10);
    const seed = u32(r);
    for (const [name, f, plain] of pairs2) {
      assert.deepEqual(filteredFbm2d(f, x, y, 0, seed, options), fbm2d(plain, x, y, seed, options));
      // Every octave has a footprint of at most 1 (0.12 * 2^3 = 0.96), so the mean is exact.
      const w = 0.12;
      const want = mean2((a, b) => fbm2d(plain, a, b, seed, options)[0], x, y, w, 48);
      assert.ok(Math.abs(filteredFbm2d(f, x, y, w, seed, options)[0] - want) < 2e-4, name);
    }
    for (const [, f, plain] of pairs3) {
      assert.deepEqual(filteredFbm3d(f, x, y, z, 0, seed, options), fbm3d(plain, x, y, z, seed, options));
    }
  }
});

test('a filtered fractal drops the octaves the footprint cannot hold, without changing its normalisation', () => {
  const options = { octaves: 6, lacunarity: 2, gain: 0.5 };
  // At a footprint of 1 only octave 0 (footprint 1) is non-zero: octaves 1 to 5 have footprints 2 to 32.
  const total = 1 + 0.5 + 0.25 + 0.125 + 0.0625 + 0.03125;
  const r = rng(18);
  for (let t = 0; t < 200; t++) {
    const x = uniform(r, -10, 10);
    const y = uniform(r, -10, 10);
    const seed = u32(r);
    const got = filteredFbm2d(filteredGradient2d, x, y, 1, seed, options)[0];
    assert.ok(Math.abs(got - filteredGradient2d(x, y, 1, seed)[0] / total) < 1e-12);
  }
});
