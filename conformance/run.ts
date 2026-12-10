/**
 * WGSL <-> TypeScript conformance: runs every case in conformance/cases.ts on
 * the GPU (headless Chromium, SwiftShader) and compares with the reference.
 */
import { pcg4d, wgsl } from '../src/index.ts';
import { cases } from './cases.ts';
import type { Case } from './cases.ts';
import { openGpu } from './gpu.ts';

const COUNT = 4096;
const SEEDS = [0, 1, 0x9e3779b9];

function inputs(kind: Case['input']): Uint32Array {
  const u = new Uint32Array(COUNT * 4);
  if (kind === 'int') {
    for (let i = 0; i < COUNT; i++) u.set(pcg4d(i, 17, 4242, 7), i * 4);
    // Edge patterns: zero, all ones, sign bit, small negatives as i32.
    u.set([0, 0, 0, 0, 0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff, 0x80000000, 0x7fffffff, 1, 0xfffffffe], 0);
    return u;
  }
  const f = new Float32Array(u.buffer);
  for (let i = 0; i < COUNT; i++) {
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

function shader(c: Case, seed: number): string {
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

const gpu = await openGpu();
console.log(`adapter: ${gpu.adapter}`);
console.log(`${cases.length} cases x ${SEEDS.length} seeds x ${COUNT} samples\n`);
let failed = 0;
try {
  for (const c of cases) {
    const input = inputs(c.input);
    const inF = new Float32Array(input.buffer);
    const tol = c.tol ?? 1e-4;
    let mismatches = 0;
    let maxErr = 0;
    let first = '';
    for (const seed of SEEDS) {
      const out = await gpu.run(shader(c, seed), input);
      const outF = new Float32Array(out.buffer);
      for (let i = 0; i < COUNT; i++) {
        const p = c.input === 'int' || c.kind === 'uint' ? Array.from(input.subarray(i * 4, i * 4 + 4)) : Array.from(inF.subarray(i * 4, i * 4 + 4));
        const ref = c.ref(p, seed);
        const guard = c.guard?.(ref);
        for (let k = 0; k < 4; k++) {
          if (guard && !guard[k]) continue;
          let bad: boolean;
          let got: number;
          if (c.kind === 'uint') {
            got = out[i * 4 + k]!;
            bad = got !== ref[k]! >>> 0;
          } else {
            got = outF[i * 4 + k]!;
            const err = Math.abs(got - ref[k]!) / (1 + Math.abs(ref[k]!));
            if (!(err <= maxErr)) maxErr = Number.isNaN(err) ? Infinity : err;
            bad = !(err <= tol);
          }
          if (bad) {
            mismatches++;
            if (!first) first = `seed ${seed} sample ${i} [${p.join(', ')}] component ${k}: gpu ${got}, reference ${ref[k]}`;
          }
        }
      }
    }
    const detail = c.kind === 'uint' ? 'bit-exact' : `max error ${maxErr.toExponential(2)} (tolerance ${tol.toExponential(0)})`;
    if (mismatches === 0) {
      console.log(`ok    ${c.name}: ${detail}`);
    } else {
      failed++;
      console.log(`FAIL  ${c.name}: ${mismatches} mismatches, ${detail}\n      first: ${first}`);
    }
  }
} finally {
  await gpu.close();
}
console.log(failed === 0 ? `\nall ${cases.length} cases pass` : `\n${failed} of ${cases.length} cases FAILED`);
process.exit(failed === 0 ? 0 : 1);
