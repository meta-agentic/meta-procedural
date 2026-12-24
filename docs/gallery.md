---
title: Live gallery
---

# Live gallery

Thirty-six tiles from the library, running as WGSL in your browser through WebGPU. Every tile is the same function, with the same seed and parameters, as the static gallery that the TypeScript reference renders; the shader is assembled by the library's own linker. Point at a tile, or tap it, to see its name and the WGSL function it draws; "Label every tile" shows all the names at once, and the list under the gallery gives the same names by number. Drag to pan, change the seed, zoom out to see the level of detail at work. The two 3D tiles are moving slices through a 3D field, and the 4D tile moves through its fourth coordinate.

<ClientOnly>
  <Gallery />
</ClientOnly>

## What you are looking at

| Row | Tiles |
|---|---|
| 1 | The three lattice bases (value, gradient, simplex), then six octaves of fBm |
| 2 | Ridged multifractal; slope-damped fBm; a slice of 3D fBm; curl noise drawn by line integral convolution |
| 3 | Cellular noise: distance to the nearest point, to the second, their difference, and the cell id |
| 4 | Sparse convolution: Gabor noise oriented and isotropic, then phasor noise oriented and thresholded |
| 5 | Periodic forms with period 4, so each tile holds 2 × 2 periods without a seam: value, simplex, a moving slice of 3D simplex periodic in x and y, and cellular F2 − F1 |
| 6 | 4D simplex noise animated through its fourth coordinate; a zone plate (stripes whose frequency grows away from the corner) sampled at a point, where it aliases into false rings, and the same stripes averaged over each pixel's footprint by `filteredPulseTrain`, where they fade to grey instead; fBm remapped through a Catmull-Rom spline into two plateaus |
| 7 | One domain warp, used four ways: fBm seen through it; how much it stretches space (the largest singular value of its Jacobian, 1 where it is rigid); cellular F2 − F1 seen through it; stripes seen through it and filtered with the footprint the Jacobian gives, so they stay sharp where the warp is gentle and fade where it compresses them below a pixel |
| 8 | Five octaves of gradient-noise fBm seen through a map that compresses it away from the corner, so one pixel covers more and more of it. Sampled at a point, it aliases into grain; with the octave count clamped at the measured band edge of gradient noise (`lodOctaves` with `BAND_EDGE_GRADIENT`) and rescaled by `fractalAmplitude`, the fine octaves are cut and the contrast falls as they go (without the rescale fBm divides by the amplitude of the octaves it keeps, and the contrast would rise instead); averaged over each pixel by `filteredFbm2d`, each octave fades as its mean does; averaged over twice the pixel, the little aliasing a box leaves is gone, at the price of some blur |
| 9 | A distance field, sphere-traced in the fragment shader: a box blended with a sphere on a ground plane, lit with a normal from four samples, a soft shadow and ambient occlusion; the number of field evaluations each ray spent (white is the budget of 96); the same shape displaced by three octaves of fBm and traced with the bound the displacement declares, with no step factor tuned by hand; and its evaluations per ray. The edge of the rough shape's shadow shows stray dark pixels: its fine bumps cast shadows narrower than the samples of a shadow ray, which catch them at one pixel and miss them at the next |

Every function is listed in the [function reference](./functions); their contracts and the references behind them are in the [decision records](./adr/) and the [knowledge base](./kb/). WebGPU is available in current Chrome and Edge, in Safari 26, and in Firefox on Windows and Apple-silicon macOS; elsewhere the page shows the static gallery instead.
