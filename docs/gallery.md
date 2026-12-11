---
title: Live gallery
---

# Live gallery

Sixteen functions of the library, running as WGSL in your browser through WebGPU. Every tile is the same function, with the same seed and parameters, as the static gallery that the TypeScript reference renders; the shader is assembled by the library's own linker. Drag to pan, change the seed, zoom out to see the level of detail at work. The 3D fBm tile is a moving slice through a 3D field.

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

The functions, their contracts and the references behind them are in the [README](https://github.com/meta-agentic/meta-procedural#readme), the [decision records](./adr/) and the [knowledge base](./kb/). WebGPU is available in current Chrome and Edge, in Safari 26, and in Firefox on Windows and Apple-silicon macOS; elsewhere the page shows the static gallery instead.
