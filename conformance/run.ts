/**
 * WGSL <-> TypeScript conformance: runs every case in conformance/cases.ts on
 * the GPU and compares with the reference. By default the GPU is SwiftShader in
 * headless Chromium; MP_GPU=hardware uses the machine's own GPU (see gpu.ts).
 */
import { cases } from './cases.ts';
import { openGpu } from './gpu.ts';
import { COUNT, SEEDS, inputs, shader } from './harness.ts';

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
