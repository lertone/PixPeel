/* PixPeel · AI 抠主体
 *
 * 两种点选引擎，用户自己选（设置里会记住）：
 *   1. SlimSAM 量化 / 浮点（默认）——恢复 1.3.0 之前的行为，点哪抠哪；
 *      权重不随安装包分发，第一次使用时由 Transformers.js 从 Hugging Face 下载。
 *   2. Silueta（U²-Net 通用主体，可选）——整图跑一次，按显著主体拆连通块；
 *      44MB 权重不进安装包，用户在 AI 面板里手动下载。
 *
 * 两者最终都交给 segApply 走「新建 / 加到当前 / 从当前减去 / 拆出一块」同一套流程。
 */
const SiluetaAI = (() => {
  const A = { session: null, loading: null, failed: false, failedMsg: '', cache: null, ep: '', busy: false, gen: 0 };
  const SIZE = 320;
  const INPUT_NAME = 'input.1';
  const OUTPUT_NAME = '1959';
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  const MIN_AREA_RATIO = 0.0002;
  const THRESHOLD = 128;

  async function ensure() {
    if (A.session) return true;
    if (A.failed) throw new Error(A.failedMsg || 'AI model failed');
    if (A.loading) return A.loading;
    A.loading = (async () => {
      try {
        if (typeof ort === 'undefined') throw new Error('onnxruntime-web not loaded');
        /* Silueta 不再随安装包分发，用户下载后才在 userData/models 里 */
        const bytes = await api.modelRead('silueta');
        if (!bytes) { const e = new Error('silueta-missing'); e.code = 'silueta-missing'; throw e; }
        const model = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        const wasm = await api.readAsset('sr/ort-wasm-simd-threaded.jsep.wasm');
        if (!wasm) throw new Error('WASM runtime missing');
        ort.env.wasm.numThreads = Math.max(1, Math.min(4, navigator.hardwareConcurrency || 1));
        ort.env.wasm.proxy = false;
        const wb = wasm instanceof ArrayBuffer ? wasm : wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
        ort.env.wasm.wasmBinary = wb;
        try {
          A.session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
        } catch (mtErr) {
          console.warn('AI multithread WASM failed, retrying single thread', mtErr);
          ort.env.wasm.numThreads = 1;
          A.session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
        }
        A.ep = 'wasm';
        return true;
      } catch (e) {
        A.failed = true; A.failedMsg = String(e && e.message || e);
        console.warn('AI init failed', e);
        throw e;
      } finally { A.loading = null; }
    })();
    return A.loading;
  }

  function tensorOf(src) {
    const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(src.cv || src, 0, 0, SIZE, SIZE);
    const d = g.getImageData(0, 0, SIZE, SIZE).data;
    const n = SIZE * SIZE, inp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      inp[i] = (d[j] / 255 - MEAN[0]) / STD[0];
      inp[n + i] = (d[j + 1] / 255 - MEAN[1]) / STD[1];
      inp[n * 2 + i] = (d[j + 2] / 255 - MEAN[2]) / STD[2];
    }
    return new ort.Tensor('float32', inp, [1, 3, SIZE, SIZE]);
  }

  async function run(src) {
    await ensure();
    const t0 = performance.now();
    const out = await A.session.run({ [INPUT_NAME]: tensorOf(src) });
    const t = out[OUTPUT_NAME] || out[Object.keys(out)[0]];
    if (!t || !t.data) throw new Error('AI returned no mask');
    const d = t.data;
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < d.length; i++) { const v = d[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    if (!(mx - mn > 0.1)) throw new Error('AI found nothing');
    const range = mx - mn;
    const mc = document.createElement('canvas'); mc.width = SIZE; mc.height = SIZE;
    const mg = mc.getContext('2d');
    const im = mg.createImageData(SIZE, SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const a = Math.max(0, Math.min(255, Math.round((d[i] - mn) / range * 255)));
      const j = i * 4;
      im.data[j] = im.data[j + 1] = im.data[j + 2] = 255; im.data[j + 3] = a;
    }
    mg.putImageData(im, 0, 0);
    const { w, h } = src;
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    const og = oc.getContext('2d', { willReadFrequently: true });
    og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
    og.drawImage(mc, 0, 0, w, h);
    const od = og.getImageData(0, 0, w, h).data;
    const full = new Uint8Array(w * h);
    let count = 0;
    for (let i = 0; i < full.length; i++) if (od[i * 4 + 3] >= THRESHOLD) { full[i] = 1; count++; }
    if (!count) throw new Error('AI found nothing');
    A.lastMs = Math.round(performance.now() - t0);
    return { full, w, h };
  }

  async function maskForCurrent() {
    const tile = segCurTile();
    if (!tile) throw new Error('no image');
    if (A.cache && A.cache.tile === tile.id && A.cache.src === tile.src) return A.cache;
    if (A.busy) throw new Error('busy');
    const gen = A.gen;
    A.busy = true;
    try {
      segBusy(t('aiBusy'));
      await _yield();
      const r = await run(tile.src);
      if (A.gen !== gen) throw new Error('stale');
      const cc = segCC(r.full, r.w, r.h);
      const minA = Math.max(16, r.w * r.h * MIN_AREA_RATIO);
      const comps = [];
      for (let q = 1; q <= cc.n; q++) {
        const cp = cc.comps[q];
        if (!cp || cp.area < minA) continue;
        comps.push({ q, area: cp.area, x0: cp.x0, y0: cp.y0, x1: cp.x1, y1: cp.y1 });
      }
      comps.sort((a, b) => b.area - a.area);
      A.cache = { tile: tile.id, src: tile.src, w: r.w, h: r.h, full: r.full, cc, comps };
      return A.cache;
    } finally {
      A.busy = false;
      segBusy('');
    }
  }

  function layerMask(c, q) {
    const full = new Uint8Array(c.w * c.h), lab = c.cc.lab;
    for (let i = 0; i < full.length; i++) if (lab[i] === q) full[i] = 1;
    return full;
  }

  function applyComp(c, q) {
    segApply(layerMask(c, q));
    segList(); segRender();
    if (typeof segParams === 'function') segParams();
  }

  async function pickByCrop(tile, x, y) {
    const w = tile.src.w, h = tile.src.h;
    if (!w || !h) return null;
    const base = Math.min(w, h);
    const sizes = [Math.round(base * 0.3), Math.round(base * 0.16), Math.round(base * 0.09)]
      .map(s => Math.max(48, Math.min(s, Math.min(w, h))));
    for (const side of [...new Set(sizes)]) {
      if (side < 24) continue;
      const cx = Math.max(side / 2, Math.min(w - side / 2, x + 0.5));
      const cy = Math.max(side / 2, Math.min(h - side / 2, y + 0.5));
      const sx = Math.round(cx - side / 2), sy = Math.round(cy - side / 2);
      const cv = document.createElement('canvas'); cv.width = side; cv.height = side;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(tile.src.cv, sx, sy, side, side, 0, 0, side, side);
      const r = await run({ cv, w: side, h: side });
      const cc = segCC(r.full, side, side);
      const lx = Math.round(x - sx), ly = Math.round(y - sy);
      const q = cc.lab[ly * side + lx];
      const cp = q ? cc.comps[q] : null;
      if (!cp || cp.area < Math.max(8, side * side * 0.0004)) continue;
      const out = new Uint8Array(w * h);
      for (let yy = 0; yy < side; yy++) {
        const row = (sy + yy) * w + sx;
        for (let xx = 0; xx < side; xx++) if (cc.lab[yy * side + xx] === q) out[row + xx] = 1;
      }
      return out;
    }
    return null;
  }

  async function pickAt(x, y) {
    try {
      const c = await maskForCurrent();
      const i = Math.max(0, Math.min(c.w * c.h - 1, y * c.w + x));
      const q = c.cc.lab[i];
      const cp = q ? c.comps.find(v => v.q === q) : null;
      if (cp && cp.area <= c.w * c.h * 0.85) {
        applyComp(c, q);
        return true;
      }
      segBusy(t('aiZoom'));
      await _yield();
      const mask = await pickByCrop(segCurTile(), x, y);
      segBusy('');
      if (mask) {
        segApply(mask);
        segList(); segRender();
        if (typeof segParams === 'function') segParams();
        return true;
      }
      if (aiWandFallback(x, y)) return true;
      toast(t('aiNoSubject'));
      return false;
    } catch (e) {
      A.lastError = String(e && e.message || e);
      segBusy('');
      const msg = String(e && e.message || e);
      if (msg === 'silueta-missing') { toast(t('aiModelMissing')); return false; }
      if (/found nothing|no mask/i.test(msg) && aiWandFallback(x, y)) return true;
      if (msg !== 'busy' && msg !== 'stale') toast(t('aiFail', { e: msg.slice(0, 60) }));
      return false;
    }
  }

  async function pickLargest() {
    try {
      const c = await maskForCurrent();
      if (!c.comps.length) { toast(t('aiNoSubject')); return false; }
      applyComp(c, c.comps[0].q);
      return true;
    } catch (e) {
      A.lastError = String(e && e.message || e);
      segBusy('');
      const msg = String(e && e.message || e);
      if (msg === 'silueta-missing') { toast(t('aiModelMissing')); return false; }
      if (msg !== 'busy' && msg !== 'stale') toast(t('aiFail', { e: msg.slice(0, 60) }));
      return false;
    }
  }

  function reset() { A.cache = null; A.gen++; A.failed = false; A.failedMsg = ''; }
  return { ensure, pickAt, pickLargest, reset, state: A, info: () => ({ ready: !!A.session, ep: A.ep, lastMs: A.lastMs || 0 }) };
})();

/* 模型没找到主体时的兜底：按点击位置用魔棒取一块，至少不让点击完全没反应 */
function aiWandFallback(x, y) {
  try {
    const mask = segWand(x, y, (typeof SEG !== 'undefined' && SEG.wtol) || 32);
    let hit = 0;
    for (let i = 0; i < mask.length && !hit; i++) if (mask[i]) hit = 1;
    if (!hit) return false;
    segApply(mask); segList(); segRender();
    if (typeof segParams === 'function') segParams();
    toast(t('aiWandFallback'));
    return true;
  } catch (e) { return false; }
}

/* ───────── 模型选择 ───────── */
const AI_PICK_KEY = 'pp_ai_pick_model';
const AI_PICK_MODES = ['slimsam-q8', 'slimsam-fp32', 'silueta'];
let aiPickMode = (() => {
  try { const m = localStorage.getItem(AI_PICK_KEY); return AI_PICK_MODES.includes(m) ? m : 'slimsam-q8'; } catch (e) { return 'slimsam-q8'; }
})();
SlimSAM.setMode(aiPickMode === 'slimsam-fp32' ? 'fp32' : 'q8');

function aiSetPickMode(m) {
  if (!AI_PICK_MODES.includes(m)) return;
  aiPickMode = m;
  try { localStorage.setItem(AI_PICK_KEY, m); } catch (e) { }
  SlimSAM.setMode(m === 'slimsam-fp32' ? 'fp32' : 'q8');
  AISubject.reset();
}

const AISubject = {
  get mode() { return aiPickMode; },
  setMode: aiSetPickMode,
  reset() { SiluetaAI.reset(); SlimSAM.reset(); },
  async pickAt(x, y) {
    if (aiPickMode === 'silueta') return SiluetaAI.pickAt(x, y);
    try {
      const tile = segCurTile(); if (!tile) return false;
      const r = await SlimSAM.pickAt(tile, x, y);
      const m = r && r.m;
      if (!m || !m.length) throw new Error('empty mask');
      let area = 0;
      for (let i = 0; i < m.length; i++) { if (m[i]) { area++; if (area > 4) break; } }
      if (area <= 4) return aiWandFallback(x, y) || (toast(t('aiNoSubject')), false);
      segApply(m); segList(); segRender();
      if (typeof segParams === 'function') segParams();
      return true;
    } catch (e) {
      segBusy('');
      const msg = String(e && e.message || e);
      if (msg !== 'busy' && msg !== 'stale' && msg !== 'cancelled') toast(t('aiFail', { e: msg.slice(0, 80) }));
      return false;
    } finally {
      /* 无论成功、失败还是切换模型，都不能把「正在找主体」留在画面上 */
      segBusy('');
    }
  },
  async pickLargest() {
    if (aiPickMode !== 'silueta') { toast(t('aiNeedClick')); return false; }
    return SiluetaAI.pickLargest();
  },
  info() {
    if (aiPickMode === 'silueta') return { name: 'Silueta', size: '44 MB', ready: SiluetaAI.info().ready };
    return { name: aiPickMode === 'slimsam-fp32' ? t('aiModelF') : t('aiModelQ'), size: aiPickMode === 'slimsam-fp32' ? '40–100 MB' : '15–40 MB', ready: SlimSAM.info().ready };
  }
};

/* AI 工具面板：模型选择 + 下载 Silueta + 最大主体 */
function aiPanel() {
  const sil = aiPickMode === 'silueta';
  const btn = (id, label) => `<button class="btn sm ${aiPickMode === id ? 'primary' : ''}" data-ai-mode="${id}">${label}</button>`;
  return `<div class="aibox">
    <div class="airow"><span>${t('aiNow')}</span><b>${sil ? 'Silueta' : (aiPickMode === 'slimsam-fp32' ? t('aiModelF') : t('aiModelQ'))}</b></div>
    <div class="chips">${btn('slimsam-q8', t('aiModelQ'))}${btn('slimsam-fp32', t('aiModelF'))}${btn('silueta', 'Silueta')}</div>
    ${sil
      ? `<div class="airow"><span>${t('aiModelSize')}</span><span>44 MB · ${t('aiOptional')}</span></div>
         <div class="airow"><span>${t('aiState')}</span><span id="aiModelState">…</span></div>
         <div class="chips"><button class="btn sm" id="aiModelDl" hidden>${t('modelDl')}</button></div>`
      : `<div class="airow"><span>${t('aiModelSize')}</span><span>${aiPickMode === 'slimsam-fp32' ? '40–100 MB' : '15–40 MB'} · ${t('aiDlFirst')}</span></div>`}
    <div class="chips">${sil ? `<button class="btn sm" id="aiLargest">${t('aiLargest')}</button>` : ''}</div>
    <div class="tip">${sil ? t('tipAiSilueta') : t('tipAiSlim')}</div>
  </div>`;
}

async function refreshSiluetaState() {
  const s = document.querySelector('#aiModelState'), b = document.querySelector('#aiModelDl');
  if (!s) return;
  let st = null;
  try { st = await api.modelStatus('silueta'); } catch (e) { /* ignore */ }
  if (st && st.ready) { s.textContent = t('aiReady'); if (b) b.hidden = true; }
  else { s.textContent = t('aiNotReady'); if (b) b.hidden = false; }
}

async function downloadSilueta(btn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = t('modelDlPct', { p: 0 });
  const off = api.onModelProgress((p) => {
    if (p.id !== 'silueta') return;
    const pct = p.total ? Math.min(100, Math.round(p.got / p.total * 100)) : 0;
    btn.textContent = t('modelDlPct', { p: pct });
  });
  const r = await api.modelDownload('silueta');
  off();
  btn.disabled = false;
  if (r && r.ok) { SiluetaAI.reset(); toast(t('modelDlDone')); await refreshSiluetaState(); renderSiluetaPanel(); }
  else { btn.textContent = t('modelDl'); toast(t('modelDlFail', { e: (r && r.msg) || '' })); }
}

/* 下载完成后把 Silueta 的缓存清掉，下次点主体直接加载新文件 */
function renderSiluetaPanel() {
  if (typeof segParams === 'function') segParams();
}

function aiBind() {
  document.querySelectorAll('[data-ai-mode]').forEach((b) => {
    b.onclick = () => { aiSetPickMode(b.dataset.aiMode); if (typeof segParams === 'function') segParams(); };
  });
  const dl = document.querySelector('#aiModelDl');
  if (dl) { refreshSiluetaState(); dl.onclick = () => downloadSilueta(dl); }
  const lb = document.querySelector('#aiLargest');
  if (lb) lb.onclick = () => AISubject.pickLargest();
}
