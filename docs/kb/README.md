# Knowledge base

The state of procedural texturing and modelling **after** Ebert, Musgrave, Peachey, Perlin and Worley, *Texturing and Modeling: A Procedural Approach* (3rd edition, Morgan Kaufmann, 2003), organised by the layers of the [architecture](../architecture.md). The book is the baseline: every chapter starts from where it stopped. The order in which the library builds on these chapters is the [roadmap](../roadmap.md).

This is a working bibliography with the equations a library needs, not a survey. It records what was checked and what was only remembered, and it says so on every row.

## Chapters

| | Chapter | Scope | State of the literature pass |
|---|---|---|---|
| 0 | [Substrate](00-substrate.md) | Hashing, seed trees, coordinates and precision | Verified: 34 of 36 records confirmed; the counter-based generator, splittable generator and WGSL arithmetic sources read in full |
| 1 | [Signal](01-signal.md) | Lattice noise, fractals, spectral control, by-example noise, filtering | Verified: most records confirmed |
| 2 | [Shape](02-shape.md) | Signed distance fields, sphere tracing, implicit modelling, volumes | Verified: 33 of 34 records confirmed; the sphere-tracing accelerations read in full; segment tracing not yet read |
| 3 | [Material](03-material.md) | By-example synthesis, the physically based target, material graphs and their inversion | Verified: 43 of 47 records confirmed; tiling and blending and the roughness filtering sources read |
| 4 | [Terrain and water](04-terrain-and-water.md) | Erosion, landscape evolution, authoring, learned terrain, rivers and oceans | Verified for terrain; water partial |
| 5 | [Sky](05-sky.md) | Atmosphere, clouds, weather, light | Verified: 50 of 51 records confirmed; the table-based atmosphere model read in full |
| 6 | [Life and placement](06-life-and-placement.md) | Point processes, plants, ecosystems | Partial |
| 7 | [Structures](07-structures.md) | Grammars, roads and cities, constraint-based synthesis | Recalled: needs a verified pass |
| 8 | [Planet](08-planet.md) | Spherical level of detail and precision, tectonics, climate and biomes | **First pass**: records confirmed, papers not yet read |
| 9 | [Cosmos](09-cosmos.md) | Stars, planetary systems, galaxies, large-scale structure | **First pass**: thin literature, physics recalled |
| | [Real-time substrate](realtime-substrate.md) | WebGPU, shading languages, level of detail, delivery | Partial |
| | [Authoring and control](authoring-and-control.md) | Whole-world generators, tools, programs written by language models | Partial |
| | [Books and surveys](books-and-surveys.md) | The shelf after 2003; adjacent fields | Mostly recalled |
| | [Olsen 2004](olsen-2004.md) | A source note: the report this knowledge base started from | Read in full |

## The shape of a chapter

1. **Scope**: what the layer produces and for whom.
2. **Where the book left it**: the 2003 baseline, in a paragraph.
3. **State of the art**: the lines of work since, with the equations that define them and a table of references.
4. **In the library**: what is built, against which clause of the [layer contract](../architecture.md#4-the-layer-contract), and what is planned.
5. **Open problems**: what is unsolved in the literature or undecided here.

## Marking

Every reference row ends in a column `V`:

- `✓` **verified.** Either read in full (the row says so), or its title, first author (where the index shows one), venue and year were confirmed against a bibliographic index in December 2026. Co-authors beyond the first are recalled even on a `✓` row. On a row confirmed through the arXiv index, the confirmed facts are the title, the arXiv id and the date; an author or a conference named beside them is recalled.
- `○` **recalled** from memory and not re-checked. Title, authors, venue and year are believed right. Confirm before citing.

Two limits on what `✓` means. It says the record exists as described, **not that the paper was read**: unless a row says "read in full", its summary comes from the abstract. And no DOI or URL is given unless it was seen.

A chapter marked *first pass* in the table above must be brought to the same standard as chapter 1 before a design depends on it.

## What changed since 2003, in one table

| Theme | 2003 (the book) | Now |
|---|---|---|
| Randomness | A 256-entry permutation table; `fract(sin(...))` in early shaders | Integer hashes evaluated in the shader, tested statistically and bit-identical across GPUs (2020) |
| Noise | Perlin gradient noise, fBm and multifractals, Worley cells; quality judged by eye | Noise specified by its power spectrum (Gabor, 2009), by its phase (phasor, 2019), or by an exemplar (2012 to 2018); filtering is part of the definition |
| Geometry | Hypertextures and implicit models rendered offline | Signed distance fields sphere-traced in a fragment shader (2008), shipped in games (2015 to 2018), and learned (2019 on) |
| Texture | Hand-written shaders in RenderMan SL | Node graphs (Substance, MaterialX, OSL) on a physically based shading model; graphs are differentiable and recoverable from a photograph (2019 to 2025) |
| Terrain | fBm plus thermal and hydraulic erosion, offline | Erosion on the GPU at interactive rates (2007), landscapes derived from uplift and the stream power law (2016), authoring in the uplift or gradient domain (2022, 2023), diffusion models that tile without bound (2025) |
| Sky and water | Volumetric gases ray-marched offline; no ocean | Precomputed atmospheric scattering (2008) reduced to small tables (2020); noise-modelled ray-marched clouds (2015); spectral oceans (2001) with interaction (2018) |
| Planet | One fractal function on a sphere, evaluated in double precision | Plates moved on the sphere, then amplified to ground detail on the GPU (2019, 2020); clipmaps on an ellipsoid with sub-pixel precision in single floats (2015) |
| Cosmos | Not covered | Galaxies from empirical profiles and procedural noise (2014); otherwise published as theses and tools, not as research |
| Machine | CPU, offline renderer, a few programmable GPUs | Compute shaders in every major browser (WebGPU, 2023 to 2025) |
| Authoring | A programmer writes the procedure | The procedure is inferred from examples, optimised by gradient descent, or written by a language model (2023 to 2026) |

## Reading path

Fourteen items, in order. The first twelve cover layers 0 to 7; the last two open the upper layers.

1. Lagae et al. 2010, *A Survey of Procedural Noise Functions* ([signal](01-signal.md)): the direct sequel to the book's noise chapters.
2. Gustavson 2005, *Simplex noise demystified*, then McEwan et al. 2012 and Gustavson and McEwan 2022 for the shader forms ([signal](01-signal.md)); Jarzynski and Olano 2020 for the hash underneath ([substrate](00-substrate.md)).
3. Lagae et al. 2009 (Gabor noise) and Tricard et al. 2019 (phasor noise) ([signal](01-signal.md)).
4. Heitz and Neyret 2018, histogram-preserving blending ([signal](01-signal.md), [material](03-material.md)).
5. Quilez's articles on distance functions, smooth minimum, domain warping and noise derivatives ([shape](02-shape.md)).
6. Galin et al. 2019, *A Review of Digital Terrain Modeling* ([terrain and water](04-terrain-and-water.md)): the terrain equivalent of item 1.
7. Mei et al. 2007 (GPU hydraulic erosion), then Cordonnier et al. 2016 and Schott et al. 2023 (stream power) ([terrain and water](04-terrain-and-water.md)).
8. Losasso and Hoppe 2004 (geometry clipmaps) and Strugar 2009 (CDLOD) ([real-time substrate](realtime-substrate.md)).
9. Burley 2012 and Karis 2013, the physically based shading model every material graph targets ([material](03-material.md)).
10. Hillaire 2020 (atmosphere) and Schneider and Vos 2015 (clouds) ([sky](05-sky.md)).
11. Smelik et al. 2014 (survey of procedural modelling for virtual worlds) and Raistrick et al. 2023 (Infinigen) ([structures](07-structures.md), [authoring and control](authoring-and-control.md)).
12. Ritchie et al. 2023, *Neurosymbolic Models for Computer Graphics* ([books and surveys](books-and-surveys.md)): where authoring is heading.
13. Cozzi and Ring 2011 for precision at planetary scale, then Cortial et al. 2019 and 2020 for a planet built from plates and amplified to the ground ([planet](08-planet.md)).
14. Groeneboom and Dahle 2014 for a galaxy as profiles plus procedural noise ([cosmos](09-cosmos.md)).

## Adding to it

- A new reference goes in the table of the chapter it belongs to, with its mark. Put `○` unless you checked the record.
- A claim about what the library does belongs in the chapter's *In the library* section and must match the code and its decision records.
- Equations are written so that they can be implemented from the page: define every symbol, give units from layer 3 upward.
