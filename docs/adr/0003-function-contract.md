# 0003 — The function contract: seed, value and derivative, range, continuity, level of detail

Status: Proposed, 2026-12-10

## Context

Procedural functions are composed: a noise feeds a fractal, the fractal feeds a warp, the warp feeds a terrain. Composition only works if every function makes the same promises. Libraries assembled from independent snippets differ in range ([0, 1] here, about ±0.7 there), in whether a seed exists, and in whether derivatives are available, and each composition needs its own correction.

## Decision

Every function in the library follows these rules.

1. **Seed.** A noise takes `seed: u32` as its last positional argument. Functions that need several independent fields derive them as `seed + i` (octave *i* of a fractal, the three potentials of 3D curl noise), which the hash decorrelates.
2. **Value and analytic derivative.** A lattice noise returns `vec3f(value, d/dx, d/dy)` in 2D and `vec4f(value, d/dx, d/dy, d/dz)` in 3D. fBm returns the derivative of the sum. Functions whose derivative is not smooth (ridged, damped, cellular) return the value only.
3. **Range.**

   | Function | Range | How it is guaranteed |
   |---|---|---|
   | value, gradient, simplex | [−1, 1] | scale derived from the geometry: √2 and 2/√3 for gradient noise, 81√6/2 for 2D simplex (closed form), 107.65… for 3D simplex (numerical maximum, rounded down) |
   | fBm, ridged, damped | [−1, 1] | the sum is divided by the total amplitude |
   | cellular `f1`, `f2` | [0, 1] | saturation at the lattice spacing |
   | Gabor | zero mean, unit variance | division by the analytic standard deviation |
   | phasor | unit phasor; magnitude of unit mean square | normalisation by the analytic root mean square |

   A bounded range is a worst case: typical values are smaller, and they shrink as octaves are added. Contrast is the caller's choice.
4. **Continuity.** Lattice noises are C² (quintic fade; simplex kernel (½ − r²)⁴ with r² = ½ equal to the squared height of the simplex in both dimensions). No function has a jump discontinuity.
5. **Octaves are real numbers.** The fractional part of `octaves` is the weight of the last octave, so the octave count can follow the level of detail without popping.
6. **Level of detail.** `lodOctaves(footprint, lacunarity, max)` returns the number of octaves a sample of the given width can resolve: an octave of frequency *f* is kept while *f* · footprint ≤ ½. This is the filtering contract of version 0: clamp the spectrum to what the sample can represent.
7. **Cellular search.** One feature point per cell with full jitter, searched over the 3×3 (3×3×3) block. A point outside the block is at least 1 away, so min(F, 1) computed from the block equals min(F, 1) computed from all points. The library returns the saturated distances. The unsaturated search, which is the common practice, returns a wrong F1 about once in two million samples and jumps on cell edges in about one edge sample in four thousand; both were measured before this rule was adopted.

## Consequences

- Any basis can be passed to any fractal or curl; in WGSL, where functions are not values, the build instantiates each fractal and curl once per basis (ADR 0004).
- Clamping octaves removes aliasing from frequencies above the Nyquist limit but leaves the last octave unfiltered. Analytic band-limiting is future work and will be an addition, not a change of this contract.
- Cellular distances above 1 are not available. With one point per unit cell they are rare and carry little visual information; a caller who needs sparser points scales the input.
- F2 saturates more often than F1. F2 − F1, the usual cell-edge function, is unaffected at edges, where both are equal.
