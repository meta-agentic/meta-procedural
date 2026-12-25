import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hash2, hash3, pcg3d, pcg4d, snorm, unorm } from '../src/index.ts';
import { popcount, rng, u32 } from './util.ts';

const M = 0xffffffffn;

/** pcg3d written with BigInt arithmetic: an independent check of the u32 wrap-around. */
function pcg3dBig(x: number, y: number, z: number): number[] {
  let a = (BigInt(x) * 1664525n + 1013904223n) & M;
  let b = (BigInt(y) * 1664525n + 1013904223n) & M;
  let c = (BigInt(z) * 1664525n + 1013904223n) & M;
  a = (a + b * c) & M;
  b = (b + c * a) & M;
  c = (c + a * b) & M;
  a ^= a >> 16n;
  b ^= b >> 16n;
  c ^= c >> 16n;
  a = (a + b * c) & M;
  b = (b + c * a) & M;
  c = (c + a * b) & M;
  return [Number(a), Number(b), Number(c)];
}

function pcg4dBig(x: number, y: number, z: number, w: number): number[] {
  let a = (BigInt(x) * 1664525n + 1013904223n) & M;
  let b = (BigInt(y) * 1664525n + 1013904223n) & M;
  let c = (BigInt(z) * 1664525n + 1013904223n) & M;
  let d = (BigInt(w) * 1664525n + 1013904223n) & M;
  a = (a + b * d) & M;
  b = (b + c * a) & M;
  c = (c + a * b) & M;
  d = (d + b * c) & M;
  a ^= a >> 16n;
  b ^= b >> 16n;
  c ^= c >> 16n;
  d ^= d >> 16n;
  a = (a + b * d) & M;
  b = (b + c * a) & M;
  c = (c + a * b) & M;
  d = (d + b * c) & M;
  return [Number(a), Number(b), Number(c), Number(d)];
}

test('pcg3d and pcg4d: pinned vectors (a change here changes every noise in the library)', () => {
  assert.deepEqual(pcg3d(0, 0, 0), [2611992518, 2833812075, 1058359340]);
  assert.deepEqual(pcg3d(1, 2, 3), [4204755366, 1223881804, 1500469937]);
  assert.deepEqual(pcg3d(0xffffffff, 0x80000000, 12345), [2925550283, 3323640789, 13656217]);
  assert.deepEqual(pcg4d(0, 0, 0, 0), [251852841, 760645481, 850445371, 3542436074]);
  assert.deepEqual(pcg4d(1, 2, 3, 4), [908250390, 4044648920, 3775961919, 45698095]);
  assert.deepEqual(pcg4d(0xffffffff, 0x80000000, 12345, 0x9e3779b9), [858789994, 3695826204, 4077973850, 194612067]);
});

test('pcg3d and pcg4d agree with a BigInt implementation on random inputs', () => {
  const r = rng(1);
  for (let i = 0; i < 2000; i++) {
    const [x, y, z, w] = [u32(r), u32(r), u32(r), u32(r)];
    assert.deepEqual(pcg3d(x, y, z), pcg3dBig(x, y, z));
    assert.deepEqual(pcg4d(x, y, z, w), pcg4dBig(x, y, z, w));
  }
});

test('hash2 and hash3 fold each index and the seed, and accept negative coordinates as two\'s complement', () => {
  // v ^ (v >>> 16): 0xffffffff -> 0xffff0000, 0xfffffffe -> 0xffff0001, 0xfffffffd -> 0xffff0002; values below 65536 are unchanged.
  assert.deepEqual(hash2(-1, -2, 7), pcg3d(0xffff0000, 0xffff0001, 7));
  assert.deepEqual(hash3(-1, 5, -3, 7), pcg4d(0xffff0000, 5, 0xffff0002, 7));
  assert.deepEqual(hash2(3, 65535, 9), pcg3d(3, 65535, 9));
  assert.deepEqual(hash2(0x12345678, 2, 0xabcdef01), pcg3d(0x1234444c, 2, 0xabcd44cc));
});

test('the lattice hashes carry every bit of every index and of the seed into the 24 bits that are read', () => {
  // pcg3d alone fails this: flipping bit 25 of an input leaves some read bit unchanged in every trial.
  const r = rng(77);
  const samples = 2500;
  const deviation = (f: (v: number[]) => number[], arity: number, bit: number): number => {
    const outs = f(new Array<number>(arity).fill(1)).length;
    const flips = new Float64Array(32 * outs);
    for (let n = 0; n < samples; n++) {
      const v = Array.from({ length: arity }, () => u32(r));
      const a = f(v);
      v[bit >> 5] = (v[bit >> 5]! ^ (1 << (bit & 31))) >>> 0;
      const b = f(v);
      for (let i = 0; i < outs; i++) for (let j = 8; j < 32; j++) flips[i * 32 + j]! += ((a[i]! ^ b[i]!) >>> j) & 1;
    }
    let worst = 0;
    for (let i = 0; i < flips.length; i++) if ((i & 31) >= 8) worst = Math.max(worst, Math.abs(flips[i]! / samples - 0.5));
    return worst;
  };
  assert.ok(deviation((v) => pcg3d(v[0]!, v[1]!, v[2]!), 3, 25) > 0.45, 'the weakness of the bare hash is no longer there to guard against');
  // 2500 samples: standard deviation 0.01; 72 or 96 cells per input bit.
  for (const bit of [0, 7, 15, 16, 24, 25, 31, 32 + 25, 32 + 31, 64 + 25, 64 + 31]) {
    const d = deviation((v) => hash2(v[0]!, v[1]!, v[2]!), 3, bit);
    assert.ok(d < 0.05, `hash2, input bit ${bit}: ${d}`);
  }
  for (const bit of [0, 25, 31, 64 + 25, 96 + 25, 96 + 31]) {
    const d = deviation((v) => hash3(v[0]!, v[1]!, v[2]!, v[3]!), 4, bit);
    assert.ok(d < 0.05, `hash3, input bit ${bit}: ${d}`);
  }
});

test('hash output is uniform over a lattice (chi-square on the top byte)', () => {
  // 256 bins, 65536 samples: chi-square has 255 degrees of freedom, mean 255,
  // standard deviation 22.6. 400 is more than six deviations out.
  for (const component of [0, 1, 2]) {
    const bins = new Array<number>(256).fill(0);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) bins[hash2(i - 128, j - 128, 42)[component]! >>> 24]!++;
    const expected = 65536 / 256;
    const chi = bins.reduce((s, n) => s + ((n - expected) * (n - expected)) / expected, 0);
    assert.ok(chi < 400, `component ${component}: chi-square ${chi}`);
  }
});

test('avalanche: an input bit flips half of the output bits that the library uses', () => {
  // Measured per input bit. Bits 0 to 16 flip half of all 32 output bits. A
  // higher input bit reaches fewer low output bits (bit 31 reaches only the top
  // 17), which is a property of the published hash; the float conversions read
  // the top 24 bits, and the top 16 flip at 0.47 or more for every input bit.
  const r = rng(2);
  for (let bit = 0; bit < 32; bit++) {
    let all = 0;
    let top = 0;
    const n = 1500;
    for (let i = 0; i < n; i++) {
      const v = [u32(r), u32(r), u32(r), u32(r)];
      const base = pcg4d(v[0]!, v[1]!, v[2]!, v[3]!);
      const base3 = pcg3d(v[0]!, v[1]!, v[2]!);
      const k = i % 3;
      v[k] = (v[k]! ^ (1 << bit)) >>> 0;
      const next = pcg4d(v[0]!, v[1]!, v[2]!, v[3]!);
      const next3 = pcg3d(v[0]!, v[1]!, v[2]!);
      for (let c = 0; c < 4; c++) {
        all += popcount(base[c]! ^ next[c]!);
        top += popcount((base[c]! ^ next[c]!) >>> 16);
      }
      for (let c = 0; c < 3; c++) {
        all += popcount(base3[c]! ^ next3[c]!);
        top += popcount((base3[c]! ^ next3[c]!) >>> 16);
      }
    }
    const ratioTop = top / (n * 7 * 16);
    assert.ok(ratioTop > 0.46 && ratioTop < 0.52, `input bit ${bit}: top-half avalanche ${ratioTop}`);
    if (bit <= 16) {
      const ratio = all / (n * 7 * 32);
      assert.ok(ratio > 0.48 && ratio < 0.52, `input bit ${bit}: avalanche ${ratio}`);
    }
  }
});

test('neighbouring lattice points and neighbouring seeds are decorrelated', () => {
  let sx = 0;
  let ss = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) {
    const a = snorm(hash2(i, 3, 9)[0]);
    sx += a * snorm(hash2(i + 1, 3, 9)[0]);
    ss += a * snorm(hash2(i, 3, 10)[0]);
  }
  // Each product has variance 1/9, so the mean has standard deviation 1/(3 sqrt(n)) = 0.0024.
  assert.ok(Math.abs(sx / n) < 0.012, `lattice correlation ${sx / n}`);
  assert.ok(Math.abs(ss / n) < 0.012, `seed correlation ${ss / n}`);
});

test('unorm is in [0, 1) and snorm in [-1, 1), both exactly representable in f32', () => {
  assert.equal(unorm(0), 0);
  assert.equal(unorm(0xffffffff), 1 - 2 ** -24);
  assert.equal(snorm(0), -1);
  assert.equal(snorm(0xffffffff), 1 - 2 ** -23);
  const r = rng(3);
  for (let i = 0; i < 1000; i++) {
    const h = u32(r);
    assert.equal(Math.fround(unorm(h)), unorm(h));
    assert.equal(Math.fround(snorm(h)), snorm(h));
  }
});
