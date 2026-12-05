/* PixPeel · SlimSAM 点选（量化 / 浮点两档，和 1.3.0 之前一致）
 *
 * SlimSAM 不随安装包分发：第一次点 AI 时由 Transformers.js 从 Hugging Face
 * 下载权重（国内会自动尝试 hf-mirror），之后浏览器会缓存。
 * 这里只做“单点正样本”：点一下画面，返回包含该点的蒙版；不维护加减点标记。
 */
const SlimSAM = (() => {
  const S = { worker: null, url: '', ready: false, loading: null, embedded: '', mode: 'q8', failedMsg: '', busy: false, gen: 0, pending: new Set() };

  function kill() {
    /* 终止 worker 时，所有等回复的 Promise 都要 reject，否则调用方会永远停在「正在找主体」 */
    for (const rej of [...S.pending]) { try { rej(new Error('cancelled')); } catch (e) { } }
    S.pending.clear();
    S.gen++;
    if (S.worker) { try { S.worker.terminate(); } catch (e) { } }
    if (S.url) { try { URL.revokeObjectURL(S.url); } catch (e) { } }
    S.worker = null; S.url = ''; S.ready = false; S.loading = null; S.embedded = ''; S.busy = false;
  }
  function setMode(m) {
    const n = m === 'fp32' ? 'fp32' : 'q8';
    if (n === S.mode && S.worker) return;
    S.mode = n; kill();
  }

  function worker() {
    if (S.worker) return S.worker;
    const M = JSON.stringify({
      lib: t('aiLib'), libFail: t('aiLibFail'), pick: t('aiPick'),
      from: t('aiFrom'), modelFail: t('aiModelFail')
    });
    const DT = JSON.stringify(S.mode === 'fp32' ? null : 'q8');
    /* 这段代码跑在 Worker 里：加载 Transformers.js → 下载 SlimSAM → 图像 embedding / 单点推理 */
    const code = `const M=${M};const DT=${DT};let model,proc,emb,raw,RI;
const ID='Xenova/slimsam-77-uniform';
const fast=urls=>{const ctl=urls.map(()=>new AbortController());const to=setTimeout(()=>ctl.forEach(c=>c.abort()),6000);
  return Promise.any(urls.map((u,i)=>fetch(u,{signal:ctl[i].signal,cache:'no-store'}).then(r=>{if(!r.ok)throw 0;ctl.forEach((c,j)=>j!==i&&c.abort());return u})))
    .then(u=>{clearTimeout(to);return u}).catch(()=>{clearTimeout(to);return null})};
self.onmessage=async e=>{const m=e.data;try{
  if(m.t==='init'){
    let T=null;postMessage({t:'st',msg:M.lib});
    for(const u of ['https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2/+esm','https://fastly.jsdelivr.net/npm/@huggingface/transformers@3.0.2/+esm','https://unpkg.com/@huggingface/transformers@3.0.2/+esm']){try{T=await import(u);break}catch(x){}}
    if(!T)throw new Error(M.libFail);
    T.env.allowLocalModels=false;RI=T.RawImage;
    postMessage({t:'st',msg:M.pick});
    const hosts=['https://huggingface.co','https://hf-mirror.com'];
    const ok=await fast(hosts.map(h=>h+'/'+ID+'/resolve/main/config.json'));
    const order=ok?[hosts.find(h=>ok.startsWith(h)),...hosts.filter(h=>!ok.startsWith(h))]:hosts.slice().reverse();
    const files={},pg=p=>{if(p.file&&p.total){files[p.file]={l:p.loaded||0,t:p.total};let l=0,t=0;for(const k in files){l+=files[k].l;t+=files[k].t}postMessage({t:'prog',l,tt:t})}};
    let lastErr=null;
    for(const h of order){
      T.env.remoteHost=h+'/';
      for(const dt of (DT?[DT,null]:[null])){
        try{postMessage({t:'st',msg:M.from.replace('{h}',h.replace('https://',''))});
          const o={progress_callback:pg};if(dt)o.dtype=dt;
          model=await T.SamModel.from_pretrained(ID,o);proc=await T.AutoProcessor.from_pretrained(ID);lastErr=null;break}catch(x){lastErr=x;model=null}
      }
      if(model)break;
    }
    if(!model)throw lastErr||new Error(M.modelFail);
    postMessage({t:'ready'})}
  else if(m.t==='embed'){
    raw=await RI.fromBlob(m.blob);const inp=await proc(raw);emb=await model.get_image_embeddings(inp);postMessage({t:'embedded'})}
  else if(m.t==='click'){
    const inputs=await proc(raw,{input_points:[[m.pts]]});
    const out=await model({...emb,...inputs});
    const masks=await proc.post_process_masks(out.pred_masks,inputs.original_sizes,inputs.reshaped_input_sizes);
    const t2=masks[0],d=t2.dims,H=d[d.length-2],W=d[d.length-1],sc=out.iou_scores.data;let bi=0;
    for(let i=1;i<sc.length;i++)if(sc[i]>sc[bi])bi=i;
    const o=new Uint8Array(W*H),off=bi*W*H;for(let i=0;i<W*H;i++)o[i]=t2.data[off+i]?1:0;
    postMessage({t:'mask',m:o,W,H},[o.buffer])}
}catch(err){postMessage({t:'err',msg:String(err&&err.message||err)})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const w = new Worker(url);
    S.worker = w; S.url = url;
    w.onerror = (e) => { S.failedMsg = String((e && e.message) || 'worker error'); kill(); };
    w.onmessageerror = () => { S.failedMsg = 'worker message error'; kill(); };
    return w;
  }

  function call(msg, want, transfer, timeoutMs) {
    const w = worker();
    return new Promise((res, rej) => {
      let timer = 0;
      const done = (fn, val) => {
        clearTimeout(timer);
        S.pending.delete(off);
        w.removeEventListener('message', h);
        fn(val);
      };
      const off = (e) => done(rej, e);
      const h = (e) => {
        const d = e.data;
        if (d.t === 'st') { segBusy(d.msg); return; }
        if (d.t === 'prog') { const mb = (x) => (x / 1048576).toFixed(1); segBusy(t('aiDl', { l: mb(d.l), t: mb(d.tt) })); return; }
        if (d.t === 'err') { done(rej, new Error(d.msg)); return; }
        if (d.t === want) { done(res, d); }
      };
      S.pending.add(off);
      w.addEventListener('message', h);
      /* 下载模型可以慢一点；embed / click 超过 2 分钟基本是 worker 卡死或爆内存，直接失败重来 */
      timer = setTimeout(() => {
        done(rej, new Error('AI timeout'));
        kill();
      }, timeoutMs || 120000);
      w.postMessage(msg, transfer || []);
    });
  }

  async function ensure() {
    if (S.ready) return;
    if (S.loading) return S.loading;
    S.loading = call({ t: 'init' }, 'ready', null, 300000)
      .then(() => { S.ready = true; })
      .catch((e) => { S.worker && kill(); S.failedMsg = String(e && e.message || e); throw e; })
      .finally(() => { S.loading = null; });
    return S.loading;
  }

  async function pickAt(tile, x, y) {
    if (S.busy) throw new Error('busy');
    S.busy = true;
    const gen = S.gen;
    try {
      /* 先报「加载模型」：模型缓存/初始化本身也要几秒，不能让用户以为已经卡住 */
      segBusy(t('aiLoad')); await _yield();
      await ensure();
      if (S.gen !== gen) throw new Error('stale');
      const key = tile.id + ':' + tile.src.w + 'x' + tile.src.h;
      if (S.embedded !== key) {
        segBusy(t('aiSee')); await _yield();
        const blob = await new Promise((res, rej) => tile.src.cv.toBlob((b) => b ? res(b) : rej(new Error('blob')), 'image/png'));
        await call({ t: 'embed', blob }, 'embedded', null, 120000);
        if (S.gen !== gen) throw new Error('stale');
        S.embedded = key;
      }
      segBusy(t('aiFind')); await _yield();
      const r = await call({ t: 'click', pts: [x, y] }, 'mask', null, 120000);
      if (S.gen !== gen) throw new Error('stale');
      return r;
    } finally {
      S.busy = false;
      segBusy('');
    }
  }

  function reset() { S.embedded = ''; S.gen++; }
  return { ensure, pickAt, reset, setMode, kill, info: () => ({ ready: S.ready, mode: S.mode }), state: S };
})();
