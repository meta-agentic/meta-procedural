import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Sdf } from '../src/index.ts';
import { rng } from './util.ts';

type Field = (x: number, y: number, z: number) => Sdf;

const WAVE_GRADIENT = Math.hypot(5, 5);
const SCENES: Record<string, Field> = {
  blend: (x, y, z) => mp.sdfSmoothUnion(mp.sdfBox(x, y, z, 1, 0.5, 0.8), mp.sdfSphere(x - 0.9, y, z, 0.7), 0.3),
  // Thin features: a shell 0.02 thick and a thin plate, which a careless step crosses.
  thin: (x, y, z) => mp.sdfUnion(mp.sdfShell(mp.sdfSphere(x, y, z, 1), 0.01), mp.sdfBox(x, y - 1.6, z, 2, 0.005, 2)),
  // Not an exact distance: its Lipschitz bound is above 1.
  displaced: (x, y, z) => mp.sdfDisplace(mp.sdfTorus(x, y, z, 1.2, 0.4), Math.sin(5 * x) * Math.sin(5 * z), 0.06, WAVE_GRADIENT),
};

function rays(seed: number, count: number): number[][] {
  const r = rng(seed);
  const out: number[][] = [];
  while (out.length < count) {
    const o = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
    const n = Math.hypot(o[0]!, o[1]!, o[2]!);
    if (n < 0.2) continue;
    const origin = o.map((v) => (v / n) * 5);
    // Aim near the scene, with enough spread that some rays graze and some miss.
    const target = [r() * 3 - 1.5, r() * 3 - 1.5, r() * 3 - 1.5];
    const d = target.map((v, i) => v - origin[i]!);
    const dn = Math.hypot(d[0]!, d[1]!, d[2]!);
    out.push([...origin, ...d.map((v) => v / dn)]);
  }
  return out;
}

const trace = (f: Field, ray: number[], o: Partial<mp.SphereTraceOptions> = {}) =>
  mp.sphereTrace(f, ray[0]!, ray[1]!, ray[2]!, ray[3]!, ray[4]!, ray[5]!, { tMax: 12, epsilon: 1e-4, maxSteps: 4000, ...o });

/** The first sign change along the ray, by brute force: steps of 1e-3 and bisection. */
function firstCrossing(f: Field, ray: number[], tMax: number): number {
  const v = (t: number) => f(ray[0]! + t * ray[3]!, ray[1]! + t * ray[4]!, ray[2]! + t * ray[5]!)[0];
  let prev = v(0);
  for (let t = 1e-3; t <= tMax; t += 1e-3) {
    const cur = v(t);
    if (prev > 0 && cur <= 0) {
      let lo = t - 1e-3;
      let hi = t;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (v(mid) > 0) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    prev = cur;
  }
  return Infinity;
}

test('a sphere is hit where the ray meets it, and missed where it does not', () => {
  const f: Field = (x, y, z) => mp.sdfSphere(x, y, z, 1);
  const hit = mp.sphereTrace(f, 0, 0, -5, 0, 0, 1, { tMax: 20, epsilon: 1e-6 });
  assert.equal(hit.status, mp.TRACE_HIT);
  assert.ok(Math.abs(hit.t - 4) < 2e-6, `${hit.t}`);
  const miss = mp.sphereTrace(f, 0, 2, -5, 0, 0, 1, { tMax: 20, epsilon: 1e-6 });
  assert.equal(miss.status, mp.TRACE_MISS);
  // The closest approach is by cone angle, radius / t, so it lies a little past the nearest point (t = 5, ratio 0.2).
  assert.ok(miss.bestT > 5 && miss.bestT < 6.5, `closest approach at ${miss.bestT}`);
  assert.ok(miss.bestRatio < 0.2 && miss.bestRatio > 0.15, `${miss.bestRatio}`);
});

test('the relaxed tracer never steps through a surface', () => {
  for (const [name, f] of Object.entries(SCENES)) {
    let hits = 0;
    for (const ray of rays(11, 400)) {
      const truth = firstCrossing(f, ray, 12);
      const got = trace(f, ray);
      if (got.status === mp.TRACE_HIT) {
        hits++;
        // A hit is declared within epsilon (scaled by the bound) in front of the surface, never behind the first one.
        assert.ok(got.t <= truth + 1e-6, `${name}: hit at ${got.t}, behind the first surface at ${truth}`);
        assert.ok(f(ray[0]! + got.t * ray[3]!, ray[1]! + got.t * ray[4]!, ray[2]! + got.t * ray[5]!)[0] < 1e-3);
      } else {
        assert.equal(got.status, mp.TRACE_MISS, `${name}: ran out of budget`);
        assert.equal(truth, Infinity, `${name}: reported a miss, but the ray crosses the surface at ${truth}`);
      }
    }
    assert.ok(hits > 100, `${name}: only ${hits} hits, the test does not exercise the scene`);
  }
});

test('an understated Lipschitz bound is what makes a tracer step through', () => {
  // The same displaced torus, declaring bound 1: the check above would fail for it.
  const lie: Field = (x, y, z) => [SCENES.displaced!(x, y, z)[0], 1];
  const steep: Field = (x, y, z) => [mp.sdfTorus(x, y, z, 1.2, 0.4)[0] + 0.3 * Math.sin(40 * x) * Math.sin(40 * z), 1];
  let through = 0;
  for (const ray of rays(11, 400)) {
    for (const f of [lie, steep]) {
      const got = trace(f, ray);
      if (got.status === mp.TRACE_HIT && got.t > firstCrossing(f, ray, 12) + 1e-3) through++;
      if (got.status === mp.TRACE_MISS && firstCrossing(f, ray, 12) < Infinity) through++;
    }
  }
  assert.ok(through > 0, 'a field that lies about its bound should be caught stepping through');
});

test('beta 0 is plain sphere tracing, step for step', () => {
  const f = SCENES.blend!;
  for (const ray of rays(5, 50)) {
    let t = 0;
    let s = mp.traceBegin(0);
    for (let i = 0; i < 200 && s.status === mp.TRACE_MARCHING; i++) {
      assert.equal(s.t, t);
      const d = f(ray[0]! + t * ray[3]!, ray[1]! + t * ray[4]!, ray[2]! + t * ray[5]!);
      s = mp.traceStep(s, d, 12, 0, 1e-4, 0);
      t += d[0] / d[1];
    }
  }
});

test('relaxation spends fewer field evaluations than plain tracing, for the same hits', () => {
  for (const [name, f] of Object.entries(SCENES)) {
    let plain = 0;
    let relaxed = 0;
    for (const ray of rays(23, 600)) {
      const a = trace(f, ray, { beta: 0 });
      const b = trace(f, ray);
      assert.equal(a.status, b.status, name);
      if (a.status === mp.TRACE_HIT) assert.ok(Math.abs(a.t - b.t) < 2e-3, `${name}: ${a.t} vs ${b.t}`);
      plain += a.steps;
      relaxed += b.steps;
    }
    assert.ok(relaxed < plain, `${name}: relaxed ${relaxed} evaluations, plain ${plain}`);
  }
});

test('the cone tolerance stops earlier, and a spent budget reports the closest approach', () => {
  const f = SCENES.blend!;
  const ray = [0, 0.2, -5, 0, 0, 1];
  const fine = trace(f, ray);
  const coarse = trace(f, ray, { cone: 0.01 });
  assert.equal(coarse.status, mp.TRACE_HIT);
  assert.ok(coarse.steps < fine.steps && coarse.t < fine.t && fine.t - coarse.t < 0.01 * fine.t * 1.01);
  const short = trace(f, ray, { maxSteps: 3 });
  assert.equal(short.status, mp.TRACE_MARCHING);
  assert.equal(short.steps, 3);
  assert.ok(short.bestT > 0 && short.bestT <= fine.t && short.bestRatio > 0);
  // A finished tracer ignores further samples.
  assert.deepEqual(mp.traceStep(fine, [5, 1], 12, 0, 1e-4), { ...fine });
});

test('a ray that starts inside a shape is a hit at its start', () => {
  const s = mp.sphereTrace((x, y, z) => mp.sdfSphere(x, y, z, 1), 0, 0, 0, 0, 0, 1, { tMax: 10 });
  assert.equal(s.status, mp.TRACE_HIT);
  assert.equal(s.t, 0);
  assert.equal(s.steps, 1);
});
