/**
 * What the conformance run and the benchmark share: the sample inputs of a
 * case and the compute shader that evaluates it.
 */
import { pcg4d, wgsl } from '../src/index.ts';
import type { Case } from './cases.ts';

export const COUNT = 4096;
export const SEEDS = [0, 1, 0x9e3779b9];

export function inputs(kind: Case['input'], count = COUNT): Uint32Array {
  const u = new Uint32Array(count * 4);
  if (kind === 'int') {
    for (let i = 0; i < count; i++) u.set(pcg4d(i, 17, 4242, 7), i * 4);
    // Edge patterns: zero, all ones, sign bit, small negatives as i32.
    u.set([0, 0, 0, 0, 0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff, 0x80000000, 0x7fffffff, 1, 0xfffffffe], 0);
    return u;
  }
  const f = new Float32Array(u.buffer);
  for (let i = 0; i < count; i++) {
    const h = pcg4d(i, 99, 1234, 5);
    for (let c = 0; c < 4; c++) {
      let v = ((h[c]! >>> 8) / 16777216) * 32 - 16;
      if (i % 8 === 1) v = Math.round(v); // lattice points
      if (i % 8 === 2) v = Math.round(v) + 0.5; // cell centres
      if (i % 8 === 3) v = Math.round(v) - 1 / 1024; // just below a lattice plane
      f[i * 4 + c] = v;
    }
  }
  return u;
}

export function shader(c: Case, seed: number): string {
  return `${wgsl(...c.modules)}
@group(0) @binding(0) var<storage, read> mp_in: array<vec4u>;
@group(0) @binding(1) var<storage, read_write> mp_out: array<vec4u>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  if (idx >= arrayLength(&mp_in)) {
    return;
  }
  let pu = mp_in[idx];
  let p = bitcast<vec4f>(pu);
  let seed = ${seed >>> 0}u;
  var o = vec4f(0.0);
  var ou = vec4u(0u);
  ${c.body}
  mp_out[idx] = ${c.kind === 'float' ? 'bitcast<vec4u>(o)' : 'ou'};
}
`;
}
