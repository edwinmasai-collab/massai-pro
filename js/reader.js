/* MASSAI PROFESSIONAL CONVERTOR — MASSAI Reader (PDF reader)
   © 2026 Edwin Brown Massai */
Object.assign(I18N.sw, {
  nav_reader:'Msomaji wa PDF', nav_editor:'Hariri PDF', rd_fitw:'Upana', rd_fitp:'Ukurasa mzima', rd_scroll:'Kusogeza', rd_single:'Ukurasa mmoja', rd_book:'Kitabu (2)',
  rd_edit:'Hariri', rd_convert:'Badilisha', rd_whole:'Neno zima', rd_speed:'Kasi', rd_empty:'Fungua PDF kuanza kusoma',
  rd_empty2:'Au chagua kutoka Faili za karibuni kwenye ukurasa wa Nyumbani', rd_resume:'Endelea kusoma kuanzia ukurasa', rd_start:'Anza mwanzo',
  rd_no_outline:'PDF hii haina yaliyomo (outline).', rd_no_marks:'Bado hakuna alamisho. Bofya 🔖 kuweka alamisho kwenye ukurasa huu.', rd_mark_added:'Alamisho limewekwa',
  rd_mark_name:'Jina la alamisho', rd_props:'Taarifa za faili', rd_save_copy:'Hifadhi nakala', rd_more:'Zaidi', rd_theme_day:'Mchana', rd_theme_sepia:'Sepia (macho)', rd_theme_night:'Usiku',
  rd_no_voice:'Kifaa hiki hakina sauti ya kusoma maandishi.', rd_reading:'Inasoma ukurasa', rd_no_text:'Ukurasa huu hauna maandishi (umeskaniwa). Tumia OCR kwanza.',
  rd_auto_speed:'Kasi ya kusogeza', rd_copy_page:'Nakili maandishi ya ukurasa', rd_goto:'Nenda ukurasa', rd_lib:'Maktaba yangu (faili za karibuni)', rd_view:'Mwonekano',
  rd_ocr_hint:'PDF hii imeskaniwa. Tumia zana ya OCR kuifanya inakilike na kutafutika.', rd_open_ocr:'Fungua OCR'
});
Object.assign(I18N.en, {
  nav_reader:'PDF Reader', nav_editor:'Edit PDF', rd_fitw:'Fit width', rd_fitp:'Whole page', rd_scroll:'Scroll', rd_single:'Single page', rd_book:'Book (2)',
  rd_edit:'Edit', rd_convert:'Convert', rd_whole:'Whole word', rd_speed:'Speed', rd_empty:'Open a PDF to start reading',
  rd_empty2:'Or pick one from Recent files on the Home page', rd_resume:'Continue reading from page', rd_start:'Start over',
  rd_no_outline:'This PDF has no table of contents (outline).', rd_no_marks:'No bookmarks yet. Tap 🔖 to bookmark this page.', rd_mark_added:'Bookmark added',
  rd_mark_name:'Bookmark name', rd_props:'Document properties', rd_save_copy:'Save a copy', rd_more:'More', rd_theme_day:'Day', rd_theme_sepia:'Sepia (eye care)', rd_theme_night:'Night',
  rd_no_voice:'This device has no text-to-speech voice.', rd_reading:'Reading page', rd_no_text:'This page has no text (scanned). Run OCR first.',
  rd_auto_speed:'Scroll speed', rd_copy_page:'Copy page text', rd_goto:'Go to page', rd_lib:'My library (recent files)', rd_view:'View',
  rd_ocr_hint:'This PDF is scanned. Use the OCR tool to make it copyable and searchable.', rd_open_ocr:'Open OCR'
});

const Rd = {
  doc:null, pages:[], zoom:1, fitMode:'width', mode:'scroll', rot:0, theme:'day', cur:1, key:'',
  search:{ q:'', hits:[], i:-1, texts:null }, speak:{ on:false, paused:false }, auto:{ on:false, speed:40 },

  init(){
    this.mode = localStorage.getItem('mpc_rd_mode') || 'scroll';
    this.theme = localStorage.getItem('mpc_rd_theme') || 'day';
    $('#rdMode').value = this.mode;
    const open = async e => { const f = e.target.files[0]; e.target.value=''; if (f) await App.openFile(f, 'reader'); };
    $('#rdFile').onchange = open; $('#rdFile2').onchange = open;
    $('#rdSide').onclick = () => $('#rdSidePanel').classList.toggle('closed');
    if (innerWidth < 860) $('#rdSidePanel').classList.add('closed');
    $$('.rd-tabs button').forEach(b => b.onclick = () => this.tab(b.dataset.tab));
    $('#rdPrev').onclick = () => this.goto(this.cur - (this.mode === 'book' ? 2 : 1));
    $('#rdNext').onclick = () => this.goto(this.cur + (this.mode === 'book' ? 2 : 1));
    $('#rdPage').onchange = e => this.goto(parseInt(e.target.value,10) || 1);
    $('#rdPage').onfocus = e => e.target.select();
    $('#rdSlider').oninput = e => { $('#rdPage').value = e.target.value; };
    $('#rdSlider').onchange = e => this.goto(+e.target.value);
    $('#rdZoom').onchange = e => this.setZoom(e.target.value);
    $('#rdZoomIn').onclick = () => this.setZoom(Math.min(6, this.zoom * 1.2));
    $('#rdZoomOut').onclick = () => this.setZoom(Math.max(0.15, this.zoom / 1.2));
    $('#rdMode').onchange = e => this.setMode(e.target.value);
    $('#rdRotate').onclick = () => { this.rot = (this.rot + 90) % 360; this.relayout(); };
    $('#rdTheme').onclick = () => this.setTheme({day:'sepia', sepia:'night', night:'day'}[this.theme]);
    $('#rdBookmark').onclick = () => this.addMark();
    $('#rdSearchBtn').onclick = () => { const b = $('#rdSearchBar'); b.hidden = !b.hidden; if (!b.hidden) $('#rdSearch').focus(); };
    $('#rdSClose').onclick = () => { $('#rdSearchBar').hidden = true; this.clearSearch(); };
    $('#rdSearch').addEventListener('keydown', e => { if (e.key === 'Enter') this.find(e.shiftKey ? -1 : 1); if (e.key === 'Escape') $('#rdSClose').click(); });
    $('#rdSNext').onclick = () => this.find(1); $('#rdSPrev').onclick = () => this.find(-1);
    $('#rdCase').onchange = $('#rdWhole').onchange = () => { this.search.q = ''; if ($('#rdSearch').value) this.find(1); };
    $('#rdSpeak').onclick = () => this.toggleSpeakBar();
    $('#rdSpPlay').onclick = () => this.speakPlay(); $('#rdSpStop').onclick = () => this.speakStop();
    $('#rdAuto').onclick = () => this.toggleAuto();
    $('#rdFull').onclick = () => this.fullscreen();
    $('#rdShot').onclick = () => this.shot();
    $('#rdEdit').onclick = () => { if (!this.doc) return toast(t('need_pdf'),'warn'); App.go('editor'); setTimeout(() => Ed.goto(this.cur), 400); };
    $('#rdConvert').onclick = () => App.go('from');
    $('#rdPrint').onclick = () => this.print();
    $('#rdMore').onclick = () => this.more();
    const sc = $('#rdScroll');
    sc.addEventListener('scroll', () => this.onScroll(), { passive:true });
    sc.addEventListener('dragover', e => e.preventDefault());
    sc.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) App.openFile(f, 'reader'); });
    sc.addEventListener('wheel', e => { if (e.ctrlKey && this.doc){ e.preventDefault(); this.setZoom(clamp(this.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.15, 6)); } }, { passive:false });
    sc.addEventListener('dblclick', e => { if (!this.doc || e.target.closest('.textLayer span')) return; this.setZoom(this.fitMode === 'width' ? Math.min(6, this.zoom*2) : 'width'); });
    this.bindPinch(sc); this.bindSwipe(sc);
    document.addEventListener('keydown', e => this.onKey(e));
    window.addEventListener('resize', () => { if (this.doc && this.fitMode) this.setZoom(this.fitMode, true); });
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.doc && this.fitMode && this.setZoom(this.fitMode, true), 150));
    this.applyTheme();
    if ('speechSynthesis' in window){ speechSynthesis.onvoiceschanged = () => this.fillVoices(); this.fillVoices(); }
  },

  /* ---------- loading ---------- */
  async load(doc){
    this.stopAuto(); this.speakStop();
    this.doc = doc; this.key = 'mpc_rd_' + doc.name + '|' + doc.bytes.length; this.rot = 0;
    this.search = { q:'', hits:[], i:-1, texts:null }; $('#rdResults').innerHTML = ''; $('#rdSInfo').textContent = '';
    $('#rdEmpty').hidden = true; const box = $('#rdPages'); box.innerHTML = ''; $('#rdThumbs').innerHTML = '';
    this.pages = [];
    for (let i=1;i<=doc.pdf.numPages;i++){
      const page = await doc.pdf.getPage(i);
      const p = { n:i, page, rendered:0, el: el('div', {class:'rpg', 'data-n':i}) };
      p.canvas = el('canvas'); p.hl = el('div', {class:'hl'}); p.tl = el('div', {class:'textLayer'}); p.al = el('div', {class:'al'});
      p.el.append(p.canvas, p.hl, p.tl, p.al, el('span', {class:'pn'}, String(i)));
      box.append(p.el); this.pages.push(p);
      const th = el('div', {class:'rd-th', onclick: () => { this.goto(i); if (innerWidth < 860) $('#rdSidePanel').classList.add('closed'); }}, el('canvas'), el('div', {}, String(i)));
      p.th = th; $('#rdThumbs').append(th);
    }
    $('#rdTotal').textContent = '/ ' + doc.pdf.numPages; $('#rdSlider').max = doc.pdf.numPages;
    $('#rdName').textContent = doc.name;
    this.setMode(this.mode, true);
    this.io && this.io.disconnect();
    this.io = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) this.renderPage(this.pages[+en.target.dataset.n - 1]); }), { root: $('#rdScroll'), rootMargin:'800px 400px' });
    this.pages.forEach(p => this.io.observe(p.el));
    this.tio && this.tio.disconnect();
    this.tio = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting){ const p = this.pages.find(x => x.th === en.target); if (p) this.renderThumb(p); this.tio.unobserve(en.target); } }), { root: $('#rdThumbs') });
    this.pages.forEach(p => this.tio.observe(p.th));
    this.loadOutline(); this.renderMarks();
    this.cur = 0; this.setCur(1);
    // resume where the reader stopped
    const last = +localStorage.getItem(this.key + '_page') || 1;
    if (last > 1 && last <= doc.pdf.numPages){
      this.goto(last, true);
      toast(`${t('rd_resume')} ${last}`);
    }
    // library thumbnail + scanned hint
    setTimeout(async () => {
      try{ const c = await Engine.render(this.pages[0].page, 160 / this.pages[0].page.getViewport({scale:1}).width, null, {}); await Lib.remember(doc, c.toDataURL('image/jpeg', 0.7)); App.renderRecent(); }catch(e){}
      try{ const tc = await this.pages[0].page.getTextContent(); const n = tc.items.reduce((a,i)=>a+i.str.trim().length,0); if (n < 5 && doc.pdf.numPages) this.scannedHint(); }catch(e){}
    }, 300);
  },
  scannedHint(){
    const b = el('div', {class:'toast warn', style:{cursor:'pointer'}}, t('rd_ocr_hint') + ' → ' + t('rd_open_ocr'));
    b.onclick = () => { b.remove(); App.openTool('ocr'); };
    $('#toasts').append(b); setTimeout(() => b.remove(), 9000);
  },
  vp(p, scale){ return p.page.getViewport({ scale, rotation: (p.page.rotate + this.rot) % 360 }); },

  /* ---------- zoom / layout ---------- */
  setZoom(v, quiet){
    if (!this.doc) return;
    const sc = $('#rdScroll'); const availW = sc.clientWidth - 34, availH = sc.clientHeight - 30;
    const ref = this.pages[Math.max(0, this.cur-1)] || this.pages[0];
    const v1 = this.vp(ref, 1);
    const keepPage = this.cur, frac = this.pageFrac();
    if (v === 'width' || v === 'page'){
      this.fitMode = v;
      const perRow = this.mode === 'book' ? 2 : 1;
      const zw = (availW - (perRow-1)*14) / (v1.width * perRow);
      this.zoom = clamp(v === 'page' ? Math.min(zw, availH / v1.height) : zw, 0.1, 6);
    } else { this.fitMode = null; this.zoom = clamp(+v, 0.1, 6); }
    const sel = $('#rdZoom');
    if (this.fitMode) sel.value = this.fitMode;
    else { const o = Array.from(sel.options).find(o => Math.abs(+o.value - this.zoom) < 0.01); if (o) sel.value = o.value; else { const c = sel.querySelector('[value=custom]'); c.hidden = false; c.textContent = Math.round(this.zoom*100) + '%'; sel.value = 'custom'; } }
    this.relayout(keepPage, frac);
  },
  relayout(keepPage, frac){
    for (const p of this.pages){
      const v = this.vp(p, this.zoom);
      p.w = v.width; p.h = v.height;
      p.el.style.width = Math.floor(v.width) + 'px'; p.el.style.height = Math.floor(v.height) + 'px';
      p.rendered = 0; p.tl.innerHTML = ''; p.al.innerHTML = ''; p.tlDone = false;
    }
    if (keepPage) this.goto(keepPage, true, frac);
    this.pages.forEach(p => { if (this.isNear(p)) this.renderPage(p); });
    this.paintHits();
  },
  setMode(m, quiet){
    this.mode = m; localStorage.setItem('mpc_rd_mode', m); $('#rdMode').value = m;
    const box = $('#rdPages'); box.classList.toggle('book', m === 'book'); box.classList.toggle('single', m === 'single');
    const keep = this.cur || 1;
    this.setZoom(this.fitMode || 'width');
    this.goto(keep, true);
  },
  setTheme(th){ this.theme = th; localStorage.setItem('mpc_rd_theme', th); this.applyTheme(); },
  applyTheme(){
    const b = $('#rdPages'); b.classList.remove('t-day','t-sepia','t-night'); b.classList.add('t-' + this.theme);
    $('#rdTheme').textContent = { day:'☀', sepia:'📜', night:'🌙' }[this.theme];
    $('#rdTheme').title = t('rd_theme_' + this.theme);
  },
  isNear(p){ const r = p.el.getBoundingClientRect(), s = $('#rdScroll').getBoundingClientRect(); return p.el.offsetParent !== null && r.bottom > s.top - 900 && r.top < s.bottom + 900; },

  /* ---------- rendering ---------- */
  async renderPage(p){
    if (!p || p.el.offsetParent === null) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const v1 = this.vp(p, 1);
    let scale = this.zoom * dpr;
    const maxPx = 16e6; if (v1.width*v1.height*scale*scale > maxPx) scale = Math.sqrt(maxPx / (v1.width*v1.height));
    if (p.rendered && Math.abs(p.rendered - scale) < 0.01) return;
    if (p.busy){ p.again = true; return; }
    p.busy = true;
    try{
      const v = this.vp(p, scale);
      const c = document.createElement('canvas'); c.width = Math.floor(v.width); c.height = Math.floor(v.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height);
      await p.page.render({ canvasContext:g, viewport:v, annotationMode: pdfjsLib.AnnotationMode.ENABLE_FORMS }).promise;
      p.canvas.width = c.width; p.canvas.height = c.height; p.canvas.getContext('2d').drawImage(c, 0, 0);
      c.width = c.height = 0;
      p.rendered = scale;
      if (!p.tlDone) await this.textLayer(p);
    }catch(e){ console.warn('render', e); }
    p.busy = false;
    if (p.again){ p.again = false; this.renderPage(p); }
  },
  async textLayer(p){
    p.tlDone = true;
    const v = this.vp(p, this.zoom);
    try{
      p.tl.innerHTML = ''; p.tl.style.setProperty('--scale-factor', v.scale);
      const tc = await p.page.getTextContent();
      await pdfjsLib.renderTextLayer({ textContentSource: tc, container: p.tl, viewport: v, textDivs: [] }).promise;
      p.tl.append(el('div', {class:'endOfContent'}));
    }catch(e){ console.warn('textlayer', e); }
    try{
      p.al.innerHTML = '';
      const anns = await p.page.getAnnotations({ intent:'display' });
      for (const a of anns){
        if (a.subtype !== 'Link' || !a.rect) continue;
        const r = pdfjsLib.Util.normalizeRect(v.convertToViewportRectangle(a.rect));
        const link = el('a', { style:{ left:r[0]+'px', top:r[1]+'px', width:(r[2]-r[0])+'px', height:(r[3]-r[1])+'px' }, title: a.url || '' });
        if (a.url){ link.href = a.url; link.target = '_blank'; link.rel = 'noopener'; }
        else if (a.dest) link.onclick = e => { e.preventDefault(); this.gotoDest(a.dest); };
        else continue;
        p.al.append(link);
      }
    }catch(e){}
    this.paintHits(p);
  },
  async renderThumb(p){ try{ const c = $('canvas', p.th); await Engine.render(p.page, 120 / p.page.getViewport({scale:1}).width, c, {}); }catch(e){} },

  /* ---------- navigation ---------- */
  pageFrac(){
    const p = this.pages[this.cur-1]; if (!p) return 0;
    return clamp(($('#rdScroll').scrollTop - p.el.offsetTop) / Math.max(1, p.el.offsetHeight), 0, 1);
  },
  goto(n, instant, frac){
    if (!this.doc) return;
    n = clamp(n|0, 1, this.pages.length);
    const p = this.pages[n-1];
    if (this.mode === 'single'){
      this.pages.forEach(x => x.el.classList.toggle('cur', x === p));
      $('#rdScroll').scrollTop = 0; this.renderPage(p); this.setCur(n);
      const nx = this.pages[n]; if (nx) setTimeout(() => {}, 0);
      return;
    }
    if (this.mode === 'book' && n % 2 === 0) n = n; // page stays; row shows the pair
    const top = p.el.offsetTop - 10 + (frac ? frac * p.el.offsetHeight : 0);
    $('#rdScroll').scrollTo({ top, left: Math.max(0, p.el.offsetLeft - 20) * (this.zoom > 1.5 ? 1 : 0), behavior: instant ? 'auto' : 'smooth' });
    this.setCur(n);
  },
  async gotoDest(dest){
    try{
      const d = typeof dest === 'string' ? await this.doc.pdf.getDestination(dest) : dest;
      if (!d) return; const idx = typeof d[0] === 'object' ? await this.doc.pdf.getPageIndex(d[0]) : d[0];
      this.goto(idx + 1);
    }catch(e){ console.warn(e); }
  },
  onScroll(){
    if (!this.pages.length || this.mode === 'single') return;
    const sc = $('#rdScroll'); const mid = sc.scrollTop + sc.clientHeight * 0.35;
    let cur = 1; for (const p of this.pages) if (p.el.offsetTop <= mid) cur = p.n; else break;
    this.setCur(cur);
    const max = sc.scrollHeight - sc.clientHeight; $('#rdPct').textContent = max > 0 ? Math.round(sc.scrollTop / max * 100) + '%' : '';
  },
  setCur(n){
    if (n === this.cur) return;
    this.cur = n; $('#rdPage').value = n; $('#rdSlider').value = n;
    if (this.mode === 'single') $('#rdPct').textContent = Math.round(n / this.pages.length * 100) + '%';
    this.pages.forEach(p => p.th.classList.toggle('on', p.n === n));
    const th = this.pages[n-1] && this.pages[n-1].th; if (th && !$('#rdSidePanel').classList.contains('closed')){ const box = $('#rdThumbs'); if (th.offsetTop < box.scrollTop || th.offsetTop > box.scrollTop + box.clientHeight - 150) box.scrollTop = th.offsetTop - 40; }
    clearTimeout(this._saveT); this._saveT = setTimeout(() => { try{ localStorage.setItem(this.key + '_page', n); }catch(e){} Lib.setPage(this.doc, n); }, 800);
  },
  onKey(e){
    if (!$('#view-reader').classList.contains('on') || !this.doc) return;
    const tag = (e.target.tagName||'').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const single = this.mode === 'single';
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'f'){ e.preventDefault(); $('#rdSearchBar').hidden = false; $('#rdSearch').focus(); return; }
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'p'){ e.preventDefault(); this.print(); return; }
    if ((e.ctrlKey||e.metaKey) && (e.key === '+' || e.key === '=')){ e.preventDefault(); $('#rdZoomIn').click(); return; }
    if ((e.ctrlKey||e.metaKey) && e.key === '-'){ e.preventDefault(); $('#rdZoomOut').click(); return; }
    if ((e.ctrlKey||e.metaKey) && e.key === '0'){ e.preventDefault(); this.setZoom('width'); return; }
    if (e.key === 'PageDown' || (single && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' '))){ e.preventDefault(); $('#rdNext').click(); }
    else if (e.key === 'PageUp' || (single && (e.key === 'ArrowLeft' || e.key === 'ArrowUp'))){ e.preventDefault(); $('#rdPrev').click(); }
    else if (e.key === 'Home'){ e.preventDefault(); this.goto(1); }
    else if (e.key === 'End'){ e.preventDefault(); this.goto(this.pages.length); }
    else if (e.key === 'F11'){ e.preventDefault(); this.fullscreen(); }
    else if (!single && e.key === 'ArrowRight' && this.zoom <= (this.fitW||9)) { /* horizontal scroll handled natively */ }
  },
  fullscreen(){
    const v = $('#view-reader');
    if (document.fullscreenElement) document.exitFullscreen(); else (v.requestFullscreen ? v.requestFullscreen() : Promise.reject()).catch(() => toast('Fullscreen not supported', 'warn'));
  },
  bindPinch(sc){
    const pts = new Map(); let d0 = 0, z0 = 1, scaleNow = 1;
    sc.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2){ const [a,b] = [...pts.values()]; d0 = Math.hypot(a[0]-b[0], a[1]-b[1]); z0 = this.zoom; scaleNow = 1; } });
    sc.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && d0){ const [a,b] = [...pts.values()]; scaleNow = clamp(Math.hypot(a[0]-b[0], a[1]-b[1]) / d0, 0.3, 4); $('#rdPages').style.transform = `scale(${scaleNow})`; } });
    const end = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (d0 && pts.size < 2){ $('#rdPages').style.transform = ''; if (Math.abs(scaleNow - 1) > 0.05) this.setZoom(clamp(z0 * scaleNow, 0.15, 6)); d0 = 0; } };
    sc.addEventListener('pointerup', end); sc.addEventListener('pointercancel', end);
  },
  bindSwipe(sc){
    let sx = null, sy = 0, st = 0;
    sc.addEventListener('touchstart', e => { if (e.touches.length !== 1){ sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }, { passive:true });
    sc.addEventListener('touchend', e => {
      if (sx == null || this.mode !== 'single') return;
      const t0 = e.changedTouches[0]; const dx = t0.clientX - sx, dy = t0.clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)*1.5 && Date.now() - st < 600 && sc.scrollWidth <= sc.clientWidth + 2) (dx < 0 ? $('#rdNext') : $('#rdPrev')).click();
      sx = null;
    }, { passive:true });
  },

  /* ---------- outline & bookmarks ---------- */
  tab(name){
    $$('.rd-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    $$('.rd-tab').forEach(x => x.classList.toggle('on', x.id === 'rd' + name.charAt(0).toUpperCase() + name.slice(1)));
    $('#rdSidePanel').classList.remove('closed');
  },
  async loadOutline(){
    const box = $('#rdOutline'); box.innerHTML = '';
    let ol = null; try{ ol = await this.doc.pdf.getOutline(); }catch(e){}
    if (!ol || !ol.length){ box.append(el('p', {class:'muted', style:{fontSize:'13px'}}, t('rd_no_outline'))); return; }
    const build = (items, depth) => {
      const ul = el('ul', {class:'rd-ol'});
      for (const it of items){
        const li = el('li');
        const kids = it.items && it.items.length ? build(it.items, depth+1) : null;
        const tg = el('span', {class:'tg2'}, kids ? (depth ? '▸' : '▾') : '');
        const pn = el('small');
        const row = el('div', {}, tg, el('span', {style:{fontWeight: depth ? 'normal' : '600', color: it.color && (it.color[0]||it.color[1]||it.color[2]) ? `rgb(${it.color.join(',')})` : ''}}, it.title || '—'), pn);
        row.onclick = e => { if (e.target === tg && kids){ kids.hidden = !kids.hidden; tg.textContent = kids.hidden ? '▸' : '▾'; return; } if (it.dest) this.gotoDest(it.dest); else if (it.url) window.open(it.url, '_blank'); if (innerWidth < 860) $('#rdSidePanel').classList.add('closed'); };
        li.append(row); if (kids){ kids.hidden = depth > 0; li.append(kids); }
        ul.append(li);
        if (it.dest) (async () => { try{ const d = typeof it.dest === 'string' ? await this.doc.pdf.getDestination(it.dest) : it.dest; const i = typeof d[0] === 'object' ? await this.doc.pdf.getPageIndex(d[0]) : d[0]; pn.textContent = i + 1; }catch(e){} })();
      }
      return ul;
    };
    box.append(build(ol, 0));
    if (innerWidth >= 860) this.tab('outline');
  },
  marks(){ try{ return JSON.parse(localStorage.getItem(this.key + '_marks') || '[]'); }catch(e){ return []; } },
  async addMark(){
    if (!this.doc) return toast(t('need_pdf'), 'warn');
    const inp = el('input', {type:'text', value: `${t('page')} ${this.cur}`, style:{width:'100%',padding:'10px',borderRadius:'9px',border:'1px solid var(--line)'}});
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#modalFoot .primary').click(); });
    const name = await modal({ title:'🔖 ' + t('rd_mark_name'), body: inp, buttons:[{label:t('cancel'), value:null}, {label:t('ok'), cls:'primary', value:() => inp.value || `${t('page')} ${this.cur}`}] });
    if (name == null) return;
    const m = this.marks().filter(x => x.page !== this.cur); m.push({ page:this.cur, title:name, time:Date.now() }); m.sort((a,b) => a.page - b.page);
    localStorage.setItem(this.key + '_marks', JSON.stringify(m)); this.renderMarks(); this.tab('marks'); toast(t('rd_mark_added'));
  },
  renderMarks(){
    const box = $('#rdMarks'); box.innerHTML = ''; const m = this.marks();
    if (!m.length){ box.append(el('p', {class:'muted', style:{fontSize:'13px'}}, t('rd_no_marks'))); return; }
    m.forEach(x => {
      const del = el('button', {title:'✕'}, '✕');
      del.onclick = e => { e.stopPropagation(); localStorage.setItem(this.key + '_marks', JSON.stringify(this.marks().filter(y => y.page !== x.page))); this.renderMarks(); };
      box.append(el('div', {class:'rd-mark', onclick: () => this.goto(x.page)}, del, el('b', {}, `${t('page')} ${x.page}`), el('div', {}, x.title)));
    });
  },

  /* ---------- search ---------- */
  async pageTexts(){
    if (this.search.texts) return this.search.texts;
    const out = [];
    for (const p of this.pages){
      const tc = await p.page.getTextContent(); let s = ''; const map = [];
      tc.items.forEach((it, ii) => { if (!it.str) return; for (let k=0;k<it.str.length;k++) map.push([ii,k]); s += it.str; if (it.hasEOL || !/\s$/.test(it.str)){ s += ' '; map.push(null); } });
      out.push({ s, map, items: tc.items });
    }
    return this.search.texts = out;
  },
  clearSearch(){ this.search.hits = []; this.search.i = -1; this.search.q = ''; $('#rdSInfo').textContent = ''; this.paintHits(); },
  async find(dir){
    if (!this.doc) return;
    const raw = $('#rdSearch').value.trim(); if (!raw) return this.clearSearch();
    const cs = $('#rdCase').checked, whole = $('#rdWhole').checked;
    const qk = raw + '|' + cs + '|' + whole;
    if (qk !== this.search.q){
      $('#rdSInfo').textContent = '…';
      const T = await this.pageTexts(); const hits = []; const res = $('#rdResults'); res.innerHTML = '';
      const re = new RegExp((whole ? '\\b' : '') + raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + (whole ? '\\b' : ''), cs ? 'g' : 'gi');
      T.forEach((pt, pi) => {
        let m; re.lastIndex = 0;
        while ((m = re.exec(pt.s))){
          const h = { page: pi+1, a: m.index, b: m.index + m[0].length };
          hits.push(h);
          if (hits.length <= 500){
            const pre = pt.s.slice(Math.max(0, h.a - 40), h.a), post = pt.s.slice(h.b, h.b + 50);
            const row = el('div', {class:'rd-res'}, el('b', {}, `${t('page')} ${pi+1}`), el('div', {html: '…' + esc(pre) + '<mark>' + esc(m[0]) + '</mark>' + esc(post) + '…'}));
            const idx = hits.length - 1; row.onclick = () => { this.search.i = idx; this.showHit(); };
            res.append(row);
          }
          if (!m[0].length) re.lastIndex++;
        }
      });
      this.search = { ...this.search, q: qk, hits, i: dir > 0 ? -1 : 0 };
      if (hits.length && innerWidth >= 860) this.tab('results');
    }
    const H = this.search.hits;
    if (!H.length){ $('#rdSInfo').textContent = t('search_none'); this.paintHits(); return; }
    // start from the current page
    if (this.search.i === -1 && dir > 0){ const k = H.findIndex(h => h.page >= this.cur); this.search.i = (k < 0 ? 0 : k) - 1; }
    this.search.i = (this.search.i + dir + H.length) % H.length;
    this.showHit();
  },
  showHit(){
    const H = this.search.hits, h = H[this.search.i]; if (!h) return;
    $('#rdSInfo').textContent = `${this.search.i+1}/${H.length}`;
    $$('#rdResults .rd-res').forEach((r, i) => r.style.borderColor = i === this.search.i ? 'var(--blue)' : '');
    const p = this.pages[h.page-1];
    if (this.mode === 'single') this.goto(h.page, true);
    this.paintHits();
    setTimeout(() => { const box = p.hl.querySelector('i.cur'); const sc = $('#rdScroll'); if (box && this.mode !== 'single'){ sc.scrollTo({ top: p.el.offsetTop + box.offsetTop - sc.clientHeight/3, behavior:'smooth' }); } else if (this.mode !== 'single') this.goto(h.page); }, 30);
  },
  hitRects(p, h){
    const T = this.search.texts; if (!T) return [];
    const pt = T[p.n-1]; const v = this.vp(p, this.zoom);
    const per = new Map();
    for (let k=h.a; k<h.b; k++){ const m = pt.map[k]; if (!m) continue; const r = per.get(m[0]) || [m[1], m[1]]; r[0] = Math.min(r[0], m[1]); r[1] = Math.max(r[1], m[1]); per.set(m[0], r); }
    const out = [];
    for (const [ii, [a, b]] of per){
      const it = pt.items[ii]; const [A,B,C,D,E,F] = it.transform;
      const fh = Math.hypot(C, D) || Math.hypot(A, B); const dl = Math.hypot(A, B) || 1;
      const dir = [A/dl, B/dl], up = [C/(Math.hypot(C,D)||1), D/(Math.hypot(C,D)||1)];
      const n = Math.max(1, it.str.length), w = it.width;
      const x0 = w * a / n, x1 = w * (b+1) / n;
      const corners = [[x0,-0.22*fh],[x1,-0.22*fh],[x0,0.85*fh],[x1,0.85*fh]].map(([s,u]) => pdfjsLib.Util.applyTransform([E + dir[0]*s + up[0]*u, F + dir[1]*s + up[1]*u], v.transform));
      const xs = corners.map(c=>c[0]), ys = corners.map(c=>c[1]);
      out.push([Math.min(...xs), Math.min(...ys), Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys)]);
    }
    return out;
  },
  paintHits(only){
    const list = only ? [only] : this.pages;
    const H = this.search.hits, cur = H[this.search.i];
    for (const p of list){
      p.hl.innerHTML = '';
      for (const h of H){ if (h.page !== p.n) continue; for (const r of this.hitRects(p, h)) p.hl.append(el('i', {class: h === cur ? 'cur' : '', style:{left:r[0]+'px', top:r[1]+'px', width:r[2]+'px', height:r[3]+'px'}})); }
    }
  },

  /* ---------- read aloud ---------- */
  fillVoices(){
    const sel = $('#rdSpVoice'); if (!sel || !('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices(); sel.innerHTML = '';
    const pref = LANG === 'sw' ? /^sw/i : /^en/i;
    vs.slice().sort((a,b) => (pref.test(b.lang) - pref.test(a.lang)) || a.lang.localeCompare(b.lang)).forEach(v => sel.append(el('option', {value:v.name}, `${v.name} (${v.lang})`)));
    const saved = localStorage.getItem('mpc_voice'); if (saved && vs.some(v => v.name === saved)) sel.value = saved;
    sel.onchange = () => localStorage.setItem('mpc_voice', sel.value);
  },
  toggleSpeakBar(){
    if (!('speechSynthesis' in window)) return toast(t('rd_no_voice'), 'warn');
    const b = $('#rdSpeakBar'); b.hidden = !b.hidden; this.fillVoices();
    if (!b.hidden && !this.speak.on) this.speakPlay();
  },
  async speakPlay(){
    if (!this.doc) return;
    if (this.speak.on){ if (speechSynthesis.paused){ speechSynthesis.resume(); this.speak.paused = false; } else { speechSynthesis.pause(); this.speak.paused = true; } return; }
    this.speak.on = true; this.speak.page = this.cur; this.speakPage();
  },
  async speakPage(){
    if (!this.speak.on) return;
    const n = this.speak.page; if (n > this.pages.length){ this.speakStop(); return; }
    const tc = await this.pages[n-1].page.getTextContent();
    const text = tc.items.map(i => i.str + (i.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ').trim();
    $('#rdSpInfo').textContent = `${t('rd_reading')} ${n}`;
    if (n !== this.cur) this.goto(n);
    if (!text){ toast(t('rd_no_text'), 'warn'); this.speak.page++; return this.speakPage(); }
    const chunks = text.match(/[^.!?;:]+[.!?;:]*\s*/g) || [text];
    const voice = speechSynthesis.getVoices().find(v => v.name === $('#rdSpVoice').value);
    let i = 0;
    const next = () => {
      if (!this.speak.on) return;
      if (i >= chunks.length){ this.speak.page++; return this.speakPage(); }
      const u = new SpeechSynthesisUtterance(chunks[i++]);
      if (voice){ u.voice = voice; u.lang = voice.lang; } else u.lang = LANG === 'sw' ? 'sw-TZ' : 'en-GB';
      u.rate = +$('#rdSpRate').value || 1;
      u.onend = next; u.onerror = () => { if (this.speak.on) next(); };
      speechSynthesis.speak(u);
    };
    speechSynthesis.cancel(); next();
  },
  speakStop(){ this.speak.on = false; this.speak.paused = false; try{ speechSynthesis.cancel(); }catch(e){} const i = $('#rdSpInfo'); if (i) i.textContent = ''; },

  /* ---------- auto scroll ---------- */
  toggleAuto(){ this.auto.on ? this.stopAuto() : this.startAuto(); },
  startAuto(){
    if (!this.doc) return; if (this.mode === 'single') this.setMode('scroll');
    this.auto.on = true; $('#rdAuto').classList.add('on'); let last = performance.now(); let acc = 0;
    const sc = $('#rdScroll');
    const step = now => { if (!this.auto.on) return; acc += (now - last) / 1000 * this.auto.speed; last = now; if (acc >= 1){ sc.scrollTop += Math.floor(acc); acc -= Math.floor(acc); } if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2) return this.stopAuto(); requestAnimationFrame(step); };
    requestAnimationFrame(step);
    this._autoStop = () => this.stopAuto(); sc.addEventListener('pointerdown', this._autoStop, { once:true });
    toast(`${t('rd_auto_speed')}: ${this.auto.speed}px/s — ⋮`);
  },
  stopAuto(){ this.auto.on = false; const b = $('#rdAuto'); if (b) b.classList.remove('on'); },


  /* ---------- screenshot ---------- */
  shot(){
    if (!this.doc) return toast(t('need_pdf'), 'warn');
    if ($('.rd-shot')) return;
    const body = $('#view-reader .rd-body'), sc = $('#rdScroll');
    const ov = el('div', {class:'rd-shot'});
    const bar = el('div', {class:'rd-shotbar'}, el('span', {}, T2('📸 Buruta kuchagua eneo', '📸 Drag to select an area')),
      el('button', {class:'btn small', onclick: () => { const p = this.pages[this.cur-1]; ov.remove(); this.capture(p.el.getBoundingClientRect()); }}, T2('Ukurasa huu', 'This page')),
      el('button', {class:'btn small', onclick: () => { const r = sc.getBoundingClientRect(); ov.remove(); this.capture(r); }}, T2('Skrini yote', 'Whole view')),
      el('button', {class:'btn small', onclick: () => ov.remove()}, '✕'));
    const box = el('div', {class:'rd-shotbox'}); ov.append(bar, box);
    const sr = sc.getBoundingClientRect(), br = body.getBoundingClientRect();
    Object.assign(ov.style, { left:(sr.left-br.left)+'px', top:(sr.top-br.top)+'px', width:sr.width+'px', height:sr.height+'px' });
    body.append(ov);
    let st = null;
    ov.addEventListener('pointerdown', e => { if (e.target.closest('.rd-shotbar')) return; st = [e.clientX, e.clientY]; ov.setPointerCapture(e.pointerId); box.style.display = 'block'; upd(e); });
    const upd = e => { const r = ov.getBoundingClientRect(); const x0 = Math.min(st[0], e.clientX), y0 = Math.min(st[1], e.clientY); Object.assign(box.style, { left:(x0-r.left)+'px', top:(y0-r.top)+'px', width:Math.abs(e.clientX-st[0])+'px', height:Math.abs(e.clientY-st[1])+'px' }); };
    ov.addEventListener('pointermove', e => { if (st) upd(e); });
    ov.addEventListener('pointerup', e => { if (!st) return; const x0 = Math.min(st[0], e.clientX), y0 = Math.min(st[1], e.clientY), w = Math.abs(e.clientX-st[0]), h = Math.abs(e.clientY-st[1]); st = null;
      if (w < 12 || h < 12){ box.style.display = 'none'; return; } ov.remove(); this.capture({ left:x0, top:y0, width:w, height:h }); });
  },
  async capture(rect){
    Busy.show(T2('Inapiga picha…', 'Capturing…'));
    try{
      let S = 2.5; if (rect.width*rect.height*S*S > 24e6) S = Math.sqrt(24e6 / (rect.width*rect.height));
      const out = el('canvas', {width: Math.round(rect.width*S), height: Math.round(rect.height*S)}); const g = out.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, out.width, out.height);
      for (const p of this.pages){
        if (p.el.offsetParent === null) continue;
        const pr = p.el.getBoundingClientRect();
        const L0 = Math.max(rect.left, pr.left), T0 = Math.max(rect.top, pr.top), R0 = Math.min(rect.left+rect.width, pr.right), B0 = Math.min(rect.top+rect.height, pr.bottom);
        if (R0 <= L0 || B0 <= T0) continue;
        const c = await Engine.render(p.page, this.zoom*S, null, { rotation: this.rot, print:true });
        const kx = c.width / pr.width, ky = c.height / pr.height;
        g.drawImage(c, (L0-pr.left)*kx, (T0-pr.top)*ky, (R0-L0)*kx, (B0-T0)*ky, (L0-rect.left)*S, (T0-rect.top)*S, (R0-L0)*S, (B0-T0)*S);
        c.width = c.height = 0;
      }
      Busy.hide(); this.shotResult(out);
    }catch(e){ Busy.hide(); toast(e.message, 'err'); }
  },
  shotResult(c){
    const url = c.toDataURL('image/png'); const base = baseName(this.doc.name) + '_screenshot_p' + this.cur;
    const txt = el('div');
    const B = (label, fn, cls='') => el('button', {class:'btn small ' + cls, onclick: fn}, label);
    const body = el('div', {}, el('img', {src:url, style:{maxWidth:'100%', maxHeight:'55vh', display:'block', margin:'0 auto 10px', boxShadow:'0 2px 10px rgba(0,0,0,.3)'}}),
      el('div', {class:'res-all'},
        B('💾 PNG', async () => saveBlob(await canvasToBlob(c, 'image/png'), base + '.png'), 'primary'),
        B('💾 JPG', async () => saveBlob(await canvasToBlob(c, 'image/jpeg', 0.92), base + '.jpg')),
        B('⧉ ' + T2('Nakili picha', 'Copy image'), async () => { try{ await navigator.clipboard.write([ new ClipboardItem({ 'image/png': await canvasToBlob(c, 'image/png') }) ]); toast(t('copied')); }catch(e){ toast(T2('Kunakili picha hakuruhusiwi hapa — tumia Hifadhi', 'Copying images is not allowed here — use Save'), 'warn'); } }),
        navigator.canShare ? B('↗ ' + t('share'), async () => shareBlob(await canvasToBlob(c, 'image/png'), base + '.png')) : null,
        B('🔤 ' + T2('Soma maandishi (OCR)', 'Read text (OCR)'), async () => {
          txt.innerHTML = '<p class="muted">OCR…</p>';
          try{ const r = await Engine.ocrImage(c, 1, 'eng+swa', (m,f) => { txt.innerHTML = `<p class="muted">OCR ${f!=null ? Math.round(f*100)+'%' : ''}</p>`; });
            const ta = el('textarea', {class:'tx-out', style:{minHeight:'140px'}}); ta.value = r.text.trim(); txt.innerHTML = '';
            txt.append(ta, el('div', {class:'res-all', style:{marginTop:'6px'}}, B('⧉ ' + t('copied').replace(/.*/, T2('Nakili', 'Copy')), () => navigator.clipboard.writeText(ta.value).then(() => toast(t('copied')))), B('🌍 ' + T2('Tafsiri', 'Translate'), () => { $('#modalX').click(); Tr.open(ta.value, 'sw'); })));
          }catch(e){ txt.innerHTML = ''; toast(e.message, 'err'); }
        })), txt);
    modal({ title: '📸 Screenshot', body });
  },

  /* ---------- extras ---------- */
  async print(){
    if (!this.doc) return toast(t('need_pdf'), 'warn');
    await Printer.open(this.doc.pdf, this.doc.name);
  },
  async props(){
    const d = this.doc; if (!d) return;
    let info = {}, meta = null; try{ const m = await d.pdf.getMetadata(); info = m.info || {}; meta = m; }catch(e){}
    const v1 = this.pages[0].page.getViewport({scale:1});
    const dt = s => { const m = String(s||'').match(/D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/); return m ? `${m[3]||'01'}/${m[2]||'01'}/${m[1]} ${m[4]||''}${m[5]?':'+m[5]:''}` : (s||'—'); };
    const rows = [
      [LANG==='sw'?'Jina la faili':'File name', d.name], [t('res_size'), fmtSize(d.bytes.length)], [LANG==='sw'?'Kurasa':'Pages', d.pdf.numPages],
      [t('o_title'), info.Title], [t('o_author'), info.Author], [t('o_subject'), info.Subject], [t('o_keywords'), info.Keywords],
      [t('o_creator'), info.Creator], ['Producer', info.Producer], [LANG==='sw'?'Imeundwa':'Created', dt(info.CreationDate)], [LANG==='sw'?'Imebadilishwa':'Modified', dt(info.ModDate)],
      ['PDF', info.PDFFormatVersion], [LANG==='sw'?'Ukubwa wa ukurasa':'Page size', `${Math.round(v1.width*25.4/72)} × ${Math.round(v1.height*25.4/72)} mm`],
      [LANG==='sw'?'Nenosiri':'Password', d.password ? '🔒' : '—'], [LANG==='sw'?'Fomu':'Form', info.IsAcroFormPresent ? '✔' : '—']
    ];
    const tb = el('table', {style:{width:'100%', borderCollapse:'collapse', fontSize:'14px'}});
    rows.forEach(([k, v]) => tb.append(el('tr', {}, el('td', {style:{padding:'6px', color:'var(--muted)', borderBottom:'1px solid var(--line)', width:'40%'}}, k), el('td', {style:{padding:'6px', borderBottom:'1px solid var(--line)', wordBreak:'break-all'}}, String(v ?? '—') || '—'))));
    modal({ title: 'ⓘ ' + t('rd_props'), body: tb });
  },
  async copyPage(){
    const tc = await this.pages[this.cur-1].page.getTextContent();
    const txt = tc.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('');
    if (!txt.trim()) return toast(t('rd_no_text'), 'warn');
    try{ await navigator.clipboard.writeText(txt); toast(t('copied')); }catch(e){ modal({ title: t('rd_copy_page'), body: el('textarea', {style:{width:'100%', height:'50vh'}}, txt) }); }
  },
  more(){
    if (!this.doc) return toast(t('need_pdf'), 'warn');
    const B = (ic, label, fn) => el('button', {class:'btn', style:{display:'flex', alignItems:'center', gap:'10px', width:'100%', marginBottom:'6px', textAlign:'left'}, onclick: () => { $('#modalX').click(); setTimeout(fn, 60); }}, el('span', {style:{width:'24px'}}, ic), label);
    const speed = el('input', {type:'range', min:10, max:200, step:5, value:this.auto.speed, style:{width:'100%'}}); speed.oninput = () => this.auto.speed = +speed.value;
    const seg = (opts, cur, fn) => { const s = el('div', {class:'seg', style:{marginBottom:'10px'}}); opts.forEach(([v, l]) => { const b = el('button', {class: v === cur ? 'on' : ''}, l); b.onclick = () => { $$('button', s).forEach(x => x.classList.remove('on')); b.classList.add('on'); fn(v); }; s.append(b); }); return s; };
    const body = el('div', {},
      el('div', {style:{fontWeight:700, margin:'4px 0'}}, t('rd_view')),
      seg([['scroll', t('rd_scroll')], ['single', t('rd_single')], ['book', t('rd_book')]], this.mode, v => this.setMode(v)),
      seg([['day', '☀ ' + t('rd_theme_day')], ['sepia', '📜 ' + t('rd_theme_sepia')], ['night', '🌙 ' + t('rd_theme_night')]], this.theme, v => this.setTheme(v)),
      el('div', {style:{fontWeight:700, margin:'4px 0'}}, t('rd_auto_speed') + ' (px/s)'), speed,
      el('hr', {style:{border:0, borderTop:'1px solid var(--line)', margin:'12px 0'}}),
      B('⟳', LANG==='sw' ? 'Zungusha mwonekano' : 'Rotate view', () => { this.rot = (this.rot + 90) % 360; this.relayout(this.cur); }),
      B('⏬', LANG==='sw' ? 'Sogeza kiotomatiki' : 'Auto-scroll', () => this.toggleAuto()),
      B('⧉', t('rd_copy_page'), () => this.copyPage()),
      B('💾', t('rd_save_copy'), () => saveBlob(new Blob([this.doc.bytes], {type:MIME.pdf}), this.doc.name)),
      navigator.canShare ? B('↗', t('share'), () => shareBlob(new Blob([this.doc.bytes], {type:MIME.pdf}), this.doc.name)) : null,
      B('ⓘ', t('rd_props'), () => this.props()),
      B('📸', 'Screenshot', () => this.shot()),
      B('🌍', LANG==='sw' ? 'Tafsiri PDF hii' : 'Translate this PDF', () => Tr.openDoc(this.doc)),
      B('OCR', t('rd_open_ocr'), () => App.openTool('ocr')),
      B('▦', t('nav_organize'), () => App.go('organize')));
    modal({ title: '⋮ ' + t('rd_more'), body });
  }
};
