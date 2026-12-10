# 06 · Life and placement

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

Where things are and how they grew: point sets with controlled spacing and density, plants as grown structures, and ecosystems as populations competing for light, water and space. The layer reads the fields of the layers below (slope, moisture, sunlight) and returns instances.

## Where the book left it

L-systems for plants (Prusinkiewicz and Lindenmayer) are assumed, not developed. There is no treatment of where to put ten thousand trees.

## State of the art

### A · Point processes

A placement is a point process. Three properties matter: its **density** $\rho(\mathbf{x})$, its **spacing** (a minimum distance $r$, which gives a blue-noise spectrum: no energy at low frequencies, so no visible clumps or holes), and **random access** (the points in a region computed without their neighbours).

- **Poisson-disk sampling** enforces $|\mathbf{x}_i - \mathbf{x}_j| \ge r$. The pair correlation function $g(d)$ is zero below $r$ and settles to one, which is the test for it. Bridson's algorithm is linear in the number of points but sequential and bounded.
- **Variable density** follows from $r(\mathbf{x}) \propto \rho(\mathbf{x})^{-1/2}$ in two dimensions.
- **Random access** comes from a hashed lattice: each cell of the [layer-0](00-substrate.md) hash holds a fixed number of candidates at hashed offsets, kept with probability $\rho(\mathbf{x})/\rho_{\max}$ (thinning of a Poisson process). This is unbounded and exact in density but has no minimum distance; a jittered grid recovers part of the spacing, and recursive tile sets (Kopf et al. 2006) recover all of it at any zoom.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2006 | Kopf, Cohen-Or, Deussen, Lischinski. Recursive Wang Tiles for Real-Time Blue Noise. ACM TOG | Infinite, zoomable blue-noise point sets | ○ |
| 2007 | Bridson. Fast Poisson Disk Sampling in Arbitrary Dimensions. SIGGRAPH sketch | The $O(n)$ algorithm used for object placement | ○ |

Shipped practice: density maps evaluated on the GPU, one compute pass per kind of object (*GPU-Based Procedural Placement in Horizon Zero Dawn*, van Muijden, GDC 2017, ○).

### B · Plants and ecosystems

Two families of plant model. **Rewriting** (L-systems) derives a structure from rules. **Growth by competition** simulates it: in space colonisation a tree grows toward a cloud of attraction points, each point pulling the nearest branch tip within a radius of influence and vanishing when a tip comes within a kill distance; branching, density and crown shape follow from three parameters and the shape of the cloud. An **ecosystem** applies the same idea one level up: individuals compete for light and water, and the distribution of species is what survives.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2005, 2007 | Runions, Fuhrer, Lane, Federl, Rolland-Lagan, Prusinkiewicz. Modeling and Visualization of Leaf Venation Patterns (SIGGRAPH); Runions, Lane, Prusinkiewicz. Modeling Trees with a Space Colonization Algorithm (EG Workshop on Natural Phenomena) | Growth as competition for attraction points; a few dozen lines, convincing trees | ○ |
| 2009 | Palubicki, Horel, Longay, Runions, Lane, Měch, Prusinkiewicz. Self-Organizing Tree Models for Image Synthesis. SIGGRAPH | Bud competition for light and space | ○ |
| 2012 | Pirk, Stava, Palubicki, Benes. Plastic Trees: Interactive Self-Adapting Botanical Tree Models. SIGGRAPH | Trees that adapt to obstacles after they are modelled | ○ |
| 2014 | Stava, Pirk, Kratt, Chen, Měch, Deussen, Benes. Inverse Procedural Modelling of Trees. CGF | Fit a parametric tree model to a given tree | ○ |
| 2017 | Cordonnier et al. Authoring Landscapes by Combining Ecosystem and Terrain Erosion Simulation. ACM TOG | Vegetation and erosion coupled ([terrain and water](04-terrain-and-water.md)) | ✓ |
| 2019 | Makowski, Hädrich, Scheffczyk, Michels, Pirk, Pałubicki. Synthetic Silviculture: Multi-Scale Modeling of Plant Ecosystems. SIGGRAPH | Forests of individually grown, competing trees | ○ |
| 2020 | Kapp, Gain, Guérin, Galin, Peytavie. Data-Driven Authoring of Large-Scale Ecosystems. SIGGRAPH Asia | Ecosystem distributions learned from simulation | ○ |
| 2017 | Argudo et al. Coherent multi-layer landscape synthesis. *The Visual Computer* | Terrain, vegetation density and soil synthesised together from exemplars, so the layers agree | ✓ |
| 2017 | Onrust et al. Ecologically Sound Procedural Generation of Natural Environments. *International Journal of Computer Games Technology* | Plant distributions from landscape maps and ecological statistics, visualised on the web | ✓ |
| 2022 | Gasch et al. Procedural modeling of plant ecosystems maximizing vegetation cover. *Multimedia Tools and Applications* | Placement as constrained optimisation of canopy cover; competition by elimination | ✓ |
| 2026 | Louis-Itty et al. Interactive Control of Large-Scale Ecosystem Simulation. ACM TOG | A grid simulation on the GPU: mature trees individually, small ones as per-cell means; 100 million trees over 8 km by 8 km at interactive rates | ✓ |

Climate and biomes, which decide which ecosystem a place can have at all, are at the scale of a [planet](08-planet.md).

## In the library

Nothing is built. The sketch ([roadmap, M3](../roadmap.md#m3--living-world)):

- **Placement as a point function**: hashed-lattice candidates with a density field and a stated spacing guarantee, returning instance position, orientation, scale and a per-instance seed (a seed-tree child).
- **Trees by space colonisation**, on the CPU, as geometry for an engine to draw.
- **Ecosystem as a function of fields first** (species by altitude, slope, moisture and light), a simulation later.

**Tests:** the pair correlation function and the radial power spectrum of a point set; measured density against the density map; for an ecosystem, the self-thinning relation between mean plant size and stand density (recalled as a $-3/2$ power law, ○).

## Open problems

- **Blue noise with random access and variable density** in a shader, with a guarantee. The tile-based constructions need tables; the hashed ones lose the minimum distance.
- **Level of detail for a population**: from individual trees to a canopy's colour and phase function, without a visible switch ([architecture §6](../architecture.md#6-crossing-a-scale)).
- **Ecosystem simulation as a cached non-local solve**, with the determinism question of every simulation.
- **Animals** are out of scope.
