<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import { COLS, ROWS, TILES, galleryHeight, galleryShader } from './gallery-shader.ts';

const canvas = ref<HTMLCanvasElement | null>(null);
const status = ref('Starting WebGPU…');
const failed = ref(false);
const seed = ref(0);
const scale = ref(1);
const animate = ref(true);
const adapterInfo = ref('');
const timing = ref('');
// The tile under the pointer (or the one last tapped, or hovered in the list); -1 for none.
const hovered = ref(-1);
const labels = ref(false);
let frames = 0;

let frame = 0;
// Held for the component's lifetime: if the adapter is collected while the
// device is in use, some implementations lose the device.
let keep: unknown[] = [];
let stop = false;
let offset = [0, 0];
let drag: { x: number; y: number } | null = null;

onMounted(async () => {
  const el = canvas.value!;
  const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
  if (!gpu) return fail('This browser does not expose WebGPU.');
  const adapter = await gpu.requestAdapter();
  if (!adapter) return fail('WebGPU is present but no adapter is available on this device.');
  const info = adapter.info;
  adapterInfo.value = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' · ');
  const device = await adapter.requestDevice();
  keep = [gpu, adapter, device];
  device.addEventListener('uncapturederror', (e) => fail('WebGPU error: ' + (e as GPUUncapturedErrorEvent).error.message));
  device.lost.then((info) => { if (!stop) fail('The WebGPU device was lost: ' + info.message); });
  const context = el.getContext('webgpu')!;
  const format = gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const module = device.createShaderModule({ code: galleryShader() });
  const messages = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error');
  if (messages.length) return fail('The shader did not compile: ' + messages.map((m) => `${m.lineNum}:${m.linePos} ${m.message}`).join('; '));

  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });
  const uniform = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }] });
  const data = new ArrayBuffer(32);
  const f = new Float32Array(data);
  const u = new Uint32Array(data);
  const start = performance.now();
  let paused = 0;
  let last = start;

  // Frames are paced: the next one is requested only when the GPU has finished
  // the last, so a slow adapter never builds a backlog (which a watchdog would
  // end by resetting the device). The render resolution adapts to keep a frame
  // near 30 ms; the canvas keeps its CSS size and the browser scales it.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let res = dpr;
  const draw = async (now: number) => {
    if (stop) return;
    const w = Math.max(64, Math.round(el.clientWidth * res));
    const h = galleryHeight(w);
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    if (!animate.value) paused += now - last;
    last = now;
    f[0] = el.width; f[1] = el.height; f[2] = offset[0]!; f[3] = offset[1]!;
    f[4] = scale.value; f[5] = (now - start - paused) / 1000;
    u[6] = seed.value >>> 0; u[7] = 0;
    device.queue.writeBuffer(uniform, 0, data);
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bind);
    pass.draw(3);
    pass.end();
    const t0 = performance.now();
    device.queue.submit([enc.finish()]);
    await device.queue.onSubmittedWorkDone();
    const ms = performance.now() - t0;
    if (ms > 40 && res > 0.25) res = Math.max(0.25, res * Math.sqrt(30 / ms));
    else if (ms < 12 && res < dpr) res = Math.min(dpr, res * 1.1);
    timing.value = `${ms.toFixed(1)} ms per frame at ${el.width} × ${el.height}`;
    frames++;
    el.dataset.frames = String(frames);
    if (!stop) frame = requestAnimationFrame(draw);
  };
  status.value = '';
  el.dataset.ready = 'true';
  frame = requestAnimationFrame(draw);
});

onBeforeUnmount(() => { stop = true; cancelAnimationFrame(frame); keep = []; });

function fail(message: string) {
  failed.value = true;
  status.value = message + ' Below is the static gallery, rendered by the TypeScript reference.';
  if (canvas.value) canvas.value.dataset.ready = 'false';
}

function down(e: PointerEvent) { drag = { x: e.clientX, y: e.clientY }; (e.target as Element).setPointerCapture(e.pointerId); }
function move(e: PointerEvent) {
  if (!drag || !canvas.value) return;
  // One tile edge is 8 * scale noise units; the canvas is about COLS tiles wide.
  const units = (8 * scale.value * COLS) / canvas.value.clientWidth;
  offset = [offset[0]! - (e.clientX - drag.x) * units, offset[1]! - (e.clientY - drag.y) * units];
  drag = { x: e.clientX, y: e.clientY };
}
function up() { drag = null; }
function hover(e: PointerEvent) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  const col = Math.floor(((e.clientX - r.left) / r.width) * COLS);
  const row = Math.floor(((e.clientY - r.top) / r.height) * ROWS);
  const k = row * COLS + col;
  hovered.value = col >= 0 && col < COLS && row >= 0 && k < TILES.length ? k : -1;
}
// A mouse leaving the gallery clears the label; a tap keeps it until the next one.
function leave(e: PointerEvent) { if (e.pointerType === 'mouse') hovered.value = -1; }
const cell = (k: number) => ({
  left: `${((k % COLS) / COLS) * 100}%`,
  top: `${(Math.floor(k / COLS) / ROWS) * 100}%`,
  width: `${100 / COLS}%`,
  height: `${100 / ROWS}%`,
});
function reset() { offset = [0, 0]; scale.value = 1; seed.value = 0; }
</script>

<template>
  <div class="mp-gallery">
    <div class="mp-controls">
      <label>Seed <input v-model.number="seed" type="number" min="0" step="1" /></label>
      <label>Zoom <input v-model.number="scale" type="range" min="0.125" max="8" step="0.125" /> <code>{{ scale.toFixed(3) }}</code></label>
      <label><input v-model="animate" type="checkbox" /> Animate</label>
      <label><input v-model="labels" type="checkbox" /> Label every tile</label>
      <button type="button" @click="reset">Reset</button>
    </div>
    <p v-if="status" class="mp-status">{{ status }}</p>
    <div class="mp-stage" @pointermove="hover" @pointerdown="hover" @pointerleave="leave">
      <canvas ref="canvas" class="mp-canvas" :class="{ hidden: failed }" :style="{ aspectRatio: `${COLS} / ${ROWS}` }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" />
      <img v-if="failed" :src="withBase('/gallery.png')" alt="The gallery's functions, rendered by the TypeScript reference" class="mp-static" />
      <template v-for="(tile, k) in TILES" :key="k">
        <div v-if="labels || hovered === k" class="mp-tile" :class="{ on: hovered === k }" :style="cell(k)">
          <span class="mp-caption"><b>{{ k + 1 }}</b> {{ tile.name }}<code v-if="hovered === k">{{ tile.fn }}</code></span>
        </div>
      </template>
    </div>
    <p v-if="adapterInfo || timing" class="mp-adapter">Adapter: {{ adapterInfo || 'not disclosed by the browser' }}<span v-if="timing"> · {{ timing }}</span></p>
    <ol class="mp-names">
      <li v-for="(tile, k) in TILES" :key="k" :class="{ on: hovered === k }" @pointerenter="hovered = k" @pointerleave="leave">{{ tile.name }} <code>{{ tile.fn }}</code></li>
    </ol>
  </div>
</template>

<style scoped>
.mp-controls { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; margin: 1rem 0; }
.mp-controls input[type='number'] { width: 6rem; border: 1px solid var(--vp-c-divider); border-radius: 4px; padding: 0 0.3rem; }
.mp-controls button { border: 1px solid var(--vp-c-divider); border-radius: 4px; padding: 0 0.6rem; }
.mp-canvas { width: 100%; image-rendering: auto; display: block; border-radius: 6px; touch-action: none; cursor: grab; }
.mp-canvas.hidden { display: none; }
.mp-static { width: 100%; border-radius: 6px; }
.mp-status, .mp-adapter { font-size: 0.9em; color: var(--vp-c-text-2); }
.mp-names { columns: 2; font-size: 0.9em; }
.mp-names li { break-inside: avoid; border-radius: 4px; }
.mp-names li.on { background: var(--vp-c-brand-soft); }
.mp-names code { font-size: 0.85em; white-space: nowrap; }
.mp-stage { position: relative; }
.mp-tile { position: absolute; box-sizing: border-box; pointer-events: none; display: flex; align-items: flex-end; border-radius: 4px; }
.mp-tile.on { outline: 2px solid var(--vp-c-brand-1); outline-offset: -2px; }
.mp-caption { width: 100%; padding: 0.25rem 0.4rem; font-size: 0.75rem; line-height: 1.25; color: #fff; background: rgba(0, 0, 0, 0.72); border-radius: 0 0 4px 4px; }
.mp-caption code { display: block; color: #fff; background: none; padding: 0; font-size: 0.72rem; overflow-wrap: anywhere; }
</style>
