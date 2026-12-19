/**
 * Per-function timings: every conformance case, evaluated over 2^20 samples
 * (one seed), timed on the GPU. Prints nanoseconds per sample and the
 * equivalent samples per second. MP_GPU=hardware times the machine's own GPU;
 * the default, SwiftShader, only checks that the benchmark runs.
 *
 *   MP_GPU=hardware npm run bench
 *   MP_GPU=hardware npm run bench -- --markdown   (a table for the docs)
 */
import { cases } from './cases.ts';
import { HARDWARE, openGpu } from './gpu.ts';
import { inputs, shader } from './harness.ts';

const SAMPLES = HARDWARE ? 1 << 20 : 1 << 14;
const REPEATS = HARDWARE ? 20 : 2;
const markdown = process.argv.includes('--markdown');

const gpu = await openGpu();
const rows: [string, number][] = [];
try {
  for (const c of cases) {
    const ms = await gpu.time(shader(c, 1), inputs(c.input, SAMPLES), REPEATS);
    rows.push([c.name, (ms * 1e6) / SAMPLES]);
    if (!markdown) console.log(`${c.name.padEnd(48)} ${((ms * 1e6) / SAMPLES).toFixed(3).padStart(9)} ns/sample`);
  }
} finally {
  await gpu.close();
}
if (markdown) {
  console.log(`Adapter: ${gpu.adapter}. ${SAMPLES} samples per dispatch, ${REPEATS} dispatches, wall clock from submission to completion; each case evaluates the functions in its name for one sample.\n`);
  console.log('| Case | ns per sample | Samples per second |');
  console.log('|---|---|---|');
  for (const [name, ns] of rows) console.log(`| ${name} | ${ns.toFixed(3)} | ${(1e9 / ns / 1e6).toFixed(0)} M |`);
} else {
  console.log(`\nadapter: ${gpu.adapter}; ${SAMPLES} samples, ${REPEATS} dispatches each${HARDWARE ? '' : ' (SwiftShader: a smoke test, not a measurement)'}`);
}
