import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellular2d, cellular3d, hash2, hash3, unorm } from '../src/index.ts';
import { rng, uniform } from './util.ts';

test('cellular2d: f1 and f2 are the two nearest distances of a 7x7 brute-force search, saturated at 1', () => {
  const r = rng(40);
  for (let n = 0; n < 3000; n++) {
    const x = uniform(r, -50, 50);
    const y = uniform(r, -50, 50);
    const d: [number, number][] = [];
    for (let j = -3; j <= 3; j++) {
      for (let i = -3; i <= 3; i++) {
        const cx = Math.floor(x) + i;
        const cy = Math.floor(y) + j;
        const h = hash2(cx, cy, 6);
        d.push([Math.hypot(cx + unorm(h[0]) - x, cy + unorm(h[1]) - y), h[2]]);
      }
    }
    d.sort((a, b) => a[0] - b[0]);
    const c = cellular2d(x, y, 6);
    assert.ok(Math.abs(c.f1 - Math.min(d[0]![0], 1)) < 1e-12);
    assert.ok(Math.abs(c.f2 - Math.min(d[1]![0], 1)) < 1e-12);
    if (d[0]![0] < 1) assert.equal(c.id, d[0]![1]);
  }
});

test('cellular3d: f1 and f2 are the two nearest distances of a 5x5x5 brute-force search, saturated at 1', () => {
  const r = rng(41);
  for (let n = 0; n < 1500; n++) {
    const p = [uniform(r, -50, 50), uniform(r, -50, 50), uniform(r, -50, 50)] as const;
    const d: [number, number][] = [];
    for (let k = -2; k <= 2; k++) {
      for (let j = -2; j <= 2; j++) {
        for (let i = -2; i <= 2; i++) {
          const c = [Math.floor(p[0]) + i, Math.floor(p[1]) + j, Math.floor(p[2]) + k] as const;
          const h = hash3(c[0], c[1], c[2], 6);
          d.push([Math.hypot(c[0] + unorm(h[0]) - p[0], c[1] + unorm(h[1]) - p[1], c[2] + unorm(h[2]) - p[2]), h[3]]);
        }
      }
    }
    d.sort((a, b) => a[0] - b[0]);
    const c = cellular3d(p[0], p[1], p[2], 6);
    assert.ok(Math.abs(c.f1 - Math.min(d[0]![0], 1)) < 1e-12);
    assert.ok(Math.abs(c.f2 - Math.min(d[1]![0], 1)) < 1e-12);
    if (d[0]![0] < 1) assert.equal(c.id, d[0]![1]);
  }
});

test('cellular: f1 and f2 are continuous across cell boundaries and never exceed 1', () => {
  // 200000 edge samples: the unsaturated 3x3 search jumps on about 50 of them.
  const r = rng(42);
  const e = 1e-9;
  let saturated = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) {
    const k = Math.round(uniform(r, -30, 30));
    const t = uniform(r, -30, 30);
    const a = cellular2d(k - e, t, 2);
    const b = cellular2d(k + e, t, 2);
    assert.ok(Math.abs(a.f1 - b.f1) < 1e-8 && Math.abs(a.f2 - b.f2) < 1e-8);
    assert.ok(a.f1 <= a.f2 && a.f2 <= 1);
    if (a.f1 === 1) saturated++;
    if (i % 10 === 0) {
      const c = cellular3d(t, k - e, -t, 2);
      const d = cellular3d(t, k + e, -t, 2);
      assert.ok(Math.abs(c.f1 - d.f1) < 1e-8 && Math.abs(c.f2 - d.f2) < 1e-8);
      assert.ok(c.f1 <= c.f2 && c.f2 <= 1);
    }
  }
  assert.ok(saturated / n < 2e-3, `f1 saturates in ${saturated / n} of edge samples`);
});
