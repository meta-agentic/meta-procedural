# 0005 — Filtering: the footprint parameter and the filtered form of each basis

Status: Proposed, 2026-12-13

## Context

[ADR 0003](0003-function-contract.md) gives the library one answer to aliasing: `lodOctaves` drops the octaves a sample cannot resolve, with one threshold for every basis (an octave of frequency *f* is kept while *f* · footprint ≤ ½). It says itself that this leaves the last octave unfiltered. The utility functions and the domain warp already do better: `filteredStep`, `filteredPulse` and `filteredPulseTrain` return the mean of the function over the footprint, in closed form. The noises do not.

Before deciding, the spectrum of each lattice noise was measured with the reference implementation. `npm run spectrum` reproduces every number below; frequencies are in cycles per unit of the input, and a footprint *w* is in the same units.

**Where the energy of one octave sits** (radial frequency below which that share of the energy lies):

| Basis | rms | 50% below | 90% below | 99% below |
|---|---|---|---|---|
| value2d | 0.451 | 0.37 | 0.63 | 0.88 |
| gradient2d | 0.305 | 0.60 | 0.89 | 1.15 |
| simplex2d | 0.539 | 1.01 | 1.48 | 1.82 |
| value3d, on a plane | 0.356 | 0.36 | 0.64 | 0.89 |
| gradient3d, on a plane | 0.230 | 0.48 | 0.80 | 1.08 |
| simplex3d, on a plane | 0.388 | 0.92 | 1.44 | 1.84 |

**Energy above the Nyquist frequency 1/(2w)** when one octave is sampled at spacing *w*, as a share of its unfiltered energy, and the rms a mean over the footprint keeps:

| w | Basis | Unfiltered | Mean over a box of width w | Mean over a box of width 2w | rms kept by the mean of width w |
|---|---|---|---|---|---|
| 0.5 | value2d | 0.4% | 0.08% | 0.01% | 93% |
| 0.5 | gradient2d | 1.8% | 0.4% | 0.02% | 85% |
| 0.5 | simplex2d | 37% | 7.1% | 0.5% | 65% |
| 1 | value2d | 18% | 3.6% | 0.2% | 78% |
| 1 | gradient2d | 57% | 8.0% | 0.7% | 56% |
| 1 | simplex2d | 90% | 4.2% | 0.5% | 30% |

**Error of cheap estimators of the mean over a box of width w** (rms, relative to the rms of that mean):

| w | Basis | Value times a constant | Second order (Laplacian) | Four taps times a constant |
|---|---|---|---|---|
| 0.25 | value2d | 2.0% | 0.2% | 0.5% |
| 0.25 | gradient2d | 3.1% | 0.3% | 0.7% |
| 0.25 | simplex2d | 7.7% | 1.3% | 1.8% |
| 0.5 | value2d | 7.5% | 1.8% | 1.6% |
| 0.5 | gradient2d | 12% | 4.2% | 2.6% |
| 0.5 | simplex2d | 30% | 24% | 5.6% |
| 1 | value2d | 26% | 22% | 5.1% |
| 1 | gradient2d | 43% | 66% | 8.5% |
| 1 | simplex2d | 88% | 490% | 36% |

Four findings follow.

1. **One threshold cannot serve every basis.** Simplex noise carries its energy at about 1.7 times the frequency of gradient noise and 2.7 times that of value noise. At the threshold where the clamp starts to act (*w* = ½), the aliased share of the last octave is 0.4% for value noise, 1.8% for gradient noise and 37% for simplex noise.
2. **The clamp also removes what a pixel would keep.** At *w* = 1 the clamp has dropped the octave entirely, while its mean over the pixel still carries 78%, 56% and 30% of the rms. This is the trade between aliasing and loss of detail that Cook and DeRose describe for Perlin noise.
3. **Scaling an octave is not filtering it.** The best constant times the unfiltered value is 12% away from the pixel mean of gradient noise at *w* = ½ and 43% away at *w* = 1. An octave weight fades energy; it does not compute the mean.
4. **Value and gradient noise have an exact pixel mean.** Both are sums over lattice points of a separable piecewise polynomial, so the mean over an axis-aligned box is a closed form: the same sum over 3 lattice points per axis (for *w* ≤ 1), with the fade weights replaced by differences of their antiderivatives. A prototype agrees with 48 × 48 supersampling to the accuracy of the supersampling. Simplex noise has a radial kernel, and its mean over a box has no closed form.

A 3D noise on a plane has the spectrum of its slice, which is what the "on a plane" rows measure. Related work: wavelet noise is band-limited by construction, which makes an octave clamp nearly exact for it; Gabor noise filters analytically with a Gaussian; Dorn et al. derive band-limited shaders by analytic convolution and state when an exact form exists; Heitz et al. show that a noise passed through a non-linear map must have its distribution filtered, not its value ([signal](../kb/01-signal.md), [material](../kb/03-material.md)).

## Decision

1. **The footprint parameter.** A filtered function takes `footprint`: one non-negative number, the width of the sample in the units of the function's input, the same parameter the utility functions already take. A footprint of 0 returns the unfiltered function.
2. **What the filtered form means.** It is the mean of the function over the axis-aligned box of side `footprint` centred on the point: the mean over a pixel. This is the definition `filteredStep` already has. It is chosen because it can be stated without reference to an implementation, it can be tested against supersampling, and it is exact for the separable polynomial bases. Its limit is known and measured: a box as wide as the sample spacing leaves up to about 8% of an octave's energy above the Nyquist frequency (the worst case measured); a caller who wants less passes twice the spacing, which leaves about 0.7% at worst.
3. **Three tiers.** Every function states which one it is in.

   | Tier | Functions | How | Cost |
   |---|---|---|---|
   | Exact | value and gradient noise, 2D and 3D | closed form over 3 lattice points per axis, for a footprint up to 1; returns the mean and its gradient | 9 hashes in place of 4 in 2D, 27 in place of 8 in 3D |
   | Approximate | simplex noise, 2D and 3D | two-point Gauss-Legendre quadrature on each axis: the average of the noise and of its gradient at *p* ± *w*/(2√3) per axis. Chosen by measurement over the second-order form (value plus *w*²/24 times the Laplacian), which is cheaper but already 15% off at *w* = ½. The stated error, against the supersampled mean as a share of the unfiltered rms, is 0.3% at *w* = ¼, 4% at ½ and 12% at ¾, the footprint up to which it holds | 4 evaluations in 2D, 8 in 3D |
   | Fade only | functions that are not linear in the noise: ridged, damped, cellular, phasor | octave weights; stated as a fade, never as a mean | unchanged |

   Gabor noise has its own analytic filter, with a Gaussian in place of the box; it gets its own record when it is built.
4. **No discontinuity in the footprint.** Each filtered form holds up to a stated footprint (1 for the exact forms). Beyond it the value fades continuously to the mean of the noise, zero, and reaches it at twice that footprint. The error this fade makes is measured and stated.
5. **Fractals take the footprint.** A filtered fractal (`filteredFbm2d`, `filteredFbm3d`) takes a filtered basis and a footprint. Octave *i* is evaluated with the filtered form of the basis at `footprint` · lacunarity^*i*; past the point where that form is zero the octave costs nothing. The sum is divided by the unfiltered total amplitude, so a filtered fractal loses contrast as a mean does.
6. **The clamp stays, calibrated.** `lodOctaves` remains the cheap tier. Each basis kind exports its measured band edge (the 99% frequency above, the larger of the 2D and 3D figures: `BAND_EDGE_VALUE` 0.89, `BAND_EDGE_GRADIENT` 1.15, `BAND_EDGE_SIMPLEX` 1.84), and `lodOctaves` takes it as an optional argument whose default, 1, leaves earlier results unchanged; in WGSL it is `mp_lod_octaves_band`. Because fBm divides by the amplitude of the octaves it keeps, a clamped fBm gains contrast as octaves drop; `fractalAmplitude` gives that amplitude, and clamped fBm times fractalAmplitude(clamped) / fractalAmplitude(max) keeps the contrast of the full fractal instead.
7. **What is tested.** Each filtered function has a conformance case (shader against reference), a unit test against a supersampled mean with the stated tolerance, a test of the limit as the footprint goes to zero, and a test of continuity in the footprint. `npm run spectrum` regenerates the tables of this record.
8. **Small footprints.** The closed form divides a difference of antiderivatives by the footprint, which loses precision in 32-bit arithmetic as the footprint shrinks. A footprint below 1/64 is treated as 1/64. The mean over that box is within 5 × 10⁻⁴ of the unfiltered value, so the step this leaves at a footprint of exactly 0 is below one grey level of an 8-bit image.

## What is built

The exact tier: `filteredValue2d`, `filteredValue3d`, `filteredGradient2d`, `filteredGradient3d` and the fractals `filteredFbm2d`, `filteredFbm3d`, in both implementations, with the tests of rule 7. Against a 48 × 48 supersampled mean they agree to the accuracy of the supersampling; the shader agrees with the reference within 6 × 10⁻⁵.

The fade of rule 4 is linear: beyond a footprint of 1 the functions return the mean at 1 times (2 − *w*). Its error, as a share of the octave's unfiltered rms (`npm run spectrum`):

| w | Basis | rms of the true mean | rms error of the fade |
|---|---|---|---|
| 1.25 | value2d | 70% | 14% |
| 1.25 | gradient2d | 43% | 10% |
| 1.5 | value2d | 63% | 27% |
| 1.5 | gradient2d | 34% | 17% |
| 2 | value2d | 51% | 51% |
| 2 | gradient2d | 23% | 23% |

For gradient noise the linear fade is within a few percent of the best constant at every width. Value noise has energy down to zero frequency, so its mean over a wide footprint does not vanish: it still carries half its rms at a footprint of 2, and no scaling of the mean at 1 recovers that. A fractal of gradient noise is the better choice where footprints grow large.

The calibrated clamp of rule 6 and `fractalAmplitude`, in both implementations, with a conformance case and unit tests; gallery row 8 draws it.

The approximate tier: `filteredSimplex2d`, `filteredSimplex3d`, and their fBm through `filteredFbm*`, in both implementations, with the tests of rule 7. Measured in 2D against a 24 × 24 supersampled mean, as a share of the unfiltered rms (3D is within a point of these):

| w | rms of the true mean | Unfiltered | Laplacian form | 4 taps (built) | 9 taps |
|---|---|---|---|---|---|
| ¼ | 89% | 13% | 1.2% | 0.3% | 0.0% |
| ½ | 65% | 43% | 15% | 3.7% | 0.3% |
| ¾ | 44% | 71% | 61% | 12% | 1.7% |
| 1 | 30% | 89% | 146% | 24% | 5.6% |

Beyond ¾ the taps stay at ¾ and the result fades linearly to zero at 1½; of the fades tried this has the lowest worst error, 17% of the unfiltered rms (at *w* = 1 to 1½, where the true mean still carries 30% to 17%).

Not built: periodic filtered forms, and a width per axis.

## Consequences

- Filtered forms are new functions (`filteredValue2d`, `filteredGradient2d`, …, `mp_filtered_gradient2d`), so no existing output changes. This is the addition ADR 0003 announced, not a change to it.
- An exact filtered octave costs about 2.25 times an unfiltered one in 2D and 3.4 times in 3D. A caller who cannot pay uses the clamp.
- The box is axis-aligned. A footprint that is long in one direction (a surface seen at a grazing angle) is passed as its larger or its smaller width, at the price of blur or of aliasing. The exact forms are separable, so a width per axis is a later addition that costs nothing more.
- A 3D noise used on a surface is filtered over a cube although the sample is a patch of surface. The mean over the cube is the conservative choice; filtering over the surface patch is left open.
- The filtered form of a non-linear function of noise is not that function of the filtered noise. Colour ramps, normals and shading are the subject of the material layer.

## Open for the maintainer

- Whether the mean over a box is the right reference, or a Gaussian, which has a better spectrum and no closed form for the lattice noises.
- Whether the cost of the exact tier is acceptable as the default of a filtered fractal.
- Whether simplex noise should have a filtered form at all in version 0, or only the calibrated clamp.
