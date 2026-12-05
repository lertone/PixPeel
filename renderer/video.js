/* PixPeel · 视频抠图（MODNet 人像视频，1.4.0）
 *
 * 本地处理，不上传：<video> 逐帧 seek → MODNet 出 alpha → 时序平滑 + 羽化 →
 * 透明底 PNG 序列（ZIP）或短片段 APNG。模型随安装包内置，用 WASM 推理。
 *
 * 说明：MODNet 是人像视频模型（Apache-2.0，量化版约 6.6MB），适合人物 / 半身 / 手机自拍；
 * 宠物、商品等任意物体后续再接 SAM2 / BEN2 路线。
 */
const VideoMat = (() => {
  const V = {
    mounted: false, video: null, file: null, url: '', name: '',
    w: 0, h: 0, duration: 0, outW: 0, outH: 0, outFps: 15,
    session: null, loading: null, ep: '', failed: false,
    frames: [], rawFrames: null, previews: [], previewIdx: 0, previewTimer: 0,
    busy: false, cancel: false, lastBlob: null
  };
  const MODEL_SHORT = 512;          // 短边 512，MODNet 官方推荐
  const MODEL_MAX = 1024;
  const $id = (x) => document.getElementById(x);

  function html() {
    return `<div class="vidPage">
      <div class="vidHead"><div><h2>${t('vidTitle')}</h2><p>${t('vidLead')}</p></div>
        <span class="dim">${t('vidLocal')}</span></div>
      <div class="vidShell">
        <div class="vidMain">
          <div class="vidStage" id="vidStage">
            <canvas id="vidCv"></canvas>
            <div class="vidEmpty" id="vidEmpty">
              <div class="vidEmptyArt">▶</div>
              <b>${t('vidEmptyT')}</b>
              <span>${t('vidEmptyD')}</span>
              <button class="btn primary" id="vidPick" type="button">${t('vidPick')}</button>
            </div>
            <div class="vidBusy" id="vidBusy" hidden><span class="vidSpin"></span><b id="vidBusyText"></b></div>
          </div>
          <div class="vidBar">
            <span class="vidName" id="vidName">${t('vidNoFile')}</span>
            <span class="dim" id="vidMeta"></span>
            <span class="sp"></span>
            <button class="btn sm" id="vidPlay" type="button" disabled>▶</button>
            <input class="vidSeek" id="vidSeek" type="range" min="0" max="1000" value="0" disabled>
            <span class="dim" id="vidTime">0:00 / 0:00</span>
          </div>
        </div>
        <aside class="vidSide">
          <div class="vidGrp">
            <div class="gt">${t('vidModel')}</div>
            <div class="vidModel"><b>MODNet</b><span>${t('vidModelDesc')}</span></div>
            <div class="vidState" id="vidState">${t('vidModelIdle')}</div>
          </div>
          <div class="vidGrp">
            <div class="gt">${t('vidOutput')}</div>
            <label class="fld"><span>${t('vidSize')}</span><select id="vidSize">
              <option value="1920">${t('vidSize1080')}</option>
              <option value="1280" selected>${t('vidSize720')}</option>
              <option value="854">${t('vidSize480')}</option>
              <option value="original">${t('vidSizeOrig')}</option>
            </select></label>
            <label class="fld"><span>${t('vidFps')}</span><select id="vidFps">
              <option value="12">12 fps</option><option value="15" selected>15 fps</option>
              <option value="24">24 fps</option><option value="30">30 fps</option>
            </select></label>
            <label class="fld"><span>${t('vidFeather')}</span><input id="vidFeather" type="range" min="0" max="4" step="1" value="1"><b id="vidFeatherN">1</b></label>
          </div>
          <div class="vidGrp">
            <div class="gt">${t('vidRun')}</div>
            <div class="vidBtns"><button class="btn primary" id="vidStart" type="button" disabled>${t('vidStart')}</button>
              <button class="btn" id="vidCancel" type="button" hidden>${t('vidCancel')}</button></div>
            <div class="vidProgress"><i id="vidFill"></i></div>
            <div class="tip" id="vidStatus">${t('vidIdle')}</div>
          </div>
          <div class="vidGrp">
            <div class="gt">${t('vidExport')}</div>
            <div class="vidBtns"><button class="btn" id="vidZip" type="button" disabled>${t('vidZip')}</button>
              <button class="btn" id="vidApng" type="button" disabled>${t('vidApng')}</button></div>
            <div class="tip">${t('vidExportTip')}</div>
          </div>
        </aside>
      </div>
      <input type="file" id="vidFile" accept="video/*" hidden>
    </div>`;
  }

  function enter() {
    if (!V.mounted) mount();
    syncUi();
  }

  /* 切语言时重建页面文案；视频和已处理帧都保留 */
  function refresh() {
    if (!V.mounted) { enter(); return; }
    mount();
    if (V.frames.length && V.previews[V.previewIdx]) showPreview(V.previewIdx);
    else if (V.video) drawOriginal();
    if (V.busy) busy(true, t('vidBusyWork'));
    syncUi();
  }

  function mount() {
    const host = $('#v-video'); if (!host) return;
    host.innerHTML = html();
    V.mounted = true;
    $('#vidPick').onclick = () => $('#vidFile').click();
    $('#vidFile').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFile(f); };
    $('#vidStart').onclick = start;
    $('#vidCancel').onclick = cancel;
    $('#vidZip').onclick = exportZip;
    $('#vidApng').onclick = exportApng;
    $('#vidPlay').onclick = togglePlay;
    $('#vidSeek').oninput = (e) => { if (V.frames.length) showPreview(Math.round(e.target.value / 1000 * (V.frames.length - 1))); else if (V.video) seek(V.video, e.target.value / 1000 * V.duration).then(drawOriginal); };
    $('#vidFeather').oninput = (e) => { const b = $('#vidFeatherN'); if (b) b.textContent = e.target.value; };
    const st = $('#vidStage');
    st.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); st.classList.add('over'); });
    st.addEventListener('dragleave', (e) => { e.preventDefault(); st.classList.remove('over'); });
    st.addEventListener('drop', (e) => {
      e.preventDefault(); e.stopPropagation(); st.classList.remove('over');
      const f = [...(e.dataTransfer && e.dataTransfer.files || [])].find(x => x.type && x.type.startsWith('video/'));
      if (f) loadFile(f); else toast(t('vidDropBad'));
    });
    syncUi();
  }

  async function loadFile(f) {
    if (!f) return;
    if (V.busy) { toast(t('vidBusyNow')); return; }
    resetResult();
    V.file = f; V.name = f.name || 'video';
    if (V.url) { try { URL.revokeObjectURL(V.url); } catch (e) { } }
    V.url = URL.createObjectURL(f);
    const v = document.createElement('video');
    V.video = v; v.src = V.url; v.muted = true; v.playsInline = true; v.preload = 'auto';
    try {
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('video')); });
      V.w = v.videoWidth; V.h = v.videoHeight; V.duration = isFinite(v.duration) ? v.duration : 0;
      await seek(v, 0);
      drawOriginal(); syncUi();
      setStatus(t('vidLoaded'));
    } catch (e) {
      console.warn(e); toast(t('vidBad')); V.video = null; V.w = V.h = V.duration = 0; syncUi();
    }
  }

  function outSize() {
    const mode = $('#vidSize') ? $('#vidSize').value : '1280';
    let max = mode === 'original' ? 1920 : +mode;
    if (!max || max < 2) max = 1920;
    const sc = Math.min(1, max / Math.max(V.w || 1, V.h || 1));
    return { w: Math.max(2, Math.round(V.w * sc / 2) * 2), h: Math.max(2, Math.round(V.h * sc / 2) * 2) };
  }

  function modelSize(w, h) {
    let sc = MODEL_SHORT / Math.min(w, h);
    let mw = Math.max(32, Math.round(w * sc / 32) * 32), mh = Math.max(32, Math.round(h * sc / 32) * 32);
    if (Math.max(mw, mh) > MODEL_MAX) {
      const k = MODEL_MAX / Math.max(mw, mh);
      mw = Math.max(32, Math.round(mw * k / 32) * 32); mh = Math.max(32, Math.round(mh * k / 32) * 32);
    }
    return { mw, mh };
  }

  function setStatus(s) { const e = $('#vidStatus'); if (e) e.textContent = s; }
  function setState(s) { const e = $('#vidState'); if (e) e.textContent = s; }
  function progress(p) { const e = $('#vidFill'); if (e) e.style.width = Math.max(0, Math.min(100, p)) + '%'; }
  function busy(on, text) {
    const e = $('#vidBusy'); if (!e) return;
    e.hidden = !on; const b = $('#vidBusyText'); if (b && text) b.textContent = text;
  }

  function syncUi() {
    const name = $('#vidName'), meta = $('#vidMeta'), start = $('#vidStart'), play = $('#vidPlay'), seekEl = $('#vidSeek');
    if (!name) return;
    name.textContent = V.name || t('vidNoFile');
    meta.textContent = V.w ? `${V.w}×${V.h} · ${fmt(V.duration)}` : '';
    if (start) start.disabled = !V.video || V.busy;
    if (play) play.disabled = !V.frames.length;
    if (seekEl) seekEl.disabled = !V.video && !V.frames.length;
    const cancelBtn = $('#vidCancel'); if (cancelBtn) cancelBtn.hidden = !V.busy;
    const zip = $('#vidZip'), apng = $('#vidApng');
    if (zip) zip.disabled = !V.frames.length || V.busy;
    if (apng) apng.disabled = !(V.rawFrames && V.rawFrames.length) || V.busy;
    const empty = $('#vidEmpty'); if (empty) empty.style.display = V.video ? 'none' : '';
    const time = $('#vidTime');
    if (time) time.textContent = V.frames.length ? t('vidFramesShort', { n: V.frames.length, t: fmt(V.frames.length / (V.outFps || 15)) }) : `0:00 / ${fmt(V.duration)}`;
  }

  function fmt(t) {
    t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  function seek(v, t) {
    return new Promise((res, rej) => {
      if (!v) return rej(new Error('no video'));
      const tt = Math.max(0, Math.min(t, Math.max(0, V.duration - 0.02)));
      if (Math.abs((v.currentTime || 0) - tt) < 0.004) return res();
      const done = () => { v.removeEventListener('seeked', done); res(); };
      v.addEventListener('seeked', done);
      try { v.currentTime = tt; } catch (e) { v.removeEventListener('seeked', done); rej(e); }
    });
  }

  function drawOriginal() {
    if (!V.video || !V.w) return;
    const cv = $('#vidCv'); if (!cv) return;
    cv.width = V.w; cv.height = V.h;
    const g = cv.getContext('2d'); g.clearRect(0, 0, V.w, V.h);
    try { g.drawImage(V.video, 0, 0, V.w, V.h); } catch (e) { }
  }

  function drawImageEl(img) {
    const cv = $('#vidCv'); if (!cv || !img) return;
    cv.width = img.width || img.naturalWidth || V.outW || V.w;
    cv.height = img.height || img.naturalHeight || V.outH || V.h;
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
  }

  function showPreview(i) {
    V.previewIdx = Math.max(0, Math.min(V.frames.length - 1, i));
    const img = V.previews[V.previewIdx];
    if (img && img.complete) drawImageEl(img);
    const seekEl = $('#vidSeek');
    if (seekEl && V.frames.length > 1) seekEl.value = Math.round(V.previewIdx / (V.frames.length - 1) * 1000);
  }

  function togglePlay() {
    if (V.previewTimer) { clearInterval(V.previewTimer); V.previewTimer = 0; $('#vidPlay').textContent = '▶'; return; }
    if (!V.frames.length) return;
    $('#vidPlay').textContent = '❚❚';
    V.previewTimer = setInterval(() => {
      showPreview((V.previewIdx + 1) % V.frames.length);
    }, 1000 / (V.outFps || 15));
  }

  async function ensureModel() {
    if (V.session) return;
    if (V.loading) return V.loading;
    V.loading = (async () => {
      const bytes = await api.readAsset('video/model.onnx');
      if (!bytes) throw new Error('MODNet model missing');
      const model = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const wasm = await api.readAsset('sr/ort-wasm-simd-threaded.jsep.wasm');
      if (!wasm) throw new Error('WASM runtime missing');
      /* 量化版 MODNet 用 WASM 跑最稳：实测 WebGPU 对 fp32 版会输出错误蒙版，
         量化版在 WebGPU / WASM 上结果一致，但速度差不多，所以直接用 WASM。 */
      ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
      V.session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      V.ep = 'wasm';
      /* 先跑一帧 512×512 空输入，把首次算子初始化时间挪到开始之前 */
      const warm = new Float32Array(3 * 512 * 512);
      await V.session.run({ input: new ort.Tensor('float32', warm, [1, 3, 512, 512]) });
      setState(t('vidBackendCpu'));
    })();
    try { await V.loading; }
    catch (e) { V.failed = true; throw e; }
    finally { V.loading = null; }
  }

  function maskCanvas(a, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const id = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const j = i * 4; id.data[j] = id.data[j + 1] = id.data[j + 2] = 255;
      id.data[j + 3] = Math.max(0, Math.min(255, Math.round(a[i] * 255)));
    }
    g.putImageData(id, 0, 0); return c;
  }

  function resizeAlpha(a, mw, mh, ow, oh) {
    const src = maskCanvas(a, mw, mh);
    const c = document.createElement('canvas'); c.width = ow; c.height = oh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, ow, oh);
    const d = g.getImageData(0, 0, ow, oh).data, out = new Float32Array(ow * oh);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255;
    return out;
  }

  function smoothAlpha(cur, prev) {
    if (!prev) return cur;
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i], b = prev[i], d = Math.abs(a - b);
      /* 变化很大（切镜 / 快速动作）不混，避免拖影；变化小才做时序平滑 */
      cur[i] = d > 0.5 ? a : a * 0.7 + b * 0.3;
    }
    return cur;
  }

  function featherAlpha(a, w, h, r) {
    if (!r) return a;
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -r; k <= r; k++) { const xx = Math.max(0, Math.min(w - 1, x + k)); s += a[y * w + xx]; n++; }
      tmp[y * w + x] = s / n;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -r; k <= r; k++) { const yy = Math.max(0, Math.min(h - 1, y + k)); s += tmp[yy * w + x]; n++; }
      out[y * w + x] = s / n;
    }
    return out;
  }

  async function compose(v, alpha, w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(v, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(maskCanvas(alpha, w, h), 0, 0);
    return cv;
  }

  function blobOf(cv) {
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }

  function rawOf(cv) {
    return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.buffer;
  }

  function resetResult() {
    if (V.previewTimer) { clearInterval(V.previewTimer); V.previewTimer = 0; }
    V.previews.forEach((img) => { try { URL.revokeObjectURL(img.src); } catch (e) { } });
    V.frames = []; V.rawFrames = null; V.previews = []; V.previewIdx = 0; V.lastBlob = null;
    const play = $('#vidPlay'); if (play) play.textContent = '▶';
    progress(0);
    syncUi();
  }

  async function start() {
    if (!V.video || V.busy) return;
    if (!V.duration || !isFinite(V.duration)) { toast(t('vidNoDuration')); return; }
    resetResult();
    V.busy = true; V.cancel = false;
    const out = outSize(); V.outW = out.w; V.outH = out.h;
    V.outFps = +($('#vidFps') ? $('#vidFps').value : 15) || 15;
    const feather = +($('#vidFeather') ? $('#vidFeather').value : 1) || 0;
    const total = Math.max(1, Math.min(3000, Math.floor(V.duration * V.outFps)));
    const apngOk = total <= 72 && V.outW * V.outH <= 500000;
    V.rawFrames = apngOk ? [] : null;
    const { mw, mh } = modelSize(V.w, V.h);
    const modelCv = document.createElement('canvas'); modelCv.width = mw; modelCv.height = mh;
    const mg = modelCv.getContext('2d', { willReadFrequently: true });
    mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high';
    let prev = null;
    busy(true, t('vidBusyModel')); setStatus(t('vidBusyModel')); syncUi();
    try {
      await ensureModel();
      busy(true, t('vidBusyWork'));
      for (let i = 0; i < total; i++) {
        if (V.cancel) break;
        await seek(V.video, i / V.outFps);
        mg.drawImage(V.video, 0, 0, mw, mh);
        const d = mg.getImageData(0, 0, mw, mh).data;
        const n = mw * mh, inp = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) {
          const j = k * 4;
          inp[k] = (d[j] / 255 - 0.5) / 0.5;
          inp[n + k] = (d[j + 1] / 255 - 0.5) / 0.5;
          inp[n * 2 + k] = (d[j + 2] / 255 - 0.5) / 0.5;
        }
        const tensor = new ort.Tensor('float32', inp, [1, 3, mh, mw]);
        const res = await V.session.run({ input: tensor });
        const ot = res.output || res[Object.keys(res)[0]];
        let alpha = resizeAlpha(ot.data, mw, mh, V.outW, V.outH);
        alpha = smoothAlpha(alpha, prev); prev = alpha;
        alpha = featherAlpha(alpha, V.outW, V.outH, feather);
        const cv = await compose(V.video, alpha, V.outW, V.outH);
        const blob = await blobOf(cv);
        if (!blob) continue;
        V.frames.push(blob);
        if (V.rawFrames) V.rawFrames.push(rawOf(cv));
        if (i % 3 === 0 || i === total - 1) {
          const img = new Image();
          img.onload = () => { if (V.frames.length) drawImageEl(img); URL.revokeObjectURL(img.src); };
          img.src = URL.createObjectURL(blob);
        }
        const pct = Math.round((i + 1) / total * 100);
        progress(pct);
        setStatus(t('vidProgress', { i: i + 1, n: total }));
        syncUi();
        await _yield();
      }
      if (V.cancel) setStatus(t('vidCancelled'));
      else {
        setStatus(t('vidDone', { n: V.frames.length, w: V.outW, h: V.outH }));
        V.previews = V.frames.map((b) => { const img = new Image(); img.src = URL.createObjectURL(b); return img; });
        if (V.previews[0]) V.previews[0].onload = () => drawImageEl(V.previews[0]);
      }
    } catch (e) {
      console.warn('video matting failed', e);
      setStatus(t('vidFail', { e: String(e && e.message || e).slice(0, 80) }));
      toast(t('vidFailToast'));
    } finally {
      V.busy = false; busy(false); syncUi();
    }
  }

  function cancel() { V.cancel = true; setStatus(t('vidCancelling')); }

  async function exportZip() {
    if (!V.frames.length) return;
    try {
      if (typeof fflate === 'undefined') throw new Error('zip library missing');
      const files = {};
      for (let i = 0; i < V.frames.length; i++) {
        files['frames/frame_' + String(i + 1).padStart(5, '0') + '.png'] = new Uint8Array(await V.frames[i].arrayBuffer());
      }
      files['README.txt'] = new TextEncoder().encode(
        `PixPeel video matte\nframes: ${V.frames.length}\nsize: ${V.outW}x${V.outH}\nfps: ${V.outFps}\n` +
        `Transparent PNG sequence. Import it into your editor as an image sequence, or use it to build a transparent video.\n`
      );
      setStatus(t('vidZipBusy'));
      await _yield();
      const zip = fflate.zipSync(files, { level: 0 });
      const base = String(V.name || 'video').replace(/\.[^.]+$/, '');
      const ok = await api.saveAs({ name: base + '-matte.zip', data: zip, filters: [{ name: 'ZIP', extensions: ['zip'] }] });
      setStatus(ok ? t('vidZipDone', { n: V.frames.length }) : t('saveFail'));
    } catch (e) { console.warn(e); toast(t('vidExportFail')); }
  }

  async function exportApng() {
    if (!V.rawFrames || !V.rawFrames.length) return;
    try {
      if (typeof UPNG === 'undefined') throw new Error('apng library missing');
      setStatus(t('vidApngBusy'));
      await _yield();
      const delays = V.rawFrames.map(() => Math.round(1000 / (V.outFps || 15)));
      const ab = UPNG.encode(V.rawFrames, V.outW, V.outH, 0, delays);
      const base = String(V.name || 'video').replace(/\.[^.]+$/, '');
      const ok = await api.saveAs({ name: base + '-matte.png', data: new Uint8Array(ab), filters: [{ name: 'APNG', extensions: ['png'] }] });
      setStatus(ok ? t('vidApngDone') : t('saveFail'));
    } catch (e) { console.warn(e); toast(t('vidExportFail')); }
  }

  return { enter, refresh, loadFile, loadBlob: (b, n) => { const f = new File([b], n || 'video.mp4', { type: b.type || 'video/mp4' }); return loadFile(f); }, state: V };
})();
