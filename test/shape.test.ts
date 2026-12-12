import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bias,
  biasRational,
  boxstep,
  catmullRom,
  clamp,
  filteredPulse,
  filteredPulseTrain,
  filteredStep,
  fract,
  gain,
  gainRational,
  gammaCorrect,
  mix,
  mod,
  pulse,
  pulseTrain,
  remap,
  smoothstep,
  spline,
  step,
} from '../src/index.ts';
import { rng, uniform } from './util.ts';

const near = (a: number, b: number, tol = 1e-12): boolean => Math.abs(a - b) <= tol;

/** The mean of f over [x - w/2, x + w/2] by the midpoint rule. */
function boxMean(f: (t: number) => number, x: number, w: number, n = 8192): number {
  let s = 0;
  for (let k = 0; k < n; k++) s += f(x - 0.5 * w + ((k + 0.5) / n) * w);
  return s / n;
}

test('the references of the WGSL built-ins follow their definitions', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.3, 0, 1), 0.3);
  assert.equal(step(2, 2), 1);
  assert.equal(step(2, 1.999), 0);
  assert.equal(smoothstep(1, 3, 0), 0);
  assert.equal(smoothstep(1, 3, 2), 0.5);
  assert.equal(smoothstep(1, 3, 9), 1);
  assert.equal(mix(2, 6, 0.25), 3);
  assert.equal(fract(2.75), 0.75);
  assert.equal(fract(-0.25), 0.75);
});

test('mod is positive for negative arguments and stays in [0, m)', () => {
  assert.equal(mod(-1, 4), 3);
  assert.equal(mod(9, 4), 1);
  assert.equal(mod(-8, 4), 0);
  const r = rng(61);
  for (let q = 0; q < 20000; q++) {
    const m = uniform(r, 0.1, 9);
    const x = uniform(r, -100, 100);
    const v = mod(x, m);
    assert.ok(v >= 0 && v < m, `mod(${x}, ${m}) = ${v}`);
    assert.ok(near(mod(x + 3 * m, m), v, 1e-9) || near(Math.abs(mod(x + 3 * m, m) - v), m, 1e-9));
  }
});

test('pulse is 1 on [a, b) and a zero-width pulse is 0 everywhere', () => {
  assert.equal(pulse(1, 2, 1), 1);
  assert.equal(pulse(1, 2, 1.5), 1);
  assert.equal(pulse(1, 2, 2), 0);
  assert.equal(pulse(1, 2, 0.999), 0);
  for (const x of [0.9, 1, 1.1]) assert.equal(pulse(1, 1, x), 0);
});

test('pulseTrain repeats, its mean is the duty cycle, and duty 0 and 1 are constant', () => {
  const r = rng(62);
  for (let q = 0; q < 2000; q++) {
    const x = uniform(r, -40, 40);
    assert.equal(pulseTrain(x, 2.5, 0), 0);
    assert.equal(pulseTrain(x, 2.5, 1), 1);
    assert.equal(pulseTrain(x, 0.5, 0.3), pulseTrain(x + 8, 0.5, 0.3));
  }
  assert.equal(pulseTrain(0, 4, 0.25), 1);
  assert.equal(pulseTrain(0.99, 4, 0.25), 1);
  assert.equal(pulseTrain(1, 4, 0.25), 0);
  assert.equal(pulseTrain(-3.5, 4, 0.25), 1);
  for (const duty of [0.1, 0.5, 0.85]) {
    assert.ok(near(boxMean((t) => pulseTrain(t, 3, duty), 1.5, 3, 30000), duty, 1e-4));
  }
});

test('bias and gain keep their fixed points, in both the power and the rational form', () => {
  for (const f of [bias, biasRational]) {
    for (const b of [0.1, 0.35, 0.5, 0.8]) {
      assert.ok(near(f(b, 0), 0));
      assert.ok(near(f(b, 1), 1));
      assert.ok(near(f(b, 0.5), b), `${f.name}(${b}, 1/2) = ${f(b, 0.5)}`);
    }
    for (const x of [0.1, 0.4, 0.9]) assert.ok(near(f(0.5, x), x), `${f.name}(1/2, x) is the identity`);
  }
  for (const f of [gain, gainRational]) {
    for (const g of [0.1, 0.35, 0.5, 0.8]) {
      assert.ok(near(f(g, 0), 0));
      assert.ok(near(f(g, 0.5), 0.5));
      assert.ok(near(f(g, 1), 1));
      // The quarter points move to (1 - g) / 2 and (1 + g) / 2: g > 1/2 adds contrast.
      assert.ok(near(f(g, 0.25), (1 - g) / 2), `${f.name}(${g}, 1/4) = ${f(g, 0.25)}`);
      assert.ok(near(f(g, 0.75), (1 + g) / 2));
      for (const x of [0.07, 0.3, 0.45]) assert.ok(near(f(g, 1 - x), 1 - f(g, x)), 'gain is odd about (1/2, 1/2)');
    }
    for (const x of [0.1, 0.4, 0.9]) assert.ok(near(f(0.5, x), x));
  }
});

test('bias and gain are increasing on [0, 1]', () => {
  for (const f of [bias, biasRational, gain, gainRational]) {
    for (const k of [0.05, 0.3, 0.7, 0.95]) {
      let prev = -1;
      for (let i = 0; i <= 400; i++) {
        const v = f(k, i / 400);
        assert.ok(v >= prev - 1e-15, `${f.name}(${k}, ${i / 400})`);
        assert.ok(v >= 0 && v <= 1 + 1e-15);
        prev = v;
      }
    }
  }
});

test('gammaCorrect, boxstep and remap', () => {
  assert.ok(near(gammaCorrect(1, 0.37), 0.37));
  assert.ok(near(gammaCorrect(2, 0.25), 0.5));
  assert.equal(gammaCorrect(2.2, 0), 0);
  assert.equal(boxstep(1, 3, 0), 0);
  assert.equal(boxstep(1, 3, 2), 0.5);
  assert.equal(boxstep(1, 3, 4), 1);
  // A ramp of zero width is the step.
  for (const x of [0.5, 1, 1.5]) assert.equal(boxstep(1, 1, x), step(1, x));
  assert.equal(remap(2, 2, 4, 10, 20), 10);
  assert.equal(remap(4, 2, 4, 10, 20), 20);
  assert.equal(remap(5, 2, 4, 10, 20), 25);
});

test('catmullRom interpolates its middle knots with the Catmull-Rom slopes and reproduces lines', () => {
  const k = [0.3, -1.2, 2.5, 0.7];
  assert.equal(catmullRom(k[0]!, k[1]!, k[2]!, k[3]!, 0), k[1]);
  assert.ok(near(catmullRom(k[0]!, k[1]!, k[2]!, k[3]!, 1), k[2]!));
  const e = 1e-6;
  const d0 = (catmullRom(k[0]!, k[1]!, k[2]!, k[3]!, e) - k[1]!) / e;
  const d1 = (k[2]! - catmullRom(k[0]!, k[1]!, k[2]!, k[3]!, 1 - e)) / e;
  assert.ok(near(d0, (k[2]! - k[0]!) / 2, 1e-5));
  assert.ok(near(d1, (k[3]! - k[1]!) / 2, 1e-5));
  for (const t of [0, 0.2, 0.5, 0.9]) assert.ok(near(catmullRom(1, 3, 5, 7, t), 3 + 2 * t));
});

test('spline passes through its interior knots, is C1 across spans, and clamps its argument', () => {
  const knots = [0, 0.1, 0.9, 0.2, 0.6, 1, 1];
  const spans = knots.length - 3;
  for (let s = 0; s <= spans; s++) assert.ok(near(spline(s / spans, knots), knots[s + 1]!, 1e-12));
  const e = 1e-7;
  for (let s = 1; s < spans; s++) {
    const x = s / spans;
    const left = (spline(x, knots) - spline(x - e, knots)) / e;
    const right = (spline(x + e, knots) - spline(x, knots)) / e;
    assert.ok(near(left, right, 1e-4), `slope jumps at knot ${s}: ${left} against ${right}`);
  }
  assert.equal(spline(-3, knots), spline(0, knots));
  assert.equal(spline(7, knots), spline(1, knots));
  assert.throws(() => spline(0.5, [1, 2, 3]), RangeError);
});

test('the filtered forms are the box-filtered means of the unfiltered ones', () => {
  const r = rng(63);
  for (let q = 0; q < 300; q++) {
    const x = uniform(r, -6, 6);
    const w = uniform(r, 0.01, 5);
    const a = uniform(r, -3, 1);
    const b = a + uniform(r, 0, 3);
    const period = uniform(r, 0.2, 3);
    const duty = uniform(r, 0, 1);
    // The midpoint rule on a function with jumps is off by at most one sample per jump.
    const jumps = 2 * (Math.ceil(w / period) + 1);
    assert.ok(near(filteredStep(a, x, w), boxMean((t) => step(a, t), x, w), 1 / 8192 + 1e-12));
    assert.ok(near(filteredPulse(a, b, x, w), boxMean((t) => pulse(a, b, t), x, w), 2 / 8192 + 1e-12));
    const train = filteredPulseTrain(x, period, duty, w);
    const want = boxMean((t) => pulseTrain(t, period, duty), x, w);
    assert.ok(near(train, want, jumps / 8192 + 1e-9), `train ${train} against ${want} (x ${x}, w ${w}, period ${period}, duty ${duty})`);
  }
});

test('a zero footprint returns the unfiltered function, and a small one tends to it', () => {
  const r = rng(64);
  for (let q = 0; q < 2000; q++) {
    const x = uniform(r, -6, 6);
    assert.equal(filteredStep(0.5, x, 0), step(0.5, x));
    assert.equal(filteredPulse(-1, 2, x, 0), pulse(-1, 2, x));
    assert.equal(filteredPulseTrain(x, 1.5, 0.4, 0), pulseTrain(x, 1.5, 0.4));
    // Away from the edges by more than the footprint, the filtered value is the unfiltered one.
    const w = 1e-6;
    if (Math.abs(x - 0.5) > w) assert.equal(filteredStep(0.5, x, w), step(0.5, x));
    if (Math.abs(x + 1) > w && Math.abs(x - 2) > w) assert.ok(near(filteredPulse(-1, 2, x, w), pulse(-1, 2, x), 1e-9));
    const ph = fract(x / 1.5);
    if (ph > 1e-5 && Math.abs(ph - 0.4) > 1e-5 && ph < 1 - 1e-5) {
      assert.ok(near(filteredPulseTrain(x, 1.5, 0.4, w), pulseTrain(x, 1.5, 0.4), 1e-6));
    }
  }
});

test('filtered forms stay in [0, 1]; a wide footprint over a pulse train gives the duty cycle', () => {
  const r = rng(65);
  for (let q = 0; q < 5000; q++) {
    const x = uniform(r, -20, 20);
    const w = uniform(r, 0, 30);
    const duty = uniform(r, 0, 1);
    for (const v of [filteredStep(1, x, w), filteredPulse(-2, 3, x, w), filteredPulseTrain(x, 0.7, duty, w)]) {
      assert.ok(v >= -1e-12 && v <= 1 + 1e-12, `${v}`);
    }
    // Over a whole number of periods the mean is exactly the duty cycle.
    assert.ok(near(filteredPulseTrain(x, 0.7, duty, 7), duty, 1e-9));
  }
  assert.equal(filteredPulseTrain(0.3, 2, 0, 1), 0);
  assert.ok(near(filteredPulseTrain(0.3, 2, 1, 1), 1));
  // A zero-width pulse has zero mean.
  assert.equal(filteredPulse(1, 1, 1, 0.5), 0);
});
