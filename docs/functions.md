---
title: Function reference
---

# Function reference

Every public function of the library, in its two implementations: the TypeScript reference (`import { … } from 'meta-procedural'`) and the WGSL module you link with `wgsl('<module>', …)`. Both compute the same function with the same constants; [conformance](https://github.com/meta-agentic/meta-procedural/tree/main/conformance) checks that they agree. What changed in each version is in the [changelog](./changelog).

**Conventions** ([decision record 0003](./adr/0003-function-contract)):

- The seed is a `u32` and comes last. Fractals use `seed + i` for octave *i*.
- A lattice noise returns its value and its analytic gradient: `[value, d/dx, d/dy]` in 2D, `[value, d/dx, d/dy, d/dz]` in 3D; in WGSL a `vec3f` or `vec4f`.
- A periodic noise takes an integer period per axis; a period of 0 leaves that axis non-periodic.

## Hashing

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `pcg3d(x, y, z)` · `pcg4d(x, y, z, w)` | `mp_pcg3d(v: vec3u)` · `mp_pcg4d(v: vec4u)` | `hash/pcg` | Three or four independent `u32` (Jarzynski and Olano 2020); bit-exact between the two |
| `hash2(ix, iy, seed)` · `hash3(ix, iy, iz, seed)` · `hash4(ix, iy, iz, iw, seed)` | `mp_hash2(p: vec2i, seed)` · `mp_hash3(p: vec3i, seed)` · `mp_hash4(p: vec4i, seed)` | `hash/pcg` | Hash of a signed lattice point and a seed; `hash4` is two rounds of `pcg4d` with the seed mixed into the second |
| `wrap(i, period)` | `mp_wrap2(i: vec2i, period: vec2i)` · `mp_wrap3(…)` | `hash/pcg` | `i` modulo `period` in [0, period); period 0 returns `i` unchanged |
| `unorm(h)` · `snorm(h)` | `mp_unorm(h)` · `mp_snorm(h)` | `hash/pcg` | `u32` → [0, 1) and [−1, 1), exact in `f32` |
| `cossinTurn(t)` | `mp_cossin_turn(t)` | `hash/unit` | (cos 2πt, sin 2πt) by polynomial, without trigonometric built-ins |
| `unit2(h)` · `unit3(h0, h1)` · `unit4(h0, h1, h2)` | `mp_unit2(h)` · `mp_unit3(h0, h1)` · `mp_unit4(h0, h1, h2)` | `hash/unit` | A uniformly distributed unit vector from hash bits, on the circle, the sphere and the 3-sphere |

## Lattice noise

| TypeScript | WGSL | Module | Range |
|---|---|---|---|
| `value2d(x, y, seed)` · `value3d(x, y, z, seed)` | `mp_value2d(p, seed)` · `mp_value3d(p, seed)` | `noise/value` | [−1, 1] |
| `value2dPeriodic(x, y, px, py, seed)` · `value3dPeriodic(x, y, z, px, py, pz, seed)` | `mp_value2d_periodic(p, period, seed)` · `mp_value3d_periodic(…)` | `noise/value` | [−1, 1]; equals `value*` inside the base tile |
| `gradient2d(x, y, seed)` · `gradient3d(x, y, z, seed)` | `mp_gradient2d(p, seed)` · `mp_gradient3d(p, seed)` | `noise/gradient` | [−1, 1]; zero at lattice points |
| `gradient2dPeriodic(…)` · `gradient3dPeriodic(…)` | `mp_gradient2d_periodic(p, period, seed)` · `mp_gradient3d_periodic(…)` | `noise/gradient` | [−1, 1]; equals `gradient*` inside the base tile |
| `simplex2d(x, y, seed)` · `simplex3d(x, y, z, seed)` | `mp_simplex2d(p, seed)` · `mp_simplex3d(p, seed)` | `noise/simplex` | [−1, 1]; scales `SIMPLEX2_SCALE`, `SIMPLEX3_SCALE` |
| `simplex2dPeriodic(x, y, px, py, seed)` · `simplex3dPeriodic(…)` | `mp_simplex2d_periodic(p, period, seed)` · `mp_simplex3d_periodic(…)` | `noise/simplex-periodic` | [−1, 1]; tiling lattices (Gustavson and McEwan 2022); 2D needs an even `py`; scale `SIMPLEX2_PERIODIC_SCALE` |
| `simplex4d(x, y, z, w, seed)` | `mp_simplex4d(p: vec4f, seed)` → `MpNoise4 { value, gradient }` | `noise/simplex4d` | [−1, 1], with d/dx, d/dy, d/dz, d/dw; scale `SIMPLEX4_SCALE`. Use `w` as time to animate a solid texture |
| `fade(t)` · `fadeD(t)` | `mp_fade(t)` · `mp_fade_d(t)` | `noise/value` | The quintic 6t⁵ − 15t⁴ + 10t³ and its derivative |

## Cellular noise

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `cellular2d(x, y, seed)` · `cellular3d(x, y, z, seed)` | `mp_cellular2d(p, seed)` · `mp_cellular3d(p, seed)` | `noise/cellular` | `{ f1, f2, id }` (WGSL `MpCellular`): distances to the two nearest feature points, saturated at 1, and the nearest point's cell id |
| `cellular2dPeriodic(…)` · `cellular3dPeriodic(…)` | `mp_cellular2d_periodic(p, period, seed)` · `mp_cellular3d_periodic(…)` | `noise/cellular` | The same, with the feature points repeating with the period |

## Fractals and level of detail

`basis` is any lattice noise above (`value2d`, `gradient2d`, `simplex2d` and their 3D forms). In WGSL, where functions are not values, each fractal is instantiated per basis: link `fractal/<basis>`, for example `fractal/simplex2d`, and call `mp_fbm_simplex2d`.

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `fbm2d(basis, x, y, seed, options)` · `fbm3d(…)` | `mp_fbm_<basis>(p, seed, octaves, lacunarity, gain)` | `fractal/<basis>` | Fractional Brownian motion with its gradient, in [−1, 1] |
| `ridged2d(…)` · `ridged3d(…)` | `mp_ridged_<basis>(…)` | `fractal/<basis>` | Ridged multifractal, value only |
| `damped2d(…)` · `damped3d(…)` | `mp_damped_<basis>(…)` | `fractal/<basis>` | Slope-damped fBm (detail fades on steep slopes), value only |
| `lodOctaves(footprint, lacunarity, maxOctaves)` | `mp_lod_octaves(…)` | `fractal/lod` | The octaves a sample of the given width resolves: an octave of frequency *f* is kept while *f* · footprint ≤ ½; fractional |

`options` is `{ octaves = 5, lacunarity = 2, gain = 0.5 }`; `octaves` may be fractional, and the last octave fades in.

## Vector fields

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `curl2d(basis, x, y, seed)` · `curl3d(basis, x, y, z, seed)` | `mp_curl_<basis>(p, seed)` | `curl/<basis>` | A divergence-free field from the basis's analytic gradient (Bridson et al. 2007) |

## Sparse convolution

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `gabor2d(x, y, seed, { frequency, bandwidth, direction?, impulses = 8 })` | `mp_gabor2d(p, seed, frequency, direction, bandwidth, impulses)` · `mp_gabor2d_iso(…)` | `sparse/gabor` | Gabor noise (Lagae et al. 2009), zero mean and unit variance; isotropic when `direction` is omitted |
| `phasor2d(x, y, seed, options)` | `mp_phasor2d(…)` | `sparse/gabor` | Phasor noise (Tricard et al. 2019): `[cos φ, sin φ, magnitude]`, a unit phasor of full contrast to feed any periodic profile, and the magnitude normalised to order 1 |
| `GABOR_RADIUS` | | | Kernel radius times bandwidth, where the Gaussian falls to 1% |

## Linking WGSL

| TypeScript | Returns |
|---|---|
| `wgsl(...modules)` | The WGSL source of the named modules and everything they require, each once, in dependency order |
| `wgslModule(name)` · `wgslModuleNames()` | One module's source and requirements; the names of all modules |
