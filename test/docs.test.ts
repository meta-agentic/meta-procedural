/**
 * The documentation follows the code: every public function, constant and WGSL
 * module appears in the site's function reference, and the changelog page
 * includes CHANGELOG.md. A change that adds one without documenting it fails here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as mp from '../src/index.ts';

const root = new URL('../', import.meta.url);
const reference = readFileSync(new URL('docs/functions.md', root), 'utf8');

test('every TypeScript export is in the function reference', () => {
  const missing = Object.keys(mp).filter((name) => !new RegExp('`' + name + '\\b').test(reference));
  assert.deepEqual(missing, [], `add to docs/functions.md: ${missing.join(', ')}`);
});

test('every WGSL module is in the function reference', () => {
  const templated = (name: string): string => name.replace(/^(fractal|fractal-filtered|fractal-split|curl|warp)\/(value|gradient|simplex)[23]d$/, '$1/<basis>');
  const missing = mp.wgslModuleNames().map(templated).filter((name) => !reference.includes('`' + name + '`'));
  assert.deepEqual([...new Set(missing)], [], `add to docs/functions.md: ${missing.join(', ')}`);
});

test('the changelog page includes CHANGELOG.md', () => {
  assert.match(readFileSync(new URL('docs/changelog.md', root), 'utf8'), /<!--@include: \.\.\/CHANGELOG\.md-->/);
});
