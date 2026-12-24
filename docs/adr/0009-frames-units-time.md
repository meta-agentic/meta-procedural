# 0009 — Frames, units and time

Status: Proposed, 2026-12-24

## Context

Split coordinates (ADR 0007) keep precision within 2³² cells. They do not span layers: from a galaxy, 10²¹ m, to a millimetre is a factor of about 2⁸⁰, beyond a 64-bit float as well, so the limit is not specific to the GPU ([architecture §5.2 and §5.4](../architecture.md#52-nested-frames)). Above layer 2 quantities are also physical, and a generator has to say in what unit.

## Decision

1. **A position is a path of frames.** A frame has a parent, an origin in the parent given as a split coordinate, and a scale. A position is the frame it is in and a split coordinate in that frame. Typical frames: galaxy, star system, planet, region, tile.
2. **A frame's scale is a power of two**: one unit of the frame is 2ᵉ metres, *e* an integer. Converting a coordinate between a frame and its parent is then a shift of the cell and an exact scaling of the fraction, and loses nothing.
3. **Geometry is computed in the observer's frame.** A position in another frame is brought in by differences of cells, formed in the integers (ADR 0007, rule 5), and converted to a float once, when it is small. The shader receives only such differences.
4. **Layers 0 to 2 are unitless**: one lattice cell, one unit of distance. **From layer 3 on, quantities are in SI**: metres, seconds, kilograms, kelvins, and radiometric quantities in their SI units. A generator's contract names the unit of each output, and the frame supplies the scale.
5. **Time is a split coordinate**: whole seconds in an integer and a fraction in an `f32`, normalised as in ADR 0007. After 36 hours a single `f32` of seconds resolves 15.6 ms, a whole frame at 60 Hz. A frame may carry its own time scale, also a power of two, for processes far slower or faster than a second.
6. **Random access in time.** Wherever a closed form exists a layer evaluates the state at *t* directly: an orbit, an ocean wave under its dispersion relation, a rotating gradient. A simulation is used only to build history that is then fixed: erosion, tectonics, growth.

## What is built

Nothing. The first use is a planet (M4); the record exists now because rule 2 constrains how split coordinates are written and rule 5 how animated functions take time.

## Not decided here

- The orientation of a frame relative to its parent (a rotating planet), and how velocities compose.
- How a simulation's result is made the same on every device: fixed point, statistical agreement or a canonical cache ([architecture §5.5](../architecture.md#55-a-third-determinism-tier-for-simulation)). That is an amendment to ADR 0002 and is taken with the first erosion pass (M2).

## Consequences

- No function above layer 2 takes a bare `f32` position or a bare `f32` time.
- Frame scales cannot be arbitrary: a tile of 1000 m is not a frame, a tile of 1024 m is.
- Existing animated functions, which take time as an `f32`, stay valid for short spans and gain a split form when a long-running use needs it.
