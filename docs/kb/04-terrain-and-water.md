# 04 · Terrain and water

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

Landscapes: the height of the ground, how water moved over it to shape it, and the water that is on it now. This is the first layer where a point function is not enough, because what makes terrain look like terrain is non-local.

## Where the book left it

Musgrave's chapters: fBm and multifractal height fields, and the 1989 erosion pair (thermal weathering by a talus angle, hydraulic erosion by water and sediment transport on a grid), all offline. [Olsen 2004](olsen-2004.md) is the last step of that line: the same algorithms simplified until they fit a game's loading screen. The fault the whole line shares is that noise is statistically homogeneous and isotropic, and real terrain is neither: it is organised by drainage.

## State of the art

### A · Erosion as simulation, on the GPU

The **virtual pipe** model (shallow water on a grid). Each cell holds terrain height $b$, water depth $d$, suspended sediment $s$, and outflow flux to four neighbours. For the left neighbour, with pipe cross-section $A$, length $l$ and height difference $\Delta h_L = (b+d) - (b_L+d_L)$:

$$f_L \leftarrow \max\!\Big(0,\ f_L + \Delta t\, A\, \frac{g\,\Delta h_L}{l}\Big), \qquad \text{all four scaled by } K = \min\!\Big(1, \frac{d\, l_x l_y}{(f_L+f_R+f_T+f_B)\,\Delta t}\Big)$$

so that a cell never loses more water than it holds. The velocity field follows from the net flux, and the sediment transport capacity is

$$C = K_c\, \sin(\alpha)\, |\mathbf{v}|$$

with $\alpha$ the local tilt: where $s < C$ the bed dissolves, where $s > C$ sediment deposits, and $s$ is advected by $\mathbf{v}$. Every step is a local stencil, so it is a fragment or compute shader.

| Year | Work | Contribution | V |
|---|---|---|---|
| 1989 | Musgrave, Kolb, Mace. The Synthesis and Rendering of Eroded Fractal Terrains. SIGGRAPH | The baseline | ✓ |
| 2002 | Beneš, Forsbach. Visual Simulation of Hydraulic Erosion. WSCG | Layered data, the model Olsen optimises | ✓ |
| 2004 | Olsen. Realtime Procedural Terrain Generation | [Olsen 2004](olsen-2004.md) | ✓ |
| 2005 | Neidhold, Wacker, Deussen. Interactive Physically Based Fluid and Erosion Simulation. EG Workshop on Natural Phenomena | Interactive rates on the CPU | ○ |
| 2006 | Beneš, Těšínský, Hornyš, Bhatia. Hydraulic Erosion. Computer Animation and Virtual Worlds 17(2) | Erosion coupled to a 3D fluid solver | ○ |
| 2007 | Mei, Decaudin, Hu. Fast Hydraulic Erosion Simulation and Visualization on GPU. Pacific Graphics | The virtual-pipe model above, on the GPU; the most reimplemented terrain paper | ✓ |
| 2007 | Anh, Sourin, Aswani. Physically Based Hydraulic Erosion Simulation on Graphics Processing Unit. GRAPHITE | Same year, same direction | ✓ |
| 2008 | Št'ava, Beneš, Brisbin, Křivánek. Interactive Terrain Modeling Using Hydraulic Erosion. SCA | Multi-layer materials, several erosion processes, interactive authoring | ✓ |
| 2009 | Krištof, Beneš, Křivánek, Št'ava. Hydraulic Erosion Using Smoothed Particle Hydrodynamics. CGF | Lagrangian erosion | ✓ |
| 2024 | Nilles et al. 3D Real-Time Hydraulic Erosion Simulation using Multi-Layered Heightmaps. Eurographics | Overhangs and caves from stacked height layers | ✓ |
| 2024 | Jain, Benes, Cordonnier. Efficient Debris-flow Simulation for Steep Terrain Erosion. ACM TOG | The steep-slope regime the stream power law misses | ✓ |

### B · Landscape evolution: the stream power law

The step that removed the fault named above. Geomorphology models bedrock elevation $h$ under tectonic uplift $u$ and fluvial incision:

$$\frac{\partial h}{\partial t} = u - k\, A^m\, S^n \;(+\ \kappa \nabla^2 h)$$

with $A$ the upstream drainage area, $S$ the local slope, and typically $m/n \approx 0.5$ ($m = 0.5$, $n = 1$). $A$ is non-local: it is the reason valleys form connected, dendritic networks. With $n = 1$ and nodes ordered from outlet to source, the implicit update is $O(n)$ (Braun and Willett 2013), so a continent-sized map converges in seconds. At steady state $S = (u/k)^{1/n} A^{-m/n}$: slope is a power law of drainage area, which is measurable on real terrain and is the test a generated terrain should pass.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2013 | Braun, Willett. A very efficient O(n), implicit and parallel method to solve the stream power equation. Geomorphology 180 to 181 | The solver graphics borrowed | ○ |
| 2013 | Génevaux, Galin, Guérin, Peytavie, Beneš. Terrain Generation Using Procedural Models Based on Hydrology. ACM TOG (SIGGRAPH) | Generate the river network first, then the terrain around it | ✓ |
| 2016 | Cordonnier, Braun, Cani, Benes, Galin, Peytavie, Guérin. Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion. CGF | The stream power law in graphics; the user paints uplift | ✓ |
| 2017 | Cordonnier, Galin, Gain, Benes, Guérin, Peytavie, Cani. Authoring Landscapes by Combining Ecosystem and Terrain Erosion Simulation. ACM TOG | Vegetation and erosion as coupled layers | ✓ |
| 2018 | Cordonnier, Cani, Benes, Braun, Galin. Sculpting Mountains: Interactive Terrain Modeling Based on Subsurface Geology. IEEE TVCG | Folded strata under the surface | ✓ |
| 2019 | Cortial, Peytavie, Galin, Guérin. Procedural Tectonic Planets. CGF | Plate tectonics on a sphere producing continents and ranges; see [planet](08-planet.md) | ✓ |
| 2023 | Schott, Paris, Fournier, Guérin, Galin. Large-scale Terrain Authoring through Interactive Erosion Simulation. ACM TOG | Authoring in the uplift domain with interactive stream-power erosion; inverse: recover uplift from a DEM | ✓ |
| 2023 | Cordonnier, Jouvet, Peytavie, Braun, Cani, Benes, Galin, Guérin, Gain. Forming Terrains by Glacial Erosion. ACM TOG | U-shaped valleys, cirques, fjords | ✓ |
| 2024 | Jain, Kerbl, Gain, Finley, Cordonnier. FastFlow: GPU Acceleration of Flow and Depression Routing for Landscape Simulation. CGF | The non-local part (flow routing, lake filling) on the GPU | ✓ |
| 2024 | Tzathas, Gailleton, Steer, Cordonnier. Physically-based analytical erosion for fast terrain generation. CGF | Closed-form solutions of the erosion law instead of time stepping | ✓ |
| 2024 | Schott, Galin, Guérin, Peytavie, Paris. Terrain Amplification using Multi Scale Erosion. ACM TOG | Add erosion detail consistently across scales | ✓ |
| 2024 | Yang, Cordonnier, Cani, Perrenoud, Benes. Unerosion: Simulating Terrain Evolution Back in Time. CGF | Run the process backward | ✓ |
| 2026 | McDonald et al. Stochastic geomorphological transport for terrain erosion simulation. ACM TOG | Erosion as stochastic transport | ✓ |

### C · Authoring, examples, representation

| Year | Work | Contribution | V |
|---|---|---|---|
| 2007 | Zhou, Sun, Turk, Rehg. Terrain Synthesis from Digital Elevation Models. IEEE TVCG 13(4) | Patch-based synthesis from real elevation data guided by a sketch | ○ |
| 2009 | Gain, Marais, Straßer. Terrain Sketching. I3D | Silhouette and boundary strokes | ○ |
| 2009 | Peytavie, Galin, Grosjean, Mérillou. Arches: a Framework for Modeling Complex Terrains. CGF | Material stacks giving overhangs, arches, caves | ○ |
| 2010 | Hnaidi, Guérin, Akkouche, Peytavie, Galin. Feature Based Terrain Generation Using Diffusion Equation. CGF | Ridge and river curves diffused into a height field | ○ |
| 2015 | Génevaux, Galin, Peytavie, Guérin, et al. Terrain Modelling from Feature Primitives. CGF | A construction tree of terrain primitives | ○ |
| 2015 | Gain, Merry, Marais. Parallel, Realistic and Controllable Terrain Synthesis. CGF | GPU patch synthesis with constraints | ○ |
| 2016 | Guérin, Digne, Galin, Peytavie. Sparse Representation of Terrains for Procedural Modeling. CGF | Terrain as a sparse combination of dictionary atoms | ○ |
| 2019 | Paris, Galin, Peytavie, Guérin, Gain. Terrain Amplification with Implicit 3D Features. ACM TOG | Height field to implicit volume with overhangs | ○ |
| 2019 | Argudo, Galin, Peytavie, Paris, Gain, Guérin. Orometry-based Terrain Analysis and Synthesis. ACM TOG | Peaks, saddles and prominence statistics as the control | ○ |
| 2022 | Guérin, Peytavie, Masnou, Digne, Sauvage, Gain, Galin. Gradient Terrain Authoring. CGF | Edit in the gradient domain, solve a Poisson equation | ✓ |
| 2023 | Grenier, Guérin, Galin, Sauvage. Real-time Terrain Enhancement with Controlled Procedural Patterns. CGF | Phasor noise aligned to slope and flow adds erosion-like detail in a shader | ✓ |

### D · Learned terrain

| Year | Work | Contribution | V |
|---|---|---|---|
| 2017 | Guérin, Digne, Galin, Peytavie, Wolf, Benes, Martinez. Interactive Example-Based Terrain Authoring with Conditional Generative Adversarial Networks. ACM TOG | Sketch to terrain with a conditional GAN | ○ |
| 2023 | Lochner, Gain, Perche, Peytavie, Galin, Guérin. Interactive Authoring of Terrain using Diffusion Models. CGF | Diffusion with style and sketch control | ○ |
| 2023 | Terrain Diffusion Network: Climatic-Aware Terrain Generation with Geological Sketch Guidance. arXiv 2308.16725 | Multi-level denoising for structure and detail | ✓ |
| 2024 | EarthGen: Generating the World from Top-Down Views. arXiv 2409.01491 | Cascaded super-resolution diffusion over many scales | ✓ |
| 2025 | TerraFusion: Joint Generation of Terrain Geometry and Texture Using Latent Diffusion Models. arXiv 2505.04050 | Height and colour generated together | ✓ |
| 2025 | InfiniteDiffusion: Bridging Learned Fidelity and Procedural Utility for Open-World Terrain Generation. arXiv 2512.08309 | Diffusion with the properties of a noise function: seeded, unbounded, random access | ✓ |
| 2026 | Plate-Local River Generation: Deterministic, Terrain-Aware, Downhill-Flowing Rivers for Infinite Procedural Worlds. arXiv 2610.00301 | Coherent river networks without a fixed domain | ✓ |

The open problem section D and the 2026 river paper both address: **a non-local quantity (drainage area) on an unbounded domain evaluated by random access.** Noise has random access and no drainage; simulation has drainage and a fixed domain.

The [architecture](../architecture.md#2-three-tiers-of-computation) takes the position that the domain should come from the world's own hierarchy: a non-local solve runs on a node (a basin, a plate) whose boundary its parent fixes.

### E · Water

**The ocean** is the best-behaved generator in this chapter, because it is a noise with a prescribed spectrum whose time evolution has a closed form. For a wave vector $\mathbf{k}$ the surface is a sum of plane waves,

$$h(\mathbf{x},t) = \sum_{\mathbf{k}} \tilde h(\mathbf{k},t)\, e^{i\mathbf{k}\cdot\mathbf{x}}, \qquad \tilde h(\mathbf{k},t) = \tilde h_0(\mathbf{k})\, e^{i\omega t} + \tilde h_0^*(-\mathbf{k})\, e^{-i\omega t}, \qquad \omega^2 = g\,|\mathbf{k}| \tanh(|\mathbf{k}| D)$$

with $D$ the depth ($\omega^2 = g|\mathbf{k}|$ in deep water) and $\tilde h_0$ drawn as Gaussian random amplitudes scaled by the square root of an oceanographic spectrum. The state at any $t$ is computed directly from the initial amplitudes, so the ocean has random access in time, and one inverse FFT gives a tile that repeats seamlessly. Horizontal displacement by the same transform sharpens the crests (the "choppy" Gerstner form). Seen from far away the waves are not resolved and become roughness: the slope variance of the spectrum above the footprint frequency (Bruneton et al. 2010), which is the rule of [material](03-material.md), section B, again.

**Rivers and lakes** come from the flow network of section B: drainage area gives discharge, discharge gives width and depth. The open problem of section D is the river's problem above all.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2001 | Tessendorf. Simulating Ocean Water. SIGGRAPH course | The baseline: an inverse FFT of a wave spectrum, $h(\mathbf{x},t) = \sum_{\mathbf{k}} \tilde h(\mathbf{k},t)\, e^{i\mathbf{k}\cdot\mathbf{x}}$ with $\omega^2 = g|\mathbf{k}|$ | ○ |
| 2004 | Finch. Effective Water Simulation from Physical Models. GPU Gems 1 | Sums of Gerstner waves in a vertex shader | ○ |
| 2006 | Fréchot. Realistic Simulation of Ocean Surface Using Wave Spectra. GRAPP | Oceanographic parametric spectra sampled correctly for either Gerstner sums or the Fourier method | ✓ |
| 2007 | Yuksel, House, Keyser. Wave Particles. SIGGRAPH | Interactive waves from moving objects | ○ |
| 2010 | Bruneton, Neyret, Holzschuch. Real-Time Realistic Ocean Lighting Using Seamless Transitions from Geometry to BRDF. CGF | Waves become roughness with distance: filtering done right | ○ |
| 2015 | Horvath. Empirical Directional Wave Spectra for Computer Graphics. DigiPro | Which oceanographic spectrum to use and why | ○ |
| 2018 | Jeschke, Skřivan, Müller-Fischer, Chentanez, Macklin, Wojtan. Water Surface Wavelets. ACM TOG | Wave energy in a space-direction-wavelength grid; waves that interact with boundaries | ✓ |
| 2019 | Park et al. Realistic simulation of mixed sea using multiple spectrum-based wave systems. *SIMULATION* | Wind sea and swell as separate wave systems with smooth transitions between sea states | ✓ |
| 2024 | Donatini et al. Physically accurate real-time synthesis of ocean waves for maritime simulators. *Applied Ocean Research* | The Fourier method checked for physical accuracy: the spectrum is measured back from the synthesised sea | ✓ |
| 2025 | Xue et al. Real-Time Interactive Hybrid Ocean: Spectrum-Consistent Wave Particle-FFT Coupling. arXiv | A global FFT ocean with local wave-particle patches around objects, under one spectrum | ✓ |
| 2025 | Algis et al. Arc Blanc: a real time ocean simulation framework. arXiv | How the published building blocks connect into one simulator, with solid and fluid coupling | ✓ |

Level of detail for the terrain mesh (clipmaps, CDLOD, voxels) is a rendering concern and is in the [real-time substrate](realtime-substrate.md).

## In the library

Nothing is built. The plan ([roadmap, M2](../roadmap.md#m2--landscape)) follows the three tiers:

| Tier | Generators | Extent |
|---|---|---|
| Point | Height from fractals with analytic derivatives; derivative-damped fBm; phasor detail aligned to slope and flow | Unbounded |
| Local | Thermal erosion; virtual-pipe hydraulic erosion | A tile with a halo |
| Non-local | Flow routing, depression filling, the stream power law; river and lake extraction | A seed-tree node |
| Point in time | A spectral ocean with a displacement and a slope-variance output | A periodic tile |

**Tests that exist in the literature and cost one pass over a height map:** Olsen's erosion score, the coefficient of variation of slope ([source note](olsen-2004.md)); the slope-area power law of section B, whose exponent the erosion parameters predict; orometric statistics (peaks, saddles, prominence) against real elevation data; for the ocean, the spectrum measured back from the synthesised surface (Donatini et al. 2024).

## Open problems

- **Drainage on an unbounded domain with random access.** Section D. The candidate answers are learned (2025), plate-local (2026) and analytic (2024); none is settled.
- **A stream-power solver for a compute shader.** The linear-time implicit method orders nodes from outlet to source, which is sequential; the GPU formulations (2024) trade that order for iterations.
- **Determinism of iterated erosion** across GPUs ([architecture §5.5](../architecture.md#55-a-third-determinism-tier-for-simulation)).
- **Coasts.** Where a height field meets an ocean: shoaling, breaking and foam are outside the spectral model.
- **Overhangs.** A height field has none; layered height maps (2024) and implicit amplification (2019) are the two routes, and the second belongs to [shape](02-shape.md).
