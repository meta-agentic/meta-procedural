# meta-procedural

An engine-neutral procedural graphics core. Every function exists twice, with the same constants and the same order of operations: as a **WGSL module** for the GPU (WebGPU in the browser, wgpu or Dawn natively) and as a **TypeScript reference** for the CPU. A conformance run executes the WGSL in a real WebGPU implementation and compares it with the reference, sample by sample.

**Site:** [procedural.meta-agentic.ai](https://procedural.meta-agentic.ai/), with a [live WebGPU gallery](https://procedural.meta-agentic.ai/gallery), the [architecture](docs/architecture.md), the [roadmap](docs/roadmap.md), the [knowledge base](docs/kb/README.md) and the [book](docs/book.md), whose LaTeX sources are in [`latex/book/src/`](latex/book/src/). The book's text is licensed under CC BY-NC-SA 4.0 ([`latex/book/LICENSE.md`](latex/book/LICENSE.md)); the code is MIT.

Status: **0.1.0, unreleased.** The output of a function may still change before 1.0; every such change is listed in the [changelog](CHANGELOG.md).

![Sixteen tiles rendered by the TypeScript reference](docs/public/gallery.png)

| | | | |
|---|---|---|---|
| value noise | gradient noise | simplex noise | fBm, 6 octaves |
| ridged multifractal | slope-damped fBm | slice of 3D fBm | curl noise (line integral convolution) |
| cellular F1 | cellular F2 | F2 − F1 | cell id |
| Gabor noise, anisotropic | Gabor noise, isotropic | phasor noise, sine profile | phasor noise, isotropic, thresholded |

`npm run gallery` renders the image.

## What is in it

| Family | TypeScript | WGSL | Module |
|---|---|---|---|
| Integer hashing (PCG), lattice wrap | `pcg3d` `pcg4d` `hash2` `hash3` `hash4` `wrap` `unorm` `snorm` | `mp_pcg3d` … `mp_hash4` `mp_wrap2` `mp_wrap3` | `hash/pcg` |
| Unit vectors without `sin`/`cos` | `cossinTurn` `unit2` `unit3` `unit4` | `mp_cossin_turn` `mp_unit2` `mp_unit3` `mp_unit4` | `hash/unit` |
| Value noise, 2D and 3D, plain and periodic | `value2d` `value3d` `value2dPeriodic` `value3dPeriodic` | `mp_value2d` `mp_value3d` `mp_value2d_periodic` `mp_value3d_periodic` | `noise/value` |
| Gradient (Perlin) noise, 2D and 3D, plain and periodic | `gradient2d` `gradient3d` `gradient2dPeriodic` `gradient3dPeriodic` | `mp_gradient2d` `mp_gradient3d` `mp_gradient2d_periodic` `mp_gradient3d_periodic` | `noise/gradient` |
| Simplex noise, 2D and 3D | `simplex2d` `simplex3d` | `mp_simplex2d` `mp_simplex3d` | `noise/simplex` |
| Simplex noise, 4D | `simplex4d` | `mp_simplex4d` | `noise/simplex4d` |
| Periodic simplex noise, 2D and 3D | `simplex2dPeriodic` `simplex3dPeriodic` | `mp_simplex2d_periodic` `mp_simplex3d_periodic` | `noise/simplex-periodic` |
| Utility math and box-filtered step, pulse and pulse train | `pulse` `pulseTrain` `bias` `gain` `boxstep` `spline` `filteredPulseTrain` … | `mp_pulse` `mp_pulse_train` `mp_bias` `mp_gain` `mp_boxstep` `mp_catmull_rom` `mp_filtered_pulse_train` … | `math/shape` |
| Domain warping with its Jacobian | `warp2d` `warp3d` `warpGradient2d` `warpStretch2d` … | `mp_warp_<basis>` `mp_warp_stretch2` `mp_warp_stretch3` | `warp/<basis>` `warp/jacobian` |
| Cellular (Worley) noise, 2D and 3D, plain and periodic | `cellular2d` `cellular3d` `cellular2dPeriodic` `cellular3dPeriodic` | `mp_cellular2d` `mp_cellular3d` `mp_cellular2d_periodic` `mp_cellular3d_periodic` | `noise/cellular` |
| fBm, ridged, slope-damped | `fbm2d` `ridged2d` `damped2d` (and `3d`) | `mp_fbm_<basis>` `mp_ridged_<basis>` `mp_damped_<basis>` | `fractal/<basis>` |
| Level of detail | `lodOctaves` | `mp_lod_octaves` | `fractal/lod` |
| Filtered noise and fBm (the mean over a footprint) | `filteredValue2d` `filteredGradient2d` `filteredFbm2d` (and `3d`) | `mp_filtered_<basis>` `mp_filtered_fbm_<basis>` | `noise/filtered` `fractal-filtered/<basis>` |
| Curl noise, 2D and 3D | `curl2d` `curl3d` | `mp_curl_<basis>` | `curl/<basis>` |
| Gabor and phasor noise, 2D | `gabor2d` `phasor2d` | `mp_gabor2d` `mp_gabor2d_iso` `mp_phasor2d` | `sparse/gabor` |

`<basis>` is one of `value2d`, `gradient2d`, `simplex2d`, `value3d`, `gradient3d`, `simplex3d`.

## The contract

These hold for every function, and the tests check them.

- **Seeded.** Every noise takes a `seed: u32`. The same seed and input give the same output on every machine; another seed gives an unrelated field.
- **Value and derivative.** A lattice noise returns its value and its analytic gradient: `(value, d/dx, d/dy)` in 2D, `(value, d/dx, d/dy, d/dz)` in 3D. Normals, curl and slope-dependent effects need no finite differences.
- **Known range.** Lattice noises and fractals are in [−1, 1]; cellular distances are in [0, 1]; Gabor noise has zero mean and unit variance.
- **Continuous.** No function has a jump: not at cell boundaries, not at kernel edges, not when the octave count changes.
- **Deterministic by construction.** All randomness comes from integer hashes, which are bit-exact everywhere. Lattice noise uses only `+ − × floor sqrt`, never `sin`, `cos` or `pow`, whose accuracy WGSL barely constrains. See [ADR 0002](docs/adr/0002-determinism.md).
- **Namespaced.** Every WGSL identifier starts with `mp_`, `Mp` or `MP_`.

Valid input: coordinates with |x| < 2³¹ (lattice coordinates are 32-bit integers). In `f32` the fractional part loses precision as |x| grows, so keep shader coordinates below about 2¹⁶ and move the origin instead.

## Using it

### TypeScript

```ts
import { fbm2d, simplex2d, cellular2d, lodOctaves } from 'meta-procedural';

const [height, dhdx, dhdy] = fbm2d(simplex2d, x, y, seed, { octaves: 6 });
const { f1, f2, id } = cellular2d(x, y, seed);
const octaves = lodOctaves(pixelFootprint, 2, 8); // fractional: the last octave fades
```

### WGSL, through the linker

WGSL has no imports. `wgsl(...)` returns the source of the modules you name and of everything they require, dependencies first, each once. Prepend it to your shader.

```ts
import { wgsl } from 'meta-procedural';

const code = wgsl('fractal/simplex2d', 'noise/cellular') + /* wgsl */ `
@fragment fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let n = mp_fbm_simplex2d(uv * 8.0, 7u, 6.0, 2.0, 0.5); // value, d/dx, d/dy
  let c = mp_cellular2d(uv * 8.0, 7u);
  return vec4f(vec3f(0.5 + 0.5 * n.x) * c.f1, 1.0);
}`;
```

### WGSL, as files

`wgsl/` holds the sources; `npm run build` writes one concrete, self-describing `.wgsl` file per module under `dist/wgsl/`. Each starts with a `// requires:` line naming the modules to place before it. A native renderer (wgpu, Dawn) can load them with `include_str!` or its own preprocessor; nothing in them is specific to the browser.

## How it is verified

| Check | Command | What it proves |
|---|---|---|
| Unit tests | `npm test` | The contract above, on the reference: ranges, derivatives against central differences, continuity, statistics, hash vectors against an independent BigInt implementation, the simplex normalisation recomputed from geometry, Gabor variance and autocorrelation. |
| Conformance (every case × 3 seeds × 4096 samples) | `npm run conformance` | The WGSL computes the same function as the reference. Runs each function as a compute shader in headless Chromium on SwiftShader, so it needs no GPU. |
| Module table | `npm run wgsl:check` | `src/generated/` matches `wgsl/`. |

Agreement measured on SwiftShader, as |GPU − reference| / (1 + |reference|):

| Functions | Largest error |
|---|---|
| `pcg3d` `pcg4d` `hash2` `hash3` `hash4` `unorm` `snorm` | 0 (bit-exact) |
| value, gradient, cellular; their fractals and curls | below 3 × 10⁻⁶ |
| simplex, and its fractals and curls | below 4 × 10⁻⁴ |
| Gabor, phasor | below 2 × 10⁻⁴ |

The simplex figure is `f32` rounding in the skew transform amplified by the kernel's slope, not a difference in the algorithm.

## Known limits

- Value and gradient noise have a filtered form, the mean over the sample footprint, exact up to a footprint of one lattice cell ([ADR 0005](docs/adr/0005-filtering.md)). Simplex noise and the non-linear fractals do not yet: for them `lodOctaves` clamps the octave count to the footprint, which removes most aliasing but does not filter the last octave.
- Cellular distances are saturated at 1, the lattice spacing. This is what makes the 3×3 search exact ([ADR 0003](docs/adr/0003-function-contract.md)); F1 reaches 1 in fewer than one sample in a thousand.
- `pcg3d` and `pcg4d` mix the low 17 bits of each input into every output bit; a higher input bit reaches the upper half of the output only. The float conversions read the upper bits, so the noises are unaffected, but do not use the low bits of a hash whose inputs differ only in their high bits.
- Conformance has run on one WebGPU implementation (Chromium on SwiftShader). Other drivers may round differently within the tolerance; the integer paths cannot differ.
- The lattice noises are not band-limited yet: only the step, pulse and pulse train have filtered forms. No Gabor noise on surfaces yet.

## Roadmap

Ordered by what the next layer needs, not by date.

1. A gradient bound per basis, so a warped or displaced distance field has a stated step bound.
2. Filtering: analytic band-limiting of the last octave; filtered Gabor noise.
3. Terrain: uplift and stream-power erosion as compute passes over a height field.
4. Distance fields: primitives, smooth operators, sphere tracing helpers.
5. Sky and atmosphere: a precomputed-scattering model small enough for the web.
6. By-example synthesis: histogram-preserving blending of an input texture.
7. Native conformance (wgpu) and a benchmark suite.

Engine bindings (three.js, Babylon.js, a native renderer) are separate packages built on this one, never part of it ([ADR 0001](docs/adr/0001-engine-neutral-core.md)).

## Development

Node.js 22.18 or later; it runs the TypeScript sources directly.

```bash
npm ci
npm run check         # module table fresh, typecheck, unit tests
npm run conformance   # needs Chromium: npx playwright install chromium
npm run build         # dist/ and dist/wgsl/
npm run conformance:gallery  # the live gallery's shader against the reference
npm run docs:dev      # the site, with hot reload; docs:build writes docs/.vitepress/dist
```

The site is built with VitePress from `docs/`: the Markdown files are the pages, `docs/.vitepress/` holds the configuration and the gallery component. The `pages` workflow builds it on every pull request and deploys it from `main` while the repository is public.

Adding a function means adding four things in one change: the reference in `src/`, the shader in `wgsl/`, unit tests in `test/` and a case in `conformance/cases.ts`.

## References and licence

The papers behind each function are listed in [docs/references.md](docs/references.md); the decisions in [docs/adr/](docs/adr/). MIT licence, see [LICENSE](LICENSE).
