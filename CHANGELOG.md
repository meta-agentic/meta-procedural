# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/). Until 1.0.0 a minor version may change the output of a function: every such change is listed here, because a changed noise changes every world built on it.

## [Unreleased]

### Documentation

- Decision record 0005 (proposed): the footprint parameter and the filtered form of each basis, the mean over the footprint. `npm run spectrum` measures the spectrum of each lattice noise with the reference and prints the record's tables: where an octave's energy sits, the energy above the Nyquist frequency with and without a box mean, and the error of cheap estimators. Nothing is built from it yet.
- The books page links each book with a print edition to Amazon, through the Amazon Associates programme, with the disclosure at the top of the page. Pages write plain product links; a site plugin (`docs/.vitepress/amazon.ts`) adds the tracking ID and marks them sponsored.
- A textbook, *Procedural Worlds*, in `latex/book/` on the textbook style of the meta-latex-template. Its pilot chapter, "Lattice noise", derives hashing, value, gradient and simplex noise from the library's code, proves the largest continuous simplex kernel radius, and tells the story of the 3D simplex tie fix as a lesson in verification, with exercises and solutions. CI builds the PDF and the site publishes it on a new Book page.

### Fixed

- `simplex3d` and `simplex3dPeriodic` (and the fractals, curls and gallery tiles built on them) returned a wrong value, off by up to 0.9, where the three fractional lattice coordinates are exactly equal: for `simplex3d`, every point whose coordinates differ by integers, the diagonal x = y = z included. The cyclic ranking that picks the simplex is not an order there and counted the first and last corners twice. The ranking is now a strict order in both implementations. Output is unchanged everywhere else: 1.2 million random evaluations are bit-identical.

### Added

- Domain warping with its Jacobian: `warp2d`, `warp3d` (WGSL `mp_warp_<basis>` in `warp/<basis>`, one instance per basis) displace the sample by a vector of independent fBm and return the warped point and dq/dp from the analytic gradients. `warpGradient2d`, `warpGradient3d` apply the chain rule; `warpStretch2d` (`mp_warp_stretch2`, module `warp/jacobian`) is the largest singular value in closed form and `warpStretch3d` (`mp_warp_stretch3`) bounds it. The gallery gains a seventh row: one warp used four ways. WGSL templates may now require further modules besides their basis.
- Utility math (`math/shape`): `mod`, `pulse`, `pulseTrain`, `bias`, `gain`, `biasRational`, `gainRational`, `gammaCorrect`, `boxstep`, `remap`, `catmullRom`, `spline`, with TypeScript references for the WGSL built-ins `clamp`, `step`, `smoothstep`, `mix`, `fract`; and the box-filtered forms `filteredStep`, `filteredPulse`, `filteredPulseTrain`, which take the sample's footprint and are checked against a supersampled mean. `bias`, `gain` and `gammaCorrect` select their zero at `x` = 0, because `pow(0, y)` was measured at 3 × 10⁻⁴ instead of 0 on the conformance GPU. Decision record 0002 (still Proposed) now lists those three in its built-in tier, with the rational forms as the alternative in the rounding tier. The gallery gains a sixth row: 4D simplex, a zone plate sampled at a point and box-filtered, and fBm through a spline.
- 4D simplex noise with analytic gradient (`simplex4d`, `SIMPLEX4_SCALE`; WGSL `mp_simplex4d` in module `noise/simplex4d`, returning the struct `MpNoise4`), for solid textures animated through the fourth coordinate. Kernel (½ − r²)⁴ as in 2D and 3D; the kernel radius and the scale are recomputed from the lattice geometry by the tests. With it come `hash4` (`mp_hash4`), the hash of a 4D lattice point and a seed, and `unit4` (`mp_unit4`), a uniform unit vector on the 3-sphere.
- The site gains a function reference listing every public function, constant and WGSL module in both implementations, and a changelog page; a test fails when a public function or module is missing from the reference. The gallery gains a fifth row, the periodic forms with period 4, so each tile shows 2 × 2 periods without a seam.
- Periodic simplex noise in 2D and 3D (`simplex2dPeriodic`, `simplex3dPeriodic`; WGSL module `noise/simplex-periodic`) on lattices that tile along the axes, after Gustavson and McEwan (2022). 2D takes any integer period in x and an even period in y; 3D any integer periods; 0 leaves an axis non-periodic. These are separate functions from `simplex2d` and `simplex3d`, on different lattices, and do not equal them.
- Periodic value, gradient and cellular noise in 2D and 3D (`value2dPeriodic`, `mp_value2d_periodic` and so on), with an integer period per axis; a period of 0 leaves that axis non-periodic. Inside the base tile each equals its plain function. The lattice wrap is `wrap` (`mp_wrap2`, `mp_wrap3`). The plain functions' output is unchanged.
- A documentation site built from `docs/` with VitePress, rendering the formulas and diagrams, and a live gallery that runs sixteen of the functions as WGSL through WebGPU, falling back to the static image where WebGPU is unavailable. A conformance check compares the gallery's shader with the reference pixel by pixel.
- Integer hashing: `pcg3d`, `pcg4d` (Jarzynski and Olano 2020), lattice wrappers `hash2`, `hash3`, float conversions `unorm`, `snorm`.
- Unit vectors without trigonometric built-ins: `cossinTurn`, `unit2`, `unit3`.
- Lattice noise with analytic gradient, in 2D and 3D: `value`, `gradient`, `simplex`.
- Cellular noise in 2D and 3D: `f1`, `f2` (saturated at 1) and a cell `id`.
- Fractal sums over any basis, with a real-valued octave count: `fbm` (with gradient), `ridged`, `damped`; `lodOctaves` for level of detail.
- Curl noise in 2D and 3D from the analytic gradients.
- Sparse-convolution noise in 2D: `gabor2d` (anisotropic and isotropic) and `phasor2d`.
- WGSL modules for all of the above under `wgsl/`, a module table and the linker `wgsl(...)`.
- A conformance run that executes every WGSL function in headless Chromium and compares it with the TypeScript reference.
