/* MASSAI PROFESSIONAL CONVERTOR — AI client (talks to ai-worker.js), audio helpers
   © 2026 Edwin Brown Massai */
const T2 = (sw, en) => LANG === 'sw' ? sw : en;
const AI = {
  worker: null, seq: 0, pending: new Map(),
  ASR: {
    best:  { model: 'onnx-community/whisper-small', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, size: '~460 MB',
             name: { sw: 'Bora (inapendekezwa kwa Kiswahili)', en: 'Best (recommended for Swahili)' } },
    light: { model: 'onnx-community/whisper-base', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, size: '~150 MB',
             name: { sw: 'Nyepesi (haraka, simu za kawaida)', en: 'Light (fast, ordinary phones)' } },
    max:   { model: 'onnx-community/whisper-large-v3-turbo', dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' }, dtypeGpu: { encoder_model: 'fp16', decoder_model_merged: 'q4' }, size: '~1 GB',
             name: { sw: 'Bora Zaidi (kompyuta yenye nguvu)', en: 'Maximum (powerful computers)' } }
  },
  MT: { model: 'Xenova/nllb-200-distilled-600M', dtype: 'q8', size: '~900 MB' },
  /* language list: [ui name, NLLB code, ISO code, Whisper name] */
  LANGS: [
    ['Kiswahili', 'swh_Latn', 'sw', 'swahili'], ['English', 'eng_Latn', 'en', 'english'], ['Français', 'fra_Latn', 'fr', 'french'],
    ['العربية (Arabic)', 'arb_Arab', 'ar', 'arabic'], ['中文 (Chinese)', 'zho_Hans', 'zh', 'chinese'], ['Deutsch', 'deu_Latn', 'de', 'german'],
    ['Español', 'spa_Latn', 'es', 'spanish'], ['Português', 'por_Latn', 'pt', 'portuguese'], ['Italiano', 'ita_Latn', 'it', 'italian'],
    ['Русский (Russian)', 'rus_Cyrl', 'ru', 'russian'], ['हिन्दी (Hindi)', 'hin_Deva', 'hi', 'hindi'], ['日本語 (Japanese)', 'jpn_Jpan', 'ja', 'japanese'],
    ['한국어 (Korean)', 'kor_Hang', 'ko', 'korean'], ['Türkçe', 'tur_Latn', 'tr', 'turkish'], ['Kinyarwanda', 'kin_Latn', 'rw', null],
    ['Luganda', 'lug_Latn', 'lg', null], ['Soomaali (Somali)', 'som_Latn', 'so', 'somali'], ['አማርኛ (Amharic)', 'amh_Ethi', 'am', 'amharic'],
    ['isiZulu', 'zul_Latn', 'zu', null], ['Yorùbá', 'yor_Latn', 'yo', 'yoruba'], ['Hausa', 'hau_Latn', 'ha', 'hausa'], ['Kikuyu', 'kik_Latn', 'ki', null],
    ['Lingala', 'lin_Latn', 'ln', 'lingala'], ['Afrikaans', 'afr_Latn', 'af', 'afrikaans'], ['Nederlands', 'nld_Latn', 'nl', 'dutch']
  ],
  lang(iso){ return this.LANGS.find(l => l[2] === iso) || this.LANGS[0]; },

  ensure(){
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL('js/ai-worker.js', location.href), { type: 'module' });
    this.worker.onmessage = (e) => { const m = e.data; const p = this.pending.get(m.id); if (!p) return;
      if (m.type === 'done'){ this.pending.delete(m.id); p.res(m.result); }
      else if (m.type === 'error'){ this.pending.delete(m.id); p.rej(new Error(m.error)); }
      else p.on && p.on(m); };
    this.worker.onerror = (e) => { for (const [, p] of this.pending) p.rej(new Error(e.message || 'AI worker error')); this.pending.clear(); this.worker = null; };
    return this.worker;
  },
  call(msg, on, transfer){
    const id = ++this.seq; const w = this.ensure();
    return new Promise((res, rej) => { this.pending.set(id, { res, rej, on }); w.postMessage({ ...msg, id }, transfer || []); });
  },
  stop(){ if (this.worker){ this.worker.terminate(); this.worker = null; } for (const [, p] of this.pending) p.rej(new Error(T2('Imesimamishwa', 'Stopped'))); this.pending.clear(); },
  async gpu(){ try{ return !!(navigator.gpu && await navigator.gpu.requestAdapter()); }catch(e){ return false; } },
  async asrConfig(key){ const c = this.ASR[key] || this.ASR.best; const g = await this.gpu(); return { model: c.model, dtype: (g && c.dtypeGpu) || c.dtype, gpu: g }; },
  async cached(model){
    try{ const c = await caches.open('transformers-cache'); const ks = await c.keys(); return ks.some(r => r.url.includes(model) && /\.onnx/.test(r.url)); }catch(e){ return false; }
  },
  async clearModels(){ try{ await caches.delete('transformers-cache'); }catch(e){} },
  async storageInfo(){ try{ const e = await navigator.storage.estimate(); return e; }catch(e){ return null; } },

  /* ---------- audio ---------- */
  async decode16k(fileOrBlob){
    const buf = await fileOrBlob.arrayBuffer();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let ab;
    try{ ab = await ctx.decodeAudioData(buf.slice(0)); }
    finally{ try{ ctx.close(); }catch(e){} }
    const len = Math.ceil(ab.duration * 16000);
    const off = new OfflineAudioContext(1, Math.max(1, len), 16000);
    const src = off.createBufferSource(); src.buffer = ab; src.connect(off.destination); src.start();
    const r = await off.startRendering();
    return { audio: r.getChannelData(0), duration: ab.duration };
  },
  fmtTime(s, srt){ s = Math.max(0, s); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), sec = Math.floor(s%60), ms = Math.round((s - Math.floor(s))*1000);
    const z = (n, k=2) => String(n).padStart(k, '0');
    return srt ? `${z(h)}:${z(m)}:${z(sec)},${z(ms,3)}` : (h ? `${h}:${z(m)}:${z(sec)}` : `${z(m)}:${z(sec)}`); },

  /* ---------- download progress UI helper ---------- */
  dlText(m){ if (!m.total) return T2('Inapakua modeli…', 'Downloading model…'); return T2('Inapakua modeli (mara moja tu): ', 'Downloading model (one time only): ') + fmtSize(m.loaded) + ' / ' + fmtSize(m.total); }
};

/* ---------- shared document export helpers ---------- */
const DocOut = {
  async docx(title, paras, meta){
    const D = docx;
    const kids = [ new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [ new D.TextRun({ text: title, bold: true, size: 32, color: '000000' }) ] }) ];
    if (meta) kids.push(new D.Paragraph({ spacing: { after: 200 }, children: [ new D.TextRun({ text: meta, italics: true, size: 18, color: '555555' }) ] }));
    for (const p of paras){
      if (p.h) kids.push(new D.Paragraph({ heading: D.HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 }, children: [ new D.TextRun({ text: p.text, bold: true, size: 26, color: '000000' }) ] }));
      else { const runs = []; if (p.ts) runs.push(new D.TextRun({ text: p.ts + '  ', bold: true, color: '1EB53A', size: 20 })); runs.push(new D.TextRun({ text: p.text, size: 24 }));
        kids.push(new D.Paragraph({ spacing: { after: 160, line: 300 }, alignment: D.AlignmentType.JUSTIFIED, children: runs })); }
    }
    kids.push(new D.Paragraph({ spacing: { before: 300 }, alignment: D.AlignmentType.CENTER, children: [ new D.TextRun({ text: 'MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026', size: 16, color: '888888' }) ] }));
    const d = new D.Document({ creator: 'MASSAI PROFESSIONAL CONVERTOR', title, styles: { default: { document: { run: { font: 'Calibri', size: 24 } } } },
      sections: [ { properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kids } ] });
    return await D.Packer.toBlob(d);
  },
  async pdf(title, paras, meta){
    const blocks = [ { type: 'h', level: 1, runs: [ { text: title } ] } ];
    if (meta) blocks.push({ type: 'p', runs: [ { text: meta, italic: true, color: '#555555', size: 9 } ] });
    for (const p of paras){
      if (p.h) blocks.push({ type: 'h', level: 3, runs: [ { text: p.text } ] });
      else blocks.push({ type: 'p', align: 'justify', runs: (p.ts ? [ { text: p.ts + '  ', bold: true, color: '#1EB53A' } ] : []).concat([ { text: p.text } ]) });
    }
    blocks.push({ type: 'p', align: 'center', runs: [ { text: 'MASSAI PROFESSIONAL CONVERTOR — Edwin Brown Massai © 2026', size: 8, color: '#888888' } ] });
    const bytes = await Typeset.run(blocks, { margin: 56, title });
    return new Blob([bytes], { type: MIME.pdf });
  },
  /* split free text (from a textarea) into paragraphs; lines starting with [mm:ss] keep their stamp */
  parse(text){
    return String(text || '').replace(/\r/g, '').split(/\n\s*\n|\n(?=\[\d)/).map(s => s.trim()).filter(Boolean).map(s => {
      const m = s.match(/^\[(\d[\d:]*)\]\s*([\s\S]*)$/); if (m) return { ts: '[' + m[1] + ']', text: m[2].replace(/\s*\n\s*/g, ' ') };
      if (/^#{1,3}\s/.test(s)) return { h: true, text: s.replace(/^#+\s*/, '') };
      return { text: s.replace(/\s*\n\s*/g, ' ') };
    });
  },
  async saveAs(kind, title, text, meta, base){
    const paras = this.parse(text); base = safeName(base || title);
    if (kind === 'docx') return saveBlob(await this.docx(title, paras, meta), base + '.docx');
    if (kind === 'pdf') return saveBlob(await this.pdf(title, paras, meta), base + '.pdf');
    return saveBlob(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }), base + '.txt');
  }
};
