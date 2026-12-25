# 0008 — The seed tree: 128-bit node seeds derived by a keyed bijection

Status: Proposed, 2026-12-24

## Context

A world is a tree: universe, galaxy cell, star, planet, region, tile, object. Each node must be reachable from the root with nothing stored and no dependence on the order of exploration, so a node's seed is a function of its parent's seed and its own index ([architecture §5.3](../architecture.md#53-the-seed-tree)).

Two things have to be fixed before anything above a terrain tile is generated, because a world is its seeds and neither can change afterwards: how wide a seed is, and which function derives it. The reading behind this record is in the [substrate chapter, section B](../kb/00-substrate.md).

## Decision

1. **A node's identity is its path; its seed is a 128-bit digest of the path**, four `u32` words (`vec4u` in WGSL, `Word4` in TypeScript).
2. **The derivation is Threefry 4×32 with 20 rounds, keyed by the parent**: child = *T*(key = parent seed, counter = (index low, index high, tag, kind)). For a fixed key Threefry is a bijection of the counter, so **two children of one parent never share a seed**: this is exact, not probable. A child index is 64 bits.
3. **The fourth counter word is the kind, and it keeps descent and draws apart**: 0 derives a child, 1 draws random words at the node. A node's seed is never itself used as a random value. A stream of values at a node is *T*(key = seed, counter = (counter low, counter high, tag, 1)), four random words per call. This is the prefix-free condition of Claessen and Pałka: without it a value drawn at a node can equal a seed further down.
4. **The tag names the stream**: which child family (the planets of a star, as against its comets), or which property (mass, as against colour). Tags are `u32` constants in one registry in the repository. Two generators at the same node use different tags, so they never draw the same numbers by accident. Tags below 2¹⁶ are the library's.
5. **The core's functions keep their `u32` seed.** A leaf takes it from the first word of a draw with its own tag. Nothing built so far changes.
6. **The derivation is frozen once the first release that contains it is published.** Its outputs are pinned by golden vectors in the tests, like the lattice hash's.

## Why 128 bits

For *n* nodes drawn from 2ᵇ seeds the expected number of pairs sharing a seed is *n*²/2ᵇ⁺¹.

| Seed width | Among the 10¹¹ stars of a galaxy | Native form in WGSL | Published test evidence |
|---|---|---|---|
| 32 bits | Not indexable | any hash | No 32-bit state passes BigCrush |
| 64 bits | About 270 pairs of identical stars | Threefry 2×32 | None for the 2×32 form |
| 128 bits | 1.5 × 10⁻¹⁷ pairs | Threefry 4×32 | BigCrush passed from 12 rounds, with keys and counters varied (Salmon et al. 2011) |

A collision is not a crash: two nodes with the same seed are two identical subtrees. It matters when both can be visited, and at 64 bits some can. The wider form is also the one the published evidence covers. Its cost is about 190 integer operations against 60, paid once per node and never per pixel.

## Evidence gathered here

| Check | Result |
|---|---|
| The six known-answer vectors of the authors' reference implementation (13 and 20 rounds) | Reproduced |
| The WGSL implementation against the reference, 12,288 inputs | Bit-exact |
| Avalanche: each of the 256 key and counter bits flipped, 4000 trials each; largest deviation from one half over the 128 output bits | 0.50 at 4 rounds, 0.039 at 8, 0.033 at 12, 0.033 at 20; the noise floor of the measurement is about 0.033 |
| Sequential indices under one key, and sequential keys under one counter, 2²⁰ each: byte chi-square (mean 255, s.d. 22.6) | 257 and 249 |

These are necessary and not sufficient. They show the implementation is the published function and that nothing is visibly wrong with it; the claim of statistical quality rests on the published battery results, which were not rerun here.

## Not adopted

- **Fewer rounds.** Twelve are published as sufficient; twenty are the authors' default. The saving is irrelevant at one derivation per node, and a margin costs nothing.
- **A hash of (parent, index, tag) built from the lattice hash.** It gives no guarantee that siblings differ.
- **SplitMix or Philox.** Both need the high half of a 64-bit or 32×32-bit product, which WGSL does not have.

## What is built

`threefry4x32` in both implementations, with the checks above, and the tree on top of it (`seed/tree`): `seedRoot`, `seedChild`, `seedDraw` and `seedU32`, pinned by golden vectors. The root is Threefry of a user seed of up to 96 bits under a fixed key, the bytes of the library's name and a version, with kind 2. The tag registry is the constant table `SEED_TAGS`; a test keeps the library's tags distinct and below the first user tag. Tested: 200,000 children and draws under one parent, in two families, with no two equal; consecutive siblings differ in 64 of 128 bits on average; a parent changed in one bit changes half the bits of a child.

## Consequences

- A seed is four words wherever a node is named. A generator above a tile takes a `vec4u`, not a `u32`.
- The registry of tags becomes part of correctness, and a change to a tag changes a world.
- Nothing about the choice can be revised after a release without invalidating every world generated with it.
