# Real-time substrate: the platform, level of detail, delivery

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

A cross-cutting chapter: what the machine can run decides which parts of every layer are practical. It records the platform and the rendering-side techniques a generator must fit into; it is not a design.

## The platform

### WebGPU availability

✓ From the web.dev article *WebGPU is now supported in major browsers* (dated November 2025; not re-checked against the implementation-status page for changes during 2026):

| Browser | Status |
|---|---|
| Chrome, Edge | Shipped on Windows (Direct3D 12), macOS and ChromeOS; first shipped in version 113 (2023, ○) |
| Firefox | Windows from version 141; macOS 26 on Apple silicon from version 145; Linux, Android and Intel Macs in progress at the article's date |
| Safari | Version 26 on macOS 26, iOS 26, iPadOS 26 and visionOS 26 |

Not re-checked: the state of Firefox on Linux and Android, and of Chrome on Android and Linux, in December 2026.

### What WebGPU adds over WebGL 2 (all ○)

| Capability | Why it matters here |
|---|---|
| Compute shaders, storage buffers and textures | Erosion ([terrain and water](04-terrain-and-water.md) A), flow routing (B, in part), tiled noise baking, cloud and atmosphere tables ([sky](05-sky.md)) run as compute passes; in WebGL 2 each needed a render-to-texture workaround |
| WGSL with 32-bit integers and bit operations | Integer hashing ([signal](01-signal.md)) is exact and portable |
| Indirect draws, render bundles | Instanced vegetation and placement ([life and placement](06-life-and-placement.md)) |
| Explicit pipelines and bind groups | Predictable cost; shader variants compile ahead of use |

Limits to design against: no 64-bit floats in shaders (planet-scale precision needs relative-to-eye or split coordinates, [books and surveys](books-and-surveys.md), Cozzi and Ring); no geometry or tessellation stages (level of detail is done by instancing grids, as in CDLOD and clipmaps); per-device limits on storage texture formats and on buffer sizes.

### Shading languages and portability (all ○)

- **WGSL** is WebGPU's language. **Naga** (Rust) and **Tint** (C++) translate between WGSL, SPIR-V, HLSL, MSL and GLSL, so one shader source can serve the browser and a native build.
- **wgpu** (Rust) and **Dawn** (C++) are the two WebGPU implementations; both are usable as native libraries. A library written against WebGPU therefore also runs outside the browser, which is the path from a web demo to a game.
- **three.js** has a WebGPU renderer and a node-based shading language (TSL) that compiles to WGSL or GLSL; **Babylon.js** supports WebGPU as well. A procedural library can be engine-neutral (functions that return WGSL and the maps) and still plug into these.
- **WebGL 2** remains the fallback. Everything in [signal](01-signal.md) and the per-pixel tier of [terrain and water](04-terrain-and-water.md) runs there; the simulation tiers do not, without workarounds.

## Level of detail for a height function

Generation and level of detail are separable: every scheme below consumes any function that returns a height for a position and a footprint. The spherical variants are in [planet](08-planet.md).

| Year | Work | Contribution | V |
|---|---|---|---|
| 2002 | Ulrich. Rendering Massive Terrains using Chunked Level of Detail Control. SIGGRAPH course | Static chunk quadtree | ○ |
| 2003 | Cignoni, Ganovelli, Gobbetti, Marton, Ponchio, Scopigno. BDAM: Batched Dynamic Adaptive Meshes. CGF | Batched triangle patches; the planet-sized variant the same year | ○ |
| 2004 | Losasso, Hoppe. Geometry Clipmaps: Terrain Rendering Using Nested Regular Grids. SIGGRAPH | $L$ nested $n \times n$ grids centred on the viewer, each twice as coarse; detail can be synthesised | ○ |
| 2005 | Asirvatham, Hoppe. Terrain Rendering Using GPU-Based Geometry Clipmaps. GPU Gems 2 | The vertex-texture implementation | ○ |
| 2007 | Geiss. Generating Complex Procedural Terrains Using the GPU. GPU Gems 3 | A 3D density function, marching cubes on the GPU, triplanar texturing | ○ |
| 2007 | Andersson. Terrain Rendering in Frostbite Using Procedural Shader Splatting. SIGGRAPH course | Material layers decided procedurally in the shader | ○ |
| 2008 | Tevs, Ihrke, Seidel. Maximum Mipmaps for Fast, Accurate, and Scalable Dynamic Height Field Rendering. I3D | Ray-march a height field through a max-pyramid | ○ |
| 2009 | Strugar. Continuous Distance-Dependent Level of Detail for Rendering Heightmaps (CDLOD). JGT 14(4) | Quadtree with vertex morphing in the shader; the simplest robust scheme | ○ |
| 2010 | Lengyel. Voxel-Based Terrain for Real-Time Virtual Simulations. PhD dissertation, UC Davis | The Transvoxel algorithm: crack-free transitions between voxel resolutions | ○ |
| 2020 | Dupuy. Concurrent Binary Trees (with application to longest edge bisection). PACMCGIT (HPG) | Adaptive subdivision entirely on the GPU | ○ |
| 2021 | Karis, Stubbe, Wihlidal. A Deep Dive into Nanite Virtualized Geometry. SIGGRAPH course | Cluster-hierarchy geometry that changed what "terrain mesh" means | ○ |
| 2022 | Kühnert. Methods for Automated Creation and Efficient Visualisation of Large-Scale Terrains based on Real Height-Map Data. Thesis | A GPU quadtree triangulation with seamless morphing, and a chunked clipmap for paging terrain data | ✓ |

Shipped systems, as talks (all ○): *Continuous World Generation in No Man's Sky* (McKendrick, GDC 2017); *GPU-Based Procedural Placement in Horizon Zero Dawn* (van Muijden, GDC 2017); *Ghost Recon Wildlands: Terrain Tools and Technology* (GDC 2017); *Terrain Rendering in Far Cry 5* (GDC 2018). Quilez's 4 KB demo *Elevated* (2009) shows the fBm with analytic derivatives that damps octaves on steep slopes, $a \mathrel{+}= b\,n/(1 + |\mathbf{d}|^2)$, an erosion look at the price of noise.

## Sampling for rendering

Not texture noise, but the same toolbox, and what a stochastic generator's output is finally filtered by.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2016 | Georgiev, Fajardo. Blue-noise Dithered Sampling. SIGGRAPH talk | Distribute Monte Carlo error as blue noise in screen space | ○ |
| 2022 | Wolfe, Morrical, Akenine-Möller, Ramamoorthi. Spatiotemporal Blue Noise Masks. EGSR | Masks that are blue in space and time | ○ |
| 2023, 2024 | Fajardo, Wronski, Salvi, Pharr. Stochastic Texture Filtering (arXiv); Pharr et al. Filtering After Shading with Stochastic Texture Filtering. PACMCGIT (I3D) | Filter after the non-linear shading function, one stochastic tap per pixel | ○ |
| 2024 | Donnelly, Wolfe, Bütepage, Valdés. Filter-Adapted Spatio-Temporal Sampling for Real-Time Rendering. PACMCGIT (I3D); arXiv 2310.15364 | Noise optimised for the denoising filter that follows it | ✓ |

Texture delivery (virtual texturing, triplanar mapping) is in [material](03-material.md), section E.

## What it means for the library

- **Two kinds of code.** Pure functions (noise, distance fields, material operators) that exist once and compile wherever a shader runs, and passes (erosion, tables, baking) that need compute and take the device from the caller ([ADR 0001](../adr/0001-engine-neutral-core.md)).
- **The reference implementation is what makes the shader testable**: the same seed must give the same value within a stated tolerance ([ADR 0002](../adr/0002-determinism.md)).
- **Caches are disposable.** Whatever a pass produces can be dropped and recomputed from the seed tree; streaming is a policy over that, not state.
- **Learned components are out of reach until measured.** Nothing here verifies that a diffusion model runs acceptably in a browser.

## Open problems

- **The implementation-status of WebGPU** on the platforms the availability table leaves open.
- **Conformance on real hardware and on a native implementation**; today the shaders are checked on a software adapter only.
- **A budget.** Milliseconds and megabytes per layer on a reference device, without which "real time" is not a testable claim.
