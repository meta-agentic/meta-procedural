/**
 * Runs a WGSL compute shader in headless Chromium and returns its output.
 * Chromium's WebGPU runs on SwiftShader (a CPU implementation of Vulkan) here,
 * so no GPU is needed, in CI or locally.
 */
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';

export const CHROMIUM_ARGS = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan',
  '--use-angle=swiftshader',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
];

export interface Gpu {
  /** Human-readable adapter description. */
  adapter: string;
  /**
   * Runs `code` (a compute shader with entry point `main`, binding 0 a read-only
   * array<vec4u> and binding 1 a read-write array<vec4u>) over `input`, which
   * holds 4 u32 per element. Returns the output buffer, same length.
   */
  run(code: string, input: Uint32Array): Promise<Uint32Array>;
  close(): Promise<void>;
}

export async function openGpu(): Promise<Gpu> {
  const browser: Browser = await chromium.launch({ args: CHROMIUM_ARGS });
  const page: Page = await browser.newPage();
  // WebGPU needs a secure context; serve an empty page on an https origin.
  await page.route('https://meta-procedural.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>conformance</title>' }));
  await page.goto('https://meta-procedural.test/');
  const adapter = await page.evaluate(async () => {
    if (!navigator.gpu) return null;
    const a = await navigator.gpu.requestAdapter();
    if (!a) return null;
    const device = await a.requestDevice();
    (globalThis as unknown as { mpDevice: GPUDevice }).mpDevice = device;
    return `${a.info.vendor} ${a.info.architecture} ${a.info.description}`.trim();
  });
  if (adapter === null) {
    await browser.close();
    throw new Error('no WebGPU adapter available in headless Chromium');
  }
  return {
    adapter,
    async run(code, input) {
      const result = await page.evaluate(
        async ({ code, input }) => {
          const device = (globalThis as unknown as { mpDevice: GPUDevice }).mpDevice;
          device.pushErrorScope('validation');
          const module = device.createShaderModule({ code });
          const info = await module.getCompilationInfo();
          const errors = info.messages.filter((m) => m.type === 'error').map((m) => `${m.lineNum}:${m.linePos} ${m.message}`);
          if (errors.length > 0) {
            await device.popErrorScope();
            return { errors, data: [] as number[] };
          }
          const data = new Uint32Array(input);
          const size = data.byteLength;
          const inBuf = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(inBuf, 0, data);
          const outBuf = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
          const readBuf = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
          const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
          const bind = device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: { buffer: inBuf } },
              { binding: 1, resource: { buffer: outBuf } },
            ],
          });
          const encoder = device.createCommandEncoder();
          const pass = encoder.beginComputePass();
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bind);
          pass.dispatchWorkgroups(Math.ceil(data.length / 4 / 64));
          pass.end();
          encoder.copyBufferToBuffer(outBuf, 0, readBuf, 0, size);
          device.queue.submit([encoder.finish()]);
          await readBuf.mapAsync(GPUMapMode.READ);
          const out = Array.from(new Uint32Array(readBuf.getMappedRange()));
          readBuf.unmap();
          const err = await device.popErrorScope();
          return { errors: err ? [err.message] : [], data: out };
        },
        { code, input: Array.from(input) },
      );
      if (result.errors.length > 0) throw new Error(`WGSL error:\n${result.errors.join('\n')}`);
      return Uint32Array.from(result.data);
    },
    close: () => browser.close(),
  };
}
