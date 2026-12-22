# 05 · Sky: atmosphere, clouds, light

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). **State of this chapter (December 2026):** every row but one is confirmed against Crossref, the arXiv index, a second bibliographic index or the programme page of the course that published it; one row stays recalled. Three sources were read in full and say so on their rows: the 2020 atmosphere paper, the 2015 cloud talk and the 2023 phase-function talk. Eight more were read in the sections an implementer needs, and their rows say "read in part": the 2016 engine course notes, the Hošek-Wilkie paper, the 2017 evaluation of clear-sky models, the 2016 jittered-march note, the cloud talks of 2017, 2022 and 2023 (slide text and code; equations drawn as images did not survive extraction) and the documented source of the 2017 reimplementation of the 2008 tables. A summary on any other row comes from the abstract. The 2008 paper itself, Preetham et al. 1999 and Nishita et al. 1993 could not be fetched and were not read. Constants and table sizes below are copied from the sources that were read; anything derived here is marked *computed here*.

## Scope

The light that reaches an outdoor scene and the media it crosses: the colour of the sky, the sun and its attenuation, aerial perspective over distance, clouds, and the weather that moves them. The layer produces illumination and participating media, for a patch of ground and, unchanged, for a planet seen from space.

## Where the book left it

Ebert's volumetric gases and clouds: density from noise and turbulence, ray-marched offline. There is no atmosphere model; a sky is a colour ramp or a painted dome. Three papers that the book does not use were already published and are the baseline of everything below: single scattering through a spherical atmosphere from ground to space (Nishita et al. 1993), a fitted analytic daylight model (Preetham et al. 1999) and a night sky (Jensen et al. 2001).

## State of the art

### A · Atmosphere

**The integral.** Single scattering along a view ray, with transmittance $T(\mathbf{a},\mathbf{b}) = \exp\!\big(-\!\int_{\mathbf{a}}^{\mathbf{b}} \sigma_t\, ds\big)$, extinction $\sigma_t = \sigma_s + \sigma_a$ (m⁻¹), a phase function $p$ (sr⁻¹) and a sun of illuminance $E_{sun}$:

$$L(\mathbf{o}, \mathbf{d}) = \int_0^{t_{max}} T(\mathbf{o}, \mathbf{x}_t)\ \sigma_s(\mathbf{x}_t)\ p(\theta)\ \mathrm{Vis}(\mathbf{x}_t)\ T(\mathbf{x}_t, \text{sun})\ E_{sun}\ dt$$

$\mathrm{Vis}$ is 0 where the planet hides the sun. Three lines of work evaluate it: march it in the shader (O'Neil 2005), precompute it in tables (Bruneton and Neyret 2008; Hillaire 2020), or fit a closed formula to offline simulations of it (Preetham 1999; Hošek and Wilkie 2012; the Prague model 2021).

**The medium (Hillaire 2020, Table 1, after Bruneton 2017).** Three components over a sphere of ground radius $R_g = 6360$ km and top radius $R_t = 6460$ km, with a diffuse ground of albedo 0.3. Coefficients are RGB triples at sea level, in $10^{-6}\ \mathrm{m}^{-1}$; $h$ is altitude in km.

| Component | Scattering $\sigma_s$ | Absorption $\sigma_a$ | Density profile | Phase function |
|---|---|---|---|---|
| Rayleigh (air molecules) | 5.802, 13.558, 33.1 | 0 | $e^{-h/8}$ | $p_r = \dfrac{3\,(1+\cos^2\theta)}{16\pi}$ |
| Mie (aerosols) | 3.996 | 4.40 | $e^{-h/1.2}$ | Cornette-Shanks, $g = 0.8$; Henyey-Greenstein is also acceptable |
| Ozone | 0 | 0.650, 1.881, 0.085 | $\max(0,\ 1 - \lvert h - 25\rvert / 15)$ | none (absorbs only) |

$$p_{CS}(\theta, g) = \frac{3}{8\pi}\,\frac{(1-g^2)(1+\cos^2\theta)}{(2+g^2)(1+g^2-2g\cos\theta)^{3/2}}, \qquad p_{HG}(\theta, g) = \frac{1}{4\pi}\,\frac{1-g^2}{(1+g^2-2g\cos\theta)^{3/2}}$$

Ozone is what keeps the zenith blue when the sun is on the horizon; without it the sky turns too yellow (both Hillaire sources). The 2016 course notes derive a different triple, $(3.426, 8.298, 0.356) \times 0.06 \times 10^{-5}\ \mathrm{m}^{-1}$, and give ozone the Rayleigh height profile because a layer at its true altitude gave them wrong colours in RGB; the 2020 paper's tent profile supersedes that.

**Four small tables (Hillaire 2020, sections 5.2 to 5.5 and Table 2).** No table has more than three dimensions, and all but the first are rebuilt every frame, so the atmosphere can change with the weather.

| Table | Size on a desktop GPU | Size on a 2015 phone | March steps | Parameterisation |
|---|---|---|---|---|
| Transmittance to the top of the atmosphere | 256 × 64 | 256 × 64 | 40 | Altitude and view zenith, by the 2008 mapping below |
| Multiple scattering $\Psi_{ms}$ | 32 × 32 | 32 × 32 | 20, over 64 directions | $u = \tfrac12 + \tfrac12\cos\theta_s$ (sun zenith angle), $v = h/(R_t - R_g)$ clamped to $[0,1]$ |
| Sky view (distant sky around the camera) | 200 × 100 | 96 × 50 | 30 (8 on the phone) | Longitude and latitude $l \in [-\pi/2, \pi/2]$ about the local up, $v = \tfrac12 + \tfrac12\,\mathrm{sign}(l)\sqrt{\lvert l\rvert/(\pi/2)}$ to put texels at the horizon |
| Aerial perspective (in-scattering in RGB, mean transmittance in A) | 32 × 32 × 32 over 32 km of depth | 32 × 32 × 16 | 30 (8 on the phone) | The camera frustum |

Reported cost on a 2016 desktop GPU: 0.01, 0.07, 0.05 and 0.04 ms for the four tables and 0.31 ms in total at 1280 × 720; about 1 ms in total on the phone. A 16-bit float format is enough. The sun disk is composited afterwards, not stored in the sky-view table. From space the sky-view table wastes its texels, so the method switches to marching the view ray per pixel (0.5 ms in total), and it does the same when volumetric shadows are wanted (32 jittered samples per pixel with temporal reprojection, 1.0 ms). *Computed here:* at 8 bytes per texel the four tables hold 70,176 texels, about 0.56 MB.

**The multiple-scattering closed form (Hillaire 2020, equations 5 to 11).** Two assumptions: scattering of order two and above is isotropic ($p_u = 1/4\pi$), and every point near a sample receives the same second-order light. For a sample $\mathbf{x}_s$ and unit illuminance, integrate over the sphere of directions the second-order luminance $L_{2}$ and the fraction $f_{ms}$ of light scattered nearby that returns to $\mathbf{x}_s$:

$$L_{2} = \int_{\Omega_{4\pi}} L'(\mathbf{x}_s, -\omega)\, p_u\, d\omega, \qquad f_{ms} = \int_{\Omega_{4\pi}} L_f(\mathbf{x}_s, -\omega)\, p_u\, d\omega, \qquad L_f(\mathbf{x}, \mathbf{v}) = \int_0^{t_{max}} \sigma_s(\mathbf{x}_t)\, T(\mathbf{x}, \mathbf{x}_t)\, dt$$

where $L'$ is the single-scattering integral above evaluated with $p_u$, plus the sunlit ground seen through the atmosphere. The higher orders then form a geometric series:

$$\Psi_{ms} = L_{2}\,(1 + f_{ms} + f_{ms}^2 + \dots) = \frac{L_{2}}{1 - f_{ms}}, \qquad L_{scat} = \sigma_s \big(T\ \mathrm{Vis}\ T_{sun}\ p(\theta) + \Psi_{ms}\big)\, E_{sun}$$

$\Psi_{ms}$ has unit sr⁻¹, depends only on altitude and sun zenith angle, and is the 32 × 32 table. Terrain shadowing is ignored inside it. Measured against a path tracer the root-mean-square error on an Earth daytime sky is $(0.94, 1.74, 5.07)\times10^{-3}$ in RGB, below the 2008 tables run for five orders. The limits the paper states: the isotropy assumption costs accuracy as the Mie lobe sharpens (error 0.0058 at $g = 0$, 0.039 at $g = 0.8$, Mie only), and the hue drifts in atmospheres tens of times denser than Earth's.

**The 2008 tables.** Bruneton and Neyret precompute transmittance (2D), ground irradiance (2D) and in-scattered radiance (4D, in altitude $r$, view zenith cosine $\mu$, sun zenith cosine $\mu_s$ and view-sun cosine $\nu$), one pass per scattering order. The 2017 reimplementation uses 256 × 64, 64 × 16 and 32 × 128 × 32 × 8, the last packed into a 256 × 128 × 32 volume texture. *Computed here:* about one million texels, 8 MB at 16-bit RGBA. Rebuilding them takes 250 ms on the GPU of the 2020 comparison, which is why the 2016 engine spread the update over 19 frames. The transmittance mapping, which the 2020 method reuses: for a point at radius $r$ and a ray of zenith cosine $\mu$ that misses the ground,

$$H = \sqrt{R_t^2 - R_g^2},\quad \rho = \sqrt{r^2 - R_g^2},\quad d = -r\mu + \sqrt{r^2(\mu^2 - 1) + R_t^2},\quad x_\mu = \frac{d - (R_t - r)}{\rho + H - (R_t - r)},\quad x_r = \frac{\rho}{H}$$

and each $x \in [0,1]$ maps to a texture coordinate $\tfrac{1}{2n} + x\,(1 - \tfrac1n)$ for a table of $n$ texels, so that the ends of the range fall on texel centres and nothing is extrapolated. $d$ is the distance to the top boundary; $\rho$ and $H$ are the distances to the horizon from the point and from the top boundary.

**Integrating a step without losing energy (Hillaire 2015, restated 2016, equation 17).** Over a step of length $d$ with constant extinction $\sigma_t$ and in-scattered light $S$, the light that reaches the start of the step is

$$\int_0^d e^{-\sigma_t x}\, S\, dx = \frac{S - S\,e^{-\sigma_t d}}{\sigma_t},$$

accumulated as `L += T * (S - S * exp(-sigma_t * d)) / sigma_t; T *= exp(-sigma_t * d)` with $\sigma_t$ clamped away from zero. The plain product $S\,d$ needed 512 steps to converge on a dense cloud where this form needs 21. It applies to every march in this chapter.

**Fitted models.** A closed formula for radiance over the sky dome, fitted to path-traced skies; no tables to build, a ground observer only. Preetham et al. use the Perez formula $(1 + A e^{B/\cos\theta})(1 + C e^{D\gamma} + E\cos^2\gamma)$, with $\theta$ the view zenith angle and $\gamma$ the angle to the sun, and take $A$ to $E$ as linear functions of turbidity; valid for turbidity 2 to 6 (as restated by Hošek and Wilkie, whose paper was read). Hošek and Wilkie extend it to

$$F(\theta, \gamma) = \big(1 + A e^{B/(\cos\theta + 0.01)}\big)\big(C + D e^{E\gamma} + F\cos^2\gamma + G\,\chi(H, \gamma) + I\sqrt{\cos\theta}\big), \qquad \chi(g, \alpha) = \frac{1 + \cos^2\alpha}{(1 + g^2 - 2g\cos\alpha)^{3/2}}$$

and $L = F \cdot L_M$. For each of 11 wavelengths (320 to 720 nm in 40 nm steps) the nine parameters come from a 10 × 2 × 9 × 6 table (turbidity 1 to 10, ground albedo 0 and 1, parameter, six control points) and $L_M$ from a 10 × 2 × 6 table; the control points are those of a quintic Bézier curve in $x = (\eta / \tfrac{\pi}{2})^{1/3}$ for solar elevation $\eta$, interpolated linearly in turbidity and albedo. *Computed here:* 13,200 numbers for the spectral model. Solar elevations below the horizon are excluded by construction. The Prague model (2021) replaces the formula by a tensor decomposition of the reference images and adds what the formula family lacks: solar elevations down to −4.2°, observer altitudes from 0 to 15 km, downward views, in-scattering and transmittance over a finite distance, and polarisation. It ships as a data file and a reader, not as a formula.

**How accurate, and how many wavelengths (Bruneton 2017).** Eight models were run on one set of inputs against measured sky radiance and a reference solver from atmospheric science. In rising accuracy: Preetham, O'Neil, Hošek, Nishita 1993, Nishita 1996, Haber, then Bruneton and Elek together. Table 3 of that paper answers the RGB question: reconstructing the spectrum from 3 wavelengths gives almost the same error as computing 40 (11.4 against 11.3 mW m⁻² sr⁻¹ nm⁻¹ for the tabulated models). What loses accuracy is using the three radiance samples directly as RGB under a constant solar spectrum, as the original implementations of two of the models do; the samples have to be converted through the colour-matching functions with the real solar spectrum. A 2023 master's thesis takes four wavelengths with fitted weights and reports results close to a spectral path tracer at the cost of one four-component vector (abstract and method section read).

| Year | Work | Contribution | V |
|---|---|---|---|
| 1993 | Nishita, Sirai, Tadamura, Nakamae. Display of the Earth Taking into Account Atmospheric Scattering. SIGGRAPH | Single scattering through a spherical atmosphere, ground to space; the model the shader and table methods evaluate | ✓ |
| 1996 | Nishita, Dobashi, Nakamae. Display of Clouds Taking into Account Multiple Anisotropic Scattering and Sky Light. SIGGRAPH | Multiple scattering by exchange between voxels | ✓ |
| 1999 | Preetham, Shirley, Smits. A Practical Analytic Model for Daylight. SIGGRAPH | The Perez formula fitted to simulations, one turbidity parameter (not read; described from the 2012 paper) | ✓ |
| 2001 | Jensen, Durand, Dorsey, Stark, Shirley, Premože. A Physically-Based Night Sky Model. SIGGRAPH | Moon, stars, zodiacal light and airglow as light sources | ✓ |
| 2005 | O'Neil. Accurate Atmospheric Scattering. GPU Gems 2, chapter 16 (Addison-Wesley) | The 1993 equations in a shader, camera at any altitude (record confirmed; that it needs no lookup table is recalled) | ✓ |
| 2005 | Haber, Magnor, Seidel. Physically-Based Simulation of Twilight Phenomena. ACM TOG 24(4) | Refraction, ozone and multiple scattering for the sky after sunset | ✓ |
| 2008 | Bruneton, Neyret. Precomputed Atmospheric Scattering. CGF 27(4) (EGSR) | Multiple scattering in 4D tables, ground to space; the reference for a decade (paper not read; the mapping and sizes above are from the documented 2017 source, read in part) | ✓ |
| 2010 | Elek, Kmoch. Real-Time Spectral Scattering in Large-Scale Natural Participating Media. Spring Conference on Computer Graphics | The tables computed on 15 wavelengths and converted to RGB at the end | ✓ |
| 2012 | Hošek, Wilkie. An Analytic Model for Full Spectral Sky-Dome Radiance. ACM TOG 31(4) (SIGGRAPH) | The fitted formula above: sunsets, turbidity to 10, ground albedo, per-wavelength fit (preprint read in part: sections 2, 5 and 6) | ✓ |
| 2013 | Hošek, Wilkie. Adding a Solar-Radiance Function to the Hošek-Wilkie Skylight Model. IEEE CG&A 33(3) | The sun disk to go with the dome | ✓ |
| 2014 | Yusov. High Performance Outdoor Light Scattering Using Epipolar Sampling. GPU Pro 5 | A better table parameterisation and light shafts from terrain | ✓ |
| 2014 | Kider, Knowlton, Newlin, Li, Greenberg. A Framework for the Experimental Comparison of Solar and Skydome Illumination. ACM TOG 33(6) | Measured spectral sky radiance; the ground truth of the 2017 evaluation | ✓ |
| 2015 | Hillaire. Physically Based and Unified Volumetric Rendering in Frostbite. SIGGRAPH course, Advances in Real-Time Rendering in Games | The energy-conserving step above (the course programme lists the talk as "Towards Unified and Physically-Based Volumetric Lighting in Frostbite"; the title here is the one the author cites) | ✓ |
| 2016 | Hillaire. Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite. SIGGRAPH course, Physically Based Shading in Theory and Practice | The engine integration: ozone, a 32 × 32 × 16 aerial-perspective volume, table updates spread over frames (course notes read in part: sections 2, 3 and 5) | ✓ |
| 2017 | Bruneton. A Qualitative and Quantitative Evaluation of 8 Clear Sky Models. IEEE TVCG 23(12); arXiv 1612.04336 | Eight models against measurements; three wavelengths suffice if converted properly (read in part: introduction and section 14) | ✓ |
| 2018 | Guimera, Gutierrez, Jarabo. A Physically-Based Spatio-Temporal Sky Model. A Eurographics Association publication | Atmospheric composition by season and latitude from atmospheric-science data (title, first author and year confirmed in one index; the conference is not confirmed) | ✓ |
| 2019 | Bauer. Creating the Atmospheric World of *Red Dead Redemption 2*: A Complete and Integrated Solution. SIGGRAPH course, Advances in Real-Time Rendering in Games | Atmosphere, fog and clouds in one froxel and ray-march pipeline (not read) | ✓ |
| 2020 | Hillaire. A Scalable and Production Ready Sky and Atmosphere Rendering Technique. CGF 39(4) (EGSR) | The four tables and the closed form above; runs on a phone (read in full) | ✓ |
| 2021 | Costa, Bock, Emmart, Hansen, Ynnerman, Silva. Interactive Visualization of Atmospheric Effects for Celestial Bodies. IEEE TVCG 27(2) | Precomputed scattering for other planets inside a visualisation system | ✓ |
| 2021 | Wilkie, Vévoda, Bashford-Rogers, Hošek, Iser, Kolářová, Rittig, Křivánek. A Fitted Radiance and Attenuation Model for Realistic Atmospheres. ACM TOG 40(4) (SIGGRAPH) | The Prague model: post-sunset, altitude to 15 km, finite distances, polarisation (abstract and sections 1 to 4 read) | ✓ |
| 2022 | Vévoda, Bashford-Rogers, Kolářová, Wilkie. A Wide Spectral Range Sky Radiance Model. CGF 41(7) | The same model from the ultraviolet to the near infrared | ✓ |
| 2023 | García Liñán. Physically-Based Sky and Atmosphere Rendering in Real-Time. Master's thesis, University of Zaragoza | Four fitted wavelengths instead of RGB; a public shader implementation (title page, abstract and method read) | ✓ |

### B · Clouds

**Density.** A product of a coverage map, a height profile and tiled 3D noise, built with one operation, $\mathrm{remap}(v, a, b, c, d) = c + (v - a)(d - c)/(b - a)$: with $b = 1$, $c = 0$, $d = 1$ it erodes $v$ by a threshold $a$ and rescales what is left. The low-frequency shape is Perlin noise dilated by inverted Worley noise ("Perlin-Worley") and eroded by a Worley fBm, the coverage signal erodes that, and a high-frequency Worley fBm erodes the edges (Schneider and Vos 2015, 2017).

| | 2015 system | 2023 voxel system |
|---|---|---|
| Shape noise | 128³, 4 channels: Perlin-Worley and three Worley octaves | 128³, 4 channels, 4.2 MB: low and high frequency "curly-alligator" (wisps) and alligator (billows) |
| Detail noise | 32³, 3 channels of Worley; a 128² curl noise distorts it | The same texture, sampled at a mip level that grows with distance |
| Large-scale control | A 2D weather map: coverage, precipitation, cloud type; three height profiles blended by type | A 512 × 512 × 64 voxel grid of three fields (profile, detail type, density scale), block-compressed to 16.8 MB, at 8 m per voxel in the example shown |
| Empty-space skipping | Cheap samples of the shape noise alone at a large step until density is non-zero, then one step back and full samples | A signed distance field at the same resolution, block-compressed, range −256 to 4096 m |
| View samples | 64 (zenith) to 128 (horizon) | Step $= \max(\mathrm{sdf},\ \max(1,\ 0.08\sqrt{t})) +$ jitter, with $t$ the distance from the camera in metres |
| Light samples | 6 in a cone toward the sun, the last far away | Summed density toward the sun stored in a 256 × 256 × 32 grid, refreshed every 8 frames at 0.1 to 0.2 ms |
| Reported cost | 20 ms unoptimised; about 2 ms on a 2013 console with reprojection | 10 ms, then 6.1 ms with the light grid, then 2.2 ms with the distance field, at 960 × 540 |

The cloud layer of the 2015 system is a spherical shell from 1500 to 4000 m; higher cloud types are scrolling 2D textures. The 2022 system between the two adds clouds that the camera can enter, bounded by a bottom and a top height map (an "envelope"), marched with a step of $3 + 60\,t/16384$ metres at distance $t$, at 60 to 90 view samples and 6 light samples per pixel at 960 × 540 on the older console and 96 to 180 and 10 at 1920 × 1080 on the newer.

**Lighting.** Beer-Lambert extinction toward the sun times a phase function, plus terms that stand in for multiple scattering. The forms that were read:

- *Two-lobe phase.* Either a blend, $p = \mathrm{lerp}\big(p_{HG}(\theta, g_0),\ p_{HG}(\theta, g_1),\ w\big)$ (Hillaire 2016), which keeps back-scatter so that clouds seen with the sun behind the camera keep their detail, or a maximum, $\max\big(p_{HG}(\theta, 0.6),\ s\,p_{HG}(\theta, 0.99 - \text{spread})\big)$ (Schneider and Vos 2017), which adds a silver lining at sunset. The 2017 slides print the function with `/ 4.0 * PI`, which multiplies by $\pi$ instead of dividing by $4\pi$; take the formula from section A.
- *Attenuation with a floor.* $\max\big(e^{-\tau},\ 0.7\,e^{-0.25\tau}\big)$ for optical depth $\tau$ toward the sun (2017), so that deep cloud is not black.
- *Octaves of scattering* (Wrenninge et al. 2013, as used by Hillaire 2016): $L = \sum_{n=0}^{N-1} L_{scat}$ evaluated with $\sigma_s' = a^n\sigma_s$, $\sigma_t' = b^n\sigma_t$ and phase $p(\theta\,c^n)$; it conserves energy only if $a \le b$. $N = 2$ in the shipped configuration.
- *In-scattering probability* (the "powder" term of 2015, restated in 2017 as $0.05 + \rho^{\,\mathrm{remap}(h, 0.3, 0.85, 0.5, 2)}$ for local density $\rho$ and height fraction $h$): darkens thin edges that face the light. The 2015 formula is drawn as an image in the slides and was not recovered.
- *A fitted Mie phase function* (Jendersie and d'Eon 2023): a blend of Henyey-Greenstein and Draine's function, $p = (1 - w_D)\,p_{HG}(\theta, g_{HG}) + w_D\,p_D(\theta, g_D, \alpha)$, with

$$p_D(\theta, g, \alpha) = \frac{1}{4\pi}\,\frac{1 - g^2}{(1 + g^2 - 2g\cos\theta)^{3/2}}\,\frac{1 + \alpha\cos^2\theta}{1 + \alpha(1 + 2g^2)/3}$$

and, for a droplet diameter $d$ in micrometres with $5 < d < 50$: $g_{HG} = e^{-0.0990567/(d - 1.67154)}$, $g_D = e^{-2.20679/(d + 3.91029) - 0.428934}$, $\alpha = e^{3.62489 - 8.29288/(d + 5.52825)}$, $w_D = e^{-0.599085/(d - 0.641583) - 0.665888}$. It matches the forward half of the tabulated Mie function (95% of the scattered energy) and has no fogbow or glory. $p_D$ reduces to Henyey-Greenstein at $\alpha = 0$, to Cornette-Shanks at $\alpha = 1$ and to Rayleigh at $g = 0$, $\alpha = 1$.

**Paying for it.** Two routes to a few milliseconds were read. Reprojection: render one pixel of every 4 × 4 block per frame into a quarter-resolution buffer and reproject the rest from the previous frame (2015; ten times faster). The 2017 talk gives the ladder: 22 ms with reprojection alone, 8.1 ms with adaptive steps and mip levels, 3.34 ms when light samples are taken only inside cloud, 1.81 and 1.2 ms after culling against scene depth. Jitter: cut the march from 128 steps to 8, offset each ray by a random fraction of a step, integrate each step analytically and let temporal antialiasing remove the noise (Toft et al. 2016: 128.0 ms to 2.3 ms at half resolution). The engine of 2016 uses 16 samples per pass at half resolution with temporal integration, 0.91 ms at 1280 × 720 on a 2013 console.

**Learned multiple scattering.** Radiance-predicting networks replace the inner light march: a network fed a stencil of densities around a sample predicts the multiply-scattered radiance (2017, offline), a lighter one fed transmittance fields does it in real time (2023), and three 2026 papers push that to a few milliseconds per frame. None was read, and none reports a browser.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2008 | Bouthors, Neyret, Max, Bruneton, Crassin. Interactive Multiple Anisotropic Scattering in Clouds. I3D | Multiple scattering from precomputed light transport | ✓ |
| 2013 | Wrenninge, Kulla, Lundqvist. Oz: The Great and Volumetric. SIGGRAPH talk | The octave approximation of multiple scattering (read only as restated in the 2016 course notes) | ✓ |
| 2015 | Goswami, Neyret. Real-Time Landscape-Size Convective Clouds Simulation. I3D | A Lagrangian model of cumulus growth at landscape scale | ✓ |
| 2015 | Schneider, Vos. The Real-Time Volumetric Cloudscapes of *Horizon Zero Dawn*. SIGGRAPH course, Advances in Real-Time Rendering in Games | The noise-modelled, ray-marched cloud system every engine now has (slides and notes read in full) | ✓ |
| 2016 | Schneider. Real-Time Volumetric Cloudscapes. GPU Pro 7 | The written form of the 2015 talk (not read) | ✓ |
| 2016 | Högfeldt. Convincing Cloud Rendering: An Implementation of Real-Time Dynamic Volumetric Clouds in Frostbite. Master's thesis, Chalmers University of Technology | The implementation behind the 2016 course notes (title page seen; not read) | ✓ |
| 2016 | Toft, Bowles, Zimmermann. Optimisations for Real-Time Volumetric Cloudscapes. arXiv 1609.05344 | Eight jittered steps, analytic integration and temporal antialiasing instead of reprojection (read in part: abstract, method, results table) | ✓ |
| 2017 | Schneider, Vos. Nubis: Authoring Real-Time Volumetric Cloudscapes with the Decima Engine. SIGGRAPH course, Advances in Real-Time Rendering in Games | The remap formulation, the lighting terms above, the optimisation ladder (slides read in part) | ✓ |
| 2017 | Fong, Wrenninge, Kulla, Habel. Production Volume Rendering. SIGGRAPH course | The offline reference for volume integration and tracking | ✓ |
| 2017 | Kutz, Habel, Li, Novák. Spectral and Decomposition Tracking for Rendering Heterogeneous Volumes. ACM TOG 36(4) | Unbiased free-path sampling for chromatic media | ✓ |
| 2017 | Kallweit, Müller, McWilliams, Gross, Novák. Deep Scattering: Rendering Atmospheric Clouds with Radiance-Predicting Neural Networks. ACM TOG 36(6) | Multiple scattering in clouds predicted by a network | ✓ |
| 2018 | Novák, Georgiev, Hanika, Jarosz. Monte Carlo Methods for Volumetric Light Transport Simulation. CGF 37(2) | The survey of the path-traced reference | ✓ |
| 2018 | Webanck, Cortial, Guérin, Galin. Procedural Cloudscapes. CGF 37(2) | Cloud cover from primitives over a terrain, animated by optimal transport between key frames | ✓ |
| 2020 | Goswami. A Survey of Modeling, Rendering and Animation of Clouds in Computer Graphics. The Visual Computer 37(7) | The survey | ✓ |
| 2022 | Schneider. Nubis, Evolved: Real-Time Volumetric Clouds for Skies, Environments, and VFX. SIGGRAPH course, Advances in Real-Time Rendering in Games | Clouds the camera can enter, bounded by height maps (slides read in part) | ✓ |
| 2023 | Schneider. Nubis³: Methods (and madness) to model and render immersive real-time voxel-based clouds. SIGGRAPH course, Advances in Real-Time Rendering in Games | Voxel clouds one can fly through: fields, distance field, light grid (slides read in part) | ✓ |
| 2023 | Jendersie, d'Eon. An Approximate Mie Scattering Function for Fog and Cloud Rendering. SIGGRAPH talk | The fitted phase function above (read in full) | ✓ |
| 2023 | Hu, Yu, Liu, Yan, Wu, Jin. Deep Real-time Volumetric Rendering Using Multi-feature Fusion. SIGGRAPH | A light network on transmittance fields; real-time multiple scattering | ✓ |
| 2023 | Mirbauer, Rittig, Iser, Křivánek, Šikudová. SkyGAN: Realistic Cloud Imagery for Image-based Lighting. CGF 43(1) | A generative model of cloudy sky domes over a fitted clear sky | ✓ |
| 2026 | Olajos, Doggett, Goswami. Environmental Volumetric Neural Shading of Clouds for Real-Time Rendering. PACMCGIT 9(4) | Neural shading of cloud meshes under sky light, no ray march, 3.7 ms a frame | ✓ |
| 2026 | Liang, Yuan, Gai, Wang, Li. Multi-feature Radiance Baking Neural Networks for Instant Volumetric Rendering. SIGGRAPH | In-scattering as a diagonal operator on spherical harmonics, a few milliseconds a frame | ✓ |
| 2026 | Condor, Hermann, Yurtsever, Didyk. Gabor Fields: Orientation-Selective Level-of-Detail for Volume Rendering. ACM TOG 45(4); arXiv 2602.05081 | Volumes as mixtures of Gabor kernels with level of detail by pruning; procedural clouds as an application | ✓ |
| 2026 | Real-Time Volumetric Light Transport Inference without a Path. arXiv 2611.12103 | Pixel radiance of clouds inferred from primary-ray features (preprint; a second index gives the first author as Leonard, not confirmed) | ✓ |

### C · Weather and time (thin)

What changes the sky over minutes and hours: cloud cover advected by a wind field, precipitation, fog, the day and night cycle, the night sky. The real-time systems of section B treat these as authored inputs: a coverage, type and precipitation map scrolled by a wind direction, driven by a simulation that the talks do not describe. Since 2018 a research line simulates them at interactive rates: a layered model of terrain and atmosphere with convection and land-air transfer of heat and moisture (2020), first-principle buoyancy and pressure on a grid for domains of about 20 km by 20 km (2020), and heat transfer with water continuity for precipitation (2021). A 2024 remote-sensing paper builds a deterministic global fractal cloud field masked by forecast wind and humidity, which is the closest published thing to cloud cover as a pure function of position and time. The physically based sources are in atmospheric science, and at planetary scale they join the climate question of [planet](08-planet.md). The stars of the night sky are [cosmos](09-cosmos.md) seen from the ground.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2017 | Garcia-Dorado, Aliaga, Bhalachandran, Schmid, Niyogi. Fast Weather Simulation for Inverse Procedural Design of 3D Urban Models. ACM TOG 36(2) | A weather model fast enough to sit inside a procedural design loop | ✓ |
| 2020 | Vimont, Gain, Lastic, Cordonnier, Abiodun, Cani. Interactive Meso-scale Simulation of Skyscapes. CGF 39(2) | Layered terrain and atmosphere; simulation cells classified into cloud forms and upsampled for rendering | ✓ |
| 2020 | Hädrich, Makowski, Pałubicki, Banuti, Pirk, Michels. Stormscapes: Simulating Cloud Dynamics in the Now. ACM TOG 39(6) | Cloud types and supercells from first principles at interactive rates | ✓ |
| 2021 | Herrera, Hädrich, Pałubicki, Banuti, Pirk, Michels. Weatherscapes: Nowcasting Heat Transfer and Water Continuity. ACM TOG 40(6) | Microphysics: rain, snow, and the phenomena that depend on them | ✓ |
| 2024 | Schinder, Young, Steward, Dexter, Kondrath, Hinton. Deterministic Global 3D Fractal Cloud Model for Synthetic Scene Generation. Remote Sensing 16(9) | A deterministic fractal cloud field over the globe, shaped by forecast data | ✓ |
| 2024 | Herrera et al. Cyclogenesis: Simulating Hurricanes and Tornadoes. ACM TOG | Rotating storms (the record was not found in the index within the time limit) | ○ |

## In the library

Nothing is built. The plan ([roadmap, M2](../roadmap.md#m2--landscape)):

- **Atmosphere:** transmittance and multiple-scattering tables as compute passes, a sky-view table per frame, aerial perspective as a small volume. Units are physical (wavelength-dependent scattering coefficients per metre, radiance), and the planet radius and atmosphere height are parameters from the start, so that the same code serves the ground and orbit.
- **Clouds:** density from tiling 3D noise of [layer 1](01-signal.md) (which is why periodic noise is an M0 item), shaped by a coverage field and a height profile, ray-marched with temporal reprojection.
- **Weather:** a coverage and wind field as inputs. No model.

What the reading adds to that plan, as proposals and not as decisions:

- The four tables of the 2020 method at their published sizes are the starting configuration; they fit in well under 1 MB and each is one compute pass.
- A reference to test against exists and is public: the 2008 tables as reimplemented in 2017, and the path-traced figures of the 2020 paper. The roadmap's "matches the reference model at fixed sun angles" can be stated as a root-mean-square error per channel, as that paper does.
- Three wavelengths are kept, converted to RGB through the colour-matching functions and a real solar spectrum; the coefficients of the table in section A are already RGB triples and need a decision on which convention they follow.
- The energy-conserving step is used in every march, atmosphere and clouds alike.
- The cloud noise of the sources is Worley-based and tiles at 128³ and 32³; the library's periodic cellular and gradient noise can bake both.
- The phase function of clouds is the fitted Mie blend, with the two-lobe Henyey-Greenstein blend as the cheap tier.

## Open problems

- **What followed the 2020 atmosphere model.** Nothing found replaces it for a real-time renderer: the work since is fitted models with more features (2021, 2022), spectral sampling (2023) and other planets (2021). Its stated limits are the open items: strongly anisotropic aerosols, atmospheres that vary in space, and spectral rendering. Two primary sources still need reading: the 2008 paper itself and the 2019 integrated atmosphere-and-cloud course.
- **Clouds one can fly through, at a browser's budget.** The 2023 voxel system is now read: its numbers are 2 to 4 ms at 960 × 540 on a current console with about 25 MB of cloud data, three compressed volume textures and a distance field. None of the sources reports a browser or an integrated GPU. Whether the block-compressed volume formats it relies on are available in WebGPU on the target devices, and what an uncompressed fallback costs, has to be measured here.
- **Reprojection or jitter.** The two ways to pay for the march (one pixel in sixteen per frame, or eight jittered steps under temporal antialiasing) both assume a temporal filter that the library does not have. Which one a library can offer without owning the application's frame history is undecided.
- **Multiple scattering in clouds.** The shipped approximations are fitted by eye (a floor on attenuation, octaves, a probability term). The fitted Mie function fixes the phase; nothing cheap fixes the transport. The learned methods of 2023 to 2026 are unread, and their cost in a browser is unknown.
- **Weather as a generator**, not a parameter: a cheap, deterministic, random-access model of cloud cover over a region. The simulations of 2020 and 2021 are stateful and so not random-access; the 2024 fractal model is deterministic but takes forecast data as input. Still open.
- **Spectral against RGB rendering.** Partly answered: three wavelengths are enough for a clear sky if they are converted properly (2017). Not answered for ozone at twilight, where the 2016 engine reports wrong colours in RGB, nor for sun elevations below the horizon, which the fitted formula of 2012 excludes and the 2021 model covers only to −4.2°.
- **The night sky and the moon** as light sources: one 2001 paper, not read, and nothing later found.
- **Light from the sky into the other layers**: the irradiance that [life and placement](06-life-and-placement.md) uses to decide what grows where. The 2008 method has a ground-irradiance table (64 × 16); the 2020 method has none, and what replaces it here is undecided.
