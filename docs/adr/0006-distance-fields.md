# 0006 — Distance fields carry their Lipschitz bound

Status: Proposed, 2026-12-22

## Context

A sphere tracer finds a surface by stepping along a ray by the value of a distance field. The step is safe when the field never changes faster than distance does: when it has a Lipschitz bound of 1. A primitive's exact distance has that bound. Compositions lose it. A displacement by noise, a non-uniform scale or a twist makes the field steeper than 1, and the tracer then steps through thin features. The usual remedy is a global factor found by eye ("multiply the step by 0.6"), which is too small where the field is still exact and too large where it is not, and which nothing checks.

The [layer contract](../architecture.md#4-the-layer-contract) asks every function to state its bounds. For a distance field the bound that matters is the Lipschitz constant.

## Decision

1. **A distance field returns a pair** (*d*, *L*): the signed distance estimate (negative inside) and a Lipschitz bound of the field that produced it, |*f*(*p*) − *f*(*q*)| ≤ *L* |*p* − *q*|. In TypeScript the pair is `Sdf = [d, lip]`; in WGSL it is a `vec2f`.
2. **A primitive is an exact distance** and returns *L* = 1. A test checks both halves: the slope never exceeds 1, and it reaches 1.
3. **An operator computes the bound of its result from the bounds of its arguments**, and its documentation states the rule.

   | Operator | Bound of the result |
   |---|---|
   | union, intersection, subtraction (min and max) | the larger of the two |
   | smooth union, intersection, subtraction (quadratic smooth minimum of width *k*) | the larger of the two: the gradient is a convex combination of the two gradients |
   | round, shell | unchanged |
   | uniform scale by *s* (the field evaluated at *p*/*s*, times *s*) | unchanged |
   | displacement by *a* · *v*(*p*), with \|∇*v*\| ≤ *G* | *L* + \|*a*\| *G* |
   | repetition (the union over the own cell and the neighbours the point leans towards) | unchanged |
   | stretch by (*s*ₓ, *s*ᵧ, *s*_z) (the field at *p*/*s*, times the smallest factor) | unchanged |
   | warp (the field at *q*(*p*)) | *L* times a bound of the largest singular value of ∂*q*/∂*p* |

4. **The safe step is |*d*| / *L*.** A tracer divides by the bound it was handed; it does not carry a factor of its own.
5. **The bound is tested, not trusted.** A unit test samples the slope of random compositions over close and distant pairs of points and fails when one exceeds its declared bound. A companion test declares a bound that is too small on purpose and fails if the check does not catch it.
6. **An operator whose bound is not known is not added.** A warp of the domain, a non-uniform scale and a repetition each need a rule first (the Jacobian's largest singular value for a warp, which `warp2d` already returns).
7. **A smooth operator's result is a bound, not an exact distance.** Inside a blend the field reads up to *k*/4 less than the distance to the blended surface. It remains safe to trace, because safety needs only the Lipschitz bound.

## What is built

Primitives (sphere, box, torus, capsule, capped cylinder, plane) and the operators of the table, in both implementations, with conformance cases and the tests of rule 5.

The sphere tracer, as a stepper (`traceBegin`, `traceStep`): the caller evaluates the field and the tracer decides the next sample, because WGSL has no function parameters and the reference keeps the same form. It relaxes its step automatically (Bán and Valasek 2023: step 2*r*/(1 − *m*), *m* a running average of the slope of the distance along the ray, weight 0.3) and accepts a step only when the safe spheres at its two ends overlap, falling back to the plain step otherwise. A hit is a safe radius below max(*ε*, cone · *t*); a spent budget reports the closest approach.

Measured on three scenes (a blend, thin shells, a displaced torus), 4000 rays each, field evaluations per ray against plain sphere tracing:

| Scene | Plain | Relaxed, weight 0.3 | Saved |
|---|---|---|---|
| Smooth union of a box and a sphere | 11.5 | 8.8 | 23% |
| A shell 0.02 thick and a plate 0.01 thick | 13.1 | 10.4 | 21% |
| A torus displaced by a wave, bound above 1 | 18.6 | 13.4 | 28% |

A weight of 0.5 saves two to four points more and 0.8 no more than that; 0.3 is kept, as published. A test compares every hit with the first sign change found by brute force: no ray steps through a surface, and a field that understates its bound is caught doing so.

Gradient bounds of the lattice noises, so that noise can displace a traced shape. A noise is linear in the data at its lattice points, and so is its derivative along a direction; the supremum over all data is then a sum of coefficient lengths, and the bound is the maximum of that sum over the position in a cell and the direction (`npm run bounds`). A seed's hashed data are one choice among all data, so no seed exceeds it.

| Basis | Gradient bound | Largest gradient found in 3 million samples |
|---|---|---|
| `value2d` · `value3d` | 3.75 | 3.738 · 3.710 |
| `gradient2d` · `gradient3d` | 2.9262 · 3.2243 | 2.893 · 2.592 |
| `simplex2d` · `simplex3d` | 7.3485 · 7.8027 | 7.343 · 7.672 |

`fbmGradientBound` gives the bound of fBm over a basis. It grows with the octave count (4 times the basis bound at 8 octaves, lacunarity 2, gain ½, before the frequency of the first octave), so a tracer through a fractal surface takes short steps: the bound is global, and a local bound is the known remedy (segment tracing), not built.

Light from the field (`sdf/light`): the normal from four samples on a tetrahedron (first order in the sample distance), a soft shadow as a stepper, and ambient occlusion from five samples along the normal. A field's pair holds two different things, and light uses each for what it is: the march steps by the safe radius *d*/*L*, and the shadow and the occlusion are computed from the value *d*, the estimate of the distance. Computing them from the safe radius, as the first version did, darkened every shape by its bound: a shape displaced by fBm, with a bound near 4, came out almost black. Now a looser bound costs samples and no light. Measured on a ball's penumbra against the minimum the march samples: off by at most 0.09 on the exact field and 0.01 with a bound of 2.5, the extra samples doing the work. The shadow's two-sample estimate of the closest approach is used only where the two values are consistent with a distance (they differ by less than the step).

The tight union, for a finished scene: the value min(*a*, *b*) with the smaller of the two members' own safe radii, so a steep member does not shorten the steps near an exact one. Its second component is not a Lipschitz bound, so its result is not displaced or warped. The gallery's displaced shape on a ground plane uses it.

Operators on the domain (`sdf/domain`). Repetition takes the union over the point's own cell and the neighbours it leans towards, one choice per repeated axis: for identical copies of a shape that fits in its cell this is the exact distance, because the nearest copy of every point of the shape then lies in one of those cells. Folding into the own cell alone is refused: a test shows it overestimating at more than a tenth of the sampled points for a lopsided shape. Stretch multiplies by the smallest factor. Warp multiplies the bound by a bound of the map's stretch, 1 + √*n* · amplitude · frequency · *G* for a warp by *n* noises of gradient bound *G*.

Not built: a shape that varies from cell to cell (it needs the neighbours on every side), twist and bend, 2D primitives, gradient bounds for the periodic simplex, cellular and sparse-convolution noises, local bounds, analytic normals through the operators, and a declaration per operator of whether its result is still an exact distance.

## Consequences

- A composition is safe by construction: nobody re-derives a step factor when a shape changes.
- The pair costs one extra float per evaluation, and a `max` or an addition per operator.
- A loose bound costs steps, never correctness. Bounds can be tightened later without changing any result a tracer finds.
- A field written outside the library must state its own bound to be composed with these; rule 5's check is exported for that in the tests, not yet in the library.
