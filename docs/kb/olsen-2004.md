# Source note: Olsen 2004, Realtime Procedural Terrain Generation

Jacob Olsen, *Realtime Procedural Terrain Generation: Realtime Synthesis of Eroded Fractal Terrain for Use in Computer Games*. Department of Mathematics and Computer Science (IMADA), University of Southern Denmark, 31 October 2004. 20 pages, a technical report, not a refereed paper. ✓ read in full. It was written for the real-time strategy game *Tribal Trouble* (Oddlabs). Its reference 6 is the baseline book, and it is the paper this knowledge base started from: the last step of the book's line of terrain work before the GPU.

## Summary

> A games-first treatment of eroded fractal terrain: build a base height map fast, define a number that says how "eroded" it looks, and find the cheapest erosion step that raises that number.

All work is on a height map $H$ with $h_{i,j} \in [0,1]$, $N = 512$, wrapped at the edges, implemented in Java on a 2.4 GHz Pentium 4.

**The erosion score.** With the slope map $s_{i,j} = \max(|h_{i,j}-h_{i-1,j}|, |h_{i,j}-h_{i+1,j}|, |h_{i,j}-h_{i,j-1}|, |h_{i,j}-h_{i,j+1}|)$, its mean $\bar s$ and standard deviation $\sigma_s$:

$$\varepsilon = \frac{\sigma_s}{\bar s}$$

It is the coefficient of variation of slope: high when the map is mostly flat with a few steep faces, which is what a strategy game wants (room to build, cliffs to block).

**Base terrain.**
- Spectral synthesis (octaves of noise, persistence $p = 0.5$ approximating $1/f$) and midpoint displacement (diamond-square). Uniform random offsets are preferred to Gaussian ones: four times faster, and the extra roughness is absorbed by a lower persistence.
- Voronoi (Worley) features: $h = c_1 d_1 + c_2 d_2 + \dots$ over the distances $d_n$ to the $n$-th nearest feature point. With $c_1 = -1$, $c_2 = 1$ the map shows ridge lines and connected valleys.
- The combined height map: two thirds smoothed diamond-square noise, one third Voronoi, then a noise-driven perturbation (domain warp) of magnitude 0.25 to bend the straight Voronoi edges. Under one second at $512^2$, under three at $1024^2$.

**Erosion.**
- Thermal erosion (after Musgrave, Kolb and Mace 1989): material moves downhill where the height difference exceeds a talus threshold $T$. The speed-optimised form moves it to the lowest neighbour only. Fast, but it lowers $\varepsilon$.
- Hydraulic erosion (after Beneš and Forsbach): water, dissolved sediment, evaporation. Good $\varepsilon$, too slow even optimised (500 iterations: 148 s reference, 27 s optimised).
- **The proposed algorithm** inverts the thermal test. For each cell, find the largest drop $d_{max}$ to a neighbour $l$ (Von Neumann neighbourhood); if $0 < d_{max} \le T$, move $\Delta h = \tfrac12 d_{max}$ from the cell to $l$. Slopes *below* the threshold are levelled and slopes above it are left alone, so flats get flatter and cliffs survive. $T$ between $8/N$ and $16/N$. It triples $\varepsilon$ in about 1 s at $512^2$ and 4 s at $1024^2$.

**Playability.** Two more scores are defined from slope thresholds: the fraction of cells units can cross and the fraction buildings fit on. With $\varepsilon$ they combine into one game-suitability score, used to choose among random seeds and to tune the Voronoi term.

## What it means here

- What it adds to the book: a **measurable objective** for terrain ($\varepsilon$ and the two playability scores) and the idea of choosing an algorithm by score per second. The book has neither.
- What it does not have: a GPU, flow routing, drainage area, or any physical law. The proposed step is a slope-selective smoothing filter, not an erosion model, and the report says so (speed "at the expense of physical correctness").
- What replaced it: three years later the same erosion ran on the GPU at interactive rates with a real shallow-water model (Mei et al. 2007), and from 2016 landscapes were derived from the stream power law, which produces the dendritic valley networks no local filter can. See [terrain and water](04-terrain-and-water.md).
- What is still worth keeping: the score. A library that generates terrain for a game should be testable against numbers like these, and they cost one pass over the height map.

## Its reference list (as printed)

1. Musgrave, Kolb, Mace. The Synthesis and Rendering of Eroded Fractal Terrains. Computer Graphics 23(3), 1989.
2. Beneš, Forsbach. Visual Simulation of Hydraulic Erosion. ITESM.
3. Koh, Hearn. Fast Generation and Surface Structuring Methods for Terrain and Other Natural Phenomena. Eurographics 11(3), 1992.
4. Fournier, Fussell, Carpenter. Computer Rendering of Stochastic Models. CACM 25(6), 1982.
5. Sala, Metzeltin, Sala. Applications of Mathematics in the Real World: Territory and Landscape. 2002.
6. Ebert, Musgrave, Peachey, Perlin, Worley. Texturing and Modeling: A Procedural Approach, 3rd ed. 2003.
7. Chiba, Muraoka, Fujita. An Erosion Model Based on Velocity Fields for the Visual Simulation of Mountain Scenery. J. Visualization and Computer Animation 9, 1998.
8. Nagashima. Computer generation of eroded valley and mountain terrains. The Visual Computer 13, 1997.
9. D'Ambrosio, Di Gregorio, Gabriele, Gaudio. A Cellular Automata Model for Soil Erosion by Water. University of Calabria.
10. Beneš, Forsbach. Layered Data Representation for Visual Simulation of Terrain Erosion. ITESM.
