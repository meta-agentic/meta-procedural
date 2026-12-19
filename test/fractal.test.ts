import { test } from 'node:test';
import assert from 'node:assert/strict';
import { damped2d, damped3d, fbm2d, fbm3d, gradient2d, gradient3d, lodOctaves, fractalAmplitude, BAND_EDGE_VALUE, BAND_EDGE_GRADIENT, BAND_EDGE_SIMPLEX, ridged2d, ridged3d, simplex2d, simplex3d, value2d } from '../src/index.ts';
import { rng, uniform } from './util.ts';

test('one octave of fBm is the basis itself', () => {
  const r = rng(50);
  for (let i = 0; i < 500; i++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    assert.deepEqual(fbm2d(simplex2d, x, y, 4, { octaves: 1 }), simplex2d(x, y, 4));
    assert.deepEqual(fbm3d(gradient3d, x, y, x - y, 4, { octaves: 1 }), gradient3d(x, y, x - y, 4));
  }
});

test('fBm: analytic gradient matches central differences', () => {
  const r = rng(51);
  const h = 1e-6;
  const o = { octaves: 5.4, lacunarity: 2.1, gain: 0.55 };
  for (let i = 0; i < 2000; i++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    const z = uniform(r, -20, 20);
    const a = fbm2d(gradient2d, x, y, 9, o);
    assert.ok(Math.abs(a[1] - (fbm2d(gradient2d, x + h, y, 9, o)[0] - fbm2d(gradient2d, x - h, y, 9, o)[0]) / (2 * h)) < 1e-5);
    assert.ok(Math.abs(a[2] - (fbm2d(gradient2d, x, y + h, 9, o)[0] - fbm2d(gradient2d, x, y - h, 9, o)[0]) / (2 * h)) < 1e-5);
    const b = fbm3d(simplex3d, x, y, z, 9, o);
    assert.ok(Math.abs(b[3] - (fbm3d(simplex3d, x, y, z + h, 9, o)[0] - fbm3d(simplex3d, x, y, z - h, 9, o)[0]) / (2 * h)) < 1e-5);
  }
});

test('fractals stay in [-1, 1]', () => {
  const r = rng(52);
  for (let i = 0; i < 50000; i++) {
    const x = uniform(r, -100, 100);
    const y = uniform(r, -100, 100);
    const z = uniform(r, -100, 100);
    for (const v of [
      fbm2d(value2d, x, y, 1)[0],
      fbm3d(simplex3d, x, y, z, 1)[0],
      ridged2d(simplex2d, x, y, 1),
      ridged3d(gradient3d, x, y, z, 1),
      damped2d(gradient2d, x, y, 1),
      damped3d(simplex3d, x, y, z, 1),
    ]) {
      assert.ok(v >= -1 && v <= 1, `value ${v}`);
    }
  }
});

test('the octave count is continuous: a fractional octave fades in, so level of detail never pops', () => {
  const r = rng(53);
  for (let i = 0; i < 500; i++) {
    const x = uniform(r, -20, 20);
    const y = uniform(r, -20, 20);
    for (const n of [1, 2, 3, 4]) {
      for (const f of [
        (octaves: number) => fbm2d(simplex2d, x, y, 2, { octaves })[0],
        (octaves: number) => ridged2d(simplex2d, x, y, 2, { octaves }),
        (octaves: number) => damped2d(simplex2d, x, y, 2, { octaves }),
        (octaves: number) => fbm3d(simplex3d, x, y, x + y, 2, { octaves })[0],
      ]) {
        assert.ok(Math.abs(f(n - 1e-9) - f(n)) < 1e-8);
        assert.ok(Math.abs(f(n + 1e-9) - f(n)) < 1e-8);
      }
    }
  }
});

test('zero octaves give zero, not NaN', () => {
  assert.deepEqual(fbm2d(simplex2d, 1.5, 2.5, 0, { octaves: 0 }), [0, 0, 0]);
  assert.equal(ridged2d(simplex2d, 1.5, 2.5, 0, { octaves: 0 }), 0);
  assert.equal(damped3d(simplex3d, 1.5, 2.5, 3.5, 0, { octaves: 0 }), 0);
});

test('slope damping removes detail where the first octave is steep', () => {
  // Compare the energy the higher octaves add, on steep and on flat parts of octave 0.
  const r = rng(54);
  let steep = 0;
  let flat = 0;
  let nSteep = 0;
  let nFlat = 0;
  for (let i = 0; i < 40000; i++) {
    const x = uniform(r, -100, 100);
    const y = uniform(r, -100, 100);
    const g = gradient2d(x, y, 3);
    const slope = Math.hypot(g[1], g[2]);
    const detail = damped2d(gradient2d, x, y, 3, { octaves: 6 }) * (2 - 2 ** -5) - g[0] / (1 + slope * slope);
    if (slope > 1.5) {
      steep += detail * detail;
      nSteep++;
    } else if (slope < 0.5) {
      flat += detail * detail;
      nFlat++;
    }
  }
  assert.ok(nSteep > 500 && nFlat > 500);
  assert.ok(steep / nSteep < 0.5 * (flat / nFlat), `detail energy steep ${steep / nSteep}, flat ${flat / nFlat}`);
});

test('lodOctaves keeps the octaves below the Nyquist limit of the footprint', () => {
  assert.equal(lodOctaves(0.5, 2, 8), 1);
  assert.equal(lodOctaves(0.25, 2, 8), 2);
  assert.ok(Math.abs(lodOctaves(1 / 64, 2, 8) - 6) < 1e-12);
  assert.equal(lodOctaves(1e-9, 2, 8), 8);
  assert.equal(lodOctaves(4, 2, 8), 0);
  assert.equal(lodOctaves(0, 2, 8), 8);
  for (let f = 0.001; f < 2; f *= 1.3) assert.ok(lodOctaves(f, 2, 8) >= lodOctaves(f * 1.3, 2, 8));
  // The octave that is fully in has frequency lacunarity^(n-1) <= 1 / (2 footprint).
  for (const fp of [0.3, 0.07, 0.011]) {
    const n = Math.floor(lodOctaves(fp, 2, 16));
    assert.ok(2 ** (n - 1) * fp <= 0.5 + 1e-12);
  }
});

test('the calibrated clamp: default unchanged, and a band edge scales the footprint', () => {
  for (const fp of [0, 1e-6, 0.003, 0.07, 0.3, 1.7]) {
    assert.equal(lodOctaves(fp, 2, 8, 1), lodOctaves(fp, 2, 8));
    for (const b of [BAND_EDGE_VALUE, BAND_EDGE_GRADIENT, BAND_EDGE_SIMPLEX]) {
      if (fp > 0) assert.ok(Math.abs(lodOctaves(fp, 2, 8, b) - lodOctaves(fp * b, 2, 8)) < 1e-12);
    }
  }
  // A basis that reaches higher frequencies keeps fewer octaves.
  assert.ok(lodOctaves(0.01, 2, 12, BAND_EDGE_SIMPLEX) < lodOctaves(0.01, 2, 12, BAND_EDGE_GRADIENT));
  assert.ok(lodOctaves(0.01, 2, 12, BAND_EDGE_GRADIENT) < lodOctaves(0.01, 2, 12, BAND_EDGE_VALUE));
});

test('fractalAmplitude is the total amplitude fBm divides by', () => {
  assert.ok(Math.abs(fractalAmplitude(5, 0.5) - 1.9375) < 1e-12);
  assert.ok(Math.abs(fractalAmplitude(2.5, 0.5) - 1.625) < 1e-12);
  assert.equal(fractalAmplitude(0, 0.5), 0);
  // Rescaled by it, clamped fBm loses contrast as octaves drop, instead of gaining it.
  const rms = (octaves: number, scale: number) => {
    let s = 0;
    for (let k = 0; k < 4000; k++) {
      const v = fbm2d(gradient2d, k * 0.37 + 0.1, k * 0.23 - 3.1, 5, { octaves })[0] * scale;
      s += v * v;
    }
    return Math.sqrt(s / 4000);
  };
  const full = rms(6, 1);
  const raised = rms(2, 1);
  const kept = rms(2, fractalAmplitude(2, 0.5) / fractalAmplitude(6, 0.5));
  assert.ok(raised > full, `clamped fBm raises contrast (${raised} vs ${full})`);
  assert.ok(kept < full, `rescaled it does not (${kept} vs ${full})`);
});
