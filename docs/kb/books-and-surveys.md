# Books and surveys after 2003

Books link to Amazon where a print edition exists; books that are also free online say so. As an Amazon Associate I earn from qualifying purchases.

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

No book has replaced *Texturing and Modeling* ([Amazon](https://www.amazon.com/dp/1558608486/ref=cm_sw_r_as_gl_api_gl_i_ACAPCJYWM0K398MQN9XG?linkCode=ml1&tag=meta-agentic-ai-20&linkId=908423938af6cdb02fc1c7b3b8830551&gaOptInStatus=true)) as a single volume, and no fourth edition is recalled to exist (○). The field split: the mathematics went into surveys, the practice into GPU collections and conference courses, and a large share into web articles and shader collections that have no ISBN.

## Books

| Year | Work | Why it matters here | V |
|---|---|---|---|
| 2004, 2005, 2007 | *GPU Gems* 1 (Fernando, ed.), 2 (Pharr, ed.), 3 (Nguyen, ed.). Addison-Wesley; free online from NVIDIA. Amazon: [1](https://www.amazon.com/dp/0321228324/ref=cm_sw_r_as_gl_api_gl_i_AD2VYC8M7WW34TFX030A?linkCode=ml1&tag=meta-agentic-ai-20&linkId=94a0907ccbc88e460b2f69d9e3c0e45b&gaOptInStatus=true), [2](https://www.amazon.com/dp/0321335597/ref=cm_sw_r_as_gl_api_gl_i_WCBBBQNQY8QW7CFBV131?linkCode=ml1&tag=meta-agentic-ai-20&linkId=5a24b5d87853ae6044b30837b0a8f7a6&gaOptInStatus=true), [3](https://www.amazon.com/dp/0321515269/ref=cm_sw_r_as_gl_api_gl_i_QW37VNYGQW742B4N760B?linkCode=ml1&tag=meta-agentic-ai-20&linkId=b9f247bda486e60d7192f503cbb85ee4&gaOptInStatus=true) | The bridge from the book's CPU shaders to the GPU. Vol. 1: water from physical models, improved Perlin noise. Vol. 2: geometry clipmaps on the GPU, atmospheric scattering, improved noise on the GPU. Vol. 3: Geiss's procedural terrain from a 3D density function | ○ |
| 2004 to 2023 | Pharr, Jakob, Humphreys. *Physically Based Rendering: From Theory to Implementation*. 4th ed., MIT Press, 2023; free online · [Amazon](https://www.amazon.com/dp/0262048027/ref=cm_sw_r_as_gl_api_gl_i_YXSEFB2TG4HHEM3FYS94?linkCode=ml1&tag=meta-agentic-ai-20&linkId=e51ceabb78343762b8c9e802cacf6aff&gaOptInStatus=true) | The reference for sampling, filtering, textures and materials as an offline renderer treats them; the literate-programming form makes every claim executable | ○ |
| 2011 | Cozzi, Ring. *3D Engine Design for Virtual Globes*. CRC Press · [Amazon](https://www.amazon.com/dp/1568817118/ref=cm_sw_r_as_gl_api_gl_i_GBE5XN9ZKBX3ABTXXBBT?linkCode=ml1&tag=meta-agentic-ai-20&linkId=4ccfc6db6ca9b949a9af3d3500bb5fdb&gaOptInStatus=true) | Planet-scale terrain: precision (relative-to-eye, logarithmic depth), ellipsoid tiling, level of detail. The book the web globe engines were built from | ○ |
| 2015 on | Gonzalez Vivo, Lowe. *The Book of Shaders*. Online, unfinished | The gentlest path from the 2003 book to fragment shaders: shaping functions, random, noise, cellular noise, fBm | ○ |
| 2016 | Shaker, Togelius, Nelson. *Procedural Content Generation in Games*. Springer; free online · [Amazon](https://www.amazon.com/dp/3319427148/ref=cm_sw_r_as_gl_api_gl_i_32C8KDBJVNPYF5NVF4FE?linkCode=ml1&tag=meta-agentic-ai-20&linkId=76bce9af81544d64818630c73a00c7b4&gaOptInStatus=true) | The textbook for the game side: search-based generation, grammars, constraint solving, terrain, evaluation | ○ |
| 2017 | Short, Adams (eds.). *Procedural Generation in Game Design*. CRC Press · [Amazon](https://www.amazon.com/dp/1498799191/ref=cm_sw_r_as_gl_api_gl_i_6HFG14HSTYB3HPQJ11MQ?linkCode=ml1&tag=meta-agentic-ai-20&linkId=777dd0157cf383d154d186f756761cd0&gaOptInStatus=true) | Practitioner essays; what shipped and what failed | ○ |
| 2018 | Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire. *Real-Time Rendering*, 4th ed. CRC Press · [Amazon](https://www.amazon.com/dp/1138627003/ref=cm_sw_r_as_gl_api_gl_i_YM5TV43BCTJKPQTK87MQ?linkCode=ml1&tag=meta-agentic-ai-20&linkId=dc55221d000686bb07a32a6a8555cf96&gaOptInStatus=true) | The real-time reference: shading models, texturing, volumetrics, terrain, with a bibliography that works as an index to the field | ○ |
| 2019, 2021 | *Ray Tracing Gems* (Haines, Akenine-Möller, eds.) and *II* (Marrs, Shirley, Wald, eds.). Apress, open access. Amazon: [I](https://www.amazon.com/dp/1484244265/ref=cm_sw_r_as_gl_api_gl_i_Q5HZS5RZD420WT9AY9JG?linkCode=ml1&tag=meta-agentic-ai-20&linkId=cf222ac13f10588607f4255cb561e9d1&gaOptInStatus=true), [II](https://www.amazon.com/dp/148427184X/ref=cm_sw_r_as_gl_api_gl_i_T0X56WGNXS61NBEFYP52?linkCode=ml1&tag=meta-agentic-ai-20&linkId=ca856e765861342f076cefcaa51196a5&gaOptInStatus=true) | Procedural content under ray tracing: texture level of detail without derivatives, sampling, noise | ○ |
| 2012, 2024 | Shiffman. *The Nature of Code*, 2nd ed. No Starch, 2024; free online · [Amazon](https://www.amazon.com/dp/1718503709/ref=cm_sw_r_as_gl_api_gl_i_B4Z78RAMWRNJYG99WA92?linkCode=ml1&tag=meta-agentic-ai-20&linkId=6097091be5edd152d080463530294a16&gaOptInStatus=true) | Not graphics research, but the standard introduction to simulation-driven generation in the browser | ○ |

Pre-2003 companions the later work assumes: Prusinkiewicz and Lindenmayer, *The Algorithmic Beauty of Plants* (1990, [Amazon](https://www.amazon.com/dp/0387946764/ref=cm_sw_r_as_gl_api_gl_i_0X8YBVQXZYAQYK4SC1VW?linkCode=ml1&tag=meta-agentic-ai-20&linkId=451329ee9f03c1fa4eb853faabcf51fa&gaOptInStatus=true)); Mandelbrot, *The Fractal Geometry of Nature* (1982, [Amazon](https://www.amazon.com/dp/0716711869/ref=cm_sw_r_as_gl_api_gl_i_MEXK9TJYZ0TFQHKT9ZVF?linkCode=ml1&tag=meta-agentic-ai-20&linkId=abf9fdeae249b728905d16f8a82fe728&gaOptInStatus=true)).

## Surveys and state-of-the-art reports

| Year | Work | Replaces a literature search on | V |
|---|---|---|---|
| 2009 | Wei, Lefebvre, Kwatra, Turk. State of the Art in Example-based Texture Synthesis. Eurographics STAR | By-example texture synthesis to 2009 | ○ |
| 2010 | Lagae, Lefebvre, Cook, DeRose, Drettakis, Ebert, Lewis, Perlin, Zwicker. A Survey of Procedural Noise Functions. Computer Graphics Forum 29(8) | Noise. Three of the book's authors are on it; read it first | ✓ |
| 2011 | Togelius, Yannakakis, Stanley, Browne. Search-Based Procedural Content Generation: A Taxonomy and Survey. IEEE TCIAIG 3(3) | Generation as optimisation | ○ |
| 2013 | Hendrikx, Meijer, Van Der Velden, Iosup. Procedural Content Generation for Games: A Survey. ACM TOMM 9(1) | Game content by type | ○ |
| 2014 | Smelik, Tutenel, Bidarra, Benes. A Survey on Procedural Modelling for Virtual Worlds. Computer Graphics Forum 33(6) | Terrain, vegetation, roads, cities, buildings | ○ |
| 2017 | Freiknecht, Effelsberg. A Survey on the Procedural Generation of Virtual Worlds. Multimodal Technologies and Interaction | Landscapes, vegetation, roads, buildings, living beings and stories, judged by realism against cost | ✓ |
| 2018 | Summerville et al. Procedural Content Generation via Machine Learning (PCGML). IEEE Transactions on Games 10(3) | Learned generators before diffusion | ○ |
| 2019 | Galin, Guérin, Peytavie, Cordonnier, Cani, Benes, Gain. A Review of Digital Terrain Modeling. Computer Graphics Forum 38(2) | Terrain: procedural, simulation, example-based, authoring | ○ |
| 2020 | Dong et al. Survey of Procedural Methods for Two-Dimensional Texture Generation. Sensors | Structured and unstructured 2D procedural textures, with a taxonomy | ✓ |
| 2022 | Xie et al. Neural Fields in Visual Computing and Beyond. Computer Graphics Forum 41(2) | Coordinate networks as a representation | ○ |
| 2023 | Ritchie, Guerrero, Jones, Mitra, Schulz, Willis, Wu. Neurosymbolic Models for Computer Graphics. Computer Graphics Forum 42(2); arXiv 2304.10320 | Programs that generate graphics, inferred or written by learned models | ✓ |
| 2025 | Wen et al. 3D Scene Generation: A Survey. arXiv 2505.05474 | Procedural, neural, image-based and video-based scene generation, compared | ✓ |

## Sources with no ISBN that the field treats as canonical (all ○)

- **Inigo Quilez's articles** (the distance-field material from 2008 on): distance functions, smooth minimum, domain warping, fBm, analytic noise derivatives, Voronoi variants. The de facto textbook for signed-distance modelling ([shape](02-shape.md)).
- **Shadertoy** (Quilez and Jeremias, 2013 on): the public corpus of fragment-shader procedural work.
- **SIGGRAPH course series**: *Advances in Real-Time Rendering in Games* (2006 on) and *Physically Based Shading in Theory and Practice* (2010 on). Most engine techniques in the [material](03-material.md), [terrain and water](04-terrain-and-water.md) and [sky](05-sky.md) chapters were published there, not in journals.
- **GDC talks**: the record of what shipped (terrain, placement, world generation).
- **Journal of Computer Graphics Techniques (JCGT)**: open access, short, implementable; several of the noise and hashing references are there.

## Physical sciences the upper layers borrow from

From layer 4 upward the generators imitate laws that other fields own. These are the textbooks those laws are usually cited from; all are recalled except where marked.

| Field | Work | Used by | V |
|---|---|---|---|
| Geodynamics | Turcotte, Schubert. *Geodynamics*. Cambridge University Press, 3rd ed. 2014 · [Amazon](https://www.amazon.com/dp/1107006538/ref=cm_sw_r_as_gl_api_gl_i_Y7KSV3F1J7WXXRSPZ9VV?linkCode=ml1&tag=meta-agentic-ai-20&linkId=72df07c58350488677646a8fa99abd67&gaOptInStatus=true) | Plates, isostasy, heat flow ([planet](08-planet.md)) | ○ |
| Geomorphology | Whipple, Tucker. Dynamics of the stream-power river incision model. *Journal of Geophysical Research* 104(B8), 1999 | The stream power law and its steady state ([terrain and water](04-terrain-and-water.md)) | ○ |
| Ocean waves | Holthuijsen. *Waves in Oceanic and Coastal Waters*. Cambridge University Press, 2007 · [Amazon](https://www.amazon.com/dp/0521860288/ref=cm_sw_r_as_gl_api_gl_i_H2WTAF3FR6BZPSRR7TDP?linkCode=ml1&tag=meta-agentic-ai-20&linkId=6ed155fbe3084c2fca66389e367727f0&gaOptInStatus=true) | Wave spectra and dispersion ([terrain and water](04-terrain-and-water.md)) | ○ |
| Climate | Pierrehumbert. *Principles of Planetary Climate*. Cambridge University Press, 2010 · [Amazon](https://www.amazon.com/dp/0521865565/ref=cm_sw_r_as_gl_api_gl_i_TRCC2Q9BGWKQ3Z6M6D8P?linkCode=ml1&tag=meta-agentic-ai-20&linkId=19f0d58df93585dce1d6a7ef7df9d700&gaOptInStatus=true) | Energy balance, lapse rate, circulation ([planet](08-planet.md)) | ○ |
| Orbits | Murray, Dermott. *Solar System Dynamics*. Cambridge University Press, 1999 · [Amazon](https://www.amazon.com/dp/0521575974/ref=cm_sw_r_as_gl_api_gl_i_AFBMDV2WYG4BYQXG9AF5?linkCode=ml1&tag=meta-agentic-ai-20&linkId=85e8c18c0c3fd02a4e2b0415489cf32b&gaOptInStatus=true) | Kepler motion, stability, resonances ([cosmos](09-cosmos.md)) | ○ |
| Stars | Carroll, Ostlie. *An Introduction to Modern Astrophysics*. 2nd ed. 2007 · [Amazon](https://www.amazon.com/dp/1292022930/ref=cm_sw_r_as_gl_api_gl_i_8DZ6J5Y5XQW9XVA9H8M3?linkCode=ml1&tag=meta-agentic-ai-20&linkId=e63879a369a0324abaf7b99211d1d912&gaOptInStatus=true) | Mass, luminosity, temperature, lifetimes ([cosmos](09-cosmos.md)) | ○ |
| Galaxies | Binney, Tremaine. *Galactic Dynamics*. Princeton University Press, 2nd ed. 2008 · [Amazon](https://www.amazon.com/dp/0691130272/ref=cm_sw_r_as_gl_api_gl_i_CCECAMPS827D8MXT4MK5?linkCode=ml1&tag=meta-agentic-ai-20&linkId=0862b60573b2ecc44edd1414cd836969&gaOptInStatus=true) | Density profiles, discs, spiral structure ([cosmos](09-cosmos.md)) | ○ |
| Cosmology | Peebles. *The Large-Scale Structure of the Universe*. Princeton University Press, 1980 · [Amazon](https://www.amazon.com/dp/0691082405/ref=cm_sw_r_as_gl_api_gl_i_XDBAKBAY6WHBSX3Q6DKJ?linkCode=ml1&tag=meta-agentic-ai-20&linkId=73df41b4a23be08a76dd4596964e19f5&gaOptInStatus=true) | Correlation functions and power spectra ([cosmos](09-cosmos.md)) | ○ |
| Planet formation | Burn, Mordasini. Planetary Population Synthesis. Springer, 2024 | The statistics of planetary systems ([cosmos](09-cosmos.md)) | ✓ |

## Adjacent field: image analysis and computer vision

Vision is the inverse problem of this library: it recovers from an image the structure that a procedure would generate. Much of the mathematics is shared, and several of the tools below were published in the vision literature first and reached graphics later. **This section is a placeholder to be organised around a reference textbook that the maintainer will add;** the entries are recalled and listed by the layer that uses them.

| Layer | Work | What it gives a procedural library | V |
|---|---|---|---|
| 1 | Gabor. Theory of Communication. *Journal of the IEE* 93, 1946; Daugman. Uncertainty relation for resolution in space, spatial frequency, and orientation optimized by two-dimensional visual cortical filters. *JOSA A* 2(7), 1985 | The Gabor kernel, optimal in joint space and frequency; the kernel of Gabor noise | ○ |
| 1 | Burt, Adelson. The Laplacian Pyramid as a Compact Image Code. *IEEE Transactions on Communications* 31(4), 1983 | Band-pass decomposition by octaves: the analysis form of an octave sum, and the construction wavelet noise reuses | ○ |
| 1 | Witkin. Scale-Space Filtering. IJCAI 1983; Lindeberg. *Scale-Space Theory in Computer Vision*. Kluwer, 1994 · [Amazon](https://www.amazon.com/dp/0792394186/ref=cm_sw_r_as_gl_api_gl_i_ZA1C34MBSSXQ9GZ5ZM5T?linkCode=ml1&tag=meta-agentic-ai-20&linkId=a5ff041ae759049238ff8462d8d14bb1&gaOptInStatus=true) | A theory of the scale of observation, which is the footprint argument of every generator here | ○ |
| 1 | Freeman, Adelson. The Design and Use of Steerable Filters. *IEEE PAMI* 13(9), 1991 | Oriented band-pass filters synthesised from a small basis: anisotropic noise and its filtering | ○ |
| 1, 3 | Julesz. Textons, the elements of texture perception, and their interactions. *Nature* 290, 1981 | Texture as statistics: which statistics a synthetic texture must match to look the same | ○ |
| 3 | Heeger, Bergen. Pyramid-Based Texture Analysis/Synthesis. SIGGRAPH 1995; Portilla, Simoncelli. A Parametric Texture Model Based on Joint Statistics of Complex Wavelet Coefficients. *IJCV* 40(1), 2000 | Synthesis by matching the statistics of an analysis pyramid: the ancestor of by-example noise | ○ |
| 3 | Efros, Leung. Texture Synthesis by Non-parametric Sampling. ICCV 1999 | Synthesis by copying from the exemplar under a Markov assumption | ○ |
| 3, 7 | Geman, Geman. Stochastic Relaxation, Gibbs Distributions, and the Bayesian Restoration of Images. *IEEE PAMI* 6(6), 1984 | Markov random fields: the model under texture synthesis and under constraint-based tile synthesis | ○ |
| 2 | Danielsson. Euclidean Distance Mapping. *Computer Graphics and Image Processing* 14, 1980; Felzenszwalb, Huttenlocher. Distance Transforms of Sampled Functions. *Theory of Computing* 8, 2012 | A distance field computed from data in linear time | ○ |
| 2 | Serra. *Image Analysis and Mathematical Morphology*. Academic Press, 1982 · [Amazon](https://www.amazon.com/dp/0126372403/ref=cm_sw_r_as_gl_api_gl_i_4T6CRCKEPMMRZ2DDEVSR?linkCode=ml1&tag=meta-agentic-ai-20&linkId=e137cc6b93c017aec4c83625aa831e83&gaOptInStatus=true) | Dilation and erosion, which on a distance field are an offset | ○ |
| 2 | Osher, Sethian. Fronts Propagating with Curvature-Dependent Speed. *Journal of Computational Physics* 79, 1988 | Level sets: an implicit surface that evolves | ○ |
| 4 | Vincent, Soille. Watersheds in Digital Spaces: An Efficient Algorithm Based on Immersion Simulations. *IEEE PAMI* 13(6), 1991 | The watershed transform is drainage-basin segmentation: the same flooding order as flow routing and lake filling | ○ |
| 4 | Horn. Shape from Shading. MIT, 1970; Horn, Brooks (eds.). *Shape from Shading*. MIT Press, 1989 · [Amazon](https://www.amazon.com/dp/0262081830/ref=cm_sw_r_as_gl_api_gl_i_5WYZ6GTKWGSJZJSEZEXZ?linkCode=ml1&tag=meta-agentic-ai-20&linkId=79d74111b3e49a00f2a7a4c334aecfc2&gaOptInStatus=true) | Height from an image: the inverse of shading a terrain | ○ |
| 4 | Pérez, Gangnet, Blake. Poisson Image Editing. SIGGRAPH 2003 | Editing in the gradient domain and solving a Poisson equation, as gradient terrain authoring does | ○ |
