import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import { rng } from './util.ts';

const BASES2: [string, mp.Noise2, mp.SplitNoise2][] = [
  ['value', mp.value2d, mp.value2dSplit],
  ['gradient', mp.gradient2d, mp.gradient2dSplit],
];
const BASES3: [string, mp.Noise3, mp.SplitNoise3][] = [
  ['value', mp.value3d, mp.value3dSplit],
  ['gradient', mp.gradient3d, mp.gradient3dSplit],
];
const I32_MAX = 2147483647;
const I32_MIN = -2147483648;

test('split forms equal the plain forms wherever the plain coordinate is exact', () => {
  const r = rng(1);
  for (let i = 0; i < 4000; i++) {
    const p = [r() * 2e6 - 1e6, r() * 2e6 - 1e6, r() * 2e6 - 1e6];
    const s = p.map((v) => mp.split(v));
    const seed = (r() * 2 ** 32) >>> 0;
    for (const [name, plain, form] of BASES2) assert.deepEqual(form(s[0]![0], s[1]![0], s[0]![1], s[1]![1], seed), plain(p[0]!, p[1]!, seed), name);
    for (const [name, plain, form] of BASES3) assert.deepEqual(form(s[0]![0], s[1]![0], s[2]![0], s[0]![1], s[1]![1], s[2]![1], seed), plain(p[0]!, p[1]!, p[2]!, seed), name);
  }
});

test('split forms are continuous at a fraction of 1, at any cell and across the wrap of the index', () => {
  const r = rng(2);
  const cells = [0, -1, 77, 1 << 30, I32_MAX - 1, I32_MAX, I32_MIN];
  for (const cx of cells) {
    for (let k = 0; k < 40; k++) {
      const cy = (r() * 2 ** 32) | 0;
      const cz = (r() * 2 ** 32) | 0;
      const fy = r();
      const fz = r();
      const next = (cx + 1) | 0;
      for (const [name, , form] of BASES2) {
        const a = form(cx, cy, 1, fy, 9);
        const b = form(next, cy, 0, fy, 9);
        for (let j = 0; j < 3; j++) assert.ok(Math.abs(a[j]! - b[j]!) < 1e-12, `${name} 2D at cell ${cx}: ${a} against ${b}`);
        // The other axis.
        const c = form(cy, cx, fy, 1, 9);
        const d = form(cy, next, fy, 0, 9);
        for (let j = 0; j < 3; j++) assert.ok(Math.abs(c[j]! - d[j]!) < 1e-12, `${name} 2D, y axis`);
      }
      for (const [name, , form] of BASES3) {
        const a = form(cy, cz, cx, fy, fz, 1, 9);
        const b = form(cy, cz, next, fy, fz, 0, 9);
        for (let j = 0; j < 4; j++) assert.ok(Math.abs(a[j]! - b[j]!) < 1e-12, `${name} 3D at cell ${cx}`);
      }
    }
  }
});

test('far from the origin a split form keeps its gradient and its statistics; the plain form cannot', () => {
  const r = rng(3);
  const h = 1e-4;
  for (const [name, plain, form] of BASES2) {
    let sum = 0;
    let sq = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const cx = 1_500_000_000 + ((r() * 1e6) | 0);
      const cy = -2_000_000_000 + ((r() * 1e6) | 0);
      const fx = 0.01 + 0.98 * r();
      const fy = 0.01 + 0.98 * r();
      const v = form(cx, cy, fx, fy, 5);
      sum += v[0];
      sq += v[0] * v[0];
      if (i < 300) {
        const dx = (form(cx, cy, fx + h, fy, 5)[0] - form(cx, cy, fx - h, fy, 5)[0]) / (2 * h);
        const dy = (form(cx, cy, fx, fy + h, 5)[0] - form(cx, cy, fx, fy - h, 5)[0]) / (2 * h);
        assert.ok(Math.abs(dx - v[1]) < 1e-6 && Math.abs(dy - v[2]) < 1e-6, `${name}: gradient at cell ${cx}`);
      }
    }
    const mean = sum / n;
    const variance = sq / n - mean * mean;
    // The same statistics as near the origin.
    let nearSq = 0;
    for (let i = 0; i < n; i++) nearSq += plain(r() * 200 - 100, r() * 200 - 100, 5)[0] ** 2;
    assert.ok(Math.abs(mean) < 0.02, `${name}: mean ${mean}`);
    assert.ok(Math.abs(variance / (nearSq / n) - 1) < 0.08, `${name}: variance ${variance} against ${nearSq / n} near the origin`);
  }
  // In f32 the plain coordinate 1.5e9 + 0.3 is 1.5e9: the fraction is gone.
  assert.equal(Math.fround(1_500_000_000 + 0.3), 1_500_000_000);
});

test('split and splitNormalize: the fraction stays in [0, 1] and the value is kept', () => {
  assert.deepEqual(mp.split(3.25), [3, 0.25]);
  assert.deepEqual(mp.split(-3.25), [-4, 0.75]);
  assert.deepEqual(mp.split(-2), [-2, 0]);
  assert.deepEqual(mp.splitNormalize(5, 3.75), [8, 0.75]);
  assert.deepEqual(mp.splitNormalize(5, -0.25), [4, 0.75]);
  assert.deepEqual(mp.splitNormalize(5, 1), [6, 0]);
  // A tiny negative fraction comes back as exactly 1, in the cell below: the same point.
  assert.deepEqual(mp.splitNormalize(5, -1e-9), [4, 1]);
  assert.deepEqual(mp.splitNormalize(I32_MAX, 1.5), [I32_MIN, 0.5]);
  const r = rng(4);
  for (let i = 0; i < 2000; i++) {
    const [c, f] = mp.splitNormalize((r() * 2 ** 32) | 0, Math.fround(r() * 200 - 100));
    assert.ok(f >= 0 && f <= 1 && Number.isInteger(c));
  }
});

test('splitScale multiplies by a power of two exactly, modulo the wrap of the index', () => {
  const r = rng(5);
  for (let i = 0; i < 4000; i++) {
    const cell = (r() * 2 ** 32) | 0;
    const k = Math.floor(r() * 2 ** 24); // the fraction is k / 2^24, an f32
    const octave = Math.floor(r() * 25);
    const [c, f] = mp.splitScale(cell, k / 2 ** 24, octave);
    assert.ok(f >= 0 && f < 1);
    // (cell * 2^24 + k) * 2^octave, in integers of 2^-24 cells, modulo 2^56.
    const want = ((BigInt(cell) * 16777216n + BigInt(k)) << BigInt(octave)) & ((1n << 56n) - 1n);
    const got = (BigInt(c) * 16777216n + BigInt(Math.round(f * 2 ** 24))) & ((1n << 56n) - 1n);
    assert.equal(got, want, `cell ${cell}, fraction ${k}/2^24, octave ${octave}`);
    assert.equal(f * 2 ** 24, Math.round(f * 2 ** 24));
  }
  assert.deepEqual(mp.splitScale(3, 0.75, 0), [3, 0.75]);
  assert.deepEqual(mp.splitScale(3, 0.75, 2), [15, 0]);
  assert.deepEqual(mp.splitScale(-1, 0.5, 1), [-1, 0]);
});

test('split fBm equals plain fBm with lacunarity 2 near the origin, and keeps working far from it', () => {
  const r = rng(6);
  for (let i = 0; i < 600; i++) {
    const p = [Math.fround(r() * 60 - 30), Math.fround(r() * 60 - 30), Math.fround(r() * 60 - 30)];
    const s = p.map((v) => mp.split(v));
    const octaves = 1 + r() * 6;
    const a2 = mp.fbmSplit2d(mp.gradient2dSplit, s[0]![0], s[1]![0], s[0]![1], s[1]![1], 3, octaves, 0.5);
    const b2 = mp.fbm2d(mp.gradient2d, p[0]!, p[1]!, 3, { octaves, lacunarity: 2, gain: 0.5 });
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(a2[j]! - b2[j]!) < 1e-9, `2D: ${a2} against ${b2}`);
    const a3 = mp.fbmSplit3d(mp.value3dSplit, s[0]![0], s[1]![0], s[2]![0], s[0]![1], s[1]![1], s[2]![1], 3, octaves, 0.6);
    const b3 = mp.fbm3d(mp.value3d, p[0]!, p[1]!, p[2]!, 3, { octaves, lacunarity: 2, gain: 0.6 });
    for (let j = 0; j < 4; j++) assert.ok(Math.abs(a3[j]! - b3[j]!) < 1e-9, `3D: ${a3} against ${b3}`);
  }
  // Far away: bounded, and the analytic gradient matches a difference of fractions.
  const h = 1e-5;
  for (let i = 0; i < 300; i++) {
    const cx = 1_900_000_000 + i;
    const cy = -1_234_567_890;
    const fx = 0.1 + 0.8 * r();
    const fy = 0.1 + 0.8 * r();
    const v = mp.fbmSplit2d(mp.gradient2dSplit, cx, cy, fx, fy, 3, 8, 0.5);
    assert.ok(Math.abs(v[0]) <= 1);
    const dx = (mp.fbmSplit2d(mp.gradient2dSplit, cx, cy, fx + h, fy, 3, 8, 0.5)[0] - mp.fbmSplit2d(mp.gradient2dSplit, cx, cy, fx - h, fy, 3, 8, 0.5)[0]) / (2 * h);
    assert.ok(Math.abs(dx - v[1]) < 1e-3 * (1 + Math.abs(v[1])), `gradient ${v[1]} against ${dx}`);
  }
  assert.deepEqual(mp.fbmSplit2d(mp.value2dSplit, 1, 2, 0.3, 0.4, 5, 0), [0, 0, 0]);
  // Past 24 octaves the fraction has no bits left: the count is clamped.
  assert.deepEqual(mp.fbmSplit2d(mp.value2dSplit, 1, 2, 0.3, 0.4, 5, 40), mp.fbmSplit2d(mp.value2dSplit, 1, 2, 0.3, 0.4, 5, mp.SPLIT_OCTAVES_MAX));
});
