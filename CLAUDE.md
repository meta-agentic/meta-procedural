# meta-procedural — rules for this repository

An engine-neutral procedural graphics core: WGSL modules and a TypeScript reference implementation of the same functions. The decisions that bind the code are in `docs/adr/`; read them before changing a function's output.

## Invariants

- **This repository is meant to be public.** No tracker ids, private repository names, machine paths or business context in files, commit messages or pull requests. Describe a change in plain language.
- **Two implementations, one function.** A function exists in `src/` (TypeScript, the reference) and in `wgsl/` (the shader), with the same constants and the same order of operations. A change to one is a change to both, in the same commit, with its conformance case in `conformance/cases.ts`.
- **Output is API.** Changing what a function returns for the same input is a breaking change for every world generated with it: list it in `CHANGELOG.md`.
- **No trigonometric built-ins in lattice noise** (ADR 0002). `test/link.test.ts` enforces it for the WGSL.
- **Zero runtime dependencies.** Development dependencies only.
- `src/generated/` is written by `npm run wgsl`; never edit it by hand.

## Gate before every pull request

```bash
npm run check         # module table is fresh, typecheck, unit tests
npm run conformance   # WGSL against the reference, in headless Chromium
npm run build
npm run conformance:gallery   # when the gallery or a function it draws changes
npm run docs:build            # fails on a dead link
```

## Every change updates the site

The site (procedural.meta-agentic.ai) is built from `docs/` on every push to `main`, so a change is visible there only if it touches `docs/`. In the same pull request as the code:

- `CHANGELOG.md`: what was added or changed (the site's Changelog page includes it).
- `docs/functions.md`: every new public function, constant and WGSL module; `test/docs.test.ts` fails without it.
- The knowledge-base chapter of the layer: its status table, and the method if it is new.
- The gallery, when the function can be seen: a tile in `docs/.vitepress/theme/gallery-shader.ts` and the same tile in `scripts/gallery-tiles.ts`, then `npm run gallery` for the static image and `npm run conformance:gallery`.
- The roadmap, when a milestone item is finished.
- The book (`latex/book/src/`), when a chapter describes what changed: a changed function is a changed derivation. `npm run book` builds it; the bibliography marks each entry opened or recalled.

## Commits and pull requests

- Author and committer of every commit: `mova77 <mova77@users.noreply.github.com>`. Set it per clone (`git config user.name mova77`, `git config user.email mova77@users.noreply.github.com`) before the first commit.
- No AI attribution anywhere: no `Co-Authored-By` naming an AI tool, no session trailer or link, no "Generated with" footer. `.claude/settings.json` sets attribution to none; CI rejects a commit that carries one.
- One concern per commit; add files by explicit path.
- Markdown: one line per paragraph and per list item, no hard wraps.
