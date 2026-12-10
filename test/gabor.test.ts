import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GABOR_RADIUS, gabor2d, phasor2d } from '../src/index.ts';
import type { GaborOptions } from '../src/index.ts';
import { rng, uniform } from './util.ts';

const aniso: GaborOptions = { frequency: 4, bandwidth: 1, direction: [Math.SQRT1_2, Math.SQRT1_2] };
const iso: GaborOptions = { frequency: 4, bandwidth: 1 };

test('the kernel radius is where the Gaussian envelope falls to 1%', () => {
  assert.ok(Math.abs(Math.exp(-Math.PI * GABOR_RADIUS * GABOR_RADIUS) - 0.01) < 1e-15);
});

for (const [name, o] of [
  ['anisotropic', aniso],
  ['isotropic', iso],
  ['anisotropic, 3 impulses per cell, wide band', { frequency: 3, bandwidth: 2.5, impulses: 3, direction: [1, 0] }],
] as [string, GaborOptions][]) {
  test(`gabor2d (${name}): zero mean and unit variance`, () => {
    const r = rng(70);
    const n = 40000;
    let mean = 0;
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const v = gabor2d(uniform(r, -2000, 2000), uniform(r, -2000, 2000), 11, o);
      mean += v / n;
      sq += (v * v) / n;
    }
    assert.ok(Math.abs(mean) < 0.03, `mean ${mean}`);
    assert.ok(Math.abs(sq - 1) < 0.06, `variance ${sq}`);
  });
}

test('gabor2d: the spectrum sits at the chosen frequency and direction', () => {
  // The autocorrelation of anisotropic Gabor noise along its direction is
  // exp(-pi a^2 d^2 / 2) cos(2 pi F d): +0.91 one wavelength away, -0.98 half a
  // wavelength away, and across the direction it only decays.
  const r = rng(71);
  const n = 30000;
  const lag = 1 / aniso.frequency;
  const [wx, wy] = aniso.direction!;
  let full = 0;
  let half = 0;
  let across = 0;
  let power = 0;
  for (let i = 0; i < n; i++) {
    const x = uniform(r, -2000, 2000);
    const y = uniform(r, -2000, 2000);
    const v = gabor2d(x, y, 12, aniso);
    full += v * gabor2d(x + lag * wx, y + lag * wy, 12, aniso);
    half += v * gabor2d(x + 0.5 * lag * wx, y + 0.5 * lag * wy, 12, aniso);
    across += v * gabor2d(x - 0.5 * lag * wy, y + 0.5 * lag * wx, 12, aniso);
    power += v * v;
  }
  assert.ok(full / power > 0.85, `one wavelength along: ${full / power}`);
  assert.ok(half / power < -0.92, `half a wavelength along: ${half / power}`);
  assert.ok(across / power > 0.92, `half a wavelength across: ${across / power}`);
});

test('gabor2d and phasor2d are continuous, at kernel edges and cell boundaries included', () => {
  const r = rng(72);
  const cell = GABOR_RADIUS / aniso.bandwidth;
  const e = 1e-7;
  let worst = 0;
  for (let i = 0; i < 20000; i++) {
    let x = uniform(r, -200, 200);
    const y = uniform(r, -200, 200);
    if (i % 4 === 0) x = Math.round(x / cell) * cell; // straddle a cell boundary
    for (const o of [aniso, iso]) {
      worst = Math.max(worst, Math.abs(gabor2d(x + e, y, 13, o) - gabor2d(x - e, y, 13, o)));
      worst = Math.max(worst, Math.abs(phasor2d(x + e, y, 13, o)[2] - phasor2d(x - e, y, 13, o)[2]));
    }
  }
  // The steepest slope is about 2 pi F times a few standard deviations: a step
  // of 2e-7 moves the value by 1e-5 at most. A truncated kernel would jump by 1e-2.
  assert.ok(worst < 1e-4, `largest step ${worst}`);
});

test('phasor2d: a unit phasor and a magnitude of unit mean square', () => {
  const r = rng(73);
  const n = 40000;
  let sq = 0;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    const p = phasor2d(uniform(r, -2000, 2000), uniform(r, -2000, 2000), 14, aniso);
    assert.ok(Math.abs(Math.hypot(p[0], p[1]) - 1) < 1e-12);
    sq += (p[2] * p[2]) / n;
    re += p[0] / n;
    im += p[1] / n;
  }
  assert.ok(Math.abs(sq - 1) < 0.06, `mean square magnitude ${sq}`);
  assert.ok(Math.abs(re) < 0.03 && Math.abs(im) < 0.03, `mean phasor (${re}, ${im}): the phase is not uniform`);
});

test('phasor2d: the phase advances by one turn per wavelength along the direction', () => {
  const r = rng(74);
  const [wx, wy] = aniso.direction!;
  const step = 1 / (16 * aniso.frequency);
  let turns = 0;
  let n = 0;
  for (let i = 0; i < 4000; i++) {
    const x = uniform(r, -500, 500);
    const y = uniform(r, -500, 500);
    const a = phasor2d(x, y, 15, aniso);
    const b = phasor2d(x + step * wx, y + step * wy, 15, aniso);
    if (a[2] < 0.5 || b[2] < 0.5) continue; // the phase is ill-conditioned near its singularities
    turns += Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / (2 * Math.PI);
    n++;
  }
  const perWavelength = (turns / n) * 16;
  assert.ok(n > 2000 && Math.abs(perWavelength - 1) < 0.05, `${perWavelength} turns per wavelength over ${n} samples`);
});
