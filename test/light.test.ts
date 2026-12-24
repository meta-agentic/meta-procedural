import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Sdf } from '../src/index.ts';
import { rng } from './util.ts';

type Field = (x: number, y: number, z: number) => Sdf;

test('the normal of a sphere is radial, of a box face axial, and unit length on a blend', () => {
  const r = rng(3);
  const sphere: Field = (x, y, z) => mp.sdfSphere(x, y, z, 1.5);
  for (let i = 0; i < 500; i++) {
    const p = [r() * 4 - 2, r() * 4 - 2, r() * 4 - 2];
    const l = Math.hypot(p[0]!, p[1]!, p[2]!);
    if (l < 0.3) continue;
    const n = mp.sdfNormal(sphere, p[0]!, p[1]!, p[2]!, 1e-4);
    // The tetrahedron estimate is first order in h: its error is about h times the curvature.
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(n[k]! - p[k]! / l) < 1e-4 / l, `${n} at ${p}`);
  }
  const box: Field = (x, y, z) => mp.sdfBox(x, y, z, 1, 1, 1);
  assert.deepEqual(mp.sdfNormal(box, 1.2, 0.3, -0.2, 1e-3).map((v) => Math.round(v * 1e9) / 1e9), [1, 0, 0]);
  assert.deepEqual(mp.sdfNormal(box, 0.1, -1.4, 0.2, 1e-3).map((v) => Math.round(v * 1e9) / 1e9 + 0), [0, -1, 0]);
  const blend: Field = (x, y, z) => mp.sdfSmoothUnion(mp.sdfBox(x, y, z, 1, 0.5, 0.8), mp.sdfSphere(x - 0.9, y, z, 0.7), 0.3);
  const n = mp.sdfNormal(blend, 1.1, 0.6, 0.1, 1e-4);
  assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-12);
  assert.deepEqual(mp.sdfNormalFrom(2, 2, 2, 2), [0, 0, 0]);
  // The WGSL offsets are computed from the index bits; they must be this table.
  for (let i = 0; i < 4; i++) {
    const a = (i & 1) * 2 - 1;
    const b = ((i >> 1) & 1) * 2 - 1;
    assert.deepEqual([a * b, b, a], [...mp.SDF_NORMAL_OFFSETS[i]!]);
  }
  // The offsets are a regular tetrahedron: they sum to zero.
  for (let k = 0; k < 3; k++) assert.equal(mp.SDF_NORMAL_OFFSETS.reduce((s, o) => s + o[k]!, 0), 0);
});

// A ball of radius 1 floating at height 2 over the ground y = 0, lit from straight above.
const ball: Field = (x, y, z) => mp.sdfSphere(x, y - 2, z, 1);
const lightAt = (x: number, sharpness: number): number => mp.softShadow(ball, x, 0, 0, 0, 1, 0, { tMin: 0.01, tMax: 10, sharpness, maxSteps: 200 });

test('a soft shadow is dark under the occluder, lit beside it, and monotone across the edge', () => {
  assert.equal(lightAt(0, 8), 0);
  assert.equal(lightAt(0.9, 8), 0);
  assert.equal(lightAt(4, 8), 1 > lightAt(4, 8) ? lightAt(4, 8) : 1);
  assert.ok(lightAt(6, 8) >= 0.999);
  let previous = 0;
  for (let x = 0.9; x <= 3; x += 0.01) {
    const l = Math.min(lightAt(x, 8), 1);
    assert.ok(l >= previous - 1e-9, `light falls from ${previous} to ${l} at x = ${x}`);
    previous = l;
  }
});

test('the penumbra narrows as the light sharpens, and its width follows 1 / k', () => {
  // Where the light reaches one half: the ray passes the ball at a distance of about (t / k) / 2.
  const half = (k: number): number => {
    let lo = 1;
    let hi = 6;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (lightAt(mid, k) < 0.5) lo = mid;
      else hi = mid;
    }
    return hi - 1;
  };
  const w4 = half(4);
  const w16 = half(16);
  assert.ok(w16 < w4 && w16 > 0);
  assert.ok(Math.abs(w4 / w16 - 4) < 0.6, `widths ${w4} and ${w16}`);
  // The closest approach is at height 2, so k * width / 2 is about one half.
  assert.ok(Math.abs((4 * w4) / 2 - 0.5) < 0.1, `${w4}`);
});

test('a shadow is computed from the field value: a looser bound adds samples and brings it closer to the true penumbra', () => {
  // The penumbra the march samples: the minimum over the ray of k * distance / t.
  const truth = (x: number): number => {
    let m = 1;
    for (let t = 0.01; t < 10; t += 1e-3) m = Math.min(m, (8 * (Math.hypot(x, t - 2) - 1)) / t);
    return Math.max(m, 0);
  };
  // The same distances with a bound of 2.5: the ray takes shorter steps.
  const loose: Field = (x, y, z) => [ball(x, y, z)[0], 2.5];
  let exactError = 0;
  let looseError = 0;
  for (let x = 1; x < 1.3; x += 0.01) {
    const want = truth(x);
    exactError = Math.max(exactError, Math.abs(Math.min(lightAt(x, 8), 1) - want));
    looseError = Math.max(looseError, Math.abs(Math.min(mp.softShadow(loose, x, 0, 0, 0, 1, 0, { tMin: 0.01, tMax: 10, sharpness: 8, maxSteps: 400 }), 1) - want));
  }
  assert.ok(exactError < 0.1, `exact field: off by ${exactError}`);
  assert.ok(looseError < 0.02, `bound of 2.5: off by ${looseError}`);
  // Occlusion reads the field's value too: the bound does not enter.
  const wall: Field = (x, y, z) => mp.sdfUnion(mp.sdfPlane(x, y, z, 0, 1, 0, 0), mp.sdfPlane(x, y, z, 1, 0, 0, 0));
  const looseWall: Field = (x, y, z) => [wall(x, y, z)[0], 3];
  assert.equal(mp.sdfAmbientOcclusion(looseWall, 0.2, 0, 0, 0, 1, 0, 0.5), mp.sdfAmbientOcclusion(wall, 0.2, 0, 0, 0, 1, 0, 0.5));
});

test('ambient occlusion is 1 on open ground and falls in a corner and further in a slot', () => {
  const ground: Field = (x, y, z) => mp.sdfPlane(x, y, z, 0, 1, 0, 0);
  assert.equal(mp.sdfAmbientOcclusion(ground, 0.3, 0, -2, 0, 1, 0, 0.5), 1);
  const corner: Field = (x, y, z) => mp.sdfUnion(ground(x, y, z), mp.sdfPlane(x, y, z, 1, 0, 0, 0));
  // A slot 0.2 wide: a second wall facing the first.
  const slot: Field = (x, y, z) => mp.sdfUnion(corner(x, y, z), mp.sdfPlane(x, y, z, -1, 0, 0, -0.2));
  const open = mp.sdfAmbientOcclusion(corner, 3, 0, 0, 0, 1, 0, 0.5);
  const inCorner = mp.sdfAmbientOcclusion(corner, 0.2, 0, 0, 0, 1, 0, 0.5);
  const inSlot = mp.sdfAmbientOcclusion(slot, 0.1, 0, 0, 0, 1, 0, 0.5);
  assert.equal(open, 1);
  assert.ok(inCorner < 1 && inCorner > 0, `${inCorner}`);
  assert.ok(inSlot < inCorner && inSlot >= 0, `${inSlot} against ${inCorner}`);
  // Fully enclosed: every sample reads zero or less, so no ambient light.
  assert.ok(Math.abs(mp.sdfAmbientOcclusion((x, y, z) => [-1, 1], 0, 0, 0, 0, 1, 0, 0.5)) < 1e-12);
  assert.equal(mp.sdfAoDistance(4, 0.5), 0.5);
});
