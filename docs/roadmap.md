# Roadmap: from noise functions to procedural universes

**Status: a first idea, not a plan of record.** It orders the work; it sets no dates. Milestones M0 to M2 rest on literature that has been read and on a platform that has been measured. Everything after M2 is a sketch that the research named in each milestone will reshape. The structure it follows is in the [architecture](architecture.md); the literature is in the [knowledge base](kb/README.md).

## Rules of the road

- **Every milestone ends in a demo that exercises the whole stack below it.** A layer that is finished but shown by nothing is not finished.
- **A layer ships with three things:** its tests (agreement, properties and measured statistics, [architecture §7](architecture.md#7-verification)), its knowledge-base chapter brought up to the marking rule, and its contract ([architecture §4](architecture.md#4-the-layer-contract)).
- **Research before build.** Where a chapter is marked *first pass*, the milestone starts with a spike that reads the primary sources and ends in a decision record, not in code.
- **No layer starts on an unratified contract below it.** The decision records for the layer underneath are accepted first.
- **The browser is the reference platform; native is checked, not assumed.** Each milestone repeats the conformance run on a native WebGPU implementation.

## Milestones at a glance

| | Milestone | Layers | Exit demo | State |
|---|---|---|---|---|
| **M0** | Signal | 0, 1 | The noise gallery: every basis, fractal and sparse-convolution noise, shader against reference | Core built; hardening open |
| **M1** | Surface | 0 to 3 | An endless, alias-free procedural material on a sphere-traced shape, from 100 m to 1 mm | Not started |
| **M2** | Landscape | 4, 5 | An explorable eroded terrain with rivers, an ocean, an atmosphere and clouds | Not started |
| **M3** | Living world | 6, 7 | A valley with vegetation, a road and a settlement | Sketch |
| **M4** | Planet | 8 | A continuous descent from orbit to the ground | Sketch |
| **M5** | Cosmos | 9 | A continuous zoom from a galaxy to the ground, on the native path | Sketch |

```mermaid
flowchart LR
  M0["M0 Signal"] --> M1["M1 Surface"] --> M2["M2 Landscape"]
  M2 --> M3["M3 Living world"] --> M4["M4 Planet"] --> M5["M5 Cosmos"]
  M2 --> M4
  S["Substrate: split coordinates, seed tree, frames"] --> M1
  S --> M4
```

M3 and M4 both follow M2 and are largely independent of each other: a planet can be reached with bare terrain, and a living valley needs no sphere. Their order above is a preference, not a dependency.

## M0 · Signal

*Layers 0 and 1. The baseline book's chapters on noise, brought to the state of the art and made testable.*

**Built:** integer hashing; value, gradient, simplex (2D, 3D, 4D) and cellular noise with analytic gradients; fBm, ridged and derivative-damped fractals with fractional octaves; curl noise; Gabor and phasor noise; periodic (tiling) forms of value, gradient, simplex and cellular noise; utility math (step, pulse, pulse train, bias and gain, splines) with box-filtered forms; domain warping with its Jacobian; a level-of-detail rule; a linker for the WGSL modules; conformance of the shaders against the reference in a headless browser; the live gallery on WebGPU, checked on Chrome and Firefox (macOS) and Safari (iOS).

**Open before M0 closes:**

- **Filtering as part of the contract:** each basis returns its band-limited value for a given footprint, and the residual energy above the footprint frequency is measured (measured: `npm run spectrum`; value and gradient noise and their fBm have an exact filtered form; the octave clamp is calibrated to each basis's measured band edge; simplex noise has an approximate one with a stated error; the non-linear functions fade only, as [ADR 0005](adr/0005-filtering.md) records) ([signal](kb/01-signal.md)).
- Conformance on a native WebGPU implementation and on at least one hardware GPU; benchmarks per function (done on one hardware GPU, with timings: [benchmarks](benchmarks.md); open: a native implementation and a second vendor).
- A first published release, with the decision records 0001 to 0004 ratified.

**Exit:** the gallery runs live in a browser on WebGPU, and every function in it has a conformance case, a stated range and a measured filtered form.

## M1 · Surface

*Layers 0 to 3. A shape, a material on it, and no visible pixel or repetition at any distance.*

**Substrate first** ([architecture §5](architecture.md#5-what-the-substrate-must-add)):

- Decision records for split coordinates, the seed tree and the width of identity, and frames and units (written, proposed: [0007](adr/0007-split-coordinates.md), [0008](adr/0008-seed-tree.md), [0009](adr/0009-frames-units-time.md); to be ratified).
- Split-coordinate forms of the lattice functions; a seed-derivation function with golden vectors and a sibling-correlation test (built: `threefry4x32` and the seed tree on it, `seedRoot`, `seedChild`, `seedDraw`, `seedU32`, with golden vectors and sibling tests; the hash repaired to mix all 32 bits of an index, and split forms of value and gradient noise with their fBm; open: split simplex noise).

**Shape** ([chapter](kb/02-shape.md)):

- Distance primitives and operators (union, intersection, smooth minimum, repetition, warp), each declaring its Lipschitz constant (built: six primitives and the sharp, smooth, round, shell, scale and displacement operators, [ADR 0006](adr/0006-distance-fields.md); and the sphere tracer with automatic relaxation; and the gradient bound of each lattice noise for displacement; normals, soft shadows and ambient occlusion, repetition, stretch and warp; open: the exactness declaration and local bounds).
- A reference sphere tracer in TypeScript and its WGSL counterpart, with over-relaxation; normals from analytic gradients where they exist.
- A test that samples the declared bound and fails when a composition exceeds it.

**Material** ([chapter](kb/03-material.md)):

- The physically based map set as the output type of every material generator, with the slope variance that filtering needs.
- Tiling and blending with histogram preservation (by-example, three fetches, no repetition).
- A small set of procedural surface models (rock, sand, bark, rust) built only from layer 1, as the proof that the vocabulary is sufficient.
- Triplanar and solid mapping, so a shape needs no parameterisation.

**Exit demo:** one shader, one shape, one material; the camera travels from 100 m to 1 mm. **Measured:** no energy above the pixel's Nyquist frequency beyond a stated threshold; roughness at distance within tolerance of the supersampled reference; no repetition detectable in the autocorrelation of the rendered surface.

**Main risk:** filtering a non-linear chain (noise through a colour map through a shading model). The literature gives exact answers for some links only ([material](kb/03-material.md), section B).

## M2 · Landscape

*Layers 4 and 5. The first milestone that needs compute passes and non-local solves.*

**Terrain** ([chapter](kb/04-terrain-and-water.md)), in three tiers of rising cost:

- **Point:** height from fractals with analytic derivatives, erosion-like detail from phasor noise aligned to slope and flow.
- **Local:** thermal and virtual-pipe hydraulic erosion as compute passes over a tile with a halo.
- **Non-local:** flow routing, lake filling and the stream power law on a bounded region, the region being a seed-tree node ([architecture §2](architecture.md#2-three-tiers-of-computation)).
- A level-of-detail mesh (a quadtree with vertex morphing) that consumes any height function.

**Water:** rivers from the flow network; an ocean from a wave spectrum by inverse FFT, with waves handed to roughness at distance.

**Sky** ([chapter](kb/05-sky.md)): a table-based atmosphere with the closed-form multiple-scattering term; ray-marched clouds from tiling 3D noise with temporal reprojection; aerial perspective over the terrain.

**Exit demo:** a 16 km by 16 km terrain that can be walked and flown over, with a river system that reaches the sea, under a sky that follows the sun, at interactive rates in a browser. **Measured:** slope against drainage area follows a power law with the exponent the erosion parameters predict; the rendered sky matches the reference model at fixed sun angles; two machines produce the same terrain under the determinism tier its contract declares ([architecture §5.5](architecture.md#55-a-third-determinism-tier-for-simulation)).

**Research spikes:** which stream-power solver fits a compute shader (the implicit ordering is sequential by nature); how a river crosses a tile boundary; fixed-point erosion.

**Main risks:** the non-local solve in a browser's time budget; divergence of iterated floating-point simulation between GPUs.

## M3 · Living world

*Layers 6 and 7. From here on the roadmap is a sketch.*

- **Placement** ([chapter](kb/06-life-and-placement.md)): blue-noise point sets with random access and a density map; instancing through indirect draws.
- **Vegetation:** trees grown by space colonisation; level of detail from individual to canopy statistics.
- **Ecosystems:** species distributed by slope, moisture, light and competition, first as a point function of the terrain's fields, later as a simulation.
- **Structures** ([chapter](kb/07-structures.md)): constraint-based synthesis from tiles; roads as paths of least cost over the terrain; a split grammar for buildings.

**Exit demo:** the M2 valley with forests that thin with altitude, a road that follows the river, and a settlement where the ground allows one.

**Research before build:** this layer is a different kind of software (grammars, solvers and growth on the CPU), and whether it lives in this repository is an open decision ([architecture §9](architecture.md#9-what-this-document-does-not-decide)).

## M4 · Planet

*Layer 8. The integration test of everything below, at a scale where precision is the first failure.*

- **The sphere** ([chapter](kb/08-planet.md)): a cube-sphere quadtree with split coordinates; rendering relative to the eye; a depth range from centimetres to the horizon.
- **Tectonics:** plates moving on the sphere, producing continents, ranges, ridges and island arcs, as the non-local solve that gives the planet its low frequencies.
- **Climate and biomes:** insolation, temperature, moisture transport and a biome classification, as fields the lower layers read.
- **Amplification:** the planet's coarse model handed down to the M2 terrain generators region by region ([architecture §6](architecture.md#6-crossing-a-scale)).
- **Atmosphere and ocean** as shells, seen from space and from the ground with one model.

**Exit demo:** one continuous camera move from orbit to standing on the ground, with no visible seam, jitter or change of model on the way.

**Research before build:** the planet chapter is a *first pass*. The tectonic and amplification papers have to be read in full, and the climate model chosen, before any design.

## M5 · Cosmos

*Layer 9. Statistical generation over the seed tree; almost no simulation.*

- **Stars** ([chapter](kb/09-cosmos.md)): masses from the initial mass function; luminosity, radius, temperature and colour from the mass; positions from a galaxy's density profile.
- **Planetary systems:** orbits as closed forms in time; the population of planets from published statistics, not from a formation simulation.
- **Galaxies:** disc, bulge and spiral structure from empirical profiles; dust and nebulae as layer-2 volumes of layer-1 noise.
- **Large-scale structure:** a random field with a prescribed power spectrum, which is layer 1's sparse-convolution noise with a different spectrum.
- **Level of detail by statistics:** a galaxy seen from outside is its profile; stars are resolved only inside the observer's cell.

**Exit demo:** a continuous zoom from a galaxy, through a star system, to the ground of one of its planets, running on a native WebGPU implementation.

**Research before build:** the cosmos chapter is a *first pass*, and most of its physics is recalled, not verified. Identity width ([architecture §5.3](architecture.md#53-the-seed-tree)) is decided at M1 with this milestone in mind, because it cannot be widened later without changing every generated world.

## Risks that span milestones

| Risk | Where it bites | Mitigation |
|---|---|---|
| Precision: `f32` only on the GPU | M1 (noise far from the origin), M4, M5 | Split coordinates and nested frames, decided at M1 |
| Non-local quantities on an unbounded world | M2, M4 | Solves run on seed-tree nodes with boundary conditions from the parent |
| Simulation diverges between GPUs | M2, M3, M4 | Fixed point, statistical agreement, or a canonical cache, declared per generator |
| The browser's time and memory budget | M2 onward | Tiered generators; caches that can be dropped; measured benchmarks per release |
| Output is API: a fix changes every existing world | All | Versioned generators; a change of output is a breaking change listed in the changelog |
| Scope | M3 onward | Each milestone is useful alone; M3, M4 and M5 can each be dropped or moved without invalidating the ones before |

## Not on this roadmap

Creatures and animation, audio, gameplay, networking, and any renderer: the library produces fields, maps, geometry and passes, and an engine draws them. Learned generators (diffusion terrain, learned noise, generated material graphs) are followed in the knowledge base and enter the roadmap only when one is measured running within a browser's budget.

## How this document changes

By pull request, like code. A milestone's scope changes when its research spike ends; the change records what was learned.
