/**
 * The conformance suite: every public WGSL function next to its TypeScript
 * reference. `body` is WGSL run once per sample with
 *   p: vec4f   the sample (inputs reinterpreted as floats)
 *   pu: vec4u  the same bits as integers
 *   seed: u32
 * and must assign `o` (vec4f, float cases) or `ou` (vec4u, integer cases).
 */
import * as mp from '../src/index.ts';
import type { Noise2, Noise3, WgslModuleName } from '../src/index.ts';

export interface Case {
  name: string;
  modules: WgslModuleName[];
  kind: 'uint' | 'float';
  /** 'int': random u32 bit patterns. 'point': floats in [-16, 16] with lattice and half-lattice points mixed in. */
  input: 'int' | 'point';
  body: string;
  /** Reference. For 'uint' cases p holds u32; for 'float' cases, f32 values. */
  ref: (p: number[], seed: number) => number[];
  /** Float cases: pass when |gpu - ref| <= tol * (1 + |ref|). Default 1e-4. 0 demands bit equality. */
  tol?: number;
  /** Components that are only compared when `guard` holds (ties that legitimately resolve either way). */
  guard?: (ref: number[]) => boolean[];
}

const i32 = (u: number): number => u | 0;
const OCT = { octaves: 4.5, lacunarity: 2, gain: 0.5 };
const WARP = { amplitude: 0.8, frequency: 0.7, octaves: 3.5, lacunarity: 2, gain: 0.5 };
const GAB = { frequency: 3, bandwidth: 1.25, impulses: 6 };
const DIR: [number, number] = [0.6, 0.8];

const bases2: [string, Noise2][] = [
  ['value2d', mp.value2d],
  ['gradient2d', mp.gradient2d],
  ['simplex2d', mp.simplex2d],
];
const bases3: [string, Noise3][] = [
  ['value3d', mp.value3d],
  ['gradient3d', mp.gradient3d],
  ['simplex3d', mp.simplex3d],
];
const basisModule = (name: string): WgslModuleName => `noise/${name.slice(0, -2)}` as WgslModuleName;

/** The single tracer step both trace-step cases evaluate, from one input point. */
function traceCase(p: ArrayLike<number>): mp.Trace {
  const s: mp.Trace = {
    t: Math.abs(p[0]!),
    radius: Math.abs(p[1]!) / 4,
    step: Math.abs(p[2]!) / 4,
    slope: Math.min(Math.max((p[0]! * p[1]!) / 64, -1), 0.9),
    bestT: Math.abs(p[0]!) * 0.5,
    bestRatio: 0.05,
    status: mp.TRACE_MARCHING,
  };
  return mp.traceStep(s, [p[3]! / 8, 1.5], 12, 0.01, 0.001);
}

export const cases: Case[] = [
  {
    name: 'pcg3d',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = vec4u(mp_pcg3d(pu.xyz), 0u);',
    ref: (p) => [...mp.pcg3d(p[0]!, p[1]!, p[2]!), 0],
  },
  {
    name: 'threefry4x32 (20 rounds)',
    modules: ['hash/threefry'],
    kind: 'uint',
    input: 'int',
    body: 'ou = mp_threefry4x32(pu.yzwx ^ vec4u(0x243f6a88u, 0u, 0xffffffffu, 0x9e3779b9u), pu);',
    ref: (p) => mp.threefry4x32([(p[1]! ^ 0x243f6a88) >>> 0, p[2]! >>> 0, (p[3]! ^ 0xffffffff) >>> 0, (p[0]! ^ 0x9e3779b9) >>> 0], [p[0]!, p[1]!, p[2]!, p[3]!]),
  },
  {
    name: 'seed tree: root, child, draw',
    modules: ['seed/tree'],
    kind: 'uint',
    input: 'int',
    body: 'let node = mp_seed_child(mp_seed_root(pu.xyz), MP_SEED_TAG_USER + (pu.w & 3u), pu.yz); ou = mp_seed_draw(node, pu.x, pu.zw) ^ vec4u(mp_seed_u32(node, MP_SEED_TAG_CORE, pu.y), 0u, 0u, 0u);',
    ref: (p) => {
      const node = mp.seedChild(mp.seedRoot(p[0]!, p[1]!, p[2]!), mp.SEED_TAG_USER + (p[3]! & 3), p[1]!, p[2]!);
      const d = mp.seedDraw(node, p[0]!, p[2]!, p[3]!);
      return [(d[0] ^ mp.seedU32(node, mp.SEED_TAG_CORE, p[1]!)) >>> 0, d[1], d[2], d[3]];
    },
  },
  {
    name: 'pcg4d',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = mp_pcg4d(pu);',
    ref: (p) => mp.pcg4d(p[0]!, p[1]!, p[2]!, p[3]!),
  },
  {
    name: 'hash2 (signed lattice)',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = vec4u(mp_hash2(bitcast<vec2i>(pu.xy), seed), 0u);',
    ref: (p, seed) => [...mp.hash2(i32(p[0]!), i32(p[1]!), seed), 0],
  },
  {
    name: 'hash3 (signed lattice)',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = mp_hash3(bitcast<vec3i>(pu.xyz), seed);',
    ref: (p, seed) => mp.hash3(i32(p[0]!), i32(p[1]!), i32(p[2]!), seed),
  },
  {
    name: 'unorm, snorm (bit-exact floats)',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = vec4u(bitcast<u32>(mp_unorm(pu.x)), bitcast<u32>(mp_snorm(pu.x)), 0u, 0u);',
    ref: (p) => {
      const f = new Float32Array([mp.unorm(p[0]!), mp.snorm(p[0]!)]);
      return [...new Uint32Array(f.buffer), 0, 0];
    },
  },
  {
    name: 'cossin_turn',
    modules: ['hash/unit'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_cossin_turn(p.x), mp_cossin_turn(p.y * 0.01));',
    ref: (p) => [...mp.cossinTurn(p[0]!), ...mp.cossinTurn(Math.fround(p[1]! * Math.fround(0.01)))],
    tol: 2e-5,
  },
  {
    name: 'unit2, unit3',
    modules: ['hash/unit'],
    kind: 'float',
    input: 'int',
    body: 'o = vec4f(mp_unit3(pu.x, pu.y), mp_unit2(pu.z).x);',
    ref: (p) => [...mp.unit3(p[0]!, p[1]!), mp.unit2(p[2]!)[0]],
    tol: 2e-6,
  },
  ...bases2.map(
    ([name, fn]): Case => ({
      name,
      modules: [basisModule(name)],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_${name}(p.xy, seed), 0.0);`,
      ref: (p, seed) => [...fn(p[0]!, p[1]!, seed), 0],
    }),
  ),
  ...bases3.map(
    ([name, fn]): Case => ({
      name,
      modules: [basisModule(name)],
      kind: 'float',
      input: 'point',
      body: `o = mp_${name}(p.xyz, seed);`,
      ref: (p, seed) => fn(p[0]!, p[1]!, p[2]!, seed),
    }),
  ),
  {
    name: 'cellular2d',
    modules: ['noise/cellular'],
    kind: 'float',
    input: 'point',
    body: 'let c = mp_cellular2d(p.xy, seed); o = vec4f(c.f1, c.f2, f32(c.id >> 8u), 0.0);',
    ref: (p, seed) => {
      const c = mp.cellular2d(p[0]!, p[1]!, seed);
      return [c.f1, c.f2, c.id >>> 8, 0];
    },
    guard: (r) => [true, true, r[1]! - r[0]! > 1e-3, true],
  },
  {
    name: 'cellular3d',
    modules: ['noise/cellular'],
    kind: 'float',
    input: 'point',
    body: 'let c = mp_cellular3d(p.xyz, seed); o = vec4f(c.f1, c.f2, f32(c.id >> 8u), 0.0);',
    ref: (p, seed) => {
      const c = mp.cellular3d(p[0]!, p[1]!, p[2]!, seed);
      return [c.f1, c.f2, c.id >>> 8, 0];
    },
    guard: (r) => [true, true, r[1]! - r[0]! > 1e-3, true],
  },
  ...(
    [
      ['value2d', mp.value2dPeriodic],
      ['gradient2d', mp.gradient2dPeriodic],
    ] as const
  ).map(
    ([name, fn]): Case => ({
      name: `${name}_periodic`,
      modules: [basisModule(name)],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_${name}_periodic(p.xy, vec2i(3, 5), seed), 0.0);`,
      ref: (p, seed) => [...fn(p[0]!, p[1]!, 3, 5, seed), 0],
    }),
  ),
  ...(
    [
      ['value3d', mp.value3dPeriodic],
      ['gradient3d', mp.gradient3dPeriodic],
    ] as const
  ).map(
    ([name, fn]): Case => ({
      name: `${name}_periodic`,
      modules: [basisModule(name)],
      kind: 'float',
      input: 'point',
      body: `o = mp_${name}_periodic(p.xyz, vec3i(4, 0, 7), seed);`,
      ref: (p, seed) => fn(p[0]!, p[1]!, p[2]!, 4, 0, 7, seed),
    }),
  ),
  {
    name: 'simplex2d_periodic',
    modules: ['noise/simplex-periodic'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_simplex2d_periodic(p.xy, vec2i(5, 6), seed), mp_simplex2d_periodic(p.zw, vec2i(0, 4), seed).x);',
    ref: (p, seed) => [...mp.simplex2dPeriodic(p[0]!, p[1]!, 5, 6, seed), mp.simplex2dPeriodic(p[2]!, p[3]!, 0, 4, seed)[0]],
  },
  {
    name: 'hash4 (signed lattice)',
    modules: ['hash/pcg'],
    kind: 'uint',
    input: 'int',
    body: 'ou = mp_hash4(bitcast<vec4i>(pu), seed);',
    ref: (p, seed) => mp.hash4(i32(p[0]!), i32(p[1]!), i32(p[2]!), i32(p[3]!), seed),
  },
  {
    name: 'unit4',
    modules: ['hash/unit'],
    kind: 'float',
    input: 'int',
    body: 'o = mp_unit4(pu.x, pu.y, pu.z);',
    ref: (p) => mp.unit4(p[0]!, p[1]!, p[2]!),
  },
  {
    name: 'simplex4d (value, d/dx, d/dy, d/dz)',
    modules: ['noise/simplex4d'],
    kind: 'float',
    input: 'point',
    body: 'let n = mp_simplex4d(p, seed); o = vec4f(n.value, n.gradient.xyz);',
    ref: (p, seed) => mp.simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, seed).slice(0, 4),
  },
  {
    name: 'simplex4d (d/dw, value on the time axis)',
    modules: ['noise/simplex4d'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_simplex4d(p, seed).gradient.w, mp_simplex4d(vec4f(p.xyz, 0.25 * p.w), seed).value, 0.0, 0.0);',
    ref: (p, seed) => [mp.simplex4d(p[0]!, p[1]!, p[2]!, p[3]!, seed)[4], mp.simplex4d(p[0]!, p[1]!, p[2]!, Math.fround(0.25 * p[3]!), seed)[0], 0, 0],
  },
  {
    name: 'mod, pulse, pulse_train, boxstep',
    modules: ['math/shape'],
    kind: 'float',
    input: 'point',
    // The pulse and the train use exactly representable arguments, so both sides compare the same numbers.
    body: 'o = vec4f(mp_mod(p.x, 3.0), mp_pulse(-2.0, 5.0, p.y), mp_pulse_train(p.z, 4.0, 0.25), mp_boxstep(-3.0, 7.0, p.w));',
    ref: (p) => [mp.mod(p[0]!, 3), mp.pulse(-2, 5, p[1]!), mp.pulseTrain(p[2]!, 4, 0.25), mp.boxstep(-3, 7, p[3]!)],
    // mod jumps by 3 at its multiples, where f32 and f64 may round the quotient to different sides.
    guard: (ref) => [ref[0]! > 1e-3 && ref[0]! < 3 - 1e-3, true, true, true],
  },
  {
    // Samples reach just past 16, and bias and gain are defined on [0, 1] only: clamp x.
    name: 'bias, gain, gamma_correct',
    modules: ['math/shape'],
    kind: 'float',
    input: 'point',
    body: 'let x = min(abs(p.x) / 16.0, 1.0); let k = 0.0625 + 0.875 * abs(p.y) / 16.0; o = vec4f(mp_bias(k, x), mp_gain(k, x), mp_gamma_correct(0.5 + abs(p.z) / 8.0, x), 0.0);',
    ref: (p) => {
      const x = Math.min(Math.abs(p[0]!) / 16, 1);
      const k = Math.fround(0.0625 + Math.fround((0.875 * Math.abs(p[1]!)) / 16));
      return [mp.bias(k, x), mp.gain(k, x), mp.gammaCorrect(Math.fround(0.5 + Math.abs(p[2]!) / 8), x), 0];
    },
  },
  {
    name: 'bias_rational, gain_rational, remap, catmull_rom',
    modules: ['math/shape'],
    kind: 'float',
    input: 'point',
    body: 'let x = min(abs(p.x) / 16.0, 1.0); let k = 0.0625 + 0.875 * abs(p.y) / 16.0; o = vec4f(mp_bias_rational(k, x), mp_gain_rational(k, x), mp_remap(p.z, -16.0, 16.0, 2.0, 5.0), mp_catmull_rom(p.x, p.y, p.z, p.w, x));',
    ref: (p) => {
      const x = Math.min(Math.abs(p[0]!) / 16, 1);
      const k = Math.fround(0.0625 + Math.fround((0.875 * Math.abs(p[1]!)) / 16));
      return [mp.biasRational(k, x), mp.gainRational(k, x), mp.remap(p[2]!, -16, 16, 2, 5), mp.catmullRom(p[0]!, p[1]!, p[2]!, p[3]!, x)];
    },
  },
  {
    name: 'filtered_step, filtered_pulse, filtered_pulse_train',
    modules: ['math/shape'],
    kind: 'float',
    input: 'point',
    body: 'let w = 0.25 + abs(p.w) / 4.0; o = vec4f(mp_filtered_step(1.5, p.x, w), mp_filtered_pulse(-2.0, 5.0, p.y, w), mp_filtered_pulse_train(p.z, 3.0, 0.3, w), mp_filtered_pulse_train(p.x, 0.5, 0.25, 0.0));',
    ref: (p) => {
      const w = 0.25 + Math.abs(p[3]!) / 4;
      return [mp.filteredStep(1.5, p[0]!, w), mp.filteredPulse(-2, 5, p[1]!, w), mp.filteredPulseTrain(p[2]!, 3, 0.3, w), mp.filteredPulseTrain(p[0]!, 0.5, 0.25, 0)];
    },
  },
  ...bases2.flatMap(([name, fn]): Case[] => [
    {
      name: `warp_${name} (q, dq/dx)`,
      modules: [`warp/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      tol: 1e-3,
      body: `let w = mp_warp_${name}(p.xy, seed, 0.8, 0.7, 3.5, 2.0, 0.5); o = vec4f(w.q, w.jacobian[0]);`,
      ref: (p, seed) => {
        const w = mp.warp2d(fn, p[0]!, p[1]!, seed, WARP);
        return [w.x, w.y, w.jacobian[0], w.jacobian[2]];
      },
    },
    {
      name: `warp_${name} (dq/dy, stretch)`,
      modules: [`warp/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      tol: 1e-3,
      body: `let w = mp_warp_${name}(p.xy, seed, 0.8, 0.7, 3.5, 2.0, 0.5); o = vec4f(w.jacobian[1], mp_warp_stretch2(w.jacobian), 0.0);`,
      ref: (p, seed) => {
        const w = mp.warp2d(fn, p[0]!, p[1]!, seed, WARP);
        return [w.jacobian[1], w.jacobian[3], mp.warpStretch2d(w.jacobian), 0];
      },
    },
  ]),
  ...bases3.flatMap(([name, fn]): Case[] =>
    [0, 1, 2, 3].map((part): Case => ({
      name: `warp_${name} (${['q, stretch bound', 'dq/dx', 'dq/dy', 'dq/dz'][part]})`,
      modules: [`warp/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      tol: 1e-3,
      body: `let w = mp_warp_${name}(p.xyz, seed, 0.8, 0.7, 3.5, 2.0, 0.5); o = ${part === 0 ? 'vec4f(w.q, mp_warp_stretch3(w.jacobian))' : `vec4f(w.jacobian[${part - 1}], 0.0)`};`,
      ref: (p, seed) => {
        const w = mp.warp3d(fn, p[0]!, p[1]!, p[2]!, seed, WARP);
        if (part === 0) return [w.x, w.y, w.z, mp.warpStretch3d(w.jacobian)];
        const c = part - 1;
        return [w.jacobian[c]!, w.jacobian[3 + c]!, w.jacobian[6 + c]!, 0];
      },
    })),
  ),
  {
    // Three equal coordinates: the fractional lattice coordinates tie, which a cyclic ranking gets wrong.
    name: 'simplex3d on the diagonal x = y = z',
    modules: ['noise/simplex'],
    kind: 'float',
    input: 'point',
    body: 'o = mp_simplex3d(vec3f(p.x), seed);',
    ref: (p, seed) => mp.simplex3d(p[0]!, p[0]!, p[0]!, seed),
  },
  {
    name: 'simplex3d_periodic on the diagonal x = y = z',
    modules: ['noise/simplex-periodic'],
    kind: 'float',
    input: 'point',
    body: 'o = mp_simplex3d_periodic(vec3f(p.x), vec3i(3, 0, 7), seed);',
    ref: (p, seed) => mp.simplex3dPeriodic(p[0]!, p[0]!, p[0]!, 3, 0, 7, seed),
  },
  {
    name: 'simplex3d_periodic',
    modules: ['noise/simplex-periodic'],
    kind: 'float',
    input: 'point',
    body: 'o = mp_simplex3d_periodic(p.xyz, vec3i(3, 0, 7), seed);',
    ref: (p, seed) => mp.simplex3dPeriodic(p[0]!, p[1]!, p[2]!, 3, 0, 7, seed),
  },
  {
    name: 'cellular2d_periodic, cellular3d_periodic',
    modules: ['noise/cellular'],
    kind: 'float',
    input: 'point',
    body: 'let a = mp_cellular2d_periodic(p.xy, vec2i(2, 5), seed); let b = mp_cellular3d_periodic(p.xyz, vec3i(3, 1, 0), seed); o = vec4f(a.f1, a.f2, b.f1, b.f2);',
    ref: (p, seed) => {
      const a = mp.cellular2dPeriodic(p[0]!, p[1]!, 2, 5, seed);
      const b = mp.cellular3dPeriodic(p[0]!, p[1]!, p[2]!, 3, 1, 0, seed);
      return [a.f1, a.f2, b.f1, b.f2];
    },
  },
  ...bases2.flatMap(([name, fn]): Case[] => [
    {
      name: `fbm_${name}`,
      modules: [`fractal/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_fbm_${name}(p.xy, seed, 4.5, 2.0, 0.5), 0.0);`,
      ref: (p, seed) => [...mp.fbm2d(fn, p[0]!, p[1]!, seed, OCT), 0],
      tol: 1e-3,
    },
    {
      name: `ridged_${name}, damped_${name}, curl_${name}`,
      modules: [`fractal/${name}` as WgslModuleName, `curl/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_ridged_${name}(p.xy, seed, 4.5, 2.0, 0.5), mp_damped_${name}(p.xy, seed, 4.5, 2.0, 0.5), mp_curl_${name}(p.xy, seed));`,
      ref: (p, seed) => [mp.ridged2d(fn, p[0]!, p[1]!, seed, OCT), mp.damped2d(fn, p[0]!, p[1]!, seed, OCT), ...mp.curl2d(fn, p[0]!, p[1]!, seed)],
      tol: 1e-3,
    },
  ]),
  ...bases3.flatMap(([name, fn]): Case[] => [
    {
      name: `fbm_${name}`,
      modules: [`fractal/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      body: `o = mp_fbm_${name}(p.xyz, seed, 4.5, 2.0, 0.5);`,
      ref: (p, seed) => mp.fbm3d(fn, p[0]!, p[1]!, p[2]!, seed, OCT),
      tol: 1e-3,
    },
    {
      name: `ridged_${name}, damped_${name}`,
      modules: [`fractal/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_ridged_${name}(p.xyz, seed, 4.5, 2.0, 0.5), mp_damped_${name}(p.xyz, seed, 4.5, 2.0, 0.5), 0.0, 0.0);`,
      ref: (p, seed) => [mp.ridged3d(fn, p[0]!, p[1]!, p[2]!, seed, OCT), mp.damped3d(fn, p[0]!, p[1]!, p[2]!, seed, OCT), 0, 0],
      tol: 1e-3,
    },
    {
      name: `curl_${name}`,
      modules: [`curl/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      body: `o = vec4f(mp_curl_${name}(p.xyz, seed), 0.0);`,
      ref: (p, seed) => [...mp.curl3d(fn, p[0]!, p[1]!, p[2]!, seed), 0],
    },
  ]),
  ...(
    [
      ['value2d', mp.filteredValue2d],
      ['gradient2d', mp.filteredGradient2d],
    ] as [string, mp.FilteredNoise2][]
  ).flatMap(([name, fn]): Case[] => [
    {
      // The footprint runs over [0, 2]: unfiltered at 0, exact up to 1, fading to zero at 2.
      name: `filtered_${name}`,
      modules: ['noise/filtered'],
      kind: 'float',
      input: 'point',
      tol: 2e-4,
      body: `o = vec4f(mp_filtered_${name}(p.xy, abs(p.z) / 8.0, seed), 0.0);`,
      ref: (p, seed) => [...fn(p[0]!, p[1]!, Math.abs(p[2]!) / 8, seed), 0],
    },
    {
      name: `filtered_fbm_${name}`,
      modules: [`fractal-filtered/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      tol: 2e-4,
      body: `o = vec4f(mp_filtered_fbm_${name}(p.xy, abs(p.z) / 64.0, seed, 4.5, 2.0, 0.5), 0.0);`,
      ref: (p, seed) => [...mp.filteredFbm2d(fn, p[0]!, p[1]!, Math.abs(p[2]!) / 64, seed, OCT), 0],
    },
  ]),
  {
    name: 'filtered_simplex2d',
    modules: ['noise/filtered-simplex'],
    kind: 'float',
    input: 'point',
    tol: 4e-4,
    body: 'o = vec4f(mp_filtered_simplex2d(p.xy, abs(p.z) / 8.0, seed), 0.0);',
    ref: (p, seed) => [...mp.filteredSimplex2d(p[0]!, p[1]!, Math.abs(p[2]!) / 8, seed), 0],
  },
  {
    name: 'filtered_simplex3d',
    modules: ['noise/filtered-simplex'],
    kind: 'float',
    input: 'point',
    tol: 4e-4,
    body: 'o = mp_filtered_simplex3d(p.xyz, abs(p.w) / 8.0, seed);',
    ref: (p, seed) => mp.filteredSimplex3d(p[0]!, p[1]!, p[2]!, Math.abs(p[3]!) / 8, seed),
  },
  {
    name: 'filtered_fbm_simplex2d',
    modules: ['fractal-filtered/simplex2d'],
    kind: 'float',
    input: 'point',
    tol: 4e-4,
    body: 'o = vec4f(mp_filtered_fbm_simplex2d(p.xy, abs(p.z) / 64.0, seed, 4.5, 2.0, 0.5), 0.0);',
    ref: (p, seed) => [...mp.filteredFbm2d(mp.filteredSimplex2d, p[0]!, p[1]!, Math.abs(p[2]!) / 64, seed, OCT), 0],
  },
  {
    name: 'filtered_fbm_simplex3d',
    modules: ['fractal-filtered/simplex3d'],
    kind: 'float',
    input: 'point',
    tol: 4e-4,
    body: 'o = mp_filtered_fbm_simplex3d(p.xyz, abs(p.w) / 64.0, seed, 4.5, 2.0, 0.5);',
    ref: (p, seed) => mp.filteredFbm3d(mp.filteredSimplex3d, p[0]!, p[1]!, p[2]!, Math.abs(p[3]!) / 64, seed, OCT),
  },
  ...(
    [
      ['value3d', mp.filteredValue3d],
      ['gradient3d', mp.filteredGradient3d],
    ] as [string, mp.FilteredNoise3][]
  ).flatMap(([name, fn]): Case[] => [
    {
      name: `filtered_${name}`,
      modules: ['noise/filtered'],
      kind: 'float',
      input: 'point',
      tol: 2e-4,
      body: `o = mp_filtered_${name}(p.xyz, abs(p.w) / 8.0, seed);`,
      ref: (p, seed) => fn(p[0]!, p[1]!, p[2]!, Math.abs(p[3]!) / 8, seed),
    },
    {
      name: `filtered_fbm_${name}`,
      modules: [`fractal-filtered/${name}` as WgslModuleName],
      kind: 'float',
      input: 'point',
      tol: 2e-4,
      body: `o = mp_filtered_fbm_${name}(p.xyz, abs(p.w) / 64.0, seed, 4.5, 2.0, 0.5);`,
      ref: (p, seed) => mp.filteredFbm3d(fn, p[0]!, p[1]!, p[2]!, Math.abs(p[3]!) / 64, seed, OCT),
    },
  ]),
  {
    name: 'sdf sphere, box, torus, plane',
    modules: ['sdf/primitives'],
    kind: 'float',
    input: 'point',
    body: 'let q = p.xyz / 4.0; o = vec4f(mp_sdf_sphere(q, 1.2).x, mp_sdf_box(q, vec3f(1.0, 0.6, 1.4)).x, mp_sdf_torus(q, 1.3, 0.4).x, mp_sdf_plane(q, vec3f(0.6, 0.8, 0.0), 0.3).x);',
    ref: (p) => {
      const [x, y, z] = [p[0]! / 4, p[1]! / 4, p[2]! / 4];
      return [mp.sdfSphere(x, y, z, 1.2)[0], mp.sdfBox(x, y, z, 1, 0.6, 1.4)[0], mp.sdfTorus(x, y, z, 1.3, 0.4)[0], mp.sdfPlane(x, y, z, 0.6, 0.8, 0, 0.3)[0]];
    },
  },
  {
    name: 'sdf capsule, cylinder, and their bounds',
    modules: ['sdf/primitives'],
    kind: 'float',
    input: 'point',
    body: 'let q = p.xyz / 4.0; let c = mp_sdf_capsule(q, vec3f(-1.0, -0.5, 0.2), vec3f(0.8, 1.0, -0.3), 0.5); let y = mp_sdf_cylinder(q, 0.9, 1.1); o = vec4f(c.x, y.x, c.y, y.y);',
    ref: (p) => {
      const [x, y, z] = [p[0]! / 4, p[1]! / 4, p[2]! / 4];
      return [mp.sdfCapsule(x, y, z, -1, -0.5, 0.2, 0.8, 1, -0.3, 0.5)[0], mp.sdfCylinder(x, y, z, 0.9, 1.1)[0], 1, 1];
    },
  },
  {
    name: 'sdf operators: sharp and smooth',
    modules: ['sdf/primitives', 'sdf/operators'],
    kind: 'float',
    input: 'point',
    body: `let q = p.xyz / 4.0;
  let a = mp_sdf_box(q, vec3f(1.0, 0.5, 0.8));
  let b = mp_sdf_sphere(q - vec3f(0.9, 0.0, 0.0), 0.7);
  let k = abs(p.w) / 32.0;
  o = vec4f(mp_sdf_subtract(mp_sdf_union(a, b), mp_sdf_intersect(a, b)).x, mp_sdf_smooth_union(a, b, k).x, mp_sdf_smooth_intersect(a, b, k).x, mp_sdf_smooth_subtract(a, b, k).x);`,
    ref: (p) => {
      const [x, y, z] = [p[0]! / 4, p[1]! / 4, p[2]! / 4];
      const a = mp.sdfBox(x, y, z, 1, 0.5, 0.8);
      const b = mp.sdfSphere(x - 0.9, y, z, 0.7);
      const k = Math.abs(p[3]!) / 32;
      return [mp.sdfSubtract(mp.sdfUnion(a, b), mp.sdfIntersect(a, b))[0], mp.sdfSmoothUnion(a, b, k)[0], mp.sdfSmoothIntersect(a, b, k)[0], mp.sdfSmoothSubtract(a, b, k)[0]];
    },
  },
  {
    name: 'sdf round, shell, scale, displace, safe step',
    modules: ['sdf/primitives', 'sdf/operators'],
    kind: 'float',
    input: 'point',
    body: `let q = p.xyz / 4.0;
  let s = 0.5 + abs(p.w) / 8.0;
  let a = mp_sdf_shell(mp_sdf_round(mp_sdf_scale(mp_sdf_torus(q / s, 1.3, 0.4), s), 0.1), 0.05);
  let d = mp_sdf_displace(a, q.x * q.y, 0.25, 3.5);
  let u = mp_sdf_union_tight(d, vec2f(p.w / 4.0, 1.0));
  o = vec4f(a.x, d.x + u.x, d.y, mp_sdf_safe_step(d) + mp_sdf_safe_step(u));`,
    ref: (p) => {
      const [x, y, z] = [p[0]! / 4, p[1]! / 4, p[2]! / 4];
      const s = 0.5 + Math.abs(p[3]!) / 8;
      const a = mp.sdfShell(mp.sdfRound(mp.sdfScale(mp.sdfTorus(x / s, y / s, z / s, 1.3, 0.4), s), 0.1), 0.05);
      const d = mp.sdfDisplace(a, x * y, 0.25, 3.5);
      const u = mp.sdfUnionTight(d, [p[3]! / 4, 1]);
      return [a[0], d[0] + u[0], d[1], mp.sdfSafeStep(d) + mp.sdfSafeStep(u)];
    },
  },
  {
    name: 'trace step: t, radius, step, slope',
    modules: ['sdf/trace'],
    kind: 'float',
    input: 'point',
    body: `let s = MpTrace(abs(p.x), abs(p.y) / 4.0, abs(p.z) / 4.0, clamp(p.x * p.y / 64.0, -1.0, 0.9), abs(p.x) * 0.5, 0.05, MP_TRACE_MARCHING);
  let r = mp_trace_step(s, vec2f(p.w / 8.0, 1.5), 12.0, 0.01, 0.001, MP_TRACE_BETA);
  o = vec4f(r.t, r.radius, r.step, r.slope);`,
    ref: (p) => {
      const r = traceCase(p);
      return [r.t, r.radius, r.step, r.slope];
    },
  },
  {
    name: 'trace step: best sample and status',
    modules: ['sdf/trace'],
    kind: 'float',
    input: 'point',
    body: `let s = MpTrace(abs(p.x), abs(p.y) / 4.0, abs(p.z) / 4.0, clamp(p.x * p.y / 64.0, -1.0, 0.9), abs(p.x) * 0.5, 0.05, MP_TRACE_MARCHING);
  let r = mp_trace_step(s, vec2f(p.w / 8.0, 1.5), 12.0, 0.01, 0.001, MP_TRACE_BETA);
  let b = mp_trace_begin(p.x);
  o = vec4f(r.best_t, r.best_ratio, f32(r.status), b.t + b.slope + f32(b.status));`,
    ref: (p) => {
      const r = traceCase(p);
      return [r.bestT, r.bestRatio, r.status, Math.fround(p[0]!) - 1];
    },
  },
  {
    name: 'sphere trace of a blended scene, 48 steps',
    modules: ['sdf/primitives', 'sdf/operators', 'sdf/trace'],
    kind: 'float',
    input: 'point',
    body: `let origin = 5.0 * normalize(p.xyz + vec3f(0.013, 0.021, 0.017));
  let direction = normalize(vec3f(p.w, p.x, p.y) / 64.0 - origin);
  var s = mp_trace_begin(0.0);
  var n = 0.0;
  for (var i = 0; i < 48 && s.status == MP_TRACE_MARCHING; i++) {
    let q = origin + s.t * direction;
    s = mp_trace_step(s, mp_sdf_smooth_union(mp_sdf_box(q, vec3f(1.0, 0.5, 0.8)), mp_sdf_sphere(q - vec3f(0.9, 0.0, 0.0), 0.7), 0.3), 12.0, 0.0, 0.001, MP_TRACE_BETA);
    n += 1.0;
  }
  o = vec4f(s.t, f32(s.status), n, s.radius);`,
    ref: (p) => {
      const n = Math.hypot(p[0]! + 0.013, p[1]! + 0.021, p[2]! + 0.017);
      const o = [(5 * (p[0]! + 0.013)) / n, (5 * (p[1]! + 0.021)) / n, (5 * (p[2]! + 0.017)) / n];
      const d = [p[3]! / 64 - o[0]!, p[0]! / 64 - o[1]!, p[1]! / 64 - o[2]!];
      const dn = Math.hypot(d[0]!, d[1]!, d[2]!);
      const s = mp.sphereTrace((x, y, z) => mp.sdfSmoothUnion(mp.sdfBox(x, y, z, 1, 0.5, 0.8), mp.sdfSphere(x - 0.9, y, z, 0.7), 0.3), o[0]!, o[1]!, o[2]!, d[0]! / dn, d[1]! / dn, d[2]! / dn, { tMax: 12, epsilon: 0.001, maxSteps: 48 });
      return [s.t, s.status, s.steps, s.radius];
    },
  },
  {
    name: 'lod_octaves',
    modules: ['fractal/lod'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_lod_octaves(abs(p.x) * 0.01 + 0.001, 2.0, 8.0), mp_lod_octaves(0.0, 2.0, 8.0), 0.0, 0.0);',
    ref: (p) => [mp.lodOctaves(Math.abs(p[0]!) * 0.01 + 0.001, 2, 8), 8, 0, 0],
  },
  {
    name: 'lod_octaves_band, fractal_amplitude',
    modules: ['fractal/lod'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_lod_octaves_band(abs(p.x) * 0.01 + 0.001, 2.0, 8.0, MP_BAND_EDGE_SIMPLEX), mp_lod_octaves_band(abs(p.y) * 0.01 + 0.001, 1.9, 7.5, MP_BAND_EDGE_VALUE), mp_fractal_amplitude(abs(p.z) * 2.0, 0.5), mp_fractal_amplitude(abs(p.w) * 2.0, 0.65));',
    ref: (p) => [
      mp.lodOctaves(Math.abs(p[0]!) * 0.01 + 0.001, 2, 8, mp.BAND_EDGE_SIMPLEX),
      mp.lodOctaves(Math.abs(p[1]!) * 0.01 + 0.001, 1.9, 7.5, mp.BAND_EDGE_VALUE),
      mp.fractalAmplitude(Math.abs(p[2]!) * 2, 0.5),
      mp.fractalAmplitude(Math.abs(p[3]!) * 2, 0.65),
    ],
  },
  {
    name: 'sdf normal and ambient occlusion of a blended scene',
    modules: ['sdf/primitives', 'sdf/operators', 'sdf/light'],
    kind: 'float',
    input: 'point',
    body: `let q = p.xyz / 6.0;
  var d = vec4f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let s = q + 0.01 * mp_sdf_normal_offset(i);
    d[i] = mp_sdf_smooth_union(mp_sdf_box(s, vec3f(1.0, 0.5, 0.8)), mp_sdf_sphere(s - vec3f(0.9, 0.0, 0.0), 0.7), 0.3).x;
  }
  let n = mp_sdf_normal(d);
  var occlusion = 0.0;
  for (var i = 0u; i < MP_SDF_AO_SAMPLES; i++) {
    let s = q + mp_sdf_ao_distance(i, 0.6) * n;
    occlusion = mp_sdf_ao_add(occlusion, i, mp_sdf_smooth_union(mp_sdf_box(s, vec3f(1.0, 0.5, 0.8)), mp_sdf_sphere(s - vec3f(0.9, 0.0, 0.0), 0.7), 0.3), 0.6);
  }
  o = vec4f(n, 1.0 - occlusion);`,
    ref: (p) => {
      const scene = (x: number, y: number, z: number) => mp.sdfSmoothUnion(mp.sdfBox(x, y, z, 1, 0.5, 0.8), mp.sdfSphere(x - 0.9, y, z, 0.7), 0.3);
      const [x, y, z] = [p[0]! / 6, p[1]! / 6, p[2]! / 6];
      const n = mp.sdfNormal(scene, x, y, z, 0.01);
      return [n[0], n[1], n[2], mp.sdfAmbientOcclusion(scene, x, y, z, n[0], n[1], n[2], 0.6)];
    },
  },
  {
    name: 'soft shadow of a ball, 48 steps',
    modules: ['sdf/primitives', 'sdf/light'],
    kind: 'float',
    input: 'point',
    body: `let origin = vec3f(p.x / 4.0, 0.0, p.z / 4.0);
  let direction = normalize(vec3f(p.y / 64.0, 1.0, p.w / 64.0));
  var s = mp_shadow_begin(0.01);
  var n = 0.0;
  for (var i = 0; i < 48 && s.status == MP_TRACE_MARCHING; i++) {
    s = mp_shadow_step(s, mp_sdf_sphere(origin + s.t * direction - vec3f(0.0, 2.0, 0.0), 1.0), 10.0, 8.0, 0.0001);
    n += 1.0;
  }
  o = vec4f(min(s.light, 1.0), f32(s.status), n, s.t);`,
    ref: (p) => {
      const d = [p[1]! / 64, 1, p[3]! / 64];
      const l = Math.hypot(d[0]!, d[1]!, d[2]!);
      let s = mp.shadowBegin(0.01);
      let n = 0;
      for (let i = 0; i < 48 && s.status === mp.TRACE_MARCHING; i++) {
        s = mp.shadowStep(s, mp.sdfSphere(p[0]! / 4 + (s.t * d[0]!) / l, (s.t * d[1]!) / l - 2, p[2]! / 4 + (s.t * d[2]!) / l, 1), 10, 8, 0.0001);
        n++;
      }
      return [Math.min(s.light, 1), s.status, n, s.t];
    },
  },
  {
    name: 'repeat, stretch, warp bound',
    modules: ['sdf/primitives', 'sdf/operators', 'sdf/domain'],
    kind: 'float',
    input: 'point',
    body: `let q = p.xyz / 3.0;
  let period = vec3f(2.0, 0.0, 2.5);
  var d = vec2f(1e20, 1.0);
  for (var k = 0u; k < 8u; k++) {
    d = mp_sdf_union(d, mp_sdf_capsule(mp_repeat_local(q, period, k), vec3f(0.2, 0.1, 0.3), vec3f(0.7, 0.6, -0.1), 0.25));
  }
  let c = mp_repeat_cell(q, period, 5u);
  let e = mp_sdf_stretch(mp_sdf_sphere(q / vec3f(2.0, 0.5, 1.25), 1.0), vec3f(2.0, 0.5, 1.25));
  o = vec4f(d.x, c.x + 10.0 * c.z, e.x, mp_sdf_warp(e, mp_warp_stretch_bound(3.0, 0.25, abs(p.w), 7.8027)).y);`,
    ref: (p) => {
      const [x, y, z] = [p[0]! / 3, p[1]! / 3, p[2]! / 3];
      const d = mp.sdfRepeat((a, b, c) => mp.sdfCapsule(a, b, c, 0.2, 0.1, 0.3, 0.7, 0.6, -0.1, 0.25), x, y, z, 2, 0, 2.5);
      const c = mp.repeatCandidate(x, y, z, 2, 0, 2.5, 5);
      const e = mp.sdfStretch(mp.sdfSphere(x / 2, y / 0.5, z / 1.25, 1), 2, 0.5, 1.25);
      return [d[0], c.ix + 10 * c.iz, e[0], mp.sdfWarp(e, mp.warpStretchBound(3, 0.25, Math.abs(p[3]!), 7.8027))[1]];
    },
  },
  {
    name: 'value2d_split, gradient2d_split far from the origin',
    modules: ['noise/value', 'noise/gradient'],
    kind: 'float',
    input: 'point',
    body: 'let c = vec2i(p.xy * 1e8); let f = abs(p.yz) / 16.0; o = vec4f(mp_value2d_split(c, f, seed).xy, mp_gradient2d_split(c, f, seed).xz);',
    ref: (p, seed) => {
      const c = [0, 1, 2].map((k) => Math.trunc(Math.fround(p[k]! * 1e8)) | 0);
      const f = [1, 2, 3].map((k) => Math.abs(p[k]!) / 16);
      const v = mp.value2dSplit(c[0]!, c[1]!, f[0]!, f[1]!, seed);
      const g = mp.gradient2dSplit(c[0]!, c[1]!, f[0]!, f[1]!, seed);
      return [v[0], v[1], g[0], g[2]];
    },
  },
  {
    name: 'value3d_split, gradient3d_split far from the origin',
    modules: ['noise/value', 'noise/gradient'],
    kind: 'float',
    input: 'point',
    body: 'let c = vec3i(p.xyz * 1e8); let f = abs(p.yzw) / 16.0; o = vec4f(mp_value3d_split(c, f, seed).xw, mp_gradient3d_split(c, f, seed).xy);',
    ref: (p, seed) => {
      const c = [0, 1, 2].map((k) => Math.trunc(Math.fround(p[k]! * 1e8)) | 0);
      const f = [1, 2, 3].map((k) => Math.abs(p[k]!) / 16);
      const v = mp.value3dSplit(c[0]!, c[1]!, c[2]!, f[0]!, f[1]!, f[2]!, seed);
      const g = mp.gradient3dSplit(c[0]!, c[1]!, c[2]!, f[0]!, f[1]!, f[2]!, seed);
      return [v[0], v[3], g[0], g[1]];
    },
  },
  {
    name: 'split, split_normalize, split_scale',
    modules: ['noise/split'],
    kind: 'float',
    input: 'point',
    body: `let a = mp_split2(p.xy * 1000.0);
  let b = mp_split_normalize2(vec2i(p.zw * 1e8), p.xy);
  let c = mp_split_scale2(vec2i(p.xy * 1e8), abs(p.zw) / 16.0, 7u);
  o = vec4f(f32(a.cell.x & 1023) + a.f.x, f32(b.cell.y & 1023) + b.f.y, f32(c.cell.x & 1023) + c.f.x, f32(c.cell.y & 1023) + c.f.y);`,
    ref: (p) => {
      const a = mp.split(Math.fround(p[0]! * 1000));
      const b = mp.splitNormalize(Math.trunc(Math.fround(p[3]! * 1e8)) | 0, p[1]!);
      const cx = mp.splitScale(Math.trunc(Math.fround(p[0]! * 1e8)) | 0, Math.abs(p[2]!) / 16, 7);
      const cy = mp.splitScale(Math.trunc(Math.fround(p[1]! * 1e8)) | 0, Math.abs(p[3]!) / 16, 7);
      return [(a[0] & 1023) + a[1], (b[0] & 1023) + b[1], (cx[0] & 1023) + cx[1], (cy[0] & 1023) + cy[1]];
    },
  },
  {
    name: 'fbm_gradient2d_split, fbm_value3d_split far from the origin',
    modules: ['fractal-split/gradient2d', 'fractal-split/value3d'],
    kind: 'float',
    input: 'point',
    tol: 1e-3,
    body: 'let c = vec3i(p.xyz * 1e8); let f = abs(p.yzw) / 16.0; o = vec4f(mp_fbm_gradient2d_split(c.xy, f.xy, seed, 6.5, 0.5).xy, mp_fbm_value3d_split(c, f, seed, 5.0, 0.6).xw);',
    ref: (p, seed) => {
      const c = [0, 1, 2].map((k) => Math.trunc(Math.fround(p[k]! * 1e8)) | 0);
      const f = [1, 2, 3].map((k) => Math.abs(p[k]!) / 16);
      const a = mp.fbmSplit2d(mp.gradient2dSplit, c[0]!, c[1]!, f[0]!, f[1]!, seed, 6.5, 0.5);
      const b = mp.fbmSplit3d(mp.value3dSplit, c[0]!, c[1]!, c[2]!, f[0]!, f[1]!, f[2]!, seed, 5, 0.6);
      return [a[0], a[1], b[0], b[3]];
    },
  },
  {
    name: 'gradient bounds, fbm_gradient_bound',
    modules: ['noise/bounds', 'fractal/lod'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_fbm_gradient_bound(MP_GRADIENT_BOUND_SIMPLEX3D, abs(p.x) * 0.5, 2.0, 0.5), mp_fbm_gradient_bound(MP_GRADIENT_BOUND_VALUE, abs(p.y) * 0.5, 1.9, 0.65), MP_GRADIENT_BOUND_GRADIENT2D + MP_GRADIENT_BOUND_GRADIENT3D, MP_GRADIENT_BOUND_SIMPLEX2D);',
    ref: (p) => [
      mp.fbmGradientBound(mp.GRADIENT_BOUND_SIMPLEX3D, Math.abs(p[0]!) * 0.5, 2, 0.5),
      mp.fbmGradientBound(mp.GRADIENT_BOUND_VALUE, Math.abs(p[1]!) * 0.5, 1.9, 0.65),
      mp.GRADIENT_BOUND_GRADIENT2D + mp.GRADIENT_BOUND_GRADIENT3D,
      mp.GRADIENT_BOUND_SIMPLEX2D,
    ],
  },
  {
    name: 'gabor2d, gabor2d_iso',
    modules: ['sparse/gabor'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_gabor2d(p.xy, seed, 3.0, vec2f(0.6, 0.8), 1.25, 6u), mp_gabor2d_iso(p.xy, seed, 3.0, 1.25, 6u), 0.0, 0.0);',
    ref: (p, seed) => [mp.gabor2d(p[0]!, p[1]!, seed, { ...GAB, direction: DIR }), mp.gabor2d(p[0]!, p[1]!, seed, GAB), 0, 0],
    tol: 2e-3,
  },
  {
    name: 'phasor2d',
    modules: ['sparse/gabor'],
    kind: 'float',
    input: 'point',
    body: 'o = vec4f(mp_phasor2d(p.xy, seed, 3.0, vec2f(0.6, 0.8), 1.25, 6u), 0.0);',
    ref: (p, seed) => [...mp.phasor2d(p[0]!, p[1]!, seed, { ...GAB, direction: DIR }), 0],
    tol: 2e-3,
    // The unit phasor is ill-conditioned where the magnitude is near zero.
    guard: (r) => [r[2]! > 0.05, r[2]! > 0.05, true, true],
  },
];
