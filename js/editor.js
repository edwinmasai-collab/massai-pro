/* MASSAI PROFESSIONAL CONVERTOR — viewer & editor
   © 2026 Edwin Brown Massai */
const FONT_CSS = { Helvetica:'Arial, Helvetica, sans-serif', Times:'"Times New Roman", Times, serif', Courier:'"Courier New", Courier, monospace' };
const Ed = {
  doc:null, pages:[], zoom:1, fit:true, tool:'select', sel:null, undo:[], redo:[], dirty:false, pending:null, idc:1,
  style:{ color:'#d32f2f', fill:'', lw:2, size:14, font:'Helvetica', bold:false, italic:false, opacity:100, hl:'#FCD116' },
  search:{ q:'', hits:[], i:-1 },

  init(){
    const open = async e => { const f = e.target.files[0]; e.target.value=''; if (f) await App.openFile(f); };
    $('#edFile').onchange = open; $('#edFile2').onchange = open;
    $('#edSave').onclick = () => this.save();
    $('#edPrint').onclick = () => this.print();
    $$('#edTools [data-tool]').forEach(b => b.onclick = () => this.setTool(b.dataset.tool));
    $('#edUndo').onclick = () => this.doUndo(); $('#edRedo').onclick = () => this.doRedo();
    $('#edDelete').onclick = () => this.deleteSel();
    $('#edZoom').onchange = e => this.setZoom(e.target.value);
    $('#edZoomIn').onclick = () => this.setZoom(Math.min(5, this.zoom*1.2));
    $('#edZoomOut').onclick = () => this.setZoom(Math.max(0.2, this.zoom/1.2));
    $('#edSearch').addEventListener('keydown', e => { if (e.key === 'Enter') this.find(e.shiftKey ? -1 : 1); });
    $('#edSearchNext').onclick = () => this.find(1); $('#edSearchPrev').onclick = () => this.find(-1);
    $('#edScroll').addEventListener('scroll', () => this.onScroll(), {passive:true});
    window.addEventListener('resize', () => { if (this.fit && this.doc) this.setZoom('fit'); });
    document.addEventListener('keydown', e => this.onKey(e));
    const sc = $('#edScroll');
    sc.addEventListener('dragover', e => { e.preventDefault(); }); sc.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) App.openFile(f); });
    this.renderProps();
  },

  async load(doc, keepScroll){
    const st = $('#edScroll').scrollTop;
    this.doc = doc; this.pages = []; this.sel = null; this.undo = []; this.redo = []; this.dirty = false; this.search = { q:'', hits:[], i:-1 };
    $('#edEmpty').hidden = true; $('#edPages').innerHTML = ''; $('#edThumbs').innerHTML = '';
    $('#edName').textContent = doc.name + ' — ' + doc.pdf.numPages + ' ' + t('pages');
    for (let i=1;i<=doc.pdf.numPages;i++){
      const page = await doc.pdf.getPage(i); const vp = page.getViewport({scale:1});
      const pg = { n:i, page, w:vp.width, h:vp.height, objs:[], rendered:0 };
      pg.el = el('div', {class:'pg', 'data-n':i});
      pg.canvas = el('canvas', {class:'pc'}); pg.tl = el('div', {class:'tl'}); pg.ov = el('div', {class:'ov tool-'+this.tool});
      pg.el.append(pg.canvas, pg.tl, pg.ov, el('div',{class:'pnum'}, `${i}`));
      this.bindOverlay(pg);
      $('#edPages').append(pg.el); this.pages.push(pg);
      const th = el('div', {class:'th', onclick: () => this.goto(i)}, el('canvas'), el('div',{}, String(i)));
      pg.thumb = th; $('#edThumbs').append(th);
    }
    this.setZoom(this.fit ? 'fit' : this.zoom, true);
    this.io && this.io.disconnect();
    this.io = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting){ const pg = this.pages[+en.target.dataset.n-1]; this.renderPage(pg); } }), { root: $('#edScroll'), rootMargin:'600px' });
    this.pages.forEach(p => this.io.observe(p.el));
    this.tio && this.tio.disconnect();
    this.tio = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting){ const i = $$('.th', $('#edThumbs')).indexOf(en.target); this.renderThumb(this.pages[i]); this.tio.unobserve(en.target); } }), { root: $('#edThumbs') });
    this.pages.forEach(p => this.tio.observe(p.thumb));
    if (keepScroll) $('#edScroll').scrollTop = st;
    this.onScroll();
  },

  setZoom(v, quiet){
    if (!this.doc) return;
    if (v === 'fit'){
      this.fit = true;
      const avail = $('#edScroll').clientWidth - 40;
      const mw = Math.max(...this.pages.map(p=>p.w));
      this.zoom = clamp(avail / mw, 0.2, 3);
    } else { this.fit = false; this.zoom = clamp(+v, 0.2, 5); }
    const sel = $('#edZoom'); const opt = Array.from(sel.options).find(o => o.value !== 'fit' && Math.abs(+o.value - this.zoom) < 0.01);
    sel.value = this.fit ? 'fit' : (opt ? opt.value : sel.value);
    for (const pg of this.pages){
      pg.el.style.width = pg.w*this.zoom + 'px'; pg.el.style.height = pg.h*this.zoom + 'px';
      pg.rendered = 0; this.layoutObjs(pg); this.layoutTextLayer(pg);
    }
    if (!quiet) this.pages.forEach(pg => { const r = pg.el.getBoundingClientRect(), sr = $('#edScroll').getBoundingClientRect(); if (r.bottom > sr.top - 600 && r.top < sr.bottom + 600) this.renderPage(pg); });
  },
  async renderPage(pg){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const want = Math.min(this.zoom * dpr, 4000 / Math.max(pg.w, pg.h));
    if (pg.rendered && Math.abs(pg.rendered - want) < 0.01) return;
    if (pg.rendering) { pg.again = true; return; }
    pg.rendering = true;
    try{
      const c = document.createElement('canvas');
      await Engine.render(pg.page, want, c, {});
      pg.canvas.width = c.width; pg.canvas.height = c.height; pg.canvas.getContext('2d').drawImage(c,0,0);
      pg.rendered = want;
    }catch(e){ console.warn(e); }
    pg.rendering = false;
    if (pg.again){ pg.again = false; this.renderPage(pg); }
  },
  async renderThumb(pg){
    try{ const c = $('canvas', pg.thumb); await Engine.render(pg.page, 110/pg.w, c, {}); }catch(e){}
  },
  goto(n){ const pg = this.pages[n-1]; if (pg) $('#edScroll').scrollTo({ top: pg.el.offsetTop - 10, behavior:'smooth' }); },
  onScroll(){
    if (!this.pages.length) return;
    const st = $('#edScroll').scrollTop + $('#edScroll').clientHeight/3;
    let cur = 1; for (const p of this.pages) if (p.el.offsetTop <= st) cur = p.n;
    if (cur !== this.cur){ this.cur = cur; $('#edPageInfo').textContent = `${t('page')} ${cur} ${t('of')} ${this.pages.length}`;
      $$('.th', $('#edThumbs')).forEach((th,i)=>th.classList.toggle('on', i === cur-1)); }
  },

  /* ---------- tools ---------- */
  setTool(tl){
    if (!this.doc && tl !== 'select'){ toast(t('need_pdf'), 'warn'); return; }
    this.commitEditing();
    if (tl === 'image'){ pickFiles('image/*').then(async fs => { if (!fs[0]) return; const src = await blobToDataURL(fs[0]); const im = await loadImage(src); this.pending = { type:'image', src, iw: im.naturalWidth, ih: im.naturalHeight }; toast(t('place_click')); }); }
    if (tl === 'sign'){ Sign.open().then(src => { if (!src){ this.setTool('select'); return; } loadImage(src).then(im => { this.pending = { type:'image', src, iw: im.naturalWidth, ih: im.naturalHeight, sign:true }; toast(t('place_click')); }); }); }
    if (tl === 'stamp'){ Sign.stamp().then(st => { if (!st){ this.setTool('select'); return; } this.pending = { type:'stamp', ...st }; toast(t('place_click')); }); }
    this.tool = tl;
    $$('#edTools [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tl));
    this.pages.forEach(pg => { pg.ov.className = 'ov tool-' + tl; pg.ov.style.touchAction = tl === 'select' ? 'auto' : 'none'; this.layoutTextLayer(pg); });
    if (tl === 'edittext'){ toast(t('edit_hint')); this.pages.forEach(pg => this.ensureSegs(pg)); }
    this.select(null); this.renderProps();
  },
  async ensureSegs(pg){
    if (pg.segs) return this.layoutTextLayer(pg);
    const { items } = await Engine.textItems(pg.page);
    const lines = Engine.groupLines(items);
    pg.segs = []; for (const L of lines) for (const s of L.segs) pg.segs.push({ ...s, base: L.base, line:L });
    this.layoutTextLayer(pg);
  },
  layoutTextLayer(pg){
    pg.tl.innerHTML = '';
    const z = this.zoom;
    if (this.tool === 'edittext' && pg.segs){
      for (const s of pg.segs){
        if (s.used) continue;
        const d = el('div', {class:'ti', title: s.text, style:{ left: s.x0*z+'px', top: s.top*z+'px', width: (s.x1-s.x0)*z+'px', height: (s.bottom-s.top)*z+'px' }});
        d.onclick = e => { e.stopPropagation(); this.editSegment(pg, s); };
        pg.tl.append(d);
      }
    }
    for (const h of this.search.hits.filter(h => h.page === pg.n)){
      pg.tl.append(el('div', {class:'hit'+(this.search.hits[this.search.i] === h ? ' cur':''), style:{ left:h.x*z+'px', top:h.y*z+'px', width:h.w*z+'px', height:h.h*z+'px' }}));
    }
  },
  editSegment(pg, s){
    this.snapshot();
    // sample colours from the rendered canvas
    const sc = pg.rendered || 1; const box = { x0:s.x0, x1:s.x1, top:s.top, bottom:s.bottom };
    try{ Engine.sampleColors(pg.canvas, sc, [box]); }catch(e){}
    const r0 = s.runs.find(r => r.text.trim()) || s.runs[0] || {};
    const fam = /Times|Georgia|Cambria|Garamond|Book/i.test(r0.font) ? 'Times' : /Courier|Mono/i.test(r0.font) ? 'Courier' : 'Helvetica';
    const o = { id:this.idc++, type:'edit', x:s.x0-1, y:s.top-1, w:(s.x1-s.x0)+2, h:(s.bottom-s.top)+2, base:s.base, text:s.text, size: Math.round(s.size*10)/10,
      color: box.color || '#000000', bg: box.bg || '#ffffff', font: fam, bold: !!r0.bold, italic: !!r0.italic, orig:{ x:s.x0-1, y:s.top-1, w:(s.x1-s.x0)+2, h:(s.bottom-s.top)+2 } };
    s.used = true; o.seg = s;
    pg.objs.push(o); this.dirty = true; this.drawObj(pg, o); this.layoutTextLayer(pg);
    this.select(o); this.startEditing(o);
  },

  /* ---------- objects ---------- */
  bindOverlay(pg){
    const ov = pg.ov;
    ov.addEventListener('pointerdown', e => this.onDown(pg, e));
  },
  pagePt(pg, e){ const r = pg.el.getBoundingClientRect(); return { x:(e.clientX - r.left)/this.zoom, y:(e.clientY - r.top)/this.zoom }; },
  onDown(pg, e){
    if (e.button === 2) return;
    const tool = this.tool; const p = this.pagePt(pg, e);
    const objEl = e.target.closest('.obj');
    if (objEl && (tool === 'select' || tool === 'edittext')){
      const o = pg.objs.find(x => x.id === +objEl.dataset.id); if (!o) return;
      if (e.target.classList.contains('h')) return this.dragResize(pg, o, e);
      if (o.editing) return;
      this.select(o); return this.dragMove(pg, o, e);
    }
    if (tool === 'select' || tool === 'edittext'){ this.commitEditing(); this.select(null); return; }
    e.preventDefault();
    this.commitEditing();
    const S = this.style;
    if (tool === 'text'){
      this.snapshot();
      const o = { id:this.idc++, type:'text', x:p.x, y:p.y - S.size*0.6, w:S.size*4, h:S.size*1.25, text:'', size:S.size, color:S.color, font:S.font, bold:S.bold, italic:S.italic };
      pg.objs.push(o); this.dirty = true; this.drawObj(pg, o); this.select(o); this.startEditing(o); return;
    }
    if ((tool === 'image' || tool === 'sign' || tool === 'stamp') && this.pending){
      this.snapshot(); const P = this.pending; let o;
      if (P.type === 'image'){ const maxW = P.sign ? 160 : Math.min(240, pg.w*0.5); let w = Math.min(maxW, P.iw*0.75), h = w * P.ih / P.iw; o = { id:this.idc++, type:'image', x:p.x - w/2, y:p.y - h/2, w, h, src:P.src }; }
      else { const w = Math.max(120, P.text.length * 13), h = 44; o = { id:this.idc++, type:'stamp', x:p.x - w/2, y:p.y - h/2, w, h, text:P.text, sub:P.sub, color:P.color }; }
      pg.objs.push(o); this.dirty = true; this.drawObj(pg, o); this.select(o); this.setTool('select'); this.select(o); return;
    }
    if (tool === 'image' || tool === 'sign' || tool === 'stamp') return;
    // drag-create shapes
    this.snapshot();
    const o = { id:this.idc++, type: tool, x:p.x, y:p.y, w:1, h:1 };
    if (tool === 'rect' || tool === 'ellipse'){ o.stroke = S.color; o.fill = S.fill; o.lw = S.lw; o.opacity = S.opacity; }
    if (tool === 'line' || tool === 'arrow'){ o.stroke = S.color; o.lw = S.lw; o.x1 = p.x; o.y1 = p.y; o.x2 = p.x; o.y2 = p.y; }
    if (tool === 'ink'){ o.stroke = S.color; o.lw = S.lw; o.pts = [[p.x,p.y]]; }
    if (tool === 'highlight'){ o.color = S.hl; o.opacity = 40; }
    if (tool === 'whiteout'){ o.fill = '#ffffff'; }
    pg.objs.push(o); this.dirty = true; this.drawObj(pg, o);
    const sx = p.x, sy = p.y;
    try{ pg.ov.setPointerCapture(e.pointerId); }catch(_){}
    const move = ev => {
      const q = this.pagePt(pg, ev);
      if (o.type === 'ink'){ o.pts.push([q.x,q.y]); }
      else if (o.type === 'line' || o.type === 'arrow'){ o.x2 = q.x; o.y2 = q.y; if (ev.shiftKey){ if (Math.abs(q.x-sx) > Math.abs(q.y-sy)) o.y2 = sy; else o.x2 = sx; } }
      else { o.x = Math.min(sx,q.x); o.y = Math.min(sy,q.y); o.w = Math.abs(q.x-sx); o.h = Math.abs(q.y-sy); if (ev.shiftKey && (o.type==='rect'||o.type==='ellipse')){ o.w = o.h = Math.max(o.w,o.h); } }
      this.fixBox(o); this.drawObj(pg, o);
    };
    const up = () => { pg.ov.removeEventListener('pointermove', move); pg.ov.removeEventListener('pointerup', up); pg.ov.removeEventListener('pointercancel', up);
      if ((o.w < 3 && o.h < 3) && o.type !== 'ink'){ pg.objs = pg.objs.filter(x=>x!==o); o.el && o.el.remove(); this.undo.pop(); return; }
      this.select(o); };
    pg.ov.addEventListener('pointermove', move); pg.ov.addEventListener('pointerup', up); pg.ov.addEventListener('pointercancel', up);
  },
  fixBox(o){
    if (o.type === 'line' || o.type === 'arrow'){ const pad = (o.lw||2)*3; o.x = Math.min(o.x1,o.x2)-pad; o.y = Math.min(o.y1,o.y2)-pad; o.w = Math.abs(o.x2-o.x1)+2*pad; o.h = Math.abs(o.y2-o.y1)+2*pad; }
    if (o.type === 'ink'){ const xs = o.pts.map(p=>p[0]), ys = o.pts.map(p=>p[1]); const pad = (o.lw||2); o.x = Math.min(...xs)-pad; o.y = Math.min(...ys)-pad; o.w = Math.max(...xs)-Math.min(...xs)+2*pad; o.h = Math.max(...ys)-Math.min(...ys)+2*pad; }
  },
  dragMove(pg, o, e){
    e.preventDefault();
    const start = this.pagePt(pg, e); let moved = false; let snap = false;
    const orig = JSON.parse(JSON.stringify({x:o.x,y:o.y,x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,pts:o.pts}));
    const move = ev => {
      const q = this.pagePt(pg, ev); const dx = q.x - start.x, dy = q.y - start.y;
      if (!moved && Math.hypot(dx,dy) < 1.5) return;
      if (!snap){ this.snapshot(); snap = true; }
      moved = true; o.x = orig.x + dx; o.y = orig.y + dy;
      if (o.x1 != null){ o.x1 = orig.x1+dx; o.y1 = orig.y1+dy; o.x2 = orig.x2+dx; o.y2 = orig.y2+dy; }
      if (o.pts) o.pts = orig.pts.map(p => [p[0]+dx, p[1]+dy]);
      this.dirty = true; this.drawObj(pg, o);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (!moved && (o.type === 'text' || o.type === 'edit') && this.sel === o && this._lastClick && Date.now() - this._lastClick < 450) this.startEditing(o);
      this._lastClick = Date.now(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  },
  dragResize(pg, o, e){
    e.preventDefault(); e.stopPropagation(); this.snapshot();
    const start = this.pagePt(pg, e); const ow = o.w, oh = o.h, os = o.size;
    const orig = JSON.parse(JSON.stringify({x1:o.x1,y1:o.y1,x2:o.x2,y2:o.y2,pts:o.pts}));
    const move = ev => {
      const q = this.pagePt(pg, ev);
      let w = Math.max(6, ow + q.x - start.x), h = Math.max(6, oh + q.y - start.y);
      if (o.type === 'image' || o.type === 'stamp'){ h = w * oh / ow; }
      if (o.type === 'text' || o.type === 'edit'){ o.size = Math.max(4, os * w / ow); this.measure(o); this.drawObj(pg,o); return; }
      const sx = w/ow, sy = h/oh;
      if (o.pts) o.pts = orig.pts.map(p => [o.x + (p[0]-o.x)*sx, o.y + (p[1]-o.y)*sy]);
      if (o.x1 != null){ o.x1 = o.x + (orig.x1-o.x)*sx; o.y1 = o.y + (orig.y1-o.y)*sy; o.x2 = o.x + (orig.x2-o.x)*sx; o.y2 = o.y + (orig.y2-o.y)*sy; }
      o.w = w; o.h = h; this.dirty = true; this.drawObj(pg, o);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  },
  measure(o){
    const c = this._mc || (this._mc = document.createElement('canvas').getContext('2d'));
    c.font = `${o.italic?'italic ':''}${o.bold?'bold ':''}${o.size}px ${FONT_CSS[o.font]||FONT_CSS.Helvetica}`;
    const lines = String(o.text||' ').split('\n');
    const w = Math.max(...lines.map(l => c.measureText(l || ' ').width));
    if (o.type === 'edit'){ o.w = Math.max(o.orig.w, w + 4); o.h = Math.max(o.orig.h, lines.length*o.size*1.2); }
    else { o.w = Math.max(o.size, w + 4); o.h = lines.length*o.size*1.2 + 2; }
  },
  drawObj(pg, o){
    const z = this.zoom;
    if (!o.el){
      o.el = el('div', {class:'obj', 'data-id':o.id});
      o.el.append(el('div',{class:'h'}));
      pg.ov.append(o.el);
    }
    const E = o.el; E.style.left = o.x*z+'px'; E.style.top = o.y*z+'px'; E.style.width = o.w*z+'px'; E.style.height = o.h*z+'px';
    const h = $('.h', E);
    let inner = '';
    const svg = (content) => `<svg viewBox="${o.x} ${o.y} ${o.w} ${o.h}" preserveAspectRatio="none">${content}</svg>`;
    if (o.type === 'rect') inner = svg(`<rect x="${o.x+o.lw/2}" y="${o.y+o.lw/2}" width="${Math.max(0,o.w-o.lw)}" height="${Math.max(0,o.h-o.lw)}" fill="${o.fill||'none'}" stroke="${o.stroke}" stroke-width="${o.lw}" opacity="${(o.opacity??100)/100}"/>`);
    else if (o.type === 'ellipse') inner = svg(`<ellipse cx="${o.x+o.w/2}" cy="${o.y+o.h/2}" rx="${Math.max(0,o.w/2-o.lw/2)}" ry="${Math.max(0,o.h/2-o.lw/2)}" fill="${o.fill||'none'}" stroke="${o.stroke}" stroke-width="${o.lw}" opacity="${(o.opacity??100)/100}"/>`);
    else if (o.type === 'line' || o.type === 'arrow'){
      let head = '';
      if (o.type === 'arrow'){ const a = Math.atan2(o.y2-o.y1, o.x2-o.x1), L = Math.max(8, o.lw*4); head = `<polygon points="${o.x2},${o.y2} ${o.x2-L*Math.cos(a-0.45)},${o.y2-L*Math.sin(a-0.45)} ${o.x2-L*Math.cos(a+0.45)},${o.y2-L*Math.sin(a+0.45)}" fill="${o.stroke}"/>`; }
      inner = svg(`<line x1="${o.x1}" y1="${o.y1}" x2="${o.x2}" y2="${o.y2}" stroke="${o.stroke}" stroke-width="${o.lw}" stroke-linecap="round"/>${head}`);
    }
    else if (o.type === 'ink') inner = svg(`<polyline points="${o.pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${o.stroke}" stroke-width="${o.lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    else if (o.type === 'highlight') inner = `<div style="position:absolute;inset:0;background:${o.color};opacity:${o.opacity/100};mix-blend-mode:multiply"></div>`;
    else if (o.type === 'whiteout') inner = `<div style="position:absolute;inset:0;background:${o.fill};box-shadow:0 0 0 1px rgba(0,0,0,.08)"></div>`;
    else if (o.type === 'redact') inner = `<div style="position:absolute;inset:0;background:#000"></div>`;
    else if (o.type === 'image') inner = `<img src="${o.src}" style="position:absolute;inset:0;width:100%;height:100%" draggable="false">`;
    else if (o.type === 'stamp') inner = svg(`<rect x="${o.x+2}" y="${o.y+2}" width="${o.w-4}" height="${o.h-4}" rx="6" fill="none" stroke="${o.color}" stroke-width="3"/><text x="${o.x+o.w/2}" y="${o.y + (o.sub ? o.h*0.52 : o.h*0.66)}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${o.h*(o.sub?0.38:0.45)}" fill="${o.color}" textLength="${(o.w-16)}" lengthAdjust="spacingAndGlyphs">${esc(o.text)}</text>${o.sub?`<text x="${o.x+o.w/2}" y="${o.y+o.h*0.84}" text-anchor="middle" font-family="Arial" font-size="${o.h*0.2}" fill="${o.color}">${esc(o.sub)}</text>`:''}`);
    if (o.type === 'text' || o.type === 'edit'){
      if (!o.txEl){
        E.innerHTML = ''; E.append(h);
        if (o.type === 'edit'){ o.bgEl = el('div', {style:{position:'absolute', left:0, top:0}}); E.prepend(o.bgEl); }
        o.txEl = el('div', {class:'tx', spellcheck:'false'}); E.append(o.txEl);
        o.txEl.addEventListener('input', () => { o.text = o.txEl.innerText.replace(/\n$/,''); this.measure(o); this.drawObj(pg, o); this.dirty = true; });
        o.txEl.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); this.commitEditing(); } ev.stopPropagation(); });
      }
      if (!o.editing) o.txEl.innerText = o.text;
      Object.assign(o.txEl.style, { fontSize: o.size*z+'px', color: o.color, fontFamily: FONT_CSS[o.font]||FONT_CSS.Helvetica, fontWeight: o.bold?'bold':'normal', fontStyle: o.italic?'italic':'normal', top: (o.type==='edit' ? Math.max(0,(o.base - o.size*0.92 - o.y))*z : 0)+'px' });
      if (o.bgEl) Object.assign(o.bgEl.style, { width: o.orig.w*z+'px', height: o.orig.h*z+'px', left:(o.orig.x-o.x)*z+'px', top:(o.orig.y-o.y)*z+'px', background: o.bg });
    } else { E.innerHTML = inner; E.append(h); }
    E.classList.toggle('sel', this.sel === o);
  },
  layoutObjs(pg){ pg.objs.forEach(o => this.drawObj(pg, o)); },
  select(o){
    if (this.sel && this.sel.el) this.sel.el.classList.remove('sel');
    this.sel = o; if (o && o.el) o.el.classList.add('sel');
    this.renderProps();
  },
  startEditing(o){
    o.editing = true; o.el.classList.add('editing'); o.txEl.contentEditable = 'true';
    const place = () => { o.txEl.focus(); const r = document.createRange(); r.selectNodeContents(o.txEl); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
    place(); requestAnimationFrame(() => { if (document.activeElement !== o.txEl) place(); });
  },
  commitEditing(){
    for (const pg of this.pages) for (const o of pg.objs.slice()) if (o.editing){
      o.editing = false; o.txEl.contentEditable = 'false'; o.el.classList.remove('editing');
      o.text = o.txEl.innerText.replace(/\n$/,'');
      if (!o.text.trim() && o.type === 'text'){ pg.objs = pg.objs.filter(x=>x!==o); o.el.remove(); if (this.sel===o) this.select(null); }
      else { this.measure(o); this.drawObj(pg, o); }
    }
  },
  pageOf(o){ return this.pages.find(p => p.objs.includes(o)); },
  deleteSel(){
    const o = this.sel; if (!o) return; const pg = this.pageOf(o); if (!pg) return;
    this.snapshot(); pg.objs = pg.objs.filter(x => x !== o); o.el && o.el.remove();
    if (o.seg){ o.seg.used = false; this.layoutTextLayer(pg); }
    this.select(null); this.dirty = true;
  },
  /* undo / redo via snapshots */
  snapState(){ return this.pages.map(p => p.objs.map(o => { const c = {...o}; delete c.el; delete c.txEl; delete c.bgEl; delete c.editing; return c; })); },
  snapshot(){ this.undo.push(this.snapState()); if (this.undo.length > 60) this.undo.shift(); this.redo = []; },
  restore(state){
    this.pages.forEach((p,i) => { p.objs.forEach(o => o.el && o.el.remove()); p.objs = (state[i]||[]).map(o => ({...o})); if (p.segs) p.segs.forEach(s => s.used = false); p.objs.forEach(o => { if (o.seg) o.seg.used = true; this.drawObj(p, o); }); this.layoutTextLayer(p); });
    this.select(null); this.dirty = true;
  },
  doUndo(){ this.commitEditing(); if (!this.undo.length) return; this.redo.push(this.snapState()); this.restore(this.undo.pop()); },
  doRedo(){ if (!this.redo.length) return; this.undo.push(this.snapState()); this.restore(this.redo.pop()); },
  onKey(e){
    if (!$('#view-editor').classList.contains('on')) return;
    const tag = (e.target.tagName||'').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 's'){ e.preventDefault(); this.save(); return; }
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'f'){ e.preventDefault(); $('#edSearch').focus(); return; }
    if (typing) return;
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); e.shiftKey ? this.doRedo() : this.doUndo(); return; }
    if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase() === 'y'){ e.preventDefault(); this.doRedo(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel){ e.preventDefault(); this.deleteSel(); return; }
    if (this.sel && /^Arrow/.test(e.key)){ e.preventDefault(); const d = e.shiftKey ? 10 : 1; const o = this.sel; const dx = e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0, dy = e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0;
      o.x += dx; o.y += dy; if (o.x1!=null){ o.x1+=dx; o.x2+=dx; o.y1+=dy; o.y2+=dy; } if (o.pts) o.pts = o.pts.map(p=>[p[0]+dx,p[1]+dy]); this.drawObj(this.pageOf(o), o); this.dirty = true; }
    if (e.key === 'Escape'){ this.select(null); this.setTool('select'); }
  },

  /* ---------- properties bar ---------- */
  renderProps(){
    const box = $('#edProps'); box.innerHTML = '';
    const o = this.sel; const S = this.style; const tool = o ? o.type : this.tool;
    const apply = (k, v) => { if (o){ this.snapshot(); o[k] = v; if (o.type==='text'||o.type==='edit') this.measure(o); const pg = this.pageOf(o); if (pg) this.drawObj(pg, o); this.dirty = true; } S[k === 'stroke' ? 'color' : k] = v; };
    const color = (label, key, val) => { const i = el('input', {type:'color', value: val || '#000000'}); i.oninput = () => apply(key, i.value); box.append(el('label', {}, label, i)); };
    const num = (label, key, val, min=1, max=200, step=1) => { const i = el('input', {type:'number', value:val, min, max, step}); i.onchange = () => apply(key, +i.value); box.append(el('label', {}, label, i)); };
    const chk = (label, key, val) => { const i = el('input', {type:'checkbox'}); i.checked = !!val; i.onchange = () => apply(key, i.checked); box.append(el('label', {}, i, label)); };
    if (!this.doc){ box.append(el('span',{class:'muted'}, t('ed_empty'))); return; }
    if (['text','edit'].includes(tool)){
      const f = el('select', {}, ...['Helvetica','Times','Courier'].map(n => el('option', {value:n, selected: (o?o.font:S.font)===n}, n))); f.onchange = () => apply('font', f.value);
      box.append(el('label', {}, t('font'), f));
      num(t('o_size'), 'size', o ? o.size : S.size, 4, 300, 0.5); color(t('o_color'), 'color', o ? o.color : S.color);
      chk(t('bold'), 'bold', o ? o.bold : S.bold); chk(t('italic'), 'italic', o ? o.italic : S.italic);
      if (o && o.type === 'edit') color(t('fill'), 'bg', o.bg);
    } else if (['rect','ellipse'].includes(tool)){
      color(t('stroke'), 'stroke', o ? o.stroke : S.color);
      const fi = el('input', {type:'color', value: (o ? o.fill : S.fill) || '#ffffff'}); const fc = el('input', {type:'checkbox'}); fc.checked = !!(o ? o.fill : S.fill);
      const setF = () => apply('fill', fc.checked ? fi.value : ''); fi.oninput = setF; fc.onchange = setF;
      box.append(el('label', {}, fc, t('fill'), fi));
      num(t('width'), 'lw', o ? o.lw : S.lw, 0.5, 40, 0.5); num(t('opacity'), 'opacity', o ? o.opacity : S.opacity, 5, 100, 5);
    } else if (['line','arrow','ink'].includes(tool)){
      color(t('o_color'), 'stroke', o ? o.stroke : S.color); num(t('width'), 'lw', o ? o.lw : S.lw, 0.5, 40, 0.5);
    } else if (tool === 'highlight'){
      const i = el('input', {type:'color', value: o ? o.color : S.hl}); i.oninput = () => { if (o){ o.color = i.value; this.drawObj(this.pageOf(o), o); } S.hl = i.value; }; box.append(el('label', {}, t('o_color'), i));
      ['#FCD116','#7CFC00','#00E5FF','#FF80AB'].forEach(c => box.append(el('button', {class:'btn small', style:{background:c}, onclick:()=>{ i.value=c; i.oninput(); }}, ' ')));
    } else if (tool === 'stamp' && o){ color(t('o_color'), 'color', o.color); }
    else box.append(el('span', {class:'muted'}, this.tool === 'edittext' ? t('edit_hint') : (LANG==='sw' ? 'Chagua kitu kuona sifa zake. Bofya mara mbili maandishi kuyahariri.' : 'Select an object to see its properties. Double-click text to edit.')));
    if (o) box.append(el('button', {class:'btn small', onclick:()=>this.deleteSel()}, '🗑 ' + t('org_del')));
  },

  /* ---------- search ---------- */
  async find(dir){
    if (!this.doc) return;
    const q = $('#edSearch').value.trim().toLowerCase(); if (!q) return;
    if (q !== this.search.q){
      this.search = { q, hits:[], i:-1 };
      $('#edSearchInfo').textContent = '…';
      for (const pg of this.pages){
        if (!pg.items){ const r = await Engine.textItems(pg.page); pg.items = r.items; }
        let s = ''; const map = [];
        for (const it of pg.items){ for (let k=0;k<it.str.length;k++){ map.push([it,k]); } s += it.str; if (!it.str.endsWith(' ')){ s += ' '; map.push(null); } }
        const low = s.toLowerCase(); let idx = low.indexOf(q);
        while (idx >= 0){
          const parts = new Map();
          for (let k=idx; k<idx+q.length; k++){ const m = map[k]; if (!m) continue; const [it, ci] = m; const r = parts.get(it) || [ci, ci]; r[0] = Math.min(r[0], ci); r[1] = Math.max(r[1], ci); parts.set(it, r); }
          for (const [it, [a,b]] of parts){ const cw = it.w / Math.max(1, it.str.length); this.search.hits.push({ page:pg.n, x: it.x + a*cw, y: it.top, w: (b-a+1)*cw, h: it.bottom - it.top }); }
          idx = low.indexOf(q, idx + q.length);
        }
      }
    }
    const H = this.search.hits;
    if (!H.length){ $('#edSearchInfo').textContent = t('search_none'); this.pages.forEach(p=>this.layoutTextLayer(p)); return; }
    this.search.i = (this.search.i + dir + H.length) % H.length;
    $('#edSearchInfo').textContent = `${this.search.i+1}/${H.length}`;
    this.pages.forEach(p=>this.layoutTextLayer(p));
    const h = H[this.search.i]; const pg = this.pages[h.page-1];
    $('#edScroll').scrollTo({ top: pg.el.offsetTop + h.y*this.zoom - 120, behavior:'smooth' });
  },

  /* ---------- print ---------- */
  async print(){
    if (!this.doc){ toast(t('need_pdf'), 'warn'); return; }
    let bytes = this.doc.bytes;
    if (this.hasObjs()) bytes = await this.build();
    try{
      const d = await pdfjsLib.getDocument({ ...PDFJS_OPTS, data: bytes.slice(), password: this.doc.password }).promise;
      await Printer.open(d, this.doc.name);
    }catch(e){ Busy.hide(); toast(e.message, 'err'); }
  },

  hasObjs(){ return this.pages.some(p => p.objs.length); },

  /* ---------- build final PDF bytes ---------- */
  async build(){
    this.commitEditing();
    const { rgb, StandardFonts, degrees } = PDFLib;
    const d = await Engine.libDoc(this.doc.bytes, this.doc.password);
    let U = null; const std = {};
    const uni = async () => U || (U = await embedUnicodeFonts(d));
    const stdFont = async (fam, b, it) => { const key = fam+(b?'B':'')+(it?'I':''); if (std[key]) return std[key];
      const M = { Helvetica:[StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique], Times:[StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic], Courier:[StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique] }[fam] || [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique];
      return std[key] = await d.embedFont(M[(b?1:0) + (it?2:0)]); };
    const fontFor = async (o, text) => { const f = await stdFont(o.font, o.bold, o.italic); try{ f.encodeText(text); return f; }catch(e){ const u = await uni(); return u[o.bold && o.italic ? 'bolditalic' : o.bold ? 'bold' : o.italic ? 'italic' : 'regular']; } };
    for (let i=0;i<this.pages.length;i++){
      const pg = this.pages[i]; if (!pg.objs.length) continue;
      let p = d.getPage(i);
      const redacts = pg.objs.filter(o => o.type === 'redact');
      if (redacts.length){
        // true redaction: rasterise the page, burn black boxes, keep remaining text searchable
        const sc = 2.5; const c = await Engine.render(pg.page, sc, null, {print:true});
        const g = c.getContext('2d'); g.fillStyle = '#000'; redacts.forEach(r => g.fillRect(r.x*sc, r.y*sc, r.w*sc, r.h*sc));
        const jpg = await d.embedJpg(await canvasToBytes(c, 'image/jpeg', 0.9)); c.width = c.height = 0;
        const np = d.insertPage(i, [pg.w, pg.h]); d.removePage(i+1); p = np;
        p.drawImage(jpg, { x:0, y:0, width:pg.w, height:pg.h });
        const { items } = await Engine.textItems(pg.page);
        const keep = items.filter(it => !redacts.some(r => it.x < r.x+r.w && it.x+it.w > r.x && it.top < r.y+r.h && it.bottom > r.y));
        Tools.drawInvisibleText(p, keep, (await uni()).regular);
      }
      const G = Geo.of(p);
      const rectAt = (x, y, w, h, opt) => { const o = G.pt(x, y + h); p.drawRectangle({ x:o.x, y:o.y, width:w, height:h, rotate:G.deg, ...opt }); };
      const pathSvg = pts => pts.map((q,k) => { const m = G.pt(q[0], q[1]); return (k?'L':'M') + m.x.toFixed(2) + ' ' + (-m.y).toFixed(2); }).join(' ');
      for (const o of pg.objs){
        if (o.type === 'redact') continue;
        if (o.type === 'whiteout') rectAt(o.x, o.y, o.w, o.h, { color: pdfColor(o.fill) });
        else if (o.type === 'highlight') rectAt(o.x, o.y, o.w, o.h, { color: pdfColor(o.color), opacity: o.opacity/100, blendMode: PDFLib.BlendMode.Multiply });
        else if (o.type === 'rect') rectAt(o.x+o.lw/2, o.y+o.lw/2, Math.max(0,o.w-o.lw), Math.max(0,o.h-o.lw), { color: o.fill ? pdfColor(o.fill) : undefined, borderColor: pdfColor(o.stroke), borderWidth: o.lw, opacity: (o.opacity??100)/100, borderOpacity: (o.opacity??100)/100 });
        else if (o.type === 'ellipse'){ const c = G.pt(o.x+o.w/2, o.y+o.h/2); const sw = G.rot % 180 ? [o.h/2, o.w/2] : [o.w/2, o.h/2];
          p.drawEllipse({ x:c.x, y:c.y, xScale: Math.max(0, sw[0]-o.lw/2), yScale: Math.max(0, sw[1]-o.lw/2), color: o.fill ? pdfColor(o.fill) : undefined, borderColor: pdfColor(o.stroke), borderWidth: o.lw, opacity:(o.opacity??100)/100, borderOpacity:(o.opacity??100)/100 }); }
        else if (o.type === 'line' || o.type === 'arrow'){
          const a = G.pt(o.x1, o.y1), b = G.pt(o.x2, o.y2);
          p.drawLine({ start:a, end:b, thickness:o.lw, color: pdfColor(o.stroke), lineCap: PDFLib.LineCapStyle.Round });
          if (o.type === 'arrow'){ const an = Math.atan2(o.y2-o.y1, o.x2-o.x1), L = Math.max(8, o.lw*4);
            const tri = [[o.x2,o.y2],[o.x2-L*Math.cos(an-0.45), o.y2-L*Math.sin(an-0.45)],[o.x2-L*Math.cos(an+0.45), o.y2-L*Math.sin(an+0.45)]];
            p.drawSvgPath(pathSvg(tri)+' Z', { x:0, y:0, color: pdfColor(o.stroke), borderWidth:0 }); }
        }
        else if (o.type === 'ink'){ if (o.pts.length > 1) p.drawSvgPath(pathSvg(o.pts), { x:0, y:0, borderColor: pdfColor(o.stroke), borderWidth: o.lw, borderLineCap: PDFLib.LineCapStyle.Round }); }
        else if (o.type === 'image'){
          const bytes = dataURLToBytes(o.src); const isPng = /^data:image\/png/.test(o.src);
          let im; try{ im = isPng ? await d.embedPng(bytes) : await d.embedJpg(bytes); }catch(e){ const img = await loadImage(o.src); const c = el('canvas',{width:img.naturalWidth,height:img.naturalHeight}); c.getContext('2d').drawImage(img,0,0); im = await d.embedPng(await canvasToBytes(c)); }
          const org = G.pt(o.x, o.y+o.h); p.drawImage(im, { x:org.x, y:org.y, width:o.w, height:o.h, rotate:G.deg });
        }
        else if (o.type === 'stamp'){
          const f = (await uni()).bold; rectAt(o.x+2, o.y+2, o.w-4, o.h-4, { borderColor: pdfColor(o.color), borderWidth: 3 });
          const fs = o.h*(o.sub?0.38:0.45); let w = f.widthOfTextAtSize(o.text, fs); const s = Math.min(1, (o.w-16)/w);
          const org = G.pt(o.x + (o.w - w*s)/2, o.y + (o.sub ? o.h*0.52 : o.h*0.66)); p.drawText(o.text, { x:org.x, y:org.y, size: fs*s, font:f, color: pdfColor(o.color), rotate:G.deg });
          if (o.sub){ const f2 = (await uni()).regular; const s2 = o.h*0.2; const w2 = f2.widthOfTextAtSize(o.sub, s2); const o2 = G.pt(o.x + (o.w-w2)/2, o.y + o.h*0.84); p.drawText(o.sub, { x:o2.x, y:o2.y, size:s2, font:f2, color: pdfColor(o.color), rotate:G.deg }); }
        }
        else if (o.type === 'text' || o.type === 'edit'){
          if (o.type === 'edit') rectAt(o.orig.x, o.orig.y, o.orig.w, o.orig.h, { color: pdfColor(o.bg) });
          const lines = String(o.text).split('\n');
          const base0 = o.type === 'edit' ? o.base : o.y + o.size*0.92;
          for (let k=0;k<lines.length;k++){
            if (!lines[k]) continue;
            const f = await fontFor(o, lines[k]);
            const org = G.pt(o.x + (o.type==='edit'?1:2), base0 + k*o.size*1.2);
            p.drawText(lines[k], { x:org.x, y:org.y, size:o.size, font:f, color: pdfColor(o.color), rotate:G.deg });
          }
        }
      }
    }
    Tools.stamp(d);
    if (this.doc.password){ d.encrypt({ userPassword: this.doc.password, ownerPassword: this.doc.password + '#owner', permissions:{ printing:'highResolution', copying:true, modifying:true, annotating:true, fillingForms:true } }); }
    return await d.save({ useObjectStreams: true });
  },
  async save(){
    if (!this.doc){ toast(t('need_pdf'), 'warn'); return; }
    Busy.show(t('building'));
    try{
      const bytes = this.hasObjs() ? await this.build() : this.doc.bytes;
      Busy.hide();
      const nm = this.hasObjs() ? baseName(this.doc.name).replace(/_massai$/,'') + '_massai.pdf' : this.doc.name;
      await saveBlob(new Blob([bytes], {type:MIME.pdf}), nm);
      if (this.hasObjs()){ const d = await Engine.open(bytes, nm); d.password = this.doc.password; await this.load(d, true); App.setDoc(d, true); }
      this.dirty = false;
    }catch(e){ Busy.hide(); console.error(e); toast(t('err')+': '+e.message, 'err', 6000); }
  },
  /* bake edits into a new doc without saving (used before organize/tools) */
  async bake(){
    if (!this.doc || !this.hasObjs()) return this.doc;
    const bytes = await this.build(); const d = await Engine.open(bytes, this.doc.name); d.password = this.doc.password;
    await this.load(d, true); App.setDoc(d, true); return d;
  }
};

/* ---------- signatures & stamps ---------- */
const Sign = {
  saved(){ try{ return JSON.parse(localStorage.getItem('mpc_signs')||'[]'); }catch(e){ return []; } },
  store(src){ const s = this.saved().filter(x=>x!==src); s.unshift(src); try{ localStorage.setItem('mpc_signs', JSON.stringify(s.slice(0,6))); }catch(e){} },
  trim(c){
    const g = c.getContext('2d'); const d = g.getImageData(0,0,c.width,c.height).data; let x0=c.width,y0=c.height,x1=0,y1=0;
    for (let y=0;y<c.height;y++) for (let x=0;x<c.width;x++) if (d[(y*c.width+x)*4+3] > 10){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    if (x1 <= x0) return null; const o = el('canvas', {width:x1-x0+8, height:y1-y0+8}); o.getContext('2d').drawImage(c, x0-4, y0-4, o.width, o.height, 0, 0, o.width, o.height); return o.toDataURL('image/png');
  },
  open(){
    const wrap = el('div');
    const seg = el('div', {class:'seg'}); const area = el('div', {style:{marginTop:'10px'}});
    let mode = 'draw'; let result = null;
    const color = el('input', {type:'color', value:'#0b3d91'});
    const pad = el('canvas', {class:'sigpad', width:900, height:300});
    const typed = el('input', {type:'text', placeholder:'Edwin B. Massai', style:{width:'100%',padding:'10px',fontSize:'20px',borderRadius:'9px',border:'1px solid var(--line)'}});
    const fontSel = el('select', {}, ...['cursive','"Segoe Script", cursive','"Brush Script MT", cursive','"Lucida Handwriting", cursive','serif'].map(f=>el('option',{value:f}, f.split(',')[0].replace(/"/g,''))));
    const preview = el('canvas', {class:'sigpad', width:900, height:300});
    const upl = el('input', {type:'file', accept:'image/*'});
    const show = () => {
      area.innerHTML = '';
      $$('button', seg).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      if (mode === 'draw'){ area.append(pad, el('div', {style:{display:'flex',gap:'8px',marginTop:'6px',alignItems:'center'}}, el('label',{},t('o_color')+' ', color), el('button', {class:'btn small', onclick:()=>pad.getContext('2d').clearRect(0,0,pad.width,pad.height)}, t('sign_clear')))); }
      if (mode === 'type'){ area.append(typed, el('div',{style:{margin:'6px 0'}}, fontSel, ' ', color), preview); drawTyped(); }
      if (mode === 'upload') area.append(upl);
      const sv = Sign.saved(); if (sv.length){ const row = el('div', {style:{display:'flex',gap:'8px',flexWrap:'wrap',marginTop:'10px'}}); sv.forEach(s => row.append(el('img', {src:s, style:{height:'50px',border:'1px solid var(--line)',borderRadius:'6px',background:'#fff',cursor:'pointer',padding:'4px'}, onclick:()=>{ result = s; $('#modalFoot .primary').click(); }}))); area.append(el('div',{style:{marginTop:'10px',fontWeight:'700'}}, t('sign_saved')), row); }
    };
    const drawTyped = () => { const g = preview.getContext('2d'); g.clearRect(0,0,900,300); g.fillStyle = color.value; g.font = `italic 110px ${fontSel.value}`; g.textBaseline='middle'; g.fillText(typed.value || 'Signature', 30, 150); };
    typed.oninput = drawTyped; fontSel.onchange = drawTyped; color.oninput = () => mode==='type' && drawTyped();
    [['draw',t('sign_draw')],['type',t('sign_type')],['upload',t('sign_upload')]].forEach(([m,l]) => seg.append(el('button', {'data-m':m, onclick:()=>{ mode = m; show(); }}, l)));
    // drawing
    let drawing = false, last = null;
    const pos = e => { const r = pad.getBoundingClientRect(); return [ (e.clientX-r.left)*pad.width/r.width, (e.clientY-r.top)*pad.height/r.height ]; };
    pad.onpointerdown = e => { drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId); };
    pad.onpointermove = e => { if (!drawing) return; const p = pos(e); const g = pad.getContext('2d'); g.strokeStyle = color.value; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin='round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
    pad.onpointerup = () => drawing = false;
    wrap.append(seg, area); show();
    return modal({ title: t('sign_title'), body: wrap, buttons:[{label:t('cancel'), value:null}, {label:t('sign_use'), cls:'primary', value: async () => {
      if (result) return result;
      let src = null;
      if (mode === 'draw') src = this.trim(pad);
      if (mode === 'type'){ drawTyped(); src = this.trim(preview); }
      if (mode === 'upload' && upl.files[0]) src = await blobToDataURL(upl.files[0]);
      if (src) this.store(src); return src;
    }}]});
  },
  stamp(){
    const list = LANG === 'sw'
      ? [['IMEPITISHWA','#1EB53A'],['IMEKATALIWA','#c62828'],['IMEPOKELEWA','#00A3DD'],['SIRI','#c62828'],['NAKALA','#555555'],['RASIMU','#ff8f00'],['IMELIPWA','#1EB53A'],['HARAKA','#c62828'],['IMEKAGULIWA','#0b3d91']]
      : [['APPROVED','#1EB53A'],['REJECTED','#c62828'],['RECEIVED','#00A3DD'],['CONFIDENTIAL','#c62828'],['COPY','#555555'],['DRAFT','#ff8f00'],['PAID','#1EB53A'],['URGENT','#c62828'],['VERIFIED','#0b3d91']];
    const date = new Date().toLocaleDateString(LANG==='sw'?'sw-TZ':'en-GB');
    const box = el('div', {class:'stamps'}); let chosen = null;
    const withDate = el('input', {type:'checkbox', checked:true});
    const custom = el('input', {type:'text', placeholder: LANG==='sw'?'Au andika muhuri wako…':'Or type your own…', style:{width:'100%',padding:'9px',borderRadius:'9px',border:'1px solid var(--line)',margin:'10px 0'}});
    const cc = el('input', {type:'color', value:'#0b3d91'});
    list.forEach(([tx, c]) => box.append(el('button', {style:{color:c, borderColor:c}, onclick:()=>{ chosen = { text:tx, color:c }; $('#modalFoot .primary').click(); }}, tx)));
    const wrap = el('div', {}, box, custom, el('label',{}, cc, ' ', t('o_color')), ' ', el('label', {}, withDate, ' ', LANG==='sw'?'Weka tarehe':'Add date'));
    return modal({ title:t('stamp_title'), body: wrap, buttons:[{label:t('cancel'), value:null},{label:t('ok'), cls:'primary', value:()=>{
      const c = chosen || (custom.value.trim() ? { text: custom.value.trim().toUpperCase(), color: cc.value } : null);
      if (c && withDate.checked) c.sub = date; return c; }}]});
  }
};
