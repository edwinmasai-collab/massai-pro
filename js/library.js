/* MASSAI PROFESSIONAL CONVERTOR — offline library of recently read PDFs (IndexedDB)
   © 2026 Edwin Brown Massai */
const Lib = {
  db:null, MAX_FILES:20, MAX_SIZE: 80*1024*1024,
  open(){
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('no idb'));
      const r = indexedDB.open('massai-pdf-library', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath:'key' }); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  key(name, size){ return name + '|' + size; },
  async tx(mode, fn){ const d = await this.open(); return new Promise((res, rej) => { const t = d.transaction('files', mode); const st = t.objectStore('files'); const out = fn(st); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); },
  async all(){ try{ const d = await this.open(); return await new Promise((res, rej) => { const r = d.transaction('files').objectStore('files').getAll(); r.onsuccess = () => res((r.result||[]).sort((a,b) => b.time - a.time)); r.onerror = () => rej(r.error); }); }catch(e){ return []; } },
  async get(key){ const d = await this.open(); return new Promise((res, rej) => { const r = d.transaction('files').objectStore('files').get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async put(rec){ try{ await this.tx('readwrite', st => st.put(rec)); await this.trim(); }catch(e){ console.warn('lib put', e); } },
  async del(key){ try{ await this.tx('readwrite', st => st.delete(key)); }catch(e){} },
  async trim(){ const a = await this.all(); for (const r of a.slice(this.MAX_FILES)) await this.del(r.key); },
  /* store or refresh a document */
  async remember(doc, thumb){
    if (!doc || doc.bytes.length > this.MAX_SIZE) return;
    const key = this.key(doc.name, doc.bytes.length);
    let old = null; try{ old = await this.get(key); }catch(e){}
    await this.put({ key, name: doc.name, size: doc.bytes.length, pages: doc.pdf.numPages, time: Date.now(), page: old ? old.page : 1,
      thumb: thumb || (old && old.thumb) || '', blob: old && old.blob ? old.blob : new Blob([doc.bytes], { type: MIME.pdf }) });
  },
  async setPage(doc, page){
    try{ const key = this.key(doc.name, doc.bytes.length); const r = await this.get(key); if (r){ r.page = page; r.time = Date.now(); await this.tx('readwrite', st => st.put(r)); } }catch(e){}
  },
  async render(box){
    const list = await this.all(); box.innerHTML = '';
    if (!list.length){ box.append(el('div', {class:'muted', style:{padding:'14px'}}, t('no_recent'))); return; }
    if (box.classList.contains('rlist')){
      const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return LANG==='sw' ? 'sasa hivi' : 'just now'; if (m < 60) return LANG==='sw' ? `dak ${m} zilizopita` : `${m} min ago`; const h = Math.round(m/60); if (h < 24) return LANG==='sw' ? `saa ${h} zilizopita` : `${h} h ago`; return new Date(ts).toLocaleDateString(LANG==='sw'?'sw-TZ':'en-GB'); };
      for (const r of list.slice(0, 5)){
        const row = el('div', {class:'rrow', title:r.name}, r.thumb ? el('img', {src:r.thumb}) : el('span', {}, '📄'), el('span', {class:'rn'}, r.name), el('small', {}, ago(r.time)));
        row.onclick = async () => { const f = new File([r.blob], r.name, { type: MIME.pdf }); await App.openFile(f, 'reader'); };
        box.append(row);
      }
      return;
    }
    const grid = el('div', {class:'lib'});
    for (const r of list){
      const pct = r.pages ? Math.round((r.page||1) / r.pages * 100) : 0;
      const c = el('div', {class:'libc', title: r.name},
        el('div', {class:'lt'}, r.thumb ? el('img', {src:r.thumb}) : el('span', {style:{fontSize:'40px'}}, '📄')),
        el('b', {}, r.name), el('small', {}, `${r.pages||'?'} ${t('pages')} · ${fmtSize(r.size)} · ${t('page')} ${r.page||1}`),
        el('div', {class:'lp'}, el('i', {style:{width: pct+'%'}})));
      const x = el('button', {class:'lx', title:'✕'}, '✕');
      x.onclick = async e => { e.stopPropagation(); await this.del(r.key); this.render(box); };
      c.append(x);
      c.onclick = async () => { const f = new File([r.blob], r.name, { type: MIME.pdf }); await App.openFile(f, 'reader'); };
      grid.append(c);
    }
    box.append(grid);
  }
};
