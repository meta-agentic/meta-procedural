/** Deterministic test helpers. */

/** mulberry32: a small seeded generator, so every test run sees the same samples. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A uniform real in [lo, hi). */
export const uniform = (r: () => number, lo: number, hi: number): number => lo + (hi - lo) * r();

/** A uniform u32. */
export const u32 = (r: () => number): number => Math.floor(r() * 4294967296) >>> 0;

export function popcount(x: number): number {
  let v = x >>> 0;
  let n = 0;
  while (v !== 0) {
    v &= v - 1;
    n++;
  }
  return n;
}
