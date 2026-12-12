# References

The work each part of the library implements or follows. A function's source file names the same papers.

## Foundations

- D. S. Ebert, F. K. Musgrave, D. Peachey, K. Perlin, S. Worley. *Texturing and Modeling: A Procedural Approach*, 3rd edition. Morgan Kaufmann, 2003.
- C. Schlick. "Fast Alternatives to Perlin's Bias and Gain Functions". *Graphics Gems IV*, Academic Press, 1994. (Recalled, not re-read: the rational bias; the gain here is rebuilt on it with Perlin's convention.)
- A. Lagae, S. Lefebvre, R. Cook, T. DeRose, G. Drettakis, D. S. Ebert, J. P. Lewis, K. Perlin, M. Zwicker. "A Survey of Procedural Noise Functions". *Computer Graphics Forum* 29(8), 2010.

## Hashing

- M. Jarzynski, M. Olano. "Hash Functions for GPU Rendering". *Journal of Computer Graphics Techniques* 9(3), 2020. Source of `pcg3d` and `pcg4d`.
- M. E. O'Neill. "PCG: A Family of Simple Fast Space-Efficient Statistically Good Algorithms for Random Number Generation". Technical report HMC-CS-2014-0905, Harvey Mudd College, 2014.

## Lattice noise

- K. Perlin. "An Image Synthesizer". *SIGGRAPH* 1985. Gradient noise.
- K. Perlin. "Improving Noise". *SIGGRAPH* 2002. The quintic fade.
- K. Perlin. "Noise Hardware". In *Real-Time Shading*, SIGGRAPH course notes, 2001. Simplex noise.
- S. Gustavson. "Simplex noise demystified". Technical report, Linköping University, 2005.
- I. McEwan, D. Sheets, M. Richardson, S. Gustavson. "Efficient Computational Noise in GLSL". *Journal of Graphics Tools* 16(2), 2012. The rank-ordering used to select the simplex.
- S. Gustavson, I. McEwan. "Tiling Simplex Noise and Flow Noise in Two and Three Dimensions". *Journal of Computer Graphics Techniques* 11(1), 2022. The tiling lattices of the periodic simplex noise.
- S. Worley. "A Cellular Texture Basis Function". *SIGGRAPH* 1996. Cellular noise.

## Fractals and flow

- F. K. Musgrave, C. E. Kolb, R. S. Mace. "The Synthesis and Rendering of Eroded Fractal Terrains". *SIGGRAPH* 1989. Multifractal terrain functions.
- I. Quilez. "Value noise derivatives" and "fBm", articles at iquilezles.org. Analytic derivatives and derivative-damped fBm.
- R. Bridson, J. Houriham, M. Nordenstam. "Curl-Noise for Procedural Fluid Flow". *ACM Transactions on Graphics* 26(3), 2007.

## Sparse convolution

- A. Lagae, S. Lefebvre, G. Drettakis, P. Dutré. "Procedural Noise using Sparse Gabor Convolution". *ACM Transactions on Graphics* 28(3), 2009.
- V. Tavernier, F. Neyret, R. Vergne, J. Thollot. "Making Gabor Noise Fast and Normalized". *Eurographics* short papers, 2019. Fixed impulse count per cell, signed weights, analytic normalisation.
- T. Tricard, S. Efremov, C. Zanni, F. Neyret, J. Martínez, S. Lefebvre. "Procedural Phasor Noise". *ACM Transactions on Graphics* 38(4), 2019.

## Platform

- W3C. *WebGPU Shading Language*, section on floating-point accuracy: the accuracy bounds that ADR 0002 designs around.
