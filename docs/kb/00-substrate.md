# 00 · Substrate: hashing, seed trees, coordinates

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). State of this chapter after the verified pass of December 2026: of 36 reference rows, 34 are `✓` and 2 are `○` (a test battery distributed as software, and one book). Five sources were read in full (the shader-hash paper, the counter-based generator paper, the SplitMix paper, the path-hashing paper, and the floating-point and integer sections of the WGSL specification); five more were read in the parts named on their rows. Every other `✓` confirms the record only, and its summary comes from the abstract or from a paper that cites it. The three precedents of section E are still recalled. Statements marked *derived here* are consequences drawn in this chapter from what was read, not claims of the sources.

## Scope

The layer everything else stands on: a source of randomness that is a pure function of where you are, a way to name every object in an unbounded world, and coordinates that stay exact at any distance from the origin. It produces no pictures. Its failures are the ones that cannot be patched later, because every generated world depends on its exact output.

## Where the book left it

Lattice noise hashes its integer coordinates through a 256-entry permutation table, so the noise repeats every 256 cells and the table is shared state. A world has no seed as such: variation comes from offsetting the domain. Coordinates are floats, double precision where a planet demands it, on a CPU. None of that survives the move to a shader: a GPU has no cheap table, no 64-bit float, and thousands of invocations that must agree without sharing anything.

## State of the art

### A · Integer hashing

A shader hash is a function $H : \mathbb{Z}_{2^{32}}^n \to \mathbb{Z}_{2^{32}}^m$ built from multiplications, xor-shifts and additions. WGSL defines overflow on `u32` and `i32` as reduction modulo $2^{32}$ (section D), so such a function is exact and identical on every conforming GPU. Float hashes of the form `fract(sin(x) * 43758.5453)` are not: WGSL bounds the absolute error of `sin` by $2^{-11}$ on $[-\pi, \pi]$ and leaves it undefined outside, so after the multiplication the error is about 21 and the fractional part is unspecified (*derived here* from the specification's accuracy table).

Jarzynski and Olano measured a set of candidates for speed on a GPU and for quality, counted as the number of the 160 tests of the TestU01 BigCrush battery that fail when the hash is fed the counter 0, 1, 2, … . They report that combining coordinates linearly, $H(ax + by + cz + d)$, destroys the quality of every hash tested, that nesting, $H(x + H(y + H(z)))$, keeps it at a cost linear in the dimension, and they recommend the PCG-derived family for multi-dimensional input. Its three-dimensional member is

$$\mathbf{v} \leftarrow \mathbf{v} \cdot 1664525 + 1013904223; \qquad v_x \mathrel{+}= v_y v_z,\quad v_y \mathrel{+}= v_z v_x,\quad v_z \mathrel{+}= v_x v_y; \qquad \mathbf{v} \leftarrow \mathbf{v} \oplus (\mathbf{v} \gg 16)$$

followed by the three cross-additions once more: a linear congruential step, a mixing step that couples the components, and an output permutation. The four-dimensional member uses the cross-additions $v_x \mathrel{+}= v_y v_w,\ v_y \mathrel{+}= v_z v_x,\ v_z \mathrel{+}= v_x v_y,\ v_w \mathrel{+}= v_y v_z$. The authors describe both as unbalanced generalised Feistel networks, which makes them permutations of their input.

The construction comes from O'Neill's permuted congruential generators: a linear congruential state passed through an output permutation. For 64 bits of state and 32 of output the report recommends `XSH-RR`, $\mathrm{rotr}_{32}\big(((s \oplus (s \gg 18)) \gg 27),\ s \gg 59\big)$. Two of its statements bear on the width of a seed. An ideal generator needs about 36 bits of state to pass BigCrush, so no generator with 32 bits of state and 32 of output can; and for a power-of-two modulus every odd increment gives a distinct full-period sequence, which is how one algorithm provides many streams.

The quality criterion is **avalanche**: flipping one input bit should flip each output bit with probability one half. Salmon et al. test it with a count: for $D$ random inputs let $\Delta_{ij}$ be the number of times output bit $i$ flips when input bit $j$ is flipped; under the criterion the $\Delta_{ij}$ are independent binomial samples with mean $D/2$ and variance $D/4$, which a $\chi^2$ statistic tests. A float in $[0,1)$ is then taken from the **high** bits, $u = (h \gg 8) \cdot 2^{-24}$, which is exact in single precision. The shift is required, not a taste: WGSL converts an integer that is not representable in `f32` to either neighbouring float, the choice unspecified, and that concerns every integer from $2^{24}$ up that has low bits set.

Two finalisers that need only 32-bit operations, for mixing a word that is already a hash (constants seen in their published sources, not tested here):

- MurmurHash3's `fmix32`: $h \mathrel{\oplus}= h \gg 16;\ h \mathrel{\cdot}= \mathtt{0x85ebca6b};\ h \mathrel{\oplus}= h \gg 13;\ h \mathrel{\cdot}= \mathtt{0xc2b2ae35};\ h \mathrel{\oplus}= h \gg 16$.
- From an automated search over the same xor-shift and multiply structure (the hash-prospector project): `lowbias32`, shifts 16, 15, 16 with multipliers `0x7feb352d`, `0x846ca68b`; and the three-round `triple32`, shifts 17, 11, 15, 14 with multipliers `0xed5ad4bb`, `0xac4c1b51`, `0x31848bab`, which its author reports as reaching the avalanche bias of a random permutation. Both map 0 to 0.

### B · Counter-based and splittable generators

Two results from parallel computing are the theory under a procedural world.

**Counter-based generators** (Salmon et al. 2011). A conventional generator advances a state, $s_{n+1} = f(s_n)$, and outputs $g(s_n)$, with the quality in $f$. A counter-based generator makes $f$ trivial (a counter) and puts the quality in the output function, a keyed bijection $b_k$: the $n$-th number is $b_k(n)$. There is no state to advance, any element is reachable in constant time, and independent streams come from different keys. The paper leaves the key and the counter entirely to the application and names both uses: the object identifier in the counter with the time (a *substream*), or the identifier as the key and the time as the counter (a *multistream*); a 32-bit user seed is reserved inside either. A lattice hash is this construction with the lattice coordinate as the counter and the seed as the key.

The paper calls a generator **Crush-resistant** when it passes SmallCrush, Crush and BigCrush of TestU01 not only on one stream but on many interleavings of keys and counters, including sequences in which the counter is fixed and only the key changes. Two of its families use no tables and suit a GPU:

- **Threefry** $N{\times}W$-$R$: the Threefish cipher with fewer rounds and no tweak. For two words, with key $(k_0, k_1)$, $k_2 = C \oplus k_0 \oplus k_1$ and counter $(x_0, x_1)$: start from $x_i \mathrel{+}= k_i$, and in round $r$ compute $x_0 \mathrel{+}= x_1;\ x_1 \leftarrow \mathrm{rotl}(x_1, R_{r \bmod 8}) \oplus x_0$. After every fourth round, with $s$ the number of such injections so far, $x_0 \mathrel{+}= k_{s \bmod 3},\ x_1 \mathrel{+}= k_{(s+1) \bmod 3} + s$. Only addition, rotation and xor of $W$-bit words are used. Reported Crush-resistant: 2×64 with 13 rounds, 4×32 and 4×64 with 12; the authors recommend 20 for a margin.
- **Philox** $N{\times}W$-$R$: a Feistel round on a pair $(L, R)$ built from the two halves of one multiplication, $L' = \mathrm{mullo}(R, M),\ R' = \mathrm{mulhi}(R, M) \oplus k \oplus L$, with the key advanced each round by a Weyl constant, $k \mathrel{+}= w$. Multipliers found by maximising avalanche: `0xCD9E8D57` and `0xD2511F53` for 4×32; `0xD2B74407B1CE6E93` for 2×64. Reported Crush-resistant: 4×32 with 7 rounds, 2×64 with 6, 4×64 with 7; recommended 10.

The paper gives neither rotation constants nor a test result for the two-word, 32-bit forms. The authors' reference implementation does (seen in its source, not in the paper): Threefry 2×32 uses $R = (13, 15, 26, 6, 17, 29, 16, 24)$ and $C = \mathtt{0x1BD11BDA}$, with 20 rounds by default; Philox 2×32 uses $M = \mathtt{0xD256D193}$ and $w = \mathtt{0x9E3779B9}$, with 10 rounds by default.

**Splittable generators.** A generator that can be split into two independent ones lets a computation shaped like a tree give each branch its own stream with no coordination.

- *Hashing the pedigree* (Leiserson, Schardl and Sukha 2012, as summarised by Steele et al.; the paper itself was not read). Every action in the tree is named by the sequence of edge labels from the root, $(j_1, \dots, j_D)$, and its random value is $\mu\big(\sigma + \sum_k \gamma_k j_k \bmod p\big)$: a seed $\sigma$, one random coefficient $\gamma_k$ per depth, a prime $p$ just below $2^{64}$ and a bijective mixing function $\mu$. Two distinct pedigrees collide before mixing with probability $1/p$. This is the seed tree in its plainest published form.
- *SplitMix* (Steele, Lea and Flood 2014). An instance is a pair (seed, $\gamma$) with $\gamma$ odd; the next value is $\mathrm{mix64}(\text{seed} \mathrel{+}= \gamma)$ and a split is $\big(\mathrm{mix64}(\text{seed} \mathrel{+}= \gamma),\ \mathrm{mixGamma}(\text{seed} \mathrel{+}= \gamma)\big)$. Here $\mathrm{mix64}(z)$ is the MurmurHash3 64-bit finaliser, $z \leftarrow (z \oplus (z \gg 33)) \cdot \mathtt{0xff51afd7ed558ccd};\ z \leftarrow (z \oplus (z \gg 33)) \cdot \mathtt{0xc4ceb9fe1a85ec53};\ z \oplus (z \gg 33)$, and the root $\gamma$ is `0x9e3779b97f4a7c15`, the odd integer nearest $2^{64}/\varphi$. $\mathrm{mixGamma}$ uses a second finaliser (shifts 30, 27, 31; multipliers `0xbf58476d1ce4e5b9`, `0x94d049bb133111eb`), forces the low bit, and repairs a weak value: if $\gamma \oplus (\gamma \gg 1)$ has fewer than 24 one bits, $\gamma \mathrel{\oplus}= \mathtt{0xaaaaaaaaaaaaaaaa}$. The authors found that increments with few bit transitions gave measurably weaker sequences; about 2% of candidates need the repair. Nine 64-bit operations per value, all 64 bits wide.
- *Hashing the path with a cipher* (Claessen and Pałka 2013). A generator is (seed, path); `split` appends one bit to the path; a value is a keyed hash of the path, built by iterating a block cipher (Threefish-256) as a compression function, $h_{i+1} = f(h_i, m_i)$. The proof needs the set of hashed paths to be **prefix-free**, which the interface secures by forbidding both `split` and `next` on the same generator. The bound has a term $q(q-1)/2^{b+1}$ for $q$ queries on a $b$-bit block, the birthday bound of the table below, so the guarantee is only as wide as the hash. The paper also shows the then-standard Haskell generator failing visibly under a simple pattern of splits: splitting bolted onto a linear generator is not safe.

Together they give the **seed tree**: $s_{\text{child}} = H(s_{\text{parent}},\ \text{index},\ \text{tag})$. A node is reachable from the root in as many hashes as its depth, independently of what else was generated and in what order.

What the reading adds to that formula, all *derived here*:

- **Make the derivation a keyed bijection, with the parent as the key.** If $s_{\text{child}} = b_{s_{\text{parent}}}(\text{index}, \text{tag})$ and $b_k$ is a bijection of the (index, tag) word, two children of one parent can never share a seed: distinct counters under one key give distinct outputs. Collisions remain possible only between children of different parents, where the birthday bound applies. A general hash of three words gives no such guarantee. The library's `pcg3d` and `pcg4d` are bijections of their whole input, but a seed taken from part of the output is not a bijection of anything.
- **Only Threefry does this in native WGSL.** Threefry 2×32 takes a 64-bit key and a 64-bit counter as two `u32` each and uses addition, rotation and xor: a 64-bit parent seed, a 32-bit index and a 32-bit tag map to a 64-bit child with no emulated arithmetic. Philox needs the high half of a 32×32 product and SplitMix needs 64-bit multiplication; WGSL has neither a 64-bit integer type nor a high-multiply built-in, so both cost four 16-bit partial products per multiplication. Against it: twenty rounds are sixty operations where `pcg3d` is about twenty, and the 2×32 form has no published test result.
- **The prefix-free condition is the reason for tags.** A node's seed must not serve both as the key of its children and as the source of its own random values, or a value drawn at the node equals a seed further down. Reserving tag values for "draw at this node" against "descend" makes the set of paths prefix-free. A registry of tags is therefore part of correctness, not housekeeping.
- **A 32-bit seed is below what the test batteries accept at all.** By O'Neill's argument no 32-bit state passes BigCrush. A `u32` seed can stay as the argument of a leaf function; it should not be the identity of a node.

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

Four techniques, used together:

- **Relative-to-eye rendering** (the "floating origin"): subtract the camera position in high precision on the CPU and send the GPU only small differences. Standard in virtual globes.
- **Split coordinates**: carry $\mathbf{x} = \mathbf{i} + \mathbf{f}$, an integer cell and a fraction in $[0,1)$. Lattice noise needs exactly these two things, the cell to hash and the fraction to interpolate, so nothing is lost and the lattice index is exact over $2^{32}$ cells. Scaling by a power of two is a shift on $\mathbf{i}$ and a `fract` on $\mathbf{f}$, which is why split-coordinate fractals want lacunarity 2. A shipped form of the same idea: Unreal Engine 5 passes large positions to shaders as a tile and an offset, value = tile × tile size + offset, both single floats, and documents a second representation, a pair of floats holding a value and its rounding error.
- **Two floats for one number** ("double-single", "float-float"). A value is the unevaluated sum $a_{hi} + a_{lo}$ of two floats, the second holding the rounding error of the first. The building blocks are *error-free transformations*, which return a floating-point result and its exact error. With $\oplus, \ominus, \otimes$ the rounded operations:
  - Fast-Two-Sum (Dekker), requiring $|a| \ge |b|$: $s = a \oplus b,\ e = b \ominus (s \ominus a)$; three operations.
  - Two-Sum (Knuth, after Møller), with no condition: $s = a \oplus b,\ v = s \ominus a,\ e = (a \ominus (s \ominus v)) \oplus (b \ominus v)$; six operations.
  - Split (Veltkamp, in Dekker): $c = (2^{s} + 1) \otimes a,\ a_{hi} = c \ominus (c \ominus a),\ a_{lo} = a \ominus a_{hi}$, with $s = 12$ and the constant 4097 for `f32`.
  - Two-Product (Dekker): $x = a \otimes b$, then with both operands split, $e = a_{lo} b_{lo} - (((x - a_{hi} b_{hi}) - a_{lo} b_{hi}) - a_{hi} b_{lo})$ evaluated left to right; seventeen operations. With a true fused multiply-add it is two: $x = a \otimes b,\ e = \mathrm{fma}(a, b, -x)$.
  
  In each case $s + e$ (or $x + e$) equals the exact result, **provided every operation is rounded to nearest and evaluated as written**. Thall built a pair-of-`f32` type from these on GPUs of 2006, about 48 bits of significand, and reports both ways it fails: older GPUs did not round to nearest, and a shader compiler that optimises freely returns an error term of zero. Section D shows that WGSL still permits both.
- **Nested frames**: no fixed-width number spans a universe, so a position is a path of frames, each with its own origin and unit.

**How wide is a cell identity?** One worked example from practice: the S2 library names any cell of a quadtree over a cube projected on the sphere with one 64-bit integer, three bits for the face, two per level for thirty levels, and one marker bit whose position gives the level. Level 30 is about 1 cm on the Earth, and there are $6 \cdot 4^{30}$ such cells. So the surface of one planet at centimetre resolution already fills 64 bits, with nothing left for which planet. An `i32` pair per axis-aligned 2D cell is the same 64 bits; a 3D cell is 96. The identity of a node is its path and is as wide as it needs to be; the seed is a fixed-width digest of it (section B).

### D · What a shader guarantees

Read from the WGSL specification (Candidate Recommendation Draft of 28 November 2026) and, for the layer beneath it on one backend, the Vulkan specification's rules for SPIR-V.

**Integers are exact.** `i32` is two's complement; an overflowing expression on `u32` or `i32` yields the result modulo $2^{32}$. A shift count is taken modulo the bit width, so `x << 32u` is not zero. There is no 64-bit integer type. Converting a float to an integer clamps to the target range and truncates; converting an integer to `f32` is exact when the value is representable, and otherwise picks either neighbour.

**Floats are bounded, not determined.**

| Operation | What WGSL promises for `f32` |
|---|---|
| `x + y`, `x - y`, `x * y`, `floor`, `ceil`, `trunc`, `round`, `abs`, `min`, `max` | "Correctly rounded", which the specification defines as either the float above or the float below the exact result: **no rounding mode is specified** |
| `x / y` | 2.5 ULP |
| `inverseSqrt` | 2 ULP; `sqrt` inherits from `1.0 / inverseSqrt(x)` |
| `fma(x, y, z)` | Inherits from `x * y + z`: it may be computed as a multiply and an add with two roundings |
| `fract(x)` | Inherits from `x - floor(x)`; the specification notes that the result may be exactly 1.0 for a small negative `x` |
| `sin`, `cos` | Absolute error $2^{-11}$ on $[-\pi, \pi]$; undefined outside |
| `exp`, `exp2` | $3 + 2|x|$ ULP; `pow(x, y)` inherits from `exp2(y * log2(x))` |
| `mix`, `dot`, `length`, `normalize`, `smoothstep` | Inherit from their defining expression, with every rule above applied to its parts |

Beyond the table: an implementation **may reassociate** operations, and **may fuse** them when the result is at least as accurate; subnormal inputs and outputs of these operations may be flushed to zero; the sign of zero may be ignored; and an implementation may assume that no infinity or NaN occurs at run time. WGSL has no qualifier that forbids any of this for a chosen expression: its `@invariant` attribute applies to the vertex position output only. Vulkan matches: unless an instruction is decorated `NoContraction`, contraction, reassociation, reciprocal and algebraic transformation are all assumed permitted, and without an explicit rounding execution mode the rounding direction is implementation-defined. WGSL exposes neither control.

Consequences, *derived here*:

- **Bit-exact results come from integers only.** Even $a + b$ on two floats may differ by one unit in the last place between two conforming devices. The tolerance tier of [ADR 0002](../adr/0002-determinism.md) is the most the specification supports for floating point.
- **Double-single arithmetic is not portable in WGSL.** The error term of Two-Sum is zero in exact arithmetic, so a compiler allowed to reassociate may return zero, as Thall observed; Split may reduce to $a_{hi} = a$; the short Two-Product needs a fused multiply-add that `fma` does not promise; and none of the proofs covers a device that rounds some operations up and others down. It may work on a given driver. It cannot be the foundation of a contract.
- **Split coordinates survive, if the integer part is computed in integers.** The cell index, its shifts and its hash are exact. The fraction is safe once it exists; producing it is the risk: `fract` can return 1.0, and `floor` on a large float has already lost the low bits. Carry the cell as `i32` from the CPU or from integer arithmetic, renormalise the pair with a comparison ($f \ge 1 \Rightarrow i \mathrel{+}= 1,\ f \mathrel{-}= 1$) rather than trusting `fract`, and treat $f = 1$ as a valid input of every lattice function.
- **An interpolation is reproducible only to a tolerance,** because `mix` and every polynomial fade inherit from expressions that may be fused or not. A decision taken on a float (which simplex, which cell is nearest) can therefore differ between devices at a boundary; decisions that must agree are taken on integers.

### E · Precedents

- *Elite* (Braben and Bell, 1984): eight galaxies of 256 systems generated from a 48-bit seed by a fixed recurrence, because the machine had no room to store them. The seed tree in its first shipped form (○).
- *Minecraft*: a 64-bit world seed, and the "Far Lands", terrain that broke down about 12.5 million blocks from the origin because the noise coordinates left the range the implementation handled. A shipped example of section C (○).
- *No Man's Sky* (2016): a galaxy of full-sized planets evaluated on demand from a seed hierarchy ([planet](08-planet.md), ○).

## In the library

| Piece | Where | State |
|---|---|---|
| `pcg3d`, `pcg4d`; `hash2`, `hash3` taking a `u32` seed | `src/hash/pcg.ts`, `wgsl/hash/pcg.wgsl` | Built; bit-exact between shader and reference, with golden vectors |
| Conversion to $[0,1)$ and $[-1,1)$ from the top 24 bits | same | Built |
| Unit vectors without trigonometric built-ins (octant folding and a polynomial) | `src/hash/unit.ts`, `wgsl/hash/unit.wgsl` | Built; exact on the axes |
| Split-coordinate forms of value and gradient noise, and their fBm | `src/noise/split.ts`, `wgsl/noise/split.wgsl`, `fractal-split/<basis>` | Built ([ADR 0007](../adr/0007-split-coordinates.md), proposed); split simplex noise not built |
| `threefry4x32`, the keyed bijection under the seed tree | `src/hash/threefry.ts`, `wgsl/hash/threefry.wgsl` | Built; reproduces the published vectors, bit-exact between shader and reference |
| Seed derivation with tags; 128-bit node seeds | `src/seed/tree.ts`, `wgsl/seed/tree.wgsl` | Built ([ADR 0008](../adr/0008-seed-tree.md), proposed); golden vectors, bit-exact between shader and reference |
| Frames, units and time | | Decided, proposed record ([ADR 0009](../adr/0009-frames-units-time.md)); not built |

The decisions in force are in [ADR 0002](../adr/0002-determinism.md).

**A measured weakness of the hash, and its repair.** `pcg3d` and `pcg4d` carry a low input bit into every output bit, but a high input bit only into the output bits above it. Measured on uniformly random inputs: flipping bit 25 of one input leaves at least one of the top 24 output bits, the ones the library reads, unchanged in every trial (a deviation of 0.5 from the ideal flip rate of one half). Near the origin this cannot show, because the high bits of a lattice index are constant there; with full-range cell indices or seeds it would. The published evaluation does not cover the case: it fed the hash a counter starting at zero. The lattice hashes `hash2`, `hash3` and `hash4` therefore replace each index and the seed by *v* ⊕ (*v* ≫ 16) first, a bijection that leaves values below 65,536 unchanged. With it the largest deviation over all input bits and all read output bits is 0.026, the noise floor of the measurement (6000 trials per bit). An earlier version of this paragraph said the top 24 bits were unaffected; that was wrong for bits 8 to 15.

**How the library's hashes relate to section B.** `hash2(ix, iy, seed)` is `pcg3d` of the folded indices with the folded seed as a third coordinate: a counter-based generator in which key and counter share one permutation, not a keyed bijection of the coordinate. That is sound for a lattice. It is not yet a seed derivation: nothing in it separates a child seed from a value drawn at the same node.

## Open problems

- **Identity width.** 32, 64 or 96 bits per node seed, and whether the core's functions keep a `u32` seed with the wider seed folded at the leaf. To be decided before anything above layer 3 is generated, because it cannot change afterwards. The reading narrows it: 32 bits is excluded for a node (section B); 64 bits fits one native keyed bijection, Threefry 2×32, with a 32-bit index and a 32-bit tag; 96 or 128 bits needs the four-word form or two passes. Not settled by the literature: whether a 64-bit seed with exact sibling uniqueness is enough for a galaxy, where the birthday bound across parents still gives hundreds of repeated stars.
- **The derivation function.** Threefry 2×32 at a reduced round count, a cheaper bijection built from the `pcg` rounds, or a 32-bit finaliser applied per word. The published evidence covers Threefry 4×32 from 12 rounds and Philox 4×32 from 7; the two-word 32-bit forms and any reduced-round variant would have to be tested here, with key-varying sequences as in Salmon et al., since a seed tree varies the key far more than the counter.
- **Hash quality over the full input range.** The property above is acceptable for coordinates near the origin and unexamined for cell indices that use all 32 bits. Either a stronger finaliser for split coordinates (the 32-bit candidates of section A) or a measurement showing the top bits suffice. A second battery, PractRand, is reported by Jarzynski and Olano to separate good hashes better than BigCrush; neither has been run on this library.
- **A registry of tags**, so that two generators at the same node never draw the same stream by accident, and so that the set of hashed paths stays prefix-free (section B).
- **Wrap-around.** An `i32` cell index wraps at $2^{32}$ cells, which makes every lattice function periodic with that period: harmless at one metre per cell on a planet (about a hundred circumferences). Octaves make it sharper: octave $j$ shifts the index left by $j$ bits, so its detail repeats every $2^{32-j}$ base cells, and thirty octaves of zoom leave the finest one repeating every four. The cure is to hash the discarded high bits as well, at the cost of a wider input.
- **The boundary of a split coordinate.** `fract` may return 1.0 and rounding direction is unspecified, so the pair $(\mathbf{i}, \mathbf{f})$ needs a normalisation rule that is itself exact, and every lattice function must be continuous across $f = 1$ against the next cell's $f = 0$. To be written into the split-coordinate contract and tested on more than one device.
- **Extended precision without error-free transformations.** If double-single cannot be relied on (section D), differences of large positions must be formed in integers: fixed-point coordinates in two `u32` words, subtracted exactly, then converted once to a small float. Whether that covers every use (camera-relative positions, frame changes) is undecided.
- **Time** as a split coordinate, with the same questions.

## References

| Year | Work | Contribution | V |
|---|---|---|---|
| 2020 | Jarzynski, Olano. Hash Functions for GPU Rendering. *JCGT* 9(3) | Measured quality (BigCrush failures out of 160) and speed of shader hashes; `pcg3d`, `pcg4d`; linear combination of coordinates destroys quality, nesting keeps it. Read in full | ✓ |
| 2014 | O'Neill. PCG: A Family of Simple Fast Space-Efficient Statistically Good Algorithms for Random Number Generation. Harvey Mudd College, HMC-CS-2014-0905 | A congruential state through an output permutation; about 36 bits of state are needed to pass BigCrush; streams by odd increment. Record confirmed from the report itself; sections 3, 4.3 and 6.3 read | ✓ |
| 2011 | Salmon, Moraes, Dror, Shaw. Parallel Random Numbers: As Easy as 1, 2, 3. SC '11 | Counter-based generators: a keyed bijection of a counter; Threefry and Philox with constants, round counts and the Crush-resistance test. Read in full | ✓ |
| 2012 | Leiserson, Schardl, Sukha. Deterministic Parallel Random-Number Generation for Dynamic-Multithreading Platforms. PPoPP '12 | A random value as a hash of the path from the root of the computation (the pedigree). Known here through Steele et al. | ✓ |
| 2013 | Claessen, Pałka. Splittable Pseudorandom Number Generators using Cryptographic Hashing. Haskell Symposium | A tree of generators addressed by path, with a proof that needs prefix-free paths and a birthday term in the hash width. Read in full | ✓ |
| 2014 | Steele, Lea, Flood. Fast Splittable Pseudorandom Number Generators. OOPSLA '14 | SplitMix: seed plus odd increment, a 64-bit finaliser, repair of weak increments. Read in full | ✓ |
| 2015 | Schaathun. Evaluation of Splittable Pseudo-Random Generators. *Journal of Functional Programming* 25 | Tests designed for split sequences, not only linear ones | ✓ |
| 2021 | Steele, Vigna. LXM: Better Splittable Pseudorandom Number Generators (and Almost as Fast). *Proc. ACM Program. Lang.* 5 (OOPSLA) | The successor to SplitMix | ✓ |
| 2017 | L'Ecuyer, Munger, Oreshkin, Simard. Random Numbers for Parallel Computers: Requirements and Methods, with Emphasis on GPUs. *Mathematics and Computers in Simulation* 135 | Survey of streams, substreams and their pitfalls | ✓ |
| 2007 | L'Ecuyer, Simard. TestU01: A C Library for Empirical Testing of Random Number Generators. *ACM TOMS* 33(4) | The SmallCrush, Crush and BigCrush batteries hashes are judged by | ✓ |
| 2021 | Blackman, Vigna. Scrambled Linear Pseudorandom Number Generators. *ACM TOMS* 47(4) | The xoshiro and xoroshiro family; a stateful alternative, for reference | ✓ |
| 2008 | Tzeng, Wei. Parallel White Noise Generation on a GPU via Cryptographic Hash. I3D '08 | The first use of a cryptographic hash as a per-pixel random source | ✓ |
| 2020 | Widynski. Squares: A Fast Counter-Based RNG. arXiv 2004.06278 | A counter-based generator from the middle-square method; needs 64-bit multiplication | ✓ |
| | Appleby. MurmurHash3 (source code, the SMHasher project) | The `fmix32` and `fmix64` finalisers. Constants read from the source | ✓ |
| | Wellons. hash-prospector (source code and notes) | Searched 32-bit xor-shift and multiply finalisers: `lowbias32`, `triple32`. Constants read from the project's notes | ✓ |
| | Random123 (the reference implementation of Salmon et al.), `philox.h`, `threefry.h` | Constants and default round counts of the 2×32 forms, which the paper omits. Read in the source | ✓ |
| | Doty-Humphrey. PractRand (software) | A test battery that runs on growing sample sizes; cited by Jarzynski and Olano as more thorough than BigCrush | ○ |
| 2017 | Eiserloh. Math for Game Programmers: Noise-Based RNG. GDC 2017 | The practitioner's case for hashing over stateful generators. Title and year confirmed from the conference archive's listing; the talk was not viewed | ✓ |
| 1965 | Møller. Quasi Double-Precision in Floating Point Addition. *BIT* 5(1) | The origin of the branch-free exact sum | ✓ |
| 1965 | Kahan. Pracniques: Further Remarks on Reducing Truncation Errors. *Communications of the ACM* 8(1) | Compensated summation | ✓ |
| 1971 | Dekker. A Floating-Point Technique for Extending the Available Precision. *Numerische Mathematik* 18(3) | Fast-Two-Sum, the split, the exact product: double-length arithmetic from single-length operations | ✓ |
| 1997 | Knuth. *The Art of Computer Programming*, vol. 2, *Seminumerical Algorithms*, 3rd edition. Addison-Wesley | Two-Sum without a magnitude test (section 4.2.2) | ○ |
| 1997 | Shewchuk. Adaptive Precision Floating-Point Arithmetic and Fast Robust Geometric Predicates. *Discrete & Computational Geometry* 18(3) | Expansions of non-overlapping floats; the presentation Thall follows | ✓ |
| 2001 | Hida, Li, Bailey. Algorithms for Quad-Double Precision Floating Point Arithmetic. ARITH-15 | Four-term expansions; Two-Product with a fused multiply-add | ✓ |
| 2006 | Thall. Extended-Precision Floating-Point Numbers for GPU Computation. SIGGRAPH 2006 research posters | Pairs and quadruples of `f32` in a fragment shader. The index holds the poster; the author's longer report of 2007 (amended 2009) was read for the algorithms and the GPU caveats | ✓ |
| 2007 | Göddeke, Strzodka, Turek. Performance and Accuracy of Hardware-Oriented Native-, Emulated- and Mixed-Precision Solvers in FEM Simulations. *Int. J. Parallel, Emergent and Distributed Systems* 22(4) | Emulated against mixed precision on GPUs | ✓ |
| 2017 | Joldes, Muller, Popescu. Tight and Rigorous Error Bounds for Basic Building Blocks of Double-Word Arithmetic. *ACM TOMS* 44(2) | Proven error bounds for the double-word operations | ✓ |
| 2017 | Boldo, Graillat, Muller. On the Robustness of the 2Sum and Fast2Sum Algorithms. *ACM TOMS* 44(1) | What survives outside the textbook assumptions | ✓ |
| 2008 | Monniaux. The Pitfalls of Verifying Floating-Point Computations. *ACM TOPLAS* 30(3) | How compilers and hardware make the same source give different floats | ✓ |
| 1991 | Goldberg. What Every Computer Scientist Should Know About Floating-Point Arithmetic. *ACM Computing Surveys* 23(1) | The standard introduction | ✓ |
| 2005 | Thorne. Using a Floating Origin to Improve Fidelity and Performance of Large, Distributed Virtual Worlds. Cyberworlds 2005 | Move the world, not the viewer. The index misspells the author as "Thome" | ✓ |
| 2011 | Cozzi, Ring. *3D Engine Design for Virtual Globes*. A K Peters/CRC Press | Relative-to-eye rendering, depth precision, ellipsoid mathematics. Record confirmed; the book was not re-read, so its chapter contents are recalled | ✓ |
| | Epic Games. *Large World Coordinates Rendering in Unreal Engine 5* (documentation) | Tile plus offset, and pairs of floats, as shader types in a shipping engine. Summary seen, page not read in full | ✓ |
| | Google. *S2 Cells* (the S2 Geometry developer guide) | A 64-bit identifier for a cell of a spherical quadtree, thirty levels, about 1 cm. Read | ✓ |
| | W3C. *WebGPU Shading Language*, Candidate Recommendation Draft, 28 November 2026: integer types, floating-point evaluation, accuracy, reassociation and fusion, conversion | What is exact in a shader and what is only bounded. These sections read in full | ✓ |
| | Khronos. *Vulkan Specification*, appendix on the SPIR-V environment: precision and operation of SPIR-V instructions | `NoContraction`; rounding implementation-defined without an execution mode. Section read in the specification's source | ✓ |
