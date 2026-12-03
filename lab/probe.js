// One speed measurement: an ONNX Runtime version and thread count, the app's own voice model.
const q = new URLSearchParams(self.location.search), V = q.get('v') || '1.31.1', TH = +(q.get('th') || 1), N = +(q.get('n') || 4);
const BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@' + V + '/dist/';
const MODEL = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/main/onnx/model_quantized.onnx';
const VOICE = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/voices/af_heart.bin';
const t0 = performance.now(), say = (s, k = 'log') => self.postMessage({ k, s: ((performance.now() - t0) / 1000).toFixed(1) + 's ' + s });
async function get(url, cacheName) {
  try { const c = await caches.open(cacheName), hit = await c.match(url); if (hit) return hit.arrayBuffer(); } catch (e) { /* no cache */ }
  const r = await fetch(url); if (!r.ok) throw new Error('download ' + r.status); return r.arrayBuffer();
}
(async () => {
  try {
    const ort = await import(BASE + 'ort.wasm.min.mjs');
    ort.env.wasm.wasmPaths = BASE; ort.env.wasm.proxy = false; ort.env.wasm.numThreads = TH;
    say('engine ' + V + ', threads asked ' + TH + ', isolated ' + self.crossOriginIsolated + ', cores ' + self.navigator.hardwareConcurrency);
    const m = new Uint8Array(await get(MODEL, 'transformers-cache')), vb = new Float32Array(await get(VOICE, 'kokoro-voices'));
    say('model ' + Math.round(m.length / 1048576) + ' MB');
    let t = performance.now(); const s = await ort.InferenceSession.create(m, { executionProviders: ['wasm'] }); say('opened in ' + ((performance.now() - t) / 1000).toFixed(1) + ' s');
    const ids = [0,50,51,158,16,65,138,68,16,70,56,16,156,57,135,54,46,16,55,156,72,56,16,50,157,63,158,16,48,156,102,131,62,16,70,54,156,57,135,56,16,102,56,16,70,16,61,53,156,102,48,16,102,56,16,81,83,16,92,156,138,54,48,16,61,62,123,156,51,158,55,3,16,72,56,46,16,50,51,158,16,50,72,46,16,92,76,56,16,156,47,102,125,51,48,156,76,158,123,16,46,156,47,102,68,16,56,156,43,135,16,65,102,81,157,43,135,62,16,62,156,47,102,53,102,112,16,70,16,48,156,102,131,4,0];
    const n = ids.length - 2, feeds = { input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor('float32', vb.slice(n * 256, n * 256 + 256), [1, 256]), speed: new ort.Tensor('float32', new Float32Array([1]), [1]) };
    let sumA = 0, sumT = 0;
    for (let k = 0; k < N; k++) {
      t = performance.now(); const r = await s.run(feeds); const dt = (performance.now() - t) / 1000, a = r.waveform.data.length / 24000;
      say('run ' + (k + 1) + ': ' + a.toFixed(1) + ' s of speech in ' + dt.toFixed(2) + ' s');
      if (k) { sumA += a; sumT += dt; }
    }
    self.postMessage({ k: 'done', rtf: sumA / sumT, s: 'RESULT ' + V + ' x' + TH + (self.crossOriginIsolated ? '' : ' (not isolated)') + ': ' + (sumA / sumT).toFixed(2) + ' s of speech per second' });
  } catch (e) { self.postMessage({ k: 'done', rtf: 0, s: 'FAILED ' + V + ' x' + TH + ': ' + (e && e.message || e) }); }
})();
