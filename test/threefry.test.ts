import { test } from 'node:test';
import assert from 'node:assert/strict';
import { threefry4x32 } from '../src/index.ts';
import type { Word4 } from '../src/index.ts';
import { rng } from './util.ts';

const F = 0xffffffff;
// Counter, key, expected: the known-answer vectors of the authors' reference implementation (Random123, tests/kat_vectors).
const PI_COUNTER: Word4 = [0x243f6a88, 0x85a308d3, 0x13198a2e, 0x03707344];
const PI_KEY: Word4 = [0xa4093822, 0x299f31d0, 0x082efa98, 0xec4e6c89];
const VECTORS: [number, Word4, Word4, Word4][] = [
  [13, [0, 0, 0, 0], [0, 0, 0, 0], [0x531c7e4f, 0x39491ee5, 0x2c855a92, 0x3d6abf9a]],
  [13, [F, F, F, F], [F, F, F, F], [0xc4189358, 0x1c9cc83a, 0xd5881c67, 0x6a0a89e0]],
  [13, PI_COUNTER, PI_KEY, [0x4aa71d8f, 0x734738c2, 0x431fc6a8, 0xae6debf1]],
  [20, [0, 0, 0, 0], [0, 0, 0, 0], [0x9c6ca96a, 0xe17eae66, 0xfc10ecd4, 0x5256a7d8]],
  [20, [F, F, F, F], [F, F, F, F], [0x2a881696, 0x57012287, 0xf6c7446e, 0xa16a6732]],
  [20, PI_COUNTER, PI_KEY, [0x59cd1dbb, 0xb8879579, 0x86b5d00c, 0xac8b6d84]],
];

test('threefry4x32 reproduces the published known-answer vectors', () => {
  for (const [rounds, counter, key, want] of VECTORS) assert.deepEqual(threefry4x32(key, counter, rounds), want, `${rounds} rounds`);
  assert.deepEqual(threefry4x32(PI_KEY, PI_COUNTER), VECTORS[5]![3]);
});

test('threefry4x32 is a bijection of the counter for a fixed key: no two of many counters collide', () => {
  const r = rng(1);
  const key: Word4 = [(r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0];
  const seen = new Set<string>();
  for (let i = 0; i < 200000; i++) seen.add(threefry4x32(key, [i, 0, 7, 0]).join(','));
  assert.equal(seen.size, 200000);
});

test('threefry4x32: one flipped bit of the key or of the counter flips each output bit about half the time', () => {
  const r = rng(9);
  const word = (): number => (r() * 2 ** 32) >>> 0;
  const samples = 3000;
  let worst = 0;
  for (const bit of [0, 1, 17, 31, 32, 63, 64, 95, 96, 127]) {
    for (const flipKey of [true, false]) {
      const flips = new Float64Array(128);
      for (let n = 0; n < samples; n++) {
        const key: Word4 = [word(), word(), word(), word()];
        const counter: Word4 = [word(), word(), word(), word()];
        const a = threefry4x32(key, counter);
        const k2 = key.slice() as Word4;
        const c2 = counter.slice() as Word4;
        const target = flipKey ? k2 : c2;
        target[bit >> 5] = (target[bit >> 5]! ^ (1 << (bit & 31))) >>> 0;
        const b = threefry4x32(k2, c2);
        for (let w = 0; w < 4; w++) {
          const d = a[w]! ^ b[w]!;
          for (let j = 0; j < 32; j++) flips[w * 32 + j]! += (d >>> j) & 1;
        }
      }
      for (const f of flips) worst = Math.max(worst, Math.abs(f / samples - 0.5));
    }
  }
  // 3000 samples give a standard deviation of 0.009; 2560 cells are examined.
  assert.ok(worst < 0.045, `largest deviation from one half: ${worst}`);
});
