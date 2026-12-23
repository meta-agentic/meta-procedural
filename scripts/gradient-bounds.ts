/**
 * Derives the gradient bound of each lattice noise: the largest length its
 * gradient can have, for any values at the lattice points. Prints the table of
 * docs/adr/0006-distance-fields.md and the constants of src/noise/bounds.ts.
 *
 * A noise is linear in the data at its lattice points: a value in [-1, 1] for
 * value noise, a unit vector for gradient and simplex noise. So is its
 * derivative along a direction e:
 *
 *   e . grad n = sum_i  d_i . c_i(e, f)
 *
 * with d_i the datum at corner i and c_i a coefficient that depends only on e
 * and on the position f in the cell. Each datum can be chosen independently,
 * so the supremum over all lattice data is sum_i |c_i|, and the gradient bound
 * is the maximum of that sum over f and e. That maximum has three parameters
 * in 2D and five in 3D; it is found here by sampling and pattern search. The
 * hashed data of a real seed are one choice among all data, so no seed and no
 * point can exceed it.
 *
 * Run: npm run bounds
 */
import { fade, fadeD } from '../src/noise/value.ts';
import { SIMPLEX2_SCALE, SIMPLEX3_SCALE } from '../src/noise/simplex.ts';

type Objective = (p: number[]) => number;

const dir2 = (a: number): number[] => [Math.cos(a), Math.sin(a)];
const dir3 = (a: number, b: number): number[] => [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)];
const clamp01 = (t: number): number => Math.min(Math.max(t, 0), 1);

/** The corners of the unit cell in d dimensions, with weight and weight gradient at f. */
function corners(f: number[]): { offset: number[]; w: number; dw: number[] }[] {
  const d = f.length;
  const out = [];
  for (let c = 0; c < 1 << d; c++) {
    const bit = (k: number): number => (c >> k) & 1;
    const wk = f.map((t, k) => (bit(k) ? fade(t) : 1 - fade(t)));
    const dk = f.map((t, k) => (bit(k) ? fadeD(t) : -fadeD(t)));
    const w = wk.reduce((a, b) => a * b, 1);
    const dw = f.map((_, k) => wk.reduce((a, b, j) => a * (j === k ? dk[k]! : b), 1));
    out.push({ offset: f.map((t, k) => t - bit(k)), w, dw });
  }
  return out;
}

const dot = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + v * b[i]!, 0);
const len = (a: number[]): number => Math.sqrt(dot(a, a));

/** Value noise: the datum is a scalar in [-1, 1], its coefficient e . grad w_i. */
const valueBound = (f: number[], e: number[]): number => corners(f).reduce((s, c) => s + Math.abs(dot(e, c.dw)), 0);

/** Gradient noise: n = S sum w_i g_i . (f - corner_i), so c_i = (e . grad w_i)(f - corner_i) + w_i e. */
const gradientBound = (f: number[], e: number[], scale: number): number =>
  scale * corners(f).reduce((s, c) => s + len(c.offset.map((o, k) => dot(e, c.dw) * o + c.w * e[k]!)), 0);

/** Simplex noise: n = S sum t_i^4 g_i . p_i with t_i = 1/2 - |p_i|^2, so c_i = t^4 e - 8 t^3 (e . p_i) p_i. */
function simplexBound(offsets: number[][], e: number[], scale: number): number {
  let s = 0;
  for (const p of offsets) {
    const t = 0.5 - dot(p, p);
    if (t > 0) s += len(p.map((v, k) => t ** 4 * e[k]! - 8 * t ** 3 * dot(e, p) * v));
  }
  return scale * s;
}

/** The offsets to the three corners of the simplex that holds (x, y), as simplex2d computes them. */
function simplexOffsets2(x: number, y: number): number[][] {
  const F2 = 0.3660254037844386;
  const G2 = 0.21132486540518713;
  const s = (x + y) * F2;
  const fi = Math.floor(x + s);
  const fj = Math.floor(y + s);
  const t = (fi + fj) * G2;
  const x0 = x - (fi - t);
  const y0 = y - (fj - t);
  const i1 = x0 >= y0 ? 1 : 0;
  return [
    [x0, y0],
    [x0 - i1 + G2, y0 - (1 - i1) + G2],
    [x0 - 1 + 2 * G2, y0 - 1 + 2 * G2],
  ];
}

/** The same in 3D, as simplex3d computes them. */
function simplexOffsets3(x: number, y: number, z: number): number[][] {
  const G3 = 1 / 6;
  const s = (x + y + z) / 3;
  const fi = Math.floor(x + s);
  const fj = Math.floor(y + s);
  const fk = Math.floor(z + s);
  const t = (fi + fj + fk) * G3;
  const p = [x - (fi - t), y - (fj - t), z - (fk - t)];
  const ge = (a: number, b: number): number => (a >= b ? 1 : 0);
  const xy = ge(p[0]!, p[1]!);
  const xz = ge(p[0]!, p[2]!);
  const yz = ge(p[1]!, p[2]!);
  const r = [xy + xz, 1 - xy + yz, 2 - xz - yz];
  const o1 = r.map((v) => ge(v, 1.5));
  const o2 = r.map((v) => ge(v, 0.5));
  return [p, p.map((v, k) => v - o1[k]! + G3), p.map((v, k) => v - o2[k]! + 2 * G3), p.map((v) => v - 1 + 3 * G3)];
}

/** Sampling, then a pattern search from the best samples. Deterministic. */
export function maximise(f: Objective, dim: number, samples: number, starts = 24): number {
  let state = 0x2545f491;
  const rnd = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const pool: { p: number[]; v: number }[] = [];
  for (let i = 0; i < samples; i++) {
    const p = Array.from({ length: dim }, rnd);
    pool.push({ p, v: f(p) });
  }
  pool.sort((a, b) => b.v - a.v);
  let best = 0;
  for (const start of pool.slice(0, starts)) {
    const p = start.p.slice();
    let v = start.v;
    for (let h = 0.05; h > 1e-9; h *= 0.5) {
      let moved = true;
      while (moved) {
        moved = false;
        for (let k = 0; k < dim; k++) {
          for (const sgn of [1, -1]) {
            const q = p.slice();
            q[k] = q[k]! + sgn * h;
            const w = f(q);
            if (w > v) {
              v = w;
              p[k] = q[k]!;
              moved = true;
            }
          }
        }
      }
    }
    best = Math.max(best, v);
  }
  return best;
}

const TAU = 2 * Math.PI;

/** The six bounds, each a maximum over position (in [0,1]^d, scaled to the domain) and direction. */
export const BOUNDS: Record<string, (samples: number) => number> = {
  value2d: (n) => maximise((p) => valueBound([clamp01(p[0]!), clamp01(p[1]!)], dir2(TAU * p[2]!)), 3, n),
  value3d: (n) => maximise((p) => valueBound([clamp01(p[0]!), clamp01(p[1]!), clamp01(p[2]!)], dir3(Math.PI * p[3]!, TAU * p[4]!)), 5, n),
  gradient2d: (n) => maximise((p) => gradientBound([clamp01(p[0]!), clamp01(p[1]!)], dir2(TAU * p[2]!), Math.SQRT2), 3, n),
  gradient3d: (n) =>
    maximise((p) => gradientBound([clamp01(p[0]!), clamp01(p[1]!), clamp01(p[2]!)], dir3(Math.PI * p[3]!, TAU * p[4]!), 2 / Math.sqrt(3)), 5, n),
  simplex2d: (n) => maximise((p) => simplexBound(simplexOffsets2(4 * p[0]!, 4 * p[1]!), dir2(TAU * p[2]!), SIMPLEX2_SCALE), 3, n),
  simplex3d: (n) =>
    maximise((p) => simplexBound(simplexOffsets3(4 * p[0]!, 4 * p[1]!, 4 * p[2]!), dir3(Math.PI * p[3]!, TAU * p[4]!), SIMPLEX3_SCALE), 5, n),
};

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('| Basis | Gradient bound |\n|---|---|');
  for (const [name, f] of Object.entries(BOUNDS)) console.log(`| \`${name}\` | ${f(name.endsWith('3d') ? 400000 : 100000).toFixed(6)} |`);
}
