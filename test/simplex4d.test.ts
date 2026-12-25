import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIMPLEX4_SCALE, hash4, pcg4d, simplex4d, unit4 } from '../src/index.ts';
import { rng, u32, uniform } from './util.ts';

type V = number[];
const sub = (a: V, b: V): V => a.map((v, i) => v - b[i]!);
const dot = (a: V, b: V): number => a.reduce((s, v, i) => s + v * b[i]!, 0);

const F4 = (Math.sqrt(5) - 1) / 4;
const G4 = (5 - Math.sqrt(5)) / 20;
const unskew = (s: V): V => {
  const t = s.reduce((a, b) => a + b, 0) * G4;
  return s.map((v) => v - t);
};
// One of the 24 simplices of the cell; the others are its images under
// permutations of the axes, which are isometries of the unskewed lattice.
const pent = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map(unskew);

/** Squared distance from a to the hyperplane through the four points of face. */
function height2(a: V, face: V[]): number {
  // Gram-Schmidt on the three edge vectors of the face, then remove them from a - face[0].
  const basis: V[] = [];
  for (const q of face.slice(1)) {
    let e = sub(q, face[0]!);
    for (const b of basis) e = sub(e, b.map((v) => v * dot(e, b)));
    const n = Math.sqrt(dot(e, e));
    basis.push(e.map((v) => v / n));
  }
  let d = sub(a, face[0]!);
  for (const b of basis) d = sub(d, b.map((v) => v * dot(d, b)));
  return dot(d, d);
}

function bound(p: V): number {
  let s = 0;
  for (const c of pent) {
    const d = sub(p, c);
    const r2 = dot(d, d);
    const t = Math.max(0.5 - r2, 0);
    s += t * t * t * t * Math.sqrt(r2);
  }
  return s;
}

test('hash4 mixes the seed in a second round and accepts negative coordinates', () => {
  // Each index and the seed are folded first (v ^ (v >>> 16)).
  const a = pcg4d(0xffff0000, 5, 0xffff0002, 9);
  assert.deepEqual(hash4(-1, 5, -3, 9, 7), pcg4d(a[0], a[1], a[2], (a[3] ^ 7) >>> 0));
  const b = pcg4d(1, 2, 3, 4);
  assert.deepEqual(hash4(1, 2, 3, 4, 0xabcdef01), pcg4d(b[0], b[1], b[2], (b[3] ^ 0xabcd44cc) >>> 0));
  // The collision a single round with w + seed would have.
  assert.notDeepEqual(hash4(1, 2, 3, 4, 5), hash4(1, 2, 3, 5, 4));
});

test('unit4 has unit length and is uniform on the 3-sphere', () => {
  const r = rng(41);
  const n = 200000;
  const m = [0, 0, 0, 0];
  const v2 = [0, 0, 0, 0];
  for (let q = 0; q < n; q++) {
    const v = unit4(u32(r), u32(r), u32(r));
    assert.ok(Math.abs(dot(v, v) - 1) < 1e-8);
    for (let c = 0; c < 4; c++) {
      m[c]! += v[c]!;
      v2[c]! += v[c]! * v[c]!;
    }
  }
  for (let c = 0; c < 4; c++) {
    assert.ok(Math.abs(m[c]! / n) < 0.005, `component ${c}: mean ${m[c]! / n}`);
    assert.ok(Math.abs(v2[c]! / n - 0.25) < 0.003, `component ${c}: variance ${v2[c]! / n}`);
  }
});

test('the 4D kernel radius^2 = 1/2 is the least squared height of the simplex', () => {
  let least = Infinity;
  for (let k = 0; k < 5; k++) {
    const h2 = height2(pent[k]!, pent.filter((_, q) => q !== k));
    least = Math.min(least, h2);
    assert.ok(h2 >= 0.5 - 1e-12, `corner ${k}: squared height ${h2}`);
  }
  assert.ok(Math.abs(least - 0.5) < 1e-12, `the bound is tight: least squared height ${least}`);
});

test('SIMPLEX4_SCALE is the reciprocal of the largest reachable sum over the simplex, rounded down', () => {
  let best = 0;
  let arg: V = [];
  const n = 36;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; i + j <= n; j++) {
      for (let k = 0; i + j + k <= n; k++) {
        for (let l = 0; i + j + k + l <= n; l++) {
          const w = [i / n, j / n, k / n, l / n, 1 - (i + j + k + l) / n];
          const p = [0, 1, 2, 3].map((c) => w.reduce((s, wk, q) => s + wk * pent[q]![c]!, 0));
          const b = bound(p);
          if (b > best) {
            best = b;
            arg = p;
          }
        }
      }
    }
  }
  for (let step = 1 / n; step > 1e-9; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false;
      for (let c = 0; c < 4; c++) {
        for (const s of [-step, step]) {
          const q = arg.slice();
          q[c]! += s;
          const b = bound(q);
          if (b > best) {
            best = b;
            arg = q;
            moved = true;
          }
        }
      }
    }
  }
  assert.ok(best * SIMPLEX4_SCALE <= 1, `the scale lets the noise reach ${best * SIMPLEX4_SCALE}`);
  assert.ok(best * SIMPLEX4_SCALE > 1 - 1e-9, `the scale wastes range: ${best * SIMPLEX4_SCALE}`);
});

test('simplex4d stays in [-1, 1], uses most of it, and has zero mean', () => {
  const r = rng(42);
  let lo = 1;
  let hi = -1;
  let sum = 0;
  const n = 400000;
  for (let q = 0; q < n; q++) {
    const v = simplex4d(uniform(r, -50, 50), uniform(r, -50, 50), uniform(r, -50, 50), uniform(r, -50, 50), 3)[0];
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
    sum += v;
  }
  assert.ok(lo >= -1 && hi <= 1, `range [${lo}, ${hi}]`);
  assert.ok(lo < -0.8 && hi > 0.8, `range [${lo}, ${hi}] is too narrow`);
  assert.ok(Math.abs(sum / n) < 0.005, `mean ${sum / n}`);
});

test('simplex4d returns its analytic gradient', () => {
  const r = rng(43);
  const e = 1e-5;
  for (let q = 0; q < 3000; q++) {
    const p = [0, 1, 2, 3].map(() => uniform(r, -20, 20));
    const v = simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, 11);
    for (let c = 0; c < 4; c++) {
      const a = p.slice();
      const b = p.slice();
      a[c]! += e;
      b[c]! -= e;
      const fd = (simplex4d(a[0]!, a[1]!, a[2]!, a[3]!, 11)[0] - simplex4d(b[0]!, b[1]!, b[2]!, b[3]!, 11)[0]) / (2 * e);
      assert.ok(Math.abs(fd - v[1 + c]!) < 1e-6, `d/d${'xyzw'[c]} at ${p}: ${v[1 + c]} against ${fd}`);
    }
  }
});

test('simplex4d and its gradient are continuous across every face of the lattice', () => {
  const r = rng(44);
  const e = 1e-9;
  for (let q = 0; q < 4000; q++) {
    // A point on a simplex face: in skewed coordinates either one coordinate is
    // an integer, or two coordinates differ by an integer.
    const s = [0, 1, 2, 3].map(() => uniform(r, -8, 8));
    const a = Math.floor(r() * 4);
    if (q % 2 === 0) {
      s[a] = Math.round(s[a]!);
    } else {
      const b = (a + 1 + Math.floor(r() * 3)) % 4;
      s[b] = s[a]! + Math.round(uniform(r, -3, 3));
    }
    const p = unskew(s);
    const dir = [0, 1, 2, 3].map(() => uniform(r, -1, 1));
    const lhs = simplex4d(p[0]! - e * dir[0]!, p[1]! - e * dir[1]!, p[2]! - e * dir[2]!, p[3]! - e * dir[3]!, 5);
    const rhs = simplex4d(p[0]! + e * dir[0]!, p[1]! + e * dir[1]!, p[2]! + e * dir[2]!, p[3]! + e * dir[3]!, 5);
    for (let c = 0; c < 5; c++) {
      assert.ok(Math.abs(lhs[c]! - rhs[c]!) < 1e-6, `component ${c} jumps by ${lhs[c]! - rhs[c]!} at ${p}`);
    }
  }
  // The skew used above inverts the unskew of the implementation.
  const back = unskew([1, 2, 3, 4]);
  const t = back.reduce((x, y) => x + y, 0) * F4;
  assert.ok(Math.abs(back[0]! + t - 1) < 1e-12);
});

test('simplex4d is zero at lattice points and different seeds are uncorrelated', () => {
  for (const s of [[0, 0, 0, 0], [1, -2, 3, 5], [-7, 4, 4, -1]]) {
    const p = unskew(s);
    assert.ok(Math.abs(simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, 1)[0]) < 1e-12);
  }
  const r = rng(45);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let q = 0; q < 100000; q++) {
    const p = [0, 1, 2, 3].map(() => uniform(r, -30, 30));
    const a = simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, 1)[0];
    const b = simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, 2)[0];
    ab += a * b;
    aa += a * a;
    bb += b * b;
  }
  assert.ok(Math.abs(ab / Math.sqrt(aa * bb)) < 0.02, `correlation ${ab / Math.sqrt(aa * bb)}`);
});
