# 0002 — Determinism: integer hashing, no trigonometric built-ins, three tiers of agreement

Status: Proposed, 2026-12-10

## Context

A procedural world is defined by its functions: the same seed must give the same terrain on every machine, or a saved game, a multiplayer session or a CPU-side collision query disagrees with what is drawn.

Two common practices break this.

- **Floating-point hashes** such as `fract(sin(x) * 43758.5453)` depend on the last bits of `sin` at large arguments, which differ between GPUs and drivers.
- **Built-in transcendental functions.** The WGSL specification bounds the absolute error of `sin` and `cos` only by 2⁻¹¹ for arguments in [−π, π], and `pow`, `exp` and `log` by a few ULP of an inherited definition. A gradient direction computed with `cos` may differ in the fourth decimal between two conforming implementations.

By contrast, 32-bit integer arithmetic is exact everywhere, and `+`, `−`, `×` are correctly rounded in practice, `sqrt` and division to within a few ULP.

## Decision

1. **All randomness comes from integer hashes.** The library uses `pcg3d` and `pcg4d` (Jarzynski and Olano 2020), which the paper recommends as the default multi-dimensional hashes. Lattice coordinates and the seed are hashed as integers; floats are derived from the top 24 bits, which `f32` represents exactly.
2. **Lattice noise uses no transcendental built-in.** Value, gradient, simplex and cellular noise and everything built on them use `+ − × floor min max sqrt` only. Unit vectors come from `mp_cossin_turn`: the angle is folded exactly into the first octant and two fixed Taylor polynomials are evaluated there. A test rejects any WGSL module that calls `sin`, `cos`, `tan`, `pow` or their relatives.
3. **Agreement is specified in three tiers**, and the conformance run enforces each:

   | Tier | Functions | Agreement between implementations |
   |---|---|---|
   | Exact | hashes and their float conversions | bit for bit |
   | Rounding | lattice noise, cellular noise, fractals, curl | a few ULP of `f32` per operation; observed below 4 × 10⁻⁴ relative, below 3 × 10⁻⁶ outside simplex noise |
   | Built-in | Gabor and phasor noise (`exp`), `mp_lod_octaves` (`log`), Perlin's `mp_bias`, `mp_gain` and `mp_gamma_correct` (`pow`, `log`) | bounded by the implementation's `exp`, `log` and `pow`; observed below 2 × 10⁻⁴. `pow(0, y)` was observed at 3 × 10⁻⁴ instead of 0, so those three select their zero; `mp_bias_rational` and `mp_gain_rational` are the same shapes in the rounding tier |

4. **Functions are continuous**, so a rounding difference in the input moves the output by a proportional amount instead of selecting another branch. Where an algorithm has a natural discontinuity (a truncated kernel, a bounded search) the library removes it: the Gabor envelope is shifted to reach zero at its radius, and cellular distances are saturated at the search bound.

## Consequences

- Discrete decisions taken from a noise (a threshold, a cell id at a Voronoi edge) can still differ between machines within the rounding tier. Logic that must agree exactly, such as gameplay, should be computed once, on the CPU with the reference, or from the integer hashes directly.
- The polynomial unit circle is accurate to about 10⁻⁷, not to the last bit. That is far below what a gradient direction needs.
- The hashes pass an avalanche test for input bits 0 to 16; higher input bits reach only the upper half of the output. The library reads the upper bits. The property is tested and documented instead of hidden.
- A later change of hash would change every output. The hash is therefore part of the public contract, pinned by test vectors.

## Note on simplex noise

The patent on simplex noise for texture synthesis (US 6,867,776) is understood to have expired in January 2022. This is recorded from memory of public sources, not from legal advice; verify it before relying on it commercially.
