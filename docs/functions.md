---
title: Function reference
# The tables have four wide columns: give them the width the outline column would take.
aside: false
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

### A keyed bijection, for seeds

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `threefry4x32(key, counter, rounds?)` | `mp_threefry4x32(key, counter)` | `hash/threefry` | Threefry 4×32, 20 rounds: four `u32` words (`Word4` · `vec4u`) from a key and a counter of four words each. For a fixed key it is a bijection of the counter. Bit-exact on every device; reproduces the published known-answer vectors. The derivation function of the seed tree ([ADR 0008](./adr/0008-seed-tree)); about 190 operations, so for a node, not a pixel |

### The seed tree

Every node of a world (a galaxy cell, a star, a planet, a tile) has a 128-bit seed, four `u32` words, derived from its parent's seed, its index among its siblings and a tag ([ADR 0008](./adr/0008-seed-tree)). Under one parent, two children with a different tag or index never share a seed, and a child's seed never equals a value drawn at the parent. A node's seed is never used as a random value itself: draw from it.

```wgsl
let world = mp_seed_root(vec3u(2026u, 0u, 0u));
let star = mp_seed_child(world, TAG_STARS, vec2u(star_index, 0u));
let mass = mp_seed_draw(star, TAG_MASS, vec2u(0u)).x;          // a random u32
let surface = mp_fbm_simplex3d(p, mp_seed_u32(star, MP_SEED_TAG_CORE, 0u), 6.0, 2.0, 0.5);
```

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `seedRoot(a, b?, c?)` | `mp_seed_root(user)` | `seed/tree` | The root seed of a world from up to 96 bits of user seed |
| `seedChild(parent, tag, indexLow, indexHigh?)` | `mp_seed_child(parent, tag, index)` | `seed/tree` | The seed of the child with a 64-bit index in the family named by `tag` |
| `seedDraw(seed, tag, counterLow?, counterHigh?)` | `mp_seed_draw(seed, tag, counter)` | `seed/tree` | Four random `u32` words at a node, from the stream named by `tag`, at a 64-bit position in it |
| `seedU32(seed, tag?, counter?)` | `mp_seed_u32(seed, tag, counter)` | `seed/tree` | A 32-bit seed for a core function: the first word of a draw, `SEED_TAG_CORE` by default |
| `SEED_TAG_CORE` · `SEED_TAG_USER` · `SEED_TAGS` | `MP_SEED_TAG_CORE` · `MP_SEED_TAG_USER` | `seed/tree` | Tags name a stream at a node; two generators at one node use different tags. The library's are below `SEED_TAG_USER` (65,536) and listed in `SEED_TAGS`; an application numbers its own from there up |

## Lattice noise

| TypeScript | WGSL | Module | Range |
|---|---|---|---|
| `value2d(x, y, seed)` · `value3d(x, y, z, seed)` | `mp_value2d(p, seed)` · `mp_value3d(p, seed)` | `noise/value` | [−1, 1] |
| `value2dPeriodic(x, y, px, py, seed)` · `value3dPeriodic(x, y, z, px, py, pz, seed)` | `mp_value2d_periodic(p, period, seed)` · `mp_value3d_periodic(…)` | `noise/value` | [−1, 1]; equals `value*` inside the base tile |
| `gradient2d(x, y, seed)` · `gradient3d(x, y, z, seed)` | `mp_gradient2d(p, seed)` · `mp_gradient3d(p, seed)` | `noise/gradient` | [−1, 1]; zero at lattice points |
| `gradient2dPeriodic(…)` · `gradient3dPeriodic(…)` | `mp_gradient2d_periodic(p, period, seed)` · `mp_gradient3d_periodic(…)` | `noise/gradient` | [−1, 1]; equals `gradient*` inside the base tile |
| `simplex2d(x, y, seed)` · `simplex3d(x, y, z, seed)` | `mp_simplex2d(p, seed)` · `mp_simplex3d(p, seed)` | `noise/simplex` | [−1, 1]; scales `SIMPLEX2_SCALE`, `SIMPLEX3_SCALE` |
| `filteredValue2d(x, y, footprint, seed)` · `filteredValue3d(x, y, z, footprint, seed)` | `mp_filtered_value2d(p, footprint, seed)` · `mp_filtered_value3d(…)` | `noise/filtered` | The mean of `value*` over the box of side `footprint` centred on the point, with its gradient; [−1, 1]. Exact up to a footprint of 1 (`FILTER_FOOTPRINT_MAX`), then fading linearly to zero at 2; 0 returns the unfiltered noise |
| `filteredGradient2d(…)` · `filteredGradient3d(…)` | `mp_filtered_gradient2d(…)` · `mp_filtered_gradient3d(…)` | `noise/filtered` | The same for `gradient*` |
| `FILTER_FOOTPRINT_MIN`, `FILTER_FOOTPRINT_MAX` | `MP_FILTER_FOOTPRINT_MIN` | `noise/filtered` | 1/64: a smaller footprint is treated as this width (the filtered value is then within 5 × 10⁻⁴ of the unfiltered one). 1: the footprint up to which the filtered form is exact |
| `filteredSimplex2d(x, y, footprint, seed)` · `filteredSimplex3d(x, y, z, footprint, seed)` | `mp_filtered_simplex2d(p, footprint, seed)` · `mp_filtered_simplex3d(…)` | `noise/filtered-simplex` | An approximation of the mean of `simplex*` over the box of side `footprint`, with its gradient, by two-point Gauss-Legendre quadrature on each axis (4 evaluations in 2D, 8 in 3D). Error against the true mean, as a share of the unfiltered rms: 0.3% at a footprint of ¼, 4% at ½, 12% at ¾; beyond ¾ it fades linearly to zero at 1½ (error below 18%). A footprint ≤ 0 returns the noise itself |
| `FILTER_SIMPLEX_FOOTPRINT_MAX` | `MP_FILTER_SIMPLEX_FOOTPRINT_MAX` | `noise/filtered-simplex` | ¾: the footprint up to which filtered simplex noise approximates the mean; it reaches zero at twice this |
| `simplex2dPeriodic(x, y, px, py, seed)` · `simplex3dPeriodic(…)` | `mp_simplex2d_periodic(p, period, seed)` · `mp_simplex3d_periodic(…)` | `noise/simplex-periodic` | [−1, 1]; tiling lattices (Gustavson and McEwan 2022); 2D needs an even `py`; scale `SIMPLEX2_PERIODIC_SCALE` |
| `simplex4d(x, y, z, w, seed)` | `mp_simplex4d(p: vec4f, seed)` → `MpNoise4 { value, gradient }` | `noise/simplex4d` | [−1, 1], with d/dx, d/dy, d/dz, d/dw; scale `SIMPLEX4_SCALE`. Use `w` as time to animate a solid texture |
| `fade(t)` · `fadeD(t)` | `mp_fade(t)` · `mp_fade_d(t)` | `noise/value` | The quintic 6t⁵ − 15t⁴ + 10t³ and its derivative |

## Split coordinates

A position as an integer cell and a fraction per axis, value = cell + fraction ([ADR 0007](./adr/0007-split-coordinates)). The cell is an `i32` and wraps at 2³²; the fraction is an `f32` in the closed interval [0, 1]. A split form keeps the fraction's full 24 bits at any cell, where a plain `f32` coordinate at a billion cells has no fraction left at all. Each equals its plain form wherever the plain coordinate is exact, and is continuous at a fraction of 1.

```wgsl
let s = mp_split2(p);                                   // or carry (cell, f) yourself, far from the origin
let n = mp_gradient2d_split(s.cell, s.f, seed);         // (value, d/dx, d/dy)
let h = mp_fbm_gradient2d_split(cell, f, seed, 8.0, 0.5);
```

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `value2dSplit(ix, iy, fx, fy, seed)` · `value3dSplit(ix, iy, iz, fx, fy, fz, seed)` | `mp_value2d_split(cell, f, seed)` · `mp_value3d_split(cell, f, seed)` | `noise/value` | Value noise at cell + f, with its gradient |
| `gradient2dSplit(…)` · `gradient3dSplit(…)` | `mp_gradient2d_split(cell, f, seed)` · `mp_gradient3d_split(cell, f, seed)` | `noise/gradient` | Gradient noise at cell + f, with its gradient |
| `fbmSplit2d(basis, ix, iy, fx, fy, seed, octaves?, gain?)` · `fbmSplit3d(…)` | `mp_fbm_<basis>_split(cell, f, seed, octaves, gain)` | `fractal-split/<basis>` | fBm over a split basis (`value2d`, `gradient2d`, `value3d`, `gradient3d`), with its gradient. Lacunarity is 2, the one factor that is exact in the cell index; at most 24 octaves (`SPLIT_OCTAVES_MAX`), the bits of the fraction. Equal to `fbm2d` with lacunarity 2 near the origin |
| `split(x)` | `mp_split2(p)` · `mp_split3(p)` | `noise/split` | The cell floor(x) and the fraction x − floor(x) (`Split` · `MpSplit2`, `MpSplit3`) |
| `splitNormalize(cell, fraction)` | `mp_split_normalize2(cell, f)` · `mp_split_normalize3(cell, f)` | `noise/split` | A fraction that has left [0, 1] brought back, carrying into the cell. A tiny negative fraction comes back as exactly 1 in the cell below: the same point |
| `splitScale(cell, fraction, octave)` | `mp_split_scale2(cell, f, octave)` · `mp_split_scale3(cell, f, octave)` | `noise/split` | The coordinate times 2^octave, exactly |

## Utility math

The shaping functions of chapter 2 of *Texturing and Modeling*. `clamp`, `step`, `smoothstep`, `mix` and `fract` are WGSL built-ins; the TypeScript functions of those names are their references. The rest are in module `math/shape`.

| TypeScript | WGSL | Returns |
|---|---|---|
| `clamp(x, lo, hi)` · `step(edge, x)` · `smoothstep(e0, e1, x)` · `mix(a, b, t)` · `fract(x)` | built-in | The built-ins' definitions; `step` is 1 at the edge, `fract` is in [0, 1) for negative `x` too |
| `mod(x, m)` | `mp_mod(x, m)` | Positive modulo `x − m·floor(x/m)`, in [0, m) for every `x` |
| `pulse(a, b, x)` | `mp_pulse(a, b, x)` | 1 on [a, b), 0 elsewhere; a zero-width pulse is 0 everywhere |
| `pulseTrain(x, period, duty)` | `mp_pulse_train(x, period, duty)` | 1 for the first `duty` share of each period; duty 0 is constantly 0, duty 1 constantly 1 |
| `bias(b, x)` · `gain(g, x)` | `mp_bias(b, x)` · `mp_gain(g, x)` | Perlin's bias and gain on [0, 1], with `pow`. `bias` sends ½ to `b`; `gain` fixes 0, ½ and 1 and steepens the middle for `g` > ½. Exactly 0 at `x` = 0 |
| `biasRational(b, x)` · `gainRational(g, x)` | `mp_bias_rational(b, x)` · `mp_gain_rational(g, x)` | Schlick's rational forms: the same fixed points without `pow`, so identical on every device |
| `gammaCorrect(gamma, x)` | `mp_gamma_correct(gamma, x)` | `x^(1/gamma)`, exactly 0 at `x` = 0 |
| `boxstep(a, b, x)` | `mp_boxstep(a, b, x)` | Linear ramp from 0 at `a` to 1 at `b`, clamped; with `b` ≤ `a` it is `step(a, x)` |
| `remap(x, a, b, c, d)` | `mp_remap(x, a, b, c, d)` | The affine map sending [a, b] to [c, d], not clamped |
| `catmullRom(k0, k1, k2, k3, t)` | `mp_catmull_rom(k0, k1, k2, k3, t)` | One Catmull-Rom span: `k1` at `t` = 0, `k2` at `t` = 1 |
| `spline(x, knots)` | index your own knot array and call `mp_catmull_rom` | A Catmull-Rom spline through evenly spaced knots, `x` in [0, 1] clamped; at least four knots |
| `filteredStep(edge, x, w)` | `mp_filtered_step(edge, x, w)` | `step` averaged over a footprint of width `w`: a ramp of width `w` centred on the edge |
| `filteredPulse(a, b, x, w)` | `mp_filtered_pulse(a, b, x, w)` | `pulse` averaged over the footprint: the share of it inside [a, b] |
| `filteredPulseTrain(x, period, duty, w)` | `mp_filtered_pulse_train(x, period, duty, w)` | `pulseTrain` averaged over the footprint, in closed form for any number of periods; tends to `duty` as `w` grows |

A filtered form takes `w`, the width of the sample's footprint in the units of `x` (in a fragment shader, `fwidth` of the argument), and returns the mean of the unfiltered function over [x − w/2, x + w/2]. `w` ≤ 0 returns the unfiltered function. In `f32` the filtered pulse train loses accuracy once `w` falls below about 10⁻⁵ of |x|.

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
| `filteredFbm2d(basis, x, y, footprint, seed, options)` · `filteredFbm3d(…)` | `mp_filtered_fbm_<basis>(p, footprint, seed, octaves, lacunarity, gain)` | `fractal-filtered/<basis>` | The mean of fBm over the footprint, with its gradient: octave *i* is the filtered basis at footprint · lacunarity^*i*, and the sum is divided by the unfiltered total amplitude. `basis` is `filteredValue*` or `filteredGradient*`; in WGSL link `fractal-filtered/value2d`, `fractal-filtered/gradient2d` or their 3D forms |
| `lodOctaves(footprint, lacunarity, maxOctaves, bandEdge = 1)` | `mp_lod_octaves(footprint, lacunarity, max_octaves)` · `mp_lod_octaves_band(…, band_edge)` | `fractal/lod` | The octaves a sample of the given width resolves: octave *i* reaches the frequency bandEdge · lacunarity^*i* and is kept while that frequency times the footprint is at most ½; fractional. The default band edge keeps earlier results; pass the basis's constant to calibrate it |
| `BAND_EDGE_VALUE` · `BAND_EDGE_GRADIENT` · `BAND_EDGE_SIMPLEX` | `MP_BAND_EDGE_VALUE` · `MP_BAND_EDGE_GRADIENT` · `MP_BAND_EDGE_SIMPLEX` | `fractal/lod` | 0.89, 1.15, 1.84: the frequency below which 99% of one octave's energy lies, measured by `npm run spectrum` |
| `fractalAmplitude(octaves, gain)` | `mp_fractal_amplitude(octaves, gain)` | `fractal/lod` | The total amplitude fBm divides by. Clamped fBm times fractalAmplitude(clamped, gain) / fractalAmplitude(max, gain) keeps the contrast of the full fractal instead of raising it |

`options` is `{ octaves = 5, lacunarity = 2, gain = 0.5 }`; `octaves` may be fractional, and the last octave fades in.

## Vector fields

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `curl2d(basis, x, y, seed)` · `curl3d(basis, x, y, z, seed)` | `mp_curl_<basis>(p, seed)` | `curl/<basis>` | A divergence-free field from the basis's analytic gradient (Bridson et al. 2007) |

## Domain warping

A warp moves the sample before a function is evaluated: q = p + amplitude · n(frequency · p), with n a vector of independent fBm of the basis (seeds `seed`, `seed + 64`, `seed + 128`). It returns q and the Jacobian J = dq/dp from the analytic gradients. In WGSL each warp is instantiated per basis: link `warp/<basis>`.

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `warp2d(basis, x, y, seed, options)` | `mp_warp_<basis>(p, seed, amplitude, frequency, octaves, lacunarity, gain)` | `warp/<basis>` | `{ x, y, jacobian }` with the Jacobian row-major (`Jacobian2`); WGSL `MpWarp2 { q, jacobian: mat2x2f }` |
| `warp3d(basis, x, y, z, seed, options)` | `mp_warp_<basis>(…)` | `warp/<basis>` | `{ x, y, z, jacobian }` (`Jacobian3`); WGSL `MpWarp3 { q, jacobian: mat3x3f }` |
| `warpGradient2d(j, gx, gy)` · `warpGradient3d(j, gx, gy, gz)` | `transpose(w.jacobian) * g` | built-in | Jᵀg: the gradient with respect to p of a function whose gradient at q is g |
| `warpStretch2d(j)` | `mp_warp_stretch2(j)` | `warp/jacobian` | The largest singular value of J, in closed form: the most the warp pulls two nearby points apart |
| `warpStretch3d(j)` | `mp_warp_stretch3(j)` | `warp/jacobian` | An upper bound of the largest singular value (the Frobenius norm), at most √3 too large |

`options` is the fractal options plus `{ amplitude = 1, frequency = 1 }`. What the Jacobian is for:

- **Normals:** the gradient of a noise seen through the warp is `warpGradient2d(j, …)` of its gradient at q.
- **Filtering:** a pixel of width w covers `w · |row i of J|` in coordinate i of q, which is the footprint to pass to a filtered function there.
- **Distance bounds:** if g is a distance (slope at most 1), g(warp(p)) / stretch is a conservative step near p. The bound is local, where J was evaluated; a bound over a region needs a bound on the basis's gradient, which the library does not state yet.

## Distance fields

Every function returns a pair: the signed distance (negative inside) and a Lipschitz bound of the field, `[d, lip]` in TypeScript and `vec2f(d, lip)` in WGSL ([ADR 0006](./adr/0006-distance-fields)). A tracer may step by |d| / lip through any composition. Primitives are centred on the origin and take the point as `x, y, z` (TypeScript) or `p: vec3f` (WGSL).

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `sdfSphere(x, y, z, r)` | `mp_sdf_sphere(p, r)` | `sdf/primitives` | A sphere of radius r. Exact distance, bound 1 |
| `sdfBox(x, y, z, hx, hy, hz)` | `mp_sdf_box(p, h)` | `sdf/primitives` | An axis-aligned box of half-extents h. Exact, bound 1 |
| `sdfTorus(x, y, z, R, r)` | `mp_sdf_torus(p, ring, tube)` | `sdf/primitives` | A torus in the xz plane. Exact, bound 1 |
| `sdfCapsule(x, y, z, ax, ay, az, bx, by, bz, r)` | `mp_sdf_capsule(p, a, b, r)` | `sdf/primitives` | The points within r of the segment from a to b. Exact, bound 1 |
| `sdfCylinder(x, y, z, r, h)` | `mp_sdf_cylinder(p, r, h)` | `sdf/primitives` | A capped cylinder along y of radius r and half-height h. Exact, bound 1 |
| `sdfPlane(x, y, z, nx, ny, nz, h)` | `mp_sdf_plane(p, n, h)` | `sdf/primitives` | The half-space below the plane n · p = h, n a unit vector. Exact, bound 1 |
| `sdfUnion(a, b)` · `sdfIntersect(a, b)` · `sdfSubtract(a, b)` | `mp_sdf_union(a, b)` · `mp_sdf_intersect(…)` · `mp_sdf_subtract(…)` | `sdf/operators` | min(a, b), max(a, b), max(a, −b). Bound: the larger of the two |
| `sdfSmoothUnion(a, b, k)` · `sdfSmoothIntersect(a, b, k)` · `sdfSmoothSubtract(a, b, k)` | `mp_sdf_smooth_union(a, b, k)` · `mp_sdf_smooth_intersect(…)` · `mp_sdf_smooth_subtract(…)` · `mp_sdf_smin(a, b, k)` | `sdf/operators` | The same with a quadratic blend of width k: equal to the sharp operator where the two distances differ by k or more, within k/4 of it in between. Bound: the larger of the two |
| `sdfRound(a, r)` · `sdfShell(a, t)` | `mp_sdf_round(a, r)` · `mp_sdf_shell(a, t)` | `sdf/operators` | The surface moved outwards by r; a shell of half-thickness t around it. Bound unchanged |
| `sdfScale(a, s)` | `mp_sdf_scale(a, s)` | `sdf/operators` | For a field evaluated at p/s: the distance multiplied back by s. Bound unchanged |
| `sdfDisplace(a, value, amplitude, gradientBound)` | `mp_sdf_displace(a, value, amplitude, gradient_bound)` | `sdf/operators` | The surface displaced by amplitude · value, where value's gradient is no longer than gradientBound. Bound: lip + \|amplitude\| · gradientBound |
| `sdfUnionTight(a, b)` | `mp_sdf_union_tight(a, b)` | `sdf/operators` | The union for a finished scene: the value min(a, b), with the smaller of the two members' own safe radii, so a steep member does not shorten the steps near an exact one. Its second component is right for tracing and light but is not a Lipschitz bound: do not displace or warp the result |
| `sdfSafeStep(a)` | `mp_sdf_safe_step(a)` | `sdf/operators` | \|d\| / lip: the largest step that cannot cross the surface |

### Operators on the domain

They change where the field is evaluated, and state what that does to its bound.

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `sdfRepeat(field, x, y, z, px, py, pz)` · `repeatCandidate(x, y, z, px, py, pz, k)` | `mp_repeat_local(p, period, k)` · `mp_repeat_cell(p, period, k)` | `sdf/domain` | Repetition with a period per axis (0 leaves an axis alone). Candidate k is the point in the frame of its own cell or of the neighbour it leans towards, one bit of k per axis; the union of the shape over k = 0..7 is the exact distance to the repeated shape, if the copies are identical and the shape fits in its cell. Folding into the own cell alone is not a bound for a shape that is not symmetric about the cell walls. The cell index is for varying colour or material |
| `sdfStretch(a, sx, sy, sz)` | `mp_sdf_stretch(a, s)` | `sdf/domain` | For a field evaluated at p / s: the distance times the smallest factor. Bound unchanged; a bound, not an exact distance, unless the factors are equal |
| `sdfWarp(a, stretchBound)` | `mp_sdf_warp(a, stretch_bound)` | `sdf/domain` | For a field evaluated at a warped point q(p): bound lip · stretchBound, with stretchBound a bound of the largest singular value of dq/dp |
| `warpStretchBound(dimensions, amplitude, frequency, gradientBound)` | `mp_warp_stretch_bound(dimensions, amplitude, frequency, gradient_bound)` | `sdf/domain` | That bound for q = p + amplitude · n(frequency · p): 1 + √dimensions · amplitude · frequency · gradientBound. For `warp2d` and `warp3d`, pass `fbmGradientBound` of the basis |

### Light from the field

The normal, a soft shadow and ambient occlusion, each written so the caller evaluates the field. The march steps by the safe radius d / lip, so it never passes through an occluder; the shadow and the occlusion are computed from the value d itself. They are exact on an exact distance, and on any other field as good as d is as an estimate of the distance: a looser bound costs samples, not light.

```wgsl
var d = vec4f(0.0);
for (var i = 0u; i < 4u; i++) { d[i] = scene(p + h * mp_sdf_normal_offset(i)).x; }
let n = mp_sdf_normal(d);

var s = mp_shadow_begin(t_min);
for (var i = 0; i < budget && s.status == MP_TRACE_MARCHING; i++) {
  s = mp_shadow_step(s, scene(p + s.t * to_light), t_max, sharpness, epsilon);
}
let light = min(s.light, 1.0);

var occlusion = 0.0;
for (var i = 0u; i < MP_SDF_AO_SAMPLES; i++) {
  occlusion = mp_sdf_ao_add(occlusion, i, scene(p + mp_sdf_ao_distance(i, radius) * n), radius);
}
let ambient = 1.0 - occlusion;
```

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `sdfNormal(field, x, y, z, h)` · `sdfNormalFrom(d0, d1, d2, d3)` · `SDF_NORMAL_OFFSETS` | `mp_sdf_normal(d)` · `mp_sdf_normal_offset(i)` | `sdf/light` | The unit normal from four samples at distance h along a tetrahedron's vertices. Four evaluations against six for central differences; the error is first order in h, about h times the curvature |
| `shadowBegin(tMin)` · `shadowStep(s, d, tMax, sharpness, epsilon)` | `mp_shadow_begin(t_min)` · `mp_shadow_step(s, d, t_max, sharpness, epsilon)` | `sdf/light` | A shadow ray as a stepper (`Shadow` · `MpShadow`); `light` is the light reaching the point so far. `sharpness` is k, a light of angular radius about 1/k. The closest approach between two samples is estimated from their values and the step between them, which removes banding; where the two values are not consistent with a distance the sample's own value is used |
| `softShadow(field, ox, oy, oz, dx, dy, dz, options)` | (the loop above) | | The loop around `shadowStep`: the light in [0, 1]. TypeScript only |
| `sdfAoDistance(i, radius)` · `sdfAoAdd(occlusion, i, d, radius)` · `SDF_AO_SAMPLES` | `mp_sdf_ao_distance(i, radius)` · `mp_sdf_ao_add(occlusion, i, d, radius)` · `MP_SDF_AO_SAMPLES` | `sdf/light` | Ambient occlusion from five samples along the normal, out to `radius`: each sample's shortfall from open ground, weighted 2⁻ⁱ. The ambient light is 1 minus the total |
| `sdfAmbientOcclusion(field, x, y, z, nx, ny, nz, radius)` | (the loop above) | | The ambient light in [0, 1]: 1 on open ground. TypeScript only |

### Gradient bounds, for displacement by noise

`sdfDisplace` needs a bound of the gradient of the field it adds. For the lattice noises that bound is a constant of the basis: the largest gradient it can have at any point and for any seed, derived by `npm run bounds`. A noise sampled at k · p has k times the bound.

| TypeScript | WGSL | Module | Value |
|---|---|---|---|
| `GRADIENT_BOUND_VALUE` | `MP_GRADIENT_BOUND_VALUE` | `noise/bounds` | 3.75, for `value2d` and `value3d` and their periodic forms |
| `GRADIENT_BOUND_GRADIENT2D` · `GRADIENT_BOUND_GRADIENT3D` | `MP_GRADIENT_BOUND_GRADIENT2D` · `MP_GRADIENT_BOUND_GRADIENT3D` | `noise/bounds` | 2.9262 · 3.2243, and their periodic forms |
| `GRADIENT_BOUND_SIMPLEX2D` · `GRADIENT_BOUND_SIMPLEX3D` | `MP_GRADIENT_BOUND_SIMPLEX2D` · `MP_GRADIENT_BOUND_SIMPLEX3D` | `noise/bounds` | 7.3485 · 7.8027 |
| `fbmGradientBound(basisBound, octaves, lacunarity, gain)` | `mp_fbm_gradient_bound(basis_bound, octaves, lacunarity, gain)` | `fractal/lod` | The bound of fBm over that basis: basisBound · Σ gainⁱ lacunarityⁱ / Σ gainⁱ |

### Sphere tracing

The tracer is a stepper: it never calls the field. Evaluate the field at the tracer's point, hand the result to the step function, and repeat while it is marching. Steps are relaxed automatically (Bán and Valasek 2023) and checked, so the trace is correct for any field that declares a true bound.

```wgsl
var s = mp_trace_begin(t_min);
for (var i = 0; i < budget && s.status == MP_TRACE_MARCHING; i++) {
  s = mp_trace_step(s, scene(origin + s.t * direction), t_max, cone, epsilon, MP_TRACE_BETA);
}
```

| TypeScript | WGSL | Module | Returns |
|---|---|---|---|
| `traceBegin(tMin)` | `mp_trace_begin(t_min)` | `sdf/trace` | A tracer (`Trace` · `MpTrace`) about to take its first sample at tMin |
| `traceStep(s, d, tMax, cone, epsilon, beta?)` | `mp_trace_step(s, d, t_max, cone, epsilon, beta)` | `sdf/trace` | The tracer advanced with the field's value d at `s.t`. A sample is a hit when its safe radius is below max(epsilon, cone · t), a miss once t passes tMax. `beta` is the relaxation weight: `TRACE_BETA` (0.3) by default, 0 for plain sphere tracing |
| `sphereTrace(field, ox, oy, oz, dx, dy, dz, options)` | (the loop above) | | The loop around `traceStep`, with the number of field evaluations spent. TypeScript only: WGSL has no function parameters |
| `TRACE_MARCHING` · `TRACE_HIT` · `TRACE_MISS` | `MP_TRACE_MARCHING` · `MP_TRACE_HIT` · `MP_TRACE_MISS` | `sdf/trace` | The values of `status`. A tracer still marching when the budget ends carries its closest approach in `bestT` · `best_t`, with `bestRatio` · `best_ratio` the radius / t there |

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
