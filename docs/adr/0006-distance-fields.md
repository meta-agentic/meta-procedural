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

4. **The safe step is |*d*| / *L*.** A tracer divides by the bound it was handed; it does not carry a factor of its own.
5. **The bound is tested, not trusted.** A unit test samples the slope of random compositions over close and distant pairs of points and fails when one exceeds its declared bound. A companion test declares a bound that is too small on purpose and fails if the check does not catch it.
6. **An operator whose bound is not known is not added.** A warp of the domain, a non-uniform scale and a repetition each need a rule first (the Jacobian's largest singular value for a warp, which `warp2d` already returns).
7. **A smooth operator's result is a bound, not an exact distance.** Inside a blend the field reads up to *k*/4 less than the distance to the blended surface. It remains safe to trace, because safety needs only the Lipschitz bound.

## What is built

Primitives (sphere, box, torus, capsule, capped cylinder, plane) and the operators of the table, in both implementations, with conformance cases and the tests of rule 5.

Not built: the sphere tracer and its over-relaxation, operators on the domain (warp, repetition, non-uniform scale, twist), 2D primitives, and a stated gradient bound for each noise basis, which a displacement by noise needs for *G*.

## Consequences

- A composition is safe by construction: nobody re-derives a step factor when a shape changes.
- The pair costs one extra float per evaluation, and a `max` or an addition per operator.
- A loose bound costs steps, never correctness. Bounds can be tightened later without changing any result a tracer finds.
- A field written outside the library must state its own bound to be composed with these; rule 5's check is exported for that in the tests, not yet in the library.
