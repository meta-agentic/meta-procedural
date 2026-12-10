import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curl2d, curl3d, gradient2d, gradient3d, simplex2d, simplex3d, value2d, value3d } from '../src/index.ts';
import { rng, uniform } from './util.ts';

test('curl2d is divergence-free', () => {
  const r = rng(60);
  const h = 1e-5;
  for (const basis of [value2d, gradient2d, simplex2d]) {
    let scale = 0;
    for (let i = 0; i < 2000; i++) {
      const x = uniform(r, -30, 30);
      const y = uniform(r, -30, 30);
      const div = (curl2d(basis, x + h, y, 1)[0] - curl2d(basis, x - h, y, 1)[0] + curl2d(basis, x, y + h, 1)[1] - curl2d(basis, x, y - h, 1)[1]) / (2 * h);
      assert.ok(Math.abs(div) < 1e-4, `divergence ${div}`);
      scale = Math.max(scale, Math.hypot(...curl2d(basis, x, y, 1)));
    }
    assert.ok(scale > 0.5, 'the field is not trivially zero');
  }
});

test('curl3d is divergence-free', () => {
  const r = rng(61);
  const h = 1e-5;
  for (const basis of [value3d, gradient3d, simplex3d]) {
    let scale = 0;
    for (let i = 0; i < 2000; i++) {
      const x = uniform(r, -30, 30);
      const y = uniform(r, -30, 30);
      const z = uniform(r, -30, 30);
      const div =
        (curl3d(basis, x + h, y, z, 1)[0] - curl3d(basis, x - h, y, z, 1)[0] + curl3d(basis, x, y + h, z, 1)[1] - curl3d(basis, x, y - h, z, 1)[1] + curl3d(basis, x, y, z + h, 1)[2] - curl3d(basis, x, y, z - h, 1)[2]) /
        (2 * h);
      assert.ok(Math.abs(div) < 1e-4, `divergence ${div}`);
      scale = Math.max(scale, Math.hypot(...curl3d(basis, x, y, z, 1)));
    }
    assert.ok(scale > 0.5, 'the field is not trivially zero');
  }
});
