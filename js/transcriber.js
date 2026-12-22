/* MASSAI PROFESSIONAL CONVERTOR — MASSAI Transcriber (speech → text → Word/PDF)
   © 2026 Edwin Brown Massai */
const Tx = {
  src: null, srcName: '', segments: [], rec: null, recChunks: [], recBlob: null, live: null, busy: false, mode: 'file',
  init(){ this.render(); },
  css(){ return ''; },
  render(){
    const v = $('#view-tx'); if (!v) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const liveOk = !!SR && !NATIVE;
    const keep = $('#txOut') ? $('#txOut').value : '';
    v.innerHTML = `
    <div class="run-head"><div class="run-icon c-green">🎙</div><div><h2>${T2('Transcriber — Sauti kuwa Maandishi', 'Transcriber — Speech to Text')}</h2>
      <p class="muted">${T2('Faili la sauti au video, au rekodi mpya → maandishi → Word au PDF. AI inafanya kazi ndani ya kifaa chako.', 'Audio/video file or a new recording → text → Word or PDF. The AI runs on your device.')}</p></div></div>
    <div class="run-grid">
      <div class="panel">
        <div class="panel-h">1. ${T2('Chanzo cha sauti', 'Audio source')}</div>
        <div class="seg" id="txModes">
          <button data-m="file">📁 ${T2('Faili (sauti/video)', 'File (audio/video)')}</button>
          <button data-m="rec">🎙 ${T2('Rekodi', 'Record')}</button>
          ${liveOk ? `<button data-m="live">🗣 ${T2('Andika ninapoongea (mtandao)', 'Live dictation (online)')}</button>` : ''}
        </div>
        <div id="txSrcFile" class="tx-pane">
          <label class="dropzone" id="txDrop"><input type="file" id="txFile" accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.amr,.mp4,.webm,.mkv,.mov,.3gp" hidden>
            <div class="dz-icon">🎵</div><div class="dz-title">${T2('Chagua faili la sauti au video', 'Choose an audio or video file')}</div>
            <div class="dz-sub">MP3, WAV, M4A, OGG, OPUS, FLAC, MP4, WEBM, MOV, 3GP</div></label>
        </div>
        <div id="txSrcRec" class="tx-pane" hidden>
          <div class="tx-rec">
            <button class="tx-recbtn" id="txRecBtn" title="Record"><i></i></button>
            <div><div class="tx-timer" id="txTimer">00:00</div><canvas id="txLevel" width="220" height="34"></canvas></div>
            <button class="btn small" id="txPause" disabled>⏸</button>
          </div>
          <p class="muted" style="font-size:13px">${T2('Bonyeza kitufe chekundu kuanza; bonyeza tena kumaliza. Rekodi inaweza kuhifadhiwa pia.', 'Tap the red button to start; tap again to finish. The recording can also be saved.')}</p>
          <button class="btn small" id="txSaveRec" hidden>💾 ${T2('Hifadhi rekodi', 'Save recording')}</button>
        </div>
        <div id="txSrcLive" class="tx-pane" hidden>
          <p class="muted" style="font-size:13px">${T2('Inaandika papo hapo unapoongea kwa kutumia huduma ya Google (inahitaji intaneti). Inafaa kwa Kiswahili.', 'Types instantly as you speak using Google’s service (needs internet). Works well for Swahili.')}</p>
          <button class="btn primary big" id="txLiveBtn">🗣 ${T2('Anza kusikiliza', 'Start listening')}</button>
          <div class="muted" id="txInterim" style="min-height:22px;margin-top:8px;font-style:italic"></div>
        </div>
        <div id="txMedia" style="margin-top:10px"></div>
      </div>
      <div class="panel">
        <div class="panel-h">2. ${T2('Machaguo', 'Options')}</div>
        <div class="opts">
          <div class="opt"><label>${T2('Lugha inayozungumzwa', 'Spoken language')}</label>
            <select id="txLang">${AI.LANGS.filter(l => l[3]).map(l => `<option value="${l[3]}" data-iso="${l[2]}">${l[0]}</option>`).join('')}<option value="auto">${T2('Tambua yenyewe', 'Auto-detect')}</option></select></div>
          <div class="opt"><label>${T2('Modeli ya AI', 'AI model')}</label>
            <select id="txModel">${Object.entries(AI.ASR).map(([k, c]) => `<option value="${k}">${L(c.name)} — ${c.size}</option>`).join('')}</select>
            <small id="txModelInfo"></small></div>
          <div class="opt check"><label><input type="checkbox" id="txTs"> ${T2('Weka muda (timestamps) kwenye maandishi', 'Include timestamps in the text')}</label></div>
        </div>
        <button class="btn primary big" id="txGo">▶ ${T2('Geuza sauti kuwa maandishi', 'Convert speech to text')}</button>
        <button class="btn ghost small" id="txStop" hidden style="margin-top:8px">⏹ ${T2('Simamisha', 'Stop')}</button>
        <div class="progress" id="txProg" hidden><div class="bar"><i></i></div><div class="ptext"></div></div>
      </div>
      <div class="panel full">
        <div class="panel-h">3. ${T2('Maandishi (unaweza kuyahariri)', 'Text (you can edit it)')}</div>
        <textarea id="txOut" class="tx-out" placeholder="${T2('Maandishi yatatokea hapa…', 'The text will appear here…')}"></textarea>
        <div class="res-all" style="margin-top:10px">
          <button class="btn primary" data-save="docx">📝 Word</button>
          <button class="btn blue" data-save="pdf">📄 PDF</button>
          <button class="btn" data-save="txt">TXT</button>
          <button class="btn" id="txSrt">🎬 SRT (subtitles)</button>
          <button class="btn" id="txCopy">⧉ ${T2('Nakili', 'Copy')}</button>
          <button class="btn dark" id="txTranslate">🌍 ${T2('Tafsiri', 'Translate')}</button>
          <button class="btn ghost" id="txClear">🗑 ${T2('Futa', 'Clear')}</button>
        </div>
        <details class="credits" style="margin-top:14px"><summary>⚙ ${T2('Modeli zilizopakuliwa', 'Downloaded models')}</summary>
          <p id="txStore" class="muted"></p><button class="btn small" id="txClearModels">🗑 ${T2('Futa modeli zote (kurudisha nafasi)', 'Delete all models (free space)')}</button></details>
      </div>
    </div>`;
    $('#txOut').value = keep;
    const lang = localStorage.getItem('mpc_tx_lang') || 'swahili'; $('#txLang').value = lang;
    const mdl = localStorage.getItem('mpc_tx_model') || (NATIVE ? 'max' : 'best'); $('#txModel').value = mdl;
    $('#txTs').checked = localStorage.getItem('mpc_tx_ts') === '1';
    $('#txLang').onchange = e => localStorage.setItem('mpc_tx_lang', e.target.value);
    $('#txModel').onchange = e => { localStorage.setItem('mpc_tx_model', e.target.value); this.modelInfo(); };
    $('#txTs').onchange = e => { localStorage.setItem('mpc_tx_ts', e.target.checked ? '1' : '0'); if (this.segments.length) $('#txOut').value = this.textFrom(this.segments); };
    $$('#txModes button').forEach(b => b.onclick = () => this.setMode(b.dataset.m));
    this.setMode(this.mode === 'live' && !liveOk ? 'file' : this.mode);
    $('#txFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) this.pick(f); };
    const dz = $('#txDrop'); dz.addEventListener('dragover', e => e.preventDefault()); dz.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) this.pick(f); });
    $('#txRecBtn').onclick = () => this.toggleRec(); $('#txPause').onclick = () => this.pauseRec();
    $('#txSaveRec').onclick = () => this.recBlob && saveBlob(this.recBlob, this.srcName);
    if (liveOk) $('#txLiveBtn').onclick = () => this.toggleLive();
    $('#txGo').onclick = () => this.run(); $('#txStop').onclick = () => { AI.stop(); this.done(T2('Imesimamishwa.', 'Stopped.')); };
    $$('[data-save]', v).forEach(b => b.onclick = () => this.save(b.dataset.save));
    $('#txSrt').onclick = () => this.saveSrt();
    $('#txCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('#txOut').value).then(() => toast(t('copied'))); };
    $('#txTranslate').onclick = () => { const s = $('#txOut').value.trim(); if (!s) return; Tr.open(s, ($('#txLang').selectedOptions[0] || {}).dataset ? $('#txLang').selectedOptions[0].dataset.iso : 'sw'); };
    $('#txClear').onclick = () => { $('#txOut').value = ''; this.segments = []; };
    $('#txClearModels').onclick = async () => { if (!(await confirmBox(T2('Futa modeli zote za AI zilizopakuliwa? Zitapakuliwa tena utakapozihitaji.', 'Delete all downloaded AI models? They will download again when needed.')))) return; await AI.clearModels(); toast('✔'); this.modelInfo(); };
    v.querySelector('details').addEventListener('toggle', () => this.storeInfo());
    if (this.src) this.showMedia();
    this.modelInfo();
  },
  setMode(m){ this.mode = m; $$('#txModes button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    $('#txSrcFile').hidden = m !== 'file'; $('#txSrcRec').hidden = m !== 'rec'; const l = $('#txSrcLive'); if (l) l.hidden = m !== 'live';
    $('#txGo').hidden = m === 'live'; },
  async modelInfo(){
    const k = $('#txModel').value, c = AI.ASR[k]; const ok = await AI.cached(c.model);
    $('#txModelInfo').innerHTML = ok ? `✔ ${T2('Imeshapakuliwa — inafanya kazi bila mtandao', 'Downloaded — works offline')}` : `⬇ ${T2('Itapakuliwa mara moja tu', 'Downloads once only')} (${c.size}) — ${T2('inahitaji intaneti mara ya kwanza', 'needs internet the first time')}`;
  },
  async storeInfo(){ const e = await AI.storageInfo(); $('#txStore').textContent = e ? T2('Nafasi inayotumika na app: ', 'Storage used by the app: ') + fmtSize(e.usage || 0) : ''; },
  async pick(f){ const s = await snapFiles([f]); if (s.length) this.setSource(s[0], f.name); },
  setSource(blob, name){ this.src = blob; this.srcName = name; this.showMedia(); toast('✔ ' + name); },
  showMedia(){
    const box = $('#txMedia'); box.innerHTML = ''; if (!this.src) return;
    const url = URL.createObjectURL(this.src); const isV = /^video\//.test(this.src.type) || /\.(mp4|webm|mov|mkv|3gp)$/i.test(this.srcName);
    const media = el(isV ? 'video' : 'audio', { src: url, controls: true, style: { width: '100%', maxHeight: '220px', borderRadius: '10px' } });
    this.media = media;
    box.append(el('div', { class: 'muted', style: { fontSize: '13px', marginBottom: '6px' } }, '🎵 ' + this.srcName + ' · ' + fmtSize(this.src.size)), media);
  },

  /* ---------- recording ---------- */
  async toggleRec(){
    if (this.rec && this.rec.state !== 'inactive'){ this.rec.stop(); return; }
    try{
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
      this.rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : {});
      this.recChunks = []; this.rec.ondataavailable = e => e.data.size && this.recChunks.push(e.data);
      const ext = /mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
      this.rec.onstop = () => {
        stream.getTracks().forEach(tr => tr.stop()); cancelAnimationFrame(this.lvlRaf); clearInterval(this.tmr); try{ this.actx.close(); }catch(e){}
        this.recBlob = new Blob(this.recChunks, { type: mime || 'audio/webm' });
        const d = new Date(), z = n => String(n).padStart(2, '0');
        this.setSource(this.recBlob, `MASSAI_Rekodi_${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.${ext}`);
        $('#txRecBtn').classList.remove('on'); $('#txPause').disabled = true; $('#txSaveRec').hidden = false;
        this.releaseWake();
      };
      this.rec.start(1000); $('#txRecBtn').classList.add('on'); $('#txPause').disabled = false; this.keepAwake();
      // timer + level meter
      const t0 = Date.now(); let paused = 0, pAt = 0; this.recPause = { get: () => paused, set: v => paused = v, at: v => (v !== undefined ? pAt = v : pAt) };
      this.tmr = setInterval(() => { if (this.rec.state === 'recording'){ const s = (Date.now() - t0 - paused) / 1000; $('#txTimer').textContent = AI.fmtTime(s); } }, 250);
      this.actx = new (window.AudioContext || window.webkitAudioContext)(); const an = this.actx.createAnalyser(); an.fftSize = 512; this.actx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize); const cv = $('#txLevel'), g = cv.getContext('2d');
      const draw = () => { an.getByteTimeDomainData(buf); let pk = 0; for (const x of buf) pk = Math.max(pk, Math.abs(x - 128)); const lv = Math.min(1, pk / 100);
        g.clearRect(0, 0, cv.width, cv.height); g.fillStyle = 'rgba(128,128,128,.2)'; g.fillRect(0, 12, cv.width, 10);
        const gr = g.createLinearGradient(0, 0, cv.width, 0); gr.addColorStop(0, '#1EB53A'); gr.addColorStop(.7, '#FCD116'); gr.addColorStop(1, '#e53935'); g.fillStyle = gr; g.fillRect(0, 12, cv.width * lv, 10);
        this.lvlRaf = requestAnimationFrame(draw); };
      draw();
    }catch(e){ toast(T2('Maikrofoni haipatikani au ruhusa imekataliwa.', 'Microphone unavailable or permission denied.') + ' ' + e.message, 'err', 6000); }
  },
  pauseRec(){ if (!this.rec) return; if (this.rec.state === 'recording'){ this.rec.pause(); this.recPause.at(Date.now()); $('#txPause').textContent = '▶'; } else if (this.rec.state === 'paused'){ this.recPause.set(this.recPause.get() + Date.now() - this.recPause.at()); this.rec.resume(); $('#txPause').textContent = '⏸'; } },
  async keepAwake(){ try{ this.wake = await navigator.wakeLock.request('screen'); }catch(e){} },
  releaseWake(){ try{ this.wake && this.wake.release(); }catch(e){} this.wake = null; },

  /* ---------- live dictation (Web Speech API, online) ---------- */
  toggleLive(){
    if (this.live){ this.live.stop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const r = new SR();
    const iso = ($('#txLang').selectedOptions[0] && $('#txLang').selectedOptions[0].dataset.iso) || 'sw';
    r.lang = { sw: 'sw-TZ', en: 'en-GB', fr: 'fr-FR', ar: 'ar-SA', zh: 'zh-CN', de: 'de-DE', es: 'es-ES', pt: 'pt-PT' }[iso] || iso;
    r.continuous = true; r.interimResults = true;
    const out = $('#txOut');
    r.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++){ const res = e.results[i]; if (res.isFinal){ const s = res[0].transcript.trim(); if (s){ out.value += (out.value && !/\s$/.test(out.value) ? ' ' : '') + s.charAt(0).toUpperCase() + s.slice(1) + (/[.?!]$/.test(s) ? '' : '.'); out.scrollTop = out.scrollHeight; } } else interim += res[0].transcript; } $('#txInterim').textContent = interim; };
    r.onerror = e => { if (e.error !== 'no-speech') toast(T2('Hitilafu ya kusikiliza: ', 'Listening error: ') + e.error + (e.error === 'network' ? T2(' — angalia intaneti', ' — check internet') : ''), 'err'); };
    r.onend = () => { if (this.live && this.liveWant) { try{ r.start(); return; }catch(e){} } this.live = null; $('#txLiveBtn').textContent = '🗣 ' + T2('Anza kusikiliza', 'Start listening'); $('#txLiveBtn').classList.remove('dark'); $('#txInterim').textContent = ''; this.releaseWake(); };
    this.live = r; this.liveWant = true; r.start(); this.keepAwake();
    const stop = r.stop.bind(r); r.stop = () => { this.liveWant = false; stop(); };
    $('#txLiveBtn').textContent = '⏹ ' + T2('Acha kusikiliza', 'Stop listening'); $('#txLiveBtn').classList.add('dark');
  },

  /* ---------- transcription ---------- */
  prog(text, f){ const b = $('#txProg'); b.hidden = false; if (text != null) $('.ptext', b).textContent = text; if (f != null) $('.bar i', b).style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; },
  done(msg){ this.busy = false; $('#txGo').disabled = false; $('#txStop').hidden = true; this.releaseWake(); if (msg) this.prog(msg); this.modelInfo(); },
  async run(){
    if (this.busy) return;
    if (!this.src) return toast(T2('Chagua faili au rekodi sauti kwanza.', 'Choose a file or record audio first.'), 'warn');
    this.busy = true; $('#txGo').disabled = true; $('#txStop').hidden = false; this.keepAwake();
    const t0 = performance.now();
    try{
      this.prog(T2('Inasoma sauti…', 'Reading audio…'), 0.02);
      let dec;
      try{ dec = await AI.decode16k(this.src); }
      catch(e){ throw new Error(T2('Haikuweza kusoma sauti ya faili hili. Jaribu MP3, M4A, WAV au MP4.', 'Could not read the audio in this file. Try MP3, M4A, WAV or MP4.')); }
      const key = $('#txModel').value; const cfg = await AI.asrConfig(key);
      const wasCached = await AI.cached(cfg.model);
      if (!wasCached && !navigator.onLine) throw new Error(T2('Modeli haijapakuliwa bado. Unganisha intaneti mara ya kwanza.', 'The model is not downloaded yet. Connect to the internet the first time.'));
      this.prog(T2('Inaandaa AI…', 'Preparing AI…'), 0.04);
      this.segments = []; const out = $('#txOut'); out.value = '';
      const lang = $('#txLang').value;
      const res = await AI.call({ type: 'asr', model: cfg.model, dtype: cfg.dtype, gpu: cfg.gpu, audio: dec.audio, language: lang }, m => {
        if (m.type === 'download') this.prog(AI.dlText(m), m.total ? m.loaded / m.total * 0.3 : null);
        else if (m.type === 'status' && m.status === 'gpu-fallback') toast(T2('GPU haikufanya kazi — inatumia CPU', 'GPU failed — using CPU'), 'warn');
        else if (m.type === 'progress'){ this.segments.push(...m.segments); out.value = this.textFrom(this.segments); out.scrollTop = out.scrollHeight;
          const el2 = (performance.now() - t0) / 1000; const eta = el2 / m.done * (m.total - m.done);
          this.prog(`${T2('Inageuza', 'Transcribing')} ${AI.fmtTime(Math.min(dec.duration, m.done * 28))} / ${AI.fmtTime(dec.duration)} — ${T2('imebaki takriban', 'about')} ${AI.fmtTime(eta)}${LANG === 'en' ? ' left' : ''}`, 0.3 + 0.7 * m.done / m.total); }
      }, [dec.audio.buffer]);
      this.segments = res.segments; out.value = this.textFrom(res.segments);
      this.done(`✔ ${t('done')} (${AI.fmtTime((performance.now() - t0) / 1000)}, ${res.device === 'webgpu' ? 'GPU' : 'CPU'})`);
      this.prog(null, 1);
    }catch(e){ console.error(e); if (/failed to fetch|networkerror|load failed/i.test(e.message)) e = new Error(T2('Imeshindwa kupakua modeli ya AI — hakikisha una intaneti (inahitajika mara ya kwanza tu), kisha jaribu tena.', 'Could not download the AI model — check your internet (needed the first time only), then try again.')); this.done('⚠ ' + e.message); toast(t('err') + ': ' + e.message, 'err', 8000); }
  },
  textFrom(segs){
    const ts = $('#txTs') && $('#txTs').checked; const paras = []; let cur = null;
    for (const s of segs){
      if (!cur || (s.start - cur.end) > 1.3 || cur.text.length > 420){ cur = { start: s.start, end: s.end, text: s.text }; paras.push(cur); }
      else { cur.text += ' ' + s.text; cur.end = s.end; }
    }
    return paras.map(p => (ts ? `[${AI.fmtTime(p.start)}] ` : '') + p.text.replace(/\s+/g, ' ').trim()).join('\n\n');
  },
  async save(kind){
    const text = $('#txOut').value.trim(); if (!text) return toast(T2('Hakuna maandishi bado.', 'No text yet.'), 'warn');
    const base = baseName(this.srcName || 'MASSAI_Transcript') + '_maandishi';
    const meta = `${T2('Chanzo', 'Source')}: ${this.srcName || '—'} · ${new Date().toLocaleString(LANG === 'sw' ? 'sw-TZ' : 'en-GB')} · MASSAI Transcriber`;
    Busy.show(t('building')); try{ await DocOut.saveAs(kind, T2('Nakala ya Sauti', 'Transcript') + (this.srcName ? ' — ' + baseName(this.srcName) : ''), text, meta, base); }catch(e){ toast(e.message, 'err'); } Busy.hide();
  },
  saveSrt(){
    if (!this.segments.length) return toast(T2('SRT inahitaji matokeo ya Transcriber (si dictation).', 'SRT needs Transcriber results (not dictation).'), 'warn');
    const srt = this.segments.map((s, i) => `${i + 1}\n${AI.fmtTime(s.start, true)} --> ${AI.fmtTime(Math.max(s.end, s.start + 0.5), true)}\n${s.text}\n`).join('\n');
    saveBlob(new Blob([srt], { type: 'application/x-subrip' }), baseName(this.srcName || 'MASSAI') + '.srt');
  }
};
