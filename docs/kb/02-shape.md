# 02 · Shape: distance fields and implicit surfaces

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

## Scope

Geometry as a function instead of a mesh: a scalar field whose zero level set is the surface, or whose value is a density. It is the representation in which the fields of [layer 1](01-signal.md) become form, and it is the one a fragment shader can render directly.

## Where the book left it

Perlin's hypertexture and Ebert's volumetric gases: a density function modulated by noise and ray-marched offline with fixed steps. Hart's sphere tracing (1996) existed and was not yet a real-time method. Musgrave's terrain is a height field, which is an implicit surface with one coordinate solved for.

## State of the art

### A · Signed distance fields and sphere tracing

A signed distance function satisfies $|\nabla f| = 1$ almost everywhere, so $|f(\mathbf{p})|$ is the radius of an empty ball around $\mathbf{p}$. **Sphere tracing** marches a ray $\mathbf{p}(t) = \mathbf{o} + t\,\mathbf{d}$ by

$$t_{k+1} = t_k + \frac{f(\mathbf{p}(t_k))}{\lambda}$$

where $\lambda$ is a Lipschitz bound of $f$ ($\lambda = 1$ for a true distance). Every operator on shapes must be judged by what it does to $\lambda$: union $\min(f_1, f_2)$ and intersection $\max$ keep it; a domain warp $f(\mathbf{p} + \mathbf{w}(\mathbf{p}))$ multiplies it by the warp's Jacobian norm; adding noise of amplitude $a$ and frequency $k$ adds about $a k$. The polynomial smooth minimum blends two shapes over a width $k$:

$$\mathrm{smin}(a, b; k) = \min(a, b) - \frac{k}{4}\, h^2, \qquad h = \frac{\max(k - |a - b|,\, 0)}{k}$$

Normals come from $\nabla f$ by central differences or automatic differentiation; soft shadows and ambient occlusion come from the distances already seen along the ray, which is why a whole scene fits in one fragment shader.

### B · Warping and its price

Domain warping, $f(\mathbf{p} + \mathbf{w}(\mathbf{p}))$ with $\mathbf{w}$ a noise vector field, is the cheapest way to make a regular shape irregular, and the baseline book already uses it on textures. On a distance field it has a cost that must be accounted for: the result is no longer a distance. If $\mathbf{J}_\mathbf{w}$ is the Jacobian of the warp, the Lipschitz constant becomes at most $\lambda\,(1 + \lVert \mathbf{J}_\mathbf{w} \rVert)$, so a warp of amplitude $a$ and frequency $k$ costs a factor of about $1 + a k$ in step length. The same accounting applies to a displacement $f(\mathbf{p}) + a\,n(k\mathbf{p})$, which adds $a k \lVert \nabla n \rVert_{\max}$. This is why [layer 1](01-signal.md) returns gradients and states their bounds: the bound of a composed shape is computed, not guessed.

The library's warp (`warp2d`, `warp3d`) returns the full Jacobian $\mathbf{J} = \mathbf{I} + a k\,\nabla\mathbf{n}$ of the map $\mathbf{p} \mapsto \mathbf{q}$, and its largest singular value $\sigma_{\max}(\mathbf{J})$ (`warpStretch2d`, exact in 2D; `warpStretch3d`, a Frobenius bound in 3D). Then $f(\mathbf{q}(\mathbf{p}))/\sigma_{\max}$ is a conservative step near $\mathbf{p}$. This bound is local. The bound a sphere tracer needs holds over the whole step, and requires $\lVert\nabla n\rVert_{\max}$ of each basis, which is not stated yet: it is the open item between this recipe and a warped distance field.

### C · Volumes

A density field $\rho(\mathbf{p})$ instead of a surface: clouds, nebulae, fog. Rendering is the volume integral of [sky](05-sky.md), and the modelling vocabulary is the same (a shape's distance mapped to density, eroded by noise). A conservative distance to where $\rho > 0$ lets a ray skip empty space by sphere tracing before it switches to fixed steps.

### D · References

| Year | Work | Contribution | V |
|---|---|---|---|
| 1996 | Hart. Sphere Tracing: A Geometric Method for the Antialiased Ray Tracing of Implicit Surfaces. The Visual Computer 12(10) | The baseline | ○ |
| 2008 | Quilez. Rendering Worlds with Two Triangles. NVScene | Sphere tracing in a fragment shader as a production method; the demoscene made it standard | ○ |
| 2002 on | Quilez. Articles: distance functions, smooth minimum, domain repetition, soft shadows, noise derivatives | The reference set of primitives and operators | ○ |
| 2013 on | Quilez, Jeremias. Shadertoy | The public corpus | ○ |
| 2014 | Keinert, Schäfer, Korndörfer, Ganse, Stamminger. Enhanced Sphere Tracing. STAG | Over-relaxation, screen-space error, better normals | ○ |
| 2015 | Evans. Learning from Failure: a Survey of Promising, Unconventional and Mostly Abandoned Renderers for *Dreams PS4*. SIGGRAPH course | A shipped engine whose content is distance fields; the record of what did not work | ○ |
| 2015 | Wright. Dynamic Occlusion with Signed Distance Fields. SIGGRAPH course | Mesh distance fields for shadows and occlusion in a mainstream engine | ○ |
| 2018 | Aaltonen. GPU-Based Clay Simulation and Ray-Tracing Tech in *Claybook*. GDC | Sparse distance volumes, simulated and ray-traced at 60 Hz | ○ |
| 2019 | Seyb, Jacobson, Nowrouzezahrai, Jarosz. Non-Linear Sphere Tracing for Rendering Deformed Signed Distance Fields. ACM TOG | Trace through a deformation instead of bounding it | ○ |
| 2020 | Galin, Guérin, Paris, Peytavie. Segment Tracing Using Local Lipschitz Bounds. CGF | A bound per ray segment instead of one global $\lambda$; large speedups on noisy implicit terrain | ○ |
| 2022 | Sharp, Jacobson. Spelunking the Deep: Guaranteed Queries on General Neural Implicit Surfaces via Range Analysis. ACM TOG | Interval and affine arithmetic give certified bounds for any implicit function, learned or written | ○ |
| 2024 | Coiffier, Béthune. 1-Lipschitz Neural Distance Fields. arXiv 2407.09505 | Networks that are distance bounds by construction | ✓ |
| 2024 | A Simple Approach to Differentiable Rendering of SDFs. arXiv 2405.08733 | Gradients of a sphere-traced image with respect to the shape | ✓ |
| 2025 | Procedural Multiscale Geometry Modeling using Implicit Functions. arXiv 2504.09553 | Implicit procedural microgeometry across scales | ✓ |

**Learned implicit representations** (context, all ○): Park et al., DeepSDF (CVPR 2019); Mildenhall et al., NeRF (ECCV 2020); Sitzmann et al., SIREN (NeurIPS 2020); Takikawa et al., Neural Geometric Level of Detail (CVPR 2021); Müller et al., Instant Neural Graphics Primitives with a Multiresolution Hash Encoding (ACM TOG 2022); Kerbl et al., 3D Gaussian Splatting (ACM TOG 2023). They compete with procedural content as a representation and complement it as a compression of it. The multiresolution hash encoding is, structurally, a learned lattice noise.

**Polygonising an implicit function** (when a mesh is needed): marching cubes (Lorensen and Cline 1987), dual contouring (Ju, Losasso, Schaefer, Warren 2002), Transvoxel (Lengyel 2010, [real-time substrate](realtime-substrate.md)).

## In the library

Nothing is built. The plan ([roadmap, M1](../roadmap.md#m1--surface)):

| Piece | Contract clause it exercises |
|---|---|
| Primitives (sphere, box, capsule, torus, plane, cone) returning distance and gradient | Output, bound ($\lambda = 1$) |
| Operators (union, intersection, difference, smooth minimum, repetition, symmetry) | Bound: each states what it does to $\lambda$ |
| Warp and displacement by layer-1 fields | Bound: computed from the field's gradient bound |
| A sphere tracer, reference and shader, with over-relaxation | Agreement between the two; overshoot measured |
| Soft shadow and ambient occlusion from the march | Determinism tier: tolerance |

## Open problems

- **Carrying the bound through composition** without a type system. In a shader the bound is a constant the author must keep in step with the expression; the candidate answers are a generated shader (the expression and its bound produced together) or range analysis.
- **Tight local bounds.** A global $\lambda$ wastes steps wherever the field is calm; segment tracing and range analysis give local ones at a cost to measure.
- **Level of detail for a distance field**: what a shape returns when its features are smaller than the footprint. The answer for a surface is the same as for a material: drop the detail from the geometry and hand its variance to the shading.
- **Hand-over to meshes**, where an engine needs triangles: which polygoniser, at which resolution, with what guarantee.
