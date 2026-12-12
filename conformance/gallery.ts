/**
 * Checks the live gallery's shader against the TypeScript reference. Renders the
 * shader offscreen (a canvas cannot present in headless Chromium on SwiftShader)
 * and compares every pixel with the same tile evaluated by the reference at the
 * same point. Run: node conformance/gallery.ts
 */
import { chromium } from 'playwright';
import { CHROMIUM_ARGS } from './gpu.ts';
import { COLS, GAP, TILE_NAMES, galleryHeight, galleryShader } from '../docs/.vitepress/theme/gallery-shader.ts';
import { GALLERY_TILES } from '../scripts/gallery-tiles.ts';

const EDGE = 64;
const SIZE = COLS * EDGE + (COLS + 1) * GAP;
const HEIGHT = galleryHeight(SIZE);

/**
 * Per tile, the share of pixels allowed to differ by more than two grey levels.
 * Pointwise values agree to about 1e-4 (the conformance run's tolerances), so a
 * pixel differs only where the value crosses a rounding edge, a threshold, or,
 * for curl noise, where the 24-step line integral amplifies the difference.
 */
const ALLOWED: Record<number, number> = { 7: 0.05, 15: 0.01 };
const DEFAULT_ALLOWED = 0.002;

const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  const page = await browser.newPage();
  await page.route('https://meta-procedural.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>gallery</title>' }));
  await page.goto('https://meta-procedural.test/');
  const gpu = await page.evaluate(
    async ({ code, size, height }) => {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) return { error: 'no WebGPU adapter' };
      const device = await adapter.requestDevice();
      const module = device.createShaderModule({ code });
      const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error').map((m) => `${m.lineNum}:${m.linePos} ${m.message}`);
      if (errors.length) return { error: errors.join('\n') };
      device.pushErrorScope('validation');
      const pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
      });
      const uniform = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const params = new ArrayBuffer(32);
      const f = new Float32Array(params);
      f[0] = size; f[1] = height; f[4] = 1; // offset 0, scale 1, time 0, seed 0
      device.queue.writeBuffer(uniform, 0, params);
      const texture = device.createTexture({ size: [size, height], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
      const bytesPerRow = Math.ceil((size * 4) / 256) * 256;
      const readback = device.createBuffer({ size: bytesPerRow * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }] });
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: texture.createView(), loadOp: 'clear', storeOp: 'store' }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bind);
      pass.draw(3);
      pass.end();
      encoder.copyTextureToBuffer({ texture }, { buffer: readback, bytesPerRow }, [size, height]);
      device.queue.submit([encoder.finish()]);
      const validation = await device.popErrorScope();
      if (validation) return { error: validation.message };
      await readback.mapAsync(GPUMapMode.READ);
      const all = new Uint8Array(readback.getMappedRange());
      const grey: number[] = [];
      for (let y = 0; y < height; y++) for (let x = 0; x < size; x++) grey.push(all[y * bytesPerRow + x * 4]!);
      return { grey, adapter: `${adapter.info.vendor} ${adapter.info.architecture}`.trim() };
    },
    { code: galleryShader(), size: SIZE, height: HEIGHT },
  );
  if ('error' in gpu) throw new Error(`gallery shader: ${gpu.error}`);

  let failed = 0;
  console.log(`gallery shader on ${gpu.adapter}, ${SIZE} x ${HEIGHT}`);
  GALLERY_TILES.forEach((tile, k) => {
    const ox = GAP + (k % COLS) * (EDGE + GAP);
    const oy = GAP + Math.floor(k / COLS) * (EDGE + GAP);
    let off = 0;
    let worst = 0;
    for (let j = 0; j < EDGE; j++) {
      for (let i = 0; i < EDGE; i++) {
        // The shader samples pixel centres: p = (local + 0.5) / edge * 8.
        const v = tile(((i + 0.5) / EDGE) * 8, ((j + 0.5) / EDGE) * 8, 8 / EDGE);
        const want = Math.round(255 * Math.min(Math.max(v, 0), 1));
        const got = gpu.grey[(oy + j) * SIZE + ox + i]!;
        const d = Math.abs(got - want);
        worst = Math.max(worst, d);
        if (d > 2) off++;
      }
    }
    const share = off / (EDGE * EDGE);
    const allowed = ALLOWED[k] ?? DEFAULT_ALLOWED;
    const ok = share <= allowed;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${String(k + 1).padStart(2)} ${TILE_NAMES[k]!.padEnd(32)} off by >2 levels: ${(100 * share).toFixed(2)}% (allowed ${(100 * allowed).toFixed(1)}%), worst ${worst}`);
  });
  if (failed) {
    console.error(`${failed} gallery tile(s) disagree with the reference`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
