---
layout: home

hero:
  name: meta-procedural
  text: A universe from a seed
  tagline: An open library for generating worlds by computation alone, from the grain of a material to a galaxy, in real time, in a browser.
  actions:
    - theme: brand
      text: See it running
      link: /gallery
    - theme: alt
      text: How it is built
      link: /architecture
    - theme: alt
      text: The road there
      link: /roadmap

features:
  - title: Nothing is stored
    details: A world is a function of a seed, a position, a scale and a time. Any point can be computed without its neighbours or its past, so the world has no edge and no download.
  - title: The same world everywhere
    details: The same seed gives the same world on every machine. Each function exists as a shader and as a reference implementation, and the two are tested against each other.
  - title: Closer adds, never contradicts
    details: Looking closer adds detail to what was seen from further away. A coastline seen from orbit is still there, with its pebbles, when you stand on it.
---

## The goal

One continuous zoom, from a galaxy down to the ground of one of its planets and on to the grain of a stone, with nothing loaded along the way: every star, coastline, river, cloud and tree computed from a single seed, at interactive rates, on the GPU of an ordinary browser.

That span is about thirty orders of magnitude in length. No single algorithm covers it. What can cover it is a ladder of layers, each producing the world at its own scale from the layers beneath it, all keeping the same three promises above.

## Where it comes from

In 2003, *Texturing and Modeling: A Procedural Approach* showed how far a few lines of mathematics go: marble, clouds, mountains and planets from noise and fractals. Its methods are random-access and deterministic, but only for a texture, and they were written for offline renderers.

Two decades of research have filled in what was missing: noise with a controlled spectrum, distance fields, erosion and tectonics as simulations, physically based skies, ecosystems, cities, and planets rendered from orbit to ground. And the web now has a real GPU programming model. This project gathers that work into one tested library, with a [knowledge base](/kb/) that records what each part is built on.

## The ladder

| Scale | Layer | What it produces |
|---|---|---|
| all | **Substrate** | Reproducible randomness and exact coordinates at any scale |
| | **Signal** | Noise, fractals and their filtered forms: the raw material of everything above |
| millimetres to metres | **Shape** and **Material** | Geometry without meshes; surfaces with their physical appearance |
| metres to kilometres | **Terrain and water**, **Sky** | Eroded landscapes, rivers, oceans, atmosphere, clouds |
| | **Life** and **Structures** | Vegetation and ecosystems; roads and settlements |
| thousands of kilometres | **Planet** | A whole world: tectonics, climate, biomes, from orbit to ground |
| light-years | **Cosmos** | Stars, planetary systems, galaxies |

Each layer is released with its tests, its chapter of the knowledge base, and a demonstration that exercises everything beneath it. The [architecture](/architecture) gives the reasoning; the [roadmap](/roadmap) gives the order.

## Where it stands

The first two rungs are built: hashing, lattice and sparse-convolution noise, fractals and vector fields, each as a WGSL module with a TypeScript reference. The [live gallery](/gallery) runs them in your browser, and the [function reference](/functions) lists them. Everything above is ahead, and the further up the ladder, the more the plan is still a sketch.

It is open source under the MIT licence, engine-neutral, and has no runtime dependencies. The code is on [GitHub](https://github.com/meta-agentic/meta-procedural).
