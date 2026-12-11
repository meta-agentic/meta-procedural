---
layout: home

hero:
  name: meta-procedural
  text: Procedural graphics, from a hash to a universe
  tagline: An engine-neutral core of WGSL modules, each with a TypeScript reference implementation and a conformance test between the two.
  actions:
    - theme: brand
      text: Live gallery
      link: /gallery
    - theme: alt
      text: Functions
      link: /functions
    - theme: alt
      text: What's new
      link: /changelog
    - theme: alt
      text: Architecture
      link: /architecture
    - theme: alt
      text: Knowledge base
      link: /kb/

features:
  - title: Two implementations, one function
    details: Every function exists as a WGSL module for the GPU and as a TypeScript reference for the CPU, with the same constants and the same order of operations. A headless browser runs the shader and compares the two.
  - title: Deterministic by construction
    details: Integer hashing, bit-identical on every GPU; lattice noise without trigonometric built-ins; a stated tolerance for everything else.
  - title: A contract per function
    details: A seed, a value with its analytic gradient, a known range, stated continuity and a level-of-detail rule.
  - title: The state of the art since 2003
    details: A knowledge base that starts where Texturing and Modeling stopped, organised by the layers of the architecture, with every reference marked verified or recalled.
---
