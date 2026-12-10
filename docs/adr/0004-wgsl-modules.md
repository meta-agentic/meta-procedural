# 0004 — WGSL modules, templates and the linker

Status: Proposed, 2026-12-10

## Context

WGSL has no import or include mechanism and no function-valued parameters. A library of shader functions therefore has to answer two questions itself: how a shader gets the functions it uses with their dependencies, once each; and how a higher-order construction such as "a fractal over any basis" is expressed.

Shader preprocessors and module systems exist, and each engine has its own. Depending on one would tie the library to it (ADR 0001).

## Decision

1. **A module is a `.wgsl` file** under `wgsl/` whose first line declares its dependencies: `//! requires: hash/pcg, hash/unit`. Its name is its path without the extension. The file is valid WGSL once its dependencies precede it; the header is a comment.
2. **Templates express higher-order functions.** A file under `wgsl/templates/` is instantiated once per noise basis of its dimension, with `{{BASIS}}` replaced by the basis name: `fractal/simplex2d` defines `mp_fbm_simplex2d`, `mp_ridged_simplex2d` and `mp_damped_simplex2d`. A template has no other substitution and no conditional.
3. **The build script generates a module table** (`src/generated/wgsl-modules.ts`), checked in, and can emit one concrete `.wgsl` file per module for consumers that do not use JavaScript. A test fails when the table is stale.
4. **The linker is one function**, `wgsl(...names)`: it returns the named modules and their transitive dependencies, dependencies first, each exactly once, and throws on an unknown name or a cycle. It does no parsing, renaming or dead-code elimination.
5. **One namespace.** Every identifier a module declares starts with `mp_` (functions), `Mp` (types) or `MP_` (constants). A test enforces it and rejects duplicate declarations across modules.

## Consequences

- No tool is needed to use the library: the emitted files concatenate in the order their headers give.
- A shader pays for the modules it names, not for the library. Unused functions inside a named module are removed by the shader compiler.
- Templates multiply modules (a fractal and a curl per basis). The count grows with bases × constructions; if it becomes unwieldy, a module system with real generics can replace the templates without changing the function names.
- The namespace prefix is permanent: renaming it would break every shader written against the library.
