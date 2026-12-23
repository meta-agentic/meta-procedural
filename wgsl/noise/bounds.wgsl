//! requires:
// Gradient bounds of the lattice noises: the largest length the gradient of
// each basis can have, at any point and for any seed. Pass one to
// mp_sdf_displace as gradient_bound; a noise sampled at k * p has k times the
// bound. Derived by scripts/gradient-bounds.ts and rounded up. The periodic
// forms of value and gradient noise have the same bound.

// mp_value2d and mp_value3d: 2 * max fade' = 15/4.
const MP_GRADIENT_BOUND_VALUE: f32 = 3.75;
const MP_GRADIENT_BOUND_GRADIENT2D: f32 = 2.9262;
const MP_GRADIENT_BOUND_GRADIENT3D: f32 = 3.2243;
// mp_simplex2d: 3 sqrt(6).
const MP_GRADIENT_BOUND_SIMPLEX2D: f32 = 7.3485;
const MP_GRADIENT_BOUND_SIMPLEX3D: f32 = 7.8027;
