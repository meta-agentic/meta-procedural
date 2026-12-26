# 0007 — Split coordinates

Status: Proposed, 2026-12-24

## Context

The core evaluates `f32` coordinates. An `f32` has a 24-bit significand: at 65,536 lattice cells from the origin a coordinate resolves 1/128 of a cell and lattice noise visibly steps; at an Earth radius in metres it resolves half a metre ([architecture §5.1](../architecture.md#51-split-coordinates)). WGSL has no 64-bit float.

The usual substitute, a number carried as two floats whose sum is the value, is not available either. Its building blocks are exact only if every operation is rounded to nearest and evaluated as written, and the WGSL specification allows an implementation to reassociate and to fuse operations, and leaves the rounding direction open ([substrate chapter, section D](../kb/00-substrate.md)). Integer arithmetic in WGSL is exact.

## Decision

1. **A lattice position is a pair**, a cell and a fraction per axis: the cell an `i32`, the fraction an `f32`. Its value is cell + fraction.
2. **The fraction lies in the closed interval [0, 1].** A pair is normalised with `floor`: *c* = floor(*f*), cell += *c*, *f* −= *c*. `fract` is not used: it may return 1, and so may *f* − floor(*f*) for a tiny negative *f*. Instead of forbidding the value 1, every split function is required to be continuous there: its result at (cell, 1) equals its result at (cell + 1, 0), and a test checks it.
3. **Every lattice function gains a split form** taking (cell, fraction, seed). The plain forms stay. For |*x*| < 2²⁴ the two agree: plain(*x*) = split(floor *x*, *x* − floor *x*).
4. **Fractals over split coordinates have lacunarity 2.** Octave *j* needs 2ʲ *x*, which is exact in this representation and in no other: cell ← (cell ≪ *j*) + floor(2ʲ *f*), fraction ← 2ʲ *f* − floor(2ʲ *f*), and a multiplication of a float by a power of two is exact. The plain fractals keep a free lacunarity.
5. **A difference of two positions is formed in the integers first**: (cell_a − cell_b) + (*f*_a − *f*_b). The integer part is exact, and the result is a small float. No arithmetic on pairs of floats is used anywhere in the library.
6. **The lattice hash must mix every bit of a cell index into the bits that are read.** Measured on the hash as first built: flipping bit 25 of one input of `pcg3d` or `pcg4d` leaves at least one of the 24 output bits the library reads unchanged in every trial. That is harmless near the origin, where the high bits are constant, and not for a cell index or a seed that uses all 32 bits. The lattice hashes now replace each index and the seed by *v* ⊕ (*v* ≫ 16) before hashing, a bijection that leaves values below 65,536 alone; with it the largest deviation from the ideal flip rate, over every input bit and every read output bit, is 0.026 in 2D, 0.027 in 3D and 0.024 in 4D, the noise floor of the measurement. A test fails if the property is lost.
7. **The index wraps at 2³² cells**, so every split function is periodic with that period, and octave *j* of a fractal repeats every 2³²⁻ʲ base cells. This is stated in each function's contract. A second index word is the cure when a use needs it; none does yet, and it is not built.

## What is built

The hash of rule 6, and the split forms of value and gradient noise in 2D and 3D with their fBm (`noise/split`, `fractal-split/<basis>`). Tested: equal to the plain forms for coordinates up to a million, bit for bit; continuous at a fraction of 1 at any cell, across the wrap of the index included; the same variance and a correct analytic gradient at cells around two billion; the scaling of rule 4 exact against integer arithmetic. The shader agrees with the reference at cells around a billion within 3 × 10⁻⁶.

Not built: split simplex noise. The simplex lattice of `simplex2d` and `simplex3d` is skewed by an irrational factor, which no integer cell can carry exactly. The lattices of the periodic simplex forms are sheared by one half and by integers, which split coordinates do carry exactly; split simplex noise will therefore equal `simplex2dPeriodic` and `simplex3dPeriodic` with no period, not `simplex2d` and `simplex3d`. Also not built: split forms of cellular noise and of the filtered noises.

## Consequences

- Lattice noise keeps its full 24 bits of fraction at any distance from the origin, with an exact cell index over 2³² cells per axis.
- Two forms of every lattice function to maintain, and a conformance case for each.
- A split fractal cannot have a lacunarity other than 2.
- The repair of the hash changes the value of every lattice noise at negative coordinates and for seeds of 65,536 or more; values at non-negative coordinates below 65,536 with smaller seeds are as before. It was made before the first release for that reason.
