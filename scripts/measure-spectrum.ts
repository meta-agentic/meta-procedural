/**
 * Measures the power spectrum of each lattice noise with the TypeScript
 * reference and prints the tables of docs/adr/0005-filtering.md:
 *
 *   1. where the energy of one octave sits (radial quantiles, cycles per unit);
 *   2. for a sample spacing w, the fraction of the energy that lies above the
 *      Nyquist frequency 1/(2w), unfiltered and after a box mean over the
 *      footprint (width w, and width 2w), and the rms the box mean keeps.
 *   3. how far three cheap estimators are from the box mean of width w: the
 *      value times the best constant, the second-order form
 *      value + (w^2/24) laplacian, and four taps at (+-w/4, +-w/4) times the
 *      best constant. Errors are rms, relative to the rms of the box mean.
 *   4. beyond a footprint of 1, where the filtered lattice noises return the
 *      mean at 1 scaled by (2 - w): the rms of the true mean and the rms error
 *      of that fade, both as a share of the unfiltered rms.
 *
 * The box mean is applied in the frequency domain (its response is
 * sinc(fx w) sinc(fy w)), so the tables do not depend on any filtered
 * implementation. 3D noises are measured on the plane z = const, which is
 * what a surface textured with a solid noise sees.
 *
 * No dependencies: the FFT is the thirty lines below. Run: npm run spectrum
 */
import { gradient2d, gradient3d, simplex2d, simplex3d, value2d, value3d } from '../src/index.ts';

const N = 1024; // samples per axis (a power of two)
const L = 64; // lattice units covered per axis: resolution 1/64, Nyquist 8 cycles per unit
const SEEDS = 4;
const Z = 0.37; // the plane on which 3D noises are sliced

type Field = (x: number, y: number, seed: number) => number;

const BASES: [string, Field][] = [
  ['value2d', (x, y, s) => value2d(x, y, s)[0]],
  ['gradient2d', (x, y, s) => gradient2d(x, y, s)[0]],
  ['simplex2d', (x, y, s) => simplex2d(x, y, s)[0]],
  ['value3d, plane', (x, y, s) => value3d(x, y, Z, s)[0]],
  ['gradient3d, plane', (x, y, s) => gradient3d(x, y, Z, s)[0]],
  ['simplex3d, plane', (x, y, s) => simplex3d(x, y, Z, s)[0]],
];

/** In-place radix-2 FFT of n complex values at re[o + k*stride], im[o + k*stride]. */
function fft(re: Float64Array, im: Float64Array, o: number, stride: number, n: number): void {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = o + i * stride;
      const b = o + j * stride;
      let t = re[a]!;
      re[a] = re[b]!;
      re[b] = t;
      t = im[a]!;
      im[a] = im[b]!;
      im[b] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = o + (i + k) * stride;
        const b = o + (i + k + len / 2) * stride;
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
}

/** Power spectrum of a field, averaged over seeds, normalised to sum 1; and its variance. */
function spectrum(field: Field): { power: Float64Array; variance: number } {
  const power = new Float64Array(N * N);
  const re = new Float64Array(N * N);
  const im = new Float64Array(N * N);
  const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
  let variance = 0;
  for (let seed = 0; seed < SEEDS; seed++) {
    let mean = 0;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v = field(100.3 + (i * L) / N, 57.7 + (j * L) / N, seed);
        re[j * N + i] = v;
        mean += v;
      }
    }
    mean /= N * N;
    let sq = 0;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v = re[j * N + i]! - mean;
        sq += v * v;
        re[j * N + i] = v * hann[i]! * hann[j]!;
      }
    }
    variance += sq / (N * N) / SEEDS;
    im.fill(0);
    for (let j = 0; j < N; j++) fft(re, im, j * N, 1, N);
    for (let i = 0; i < N; i++) fft(re, im, i, N, N);
    for (let k = 0; k < N * N; k++) power[k] = power[k]! + re[k]! * re[k]! + im[k]! * im[k]!;
  }
  let total = 0;
  for (let k = 0; k < N * N; k++) total += power[k]!;
  for (let k = 0; k < N * N; k++) power[k] = power[k]! / total;
  return { power, variance };
}

/** Frequency of FFT bin k, in cycles per unit. */
const freq = (k: number): number => (k < N / 2 ? k : k - N) / L;
const sinc = (x: number): number => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));

/** Radial frequency below which the fraction q of the energy lies. */
function quantiles(power: Float64Array, qs: number[]): number[] {
  const radius = new Float64Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) radius[j * N + i] = Math.hypot(freq(i), freq(j));
  const order = Uint32Array.from({ length: N * N }, (_, k) => k).sort((a, b) => radius[a]! - radius[b]!);
  const out: number[] = [];
  let acc = 0;
  let next = 0;
  for (const k of order) {
    acc += power[k]!;
    while (next < qs.length && acc >= qs[next]!) {
      out.push(radius[k]!);
      next++;
    }
  }
  while (out.length < qs.length) out.push(Number.NaN);
  return out;
}

/** Energy above the Nyquist frequency of spacing w, and total, after a box mean of width b (0: none). */
function residual(power: Float64Array, w: number, b: number): { above: number; total: number } {
  const nyquist = 0.5 / w;
  let above = 0;
  let total = 0;
  for (let j = 0; j < N; j++) {
    const fy = freq(j);
    const hy = b === 0 ? 1 : sinc(fy * b);
    for (let i = 0; i < N; i++) {
      const fx = freq(i);
      const h = (b === 0 ? 1 : sinc(fx * b)) * hy;
      const e = power[j * N + i]! * h * h;
      total += e;
      if (Math.abs(fx) > nyquist || Math.abs(fy) > nyquist) above += e;
    }
  }
  return { above, total };
}

/** Rms errors of three estimators of the box mean of width w, relative to the rms of that mean. */
function estimatorErrors(power: Float64Array, w: number): { scalar: number; secondOrder: number; fourTap: number } {
  // First pass: the constants that minimise the error of the scaled value and of the scaled four taps.
  let sH = 0;
  let sHH = 0;
  let sHT = 0;
  let sTT = 0;
  const response = (i: number, j: number): [number, number, number] => {
    const fx = freq(i);
    const fy = freq(j);
    return [sinc(fx * w) * sinc(fy * w), 1 - ((Math.PI * Math.PI * w * w) / 6) * (fx * fx + fy * fy), Math.cos((Math.PI * fx * w) / 2) * Math.cos((Math.PI * fy * w) / 2)];
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const [h, , t] = response(i, j);
      const e = power[j * N + i]!;
      sH += e * h;
      sHH += e * h * h;
      sHT += e * h * t;
      sTT += e * t * t;
    }
  }
  const g = sH; // the spectrum sums to 1
  const gt = sHT / sTT;
  let eScalar = 0;
  let eSecond = 0;
  let eTap = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const [h, l, t] = response(i, j);
      const e = power[j * N + i]!;
      eScalar += e * (h - g) ** 2;
      eSecond += e * (h - l) ** 2;
      eTap += e * (h - gt * t) ** 2;
    }
  }
  return { scalar: Math.sqrt(eScalar / sHH), secondOrder: Math.sqrt(eSecond / sHH), fourTap: Math.sqrt(eTap / sHH) };
}

const pct = (x: number): string => (x >= 0.0995 ? `${(100 * x).toFixed(0)}%` : x >= 0.00095 ? `${(100 * x).toFixed(1)}%` : `${(100 * x).toFixed(2)}%`);

const spectra = BASES.map(([name, field]) => ({ name, ...spectrum(field) }));

console.log('### Where the energy of one octave sits\n');
console.log('| Basis | rms | 50% below | 90% below | 99% below |');
console.log('|---|---|---|---|---|');
for (const s of spectra) {
  const [q50, q90, q99] = quantiles(s.power, [0.5, 0.9, 0.99]);
  console.log(`| ${s.name} | ${Math.sqrt(s.variance).toFixed(3)} | ${q50!.toFixed(2)} | ${q90!.toFixed(2)} | ${q99!.toFixed(2)} |`);
}

console.log('\n### Energy above the Nyquist frequency of a sample spacing w\n');
console.log('| w | Basis | Unfiltered | Box mean, width w | Box mean, width 2w | rms kept by the box mean, width w |');
console.log('|---|---|---|---|---|---|');
for (const w of [0.25, 0.5, 1, 2]) {
  for (const s of spectra) {
    const none = residual(s.power, w, 0);
    const box = residual(s.power, w, w);
    const wide = residual(s.power, w, 2 * w);
    console.log(`| ${w} | ${s.name} | ${pct(none.above)} | ${pct(box.above)} | ${pct(wide.above)} | ${pct(Math.sqrt(box.total))} |`);
  }
}

console.log('\n### Error of cheap estimators of the box mean of width w\n');
console.log('| w | Basis | Value times a constant | Second order (Laplacian) | Four taps times a constant |');
console.log('|---|---|---|---|---|');
for (const w of [0.25, 0.5, 1]) {
  for (const s of spectra.slice(0, 3)) {
    const e = estimatorErrors(s.power, w);
    console.log(`| ${w} | ${s.name} | ${pct(e.scalar)} | ${pct(e.secondOrder)} | ${pct(e.fourTap)} |`);
  }
}

/** For a footprint w in (1, 2): rms of the true box mean, and rms error of (2 - w) times the mean at 1. */
function fadeError(power: Float64Array, w: number): { mean: number; error: number } {
  let mean = 0;
  let error = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const fx = freq(i);
      const fy = freq(j);
      const h = sinc(fx * w) * sinc(fy * w);
      const e = power[j * N + i]!;
      mean += e * h * h;
      error += e * (h - (2 - w) * sinc(fx) * sinc(fy)) ** 2;
    }
  }
  return { mean: Math.sqrt(mean), error: Math.sqrt(error) };
}

console.log('\n### Beyond a footprint of 1: the fade of the filtered lattice noises\n');
console.log('| w | Basis | rms of the true mean | rms error of the fade |');
console.log('|---|---|---|---|');
for (const w of [1.25, 1.5, 2]) {
  for (const s of spectra.slice(0, 2)) {
    const e = fadeError(s.power, w);
    console.log(`| ${w} | ${s.name} | ${pct(e.mean)} | ${pct(e.error)} |`);
  }
}
