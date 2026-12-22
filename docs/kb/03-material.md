# 03 · Material: appearance

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). State of this chapter after the pass of December 2026: every row of sections A, B and D has its record confirmed, and the works on tiling and blending and on the filtering of normals were read, in full or in the part a row names. Not read: Heitz and Neyret 2018 and Heitz et al. 2013, whose open copies could not be reached, so their content is taken from the later works that restate them. Still recalled (`○`): the dates of MaterialX, the tools of section C, and one talk in section E.

## Scope

What a surface looks like: the maps a physically based shading model consumes, produced procedurally or from an example, with the statistics needed to filter them. The layer outputs appearance; it does not own the lighting.

## Where the book left it

A texture is a function written by hand in a shading language, antialiased by its author, and feeding an ad hoc illumination model. Three things changed: textures are synthesised **from examples**; the shading model is **physically based** and shared, so a material is a fixed set of maps (base colour, roughness, metallic, normal, height, ambient occlusion); and the procedure is a **node graph** that can be differentiated, fitted and generated.

## State of the art

### A · Synthesis from an exemplar

| Year | Work | Contribution | V |
|---|---|---|---|
| 2003 | Cohen, Shade, Hiller, Deussen. Wang Tiles for Image and Texture Generation. ACM TOG 22(3) (SIGGRAPH) | Non-periodic tiling from a small tile set | ✓ |
| 2003 | Kwatra, Schödl, Essa, Turk, Bobick. Graphcut Textures: Image and Video Synthesis Using Graph Cuts. ACM TOG 22(3) (SIGGRAPH) | Optimal seams between patches | ✓ |
| 2005 | Kwatra, Essa, Bobick, Kwatra. Texture Optimization for Example-based Synthesis. ACM TOG 24(3) (SIGGRAPH) | Synthesis as energy minimisation | ✓ |
| 2005, 2006 | Lefebvre, Hoppe. Parallel Controllable Texture Synthesis, ACM TOG 24(3); Appearance-Space Texture Synthesis, ACM TOG 25(3) (SIGGRAPH) | Synthesis on the GPU, in real time, with user control | ✓ |
| 2007 | Kopf, Fu, Cohen-Or, Deussen, Lischinski, Wong. Solid Texture Synthesis from 2D Exemplars. ACM TOG 26(3) (SIGGRAPH) | A 3D texture from a 2D photograph | ✓ |
| 2009 | Barnes, Shechtman, Finkelstein, Goldman. PatchMatch: A Randomized Correspondence Algorithm for Structural Image Editing. ACM TOG 28(3) (SIGGRAPH) | The randomised nearest-neighbour search behind most later patch methods | ✓ |
| 2009 | Wei, Lefebvre, Kwatra, Turk. State of the Art in Example-based Texture Synthesis. Eurographics 2009 State of the Art Reports, pages 93 to 117 | The survey | ✓ |
| 2015 | Gatys, Ecker, Bethge. Texture Synthesis Using Convolutional Neural Networks. arXiv 1505.07376; NeurIPS (the conference is recalled) | Texture as Gram matrices of network features | ✓ |
| 2018 | Zhou, Zhu, Bai, Lischinski, Cohen-Or, Huang. Non-Stationary Texture Synthesis by Adversarial Expansion. ACM TOG 37(4) (SIGGRAPH) | Learned expansion of structured textures | ✓ |
| 2018 | Heitz, Neyret. High-Performance By-Example Noise using a Histogram-Preserving Blending Operator. PACMCGIT 1(2) (HPG) | Tiling and blending on a triangle lattice with a blend that keeps the histogram ([signal](01-signal.md)). Not read here; the operator below is as the next two rows restate it | ✓ |
| 2019 | Deliot, Heitz. Procedural Stochastic Textures by Tiling and Blending. GPU Zen 2 (ed. Engel, Black Cat Publishing) | The engine implementation: per-channel histogram transforms, a decorrelated colour space, a lookup table filtered per level of detail, compressed formats. About four to five times the cost of a repeated texture. Read in full (the authors' copy of the chapter) | ✓ |
| 2019 | Burley. On Histogram-Preserving Blending for Randomized Texture Tiling. JCGT 8(4), pages 31 to 53 | The production refinement: lookup tables built at load time, a truncated Gaussian and a soft-clipping contrast operator against three kinds of clipping, luminance-only preservation, exponentiated weights. Read in full | ✓ |
| 2020 | Henzler, Mitra, Ritschel. Learning a Neural 3D Texture Space from 2D Exemplars. CVPR | A network that is itself a solid texture | ✓ |
| 2020, 2021 | Mordvintsev, Randazzo, Niklasson, Levin. Growing Neural Cellular Automata, Distill 5(2); Niklasson et al. Self-Organising Textures, Distill 6(2) | Textures as the fixed point of a tiny learned local rule; runs in a fragment shader | ✓ |
| 2021 | Heitz, Vanhoey, Chambon, Belcour. A Sliced Wasserstein Loss for Neural Texture Synthesis. arXiv 2006.07229; CVPR (the conference is recalled) | A texture loss that compares full feature distributions, not only their second moments | ✓ |
| 2022 | Mikkelsen. Practical Real-Time Hex-Tiling. JCGT 11, pages 77 to 94 (the paper's own citation line says number 2, its address number 3) | Tiling and blending with no precomputation: the source texture is sampled directly, the weights are sharpened and modulated by the samples, normal maps are blended as derivatives, tiles can be rotated. Read in full | ✓ |
| 2023 | Lutz, Sauvage, Dischler. Preserving the Autocovariance of Texture Tilings Using Importance Sampling. CGF 42(2), pages 347 to 358 | Tile offsets drawn by importance sampling the exemplar's autocovariance, so the output keeps its correlations; a tiling and blending with two fetches per texel | ✓ |
| 2025 | Wendling et al. Deformed tiling and blending: application to the correction of distortions implied by texture mapping. CGF 44(2) | Tiling and blending on a deformed lattice, to cancel the distortion of a parameterisation | ✓ |

Constraint-based synthesis from tiles (model synthesis, WaveFunctionCollapse) grew out of this line and is in [structures](07-structures.md).

**Tiling and blending, as implemented** (Deliot and Heitz 2019; a library can be written from this paragraph and the next two).

*The lattice.* Scale the coordinate by $2\sqrt3$ (this sets a hexagonal tile to half the exemplar's height) and skew it to the simplex grid: $(s, t) = (u - v/\sqrt3,\ 2v/\sqrt3)$. Let $(i, j) = \lfloor (s, t) \rfloor$, $(x, y)$ the fractional parts and $z = 1 - x - y$. If $z > 0$ the three vertices are $(i, j)$, $(i, j+1)$, $(i+1, j)$ with weights $(z, y, x)$; otherwise they are $(i+1, j+1)$, $(i+1, j)$, $(i, j+1)$ with weights $(-z,\ 1-y,\ 1-x)$. The weights are barycentric, sum to one, and fall to zero on the border of each hexagonal tile. Each vertex is hashed to a random offset added to the coordinate; the exemplar is fetched three times with the screen-space derivatives of the coordinate taken *before* the offset, since the offsets break the derivatives between neighbouring pixels.

*The blend.* A linear blend $\sum_i w_i I_i$ of three independent samples loses contrast, unevenly: its variance is the input's times $\sum_i w_i^2$, which is 1 at a vertex and $\tfrac13$ at the centre of a triangle. If the input has a Gaussian histogram, rescaling restores it exactly:

$$G' = \frac{\sum_i w_i G_i - \mu}{W} + \mu, \qquad W = \sqrt{\textstyle\sum_i w_i^2}$$

For any other input, apply a histogram transformation $T$ that makes it Gaussian, blend with the formula above, and apply $T^{-1}$. Per channel, with the $N$ texels sorted by value, the texel of rank $i$ becomes $G = \mu + \sigma\sqrt2\,\operatorname{erf}^{-1}(2U - 1)$ with $U = (i + \tfrac12)/N$, and $T^{-1}$ is a table whose entry at position $g \in [0,1]$ is the sorted texel of rank $\lfloor \mathrm{CDF}(g)\,N \rfloor$, $\mathrm{CDF}(g) = \tfrac12\big(1 + \operatorname{erf}((g - \mu)/(\sigma\sqrt2))\big)$. The target is $\mu = \tfrac12$, $\sigma = \tfrac16$, so that the Gaussian fits $[0,1]$ at 8 bits. Heitz and Neyret's original transformation is three-dimensional, by optimal transport, and takes minutes for a small exemplar (as reported by Burley); the two implementations above work per channel.

*Three corrections the implementations add.* (1) Colour: per-channel transformation creates colours absent from the exemplar when the channels are correlated. Deliot and Heitz transform in the basis of the eigenvectors of the RGB covariance matrix; Burley blends in YCbCr and preserves the histogram of luminance only. (2) Level of detail: a table applied after a mipmapped fetch computes $T^{-1}(\int G)$, not $\int T^{-1}(G)$, and the colour drifts as the texture recedes. The filtered value is $\int T^{-1}(t)\,H_P(t)\,dt$ with $H_P$ the histogram of $G$ inside the footprint $P$ (Heitz et al. 2013); $H_P$ is taken as a Gaussian and the table is stored once per mip level $L$, convolved by a Gaussian whose variance is the average variance of $G$ over windows of width $2^L$ (zero at level 0, $\sigma^2 = \tfrac1{36}$ at the top). (3) Clipping (Burley): with $\sigma = \tfrac16$ about 0.3% of texels fall outside $[0,1]$ and clip in a fixed-point texture, and at equal weights the rescaling leaves $[0,1]$ for any blended value below about 0.21 or above about 0.79. Burley replaces the Gaussian by one truncated to $[0,1]$, $\mathrm{CDF}^{-1}(x) = \tfrac12 + \sqrt2\,\sigma\operatorname{erf}^{-1}\!\big((2x-1)/C\big)$ with $C = 1/\operatorname{erf}\!\big(1/(2\sqrt2\,\sigma)\big)$, and the division by $W$ by a soft-clipping operator that equals it in the middle half of the output range and bends quadratically to 0 and 1 (his equation 4).

*Ghosting and structure.* Sharpening the weights keeps more of each tile: $w_i' = w_i^\gamma / \sum_j w_j^\gamma$, with $\gamma = 4$ a good default and tile borders showing from about 8 (Burley). $W$ is then computed from the $w_i'$. Mikkelsen drops the histogram transformation altogether and compensates in the weights: $w_i' \propto \delta(x_i)\,w_i^\gamma$ with $\gamma = 7$ and $\delta = (1-\beta) + \beta\,m(x_i)$, $\beta = 0.6$, where $m$ is the luminance of a colour sample or $\sqrt{\lVert x_i\rVert^2/(1+\lVert x_i\rVert^2)}$ (the sine of the angle to the surface normal) of a normal sample held as a derivative $x_i = (\partial h/\partial u, \partial h/\partial v)$; for colour a gain curve of exponent $k = \log_{1/2}(1 - r)$, $r$ between 0.65 and 0.75, then restores contrast. A normal map is blended as derivatives because the derivative is linear in the height. Rotating each tile is possible in this form and not under histogram preservation, where the direction of a normal is unknown until after the blend.

*Limits.* The method is for stochastic textures; an exemplar with a strong regular pattern fails. The histogram is preserved globally, not locally: the argument assumes the three samples are independent, and where features align across tiles no variance is lost and the rescaling over-corrects (Burley).

### B · The physically based target

| Year | Work | Contribution | V |
|---|---|---|---|
| 2005 | Toksvig. Mipmapping Normal Maps. JGT 10(3) | Roughness from the shortening of an averaged normal. The technical brief of 2004 that the article was submitted from was read in full | ✓ |
| 2007 | Walter, Marschner, Li, Torrance. Microfacet Models for Refraction through Rough Surfaces. EGSR, pages 195 to 206 | The GGX distribution | ✓ |
| 2010 | Olano, Baker. LEAN Mapping. I3D | Filter the first and second moments of the slope, not the normals; layers of bumps combine. Read in full | ✓ |
| 2012 | Burley. Physically Based Shading at Disney. In the SIGGRAPH 2012 course Practical Physically-Based Shading in Film and Game Production | The "principled" parameter set every engine copied. The sections on the model and its parameters were read | ✓ |
| 2013 | Karis. Real Shading in Unreal Engine 4. In the SIGGRAPH 2013 course Physically Based Shading in Theory and Practice | The real-time form, with the split-sum environment approximation. The sections on the shading and material models were read | ✓ |
| 2013 | Heitz, Nowrouzezahrai, Poulin, Neyret. Filtering Color Mapped Textures and Surfaces. I3D, pages 129 to 136 | Filtering a noise that passes through a colour map: the footprint's histogram, taken as a Gaussian, weights the map. Not read; as restated by Deliot and Heitz | ✓ |
| 2013 | Dupuy, Heitz, Iehl, Poulin, Neyret, Ostromoukhov. Linear Efficient Antialiased Displacement and Reflectance Mapping. ACM TOG 32(6) (SIGGRAPH Asia) | LEADR: the same five moments for a displaced surface, with a microfacet model that includes masking and shadowing. Sections 1 to 4 read | ✓ |
| 2014 | Heitz. Understanding the Masking-Shadowing Function in Microfacet-Based BRDFs. JCGT 3(2), pages 48 to 107 | The reference derivation; the slope distributions of Beckmann and GGX (its section 5 was read) | ✓ |
| 2014 | Heitz, Nowrouzezahrai, Poulin, Neyret. Filtering Non-Linear Transfer Functions on Surfaces. IEEE TVCG 20(7) | The journal extension of the 2013 paper | ✓ |
| 2016 | Kaplanyan, Hill, Patney, Lefohn. Filtering Distributions of Normals for Shading Antialiasing. HPG, pages 151 to 162 | Widen the lobe by the footprint of the half vector in slope space; applied to GGX as an approximation | ✓ |
| 2019 | Tokuyoshi, Kaplanyan. Improved Geometric Specular Antialiasing. I3D | The same with a better-behaved kernel and a one-line isotropic form. Sections 1 to 4 read | ✓ |
| 2020 | Mikkelsen. Surface Gradient–Based Bump Mapping Framework. JCGT 9(3) | Bump contributions from any source (tangent space, triplanar, a volume, a noise) added as surface gradients | ✓ |
| 2017 on | Khronos Group. glTF 2.0 Specification | A written, public definition of the metallic-roughness map set and its encodings. The material sections and the appendix on the BRDF were read in the specification's source; the year is recalled | ✓ |
| 2023, 2024 | Fajardo, Wronski, Salvi, Pharr. Stochastic Texture Filtering. arXiv 2305.05810; Pharr, Wronski, Salvi, Fajardo. Filtering After Shading With Stochastic Texture Filtering. PACMCGIT 7(1) | Filter the shaded result, not the texels, by sampling the filter stochastically: the general answer when a non-linear function follows the lookup | ✓ |

**The map set.** Burley 2012 defines parameters, not maps: one colour, `baseColor`, and ten scalars, each from zero to one over its plausible range: `subsurface`, `metallic`, `specular`, `specularTint`, `roughness`, `anisotropic`, `sheen`, `sheenTint`, `clearcoat`, `clearcoatGloss`. `metallic` blends linearly between a dielectric model and a metallic one that has no diffuse term and a specular tinted by the base colour. The specular lobe is GGX with $\alpha = \text{roughness}^2$, chosen because it makes the change perceptually linear. Karis 2013 keeps `BaseColor`, `Metallic` and `Roughness` with the same meaning, fixes the reflectance of non-metals at normal incidence to $F_0 = 0.04$, and adds `Cavity` for shadowing by geometry too small for the shadow system. Normal, height and ambient-occlusion maps are in neither: they describe the geometry under the shading model, and their conventions come from the pipeline. The glTF 2.0 specification is the place where the whole set is written down:

| Map | Channels | Encoding |
|---|---|---|
| Base colour | RGB (alpha is coverage) | sRGB transfer function; for a metal the value is $F_0$, for a non-metal the diffuse colour |
| Metallic-roughness | G = roughness, B = metalness | Linear; $\alpha = \text{roughness}^2$; dielectric $F_0 = 0.04$ (an index of refraction of 1.5) |
| Normal | RGB = XYZ in tangent space | Linear; $[0,1]$ maps to $[-1,1]$; X and Y are multiplied by a per-material scale |
| Occlusion | R | Linear; 0 is fully occluded and 1 unoccluded; it attenuates indirect light only, and may share one texture with metallic-roughness |
| Emissive | RGB | sRGB transfer function |

Core glTF 2.0 defines no height or displacement texture. A height in the same length unit as the surface coordinates is nevertheless the most useful thing a procedural generator can output, because the normal and the slope statistics below both derive from it.

**Slope space.** For a height $h(u, v)$ the slope is $\tilde{\mathbf n} = (-\partial h/\partial u,\ -\partial h/\partial v)$ and the unit normal is $(\tilde n_x, \tilde n_y, 1)/\sqrt{1 + \lVert\tilde{\mathbf n}\rVert^2}$; from a normal, $\tilde{\mathbf n} = (n_x, n_y)/n_z$. Slopes are dimensionless: scaling the height by $a$ scales them by $a$ and their variance by $a^2$; repeating a texture $f$ times per unit scales them by $f$. A microfacet distribution is a density over slopes. With roughness $\alpha$ (Heitz 2014, equations 67 and 70):

$$P^{22}_{\text{Beckmann}}(\tilde{\mathbf n}) = \frac{1}{\pi\alpha^2}\exp\!\Big(-\frac{\lVert\tilde{\mathbf n}\rVert^2}{\alpha^2}\Big), \qquad P^{22}_{\text{GGX}}(\tilde{\mathbf n}) = \frac{1}{\pi\alpha^2\big(1 + \lVert\tilde{\mathbf n}\rVert^2/\alpha^2\big)^2}$$

Beckmann is a Gaussian with variance $\sigma^2 = \alpha^2/2$ on each axis, that is $\alpha = \sqrt2\,\sigma$. The GGX density falls off as $\lVert\tilde{\mathbf n}\rVert^{-4}$, so its second moment diverges (this follows from the formula; it is not a statement quoted from a paper): GGX has no slope variance to add to.

**Filtering a normal map (LEAN).** Store, per texel, the five numbers $B = \tilde{\mathbf n}$ and $M = (\tilde n_x^2,\ \tilde n_y^2,\ \tilde n_x \tilde n_y)$. Both filter linearly, so mipmapping and anisotropic filtering give their means over a footprint, from which the mean slope is $\bar B$ and the covariance is

$$\Sigma = \begin{pmatrix} \bar M_x - \bar B_x^2 & \bar M_z - \bar B_x \bar B_y \\ \bar M_z - \bar B_x \bar B_y & \bar M_y - \bar B_y^2 \end{pmatrix}$$

The covariance itself does not filter linearly; the moments do. The lobe of the material is a second Gaussian and convolving the two adds covariances: a Blinn-Phong exponent $s$ acts as a variance $1/s$ per axis, so $\Sigma' = \Sigma + \tfrac1s I$. In terms of $\alpha$ (Tokuyoshi and Kaplanyan) the roughness matrix, which is twice the covariance, becomes

$$A' = \begin{pmatrix} \alpha_x^2 & 0 \\ 0 & \alpha_y^2 \end{pmatrix} + 2\Sigma, \qquad \text{isotropic: } \alpha'^2 = \alpha^2 + \min(2\lambda_{\max},\ \kappa)$$

with $\lambda_{\max}$ the largest eigenvalue of $\Sigma$. The clamp $\kappa = 0.18$ belongs to their setting, where $\Sigma$ is estimated from screen-space derivatives and can be badly wrong; a generator that knows its own variance should not need it beyond keeping $\alpha' \le 1$ (a judgement of this chapter, not of the paper). This is exact for Beckmann and used as an approximation for GGX. Since the maps store perceptual roughness, the filtered roughness map is $r' = (r^4 + 2\sigma_f^2)^{1/4}$ for an isotropic footprint variance $\sigma_f^2$ per axis. A procedural normal therefore needs its variance as well as its mean, and the honest form of that variance is a covariance (three numbers): ridges filter into an anisotropic highlight.

**Without the moments (Toksvig).** If only a filtered normal $N_a$ is available, its shortening estimates the variance: $\lVert N_a\rVert = 1/(1 + \sigma^2)$, so $\sigma^2 = (1 - \lVert N_a\rVert)/\lVert N_a\rVert$ and the exponent becomes $1/s' = 1/s + \sigma^2$. It is isotropic and needs the normal map filtered without renormalisation.

**Layers.** For a blend $h = t f + u g$ of two heights the mean slopes blend, $B = t B_f + u B_g$, and the second moments are $M = t^2 M_f + u^2 M_g + tu\,(\text{cross terms in } \tilde f \tilde g)$. The cross terms need their own filtered texture, or are approximated by the products of the means, which is wrong only when the layers are correlated (the same map twice, or a map and its inverse) (LEAN, section 3.5). This is the rule a node that mixes two materials must implement.

**Displacement (LEADR).** The same five moments, stored for the displacement's gradient in texture space and transformed by the Jacobian of the parameterisation, give the slope distribution in the tangent frame, so stretching and shearing the surface changes the roughness consistently.

**A consequence for tiling and blending** (derived here from the above, not taken from a paper). Three independent samples of equal variance blended with weights $w_i$ have variance $\sigma^2 \sum_i w_i^2$. A normal map blended linearly as derivatives therefore loses up to two thirds of its slope variance at the centre of each triangle: the surface is smoother there, and its roughness is under-reported by exactly $(1 - \sum_i w_i^2)\,\sigma^2$ per axis. Either blend the derivatives with the variance-preserving operator (their mean is the mean slope, usually zero), or return the lost variance as roughness.

This is the model for every boundary between scales in the [architecture](../architecture.md#6-crossing-a-scale): detail that the footprint no longer resolves is returned as a mean and a variance.

### C · Material graphs and their languages

- **Open Shading Language** (Gritz, Stein, Kulla, Conty; ACM SIGGRAPH 2010 Talks, ✓): the successor to RenderMan SL in offline renderers; closures instead of illumination loops.
- **MaterialX** (Lucasfilm, 2012; open source 2017; now an Academy Software Foundation project; dates ○): a renderer-neutral description of a node graph, with code generation to GLSL, OSL, MDL and others.
- **OpenPBR Surface** (Academy Software Foundation; version 1.0 released in June 2024, ✓ from the trade press): the successor to the Autodesk Standard Surface and the Adobe Standard Material, developed as a subproject of MaterialX. A paper by its authors, *OpenPBR: Novel Features and Implementation Details* (arXiv 2512.23696, ✓ for title and id), was not read.
- **Substance Designer** (Allegorithmic, now Adobe; ○): the industry's procedural material tool, and the graph format the research below targets.
- **Blender shader and geometry nodes; three.js Shading Language (TSL)** (○): node graphs that compile to GLSL or WGSL ([real-time substrate](realtime-substrate.md)).

### D · Inverse and generative procedural materials

A material graph is a program $M(\boldsymbol{\theta})$ producing maps. If every node is differentiable, the parameters come from a photograph $I$ by gradient descent on a perceptual loss:

$$\boldsymbol{\theta}^* = \arg\min_{\boldsymbol{\theta}}\ \mathcal{L}\big(R(M(\boldsymbol{\theta})),\, I\big)$$

with $R$ a differentiable renderer and $\mathcal{L}$ a feature-statistics distance (Gram matrices). The graph structure itself is then predicted by a sequence model, and since 2025 by a vision-language model writing the graph as code.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2018 | Deschaintre, Aittala, Durand, Drettakis, Bousseau. Single-Image SVBRDF Capture with a Rendering-Aware Deep Network. ACM TOG 37(4) (SIGGRAPH) | The non-procedural baseline: a network predicts the maps themselves from one photograph, trained through a rendering loss | ✓ |
| 2019 | Hu, Dorsey, Rushmeier. A Novel Framework for Inverse Procedural Texture Modeling. ACM TOG 38(6) (SIGGRAPH Asia) | Choose a graph and predict its parameters from an image | ✓ |
| 2020 | Shi et al. MATch: Differentiable Material Graphs for Procedural Material Capture. ACM TOG 39(6) | A differentiable implementation of the node library (DiffMat) | ✓ |
| 2020 | Guo, Hašan, Yan, Zhao. A Bayesian Inference Framework for Procedural Material Parameter Estimation. CGF 39(7) | Posterior sampling instead of a point estimate | ✓ |
| 2022 | Hu et al. An Inverse Procedural Modeling Pipeline for SVBRDF Maps. ACM TOG 41(2) | From captured maps to a procedural model of them | ✓ |
| 2022 | Hu, Guerrero, Hašan, Rushmeier, Deschaintre. Node Graph Optimization Using Differentiable Proxies. SIGGRAPH conference papers | Learned proxies for the non-differentiable generator nodes | ✓ |
| 2022 | Guerrero, Hašan, Sunkavalli, Měch, Boubekeur, Mitra. MatFormer: A Generative Model for Procedural Materials. ACM TOG 41(4) | A transformer that generates graphs | ✓ |
| 2023 | Hu, Hašan, Guerrero, Rushmeier, Deschaintre. Generating Procedural Materials from Text or Image Prompts. SIGGRAPH conference papers | Conditional graph generation | ✓ |
| 2023 | Li, Shi, Hähnlein. End-to-End Procedural Material Capture with Proxy-Free Mixed-Integer Optimization. ACM TOG 42(4) | Optimises discrete and continuous parameters together | ✓ |
| 2023 | Baldi, Allègre, Dischler. Differentiable point process texture basis functions for inverse procedural modeling of cellular stochastic structures. Computers & Graphics | Differentiable cellular structures; compared against the proxy approach | ✓ |
| 2023 | Vecchio et al. ControlMat: A Controlled Generative Approach to Material Capture. arXiv 2309.01700; later in ACM TOG (the journal is recalled) | A diffusion model that generates tileable map sets from a photograph: the non-procedural competitor | ✓ |
| 2024 | Vecchio, Deschaintre. MatSynth: A Modern PBR Materials Dataset. arXiv 2401.06056; CVPR (the conference is recalled) | An open dataset of physically based map sets under permissive licences | ✓ |
| 2025 | VLMaterial: Procedural Material Generation with Large Vision-Language Models. arXiv 2501.18623 | A fine-tuned vision-language model writes the material as a program | ✓ |
| 2025 | MultiMat: Multimodal Program Synthesis for Procedural Materials using Large Multimodal Models. arXiv 2509.22151 | The model sees intermediate node outputs while writing the graph | ✓ |
| 2026 | ShaderAgent: Self-Evolving Agentic Procedural Material Generation (arXiv, November 2026); Reflecting Process Expertise in Procedural Material Generation (arXiv 2607.13318) | Agent loops that render, inspect and revise the graph | ✓ |

### E · Texture delivery

- **Virtual texturing**: Barrett, Sparse Virtual Textures (GDC 2008; ○, seen only as a citation in later slides); Mittring, Advanced Virtual Texture Topics (ACM SIGGRAPH 2008 Games, in the course Advances in Real-Time Rendering; ✓); van Waveren, id Tech 5 Challenges (SIGGRAPH 2009 course Beyond Programmable Shading; ✓). Procedural content is rendered into the virtual texture on demand, which is how terrain materials are shaded in current engines ([terrain and water](04-terrain-and-water.md)).
- **Triplanar mapping**: Geiss, Generating Complex Procedural Terrains Using the GPU, GPU Gems 3 (2007), chapter 1 (✓ for the record; that it is the source of the technique is recalled): texture a surface with no parameterisation by blending three planar projections by the normal. Normals from the three projections are combined as surface gradients (Mikkelsen 2020, section B).

## In the library

Nothing is built. The plan ([roadmap, M1](../roadmap.md#m1--surface)):

- **One output type**: base colour, roughness, metallic, normal and height, each with the slope variance of what was filtered away. A generator that cannot give the variance says so.
- **Tiling and blending** with histogram preservation: the highest value per line of code in this chapter, and the bridge between a photograph and an unbounded surface.
- **A small set of procedural surface models** built only from [layer 1](01-signal.md), as the test that the vocabulary is sufficient.
- **Triplanar and solid mapping**, so that a [shape](02-shape.md) needs no parameterisation.

What the reading adds to that plan, as proposals and not as decisions:

- The encodings of the glTF 2.0 table in section B are a ready definition of the output type: perceptual roughness with $\alpha = r^2$, linear data maps, an sRGB base colour, occlusion as a separate scalar that touches indirect light only.
- The variance is a slope covariance (three numbers) beside a mean slope (two), in the units of section B, so that anisotropy survives and layers mix by the rule of LEAN.
- Tiling and blending divides into two forms with different costs: the form with a histogram transformation, which needs a precomputed Gaussianised exemplar and an inverse table per level of detail, and the form without, which needs nothing and suits normals. Both use the lattice and the hash already in [substrate](00-substrate.md) and [signal](01-signal.md).

## Open problems

- **Filtering a non-linear chain.** Noise through a colour map has a treatment that is exact only when the values inside the footprint are Gaussian (2013; the table filtered per level of detail in section A is its practical form); noise through an arbitrary graph has none. The general fallback is to filter after shading, by supersampling or stochastically (2024). Decide which node types the library filters in closed form and which fall back.
- **Roughness from variance under GGX.** $\alpha'^2 = \alpha^2 + 2\sigma^2$ is exact for Beckmann. GGX has no finite slope variance, so the same rule there is an approximation whose error this chapter has not measured. The contract must say which distribution its variance is stated for.
- **Slope variance through tiling and blending.** None of the works read treats it. Section B derives that linear blending of derivatives removes $(1 - \sum_i w_i^2)\,\sigma^2$; whether the variance-preserving operator applied to derivatives, or the sharpened weights of hex-tiling, keeps the measured slope variance of real exemplars is to be tested here. The blend also has a term in the gradient of the weights when a height, not a normal, is blended.
- **Scalar or covariance.** Three numbers per sample cost more than one. Whether the output type carries the full covariance or its largest eigenvalue is undecided.
- **Independence.** Histogram preservation assumes independent tiles; the 2023 work on autocovariance shows that uniform random offsets also lose the exemplar's long-range correlations. Which offset sampler the library uses is open.
- **Differentiability.** It is a property of how the node library is written: cheap if decided at the start, a rewrite later. Whether this library needs gradients with respect to parameters is undecided.
- **A graph, or functions?** The research in section D targets node graphs; the core is a function library. The smallest form of graph that lets those methods drive this library is open ([authoring and control](authoring-and-control.md)).
- **Not yet read.** Heitz and Neyret 2018 (the three-dimensional transformation and its supplemental material), Heitz et al. 2013 and 2014, Kaplanyan et al. 2016, and the masking and shadowing part of LEADR. A design that depends on any of them should read it first.
