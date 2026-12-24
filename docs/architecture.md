# Architecture: from a hash to a universe

**Status: draft proposal.** Nothing here is ratified. A part of this document binds the code only once it has become a decision record in [`adr/`](adr/README.md); the records that exist today (0001 to 0004) cover layers 0 and 1. The literature behind each layer is in the [knowledge base](kb/README.md); the order of work is in the [roadmap](roadmap.md).

## 1. The one idea

A procedural world is a **pure function**

$$W(\text{seed},\ \mathbf{x},\ \ell,\ t)$$

of a seed, a position, a scale of observation $\ell$ (the footprint of the sample) and a time. Three properties follow from taking that literally, and the whole architecture is the consequence of keeping them at every scale:

- **Random access.** Any point can be evaluated without evaluating its neighbours or its past. The world is unbounded because nothing has to be stored; anything stored is a cache that can be thrown away.
- **Determinism.** The same arguments give the same result on every machine, to a stated tolerance ([ADR 0002](adr/0002-determinism.md)).
- **Scale consistency.** Looking closer adds detail and never contradicts what was seen from further away (section 6).

The 2003 baseline, *Texturing and Modeling: A Procedural Approach*, has the first two properties for a texture. The goal here is all three from a material's microstructure to a galaxy, which is a span of about $10^{30}$ in length.

## 2. Three tiers of computation

Not everything is a point function. What a generator needs to read decides where it can run and how far it extends:

| Tier | Reads | Extent | Runs as | Examples |
|---|---|---|---|---|
| **1 · Point** | The arguments only | Unbounded, random access | A WGSL function in any shader stage; a TypeScript function | Hashes, noise, distance fields, material operators, analytic orbits |
| **2 · Local** | A bounded neighbourhood (a stencil, a few iterations) | A tile plus a halo | A compute pass over a tile | Thermal and hydraulic erosion, texture synthesis, cloud shaping |
| **3 · Non-local** | A whole region (a drainage basin, a plate, a globe) | A bounded domain, solved once | A multi-pass solve, cached | Flow routing and the stream power law, tectonics, climate |

**The rule that keeps tier 3 deterministic and unbounded:** a non-local solve never runs on an arbitrary window. It runs on a **node of the hierarchy** (a basin, a plate, a planet), whose extent and boundary conditions are fixed by its parent in the seed tree (section 5). The result is a function of the node's identity alone, so two machines that cache different nodes still agree wherever they overlap. This is the answer the terrain literature is converging on for its open problem, a non-local quantity on an unbounded domain ([terrain and water](kb/04-terrain-and-water.md)).

## 3. The scale ladder

Ten layers. A layer consumes only the layers below it, has one knowledge-base chapter, and is released with its own tests.

| Layer | Theme | Produces | Dominant tier | Typical scale (m) | Chapter |
|---|---|---|---|---|---|
| 0 | **Substrate**: hashing, the seed tree, split coordinates, frames, units | Reproducible randomness and exact coordinates at any scale | 1, bit-exact | all | [00](kb/00-substrate.md) |
| 1 | **Signal**: noise, fractals, sparse convolution, filtering, tiling, time | Scalar and vector fields with known range, gradient and spectrum | 1 | unitless | [01](kb/01-signal.md) |
| 2 | **Shape**: distance fields, implicit surfaces, warping, volumes | Geometry without meshes, with a distance bound | 1 | $10^{-3}$ to $10^{2}$ | [02](kb/02-shape.md) |
| 3 | **Material**: procedural surface models, by-example synthesis | The physically based map set and its filtered moments | 1, with tier-2 baking | $10^{-4}$ to $10^{1}$ | [03](kb/03-material.md) |
| 4 | **Terrain and water**: uplift, erosion, rivers, lakes, oceans | Landscapes: height, flow, sediment, water surfaces | 1, 2 and 3 | $10^{-1}$ to $10^{5}$ | [04](kb/04-terrain-and-water.md) |
| 5 | **Sky**: atmosphere, clouds, weather, light | Outdoor illumination and participating media | Tables (tier 2), then tier 1 | $10^{2}$ to $10^{5}$ | [05](kb/05-sky.md) |
| 6 | **Life and placement**: point processes, vegetation, ecosystems | Populated landscapes: where things are and how they grew | 1 for placement, 2 and 3 for ecosystems | $10^{-1}$ to $10^{4}$ | [06](kb/06-life-and-placement.md) |
| 7 | **Structures**: grammars, roads, settlements, constraint solving | Built environments | Discrete solves on a bounded lot | $10^{0}$ to $10^{4}$ | [07](kb/07-structures.md) |
| 8 | **Planet**: the sphere, tectonics, climate, biomes, orbit-to-ground detail | A whole world | 3 on the globe, then 1 | $10^{5}$ to $10^{7}$ | [08](kb/08-planet.md) |
| 9 | **Cosmos**: stars, planetary systems, galaxies, large-scale structure | A universe of worlds | 1 over the seed tree | $10^{9}$ to $10^{26}$ | [09](kb/09-cosmos.md) |

```mermaid
flowchart BT
  L0["0 Substrate"] --> L1["1 Signal"]
  L1 --> L2["2 Shape"]
  L1 --> L3["3 Material"]
  L2 --> L4["4 Terrain and water"]
  L3 --> L4
  L1 --> L5["5 Sky"]
  L2 --> L5
  L4 --> L6["6 Life and placement"]
  L5 --> L6
  L4 --> L7["7 Structures"]
  L6 --> L7
  L4 --> L8["8 Planet"]
  L5 --> L8
  L6 --> L8
  L7 --> L8
  L8 --> L9["9 Cosmos"]
  L2 --> L9
```

The arrows are the principal consumers, not an exhaustive list: every layer may also use any layer below it. **No layer imports from a layer above it.** A planet does not know it is in a galaxy; it receives a seed, a star's light and an orbit as parameters.

Four concerns cut across the ladder and have no layer number: the [real-time substrate](kb/realtime-substrate.md) (passes, caching, level of detail, streaming), verification (section 7), [authoring and control](kb/authoring-and-control.md), and performance.

## 4. The layer contract

[ADR 0003](adr/0003-function-contract.md) fixes what a noise function owes its caller: a seed, a value with its analytic gradient, a known range, stated continuity, and a level-of-detail rule. The proposal is that every generator in every layer states the same kind of facts, extended as the layers require:

| Clause | Statement the generator makes | First needed by |
|---|---|---|
| **Identity** | Which seed-tree node it belongs to, and what it derives its child seeds from | 0 |
| **Domain** | Its coordinates (split or plain), its frame and its units | 0 |
| **Tier** | Point, local or non-local; for the last two, the node that bounds it and the halo it needs | 2, 4 |
| **Output** | Values with units and range; for a field, its gradient | 1 |
| **Bound** | A Lipschitz constant, or a conservative distance, so the result can be ray-marched and culled | 2 |
| **Moments** | What it returns when the footprint $\ell$ is larger than its detail: the mean, and the variance it hands upward | 1, 3 |
| **Determinism** | Bit-exact, tolerance, or statistical (section 5.5), with the number | 0 |
| **Cost** | Evaluations of the layer below per call | 1 |

A generator that cannot state a clause says so; a missing clause is a known limit, not an omission. The contract is what makes layers composable by something other than their author, which includes a program that writes the composition ([authoring and control](kb/authoring-and-control.md)).

## 5. What the substrate must add

The core as built evaluates `f32` coordinates with a `u32` seed. That is enough for a texture and a terrain tile. It is not enough above layer 3, for reasons that are arithmetic, not taste. Each item below now has a proposed decision record ([0007](adr/0007-split-coordinates.md) for coordinates, [0008](adr/0008-seed-tree.md) for the seed tree, [0009](adr/0009-frames-units-time.md) for frames, units and time); the reasoning and the references are in the [substrate chapter](kb/00-substrate.md).

### 5.1 Split coordinates

An `f32` has a 24-bit significand, so the spacing of representable values near $x$ is $2^{\lfloor \log_2 x \rfloor - 23}$:

| Magnitude | Spacing in `f32` | Consequence |
|---|---|---|
| 65,536 lattice cells | 1/128 of a cell | Lattice noise visibly steps |
| An Earth radius, $6.4 \times 10^{6}$ m | 0.5 m | A surface in planet-centred metres jitters by half a metre |
| One astronomical unit, $1.5 \times 10^{11}$ m | 16 km | A planet cannot be positioned around its star |

WGSL has no 64-bit float, so a wider type is not available. The proposed direction is to carry a position as an integer cell and a fraction, $\mathbf{x} = \mathbf{i} + \mathbf{f}$ with $\mathbf{i} \in \mathbb{Z}^n$ (`i32`) and $\mathbf{f} \in [0,1)^n$ (`f32`), and to give every lattice function a form that takes the pair. The lattice index is then exact for $2^{32}$ cells per axis, and the fraction keeps its full 24 bits everywhere.

One consequence reaches up into layer 1: octave $j$ of a fractal needs the coordinate $\lambda^j \mathbf{x}$, and that product is exact in integers only for **lacunarity 2**, where it is a shift, $\mathbf{i}_j = (\mathbf{i} \ll j) + \lfloor 2^j \mathbf{f} \rfloor$ and $\mathbf{f}_j = \mathrm{fract}(2^j \mathbf{f})$. Split-coordinate fractals would therefore fix $\lambda = 2$; the plain-coordinate forms keep a free lacunarity.

### 5.2 Nested frames

Splitting is not enough between layers. The span from a galaxy ($10^{21}$ m) to a millimetre is about $2^{80}$, beyond a 53-bit double as well, so the limit is not specific to the GPU. A position is therefore a **path of frames**, each with a local origin and a scale suited to its layer (galaxy, star system, planet, region, tile), and geometry is always expressed relative to the frame the observer is in. Rendering relative to the eye is the last step of the same idea.

### 5.3 The seed tree

A world is a tree: universe, galaxy cell, star, planet, region, tile, object. Each node derives its seed from its parent's seed and its own index, $s_{\text{child}} = H(s_{\text{parent}},\ \text{index},\ \text{tag})$, so any node is reachable from the root in a number of hashes equal to its depth, with nothing stored and no dependence on the order of exploration. The tag separates independent streams at the same node (its position, its mass, its terrain).

The open question is the **width of identity**. A node's identity is its path, which is unbounded, but its seed is a fixed number of bits. With 32 bits, a set of 77,000 nodes has an even chance of containing two with the same seed (the birthday bound, $n^2/2^{33}$ expected pairs), and a galaxy of $10^{11}$ stars cannot be indexed by a `u32` at all. Two `u32` words make collisions negligible ($n^2/2^{65}$) at the cost of one more hash per derivation. The core's functions take a 32-bit seed today; a wider node seed can be folded to 32 bits at the leaf without changing them.

### 5.4 Units and time

Layers 0 to 2 are unitless: one lattice cell, one unit of distance. From layer 3 on, quantities are physical (metres, seconds, kilograms, kelvins, radiance), and a generator's contract names the unit of each output. SI throughout, with the frame of 5.2 supplying the scale.

Time has the same precision limit as space: after 36 hours ($2^{17}$ s) consecutive `f32` values of seconds are 15.6 ms apart, a whole frame at 60 Hz, and animation steps. Time is therefore split like a coordinate. The stronger requirement is **random access in time**: wherever a closed form exists, a layer evaluates the state at $t$ directly (a Kepler orbit, an ocean wave under its dispersion relation, a rotating gradient), and a simulation is used only to build history that is then fixed (erosion, tectonics, growth).

### 5.5 A third determinism tier for simulation

[ADR 0002](adr/0002-determinism.md) has integers bit-exact and floating point within a tolerance. An iterated simulation breaks the second: a difference of one unit in the last place per step grows over thousands of steps, and an erosion pass on two GPUs gives two different valleys. Three responses, to be chosen per generator and stated in its contract:

- **Fixed point.** Integer arithmetic in WGSL is exact, so a simulation written in `i32` fixed point is bit-identical everywhere. It is the right choice where the result decides gameplay or must match between peers.
- **Statistical agreement.** The result is declared equivalent if its measured statistics agree (section 7). It is the right choice for detail nobody navigates by.
- **A canonical cache.** The result is computed once by the reference implementation and distributed. It is the fallback when neither of the others is acceptable.

## 6. Crossing a scale

Every boundary between layers is the same operation, **amplification**: the coarser layer supplies a field resolved down to its own scale, and the finer layer adds what lies below it. Scale consistency (section 1) is a constraint on that operation, in both directions:

- **Downward, detail must not move the mean.** If $P_\ell$ is the average over a footprint $\ell$ and $W_{\ell'}$ the world resolved to a finer $\ell' < \ell$, then $P_\ell[W_{\ell'}] = W_\ell$ within a stated tolerance. Detail is band-pass: it adds nothing below the frequency its parent already resolved. An fBm octave has this property approximately and wavelet noise has it by construction ([signal](kb/01-signal.md)).
- **Upward, what is not resolved becomes statistics.** A layer seen from too far to resolve returns its mean and hands its variance to the layer above as a parameter. Waves become roughness, a forest becomes a canopy colour and a phase function, a normal map becomes a wider lobe. The rule for the last case is exact and old, $\alpha'^2 \approx \alpha^2 + 2\sigma_f^2$ ([material](kb/03-material.md)); the proposal is to treat it as the model for every other boundary.

The chain, from the top: large-scale structure → galaxy → star system → planet → region → terrain tile → surface material → microsurface. A parent passes its child a seed, a small set of parameters and its boundary conditions; a child returns filtered moments. Nothing else crosses.

## 7. Verification

The core is tested against two kinds of evidence, and every layer inherits both: **agreement** (the shader against the reference implementation, [ADR 0002](adr/0002-determinism.md)) and **properties** (range, continuity, gradient against finite differences). From layer 2 on a third kind is added: **measured statistics against a law the real phenomenon obeys.** A layer is not done while its row is empty.

| Layer | What is measured | Against |
|---|---|---|
| 0 | Golden vectors; avalanche per input bit; child seeds uncorrelated with parent and siblings | Bit-exact values; the ideal of one half |
| 1 | Range, gradient, power spectrum, residual energy above the footprint frequency | The stated contract; the target spectrum |
| 2 | The Lipschitz constant, sampled; sphere-tracing overshoot | The bound the generator declared |
| 3 | Energy conservation; roughness after filtering against the supersampled reference | The slope-variance rule of section 6 |
| 4 | Slope against drainage area; the coefficient of variation of slope; peak and saddle statistics | The stream-power steady state $S \propto A^{-m/n}$; values measured on real elevation data |
| 5 | Transmittance and sky radiance at reference sun angles | Published tables of the reference atmosphere model |
| 6 | The pair correlation function and the spectrum of a point set; density against the density map | Blue-noise profile; the requested density |
| 7 | Constraint satisfaction; connectivity of the road graph | The rules the generator was given |
| 8 | The distribution of elevation; continuity across cube faces; position jitter at the surface | A bimodal hypsometric curve; less than one pixel |
| 9 | The histogram of stellar masses; the two-point correlation of positions | The initial mass function; the target power spectrum |

## 8. Packaging

Not decided, and not urgent. The working assumption is one repository and one package with a sub-path per layer, the core staying free of runtime dependencies, and every tier-2 or tier-3 generator taking the GPU device from its caller so that the library never owns a renderer ([ADR 0001](adr/0001-engine-neutral-core.md)). A layer that needs the CPU (grammars and solvers in layer 7) is a separate entry point, so that a shader-only consumer never loads it.

## 9. What this document does not decide

- The names, signatures and module layout of anything above layer 1.
- Whether layers 7 to 9 belong in this repository or beside it.
- Any learned component. Diffusion terrain and learned noise are tracked in the knowledge base and are out of scope until one is measured running in a browser.
- The decisions of section 5. Each needs a record of its own, with the alternatives it rejects, before code depends on it.
