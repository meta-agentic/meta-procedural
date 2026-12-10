# 03 · Material: appearance

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

What a surface looks like: the maps a physically based shading model consumes, produced procedurally or from an example, with the statistics needed to filter them. The layer outputs appearance; it does not own the lighting.

## Where the book left it

A texture is a function written by hand in a shading language, antialiased by its author, and feeding an ad hoc illumination model. Three things changed: textures are synthesised **from examples**; the shading model is **physically based** and shared, so a material is a fixed set of maps (base colour, roughness, metallic, normal, height); and the procedure is a **node graph** that can be differentiated, fitted and generated.

## State of the art

### A · Synthesis from an exemplar

| Year | Work | Contribution | V |
|---|---|---|---|
| 2003 | Cohen, Shade, Hiller, Deussen. Wang Tiles for Image and Texture Generation. SIGGRAPH | Non-periodic tiling from a small tile set | ○ |
| 2003 | Kwatra, Schödl, Essa, Turk, Bobick. Graphcut Textures. SIGGRAPH | Optimal seams between patches | ○ |
| 2005 | Kwatra, Essa, Bobick, Kwatra. Texture Optimization for Example-based Synthesis. SIGGRAPH | Synthesis as energy minimisation | ○ |
| 2005, 2006 | Lefebvre, Hoppe. Parallel Controllable Texture Synthesis; Appearance-Space Texture Synthesis. SIGGRAPH | Synthesis on the GPU, in real time, with user control | ○ |
| 2007 | Kopf, Fu, Cohen-Or, Deussen, Lischinski, Wong. Solid Texture Synthesis from 2D Exemplars. SIGGRAPH | A 3D texture from a 2D photograph | ○ |
| 2009 | Barnes, Shechtman, Finkelstein, Goldman. PatchMatch. SIGGRAPH | The randomised nearest-neighbour search behind most later patch methods | ○ |
| 2009 | Wei, Lefebvre, Kwatra, Turk. State of the Art in Example-based Texture Synthesis. EG STAR | The survey | ○ |
| 2015 | Gatys, Ecker, Bethge. Texture Synthesis Using Convolutional Neural Networks. NeurIPS | Texture as Gram matrices of network features | ○ |
| 2018 | Zhou, Zhu, Bai, Lischinski, Cohen-Or, Huang. Non-Stationary Texture Synthesis by Adversarial Expansion. SIGGRAPH | Learned expansion of structured textures | ○ |
| 2018, 2019 | Heitz, Neyret (HPG 2018, ✓); Deliot, Heitz. Procedural Stochastic Textures by Tiling and Blending. GPU Zen 2 | The three-fetch non-repeating texture ([signal](01-signal.md)) and its engine implementation | ✓ / ○ |
| 2020 | Henzler, Mitra, Ritschel. Learning a Neural 3D Texture Space from 2D Exemplars. CVPR | A network that is itself a solid texture | ○ |
| 2020, 2021 | Mordvintsev, Randazzo, Niklasson, Levin. Growing Neural Cellular Automata; Niklasson et al. Self-Organising Textures. Distill | Textures as the fixed point of a tiny learned local rule; runs in a fragment shader | ○ |

Constraint-based synthesis from tiles (model synthesis, WaveFunctionCollapse) grew out of this line and is in [structures](07-structures.md).

### B · The physically based target

| Year | Work | Contribution | V |
|---|---|---|---|
| 2005 | Toksvig. Mipmapping Normal Maps. JGT 10(3) | Roughness from normal-map variance | ○ |
| 2007 | Walter, Marschner, Li, Torrance. Microfacet Models for Refraction through Rough Surfaces. EGSR | The GGX distribution | ○ |
| 2010 | Olano, Baker. LEAN Mapping. I3D | Filter the moments of the normal distribution, not the normals | ○ |
| 2012 | Burley. Physically-Based Shading at Disney. SIGGRAPH course | The "principled" parameter set every engine copied | ○ |
| 2013 | Karis. Real Shading in Unreal Engine 4. SIGGRAPH course | The real-time form, with the split-sum environment approximation | ○ |
| 2013 | Heitz, Nowrouzezahrai, Poulin, Neyret. Filtering Color Mapped Textures and Surfaces. I3D | Filtering a noise that passes through a colour map | ○ |
| 2014 | Heitz. Understanding the Masking-Shadowing Function in Microfacet-Based BRDFs. JCGT 3(2) | The reference derivation | ○ |

The filtering result that matters for procedural shading: averaging a normal map over a pixel must raise roughness. Slope covariances add: $\Sigma' = \Sigma_{\text{lobe}} + \Sigma_{\text{footprint}}$ (LEAN). For an isotropic Beckmann lobe $\alpha^2 = 2\sigma^2$, so with per-axis slope variance $\sigma_f^2$ over the pixel footprint, $\alpha'^2 \approx \alpha^2 + 2\sigma_f^2$. A procedural normal therefore needs its variance as well as its mean.

This is the model for every boundary between scales in the [architecture](../architecture.md#6-crossing-a-scale): detail that the footprint no longer resolves is returned as a mean and a variance.

### C · Material graphs and their languages (all ○)

- **Open Shading Language** (Gritz, Stein, Kulla, Conty; SIGGRAPH talk 2010): the successor to RenderMan SL in offline renderers; closures instead of illumination loops.
- **MaterialX** (Lucasfilm, 2012; open source 2017; now an Academy Software Foundation project): a renderer-neutral description of a node graph, with code generation to GLSL, OSL, MDL and others.
- **OpenPBR Surface** (Academy Software Foundation, 1.0 in 2024): the converged successor to the Disney, Autodesk and Adobe surface models.
- **Substance Designer** (Allegorithmic, now Adobe): the industry's procedural material tool, and the graph format the research below targets.
- **Blender shader and geometry nodes; three.js Shading Language (TSL)**: node graphs that compile to GLSL or WGSL ([real-time substrate](realtime-substrate.md)).

### D · Inverse and generative procedural materials

A material graph is a program $M(\boldsymbol{\theta})$ producing maps. If every node is differentiable, the parameters come from a photograph $I$ by gradient descent on a perceptual loss:

$$\boldsymbol{\theta}^* = \arg\min_{\boldsymbol{\theta}}\ \mathcal{L}\big(R(M(\boldsymbol{\theta})),\, I\big)$$

with $R$ a differentiable renderer and $\mathcal{L}$ a feature-statistics distance (Gram matrices). The graph structure itself is then predicted by a sequence model, and since 2025 by a vision-language model writing the graph as code.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2019 | Hu, Dorsey, Rushmeier. A Novel Framework for Inverse Procedural Texture Modeling. ACM TOG (SIGGRAPH Asia) | Choose a graph and predict its parameters from an image | ○ |
| 2020 | Shi et al. MATch: Differentiable Material Graphs for Procedural Material Capture. ACM TOG | A differentiable implementation of the node library (DiffMat) | ○ |
| 2020 | Guo, Hašan, Yan, Zhao. A Bayesian Inference Framework for Procedural Material Parameter Estimation. CGF | Posterior sampling instead of a point estimate | ○ |
| 2022 | Hu, Guerrero, Hašan, Rushmeier, Deschaintre. Node Graph Optimization Using Differentiable Proxies. SIGGRAPH | Learned proxies for the non-differentiable generator nodes | ○ |
| 2022 | Guerrero, Hašan, Sunkavalli, Měch, Boubekeur, Mitra. MatFormer: A Generative Model for Procedural Materials. ACM TOG | A transformer that generates graphs | ○ |
| 2023 | Hu, Hašan, Guerrero, Rushmeier, Deschaintre. Generating Procedural Materials from Text or Image Prompts. SIGGRAPH | Conditional graph generation | ○ |
| 2023 | Li, Shi, Hähnlein, et al. End-to-End Procedural Material Capture with Proxy-Free Mixed-Integer Optimization. ACM TOG | Optimises discrete and continuous parameters together | ○ |
| 2023 | Baldi, Allègre, Dischler. Differentiable point process texture basis functions for inverse procedural modeling of cellular stochastic structures. Computers & Graphics | Differentiable cellular structures; compared against the proxy approach | ✓ |
| 2025 | VLMaterial: Procedural Material Generation with Large Vision-Language Models. arXiv 2501.18623 | A fine-tuned vision-language model writes the material as a program | ✓ |
| 2025 | MultiMat: Multimodal Program Synthesis for Procedural Materials using Large Multimodal Models. arXiv 2509.22151 | The model sees intermediate node outputs while writing the graph | ✓ |
| 2026 | ShaderAgent: Self-Evolving Agentic Procedural Material Generation (arXiv, November 2026); Reflecting Process Expertise in Procedural Material Generation (arXiv 2607.13318) | Agent loops that render, inspect and revise the graph | ✓ |

### E · Texture delivery (all ○)

- **Virtual texturing**: Barrett, Sparse Virtual Textures (GDC 2008); Mittring, Advanced Virtual Texture Topics (SIGGRAPH course 2008); van Waveren, id Tech 5 Challenges (SIGGRAPH course 2009). Procedural content is rendered into the virtual texture on demand, which is how terrain materials are shaded in current engines ([terrain and water](04-terrain-and-water.md)).
- **Triplanar mapping**: Geiss, GPU Gems 3 (2007), chapter 1: texture a surface with no parameterisation by blending three planar projections by the normal.

## In the library

Nothing is built. The plan ([roadmap, M1](../roadmap.md#m1--surface)):

- **One output type**: base colour, roughness, metallic, normal and height, each with the slope variance of what was filtered away. A generator that cannot give the variance says so.
- **Tiling and blending** with histogram preservation: the highest value per line of code in this chapter, and the bridge between a photograph and an unbounded surface.
- **A small set of procedural surface models** built only from [layer 1](01-signal.md), as the test that the vocabulary is sufficient.
- **Triplanar and solid mapping**, so that a [shape](02-shape.md) needs no parameterisation.

## Open problems

- **Filtering a non-linear chain.** Noise through a colour map has an exact treatment (2013, 2022); noise through an arbitrary graph does not. Decide which node types the library filters exactly and which fall back to supersampling.
- **Differentiability.** It is a property of how the node library is written: cheap if decided at the start, a rewrite later. Whether this library needs gradients with respect to parameters is undecided.
- **A graph, or functions?** The research in section D targets node graphs; the core is a function library. The smallest form of graph that lets those methods drive this library is open ([authoring and control](authoring-and-control.md)).
