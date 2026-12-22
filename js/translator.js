/* MASSAI PROFESSIONAL CONVERTOR — MASSAI Translator (offline NLLB + high-quality online engines)
   © 2026 Edwin Brown Massai */
const Tr = {
  busy: false, docName: '',
  PROV: {
    claude:   { name: { sw: 'Claude AI (ubora wa juu kabisa)', en: 'Claude AI (highest quality)' }, key: true, model: true },
    google:   { name: { sw: 'Google Cloud Translation', en: 'Google Cloud Translation' }, key: true },
    azure:    { name: { sw: 'Microsoft Translator', en: 'Microsoft Translator' }, key: true, region: true },
    mymemory: { name: { sw: 'MyMemory (bure, bila ufunguo — kikomo cha kila siku)', en: 'MyMemory (free, no key — daily limit)' }, email: true }
  },
  cfg(){ try{ return JSON.parse(localStorage.getItem('mpc_tr_cfg') || '{}'); }catch(e){ return {}; } },
  setCfg(o){ localStorage.setItem('mpc_tr_cfg', JSON.stringify({ ...this.cfg(), ...o })); },
  init(){ this.render(); },
  render(){
    const v = $('#view-tr'); if (!v) return; const C = this.cfg();
    const keepIn = $('#trIn') ? $('#trIn').value : '', keepOut = $('#trOut') ? $('#trOut').value : '';
    const opts = AI.LANGS.map(l => `<option value="${l[2]}">${l[0]}</option>`).join('');
    v.innerHTML = `
    <div class="run-head"><div class="run-icon c-blue">🌍</div><div><h2>${T2('Mtafsiri — Kiswahili ↔ Lugha Nyingine', 'Translator — Swahili ↔ Other Languages')}</h2>
      <p class="muted">${T2('Tafsiri maandishi, PDF, Word au matokeo ya Transcriber; hifadhi kama Word au PDF.', 'Translate text, PDF, Word or Transcriber results; save as Word or PDF.')}</p></div></div>
    <div class="panel" style="margin-bottom:14px">
      <div class="seg" id="trEng">
        <button data-e="online">🌐 ${T2('Online — ubora wa juu', 'Online — high quality')}</button>
        <button data-e="offline">📴 ${T2('Offline — bila mtandao', 'Offline — no internet')}</button>
      </div>
      <div id="trOnline" class="opts" style="margin-top:10px">
        <div class="opt"><label>${T2('Huduma', 'Service')}</label><select id="trProv">${Object.entries(this.PROV).map(([k, p]) => `<option value="${k}">${L(p.name)}</option>`).join('')}</select></div>
        <div class="opt" id="trKeyRow"><label>${T2('Ufunguo (API key)', 'API key')} <small class="muted">— ${T2('unahifadhiwa kwenye kifaa hiki tu', 'stored on this device only')}</small></label><input type="password" id="trKey" autocomplete="off"></div>
        <div class="opt" id="trRegionRow"><label>${T2('Eneo la Azure (region), mf. westeurope', 'Azure region, e.g. westeurope')}</label><input type="text" id="trRegion"></div>
        <div class="opt" id="trModelRow"><label>${T2('Modeli ya Claude', 'Claude model')}</label><input type="text" id="trModel" placeholder="claude-sonnet-5-5"></div>
        <div class="opt" id="trEmailRow"><label>${T2('Barua pepe (hiari — inaongeza kikomo cha bure)', 'Email (optional — raises the free limit)')}</label><input type="text" id="trEmail" placeholder="edwinmasai@gmail.com"></div>
        <small class="muted" id="trProvHelp"></small>
      </div>
      <div id="trOffline" style="margin-top:10px" hidden>
        <p class="muted" style="font-size:13.5px">${T2('Inatumia modeli ya AI ya NLLB-200 ndani ya kifaa. Inapakuliwa mara moja tu', 'Uses the NLLB-200 AI model on your device. It downloads once only')} (${AI.MT.size}); ${T2('baada ya hapo inafanya kazi bila mtandao. Ubora ni mzuri, lakini huduma za online ni bora zaidi kwa nyaraka rasmi.', 'after that it works offline. Quality is good, but online services are better for official documents.')}</p>
        <small id="trMtInfo"></small>
      </div>
    </div>
    <div class="tr-langs">
      <select id="trFrom">${opts}</select>
      <button class="btn" id="trSwap" title="Swap">⇄</button>
      <select id="trTo">${opts}</select>
    </div>
    <div class="tr-grid">
      <div class="panel">
        <div class="panel-h" style="display:flex;justify-content:space-between;align-items:center">${T2('Maandishi asilia', 'Original text')}
          <label class="btn small"><input type="file" id="trFile" accept="application/pdf,.pdf,.docx,.txt,.md,.html,.htm,.srt" hidden>📂 ${T2('Fungua faili', 'Open file')}</label></div>
        <textarea id="trIn" class="tx-out" placeholder="${T2('Andika au bandika maandishi hapa, au fungua PDF/Word…', 'Type or paste text here, or open a PDF/Word file…')}"></textarea>
        <div class="muted" id="trInfo" style="font-size:12.5px;margin-top:4px"></div>
      </div>
      <div class="panel">
        <div class="panel-h">${T2('Tafsiri', 'Translation')}</div>
        <textarea id="trOut" class="tx-out" placeholder="${T2('Tafsiri itatokea hapa (unaweza kuihariri)…', 'The translation appears here (you can edit it)…')}"></textarea>
      </div>
    </div>
    <button class="btn primary big" id="trGo">🌍 ${T2('Tafsiri', 'Translate')}</button>
    <button class="btn ghost small" id="trStop" hidden style="margin-top:8px">⏹ ${T2('Simamisha', 'Stop')}</button>
    <div class="progress" id="trProg" hidden><div class="bar"><i></i></div><div class="ptext"></div></div>
    <div class="res-all" style="margin-top:12px">
      <button class="btn primary" data-save="docx">📝 Word</button><button class="btn blue" data-save="pdf">📄 PDF</button><button class="btn" data-save="txt">TXT</button>
      <button class="btn" id="trCopy">⧉ ${T2('Nakili', 'Copy')}</button><button class="btn" id="trSpeak">🔊 ${T2('Sikiliza', 'Listen')}</button>
      <button class="btn ghost" id="trUse">⇅ ${T2('Tumia tafsiri kama asili', 'Use translation as input')}</button>
    </div>`;
    $('#trIn').value = keepIn; $('#trOut').value = keepOut;
    $('#trFrom').value = C.from || 'sw'; $('#trTo').value = C.to || 'en';
    $('#trProv').value = C.prov || 'claude';
    $('#trKey').value = (C.keys || {})[$('#trProv').value] || ''; $('#trRegion').value = C.region || ''; $('#trModel').value = C.model || ''; $('#trEmail').value = C.email || '';
    $$('#trEng button').forEach(b => b.onclick = () => this.setEng(b.dataset.e));
    this.setEng(C.eng || (navigator.onLine ? 'online' : 'offline'));
    $('#trProv').onchange = () => { this.setCfg({ prov: $('#trProv').value }); $('#trKey').value = (this.cfg().keys || {})[$('#trProv').value] || ''; this.provUI(); };
    $('#trKey').onchange = () => { const k = this.cfg().keys || {}; k[$('#trProv').value] = $('#trKey').value.trim(); this.setCfg({ keys: k }); };
    $('#trRegion').onchange = () => this.setCfg({ region: $('#trRegion').value.trim() });
    $('#trModel').onchange = () => this.setCfg({ model: $('#trModel').value.trim() });
    $('#trEmail').onchange = () => this.setCfg({ email: $('#trEmail').value.trim() });
    $('#trFrom').onchange = () => this.setCfg({ from: $('#trFrom').value }); $('#trTo').onchange = () => this.setCfg({ to: $('#trTo').value });
    $('#trSwap').onclick = () => { const a = $('#trFrom').value; $('#trFrom').value = $('#trTo').value; $('#trTo').value = a; const x = $('#trIn').value; if ($('#trOut').value.trim()){ $('#trIn').value = $('#trOut').value; $('#trOut').value = x; } this.setCfg({ from: $('#trFrom').value, to: $('#trTo').value }); };
    $('#trFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) this.loadFile(f); };
    $('#trGo').onclick = () => this.run(); $('#trStop').onclick = () => { this.stopFlag = true; AI.stop(); };
    $$('[data-save]', v).forEach(b => b.onclick = () => this.save(b.dataset.save));
    $('#trCopy').onclick = () => navigator.clipboard && navigator.clipboard.writeText($('#trOut').value).then(() => toast(t('copied')));
    $('#trSpeak').onclick = () => this.speak();
    $('#trUse').onclick = () => { $('#trIn').value = $('#trOut').value; $('#trOut').value = ''; const a = $('#trFrom').value; $('#trFrom').value = $('#trTo').value; $('#trTo').value = a; };
    this.provUI(); this.mtInfo();
  },
  setEng(e){ this.eng = e; this.setCfg({ eng: e }); $$('#trEng button').forEach(b => b.classList.toggle('on', b.dataset.e === e)); $('#trOnline').hidden = e !== 'online'; $('#trOffline').hidden = e !== 'offline'; },
  provUI(){
    const p = this.PROV[$('#trProv').value];
    $('#trKeyRow').hidden = !p.key; $('#trRegionRow').hidden = !p.region; $('#trModelRow').hidden = !p.model; $('#trEmailRow').hidden = !p.email;
    const help = {
      claude: T2('Pata ufunguo kwenye console.anthropic.com → API Keys. Inalipiwa kwa matumizi (bei ndogo kwa ukurasa). Ubora bora kwa Kiswahili na nyaraka rasmi.', 'Get a key at console.anthropic.com → API Keys. Pay-as-you-go (small cost per page). Best quality for Swahili and formal documents.'),
      google: T2('Washa "Cloud Translation API" kwenye console.cloud.google.com, kisha tengeneza API key. Herufi 500,000 za kwanza kila mwezi ni bure.', 'Enable "Cloud Translation API" at console.cloud.google.com and create an API key. The first 500,000 characters each month are free.'),
      azure: T2('Tengeneza "Translator" resource kwenye portal.azure.com; nakili Key na Region. Herufi milioni 2 kila mwezi ni bure (F0).', 'Create a "Translator" resource at portal.azure.com; copy the Key and Region. 2 million characters per month are free (F0).'),
      mymemory: T2('Haihitaji ufunguo. Kikomo: herufi ~5,000 kwa siku (~50,000 ukiweka barua pepe). Ubora wa wastani.', 'No key needed. Limit: ~5,000 characters a day (~50,000 with an email). Average quality.')
    }[$('#trProv').value];
    $('#trProvHelp').textContent = help;
  },
  async mtInfo(){ const ok = await AI.cached(AI.MT.model); const i = $('#trMtInfo'); if (i) i.innerHTML = ok ? '✔ ' + T2('Modeli imeshapakuliwa — inafanya kazi bila mtandao', 'Model downloaded — works offline') : '⬇ ' + T2('Itapakuliwa mara ya kwanza utakapotafsiri', 'Downloads the first time you translate') + ` (${AI.MT.size})`; },
  open(text, iso){ App.go('tr'); $('#trIn').value = text; if (iso && AI.LANGS.some(l => l[2] === iso)) $('#trFrom').value = iso; if ($('#trFrom').value === $('#trTo').value) $('#trTo').value = $('#trFrom').value === 'sw' ? 'en' : 'sw'; $('#trOut').value = ''; },
  async openDoc(doc){ App.go('tr'); await this.loadPdf(doc); },

  /* ---------- reading files ---------- */
  async loadFile(f){
    { const s = await snapFiles([f]); if (!s.length) return; f = s[0]; }
    const ext = extOf(f.name); this.docName = f.name;
    try{
      if (ext === 'pdf'){ const d = await Engine.open(new Uint8Array(await f.arrayBuffer()), f.name); await this.loadPdf(d); return; }
      let text = '';
      if (ext === 'docx'){ const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() }); text = this.htmlText(r.value); }
      else if (ext === 'html' || ext === 'htm') text = this.htmlText(await readAsText(f));
      else if (ext === 'srt') text = (await readAsText(f)).replace(/\r/g, '').split(/\n\n+/).map(b => b.split('\n').filter(l => !/^\d+$/.test(l.trim()) && !/-->/.test(l)).join(' ')).filter(Boolean).join('\n\n');
      else text = await readAsText(f);
      $('#trIn').value = text.trim(); $('#trOut').value = ''; $('#trInfo').textContent = '📄 ' + f.name + ' — ' + text.length.toLocaleString() + T2(' herufi', ' characters');
    }catch(e){ toast(e.message, 'err'); }
  },
  htmlText(html){ const d = new DOMParser().parseFromString(html, 'text/html'); const out = [];
    d.body.querySelectorAll('h1,h2,h3,h4,p,li,td,th,pre,blockquote').forEach(n => { if (n.closest('li') && n.tagName !== 'LI') return; if (n.closest('td,th') && !/^T[DH]$/.test(n.tagName)) return; const s = n.textContent.replace(/\s+/g, ' ').trim(); if (!s) return; out.push(/^H[1-4]$/.test(n.tagName) ? '# ' + s : (n.tagName === 'LI' ? '• ' + s : s)); });
    return out.join('\n\n'); },
  async loadPdf(doc){
    this.docName = doc.name; Busy.show(t('analyzing'));
    try{
      const A = await Convert.analyzeAll(doc, { images: false, colors: false, ocr: 'auto', lang: 'eng+swa' }, { set: (tx, f) => Busy.set(tx, f) });
      const parts = [];
      for (const a of A){ for (const b of a.blocks){
        if (b.type === 'table') b.rows.forEach(r => parts.push(r.map(c => c.text).join(' | ')));
        else if (b.type === 'heading') parts.push('# ' + b.text.replace(/\t/g, ' ').trim());
        else if (b.text) parts.push(b.text.replace(/\t/g, ' ').trim());
      } }
      const text = parts.join('\n\n'); $('#trIn').value = text; $('#trOut').value = '';
      $('#trInfo').textContent = `📄 ${doc.name} — ${doc.pdf.numPages} ${t('pages')}, ${text.length.toLocaleString()}${T2(' herufi', ' characters')}`;
    }catch(e){ toast(e.message, 'err'); }
    Busy.hide();
  },

  /* ---------- translation ---------- */
  prog(text, f){ const b = $('#trProg'); b.hidden = false; if (text != null) $('.ptext', b).textContent = text; if (f != null) $('.bar i', b).style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; },
  paras(text){ return String(text).replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean); },
  async run(){
    if (this.busy) return;
    const src = $('#trFrom').value, tgt = $('#trTo').value; const text = $('#trIn').value.trim();
    if (!text) return toast(T2('Andika au fungua maandishi kwanza.', 'Type or open some text first.'), 'warn');
    if (src === tgt) return toast(T2('Chagua lugha mbili tofauti.', 'Choose two different languages.'), 'warn');
    const paras = this.paras(text);
    this.busy = true; this.stopFlag = false; $('#trGo').disabled = true; $('#trStop').hidden = false; $('#trOut').value = '';
    const t0 = performance.now();
    try{
      let out;
      if (this.eng === 'offline') out = await this.offline(paras, src, tgt);
      else out = await this.online(paras, src, tgt);
      $('#trOut').value = out.join('\n\n');
      this.prog(`✔ ${t('done')} (${AI.fmtTime((performance.now() - t0) / 1000)})`, 1);
    }catch(e){ console.error(e); if (/failed to fetch|networkerror|load failed/i.test(e.message)) e = new Error(T2('Imeshindwa kupakua modeli ya AI — hakikisha una intaneti (inahitajika mara ya kwanza tu), kisha jaribu tena.', 'Could not download the AI model — check your internet (needed the first time only), then try again.')); this.prog('⚠ ' + e.message); toast(e.message, 'err', 9000); }
    this.busy = false; $('#trGo').disabled = false; $('#trStop').hidden = true; this.mtInfo();
  },
  /* keep "# " heading markers and "• " bullets outside of the text sent to engines */
  wrap(p){ const m = p.match(/^(#{1,3} |• |- )/); return m ? { pre: m[1], body: p.slice(m[1].length) } : { pre: '', body: p }; },
  sentences(s, max){ const out = []; let cur = ''; for (const part of s.match(/[^.!?。؟]+[.!?。؟]*\s*/g) || [s]){ if ((cur + part).length > max && cur){ out.push(cur.trim()); cur = ''; } cur += part; } if (cur.trim()) out.push(cur.trim()); return out; },
  async offline(paras, src, tgt){
    const S = AI.lang(src)[1], G = AI.lang(tgt)[1];
    if (!(await AI.cached(AI.MT.model)) && !navigator.onLine) throw new Error(T2('Modeli ya offline haijapakuliwa. Unganisha intaneti mara ya kwanza.', 'The offline model is not downloaded yet. Connect to the internet the first time.'));
    // split paragraphs into sentence pieces for accuracy
    const W = paras.map(p => this.wrap(p)); const pieces = []; const map = [];
    W.forEach((w, i) => this.sentences(w.body, 380).forEach(s => { map.push(i); pieces.push(s); }));
    this.prog(T2('Inaandaa AI…', 'Preparing AI…'), 0.02);
    const g = await AI.gpu();
    const res = await AI.call({ type: 'mt', model: AI.MT.model, dtype: AI.MT.dtype, gpu: g, texts: pieces, src: S, tgt: G }, m => {
      if (m.type === 'download') this.prog(AI.dlText(m), m.total ? m.loaded / m.total * 0.3 : null);
      else if (m.type === 'progress') this.prog(`${T2('Inatafsiri', 'Translating')} ${m.done}/${m.total}`, 0.3 + 0.7 * m.done / m.total);
    });
    const out = W.map(w => ({ pre: w.pre, txt: [] })); res.texts.forEach((s, k) => out[map[k]].txt.push(s));
    return out.map(o => o.pre + o.txt.join(' '));
  },
  async online(paras, src, tgt){
    if (!navigator.onLine) throw new Error(T2('Hakuna intaneti. Tumia "Offline".', 'No internet. Use "Offline".'));
    const prov = $('#trProv').value; const C = this.cfg(); const key = ((C.keys || {})[prov] || $('#trKey').value || '').trim();
    if (this.PROV[prov].key && !key) throw new Error(T2('Weka ufunguo (API key) wa huduma hii kwanza, au chagua MyMemory/Offline.', 'Enter this service’s API key first, or choose MyMemory/Offline.'));
    const W = paras.map(p => this.wrap(p)); const bodies = W.map(w => w.body);
    // batch by characters
    const lim = { claude: 6000, google: 25000, azure: 25000, mymemory: 480 }[prov];
    const batches = []; let cur = [], len = 0;
    bodies.forEach((b, i) => { if (cur.length && (len + b.length > lim || cur.length >= 90)){ batches.push(cur); cur = []; len = 0; } cur.push(i); len += b.length; });
    if (cur.length) batches.push(cur);
    const out = new Array(bodies.length);
    for (let k = 0; k < batches.length; k++){
      if (this.stopFlag) throw new Error(T2('Imesimamishwa', 'Stopped'));
      this.prog(`${T2('Inatafsiri', 'Translating')} ${k + 1}/${batches.length}`, (k + 0.1) / batches.length);
      const texts = batches[k].map(i => bodies[i]);
      const r = await this['p_' + prov](texts, src, tgt, key, C);
      batches[k].forEach((i, j) => out[i] = r[j] ?? '');
      $('#trOut').value = out.map((s, i) => s == null ? '' : W[i].pre + s).filter(Boolean).join('\n\n');
    }
    return out.map((s, i) => W[i].pre + (s || ''));
  },
  async http(url, init){
    let r; try{ r = await fetch(url, init); }catch(e){ throw new Error(T2('Imeshindwa kufikia huduma — angalia intaneti.', 'Could not reach the service — check your internet.')); }
    if (!r.ok){ let msg = ''; try{ const j = await r.json(); msg = (j.error && (j.error.message || j.error.type)) || j.message || JSON.stringify(j).slice(0, 200); }catch(e){}
      if (r.status === 401 || r.status === 403) throw new Error(T2('Ufunguo (API key) si sahihi au hauna ruhusa. ', 'The API key is wrong or not allowed. ') + msg);
      if (r.status === 429) throw new Error(T2('Kikomo cha matumizi kimefikiwa — subiri kidogo au tumia huduma nyingine. ', 'Usage limit reached — wait a little or use another service. ') + msg);
      throw new Error(`HTTP ${r.status}: ${msg}`); }
    return r.json();
  },
  async p_claude(texts, src, tgt, key, C){
    const model = (C.model || '').trim() || 'claude-sonnet-5-5';
    const SL = AI.lang(src)[0], TL = AI.lang(tgt)[0];
    const prompt = `Translate every string in the JSON array below from ${SL} into ${TL}. Translate faithfully and naturally, keeping the meaning, tone, names, numbers and any formatting such as "|" table separators. Use proper, formal ${TL} where the source is formal. Return ONLY a JSON array of exactly ${texts.length} translated strings, in the same order, with no commentary.\n\n${JSON.stringify(texts)}`;
    const j = await this.http('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 16000, messages: [ { role: 'user', content: prompt } ] }) });
    const txt = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    let arr; try{ arr = JSON.parse(txt.slice(txt.indexOf('['), txt.lastIndexOf(']') + 1)); }catch(e){ arr = null; }
    if (!Array.isArray(arr) || arr.length !== texts.length){ // fall back to one by one
      arr = []; for (const s of texts) arr.push((await this.p_claude([s], src, tgt, key, C))[0]); }
    return arr.map(String);
  },
  async p_google(texts, src, tgt, key){
    const j = await this.http('https://translation.googleapis.com/language/translate/v2?key=' + encodeURIComponent(key), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: texts, source: src, target: tgt, format: 'text' }) });
    return j.data.translations.map(x => x.translatedText);
  },
  async p_azure(texts, src, tgt, key, C){
    const h = { 'content-type': 'application/json', 'Ocp-Apim-Subscription-Key': key }; if (C.region) h['Ocp-Apim-Subscription-Region'] = C.region;
    const j = await this.http(`https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=${src}&to=${tgt}`, { method: 'POST', headers: h, body: JSON.stringify(texts.map(t0 => ({ Text: t0 }))) });
    return j.map(x => x.translations[0].text);
  },
  async p_mymemory(texts, src, tgt, key, C){
    const out = [];
    for (const s of texts){
      const parts = s.length > 480 ? this.sentences(s, 470) : [s]; const tr = [];
      for (const p of parts){
        const j = await this.http(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(p)}&langpair=${src}|${tgt}${C.email ? '&de=' + encodeURIComponent(C.email) : ''}`);
        if (j.responseStatus && +j.responseStatus !== 200) throw new Error('MyMemory: ' + (j.responseDetails || j.responseStatus));
        tr.push(j.responseData.translatedText); await sleep(120);
      }
      out.push(tr.join(' '));
    }
    return out;
  },
  async save(kind){
    const text = $('#trOut').value.trim(); if (!text) return toast(T2('Hakuna tafsiri bado.', 'No translation yet.'), 'warn');
    const tl = AI.lang($('#trTo').value)[0], sl = AI.lang($('#trFrom').value)[0];
    const title = (this.docName ? baseName(this.docName) : T2('Tafsiri', 'Translation')) + ` (${tl})`;
    const meta = `${T2('Imetafsiriwa kutoka', 'Translated from')} ${sl} ${T2('kwenda', 'to')} ${tl} · ${this.eng === 'offline' ? 'Offline AI (NLLB-200)' : L(this.PROV[$('#trProv').value].name)} · ${new Date().toLocaleDateString(LANG === 'sw' ? 'sw-TZ' : 'en-GB')}`;
    Busy.show(t('building')); try{ await DocOut.saveAs(kind, title, text, meta, (this.docName ? baseName(this.docName) : 'MASSAI_Tafsiri') + '_' + $('#trTo').value); }catch(e){ toast(e.message, 'err'); } Busy.hide();
  },
  speak(){
    const s = $('#trOut').value.trim(); if (!s || !('speechSynthesis' in window)) return;
    if (speechSynthesis.speaking){ speechSynthesis.cancel(); return; }
    const iso = $('#trTo').value; const u = new SpeechSynthesisUtterance(s.slice(0, 30000));
    const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(iso)); if (v) u.voice = v; u.lang = v ? v.lang : iso;
    speechSynthesis.speak(u);
  }
};
