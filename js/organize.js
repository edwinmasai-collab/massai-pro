/* MASSAI PROFESSIONAL CONVERTOR — organize pages (reorder, rotate, delete, insert, extract)
   © 2026 Edwin Brown Massai */
const Org = {
  srcs:[], items:[], sel:new Set(), lastSel:null, uid:1,
  init(){
    $('#orgFile').onchange = async e => { const f = e.target.files[0]; e.target.value=''; if (f){ await App.openFile(f, 'organize'); } };
    $('#orgInsert').onchange = async e => { const fs = Array.from(e.target.files); e.target.value=''; await this.insertFiles(fs); };
    $('#orgBlank').onclick = () => this.addBlank();
    $('#orgRotL').onclick = () => this.rotateSel(-90); $('#orgRotR').onclick = () => this.rotateSel(90);
    $('#orgDel').onclick = () => this.deleteSel(); $('#orgDup').onclick = () => this.dupSel();
    $('#orgSelAll').onclick = () => { if (this.sel.size === this.items.length) this.sel.clear(); else this.items.forEach(i=>this.sel.add(i.id)); this.paintSel(); };
    $('#orgRev').onclick = () => { this.items.reverse(); this.render(); };
    $('#orgExtract').onclick = () => this.save(true);
    $('#orgSave').onclick = () => this.save(false);
  },
  async load(doc){
    this.srcs = [{ pdf: doc.pdf, bytes: doc.bytes, password: doc.password, name: doc.name }];
    this.items = []; this.sel.clear();
    for (let i=0;i<doc.pdf.numPages;i++) this.items.push({ id:this.uid++, src:0, page:i, rot:0 });
    this.name = doc.name; this.render();
  },
  async insertFiles(files){
    if (!this.srcs.length){ toast(t('need_pdf'), 'warn'); return; }
    files = await snapFiles(files); if (!files.length) return;
    Busy.show(t('loading'));
    try{
      let at = this.sel.size ? Math.max(...this.items.map((it,i)=>this.sel.has(it.id)?i:-1)) + 1 : this.items.length;
      for (const f of files){
        let bytes;
        if (/^image\//.test(f.type)){ const r = await Convert.imagesToPdf([f], { pageSize:'A4', margin:10 }, { set(){} }); bytes = new Uint8Array(await r[0].blob.arrayBuffer()); }
        else bytes = new Uint8Array(await f.arrayBuffer());
        const d = await Engine.open(bytes, f.name);
        this.srcs.push({ pdf: d.pdf, bytes, password: d.password, name: f.name }); const si = this.srcs.length-1;
        const add = []; for (let i=0;i<d.pdf.numPages;i++) add.push({ id:this.uid++, src:si, page:i, rot:0 });
        this.items.splice(at, 0, ...add); at += add.length;
      }
    }catch(e){ toast(e.message, 'err'); }
    Busy.hide(); this.render();
  },
  async addBlank(){
    if (!this.srcs.length){ toast(t('need_pdf'), 'warn'); return; }
    const ref = this.items[0]; let w = 595.28, h = 841.89;
    if (ref && ref.src != null){ try{ const pg = await this.srcs[ref.src].pdf.getPage(ref.page+1); const vp = pg.getViewport({scale:1}); w = vp.width; h = vp.height; }catch(e){} }
    const at = this.sel.size ? Math.max(...this.items.map((it,i)=>this.sel.has(it.id)?i:-1)) + 1 : this.items.length;
    this.items.splice(at, 0, { id:this.uid++, blank:[w,h], rot:0 }); this.render();
  },
  rotateSel(a){ const s = this.targets(); s.forEach(it => it.rot = (it.rot + a + 360) % 360); s.forEach(it => { const im = $(`.ot[data-id="${it.id}"] .tw > *`); if (im) im.style.transform = `rotate(${it.rot}deg)`; }); },
  deleteSel(){ const s = new Set(this.targets().map(i=>i.id)); this.items = this.items.filter(i => !s.has(i.id)); this.sel.clear(); this.render(); },
  dupSel(){ const out = []; for (const it of this.items){ out.push(it); if (this.sel.has(it.id)) out.push({ ...it, id:this.uid++ }); } this.items = out; this.render(); },
  targets(){ return this.sel.size ? this.items.filter(i => this.sel.has(i.id)) : this.items; },
  paintSel(){ $$('.ot').forEach(e => e.classList.toggle('sel', this.sel.has(+e.dataset.id))); },
  render(){
    const g = $('#orgGrid'); g.innerHTML = '';
    if (!this.items.length){ g.append(el('label', {class:'dropzone', style:{gridColumn:'1/-1'}}, el('input',{type:'file',accept:'application/pdf',hidden:true, onchange: async e => { const f=e.target.files[0]; if (f) await App.openFile(f,'organize'); }}), el('div',{class:'dz-icon'},'▦'), el('div',{class:'dz-title'}, t('need_pdf')))); return; }
    let dragId = null;
    this.items.forEach((it, idx) => {
      const tw = el('div', {class:'tw'});
      const card = el('div', {class:'ot', draggable:'true', 'data-id':it.id},
        tw, el('div', {class:'on'}, `${idx+1}` + (it.blank ? ' · ▯' : (this.srcs.length>1 ? ` · ${baseName(this.srcs[it.src].name).slice(0,14)} p${it.page+1}` : ''))),
        el('div', {class:'oq'},
          el('button', {title:'◀', onclick: e => { e.stopPropagation(); this.move(it, -1); }}, '◀'),
          el('button', {title:'⟳', onclick: e => { e.stopPropagation(); it.rot = (it.rot+90)%360; const c = $('.tw > *', card); if (c) c.style.transform = `rotate(${it.rot}deg)`; }}, '⟳'),
          el('button', {title:'🗑', onclick: e => { e.stopPropagation(); this.items = this.items.filter(x=>x!==it); this.sel.delete(it.id); this.render(); }}, '✕'),
          el('button', {title:'▶', onclick: e => { e.stopPropagation(); this.move(it, 1); }}, '▶')));
      card.onclick = e => {
        if (e.shiftKey && this.lastSel != null){ const a = this.items.findIndex(x=>x.id===this.lastSel), b = idx; for (let k=Math.min(a,b); k<=Math.max(a,b); k++) this.sel.add(this.items[k].id); }
        else if (e.ctrlKey || e.metaKey || window.matchMedia('(pointer:coarse)').matches){ this.sel.has(it.id) ? this.sel.delete(it.id) : this.sel.add(it.id); }
        else { this.sel.clear(); this.sel.add(it.id); }
        this.lastSel = it.id; this.paintSel();
      };
      card.ondragstart = e => { dragId = it.id; card.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try{ e.dataTransfer.setData('text/plain', String(it.id)); }catch(_){} };
      card.ondragend = () => card.classList.remove('drag');
      card.ondragover = e => { e.preventDefault(); card.classList.add('over'); };
      card.ondragleave = () => card.classList.remove('over');
      card.ondrop = e => { e.preventDefault(); card.classList.remove('over'); const from = this.items.findIndex(x=>x.id===dragId), to = this.items.findIndex(x=>x.id===it.id); if (from<0||to<0||from===to) return; const [m] = this.items.splice(from,1); this.items.splice(to,0,m); this.render(); };
      g.append(card);
      if (it.blank){ const b = el('div', {style:{width: '110px', height: (110*it.blank[1]/it.blank[0])+'px', background:'#fff', boxShadow:'0 2px 8px rgba(0,0,0,.25)', transform:`rotate(${it.rot}deg)`}}); tw.append(b); }
      else this.thumb(it, tw);
    });
    this.paintSel();
  },
  move(it, d){ const i = this.items.indexOf(it), j = i + d; if (j<0 || j>=this.items.length) return; [this.items[i], this.items[j]] = [this.items[j], this.items[i]]; this.render(); },
  thumbCache:new Map(),
  async thumb(it, box){
    const key = it.src+':'+it.page+':'+this.srcs[it.src].name;
    let url = this.thumbCache.get(key);
    if (!url){ try{ const pg = await this.srcs[it.src].pdf.getPage(it.page+1); const c = await Engine.render(pg, 150/pg.getViewport({scale:1}).width, null, {}); url = c.toDataURL('image/jpeg', 0.75); this.thumbCache.set(key, url); }catch(e){ return; } }
    const im = el('img', {src:url, style:{transform:`rotate(${it.rot}deg)`}}); box.append(im);
  },
  async build(onlySel){
    const list = onlySel ? this.items.filter(i => this.sel.has(i.id)) : this.items;
    if (!list.length) throw new Error(t('none_sel'));
    const out = await PDFLib.PDFDocument.create(); const libs = {};
    for (const it of list){
      if (it.blank){ const p = out.addPage(it.blank); if (it.rot) p.setRotation(PDFLib.degrees(it.rot)); continue; }
      if (!libs[it.src]) libs[it.src] = await Engine.libDoc(this.srcs[it.src].bytes, this.srcs[it.src].password);
      const [p] = await out.copyPages(libs[it.src], [it.page]);
      out.addPage(p);
      if (it.rot) p.setRotation(PDFLib.degrees((p.getRotation().angle + it.rot) % 360));
    }
    Tools.stamp(out);
    return await out.save({ useObjectStreams:true });
  },
  async save(onlySel){
    if (!this.items.length){ toast(t('need_pdf'), 'warn'); return; }
    Busy.show(t('building'));
    try{
      const bytes = await this.build(onlySel); Busy.hide();
      const nm = baseName(this.name) + (onlySel ? '_extract.pdf' : '_organized.pdf');
      await saveBlob(new Blob([bytes], {type:MIME.pdf}), nm);
      if (!onlySel){ const d = await Engine.open(bytes, nm); App.setDoc(d); await this.load(d); }
    }catch(e){ Busy.hide(); toast(e.message, 'err'); }
  }
};
