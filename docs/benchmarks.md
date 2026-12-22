# Benchmarks

Per-function timings of the WGSL implementation on a hardware GPU, and the result of the conformance run on the same device. They are produced by the repository's own tools, so anyone can repeat them on their hardware:

```sh
MP_GPU=hardware npm run conformance
MP_GPU=hardware npm run bench -- --markdown
```

`MP_GPU=hardware` runs both in the installed Google Chrome on the machine's GPU instead of the software adapter that CI uses.

## Conformance on a hardware GPU

| Device | Adapter | Date | Library at | Result |
|---|---|---|---|---|
| Apple silicon laptop, Google Chrome | `apple metal-3` | 2026-12-22 | `7da77b4` | all 81 cases pass, 3 seeds × 4096 samples each |

The integer hashes are bit-exact, as on the software adapter. The largest float difference from the TypeScript reference is 2.3 × 10⁻⁴ (`fbm_simplex3d`, tolerance 10⁻³); every lattice basis agrees within 3.2 × 10⁻⁵.

## Timings

Adapter `apple metal-3`. 1 048 576 samples per dispatch, 20 dispatches, wall clock from submission to completion. Each case evaluates the functions in its name once per sample, in a compute shader that reads its input from a buffer and writes four floats.

**How to read them.** The cheapest cases all cost about 0.28 ns per sample: that is the floor of the harness (reading the input and writing the output), not the cost of a hash. A function's own cost is its figure minus that floor. A figure is one machine on one day; compare rows with each other, not with another device.

| What | ns per sample | Note |
|---|---|---|
| Harness floor (`pcg3d`, `value2d`, `lod_octaves`) | 0.28 to 0.30 | |
| `gradient2d` · `simplex2d` | 0.58 · 0.51 | |
| `gradient3d` · `simplex3d` | 0.78 · 0.71 | simplex is the cheaper gradient-quality basis in 3D |
| `simplex4d` | 0.93 to 1.25 | |
| `cellular3d` | 1.01 | |
| `fbm_gradient3d` · `fbm_simplex3d` | 2.22 · 1.43 | |
| `filtered_fbm_gradient3d` · `filtered_fbm_simplex3d` | 15.4 · 10.2 | the most expensive functions in the library |
| `gabor2d, gabor2d_iso` · `phasor2d` | 7.31 · 2.83 | |

At 1920 × 1080 a frame has about 2.1 million pixels, so on this device a function costing 1 ns per sample costs about 2 ms per full-screen evaluation, and filtered 3D gradient fBm about 32 ms. The filtered 3D fractals are therefore not a per-pixel, per-frame tool at full resolution on this class of GPU: bake them, evaluate them at reduced resolution, or use the 2D forms.

### Every case

| Case | ns per sample | Samples per second |
|---|---|---|
| pcg3d | 0.281 | 3554 M |
| pcg4d | 0.286 | 3495 M |
| hash2 (signed lattice) | 0.300 | 3329 M |
| hash3 (signed lattice) | 0.286 | 3495 M |
| unorm, snorm (bit-exact floats) | 0.253 | 3957 M |
| cossin_turn | 0.324 | 3084 M |
| unit2, unit3 | 0.300 | 3329 M |
| value2d | 0.291 | 3438 M |
| gradient2d | 0.582 | 1719 M |
| simplex2d | 0.510 | 1960 M |
| value3d | 0.324 | 3084 M |
| gradient3d | 0.777 | 1287 M |
| simplex3d | 0.706 | 1417 M |
| cellular2d | 0.305 | 3277 M |
| cellular3d | 1.011 | 989 M |
| value2d_periodic | 0.296 | 3383 M |
| gradient2d_periodic | 0.553 | 1808 M |
| value3d_periodic | 0.310 | 3226 M |
| gradient3d_periodic | 0.978 | 1023 M |
| simplex2d_periodic | 0.739 | 1353 M |
| hash4 (signed lattice) | 0.305 | 3277 M |
| unit4 | 0.405 | 2467 M |
| simplex4d (value, d/dx, d/dy, d/dz) | 0.930 | 1075 M |
| simplex4d (d/dw, value on the time axis) | 1.245 | 804 M |
| mod, pulse, pulse_train, boxstep | 0.324 | 3084 M |
| bias, gain, gamma_correct | 0.324 | 3084 M |
| bias_rational, gain_rational, remap, catmull_rom | 0.296 | 3383 M |
| filtered_step, filtered_pulse, filtered_pulse_train | 0.291 | 3438 M |
| warp_value2d (q, dq/dx) | 0.653 | 1531 M |
| warp_value2d (dq/dy, stretch) | 0.882 | 1134 M |
| warp_gradient2d (q, dq/dx) | 1.655 | 604 M |
| warp_gradient2d (dq/dy, stretch) | 1.726 | 579 M |
| warp_simplex2d (q, dq/dx) | 1.454 | 688 M |
| warp_simplex2d (dq/dy, stretch) | 1.593 | 628 M |
| warp_value3d (q, stretch bound) | 1.202 | 832 M |
| warp_value3d (dq/dx) | 1.044 | 958 M |
| warp_value3d (dq/dy) | 1.101 | 908 M |
| warp_value3d (dq/dz) | 1.125 | 889 M |
| warp_gradient3d (q, stretch bound) | 5.465 | 183 M |
| warp_gradient3d (dq/dx) | 5.074 | 197 M |
| warp_gradient3d (dq/dy) | 5.050 | 198 M |
| warp_gradient3d (dq/dz) | 5.193 | 193 M |
| warp_simplex3d (q, stretch bound) | 3.204 | 312 M |
| warp_simplex3d (dq/dx) | 3.047 | 328 M |
| warp_simplex3d (dq/dy) | 3.085 | 324 M |
| warp_simplex3d (dq/dz) | 3.071 | 326 M |
| simplex3d on the diagonal x = y = z | 0.491 | 2036 M |
| simplex3d_periodic on the diagonal x = y = z | 0.539 | 1856 M |
| simplex3d_periodic | 0.467 | 2140 M |
| cellular2d_periodic, cellular3d_periodic | 0.753 | 1327 M |
| fbm_value2d | 0.448 | 2231 M |
| ridged_value2d, damped_value2d, curl_value2d | 0.601 | 1664 M |
| fbm_gradient2d | 1.106 | 904 M |
| ridged_gradient2d, damped_gradient2d, curl_gradient2d | 2.193 | 456 M |
| fbm_simplex2d | 0.987 | 1013 M |
| ridged_simplex2d, damped_simplex2d, curl_simplex2d | 1.974 | 507 M |
| fbm_value3d | 0.792 | 1263 M |
| ridged_value3d, damped_value3d | 1.092 | 916 M |
| curl_value3d | 0.672 | 1487 M |
| fbm_gradient3d | 2.217 | 451 M |
| ridged_gradient3d, damped_gradient3d | 4.125 | 242 M |
| curl_gradient3d | 1.464 | 683 M |
| fbm_simplex3d | 1.426 | 701 M |
| ridged_simplex3d, damped_simplex3d | 2.608 | 383 M |
| curl_simplex3d | 0.858 | 1165 M |
| filtered_value2d | 0.529 | 1889 M |
| filtered_fbm_value2d | 1.192 | 839 M |
| filtered_gradient2d | 1.330 | 752 M |
| filtered_fbm_gradient2d | 4.473 | 224 M |
| filtered_simplex2d | 0.834 | 1198 M |
| filtered_simplex3d | 2.127 | 470 M |
| filtered_fbm_simplex2d | 3.476 | 288 M |
| filtered_fbm_simplex3d | 10.204 | 98 M |
| filtered_value3d | 0.930 | 1075 M |
| filtered_fbm_value3d | 3.610 | 277 M |
| filtered_gradient3d | 3.371 | 297 M |
| filtered_fbm_gradient3d | 15.445 | 65 M |
| lod_octaves | 0.300 | 3329 M |
| lod_octaves_band, fractal_amplitude | 0.982 | 1018 M |
| gabor2d, gabor2d_iso | 7.305 | 137 M |
| phasor2d | 2.828 | 354 M |

## Not measured yet

- A native WebGPU implementation outside a browser (Dawn or wgpu).
- A GPU from another vendor, and a phone.
- The distance-field cases, added after this run.
- The harness floor is not subtracted, and the timer is the wall clock: a GPU timestamp query would separate a function's cost from the dispatch.
