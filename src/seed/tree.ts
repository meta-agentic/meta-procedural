/**
 * The seed tree (ADR 0008): every node of a world has a 128-bit seed derived
 * from its parent's seed, its index among its siblings and a tag.
 *
 * All three operations are one call of Threefry 4x32 keyed by a seed, with a
 * counter of (low word, high word, tag, kind). For a fixed key Threefry is a
 * bijection of the counter, so under one parent:
 *
 * - two children with different (tag, index) never share a seed;
 * - a child's seed never equals a value drawn at the parent, because the kind
 *   word differs.
 *
 * A node's seed is never used as a random value itself: draw from it.
 */
import { threefry4x32 } from '../hash/threefry.ts';
import type { Word4 } from '../hash/threefry.ts';

/** The kind word of the counter. */
const KIND_CHILD = 0;
const KIND_DRAW = 1;
const KIND_ROOT = 2;

/** The key under which a user's seed becomes a root: the bytes of "meta-procedural" and a version, as four words. */
const ROOT_KEY: Word4 = [0x6174656d, 0x6f72702d, 0x75646563, 0x016c6172];

/**
 * Tags name a stream at a node: which family of children, or which property.
 * Two generators at one node must use different tags. Tags below SEED_TAG_USER
 * are the library's and are listed here; an application numbers its own from
 * SEED_TAG_USER up.
 */
export const SEED_TAG_USER = 0x10000;
/** The 32-bit seed a node hands to a core function (a noise, a fractal). */
export const SEED_TAG_CORE = 1;

/** The library's tags, for the test that keeps them distinct. */
export const SEED_TAGS: Readonly<Record<string, number>> = { SEED_TAG_CORE };

/** The root of a world from up to 96 bits of user seed. */
export function seedRoot(a: number, b = 0, c = 0): Word4 {
  return threefry4x32(ROOT_KEY, [a >>> 0, b >>> 0, c >>> 0, KIND_ROOT]);
}

/** The seed of the child with the given 64-bit index (two words) in the family named by `tag`. */
export function seedChild(parent: Readonly<Word4>, tag: number, indexLow: number, indexHigh = 0): Word4 {
  return threefry4x32(parent, [indexLow >>> 0, indexHigh >>> 0, tag >>> 0, KIND_CHILD]);
}

/** Four random words at a node, from the stream named by `tag`, at a 64-bit position in it. */
export function seedDraw(seed: Readonly<Word4>, tag: number, counterLow = 0, counterHigh = 0): Word4 {
  return threefry4x32(seed, [counterLow >>> 0, counterHigh >>> 0, tag >>> 0, KIND_DRAW]);
}

/** A 32-bit seed for a core function: the first word of a draw. SEED_TAG_CORE by default; `counter` separates several at one node. */
export function seedU32(seed: Readonly<Word4>, tag: number = SEED_TAG_CORE, counter = 0): number {
  return seedDraw(seed, tag, counter)[0];
}
