/* PixPeel · 视频抠图（RVM 人像 / 全身视频，1.5.0）
 *
 * 本地处理，不上传：<video> 逐帧 seek → RVM 出 alpha（循环状态）→ 羽化 →
 * 透明底 PNG 序列（ZIP）/ GIF / APNG。模型随安装包内置，用 WASM 推理。
 *
 * 说明：RVM MobileNetV3（GPL-3.0，约 15MB）比 MODNet 更完整地覆盖全身和远景，
 * 512 短边实测约 0.7 秒/帧（含合成与编码）。
 */
const VideoMat = (() => {
  const V = {
    mounted: false, video: null, file: null, url: '', name: '',
    w: 0, h: 0, duration: 0, outW: 0, outH: 0, outFps: 15,
    session: null, loading: null, ep: '', failed: false, rec: null,
    frames: [], rawFrames: null, previews: [], previewIdx: 0, previewTimer: 0,
    busy: false, cancel: false, lastBlob: null, modelReady: false, downloading: false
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
            <div class="vidModel"><b>RVM</b><span>${t('vidModelDesc')}</span></div>
            <div class="tip" id="vidModelStat"></div>
            <button class="btn sm" id="vidModelDl" type="button" hidden>${t('modelDl')}</button>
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
              <button class="btn" id="vidGif" type="button" disabled>${t('vidGif')}</button>
              <button class="btn" id="vidApng" type="button" disabled>${t('vidApng')}</button></div>
            <div class="tip">${t('vidExportTip')}</div>
            <div class="tip" id="vidSizeInfo"></div>
          </div>
        </aside>
      </div>
      <input type="file" id="vidFile" accept="video/*" hidden>
    </div>`;
  }

  function enter() {
    if (!V.mounted) mount();
    syncUi();
    syncModel();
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
    $('#vidModelDl').onclick = downloadModel;
    $('#vidZip').onclick = exportZip;
    $('#vidGif').onclick = exportGif;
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
    syncModel();
  }

  /* RVM 权重不随安装包分发，第一次用视频抠图时由用户点击下载 */
  async function syncModel() {
    const b = $('#vidModelDl'), s = $('#vidModelStat');
    if (!b || !s) return;
    let st = null;
    try { st = await api.modelStatus('rvm'); } catch (e) { /* ignore */ }
    V.modelReady = !!(st && st.ready);
    b.hidden = V.modelReady;
    b.disabled = V.downloading;
    s.textContent = V.modelReady ? t('modelReady') : t('modelNeedDl');
  }
  async function downloadModel() {
    if (V.downloading) return;
    V.downloading = true;
    const b = $('#vidModelDl'), s = $('#vidModelStat');
    if (b) { b.disabled = true; b.textContent = t('modelDlPct', { p: 0 }); }
    if (s) s.textContent = t('modelDownloading');
    const off = api.onModelProgress((p) => {
      if (!b || p.id !== 'rvm') return;
      const pct = p.total ? Math.min(100, Math.round(p.got / p.total * 100)) : 0;
      b.textContent = t('modelDlPct', { p: pct });
    });
    const r = await api.modelDownload('rvm');
    off();
    V.downloading = false;
    if (r && r.ok) { toast(t('modelDlDone')); if (b) b.textContent = t('modelDl'); await syncModel(); }
    else {
      toast(t('modelDlFail', { e: (r && r.msg) || '' }));
      if (b) { b.disabled = false; b.textContent = t('modelDl'); }
      if (s) s.textContent = t('modelNeedDl');
    }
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
    const zip = $('#vidZip'), apng = $('#vidApng'), gif = $('#vidGif');
    if (zip) zip.disabled = !V.frames.length || V.busy;
    if (gif) gif.disabled = !V.frames.length || V.busy;
    if (apng) apng.disabled = !(V.rawFrames && V.rawFrames.length) || V.busy;
    const empty = $('#vidEmpty'); if (empty) empty.style.display = V.video ? 'none' : '';
    const sizeInfo = $('#vidSizeInfo');
    if (sizeInfo) {
      if (V.frames.length) {
        let n = 0; for (const b of V.frames) n += b.size || 0;
        sizeInfo.textContent = t('vidSizeInfo', { n: V.frames.length, s: fmtSize(n) });
      } else sizeInfo.textContent = '';
    }
    const time = $('#vidTime');
    if (time) time.textContent = V.frames.length ? t('vidFramesShort', { n: V.frames.length, t: fmt(V.frames.length / (V.outFps || 15)) }) : `0:00 / ${fmt(V.duration)}`;
  }

  function fmt(t) {
    t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  }
  function fmtSize(n) {
    n = Math.max(0, +n || 0);
    return n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  }
  /* 9:16 竖屏视频也要完整落在画框里：按舞台尺寸等比算 CSS 宽高 */
  function fitCanvas(cv) {
    const st = $('#vidStage'); if (!st || !cv || !cv.width || !cv.height) return;
    const sw = Math.max(40, st.clientWidth - 20), sh = Math.max(40, st.clientHeight - 20);
    const k = Math.min(sw / cv.width, sh / cv.height);
    cv.style.width = Math.max(1, Math.round(cv.width * k)) + 'px';
    cv.style.height = Math.max(1, Math.round(cv.height * k)) + 'px';
  }
  window.addEventListener('resize', () => fitCanvas($('#vidCv')));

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
    fitCanvas(cv);
  }

  function drawImageEl(img) {
    const cv = $('#vidCv'); if (!cv || !img) return;
    cv.width = img.width || img.naturalWidth || V.outW || V.w;
    cv.height = img.height || img.naturalHeight || V.outH || V.h;
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    fitCanvas(cv);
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

  /* RVM 的四个循环状态：空状态是 1×1，通道 16/20/40/64 */
  function zeroRec() {
    return {
      r1i: new ort.Tensor('float32', new Float32Array(16), [1, 16, 1, 1]),
      r2i: new ort.Tensor('float32', new Float32Array(20), [1, 20, 1, 1]),
      r3i: new ort.Tensor('float32', new Float32Array(40), [1, 40, 1, 1]),
      r4i: new ort.Tensor('float32', new Float32Array(64), [1, 64, 1, 1])
    };
  }
  const dsRatio = () => new ort.Tensor('float32', new Float32Array([0.375]), [1]);

  async function ensureModel() {
    if (V.session) return;
    if (V.loading) return V.loading;
    V.loading = (async () => {
      const bytes = await api.modelRead('rvm');
      if (!bytes) throw new Error('RVM model missing');
      const model = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const wasm = await api.readAsset('sr/ort-wasm-simd-threaded.jsep.wasm');
      if (!wasm) throw new Error('WASM runtime missing');
      /* RVM MobileNetV3 fp32：WASM 实测 512 短边约 0.2 秒/帧，比 MODNet 快很多；
         循环状态让它在全身 / 远景上更稳。 */
      ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
      V.session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      V.ep = 'wasm';
      /* 用空帧把首次算子初始化挪到开始之前 */
      const warm = new Float32Array(3 * 384 * 384);
      const feeds = Object.assign({ src: new ort.Tensor('float32', warm, [1, 3, 384, 384]), downsample_ratio: dsRatio() }, zeroRec());
      await V.session.run(feeds);
      V.rec = zeroRec();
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
    const ms = await api.modelStatus('rvm').catch(() => null);
    if (!ms || !ms.ready) { toast(t('modelNeedDl')); syncModel(); return; }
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
    busy(true, t('vidBusyModel')); setStatus(t('vidBusyModel')); syncUi();
    try {
      await ensureModel();
      V.rec = zeroRec();
      busy(true, t('vidBusyWork'));
      for (let i = 0; i < total; i++) {
        if (V.cancel) break;
        await seek(V.video, i / V.outFps);
        mg.drawImage(V.video, 0, 0, mw, mh);
        const d = mg.getImageData(0, 0, mw, mh).data;
        const n = mw * mh, inp = new Float32Array(n * 3);
        for (let k = 0; k < n; k++) {
          const j = k * 4;
          inp[k] = d[j] / 255;
          inp[n + k] = d[j + 1] / 255;
          inp[n * 2 + k] = d[j + 2] / 255;
        }
        const tensor = new ort.Tensor('float32', inp, [1, 3, mh, mw]);
        const res = await V.session.run(Object.assign({ src: tensor, downsample_ratio: dsRatio() }, V.rec));
        /* 把循环状态带到下一帧：RVM 靠它保持时序稳定，并补全遮挡/远景 */
        V.rec = { r1i: res.r1o, r2i: res.r2o, r3i: res.r3o, r4i: res.r4o };
        const ot = res.pha;
        let alpha = resizeAlpha(ot.data, mw, mh, V.outW, V.outH);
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
      setStatus(ok ? t('vidZipDone', { n: V.frames.length, s: fmtSize(zip.length) }) : t('saveFail'));
    } catch (e) { console.warn(e); toast(t('vidExportFail')); }
  }

  /* 透明 GIF：gifenc 的 1-bit alpha 会把半透明压成透明/不透明，体积比 APNG 小 */
  async function exportGif() {
    if (!V.frames.length || V.busy) return;
    if (V.frames.length > 240 || V.outW * V.outH > 1200000) { toast(t('vidGifLimit')); return; }
    if (typeof gifenc === 'undefined') { toast(t('vidExportFail')); return; }
    V.busy = true; V.cancel = false;
    syncUi();
    try {
      busy(true, t('vidGifBusy'));
      setStatus(t('vidGifBusy')); progress(0); await _yield();
      const gif = gifenc.GIFEncoder();
      const delay = Math.max(20, Math.round(1000 / (V.outFps || 15)));
      for (let i = 0; i < V.frames.length; i++) {
        /* 每帧都检查停止：GIF 量化是同步计算，不能只在每 4 帧的 _yield 处响应 */
        if (V.cancel) { setStatus(t('vidCancelled')); return; }
        const bmp = await createImageBitmap(V.frames[i]);
        const cv = document.createElement('canvas'); cv.width = V.outW; cv.height = V.outH;
        const g = cv.getContext('2d', { willReadFrequently: true });
        g.drawImage(bmp, 0, 0, V.outW, V.outH);
        if (bmp.close) bmp.close();
        const rgba = new Uint8Array(g.getImageData(0, 0, V.outW, V.outH).data.buffer);
        const palette = gifenc.quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: 127 });
        const index = gifenc.applyPalette(rgba, palette, 'rgba4444');
        const ti = palette.findIndex(c => c && c.length > 3 && c[3] === 0);
        gif.writeFrame(index, V.outW, V.outH, {
          palette, delay, repeat: 0,
          transparent: ti >= 0, transparentIndex: ti >= 0 ? ti : 0
        });
        if (i % 4 === 0) {
          setStatus(t('vidGifFrame', { i: i + 1, n: V.frames.length }));
          progress(Math.round((i + 1) / V.frames.length * 100));
          await _yield();
        }
      }
      if (V.cancel) { setStatus(t('vidCancelled')); return; }
      gif.finish();
      const bytes = gif.bytes();
      const base = String(V.name || 'video').replace(/\.[^.]+$/, '');
      const ok = await api.saveAs({ name: base + '-matte.gif', data: bytes, filters: [{ name: 'GIF', extensions: ['gif'] }] });
      setStatus(ok ? t('vidGifDone', { s: fmtSize(bytes.length) }) : t('saveFail'));
    } catch (e) { console.warn('gif export failed', e); toast(t('vidExportFail')); setStatus(t('vidExportFail')); }
    finally { V.busy = false; busy(false); syncUi(); }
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
      setStatus(ok ? t('vidApngDone', { s: fmtSize(ab.byteLength) }) : t('saveFail'));
    } catch (e) { console.warn(e); toast(t('vidExportFail')); }
  }

  return { enter, refresh, loadFile, loadBlob: (b, n) => { const f = new File([b], n || 'video.mp4', { type: b.type || 'video/mp4' }); return loadFile(f); }, state: V };
})();
