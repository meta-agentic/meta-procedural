# 05 · Sky: atmosphere, clouds, light

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). **Every row in this chapter is recalled.** It needs a verified pass before a design depends on it.

## Scope

The light that reaches an outdoor scene and the media it crosses: the colour of the sky, the sun and its attenuation, aerial perspective over distance, clouds, and the weather that moves them. The layer produces illumination and participating media, for a patch of ground and, unchanged, for a planet seen from space.

## Where the book left it

Ebert's volumetric gases and clouds: density from noise and turbulence, ray-marched offline. There is no atmosphere model; a sky is a colour ramp or a painted dome.

## State of the art

### A · Atmosphere

Single scattering along a view ray, with transmittance $T(\mathbf{a},\mathbf{b}) = \exp\!\big(-\!\int_{\mathbf{a}}^{\mathbf{b}} \sigma_t\, ds\big)$ and Rayleigh and Mie phase functions:

$$L(\mathbf{o}, \mathbf{d}) = \int_0^{t_{max}} T(\mathbf{o}, \mathbf{x}_t)\ \sigma_s(\mathbf{x}_t)\ p(\theta)\ T(\mathbf{x}_t, \text{sun})\ E_{sun}\ dt$$

Precomputation tabulates $T$ and the in-scattered radiance in altitude and angles. Hillaire's 2020 model replaces the high-order terms by a closed form: if a fraction $f_{ms}$ of scattered light scatters again, the series sums to $L_{2}\,/(1 - f_{ms})$, stored in a small 2D table, which removes the expensive 4D tables and allows the atmosphere to change per frame.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2005 | O'Neil. Accurate Atmospheric Scattering. GPU Gems 2 | Scattering in a shader with no tables | ○ |
| 2008 | Bruneton, Neyret. Precomputed Atmospheric Scattering. CGF (EGSR) | Multiple scattering in 4D tables, ground to space; the reference for a decade | ○ |
| 2016 | Hillaire. Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite. SIGGRAPH course | The engine integration | ○ |
| 2020 | Hillaire. A Scalable and Production Ready Sky and Atmosphere Rendering Technique. CGF (EGSR) | The multiple-scattering closed form above; runs on mobile | ○ |

### B · Clouds

Density is a product of a coverage map, a height profile and tiled 3D noise (low-frequency Perlin-Worley shape eroded by high-frequency Worley detail), ray-marched with Beer-Lambert extinction and a two-lobe Henyey-Greenstein phase function, then reprojected across frames to amortise the cost.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2008 | Bouthors, Neyret, Max, Bruneton, Crassin. Interactive Multiple Anisotropic Scattering in Clouds. I3D | Multiple scattering from precomputed light transport | ○ |
| 2015 | Schneider, Vos. The Real-Time Volumetric Cloudscapes of *Horizon Zero Dawn*. SIGGRAPH course | The noise-modelled, ray-marched cloud system every engine now has | ○ |
| 2017, 2022, 2023 | Schneider. Nubis: Authoring Real-Time Volumetric Cloudscapes with the Decima Engine (2017); Nubis, Evolved (2022); Nubis Cubed (2023). SIGGRAPH courses | Authoring, then voxel clouds one can fly through | ○ |

### C · Weather and time (thin)

What changes the sky over minutes and hours: cloud cover advected by a wind field, precipitation, fog, the day and night cycle, the night sky. The real-time literature treats these as authored parameters of sections A and B, not as a model. The physically based sources are in atmospheric science, and at planetary scale they join the climate question of [planet](08-planet.md). The stars of the night sky are [cosmos](09-cosmos.md) seen from the ground.

## In the library

Nothing is built. The plan ([roadmap, M2](../roadmap.md#m2--landscape)):

- **Atmosphere:** transmittance and multiple-scattering tables as compute passes, a sky-view table per frame, aerial perspective as a small volume. Units are physical (wavelength-dependent scattering coefficients per metre, radiance), and the planet radius and atmosphere height are parameters from the start, so that the same code serves the ground and orbit.
- **Clouds:** density from tiling 3D noise of [layer 1](01-signal.md) (which is why periodic noise is an M0 item), shaped by a coverage field and a height profile, ray-marched with temporal reprojection.
- **Weather:** a coverage and wind field as inputs. No model.

## Open problems

- **A verified literature pass**, including what followed the 2020 atmosphere model.
- **Clouds one can fly through**, at a browser's budget. The voxel-based systems (2023) are the reference to read.
- **Weather as a generator**, not a parameter: a cheap, deterministic, random-access model of cloud cover over a region.
- **Spectral against RGB rendering** of the atmosphere, and what error three wavelengths introduce at sunset.
- **Light from the sky into the other layers**: the irradiance that [life and placement](06-life-and-placement.md) uses to decide what grows where.
