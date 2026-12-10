# 07 · Structures: grammars, networks, constraints

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). **Every row in this chapter is recalled.** It needs a verified pass before a design depends on it.

## Scope

What is built: roads, settlements, buildings, and anything else whose form follows rules and constraints. This is a different kind of software from the layers below: discrete structures derived or solved on a CPU, producing geometry for the lower layers to shade.

## Where the book left it

Rewriting systems for plants, and one paper on cities (Parish and Müller, 2001) too recent to be absorbed. There is no inverse problem, no constraint solving, and no notion of a structure that must fit its terrain.

## State of the art

### A · Architecture and cities

A **shape grammar** rewrites labelled, oriented boxes (scopes): `Facade → split(y){ 4 : Ground | ~3 : Floor* }`, with repeat, split and component operators and conditions on occlusion. It is context-sensitive through queries, not through the rule left-hand side, which keeps derivation simple.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2001 | Parish, Müller. Procedural Modeling of Cities. SIGGRAPH | Road networks from extended L-systems; the baseline | ○ |
| 2003 | Wonka, Wimmer, Sillion, Ribarsky. Instant Architecture. SIGGRAPH | Split grammars for facades | ○ |
| 2006 | Müller, Wonka, Haegler, Ulmer, Van Gool. Procedural Modeling of Buildings. SIGGRAPH | CGA shape; became CityEngine | ○ |
| 2008 | Chen, Esch, Wonka, Müller, Zhang. Interactive Procedural Street Modeling. SIGGRAPH | Streets as streamlines of an editable tensor field | ○ |
| 2010 | Merrell, Schkufza, Koltun. Computer-Generated Residential Building Layouts. SIGGRAPH Asia | Floor plans by learned priors and stochastic optimisation | ○ |
| 2010 | Št'ava, Beneš, Měch, Aliaga, Krištof. Inverse Procedural Modeling by Automatic Generation of L-systems. CGF | Recover a grammar from a drawing | ○ |
| 2011 | Talton, Lou, Lesser, Duke, Měch, Koltun. Metropolis Procedural Modeling. ACM TOG | Sample a grammar's derivations to meet a high-level goal (Markov chain Monte Carlo) | ○ |
| 2015 | Schwarz, Müller. Advanced Procedural Modeling of Architecture. SIGGRAPH | CGA++: shapes as first-class values, coordination between rules | ○ |
| 2015 | Ritchie, Mildenhall, Goodman, Hanrahan. Controlling Procedural Modeling Programs with Stochastically-Ordered Sequential Monte Carlo. SIGGRAPH | Steering a generative program toward a constraint | ○ |

### B · Constraint-based synthesis

Instead of deriving a structure from rules, state which neighbours are allowed and solve. A grid of cells each holds a set of possible tiles; choosing a tile for one cell removes the incompatible ones from its neighbours, and the removal propagates. Model synthesis learns the adjacency rules from an example; WaveFunctionCollapse adds the heuristic of collapsing the cell with the fewest remaining options first. It is constraint satisfaction, with the usual consequence: it can fail and must then backtrack or restart, and the result on a region depends on the region.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2007 | Merrell. Example-Based Model Synthesis. I3D | Adjacency constraints learned from an example, solved by propagation | ○ |
| 2011 | Merrell, Manocha. Model Synthesis: A General Procedural Modeling Algorithm. IEEE TVCG 17(6) | The general form | ○ |
| 2016 | Gumin. WaveFunctionCollapse. Source repository | The same idea with lowest-entropy cell selection; what games adopted | ○ |
| 2017 | Karth, Smith. WaveFunctionCollapse is Constraint Solving in the Wild. FDG | The formal reading: it is constraint satisfaction | ○ |

### C · Declarative and search-based generation

Generation as optimisation over a space of artefacts, or as a logic program whose answer sets are the valid ones: Togelius, Yannakakis, Stanley, Browne, Search-Based Procedural Content Generation (IEEE TCIAIG 3(3), 2011, ○); Smith and Mateas, Answer Set Programming for Procedural Content Generation: A Design Space Approach (IEEE TCIAIG 3(3), 2011, ○); and the textbook, Shaker, Togelius and Nelson 2016 ([books and surveys](books-and-surveys.md)).

## In the library

Nothing is built, and whether this layer belongs in the same repository is undecided ([architecture §9](../architecture.md#9-what-this-document-does-not-decide)). The sketch ([roadmap, M3](../roadmap.md#m3--living-world)):

- **Tile-based constraint synthesis** on a bounded lot, the lot being a seed-tree node so that the result is a function of its identity.
- **Roads** as least-cost paths over the terrain's slope and water fields, then as a network grown from them.
- **A split grammar** for buildings, small and declarative.

## Open problems

- **Constraint solving with random access.** A solve on a bounded lot is deterministic; two adjacent lots solved independently do not agree at their border unless the border is fixed first by their parent.
- **Structures that fit the terrain**, and terrain that yields to structures (cut and fill): which layer owns the change.
- **Failure.** A point function cannot fail; a solver can. The contract needs a clause for it.
- **A verified literature pass**, including roads and settlements at landscape scale.
