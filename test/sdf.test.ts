import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Sdf } from '../src/index.ts';
import { rng } from './util.ts';

type Field = (x: number, y: number, z: number) => Sdf;

const PRIMITIVES: Record<string, Field> = {
  sphere: (x, y, z) => mp.sdfSphere(x, y, z, 1.2),
  box: (x, y, z) => mp.sdfBox(x, y, z, 1, 0.6, 1.4),
  torus: (x, y, z) => mp.sdfTorus(x, y, z, 1.3, 0.4),
  capsule: (x, y, z) => mp.sdfCapsule(x, y, z, -1, -0.5, 0.2, 0.8, 1, -0.3, 0.5),
  cylinder: (x, y, z) => mp.sdfCylinder(x, y, z, 0.9, 1.1),
  plane: (x, y, z) => mp.sdfPlane(x, y, z, 0.6, 0.8, 0, 0.3),
};

const at = (f: Field, p: number[]): Sdf => f(p[0]!, p[1]!, p[2]!);

/** The steepest slope |f(p) - f(q)| / |p - q| found over random pairs, close and far. */
function steepest(f: Field, seed: number, pairs = 6000): number {
  const r = rng(seed);
  let worst = 0;
  for (let k = 0; k < pairs; k++) {
    const p = [r() * 6 - 3, r() * 6 - 3, r() * 6 - 3];
    const len = k % 2 === 0 ? 1e-4 : r() * 2;
    const dir = [r() - 0.5, r() - 0.5, r() - 0.5];
    const n = Math.hypot(dir[0]!, dir[1]!, dir[2]!) || 1;
    const q = p.map((v, i) => v + (dir[i]! / n) * len);
    worst = Math.max(worst, Math.abs(at(f, p)[0] - at(f, q)[0]) / len);
  }
  return worst;
}

test('each primitive is an exact distance: bound 1, and gradient of length 1', () => {
  for (const [name, f] of Object.entries(PRIMITIVES)) {
    assert.equal(at(f, [0.3, 0.2, 0.1])[1], 1, name);
    const s = steepest(f, 1);
    assert.ok(s <= 1 + 1e-6, `${name}: slope ${s} exceeds 1`);
    assert.ok(s > 0.999, `${name}: slope ${s} never reaches 1, so it is not a distance`);
  }
});

test('primitives: known distances', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`);
  near(mp.sdfSphere(3, 4, 0, 2)[0], 3);
  near(mp.sdfSphere(0, 0, 0, 2)[0], -2);
  near(mp.sdfBox(4, 0, 0, 1, 1, 1)[0], 3);
  near(mp.sdfBox(4, 5, 0, 1, 1, 1)[0], 5);
  near(mp.sdfBox(0.5, 0, 0, 1, 2, 3)[0], -0.5);
  near(mp.sdfTorus(2, 0, 0, 2, 0.5)[0], -0.5);
  near(mp.sdfTorus(0, 0, 0, 2, 0.5)[0], 1.5);
  near(mp.sdfCapsule(0, 3, 0, -1, 0, 0, 1, 0, 0, 1)[0], 2);
  near(mp.sdfCapsule(5, 0, 0, -1, 0, 0, 1, 0, 0, 1)[0], 3);
  near(mp.sdfCapsule(1, 2, 3, 0, 0, 0, 0, 0, 0, 0.5)[0], Math.hypot(1, 2, 3) - 0.5);
  near(mp.sdfCylinder(0, 3, 0, 1, 1)[0], 2);
  near(mp.sdfCylinder(4, 5, 0, 1, 1)[0], 5);
  near(mp.sdfCylinder(0, 0, 0, 1, 2)[0], -1);
  near(mp.sdfPlane(0, 5, 0, 0, 1, 0, 2)[0], 3);
});

test('operators: the declared bound holds for random compositions', () => {
  const names = Object.keys(PRIMITIVES);
  const r = rng(7);
  const pick = (): Field => {
    const f = PRIMITIVES[names[Math.floor(r() * names.length)]!]!;
    const [ox, oy, oz] = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    return (x, y, z) => f(x - ox, y - oy, z - oz);
  };
  const wave: Field = (x, y, z) => [Math.sin(3 * x) * Math.sin(2 * y) * Math.cos(z), 0];
  const WAVE_GRADIENT = Math.hypot(3, 2, 1);
  for (let trial = 0; trial < 40; trial++) {
    const [a, b, c] = [pick(), pick(), pick()];
    const k = r() * 0.8;
    const s = 0.5 + r() * 2;
    const amp = r() * 0.3;
    const ops: Field[] = [
      (x, y, z) => mp.sdfUnion(a(x, y, z), b(x, y, z)),
      (x, y, z) => mp.sdfIntersect(a(x, y, z), b(x, y, z)),
      (x, y, z) => mp.sdfSubtract(a(x, y, z), b(x, y, z)),
      (x, y, z) => mp.sdfSmoothUnion(a(x, y, z), b(x, y, z), k),
      (x, y, z) => mp.sdfSmoothIntersect(a(x, y, z), b(x, y, z), k),
      (x, y, z) => mp.sdfSmoothSubtract(a(x, y, z), b(x, y, z), k),
      (x, y, z) => mp.sdfShell(mp.sdfRound(mp.sdfSmoothUnion(a(x, y, z), mp.sdfSubtract(b(x, y, z), c(x, y, z)), k), 0.1), 0.05),
      (x, y, z) => mp.sdfScale(a(x / s, y / s, z / s), s),
      (x, y, z) => mp.sdfDisplace(mp.sdfSmoothUnion(a(x, y, z), b(x, y, z), k), wave(x, y, z)[0], amp, WAVE_GRADIENT),
    ];
    for (const [i, f] of ops.entries()) {
      const lip = at(f, [0.1, 0.2, 0.3])[1];
      assert.ok(lip >= 1);
      const slope = steepest(f, 100 + trial, 1500);
      assert.ok(slope <= lip * (1 + 1e-6), `operator ${i}, trial ${trial}: slope ${slope} exceeds the declared bound ${lip}`);
    }
  }
});

test('the bound check catches a composition that understates its bound', () => {
  // A displacement declared with a third of the gradient its field really has.
  const f: Field = (x, y, z) => mp.sdfDisplace(mp.sdfSphere(x, y, z, 1), Math.sin(9 * x), 1, 3);
  assert.ok(steepest(f, 3) > at(f, [0, 0, 0])[1], 'the understated bound must be detected');
  // The same with its true gradient bound is within it.
  const g: Field = (x, y, z) => mp.sdfDisplace(mp.sdfSphere(x, y, z, 1), Math.sin(9 * x), 1, 9);
  assert.ok(steepest(g, 3) <= at(g, [0, 0, 0])[1]);
});

test('the tight union has the value of the union and the smaller of the members\' safe radii', () => {
  const steep: Sdf = [0.8, 4];
  const ground: Sdf = [0.5, 1];
  assert.equal(mp.sdfUnionTight(steep, ground)[0], 0.5);
  assert.equal(mp.sdfSafeStep(mp.sdfUnion(steep, ground)), 0.125);
  assert.equal(mp.sdfSafeStep(mp.sdfUnionTight(steep, ground)), 0.2);
  // Far from the steep member the exact one keeps its whole step.
  assert.equal(mp.sdfSafeStep(mp.sdfUnionTight([8, 4], ground)), 0.5);
  // Never a longer step than either member allows, never a shorter one than the plain union.
  const r = rng(41);
  for (let i = 0; i < 2000; i++) {
    const a: Sdf = [r() * 4 - 1, 1 + r() * 4];
    const b: Sdf = [r() * 4 - 1, 1 + r() * 4];
    const t = mp.sdfUnionTight(a, b);
    assert.equal(t[0], Math.min(a[0], b[0]));
    if (t[0] > 0) {
      assert.ok(Math.abs(mp.sdfSafeStep(t) - Math.min(mp.sdfSafeStep(a), mp.sdfSafeStep(b))) < 1e-12);
      assert.ok(mp.sdfSafeStep(t) >= mp.sdfSafeStep(mp.sdfUnion(a, b)) - 1e-12);
    } else {
      assert.equal(t[1], Math.max(a[1], b[1]));
    }
  }
});

test('smooth operators: equal to the sharp ones away from the blend, within k / 4 of them inside it', () => {
  const r = rng(9);
  for (let i = 0; i < 2000; i++) {
    const a: Sdf = [r() * 4 - 2, 1];
    const b: Sdf = [r() * 4 - 2, 1.5];
    const k = r();
    const u = mp.sdfSmoothUnion(a, b, k);
    const sharp = Math.min(a[0], b[0]);
    assert.ok(u[0] <= sharp + 1e-15 && u[0] >= sharp - k / 4 - 1e-15);
    if (Math.abs(a[0] - b[0]) >= k) assert.equal(u[0], sharp);
    assert.equal(u[1], 1.5);
    assert.equal(mp.sdfSmoothUnion(a, b, 0)[0], sharp);
    assert.ok(Math.abs(mp.sdfSmoothIntersect(a, b, k)[0] + mp.sdfSmoothUnion([-a[0], 1], [-b[0], 1], k)[0]) < 1e-15);
    assert.ok(Math.abs(mp.sdfSmoothSubtract(a, b, k)[0] - mp.sdfSmoothIntersect(a, [-b[0], 1], k)[0]) < 1e-15);
  }
});

test('a step of |d| / lip never crosses the surface', () => {
  const f: Field = (x, y, z) => mp.sdfDisplace(mp.sdfSmoothUnion(mp.sdfBox(x, y, z, 1, 0.5, 0.8), mp.sdfSphere(x - 0.9, y, z, 0.7), 0.3), Math.sin(4 * x) * Math.sin(4 * y), 0.1, Math.hypot(4, 4));
  const r = rng(21);
  for (let i = 0; i < 3000; i++) {
    const p = [r() * 6 - 3, r() * 6 - 3, r() * 6 - 3];
    const v = at(f, p);
    const dir = [r() - 0.5, r() - 0.5, r() - 0.5];
    const n = Math.hypot(dir[0]!, dir[1]!, dir[2]!) || 1;
    const step = mp.sdfSafeStep(v) * 0.999;
    const q = p.map((c, j) => c + (dir[j]! / n) * step);
    const w = at(f, q)[0];
    assert.ok(Math.sign(w) === Math.sign(v[0]) || Math.abs(w) < 1e-9, `stepped through the surface: ${v[0]} -> ${w}`);
  }
});
