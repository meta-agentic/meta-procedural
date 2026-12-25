//! requires: hash/threefry
// The seed tree: every node of a world has a 128-bit seed (vec4u) derived from
// its parent's seed, its index among its siblings and a tag. Each operation is
// one Threefry 4x32 keyed by a seed, with counter (low, high, tag, kind).
// Under one parent, children with different (tag, index) never share a seed,
// and a child's seed never equals a value drawn at the parent. A node's seed
// is never used as a random value itself: draw from it.

// An application numbers its own tags from here up; lower ones are the library's.
const MP_SEED_TAG_USER: u32 = 0x10000u;
// The 32-bit seed a node hands to a core function.
const MP_SEED_TAG_CORE: u32 = 1u;

// The root of a world from up to 96 bits of user seed.
fn mp_seed_root(user: vec3u) -> vec4u {
  return mp_threefry4x32(vec4u(0x6174656du, 0x6f72702du, 0x75646563u, 0x016c6172u), vec4u(user, 2u));
}

// The seed of the child with the given 64-bit index (low, high) in the family named by tag.
fn mp_seed_child(parent: vec4u, tag: u32, index: vec2u) -> vec4u {
  return mp_threefry4x32(parent, vec4u(index, tag, 0u));
}

// Four random words at a node, from the stream named by tag, at a 64-bit position in it.
fn mp_seed_draw(seed: vec4u, tag: u32, counter: vec2u) -> vec4u {
  return mp_threefry4x32(seed, vec4u(counter, tag, 1u));
}

// A 32-bit seed for a core function: the first word of a draw.
fn mp_seed_u32(seed: vec4u, tag: u32, counter: u32) -> u32 {
  return mp_seed_draw(seed, tag, vec2u(counter, 0u)).x;
}
