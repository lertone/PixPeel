/* 可选模型管理：不随安装包分发，用户第一次使用时从上游下载到 userData/models。
 *
 * 这样安装包里不再包含 GPL-3.0 的 RVM 权重，也不再背着 44MB 的 Silueta；
 * 用户主动下载、上游直连，许可和体积都更干净。下载走 Electron 的 net，
 * 会跟随 GitHub 的 302，也能用系统代理。
 */
const fs = require('fs');
const path = require('path');
const { app, net } = require('electron');

const MODELS = {
  silueta: {
    name: 'Silueta',
    file: 'silueta.onnx',
    url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/silueta.onnx',
    size: 44173029,
    license: 'Apache-2.0',
    source: 'https://github.com/danielgatis/rembg'
  },
  rvm: {
    name: 'RVM MobileNetV3',
    file: 'rvm.onnx',
    url: 'https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx',
    size: 14975696,
    license: 'GPL-3.0',
    source: 'https://github.com/PeterL1n/RobustVideoMatting'
  }
};

let dir = '';

function init() {
  if (dir) return;
  dir = path.join(app.getPath('userData'), 'models');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { /* ignore */ }
}

function meta(id) { return MODELS[id] || null; }
function fileOf(id) {
  const m = meta(id);
  return m ? path.join(dir, m.file) : null;
}

function status(id) {
  const m = meta(id); if (!m) return null;
  init();
  let bytes = 0;
  try { bytes = fs.statSync(fileOf(id)).size; } catch (e) { /* not downloaded */ }
  return {
    id, name: m.name, license: m.license, source: m.source,
    size: m.size, bytes, ready: bytes > 0 && (m.size ? bytes === m.size : true)
  };
}

function read(id) {
  const m = meta(id); if (!m) return null;
  init();
  try { return fs.readFileSync(fileOf(id)); } catch (e) { return null; }
}

const downloading = new Map();

async function download(id, onProgress) {
  const m = meta(id); if (!m) return { ok: false, msg: 'unknown model' };
  init();
  if (status(id).ready) return { ok: true, status: status(id) };
  if (downloading.has(id)) return downloading.get(id);

  const job = (async () => {
    const out = fileOf(id), tmp = out + '.part';
    try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    const res = await net.fetch(m.url, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const total = +(res.headers.get('content-length') || 0) || m.size || 0;
    const fh = await fs.promises.open(tmp, 'w');
    let got = 0, last = 0;
    try {
      for await (const chunk of res.body) {
        await fh.write(chunk);
        got += chunk.length;
        if (onProgress && Date.now() - last > 200) { last = Date.now(); onProgress({ id, got, total }); }
      }
    } finally { await fh.close(); }
    if (m.size && got !== m.size) throw new Error(`size mismatch: ${got} / ${m.size}`);
    fs.renameSync(tmp, out);
    if (onProgress) onProgress({ id, got, total: total || got });
    return { ok: true, status: status(id) };
  })().catch((e) => {
    try { fs.unlinkSync(fileOf(id) + '.part'); } catch (err) { /* ignore */ }
    return { ok: false, msg: String(e && e.message || e) };
  }).finally(() => { downloading.delete(id); });

  downloading.set(id, job);
  return job;
}

module.exports = { init, status, read, download, list: () => Object.keys(MODELS) };
