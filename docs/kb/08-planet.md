# 08 · Planet

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). **This chapter is a first pass.** The records marked `✓` were confirmed in an index; none of the papers has been read in full, and the physics in sections C and D is recalled. It is enough to plan with and not enough to design from.

## Scope

A whole world as one object: a sphere that can be seen from orbit and walked on, whose continents, mountain ranges, climate and biomes have causes, and whose detail at the ground is consistent with its shape from space. It is the integration test of every layer below, at a scale where numerical precision is the first thing to fail.

## Where the book left it

Musgrave's closing chapter builds a planet as one multifractal function evaluated on a sphere, with the octave count following the distance to the viewer and double precision on the CPU carrying the zoom. Continents are a threshold on noise: statistically plausible coastlines with no plates, no drainage and no climate behind them (○ on the details).

## State of the art

### A · The sphere

A height function on a sphere needs a parameterisation for its level-of-detail structure even when the function itself does not: three-dimensional noise evaluated at the surface point has no seams and no poles. The common choice is the **cube sphere**: six quadtrees, a face point $(u, v) \in [-1,1]^2$ mapped to $\mathbf{p} = (u, v, 1)/\sqrt{1 + u^2 + v^2}$. The solid angle covered by a face element is

$$d\Omega = \frac{du\,dv}{(1 + u^2 + v^2)^{3/2}}$$

so cells at a face centre are $3^{3/2} \approx 5.2$ times larger than at a corner. Warping the face coordinate by $u = \tan(\tfrac{\pi}{4} s)$ brings the ratio down to $\sqrt{2} \approx 1.41$. Alternatives in the table below: an equal-area hierarchical grid (HEALPix), and clipmaps applied to an ellipsoid in three stitched partitions.

### B · Level of detail and precision

From an altitude $h$ above a sphere of radius $R$ the horizon is at $\sqrt{2Rh + h^2}$: under 5 km for a standing observer on an Earth-sized planet, 2,300 km from a 400 km orbit. Resolving one metre on a face 10,000 km across takes 23 quadtree levels; the same generator must answer at every one of them, which is the footprint argument of the [layer contract](../architecture.md#4-the-layer-contract).

Precision fails before performance does. In planet-centred metres a single float resolves half a metre at the surface ([substrate](00-substrate.md), section C). The published answers are relative-to-eye rendering with the camera position kept in high precision on the CPU; computing the surface position relative to the viewer inside the shader, by a series expansion (2025) or by generating the ellipsoidal grid on the fly with sub-pixel error (2015); and a hierarchy of local frames. Depth needs the same care: a perspective depth buffer spends its precision near the camera, and a view from the ground to the horizon wants a reversed floating-point or logarithmic depth (○).

| Year | Work | Contribution | V |
|---|---|---|---|
| 2006 | Clasen, Hege. Terrain Rendering using Spherical Clipmaps. Eurographics (EuroVis) | Clipmaps on a sphere: a static vertex set displaced by a height texture, sampled by view position | ✓ |
| 2009 | Kooima, Leigh, Johnson, Roberts, SubbaRao, DeFanti. Planetary-Scale Terrain Composition. *IEEE TVCG* | Composing unregistered planetary height and image data on the GPU; correct rendering at scales approaching one metre | ✓ |
| 2011 | Cozzi, Ring. *3D Engine Design for Virtual Globes*. CRC Press | The reference on precision, depth and ellipsoid tiling | ○ |
| 2012 | Westerteiger et al. Spherical Terrain Rendering using the hierarchical HEALPix grid. Dagstuhl | A quadtree over an equal-area parameterisation with no singularities; applied to Mars | ✓ |
| 2015 | Dimitrijević, Rančić. Ellipsoidal Clipmaps: A planet-sized terrain rendering algorithm. *Computers & Graphics* | Geometry clipmaps on an ellipsoid in three partitions, the grid generated in the vertex shader with sub-pixel precision in single floats | ✓ |
| 2022 | Kühnert. Methods for Automated Creation and Efficient Visualisation of Large-Scale Terrains based on Real Height-Map Data. Thesis | A GPU quadtree triangulation with seamless morphing, and a chunked clipmap for paging | ✓ |
| 2022 | Masood et al. High-performance virtual globe GPU terrain rendering using game engine. *Computer Animation and Virtual Worlds* | Patch culling and tessellation for a globe inside a game engine | ✓ |
| 2023 | Dimitrijević et al. High-performance Ellipsoidal Clipmaps. *Graphical Models* | Fewer levels, block culling in geographic space, mesh shaders | ✓ |
| 2025 | Kühnert. High-Precision Planetary Terrain Rendering with Real-World Data on Ellipsoidal Surfaces for Interactive Visualization. Thesis | A Taylor expansion for surface positions relative to the viewer, and a hierarchy of coordinate transformations; open-source implementation | ✓ |
| 2026 | Abouagour et al. Spherical Hermite Maps. arXiv | Values and derivatives stored in a padded cube map: bicubic quality and analytic normals from four samples; used for procedural planets | ✓ |

### C · Where continents come from

The line of work that replaces a threshold on noise by a cause. Plates are rigid caps moving on the sphere; a rigid motion on a sphere is a rotation about an axis through the centre, so a plate's velocity field is $\mathbf{v}(\mathbf{p}) = \boldsymbol{\omega} \times \mathbf{p}$ (○). What happens at a boundary depends on the relative velocity and on the kind of crust: plates that separate create new oceanic crust at a ridge; an oceanic plate meeting another subducts, with a trench and a volcanic arc; continents that collide thicken into a mountain range. Oceanic crust sinks as it ages and cools, roughly as the square root of its age (○), which gives ocean floors their shape with no noise at all.

Cortial et al. (2019) capture these phenomena procedurally, without a physical simulation of the mantle, under interactive control of the plates, and then amplify the coarse planet with procedural or real elevation detail. Their second paper (2020) is the hand-over to the ground: a subdivision on the GPU that turns low-resolution maps of elevation, water bodies and landform type into a hydrologically consistent planet in real time. Read together they are one answer to the [amplification](../architecture.md#6-crossing-a-scale) question at this scale.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2006 | Jarocha-Ernst. Creating landscapes with simulated colliding plates. Master's thesis, Rochester Institute of Technology | Colliding plates as a meshless physical simulation | ✓ |
| 2012 | Viitanen. Physically Based Terrain Generation: Procedural Heightmap Generation Using Plate Tectonics. Thesis | A plate model simple enough for a hobbyist, with a widely reused implementation | ✓ |
| 2018 | Cordonnier, Cani, Benes, Braun, Galin. Sculpting Mountains: Interactive Terrain Modeling Based on Subsurface Geology. *IEEE TVCG* | Plates and folded strata under interactive control, uplift and erosion simulated together | ✓ |
| 2018 | Müller et al. GPlates: Building a Virtual Earth Through Deep Time. *Geochemistry, Geophysics, Geosystems* | The open-source reference for real plate reconstructions: what plate kinematics data look like | ✓ |
| 2019 | Cortial, Peytavie, Galin, Guérin. Procedural Tectonic Planets. *CGF* | Continents, ridges, ranges and island arcs from plate motion, procedurally | ✓ |
| 2020 | Cortial et al. Real-time hyper-amplification of planets. *The Visual Computer* | Controlled subdivision from coarse control maps to a detailed, hydrologically consistent planet on the GPU | ✓ |
| 2020 | Cortial. Synthèse de terrain à l'échelle planétaire. Doctoral thesis, Lyon | Both of the above in full: a planet at scale 1:1 from tectonics and amplification | ✓ |
| 2025 | Comparative Analysis of Procedural Planet Generators. arXiv 2510.24764 | Two real-time generators compared in one engine | ✓ |
| 2026 | Davis. Plate-Local River Generation. arXiv 2610.00301 | Rivers generated and cached per plate, with guaranteed downhill flow; see [terrain and water](04-terrain-and-water.md) | ✓ |

### D · Climate and biomes

What decides which landscape a region gets. The inputs are astronomical (the star's light, the orbit, the axial tilt: parameters from [cosmos](09-cosmos.md)) and geographic (latitude, altitude, distance to the sea, the relief upwind). A minimal model, all of it recalled (○):

- **Temperature** falls with latitude, as the annual mean insolation does, and with altitude at the lapse rate, about 6.5 K per kilometre in the Earth's standard atmosphere.
- **Moisture** follows the circulation: rising air and rain near the equator and around 60° of latitude, sinking dry air around 30°; and it follows relief, with rain on the windward side of a range and a shadow behind it.
- **A biome** is then a lookup in temperature and precipitation (the Köppen classification, Holdridge's life zones, Whittaker's diagram).

| Year | Work | Contribution | V |
|---|---|---|---|
| 2017 | Argudo et al. Coherent multi-layer landscape synthesis. *The Visual Computer* | Elevation, vegetation density and soil type synthesised together from exemplars | ✓ |
| 2020 | Fischer et al. AutoBiomes: procedural generation of multi-biome landscapes. *The Visual Computer* | Procedural terrain, elevation data and a simplified climate simulation combined into plausible biome distributions | ✓ |
| 2023 | Terrain Diffusion Network: Climatic-Aware Terrain Generation with Geological Sketch Guidance. arXiv 2308.16725 | A learned terrain model conditioned on climate | ✓ |

### E · Shipped precedents (all ○)

*No Man's Sky* (McKendrick, *Continuous World Generation in No Man's Sky*, GDC 2017): voxel planets from layered noise, generated around the player. Outerra and Space Engine: whole planets from orbit to ground from fractal refinement, the first also the source of a widely used logarithmic depth technique. *Elite Dangerous* and *Kerbal Space Program*: real-scale and reduced-scale planets on quadtree spheres.

## In the library

Nothing is built. The sketch ([roadmap, M4](../roadmap.md#m4--planet)):

- **A cube-sphere quadtree with split coordinates**, each node a seed-tree node, and the terrain generators of [layer 4](04-terrain-and-water.md) evaluated on it unchanged.
- **Tectonics as the planet's non-local solve**: computed once per planet at coarse resolution, cached, and a function of the planet's identity.
- **Climate as fields** (temperature, moisture, a biome index) that the layers below read.
- **One atmosphere and one ocean model** from orbit to ground ([sky](05-sky.md), [terrain and water](04-terrain-and-water.md)).

**Tests:** continuity of every field across cube faces and edges; position jitter at the surface below one pixel at every altitude; the distribution of elevation, which on a planet with plates is bimodal (continents and ocean floors) where a noise planet's is not.

## Open problems

- **Read the sources.** Section C rests on abstracts.
- **Which parameterisation**, and whether the choice can stay inside the level-of-detail structure so that generators never see it.
- **The cost of tectonics** as a cached solve in a browser, and its determinism ([architecture §5.5](../architecture.md#55-a-third-determinism-tier-for-simulation)).
- **Rivers across faces and plates**: the drainage problem of [terrain and water](04-terrain-and-water.md) on a closed surface, where every river must end in a sea or a lake.
- **How little climate is enough.** The model above is a lookup; whether it produces deserts and rainforests in believable places without simulating circulation.
- **Other worlds**: gas giants, ice, airless cratered bodies, rings. Each is a different generator behind the same interface; craters in particular are a point process ([life and placement](06-life-and-placement.md)) with a known size distribution.
