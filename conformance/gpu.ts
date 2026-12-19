/**
 * Runs a WGSL compute shader in headless Chromium and returns its output.
 * By default Chromium's WebGPU runs on SwiftShader (a CPU implementation of
 * Vulkan), so no GPU is needed, in CI or locally. With MP_GPU=hardware it runs
 * on the machine's own GPU instead, through the installed Google Chrome (Metal
 * on a Mac, D3D12 on Windows, Vulkan on Linux).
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

/** True when MP_GPU=hardware asks for the machine's own GPU. */
export const HARDWARE = process.env.MP_GPU === 'hardware';

const launch = (): Promise<Browser> =>
  HARDWARE ? chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu'] }) : chromium.launch({ args: CHROMIUM_ARGS });

export interface Gpu {
  /** Human-readable adapter description. */
  adapter: string;
  /**
   * Runs `code` (a compute shader with entry point `main`, binding 0 a read-only
   * array<vec4u> and binding 1 a read-write array<vec4u>) over `input`, which
   * holds 4 u32 per element. Returns the output buffer, same length.
   */
  run(code: string, input: Uint32Array): Promise<Uint32Array>;
  /**
   * Times `code` (same bindings as run) over `input`: one warm-up dispatch,
   * then `repeats` dispatches in one submission. Returns milliseconds per
   * dispatch, wall clock from submission to completion.
   */
  time(code: string, input: Uint32Array, repeats: number): Promise<number>;
  close(): Promise<void>;
}

export async function openGpu(): Promise<Gpu> {
  const browser: Browser = await launch();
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
    async time(code, input, repeats) {
      const result = await page.evaluate(
        async ({ code, input, repeats }) => {
          const device = (globalThis as unknown as { mpDevice: GPUDevice }).mpDevice;
          const module = device.createShaderModule({ code });
          const data = new Uint32Array(input);
          const size = data.byteLength;
          const inBuf = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
          device.queue.writeBuffer(inBuf, 0, data);
          const outBuf = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE });
          const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
          const bind = device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: { buffer: inBuf } },
              { binding: 1, resource: { buffer: outBuf } },
            ],
          });
          const groups = Math.ceil(data.length / 4 / 64);
          const submit = async (n: number) => {
            const encoder = device.createCommandEncoder();
            for (let k = 0; k < n; k++) {
              const pass = encoder.beginComputePass();
              pass.setPipeline(pipeline);
              pass.setBindGroup(0, bind);
              pass.dispatchWorkgroups(groups);
              pass.end();
            }
            device.queue.submit([encoder.finish()]);
            await device.queue.onSubmittedWorkDone();
          };
          await submit(1);
          const t0 = performance.now();
          await submit(repeats);
          const ms = (performance.now() - t0) / repeats;
          inBuf.destroy();
          outBuf.destroy();
          return ms;
        },
        { code, input: Array.from(input), repeats },
      );
      return result;
    },
    close: () => browser.close(),
  };
}
