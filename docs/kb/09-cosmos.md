# 09 · Cosmos

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). **This chapter is a first pass, and the thinnest in the knowledge base.** Procedural universes are largely an engineering tradition, published as games, tools and student theses; the confirmed research literature is small. The physics below is textbook material and is recalled (○): it must be checked against the sources named in [books and surveys](books-and-surveys.md) before a generator depends on a number.

## Scope

Everything above a planet: stars and their properties, the planets around them and how they move, the shape of a galaxy, and the arrangement of galaxies. The layer is almost entirely statistical, a set of distributions sampled over the [seed tree](00-substrate.md), and almost free of simulation, because at these scales nothing visibly changes in a human lifetime except orbits, and orbits have a closed form.

## Where the book left it

Not covered. The book's largest object is a planet.

## State of the art

### A · Stars

The number of stars born with mass $m$ follows the **initial mass function**, a power law $\xi(m) \propto m^{-\alpha}$: $\alpha = 2.35$ in Salpeter's original form, and in the commonly used broken form $\alpha = 1.3$ for $0.08 \le m < 0.5$ and $\alpha = 2.3$ above (masses in solar units). A segment between $m_{lo}$ and $m_{hi}$ is sampled from a uniform $u$ by inverting its cumulative distribution:

$$m = \Big[\, m_{lo}^{\,1-\alpha} + u\,\big(m_{hi}^{\,1-\alpha} - m_{lo}^{\,1-\alpha}\big) \Big]^{\frac{1}{1-\alpha}}$$

For a star on the main sequence the mass then fixes nearly everything else, to the accuracy a picture needs: luminosity $L \propto m^{3.5}$, radius $R \propto m^{0.8}$, lifetime $\tau \approx 10\ \text{Gyr} \cdot m^{-2.5}$, and the surface temperature from $L = 4\pi R^2 \sigma T^4$. Colour is the black-body spectrum at $T$ integrated against the colour-matching functions. Most of a galaxy's stars are therefore small, red and faint, and most of its light comes from a few that are large, blue and short-lived: the reason level of detail by luminosity works (section C).

### B · Planetary systems

**Motion** is the part with a closed form. A body on a Kepler orbit with semi-major axis $a$ and eccentricity $e$ around a mass $M$ has mean motion $n = \sqrt{GM/a^3}$, mean anomaly $\mathcal{M} = n\,(t - t_0)$, and position from the eccentric anomaly $E$:

$$\mathcal{M} = E - e \sin E, \qquad r = a\,(1 - e \cos E)$$

The first equation is solved by a few Newton iterations. The state at any time is a function of $t$ alone, with nothing integrated: random access in time, which is what the [architecture](../architecture.md#54-units-and-time) asks of every layer that can provide it.

**Population** is statistics from the exoplanet literature, not a formation simulation: how many planets, at what spacing, of what mass. Useful constraints (all ○): neighbouring orbits must be separated by several mutual Hill radii to be stable; radius follows mass by a broken power law that separates rocky worlds, Neptune-like worlds and giants; the distance at which liquid water is possible scales as $\sqrt{L}$. These supply the parameters a [planet](08-planet.md) needs from above: mass, radius, insolation, rotation, age.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2015 | Hommeland. Procedural generation of multiple stable, small-scale solar systems using 3D N-Body simulation. Thesis | Generating systems that stay stable, and an approximate N-body method for the GPU | ✓ |
| 2020 | Barnes et al. VPLanet: The Virtual Planet Simulator. *PASP* | An open-source code coupling orbital, stellar, atmospheric and interior evolution of a planetary system over billions of years | ✓ |
| 2021 | Burn et al. The New Generation Planetary Population Synthesis (NGPPS) IV: Planetary systems around low-mass stars. *Astronomy & Astrophysics* | How the population of planets depends on the mass of the star | ✓ |
| 2022 | Stark. ExoVista: A Suite of Planetary System Models for Exoplanet Studies. *The Astronomical Journal* | A tool that quickly generates thousands of quasi-self-consistent planetary systems, bodies and dust, as functions of time | ✓ |
| 2024 | Burn, Mordasini. Planetary Population Synthesis. Springer | The review of the method and of what the synthetic populations predict | ✓ |

### C · Galaxies

A disc galaxy is, to first order, a few smooth profiles: a disc whose surface density falls exponentially with radius, $\Sigma(R) = \Sigma_0\, e^{-R/R_d}$, with a vertical profile $\mathrm{sech}^2(z/z_0)$; a central bulge following a Sérsic law, $I(R) = I_e \exp\{-b_n[(R/R_e)^{1/n} - 1]\}$; and spiral arms that are a density modulation along logarithmic spirals, $R = R_0\, e^{\theta \tan p}$ with pitch angle $p$. What makes one galaxy differ from another of the same parameters is the irregular structure on top: clumps, dust lanes, star-forming regions. Groeneboom and Dahle (2014) build exactly that model: bulge, disc, stars and dust as components with empirical profiles, each perturbed by procedural noise, and ray-traced. It is [layer 1](01-signal.md) and [layer 2](02-shape.md) applied at $10^{21}$ metres.

**Level of detail** follows from section A. A cell of the galaxy holds a number of stars drawn from a Poisson distribution whose mean is the density times the volume. From far away only the cell's total light is needed, which is the profile itself. Closer, the brightest stars are resolved first, because the luminosity function is steep; the rest remain a diffuse glow whose brightness is the profile minus what has been resolved. That subtraction is the [amplification rule](../architecture.md#6-crossing-a-scale): resolving detail must not change the mean.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2014 | Groeneboom, Dahle. Introducing GAMER: A Fast and Accurate Method for Ray-tracing Galaxies Using Procedural Noise. *The Astrophysical Journal* | Galaxy components with empirical intensity profiles plus procedural noise, validated against observed galaxies | ✓ |
| 2016 | Elfwering. Procedurally Generating an Artificial Galaxy. Student paper, Lund University | About thirty equations from observed statistics that produce a spiral galaxy of $10^{11}$ systems | ✓ |
| 2018 | Taddei. Generazione procedurale di galassie. Thesis, SUPSI | Stars and planets of a galaxy from astronomically grounded distributions, rendered | ✓ |
| 2020 | Procedural generation of 3D realistic galactic dust and nebulas (the index shows no authors or venue) | Ray-marched volumetric nebulae from constrained procedural noise | ✓ |
| 2021 | Lanusse et al. Deep generative models for galaxy image simulations. *MNRAS* | A learned generator of galaxy images, for comparison | ✓ |
| 2022 | Moinet. Sculpting procedural noise: real-time rendering of interstellar dust clouds and solar flares | Noise shaped into dust clouds and flares in real time | ✓ |

### D · Large-scale structure

Galaxies are not scattered uniformly: they lie along the filaments and sheets of the cosmic web. To the accuracy of a picture this is a **random field with a prescribed power spectrum**: the density contrast $\delta(\mathbf{x}) = \sum_{\mathbf{k}} \tilde\delta(\mathbf{k})\, e^{i\mathbf{k}\cdot\mathbf{x}}$ with Gaussian amplitudes of variance $P(k)$, sharpened into filaments by moving matter along the gradient of its own potential (the Zel'dovich approximation, $\mathbf{x} = \mathbf{q} - D(t)\,\nabla\phi(\mathbf{q})$ with $\nabla^2 \phi = \delta$). The measurable signature is the two-point correlation function of galaxy positions, close to a power law $\xi(r) \approx (r/r_0)^{-1.8}$ on scales of a few megaparsecs.

A field defined by its spectrum is what [layer 1](01-signal.md) calls spectral noise. The ocean of [layer 4](04-terrain-and-water.md), the fractal terrain of the baseline book and the cosmic web are the same generator with three different spectra, which is the strongest argument for getting that generator right once.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2020 | Marsden, Shankar. Using Unreal Engine to Visualize a Cosmological Volume. *Universe* | The cosmic web from a simulation's catalogue rendered in real time with instanced galaxies | ✓ |
| 2024 | The New Worlds Simulations: Large-scale Simulations across Three Cosmologies. arXiv 2406.07276 | What the reference data are: very large N-body simulations | ✓ |

### E · Shipped precedents (all ○)

*Elite* (1984): eight galaxies from a 48-bit seed. *Frontier: Elite II* (1993): a galaxy of some $10^{11}$ systems from a density map and a seed. Celestia and Gaia Sky: real star catalogues in an octree ordered by brightness, the level-of-detail scheme of section C. Space Engine (2010 on): a procedural universe continuous from galaxy clusters to planetary surfaces. *Elite Dangerous* (2014): a full-scale galaxy that mixes catalogue stars with generated ones.

## In the library

Nothing is built. The sketch ([roadmap, M5](../roadmap.md#m5--cosmos)):

- **Sampling functions** for the distributions of sections A to C, as point functions of a seed.
- **Kepler motion** as a point function of time.
- **A galaxy as a density field** (layer 2) with noise (layer 1), and an octree over it whose cells are seed-tree nodes.
- **The large-scale field** from sparse-convolution noise with a target spectrum, so that it keeps random access where an FFT box does not.

**Tests:** the histogram of sampled masses against the initial mass function; conservation of total light between the resolved and the diffuse representation of a cell; the two-point correlation function of generated positions against its target.

## Open problems

- **Sources.** Bring sections A to D to the marking standard, from the textbooks.
- **Identity.** A galaxy has more stars than a 32-bit seed has values ([substrate](00-substrate.md), section B).
- **A random-access field with a steep, prescribed spectrum** over many decades of scale, and its sharpening into filaments without a global solve.
- **Dynamic range.** From a galaxy's surface brightness to a star's disc is many orders of magnitude of radiance; the output units and the tone mapping contract are undecided.
- **Time scales.** A planet's year, a galaxy's rotation and the age of a star differ by ten orders of magnitude; which of them an observer can ever see change decides what needs a time argument.
- **How physical is enough.** Every relation here is a first-order fit. The criterion is that a generated system does not contradict what a viewer knows, not that it would survive peer review.
