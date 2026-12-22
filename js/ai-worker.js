/* MASSAI PROFESSIONAL CONVERTOR — on-device AI worker (Whisper speech-to-text, NLLB translation)
   © 2026 Edwin Brown Massai */
import { pipeline, env } from '../lib/transformers/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../lib/transformers/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('../lib/transformers/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href
};
try { env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(4, (self.navigator.hardwareConcurrency || 2) - 1)); } catch (e) {}

const loaded = {};          // key → pipeline
let gpuOk = null;
async function hasGPU(){
  if (gpuOk !== null) return gpuOk;
  try { gpuOk = !!(self.navigator.gpu && await self.navigator.gpu.requestAdapter()); } catch (e) { gpuOk = false; }
  return gpuOk;
}
const post = (m) => self.postMessage(m);

async function load(task, model, dtype, wantGpu, id){
  const key = task + '|' + model + '|' + JSON.stringify(dtype);
  if (loaded[key]) return loaded[key];
  const files = {};
  const progress_callback = (p) => {
    if (p.status === 'progress' && p.file){ files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
      const L = Object.values(files).reduce((a, f) => a + f.loaded, 0), T = Object.values(files).reduce((a, f) => a + f.total, 0);
      post({ id, type: 'download', loaded: L, total: T, file: p.file }); }
    else if (p.status === 'ready') post({ id, type: 'status', status: 'ready' });
  };
  let device = 'wasm';
  if (wantGpu && await hasGPU()) device = 'webgpu';
  let pipe;
  try { pipe = await pipeline(task, model, { dtype, device, progress_callback }); }
  catch (e) {
    if (device === 'webgpu'){ post({ id, type: 'status', status: 'gpu-fallback' }); pipe = await pipeline(task, model, { dtype, device: 'wasm', progress_callback }); device = 'wasm'; }
    else throw e;
  }
  pipe.__device = device;
  loaded[key] = pipe;
  return pipe;
}

self.onmessage = async (ev) => {
  const m = ev.data; const id = m.id;
  try {
    if (m.type === 'load'){
      const p = await load(m.task, m.model, m.dtype, m.gpu, id);
      post({ id, type: 'done', result: { device: p.__device } });
    }
    else if (m.type === 'asr'){
      const p = await load('automatic-speech-recognition', m.model, m.dtype, m.gpu, id);
      const audio = m.audio; const SR = 16000; const WIN = 28 * SR;
      const total = Math.max(1, Math.ceil(audio.length / WIN));
      const segments = []; let text = '';
      for (let i = 0; i < total; i++){
        // cut at a quiet point near the window end to avoid splitting words
        let start = i * WIN, end = Math.min(audio.length, start + WIN);
        const chunk = audio.subarray(start, end);
        const opts = { return_timestamps: true, chunk_length_s: 30 };
        if (m.language && m.language !== 'auto'){ opts.language = m.language; opts.task = 'transcribe'; }
        const out = await p(chunk, opts);
        const off = start / SR;
        const chs = (out.chunks && out.chunks.length) ? out.chunks : [{ text: out.text, timestamp: [0, (end - start) / SR] }];
        for (const c of chs){
          const t0 = (c.timestamp && c.timestamp[0] != null ? c.timestamp[0] : 0) + off;
          const t1 = (c.timestamp && c.timestamp[1] != null ? c.timestamp[1] : (end - start) / SR) + off;
          const tx = (c.text || '').trim(); if (!tx) continue;
          segments.push({ start: t0, end: t1, text: tx });
        }
        text += (out.text || '') + ' ';
        post({ id, type: 'progress', done: i + 1, total, segments: segments.slice(-chs.length) });
      }
      post({ id, type: 'done', result: { text: text.trim(), segments, device: p.__device } });
    }
    else if (m.type === 'mt'){
      const p = await load('translation', m.model, m.dtype, m.gpu, id);
      const out = [];
      for (let i = 0; i < m.texts.length; i++){
        const s = m.texts[i];
        if (!s || !s.trim()){ out.push(s); continue; }
        const r = await p(s, { src_lang: m.src, tgt_lang: m.tgt, max_length: 512 });
        out.push((Array.isArray(r) ? r[0].translation_text : r.translation_text) || '');
        post({ id, type: 'progress', done: i + 1, total: m.texts.length });
      }
      post({ id, type: 'done', result: { texts: out, device: p.__device } });
    }
  } catch (e) {
    post({ id, type: 'error', error: String(e && e.message || e) });
  }
};
