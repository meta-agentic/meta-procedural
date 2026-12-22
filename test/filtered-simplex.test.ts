import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILTER_SIMPLEX_FOOTPRINT_MAX, fbm2d, filteredFbm2d, filteredSimplex2d, filteredSimplex3d, simplex2d, simplex3d } from '../src/index.ts';
import { rng } from './util.ts';

const mean2 = (x: number, y: number, w: number, seed: number, k = 24): number => {
  let s = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) s += simplex2d(x + ((i + 0.5) / k - 0.5) * w, y + ((j + 0.5) / k - 0.5) * w, seed)[0];
  return s / (k * k);
};
const mean3 = (x: number, y: number, z: number, w: number, seed: number, k = 8): number => {
  let s = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) for (let l = 0; l < k; l++) s += simplex3d(x + ((i + 0.5) / k - 0.5) * w, y + ((j + 0.5) / k - 0.5) * w, z + ((l + 0.5) / k - 0.5) * w, seed)[0];
  return s / k ** 3;
};

test('filtered simplex noise approximates the mean over the footprint within its stated error', () => {
  const r = rng(11);
  const pts = Array.from({ length: 600 }, () => [r() * 40 - 20, r() * 40 - 20, r() * 40 - 20]);
  const rms2 = Math.sqrt(pts.reduce((s, p) => s + simplex2d(p[0]!, p[1]!, 3)[0] ** 2, 0) / pts.length);
  const rms3 = Math.sqrt(pts.reduce((s, p) => s + simplex3d(p[0]!, p[1]!, p[2]!, 3)[0] ** 2, 0) / pts.length);
  // Stated: 0.3% at 1/4, 4% at 1/2, 12% at 3/4 of the unfiltered rms; the bounds leave room for the sample.
  for (const [w, bound] of [[0.25, 0.01], [0.5, 0.06], [0.75, 0.16]] as const) {
    let e2 = 0;
    let e3 = 0;
    for (const p of pts) {
      e2 += (filteredSimplex2d(p[0]!, p[1]!, w, 3)[0] - mean2(p[0]!, p[1]!, w, 3)) ** 2;
      e3 += (filteredSimplex3d(p[0]!, p[1]!, p[2]!, w, 3)[0] - mean3(p[0]!, p[1]!, p[2]!, w, 3)) ** 2;
    }
    const err2 = Math.sqrt(e2 / pts.length) / rms2;
    const err3 = Math.sqrt(e3 / pts.length) / rms3;
    assert.ok(err2 < bound, `2D, footprint ${w}: error ${err2} of the unfiltered rms`);
    assert.ok(err3 < bound, `3D, footprint ${w}: error ${err3} of the unfiltered rms`);
  }
});

test('filtered simplex noise: a zero footprint is the noise, and small footprints converge to it', () => {
  const r = rng(12);
  for (let k = 0; k < 200; k++) {
    const [x, y, z] = [r() * 20 - 10, r() * 20 - 10, r() * 20 - 10];
    assert.deepEqual(filteredSimplex2d(x, y, 0, 5), simplex2d(x, y, 5));
    assert.deepEqual(filteredSimplex3d(x, y, z, 0, 5), simplex3d(x, y, z, 5));
    assert.deepEqual(filteredSimplex2d(x, y, -1, 5), simplex2d(x, y, 5));
    assert.ok(Math.abs(filteredSimplex2d(x, y, 1e-3, 5)[0] - simplex2d(x, y, 5)[0]) < 1e-5);
    assert.ok(Math.abs(filteredSimplex3d(x, y, z, 1e-3, 5)[0] - simplex3d(x, y, z, 5)[0]) < 1e-5);
  }
});

test('filtered simplex noise: the gradient is the derivative of the value', () => {
  const r = rng(13);
  const h = 1e-5;
  for (let k = 0; k < 200; k++) {
    const [x, y, z] = [r() * 20 - 10, r() * 20 - 10, r() * 20 - 10];
    const w = r() * 1.4;
    const g2 = filteredSimplex2d(x, y, w, 9);
    assert.ok(Math.abs((filteredSimplex2d(x + h, y, w, 9)[0] - filteredSimplex2d(x - h, y, w, 9)[0]) / (2 * h) - g2[1]) < 1e-5);
    assert.ok(Math.abs((filteredSimplex2d(x, y + h, w, 9)[0] - filteredSimplex2d(x, y - h, w, 9)[0]) / (2 * h) - g2[2]) < 1e-5);
    const g3 = filteredSimplex3d(x, y, z, w, 9);
    assert.ok(Math.abs((filteredSimplex3d(x, y, z + h, w, 9)[0] - filteredSimplex3d(x, y, z - h, w, 9)[0]) / (2 * h) - g3[3]) < 1e-5);
  }
});

test('filtered simplex noise: continuous in the footprint, fading to zero at twice its range', () => {
  const r = rng(14);
  const end = 2 * FILTER_SIMPLEX_FOOTPRINT_MAX;
  for (let k = 0; k < 100; k++) {
    const [x, y, z] = [r() * 20 - 10, r() * 20 - 10, r() * 20 - 10];
    assert.deepEqual(filteredSimplex2d(x, y, end, 2), [0, 0, 0]);
    assert.deepEqual(filteredSimplex3d(x, y, z, end + 1, 2), [0, 0, 0, 0]);
    for (const w of [1e-4, 0.3, FILTER_SIMPLEX_FOOTPRINT_MAX, 1.1, end]) {
      assert.ok(Math.abs(filteredSimplex2d(x, y, w + 1e-6, 2)[0] - filteredSimplex2d(x, y, Math.max(w - 1e-6, 0), 2)[0]) < 1e-4);
      assert.ok(Math.abs(filteredSimplex3d(x, y, z, w + 1e-6, 2)[0] - filteredSimplex3d(x, y, z, Math.max(w - 1e-6, 0), 2)[0]) < 1e-4);
    }
  }
});

test('filtered fBm of simplex noise equals fBm at a zero footprint and loses variance with the footprint', () => {
  const r = rng(15);
  const pts = Array.from({ length: 1500 }, () => [r() * 40 - 20, r() * 40 - 20]);
  for (const p of pts.slice(0, 100)) assert.deepEqual(filteredFbm2d(filteredSimplex2d, p[0]!, p[1]!, 0, 4), fbm2d(simplex2d, p[0]!, p[1]!, 4));
  const rms = (w: number) => Math.sqrt(pts.reduce((s, p) => s + filteredFbm2d(filteredSimplex2d, p[0]!, p[1]!, w, 4)[0] ** 2, 0) / pts.length);
  const v = [0, 0.05, 0.2, 0.6, 1.5].map(rms);
  for (let i = 1; i < v.length; i++) assert.ok(v[i]! < v[i - 1]!, `rms falls with the footprint: ${v.join(', ')}`);
  assert.equal(v[4], 0);
});
