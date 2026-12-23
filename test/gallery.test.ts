import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILES, galleryShader } from '../docs/.vitepress/theme/gallery-shader.ts';

test('every gallery tile names a function that its shader calls', () => {
  const shader = galleryShader();
  // The gallery's own code: everything after the library modules, tile helpers included.
  const layout = shader.slice(shader.indexOf('struct Params'));
  for (const [k, tile] of TILES.entries()) {
    assert.ok(tile.name.length > 0, `tile ${k + 1} has no name`);
    assert.ok(new RegExp(`\\b${tile.fn}\\(`).test(layout), `tile ${k + 1} (${tile.name}): ${tile.fn} is not called by the gallery shader`);
  }
});
