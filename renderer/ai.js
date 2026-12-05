/* PixPeel · AI 抠主体（Silueta / U²-Net 通用主体分割，随安装包内置）
 *
 * 和旧的 SlimSAM 点选不同：这里不再维护「选中点 / 排除点」。
 * 模型对整张图跑一次，输出一张主体概率图；再按连通块拆开。
 * 用户点画面里的哪个主体，就取包含该点的连通块，交给 segApply 走
 * 「新建元素 / 加到当前 / 从当前减去 / 拆出一块」同一套流程。
 *
 * 模型：Silueta（U²-Net 系列，rembg 的通用主体权重），Apache-2.0，44 MB，320×320 输入。
 * 推理走 ONNX Runtime Web 的 WASM 后端，完全离线；实测 640×480 约 2.6 秒。
 */
const AISubject = (() => {
  const A = { session: null, loading: null, failed: false, failedMsg: '', cache: null, ep: '', busy: false, gen: 0 };
  const SIZE = 320;                       // Silueta / U²-Net 的固定输入尺寸
  const INPUT_NAME = 'input.1';
  const OUTPUT_NAME = '1959';
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  const MIN_AREA_RATIO = 0.0002;          // 太小的碎点不当作主体
  const THRESHOLD = 128;                  // alpha 0–255 的二分阈值

  async function ensure() {
    if (A.session) return true;
    if (A.failed) throw new Error(A.failedMsg || 'AI model failed');
    if (A.loading) return A.loading;
    A.loading = (async () => {
      try {
        if (typeof ort === 'undefined') throw new Error('onnxruntime-web not loaded');
        const bytes = await api.readAsset('ai/model.onnx');
        if (!bytes) throw new Error('AI model asset missing');
        const model = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        /* QDQ 量化模型直接用 WASM：实测 WebGPU 后端会在 DequantizeLinear 上报
           “dequantizing int32 has no zero point”，所以不浪费一次失败的初始化。
           模型只有 44MB，WASM 单线程一张图约 1–2 秒，完全够用。 */
        /* ort.all.min.js 是带 WebGPU 的 jsep 版本，WASM 后端必须配 jsep 的 wasm，
           用普通 ort-wasm-simd-threaded.wasm 会报 `d is not a function`。 */
        const wasm = await api.readAsset('sr/ort-wasm-simd-threaded.jsep.wasm');
        if (!wasm) throw new Error('WASM runtime missing');
        /* Electron 里通常支持 SharedArrayBuffer；多线程 WASM 比单线程快数倍。
           真跑不起来时下面的 catch 会退回单线程再试一次。 */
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

  /** 源图 → 320×320 NCHW 张量（U²-Net 系列用 ImageNet 均值 / 方差） */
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

  /** 跑整图，返回原图尺寸的二值主体蒙版 */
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
    /* 概率图 → alpha → 缩放到原图 → 二值化 */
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

  /** 当前图块的整图结果（含连通块），同一张图只跑一次 */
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
      /* 推理期间换了图 / 清空了画布：这次结果作废，别套到新图上 */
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

  /* 整图 320×320 会把小图标、小按钮压没。点不到连通块（或点到一大片背景）时，
     围绕点击位置裁一块原图放大再跑一次模型，让小元素在裁剪图里变成主体。 */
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

  /* 模型没找到主体时的兜底：按点击位置用魔棒取一块，至少不让点击完全没反应 */
  function wandFallback(x, y) {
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

  /** 点画面里的主体：只取包含该点的那一个连通块；点不到就裁剪放大再试 */
  async function pickAt(x, y) {
    try {
      const c = await maskForCurrent();
      const i = Math.max(0, Math.min(c.w * c.h - 1, y * c.w + x));
      const q = c.cc.lab[i];
      const cp = q ? c.comps.find(v => v.q === q) : null;
      /* 点到的块太大（大概率是背景）也走放大识别，避免小元素被背景吞掉 */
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
      if (wandFallback(x, y)) return true;
      toast(t('aiNoSubject'));
      return false;
    } catch (e) {
      A.lastError = String(e && e.message || e);
      segBusy('');
      const msg = String(e && e.message || e);
      /* Silueta 是「显著主体」模型，纯 UI / 没明显主体时会返回空，不是坏了 */
      if (/found nothing|no mask/i.test(msg) && wandFallback(x, y)) return true;
      if (msg !== 'busy' && msg !== 'stale') toast(t('aiFail', { e: msg.slice(0, 60) }));
      return false;
    }
  }

  /** 不点图，直接抠最大的主体（键盘 / 面板按钮） */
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
      if (msg !== 'busy' && msg !== 'stale') toast(t('aiFail', { e: msg.slice(0, 60) }));
      return false;
    }
  }

  function reset() { A.cache = null; A.gen++; }
  function info() {
    return { name: t('aiModelName'), size: '44 MB', ep: A.ep, lastMs: A.lastMs || 0, ready: !!A.session };
  }
  return { ensure, pickAt, pickLargest, reset, info, state: A };
})();

/** AI 工具的参数面板：不再有选中点 / 排除点，只有「点画面」和「抠最大主体」 */
function aiPanel() {
  return `<div class="aibox">
    <div class="airow"><span>${t('aiNow')}</span><b>${t('aiModelName')}</b></div>
    <div class="airow"><span>${t('aiModelSize')}</span><span>44 MB · ${t('aiBuiltin')}</span></div>
    <div class="airow"><span>${t('aiReq')}</span><span>${t('aiReqNew')}</span></div>
    <div class="chips"><button class="btn sm" id="aiLargest">${t('aiLargest')}</button></div>
    <div class="tip">${t('tipAi')}</div>
  </div>`;
}
function aiBind() {
  const b = document.querySelector('#aiLargest');
  if (b) b.onclick = () => AISubject.pickLargest();
}
