# 0001 — An engine-neutral core: WGSL modules and a TypeScript reference

Status: Proposed, 2026-12-10

## Context

The library has two targets: real-time 3D in the browser now, and a native game renderer later. A library written against one engine's material system (a node graph, a shader chunk convention) serves that engine and has to be rewritten for the next. The procedural functions themselves, noise, fractals, distance fields, are mathematics: they need a shading language and nothing else.

WGSL is the one shading language that runs unchanged in the browser (WebGPU) and natively (wgpu, Dawn), and it translates to SPIR-V, HLSL and MSL through those implementations.

A shader cannot be unit-tested where it runs. Without a second implementation there is no statement of what a function should return, only of what one driver returned.

## Decision

1. The library is a set of **WGSL modules**: plain `.wgsl` files with no dependency on any engine, renderer or build tool. They are the product.
2. Every function also has a **TypeScript reference implementation** with the same constants and the same order of operations, in 64-bit arithmetic with exact 32-bit integer semantics. The reference is the specification, and it is usable in its own right for CPU-side generation (collision, placement, tools, tests).
3. A **conformance run** executes each WGSL function on a real WebGPU implementation and compares it with the reference. A function without a conformance case is not part of the library.
4. **No runtime dependencies**, in either implementation.
5. **Engine bindings are separate packages.** A binding (three.js nodes, a native renderer's material layer) depends on this core; the core never depends on a binding and contains no code for one.

## Consequences

- The same source serves the browser and a native renderer; nothing is rewritten for the second target.
- Every function is written twice. The conformance run is what keeps the two from drifting, so it gates every change.
- No first-class integration with any engine ships here: the first demo in a given engine takes more work than it would with a library bound to that engine.
- WebGL 2 is out of scope. A GLSL translation is possible later (the functions use no WGSL-only feature beyond 32-bit integers, which GLSL ES 3.00 has), as another target checked against the same reference.
