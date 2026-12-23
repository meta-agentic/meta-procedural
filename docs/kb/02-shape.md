# 02 · Shape: distance fields and implicit surfaces

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking). State of this chapter after the pass of December 2026: every record in the table of section D was checked against a bibliographic index, the publisher's page or the author's own site, and all but one are confirmed; the launch date of Shadertoy rests on secondary sources and stays `○`. Four sources were read in full and six in part, and each says so on its row; every other summary comes from an abstract, or from the title alone where the row says "record only". Segment tracing, the one paper this chapter most needed and could not open, is confirmed as a record only.

## Scope

Geometry as a function instead of a mesh: a scalar field whose zero level set is the surface, or whose value is a density. It is the representation in which the fields of [layer 1](01-signal.md) become form, and it is the one a fragment shader can render directly.

## Where the book left it

Perlin's hypertexture and Ebert's volumetric gases: a density function modulated by noise and ray-marched offline with fixed steps. Hart's sphere tracing (1996) existed and was not yet a real-time method. Musgrave's terrain is a height field, which is an implicit surface with one coordinate solved for.

## State of the art

### A · Signed distance fields and sphere tracing

A signed distance function satisfies $|\nabla f| = 1$ almost everywhere, so $|f(\mathbf{p})|$ is the radius of an empty ball around $\mathbf{p}$: the *unbounding sphere*. **Sphere tracing** marches a ray $\mathbf{p}(t) = \mathbf{o} + t\,\mathbf{d}$ by

$$t_{k+1} = t_k + \frac{f(\mathbf{p}(t_k))}{\lambda}$$

where $\lambda$ is a Lipschitz bound of $f$ ($\lambda = 1$ for a true distance). The march never needs the exact distance. It needs a **distance bound**: a function with the sign of the distance and $|f(\mathbf{p})| \le d(\mathbf{p}, \{f = 0\})$. Hart's first theorem supplies one for any Lipschitz function: if $\lambda \ge \mathrm{Lip} f$ then $f/\lambda$ is a signed distance bound of its own zero set. Two rules carry $\lambda$ through an expression: the constant of a sum is at most the sum of the constants, and the constant of a composition is at most their product. So a shape owes its caller two things, a Lipschitz bound and the guarantee that its zero set is the intended surface, and every operator must be judged by what it does to both.

**What a loose bound costs.** Along the ray write $F(t) = f(\mathbf{p}(t))$ and let $r$ be the first root. The error of the march obeys $e_{k+1} \approx \big(1 + F'(r)/\lambda\big)\, e_k$: convergence is linear, it is quadratic only when the ray meets an exact distance head-on ($F'(r) = -\lambda$), and it stalls on a grazing ray ($F'(r) \to 0$). Hart measured the plain consequence on a sphere: half the distance, twice the steps. Bálint, Valasek and Gergó (2023) give the cost a name. A *signed distance function estimate* has a precision $q \in (0, 1]$ with

$$q\; d(\mathbf{p}, \{f = 0\}) \;\le\; |f(\mathbf{p})| \;\le\; d(\mathbf{p}, \{f = 0\}),$$

and $1/q$ is the largest slowdown of the march. A bound with no such $q$ is still safe and may never arrive: a lower bound alone does not make sphere tracing converge.

**Stopping in a cone, not at a constant.** A pixel's footprint grows with distance, so the threshold must too. With $\alpha$ the radius of a pixel at unit distance, stop when $f(\mathbf{p}(t)) < \alpha\, t$; when the iteration budget runs out, return the sample with the smallest $f/t$ seen, not the last one (Keinert et al. 2014). The same test can be folded into the function: $G(t) = \big(f(\mathbf{p}(t)) - \alpha t\big)/(1 + \alpha)$ is a distance bound along the ray whose root is the point where the pixel cone touches the surface (Bálint and Valasek 2018). After the march, the fixed-point iteration $t \leftarrow t + f(\mathbf{p}(t)) - \mathrm{err}(t)$, with $\mathrm{err}(t)$ the permitted screen-space error ($\alpha t$ here), three times, removes the step-shaped discontinuity of $t$ across the image, which is what shows when a procedural texture is evaluated at the hit point (Keinert et al. 2014).

#### Marching faster with the same bound

The first three methods below take steps longer than the bound allows and check them afterwards. The check is the same: a step of length $z$ from a point of radius $r$ to a point of radius $R$ is accepted when the two unbounding spheres overlap, $z \le r + |R|$, because the segment between the centres then lies inside their union. A rejected step is replaced by the plain step $z = r$. They are correct for any distance bound, exact or not.

- **Over-relaxation** (Keinert et al. 2014). Step $z = \omega\, r$ with $\omega \in [1, 2)$. In the published listing the first failure walks back to the plain step and sets $\omega = 1$ for the rest of the ray. Their scenes ran best at $\omega \approx 1.2$, for 14 to 18% less ray-casting time; they note that a good $\omega$ is hard to find and depends on the scene.
- **Planar extrapolation** (Bálint and Valasek 2018, "enhanced sphere tracing" in the later literature). The last two radii $r_{i-1}, r_i$, a step $d_i$ apart, give the slope $m = (r_i - r_{i-1})/d_i$ of the distance along the ray. If the surface were a plane, the next sphere tangent to the current one would be reached by the step $z = 2 r_i/(1 - m)$; they take $z = r_i + \omega\, r_i\,\frac{1 + m}{1 - m}$ with $\omega \le 1$ (0.88 in the 2023 comparison). Their measurement, on three scenes, by the product of error and render time: up to 1.5 times better than over-relaxation.
- **Automatic relaxation** (Bán and Valasek 2023). Keep a running slope instead of a constant: start at $m = -1$; after each accepted step set $M = (R - r)/z$ and $m \leftarrow (1 - \beta)\, m + \beta M$; after a rejected step reset $m = -1$; always step $z = 2r/(1 - m)$. At $m = -1$ this is the plain step, and a ray parallel to a wall ($m = 0$) doubles it. One parameter, $\beta \approx 0.3$, far less sensitive than $\omega$; on their two scenes, with a cap of 1000 steps, 6 to 19% less frame time than planar extrapolation at $\omega = 0.88$ and never more than over-relaxation at its better $\omega$; at a cap of 32 steps the margin over planar extrapolation shrinks to 2 to 6%.
- **Convexity** (Hart 1996, theorem 4). For a convex shape with an exact distance and gradient, the step $f/(-\mathbf{d}\cdot\nabla f)$ reaches the tangent plane of the closest point and cannot cross the surface; if $\mathbf{d}\cdot\nabla f \ge 0$ the ray never meets the shape. This is what stops a ray parallel to a ground plane from marching forever.

A different family replaces the global $\lambda$ by a local one. Segment tracing (2020) bounds the Lipschitz constant over the next segment of the ray, from bounds stated per primitive and per operator. Generalized Lipschitz tracing (2024) precomputes a field of local, directional bounds from function values alone. Range analysis (2022) does without a Lipschitz constant: try a step $\sigma$, accept it and grow it ($\sigma \leftarrow 1.5\,\sigma$) if affine arithmetic proves the function has no zero on the segment, otherwise halve it; the result is certified for any function the arithmetic can evaluate. Interval arithmetic over a hierarchy of regions (2020) and Lipschitz pruning (2025) use a bound over a region to drop the parts of the expression that cannot matter there, which attacks the cost of one evaluation and not the number of evaluations.

#### Operators and what they do to the bound

A 1-Lipschitz function that vanishes on a surface never overestimates the distance to it. That is the test to apply to each operator: does it keep the Lipschitz bound, and is its zero set the surface that was meant. Whether the result is still an *exact* distance is a separate question, and it decides how fast the march is and whether shadows and occlusion computed from the field are right.

| Operator | Form | Lipschitz bound | Exact distance? |
|---|---|---|---|
| Rigid motion | $f(\mathbf{R}^{-1}(\mathbf{p} - \mathbf{c}))$ | kept | yes |
| Uniform scale by $s$ | $s\, f(\mathbf{p}/s)$ | kept | yes |
| Linear map $\mathbf{M}$ | $f(\mathbf{M}^{-1}\mathbf{p})$ | times $\lVert \mathbf{M}^{-1} \rVert_2$ | no: a bound after dividing |
| Complement | $-f$ | kept | yes |
| Union | $\min(f, g)$ | kept | outside both shapes; wrong inside an overlap |
| Intersection, difference | $\max(f, g)$, $\max(f, -g)$ | kept | no: a bound (Hart, theorem 3), loose outside near the seam |
| Offset (rounding) | $f - c$ | kept | only where $f/c \ge 1$ |
| Shell (onion) | $\lvert f \rvert - c$ | kept | as the offset |
| Elongation along one axis, revolution, extrusion | of an exact distance | kept | yes (Quilez) |
| Mirror | $f(\lvert x \rvert, y, z)$ | kept | only if the shape does not cross the plane |
| Repetition | $f(\mathbf{p} - s\,\mathrm{round}(\mathbf{p}/s))$ | **lost** unless every cell is symmetric about its walls | only then |
| Smooth minimum, difference kernels | below | kept | no: a bound of the blended shape |
| Smooth minimum, circular geometric | $\max(k, \min(a, b)) - \lVert \max(k - (a, b), 0) \rVert$ | **exceeded** on the convex side | no, and not a bound |
| Displacement | $f + a\, n(k\mathbf{p})$ | plus $a\,k\,\mathrm{Lip}\,n$ | no |
| Warp | $f(\mathbf{p} + \mathbf{w}(\mathbf{p}))$ | section B | no |
| Twist | rotation by an angle linear in height | unbounded: grows with distance from the axis | no |

Three rows deserve their evidence. The offset: for an exact $f$, $f - c$ is the exact distance to the offset surface only on $\{f \ge c\}$ for an inflation ($c > 0$) and on $\{f \le c\}$ for a deflation ($c < 0$); on the other side the error can be arbitrarily large (Bálint, Valasek and Gergó 2019). It remains 1-Lipschitz there, so it is still a bound. Intersection and difference: within the result the precision is that of the less precise operand, $\min(q_f, q_g)$; outside, near the seam, it drops in proportion to how tangentially the two surfaces meet, and for two unbounded shapes it can be zero, so the march may crawl (Bálint, Valasek and Gergó 2023). Repetition: the fold $\mathbf{p} \mapsto \mathbf{p} - s\,\mathrm{round}(\mathbf{p}/s)$ is discontinuous, so a cell whose content differs from its neighbour's (by size, rotation or jitter) returns a distance that ignores the neighbour and overestimates; the repair is to evaluate the neighbouring cells as well and take the minimum (Quilez).

**Smooth minimum.** Quilez's family is $\mathrm{smin}(a, b) = b - \kappa\, g\big((b - a)/\kappa\big)$ with a kernel $g$ that relaxes $\max(x, 0)$. Kernels with $g(x) = 0$ for $x \le -1$ and $g(x) = x$ for $x \ge 1$, joined smoothly ($g(-1) = g'(-1) = 0$, $g(1) = g'(1) = 1$), leave both shapes untouched wherever $|a - b| \ge \kappa$:

| Kernel | $g(x)$ on $[-1, 1]$ | $g(0)$ |
|---|---|---|
| Quadratic | $(x + 1)^2/4$ | $1/4$ |
| Cubic | $\big(1 + 3x(x + 1) - \lvert x \rvert^3\big)/6$ | $1/6$ |
| Quartic | $(x + 1)^2\,\big(3 - x(x - 2)\big)/16$ | $3/16$ |
| Circular | $1 + \tfrac12\big(x - \sqrt{2 - x^2}\big)$ | $1 - \sqrt{1/2}$ |

The root kernel $\big(x + \sqrt{x^2 + 1}\big)/2$ and the sigmoid and exponential forms never reach $0$ or $x$, so they deform both shapes everywhere. The surface is pushed out by at most $\kappa\, g(0)$, reached where $a = b$; choosing $\kappa = k/g(0)$ makes $k$ that thickness in distance units and therefore the amount by which a bounding volume must grow. In this notation the quadratic kernel is the familiar

$$\mathrm{smin}(a, b; k) = \min(a, b) - \frac{k}{4}\, h^2, \qquad h = \frac{\max(k - |a - b|,\, 0)}{k}$$

where $k$ is the blend width $\kappa$, and the thickening is $k/4$; the normalised form replaces $k$ by $4k$. The bound follows from the gradient,

$$\nabla\,\mathrm{smin} = g'\,\nabla a + (1 - g')\,\nabla b, \qquad \lVert \nabla\,\mathrm{smin} \rVert^2 = 1 - 2\, g'(1 - g')\,\big(1 - \nabla a \cdot \nabla b\big) \ \text{ for exact } a, b,$$

a convex combination since $0 \le g' \le 1$: the Lipschitz bound of the result is the larger of the two inputs', the result never overestimates the distance to the blended surface, and it underestimates wherever the two gradients disagree. That region is not local: the band $|a - b| < \kappa$ follows the bisector of the two shapes to infinity, so a blend slows the march far from the blend. Quilez's listing returns a blend factor beside the value, for mixing the two materials. The circular kernel gives an exactly circular fillet between perpendicular faces and stays a bound; the *circular geometric* form that builds the same fillet directly is local but overestimates on the convex side, and a tracer that trusts it shows holes.

**Light from the same march.** Normals come from $\nabla f$ by central differences or analytically through the operators as above. A shadow ray marched from the surface towards the light with $h_i = f(\mathbf{p}(t_i))$ gives a penumbra for nothing, $s = \min_i \mathrm{clamp}(k\, h_i/t_i,\, 0,\, 1)$, with $1/k$ acting as the angular size of the light (Quilez). Marching misses the closest approach between samples, which bands; Quilez gives the repair, crediting Aaltonen's 2018 talk, as an estimate of it from two successive radii: $y = h_i^2/(2 h_{i-1})$, $d = \sqrt{h_i^2 - y^2}$, $s = \min\big(s,\ k\, d/\max(0,\, t_i - y)\big)$. Both, and ambient occlusion from a few samples along the normal, assume an exact distance: under a loose bound the shadow darkens where the bound is loose. This is why a whole scene fits in one fragment shader, and why exactness is worth paying for.

### B · Warping and its price

Domain warping, $f(\mathbf{p} + \mathbf{w}(\mathbf{p}))$ with $\mathbf{w}$ a noise vector field, is the cheapest way to make a regular shape irregular, and the baseline book already uses it on textures. On a distance field it has a cost that must be accounted for: the result is no longer a distance. If $\mathbf{J}_\mathbf{w}$ is the Jacobian of the warp, the Lipschitz constant becomes at most $\lambda\,(1 + \lVert \mathbf{J}_\mathbf{w} \rVert)$, so a warp of amplitude $a$ and frequency $k$ costs a factor of about $1 + a k$ in step length. The same accounting applies to a displacement $f(\mathbf{p}) + a\,n(k\mathbf{p})$, which adds $a k \lVert \nabla n \rVert_{\max}$. This is why [layer 1](01-signal.md) returns gradients and states their bounds: the bound of a composed shape is computed, not guessed. Hart did this accounting in 1996 for the baseline book's own hypertexture: his lattice noise has Lipschitz constant 3, so a sum of $n$ octaves with amplitude $2^{-i}$ at frequency $2^i$ has constant $3n$ (the limit is not Lipschitz, only its band-limited form is), and with amplitude $4^{-i}$ at most 6. The safe step shrinks by that factor.

The library's warp (`warp2d`, `warp3d`) returns the full Jacobian $\mathbf{J} = \mathbf{I} + a k\,\nabla\mathbf{n}$ of the map $\mathbf{p} \mapsto \mathbf{q}$, and its largest singular value $\sigma_{\max}(\mathbf{J})$ (`warpStretch2d`, exact in 2D; `warpStretch3d`, a Frobenius bound in 3D). Then $f(\mathbf{q}(\mathbf{p}))/\sigma_{\max}$ is a conservative step near $\mathbf{p}$. This bound is local. The bound a sphere tracer needs holds over the whole step, and requires $\lVert\nabla n\rVert_{\max}$ of each basis, which is not stated yet: it is the open item between this recipe and a warped distance field.

The alternative to bounding a deformation is to trace through it: non-linear sphere tracing (2019) marches a curved ray in the undeformed space, where the distance is still exact.

### C · Volumes

A density field $\rho(\mathbf{p})$ instead of a surface: clouds, nebulae, fog. Rendering is the volume integral of [sky](05-sky.md), and the modelling vocabulary is the same (a shape's distance mapped to density, eroded by noise). A conservative distance to where $\rho > 0$ lets a ray skip empty space by sphere tracing before it switches to fixed steps.

When the field is stored instead of evaluated, the container is a sparse hierarchical grid: VDB (2013) is the usual one for level sets and densities, with a GPU-friendly layout (NanoVDB, 2021). A stored distance is only a trilinear interpolant between samples, so its surface inside a voxel is a cubic along the ray and can be intersected in closed form instead of marched (2022).

### D · References

| Year | Work | Contribution | V |
|---|---|---|---|
| 1996 | Hart. Sphere Tracing: A Geometric Method for the Antialiased Ray Tracing of Implicit Surfaces. The Visual Computer 12(10), 527–545 | The baseline: distance bounds from Lipschitz bounds, linear convergence, bounds for unions and intersections, blends, tapers, twists and noise. Read in part, in the author's preprint: section 2 and the appendices on blends, deformations and hypertexture | ✓ |
| 2008 | Quilez. Rendering Worlds with Two Triangles. NVScene | Sphere tracing in a fragment shader as a production method; the demoscene made it standard | ✓ |
| 2008 on | Quilez. Articles on the author's site: distance functions, smooth minimum, domain repetition, soft shadows, interior distances, noise derivatives | The reference set of primitives and operators, each labelled exact or bound. The articles on distance functions, the smooth minimum, repetition and soft shadows were read in full; the equations of section A come from them | ✓ |
| 2011 | Reiner, Mückl, Dachsbacher. Interactive modeling of implicit surfaces using a direct visualization approach with signed distance functions. Computers & Graphics 35(3) | An interactive modeller on analytic distance functions, rendered by sphere tracing | ✓ |
| 2013 | Keinert, Schäfer, Korndörfer, Ganse, Stamminger. Improved Ray Casting of Procedural Distance Bounds. Journal of Graphics Tools 17(4) | Same authors as the 2014 paper below. Record only: content not seen | ✓ |
| 2013 | Museth. VDB: High-Resolution Sparse Volumes with Dynamic Topology. ACM TOG 32(3) | The sparse hierarchical grid for level sets and densities | ✓ |
| 2013 on | Quilez, Jeremias. Shadertoy | The public corpus. Not a publication; the 2013 launch is from secondary sources | ○ |
| 2014 | Keinert, Schäfer, Korndörfer, Ganse, Stamminger. Enhanced Sphere Tracing. STAG (Eurographics Italian Chapter) | Over-relaxation with its safety test, the best sample by screen-space error, a dynamic offset for secondary rays, a fixed-point pass against depth discontinuities, convex bounding volumes. Read in full | ✓ |
| 2015 | Evans. Learning from Failure: a Survey of Promising, Unconventional and Mostly Abandoned Renderers for *Dreams PS4*. SIGGRAPH course (Advances in Real-Time Rendering) | A shipped engine whose content is distance fields; the record of what did not work | ✓ |
| 2015 | Wright. Dynamic Occlusion with Signed Distance Fields. SIGGRAPH course (Advances in Real-Time Rendering) | Mesh distance fields for shadows and occlusion in a mainstream engine | ✓ |
| 2018 | Aaltonen. GPU-Based Clay Simulation and Ray-Tracing Tech in *Claybook*. GDC | Sparse distance volumes, simulated and ray-traced at 60 Hz; the source Quilez credits for the improved soft shadow | ✓ |
| 2018 | Bálint, Valasek. Accelerating Sphere Tracing. Eurographics short papers | The step that is optimal for a plane, from the last two radii; the pixel cone folded into the function; rendering at rising resolution. Read in full | ✓ |
| 2019 | Bálint, Valasek, Gergó. Operations on Signed Distance Functions. Acta Cybernetica 24(1) | The offset theorem: $f - c$ is the exact distance to the offset surface only outside the offset set. Read in part: statements and remarks, not the proofs | ✓ |
| 2019 | Seyb, Jacobson, Nowrouzezahrai, Jarosz. Non-Linear Sphere Tracing for Rendering Deformed Signed Distance Fields. ACM TOG 38(6) | Trace through a deformation instead of bounding it | ✓ |
| 2020 | Galin, Guérin, Paris, Peytavie. Segment Tracing Using Local Lipschitz Bounds. CGF 39(2) | A bound per ray segment instead of one global $\lambda$, with bounds stated for primitives and operators; fewer field queries with no acceleration structure. Not read: the open copy could not be fetched | ✓ |
| 2020 | Keeter. Massively Parallel Rendering of Complex Closed-Form Implicit Surfaces. ACM TOG 39(4) | Interval arithmetic over a shallow hierarchy of regions skips empty ones and shortens the expression per tile; needs only continuity, so it renders warps and blends that break the Lipschitz bound | ✓ |
| 2021 | Bálint, Kiglics. A Geometric Method for Accelerated Sphere Tracing of Implicit Surfaces. Acta Cybernetica 25(2) | Quadric tracing: a precomputed field of unbounding quadrics, 20 to 100% faster on static scenes | ✓ |
| 2021 | Museth. NanoVDB: A GPU-Friendly and Portable VDB Data Structure for Real-Time Rendering and Simulation. SIGGRAPH talks | A portable VDB layout for the GPU. Record only | ✓ |
| 2022 | Hansson Söderlund, Evans, Akenine-Möller. Ray Tracing of Signed Distance Function Grids. JCGT 11(3) | Traversals and voxel intersection tests compared; a closed-form hit on the trilinear surface in a voxel; continuous normals across voxels | ✓ |
| 2022 | Sharp, Jacobson. Spelunking the Deep: Guaranteed Queries on General Neural Implicit Surfaces via Range Analysis. ACM TOG 41(4) | Affine arithmetic gives certified bounds for an implicit function with no distance property; plain interval arithmetic is too loose to use. Read in part (arXiv 2202.02444, sections 2 to 4) | ✓ |
| 2022 | Vicini, Speierer, Jakob. Differentiable Signed Distance Function Rendering. ACM TOG 41(4) | Gradients of a rendered image with respect to a distance field. Record only | ✓ |
| 2023 | Aydinlilar, Zanni. Forward inclusion functions for ray-tracing implicit surfaces. Computers & Graphics 114 | Ray tracing of implicit surfaces with inclusion functions. Record only: no abstract seen | ✓ |
| 2023 | Bálint, Valasek, Gergó. Operations on Signed Distance Function Estimates. Computer-Aided Design and Applications 20(6) | Precision $q$ of a distance estimate; union, intersection and difference keep sphere tracing convergent under stated conditions, with the precision lost in each region of space. Statements and main text read, proofs not | ✓ |
| 2023 | Bán, Valasek. Automatic Step Size Relaxation in Sphere Tracing. Eurographics short papers | The relaxation factor from an exponential average of the slope along the ray; one insensitive parameter. Read in full | ✓ |
| 2023 | Marschner, Sellán, Liu, Jacobson. Constructive Solid Geometry on Neural Signed Distance Fields. SIGGRAPH Asia conference papers | Booleans of distance fields are pseudo-distances; a closest-point regulariser to repair them (summary from a citing paper, no abstract seen) | ✓ |
| 2024 | Coiffier, Béthune. 1-Lipschitz Neural Distance Fields. CGF 43(5) (SGP); arXiv 2407.09505 | Networks that are distance bounds by construction, trained from inside or outside labels alone. Read in part | ✓ |
| 2024 | Gillespie, Yang, Botsch, Crane. Ray Tracing Harmonic Functions. ACM TOG 43(4) | Harnack tracing: the same march for level sets of harmonic functions, with Harnack's inequality in the place of the Lipschitz bound | ✓ |
| 2024 | Winchenbach, Möller, Kolb. Lipschitz-agnostic, efficient and accurate rendering of implicit surfaces. The Visual Computer 40(11) | A Chebyshev proxy of the function along each ray, for surfaces with no known Lipschitz constant | ✓ |
| 2024 | A Simple Approach to Differentiable Rendering of SDFs. arXiv 2405.08733 | Gradients of a sphere-traced image with respect to the shape | ✓ |
| 2024 | Bán, Valasek. Generalized Lipschitz Tracing of Implicit Surfaces. CGF 44(1) (online 2024, issue of 2025) | A precomputed field of local, directional Lipschitz bounds from function values alone, for a black-box function | ✓ |
| 2025 | Barbier, Sanchez, Paris, Michel, Lambert, Boubekeur, Paulin, Thonat. Lipschitz Pruning: Hierarchical Simplification of Primitive-Based SDFs. CGF 44(2) | Per-region pruned trees equal to the full tree there, from the Lipschitz property; hard and smooth operators; thousands of animated primitives in real time | ✓ |
| 2025 | Huan, Rousselle, Renaud. Parabolic Sphere Tracing of Signed Distance Fields for Old Glass Modelling and Rendering. IEEE TVCG 31(12) | Record only: no abstract seen | ✓ |
| 2025 | Procedural Multiscale Geometry Modeling using Implicit Functions. arXiv 2504.09553 | Implicit procedural microgeometry across scales | ✓ |
| 2026 | Pei. Witnessed Boolean Contracts: Sound Local Distance Guarantees for Approximate Implicit CSG. arXiv 2610.39650 | A preprint, not peer reviewed, read in part: a per-query certificate that the closest point of the selected operand lies on the boundary of a hard union; a value-error budget alone cannot give one | ✓ |

**Learned implicit representations** (context; records confirmed unless marked): Park et al., DeepSDF (CVPR 2019) ✓; Liu et al., DIST: differentiable sphere tracing of a learned distance (CVPR 2020) ✓; Mildenhall et al., NeRF (ECCV 2020) ✓; Sitzmann et al., Implicit Neural Representations with Periodic Activation Functions (SIREN; arXiv 2006.09661 ✓, NeurIPS 2020 recalled); Takikawa et al., Neural Geometric Level of Detail (CVPR 2021) ✓; Müller et al., Instant Neural Graphics Primitives with a Multiresolution Hash Encoding (ACM TOG 41(4), 2022) ✓; Kerbl et al., 3D Gaussian Splatting (ACM TOG 42(4), 2023) ✓. They compete with procedural content as a representation and complement it as a compression of it. The multiresolution hash encoding is, structurally, a learned lattice noise. What matters to a tracer is that a fitted network is only approximately a distance and may overestimate, so the march can miss the surface. The three remedies are the ones of section A: certify the function by range analysis (2022), build the bound into the architecture (2024: layers that are each 1-Lipschitz, and a loss that pushes the gradient norm up towards 1), or regularise towards $\lVert \nabla f \rVert = 1$, which guarantees nothing.

**Polygonising an implicit function** (when a mesh is needed): marching cubes (Lorensen and Cline, SIGGRAPH 1987) ✓, dual contouring (Ju, Losasso, Schaefer, Warren, SIGGRAPH 2002) ✓, Transvoxel (Lengyel 2010, [real-time substrate](realtime-substrate.md)) ○. Later work reconstructs from the magnitude of each distance sample and not only its sign (Sellán, Batty, Stein, Reach For the Spheres: Tangency-Aware Surface Reconstruction of SDFs, SIGGRAPH Asia 2023 ✓; Dual Contouring of Signed Distance Data, arXiv 2604.00157, 2026 ✓, aimed at sharp features), and makes the extraction differentiable (Shen et al., Flexible Isosurface Extraction for Gradient-Based Mesh Optimization, ACM TOG 42(4), 2023 ✓). The older container for a sampled distance is the adaptively sampled distance field (Frisken, Perry, Rockwood, Jones, SIGGRAPH 2000 ✓).

## In the library

Built ([ADR 0006](../adr/0006-distance-fields.md)): six primitives, the sharp and smooth Booleans, round, shell, uniform scale and displacement, each carrying its Lipschitz bound, and a sphere tracer with automatic relaxation and the overlap test, which spent 21 to 28% fewer field evaluations than plain tracing on three measured scenes. The lattice noises state their gradient bound, so a shape displaced by noise or fBm is traced safely. Normals, soft shadows and ambient occlusion come from the same field. Repetition is the union over the cells a point leans towards, so it stays exact; stretch and warp state their bounds. Not built: the declaration of exactness per operator, analytic gradients, local bounds. The plan ([roadmap, M1](../roadmap.md#m1--surface)), with what the reading of December 2026 fixes for each piece:

| Piece | Contract clause it exercises | From the reading |
|---|---|---|
| Primitives (sphere, box, capsule, torus, plane, cone) returning distance and gradient | Output, bound ($\lambda = 1$) | Each declares *exact* or *bound*, as Quilez's list does: an ellipsoid by scaling and an octahedron by a plane sum are bounds, not distances |
| Operators (union, intersection, difference, smooth minimum, repetition, symmetry) | Bound: each states what it does to $\lambda$ | Two declarations per operator, the Lipschitz bound and exactness (table of section A). Repetition must check neighbouring cells or require a symmetric cell. The circular geometric smooth minimum is excluded |
| Warp and displacement by layer-1 fields | Bound: computed from the field's gradient bound | Needs $\lVert \nabla n \rVert_{\max}$ per basis, which layer 1 does not state yet |
| A sphere tracer, reference and shader, with over-relaxation | Agreement between the two; overshoot measured | The overlap test $z \le r + \lvert R \rvert$ and the fallback make any relaxation safe; automatic relaxation is the candidate default, since its parameter needs no tuning per scene. Stop in the pixel cone, and return the best sample when the budget runs out |
| Soft shadow and ambient occlusion from the march | Determinism tier: tolerance | Correct only on an exact distance; under a bound of precision $q$ the penumbra is too dark by up to that factor |

## Open problems

- **Carrying the bound through composition** without a type system. In a shader the bound is a constant the author must keep in step with the expression; the candidate answers are a generated shader (the expression and its bound produced together) or range analysis. The reading adds a second quantity to carry: the Lipschitz bound says a step is safe, the precision $q$ says the march arrives, and intersection and difference can drive $q$ towards zero near a tangential seam while the Lipschitz bound stays 1.
- **Tight local bounds.** A global $\lambda$ wastes steps wherever the field is calm. Segment tracing, a precomputed Lipschitz field and range analysis give local ones, at a cost to measure; segment tracing must be read before this is designed, and the noise bases of layer 1 need a directional bound over a segment, which nobody states for them.
- **Exact distance after a Boolean.** Union is wrong inside, intersection and difference outside, an offset on one side. No closed operator repairs this in general; the literature offers re-distancing, a closest-point regulariser for learned fields (2023), or a certificate per query (2026, a preprint). Undecided here: whether the library promises bounds only and says so, or carries an *exact* flag that operators clear.
- **A blend that is local.** Every smooth minimum that is a bound slows the march along the whole bisector of the two shapes; the one local blend overestimates. No published kernel is both.
- **Which relaxation is the default.** The three published comparisons use two or three scenes each and disagree on margins (a few percent to 1.5 times). To measure here on the conformance scenes: steps to a fixed error, and the cost of the branch in WGSL.
- **Level of detail for a distance field**: what a shape returns when its features are smaller than the footprint. The answer for a surface is the same as for a material: drop the detail from the geometry and hand its variance to the shading. The pixel-cone termination of section A is the geometric half of it.
- **Hand-over to meshes**, where an engine needs triangles: which polygoniser, at which resolution, with what guarantee.
