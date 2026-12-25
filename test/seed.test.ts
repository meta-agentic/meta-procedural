import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as mp from '../src/index.ts';
import type { Word4 } from '../src/index.ts';
import { rng } from './util.ts';

const U = mp.SEED_TAG_USER;

test('seed tree: golden vectors (a world is its seeds: these never change)', () => {
  const root = mp.seedRoot(0);
  assert.deepEqual(root, [0x0c87d9fb, 0x70f3b3c5, 0xa77c2520, 0x8137e963]);
  assert.deepEqual(mp.seedRoot(1, 2, 3), [0x22f2ea6a, 0x41d4d995, 0x6d13ebb7, 0xa2237e2e]);
  const child = mp.seedChild(root, U, 5);
  assert.deepEqual(child, [0xbf9b2732, 0xe2d07a3a, 0xc4fe6e0d, 0x42f36c20]);
  assert.deepEqual(mp.seedChild(root, U, 5, 1), [0x7da0c6a0, 0x76a1b7cb, 0xaf6505cd, 0xb783c11f]);
  assert.deepEqual(mp.seedDraw(child, 7, 0), [0xd6a2ee18, 0x5ead2cd0, 0x5305131d, 0x4359c94e]);
  assert.deepEqual(mp.seedDraw(child, 7, 1, 2), [0xfa66729f, 0x09099be4, 0x0e92d478, 0xe83fcec2]);
  assert.equal(mp.seedU32(child), 0x7d9042ec);
  let p = root;
  for (let d = 0; d < 6; d++) p = mp.seedChild(p, U + d, d * 1000003);
  assert.deepEqual(p, [0xc870affa, 0xfa773411, 0xd8c47eca, 0x2cf271d2]);
});

test('seed tree: the root key spells the library name', () => {
  const bytes = [...new TextEncoder().encode('meta-procedural'), 1];
  const words = [0, 1, 2, 3].map((w) => (bytes[4 * w]! | (bytes[4 * w + 1]! << 8) | (bytes[4 * w + 2]! << 16) | (bytes[4 * w + 3]! << 24)) >>> 0);
  // The root of user seed (0, 0, 0) is Threefry of that key and the counter (0, 0, 0, 2).
  assert.deepEqual(mp.seedRoot(0), mp.threefry4x32(words as Word4, [0, 0, 0, 2]));
});

test('seed tree: siblings, families and draws under one parent never coincide', () => {
  const parent = mp.seedRoot(42);
  const seen = new Set<string>();
  let n = 0;
  const add = (s: Word4): void => {
    seen.add(s.join(','));
    n++;
  };
  for (let i = 0; i < 60000; i++) add(mp.seedChild(parent, U, i));
  for (let i = 0; i < 60000; i++) add(mp.seedChild(parent, U + 1, i));
  for (let i = 0; i < 20000; i++) add(mp.seedChild(parent, U, i, 1));
  for (let i = 0; i < 60000; i++) add(mp.seedDraw(parent, U, i));
  assert.equal(seen.size, n);
});

test('seed tree: a node is the same however it is reached, and unrelated to its neighbours', () => {
  const root = mp.seedRoot(7, 9);
  const star = mp.seedChild(mp.seedChild(root, U, 12), U + 1, 345);
  // Generating other branches first changes nothing.
  for (let i = 0; i < 100; i++) mp.seedChild(mp.seedChild(root, U, i), U + 1, i);
  assert.deepEqual(mp.seedChild(mp.seedChild(root, U, 12), U + 1, 345), star);
  // Consecutive siblings differ in about half of their 128 bits.
  const parent = mp.seedChild(root, U, 12);
  let bits = 0;
  const count = 4000;
  for (let i = 0; i < count; i++) {
    const a = mp.seedChild(parent, U + 1, i);
    const b = mp.seedChild(parent, U + 1, i + 1);
    for (let w = 0; w < 4; w++) {
      let d = (a[w]! ^ b[w]!) >>> 0;
      while (d) {
        bits += d & 1;
        d >>>= 1;
      }
    }
  }
  const mean = bits / count;
  // 128 fair bits: mean 64, standard deviation of the mean 5.66 / sqrt(4000) = 0.09.
  assert.ok(Math.abs(mean - 64) < 0.5, `${mean} bits differ on average`);
});

test('seed tree: a parent changed in one bit gives children that differ in half their bits', () => {
  const r = rng(4);
  let bits = 0;
  const count = 3000;
  for (let i = 0; i < count; i++) {
    const parent: Word4 = [(r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0, (r() * 2 ** 32) >>> 0];
    const other = parent.slice() as Word4;
    const bit = Math.floor(r() * 128);
    other[bit >> 5] = (other[bit >> 5]! ^ (1 << (bit & 31))) >>> 0;
    const a = mp.seedChild(parent, U, 3);
    const b = mp.seedChild(other, U, 3);
    for (let w = 0; w < 4; w++) {
      let d = (a[w]! ^ b[w]!) >>> 0;
      while (d) {
        bits += d & 1;
        d >>>= 1;
      }
    }
  }
  assert.ok(Math.abs(bits / count - 64) < 0.6, `${bits / count}`);
});

test('seed tree: the library tags are distinct and below the first user tag', () => {
  const values = Object.values(mp.SEED_TAGS);
  assert.equal(new Set(values).size, values.length);
  for (const v of values) assert.ok(Number.isInteger(v) && v > 0 && v < mp.SEED_TAG_USER);
  assert.equal(mp.SEED_TAGS.SEED_TAG_CORE, mp.SEED_TAG_CORE);
  // A leaf's 32-bit seed depends on the tag and on the counter.
  const node = mp.seedRoot(1);
  assert.notEqual(mp.seedU32(node), mp.seedU32(node, mp.SEED_TAG_CORE, 1));
  assert.notEqual(mp.seedU32(node), mp.seedU32(node, U));
  assert.equal(mp.seedU32(node), mp.seedDraw(node, mp.SEED_TAG_CORE, 0)[0]);
});
