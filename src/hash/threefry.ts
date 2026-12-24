/**
 * Threefry 4x32: a keyed bijection of four 32-bit words (Salmon, Moraes, Dror
 * and Shaw, "Parallel random numbers: as easy as 1, 2, 3", 2011).
 *
 * For a fixed key the map counter -> output is a bijection of 128 bits, so two
 * different counters under one key never give the same output. It uses only
 * 32-bit addition, rotation and exclusive-or, which are exact in WGSL: the
 * shader and this reference agree bit for bit. The paper reports it passing
 * TestU01's BigCrush, with keys and counters varied, from 12 rounds; 20 is the
 * authors' default and the one used here. The known-answer vectors of their
 * reference implementation are in the tests.
 *
 * It is the derivation function of the seed tree (ADR 0008). It is not the
 * lattice hash: at about 190 operations it is for a node, not for a pixel.
 */

const ROTATIONS: readonly (readonly [number, number])[] = [
  [10, 26],
  [11, 21],
  [13, 27],
  [23, 5],
  [6, 20],
  [17, 11],
  [25, 10],
  [18, 20],
];

/** The Threefish key-schedule parity constant, for 32-bit words. */
const PARITY = 0x1bd11bda;

const rotl = (x: number, n: number): number => ((x << n) | (x >>> (32 - n))) >>> 0;

export type Word4 = [number, number, number, number];

/** Threefry 4x32 with the given number of rounds (20 by default). All words are u32. */
export function threefry4x32(key: Readonly<Word4>, counter: Readonly<Word4>, rounds = 20): Word4 {
  const ks = [key[0] >>> 0, key[1] >>> 0, key[2] >>> 0, key[3] >>> 0, (PARITY ^ key[0] ^ key[1] ^ key[2] ^ key[3]) >>> 0];
  let x0 = (counter[0] + ks[0]!) >>> 0;
  let x1 = (counter[1] + ks[1]!) >>> 0;
  let x2 = (counter[2] + ks[2]!) >>> 0;
  let x3 = (counter[3] + ks[3]!) >>> 0;
  for (let r = 0; r < rounds; r++) {
    const [a, b] = ROTATIONS[r % 8]!;
    if (r % 2 === 0) {
      x0 = (x0 + x1) >>> 0;
      x1 = (rotl(x1, a) ^ x0) >>> 0;
      x2 = (x2 + x3) >>> 0;
      x3 = (rotl(x3, b) ^ x2) >>> 0;
    } else {
      x0 = (x0 + x3) >>> 0;
      x3 = (rotl(x3, a) ^ x0) >>> 0;
      x2 = (x2 + x1) >>> 0;
      x1 = (rotl(x1, b) ^ x2) >>> 0;
    }
    if (r % 4 === 3) {
      const s = (r + 1) / 4;
      x0 = (x0 + ks[s % 5]!) >>> 0;
      x1 = (x1 + ks[(s + 1) % 5]!) >>> 0;
      x2 = (x2 + ks[(s + 2) % 5]!) >>> 0;
      x3 = (x3 + ks[(s + 3) % 5]! + s) >>> 0;
    }
  }
  return [x0, x1, x2, x3];
}
