# Authoring and control

Marking: `✓` verified, `○` recalled; the rule is in the [knowledge-base index](README.md#marking).

A cross-cutting chapter: how a person, or a program, makes a generator produce what they want. The baseline book has one answer, a programmer writes the procedure and tunes its parameters. There are now four.

## Four ways to steer a generator

| Control | The author provides | The system does | Where it is covered |
|---|---|---|---|
| **Parameters** | Numbers, curves, maps painted by hand | Evaluates | Every chapter |
| **Examples** (inverse procedural modelling) | A photograph, an elevation model, a drawing | Finds the procedure or the parameters that reproduce it, by search or by gradient descent | By-example noise in [signal](01-signal.md); material graphs from photographs in [material](03-material.md), section D; uplift recovered from elevation data in [terrain and water](04-terrain-and-water.md); grammars and trees from instances in [structures](07-structures.md) and [life and placement](06-life-and-placement.md) |
| **Goals and constraints** | A silhouette, a target shape, a rule that must hold | Samples or searches the generator's derivations for one that satisfies it | Stochastic steering and constraint solving in [structures](07-structures.md) |
| **Language** | A description | A language model writes or drives the generator | Section B below |

The second and fourth depend on how the library is written. Fitting by gradient descent needs generators that are differentiable in their parameters. A program-writing model needs a vocabulary that is small, typed and documented. Both are properties decided early or paid for later.

## A · Whole-world generators and the tools that define practice

| Year | Work | Contribution | V |
|---|---|---|---|
| 2023 | Raistrick, Lipson, Ma, et al. Infinite Photorealistic Worlds using Procedural Generation (Infinigen). CVPR; arXiv 2306.09310 | A fully procedural, open-source generator of natural scenes in Blender: terrain, plants, creatures, materials, all from random rules. The largest open procedural codebase | ✓ |
| 2024 | Raistrick et al. Infinigen Indoors: Photorealistic Indoor Scenes using Procedural Generation. CVPR; arXiv 2406.11824 | The same for interiors, with a constraint language for arrangement | ✓ |
| 2026 | ProcFunc: Function-Oriented Abstractions for Procedural 3D Generation in Python. arXiv 2604.26943 | A function library over Blender for composing and analysing generators | ✓ |

Tools that define practice (all ○): Houdini (the reference procedural system; height fields, vegetation, destruction); Blender Geometry Nodes (2021 on); Unreal Engine's procedural content generation framework (2023 on); World Machine and Gaea (terrain).

## B · Language models writing the procedure (2023 to 2026)

The newest line: the generator is a program, and a language model writes or drives it.

| Year | Work | Contribution | V |
|---|---|---|---|
| 2023 | Sun et al. 3D-GPT: Procedural 3D Modeling with Large Language Models. arXiv 2310.12945 | Agents that set the parameters of an existing procedural generator | ○ |
| 2024 | Hu et al. SceneCraft: An LLM Agent for Synthesizing 3D Scenes as Blender Code. ICML | Scene as generated code, refined by looking at renders | ○ |
| 2025 | WorldCraft: Photo-Realistic 3D World Creation and Customization via LLM Agents. arXiv 2502.15601 | Agents over procedural assets and layout | ✓ |
| 2025 | WorldGen: From Text to Traversable and Interactive 3D Worlds. arXiv 2511.16825 | Text to a navigable world, with procedural layout as the scaffold | ✓ |
| 2026 | Imagine a City: CityGenAgent for Procedural 3D City Generation. arXiv 2602.05362 | City generation as program synthesis | ✓ |
| 2026 | WorldClaw: Agentic 3D Open-World Generation at Scale. arXiv 2608.05248 | Large explorable worlds with explicit assets | ✓ |
| 2026 | InfiniDream: Open-Ended Photorealistic 3D Worlds Through Procedural Generation. arXiv 2610.26853 | Open-ended procedural generators beyond a fixed asset library | ✓ |
| 2026 | Adversarial Procedural Modeling: Learning Programs for Building Interiors. arXiv 2611.40922 | A generator agent revises a reusable probabilistic program against a critic | ✓ |
| 2026 | SceneWright: Benchmarking Coding Agents on Multi-View Procedural 3D Modeling of Outdoor Scenes. arXiv 2611.40692 | A benchmark for agents that reconstruct a scene as code | ✓ |

## What it means for the library

- **The [layer contract](../architecture.md#4-the-layer-contract) is the vocabulary.** A generator that states its inputs, outputs, units, range and cost in a uniform way can be composed by a tool or a model as well as by its author. That is the interface the systems of section B drive.
- **Determinism makes generated content reviewable.** A world is a seed, a set of parameters and a library version; the same three reproduce it, whoever or whatever chose them.
- **The library is not an authoring tool.** It supplies functions and passes; graphs, editors and agents are built on top.

## Open problems

- **Differentiability**: whether generators expose derivatives with respect to their parameters, and at what cost to the shader forms.
- **A machine-readable description** of each generator, generated from the code so that it cannot drift from it.
- **Evaluation.** How to tell that a generated world is good. The measured statistics of the [architecture](../architecture.md#7-verification) are necessary and not sufficient; the benchmarks of 2026 are the first attempts.
