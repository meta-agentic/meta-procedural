# 00 · Substrate: hashing, seed trees, coordinates

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

The layer everything else stands on: a source of randomness that is a pure function of where you are, a way to name every object in an unbounded world, and coordinates that stay exact at any distance from the origin. It produces no pictures. Its failures are the ones that cannot be patched later, because every generated world depends on its exact output.

## Where the book left it

Lattice noise hashes its integer coordinates through a 256-entry permutation table, so the noise repeats every 256 cells and the table is shared state. A world has no seed as such: variation comes from offsetting the domain. Coordinates are floats, double precision where a planet demands it, on a CPU. None of that survives the move to a shader: a GPU has no cheap table, no 64-bit float, and thousands of invocations that must agree without sharing anything.

## State of the art

### A · Integer hashing

A shader hash is a function $H : \mathbb{Z}_{2^{32}}^n \to \mathbb{Z}_{2^{32}}^m$ built from multiplications, xor-shifts and additions, all exact in 32-bit integer arithmetic and therefore identical on every conforming GPU. Float hashes of the form `fract(sin(x) * 43758.5453)` depend on how a driver evaluates `sin` and are not. Jarzynski and Olano measured a set of candidates for speed and statistical quality (the TestU01 batteries) and recommended the PCG-derived family for multi-dimensional input. Its three-dimensional member is

$$\mathbf{v} \leftarrow \mathbf{v} \cdot 1664525 + 1013904223; \qquad v_x \mathrel{+}= v_y v_z,\quad v_y \mathrel{+}= v_z v_x,\quad v_z \mathrel{+}= v_x v_y; \qquad \mathbf{v} \leftarrow \mathbf{v} \oplus (\mathbf{v} \gg 16)$$

followed by the three cross-additions once more: a linear congruential step, a mixing step that couples the components, and an output permutation.

The quality criterion is **avalanche**: flipping one input bit should flip each output bit with probability one half. A float in $[0,1)$ is then taken from the **high** bits, $u = (h \gg 8) \cdot 2^{-24}$, which is exact in single precision.

### B · Counter-based and splittable generators

Two results from parallel computing are the theory under a procedural world.

- **Counter-based generators** (Salmon et al. 2011): the $n$-th random number is $f_k(n)$, a keyed bijection applied to a counter. There is no state to advance, so any element is reachable in constant time and independent streams come from independent keys. A lattice hash is this construction with the lattice coordinate as the counter and the seed as the key.
- **Splittable generators** (Claessen and Pałka 2013; Steele, Lea and Flood 2014): a generator can be split into two that are statistically independent, so a computation shaped like a tree can give each branch its own stream with no coordination. Addressing a generator by the path from the root is the hashing form of the same idea.

Together they give the **seed tree**: $s_{\text{child}} = H(s_{\text{parent}},\ \text{index},\ \text{tag})$. A node is reachable from the root in as many hashes as its depth, independently of what else was generated and in what order.

The width of the seed bounds how many distinct subtrees exist. For $n$ nodes drawn from $2^b$ seeds the expected number of colliding pairs is $n^2 / 2^{b+1}$:

| Seed width | Nodes for an even chance of one collision | Enough for |
|---|---|---|
| 32 bits | about 77,000 | The tiles of one terrain |
| 64 bits | about $5 \times 10^{9}$ | A galaxy, nearly: among $10^{11}$ stars about 270 pairs share a seed |
| 96 bits | about $3 \times 10^{14}$ | Every node of any world that will ever be visited |

A collision is not a crash: two nodes with the same seed are two identical subtrees. It matters when both can be seen.

### C · Coordinates and precision

A binary float with a $p$-bit significand has spacing $2^{\lfloor \log_2 |x| \rfloor - (p-1)}$ near $x$; $p = 24$ in single precision, 53 in double. WGSL offers `f32` (and optionally `f16`); there is no `f64` in a shader.

| Position, in metres from the origin | `f32` spacing | `f64` spacing |
|---|---|---|
| $10^{4}$ (a terrain tile) | 1 mm | 2 pm |
| $6.4 \times 10^{6}$ (the Earth's radius) | 0.5 m | 1 nm |
| $1.5 \times 10^{11}$ (one astronomical unit) | 16 km | 30 µm |
| $10^{21}$ (a galaxy) | $7 \times 10^{13}$ m | 131 km |

Three techniques, used together:

- **Relative-to-eye rendering** (the "floating origin"): subtract the camera position in high precision on the CPU and send the GPU only small differences. Standard in virtual globes.
- **Split coordinates**: carry $\mathbf{x} = \mathbf{i} + \mathbf{f}$, an integer cell and a fraction in $[0,1)$. Lattice noise needs exactly these two things, the cell to hash and the fraction to interpolate, so nothing is lost and the lattice index is exact over $2^{32}$ cells. Scaling by a power of two is a shift on $\mathbf{i}$ and a `fract` on $\mathbf{f}$, which is why split-coordinate fractals want lacunarity 2.
- **Nested frames**: no fixed-width number spans a universe, so a position is a path of frames, each with its own origin and unit.

### D · Precedents

- *Elite* (Braben and Bell, 1984): eight galaxies of 256 systems generated from a 48-bit seed by a fixed recurrence, because the machine had no room to store them. The seed tree in its first shipped form (○).
- *Minecraft*: a 64-bit world seed, and the "Far Lands", terrain that broke down about 12.5 million blocks from the origin because the noise coordinates left the range the implementation handled. A shipped example of section C (○).
- *No Man's Sky* (2016): a galaxy of full-sized planets evaluated on demand from a seed hierarchy ([planet](08-planet.md), ○).

## In the library

| Piece | Where | State |
|---|---|---|
| `pcg3d`, `pcg4d`; `hash2`, `hash3` taking a `u32` seed | `src/hash/pcg.ts`, `wgsl/hash/pcg.wgsl` | Built; bit-exact between shader and reference, with golden vectors |
| Conversion to $[0,1)$ and $[-1,1)$ from the top 24 bits | same | Built |
| Unit vectors without trigonometric built-ins (octant folding and a polynomial) | `src/hash/unit.ts`, `wgsl/hash/unit.wgsl` | Built; exact on the axes |
| Split-coordinate forms of the lattice functions | | Proposed ([architecture §5.1](../architecture.md#51-split-coordinates)) |
| Seed derivation with tags; node identity wider than 32 bits | | Proposed ([architecture §5.3](../architecture.md#53-the-seed-tree)) |
| Frames and units | | Proposed ([architecture §5.2](../architecture.md#52-nested-frames)) |

The decisions in force are in [ADR 0002](../adr/0002-determinism.md).

**A measured property of the hash, found while testing it.** For `pcg3d`, input bits 0 to 16 avalanche to one half across the whole output word. Higher input bits reach mainly the upper output bits: flipping bit 31 flips an output bit with probability 0.26 overall, and at least 0.47 within the top 16 bits. The library reads the top 24 bits, where the hash is good. This matters more once split coordinates feed full-range `i32` cell indices to it.

## Open problems

- **Identity width.** 32, 64 or 96 bits per node seed, and whether the core's functions keep a `u32` seed with the wider seed folded at the leaf. To be decided before anything above layer 3 is generated, because it cannot change afterwards.
- **Hash quality over the full input range.** The property above is acceptable for coordinates near the origin and unexamined for cell indices that use all 32 bits. Either a stronger finaliser for split coordinates or a measurement showing the top bits suffice.
- **A registry of tags**, so that two generators at the same node never draw the same stream by accident.
- **Wrap-around.** An `i32` cell index wraps at $2^{32}$ cells, which makes every lattice function periodic with that period: harmless at one metre per cell on a planet (about a hundred circumferences). Octaves make it sharper: octave $j$ shifts the index left by $j$ bits, so its detail repeats every $2^{32-j}$ base cells, and thirty octaves of zoom leave the finest one repeating every four. The cure is to hash the discarded high bits as well, at the cost of a wider input.
- **Time** as a split coordinate, with the same questions.

## References

| Year | Work | Contribution | V |
|---|---|---|---|
| 2020 | Jarzynski, Olano. Hash Functions for GPU Rendering. *JCGT* 9(3) | Measured quality and speed of shader hashes; `pcg3d`, `pcg4d`. Read in full | ✓ |
| 2014 | O'Neill. PCG: A Family of Simple Fast Space-Efficient Statistically Good Algorithms for Random Number Generation. Harvey Mudd College, HMC-CS-2014-0905 | The construction the shader hashes derive from | ○ |
| 2011 | Salmon, Moraes, Dror, Shaw. Parallel Random Numbers: As Easy as 1, 2, 3. SC '11 | Counter-based generators (Philox, Threefry): random access by construction | ○ |
| 2013 | Claessen, Pałka. Splittable Pseudorandom Number Generators using Cryptographic Hashing. Haskell Symposium | A tree of generators addressed by path | ○ |
| 2014 | Steele, Lea, Flood. Fast Splittable Pseudorandom Number Generators. OOPSLA | SplitMix | ○ |
| 2007 | L'Ecuyer, Simard. TestU01: A C Library for Empirical Testing of Random Number Generators. *ACM TOMS* 33(4) | The statistical batteries hashes are judged by | ○ |
| 2005 | Thorne. Using a Floating Origin to Improve Fidelity and Performance of Large, Distributed Virtual Worlds. Cyberworlds | Move the world, not the viewer | ○ |
| 2011 | Cozzi, Ring. *3D Engine Design for Virtual Globes*. CRC Press | Relative-to-eye rendering, depth precision, ellipsoid mathematics | ○ |
| 2017 | Eiserloh. Noise-Based RNG. GDC Math for Game Programmers | The practitioner's case for hashing over stateful generators | ○ |
| | W3C. *WebGPU Shading Language*, the sections on integer arithmetic and floating-point accuracy | What is exact in a shader and what is only bounded | ○ |
