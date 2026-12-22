# 01 · Signal: noise, fractals, spectral control

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

Scalar and vector fields that are pure functions of position: the raw material every other layer shapes. A signal generator owes its caller a value, a gradient, a range, a spectrum and a filtered form ([the layer contract](../architecture.md#4-the-layer-contract)).

## Where the book left it

Lattice gradient noise (Perlin 1985, improved 2002 with the quintic fade $6t^5 - 15t^4 + 10t^3$ and twelve fixed gradients), fractional Brownian motion as a sum of octaves, Musgrave's multifractals, and Worley's cellular basis. For lacunarity $\lambda$ and Hurst exponent $H$:

$$f(\mathbf{x}) = \sum_{i=0}^{n-1} \lambda^{-iH}\, \mathrm{noise}(\lambda^i \mathbf{x}), \qquad S(k) \propto k^{-(2H+1)} \text{ along any line}, \qquad D = E + 1 - H$$

with $D$ the fractal dimension of the graph over an $E$-dimensional domain ($D = 3 - H$ for a terrain). The book treats the spectrum as a consequence of the construction. The work since treats it as the specification.

## State of the art

**1. Cheaper and cleaner lattice noise.** Simplex noise evaluates $N+1$ corners of a simplex instead of $2^N$ of a cube, with skew and unskew factors $F_N = (\sqrt{N+1}-1)/N$ and $G_N = (1 - 1/\sqrt{N+1})/N$, and a radially symmetric kernel $(r^2 - |\mathbf{d}|^2)^4$ that makes the analytic gradient cheap.

**2. Band-limited noise.** Perlin noise is not band-limited, so an octave sum aliases or loses detail. Wavelet noise builds each band as $N = R - (R{\downarrow}){\uparrow}$: a random image minus its own downsampled-then-upsampled copy, so the band is orthogonal to every coarser one.

**3. Noise with a prescribed spectrum (sparse convolution).** Gabor noise is a sum of randomly placed, randomly weighted Gabor kernels:

$$N(\mathbf{x}) = \sum_i w_i\, g(\mathbf{x} - \mathbf{x}_i), \qquad g(\mathbf{x}) = K e^{-\pi a^2 |\mathbf{x}|^2} \cos\!\big(2\pi F_0\, \mathbf{x}\cdot\boldsymbol{\omega}_0\big)$$

Its power spectrum is a pair of Gaussians at $\pm F_0 \boldsymbol{\omega}_0$ whose width is set by $a$, so frequency, orientation and bandwidth are direct parameters, and the noise can be filtered analytically and applied to a surface without a parameterisation.

**4. Noise by example.** A Gaussian texture is fully described by its power spectrum, so its parameters can be estimated from a photograph (Gabor noise by example, local random-phase noise, texton noise). Histogram-preserving blending drops the Gaussian restriction in practice: blend three randomly offset patches of a Gaussianised input $G$ with barycentric weights $w_i$ and restore the variance,

$$G' = \frac{\sum_i w_i G_i - \mu}{\sqrt{\sum_i w_i^2}} + \mu ,$$

then undo the Gaussianisation with a lookup table. Three texture fetches, no visible repetition; it shipped in game engines within a year.

**5. Phase instead of amplitude.** Phasor noise takes the argument of a complex Gabor noise, $\varphi(\mathbf{x}) = \arg \sum_i e^{-\pi a^2|\mathbf{x}-\mathbf{x}_i|^2} e^{\,i 2\pi F (\mathbf{x}-\mathbf{x}_i)\cdot\mathbf{u}}$, and feeds it to any periodic profile, $s(\varphi)$. The oscillation keeps full contrast everywhere, which sums of Gaussians cannot do. It is the basis of the 2023 terrain-detail method in [terrain and water](04-terrain-and-water.md).

**6. Vector noise.** Curl noise: take $\mathbf{v} = \nabla \times \boldsymbol{\psi}$ of a noise potential and the field is divergence-free by construction, so it advects particles like an incompressible fluid at the cost of a few noise evaluations.

**7. Hashing.** Permutation tables and `fract(sin(...))` gave way to integer hashes evaluated in the shader, which are fast, statistically tested, and bit-identical across GPUs.

**8. Learned noise.** One diffusion model that produces many noise types and blends between them under interpretable parameters (2024).

### Filtering is part of the definition

The book leaves antialiasing to the shader author. Since 2005 the filtered value is part of what a noise is. For a pixel footprint $\ell$ (in the noise's own units) a basis with centre frequency $f$ contributes nothing representable once $f \ell \gtrsim \tfrac12$. The options, in rising cost:

- **Clamp the octave count** to $n(\ell) = \log_\lambda\!\big(1/(2 f_0 \ell)\big)$ and fade the last octave by the fractional part. Cheap, approximate, and what the library does today.
- **Fade by the screen-space derivative** of the coordinate, per octave.
- **Analytic filtering**, where the spectrum is known in closed form: Gabor noise filters by multiplying two Gaussians.
- **Filter the moments, not the value**, when the noise passes through a non-linear map (a colour ramp, a normal, a shading model): see [material](03-material.md), section B.

Measured on the library's own bases (`npm run spectrum`, [ADR 0005](../adr/0005-filtering.md)): 99% of the energy of one octave lies below 0.88 cycles per unit for value noise, 1.15 for gradient noise and 1.82 for simplex noise, so one clamp threshold cannot suit all three. At a sample spacing of ½ the aliased share of an unfiltered octave is 0.4%, 1.8% and 37%. Value and gradient noise are sums of a separable piecewise polynomial over the lattice, so their mean over an axis-aligned box has a closed form over three lattice points per axis: the fade weight $1 - s(|t|)$ is replaced by $\big(A(t + w/2) - A(t - w/2)\big)/w$, with $A$ its antiderivative. Simplex noise, whose kernel is radial, has no such form.

## In the library

| From the literature | In the code | State |
|---|---|---|
| Value and gradient lattice noise with the quintic fade, analytic gradient | `value2d`, `value3d`, `gradient2d`, `gradient3d` | Built |
| Simplex noise, kernel $(\tfrac12 - r^2)^4$, analytic gradient | `simplex2d`, `simplex3d` | Built, with normalisation constants derived and tested. The simplex is picked by a strict ranking of the fractional coordinates: the cyclic comparison of the shader literature ($x \ge y,\ y \ge z,\ z \ge x$) is not an order when all three are equal, and returns a wrong value on those lines |
| Cellular basis: $F_1$, $F_2$, cell id | `cellular2d`, `cellular3d` | Built. Distances are saturated at 1, which makes a $3^n$ neighbourhood search exact and continuous |
| fBm, ridged multifractal, derivative-damped fBm; fractional octave count | `fbm*`, `ridged*`, `damped*` | Built; octave $i$ uses seed $+\,i$ |
| Octave clamp from a footprint | `lodOctaves` | Built |
| Octave clamp calibrated to each basis's band edge, with contrast kept | `lodOctaves(…, bandEdge)`, `BAND_EDGE_*`, `fractalAmplitude` | Built |
| Curl noise from analytic gradients | `curl2d`, `curl3d` | Built |
| Domain warping with its Jacobian | `warp2d`, `warp3d`, `warpStretch2d` | Built: the displacement is a vector of independent fBm and the Jacobian comes from the analytic gradients, so gradients, footprints and a local distance bound pass through the warp ([shape](02-shape.md), section B) |
| Gabor noise with a fixed impulse count per cell and analytic normalisation; phasor noise | `gabor2d`, `phasor2d` | Built, 2D. The envelope is shifted to reach zero at the kernel radius, so the noise is continuous |
| Periodic (tiling) lattice noise | `value*Periodic`, `gradient*Periodic`, `cellular*Periodic` | Built for value, gradient and cellular: integer periods per axis (0 leaves an axis free), the lattice index wrapped before hashing, so the function equals the plain one inside the base tile. Periodic simplex (`simplex2dPeriodic`, `simplex3dPeriodic`) uses lattices that tile, after Gustavson and McEwan 2022: in 2D vertices $(i - j/2,\, j)$ with kernel $(0.8 - r^2)^4$, any integer period in $x$ and an even one in $y$; in 3D the simplex3d lattice reoriented, any integer periods. The kernel radii, the absence of support outside each simplex and the scales (closed form $1/0.55^4$ in 2D; the simplex3d constant in 3D) were checked numerically here, not taken from the paper |
| Rotating gradients | | Planned |
| 4D simplex noise | `simplex4d` | Built, with analytic gradient: skew $F_4 = (\sqrt5 - 1)/4$, unskew $G_4 = (5 - \sqrt5)/20$, the simplex chosen by ranking the four fractional coordinates. The least squared height of the 24 simplices of a cell is $\tfrac12$, so the kernel is $(\tfrac12 - r^2)^4$ as in 2D and 3D; the scale is the reciprocal of the largest reachable sum, found numerically. Gradients are uniform on the 3-sphere (Hopf coordinates) |
| Shaping functions of the baseline book's chapter 2 | `pulse`, `pulseTrain`, `bias`, `gain`, `boxstep`, `spline` and others | Built (`math/shape`). `bias` and `gain` exist in Perlin's power form and in Schlick's rational form, which needs no `pow` and so is identical on every device |
| Box-filtered step, pulse and pulse train | `filteredStep`, `filteredPulse`, `filteredPulseTrain` | Built: the mean over a footprint of width $w$ in closed form. For the train, $\int_0^t = d\,\lfloor t \rfloor + \min(\operatorname{fract} t,\, d)$ in periods, so the cost does not grow with the number of periods under the footprint. Checked against a supersampled mean. A box filter is not band-limiting: its side lobes leave faint residual rings on the gallery's zone plate |
| Measured spectrum of each lattice noise | `npm run spectrum` | Built: radial quantiles, energy above the Nyquist frequency with and without a box mean, error of cheap estimators |
| Filtered value and gradient noise, and their fBm | `filteredValue*`, `filteredGradient*`, `filteredFbm*` | Built: the mean over the box of side `footprint`, with its gradient, in closed form over three lattice points per axis; exact up to a footprint of 1, checked against supersampling. Beyond 1 the mean at 1 fades linearly to zero at 2: for gradient noise that is within a few percent of the best constant; value noise keeps half its rms at a footprint of 2, which the fade drops |
| Filtered simplex noise, and its fBm | `filteredSimplex*`, `filteredFbm*` | Built: an approximation of the mean by 2-point Gauss-Legendre quadrature per axis, with its measured error ([ADR 0005](../adr/0005-filtering.md)) |
| A filtered form for simplex noise and a fade for the non-linear functions | | Proposed in [ADR 0005](../adr/0005-filtering.md), not built |
| Wavelet noise; anisotropic and solid Gabor noise; wave noise | | Not planned yet; candidates once filtering is decided |
| By-example noise | | Belongs to [material](03-material.md) |

Every function takes a `u32` seed and exists as a WGSL module and a TypeScript reference with the same constants and order of operations; the shader is checked against the reference in a headless browser ([ADR 0002](../adr/0002-determinism.md), [ADR 0003](../adr/0003-function-contract.md)). Lattice noise uses only `+ − × floor min max sqrt`, no trigonometric built-in.

## Open problems

- **Which filtered form is contractual.** An octave clamp is not a band limit. [ADR 0005](../adr/0005-filtering.md) proposes the mean over the footprint and measures every basis against it; it is not ratified. Open inside it: box or Gaussian as the reference, and what simplex noise gets.
- **Gradients through the level of detail.** A fractional octave count makes the value continuous in $\ell$; its gradient with respect to position must stay consistent with it.
- **Spectral control in three dimensions and in time** at a cost a fragment shader can pay. Wave noise (2025) is the current answer to read.
- **Split coordinates** fix lacunarity at 2 ([substrate](00-substrate.md)); whether the plain and split forms can share one implementation.
- **The simplex-noise patent** (US 6,867,776) is recalled as having expired in January 2022 (○). Confirm before a release that states it.

## References

| Year | Work | Contribution | V |
|---|---|---|---|
| 2001, 2002 | Perlin. Noise hardware (SIGGRAPH course notes); Improving Noise (SIGGRAPH 2002) | Simplex noise; the improved gradient noise the book describes (Improving Noise read in full) | ✓ |
| 2005 | Gustavson. Simplex noise demystified. Linköping University, a note dated 22 March 2005 | The readable derivation everyone implements from (read in full) | ✓ |
| 2005 | Cook, DeRose. Wavelet Noise. SIGGRAPH | Band-limited noise; the aliasing analysis of Perlin noise on surfaces | ✓ |
| 2005 | Olano. Modified Noise for Evaluation on Graphics Hardware. Graphics Hardware | Noise without texture lookups | ○ |
| 2007 | Bridson, Houriham, Nordenstam. Curl-Noise for Procedural Fluid Flow. SIGGRAPH | Divergence-free procedural velocity fields | ○ |
| 2008 | Goldberg, Zwicker, Durand. Anisotropic Noise. SIGGRAPH | Oriented band-pass noise tiles with good filtering | ✓ |
| 2008 | Kensler, Knoll, Shirley. Better Gradient Noise. University of Utah technical report | Fixes to hashing and reconstruction in Perlin noise | ○ |
| 2009 | Lagae, Lefebvre, Drettakis, Dutré. Procedural Noise using Sparse Gabor Convolution. ACM TOG (SIGGRAPH) | Gabor noise; spectral control; setup-free surface noise | ✓ |
| 2010 | Lagae et al. A Survey of Procedural Noise Functions. CGF 29(8) | The survey ([books and surveys](books-and-surveys.md); read in full) | ✓ |
| 2010 | Lagae, Vangorp, Lenaerts, Dutré. Procedural isotropic stochastic textures by example. Computers & Graphics | Multiresolution noise weights from an exemplar | ✓ |
| 2011 | Lagae, Drettakis. Filtering Solid Gabor Noise. SIGGRAPH | Anisotropic filtering of solid noise sliced by a surface | ○ |
| 2012 | Galerne, Lagae, Lefebvre, Drettakis. Gabor Noise by Example. ACM TOG | Noise parameters estimated from a Gaussian texture | ✓ |
| 2012 | McEwan, Sheets, Richardson, Gustavson. Efficient computational noise in GLSL. JGT 16(2); arXiv 1204.1461 | Texture-free Perlin and simplex noise in a shader; the "webgl-noise" code | ✓ |
| 2014 | Gilet, Sauvage, Vanhoey, Dischler, Ghazanfarpour. Local random-phase noise for procedural texturing. ACM TOG | Separate spatial and spectral sampling; structured features by fixing phase | ✓ |
| 2015 | Dorn, Barnes, Lawrence, Weimer. Towards Automatic Band-Limited Procedural Shaders. CGF | A band-limited version of a shader as a continuous function of the sampling rate, by analytic convolution where an exact form exists and approximations where it does not | ✓ |
| 2017 | Galerne, Leclaire, Moisan. Texton Noise. CGF | Any Gaussian texture as a sparse sum of a small bilinear "texton"; about 30 fetches | ✓ |
| 2018 | Heitz, Neyret. High-Performance By-Example Noise using a Histogram-Preserving Blending Operator. PACMCGIT (HPG) | Tiling and blending; twenty times faster than procedural by-example noise | ✓ |
| 2019 | Burley. On Histogram-Preserving Blending for Randomized Texture Tiling. JCGT 8(4), pp. 31–53 | The production refinement (clipping, exponentiated weights); read in full for the [material](03-material.md) chapter | ✓ |
| 2019 | Tricard, Efremov, Zanni, Neyret, Martínez, Lefebvre. Procedural Phasor Noise. ACM TOG (SIGGRAPH) | Phase field with controllable profile and full contrast | ✓ |
| 2019 | Tavernier, Neyret, Vergne, Thollot. Making Gabor Noise Fast and Normalized. Eurographics short | 17 to 24 times faster Gabor noise from implementation changes | ✓ |
| 2020 | Jarzynski, Olano. Hash Functions for GPU Rendering. JCGT 9(3) | Measured quality and speed of shader hashes; the `pcg` family. Read in full; see [substrate](00-substrate.md) | ✓ |
| 2020 | Guehl et al. Semi-Procedural Textures Using Point Process Texture Basis Functions. CGF | A single parametric structure model (cells, cracks, grains) plus data-driven colour | ✓ |
| 2021 | Lutz, Sauvage, Dischler. Cyclostationary Gaussian noise: theory and synthesis. CGF | Noises with periodic spatial variation | ✓ |
| 2021 | Taylor et al. Prime gradient noise. Computational Visual Media | Lattice noise with reduced axial correlation | ✓ |
| 2022 | Gustavson, McEwan. Tiling Simplex Noise and Flow Noise in Two and Three Dimensions. JCGT 11(1) | `psrdnoise`: periodic, rotating-gradient simplex noise with analytic derivatives | ○ |
| 2022 | Grenier, Sauvage, Dischler, Thery. Color-mapped noise vector fields for generating procedural micro-patterns. CGF | A 2D transfer function over a noise vector field; real-time filtering | ✓ |
| 2024 | Maesumi, Hu, Saeedi, Kim, Guerrero, Ritchie. One Noise to Rule Them All. ACM TOG; arXiv 2404.16292 | A diffusion model spanning many noise types, spatially varying | ✓ |
| 2025 | Guehl et al. Multi-Dimensional Procedural Wave Noise. ACM TOG | Spectral control cheap enough for solid (3D, 3D+t) noise | ✓ |
