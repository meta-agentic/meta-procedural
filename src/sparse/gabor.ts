/**
 * Sparse-convolution noises with direct spectral control.
 *
 * Gabor noise (Lagae, Lefebvre, Drettakis and Dutre 2009) sums Gabor kernels
 *   g(d) = exp(-pi a^2 |d|^2) cos(2 pi F d.w)
 * at random impulses. Its power spectrum is a pair of Gaussians at +/- F w with
 * width set by a: frequency, orientation and bandwidth are the parameters.
 * Following Tavernier et al. 2019, each cell holds a fixed number of impulses
 * with weights +/-1, and the result is divided by its analytic standard
 * deviation, so the output has zero mean and unit variance.
 *
 * Phasor noise (Tricard et al. 2019) sums the complex kernels and keeps the
 * phase, so the oscillation has full contrast everywhere.
 *
 * Impulses live on a grid whose cell is the kernel radius r, where the Gaussian
 * has fallen to TAU = 1%; the 3x3 block of cells covers every kernel that
 * reaches the sample. The envelope used is exp(-pi a^2 |d|^2) - TAU, which is
 * zero at r, so the noise is continuous; a plain truncation would leave a step
 * of TAU at every kernel edge.
 */
import { pcg4d, unorm } from '../hash/pcg.ts';
import { cossinTurn } from '../hash/unit.ts';

const TAU = 0.01;

/** sqrt(-ln(TAU) / pi): kernel radius times bandwidth. */
export const GABOR_RADIUS = 1.2107316786798201;

/**
 * a^2 times the integral of the squared envelope over its disc:
 * (1 - TAU^2)/2 - 2 TAU (1 - TAU) - TAU^2 ln(TAU).
 */
const GABOR_ENERGY = 0.48061051701859883;

export interface GaborOptions {
  /** Principal frequency F, in cycles per unit. */
  frequency: number;
  /** Bandwidth a, in 1/unit. The kernel radius is about 1.21 / a. Smaller a gives a narrower spectrum. */
  bandwidth: number;
  /** Impulses per cell. Default 8. More impulses bring the statistics closer to Gaussian. */
  impulses?: number;
  /** Unit direction of the wave. Omit for isotropic noise (a random direction per impulse). */
  direction?: [number, number];
}

function gaborSum(x: number, y: number, seed: number, o: GaborOptions, phasor: boolean): [number, number, number] {
  const impulses = o.impulses ?? 8;
  const a = o.bandwidth;
  const r = GABOR_RADIUS / a;
  const px = x / r;
  const py = y / r;
  const fx0 = Math.floor(px);
  const fy0 = Math.floor(py);
  const ix = fx0 | 0;
  const iy = fy0 | 0;
  const fx = px - fx0;
  const fy = py - fy0;
  const pia2 = Math.PI * a * a;
  let re = 0;
  let im = 0;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      for (let k = 0; k < impulses; k++) {
        const h = pcg4d((ix + di) >>> 0, (iy + dj) >>> 0, k, seed >>> 0);
        const ddx = (fx - di - unorm(h[0])) * r;
        const ddy = (fy - dj - unorm(h[1])) * r;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < r * r) {
          const w = o.direction ?? cossinTurn(unorm(h[3]));
          const e = Math.max(Math.exp(-pia2 * d2) - TAU, 0);
          const cs = cossinTurn(o.frequency * (ddx * w[0] + ddy * w[1]));
          const sign = phasor ? 1 : (h[2] >>> 31) === 0 ? 1 : -1;
          re += sign * e * cs[0];
          im += e * cs[1];
        }
      }
    }
  }
  return [re, im, impulses / (r * r)];
}

/** Gabor noise in the plane: zero mean, unit variance. */
export function gabor2d(x: number, y: number, seed: number, options: GaborOptions): number {
  const [re, , density] = gaborSum(x, y, seed, options, false);
  const a = options.bandwidth;
  const f = options.frequency;
  // Variance = impulse density * integral of the squared kernel. The cosine
  // halves the envelope's energy; the second factor is the correction for low
  // frequencies, exact for the untruncated Gaussian.
  const variance = ((density * GABOR_ENERGY) / (2 * a * a)) * (1 + Math.exp((-2 * Math.PI * f * f) / (a * a)));
  return re / Math.sqrt(variance);
}

/**
 * Phasor noise in the plane. Returns [cos phi, sin phi, magnitude]: feed the
 * unit phasor to any periodic profile (sin phi is the second component). The
 * magnitude is divided by its root mean square, so it is of order 1; where it
 * falls to zero the phase is undefined and the phasor returned is (1, 0).
 */
export function phasor2d(x: number, y: number, seed: number, options: GaborOptions): [number, number, number] {
  const [re, im, density] = gaborSum(x, y, seed, options, true);
  const a = options.bandwidth;
  const mag = Math.sqrt(re * re + im * im);
  const rms = Math.sqrt((density * GABOR_ENERGY) / (a * a));
  if (!(mag > 0)) return [1, 0, 0];
  return [re / mag, im / mag, mag / rms];
}
