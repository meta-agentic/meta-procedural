import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wgsl, wgslModule, wgslModuleNames } from '../src/index.ts';
import type { WgslModuleName } from '../src/index.ts';

const declared = (source: string): string[] => [...source.matchAll(/^(?:fn|struct|const|alias|var(?:<[^>]*>)?)\s+([A-Za-z_]\w*)/gm)].map((m) => m[1]!);

test('the module table lists the bases, and a fractal and a curl per basis', () => {
  const names = wgslModuleNames();
  for (const n of ['hash/pcg', 'hash/unit', 'noise/value', 'noise/gradient', 'noise/simplex', 'noise/cellular', 'sparse/gabor', 'fractal/lod']) assert.ok(names.includes(n as WgslModuleName), n);
  for (const b of ['value2d', 'gradient2d', 'simplex2d', 'value3d', 'gradient3d', 'simplex3d']) {
    assert.ok(names.includes(`fractal/${b}` as WgslModuleName));
    assert.ok(names.includes(`curl/${b}` as WgslModuleName));
  }
});

test('wgsl() emits dependencies first and every module once', () => {
  const src = wgsl('fractal/simplex3d', 'curl/simplex3d', 'noise/simplex');
  const order = [...src.matchAll(/^\/\/ ---- meta-procedural: (.+) ----$/gm)].map((m) => m[1]);
  assert.deepEqual(order, ['hash/pcg', 'hash/unit', 'noise/simplex', 'fractal/simplex3d', 'curl/simplex3d']);
});

test('every module links, and no two modules declare the same name', () => {
  const all = wgsl(...wgslModuleNames());
  const names = declared(all);
  assert.ok(names.length > 40);
  assert.equal(new Set(names).size, names.length, `duplicates: ${names.filter((n, i) => names.indexOf(n) !== i)}`);
  for (const n of wgslModuleNames()) {
    for (const r of wgslModule(n).requires) assert.ok(wgslModuleNames().includes(r as WgslModuleName), `${n} requires unknown ${r}`);
  }
});

test('every declared identifier is in the library namespace', () => {
  for (const name of declared(wgsl(...wgslModuleNames()))) assert.match(name, /^(mp_|Mp|MP_)/);
});

test('no module uses the built-ins the determinism contract rules out', () => {
  // sin, cos, tan, pow and the like are only loosely specified in WGSL; the
  // lattice noises must agree across implementations to a few ULP. exp is
  // allowed in the sparse-convolution module alone, log in fractal/lod alone.
  // math/shape may use pow and log, in Perlin's bias, gain and gamma only:
  // they are powers by definition, and the rational forms beside them are the
  // deterministic alternative.
  for (const n of wgslModuleNames()) {
    const code = wgslModule(n).source.replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\b(sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|exp2|log2)\s*\(/, n);
    if (n !== 'math/shape') assert.doesNotMatch(code, /\bpow\s*\(/, n);
    if (n !== 'sparse/gabor') assert.doesNotMatch(code, /\bexp\s*\(/, n);
    if (n !== 'fractal/lod' && n !== 'math/shape') assert.doesNotMatch(code, /\blog\s*\(/, n);
  }
  // Inside math/shape, only those three functions may call them.
  const shape = wgslModule('math/shape').source.replace(/\/\/.*$/gm, '');
  for (const fn of shape.split(/(?=^fn )/m)) {
    if (/\b(pow|log)\s*\(/.test(fn)) assert.match(fn, /^fn mp_(bias|gamma_correct)\(/, fn.slice(0, 40));
  }
});

test('an unknown module is an error', () => {
  assert.throws(() => wgsl('noise/nope' as WgslModuleName), /unknown WGSL module "noise\/nope"/);
  assert.throws(() => wgslModule('nope' as WgslModuleName), /unknown WGSL module/);
});

test('src/generated/wgsl-modules.ts is up to date with wgsl/', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build-wgsl.mjs', import.meta.url)), '--check'], { stdio: 'pipe' });
});
